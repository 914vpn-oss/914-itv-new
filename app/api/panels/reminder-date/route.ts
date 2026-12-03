import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { isPanelOwner } from '../../../../lib/panel-owner';
import { panelForService } from '../../../../lib/panels';
import { validReminderDate } from '../../../../lib/panel-dates';

export async function POST(req: NextRequest) {
  const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
  const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return json({ error: 'Sign in first.' }, 401);
  try {
    const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: { user }, error } = await client.auth.getUser(token);
    if (error || !user) return json({ error: 'Sign in again.' }, 401);
    if (!isPanelOwner(user)) return json({ error: 'Owner access required.' }, 403);
    const body = await req.json();
    if (!Number.isSafeInteger(body.customerId) || body.customerId < 1 || typeof body.username !== 'string' || !body.username || body.username.length > 200 || !validReminderDate(body.date) || !validReminderDate(body.previousDate)) return json({ error: 'Choose a valid customer and expiration date.' }, 400);
    const panel = body.panel || 'redteam';
    if (panel !== 'redteam' && panel !== 'bestpanel') return json({ error: 'Unsupported panel.' }, 400);
    const { data: rows, error: readError } = await client.from('customers').select('id,username,service,expiration_date').eq('username', body.username);
    if (readError) return json({ error: 'Unable to check the reminder customer.' }, 503);
    const matches = (rows || []).filter(c => panelForService(c.service)?.id === panel);
    if (matches.length !== 1 || matches[0].id !== body.customerId) return json({ error: 'The customer match changed or is ambiguous. Reload the dashboard.' }, 409);
    const customer = matches[0];
    if (customer.expiration_date !== body.previousDate) return json({ error: 'The saved date changed. Reload before updating.' }, 409);
    if (body.date === body.previousDate) return json({ ok: true, date: body.date });
    const { data: updated, error: updateError } = await client.from('customers').update({ expiration_date: body.date }).eq('id', body.customerId).eq('username', body.username).eq('service', customer.service).eq('expiration_date', body.previousDate).select('id');
    if (updateError) return json({ error: 'Unable to save the reminder date.' }, 503);
    if (updated?.length !== 1) return json({ error: 'The customer changed. Reload before updating.' }, 409);
    return json({ ok: true, date: body.date });
  } catch {
    return json({ error: 'Unable to update the reminder date.' }, 503);
  }
}
