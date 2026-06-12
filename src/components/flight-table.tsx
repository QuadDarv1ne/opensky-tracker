'use client';

import { useState, useMemo } from 'react';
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
import { Search, Plane, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { Button } from '@/components/ui/button';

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

export default function FlightTable({ flights, isLoading }: FlightTableProps) {
  const [search, setSearch] = useState('');
  const [showAirborneOnly, setShowAirborneOnly] = useState(true);
  const [sortField, setSortField] = useState<SortField>('altitude');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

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

    return result.slice(0, 200);
  }, [flights, search, showAirborneOnly, sortField, sortDir]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  if (isLoading) {
    return (
      <Card className="bg-[#0d1f3c]/80 backdrop-blur-sm border-cyan-900/30">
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
    <Card className="bg-[#0d1f3c]/80 backdrop-blur-sm border-cyan-900/30">
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <CardTitle className="text-white text-lg flex items-center gap-2">
            <Plane className="h-5 w-5 text-cyan-400" />
            Таблица рейсов
          </CardTitle>
          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Поиск по позывному, стране..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-8 bg-[#0a1628] border-cyan-900/50 text-white placeholder:text-gray-500 h-9 w-full sm:w-64"
              />
            </div>
            <Button
              variant={showAirborneOnly ? 'default' : 'outline'}
              size="sm"
              onClick={() => setShowAirborneOnly(!showAirborneOnly)}
              className={
                showAirborneOnly
                  ? 'bg-cyan-600 hover:bg-cyan-700 text-white'
                  : 'border-cyan-900/50 text-gray-400 hover:text-white'
              }
            >
              {showAirborneOnly ? '✈ В воздухе' : '🌍 Все рейсы'}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="h-[400px]">
          <Table>
            <TableHeader>
              <TableRow className="border-cyan-900/30 hover:bg-transparent">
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
              {filteredFlights.map((flight) => (
                <TableRow
                  key={flight.icao24}
                  className="border-cyan-900/20 hover:bg-cyan-950/30"
                >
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
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {filteredFlights.length === 0 && (
            <div className="text-center text-gray-400 py-8">
              Рейсы не найдены
            </div>
          )}
        </ScrollArea>
        <div className="px-4 py-2 text-xs text-gray-500 border-t border-cyan-900/20">
          Показано {filteredFlights.length} из {flights.length} рейсов
        </div>
      </CardContent>
    </Card>
  );
}
