'use client';

import { useState, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Star, X, Plane, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface WatchlistFlight {
  icao24: string;
  callsign: string | null;
  origin_country: string;
  baro_altitude: number | null;
  on_ground: boolean;
  velocity: number | null;
  addedAt: number;
}

interface DbWatchlistItem {
  id: string;
  icao24: string;
  callsign: string | null;
  addedAt: string;
}

interface WatchlistProps {
  flights: {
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
  }[];
  watchlist: string[];
  onToggleWatchlist: (icao24: string) => void;
  onFlightClick?: (flight: WatchlistProps['flights'][0]) => void;
}

export default function Watchlist({ flights, watchlist, onToggleWatchlist, onFlightClick }: WatchlistProps) {
  const [dbItems, setDbItems] = useState<DbWatchlistItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Load persisted watchlist from DB on mount
  useEffect(() => {
    let cancelled = false;
    fetch('/api/watchlist')
      .then(r => r.json())
      .then(data => {
        if (!cancelled) {
          setDbItems(data.items ?? []);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  const syncToDb = useCallback(async (icao24: string, callsign: string | null, adding: boolean) => {
    if (adding) {
      await fetch('/api/watchlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ icao24, callsign }),
      });
    } else {
      await fetch('/api/watchlist', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ icao24 }),
      });
    }
    // Refresh list
    try {
      const res = await fetch('/api/watchlist');
      const data = await res.json();
      setDbItems(data.items ?? []);
    } catch { /* ignore */ }
  }, []);

  const handleToggle = useCallback(async (icao24: string, flight: { callsign: string | null }) => {
    const isInList = watchlist.includes(icao24);
    onToggleWatchlist(icao24);
    await syncToDb(icao24, flight.callsign, !isInList);
  }, [watchlist, onToggleWatchlist, syncToDb]);

  const watchedFlights = flights.filter(f => watchlist.includes(f.icao24));

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.3 }}
    >
      <Card className="bg-tracker-card/80 backdrop-blur-sm border-tracker-border/30 dark:bg-tracker-card/80">
        <CardHeader className="pb-2">
          <CardTitle className="text-white text-sm flex items-center gap-2">
            <Star className="h-4 w-4 text-amber-400" />
            Избранное
            <Badge variant="outline" className="text-amber-400 border-amber-600/30 bg-amber-950/30 text-xs">
              {watchlist.length}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-6">
              <Loader2 className="h-5 w-5 text-cyan-400 animate-spin" />
            </div>
          ) : watchedFlights.length === 0 ? (
            <div className="text-center py-6 text-gray-500 text-sm">
              <Star className="h-8 w-8 mx-auto mb-2 opacity-30" />
              <p>Нажмите ★ в таблице, чтобы добавить рейс</p>
            </div>
          ) : (
            <ScrollArea className="max-h-[200px]">
              <div className="space-y-1.5">
                <AnimatePresence>
                  {watchedFlights.map((flight) => (
                    <motion.div
                      key={flight.icao24}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20, height: 0 }}
                      transition={{ duration: 0.2 }}
                      className="flex items-center gap-2 p-2 rounded-lg bg-cyan-950/30 hover:bg-cyan-900/30 cursor-pointer transition-colors group"
                      onClick={() => onFlightClick?.(flight)}
                    >
                      <Plane className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm text-white font-mono truncate">
                          {flight.callsign ?? flight.icao24}
                        </div>
                        <div className="text-xs text-gray-400">
                          {flight.origin_country}
                          {flight.baro_altitude !== null && ` · ${Math.round(flight.baro_altitude).toLocaleString()} м`}
                          {flight.velocity !== null && ` · ${Math.round(flight.velocity * 3.6)} км/ч`}
                        </div>
                      </div>
                      {flight.on_ground ? (
                        <Badge variant="outline" className="text-amber-400 border-amber-600/30 bg-amber-950/30 text-[10px] shrink-0">
                          Земля
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-emerald-400 border-emerald-600/30 bg-emerald-950/30 text-[10px] shrink-0">
                          В воздухе
                        </Badge>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0 text-gray-500 hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggle(flight.icao24, flight);
                        }}
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}