'use client';

import { motion } from 'framer-motion';
import { Plane, BarChart3, Table2, Star, Map } from 'lucide-react';

interface MobileNavProps {
  activeSection: string;
  onNavigate: (section: string) => void;
}

const NAV_ITEMS = [
  { id: 'map', label: 'Карта', icon: Map },
  { id: 'stats', label: 'Статистика', icon: BarChart3 },
  { id: 'table', label: 'Таблица', icon: Table2 },
  { id: 'watchlist', label: 'Избранное', icon: Star },
];

export default function MobileNav({ activeSection, onNavigate }: MobileNavProps) {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-tracker-surface/95 backdrop-blur-md border-t border-tracker-border/30 md:hidden">
      <div className="flex items-center justify-around py-2">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
          <motion.button
            key={id}
            onClick={() => onNavigate(id)}
            className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg transition-colors"
            whileTap={{ scale: 0.9 }}
          >
            <Icon
              className={`h-5 w-5 transition-colors ${
                activeSection === id ? 'text-cyan-400' : 'text-gray-500'
              }`}
            />
            <span
              className={`text-[10px] transition-colors ${
                activeSection === id ? 'text-cyan-300' : 'text-gray-500'
              }`}
            >
              {label}
            </span>
            {activeSection === id && (
              <motion.div
                layoutId="mobile-nav-indicator"
                className="h-0.5 w-4 bg-cyan-400 rounded-full"
                transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              />
            )}
          </motion.button>
        ))}
      </div>
    </nav>
  );
}
