import { PRIVATE_SESSION_HEADERS, sessionErrorResponse } from '@/lib/session-response';
import { getWebUser } from '@/lib/server-auth-session';
import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase-server';

export async function GET(req: NextRequest) {
  try {
    const supabase = createServiceClient();
    const {
      data: { user },
      error: authError,
    } = await getWebUser(req, { allowShortCache: true });
    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401, headers: PRIVATE_SESSION_HEADERS },
      );
    }

    // Wave 1: Fetch owned group and user memberships in parallel
    const [ownedRes, membershipsRes] = await Promise.all([
      supabase
        .from('groups')
        .select('id, owner_id, plan, seat_limit, invite_code, status, starts_at, expires_at, created_at')
        .eq('owner_id', user.id)
        .eq('status', 'active')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from('group_members')
        .select('group_id')
        .eq('user_id', user.id),
    ]);

    const owned = ownedRes.data;
    const memberGroupIds = (membershipsRes.data ?? [])
      .map((m) => m.group_id as string)
      .filter((gid) => !owned || gid !== owned.id);

    // Wave 2: Fetch owned group's members and joined group metadata in parallel
    const [membersRes, joinedGroupRes] = await Promise.all([
      owned
        ? supabase
            .from('group_members')
            .select('user_id, joined_at')
            .eq('group_id', owned.id)
            .order('joined_at', { ascending: true })
        : Promise.resolve({ data: null }),
      memberGroupIds.length > 0
        ? supabase
            .from('groups')
            .select('id, owner_id, plan, seat_limit, status, expires_at')
            .in('id', memberGroupIds)
            .eq('status', 'active')
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    const members = membersRes.data ?? [];
    const joinedGroupRow = joinedGroupRes.data;

    // Wave 3: Single batched profile query covering both owned-group members and joined-group owner
    const profileIds = new Set<string>();
    for (const m of members) profileIds.add(m.user_id as string);
    if (joinedGroupRow?.owner_id) profileIds.add(joinedGroupRow.owner_id as string);

    const profilesById: Record<string, { full_name?: string; email?: string }> = {};
    if (profileIds.size > 0) {
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .in('id', Array.from(profileIds));
      for (const p of profiles ?? []) {
        profilesById[p.id as string] = { full_name: p.full_name, email: p.email };
      }
    }

    const ownedWithMembers = owned
      ? {
          ...owned,
          seats_used: members.length,
          members: members.map((m) => ({
            user_id: m.user_id,
            joined_at: m.joined_at,
            full_name: profilesById[m.user_id as string]?.full_name ?? null,
            email: profilesById[m.user_id as string]?.email ?? null,
            is_owner: m.user_id === owned.owner_id,
          })),
        }
      : null;

    const joinedGroup = joinedGroupRow
      ? {
          ...joinedGroupRow,
          owner_name:
            profilesById[joinedGroupRow.owner_id as string]?.full_name ??
            profilesById[joinedGroupRow.owner_id as string]?.email ??
            null,
        }
      : null;

    return NextResponse.json(
      { success: true, data: { owned: ownedWithMembers, joined: joinedGroup } },
      { headers: PRIVATE_SESSION_HEADERS },
    );
  } catch (err: unknown) {
    const sessionFailure = sessionErrorResponse(err);
    if (sessionFailure) return sessionFailure;
    const msg = err instanceof Error ? err.message : 'Unknown error';
    console.error('[Groups/mine] Unexpected error:', msg);
    return NextResponse.json(
      { success: false, error: msg },
      { status: 500, headers: PRIVATE_SESSION_HEADERS },
    );
  }
}
