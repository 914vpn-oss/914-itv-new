import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

// Report configuration only. A saved key is not proof of a working connection.
export async function GET(req: NextRequest) {
  const headers = { 'Cache-Control': 'no-store' };
  const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return NextResponse.json({ error: 'Sign in to view panel setup.' }, { status: 401, headers });
  try {
    const { data: { user }, error } = await createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } }).auth.getUser(token);
    if (error || !user) return NextResponse.json({ error: 'Sign in again.' }, { status: 401, headers });
    const owner = process.env.PANEL_OWNER_USER_ID || process.env.BESTPANEL_OWNER_USER_ID;
    if (!owner || user.id !== owner) return NextResponse.json({ error: 'Panel access requires the configured owner account.' }, { status: 403, headers });
    return NextResponse.json({ panels: [
      { id: 'redteam', keySaved: Boolean(process.env.REDTEAM_API_KEY), verified: false },
      { id: 'kytv', keySaved: Boolean(process.env.KYTV_API_KEY), verified: false },
      { id: 'bestpanel', keySaved: Boolean(process.env.BESTPANEL_API_TOKEN), verified: false },
    ] }, { headers });
  } catch {
    return NextResponse.json({ error: 'Unable to check panel configuration.' }, { status: 503, headers });
  }
}
