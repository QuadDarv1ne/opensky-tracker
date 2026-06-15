'use client';

import { motion } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Plane, ArrowUpRight, MapPin, Gauge, Globe, Building2, TrendingUp, TrendingDown } from 'lucide-react';

interface StatsCardsProps {
  totalAircraft: number;
  airborne: number;
  onGround: number;
  countries: number;
  avgAltitude: number;
  avgVelocity: number;
  isLoading: boolean;
  statsHistory: {
    timestamp: number;
    totalAircraft: number;
    airborne: number;
    avgAltitude: number;
    avgVelocity: number;
  }[];
}

function AnimatedCounter({ value, duration = 1 }: { value: string; duration?: number }) {
  return (
    <motion.span
      key={value}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
    >
      {value}
    </motion.span>
  );
}

function MiniGauge({ value, max, color }: { value: number; max: number; color: string }) {
  const percentage = Math.min(100, (value / max) * 100);
  const circumference = 2 * Math.PI * 16;
  const strokeDashoffset = circumference - (percentage / 100) * circumference * 0.75;

  return (
    <svg width="44" height="44" viewBox="0 0 44 44" className="-rotate-[135deg]">
      <circle
        cx="22"
        cy="22"
        r="16"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        className="text-gray-700/50"
        strokeDasharray={`${circumference * 0.75} ${circumference * 0.25}`}
        strokeLinecap="round"
      />
      <circle
        cx="22"
        cy="22"
        r="16"
        fill="none"
        stroke={color}
        strokeWidth="3"
        strokeDasharray={`${circumference * 0.75} ${circumference * 0.25}`}
        strokeDashoffset={strokeDashoffset}
        strokeLinecap="round"
        style={{ transition: 'stroke-dashoffset 1s ease-out' }}
      />
    </svg>
  );
}

function Sparkline({ data, color, width = 80, height = 24 }: { data: number[]; color: string; width?: number; height?: number }) {
  if (data.length < 2) return null;

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;

  const points = data.map((v, i) => {
    const x = (i / (data.length - 1)) * width;
    const y = height - ((v - min) / range) * height * 0.8 - height * 0.1;
    return `${x},${y}`;
  }).join(' ');

  const fillPoints = `0,${height} ${points} ${width},${height}`;

  // Calculate trend
  const firstHalf = data.slice(0, Math.floor(data.length / 2));
  const secondHalf = data.slice(Math.floor(data.length / 2));
  const firstAvg = firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length;
  const secondAvg = secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length;
  const trend = secondAvg - firstAvg;

  return (
    <div className="flex items-center gap-1">
      <svg width={width} height={height} className="overflow-visible">
        <defs>
          <linearGradient id={`sparkFill-${color.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.3} />
            <stop offset="100%" stopColor={color} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <polygon points={fillPoints} fill={`url(#sparkFill-${color.replace('#', '')})`} />
        <polyline points={points} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        {/* Current value dot */}
        {data.length > 0 && (
          <circle
            cx={(data.length - 1) / (data.length - 1) * width}
            cy={height - ((data[data.length - 1] - min) / range) * height * 0.8 - height * 0.1}
            r="2"
            fill={color}
          />
        )}
      </svg>
      {trend !== 0 && (
        <span className={`text-[9px] ${trend > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
          {trend > 0 ? <TrendingUp className="h-2.5 w-2.5" /> : <TrendingDown className="h-2.5 w-2.5" />}
        </span>
      )}
    </div>
  );
}

export default function StatsCards({
  totalAircraft,
  airborne,
  onGround,
  countries,
  avgAltitude,
  avgVelocity,
  isLoading,
  statsHistory = [],
}: StatsCardsProps) {
  const safeHistory = statsHistory ?? [];
  const stats = [
    {
      title: 'Всего самолётов',
      value: totalAircraft.toLocaleString(),
      icon: Plane,
      color: 'text-cyan-400',
      bgColor: 'bg-cyan-500/10',
      borderColor: 'border-cyan-500/20',
      gaugeValue: totalAircraft,
      gaugeMax: 5000,
      gaugeColor: '#22d3ee',
      sparkData: safeHistory.map(h => h.totalAircraft),
    },
    {
      title: 'В воздухе',
      value: airborne.toLocaleString(),
      icon: ArrowUpRight,
      color: 'text-emerald-400',
      bgColor: 'bg-emerald-500/10',
      borderColor: 'border-emerald-500/20',
      gaugeValue: airborne,
      gaugeMax: 4000,
      gaugeColor: '#34d399',
      sparkData: safeHistory.map(h => h.airborne),
    },
    {
      title: 'На земле',
      value: onGround.toLocaleString(),
      icon: Building2,
      color: 'text-amber-400',
      bgColor: 'bg-amber-500/10',
      borderColor: 'border-amber-500/20',
      gaugeValue: onGround,
      gaugeMax: 1000,
      gaugeColor: '#fbbf24',
      sparkData: [],
    },
    {
      title: 'Стран',
      value: countries.toLocaleString(),
      icon: Globe,
      color: 'text-purple-400',
      bgColor: 'bg-purple-500/10',
      borderColor: 'border-purple-500/20',
      gaugeValue: countries,
      gaugeMax: 200,
      gaugeColor: '#a78bfa',
      sparkData: [],
    },
    {
      title: 'Ср. высота',
      value: `${(avgAltitude / 1000).toFixed(1)} км`,
      icon: MapPin,
      color: 'text-rose-400',
      bgColor: 'bg-rose-500/10',
      borderColor: 'border-rose-500/20',
      gaugeValue: avgAltitude,
      gaugeMax: 13000,
      gaugeColor: '#fb7185',
      sparkData: safeHistory.map(h => h.avgAltitude),
    },
    {
      title: 'Ср. скорость',
      value: `${avgVelocity} км/ч`,
      icon: Gauge,
      color: 'text-sky-400',
      bgColor: 'bg-sky-500/10',
      borderColor: 'border-sky-500/20',
      gaugeValue: avgVelocity,
      gaugeMax: 1000,
      gaugeColor: '#38bdf8',
      sparkData: safeHistory.map(h => h.avgVelocity),
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
      {stats.map((stat, index) => (
        <motion.div
          key={stat.title}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: index * 0.06 }}
        >
          <Card
            className={`${stat.borderColor} bg-tracker-card/80 backdrop-blur-sm hover:bg-tracker-card transition-all duration-300 hover:scale-[1.02] hover:shadow-lg hover:shadow-cyan-950/30`}
          >
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <div className={`${stat.bgColor} p-1.5 rounded-md`}>
                  <stat.icon className={`h-4 w-4 ${stat.color}`} />
                </div>
                <MiniGauge
                  value={stat.gaugeValue}
                  max={stat.gaugeMax}
                  color={stat.gaugeColor}
                />
              </div>
              <div className={`text-2xl font-bold ${stat.color}`}>
                {isLoading ? (
                  <div className="h-7 w-16 bg-gray-700/30 rounded animate-pulse" />
                ) : (
                  <AnimatedCounter value={stat.value} />
                )}
              </div>
              <div className="text-xs text-gray-400 mt-1">{stat.title}</div>
              {/* Sparkline */}
              {stat.sparkData.length >= 2 && (
                <div className="mt-2">
                  <Sparkline data={stat.sparkData} color={stat.gaugeColor} />
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      ))}
    </div>
  );
}
