'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_FILTERS, type FilterState } from '@/components/advanced-filters';
import { REGIONS, type Region } from '@/components/region-selector';

interface TrackerState {
  // Region
  selectedRegionId: string;
  setSelectedRegionId: (id: string) => void;
  getSelectedRegion: () => Region;

  // Watchlist
  watchlist: string[];
  toggleWatchlist: (icao24: string) => void;

  // Filters
  activeFilters: FilterState;
  setActiveFilters: (filters: FilterState) => void;

  // Data source
  dataSource: 'live' | 'demo';
  setDataSource: (source: 'live' | 'demo') => void;

  // Map settings
  showAirports: boolean;
  toggleAirports: () => void;

  // Sound settings
  soundEnabled: boolean;
  toggleSound: () => void;

  // Stats history (last 20 data points)
  statsHistory: {
    timestamp: number;
    totalAircraft: number;
    airborne: number;
    avgAltitude: number;
    avgVelocity: number;
  }[];
  addStatsPoint: (point: Omit<TrackerState['statsHistory'][0], 'timestamp'>) => void;

  // Activity feed
  activityFeed: {
    id: string;
    timestamp: number;
    type: 'new_flight' | 'ground_to_air' | 'air_to_ground' | 'region_change';
    message: string;
    icao24?: string;
    callsign?: string;
  }[];
  addActivity: (activity: Omit<TrackerState['activityFeed'][0], 'id' | 'timestamp'>) => void;
  clearActivity: () => void;
}

export const useTrackerStore = create<TrackerState>()(
  persist(
    (set, get) => ({
      // Region
      selectedRegionId: 'europe',
      setSelectedRegionId: (id) => set({ selectedRegionId: id }),
      getSelectedRegion: () => REGIONS.find(r => r.id === get().selectedRegionId) ?? REGIONS[0],

      // Watchlist
      watchlist: [],
      toggleWatchlist: (icao24) =>
        set((state) => ({
          watchlist: state.watchlist.includes(icao24)
            ? state.watchlist.filter((id) => id !== icao24)
            : [...state.watchlist, icao24],
        })),

      // Filters
      activeFilters: DEFAULT_FILTERS,
      setActiveFilters: (filters) => set({ activeFilters: filters }),

      // Data source
      dataSource: 'live',
      setDataSource: (source) => set({ dataSource: source }),

      // Map settings
      showAirports: true,
      toggleAirports: () => set((state) => ({ showAirports: !state.showAirports })),

      // Sound settings
      soundEnabled: false,
      toggleSound: () => set((state) => ({ soundEnabled: !state.soundEnabled })),

      // Stats history
      statsHistory: [],
      addStatsPoint: (point) =>
        set((state) => ({
          statsHistory: [
            ...state.statsHistory.slice(-19),
            { ...point, timestamp: Date.now() },
          ],
        })),

      // Activity feed
      activityFeed: [],
      addActivity: (activity) =>
        set((state) => ({
          activityFeed: [
            { ...activity, id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, timestamp: Date.now() },
            ...state.activityFeed.slice(0, 49),
          ],
        })),
      clearActivity: () => set({ activityFeed: [] }),
    }),
    {
      name: 'opensky-tracker-prefs',
      partialize: (state) => ({
        selectedRegionId: state.selectedRegionId,
        watchlist: state.watchlist,
        activeFilters: state.activeFilters,
        showAirports: state.showAirports,
        soundEnabled: state.soundEnabled,
      }),
    }
  )
);
