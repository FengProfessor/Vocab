import { NextRequest, NextResponse } from 'next/server';

/**
 * 308 Permanent Redirect handler for legacy `/grammar/learn` route.
 * Redirects to canonical `/grammar` roadmap while preserving all search parameters
 * (e.g., `?topic=verb-to-be`, `?roadmapStep=step_123`, `?replay=1`).
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const params = new URLSearchParams();
  request.nextUrl.searchParams.forEach((value, key) => {
    params.set(key, value);
  });
  const qs = params.toString();
  return new NextResponse(null, {
    status: 308,
    headers: {
      Location: `/grammar${qs ? `?${qs}` : ''}`,
    },
  });
}
