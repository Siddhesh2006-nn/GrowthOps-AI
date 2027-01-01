import test from 'node:test';
import assert from 'node:assert/strict';
import {finishAd} from '../public/ad-pipeline.js';
function setup(model=false){
 const events=[];let n=0,audio=false,ref=false;
 const p={needsReference:()=>model,hasReference:()=>ref,createReference:()=>{events.push('reference');ref=true;},ready:()=>n===4,scene:()=>{events.push(++n);return true;},hasAudio:()=>audio,voice:()=>{events.push('voice');audio=true;},assemble:()=>{events.push('assemble');return true;}};
 return {p,events};
}
test('product path renders four shots then narration then assembly',async()=>{
 const {p,events}=setup();assert.equal(await finishAd(p),'complete');assert.deepEqual(events,[1,2,3,4,'voice','assemble']);
});
test('model path waits for manual reference approval before generating video',async()=>{
 const {p,events}=setup(true);assert.equal(await finishAd(p),'review-reference');
 assert.equal(await finishAd(p),'review-reference');assert.deepEqual(events,['reference']);
 p.needsReference=()=>false;assert.equal(await finishAd(p),'complete');
});
test('on provider error stop immediately and resume only unfinished shots',async()=>{
 const {p,events}=setup();const ok=p.scene;p.scene=()=>events.length<2&&ok();
 assert.equal(await finishAd(p),'scene-failed');assert.deepEqual(events,[1,2]);p.scene=ok;
 assert.equal(await finishAd(p),'complete');assert.deepEqual(events,[1,2,3,4,'voice','assemble']);
});
test('failed voice cannot silently produce a mute ad',async()=>{
 const {p,events}=setup();p.voice=()=>{};assert.equal(await finishAd(p),'voice-failed');assert.ok(!events.includes('assemble'));
});
