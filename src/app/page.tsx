'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import FlightMap from '@/components/flight-map';
import StatsCards from '@/components/stats-cards';
import FlightTable from '@/components/flight-table';
import Charts from '@/components/charts';
import { calculateStats, type StateVector, type FlightStats } from '@/lib/opensky';
import { Plane, RefreshCw, Radio, Clock, ExternalLink } from 'lucide-react';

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

export default function Home() {
  const [flights, setFlights] = useState<StateVector[]>([]);
  const [stats, setStats] = useState<FlightStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [selectedFlight, setSelectedFlight] = useState<SelectedFlight | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchData = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const res = await fetch('/api/flights');
      const data = await res.json();

      if (data.states && Array.isArray(data.states)) {
        const parsed = data.states.map(parseStateVector);
        setFlights(parsed);
        setStats(calculateStats(parsed));
        setLastUpdated(new Date());
      }
    } catch (err) {
      console.error('Failed to fetch flight data:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, [fetchData]);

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

  return (
    <div className="min-h-screen bg-[#060e1e] text-white">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-[#0a1628]/95 backdrop-blur-md border-b border-cyan-900/30">
        <div className="max-w-[1400px] mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-cyan-500/10 p-2 rounded-lg border border-cyan-500/20">
              <Plane className="h-6 w-6 text-cyan-400" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white leading-tight">
                OpenSky Tracker
              </h1>
              <p className="text-xs text-gray-400">
                Мониторинг воздушного трафика в реальном времени
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {lastUpdated && (
              <div className="hidden sm:flex items-center gap-1.5 text-xs text-gray-400">
                <Clock className="h-3.5 w-3.5" />
                {lastUpdated.toLocaleTimeString('ru-RU')}
              </div>
            )}
            <div className="flex items-center gap-1">
              <Radio className="h-3.5 w-3.5 text-emerald-400 animate-pulse" />
              <span className="text-xs text-emerald-400">Live</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchData}
              disabled={isRefreshing}
              className="border-cyan-900/50 text-cyan-300 hover:text-white hover:bg-cyan-900/50"
            >
              <RefreshCw className={`h-4 w-4 mr-1 ${isRefreshing ? 'animate-spin' : ''}`} />
              Обновить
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
      </header>

      {/* Main Content */}
      <main className="max-w-[1400px] mx-auto px-4 py-4 space-y-4">
        {/* Stats Cards */}
        <StatsCards
          totalAircraft={stats?.totalAircraft ?? 0}
          airborne={stats?.airborne ?? 0}
          onGround={stats?.onGround ?? 0}
          countries={stats?.countries ?? 0}
          avgAltitude={stats?.avgAltitude ?? 0}
          avgVelocity={stats?.avgVelocity ?? 0}
          isLoading={isLoading}
        />

        {/* Flight Map */}
        <FlightMap
          flights={mapFlights}
          onFlightClick={(flight) => setSelectedFlight(flight)}
        />

        {/* Charts */}
        {stats && (
          <Charts
            topCountries={stats.topCountries}
            altitudeDistribution={stats.altitudeDistribution}
            velocityDistribution={stats.velocityDistribution}
            airborne={stats.airborne}
            onGround={stats.onGround}
            isLoading={isLoading}
          />
        )}

        {/* Flight Table */}
        <FlightTable flights={mapFlights} isLoading={isLoading} />
      </main>

      {/* Footer */}
      <footer className="mt-auto border-t border-cyan-900/20 bg-[#0a1628]/80">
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
            . Обновление каждые 30 секунд.
          </div>
          <div className="text-xs text-gray-600">
            OpenSky Tracker &copy; {new Date().getFullYear()}
          </div>
        </div>
      </footer>

      {/* Flight Detail Dialog */}
      <Dialog open={!!selectedFlight} onOpenChange={() => setSelectedFlight(null)}>
        <DialogContent className="bg-[#0d1f3c] border-cyan-900/50 text-white max-w-md">
          <DialogHeader>
            <DialogTitle className="text-cyan-300 flex items-center gap-2">
              <Plane className="h-5 w-5" />
              {selectedFlight?.callsign ?? selectedFlight?.icao24 ?? 'Рейс'}
            </DialogTitle>
          </DialogHeader>
          {selectedFlight && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-xs text-gray-400">ICAO24</div>
                  <div className="text-sm font-mono text-white">{selectedFlight.icao24}</div>
                </div>
                <div>
                  <div className="text-xs text-gray-400">Позывной</div>
                  <div className="text-sm font-mono text-white">
                    {selectedFlight.callsign ?? '—'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-gray-400">Страна</div>
                  <div className="text-sm text-white">{selectedFlight.origin_country}</div>
                </div>
                <div>
                  <div className="text-xs text-gray-400">Статус</div>
                  {selectedFlight.on_ground ? (
                    <Badge variant="outline" className="text-amber-400 border-amber-600/30 bg-amber-950/30">
                      На земле
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-emerald-400 border-emerald-600/30 bg-emerald-950/30">
                      В воздухе
                    </Badge>
                  )}
                </div>
              </div>

              <Separator className="bg-cyan-900/30" />

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-xs text-gray-400">Высота</div>
                  <div className="text-sm text-white font-mono">
                    {selectedFlight.baro_altitude !== null
                      ? `${Math.round(selectedFlight.baro_altitude).toLocaleString()} м`
                      : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-gray-400">Скорость</div>
                  <div className="text-sm text-white font-mono">
                    {selectedFlight.velocity !== null
                      ? `${Math.round(selectedFlight.velocity * 3.6)} км/ч`
                      : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-gray-400">Курс</div>
                  <div className="text-sm text-white font-mono">
                    {selectedFlight.true_track !== null
                      ? `${Math.round(selectedFlight.true_track)}°`
                      : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-gray-400">Верт. скорость</div>
                  <div className="text-sm font-mono">
                    {selectedFlight.vertical_rate !== null ? (
                      <span
                        className={
                          selectedFlight.vertical_rate > 0
                            ? 'text-emerald-400'
                            : selectedFlight.vertical_rate < 0
                            ? 'text-rose-400'
                            : 'text-white'
                        }
                      >
                        {selectedFlight.vertical_rate > 0 ? '+' : ''}
                        {Math.round(selectedFlight.vertical_rate)} м/с
                      </span>
                    ) : (
                      <span className="text-gray-500">—</span>
                    )}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-gray-400">Широта</div>
                  <div className="text-sm text-white font-mono">
                    {selectedFlight.latitude !== null
                      ? selectedFlight.latitude.toFixed(4)
                      : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-gray-400">Долгота</div>
                  <div className="text-sm text-white font-mono">
                    {selectedFlight.longitude !== null
                      ? selectedFlight.longitude.toFixed(4)
                      : '—'}
                  </div>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
