const root=document.documentElement;
const themeButton=document.querySelector('.theme-button');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
function syncTheme(){const dark=root.dataset.theme==='dark';themeButton.setAttribute('aria-label','Switch to '+(dark?'light':'dark')+' theme');document.querySelector('.theme-label').textContent=dark?'Lights on':'Lights off';document.querySelector('meta[name="theme-color"]').content=dark?'#1c211e':'#eee7db';}
syncTheme();
let switching=false;
async function toggleTheme(){
 if(switching)return;
 const update=()=>{root.dataset.theme=root.dataset.theme==='dark'?'light':'dark';try{localStorage.setItem('arsh-studio-theme',root.dataset.theme)}catch{}syncTheme();};
 if(!document.startViewTransition||motion.matches){update();return}
 switching=true;
 try{const t=document.startViewTransition(update);await t.ready;await root.animate({clipPath:['inset(0 0 100% 0)','inset(0 0 0% 0)']},{duration:450,easing:'cubic-bezier(.2,.7,.2,1)',pseudoElement:'::view-transition-new(root)'}).finished;await t.finished;}catch{syncTheme()}finally{switching=false}
}
themeButton.addEventListener('click',toggleTheme);
const buildNote=document.querySelector('.build-note');
const buildPaper=buildNote.querySelector('.build-content');
const featuredPaper=buildNote.closest('.featured');
let buildExpanded=buildNote.open;
let buildAnimation;
featuredPaper.classList.toggle('paper-open',buildExpanded);
buildNote.querySelector('summary').addEventListener('click',event=>{
 event.preventDefault();
 const opening=!buildExpanded;
 buildExpanded=opening;
 featuredPaper.classList.toggle('paper-open',opening);
 if(motion.matches||!buildPaper.animate){
  buildAnimation?.cancel();
  buildNote.open=opening;
  buildPaper.style.height='';
  buildPaper.style.overflow='';
  return;
 }
 const start=buildNote.open?buildPaper.getBoundingClientRect().height:0;
 buildAnimation?.cancel();
 if(opening)buildNote.open=true;
 buildPaper.style.height=`${start}px`;
 buildPaper.style.overflow='hidden';
 const end=opening?buildPaper.scrollHeight:0;
 const animation=buildPaper.animate([
  {height:`${start}px`,opacity:opening?0:1,transform:opening?'translateY(-8px) scaleY(.97)':'translateY(0) scaleY(1)'},
  {height:`${end}px`,opacity:opening?1:0,transform:opening?'translateY(0) scaleY(1)':'translateY(-8px) scaleY(.97)'}
 ],{duration:opening?420:280,easing:'cubic-bezier(.22,.85,.22,1)'});
 buildAnimation=animation;
 animation.onfinish=()=>{
  if(buildAnimation!==animation)return;
  if(!opening)buildNote.open=false;
  buildPaper.style.height='';
  buildPaper.style.overflow='';
  buildAnimation=null;
 };
});
if(!motion.matches&&!matchMedia('(max-width:700px)').matches&&'IntersectionObserver' in window){
 const notes=[...document.querySelectorAll('.paper-note')];
 notes.forEach((note,index)=>note.style.setProperty('--arrival-delay',`${index%3*65}ms`));
 root.classList.add('paper-entrance');
 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries){
   if(!entry.isIntersecting)continue;
   entry.target.classList.add('is-visible');
   observer.unobserve(entry.target);
  }
 },{threshold:.08,rootMargin:'0px 0px 48px 0px'});
 notes.forEach(note=>observer.observe(note));
}
const viewer=document.querySelector('#image-viewer');
const viewerImage=document.querySelector('#viewer-image');
document.querySelectorAll('[data-image]').forEach(button=>button.addEventListener('click',()=>{viewerImage.src=button.dataset.image;viewerImage.alt=button.querySelector('img').alt;document.querySelector('#image-title').textContent=button.dataset.title;viewer.showModal();}));
document.querySelector('.viewer-close').addEventListener('click',()=>viewer.close());
const commands=document.querySelector('#commands');
document.querySelector('.command-trigger').addEventListener('click',()=>commands.showModal());
document.querySelector('.command-close').addEventListener('click',()=>commands.close());
document.querySelector('.command-theme').addEventListener('click',()=>{commands.close();toggleTheme();});
commands.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>commands.close()));
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();if(viewer.open)viewer.close();commands.open?commands.close():commands.showModal();}});
for(const dialog of [viewer,commands]){dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});dialog.addEventListener('close',()=>{document.body.style.overflow='';});dialog.addEventListener('toggle',()=>{document.body.style.overflow=dialog.open?'hidden':'';});}
let toastTimer;
function notify(text){const toast=document.querySelector('.toast');toast.textContent=text;toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('show'),3200);}
document.querySelector('.copy-email').addEventListener('click',async()=>{try{await navigator.clipboard.writeText('arshj347@gmail.com');notify('Email copied. Say hello whenever you like.');}catch{notify('Copy unavailable here. Email: arshj347@gmail.com');}});
