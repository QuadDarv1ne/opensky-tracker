'use client';

import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Plane, ArrowUp, ArrowDown, Compass, Navigation, MapPin, ExternalLink, Copy } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { AIRPORTS } from '@/lib/airports';

interface FlightDetailProps {
  flight: {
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
  };
}

function CircularGauge({
  value,
  max,
  label,
  unit,
  color,
  icon: Icon,
}: {
  value: number;
  max: number;
  label: string;
  unit: string;
  color: string;
  icon: React.ElementType;
}) {
  const percentage = Math.min(100, Math.max(0, (value / max) * 100));
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const arcLength = circumference * 0.75;
  const offset = arcLength - (percentage / 100) * arcLength;

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative">
        <svg width="100" height="100" viewBox="0 0 100 100" className="-rotate-[135deg]">
          <defs>
            <filter id={`glow-${label}`}>
              <feGaussianBlur stdDeviation="2" result="coloredBlur" />
              <feMerge>
                <feMergeNode in="coloredBlur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke="#1e293b"
            strokeWidth="6"
            strokeDasharray={`${arcLength} ${circumference - arcLength}`}
            strokeLinecap="round"
          />
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth="6"
            strokeDasharray={`${arcLength} ${circumference - arcLength}`}
            strokeDashoffset={offset}
            strokeLinecap="round"
            filter={`url(#glow-${label})`}
            style={{ transition: 'stroke-dashoffset 0.8s ease-out' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center rotate-0">
          <Icon className="h-4 w-4 mb-0.5" style={{ color }} />
          <span className="text-sm font-bold text-white">{Math.round(value)}</span>
          <span className="text-[10px] text-gray-400">{unit}</span>
        </div>
      </div>
      <span className="text-xs text-gray-400">{label}</span>
    </div>
  );
}

function CompassIndicator({ heading }: { heading: number }) {
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative w-[100px] h-[100px]">
        <svg width="100" height="100" viewBox="0 0 100 100">
          {/* Outer ring */}
          <circle cx="50" cy="50" r="42" fill="none" stroke="#1e293b" strokeWidth="2" />
          {/* Inner ring */}
          <circle cx="50" cy="50" r="30" fill="none" stroke="#1e293b" strokeWidth="0.5" />
          {/* Tick marks */}
          {[0, 45, 90, 135, 180, 225, 270, 315].map(deg => {
            const rad = ((deg - 90) * Math.PI) / 180;
            const x1 = 50 + 36 * Math.cos(rad);
            const y1 = 50 + 36 * Math.sin(rad);
            const x2 = 50 + 42 * Math.cos(rad);
            const y2 = 50 + 42 * Math.sin(rad);
            return (
              <line
                key={deg}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={deg % 90 === 0 ? '#64748b' : '#334155'}
                strokeWidth={deg % 90 === 0 ? 2 : 1}
              />
            );
          })}
          {/* Cardinal labels */}
          <text x="50" y="16" textAnchor="middle" fill="#06b6d4" fontSize="10" fontWeight="bold">С</text>
          <text x="88" y="54" textAnchor="middle" fill="#94a3b8" fontSize="9">В</text>
          <text x="50" y="94" textAnchor="middle" fill="#94a3b8" fontSize="9">Ю</text>
          <text x="12" y="54" textAnchor="middle" fill="#94a3b8" fontSize="9">З</text>
          {/* Plane indicator */}
          <g transform={`translate(50, 50) rotate(${heading})`}>
            <polygon points="0,-22 5,2 0,-6 -5,2" fill="#06b6d4" opacity="0.9" filter="url(#headingGlow)" />
            <defs>
              <filter id="headingGlow">
                <feGaussianBlur stdDeviation="1.5" result="coloredBlur" />
                <feMerge>
                  <feMergeNode in="coloredBlur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            <circle cx="0" cy="0" r="3" fill="#06b6d4" />
          </g>
        </svg>
      </div>
      <span className="text-xs text-gray-400">Курс {Math.round(heading)}°</span>
    </div>
  );
}

