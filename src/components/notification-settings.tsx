'use client';

import { Volume2, VolumeX } from 'lucide-react';
import { motion } from 'framer-motion';

interface NotificationSettingsProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
}

export default function NotificationSettings({ soundEnabled, onToggleSound }: NotificationSettingsProps) {
  return (
    <motion.button
      onClick={onToggleSound}
      className="relative p-2 rounded-lg border border-tracker-border/50 bg-tracker-card/50 hover:bg-tracker-accent/10 transition-colors"
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      title={soundEnabled ? 'Выключить звук' : 'Включить звук уведомлений'}
    >
      <motion.div
        initial={false}
        animate={{ rotate: soundEnabled ? 0 : -15 }}
        transition={{ duration: 0.3, ease: 'easeInOut' }}
      >
        {soundEnabled ? (
          <Volume2 className="h-4 w-4 text-tracker-accent" />
        ) : (
          <VolumeX className="h-4 w-4 text-tracker-muted" />
        )}
      </motion.div>
      {soundEnabled && (
        <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-400">
          <span className="absolute inset-0 rounded-full bg-emerald-400 animate-ping" />
        </span>
      )}
    </motion.button>
  );
}
