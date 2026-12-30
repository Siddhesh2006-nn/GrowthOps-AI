import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../public/engine.js';
import * as O from '../public/outreach.js';
const base=()=>E.demo();
test('CSV requires documented consent, deduplicates normalized contacts',()=>{
 const r=O.importAudience(O.SAMPLE_AUDIENCE,'Gmail');assert.equal(r.total,4);assert.equal(r.accepted.length,2);assert.equal(r.skipped.length,2);assert.match(r.skipped[1].reason,/Duplicate/);
});
test('WhatsApp only accepts channel-specific consent and E.164 numbers',()=>{
 const r=O.importAudience(O.SAMPLE_AUDIENCE,'WhatsApp');assert.equal(r.accepted.length,2);assert.equal(r.accepted[0].phone,'+12025550101');
 assert.equal(O.eligible({name:'A',phone:'123',whatsappOptIn:true,consentSource:'form',consentAt:'2026-01-01'},'WhatsApp'),false);
});
test('suppression blocks normalized email or phone even when opted in',()=>{
 const r=O.importAudience(O.SAMPLE_AUDIENCE,'Gmail',['email:alex@example.test']);assert.equal(r.accepted.length,1);assert.match(r.skipped[0].reason,/Suppressed/);
});
test('missing source and future consent excluded',()=>{
 const r=O.importAudience(O.AUDIENCE_HEADER+'\nX,x@example.test,+12025550102,yes,yes,2099-12-30,Form\nY,y@example.test,+12025550103,yes,yes,2026-01-01,','Gmail');assert.equal(r.accepted.length,0);
});
test('Gmail needs legitimate sender identity, address and subject',()=>{
 const s=base(),a=O.importAudience(O.SAMPLE_AUDIENCE,'Gmail');assert.throws(()=>O.makeCampaign(s,{clientId:s.clients[0].id,channel:'Gmail',title:'x',body:'Hello'},a),/Gmail requires/);
});
test('campaign cannot be simulated until approved; dry run explicitly not sent',()=>{
 const s=base(),a=O.importAudience(O.SAMPLE_AUDIENCE,'Gmail'),c=O.makeCampaign(s,{clientId:s.clients[0].id,channel:'Gmail',title:'Launch',body:'Hi {{name}}',subject:'Launch',sender:'Agency',address:'Example address'},a);
 assert.throws(()=>O.dryRun(s,c.id),/Approve/);O.approve(s,c.id);assert.throws(()=>O.approve(s,c.id),/drafts/);
 assert.equal(O.dryRun(s,c.id).filter(x=>x.status==='Simulated').length,2);assert.equal(O.personalize(c.body,a.accepted[0]),'Hi Alex');assert.ok(s.runs.some(x=>String(x.detail??'').includes('no messages sent')));
});
test('approval snapshot continues to honor new suppression',()=>{
 const s=base();O.seedDemo(s);const c=s.outreach.campaigns.find(x=>x.channel==='Gmail');s.outreach.suppressed.push('email:alex@example.test');assert.equal(O.dryRun(s,c.id).filter(x=>x.status==='Skipped').length,1);
});
test('Instagram requires keyword, exports partner brief only after approval',()=>{
 const s=base();assert.throws(()=>O.makeCampaign(s,{clientId:s.clients[0].id,channel:'Instagram',title:'x',body:'Hi'},null),/keyword/);
 const c=O.makeCampaign(s,{clientId:s.clients[0].id,channel:'Instagram',title:'x',body:'Thanks!',keyword:'INFO'},null);assert.throws(()=>O.instagramPlan(c),/Approve/);O.approve(s,c.id);assert.equal(O.instagramPlan(c).provider,'Manychat');assert.throws(()=>O.dryRun(s,c.id),/Approve/);
});
test('demo campaign seeds once; all recipients use fictional addresses',()=>{
 const s=base();O.seedDemo(s);O.seedDemo(s);assert.equal(s.outreach.campaigns.length,3);assert.ok(s.outreach.campaigns.flatMap(c=>c.recipients).every(r=>r.email.endsWith('.test')&&r.phone.startsWith('+120255501')));
});
