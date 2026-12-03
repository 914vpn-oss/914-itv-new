import type { SupabaseClient } from '@supabase/supabase-js';
import { listBestPanel, type BestPanelAccount } from './bestpanel';
import { bestPanelLocalExpiry } from './panel-dates';
import { panelForService } from './panels';

export type SyncCustomer = { id: number; username: string | null; service: string | null; expiration_date: string };
export function planBestPanelSync(accounts: BestPanelAccount[], customers: SyncCustomer[]) {
  const changes: { customer: SyncCustomer; date: string }[] = [];
  const stats = { accounts: accounts.length, matched: 0, unchanged: 0, skipped: 0 };
  for (const account of accounts) {
    const matches = customers.filter(c => panelForService(c.service)?.id === 'bestpanel' && c.username === account.username);
    const duplicate = accounts.filter(a => a.username === account.username).length !== 1;
    const local = account.unlimited ? null : bestPanelLocalExpiry(account.expiration);
    if (duplicate || matches.length !== 1 || !local) { stats.skipped++; continue; }
    stats.matched++;
    if (matches[0].expiration_date === local.date) stats.unchanged++;
    else changes.push({ customer: matches[0], date: local.date });
  }
  return { changes, stats };
}

export async function syncBestPanel(client: SupabaseClient, dryRun = false) {
  const key = process.env.BESTPANEL_API_TOKEN?.trim() || process.env.BESTPANEL_API_TOKEN2?.trim();
  if (!key) throw new Error('BestPanel configuration missing');
  // Finish provider pagination before allowing any writes.
  const accounts = await listBestPanel(key);
  const customers: SyncCustomer[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await client.from('customers').select('id,username,service,expiration_date').order('id').range(offset, offset + 499);
    if (error || !data) throw new Error('Customer read failed');
    customers.push(...data);
    if (data.length < 500) break;
    if (customers.length >= 10000) throw new Error('Customer limit exceeded');
  }
  const { changes, stats } = planBestPanelSync(accounts, customers);
  let updated = 0, conflicts = 0, failed = 0;
  if (!dryRun) for (const { customer, date } of changes) {
    // Guard against concurrent owner edits and overlapping runs. Write only the date.
    const { data, error } = await client.from('customers').update({ expiration_date: date })
      .eq('id', customer.id).eq('username', customer.username!).eq('service', customer.service!)
      .eq('expiration_date', customer.expiration_date).select('id');
    if (error) failed++;
    else if (data?.length === 1) updated++;
    else conflicts++;
  }
  const result = { ...stats, proposed: changes.length, updated, conflicts, failed, dryRun, checkedAt: new Date().toISOString() };
  console.info('BestPanel sync', result);
  return result;
}
