export type RedTeamAccount = {
  id: string;
  username: string;
  expiration: string | null;
  status: string | null;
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
    };
  });
}
