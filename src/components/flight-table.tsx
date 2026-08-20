'use client';

import { useState, useMemo, useCallback, useEffect, memo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Search, Plane, ArrowUpDown, ArrowUp, ArrowDown, Download, ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { motion, AnimatePresence } from 'framer-motion';

interface FlightTableProps {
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
  isLoading: boolean;
  onFlightClick?: (flight: FlightTableProps['flights'][0]) => void;
  watchlist?: string[];
  onToggleWatchlist?: (icao24: string) => void;
}

type SortField = 'callsign' | 'origin_country' | 'altitude' | 'velocity' | 'vertical_rate';
type SortDir = 'asc' | 'desc';

function SortIcon({ field, currentField, currentDir }: { field: SortField; currentField: SortField; currentDir: SortDir }) {
  if (currentField !== field) return <ArrowUpDown className="h-3 w-3 ml-1 opacity-30" />;
  return currentDir === 'asc' ? (
    <ArrowUp className="h-3 w-3 ml-1 text-cyan-400" />
  ) : (
    <ArrowDown className="h-3 w-3 ml-1 text-cyan-400" />
  );
}

const PAGE_SIZE = 50;

type FlightRow = FlightTableProps['flights'][0];

const FlightTableRow = memo(function FlightTableRow({
  flight,
  isWatched,
  onFlightClick,
  onToggleWatchlist,
}: {
  flight: FlightRow;
  isWatched: boolean;
  onFlightClick: (flight: FlightRow) => void;
  onToggleWatchlist: (icao24: string) => void;
}) {
  return (
    <motion.tr
      layout
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 10 }}
      transition={{ duration: 0.2 }}
      className="border-tracker-border/20 hover:bg-cyan-950/30 cursor-pointer"
      onClick={() => onFlightClick(flight)}
    >
      <TableCell className="w-8">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggleWatchlist(flight.icao24);
          }}
          className="transition-colors"
        >
          <Star
            className={`h-3.5 w-3.5 ${
              isWatched
                ? 'text-amber-400 fill-amber-400'
                : 'text-gray-600 hover:text-amber-400'
            }`}
          />
        </button>
      </TableCell>
      <TableCell className="text-white font-mono text-sm">
        {flight.callsign ?? flight.icao24}
      </TableCell>
      <TableCell className="text-gray-300 text-sm">
        {flight.origin_country}
      </TableCell>
      <TableCell className="text-gray-300 text-sm font-mono">
        {flight.baro_altitude !== null
          ? Math.round(flight.baro_altitude).toLocaleString()
          : '—'}
      </TableCell>
      <TableCell className="text-gray-300 text-sm font-mono">
        {flight.velocity !== null
          ? Math.round(flight.velocity * 3.6).toLocaleString()
          : '—'}
      </TableCell>
      <TableCell className="text-sm font-mono">
        {flight.vertical_rate !== null ? (
          <span
            className={
              flight.vertical_rate > 0
                ? 'text-emerald-400'
                : flight.vertical_rate < 0
                ? 'text-rose-400'
                : 'text-gray-300'
            }
          >
            {flight.vertical_rate > 0 ? '+' : ''}
            {Math.round(flight.vertical_rate)}
          </span>
        ) : (
          <span className="text-gray-500">—</span>
        )}
      </TableCell>
      <TableCell>
        {flight.on_ground ? (
          <Badge variant="outline" className="text-amber-400 border-amber-600/30 bg-amber-950/30 text-xs">
            Земля
          </Badge>
        ) : (
          <Badge variant="outline" className="text-emerald-400 border-emerald-600/30 bg-emerald-950/30 text-xs">
            В воздухе
          </Badge>
        )}
      </TableCell>
    </motion.tr>
  );
});

