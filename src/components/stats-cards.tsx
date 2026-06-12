'use client';

import { motion } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Plane, ArrowUpRight, MapPin, Gauge, Globe, Building2 } from 'lucide-react';

interface StatsCardsProps {
  totalAircraft: number;
  airborne: number;
  onGround: number;
  countries: number;
  avgAltitude: number;
  avgVelocity: number;
  isLoading: boolean;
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

export default function StatsCards({
  totalAircraft,
  airborne,
  onGround,
  countries,
  avgAltitude,
  avgVelocity,
  isLoading,
}: StatsCardsProps) {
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
            className={`${stat.borderColor} bg-[#0d1f3c]/80 backdrop-blur-sm hover:bg-[#0d1f3c] transition-all duration-300 hover:scale-[1.02] hover:shadow-lg hover:shadow-cyan-950/30`}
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
            </CardContent>
          </Card>
        </motion.div>
      ))}
    </div>
  );
}
