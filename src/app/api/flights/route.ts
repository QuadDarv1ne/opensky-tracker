import { NextResponse } from 'next/server';

// OpenSky Network API route - fetches real-time flight data with caching and timeout
export const dynamic = 'force-dynamic';

const OPENSKY_TIMEOUT_MS = 5_000; // hard upper bound per OpenSky request
const CACHE_TTL_MS = 10_000; // serve cached payload for up to 10s

type CachedEntry = {
  fetchedAt: number;
  payload: unknown;
};

let cache: CachedEntry | null = null;
let inflight: Promise<CachedEntry> | null = null;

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

async function fetchOpenSky(
  lamin: string,
  lamax: string,
  lomin: string,
  lomax: string
): Promise<CachedEntry> {
  const url = `https://opensky-network.org/api/states/all?lamin=${lamin}&lamax=${lamax}&lomin=${lomin}&lomax=${lomax}`;

  try {
    const response = await fetchWithTimeout(url);
    if (response.ok) {
      const data = await response.json();
      return { fetchedAt: Date.now(), payload: data };
    }
    // 429 / 5xx → fall back to demo data
  } catch {
    // network error / abort → fall back to demo data
  }

  const demo = generateDemoData(lamin, lamax, lomin, lomax);
  return {
    fetchedAt: Date.now(),
    payload: { ...demo, _demo: true },
  };
}

async function getOrFetch(
  lamin: string,
  lamax: string,
  lomin: string,
  lomax: string
): Promise<CachedEntry> {
  const now = Date.now();
  if (cache && now - cache.fetchedAt < CACHE_TTL_MS) {
    return cache;
  }
  if (!inflight) {
    inflight = fetchOpenSky(lamin, lamax, lomin, lomax)
      .then((entry) => {
        cache = entry;
        return entry;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const lamin = searchParams.get('lamin') ?? '35';
  const lamax = searchParams.get('lamax') ?? '72';
  const lomin = searchParams.get('lomin') ?? '-15';
  const lomax = searchParams.get('lomax') ?? '45';

  const entry = await getOrFetch(lamin, lamax, lomin, lomax);

  return NextResponse.json(entry.payload, {
    headers: {
      'Cache-Control': 'public, s-maxage=10, stale-while-revalidate=5',
    },
  });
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
