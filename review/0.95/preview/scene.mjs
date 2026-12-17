// The still frame is the same artwork already shown while WebGL starts.
// Leave it in place until the visitor opts into motion.
const root=document.documentElement;
const media=matchMedia('(prefers-reduced-motion: reduce)');
const frame=document.querySelector('#garden-floor img');
function still(){
 root.dataset.exhibitMode='fallback';
 root.dataset.renderer='poster';
 root.dataset.sceneActive='false';
 document.querySelector('#garden-poster')?.classList.add('live');
 const ready=()=>{if(root.dataset.renderer==='poster')root.dataset.gardenReady='true'};
 if(frame?.complete)ready();
 else frame?.addEventListener('load',ready,{once:true});
}
function start(){
 if(root.dataset.navigation==='continuous'&&(media.matches||root.dataset.motion==='paused')){
  still();
  return;
 }
 media.removeEventListener?.('change',start);
 window.removeEventListener('scene-motion-change',start);
 import('../lab/cinematic-controller.mjs?v=0940').catch(still);
}
media.addEventListener?.('change',start);
window.addEventListener('scene-motion-change',start);
start();
