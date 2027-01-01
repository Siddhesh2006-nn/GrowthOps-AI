import test from 'node:test';
import assert from 'node:assert/strict';
import {creatorPrompt,checkSource,demonstration,creatorPanel} from '../public/creator-cut.js';
import {shotPrompt} from '../public/hf-ugc.js';
import {makeBrief,makePlan} from '../public/ugc.js';
const v={product:'DUSK Espresso Concentrate',benefit:'Mixes into iced milk',cta:'Make it with DUSK'};
test('product-only prompt uses offscreen voice and an observable action',()=>{
 const p=creatorPrompt(v);
 assert.match(p,/No faces/);assert.match(p,/iced milk/);assert.match(p,/Make it with DUSK/);
 assert.doesNotMatch(p,/Image 2/);
});
test('presenter requires consent and respects opener-only placement',()=>{
 assert.throws(()=>creatorPrompt(v,true),/permission/);
 const p=creatorPrompt({...v,consent:'on',modelPlacement:'hook'},true);
 assert.match(p,/Image 2/);assert.match(p,/No face after the opener/);
 assert.match(creatorPrompt({...v,consent:true},true),/reaction/);
});
test('shared motion cues only use supported features',()=>{
 assert.doesNotMatch(demonstration('Travel tumbler'),/flipping/);
 assert.match(demonstration('Travel tumbler','flip lid'),/flipping/);
 const brief=makeBrief(v);
 assert.match(shotPrompt({brief,scenes:makePlan(brief)},1),/ribbons/);
});
test('editor reserves closing time and rejects invalid inputs',()=>{
 for(const args of [[1280,720,7],[100,100,6],[720,1280,NaN],[720,1280,Infinity],[720,1280,3.9],[720,1280,19]])assert.throws(()=>checkSource(...args));
 assert.equal(checkSource(720,1280,4),6);
 assert.equal(checkSource(720,1280,18),20);
});
test('panel requires permission and provides a manual Gemini handoff',()=>{
 assert.match(creatorPanel,/cutRights/);
 assert.match(creatorPanel,/https:\/\/gemini.google.com\/app/);
 assert.doesNotMatch(creatorPanel,/type="password"/);
});
import {muxWebm} from '../public/cut-webm.js';
test('WebM container includes exact duration, VP8 and Opus tracks',async()=>{
 const samples=[1,2].map(track=>({track,time:0,key:true,data:new Uint8Array(4)}));
 assert.throws(()=>muxWebm([samples[0]],19,2),/Missing/);
 const out=muxWebm(samples,19,2);
 assert.equal(out.type,'video/webm');
 const b=Buffer.from(await out.arrayBuffer());
 assert.equal(b.readDoubleBE(b.indexOf(Buffer.from('448910000008','hex'))+6),19000);
 assert.ok(b.includes('V_VP8')&&b.includes('A_OPUS'));
});
