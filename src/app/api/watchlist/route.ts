import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const items = await db.watchlistItem.findMany({
      orderBy: { addedAt: 'desc' },
    });
    return NextResponse.json({ items });
  } catch {
    return NextResponse.json({ items: [] });
  }
}

export async function POST(request: Request) {
  try {
    const { icao24, callsign } = await request.json();
    if (!icao24) {
      return NextResponse.json({ error: 'icao24 required' }, { status: 400 });
    }
    const item = await db.watchlistItem.upsert({
      where: { icao24 },
      update: { callsign: callsign ?? undefined },
      create: { icao24, callsign: callsign ?? undefined },
    });
    return NextResponse.json({ item });
  } catch {
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { icao24 } = await request.json();
    if (!icao24) {
      return NextResponse.json({ error: 'icao24 required' }, { status: 400 });
    }
    await db.watchlistItem.delete({ where: { icao24 } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
}
