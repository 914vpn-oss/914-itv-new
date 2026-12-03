'use client';
import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { redTeamLocalExpiry, bestPanelLocalExpiry } from '../../lib/panel-dates';

export default function ReminderDate({ customer, expiration, onSaved, panel = 'redteam' }: {
  customer: { id: number; full_name: string; username: string | null; expiration_date: string };
  expiration: string | null;
  panel?: 'redteam' | 'bestpanel';
  onSaved: (id: number, date: string) => void;
}) {
  const proposal = panel === 'bestpanel' ? bestPanelLocalExpiry(expiration) : redTeamLocalExpiry(expiration);
  const [date, setDate] = useState(proposal?.date || '');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function save() {
    if (!date || busy || !confirm(`Update ${customer.full_name}'s reminder expiration from ${customer.expiration_date} to ${date} (New York date)? This changes eligibility for scheduled renewal emails. It does not renew the panel account.`)) return;
    setBusy(true); setMessage('');
    try {
      const client = supabase();
      const session = client ? (await client.auth.getSession()).data.session : null;
      if (!session) throw new Error('Sign in again.');
      const response = await fetch('/api/panels/reminder-date', { method: 'POST', headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ panel, customerId: customer.id, username: customer.username, date, previousDate: customer.expiration_date }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Unable to save date.');
      onSaved(customer.id, result.date); setMessage('Reminder date saved. No email sent by this action.');
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Unable to save date.'); }
    finally { setBusy(false); }
  }
  return <div><p>Saved reminder date: {customer.expiration_date}</p>{proposal && <p>Proposed New York expiration: {proposal.label}</p>}<p className="muted">Compare with the date inside {panel === 'bestpanel' ? 'BestPanel' : 'RedTeam'} before saving. {panel === 'redteam' ? 'The proposal treats API time as UTC.' : 'API timestamps with an explicit timezone are converted to New York time.'}</p><label>Reminder expiration in Yonkers<input type="date" disabled={busy} value={date} onChange={e => setDate(e.target.value)} /></label><button className="btn" disabled={busy || !date || date === customer.expiration_date} onClick={() => void save()}>{busy ? 'Saving…' : 'Review and save reminder date'}</button><p role="status">{message}</p></div>;
}
