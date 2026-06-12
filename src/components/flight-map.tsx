'use client';

import { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Plane, Maximize2, Minimize2, MapPin } from 'lucide-react';
import { AIRPORTS } from '@/lib/airports';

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
  }[];
  regionBounds?: { lamin: number; lamax: number; lomin: number; lomax: number };
  regionId?: string;
  onFlightClick?: (flight: FlightMapProps['flights'][0]) => void;
}

// Simplified world map coordinates (major landmass outlines)
const CONTINENT_PATHS = [
  'M480,130 L510,120 L540,115 L560,120 L575,130 L580,150 L575,165 L560,175 L540,180 L520,185 L500,180 L485,170 L475,155 L475,140 Z',
  'M580,110 L620,95 L670,85 L720,90 L760,100 L790,115 L800,140 L790,160 L760,175 L720,185 L680,190 L640,185 L610,175 L590,160 L580,140 Z',
  'M490,195 L520,185 L550,190 L570,205 L575,235 L570,270 L555,300 L535,320 L510,325 L490,315 L480,290 L475,260 L478,230 L485,210 Z',
  'M100,100 L140,85 L180,80 L220,90 L250,110 L260,140 L255,170 L240,195 L220,210 L195,220 L170,225 L145,220 L125,210 L110,195 L100,175 L95,150 L95,125 Z',
  'M200,240 L220,230 L240,235 L255,255 L260,285 L255,320 L245,355 L230,380 L215,395 L200,390 L190,370 L185,340 L183,310 L185,280 L190,260 Z',
  'M720,280 L755,270 L785,275 L800,290 L795,310 L780,325 L755,330 L735,320 L720,305 L718,290 Z',
  'M560,60 L600,50 L660,45 L730,50 L790,60 L830,75 L840,95 L830,110 L800,115 L760,105 L710,95 L660,90 L610,95 L575,105 L560,95 L555,75 Z',
  'M310,40 L340,35 L365,40 L370,60 L360,75 L340,80 L315,75 L305,60 Z',
  'M730,225 L750,220 L775,225 L785,235 L775,245 L755,248 L735,242 Z',
  'M795,135 L805,128 L812,135 L810,150 L800,158 L793,148 Z',
  'M465,120 L475,115 L478,125 L475,132 L468,130 Z',
  'M510,170 L518,165 L525,172 L520,185 L512,185 L508,178 Z',
  'M510,80 L520,70 L535,68 L545,75 L540,90 L525,95 L510,92 Z',
  'M655,185 L670,175 L685,185 L688,210 L680,240 L668,250 L658,235 L652,210 Z',
  'M575,180 L595,175 L615,180 L620,200 L610,210 L590,210 L578,200 Z',
];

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

