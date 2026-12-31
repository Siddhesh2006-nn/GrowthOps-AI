// Four genuine-motion shots, no freeze frames, loops or stretching a draft to five seconds.
export const FULL_TIMELINE=Object.freeze([5,5,5,5]);
export function validateTimeline(durations=FULL_TIMELINE){
 if(!Array.isArray(durations)||durations.length!==4||durations.some(n=>!Number.isFinite(n)||n<1.5||n>5||Math.round(n*2)!==n*2))throw Error('Each of four scenes must be 1.5–5 seconds, in half-second increments.');
 return [...durations];
}
export const timelineLength=durations=>validateTimeline(durations).reduce((a,b)=>a+b,0);
export function timelineFromClips(metadata,mode='full'){
 if(!Array.isArray(metadata)||metadata.length!==4||metadata.some(x=>!x||!Number.isFinite(x.duration)||x.duration<1.5||x.duration>15))throw Error('Four valid vertical moving clips are required.');
 if(mode==='full'){
  if(metadata.some(x=>x.duration<4.8))throw Error('Full 20-second mode needs four clips of at least 4.8 seconds. Choose Flexible to use short genuine clips.');
  return [...FULL_TIMELINE];
 }
 if(mode!=='flexible')throw Error('Unknown ad length mode.');
 // Round down to the nearest half second: preserves the actual motion at near-original speed.
 return validateTimeline(metadata.map(x=>Math.max(1.5,Math.min(5,Math.floor((x.duration+.01)*2)/2))));
}
export function sceneOffsets(durations){
 let offset=0;return validateTimeline(durations).map(duration=>{const start=offset;offset+=duration;return {start,end:offset,duration};});
}

// A hidden or heavily throttled tab can silently record a 1 FPS movie.
// Fail instead of calling a mostly frozen real-time recording a successful ad.
export function assertRenderCadence(paintedFrames,seconds){
 if(!Number.isInteger(paintedFrames)||!Number.isFinite(seconds)||seconds<=0||paintedFrames<Math.floor(seconds*10))
  throw Error('Video rendering was throttled. Keep this Studio tab visible and active, close heavy tabs, then assemble again.');
}
