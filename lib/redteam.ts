export type RedTeamAccount = {
  id: string;
  username: string;
  expiration: string | null;
  status: string | null;
  notes: string | null;
  notesSource?: 'csv';
};

type Row = Record<string, unknown>;
function record(value: unknown): value is Row {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}
function field(row: Row, names: string[]): unknown {
  for (const name of names) if (row[name] !== undefined && row[name] !== null) return row[name];
  return null;
}
function text(value: unknown): string | null {
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? String(value).slice(0, 200) : null;
}

// Keep panel expiry text unchanged until its timezone/date semantics are verified.
// Allowlist fields so passwords and connection URLs never leave the server.
export function normalizeRedTeam(payload: unknown): RedTeamAccount[] {
  if (!record(payload) || payload.result !== true) throw new Error('response');
  const data = payload.data;
  const rows = Array.isArray(data) ? data : record(data) && Array.isArray(data.users) ? data.users : null;
  if (!rows || rows.length > 10000) throw new Error('schema');
  const seen = new Set<string>();
  return rows.map(value => {
    if (!record(value)) throw new Error('schema');
    const id = text(field(value, ['id', 'user_id']));
    const username = text(value.username);
    if (!id || !username || seen.has(id)) throw new Error('schema');
    seen.add(id);
    return {
      id, username,
      expiration: text(field(value, ['expiration_date', 'exp_date', 'expiration', 'expires_at', 'expiry'])),
      status: text(field(value, ['status', 'enabled'])),
      notes: ['reseller_notes', 'notes'].map(name => value[name]).filter((note): note is string => typeof note === 'string').find(note => note.trim())?.slice(0, 10000) ?? null,
    };
  });
}


/** Saved CSV notes only fill missing live notes; dates always come from the API. */
export function withRedTeamCsvNotes(accounts: RedTeamAccount[], raw: string | undefined): RedTeamAccount[] {
  if (!raw) return accounts;
  let saved: unknown;
  try { saved = JSON.parse(raw); } catch { return accounts; }
  if (!record(saved)) return accounts;
  return accounts.map(account => {
    if (account.notes?.trim() || !Object.hasOwn(saved, account.id)) return account;
    const entry = saved[account.id];
    if (!record(entry) || entry.username !== account.username || typeof entry.notes !== 'string' || !entry.notes.trim()) return account;
    return { ...account, notes: entry.notes.slice(0, 10000), notesSource: 'csv' };
  });
}

export async function listRedTeam(): Promise<RedTeamAccount[]> {
  const key = process.env.REDTEAM_API_KEY;
  if (!key) throw new Error('RedTeam configuration missing');
  // Provider accepts api_key in GET or POST parameters. Keep credentials out of URLs.
  const response = await fetch('https://redteam.nexus/reseller_api.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams({ action: 'list_users', api_key: key }),
    cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error('RedTeam request failed');
  return withRedTeamCsvNotes(normalizeRedTeam(await response.json()), process.env.REDTEAM_CSV_NOTES);
}