// Inner map component that resets via key when region changes
function MapInner({ flights, regionBounds, onFlightClick, isFullscreen, onToggleFullscreen }: {
  flights: FlightMapProps['flights'];
  regionBounds?: FlightMapProps['regionBounds'];
  onFlightClick?: FlightMapProps['onFlightClick'];
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [viewBox, setViewBox] = useState(() => computeDefaultView(regionBounds));
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [viewBoxStart, setViewBoxStart] = useState({ x: 0, y: 0, w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [hoveredFlight, setHoveredFlight] = useState<string | null>(null);
  const [showAirports, setShowAirports] = useState(true);
  const [hoveredAirport, setHoveredAirport] = useState<string | null>(null);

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

  function getAltitudeColor(altitude: number | null): string {
    if (altitude === null) return '#6b7280';
    if (altitude < 2000) return '#22c55e';
    if (altitude < 5000) return '#eab308';
    if (altitude < 8000) return '#f97316';
    if (altitude < 11000) return '#ef4444';
    return '#a855f7';
  }

  const gridLines = useMemo(() => {
    const lines = [];
    for (let lon = -180; lon <= 180; lon += 30) {
      const p1 = projectPoint(lon, LAT_MAX);
      const p2 = projectPoint(lon, LAT_MIN);
      lines.push(
        <line key={`lon-${lon}`} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="#1e3a5f" strokeWidth="0.3" />
      );
    }
    for (let lat = -60; lat <= 80; lat += 20) {
      const p1 = projectPoint(LON_MIN, lat);
      const p2 = projectPoint(LON_MAX, lat);
      lines.push(
        <line key={`lat-${lat}`} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="#1e3a5f" strokeWidth="0.3" />
      );
    }
    return lines;
  }, []);

  const hoveredFlightData = useMemo(() => {
    if (!hoveredFlight) return null;
    return positionedFlights.find(f => f.icao24 === hoveredFlight);
  }, [hoveredFlight, positionedFlights]);

  return (
    <>
      <CardHeader className="pb-2 flex flex-row items-center justify-between">
        <CardTitle className="text-white text-lg flex items-center gap-2">
          <Plane className="h-5 w-5 text-cyan-400" />
          Карта воздушного трафика
        </CardTitle>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-cyan-400 border-cyan-800 bg-cyan-950/50">
            {positionedFlights.length} рейсов в воздухе
          </Badge>
          <button
            onClick={() => setShowAirports(prev => !prev)}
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
            className="w-full cursor-grab active:cursor-grabbing"
            style={{ height: isFullscreen ? 'calc(100vh - 60px)' : '500px', background: '#0a1628' }}
            onWheel={handleWheel}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
          >
            <rect x="0" y="0" width={MAP_WIDTH} height={MAP_HEIGHT} fill="#0c1e36" />
            {gridLines}
            {CONTINENT_PATHS.map((path, i) => (
              <path key={i} d={path} fill="#162d4a" stroke="#1e4a7a" strokeWidth="0.5" opacity="0.8" />
            ))}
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
                  <circle r={isHovered ? 3 : 2} fill="#f59e0b" stroke="#fbbf24" strokeWidth="0.5" opacity={0.8} />
                  {zoom >= 2 && (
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
                      <rect x="5" y="-12" width="70" height="14" rx="2" fill="#0a1628" stroke="#164e63" strokeWidth="0.5" opacity="0.95" />
                      <text x="8" y="-2" fill="#fbbf24" fontSize="4" fontFamily="sans-serif" fontWeight="bold">{icao}</text>
                      <text x="22" y="-2" fill="#94a3b8" fontSize="3.5" fontFamily="sans-serif">{name}</text>
                    </>
                  )}
                </g>
              );
            })}
            {positionedFlights.map((flight) => {
              if (flight.longitude === null || flight.latitude === null) return null;
              const pos = projectPoint(flight.longitude, flight.latitude);
              const color = getAltitudeColor(flight.baro_altitude);
              const rotation = flight.true_track ?? 0;
              const isHovered = hoveredFlight === flight.icao24;

              return (
                <g
                  key={flight.icao24}
                  transform={`translate(${pos.x}, ${pos.y})`}
                  onClick={() => onFlightClick?.(flight)}
                  onMouseEnter={() => setHoveredFlight(flight.icao24)}
                  onMouseLeave={() => setHoveredFlight(null)}
                  className="cursor-pointer"
                >
                  <g transform={`rotate(${rotation})`}>
                    <polygon
                      points={isHovered ? "0,-7 4,4 -4,4" : "0,-4 2,2 -2,2"}
                      fill={color}
                      stroke={isHovered ? '#fff' : 'none'}
                      strokeWidth={isHovered ? 1.2 : 0}
                      opacity={0.9}
                    />
                  </g>
                  {isHovered && (
                    <circle r="10" fill="none" stroke={color} strokeWidth="0.8" opacity="0.5">
                      <animate attributeName="r" from="4" to="14" dur="1s" repeatCount="indefinite" />
                      <animate attributeName="opacity" from="0.6" to="0" dur="1s" repeatCount="indefinite" />
                    </circle>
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
                className="absolute bottom-14 right-3 bg-[#0a1628]/95 backdrop-blur-md border border-cyan-900/50 rounded-lg p-3 text-xs min-w-[180px]"
              >
                <div className="text-cyan-300 font-semibold mb-1.5 flex items-center gap-1.5">
                  <Plane className="h-3.5 w-3.5" />
                  {hoveredFlightData.callsign ?? hoveredFlightData.icao24}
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
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Legend */}
          <div className="absolute bottom-3 left-3 bg-[#0a1628]/90 backdrop-blur-sm border border-cyan-900/50 rounded-lg p-3 text-xs">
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
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: color }} />
                  <span className="text-gray-300">{label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Zoom indicator */}
          <div className="absolute top-3 right-3 bg-[#0a1628]/90 backdrop-blur-sm border border-cyan-900/50 rounded-lg px-2 py-1 text-xs text-cyan-300">
            ×{zoom.toFixed(1)}
          </div>
        </div>
      </CardContent>
    </>
  );
}

export default function FlightMap({ flights, regionBounds, regionId, onFlightClick }: FlightMapProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);

  return (
    <TooltipProvider delayDuration={100}>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1 }}
      >
        <Card className={`overflow-hidden border-0 bg-[#0a1628] ${isFullscreen ? 'fixed inset-0 z-50 rounded-none' : ''}`}>
          {/* Using regionId as key resets the MapInner state when region changes */}
          <MapInner
            key={regionId ?? 'default'}
            flights={flights}
            regionBounds={regionBounds}
            onFlightClick={onFlightClick}
            isFullscreen={isFullscreen}
            onToggleFullscreen={() => setIsFullscreen(prev => !prev)}
          />
        </Card>
      </motion.div>
    </TooltipProvider>
  );
}
