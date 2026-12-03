'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import type { RedTeamAccount } from '../../lib/redteam';

const panels = [
  { id: 'redteam', name: 'RedTeam', url: 'https://redteam.nexus/users.php', detail: 'Customer management API documented. HTTPS endpoint verified. Load your live customer list below. Reminder import is pending.' },
  { id: 'kytv', name: 'KYTV', url: 'https://kytv.xyz/HckqYJZU/login?referrer=lines%3Forder%3D0%26dir%3Ddesc', detail: 'API key option confirmed. Provider API documentation still needed.' },
  { id: 'bestpanel', name: 'BestPanel', url: 'https://bestpanel.xyz/login', detail: 'Customer management permissions confirmed. API documentation and connection testing pending.' },
];
type Customer = { id: number; full_name: string; email: string; service: string | null; username: string | null; expiration_date: string; notes: string | null };
type Status = { id: string; keySaved: boolean; verified: boolean };
export default function Panels() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [statuses, setStatuses] = useState<Status[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [service, setService] = useState('');
  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testMessage, setTestMessage] = useState('');
  const [accounts, setAccounts] = useState<RedTeamAccount[]>([]);
  const [accountsLoaded, setAccountsLoaded] = useState(false);
  const [accountQuery, setAccountQuery] = useState('');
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
  const matches = customers.filter(c => (!service || c.service === service) && [c.full_name, c.email, c.username, c.notes].some(v => v?.toLowerCase().includes(query.toLowerCase())));
  return <main className="wrap">
    <nav className="nav"><Link className="brand" href="/">914 IPTV</Link><div className="row"><Link className="btn btn2" href="/customers">Customers & reminders</Link><button className="btn btn2" disabled={loading} onClick={() => void refresh()}>{loading ? 'Checking…' : 'Refresh dashboard'}</button></div></nav>
    <section className="hero"><p className="muted">Owner control center</p><h1>Three panels. One place.</h1><p>Open your panels and search your saved customer records from your phone.</p><p className="muted">Live panel syncing and account actions are awaiting API setup. Refresh reloads saved reminder records only.</p></section>
    {error && <p className="error" role="alert">{error}</p>}
    {!ready ? <p role="status">{loading ? 'Checking owner access…' : 'Sign in with the configured owner account to continue.'}</p> : <>
    <section className="grid" aria-label="Panels">{panels.map(panel => { const status = statuses.find(s => s.id === panel.id); return <article className="card" key={panel.id}><h2>{panel.name}</h2><p className="panel-badge">{status?.verified ? 'Read access tested this session' : 'Connection not tested'}</p><p>{status?.keySaved ? 'Server key saved' : 'Server key needed'}</p><p className="muted">{panel.detail}</p><a className="btn" href={panel.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Open {panel.name}</a>{panel.id === 'redteam' && <div><button className="btn btn2" disabled={testing || !status?.keySaved} onClick={() => void testRedTeam()}>{testing ? 'Loading accounts…' : 'Load RedTeam accounts'}</button><p role="status">{testMessage}</p></div>}</article>; })}</section>
    {accountsLoaded && <section className="card"><h2>RedTeam accounts</h2><p className="muted">Live panel records, separate from your reminder customers. Expiration values are shown exactly as provided by RedTeam; dates are not imported automatically.</p><label>Search RedTeam usernames<input value={accountQuery} onChange={e => setAccountQuery(e.target.value)} /></label><p>{accounts.length} accounts returned by RedTeam</p><div className="grid">{accounts.filter(a => a.username.toLowerCase().includes(accountQuery.toLowerCase())).map(a => <article className="panel-customer" key={a.id}><h3>{a.username}</h3><p className="muted">RedTeam ID: {a.id}</p><p>Panel expiration: {a.expiration ?? 'Not supplied'}</p><p>Panel status: {a.status ?? 'Not supplied'}</p></article>)}</div>{!accounts.length && <p>RedTeam returned no accounts.</p>}</section>}
    <section className="card"><h2>Saved reminder customers</h2><p className="muted">These records come from your reminder database. Panel accounts have not been imported. Service names do not identify a panel until you link them.</p><div className="grid"><label>Search customers<input value={query} onChange={e => setQuery(e.target.value)} placeholder="Name, email, username, or notes" /></label><label>Service<select value={service} onChange={e => setService(e.target.value)}><option value="">All services</option>{Array.from(new Set(customers.map(c => c.service).filter((v): v is string => Boolean(v)))).sort().map(s => <option key={s}>{s}</option>)}</select></label></div><p role="status">{matches.length} customer{matches.length === 1 ? '' : 's'}</p><div className="grid">{matches.map(c => <article className="panel-customer" key={c.id}><h3>{c.full_name}</h3><p>{c.service || 'Service not assigned'}</p><p className="muted">Username: {c.username || 'Not saved'}</p><p>Expires: {c.expiration_date}</p><p>{c.email}</p>{c.notes && <p className="panel-notes">{c.notes}</p>}</article>)}</div>{!matches.length && <p>No matching customers.</p>}<Link className="btn btn2" href="/customers">Manage customers and send emails</Link></section>
    </>}
  </main>;
}
