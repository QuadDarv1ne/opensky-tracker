'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { BarChart3, PieChartIcon } from 'lucide-react';

interface ChartsProps {
  topCountries: { country: string; count: number }[];
  altitudeDistribution: { range: string; count: number }[];
  velocityDistribution: { range: string; count: number }[];
  airborne: number;
  onGround: number;
  isLoading: boolean;
}

const COUNTRY_COLORS = [
  '#06b6d4', '#22d3ee', '#0891b2', '#0e7490', '#155e75',
  '#0d9488', '#14b8a6', '#2dd4bf', '#5eead4', '#99f6e4',
];

const ALTITUDE_COLORS = ['#22c55e', '#eab308', '#f97316', '#ef4444', '#a855f7', '#7c3aed'];
const VELOCITY_COLORS = ['#06b6d4', '#0891b2', '#0e7490', '#155e75', '#164e63'];

export default function Charts({
  topCountries,
  altitudeDistribution,
  velocityDistribution,
  airborne,
  onGround,
  isLoading,
}: ChartsProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {[1, 2, 3].map(i => (
          <Card key={i} className="bg-[#0d1f3c]/80 backdrop-blur-sm border-cyan-900/30">
            <CardContent className="p-8 text-center text-gray-400">
              <div className="animate-pulse h-40 bg-gray-700/20 rounded" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const statusData = [
    { name: 'В воздухе', value: airborne },
    { name: 'На земле', value: onGround },
  ];
  const STATUS_COLORS = ['#22c55e', '#f59e0b'];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Top Countries */}
      <Card className="bg-[#0d1f3c]/80 backdrop-blur-sm border-cyan-900/30">
        <CardHeader className="pb-2">
          <CardTitle className="text-white text-sm flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-cyan-400" />
            Топ-10 стран
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={topCountries} layout="vertical" margin={{ left: 5, right: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" />
              <XAxis type="number" tick={{ fill: '#94a3b8', fontSize: 10 }} />
              <YAxis
                dataKey="country"
                type="category"
                tick={{ fill: '#94a3b8', fontSize: 10 }}
                width={85}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0a1628',
                  border: '1px solid #164e63',
                  borderRadius: '8px',
                  color: '#e2e8f0',
                }}
              />
              <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                {topCountries.map((_, index) => (
                  <Cell key={`cell-${index}`} fill={COUNTRY_COLORS[index % COUNTRY_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Status Pie + Altitude Distribution */}
      <Card className="bg-[#0d1f3c]/80 backdrop-blur-sm border-cyan-900/30">
        <CardHeader className="pb-2">
          <CardTitle className="text-white text-sm flex items-center gap-2">
            <PieChartIcon className="h-4 w-4 text-cyan-400" />
            Распределение по высоте
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={altitudeDistribution} margin={{ left: 0, right: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" />
              <XAxis dataKey="range" tick={{ fill: '#94a3b8', fontSize: 10 }} />
              <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0a1628',
                  border: '1px solid #164e63',
                  borderRadius: '8px',
                  color: '#e2e8f0',
                }}
              />
              <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                {altitudeDistribution.map((_, index) => (
                  <Cell key={`alt-${index}`} fill={ALTITUDE_COLORS[index % ALTITUDE_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Velocity Distribution */}
      <Card className="bg-[#0d1f3c]/80 backdrop-blur-sm border-cyan-900/30">
        <CardHeader className="pb-2">
          <CardTitle className="text-white text-sm flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-cyan-400" />
            Распределение скоростей
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={velocityDistribution} margin={{ left: 0, right: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" />
              <XAxis dataKey="range" tick={{ fill: '#94a3b8', fontSize: 10 }} />
              <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0a1628',
                  border: '1px solid #164e63',
                  borderRadius: '8px',
                  color: '#e2e8f0',
                }}
                labelFormatter={(label) => `${label} м/с`}
              />
              <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                {velocityDistribution.map((_, index) => (
                  <Cell key={`vel-${index}`} fill={VELOCITY_COLORS[index % VELOCITY_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
