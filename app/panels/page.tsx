'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import type { RedTeamAccount } from '../../lib/redteam';
import { panels, panelForService } from '../../lib/panels';
import ReminderDate from './reminder-date';
import BestPanelList from './bestpanel-list';
import { redTeamLocalExpiry } from '../../lib/panel-dates';

type Customer = { id: number; full_name: string; email: string; service: string | null; username: string | null; expiration_date: string; notes: string | null };
type Status = { id: string; keySaved: boolean; verified: boolean };
export default function Panels() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [statuses, setStatuses] = useState<Status[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [service, setService] = useState('');
  const [panelFilter, setPanelFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testMessage, setTestMessage] = useState('');
  const [accounts, setAccounts] = useState<RedTeamAccount[]>([]);
  const [accountsLoaded, setAccountsLoaded] = useState(false);
  const [accountQuery, setAccountQuery] = useState('');
  async function syncRedTeam() {
    if (testing) return;
    setTesting(true); setTestMessage('Syncing RedTeam…');
    try {
      const client = supabase();
      const session = client ? (await client.auth.getSession()).data.session : null;
      if (!session) throw new Error('Sign in again.');
      const response = await fetch('/api/panels/redteam-sync', { method: 'POST', headers: { Authorization: `Bearer ${session.access_token}` } });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Some RedTeam dates could not be saved. Refresh and try again.');
      setTestMessage(`Sync complete: ${result.matched} matched, ${result.updated} updated, ${result.unchanged} already current, ${result.skipped} skipped, ${result.conflicts} changed during sync.`);
      await refresh();
    } catch (e) { setTestMessage(e instanceof Error ? e.message : 'RedTeam sync failed.'); }
    finally { setTesting(false); }
  }
  async function testRedTeam() {
    if (testing) return;
    setTesting(true); setTestMessage(''); setAccounts([]); setAccountsLoaded(false);
    try {
      const client = supabase();
      const session = client ? (await client.auth.getSession()).data.session : null;
      if (!session) throw new Error('Sign in again.');
      const response = await fetch('/api/panels/redteam', { method: 'POST', headers: { Authorization: `Bearer ${session.access_token}` } });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Connection test failed.');
      setTestMessage(result.message);
      setAccounts(result.accounts || []); setAccountsLoaded(true);
      setStatuses(previous => previous.map(p => p.id === 'redteam' ? { ...p, verified: true } : p));
    } catch (e) {
      setStatuses(previous => previous.map(p => p.id === 'redteam' ? { ...p, verified: false } : p));
      setTestMessage(e instanceof Error ? e.message : 'Connection test failed.');
    } finally { setTesting(false); }
  }
  async function refresh() {
    const client = supabase();
    if (!client) { setError('Supabase configuration is missing.'); return; }
    setLoading(true); setError('');
    try {
      const { data: { session }, error: sessionError } = await client.auth.getSession();
      if (sessionError || !session) { window.location.href = '/login'; return; }
      const response = await fetch('/api/panels/status', { headers: { Authorization: `Bearer ${session.access_token}` }, cache: 'no-store' });
      const status = await response.json();
      if (!response.ok) { setReady(false); throw new Error(status.error || 'Unable to check panel access.'); }
      setStatuses(status.panels);
      const { data, error: customerError } = await client.from('customers').select('id,full_name,email,service,username,expiration_date,notes').order('expiration_date');
      if (customerError) throw new Error(customerError.message);
      setCustomers(data || []); setReady(true);
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load dashboard.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { void refresh(); }, []);
  const matches = customers.filter(c => (!service || c.service === service) && (!panelFilter || panelForService(c.service)?.id === panelFilter) && [c.full_name, c.email, c.username, c.notes].some(v => v?.toLowerCase().includes(query.toLowerCase())));
  return <main className="wrap">
    <nav className="nav"><Link className="brand" href="/">914 IPTV</Link><div className="row"><Link className="btn btn2" href="/customers">Customers & reminders</Link><button className="btn btn2" disabled={loading} onClick={() => void refresh()}>{loading ? 'Checking…' : 'Refresh dashboard'}</button></div></nav>
    <section className="hero"><p className="muted">Owner control center</p><h1>Four panels. One place.</h1><p>Open your panels and search your saved customer records from your phone.</p><p className="muted">BestPanel and RedTeam expiration dates sync daily for matched saved customers. Use the Sync now buttons after a renewal for an immediate update. Refresh dashboard reloads saved records. Dragonfly and Scrooge automatic syncing is not connected yet.</p></section>
    {error && <p className="error" role="alert">{error}</p>}
    {!ready ? <p role="status">{loading ? 'Checking owner access…' : 'Sign in with the configured owner account to continue.'}</p> : <>
    <section className="grid" aria-label="Panels">{panels.map(panel => { const status = statuses.find(s => s.id === panel.id); return <article className="card" key={panel.id}><h2>{panel.service}</h2><p className="muted">Panel: {panel.name}</p><p className="panel-badge">{panel.id === 'scrooge' ? 'Panel link available' : status?.verified ? 'Read access tested this session' : 'Connection not tested'}</p><p>{panel.id === 'scrooge' ? 'Customer syncing not connected' : status?.keySaved ? 'Server key saved' : 'Server key needed'}</p><p className="muted">{panel.detail}</p><button className="btn btn2" onClick={() => { setPanelFilter(panel.id); setService(''); document.getElementById('reminder-customers')?.scrollIntoView({ behavior: 'smooth' }); }}>View saved customers</button><a className="btn" href={panel.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Open {panel.name}</a>{panel.id === 'bestpanel' && <button className="btn btn2" onClick={() => document.getElementById('bestpanel-accounts')?.scrollIntoView({ behavior: 'smooth' })}>View Toothless accounts below</button>}{panel.id === 'redteam' && <div><button className="btn btn2" disabled={testing || !status?.keySaved} onClick={() => void testRedTeam()}>{testing ? 'Loading accounts…' : 'Load RedTeam accounts'}</button><button className="btn btn2" disabled={testing || !status?.keySaved} onClick={() => void syncRedTeam()}>Sync RedTeam now</button><p role="status">{testMessage}</p></div>}</article>; })}</section>
    {accountsLoaded && <section className="card"><h2>Darkside6lueTv accounts</h2><p className="muted">Source: RedTeam. Missing names/notes use your saved CSV from December 3, 2026.</p><p className="muted">Live panel records, separate from your reminder customers. API expiration text is preserved. Yonkers time uses America/New_York and adjusts for daylight saving time. Matched saved customers sync daily. Use Sync RedTeam now for an immediate update.</p><label>Search RedTeam usernames or panel notes<input value={accountQuery} onChange={e => setAccountQuery(e.target.value)} /></label><p>{accounts.length} accounts returned by RedTeam</p><div className="grid">{accounts.filter(a => [a.username, a.notes].some(value => value?.toLowerCase().includes(accountQuery.toLowerCase()))).map(a => <article className="panel-customer" key={a.id}><h3>{a.notes || a.username}</h3><p className="muted">Username: {a.username}</p><p className="muted">RedTeam ID: {a.id}</p>{a.notes && <p className="panel-notes">{a.notesSource === 'csv' ? 'Saved CSV notes' : 'Panel notes'}: {a.notes}</p>}<p>API expiration: {a.expiration ?? 'Not supplied'}</p>{redTeamLocalExpiry(a.expiration) && <p>Yonkers time: {redTeamLocalExpiry(a.expiration)?.label}</p>}<p>Panel status: {a.status ?? 'Not supplied'}</p>{(() => { const candidates = customers.filter(c => panelForService(c.service)?.id === 'redteam' && c.username === a.username); return candidates.length === 1 ? <div><p>Suggested reminder customer: <strong>{candidates[0].full_name}</strong></p><p>{candidates[0].email}</p><p className="muted">Same service and exact username. Daily sync keeps the saved expiration date current.</p><ReminderDate key={`${a.id}:${candidates[0].id}`} customer={candidates[0]} expiration={a.expiration} onSaved={(id, date) => setCustomers(previous => previous.map(c => c.id === id ? { ...c, expiration_date: date } : c))} /></div> : <p className="muted">{candidates.length > 1 ? 'Multiple reminder customers share this username. Manual matching required.' : 'No matching Darkside reminder customer found.'}</p>; })()}</article>)}</div>{!accounts.length && <p>RedTeam returned no accounts.</p>}</section>}
    <BestPanelList customers={customers} onSaved={(id, date) => setCustomers(previous => previous.map(c => c.id === id ? { ...c, expiration_date: date } : c))} />
    <section className="card" id="reminder-customers"><h2>Saved reminder customers</h2><p className="muted">These records come from your reminder database. BestPanel and RedTeam update matched expiration dates automatically; new panel accounts are not imported. Service names are grouped using your confirmed panel mapping. Matches alone do not change reminder dates. Saving a reviewed date affects future scheduled reminders; it does not send an email immediately.</p><div className="grid"><label>Panel<select value={panelFilter} onChange={e => setPanelFilter(e.target.value)}><option value="">All panels</option>{panels.map(p => <option key={p.id} value={p.id}>{p.service} — {p.name}</option>)}</select></label><label>Search customers<input value={query} onChange={e => setQuery(e.target.value)} placeholder="Name, email, username, or notes" /></label><label>Service<select value={service} onChange={e => setService(e.target.value)}><option value="">All services</option>{Array.from(new Set(customers.map(c => c.service).filter((v): v is string => Boolean(v)))).sort().map(s => <option key={s}>{s}</option>)}</select></label></div><p role="status">{matches.length} customer{matches.length === 1 ? '' : 's'}</p><div className="grid">{matches.map(c => <article className="panel-customer" key={c.id}><h3>{c.full_name}</h3><p>{c.service || 'Service not assigned'}</p><p className="muted">Panel: {panelForService(c.service)?.name || 'Not assigned'}</p><p className="muted">Username: {c.username || 'Not saved'}</p><p>Expires: {c.expiration_date}</p><p>{c.email}</p>{c.notes && <p className="panel-notes">{c.notes}</p>}</article>)}</div>{!matches.length && <p>No matching customers.</p>}<Link className="btn btn2" href="/customers">Manage customers and send emails</Link></section>
    </>}
  </main>;
}
