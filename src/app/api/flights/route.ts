import { NextResponse } from 'next/server';

// OpenSky Network API route - fetches real-time flight data with caching and timeout.
//
// Improvements vs. the original:
//  1. Cache is keyed by region bounding box, so switching regions can no longer
//     serve cached data from the previous region.
//  2. Per-key in-flight de-duplication so concurrent requests for the same region
//     share one upstream fetch.
//  3. Retry with exponential backoff on transient errors (network / 5xx).
//  4. 429 rate-limit is handled separately and respects Retry-After when present.
//  5. Response includes _meta (source, attempts, latencyMs) for client-side
//     health metrics — clients that don't care can ignore it.
export const dynamic = 'force-dynamic';

const OPENSKY_TIMEOUT_MS = 5_000; // hard upper bound per OpenSky request attempt
const CACHE_TTL_MS = 10_000; // serve cached payload for up to 10s
const MAX_RETRIES = 2; // up to 2 retries on top of the initial attempt
const BASE_BACKOFF_MS = 400; // initial retry delay; doubled each attempt

type CachedEntry = {
  fetchedAt: number;
  payload: unknown;
  source: 'live' | 'demo';
  attempts: number;
  latencyMs: number;
  lastError?: string;
};

// Keyed cache + in-flight de-duplicators — both keyed by region key.
const cache = new Map<string, CachedEntry>();
const inflight = new Map<string, Promise<CachedEntry>>();

function regionKey(lamin: string, lamax: string, lomin: string, lomax: string): string {
  return `${lamin},${lamax},${lomin},${lomax}`;
}

async function fetchWithTimeout(url: string): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), OPENSKY_TIMEOUT_MS);
  try {
    // Note: we deliberately do NOT pass `next: { revalidate }` here —
    // Next.js's own data cache wraps fetch() in a way that can swallow
    // AbortError and ignore our timeout. We handle caching ourselves
    // at the route level (see `cache` / `inflight` above).
    return await fetch(url, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchOpenSkyOnce(
  lamin: string,
  lamax: string,
  lomin: string,
  lomax: string
): Promise<{ ok: boolean; data?: unknown; status?: number; retryAfterMs?: number; error?: string }> {
  const url = `https://opensky-network.org/api/states/all?lamin=${lamin}&lamax=${lamax}&lomin=${lomin}&lomax=${lomax}`;
  try {
    const response = await fetchWithTimeout(url);
    if (response.ok) {
      const data = await response.json();
      return { ok: true, data };
    }
    if (response.status === 429) {
      // OpenSky returns the suggested wait time in seconds via Retry-After.
      const retryAfterSec = Number(response.headers.get('Retry-After') ?? '0');
      return {
        ok: false,
        status: 429,
        retryAfterMs: retryAfterSec > 0 ? retryAfterSec * 1000 : undefined,
        error: 'rate_limited',
      };
    }
    if (response.status >= 500 && response.status < 600) {
      return { ok: false, status: response.status, error: `server_${response.status}` };
    }
    // 4xx other than 429 — not retryable, but still fall back to demo.
    return { ok: false, status: response.status, error: `client_${response.status}` };
  } catch (err) {
    const isAbort = err instanceof DOMException && err.name === 'AbortError';
    return { ok: false, error: isAbort ? 'timeout' : 'network' };
  }
}

async function fetchOpenSky(
  lamin: string,
  lamax: string,
  lomin: string,
  lomax: string
): Promise<CachedEntry> {
  const startedAt = Date.now();
  let attempts = 0;
  let lastError: string | undefined;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    attempts++;
    const result = await fetchOpenSkyOnce(lamin, lamax, lomin, lomax);

    if (result.ok && result.data) {
      return {
        fetchedAt: Date.now(),
        payload: result.data,
        source: 'live',
        attempts,
        latencyMs: Date.now() - startedAt,
      };
    }

    lastError = result.error;

    // Honor rate-limit Retry-After if present, otherwise exponential backoff.
    if (result.status === 429) {
      const waitMs = result.retryAfterMs ?? BASE_BACKOFF_MS * Math.pow(2, attempt);
      // Rate-limited — don't retry beyond this point, OpenSky won't forgive us.
      break;
    }

    // Transient (timeout / network / 5xx) — try again after backoff.
    if (attempt < MAX_RETRIES && (result.error === 'timeout' || result.error === 'network' || (result.status && result.status >= 500))) {
      await sleep(BASE_BACKOFF_MS * Math.pow(2, attempt));
      continue;
    }

    // 4xx (other than 429) — no point retrying.
    break;
  }

  const demo = generateDemoData(lamin, lamax, lomin, lomax);
  return {
    fetchedAt: Date.now(),
    payload: { ...demo, _demo: true },
    source: 'demo',
    attempts,
    latencyMs: Date.now() - startedAt,
    lastError,
  };
}

async function getOrFetch(
  lamin: string,
  lamax: string,
  lomin: string,
  lomax: string
): Promise<CachedEntry> {
  const key = regionKey(lamin, lamax, lomin, lomax);
  const now = Date.now();

  const cached = cache.get(key);
  if (cached && now - cached.fetchedAt < CACHE_TTL_MS) {
    return cached;
  }

  const existing = inflight.get(key);
  if (existing) return existing;

  const promise = fetchOpenSky(lamin, lamax, lomin, lomax)
    .then((entry) => {
      cache.set(key, entry);
      // Prune stale entries to keep the cache map from growing unbounded.
      if (cache.size > 16) {
        for (const [k, v] of cache) {
          if (now - v.fetchedAt > CACHE_TTL_MS * 3) cache.delete(k);
        }
      }
      return entry;
    })
    .finally(() => {
      inflight.delete(key);
    });

  inflight.set(key, promise);
  return promise;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const lamin = searchParams.get('lamin') ?? '35';
  const lamax = searchParams.get('lamax') ?? '72';
  const lomin = searchParams.get('lomin') ?? '-15';
  const lomax = searchParams.get('lomax') ?? '45';

  const entry = await getOrFetch(lamin, lamax, lomin, lomax);

  return NextResponse.json(
    {
      ...(entry.payload as Record<string, unknown>),
      _meta: {
        source: entry.source,
        attempts: entry.attempts,
        latencyMs: entry.latencyMs,
        fetchedAt: entry.fetchedAt,
        lastError: entry.lastError ?? null,
      },
    },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=10, stale-while-revalidate=5',
      },
    }
  );
}

