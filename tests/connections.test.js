import test from 'node:test';import assert from 'node:assert/strict';
import {captureInput,approvedLink,publicForm,sharedReport} from '../supabase/functions/growthops-connections/logic.mjs';
import {normalizeAdReport,importAdReport} from '../public/ad-connectors.js';
import {empty} from '../public/engine.js';
import {readFileSync} from 'node:fs';
const code='1e32f28a-f67a-4e34-932a-f42b77920318';
const sample={code,name:'Fixture Person',email:'EXAMPLE@example.test',interest:'Pricing',consent:true};
const state=()=>({...empty(),clients:[{id:'c1',name:'A',currency:'INR',contact:'Hidden contact'},{id:'c2',name:'B',currency:'USD'}],outreach:{campaigns:[{id:'approved',clientId:'c1',title:'Fictional offer',status:'Approved',channel:'Instagram'},{id:'draft',clientId:'c1',title:'Draft',status:'Draft',channel:'Instagram'}]}});
const meta=()=>JSON.parse(readFileSync(new URL('../examples/meta-insights.json',import.meta.url))),google=()=>JSON.parse(readFileSync(new URL('../examples/google-ads.json',import.meta.url)));
const opts={confirm:true,currency:'INR',leadAction:'lead',valueAction:'purchase'};
test('public contact request requires consent, clean values and valid link; no marketing flags',()=>{const r=captureInput(sample);assert.equal(r.p_email,'example@example.test');assert.equal(r.p_consent,true);for(const b of [{...sample,consent:false},{...sample,website:'spam'},{...sample,code:'invalid'},{...sample,email:'bad'},{...sample,name:'x'.repeat(101)}])assert.throws(()=>captureInput(b));assert.equal(Object.keys(r).length,5);});
test('only approved Instagram campaign and existing client can be used to publish a capture link',()=>{assert.equal(approvedLink(state(),'approved').business,'A');assert.throws(()=>approvedLink(state(),'draft'));assert.throws(()=>approvedLink(state(),'forged'));});
test('team report projection contains only a selected client and excludes contact, credential, outreach and media data',()=>{const s=state();s.metrics=[{clientId:'c1',currency:'INR',platform:'Meta',campaign:'A',date:'2026-12-30',spend:100,revenue:300,leads:1},{clientId:'c2',currency:'USD',platform:'Google',campaign:'PRIVATE B',spend:9999,revenue:33,leads:99}];s.leads=[{email:'hidden@example.test'}];const r=sharedReport(s,'c1');assert.equal(r.totals.spend,100);assert.equal(r.totals.leads,1);assert.equal(r.campaigns.length,1);assert.doesNotMatch(JSON.stringify(r),/PRIVATE B|Hidden contact|hidden@example.test/);assert.equal(sharedReport(s,'missing'),null);});
test('Meta adapter uses exact action types and confirms correct currency',()=>{const row=normalizeAdReport(meta(),'Meta',opts)[0];assert.equal(row.spend,'1500.00');assert.equal(row.leads,12);assert.equal(row.revenue,'4500.00');assert.throws(()=>normalizeAdReport(meta(),'Meta',{...opts,currency:'USD'}));assert.throws(()=>normalizeAdReport(meta(),'Meta',{...opts,confirm:false}));});
test('Google adapter converts micros and rejects fractional leads',()=>{const fixture=google(),row=normalizeAdReport(fixture,'Google',opts)[0];assert.equal(row.spend,'2000.00');assert.equal(row.revenue,'5000.00');assert.equal(row.leads,10);fixture[0].results[0].metrics.conversions=3.7;assert.throws(()=>normalizeAdReport(fixture,'Google',opts));});
test('duplicate rows rejected; reimport updates stable provider campaign id and rename',()=>{const s=state(),f=meta();assert.equal(importAdReport(s,'c1',f,'Meta',opts).inserted,1);f.data[0].campaign_name='Renamed campaign';f.data[0].spend='1600';assert.equal(importAdReport(s,'c1',f,'Meta',opts).updated,1);assert.equal(s.metrics.length,1);assert.equal(s.metrics[0].spend,160000);assert.match(s.metrics[0].campaign,/Renamed/);f.data.push({...f.data[0]});assert.throws(()=>normalizeAdReport(f,'Meta',opts));});

test('direct form exposes only the title and active client name',()=>{
 const link={kind:'standalone',client_id:'c1',business:'A',title:'Enquire',owner_id:'private',campaign_id:'standalone:c1'};
 assert.deepEqual(publicForm(state(),link),{title:'Enquire',business:'A'});
 for(const bad of [{client_id:'c2'},{business:'Stale'},{kind:'unknown'}]){
  assert.throws(()=>publicForm(state(),{...link,...bad}));
 }
});
test('draft Instagram and cross-client links stay unavailable',()=>{
 const link={kind:'instagram',client_id:'c1',campaign_id:'approved',business:'A',title:'Offer'};
 assert.equal(publicForm(state(),link).title,'Offer');
 assert.throws(()=>publicForm(state(),{...link,campaign_id:'draft'}));
 assert.throws(()=>publicForm(state(),{...link,client_id:'c2'}));
 const s=state();s.outreach.campaigns[0].id='standalone:c1';
 assert.throws(()=>approvedLink(s,'standalone:c1'));
});
import {sharedCopy} from '../supabase/functions/growthops-connections/logic.mjs';
test('copy roles project only actionable briefs for one client and omit private fields',()=>{
 const s=state(),g={id:code,client_id:'c1',role:'creative_editor'};
 const x={clientId:'c1',title:'Brief',status:'Draft',id:'one',version:1,privateNote:'Hidden'};
 s.creatives=[x,{...x,id:'two',status:'Review'},{...x,id:'three',status:'Approved'},{...x,clientId:'c2',id:'four'},{...x,id:'five',status:'Changes requested',history:[{note:'Revise',by:'Hidden'}]}];
 const edits=sharedCopy(s,g);
 assert.deepEqual(edits.items.map(i=>i.id),['one','five']);
 assert.equal(edits.items[1].note,'Revise');assert.doesNotMatch(JSON.stringify(edits),/Hidden/);
 assert.deepEqual(sharedCopy(s,{...g,role:'creative_reviewer'}).items.map(i=>i.id),['two']);
 assert.equal(sharedCopy(s,{...g,role:'report_viewer'}),null);
 assert.equal(sharedCopy(s,{...g,role:'admin'}),null);
});