function VerticalRateIndicator({ rate }: { rate: number | null }) {
  if (rate === null) return null;

  const isClimbing = rate > 0.5;
  const isDescending = rate < -0.5;
  const absRate = Math.abs(rate);
  const barHeight = Math.min(40, (absRate / 10) * 40);

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative w-[100px] h-[100px] flex items-center justify-center">
        {/* Vertical scale */}
        <div className="flex flex-col items-center">
          <div className="flex items-center gap-1 mb-1">
            <ArrowUp className={`h-3 w-3 ${isClimbing ? 'text-emerald-400' : 'text-gray-600'}`} />
            <span className="text-[10px] text-gray-500">набор</span>
          </div>
          <div className="w-6 h-20 bg-gray-800/50 rounded-full relative overflow-hidden">
            {/* Center line */}
            <div className="absolute top-1/2 left-0 right-0 h-px bg-gray-600" />
            {isClimbing && (
              <motion.div
                className="absolute left-0 right-0 bg-emerald-500/80 rounded-full"
                style={{ height: `${barHeight}px` }}
                initial={{ bottom: '50%' }}
                animate={{ bottom: '50%' }}
                transition={{ duration: 0.5 }}
              />
            )}
            {isDescending && (
              <motion.div
                className="absolute left-0 right-0 bg-rose-500/80 rounded-full"
                style={{ height: `${barHeight}px` }}
                initial={{ top: '50%' }}
                animate={{ top: '50%' }}
                transition={{ duration: 0.5 }}
              />
            )}
            {/* Plane icon in center */}
            <div className="absolute top-1/2 -translate-y-1/2 left-1/2 -translate-x-1/2">
              <Plane className="h-3 w-3 text-white" />
            </div>
          </div>
          <div className="flex items-center gap-1 mt-1">
            <ArrowDown className={`h-3 w-3 ${isDescending ? 'text-rose-400' : 'text-gray-600'}`} />
            <span className="text-[10px] text-gray-500">сниж.</span>
          </div>
        </div>
      </div>
      <span className="text-xs text-gray-400">
        {isClimbing ? 'Набор' : isDescending ? 'Снижение' : 'Горизонт'}{' '}
        <span className="text-white font-mono">{Math.abs(Math.round(rate))} м/с</span>
      </span>
    </div>
  );
}

