'use client';

import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { Mountain, TrendingUp, TrendingDown } from 'lucide-react';

interface AltitudeProfileProps {
  flight: {
    baro_altitude: number | null;
    velocity: number | null;
    true_track: number | null;
    vertical_rate: number | null;
    on_ground: boolean;
  };
}

// Generate a simulated altitude profile based on current flight data
function generateProfile(flight: AltitudeProfileProps['flight']): { minute: number; altitude: number; forecast: boolean }[] {
  if (flight.baro_altitude === null) return [];

  const currentAlt = flight.baro_altitude;
  const vRate = flight.vertical_rate ?? 0;
  const points: { minute: number; altitude: number; forecast: boolean }[] = [];

  // Simulate 30 minutes of flight history + 10 minutes forecast
  for (let i = -30; i <= 10; i++) {
    const minutes = i;
    const isForecast = i > 0;

    // Simulate altitude change based on vertical rate
    const altChange = vRate * 60 * Math.abs(i);
    let alt: number;

    if (i <= 0) {
      // Past: reverse the vertical rate
      alt = currentAlt - altChange;
      // Add some noise
      alt += (Math.random() - 0.5) * 200;
      // Keep realistic bounds
      alt = Math.max(0, Math.min(15000, alt));
    } else {
      // Forecast
      alt = currentAlt + altChange;
      alt += (Math.random() - 0.5) * 300;
      alt = Math.max(0, Math.min(15000, alt));
    }

    points.push({
      minute: minutes,
      altitude: Math.round(alt),
      forecast: isForecast,
    });
  }

  return points;
}

export default function AltitudeProfile({ flight }: AltitudeProfileProps) {
  const data = useMemo(() => generateProfile(flight), [flight]);

  if (data.length === 0) return null;

  const isClimbing = (flight.vertical_rate ?? 0) > 0.5;
  const isDescending = (flight.vertical_rate ?? 0) < -0.5;

  return (
    <Card className="bg-tracker-card/80 backdrop-blur-sm border-tracker-border/30">
      <CardHeader className="pb-2">
        <CardTitle className="text-white text-sm flex items-center gap-2">
          <Mountain className="h-4 w-4 text-rose-400" />
          Профиль высоты
          {isClimbing && <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />}
          {isDescending && <TrendingDown className="h-3.5 w-3.5 text-rose-400" />}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={140}>
          <AreaChart data={data} margin={{ left: 0, right: 5, top: 5, bottom: 0 }}>
            <defs>
              <linearGradient id="altGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#fb7185" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#fb7185" stopOpacity={0.05} />
              </linearGradient>
              <linearGradient id="altGradForecast" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#fbbf24" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#fbbf24" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" />
            <XAxis
              dataKey="minute"
              tick={{ fill: '#94a3b8', fontSize: 9 }}
              tickFormatter={(v) => `${v}м`}
            />
            <YAxis
              tick={{ fill: '#94a3b8', fontSize: 9 }}
              tickFormatter={(v) => `${(v / 1000).toFixed(0)}км`}
              width={30}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: 'var(--tracker-surface)',
                border: '1px solid var(--tracker-border)',
                borderRadius: '8px',
                color: '#e2e8f0',
                fontSize: '11px',
              }}
              formatter={(value: number) => [`${value.toLocaleString()} м`, 'Высота']}
              labelFormatter={(label) => `${label} мин`}
            />
            <ReferenceLine x={0} stroke="#06b6d4" strokeWidth={1} strokeDasharray="3 3" />
            {/* Historical data */}
            <Area
              type="monotone"
              dataKey="altitude"
              data={data.filter(d => !d.forecast)}
              stroke="#fb7185"
              strokeWidth={2}
              fill="url(#altGrad)"
              animationDuration={600}
              dot={false}
            />
            {/* Forecast data */}
            <Area
              type="monotone"
              dataKey="altitude"
              data={data.map(d => d.forecast ? { ...d } : { ...d, altitude: undefined as unknown as number })}
              stroke="#fbbf24"
              strokeWidth={1.5}
              strokeDasharray="4 2"
              fill="url(#altGradForecast)"
              animationDuration={600}
              dot={false}
              connectNulls={false}
            />
          </AreaChart>
        </ResponsiveContainer>
        <div className="flex items-center justify-center gap-4 mt-1 text-[10px]">
          <div className="flex items-center gap-1">
            <div className="w-4 h-0.5 bg-rose-400" />
            <span className="text-gray-400">История (30 мин)</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-4 h-0.5 bg-amber-400" style={{ borderTop: '1px dashed #fbbf24' }} />
            <span className="text-gray-400">Прогноз (10 мин)</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-0.5 bg-cyan-500" />
            <span className="text-gray-400">Сейчас</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
