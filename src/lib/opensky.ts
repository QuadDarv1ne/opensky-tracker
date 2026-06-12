// OpenSky Network API types and helpers

export interface StateVector {
  icao24: string;
  callsign: string | null;
  origin_country: string;
  time_position: number | null;
  last_contact: number | null;
  longitude: number | null;
  latitude: number | null;
  baro_altitude: number | null;
  on_ground: boolean;
  velocity: number | null;
  true_track: number | null;
  vertical_rate: number | null;
  sensors: number[];
  geo_altitude: number | null;
  squawk: string | null;
  spi: boolean;
  position_source: number;
  category?: number;
}

export interface OpenSkyResponse {
  time: number;
  states: StateVector[];
}

export interface FlightStats {
  totalAircraft: number;
  airborne: number;
  onGround: number;
  countries: number;
  avgAltitude: number;
  avgVelocity: number;
  topCountries: { country: string; count: number }[];
  altitudeDistribution: { range: string; count: number }[];
  velocityDistribution: { range: string; count: number }[];
}

// Calculate stats from flight data
export function calculateStats(states: StateVector[]): FlightStats {
  const airborne = states.filter(s => !s.on_ground && s.baro_altitude !== null);
  const onGround = states.filter(s => s.on_ground);
  const countrySet = new Set(states.map(s => s.origin_country));

  const avgAltitude =
    airborne.length > 0
      ? airborne.reduce((sum, s) => sum + (s.baro_altitude ?? 0), 0) / airborne.length
      : 0;

  const withVelocity = states.filter(s => s.velocity !== null && !s.on_ground);
  const avgVelocity =
    withVelocity.length > 0
      ? withVelocity.reduce((sum, s) => sum + (s.velocity ?? 0), 0) / withVelocity.length
      : 0;

  // Top countries
  const countryCounts = new Map<string, number>();
  states.forEach(s => {
    countryCounts.set(s.origin_country, (countryCounts.get(s.origin_country) ?? 0) + 1);
  });
  const topCountries = Array.from(countryCounts.entries())
    .map(([country, count]) => ({ country, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  // Altitude distribution (in thousands of meters)
  const altRanges = [
    { range: '0-2 km', min: 0, max: 2000 },
    { range: '2-5 km', min: 2000, max: 5000 },
    { range: '5-8 km', min: 5000, max: 8000 },
    { range: '8-10 km', min: 8000, max: 10000 },
    { range: '10-12 km', min: 10000, max: 12000 },
    { range: '12+ km', min: 12000, max: Infinity },
  ];
  const altitudeDistribution = altRanges.map(({ range, min, max }) => ({
    range,
    count: airborne.filter(s => {
      const alt = s.baro_altitude ?? 0;
      return alt >= min && alt < max;
    }).length,
  }));

  // Velocity distribution (m/s)
  const velRanges = [
    { range: '0-100', min: 0, max: 100 },
    { range: '100-200', min: 100, max: 200 },
    { range: '200-250', min: 200, max: 250 },
    { range: '250-300', min: 250, max: 300 },
    { range: '300+', min: 300, max: Infinity },
  ];
  const velocityDistribution = velRanges.map(({ range, min, max }) => ({
    range,
    count: withVelocity.filter(s => {
      const vel = s.velocity ?? 0;
      return vel >= min && vel < max;
    }).length,
  }));

  return {
    totalAircraft: states.length,
    airborne: airborne.length,
    onGround: onGround.length,
    countries: countrySet.size,
    avgAltitude: Math.round(avgAltitude),
    avgVelocity: Math.round(avgVelocity * 3.6) / 10, // Convert to km/h with 1 decimal
    topCountries,
    altitudeDistribution,
    velocityDistribution,
  };
}
