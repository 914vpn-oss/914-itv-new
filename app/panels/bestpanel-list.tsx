'use client';
import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import type { BestPanelAccount } from '../../lib/bestpanel';
import { bestPanelLocalExpiry } from '../../lib/panel-dates';
import { panelForService } from '../../lib/panels';
import ReminderDate from './reminder-date';

type Customer = { id: number; full_name: string; email: string; username: string | null; service: string | null; expiration_date: string };
export default function BestPanelList({ customers, onSaved }: { customers: Customer[]; onSaved: (id: number, date: string) => void }) {
  const [accounts, setAccounts] = useState<BestPanelAccount[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState('');
  async function load() {
    if (busy) return;
    setBusy(true); setMessage(''); setLoaded(false); setAccounts([]);
    try {
      const client = supabase();
      const session = client ? (await client.auth.getSession()).data.session : null;
      if (!session) throw new Error('Sign in again.');
      const response = await fetch('/api/panels/bestpanel', { method: 'POST', headers: { Authorization: `Bearer ${session.access_token}` } });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Unable to load Toothless accounts.');
      setAccounts(result.accounts); setLoaded(true); setMessage(result.message);
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Unable to load accounts.'); }
    finally { setBusy(false); }
  }
  return <section className="card" id="bestpanel-accounts"><h2>Toothless tv2 accounts</h2><p className="muted">Source: BestPanel. Loading accounts does not change reminders or renew accounts.</p><button className="btn" disabled={busy} onClick={() => void load()}>{busy ? 'Loading accounts…' : 'Load Toothless / BestPanel accounts'}</button><p role="status">{message}</p>{loaded && <><label>Search Toothless usernames<input value={query} onChange={e => setQuery(e.target.value)} /></label><p>{accounts.length} accounts returned by BestPanel</p><div className="grid">{accounts.filter(a => a.username.toLowerCase().includes(query.toLowerCase())).map(account => {
    const local = !account.unlimited ? bestPanelLocalExpiry(account.expiration) : null;
    const matches = customers.filter(c => panelForService(c.service)?.id === 'bestpanel' && c.username === account.username);
    const customer = matches.length === 1 ? matches[0] : null;
    return <article className="panel-customer" key={account.id}><h3>{account.username}</h3><p className="muted">BestPanel ID: {account.id}</p><p>API expiration: {account.unlimited ? 'Unlimited' : account.expiration || 'Not supplied'}</p>{local && <p>Yonkers time: {local.label}</p>}{account.notes && <p className="panel-notes">Panel notes: {account.notes}</p>}{customer ? <><p>Suggested reminder customer: <strong>{customer.full_name}</strong></p><p>{customer.email}</p>{!account.unlimited ? <ReminderDate key={account.id + ':' + customer.id} customer={customer} panel="bestpanel" expiration={account.expiration} onSaved={onSaved} /> : <p className="muted">Unlimited accounts have no expiration date to copy.</p>}</> : <p className="muted">{matches.length > 1 ? 'Multiple matching Toothless customers. Manual matching required.' : 'No matching Toothless reminder customer found.'}</p>}</article>;
  })}</div>{!accounts.length && <p>No Toothless accounts returned.</p>}</>}</section>;
}
