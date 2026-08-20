'use client';

import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { WifiOff, Signal, AlertTriangle } from 'lucide-react';

interface NetworkStatusProps {
  isRefreshing: boolean;
  lastUpdated: Date | null;
  dataSource: 'live' | 'demo';
  /** Optional measured latency in ms for the most recent fetch. */
  latency?: number | null;
  /**
   * Rolling success rate over the last N fetches (0..1).
   * null until the first fetch completes.
   */
  successRate?: number | null;
  /** Number of upstream attempts for the most recent fetch (1 = no retries). */
  attempts?: number | null;
}

export default function NetworkStatus({
  isRefreshing,
  lastUpdated,
  dataSource,
  latency,
  successRate,
  attempts,
}: NetworkStatusProps) {
  const [fallbackLatency, setFallbackLatency] = useState<number | null>(null);
  const lastFetchStart = useRef<number | null>(null);

  useEffect(() => {
    if (isRefreshing) {
      lastFetchStart.current = Date.now();
    } else if (lastUpdated && lastFetchStart.current) {
      const elapsed = Date.now() - lastFetchStart.current;
      if (elapsed > 10 && elapsed < 30_000) {
        setFallbackLatency(elapsed);
      }
      lastFetchStart.current = null;
    }
  }, [isRefreshing, lastUpdated]);

  const effectiveLatency = latency ?? fallbackLatency;

  const latencyColor = effectiveLatency === null
    ? 'text-gray-500'
    : effectiveLatency < 500
    ? 'text-emerald-400'
    : effectiveLatency < 2000
    ? 'text-amber-400'
    : 'text-rose-400';

  const signalStrength = effectiveLatency === null
    ? 0
    : effectiveLatency < 500
    ? 3
    : effectiveLatency < 1500
    ? 2
    : 1;

  // Health colour: green when ≥80% success, amber 50-80%, red <50%.
  const healthColor =
    successRate == null
      ? 'text-gray-500'
      : successRate >= 0.8
      ? 'text-emerald-400'
      : successRate >= 0.5
      ? 'text-amber-400'
      : 'text-rose-400';

  const healthPct = successRate == null ? null : Math.round(successRate * 100);

  // Title shown on hover — informative without taking up screen real estate.
  const titleParts: string[] = [];
  if (healthPct !== null) titleParts.push(`Успешность: ${healthPct}%`);
  if (attempts && attempts > 1) titleParts.push(`Попыток: ${attempts}`);
  if (effectiveLatency !== null) titleParts.push(`Задержка: ${effectiveLatency}мс`);
  const title = titleParts.join(' · ') || 'Статус соединения';

  return (
    <div className="flex items-center gap-2" title={title}>
      <div className="flex items-center gap-1.5">
        {dataSource === 'live' ? (
          <div className="flex items-center gap-0.5">
            <Signal className={`h-3.5 w-3.5 ${latencyColor}`} />
            {/* Signal bars */}
            <div className="flex items-end gap-px h-3">
              {[1, 2, 3].map(bar => (
                <motion.div
                  key={bar}
                  className={`w-1 rounded-sm ${
                    bar <= signalStrength
                      ? latencyColor.replace('text-', 'bg-')
                      : 'bg-gray-700'
                  }`}
                  style={{ height: `${bar * 3 + 2}px` }}
                  animate={{ opacity: bar <= signalStrength ? 1 : 0.3 }}
                />
              ))}
            </div>
          </div>
        ) : (
          <WifiOff className="h-3.5 w-3.5 text-amber-400" />
        )}
      </div>

      {/* Health pill — only shown once we have at least one observation.
          Compact on desktop, hidden on mobile (the latency / source pill carries enough signal). */}
      {healthPct !== null && (
        <span
          className={`hidden sm:inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded border ${
            healthColor === 'text-emerald-400'
              ? 'border-emerald-700/40 bg-emerald-950/30'
              : healthColor === 'text-amber-400'
              ? 'border-amber-700/40 bg-amber-950/30'
              : 'border-rose-700/40 bg-rose-950/30'
          } ${healthColor}`}
        >
          {healthPct < 80 && <AlertTriangle className="h-2.5 w-2.5" />}
          {healthPct}%
        </span>
      )}

      {effectiveLatency !== null && dataSource === 'live' && (
        <span className={`text-[10px] font-mono ${latencyColor}`}>
          {effectiveLatency < 1000
            ? `${effectiveLatency}мс`
            : `${(effectiveLatency / 1000).toFixed(1)}с`}
        </span>
      )}
      {dataSource === 'demo' && (
        <span className="text-[10px] text-amber-400">Offline</span>
      )}
    </div>
  );
}