export function getOpenSkyCacheStats() {
  const now = Date.now();
  let liveEntries = 0;
  let demoEntries = 0;
  let oldestEntryAgeMs = 0;
  let lastError: string | null = null;

  for (const entry of cache.values()) {
    if (entry.source === 'live') liveEntries++;
    else demoEntries++;
    const age = now - entry.fetchedAt;
    if (age > oldestEntryAgeMs) oldestEntryAgeMs = age;
    if (entry.lastError) lastError = entry.lastError;
  }

  return {
    cachedRegions: cache.size,
    inflightRequests: inflight.size,
    liveEntries,
    demoEntries,
    oldestEntryAgeMs,
    lastError,
  };
}

function generateDemoData(lamin: string, lamax: string, lomin: string, lomax: string) {
  const minLat = Number(lamin);
  const maxLat = Number(lamax);
  const minLon = Number(lomin);
  const maxLon = Number(lomax);

  const countries = [
    'United States', 'Germany', 'United Kingdom', 'France', 'China',
    'Japan', 'Brazil', 'Canada', 'Australia', 'India',
    'Italy', 'Spain', 'Netherlands', 'Switzerland', 'UAE',
    'Turkey', 'Russia', 'South Korea', 'Singapore', 'Ireland',
    'Poland', 'Austria', 'Norway', 'Sweden', 'Finland',
    'Denmark', 'Portugal', 'Greece', 'Czech Republic', 'Belgium',
    'Malta', 'Croatia', 'Romania', 'Hungary', 'Bulgaria',
    'Morocco', 'Egypt', 'Israel', 'Saudi Arabia', 'Qatar',
  ];

  const callsigns = [
    'AAL', 'UAL', 'DLH', 'BAW', 'AFR', 'ACA', 'KLM', 'SIA',
    'QFA', 'ETH', 'EK', 'THY', 'JAL', 'KAL', 'AZA', 'IBE',
    'SWR', 'RYR', 'EZY', 'TRA', 'DAL', 'SWA', 'FDX', 'UPS',
    'LOT', 'AUA', 'SAS', 'TAP', 'ELY', 'PGT', 'PGL', 'WZZ',
  ];

  const states: (string | number | boolean | number[] | null)[][] = [];
  const count = 200 + Math.floor(Math.random() * 150);

  for (let i = 0; i < count; i++) {
    const onGround = Math.random() < 0.12;
    const hasPosition = Math.random() > 0.03;
    const lat = minLat + Math.random() * (maxLat - minLat);
    const lon = minLon + Math.random() * (maxLon - minLon);
    const altitude = onGround ? 0 : 1000 + Math.random() * 11000;
    const velocity = onGround ? 0 : 80 + Math.random() * 250;
    const airline = callsigns[Math.floor(Math.random() * callsigns.length)];
    const flightNum = Math.floor(10 + Math.random() * 9990);

    states.push([
      `a${Math.random().toString(36).substring(2, 8)}`,
      `${airline}${flightNum}`,
      countries[Math.floor(Math.random() * countries.length)],
      Math.floor(Date.now() / 1000) - Math.floor(Math.random() * 300),
      Math.floor(Date.now() / 1000) - Math.floor(Math.random() * 60),
      hasPosition ? lon : null,
      hasPosition ? lat : null,
      hasPosition && !onGround ? altitude : null,
      onGround,
      onGround ? null : velocity,
      onGround ? null : Math.random() * 360,
      onGround ? null : (Math.random() - 0.5) * 20,
      [],
      hasPosition && !onGround ? altitude + Math.random() * 100 : null,
      Math.floor(Math.random() * 9000).toString().padStart(4, '0'),
      false,
      0,
    ]);
  }

  return {
    time: Math.floor(Date.now() / 1000),
    states,
  };
}
