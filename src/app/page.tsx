'use client';

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import FlightMap from '@/components/flight-map';
import StatsCards from '@/components/stats-cards';
import FlightTable from '@/components/flight-table';
import Charts from '@/components/charts';
import FlightDetail from '@/components/flight-detail';
import AltitudeProfile from '@/components/altitude-profile';
import RegionSelector, { type Region, REGIONS } from '@/components/region-selector';
import RefreshTimer from '@/components/refresh-timer';
import ThemeToggle from '@/components/theme-toggle';
import Watchlist from '@/components/watchlist';
import ActivityFeed from '@/components/activity-feed';
import KeyboardShortcuts from '@/components/keyboard-shortcuts';
import AdvancedFilters, { DEFAULT_FILTERS, type FilterState } from '@/components/advanced-filters';
import NetworkStatus from '@/components/network-status';
import MobileNav from '@/components/mobile-nav';
import NotificationSettings from '@/components/notification-settings';
import ErrorBoundary from '@/components/error-boundary';
import { useTrackerStore } from '@/lib/store';
import { calculateStats, type StateVector, type FlightStats } from '@/lib/opensky';
import { Plane, RefreshCw, Clock, ExternalLink, Keyboard } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';

interface SelectedFlight {
  icao24: string;
  callsign: string | null;
  origin_country: string;
  longitude: number | null;
  latitude: number | null;
  baro_altitude: number | null;
  on_ground: boolean;
  velocity: number | null;
  true_track: number | null;
  vertical_rate: number | null;
  squawk?: string | null;
}

function parseStateVector(state: unknown[]): StateVector {
  return {
    icao24: state[0] as string,
    callsign: (state[1] as string)?.trim() ?? null,
    origin_country: state[2] as string,
    time_position: state[3] as number | null,
    last_contact: state[4] as number | null,
    longitude: state[5] as number | null,
    latitude: state[6] as number | null,
    baro_altitude: state[7] as number | null,
    on_ground: state[8] as boolean,
    velocity: state[9] as number | null,
    true_track: state[10] as number | null,
    vertical_rate: state[11] as number | null,
    sensors: state[12] as number[],
    geo_altitude: state[13] as number | null,
    squawk: state[14] as string | null,
    spi: state[15] as boolean,
    position_source: state[16] as number,
    category: state[17] as number | undefined,
  };
}

// Adaptive refresh intervals — picked based on tab visibility.
// When the tab is visible, refresh aggressively (every 15s) so the map feels live.
// When the tab is hidden, the RefreshTimer pauses entirely (see RefreshTimer `paused` prop),
// and on return we trigger an immediate refresh if data is stale (see visibility effect below).
const REFRESH_INTERVAL_ACTIVE = 15_000;
const REFRESH_INTERVAL_IDLE = 60_000; // not currently used by the timer (we pause instead), but kept for clarity

function DataAgeBadge({ lastUpdated }: { lastUpdated: Date }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(id);
  }, []);
  const ageSeconds = Math.max(0, Math.round((Date.now() - lastUpdated.getTime()) / 1000));
  const ageText =
    ageSeconds < 5 ? 'только что'
    : ageSeconds < 60 ? `${ageSeconds} с назад`
    : ageSeconds < 3600 ? `${Math.floor(ageSeconds / 60)} мин назад`
    : `${Math.floor(ageSeconds / 3600)} ч назад`;
  return (
    <span className={`font-mono ${ageSeconds > 60 ? 'text-amber-400' : 'text-tracker-muted'}`}>
      {ageText}
    </span>
  );
}
const STALE_THRESHOLD_MS = 60_000; // refresh immediately if data is older than this when returning to the tab

interface ApiMeta {
  source: 'live' | 'demo';
  attempts: number;
  latencyMs: number;
  fetchedAt: number;
  lastError: string | null;
}

