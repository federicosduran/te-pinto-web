{
const TELEFONO='34666312111';
const $=s=>document.querySelector(s),$$=s=>document.querySelectorAll(s);

// WhatsApp
const wa=t=>`https://wa.me/${TELEFONO}?text=${encodeURIComponent(t)}`;
for(const a of $$('.wa')){a.href=wa('Hola, Juan Camilo. He visto tu web y quiero pedirte presupuesto.');a.target='_blank';a.rel='noopener'}
if(TELEFONO)for(const t of $$('.tel')){t.textContent=TELEFONO.replace(/^34/,'').replace(/(\d{3})(?=\d)/g,'$1 ');t.parentNode.setAttribute('aria-label','WhatsApp '+t.textContent)}

// Comparadores antes / después
for(const e of $$('.co')){
  const{f,w,s,t}=e.dataset;
  const im=k=>`<img loading="lazy" src="fotos/${f}-${k}-${w}.webp" srcset="fotos/${f}-${k}-720.webp 720w,fotos/${f}-${k}-${w}.webp ${w}w" sizes="${s}" alt="${k=='antes'?'Antes':'Después'}: ${t}">`;
  e.innerHTML=im('antes')+im('despues')+`<i><svg class="i"><use href="#dd"/></svg></i><span class="et">Antes</span><span class="et z">Después</span><input type="range" id="r-${f}" min="0" max="100" value="50" aria-label="Comparar antes y después: ${t}">`;
  const n=e.querySelector('input');n.oninput=()=>e.style.setProperty('--x',n.value+'%');
}

// Fachada o azotea
for(const b of $$('.ch button'))b.onclick=()=>{for(const o of $$('.ch button')){const a=o==b;o.setAttribute('aria-pressed',a);$('#'+o.dataset.v).hidden=!a}};

// Menú móvil
const h=$('.ham'),m=$('#menu'),ver=a=>{m.classList.toggle('ab',a);h.setAttribute('aria-expanded',a)};
h.onclick=()=>ver(!m.classList.contains('ab'));
document.addEventListener('click',e=>{if(!e.target.closest('.cab')||e.target.closest('#menu a'))ver(false)});
document.addEventListener('keydown',e=>{if(e.key=='Escape')ver(false)});

// Ver más trabajos
for(const b of $$('.vm'))b.onclick=()=>{
  const t=$('#todos'),a=t.hidden;t.hidden=!a;$('.mas').classList.toggle('ab',a);
  for(const o of $$('.vm')){o.setAttribute('aria-expanded',a);o.firstElementChild.textContent=a?'Ver menos':'Ver más trabajos'}
  (a?t:$('#trabajos')).scrollIntoView();
};

// La barra de WhatsApp aparece cuando no hay otro botón a la vista
const vis=new Set,ob=new IntersectionObserver(l=>{for(const x of l)vis[x.isIntersecting?'add':'delete'](x.target);$('.mv').classList.toggle('no',vis.size>0)});
ob.observe($('#cta'));ob.observe($('#fo'));ob.observe($('.pc .bt'));

// Apartado activo del menú
const en=[...$$('.menu>a[href^="#"],.sm>a')],zo=new IntersectionObserver(l=>{for(const x of l)if(x.isIntersecting)for(const a of en)a.classList.toggle('ac',a.hash=='#'+x.target.id)},{rootMargin:'-35% 0px -60% 0px'});
for(const a of en)zo.observe($(a.hash));

// Formulario
$('#fo').onsubmit=e=>{e.preventDefault();window.open(wa(['Hola, Juan Camilo. Quiero pedirte presupuesto.','Servicio: '+$('#se').value,'Lugar: '+$('#lu').value.trim(),'Detalles: '+$('#dt').value.trim(),$('#ft').checked&&'Te envío las fotos por aquí.'].filter(Boolean).join('\n')),'_blank','noopener')};
}
