'use client';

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
    },
    {
      title: 'В воздухе',
      value: airborne.toLocaleString(),
      icon: ArrowUpRight,
      color: 'text-emerald-400',
      bgColor: 'bg-emerald-500/10',
      borderColor: 'border-emerald-500/20',
    },
    {
      title: 'На земле',
      value: onGround.toLocaleString(),
      icon: Building2,
      color: 'text-amber-400',
      bgColor: 'bg-amber-500/10',
      borderColor: 'border-amber-500/20',
    },
    {
      title: 'Стран',
      value: countries.toLocaleString(),
      icon: Globe,
      color: 'text-purple-400',
      bgColor: 'bg-purple-500/10',
      borderColor: 'border-purple-500/20',
    },
    {
      title: 'Ср. высота',
      value: `${(avgAltitude / 1000).toFixed(1)} км`,
      icon: MapPin,
      color: 'text-rose-400',
      bgColor: 'bg-rose-500/10',
      borderColor: 'border-rose-500/20',
    },
    {
      title: 'Ср. скорость',
      value: `${avgVelocity} км/ч`,
      icon: Gauge,
      color: 'text-sky-400',
      bgColor: 'bg-sky-500/10',
      borderColor: 'border-sky-500/20',
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
      {stats.map((stat) => (
        <Card
          key={stat.title}
          className={`${stat.borderColor} bg-[#0d1f3c]/80 backdrop-blur-sm hover:bg-[#0d1f3c] transition-colors`}
        >
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className={`${stat.bgColor} p-1.5 rounded-md`}>
                <stat.icon className={`h-4 w-4 ${stat.color}`} />
              </div>
            </div>
            <div className={`text-2xl font-bold ${stat.color}`}>
              {isLoading ? (
                <div className="h-7 w-16 bg-gray-700/30 rounded animate-pulse" />
              ) : (
                stat.value
              )}
            </div>
            <div className="text-xs text-gray-400 mt-1">{stat.title}</div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