export default function FlightTable({ flights, isLoading, onFlightClick, watchlist = [], onToggleWatchlist }: FlightTableProps) {
  const [search, setSearch] = useState('');
  const [showAirborneOnly, setShowAirborneOnly] = useState(true);
  const [sortField, setSortField] = useState<SortField>('altitude');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [page, setPage] = useState(0);

  // Provide stable noop callbacks so memoized rows don't re-render on every parent render
  const handleRowClick = useCallback((f: FlightRow) => { onFlightClick?.(f); }, [onFlightClick]);
  const handleToggle = useCallback((id: string) => { onToggleWatchlist?.(id); }, [onToggleWatchlist]);

  const filteredFlights = useMemo(() => {
    let result = flights;

    if (showAirborneOnly) {
      result = result.filter(f => !f.on_ground);
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        f =>
          (f.callsign?.toLowerCase().includes(q) ?? false) ||
          f.origin_country.toLowerCase().includes(q) ||
          f.icao24.toLowerCase().includes(q)
      );
    }

    result = [...result].sort((a, b) => {
      let aVal: number | string = 0;
      let bVal: number | string = 0;

      switch (sortField) {
        case 'callsign':
          aVal = a.callsign ?? '';
          bVal = b.callsign ?? '';
          return sortDir === 'asc'
            ? aVal.localeCompare(bVal as string)
            : (bVal as string).localeCompare(aVal as string);
        case 'origin_country':
          aVal = a.origin_country;
          bVal = b.origin_country;
          return sortDir === 'asc'
            ? aVal.localeCompare(bVal as string)
            : (bVal as string).localeCompare(aVal as string);
        case 'altitude':
          aVal = a.baro_altitude ?? 0;
          bVal = b.baro_altitude ?? 0;
          break;
        case 'velocity':
          aVal = a.velocity ?? 0;
          bVal = b.velocity ?? 0;
          break;
        case 'vertical_rate':
          aVal = a.vertical_rate ?? 0;
          bVal = b.vertical_rate ?? 0;
          break;
      }

      return sortDir === 'asc' ? (aVal as number) - (bVal as number) : (bVal as number) - (aVal as number);
    });

    return result;
  }, [flights, search, showAirborneOnly, sortField, sortDir]);

  const totalPages = Math.ceil(filteredFlights.length / PAGE_SIZE);
  const paginatedFlights = filteredFlights.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('desc');
    }
    setPage(0);
  };

  // CSV export
  const exportCSV = useCallback(() => {
    const headers = ['ICAO24', 'Позывной', 'Страна', 'Широта', 'Долгота', 'Высота(м)', 'Скорость(км/ч)', 'Курс', 'Верт.скорость(м/с)', 'Статус'];
    const rows = filteredFlights.map(f => [
      f.icao24,
      f.callsign ?? '',
      f.origin_country,
      f.latitude?.toFixed(4) ?? '',
      f.longitude?.toFixed(4) ?? '',
      f.baro_altitude !== null ? Math.round(f.baro_altitude) : '',
      f.velocity !== null ? Math.round(f.velocity * 3.6) : '',
      f.true_track !== null ? Math.round(f.true_track) : '',
      f.vertical_rate !== null ? Math.round(f.vertical_rate) : '',
      f.on_ground ? 'На земле' : 'В воздухе',
    ]);

    const csvContent = [headers, ...rows].map(row => row.join(',')).join('\n');
    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `opensky-flights-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }, [filteredFlights]);

  // Keyboard shortcut: E triggers CSV export.
  useEffect(() => {
    const onExport = () => exportCSV();
    window.addEventListener('opensky:export-csv', onExport);
    return () => window.removeEventListener('opensky:export-csv', onExport);
  }, [exportCSV]);

  if (isLoading) {
    return (
      <Card className="bg-tracker-card/80 backdrop-blur-sm border-tracker-border/30">
        <CardContent className="p-8 text-center text-gray-400">
          <div className="animate-pulse flex flex-col items-center gap-3">
            <Plane className="h-8 w-8 text-cyan-400 animate-bounce" />
            <p>Загрузка данных о рейсах...</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.2 }}
    >
      <Card className="bg-tracker-card/80 backdrop-blur-sm border-tracker-border/30">
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <CardTitle className="text-white text-lg flex items-center gap-2">
              <Plane className="h-5 w-5 text-cyan-400" />
              Таблица рейсов
              <Badge variant="outline" className="text-cyan-400 border-cyan-800 bg-cyan-950/50 text-xs ml-1">
                {filteredFlights.length}
              </Badge>
            </CardTitle>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative flex-1 sm:flex-initial">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="Поиск по позывному, стране..."
                  value={search}
                  onChange={e => { setSearch(e.target.value); setPage(0); }}
                  className="pl-8 bg-tracker-surface border-tracker-border/50 text-white placeholder:text-gray-500 h-9 w-full sm:w-64"
                />
              </div>
              <Button
                variant={showAirborneOnly ? 'default' : 'outline'}
                size="sm"
                onClick={() => { setShowAirborneOnly(!showAirborneOnly); setPage(0); }}
                className={
                  showAirborneOnly
                    ? 'bg-cyan-600 hover:bg-cyan-700 text-white'
                    : 'border-tracker-border/50 text-tracker-muted hover:text-tracker-text'
                }
              >
                {showAirborneOnly ? 'В воздухе' : 'Все рейсы'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={exportCSV}
                className="border-tracker-border/50 text-tracker-accent hover:text-tracker-text hover:bg-tracker-accent/10"
                title="Экспорт в CSV"
              >
                <Download className="h-4 w-4 sm:mr-1" />
                <span className="hidden sm:inline">CSV</span>
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="h-[400px]">
            <Table>
              <TableHeader>
                <TableRow className="border-tracker-border/30 hover:bg-transparent">
                  <TableHead className="w-8 text-cyan-300 font-semibold">
                    <Star className="h-3.5 w-3.5" />
                  </TableHead>
                  <TableHead className="text-cyan-300 font-semibold">
                    <button className="flex items-center" onClick={() => handleSort('callsign')}>
                      Позывной <SortIcon field="callsign" currentField={sortField} currentDir={sortDir} />
                    </button>
                  </TableHead>
                  <TableHead className="text-cyan-300 font-semibold">
                    <button className="flex items-center" onClick={() => handleSort('origin_country')}>
                      Страна <SortIcon field="origin_country" currentField={sortField} currentDir={sortDir} />
                    </button>
                  </TableHead>
                  <TableHead className="text-cyan-300 font-semibold">
                    <button className="flex items-center" onClick={() => handleSort('altitude')}>
                      Высота (м) <SortIcon field="altitude" currentField={sortField} currentDir={sortDir} />
                    </button>
                  </TableHead>
                  <TableHead className="text-cyan-300 font-semibold">
                    <button className="flex items-center" onClick={() => handleSort('velocity')}>
                      Скорость (км/ч) <SortIcon field="velocity" currentField={sortField} currentDir={sortDir} />
                    </button>
                  </TableHead>
                  <TableHead className="text-cyan-300 font-semibold">
                    <button className="flex items-center" onClick={() => handleSort('vertical_rate')}>
                      Верт. скорость <SortIcon field="vertical_rate" currentField={sortField} currentDir={sortDir} />
                    </button>
                  </TableHead>
                  <TableHead className="text-cyan-300 font-semibold">Статус</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <AnimatePresence mode="popLayout">
                  {paginatedFlights.map((flight) => (
                    <FlightTableRow
                      key={flight.icao24}
                      flight={flight}
                      isWatched={watchlist.includes(flight.icao24)}
                      onFlightClick={handleRowClick}
                      onToggleWatchlist={handleToggle}
                    />
                  ))}
                </AnimatePresence>
              </TableBody>
            </Table>
            {paginatedFlights.length === 0 && (
              <div className="text-center text-gray-400 py-8">
                Рейсы не найдены
              </div>
            )}
          </ScrollArea>

          {/* Pagination */}
          <div className="px-4 py-2 flex items-center justify-between border-t border-tracker-border/20">
            <div className="text-xs text-gray-500">
              {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, filteredFlights.length)} из {filteredFlights.length}
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setPage(Math.max(0, page - 1))}
                disabled={page === 0}
                className="text-gray-400 hover:text-white h-7 w-7 p-0"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              {totalPages > 1 && (
                <Select value={String(page)} onValueChange={v => setPage(Number(v))}>
                  <SelectTrigger className="h-7 w-16 bg-transparent border-tracker-border/30 text-xs text-gray-300">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-tracker-card border-tracker-border/50 max-h-48">
                    {Array.from({ length: Math.min(totalPages, 50) }, (_, i) => (
                      <SelectItem key={i} value={String(i)} className="text-gray-300 text-xs">
                        {i + 1}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setPage(Math.min(totalPages - 1, page + 1))}
                disabled={page >= totalPages - 1}
                className="text-gray-400 hover:text-white h-7 w-7 p-0"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
