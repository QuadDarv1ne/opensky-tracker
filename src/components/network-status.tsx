'use client';

import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Wifi, WifiOff, Signal, Clock } from 'lucide-react';

interface NetworkStatusProps {
  isRefreshing: boolean;
  lastUpdated: Date | null;
  dataSource: 'live' | 'demo';
}

export default function NetworkStatus({ isRefreshing, lastUpdated, dataSource }: NetworkStatusProps) {
  const [latency, setLatency] = useState<number | null>(null);
  const lastFetchStart = useRef<number>(Date.now());

  useEffect(() => {
    if (isRefreshing) {
      lastFetchStart.current = Date.now();
    } else if (lastUpdated) {
      const elapsed = Date.now() - lastFetchStart.current;
      if (elapsed > 10 && elapsed < 30000) {
        setLatency(elapsed);
      }
    }
  }, [isRefreshing, lastUpdated]);

  const latencyColor = latency === null
    ? 'text-gray-500'
    : latency < 500
    ? 'text-emerald-400'
    : latency < 2000
    ? 'text-amber-400'
    : 'text-rose-400';

  const signalStrength = latency === null
    ? 0
    : latency < 500
    ? 3
    : latency < 1500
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
      {latency !== null && dataSource === 'live' && (
        <span className={`text-[10px] font-mono ${latencyColor}`}>
          {latency < 1000 ? `${latency}мс` : `${(latency / 1000).toFixed(1)}с`}
        </span>
      )}
      {dataSource === 'demo' && (
        <span className="text-[10px] text-amber-400">Offline</span>
      )}
    </div>
  );
}
