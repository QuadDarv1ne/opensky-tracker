'use client';

import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { WifiOff, Signal } from 'lucide-react';

interface NetworkStatusProps {
  isRefreshing: boolean;
  lastUpdated: Date | null;
  dataSource: 'live' | 'demo';
  /** Optional measured latency in ms for the most recent fetch. */
  latency?: number | null;
}

export default function NetworkStatus({
  isRefreshing,
  lastUpdated,
  dataSource,
  latency,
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

  return (
    <div className="flex items-center gap-2">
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
