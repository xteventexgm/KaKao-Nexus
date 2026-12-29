import { NextResponse } from 'next/server';

export function GET() {
  return NextResponse.json({
    status: 'ok',
    service: 'kakao-nexus-web',
    timestamp: new Date().toISOString(),
  });
}
