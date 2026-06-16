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
  const resetRequestedRef = useRef(false);

  // Keep latest onRefresh without re-creating the interval
  useEffect(() => {
    onRefreshRef.current = onRefresh;
  }, [onRefresh]);

  // When the parent reports a new lastUpdated, request a reset on the next tick.
  useEffect(() => {
    if (lastUpdated) {
      resetRequestedRef.current = true;
    }
  }, [lastUpdated]);

  // Single ticker — uses functional update so we don't depend on `elapsed`.
  // Pauses while the tab is hidden to avoid needlessly firing onRefresh.
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;

    const start = () => {
      if (timer !== null) return;
      timer = setInterval(() => {
        setElapsed(prev => {
          if (resetRequestedRef.current) {
            resetRequestedRef.current = false;
            return 0;
          }
          const next = prev + 100;
          if (next >= intervalMs) {
            shouldTriggerRef.current = true;
            return 0;
          }
          return next;
        });
      }, 100);
    };

    const stop = () => {
      if (timer !== null) {
        clearInterval(timer);
        timer = null;
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        stop();
      } else {
        start();
      }
    };

    if (!document.hidden) start();
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [intervalMs]);

  // Separate effect that runs only when shouldTriggerRef flips to true.
  // Adding a tiny dependency on `elapsed` ensures this effect re-runs
  // right after the tick that set the flag.
  useEffect(() => {
    if (shouldTriggerRef.current) {
      shouldTriggerRef.current = false;
      onRefreshRef.current();
    }
  }, [elapsed]);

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
