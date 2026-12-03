import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { admin } from '../../../../lib/server';
import { isPanelOwner } from '../../../../lib/panel-owner';
import { syncBestPanel } from '../../../../lib/bestpanel-sync';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

// Vercel calls this route once daily; never accept public GETs as sync requests.
export async function GET(req: NextRequest) {
  if (!process.env.CRON_SECRET || req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) return json({ error: 'Unauthorized' }, 401);
  try {
    const result = await syncBestPanel(admin(), req.nextUrl.searchParams.get('dryRun') === 'true');
    return json({ ok: result.failed === 0, ...result }, result.failed ? 503 : 200);
  } catch { return json({ error: 'BestPanel sync failed. Check provider and database configuration.' }, 503); }
}

// Manual sync uses the signed-in owner's existing row-level database permissions.
export async function POST(req: NextRequest) {
  const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return json({ error: 'Sign in first.' }, 401);
  try {
    const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: { user }, error } = await client.auth.getUser(token);
    if (error || !user) return json({ error: 'Sign in again.' }, 401);
    if (!isPanelOwner(user)) return json({ error: 'Owner access required.' }, 403);
    const result = await syncBestPanel(client);
    return json({ ok: result.failed === 0, ...result }, result.failed ? 503 : 200);
  } catch { return json({ error: 'BestPanel sync failed. No email was sent. Try again after checking the connection.' }, 503); }
}
