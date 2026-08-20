import { NextResponse } from 'next/server';
import { getOpenSkyCacheStats } from './flights/route';

export const dynamic = 'force-dynamic';

export async function GET() {
  const startedAt = Date.now();

  return NextResponse.json({
    name: 'OpenSky Tracker API',
    version: '0.2.0',
    time: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    endpoints: {
      flights: '/api/flights?lamin=&lamax=&lomin=&lomax=',
      health: '/api',
    },
    cache: getOpenSkyCacheStats(),
    responseMs: Date.now() - startedAt,
  });
}