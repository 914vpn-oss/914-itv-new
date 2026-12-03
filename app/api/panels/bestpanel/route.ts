import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { isPanelOwner } from '../../../../lib/panel-owner';
import { listBestPanel } from '../../../../lib/bestpanel';

export const dynamic = 'force-dynamic';
export async function POST(req: NextRequest) {
  const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
  const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return json({ error: 'Sign in first.' }, 401);
  try {
    const { data: { user }, error } = await createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } }).auth.getUser(token);
    if (error || !user) return json({ error: 'Sign in again.' }, 401);
    if (!isPanelOwner(user)) return json({ error: 'Owner access required.' }, 403);
    const key = process.env.BESTPANEL_API_TOKEN?.trim() || process.env.BESTPANEL_API_TOKEN2?.trim();
    if (!key) return json({ error: 'Save a BestPanel token with Read lines permission in this deployment environment.' }, 503);
    const accounts = await listBestPanel(key);
    return json({ ok: true, accounts, testedAt: new Date().toISOString(), message: 'Toothless accounts loaded from BestPanel. Matched expiration dates sync daily; use Sync BestPanel now for an immediate update.' });
  } catch {
    return json({ error: 'Could not load BestPanel accounts. Check the token, Read lines permission and provider availability.' }, 502);
  }
}
