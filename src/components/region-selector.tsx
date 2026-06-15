'use client';

import { motion } from 'framer-motion';
import { Globe } from 'lucide-react';

export interface Region {
  id: string;
  name: string;
  lamin: string;
  lamax: string;
  lomin: string;
  lomax: string;
  emoji: string;
}

export const REGIONS: Region[] = [
  {
    id: 'europe',
    name: 'Европа',
    lamin: '35',
    lamax: '72',
    lomin: '-15',
    lomax: '45',
    emoji: '🇪🇺',
  },
  {
    id: 'north-america',
    name: 'Сев. Америка',
    lamin: '15',
    lamax: '72',
    lomin: '-170',
    lomax: '-50',
    emoji: '🌎',
  },
  {
    id: 'asia',
    name: 'Азия',
    lamin: '5',
    lamax: '65',
    lomin: '55',
    lomax: '150',
    emoji: '🌏',
  },
  {
    id: 'middle-east',
    name: 'Бл. Восток',
    lamin: '10',
    lamax: '42',
    lomin: '25',
    lomax: '65',
    emoji: '🕌',
  },
  {
    id: 'south-america',
    name: 'Юж. Америка',
    lamin: '-55',
    lamax: '12',
    lomin: '-82',
    lomax: '-34',
    emoji: '🌍',
  },
  {
    id: 'global',
    name: 'Весь мир',
    lamin: '-60',
    lamax: '80',
    lomin: '-180',
    lomax: '180',
    emoji: '🌐',
  },
];

interface RegionSelectorProps {
  selectedRegion: string;
  onRegionChange: (region: Region) => void;
}

export default function RegionSelector({ selectedRegion, onRegionChange }: RegionSelectorProps) {
  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      <Globe className="h-4 w-4 text-cyan-400 mr-1" />
      {REGIONS.map((region) => (
        <motion.button
          key={region.id}
          onClick={() => onRegionChange(region)}
          className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 flex items-center gap-1 ${
            selectedRegion === region.id
              ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-600/30'
              : 'bg-cyan-950/40 text-gray-400 hover:text-cyan-300 hover:bg-cyan-900/40 border border-tracker-border/30'
          }`}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          <span>{region.emoji}</span>
          <span className="hidden sm:inline">{region.name}</span>
        </motion.button>
      ))}
    </div>
  );
}
