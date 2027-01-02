import { NextRequest, NextResponse } from 'next/server';

/**
 * 308 Permanent Redirect handler for legacy `/grammar/foundation/a1` route.
 * Redirects to canonical `/grammar?level=A1` roadmap view.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const params = new URLSearchParams();
  params.set('level', 'A1');
  request.nextUrl.searchParams.forEach((value, key) => {
    if (key !== 'level') {
      params.set(key, value);
    }
  });
  return new NextResponse(null, {
    status: 308,
    headers: {
      Location: `/grammar?${params.toString()}`,
    },
  });
}
