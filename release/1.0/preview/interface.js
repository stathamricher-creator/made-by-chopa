
(()=>{'use strict';const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;const $=s=>document.querySelector(s);const header=$('#header');const modal=$('#modal'),body=$('#modal-content');let lastFocus;const caseAssets=new URL('./assets/cases/',document.currentScript.src).href;
// Keep one dialog and one return target while a visitor moves between views.
function show(html,kind='brief',trigger=document.activeElement){
 const switching=modal.open;
 if(!switching)lastFocus=trigger;
 body.innerHTML=html;modal.dataset.kind=kind;
 const heading=body.querySelector('h2');
 if(heading){heading.id='modal-title';heading.tabIndex=-1}
 if(!switching){modal.showModal();document.body.style.overflow='hidden'}
 else queueMicrotask(()=>heading?.focus({preventScroll:true}));
 modal.scrollTop=0;
}
modal.querySelector('.close').onclick=()=>modal.close();modal.addEventListener('click',e=>{if(e.target===modal)modal.close()});modal.addEventListener('close',()=>{if(modal.open)return;document.body.style.overflow='';const trigger=lastFocus;lastFocus=null;if(trigger?.isConnected&&!trigger.hidden)trigger.focus({preventScroll:true});else if(trigger?.dataset.meadowService)document.querySelector('#services [data-service-group="'+trigger.dataset.meadowService+'"] summary')?.focus({preventScroll:true})});const projects={
account:{title:'БУХ-ИННОВАЦИЯ',type:'Корпоративный сайт',desc:'Сайт бухгалтерской компании для предпринимателей.',task:'Представить бухгалтерские услуги и дать предпринимателю понятный путь к обращению.',solution:'Разделили услуги по задачам бизнеса и вывели кнопку обращения на первый экран.',features:['Презентация услуг','Адаптивная композиция','Путь к обращению'],live:'https://stathamricher-creator.github.io/buh-innovacia/',repo:'stathamricher-creator/buh-innovacia',commit:'db3ac17f91a7028d2d6d2e296a993584bd930f0a'},
nails:{title:'ATELIER NOIR',type:'Демонстрационный веб-сервис',desc:'Концепция цифрового сервиса для студии маникюра.',task:'Помочь гостю выбрать услугу по примерам работ и перейти к записи.',solution:'Объединили галерею работ, каталог услуг и демоверсию записи на одной странице.',features:['Портфолио','Выбор услуг','Демо онлайн-записи'],live:'https://stathamricher-creator.github.io/krdnails-/#booking',repo:'stathamricher-creator/krdnails-',commit:'12a28032e8e7844293435f3519d02a5e1c613fea'},
chopa:{title:'MADE BY CHOPA',type:'Авторский интерактивный сайт',desc:'Continuous Meadow — живое цифровое портфолио с оригинальным цветочным полем.',task:'Связать проекты одной сценой и оставить посетителю контроль над движением.',solution:'Камера движется над цветами при прокрутке. Прикосновение к полю запускает волну света.',features:['WebGL-графика','Реакция на касания','Скролл-хореография'],live:'https://stathamricher-creator.github.io/made-by-chopa/review/0.80/preview/',repo:'stathamricher-creator/made-by-chopa',commit:'b3e3db69aa3d2da61d8ccda08885f6c55c1664dd',desktopHeight:810,asset:'chopa-genesis'}
};
// The static gallery sits within the browser's native lazy-load margin at
// startup. Only request its images near the viewport and while it is visible.
const covers=document.querySelectorAll('#works [data-src]');
function revealCover(img){
 img.setAttribute(img instanceof SVGElement?'href':'src',img.dataset.src);
 img.removeAttribute('data-src');
}
if('IntersectionObserver' in window){
 const loader=new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){
   revealCover(entry.target);loader.unobserve(entry.target);
  }
 },{rootMargin:'90px 0px'});
 covers.forEach(img=>loader.observe(img));
}else covers.forEach(revealCover);
function openProject(id,trigger,format){
 if(!Object.hasOwn(projects,id))return;const p=projects[id];
 const repo=p.repo?'https://github.com/'+p.repo:'';
 const base=caseAssets+(p.asset||id);
 const initialFormat=format||(matchMedia('(max-width:600px)').matches?'mobile':'desktop');
 const formats=[['desktop','Компьютер',1440,p.desktopHeight||900],['mobile','Телефон',390,844]];
 const media=`<div class="case-detail">
   <div class="case-formats" role="group" aria-label="Версия сайта">
    ${formats.map(([key,label])=>`<button type="button" aria-controls="shot-${key}" aria-pressed="${key===initialFormat}">${label}</button>`).join('')}
   </div>
   ${formats.map(([key,label,w,h])=>`<figure id="shot-${key}" ${key!==initialFormat?'hidden':''}>
    <a href="${base}-${key}.jpg" target="_blank" rel="noopener noreferrer" aria-label="Увеличить снимок в новой вкладке · ${label}">
     <img ${key===initialFormat?'src':'data-src'}="${base}-${key}.jpg" width="${w}" height="${h}" alt="${p.title} · ${label}">
    </a>
   </figure>`).join('')}
  </div>`;
 show(`<div class="case-head"><div class="meta">${p.type}</div><h2>${p.title}</h2><p>${p.desc}</p></div>
  ${media}
  <div class="case-story"><article><span>01 / Задача</span><p>${p.task}</p></article><article><span>02 / Решение</span><p>${p.solution}</p></article></div>
  <div class="case-feature-list" aria-label="Особенности проекта">${p.features.map(x=>'<span>'+x+'</span>').join('')}</div>
  <div class="case-links">
   <a class="pill dark case-live" href="${p.live}" target="_blank" rel="noopener noreferrer" aria-label="Открыть сайт ${p.title} в новой вкладке">Открыть сайт <span aria-hidden="true" class="direction-arrow"></span></a>
   <button class="pill" id="go-contact">Обсудить похожий проект <span aria-hidden="true" class="direction-arrow"></span></button>
   <p class="notice">${id==='chopa'?'На снимках авторская версия Genesis 0.80.':'Опубликованный сайт может отличаться от снимков.'}</p>
   <a class="case-source" href="${repo}" target="_blank" rel="noopener noreferrer">Исходный код ↗</a>
   <a class="case-source" href="${repo}/tree/${p.commit}" target="_blank" rel="noopener noreferrer">Версия снимков ↗</a>
  </div>`,'case',trigger);
 const switches=body.querySelectorAll('.case-formats button');
 for(const control of switches)control.onclick=()=>{
  for(const item of switches){
   item.setAttribute('aria-pressed',String(item===control));
   const figure=document.getElementById(item.getAttribute('aria-controls'));
   const image=figure.querySelector('img[data-src]');
   if(image&&item===control)revealCover(image);
   figure.hidden=item!==control;
  }
 };
 $('#go-contact').onclick=()=>openBrief(null,trigger,id);
}
document.querySelectorAll('[data-project]').forEach(b=>{
 const project=projects[b.dataset.project];
 b.onclick=()=>openProject(b.dataset.project,b);
 if(!project||!b.closest('#works .info'))return;
 const actions=document.createElement('div'),link=document.createElement('a');
 actions.className='case-actions';
 link.className='case-direct';link.href=project.live;link.target='_blank';link.rel='noopener noreferrer';
 link.setAttribute('aria-label','Открыть сайт '+project.title+' в новой вкладке');
 link.innerHTML='На сайт <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 13 13 3M4 3h9v9"/></svg>';
 b.before(actions);actions.append(b,link);
});
document.addEventListener('case-device-open',e=>{
 const button=e.target;
 if(button.matches?.('button.device-target:not([hidden])'))openProject(button.dataset.caseId,button,button.dataset.format);
});
document.addEventListener('meadow-case-open',e=>{
 const trigger=e.target;if(!(trigger instanceof HTMLButtonElement)||!trigger.isConnected||trigger.hidden)return;
 if(trigger.closest('#meadow-case-controls'))openProject(trigger.dataset.meadowCase,trigger);
});
document.addEventListener('click',e=>{const action=e.target.closest?.('[data-studio-open]');if(!action)return;const row=document.getElementById('studio-service-'+action.dataset.studioOpen);if(row){row.open=true;}});
document.addEventListener('meadow-service-open',e=>{
 const trigger=e.target;if(!(trigger instanceof HTMLButtonElement)||trigger.hidden||!trigger.closest('#meadow-service-controls')||modal.open)return;
 const key=trigger.dataset.meadowService, titles={sites:'Сайты и веб-сервисы',motion:'3D и нестандартные проекты'};
 if(!Object.hasOwn(titles,key))return;
 const rows=[...document.querySelectorAll('#services [data-service-group="'+key+'"] summary')];
 if(!rows.length)return;
 show('<h2>'+titles[key]+'</h2><div class="service-dialog-list"></div><button class="pill dark" id="service-discuss" type="button">Обсудить проект <span aria-hidden="true" class="direction-arrow"></span></button>','service',trigger);
 const list=body.querySelector('.service-dialog-list');
 for(const row of rows){
  const card=document.createElement('article');
  for(const tag of ['h3','p']){const el=document.createElement(tag);el.textContent=row.querySelector(tag)?.textContent||'';card.append(el)}
  list.append(card);
 }
 body.querySelector('#service-discuss').onclick=()=>openBrief(null,trigger);
});
const services=[...document.querySelectorAll('#services details[data-goal]')];
const picker=$('.format-picker');
const serviceTitle=row=>row.querySelector('summary h3').textContent;
function chooseFormat(){
 show(`<div class="meta">Подбор формата</div><h2>Какая задача?</h2>
  <div class="format-list"></div>`,'formats',picker);
 const list=body.querySelector('.format-list');
 for(const row of services){
  const button=document.createElement('button');
  button.type='button';
  const art=row.querySelector('.service-visual-art').cloneNode(true);
  art.setAttribute('aria-hidden','true');
  const label=document.createElement('span');
  label.textContent=row.dataset.goal;
  button.append(art,label);
  button.onclick=()=>describeFormat(row);
  list.append(button);
 }
}
function describeFormat(row){
 show(`<div class="meta">Подходящий формат</div><h2></h2>
  <div class="format-preview"></div><p></p>
  <div class="format-actions">
   <button class="pill" type="button">Составить бриф <span class="direction-arrow" aria-hidden="true"></span></button>
   <button class="format-back" type="button">Другой формат</button>
  </div>`,'formats');
 body.querySelector('h2').textContent=serviceTitle(row);
 body.querySelector('p').textContent=row.querySelector('.format-text').textContent;
 body.querySelector('.format-preview').append(row.querySelector('.service-visual').cloneNode(true));
 body.querySelector('.format-actions .pill').onclick=()=>openBrief(row);
 body.querySelector('.format-back').onclick=()=>{
  chooseFormat();
  queueMicrotask(()=>body.querySelector('.format-list').children[services.indexOf(row)].focus({preventScroll:true}));
 };
}
if(picker&&services.length){
 picker.hidden=false;
 picker.onclick=chooseFormat;
 for(const row of services){
  const link=row.querySelector('.service-detail-copy a');
  link.setAttribute('aria-haspopup','dialog');
  link.onclick=e=>{
   if(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
   e.preventDefault();openBrief(row,link);
  };
 }
}

const telegram=$('#contact .telegram-link');
let draft,reference;
$('#brief').onclick=()=>openBrief(null,$('#brief'));
function openBrief(row,trigger,example){
 if(example)reference=example;
 show(`<div class="meta">Бриф проекта</div><h2>Что создаём?</h2>
  <p>Достаточно идеи. Черновик хранится до обновления страницы.</p>
  <form id="brief-form">
   <div class="brief-reference" hidden>
    <span></span><button type="button" aria-label="Убрать пример проекта">×</button>
   </div>
   <label>Формат проекта<select name="service"><option value="">Пока выбираю</option></select></label>
   <label>Идея проекта<textarea name="idea" maxlength="3000" rows="3" placeholder="Для кого проект, как он должен работать и когда нужен?" required></textarea></label>
   <div class="brief-person">
    <label>Имя · по желанию<input name="name" maxlength="100" autocomplete="name" placeholder="Твоё имя"></label>
    <label>Контакт · по желанию<input name="contact" maxlength="160" autocomplete="off" placeholder="Telegram или email"></label>
   </div>
   <div class="brief-actions">
    <button class="pill" type="submit">Скопировать бриф</button>
    <button class="pill dark" type="button" value="download">Скачать .txt</button>
    <button class="pill dark" type="button" value="share" hidden>Поделиться</button>
   </div>
   <div class="notice" role="status" id="status"></div>
   <div class="brief-handoff">
    <a target="_blank" rel="noopener noreferrer">Открыть Telegram <span class="direction-arrow" aria-hidden="true"></span></a>
    <button type="reset">Очистить бриф</button>
   </div>
  </form>`,'brief',trigger);
 const form=$('#brief-form'),status=$('#status'),note=$('.brief-reference');
 const chat=form.querySelector('.brief-handoff a');
 chat.href=telegram.href;
 chat.setAttribute('aria-label',telegram.getAttribute('aria-label'));
 const share=form.querySelector('[value=share]');
 share.hidden=typeof navigator.share!=='function';
 const prompt='Скопируй бриф и вставь его в чат с @CH0PAA. Сайт ничего не отправляет автоматически.';
 status.textContent=prompt;
 for(const service of services)form.elements.service.add(new Option(serviceTitle(service),serviceTitle(service)));
 if(draft)for(const [name,value] of draft)form.elements.namedItem(name).value=value;
 if(row)form.elements.service.value=serviceTitle(row);
 draft=new FormData(form);
 if(reference){
  note.hidden=false;
  note.querySelector('span').textContent='Пример · '+projects[reference].title;
  note.querySelector('button').onclick=()=>{
   reference=null;note.hidden=true;form.elements.service.focus();changed();
  };
 }
 function changed(){
  form.elements.idea.setCustomValidity('');
  draft=new FormData(form);status.textContent=prompt;
 }
 form.oninput=changed;
 form.onreset=()=>{
  draft=reference=null;note.hidden=true;form.elements.idea.setCustomValidity('');
  status.textContent='Черновик очищен.';
 };
 function briefText(){
  const data=new FormData(form);
  const fields=[['service','Формат'],['idea','Идея'],['name','Имя'],['contact','Контакт']];
  const lines=['Новый проект'];
  if(reference)lines.push('Пример из портфолио · '+projects[reference].title);
  for(const [name,label] of fields){
   const value=data.get(name).trim();
   if(value)lines.push(label+' — '+value);
  }
  return lines.join('\n');
 }
 function valid(){
  const idea=form.elements.idea;
  idea.setCustomValidity(idea.value.trim()?'':'Напиши хотя бы пару слов об идее.');
  return form.reportValidity();
 }
 function manual(txt){
  const output=document.createElement('textarea');
  output.value=txt;output.readOnly=true;
  output.setAttribute('aria-label','Текст брифа');
  status.replaceChildren('Скопируй текст вручную и вставь его в чат.',output);
  output.focus();output.select();
 }
 form.querySelector('[value=download]').onclick=()=>{
  if(!valid())return;
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([briefText()],{type:'text/plain;charset=utf-8'}));
  link.download='made-by-chopa-brief.txt';
  form.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  status.textContent='Бриф готов к сохранению.';
 };
 share.onclick=async()=>{
  if(!valid())return;
  const txt=briefText();
  try{
   await navigator.share({text:txt});
   status.textContent='Бриф передан в выбранное приложение.';
  }catch(error){
   if(error.name!=='AbortError')manual(txt);
  }
 };
 form.onsubmit=async e=>{
  e.preventDefault();
  if(!valid())return;
  const txt=briefText();
  try{
   await navigator.clipboard.writeText(txt);
   status.textContent='Бриф скопирован. Вставь его в чат с @CH0PAA.';
   chat.scrollIntoView({block:'nearest'});
  }catch{manual(txt)}
 };
}
if('IntersectionObserver' in window){const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');io.unobserve(e.target)}}),{threshold:.08});document.querySelectorAll('.reveal').forEach(e=>io.observe(e));document.documentElement.classList.add('js')}
const fieldLayer=$('#garden-layer');
const portraitField=CSS.supports('(-webkit-touch-callout:none)')&&matchMedia('(max-width:767px) and (orientation:portrait)');
function followField(y){
 if(!portraitField.matches||!fieldLayer||document.documentElement.dataset.navigation!=='continuous')return;
 // Hand off to native sticky scrolling once the opening shot leaves.
 const pastHero=y>=innerHeight;
 fieldLayer.classList.toggle('past-hero',pastHero);
 if(!pastHero)fieldLayer.style.setProperty('--garden-shift',y>0?'translateY('+y+'px)':'none');
}
if(portraitField)addEventListener('resize',()=>followField(window.scrollY),{passive:true});
let scroll=0;function onScroll(){scroll=window.scrollY;followField(scroll);header.classList.toggle('scrolled',scroll>35);const p=$('#garden-poster');if(p)p.style.filter='brightness('+Math.max(.15,1-scroll/Math.max(1,innerHeight)*.85)+')'}addEventListener('scroll',onScroll,{passive:true});onScroll();
})();

