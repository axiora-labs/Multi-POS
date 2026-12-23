import { NextResponse } from 'next/server';
import { getWeather } from '@/lib/weather';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const district = url.searchParams.get('district') || 'Kandy';
  return NextResponse.json(await getWeather(district));
}
