const root=document.documentElement;
const themeButton=document.querySelector('.theme-button');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
function syncTheme(){const dark=root.dataset.theme==='dark';themeButton.setAttribute('aria-label','Switch to '+(dark?'light':'dark')+' theme');document.querySelector('.theme-label').textContent=dark?'Lights on':'Lights off';document.querySelector('meta[name="theme-color"]').content=dark?'#111515':'#f7f6f2';}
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
