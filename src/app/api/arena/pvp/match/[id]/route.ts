import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser, safeErrorResponse, unauthorized } from '@/lib/api-security';
import { getPvPMatchById, updatePvPMatchAction } from '@/lib/arena/arena-store';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  try {
    const auth = await getAuthUser(req);
    if (!auth) return unauthorized();

    const { id } = await params;
    const match = await getPvPMatchById(id, auth.userId);
    if (!match) {
      return NextResponse.json({ success: false, error: 'Không tìm thấy trận đấu' }, { status: 404 });
    }

    return NextResponse.json({ success: true, match });
  } catch (err) {
    return safeErrorResponse(err, 'Không tải được trạng thái trận đấu');
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  try {
    const auth = await getAuthUser(req);
    if (!auth) return unauthorized();

    const { id } = await params;
    const body = (await req.json().catch(() => ({}))) as {
      action?: unknown;
      score?: unknown;
      wordsCrushed?: unknown;
      bestCombo?: unknown;
      accuracy?: unknown;
    };

    const action = String(body.action ?? 'progress');
    if (action !== 'progress' && action !== 'finish' && action !== 'forfeit') {
      return NextResponse.json({ success: false, error: 'Hành động không hợp lệ' }, { status: 400 });
    }

    const match = await updatePvPMatchAction({
      matchId: id,
      userId: auth.userId,
      action,
      score: body.score !== undefined ? Number(body.score) : undefined,
      wordsCrushed: body.wordsCrushed !== undefined ? Number(body.wordsCrushed) : undefined,
      bestCombo: body.bestCombo !== undefined ? Number(body.bestCombo) : undefined,
      accuracy: body.accuracy !== undefined ? Number(body.accuracy) : undefined,
    });

    if (!match) {
      return NextResponse.json({ success: false, error: 'Không tìm thấy trận đấu' }, { status: 404 });
    }

    return NextResponse.json({ success: true, match });
  } catch (err) {
    return safeErrorResponse(err, 'Không cập nhật được trận đấu');
  }
}
