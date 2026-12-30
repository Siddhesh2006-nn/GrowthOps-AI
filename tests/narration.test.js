import test from 'node:test';
import assert from 'node:assert/strict';
import {fitNarration,encodeWav,validateNarration,startNarration,RATE} from '../public/narration.js';
const parts=Array.from({length:4},()=>({samples:new Float32Array(RATE).fill(.1),rate:RATE}));
test('four aligned speech parts produce 20-second mono PCM WAV with silence between scenes',()=>{
 const wav=fitNarration(parts),v=new DataView(wav);
 assert.equal(v.getUint32(24,true),RATE);assert.equal(v.getUint32(40,true),RATE*20*2);
 for(let k=0;k<4;k++){const at=44+(k*5*RATE+RATE/2)*2;assert.ok(v.getInt16(at,true)>1000);assert.equal(v.getInt16(44+(k*5*RATE+RATE*3)*2,true),0);}
});
test('reject empty or too-long narration instead of truncating',()=>{
 assert.throws(()=>fitNarration([{samples:new Float32Array(RATE*5).fill(.1),rate:RATE},...parts.slice(1)]),/too long/);
 assert.throws(()=>fitNarration([{samples:new Float32Array(RATE),rate:RATE},...parts.slice(1)]),/no usable speech/);
 assert.throws(()=>validateNarration(['a','b','c','d'],'unknown'),/supported voice/);
 assert.throws(()=>validateNarration(['a','b','c','a '.repeat(20)],'af_heart'),/short narration/);
});
test('WAV clips finite samples and writes valid signed PCM',()=>{const v=new DataView(encodeWav(new Float32Array([-2,2,NaN])));assert.equal(v.getInt16(44,true),-32768);assert.equal(v.getInt16(46,true),32767);assert.equal(v.getInt16(48,true),0);});
test('worker receives only script and voice, terminates after producing WAV',async()=>{
 let terminated=0,message;
 const task=startNarration(['one','two','three','four'],'af_heart',()=>{},()=>({postMessage(v){message=v;queueMicrotask(()=>this.onmessage({data:{kind:'result',parts}}));},terminate(){terminated++;}}));
 const wav=await task.promise;assert.deepEqual(Object.keys(message),['lines','voice']);assert.equal(wav.type,'audio/wav');assert.equal(terminated,1);
});
test('cancellation clears worker and rejects safely',async()=>{let terminated=0;const t=startNarration(['a','b','c','d'],'af_heart',()=>{},()=>({postMessage(){},terminate(){terminated++;}}));t.cancel();await assert.rejects(t.promise,/cancelled/);assert.equal(terminated,1);});
