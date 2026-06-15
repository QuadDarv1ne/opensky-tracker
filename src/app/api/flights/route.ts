import { NextResponse } from 'next/server';

// OpenSky Network API route - fetches real-time flight data
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const lamin = searchParams.get('lamin') ?? '35';
  const lamax = searchParams.get('lamax') ?? '72';
  const lomin = searchParams.get('lomin') ?? '-15';
  const lomax = searchParams.get('lomax') ?? '45';

  try {
    const url = `https://opensky-network.org/api/states/all?lamin=${lamin}&lamax=${lamax}&lomin=${lomin}&lomax=${lomax}`;
    
    const response = await fetch(url, {
      headers: {
        'Accept': 'application/json',
      },
      next: { revalidate: 10 },
    });

    if (!response.ok) {
      // If API is rate-limited or down, return demo data
      const demo = generateDemoData(lamin, lamax, lomin, lomax);
      return NextResponse.json({ ...demo, _demo: true });
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch {
    // Return demo data on error
    const demo = generateDemoData(lamin, lamax, lomin, lomax);
    return NextResponse.json({ ...demo, _demo: true });
  }
}

function generateDemoData(lamin: string, lamax: string, lomin: string, lomax: string) {
  const minLat = Number(lamin);
  const maxLat = Number(lamax);
  const minLon = Number(lomin);
  const maxLon = Number(lomax);

  const countries = [
    'United States', 'Germany', 'United Kingdom', 'France', 'China',
    'Japan', 'Brazil', 'Canada', 'Australia', 'India',
    'Italy', 'Spain', 'Netherlands', 'Switzerland', 'UAE',
    'Turkey', 'Russia', 'South Korea', 'Singapore', 'Ireland',
    'Poland', 'Austria', 'Norway', 'Sweden', 'Finland',
    'Denmark', 'Portugal', 'Greece', 'Czech Republic', 'Belgium',
    'Malta', 'Croatia', 'Romania', 'Hungary', 'Bulgaria',
    'Morocco', 'Egypt', 'Israel', 'Saudi Arabia', 'Qatar',
  ];

  const callsigns = [
    'AAL', 'UAL', 'DLH', 'BAW', 'AFR', 'ACA', 'KLM', 'SIA',
    'QFA', 'ETH', 'EK', 'THY', 'JAL', 'KAL', 'AZA', 'IBE',
    'SWR', 'RYR', 'EZY', 'TRA', 'DAL', 'SWA', 'FDX', 'UPS',
    'LOT', 'AUA', 'SAS', 'TAP', 'ELY', 'PGT', 'PGL', 'WZZ',
  ];

  const states: (string | number | boolean | number[] | null)[][] = [];
  const count = 200 + Math.floor(Math.random() * 150);

  for (let i = 0; i < count; i++) {
    const onGround = Math.random() < 0.12;
    const hasPosition = Math.random() > 0.03;
    const lat = minLat + Math.random() * (maxLat - minLat);
    const lon = minLon + Math.random() * (maxLon - minLon);
    const altitude = onGround ? 0 : 1000 + Math.random() * 11000;
    const velocity = onGround ? 0 : 80 + Math.random() * 250;
    const airline = callsigns[Math.floor(Math.random() * callsigns.length)];
    const flightNum = Math.floor(10 + Math.random() * 9990);

    states.push([
      `a${Math.random().toString(36).substring(2, 8)}`,
      `${airline}${flightNum}`,
      countries[Math.floor(Math.random() * countries.length)],
      Math.floor(Date.now() / 1000) - Math.floor(Math.random() * 300),
      Math.floor(Date.now() / 1000) - Math.floor(Math.random() * 60),
      hasPosition ? lon : null,
      hasPosition ? lat : null,
      hasPosition && !onGround ? altitude : null,
      onGround,
      onGround ? null : velocity,
      onGround ? null : Math.random() * 360,
      onGround ? null : (Math.random() - 0.5) * 20,
      [],
      hasPosition && !onGround ? altitude + Math.random() * 100 : null,
      Math.floor(Math.random() * 9000).toString().padStart(4, '0'),
      false,
      0,
    ]);
  }

  return {
    time: Math.floor(Date.now() / 1000),
    states,
  };
}
