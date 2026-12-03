const { test } = require('node:test');
const assert = require('node:assert/strict');
const { planBestPanelSync } = require('../.sync-test/bestpanel-sync.js');
const account = (extra = {}) => ({ id: '1', username: 'same', expiration: '2027-04-05T01:44:50Z', unlimited: false, notes: null, ...extra });
const customer = (extra = {}) => ({ id: 1, username: 'same', service: 'Toothless tv', expiration_date: '2027-04-05', ...extra });
test('uses New York date including DST and UTC midnight rollover', () => {
  assert.equal(planBestPanelSync([account()], [customer()]).changes[0].date, '2027-04-04');
  assert.equal(planBestPanelSync([account({expiration:'2026-12-07T00:20:24Z'})], [customer()]).changes[0].date, '2026-12-06');
});
test('same date is idempotent and other services never match', () => {
  assert.equal(planBestPanelSync([account()], [customer({ expiration_date:'2027-04-04' })]).stats.unchanged, 1);
  assert.equal(planBestPanelSync([account()], [customer({service:'Darkside6lueTv'})]).changes.length, 0);
});
test('duplicates on either side, unmatched, unlimited, invalid and missing offsets skip', () => {
  assert.equal(planBestPanelSync([account(),account({id:'2'})], [customer()]).changes.length, 0);
  assert.equal(planBestPanelSync([account()], [customer(),customer({id:2})]).changes.length, 0);
  for (const override of [{username:'unknown'}, {unlimited:true}, {expiration:null}, {expiration:'2027-02-30T01:00:00Z'}, {expiration:'2027-04-05T01:44:50'}]) {
    assert.equal(planBestPanelSync([account(override)], [customer()]).changes.length, 0);
  }
});

const { listBestPanel } = require('../.sync-test/bestpanel.js');
test('reads reseller notes and never projects provider passwords', async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => ({ ok: true, json: async () => ({items:[{id:1,username:'same',exp_date:'2027-04-05T01:44:50Z',reseller_notes:'Lisa Daley',notes:'wrong field',password:'must-never-leak'}], total:1,page:1,per_page:50}) });
  try {
    const lines = await listBestPanel('test-only');
    assert.equal(lines[0].notes, 'Lisa Daley');
    assert.equal('password' in lines[0], false);
  } finally { global.fetch = originalFetch; }
});
test('rejects an incomplete provider list before sync planning', async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => ({ok:true,json:async()=>({items:[],total:2,page:1,per_page:50})});
  try { await assert.rejects(listBestPanel('test-only'), /incomplete/); }
  finally { global.fetch = originalFetch; }
});
