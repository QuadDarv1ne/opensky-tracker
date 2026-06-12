'use client';

import { motion } from 'framer-motion';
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
  AreaChart,
  Area,
} from 'recharts';
import { BarChart3, PieChartIcon, Activity } from 'lucide-react';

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
    { name: 'В воздухе', value: airborne, color: '#22c55e' },
    { name: 'На земле', value: onGround, color: '#f59e0b' },
  ];

  const totalAircraft = airborne + onGround;

  // Build velocity area data with cumulative values for smoother look
  const velocityAreaData = velocityDistribution.map((d, i) => ({
    ...d,
    label: `${d.range} м/с`,
  }));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Top Countries */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.15 }}
      >
        <Card className="bg-[#0d1f3c]/80 backdrop-blur-sm border-cyan-900/30 h-full">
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
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" radius={[0, 4, 4, 0]} animationDuration={800}>
                  {topCountries.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={COUNTRY_COLORS[index % COUNTRY_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </motion.div>

      {/* Status Pie + Altitude Distribution */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.2 }}
      >
        <Card className="bg-[#0d1f3c]/80 backdrop-blur-sm border-cyan-900/30 h-full">
          <CardHeader className="pb-2">
            <CardTitle className="text-white text-sm flex items-center gap-2">
              <PieChartIcon className="h-4 w-4 text-cyan-400" />
              Соотношение и высоты
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-start gap-2">
              {/* Pie chart */}
              <div className="w-[120px] shrink-0">
                <ResponsiveContainer width="100%" height={120}>
                  <PieChart>
                    <Pie
                      data={statusData}
                      cx="50%"
                      cy="50%"
                      innerRadius={28}
                      outerRadius={50}
                      dataKey="value"
                      animationDuration={800}
                      paddingAngle={2}
                    >
                      {statusData.map((entry, index) => (
                        <Cell key={`pie-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="text-center -mt-2">
                  <div className="text-lg font-bold text-white">{totalAircraft.toLocaleString()}</div>
                  <div className="text-[10px] text-gray-400">всего</div>
                </div>
                <div className="flex flex-col gap-1 mt-2">
                  {statusData.map(s => (
                    <div key={s.name} className="flex items-center gap-1.5 text-[10px]">
                      <div className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }} />
                      <span className="text-gray-400">{s.name}</span>
                      <span className="text-white ml-auto font-mono">{s.value}</span>
                    </div>
                  ))}
                </div>
              </div>
              {/* Altitude bars */}
              <div className="flex-1 min-w-0">
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={altitudeDistribution} margin={{ left: 0, right: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" />
                    <XAxis dataKey="range" tick={{ fill: '#94a3b8', fontSize: 9 }} />
                    <YAxis tick={{ fill: '#94a3b8', fontSize: 9 }} width={35} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0a1628',
                        border: '1px solid #164e63',
                        borderRadius: '8px',
                        color: '#e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="count" radius={[4, 4, 0, 0]} animationDuration={800}>
                      {altitudeDistribution.map((_, index) => (
                        <Cell key={`alt-${index}`} fill={ALTITUDE_COLORS[index % ALTITUDE_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Velocity Distribution - Area Chart */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.25 }}
      >
        <Card className="bg-[#0d1f3c]/80 backdrop-blur-sm border-cyan-900/30 h-full">
          <CardHeader className="pb-2">
            <CardTitle className="text-white text-sm flex items-center gap-2">
              <Activity className="h-4 w-4 text-cyan-400" />
              Распределение скоростей
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <AreaChart data={velocityAreaData} margin={{ left: 0, right: 10 }}>
                <defs>
                  <linearGradient id="velocityGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" />
                <XAxis dataKey="range" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0a1628',
                    border: '1px solid #164e63',
                    borderRadius: '8px',
                    color: '#e2e8f0',
                    fontSize: '12px',
                  }}
                  labelFormatter={(label) => `${label} м/с`}
                />
                <Area
                  type="monotone"
                  dataKey="count"
                  stroke="#06b6d4"
                  strokeWidth={2}
                  fill="url(#velocityGradient)"
                  animationDuration={800}
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
