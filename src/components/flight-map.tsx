'use client';

import { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Plane, Maximize2, Minimize2, MapPin, Radio } from 'lucide-react';
import { AIRPORTS } from '@/lib/airports';
import { DETAILED_CONTINENTS, OCEAN_LABELS } from '@/lib/continent-data';

interface FlightMapProps {
  flights: {
    icao24: string;
    callsign: string | null;
    origin_country: string;
    longitude: number | null;
    latitude: number | null;
    baro_altitude: number | null;
    on_ground: boolean;
    velocity: number | null;
    true_track: number | null;
    vertical_rate: number | null;
    squawk?: string | null;
  }[];
  regionBounds?: { lamin: number; lamax: number; lomin: number; lomax: number };
  regionId?: string;
  onFlightClick?: (flight: FlightMapProps['flights'][0]) => void;
  showAirports?: boolean;
  onToggleAirports?: () => void;
}

const MAP_WIDTH = 900;
const MAP_HEIGHT = 450;
const LON_MIN = -180;
const LON_MAX = 180;
const LAT_MIN = -60;
const LAT_MAX = 80;

function projectPoint(lon: number, lat: number): { x: number; y: number } {
  const x = ((lon - LON_MIN) / (LON_MAX - LON_MIN)) * MAP_WIDTH;
  const y = ((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * MAP_HEIGHT;
  return { x, y };
}

function computeDefaultView(regionBounds?: FlightMapProps['regionBounds']): string {
  if (regionBounds) {
    const p1 = projectPoint(regionBounds.lomin, regionBounds.lamax);
    const p2 = projectPoint(regionBounds.lomax, regionBounds.lamin);
    const w = p2.x - p1.x;
    const h = p2.y - p1.y;
    const padding = 20;
    return `${p1.x - padding} ${p1.y - padding} ${w + padding * 2} ${h + padding * 2}`;
  }
  return `0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`;
}

// Animated radar sweep component
function RadarSweep({ center }: { center: { x: number; y: number } }) {
  return (
    <g transform={`translate(${center.x}, ${center.y})`}>
      <circle r="0" fill="none" stroke="#06b6d4" strokeWidth="0.3" opacity="0">
        <animate attributeName="r" from="0" to="30" dur="3s" repeatCount="indefinite" />
        <animate attributeName="opacity" from="0.4" to="0" dur="3s" repeatCount="indefinite" />
      </circle>
      <circle r="0" fill="none" stroke="#06b6d4" strokeWidth="0.2" opacity="0">
        <animate attributeName="r" from="0" to="30" dur="3s" begin="1s" repeatCount="indefinite" />
        <animate attributeName="opacity" from="0.3" to="0" dur="3s" begin="1s" repeatCount="indefinite" />
      </circle>
      <circle r="0" fill="none" stroke="#06b6d4" strokeWidth="0.2" opacity="0">
        <animate attributeName="r" from="0" to="30" dur="3s" begin="2s" repeatCount="indefinite" />
        <animate attributeName="opacity" from="0.2" to="0" dur="3s" begin="2s" repeatCount="indefinite" />
      </circle>
    </g>
  );
}

// Inner map component that resets via key when region changes
function MapInner({ flights, regionBounds, onFlightClick, isFullscreen, onToggleFullscreen, showAirports, onToggleAirports }: {
  flights: FlightMapProps['flights'];
  regionBounds?: FlightMapProps['regionBounds'];
  onFlightClick?: FlightMapProps['onFlightClick'];
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  showAirports: boolean;
  onToggleAirports: () => void;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [viewBox, setViewBox] = useState(() => computeDefaultView(regionBounds));
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [viewBoxStart, setViewBoxStart] = useState({ x: 0, y: 0, w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [hoveredFlight, setHoveredFlight] = useState<string | null>(null);
  const [hoveredAirport, setHoveredAirport] = useState<string | null>(null);
  const [radarAngle, setRadarAngle] = useState(0);

  // Animate radar sweep rotation — use requestAnimationFrame throttled to ~15 FPS,
  // and pause entirely when the tab is hidden to save CPU/battery.
  useEffect(() => {
    let rafId: number | null = null;
    let lastUpdate = 0;
    const minInterval = 1000 / 15; // ~15 FPS is enough for a smooth sweep

    const tick = (ts: number) => {
      if (ts - lastUpdate >= minInterval) {
        lastUpdate = ts;
        setRadarAngle(prev => (prev + 3) % 360);
      }
      rafId = requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      if (document.hidden) {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else if (rafId === null) {
        rafId = requestAnimationFrame(tick);
      }
    };

    if (!document.hidden) {
      rafId = requestAnimationFrame(tick);
    }
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const positionedFlights = useMemo(() =>
    flights.filter(f => f.longitude !== null && f.latitude !== null && !f.on_ground),
    [flights]
  );

  const resetView = useCallback(() => {
    setViewBox(computeDefaultView(regionBounds));
    setZoom(1);
  }, [regionBounds]);

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 1.1 : 0.9;
    const newZoom = Math.max(0.5, Math.min(12, zoom * factor));
    setZoom(newZoom);

    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;

    const mouseX = ((e.clientX - rect.left) / rect.width) * MAP_WIDTH;
    const mouseY = ((e.clientY - rect.top) / rect.height) * MAP_HEIGHT;

    const newW = MAP_WIDTH / newZoom;
    const newH = MAP_HEIGHT / newZoom;

    const oldVB = viewBox.split(' ').map(Number);
    const oldX = oldVB[0];
    const oldY = oldVB[1];

    const newX = oldX + (mouseX - oldX) * (1 - 1 / factor);
    const newY = oldY + (mouseY - oldY) * (1 - 1 / factor);

    setViewBox(`${newX} ${newY} ${newW} ${newH}`);
  }, [zoom, viewBox]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX, y: e.clientY });
    const parts = viewBox.split(' ').map(Number);
    setViewBoxStart({ x: parts[0], y: parts[1], w: parts[2], h: parts[3] });
  }, [viewBox]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging) return;
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;

    const scale = viewBoxStart.w / rect.width;
    const dx = (e.clientX - dragStart.x) * scale;
    const dy = (e.clientY - dragStart.y) * scale;

    setViewBox(`${viewBoxStart.x - dx} ${viewBoxStart.y - dy} ${viewBoxStart.w} ${viewBoxStart.h}`);
  }, [isDragging, dragStart, viewBoxStart]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  // ---- Touch gesture support (pinch-to-zoom + pan) ----------------------------
  // Touch handling is implemented separately from mouse handling because
  // browsers deliver pointer events for touches that we don't want to mix
  // with mouse events (e.g. scroll-vs-drag ambiguity). We track up to two
  // active touches; one-touch drag pans, two-touch pinch zooms.
  const touchStateRef = useRef<{
    pointers: Map<number, { x: number; y: number }>;
    initialDistance: number | null;
    initialZoom: number;
    initialViewBox: { x: number; y: number; w: number; h: number } | null;
    initialCenter: { x: number; y: number } | null;
    panStart: { x: number; y: number; viewBox: { x: number; y: number; w: number; h: number } } | null;
  }>({
    pointers: new Map(),
    initialDistance: null,
    initialZoom: 1,
    initialViewBox: null,
    initialCenter: null,
    panStart: null,
  });

  const onTouchStart = useCallback((e: React.TouchEvent) => {
    if (e.touches.length === 0) return;
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;

    const state = touchStateRef.current;
    state.pointers.clear();
    for (let i = 0; i < e.touches.length; i++) {
      const t = e.touches[i];
      state.pointers.set(t.identifier, { x: t.clientX, y: t.clientY });
    }

    const parts = viewBox.split(' ').map(Number);
    state.initialViewBox = { x: parts[0], y: parts[1], w: parts[2], h: parts[3] };
    state.initialZoom = zoom;

    if (e.touches.length === 2) {
      const [a, b] = Array.from(state.pointers.values());
      state.initialDistance = Math.hypot(a.x - b.x, a.y - b.y);
      state.initialCenter = {
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
      };
      state.panStart = null;
    } else if (e.touches.length === 1) {
      state.initialDistance = null;
      state.initialCenter = null;
      state.panStart = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
        viewBox: state.initialViewBox,
      };
    }
  }, [viewBox, zoom]);

  const onTouchMove = useCallback((e: React.TouchEvent) => {
    const state = touchStateRef.current;
    if (state.pointers.size === 0) return;

    // Update tracked pointer positions.
    for (let i = 0; i < e.touches.length; i++) {
      const t = e.touches[i];
      const existing = state.pointers.get(t.identifier);
      if (existing) {
        existing.x = t.clientX;
        existing.y = t.clientY;
      }
    }

    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || !state.initialViewBox) return;

    // Prevent the page from scrolling while the user is manipulating the map.
    if (e.cancelable) e.preventDefault();

    if (state.pointers.size >= 2 && state.initialDistance && state.initialCenter) {
      // Pinch-to-zoom.
      const pts = Array.from(state.pointers.values()).slice(0, 2);
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const ratio = dist / state.initialDistance;
      const newZoom = Math.max(0.5, Math.min(12, state.initialZoom * ratio));
      setZoom(newZoom);

      const ivb = state.initialViewBox;
      const newW = MAP_WIDTH / newZoom;
      const newH = MAP_HEIGHT / newZoom;

      // Zoom around the pinch center for a natural feel.
      const cx = ((state.initialCenter.x - rect.left) / rect.width) * MAP_WIDTH;
      const cy = ((state.initialCenter.y - rect.top) / rect.height) * MAP_HEIGHT;

      // Keep the world point under the pinch center stationary.
      const origWorldX = ivb.x + (cx / MAP_WIDTH) * ivb.w;
      const origWorldY = ivb.y + (cy / MAP_HEIGHT) * ivb.h;

      const newX = origWorldX - (cx / MAP_WIDTH) * newW;
      const newY = origWorldY - (cy / MAP_HEIGHT) * newH;
      setViewBox(`${newX} ${newY} ${newW} ${newH}`);
    } else if (state.panStart) {
      // Single-finger pan.
      const ivb = state.panStart.viewBox;
      const scale = ivb.w / rect.width;
      const dx = (e.touches[0].clientX - state.panStart.x) * scale;
      const dy = (e.touches[0].clientY - state.panStart.y) * scale;
      setViewBox(`${ivb.x - dx} ${ivb.y - dy} ${ivb.w} ${ivb.h}`);
    }
  }, []);

  const onTouchEnd = useCallback((e: React.TouchEvent) => {
    const state = touchStateRef.current;
    // Remove lifted pointers.
    const stillDown = new Set<number>();
    for (let i = 0; i < e.touches.length; i++) stillDown.add(e.touches[i].identifier);
    for (const id of Array.from(state.pointers.keys())) {
      if (!stillDown.has(id)) state.pointers.delete(id);
    }

    if (state.pointers.size < 2) {
      state.initialDistance = null;
      state.initialCenter = null;
    }
    if (state.pointers.size === 0) {
      state.panStart = null;
      state.initialViewBox = null;
    } else if (state.pointers.size === 1 && state.initialViewBox) {
      // Switch from pinch back to pan — re-anchor pan to the remaining finger.
      const [pos] = Array.from(state.pointers.values());
      const parts = viewBox.split(' ').map(Number);
      state.panStart = {
        x: pos.x,
        y: pos.y,
        viewBox: { x: parts[0], y: parts[1], w: parts[2], h: parts[3] },
      };
      state.initialDistance = null;
      state.initialCenter = null;
    }
  }, [viewBox]);

  function getAltitudeColor(altitude: number | null): string {
    if (altitude === null) return '#6b7280';
    if (altitude < 2000) return '#22c55e';
    if (altitude < 5000) return '#eab308';
    if (altitude < 8000) return '#f97316';
    if (altitude < 11000) return '#ef4444';
    return '#a855f7';
  }

  const gridLines = useMemo(() => {
    const lines: React.ReactNode[] = [];
    for (let lon = -180; lon <= 180; lon += 30) {
      const p1 = projectPoint(lon, LAT_MAX);
      const p2 = projectPoint(lon, LAT_MIN);
      lines.push(
        <line key={`lon-${lon}`} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="var(--tracker-grid)" strokeWidth="0.3" />
      );
    }
    for (let lat = -60; lat <= 80; lat += 20) {
      const p1 = projectPoint(LON_MIN, lat);
      const p2 = projectPoint(LON_MAX, lat);
      lines.push(
        <line key={`lat-${lat}`} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="var(--tracker-grid)" strokeWidth="0.3" />
      );
    }
    return lines;
  }, []);

  // Equator and prime meridian - slightly more visible
  const majorGridLines = useMemo(() => {
    const eq = projectPoint(LON_MIN, 0);
    const eq2 = projectPoint(LON_MAX, 0);
    const pm = projectPoint(0, LAT_MAX);
    const pm2 = projectPoint(0, LAT_MIN);
    return (
      <>
        <line x1={eq.x} y1={eq.y} x2={eq2.x} y2={eq2.y} stroke="var(--tracker-land-stroke)" strokeWidth="0.5" strokeDasharray="4 2" />
        <line x1={pm.x} y1={pm.y} x2={pm2.x} y2={pm2.y} stroke="var(--tracker-land-stroke)" strokeWidth="0.5" strokeDasharray="4 2" />
      </>
    );
  }, []);

  const hoveredFlightData = useMemo(() => {
    if (!hoveredFlight) return null;
    return positionedFlights.find(f => f.icao24 === hoveredFlight);
  }, [hoveredFlight, positionedFlights]);

  // Compute radar center based on region bounds
  const radarCenter = useMemo(() => {
    if (regionBounds) {
      const centerLon = (regionBounds.lomin + regionBounds.lomax) / 2;
      const centerLat = (regionBounds.lamin + regionBounds.lamax) / 2;
      return projectPoint(centerLon, centerLat);
    }
    return projectPoint(0, 30);
  }, [regionBounds]);

  return (
    <>
      <CardHeader className="pb-2 flex flex-row items-center justify-between">
        <CardTitle className="text-white text-lg flex items-center gap-2">
          <Plane className="h-5 w-5 text-cyan-400" />
          Карта воздушного трафика
          <div className="flex items-center gap-1 ml-1">
            <Radio className="h-3 w-3 text-cyan-500 animate-pulse" />
            <span className="text-xs text-cyan-500 font-normal">LIVE</span>
          </div>
        </CardTitle>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-cyan-400 border-cyan-800 bg-cyan-950/50">
            {positionedFlights.length} рейсов в воздухе
          </Badge>
          <button
            onClick={onToggleAirports}
            className={`text-xs px-2 py-1 rounded transition-colors border ${
              showAirports
                ? 'text-amber-400 bg-amber-950/30 border-amber-800/50'
                : 'text-gray-500 bg-cyan-950/30 border-cyan-800/30'
            }`}
          >
            <MapPin className="h-3.5 w-3.5 inline mr-0.5" />
            Аэропорты
          </button>
          <button
            onClick={resetView}
            className="text-xs text-cyan-400 hover:text-cyan-300 bg-cyan-950/50 border border-cyan-800 px-2 py-1 rounded transition-colors"
          >
            Сбросить вид
          </button>
          <button
            onClick={onToggleFullscreen}
            className="text-xs text-cyan-400 hover:text-cyan-300 bg-cyan-950/50 border border-cyan-800 p-1.5 rounded transition-colors"
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="relative">
          <svg
            ref={svgRef}
            viewBox={viewBox}
            className="w-full cursor-grab active:cursor-grabbing touch-none"
            style={{ height: isFullscreen ? 'calc(100vh - 60px)' : '500px', background: 'var(--tracker-ocean)' }}
            onWheel={handleWheel}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEnd}
            onTouchCancel={onTouchEnd}
          >
            {/* Deep ocean gradient background */}
            <defs>
              <radialGradient id="oceanGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#0a1e38" />
                <stop offset="100%" stopColor="#060e1e" />
              </radialGradient>
              <filter id="glow">
                <feGaussianBlur stdDeviation="1.5" result="coloredBlur" />
                <feMerge>
                  <feMergeNode in="coloredBlur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <filter id="strongGlow">
                <feGaussianBlur stdDeviation="3" result="coloredBlur" />
                <feMerge>
                  <feMergeNode in="coloredBlur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <linearGradient id="continentFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1a3352" />
                <stop offset="100%" stopColor="#142842" />
              </linearGradient>
            </defs>
            <rect x="0" y="0" width={MAP_WIDTH} height={MAP_HEIGHT} fill="var(--tracker-ocean)" />

            {/* Grid lines */}
            {gridLines}
            {majorGridLines}

            {/* Continent outlines with improved fill */}
            {DETAILED_CONTINENTS.map((path, i) => (
              <path
                key={`continent-${i}`}
                d={path}
                fill="var(--tracker-land)"
                stroke="var(--tracker-land-stroke)"
                strokeWidth="0.5"
                opacity="0.85"
              />
            ))}

            {/* Ocean labels (only visible when zoomed out) */}
            {zoom < 2 && OCEAN_LABELS.map((label) => {
              const pos = projectPoint(label.lon, label.lat);
              return (
                <text
                  key={label.name}
                  x={pos.x}
                  y={pos.y}
                  fill="var(--tracker-grid)"
                  fontSize="6"
                  fontFamily="sans-serif"
                  textAnchor="middle"
                  fontWeight="300"
                  letterSpacing="2"
                >
                  {label.name}
                </text>
              );
            })}

            {/* Radar sweep */}
            <RadarSweep center={radarCenter} />

            {/* Rotating radar beam */}
            <g transform={`translate(${radarCenter.x}, ${radarCenter.y})`}>
              <line
                x1="0" y1="0"
                x2={40 * Math.cos((radarAngle - 90) * Math.PI / 180)}
                y2={40 * Math.sin((radarAngle - 90) * Math.PI / 180)}
                stroke="#06b6d4"
                strokeWidth="0.3"
                opacity="0.4"
              />
            </g>

            {/* Airport markers */}
            {showAirports && AIRPORTS.map(([icao, name, lat, lon]) => {
              const pos = projectPoint(lon, lat);
              const isHovered = hoveredAirport === icao;
              return (
                <g
                  key={icao}
                  transform={`translate(${pos.x}, ${pos.y})`}
                  onMouseEnter={() => setHoveredAirport(icao)}
                  onMouseLeave={() => setHoveredAirport(null)}
                  className="cursor-default"
                >
                  {/* Airport pulse dot */}
                  <circle r={isHovered ? 1 : 0.5} fill="#f59e0b" opacity={0.3}>
                    <animate attributeName="r" from="0.5" to="3" dur="2s" repeatCount="indefinite" />
                    <animate attributeName="opacity" from="0.4" to="0" dur="2s" repeatCount="indefinite" />
                  </circle>
                  <circle r={isHovered ? 3 : 2} fill="#f59e0b" stroke="#fbbf24" strokeWidth="0.5" opacity={0.8} />
                  {zoom >= 1.5 && (
                    <text
                      x={4}
                      y={3}
                      fill={isHovered ? '#fbbf24' : '#94a3b8'}
                      fontSize={isHovered ? '5' : '3.5'}
                      fontFamily="monospace"
                      opacity={0.9}
                    >
                      {icao}
                    </text>
                  )}
                  {isHovered && (
                    <>
                      <rect x="5" y="-12" width="70" height="14" rx="2" fill="#060e1e" stroke="#164e63" strokeWidth="0.5" opacity="0.95" />
                      <text x="8" y="-2" fill="#fbbf24" fontSize="4" fontFamily="sans-serif" fontWeight="bold">{icao}</text>
                      <text x="22" y="-2" fill="#94a3b8" fontSize="3.5" fontFamily="sans-serif">{name}</text>
                    </>
                  )}
                </g>
              );
            })}

            {/* Flight markers */}
            {positionedFlights.map((flight) => {
              if (flight.longitude === null || flight.latitude === null) return null;
              const pos = projectPoint(flight.longitude, flight.latitude);
              const color = getAltitudeColor(flight.baro_altitude);
              const rotation = flight.true_track ?? 0;
              const isHovered = hoveredFlight === flight.icao24;

              // Generate a short trajectory line based on heading
              const trailLen = 5; // degrees worth of trail
              const trailRad = ((rotation - 180) * Math.PI) / 180;
              const distFactor = 0.5 + (flight.velocity ?? 200) / 600; // faster = longer trail
              const trailEndLon = flight.longitude + Math.sin(trailRad) * trailLen * distFactor;
              const trailEndLat = flight.latitude + Math.cos(trailRad) * trailLen * distFactor;
              const trailEnd = projectPoint(trailEndLon, trailEndLat);

              return (
                <g
                  key={flight.icao24}
                  transform={`translate(${pos.x}, ${pos.y})`}
                  onClick={() => onFlightClick?.(flight)}
                  onMouseEnter={() => setHoveredFlight(flight.icao24)}
                  onMouseLeave={() => setHoveredFlight(null)}
                  className="cursor-pointer"
                >
                  {/* Trajectory trail line */}
                  <line
                    x1="0"
                    y1="0"
                    x2={trailEnd.x - pos.x}
                    y2={trailEnd.y - pos.y}
                    stroke={color}
                    strokeWidth={isHovered ? 1.2 : 0.5}
                    opacity={isHovered ? 0.6 : 0.25}
                    strokeLinecap="round"
                  />

                  {/* Plane icon */}
                  <g transform={`rotate(${rotation})`}>
                    <polygon
                      points={isHovered ? "0,-8 5,5 -5,5" : "0,-4 2,2 -2,2"}
                      fill={color}
                      stroke={isHovered ? '#fff' : 'none'}
                      strokeWidth={isHovered ? 1.2 : 0}
                      opacity={0.9}
                      filter={isHovered ? 'url(#glow)' : undefined}
                    />
                  </g>

                  {/* Hover pulse animation */}
                  {isHovered && (
                    <>
                      <circle r="10" fill="none" stroke={color} strokeWidth="0.8" opacity="0.5">
                        <animate attributeName="r" from="4" to="14" dur="1s" repeatCount="indefinite" />
                        <animate attributeName="opacity" from="0.6" to="0" dur="1s" repeatCount="indefinite" />
                      </circle>
                      <circle r="10" fill="none" stroke={color} strokeWidth="0.5" opacity="0.3">
                        <animate attributeName="r" from="4" to="18" dur="1.5s" repeatCount="indefinite" />
                        <animate attributeName="opacity" from="0.4" to="0" dur="1.5s" repeatCount="indefinite" />
                      </circle>
                    </>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Hovered Flight Info */}
          <AnimatePresence>
            {hoveredFlightData && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                className="absolute bottom-14 right-3 bg-tracker-bg/95 backdrop-blur-md border border-tracker-accent/30 rounded-lg p-3 text-xs min-w-[200px] shadow-lg shadow-cyan-950/50"
              >
                <div className="text-cyan-300 font-semibold mb-1.5 flex items-center gap-1.5">
                  <Plane className="h-3.5 w-3.5" />
                  {hoveredFlightData.callsign ?? hoveredFlightData.icao24}
                  <Badge variant="outline" className="text-[9px] border-cyan-700 text-cyan-400 ml-auto">
                    {hoveredFlightData.icao24}
                  </Badge>
                </div>
                <div className="space-y-1 text-gray-300">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Страна</span>
                    <span>{hoveredFlightData.origin_country}</span>
                  </div>
                  {hoveredFlightData.baro_altitude !== null && (
                    <div className="flex justify-between">
                      <span className="text-gray-500">Высота</span>
                      <span className="font-mono">{Math.round(hoveredFlightData.baro_altitude).toLocaleString()} м</span>
                    </div>
                  )}
                  {hoveredFlightData.velocity !== null && (
                    <div className="flex justify-between">
                      <span className="text-gray-500">Скорость</span>
                      <span className="font-mono">{Math.round(hoveredFlightData.velocity * 3.6)} км/ч</span>
                    </div>
                  )}
                  {hoveredFlightData.true_track !== null && (
                    <div className="flex justify-between">
                      <span className="text-gray-500">Курс</span>
                      <span className="font-mono">{Math.round(hoveredFlightData.true_track)}°</span>
                    </div>
                  )}
                  {hoveredFlightData.squawk && (
                    <div className="flex justify-between">
                      <span className="text-gray-500">Squawk</span>
                      <span className="font-mono">{hoveredFlightData.squawk}</span>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 mt-2 pt-2 border-t border-tracker-border/20">
                  <a
                    href={`https://www.flightradar24.com/${hoveredFlightData.callsign ?? hoveredFlightData.icao24}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={e => e.stopPropagation()}
                    className="text-[10px] text-cyan-400 hover:text-cyan-300 underline"
                  >
                    Flightradar24
                  </a>
                  <a
                    href={`https://globe.adsbexchange.com/?icao=${hoveredFlightData.icao24}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={e => e.stopPropagation()}
                    className="text-[10px] text-cyan-400 hover:text-cyan-300 underline"
                  >
                    ADS-B Exchange
                  </a>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Legend */}
          <div className="absolute bottom-3 left-3 bg-tracker-bg/90 backdrop-blur-sm border border-tracker-accent/20 rounded-lg p-3 text-xs">
            <div className="text-cyan-300 font-semibold mb-2">Высота (м)</div>
            <div className="flex flex-col gap-1">
              {[
                { color: '#22c55e', label: '< 2,000 м' },
                { color: '#eab308', label: '2,000-5,000 м' },
                { color: '#f97316', label: '5,000-8,000 м' },
                { color: '#ef4444', label: '8,000-11,000 м' },
                { color: '#a855f7', label: '> 11,000 м' },
              ].map(({ color, label }) => (
                <div key={label} className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: color, boxShadow: `0 0 4px ${color}40` }} />
                  <span className="text-gray-300">{label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Zoom indicator */}
          <div className="absolute top-3 right-3 bg-tracker-bg/90 backdrop-blur-sm border border-tracker-accent/20 rounded-lg px-2 py-1 text-xs text-cyan-300 font-mono">
            ×{zoom.toFixed(1)}
          </div>
        </div>
      </CardContent>
    </>
  );
}

export default function FlightMap({ flights, regionBounds, regionId, onFlightClick, showAirports = true, onToggleAirports }: FlightMapProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Keyboard shortcuts: F toggles fullscreen, Escape exits it.
  useEffect(() => {
    const onToggleFullscreen = () => setIsFullscreen(prev => !prev);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('opensky:toggle-fullscreen', onToggleFullscreen);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('opensky:toggle-fullscreen', onToggleFullscreen);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <TooltipProvider delayDuration={100}>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1 }}
      >
        <Card className={`overflow-hidden border-0 bg-tracker-surface ${isFullscreen ? 'fixed inset-0 z-50 rounded-none' : ''}`}>
          {/* Using regionId as key resets the MapInner state when region changes */}
          <MapInner
            key={regionId ?? 'default'}
            flights={flights}
            regionBounds={regionBounds}
            onFlightClick={onFlightClick}
            isFullscreen={isFullscreen}
            onToggleFullscreen={() => setIsFullscreen(prev => !prev)}
            showAirports={showAirports}
            onToggleAirports={onToggleAirports ?? (() => {})}
          />
        </Card>
      </motion.div>
    </TooltipProvider>
  );
}