function NearbyAirports({ lat, lon }: { lat: number | null; lon: number | null }) {
  const nearby = useMemo(() => {
    if (lat === null || lon === null) return [];
    return AIRPORTS
      .map(([icao, name, aLat, aLon]) => {
        const dLat = aLat - lat;
        const dLon = aLon - lon;
        const dist = Math.sqrt(dLat * dLat + dLon * dLon) * 111; // rough km
        return { icao, name, dist: Math.round(dist) };
      })
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 5);
  }, [lat, lon]);

  if (nearby.length === 0) return null;

  return (
    <div>
      <div className="text-xs text-gray-400 flex items-center gap-1.5 mb-2">
        <MapPin className="h-3.5 w-3.5 text-amber-400" />
        Ближайшие аэропорты
      </div>
      <div className="space-y-1">
        {nearby.map(ap => (
          <div key={ap.icao} className="flex items-center gap-2 text-xs">
            <span className="text-amber-400 font-mono w-12">{ap.icao}</span>
            <span className="text-gray-300 flex-1">{ap.name}</span>
            <span className="text-gray-500 font-mono">{ap.dist} км</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function FlightDetail({ flight }: FlightDetailProps) {
  const altitude = flight.baro_altitude ?? 0;
  const velocity = flight.velocity ? flight.velocity * 3.6 : 0;
  const heading = flight.true_track ?? 0;

  return (
    <div className="space-y-5">
      {/* Header info */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <div className="text-xs text-gray-400">ICAO24</div>
          <div className="text-sm font-mono text-white">{flight.icao24}</div>
        </div>
        <div>
          <div className="text-xs text-gray-400">Позывной</div>
          <div className="text-sm font-mono text-white">
            {flight.callsign ?? '—'}
          </div>
        </div>
        <div>
          <div className="text-xs text-gray-400">Squawk</div>
          <div className="text-sm font-mono text-white">
            {flight.squawk ?? '—'}
          </div>
        </div>
        <div>
          <div className="text-xs text-gray-400">Страна</div>
          <div className="text-sm text-white">{flight.origin_country}</div>
        </div>
        <div>
          <div className="text-xs text-gray-400">Статус</div>
          {flight.on_ground ? (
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

      <Separator className="bg-tracker-border/30" />

      {/* Gauges */}
      <div className="flex justify-around">
        <CircularGauge
          value={altitude}
          max={13000}
          label="Высота"
          unit="м"
          color="#fb7185"
          icon={Navigation}
        />
        <CircularGauge
          value={velocity}
          max={1000}
          label="Скорость"
          unit="км/ч"
          color="#38bdf8"
          icon={Plane}
        />
        <CompassIndicator heading={heading} />
      </div>

      <Separator className="bg-tracker-border/30" />

      {/* Position & vertical rate */}
      <div className="grid grid-cols-3 gap-3">
        <div>
          <div className="text-xs text-gray-400">Широта</div>
          <div className="text-sm text-white font-mono">
            {flight.latitude !== null ? flight.latitude.toFixed(4) : '—'}
          </div>
        </div>
        <div>
          <div className="text-xs text-gray-400">Долгота</div>
          <div className="text-sm text-white font-mono">
            {flight.longitude !== null ? flight.longitude.toFixed(4) : '—'}
          </div>
        </div>
        <div>
          <div className="text-xs text-gray-400">Верт. скорость</div>
          <div className="text-sm font-mono">
            {flight.vertical_rate !== null ? (
              <span
                className={
                  flight.vertical_rate > 0.5
                    ? 'text-emerald-400'
                    : flight.vertical_rate < -0.5
                    ? 'text-rose-400'
                    : 'text-gray-300'
                }
              >
                {flight.vertical_rate > 0.5 ? '+' : ''}
                {Math.round(flight.vertical_rate)} м/с
              </span>
            ) : (
              <span className="text-gray-500">—</span>
            )}
          </div>
        </div>
      </div>

      <Separator className="bg-tracker-border/30" />

      {/* Nearby Airports */}
      <NearbyAirports lat={flight.latitude} lon={flight.longitude} />

      <Separator className="bg-tracker-border/30" />

      {/* External links */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <a
            href={`https://www.flightradar24.com/${flight.callsign ?? flight.icao24}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-cyan-400 hover:text-cyan-300 border border-cyan-800/50 bg-cyan-950/30 px-2.5 py-1.5 rounded-lg transition-colors flex items-center gap-1.5"
          >
            <ExternalLink className="h-3 w-3" />
            Flightradar24
          </a>
          <a
            href={`https://globe.adsbexchange.com/?icao=${flight.icao24}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-cyan-400 hover:text-cyan-300 border border-cyan-800/50 bg-cyan-950/30 px-2.5 py-1.5 rounded-lg transition-colors flex items-center gap-1.5"
          >
            <ExternalLink className="h-3 w-3" />
            ADS-B Exchange
          </a>
        </div>
        <button
          onClick={() => {
            navigator.clipboard?.writeText(flight.icao24).catch(() => {});
          }}
          className="text-xs text-gray-400 hover:text-cyan-300 border border-tracker-border/40 px-2.5 py-1.5 rounded-lg transition-colors flex items-center gap-1.5"
          title="Скопировать ICAO24"
        >
          <Copy className="h-3 w-3" />
          ICAO24
        </button>
      </div>
    </div>
  );
}
