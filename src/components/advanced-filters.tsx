'use client';

import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Filter, X, Plane, Mountain, Gauge, Globe, RotateCcw } from 'lucide-react';

interface AdvancedFiltersProps {
  countries: string[];
  onFilterChange: (filters: FilterState) => void;
  totalFlights: number;
  filteredCount: number;
}

export interface FilterState {
  minAltitude: number;
  maxAltitude: number;
  minVelocity: number;
  maxVelocity: number;
  country: string;
  onlyAirborne: boolean;
  onlyClimbing: boolean;
  onlyDescending: boolean;
}

export const DEFAULT_FILTERS: FilterState = {
  minAltitude: 0,
  maxAltitude: 15000,
  minVelocity: 0,
  maxVelocity: 1100,
  country: 'all',
  onlyAirborne: false,
  onlyClimbing: false,
  onlyDescending: false,
};

export function applyFilters(
  flights: {
    icao24: string;
    callsign: string | null;
    origin_country: string;
    baro_altitude: number | null;
    on_ground: boolean;
    velocity: number | null;
    vertical_rate: number | null;
  }[],
  filters: FilterState
) {
  return flights.filter(f => {
    const alt = f.baro_altitude ?? 0;
    const vel = f.velocity !== null ? f.velocity * 3.6 : 0;
    const vr = f.vertical_rate ?? 0;

    if (alt < filters.minAltitude || alt > filters.maxAltitude) return false;
    if (vel < filters.minVelocity || vel > filters.maxVelocity) return false;
    if (filters.country !== 'all' && f.origin_country !== filters.country) return false;
    if (filters.onlyAirborne && f.on_ground) return false;
    if (filters.onlyClimbing && vr <= 0.5) return false;
    if (filters.onlyDescending && vr >= -0.5) return false;

    return true;
  });
}

export default function AdvancedFilters({ countries, onFilterChange, totalFlights, filteredCount }: AdvancedFiltersProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);

  const updateFilter = useCallback(<K extends keyof FilterState>(key: K, value: FilterState[K]) => {
    setFilters(prev => {
      const next = { ...prev, [key]: value };
      onFilterChange(next);
      return next;
    });
  }, [onFilterChange]);

  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
    onFilterChange(DEFAULT_FILTERS);
  }, [onFilterChange]);

  const activeCount = Object.entries(filters).filter(([key, val]) => {
    if (key === 'minAltitude') return val !== 0;
    if (key === 'maxAltitude') return val !== 15000;
    if (key === 'minVelocity') return val !== 0;
    if (key === 'maxVelocity') return val !== 1100;
    if (key === 'country') return val !== 'all';
    return val === true;
  }).length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Card className="bg-tracker-card/80 backdrop-blur-sm border-tracker-border/30">
        <CardHeader className="py-2 px-4">
          <div className="flex items-center justify-between">
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="flex items-center gap-2 text-sm text-cyan-300 hover:text-cyan-200 transition-colors"
            >
              <Filter className="h-4 w-4" />
              <span className="font-semibold">Расширенные фильтры</span>
              {activeCount > 0 && (
                <Badge className="bg-cyan-600 text-white text-[10px] h-5 px-1.5">
                  {activeCount}
                </Badge>
              )}
            </button>
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-400">
                {filteredCount.toLocaleString()} / {totalFlights.toLocaleString()}
              </span>
              {activeCount > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={resetFilters}
                  className="h-6 text-xs text-gray-400 hover:text-white"
                >
                  <RotateCcw className="h-3 w-3 mr-1" />
                  Сброс
                </Button>
              )}
            </div>
          </div>
        </CardHeader>

        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="overflow-hidden"
            >
              <CardContent className="px-4 pb-4 pt-0">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {/* Altitude Range */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-xs text-gray-400">
                      <Mountain className="h-3.5 w-3.5 text-rose-400" />
                      Высота: {((filters.minAltitude) / 1000).toFixed(0)}–{((filters.maxAltitude) / 1000).toFixed(0)} км
                    </div>
                    <Slider
                      value={[filters.minAltitude, filters.maxAltitude]}
                      onValueChange={([min, max]) => {
                        updateFilter('minAltitude', min);
                        updateFilter('maxAltitude', max);
                      }}
                      min={0}
                      max={15000}
                      step={500}
                    />
                  </div>

                  {/* Velocity Range */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-xs text-gray-400">
                      <Gauge className="h-3.5 w-3.5 text-sky-400" />
                      Скорость: {filters.minVelocity}–{filters.maxVelocity} км/ч
                    </div>
                    <Slider
                      value={[filters.minVelocity, filters.maxVelocity]}
                      onValueChange={([min, max]) => {
                        updateFilter('minVelocity', min);
                        updateFilter('maxVelocity', max);
                      }}
                      min={0}
                      max={1100}
                      step={50}
                    />
                  </div>

                  {/* Country */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-xs text-gray-400">
                      <Globe className="h-3.5 w-3.5 text-purple-400" />
                      Страна
                    </div>
                    <Select
                      value={filters.country}
                      onValueChange={val => updateFilter('country', val)}
                    >
                      <SelectTrigger className="h-8 text-xs bg-tracker-surface border-tracker-border/50 text-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-tracker-card border-tracker-border/50 max-h-48">
                        <SelectItem value="all" className="text-gray-300 text-xs">Все страны</SelectItem>
                        {countries.filter(c => c.trim() !== '').map(c => (
                          <SelectItem key={c} value={c} className="text-gray-300 text-xs">{c}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Quick Filters */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-xs text-gray-400">
                      <Plane className="h-3.5 w-3.5 text-emerald-400" />
                      Быстрые фильтры
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        onClick={() => updateFilter('onlyAirborne', !filters.onlyAirborne)}
                        className={`px-2 py-1 rounded text-[11px] border transition-colors ${
                          filters.onlyAirborne
                            ? 'bg-emerald-600/30 border-emerald-600/50 text-emerald-300'
                            : 'bg-gray-800/30 border-gray-700/50 text-gray-400 hover:text-gray-300'
                        }`}
                      >
                        Только в воздухе
                      </button>
                      <button
                        onClick={() => updateFilter('onlyClimbing', !filters.onlyClimbing)}
                        className={`px-2 py-1 rounded text-[11px] border transition-colors ${
                          filters.onlyClimbing
                            ? 'bg-emerald-600/30 border-emerald-600/50 text-emerald-300'
                            : 'bg-gray-800/30 border-gray-700/50 text-gray-400 hover:text-gray-300'
                        }`}
                      >
                        Набор высоты
                      </button>
                      <button
                        onClick={() => updateFilter('onlyDescending', !filters.onlyDescending)}
                        className={`px-2 py-1 rounded text-[11px] border transition-colors ${
                          filters.onlyDescending
                            ? 'bg-rose-600/30 border-rose-600/50 text-rose-300'
                            : 'bg-gray-800/30 border-gray-700/50 text-gray-400 hover:text-gray-300'
                        }`}
                      >
                        Снижение
                      </button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>
    </motion.div>
  );
}
