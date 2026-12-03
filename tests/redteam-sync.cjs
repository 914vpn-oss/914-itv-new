const {test}=require('node:test');
const assert=require('node:assert/strict');
const {planRedTeamSync}=require('../.sync-test/redteam-sync.js');
const {normalizeRedTeam}=require('../.sync-test/redteam.js');
const account=(extra={})=>({id:'1',username:'same',expiration:'2027-05-03 02:51:52',status:'1',...extra});
const customer=(extra={})=>({id:1,username:'same',service:'Darkside 6lue tv',expiration_date:'2027-05-03',...extra});
test('RedTeam dates use verified UTC interpretation and New York EST/EDT',()=>{
  assert.equal(planRedTeamSync([account()],[customer()]).changes[0].date,'2027-05-02');
  assert.equal(planRedTeamSync([account({expiration:'2026-12-05 03:46:58'})],[customer()]).changes[0].date,'2026-12-04');
});
test('RedTeam matches are idempotent and isolated from BestPanel',()=>{
  assert.equal(planRedTeamSync([account()],[customer({expiration_date:'2027-05-02'})]).stats.unchanged,1);
  assert.equal(planRedTeamSync([account()],[customer({service:'Toothless tv'})]).changes.length,0);
  assert.equal(planRedTeamSync([account()],[customer({username:null})]).changes.length,0);
});
test('RedTeam skips duplicates, missing and invalid dates',()=>{
  assert.equal(planRedTeamSync([account(),account({id:'2'})],[customer()]).changes.length,0);
  assert.equal(planRedTeamSync([account()],[customer(),customer({id:2})]).changes.length,0);
  for(const expiration of [null,'Unlimited','2027-02-30 00:00:00','0']) assert.equal(planRedTeamSync([account({expiration})],[customer()]).changes.length,0);
});
test('RedTeam rejects malformed provider responses and strips credentials',()=>{
  for(const input of [{result:false,data:[]},{result:true,data:null},{result:true,data:[{id:1,username:'x'},{id:1,username:'y'}]}]) assert.throws(()=>normalizeRedTeam(input));
  const rows=normalizeRedTeam({result:true,data:[{id:1,username:'x',expiration_date:'2027-01-01 12:00:00',password:'secret',connection_url:'secret-url'}]});
  assert.equal('password' in rows[0],false);assert.equal('connection_url' in rows[0],false);
});

test('RedTeam projects notes without altering names or exposing other fields',()=>{
  const rows=normalizeRedTeam({result:true,data:[
    {id:1,username:'a',reseller_notes:'Lisa Daley',password:'hidden'},
    {id:2,username:'b',notes:'Dennis Mullin'},
    {id:3,username:'c',reseller_notes:'',notes:'Sabrina'},
    {id:4,username:'d',notes:{password:'hidden'}},
  ]});
  assert.deepEqual(rows.map(row=>row.notes),['Lisa Daley','Dennis Mullin','Sabrina',null]);
  assert.equal('password' in rows[0],false);
});