export default function Home() {
  // Zustand store
  const {
    selectedRegionId,
    setSelectedRegionId,
    getSelectedRegion,
    watchlist,
    toggleWatchlist,
    activeFilters,
    setActiveFilters,
    dataSource,
    setDataSource,
    showAirports,
    toggleAirports,
    statsHistory,
    addStatsPoint,
    activityFeed,
    addActivity,
    clearActivity,
    soundEnabled,
    toggleSound,
  } = useTrackerStore();

  // Local state
  const [flights, setFlights] = useState<StateVector[]>([]);
  const [stats, setStats] = useState<FlightStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [selectedFlight, setSelectedFlight] = useState<SelectedFlight | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [mobileSection, setMobileSection] = useState('map');
  const [fetchLatency, setFetchLatency] = useState<number | null>(null);
  const [apiMeta, setApiMeta] = useState<ApiMeta | null>(null);
  const [isTabVisible, setIsTabVisible] = useState(true);
  // Health tracking — counts the most recent fetch outcomes.
  // `recent` is a sliding window of the last 10 results so the success rate
  // reflects current conditions rather than the whole session.
  const [recentResults, setRecentResults] = useState<Array<{ ok: boolean; ts: number }>>([]);
  // Toast-once guards. Kept in refs (not state) so they don't churn the
  // `fetchData` callback identity and trigger the fetch effect to re-run.
  const hasShownFallbackToastRef = useRef(false);
  const hasShownFetchErrorToastRef = useRef(false);
  const refreshTimerRef = useRef<((() => void) | null)>(null);

  const selectedRegion = getSelectedRegion();

  // Track previous flights for activity detection
  const prevFlightsRef = useRef<Map<string, { on_ground: boolean; callsign: string | null; origin_country: string }>>(new Map());

  // Sound effect for notifications
  const playSound = useCallback((type: 'takeoff' | 'landing' | 'new') => {
    if (!soundEnabled) return;
    try {
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      gain.gain.value = 0.08;
      if (type === 'takeoff') {
        osc.frequency.value = 800;
        osc.frequency.linearRampToValueAtTime(1200, ctx.currentTime + 0.15);
      } else if (type === 'landing') {
        osc.frequency.value = 1000;
        osc.frequency.linearRampToValueAtTime(600, ctx.currentTime + 0.15);
      } else {
        osc.frequency.value = 600;
      }
      osc.type = 'sine';
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.15);
    } catch {
      // Audio not available
    }
  }, [soundEnabled]);

  const fetchData = useCallback(async () => {
    setIsRefreshing(true);
    const startedAt = performance.now();
    try {
      const { lamin, lamax, lomin, lomax } = selectedRegion;
      const res = await fetch(`/api/flights?lamin=${lamin}&lamax=${lamax}&lomin=${lomin}&lomax=${lomax}`);
      const data = await res.json();
      setFetchLatency(Math.round(performance.now() - startedAt));

      // Pull metadata the API route attaches (source, attempts, latency, lastError).
      const meta: ApiMeta | undefined = data._meta;
      if (meta) setApiMeta(meta);

      if (data.states && Array.isArray(data.states)) {
        const parsed = data.states.map(parseStateVector);
        setFlights(parsed);
        const newStats = calculateStats(parsed);
        setStats(newStats);
        setLastUpdated(new Date());

        if (data._demo || meta?.source === 'demo') {
          setDataSource('demo');
        } else {
          setDataSource('live');
        }

        // Update rolling health window (last 10 outcomes).
        const isLive = !data._demo && meta?.source !== 'demo';
        setRecentResults(prev => [
          ...prev.slice(-9),
          { ok: isLive, ts: Date.now() },
        ]);
        if (isLive) {
          hasShownFallbackToastRef.current = false;
          hasShownFetchErrorToastRef.current = false;
        } else {
          // Surface a non-blocking toast on the FIRST fallback so the user
          // understands why the data looks off — but don't spam every cycle.
          if (!hasShownFallbackToastRef.current) {
            hasShownFallbackToastRef.current = true;
            const reason = meta?.lastError === 'rate_limited'
              ? 'Превышен лимит запросов OpenSky — используются демо-данные'
              : meta?.lastError === 'timeout'
              ? 'OpenSky не отвечает — используются демо-данные'
              : 'API OpenSky недоступен — используются демо-данные';
            toast.warning(reason, { duration: 5000 });
          }
        }

        // Record stats history
        addStatsPoint({
          totalAircraft: newStats.totalAircraft,
          airborne: newStats.airborne,
          avgAltitude: newStats.avgAltitude,
          avgVelocity: newStats.avgVelocity,
        });

        // Detect activity (new flights, takeoffs, landings)
        const prevFlights = prevFlightsRef.current;
        const newFlightsMap = new Map<string, { on_ground: boolean; callsign: string | null; origin_country: string }>();

        let newFlightCount = 0;
        let takeoffCount = 0;
        let landingCount = 0;
        const takeoffEvents: { icao24: string; callsign: string | null; origin_country: string }[] = [];
        const landingEvents: { icao24: string; callsign: string | null; origin_country: string }[] = [];

        for (const f of parsed) {
          newFlightsMap.set(f.icao24, {
            on_ground: f.on_ground,
            callsign: f.callsign,
            origin_country: f.origin_country,
          });

          const prev = prevFlights.get(f.icao24);
          if (!prev) {
            newFlightCount++;
          } else {
            if (prev.on_ground && !f.on_ground) {
              takeoffCount++;
              takeoffEvents.push({ icao24: f.icao24, callsign: f.callsign, origin_country: f.origin_country });
            } else if (!prev.on_ground && f.on_ground) {
              landingCount++;
              landingEvents.push({ icao24: f.icao24, callsign: f.callsign, origin_country: f.origin_country });
            }
          }
        }

        // Emit a single batched "new flights" event instead of spamming N entries.
        // This keeps the feed readable when hundreds of aircraft appear at once
        // (e.g. region change or first load).
        if (newFlightCount > 0) {
          addActivity({
            type: 'new_flight',
            message: newFlightCount === 1
              ? `Новый рейс в регионе`
              : `+${newFlightCount} новых рейсов в регионе`,
          });
          playSound('new');
        }

        // Takeoffs / landings are individually more interesting — emit up to 3 of each.
        for (const e of takeoffEvents.slice(0, 3)) {
          addActivity({
            type: 'ground_to_air',
            message: `${e.callsign ?? e.icao24} (${e.origin_country})`,
            icao24: e.icao24,
            callsign: e.callsign ?? undefined,
          });
        }
        if (takeoffCount > 3) {
          addActivity({
            type: 'ground_to_air',
            message: `+${takeoffCount - 3} ещё взлётов`,
          });
        }
        if (takeoffCount > 0 && takeoffCount <= 3) {
          playSound('takeoff');
        }

        for (const e of landingEvents.slice(0, 3)) {
          addActivity({
            type: 'air_to_ground',
            message: `${e.callsign ?? e.icao24} (${e.origin_country})`,
            icao24: e.icao24,
            callsign: e.callsign ?? undefined,
          });
        }
        if (landingCount > 3) {
          addActivity({
            type: 'air_to_ground',
            message: `+${landingCount - 3} ещё посадок`,
          });
        }
        if (landingCount > 0 && landingCount <= 3) {
          playSound('landing');
        }

        prevFlightsRef.current = newFlightsMap;
      }
    } catch (err) {
      console.error('Failed to fetch flight data:', err);
      setDataSource('demo');
      setFetchLatency(null);
      setRecentResults(prev => [...prev.slice(-9), { ok: false, ts: Date.now() }]);
      if (!hasShownFetchErrorToastRef.current) {
        hasShownFetchErrorToastRef.current = true;
        toast.error('Не удалось загрузить данные о рейсах', { duration: 4000 });
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [selectedRegion, setDataSource, addStatsPoint, addActivity, playSound]);

  refreshTimerRef.current = fetchData;

  const handleTimerRefresh = useCallback(() => {
    refreshTimerRef.current?.();
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Pause periodic auto-refresh while the tab is hidden — saves OpenSky quota
  // and avoids burning CPU/battery when the user isn't looking.
  // When the user comes back, immediately refresh if data is stale.
  useEffect(() => {
    const onVisibility = () => {
      const visible = !document.hidden;
      setIsTabVisible(visible);
      if (visible) {
        const stale = !lastUpdated || Date.now() - lastUpdated.getTime() > STALE_THRESHOLD_MS;
        if (stale) {
          fetchData();
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [fetchData, lastUpdated]);

  // Pause the RefreshTimer entirely while a refresh is in flight or the tab is hidden —
  // otherwise it would keep ticking past 0 and queue redundant fetches.
  const isTimerPaused = isRefreshing || !isTabVisible;

  // Adaptive interval — currently always the active interval because the timer
  // is paused when the tab is hidden anyway. Kept as a variable so future
  // "low-power mode" can lower this without touching the timer component.
  const effectiveInterval = REFRESH_INTERVAL_ACTIVE;

  // Show toast on data source changes (only on first load)
  const hasShownSourceToast = useRef(false);
  useEffect(() => {
    if (!isLoading && !hasShownSourceToast.current) {
      hasShownSourceToast.current = true;
      if (dataSource === 'demo') {
        toast.info('Используются демо-данные — API OpenSky недоступен', { duration: 5000 });
      } else {
        toast.success('Подключение к OpenSky Network установлено', { duration: 3000 });
      }
    }
  }, [dataSource, isLoading]);

  const handleRegionChange = useCallback((region: Region) => {
    setSelectedRegionId(region.id);
    addActivity({
      type: 'region_change',
      message: `Регион: ${region.name}`,
    });
    toast.info(`Регион: ${region.name}`, { duration: 2000 });
  }, [setSelectedRegionId, addActivity]);

  const handleToggleWatchlist = useCallback((icao24: string) => {
    const isInList = watchlist.includes(icao24);
    toggleWatchlist(icao24);
    if (isInList) {
      toast.info('Рейс удалён из избранного', { duration: 1500 });
    } else {
      toast.success('Рейс добавлен в избранное', { duration: 1500 });
    }
  }, [watchlist, toggleWatchlist]);

  const handleMobileNav = useCallback((section: string) => {
    setMobileSection(section);
    const el = document.getElementById(`section-${section}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) return;

      if (e.key === 'r' || e.key === 'R' || e.key === 'к' || e.key === 'К') {
        e.preventDefault();
        fetchData();
      } else if (e.key === '/' || e.key === 's' || e.key === 'S' || e.key === 'ы' || e.key === 'Ы') {
        e.preventDefault();
        const searchInput = document.querySelector<HTMLInputElement>('input[placeholder*="Поиск"]');
        searchInput?.focus();
      } else if (e.key === 'f' || e.key === 'F' || e.key === 'а' || e.key === 'А') {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('opensky:toggle-fullscreen'));
      } else if (e.key === 'e' || e.key === 'E' || e.key === 'у' || e.key === 'У') {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('opensky:export-csv'));
      } else if (e.key >= '1' && e.key <= '6') {
        e.preventDefault();
        const regionIndex = parseInt(e.key) - 1;
        if (regionIndex < REGIONS.length) handleRegionChange(REGIONS[regionIndex]);
      } else if (e.key === 'Escape') {
        setSelectedFlight(null);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [fetchData, handleRegionChange]);

  const mapFlights = useMemo(() => flights.map(f => ({
    icao24: f.icao24,
    callsign: f.callsign,
    origin_country: f.origin_country,
    longitude: f.longitude,
    latitude: f.latitude,
    baro_altitude: f.baro_altitude,
    on_ground: f.on_ground,
    velocity: f.velocity,
    true_track: f.true_track,
    vertical_rate: f.vertical_rate,
    squawk: f.squawk,
  })), [flights]);

  // Apply filters
  const filteredFlights = useMemo(() => {
    return mapFlights.filter(f => {
      const alt = f.baro_altitude ?? 0;
      const vel = f.velocity !== null ? f.velocity * 3.6 : 0;
      const vr = f.vertical_rate ?? 0;

      if (alt < activeFilters.minAltitude || alt > activeFilters.maxAltitude) return false;
      if (vel < activeFilters.minVelocity || vel > activeFilters.maxVelocity) return false;
      if (activeFilters.country !== 'all' && f.origin_country !== activeFilters.country) return false;
      if (activeFilters.onlyAirborne && f.on_ground) return false;
      if (activeFilters.onlyClimbing && vr <= 0.5) return false;
      if (activeFilters.onlyDescending && vr >= -0.5) return false;

      return true;
    });
  }, [mapFlights, activeFilters]);

  // Get unique countries for filter dropdown
  const countries = useMemo(() => {
    const set = new Set(flights.map(f => f.origin_country));
    return Array.from(set).sort();
  }, [flights]);

  // Compute heading distribution for radar chart
  const headingDistribution = useMemo(() => {
    const dirs = [
      { direction: 'С', min: 337.5, max: 360 },
      { direction: 'С', min: 0, max: 22.5 },
      { direction: 'СВ', min: 22.5, max: 67.5 },
      { direction: 'В', min: 67.5, max: 112.5 },
      { direction: 'ЮВ', min: 112.5, max: 157.5 },
      { direction: 'Ю', min: 157.5, max: 202.5 },
      { direction: 'ЮЗ', min: 202.5, max: 247.5 },
      { direction: 'З', min: 247.5, max: 292.5 },
      { direction: 'СЗ', min: 292.5, max: 337.5 },
    ];
    const withFlights = mapFlights.filter(f => f.true_track !== null && !f.on_ground);
    return dirs.map(d => ({
      direction: d.direction,
      count: withFlights.filter(f => {
        const t = f.true_track!;
        if (d.min > d.max) {
          return t >= d.min || t < d.max;
        }
        return t >= d.min && t < d.max;
      }).length,
    }));
  }, [mapFlights]);

  const regionBounds = {
    lamin: Number(selectedRegion.lamin),
    lamax: Number(selectedRegion.lamax),
    lomin: Number(selectedRegion.lomin),
    lomax: Number(selectedRegion.lomax),
  };

  return (
    <div className="min-h-screen bg-tracker-bg text-tracker-text flex flex-col pb-16 md:pb-0">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-tracker-surface/95 backdrop-blur-md border-b border-tracker-border/30">
        <div className="max-w-[1400px] mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <motion.div
              className="bg-tracker-accent/10 p-2 rounded-lg border border-tracker-accent/20"
              whileHover={{ scale: 1.05, rotate: 5 }}
              transition={{ type: 'spring', stiffness: 400 }}
            >
              <Plane className="h-6 w-6 text-tracker-accent" />
            </motion.div>
            <div>
              <h1 className="text-lg font-bold text-tracker-text leading-tight flex items-center gap-2">
                OpenSky Tracker
                <span className="flex items-center gap-1 text-[10px] text-tracker-accent font-normal bg-tracker-accent/10 px-1.5 py-0.5 rounded-full border border-tracker-accent/30">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-tracker-accent opacity-75" />
                    <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-tracker-accent" />
                  </span>
                  LIVE
                </span>
              </h1>
              <p className="text-xs text-tracker-muted hidden sm:block">
                Мониторинг воздушного трафика в реальном времени
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden md:flex items-center gap-2">
              <RefreshTimer
                intervalMs={effectiveInterval}
                onRefresh={handleTimerRefresh}
                lastUpdated={lastUpdated}
                isRefreshing={isRefreshing}
                paused={isTimerPaused}
              />
            </div>

            {lastUpdated && (
              <div className="hidden sm:flex items-center gap-1.5 text-xs text-tracker-muted">
                <Clock className="h-3.5 w-3.5" />
                {lastUpdated.toLocaleTimeString('ru-RU')}
                <span className="text-gray-600">·</span>
                <DataAgeBadge lastUpdated={lastUpdated} />
              </div>
            )}

            <NetworkStatus
              isRefreshing={isRefreshing}
              lastUpdated={lastUpdated}
              dataSource={dataSource}
              latency={fetchLatency}
              successRate={recentResults.length > 0 ? recentResults.filter(r => r.ok).length / recentResults.length : null}
              attempts={apiMeta?.attempts ?? null}
            />

            <NotificationSettings
              soundEnabled={soundEnabled}
              onToggleSound={toggleSound}
            />

            <ThemeToggle />

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                window.dispatchEvent(new KeyboardEvent('keydown', { key: '?' }));
              }}
              className="border-tracker-border/50 text-tracker-accent hover:text-tracker-text hover:bg-tracker-accent/10"
              title="Горячие клавиши (?)"
            >
              <Keyboard className="h-4 w-4" />
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={fetchData}
              disabled={isRefreshing}
              className="border-tracker-border/50 text-tracker-accent hover:text-tracker-text hover:bg-tracker-accent/10"
            >
              <RefreshCw className={`h-4 w-4 sm:mr-1 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Обновить</span>
            </Button>
            <a
              href="https://opensky-network.org/"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:flex items-center gap-1 text-xs text-tracker-accent hover:text-tracker-accent-dim transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              OpenSky
            </a>
          </div>
        </div>

        {/* Region Selector */}
        <div className="max-w-[1400px] mx-auto px-4 pb-2">
          <RegionSelector
            selectedRegion={selectedRegionId}
            onRegionChange={handleRegionChange}
          />
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-[1400px] mx-auto px-4 py-4 space-y-4 flex-1 w-full">
        {/* Stats Cards */}
        <div id="section-stats">
          <ErrorBoundary label="Статистика">
            <StatsCards
              totalAircraft={stats?.totalAircraft ?? 0}
              airborne={stats?.airborne ?? 0}
              onGround={stats?.onGround ?? 0}
              countries={stats?.countries ?? 0}
              avgAltitude={stats?.avgAltitude ?? 0}
              avgVelocity={stats?.avgVelocity ?? 0}
              isLoading={isLoading}
              statsHistory={statsHistory}
            />
          </ErrorBoundary>
        </div>

        {/* Flight Map */}
        <div id="section-map">
          <ErrorBoundary label="Карта">
            <FlightMap
              flights={filteredFlights}
              regionBounds={regionBounds}
              regionId={selectedRegionId}
              onFlightClick={(flight) => setSelectedFlight(flight)}
              showAirports={showAirports}
              onToggleAirports={toggleAirports}
            />
          </ErrorBoundary>
        </div>

        {/* Advanced Filters */}
        <AdvancedFilters
          countries={countries}
          onFilterChange={setActiveFilters}
          totalFlights={mapFlights.length}
          filteredCount={filteredFlights.length}
        />

        {/* Charts + Watchlist + Activity Feed row */}
        {stats && (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-4" id="section-watchlist">
            <div className="lg:col-span-3">
              <ErrorBoundary label="Графики">
                <Charts
                  topCountries={stats.topCountries}
                  altitudeDistribution={stats.altitudeDistribution}
                  velocityDistribution={stats.velocityDistribution}
                  airborne={stats.airborne}
                  onGround={stats.onGround}
                  isLoading={isLoading}
                  headingDistribution={headingDistribution}
                />
              </ErrorBoundary>
            </div>
            <div className="lg:col-span-1 space-y-4">
              <ErrorBoundary label="Избранное">
                <Watchlist
                  flights={filteredFlights}
                  watchlist={watchlist}
                  onToggleWatchlist={handleToggleWatchlist}
                  onFlightClick={(flight) => setSelectedFlight(flight)}
                />
              </ErrorBoundary>
              <ErrorBoundary label="Лента событий">
                <ActivityFeed
                  activities={activityFeed}
                  onClear={clearActivity}
                />
              </ErrorBoundary>
            </div>
          </div>
        )}

        {/* Flight Table */}
        <div id="section-table">
          <ErrorBoundary label="Таблица рейсов">
            <FlightTable
              flights={filteredFlights}
              isLoading={isLoading}
              onFlightClick={(flight) => setSelectedFlight(flight)}
              watchlist={watchlist}
              onToggleWatchlist={handleToggleWatchlist}
            />
          </ErrorBoundary>
        </div>
      </main>

      {/* Footer */}
      <footer className="mt-auto border-t border-tracker-border/20 bg-tracker-surface/80 hidden md:block">
        <div className="max-w-[1400px] mx-auto px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="text-xs text-tracker-muted">
            Данные предоставлены{' '}
            <a
              href="https://opensky-network.org/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-tracker-accent hover:text-tracker-accent-dim underline"
            >
              OpenSky Network
            </a>
            . Обновление каждые {effectiveInterval / 1000} секунд. Регион: {selectedRegion.name}
          </div>
          <div className="text-xs text-tracker-muted/60 flex items-center gap-3">
            <span>Нажмите <kbd className="px-1 py-0.5 text-[10px] bg-tracker-card rounded border border-tracker-border/50">?</kbd> для горячих клавиш</span>
            <span>OpenSky Tracker &copy; {new Date().getFullYear()}</span>
          </div>
        </div>
      </footer>

      {/* Flight Detail Dialog */}
      <Dialog open={!!selectedFlight} onOpenChange={() => setSelectedFlight(null)}>
        <DialogContent className="bg-tracker-card border-tracker-border/50 text-tracker-text max-w-2xl max-h-[90vh] overflow-y-auto" aria-describedby="flight-detail-description">
          <DialogHeader>
            <DialogTitle className="text-tracker-accent flex items-center gap-2">
              <p id="flight-detail-description" className="sr-only">Подробная информация о рейсе</p>
              <Plane className="h-5 w-5" />
              {selectedFlight?.callsign ?? selectedFlight?.icao24 ?? 'Рейс'}
            </DialogTitle>
          </DialogHeader>
          <AnimatePresence mode="wait">
            {selectedFlight && (
              <motion.div
                key={selectedFlight.icao24}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.2 }}
                className="space-y-4"
              >
                <FlightDetail flight={selectedFlight} />
                <AltitudeProfile flight={selectedFlight} />
              </motion.div>
            )}
          </AnimatePresence>
        </DialogContent>
      </Dialog>

      {/* Keyboard Shortcuts Overlay */}
      <KeyboardShortcuts />

      {/* Mobile Bottom Navigation */}
      <MobileNav
        activeSection={mobileSection}
        onNavigate={handleMobileNav}
      />
    </div>
  );
}
