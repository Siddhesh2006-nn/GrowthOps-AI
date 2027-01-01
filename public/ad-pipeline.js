// Run the remaining stages only. Never retry a quota failure or approve a face for the user.
export async function finishAd(p){
 if(p.needsReference()){
  if(!p.hasReference())await p.createReference();
  if(!p.hasReference())return 'reference-failed';
  return 'review-reference';
 }
 for(let count=0;count<4&&!p.ready();count++){
  if(!await p.scene())return 'scene-failed';
 }
 if(!p.ready())return 'incomplete';
 if(!p.hasAudio())await p.voice();
 if(!p.hasAudio())return 'voice-failed';
 return await p.assemble()?'complete':'assembly-failed';
}
