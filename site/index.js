const menu=document.getElementById('menu'), links=document.getElementById('links'), theme=document.getElementById('theme'), root=document.documentElement;
function toggle(open){menu.setAttribute('aria-expanded',String(open))}
menu.onclick=()=>toggle(menu.getAttribute('aria-expanded')!=='true');
document.addEventListener('click',e=>{if(!menu.contains(e.target))toggle(false)});
document.addEventListener('focusin',e=>{if(!links.contains(e.target)&&!menu.contains(e.target))toggle(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.getAttribute('aria-expanded')==='true'){toggle(false);menu.focus()}});
matchMedia('(max-width: 800px)').addEventListener('change',()=>toggle(false));
function label(){theme.title='Switch to '+(root.dataset.theme==='light'?'dark':'light')+' mode';theme.setAttribute('aria-label',theme.title)}
label();
theme.onclick=()=>{root.dataset.theme=root.dataset.theme==='light'?'dark':'light';label();try{localStorage.setItem('mn-theme',root.dataset.theme)}catch{}};
const modal=document.querySelector('dialog'), image=modal.querySelector('img');
for(const btn of document.querySelectorAll('.preview'))btn.onclick=()=>{const src=btn.querySelector('img');image.src=src.src;image.alt=src.alt;modal.showModal()};
modal.onclick=e=>{if(e.target===modal)modal.close()};
