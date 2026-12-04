import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { isPanelOwner } from '../../../../lib/panel-owner';
import { normalizeRedTeam, withRedTeamCsvNotes } from '../../../../lib/redteam';

export const dynamic = 'force-dynamic';

// Read-only fetch. Return only allowlisted customer fields; never upstream passwords or raw errors.
export async function POST(req: NextRequest) {
  const headers = { 'Cache-Control': 'no-store' };
  const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers });
  const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return json({ error: 'Sign in first.' }, 401);
  try {
    const { data: { user }, error } = await createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } }).auth.getUser(token);
    if (error || !user) return json({ error: 'Sign in again.' }, 401);
    if (!isPanelOwner(user)) return json({ error: 'Owner access required.' }, 403);
    const key = process.env.REDTEAM_API_KEY;
    if (!key) return json({ error: 'Save REDTEAM_API_KEY for this deployment environment.' }, 503);
    const response = await fetch('https://redteam.nexus/reseller_api.php?action=list_users', {
      headers: { 'X-API-Key': key, Accept: 'application/json' },
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) return json({ error: response.status === 401 || response.status === 403 ? 'RedTeam rejected the key or its permissions.' : 'RedTeam could not complete the connection test.' }, 502);
    const payload: unknown = await response.json();
    if (!payload || typeof payload !== 'object' || !('result' in payload) || payload.result !== true || !('data' in payload)) {
      return json({ error: 'RedTeam returned an unsuccessful or unexpected response.' }, 502);
    }
    let accounts;
    try { accounts = withRedTeamCsvNotes(normalizeRedTeam(payload), process.env.REDTEAM_CSV_NOTES); } catch {
      return json({ error: 'RedTeam connected, but the customer response format needs verification. No records were imported.' }, 502);
    }
    return json({ accounts, ok: true, testedAt: new Date().toISOString(), message: 'RedTeam accounts loaded. Matched expiration dates sync daily; use Sync RedTeam now for an immediate update.' });
  } catch {
    return json({ error: 'Connection test failed. Check server configuration and RedTeam availability.' }, 503);
  }
}
