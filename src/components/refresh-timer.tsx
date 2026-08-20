'use client';

import { useState, useEffect, useRef } from 'react';
import { Progress } from '@/components/ui/progress';

interface RefreshTimerProps {
  intervalMs: number;
  onRefresh: () => void;
  lastUpdated: Date | null;
  isRefreshing: boolean;
  /**
   * If true, the timer is paused (no countdown, no auto-refresh).
   * Used by the parent to pause while the tab is hidden, while a refresh
   * is in flight, etc.
   */
  paused?: boolean;
}

/**
 * Visual refresh timer with a countdown progress bar.
 *
 * Behaviour notes:
 *  - Uses a single 100ms ticker. Functional state updates avoid re-creating
 *    the interval when `elapsed` changes.
 *  - When the parent reports a new `lastUpdated`, the countdown resets to 0
 *    on the next tick (avoids racing with the in-progress tick).
 *  - When `paused` is true (e.g. tab hidden), the ticker stops entirely.
 *    When un-paused, the countdown resumes from where it left off —
 *    the parent is responsible for triggering an immediate refresh if
 *    the data is stale.
 *  - When `intervalMs` changes (adaptive interval), the progress bar
 *    rescales smoothly without triggering an early refresh.
 */
export default function RefreshTimer({
  intervalMs,
  onRefresh,
  lastUpdated,
  isRefreshing,
  paused = false,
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

    if (!paused) start();

    return () => {
      stop();
    };
  }, [intervalMs, paused]);

  // Separate effect that runs only when shouldTriggerRef flips to true.
  // Adding a tiny dependency on `elapsed` ensures this effect re-runs
  // right after the tick that set the flag.
  useEffect(() => {
    if (shouldTriggerRef.current && !isRefreshing) {
      shouldTriggerRef.current = false;
      onRefreshRef.current();
    }
  }, [elapsed, isRefreshing]);

  const progress = Math.min(100, (elapsed / intervalMs) * 100);
  const remainingSeconds = Math.max(0, Math.ceil((intervalMs - elapsed) / 1000));

  return (
    <div className="flex items-center gap-2" title={paused ? 'Обновление приостановлено' : `Следующее обновление через ${remainingSeconds}с`}>
      <div className="w-20">
        <Progress
          value={progress}
          className={`h-1.5 transition-none ${
            paused
              ? 'bg-gray-700 [&>div]:bg-gray-500'
              : isRefreshing
              ? 'bg-gray-800 [&>div]:bg-amber-500'
              : 'bg-gray-800 [&>div]:bg-cyan-500'
          }`}
        />
      </div>
      <span className={`text-xs tabular-nums w-12 ${paused ? 'text-gray-500' : 'text-gray-400'}`}>
        {paused ? '⏸' : isRefreshing ? '...' : `${remainingSeconds}с`}
      </span>
    </div>
  );
}
