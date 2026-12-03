export type BestPanelAccount = { id: string; username: string; expiration: string | null; unlimited: boolean; notes: string | null };

export async function listBestPanel(token: string): Promise<BestPanelAccount[]> {
  const accounts: BestPanelAccount[] = [];
  const seen = new Set<string>();
  const signal = AbortSignal.timeout(20000);
  let expectedTotal: number | null = null;
  for (let page = 1; page <= 100; page++) {
    const url = new URL('https://bestpanel.xyz/api/v1/reseller/lines');
    url.search = new URLSearchParams({ page: String(page), per_page: '50', sort: 'id', dir: 'asc' }).toString();
    const response = await fetch(url, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' }, cache: 'no-store', redirect: 'error', signal });
    if (!response.ok) throw new Error('request');
    const result = await response.json();
    if (!Array.isArray(result.items) || !Number.isSafeInteger(result.total) || result.total < 0 || result.total > 5000 || result.page !== page || result.per_page !== 50 || result.items.length > 50) throw new Error('schema');
    if (expectedTotal !== null && expectedTotal !== result.total) throw new Error('changed');
    expectedTotal = result.total;
    for (const line of result.items) {
      if (!line || !Number.isSafeInteger(line.id) || line.id < 1 || typeof line.username !== 'string' || !line.username || line.username.length > 200 || (line.exp_date !== null && typeof line.exp_date !== 'string')) throw new Error('schema');
      const id = String(line.id);
      if (seen.has(id)) throw new Error('duplicate');
      seen.add(id);
      accounts.push({ id, username: line.username, expiration: line.exp_date, unlimited: line.unlimited === true, notes: typeof line.reseller_notes === 'string' ? line.reseller_notes.slice(0, 10000) : null });
    }
    if (accounts.length === expectedTotal) return accounts;
    if (accounts.length > expectedTotal! || result.items.length !== 50) throw new Error('incomplete');
  }
  throw new Error('page limit');
}
