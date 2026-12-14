const $=s=>document.querySelector(s);
const menu=$('#menu-toggle'),nav=$('#site-nav'),motion=$('#motion-control');
if(menu&&nav){
 const close=()=>{nav.classList.remove('open');menu.setAttribute('aria-expanded','false');menu.textContent='☰';menu.setAttribute('aria-label','Открыть меню')};
 menu.hidden=false;menu.addEventListener('click',()=>{if(nav.classList.contains('open'))close();else{nav.classList.add('open');menu.setAttribute('aria-expanded','true');menu.textContent='×';menu.setAttribute('aria-label','Закрыть меню')}});
 nav.addEventListener('click',e=>{if(e.target.closest('a'))close()});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')){close();menu.focus()}});
 document.addEventListener('pointerdown',e=>{if(!nav.contains(e.target)&&!menu.contains(e.target))close()});matchMedia('(min-width:701px)').addEventListener?.('change',close);
 const links=[...nav.querySelectorAll('a[href^="#"]')];const update=()=>{let active='#home';for(const a of links){const section=$(a.hash);if(section&&section.getBoundingClientRect().top<=innerHeight*.42)active=a.hash}for(const a of links){if(a.hash===active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')}};
 let raf=0;addEventListener('scroll',()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;update()})},{passive:true});update();
}
if(motion){motion.hidden=false;let paused=false;const apply=()=>{document.documentElement.dataset.motion=paused?'paused':'auto';motion.setAttribute('aria-pressed',String(paused));motion.textContent=paused?'Возобновить графику':'Остановить графику';dispatchEvent(new Event('scene-motion-change'))};motion.addEventListener('click',()=>{paused=!paused;apply()});apply()}
for(const link of document.querySelectorAll('.service-more a'))link.addEventListener('click',()=>{const detail=link.closest('details');if(detail)detail.open=false});
