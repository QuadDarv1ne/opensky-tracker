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
import KeyboardShortcuts from '@/components/keyboard-shortcuts';
import AdvancedFilters, { DEFAULT_FILTERS, type FilterState } from '@/components/advanced-filters';
import NetworkStatus from '@/components/network-status';
import MobileNav from '@/components/mobile-nav';
import { calculateStats, type StateVector, type FlightStats } from '@/lib/opensky';
import { Plane, RefreshCw, Radio, Clock, ExternalLink, Zap, Keyboard } from 'lucide-react';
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
  };
}

const REFRESH_INTERVAL = 30000;

export default function Home() {
  const [flights, setFlights] = useState<StateVector[]>([]);
  const [stats, setStats] = useState<FlightStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [selectedFlight, setSelectedFlight] = useState<SelectedFlight | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedRegion, setSelectedRegion] = useState<Region>(REGIONS[0]);
  const [dataSource, setDataSource] = useState<'live' | 'demo'>('live');
  const [watchlist, setWatchlist] = useState<string[]>([]);
  const [activeFilters, setActiveFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [mobileSection, setMobileSection] = useState('map');
  const refreshTimerRef = useRef<(() => void) | null>(null);

  const fetchData = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const { lamin, lamax, lomin, lomax } = selectedRegion;
      const res = await fetch(`/api/flights?lamin=${lamin}&lamax=${lamax}&lomin=${lomin}&lomax=${lomax}`);
      const data = await res.json();

      if (data.states && Array.isArray(data.states)) {
        const parsed = data.states.map(parseStateVector);
        setFlights(parsed);
        setStats(calculateStats(parsed));
        setLastUpdated(new Date());

        if (data._demo) {
          setDataSource('demo');
        } else {
          setDataSource('live');
        }
      }
    } catch (err) {
      console.error('Failed to fetch flight data:', err);
      setDataSource('demo');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [selectedRegion]);

  refreshTimerRef.current = fetchData;

  const handleTimerRefresh = useCallback(() => {
    refreshTimerRef.current?.();
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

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
    setSelectedRegion(region);
    toast.info(`Регион: ${region.name}`, { duration: 2000 });
  }, []);

  const handleToggleWatchlist = useCallback((icao24: string) => {
    setWatchlist(prev => {
      if (prev.includes(icao24)) {
        toast.info('Рейс удалён из избранного', { duration: 1500 });
        return prev.filter(id => id !== icao24);
      }
      toast.success('Рейс добавлен в избранное', { duration: 1500 });
      return [...prev, icao24];
    });
  }, []);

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

      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        fetchData();
      } else if (e.key === '/' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        const searchInput = document.querySelector<HTMLInputElement>('input[placeholder*="Поиск"]');
        searchInput?.focus();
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

  const mapFlights = flights.map(f => ({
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
  }));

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

  const regionBounds = {
    lamin: Number(selectedRegion.lamin),
    lamax: Number(selectedRegion.lamax),
    lomin: Number(selectedRegion.lomin),
    lomax: Number(selectedRegion.lomax),
  };

  return (
    <div className="min-h-screen bg-[#060e1e] text-white flex flex-col pb-16 md:pb-0">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-[#0a1628]/95 backdrop-blur-md border-b border-cyan-900/30">
        <div className="max-w-[1400px] mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <motion.div
              className="bg-cyan-500/10 p-2 rounded-lg border border-cyan-500/20"
              whileHover={{ scale: 1.05, rotate: 5 }}
              transition={{ type: 'spring', stiffness: 400 }}
            >
              <Plane className="h-6 w-6 text-cyan-400" />
            </motion.div>
            <div>
              <h1 className="text-lg font-bold text-white leading-tight">
                OpenSky Tracker
              </h1>
              <p className="text-xs text-gray-400 hidden sm:block">
                Мониторинг воздушного трафика в реальном времени
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden md:flex items-center gap-2">
              <RefreshTimer
                intervalMs={REFRESH_INTERVAL}
                onRefresh={handleTimerRefresh}
                lastUpdated={lastUpdated}
                isRefreshing={isRefreshing}
              />
            </div>

            {lastUpdated && (
              <div className="hidden sm:flex items-center gap-1.5 text-xs text-gray-400">
                <Clock className="h-3.5 w-3.5" />
                {lastUpdated.toLocaleTimeString('ru-RU')}
              </div>
            )}

            <NetworkStatus
              isRefreshing={isRefreshing}
              lastUpdated={lastUpdated}
              dataSource={dataSource}
            />

            <ThemeToggle />

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                window.dispatchEvent(new KeyboardEvent('keydown', { key: '?' }));
              }}
              className="border-cyan-900/50 text-cyan-300 hover:text-white hover:bg-cyan-900/50"
              title="Горячие клавиши (?)"
            >
              <Keyboard className="h-4 w-4" />
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={fetchData}
              disabled={isRefreshing}
              className="border-cyan-900/50 text-cyan-300 hover:text-white hover:bg-cyan-900/50"
            >
              <RefreshCw className={`h-4 w-4 sm:mr-1 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Обновить</span>
            </Button>
            <a
              href="https://opensky-network.org/"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300 transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              OpenSky
            </a>
          </div>
        </div>

        {/* Region Selector */}
        <div className="max-w-[1400px] mx-auto px-4 pb-2">
          <RegionSelector
            selectedRegion={selectedRegion.id}
            onRegionChange={handleRegionChange}
          />
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-[1400px] mx-auto px-4 py-4 space-y-4 flex-1 w-full">
        {/* Stats Cards */}
        <div id="section-stats">
          <StatsCards
            totalAircraft={stats?.totalAircraft ?? 0}
            airborne={stats?.airborne ?? 0}
            onGround={stats?.onGround ?? 0}
            countries={stats?.countries ?? 0}
            avgAltitude={stats?.avgAltitude ?? 0}
            avgVelocity={stats?.avgVelocity ?? 0}
            isLoading={isLoading}
          />
        </div>

        {/* Flight Map */}
        <div id="section-map">
          <FlightMap
            flights={filteredFlights}
            regionBounds={regionBounds}
            regionId={selectedRegion.id}
            onFlightClick={(flight) => setSelectedFlight(flight)}
          />
        </div>

        {/* Advanced Filters */}
        <AdvancedFilters
          countries={countries}
          onFilterChange={setActiveFilters}
          totalFlights={mapFlights.length}
          filteredCount={filteredFlights.length}
        />

        {/* Charts + Watchlist row */}
        {stats && (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-4" id="section-watchlist">
            <div className="lg:col-span-3">
              <Charts
                topCountries={stats.topCountries}
                altitudeDistribution={stats.altitudeDistribution}
                velocityDistribution={stats.velocityDistribution}
                airborne={stats.airborne}
                onGround={stats.onGround}
                isLoading={isLoading}
              />
            </div>
            <div className="lg:col-span-1">
              <Watchlist
                flights={filteredFlights}
                watchlist={watchlist}
                onToggleWatchlist={handleToggleWatchlist}
                onFlightClick={(flight) => setSelectedFlight(flight)}
              />
            </div>
          </div>
        )}

        {/* Flight Table */}
        <div id="section-table">
          <FlightTable
            flights={filteredFlights}
            isLoading={isLoading}
            onFlightClick={(flight) => setSelectedFlight(flight)}
            watchlist={watchlist}
            onToggleWatchlist={handleToggleWatchlist}
          />
        </div>
      </main>

      {/* Footer */}
      <footer className="mt-auto border-t border-cyan-900/20 bg-[#0a1628]/80 hidden md:block">
        <div className="max-w-[1400px] mx-auto px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="text-xs text-gray-500">
            Данные предоставлены{' '}
            <a
              href="https://opensky-network.org/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-cyan-500 hover:text-cyan-400 underline"
            >
              OpenSky Network
            </a>
            . Обновление каждые 30 секунд. Регион: {selectedRegion.name}
          </div>
          <div className="text-xs text-gray-600 flex items-center gap-3">
            <span>Нажмите <kbd className="px-1 py-0.5 text-[10px] bg-gray-800 rounded border border-gray-700">?</kbd> для горячих клавиш</span>
            <span>OpenSky Tracker &copy; {new Date().getFullYear()}</span>
          </div>
        </div>
      </footer>

      {/* Flight Detail Dialog */}
      <Dialog open={!!selectedFlight} onOpenChange={() => setSelectedFlight(null)}>
        <DialogContent className="bg-[#0d1f3c] border-cyan-900/50 text-white max-w-2xl max-h-[90vh] overflow-y-auto" aria-describedby="flight-detail-description">
          <DialogHeader>
            <DialogTitle className="text-cyan-300 flex items-center gap-2">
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
