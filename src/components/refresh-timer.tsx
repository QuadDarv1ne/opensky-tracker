'use client';

import { useState, useEffect, useRef } from 'react';
import { Progress } from '@/components/ui/progress';

interface RefreshTimerProps {
  intervalMs: number;
  onRefresh: () => void;
  lastUpdated: Date | null;
  isRefreshing: boolean;
}

export default function RefreshTimer({
  intervalMs,
  onRefresh,
  lastUpdated,
  isRefreshing,
}: RefreshTimerProps) {
  const [elapsed, setElapsed] = useState(0);
  const onRefreshRef = useRef(onRefresh);
  const shouldTriggerRef = useRef(false);

  useEffect(() => {
    onRefreshRef.current = onRefresh;
  }, [onRefresh]);

  // Main timer
  useEffect(() => {
    const timer = setInterval(() => {
      setElapsed(prev => {
        const next = prev + 100;
        if (next >= intervalMs) {
          shouldTriggerRef.current = true;
          return 0;
        }
        return next;
      });
    }, 100);
    return () => clearInterval(timer);
  }, [intervalMs]);

  // Trigger refresh in a separate effect to avoid setState-during-render
  useEffect(() => {
    if (shouldTriggerRef.current) {
      shouldTriggerRef.current = false;
      onRefreshRef.current();
    }
  });

  const progress = (elapsed / intervalMs) * 100;
  const remainingSeconds = Math.max(0, Math.ceil((intervalMs - elapsed) / 1000));

  return (
    <div className="flex items-center gap-2">
      <div className="w-20">
        <Progress
          value={progress}
          className="h-1.5 bg-gray-800 [&>div]:bg-cyan-500 transition-none"
        />
      </div>
      <span className="text-xs text-gray-400 tabular-nums w-8">
        {isRefreshing ? '...' : `${remainingSeconds}с`}
      </span>
    </div>
  );
}
