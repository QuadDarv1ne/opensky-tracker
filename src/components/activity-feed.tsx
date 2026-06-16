'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import {
  Plane,
  ArrowUp,
  ArrowDown,
  MapPin,
  Radio,
  Trash2,
  Activity,
  Bell,
  AlertCircle,
} from 'lucide-react';

interface ActivityItem {
  id: string;
  timestamp: number;
  type: 'new_flight' | 'ground_to_air' | 'air_to_ground' | 'region_change';
  message: string;
  icao24?: string;
  callsign?: string;
}

interface ActivityFeedProps {
  activities: ActivityItem[];
  onClear: () => void;
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function getActivityIcon(type: ActivityItem['type']) {
  switch (type) {
    case 'new_flight':
      return <Plane className="h-3 w-3 text-cyan-400" />;
    case 'ground_to_air':
      return <ArrowUp className="h-3 w-3 text-emerald-400" />;
    case 'air_to_ground':
      return <ArrowDown className="h-3 w-3 text-amber-400" />;
    case 'region_change':
      return <MapPin className="h-3 w-3 text-purple-400" />;
  }
}

function getActivityColor(type: ActivityItem['type']): string {
  switch (type) {
    case 'new_flight':
      return 'border-cyan-800/50 bg-cyan-950/20';
    case 'ground_to_air':
      return 'border-emerald-800/50 bg-emerald-950/20';
    case 'air_to_ground':
      return 'border-amber-800/50 bg-amber-950/20';
    case 'region_change':
      return 'border-purple-800/50 bg-purple-950/20';
  }
}

function getActivityBadge(type: ActivityItem['type']) {
  switch (type) {
    case 'new_flight':
      return <Badge variant="outline" className="text-cyan-400 border-cyan-700/50 text-[9px] py-0">Новый</Badge>;
    case 'ground_to_air':
      return <Badge variant="outline" className="text-emerald-400 border-emerald-700/50 text-[9px] py-0">Взлёт</Badge>;
    case 'air_to_ground':
      return <Badge variant="outline" className="text-amber-400 border-amber-700/50 text-[9px] py-0">Посадка</Badge>;
    case 'region_change':
      return <Badge variant="outline" className="text-purple-400 border-purple-700/50 text-[9px] py-0">Регион</Badge>;
  }
}

export default function ActivityFeed({ activities, onClear }: ActivityFeedProps) {
  const recentCount = activities.filter(a => Date.now() - a.timestamp < 60000).length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.35 }}
    >
      <Card className="bg-tracker-card/80 backdrop-blur-sm border-tracker-border/30">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-white text-sm flex items-center gap-2">
              <Activity className="h-4 w-4 text-cyan-400" />
              Лента событий
              {recentCount > 0 && (
                <span className="flex items-center gap-1">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-cyan-500" />
                  </span>
                  <span className="text-xs text-cyan-400 font-normal">{recentCount}</span>
                </span>
              )}
            </CardTitle>
            {activities.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onClear}
                className="h-6 text-xs text-gray-500 hover:text-white"
              >
                <Trash2 className="h-3 w-3 mr-1" />
                Очистить
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {activities.length === 0 ? (
            <div className="text-center py-6 text-gray-500 text-sm">
              <Bell className="h-8 w-8 mx-auto mb-2 opacity-30" />
              <p>События появятся автоматически</p>
              <p className="text-xs text-gray-600 mt-1">Новые рейсы, взлёты, посадки</p>
            </div>
          ) : (
            <ScrollArea className="max-h-[220px]">
              <div className="space-y-1">
                <AnimatePresence initial={false}>
                  {activities.slice(0, 25).map((activity) => (
                    <motion.div
                      key={activity.id}
                      initial={{ opacity: 0, x: -15, height: 0 }}
                      animate={{ opacity: 1, x: 0, height: 'auto' }}
                      exit={{ opacity: 0, x: 15, height: 0 }}
                      transition={{ duration: 0.25 }}
                      className={`flex items-center gap-2 p-1.5 rounded-md border ${getActivityColor(activity.type)} text-xs`}
                    >
                      <div className="shrink-0">
                        {getActivityIcon(activity.type)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          {activity.callsign && (
                            <span className="text-white font-mono text-[11px] truncate max-w-[80px]">
                              {activity.callsign}
                            </span>
                          )}
                          {getActivityBadge(activity.type)}
                        </div>
                        <div className="text-gray-400 text-[10px] truncate">
                          {activity.message}
                        </div>
                      </div>
                      <div className="text-gray-600 text-[10px] font-mono shrink-0">
                        {formatTime(activity.timestamp)}
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}
