{
const TELEFONO='34666312111';
const $=s=>document.querySelector(s),$$=s=>document.querySelectorAll(s),Q=new URLSearchParams(location.search);
const COLORES=[['Blanco roto','#f3efe6'],['Arena','#dccdb4'],['Beige','#c9b496'],['Gris perla','#cbcecf'],['Gris piedra','#9d9d98'],['Topo','#8d8178'],['Grafito','#4b5056'],
  ['Vainilla','#f2e2a8'],['Mostaza','#d1a03a'],['Melocotón','#eec0a0'],['Terracota','#c0694a'],['Rosa empolvado','#dcb0a8'],['Burdeos','#7a2f3a'],['Lavanda','#b9b0cf'],
  ['Verde salvia','#a3b096'],['Verde oliva','#7c8258'],['Verde bosque','#2f5145'],['Azul cielo','#a9c8de'],['Azul petróleo','#1f5a6e'],['Azul marino','#1d3557']];
const org=$('#org'),res=$('#res'),es=$('#es'),cx=org.getContext('2d',{willReadFrequently:true}),cr=res.getContext('2d');
const LIN=Float32Array.from({length:256},(_,i)=>(i/=255)<=.04045?i/12.92:((i+.055)/1.055)**2.4);
const GAM=Uint8ClampedArray.from({length:4097},(_,i)=>255*((i/=4096)<=.0031308?i*12.92:1.055*i**(1/2.4)-.055)+.5);

// f: foto · A: cuánto se pinta cada punto · G: con qué color · R: su luz respecto a la pared
let f,A,G,R,id=0,n=0,gr=[],ga=0,pasos=[],her='toque',lista=false,espera=[],ia,modo,diag={};

/* ---------- motor ---------- */
async function elige(){
  if(Q.get('motor'))return Q.get('motor');
  try{const a=await navigator.gpu?.requestAdapter();if(a?.features.has('shader-f16'))return'gpu'}catch{}
  return'cpu';
}
const modoP=elige().then(async m=>{
  // Sin gráfica, se aísla la página para poder usar varios núcleos. Necesita una recarga, antes de empezar.
  if(m=='cpu'&&!window.crossOriginIsolated&&navigator.serviceWorker&&!sessionStorage.coi)try{
    sessionStorage.coi=1;await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready;
    if(!f&&!cargando)location.reload();
  }catch{}
  return modo=m;
});
let cargando=false;
async function motor(m){
  m??=await modoP;if(ia)return;
  modo=m;ia=new Worker('ia.js?m='+m,{type:'module'});
  ia.onerror=e=>fallo(e.message||'motor');ia.onmessage=({data:d})=>{
    if(d.t=='avance'){if(!lista)d.p<100?aviso(`Preparando el simulador… ${d.p} %`,1):aviso('Analizando tu foto…',1)}
    else if(d.t=='motor')diag={...diag,motor:m,hilos:d.hilos,carga:d.ms};
    else if(d.t=='lista'){if(d.id!=id)return;lista=true;diag.foto=d.ms;const e=espera;espera=[];e.length?e.forEach(pide):guia()}
    else if(d.t=='zona'){if(d.id!=id)return;diag.toque=d.ms;zona(d)}
    else fallo(d.e);
  };
  if(f)manda();
}
function fallo(e){
  console.warn('motor',modo,e);ia?.terminate();ia=null;lista=false;
  if(modo=='gpu'){diag.aviso='gráfica: '+e;motor('cpu')}
  else{diag.aviso=(diag.aviso||'')+' procesador: '+e;$('#on').className='';espera=[];aviso('No hemos podido analizar la foto en este móvil. Puedes pintar la pared con el pincel.');usa('pincel',1)}
}
function manda(){
  const s=1024/Math.max(f.w,f.h),rw=Math.round(f.w*s),rh=Math.round(f.h*s),c=document.createElement('canvas');c.width=rw;c.height=rh;
  const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(org,0,0,rw,rh);
  ia.postMessage({t:'foto',id,w:f.w,h:f.h,rw,rh,px:x.getImageData(0,0,rw,rh).data,gris:f.gris});
}

/* ---------- foto ---------- */
async function abre(src){
  if(!src)return;cargando=true;motor();
  const u=typeof src=='string'?src:URL.createObjectURL(src),im=new Image;im.src=u;
  try{await im.decode()}catch{cargando=false;alert('No hemos podido abrir esa foto. Prueba con otra en formato JPG o PNG.');return}
  const k=Math.min(1,1600/Math.max(im.naturalWidth,im.naturalHeight)),w=Math.round(im.naturalWidth*k),h=Math.round(im.naturalHeight*k);
  org.width=res.width=w;org.height=res.height=h;cx.imageSmoothingQuality='high';cx.drawImage(im,0,0,w,h);
  if(typeof src!='string')URL.revokeObjectURL(u);
  const px=cx.getImageData(0,0,w,h).data,N=w*h,Y=new Float32Array(N),gris=new Uint8Array(N);
  for(let i=0,j=0;i<N;i++,j+=4){Y[i]=.2126*LIN[px[j]]+.7152*LIN[px[j+1]]+.0722*LIN[px[j+2]];gris[i]=.299*px[j]+.587*px[j+1]+.114*px[j+2]}
  f={w,h,px,Y,gris};A=new Uint8Array(N);G=new Uint8Array(N);R=new Uint16Array(N);
  id++;lista=false;espera=[];pasos=[];gr=[{c:14,ref:0}];ga=0;diag={motor:diag.motor,hilos:diag.hilos,carga:diag.carga,aviso:diag.aviso};
  $('#ini').hidden=true;$('#ed').hidden=$('#otra').hidden=false;compara(false);usa('toque');pinta();panel();scrollTo(0,0);
  aviso('Analizando tu foto…',1);cargando=false;if(ia)manda();
}
for(const e of $$('input[type=file]'))e.onchange=()=>{abre(e.files[0]);e.value=''};
$('#ej').onclick=()=>abre('../fotos/salon-1536.webp');
$('#otra').onclick=()=>{if(pasos.length&&!confirm('Se perderán los cambios de esta foto. ¿Quieres seguir?'))return;id++;f=null;$('#ini').hidden=false;$('#ed').hidden=$('#otra').hidden=true};

/* ---------- pintar ---------- */
const luz=(y,ref)=>{ // conserva sombras y brillos; en paredes muy oscuras los suaviza para no sacar ruido
  const g=ref<.16?.3+.7*ref/.16:1;return Math.min(65535,Math.min(2.2,(y/ref)**g)*16384)};
const hex=c=>typeof c=='number'?COLORES[c][1]:c,nombre=c=>typeof c=='number'?COLORES[c][0]:'a tu gusto';
function pinta(x0=0,y0=0,x1=f.w,y1=f.h){
  x0=Math.max(0,x0|0);y0=Math.max(0,y0|0);x1=Math.min(f.w,Math.ceil(x1));y1=Math.min(f.h,Math.ceil(y1));if(x1<=x0||y1<=y0)return;
  const w=x1-x0,o=cr.createImageData(w,y1-y0),d=o.data,p=f.px,C=gr.map(g=>[1,3,5].map(i=>LIN[parseInt(hex(g.c).slice(i,i+2),16)]));
  for(let y=y0,k=0;y<y1;y++)for(let i=y*f.w+x0,e=i+w;i<e;i++,k+=4){
    const j=i*4,a=A[i]/255;d[k+3]=255;
    if(!a){d[k]=p[j];d[k+1]=p[j+1];d[k+2]=p[j+2];continue}
    const c=C[G[i]],r=R[i]/16384,b=r>1.25?(r-1.25)*.12:0;
    for(let q=0;q<3;q++)d[k+q]=GAM[Math.min(1,LIN[p[j+q]]*(1-a)+(c[q]*r+b)*a)*4096|0];
  }
  cr.putImageData(o,x0,y0);
}
function guarda(){pasos.push([A.slice(),G.slice(),R.slice(),gr.map(g=>({...g})),ga]);if(pasos.length>6)pasos.shift();botones()}
const botones=()=>{$('#de').disabled=!pasos.length;$('#me').disabled=$('#cp').disabled=!A?.some(v=>v)};
function atras(){const c=gr.map(g=>g.c);[A,G,R,gr,ga]=pasos.pop();gr.forEach((g,i)=>{g.c=c[i]??g.c});pinta();panel();botones();guia()}
$('#de').onclick=atras;

let uz;
function pide([x,y,k=0]){uz=[x,y,k];const r=$('#on');r.style.left=x/f.w*100+'%';r.style.top=y/f.h*100+'%';r.className='ya';
  if(!lista){espera=[[x,y,k]];return}
  aviso('Buscando la pared…',1);ia.postMessage({t:'toque',id,n:++n,x,y,k})}
function zona({m,n:v}){
  if(v!=n)return;
  $('#on').className='';
  const H=new Uint32Array(1024);let t=0;for(let i=0;i<m.length;i++)if(m[i]>230){H[Math.min(1023,f.Y[i]*1024|0)]++;t++}
  if(t<m.length*.0005){aviso('Ahí no encontramos una pared. Toca en otro punto o usa el pincel.');return}
  let s=0,b=0;while(b<1023&&(s+=H[b])<t*.6)b++;let ref=Math.max(.004,(b+.5)/1024);
  const g=gr[ga];if(!g.ref)g.ref=ref;else if(ref/g.ref<2&&ref/g.ref>.5)ref=g.ref;
  guarda();
  for(let i=0;i<m.length;i++){const a=m[i];if(a<6)continue;if(A[i]<6||a>127||G[i]==ga){if(G[i]!=ga||a>=A[i]||A[i]<6)R[i]=luz(f.Y[i],ref);G[i]=ga;A[i]=Math.max(A[i],a)}}
  pinta();botones();guia(1);
  const o=document.createElement('button');o.className='lk';o.textContent='¿No es esa zona? Probar otro recorte';o.onclick=()=>{const u=uz;atras();pide([u[0],u[1],u[2]+1])};$('#av').append(o);
}

/* ---------- dedo ---------- */
const punto=e=>{const r=res.getBoundingClientRect();return[(e.clientX-r.left)/r.width*f.w,(e.clientY-r.top)/r.height*f.h,f.w/r.width]};
let tr;
res.onclick=e=>{if(her=='toque'&&f&&(ia||lista))pide(punto(e).slice(0,2))};
res.onpointerdown=e=>{if(her=='toque'||!f)return;e.preventDefault();res.setPointerCapture(e.pointerId);guarda();tr=punto(e);
  if(her=='pincel'&&!gr[ga].ref){const[x,y]=tr,v=[];for(let j=-12;j<=12;j+=3)for(let i=-12;i<=12;i+=3){const q=f.Y[(Math.min(f.h-1,Math.max(0,y+j|0)))*f.w+Math.min(f.w-1,Math.max(0,x+i|0))];v.push(q)}gr[ga].ref=Math.max(.004,v.sort((a,b)=>a-b)[v.length>>1])}
  trazo(tr,tr)};
res.onpointermove=e=>{if(!tr)return;for(const q of e.getCoalescedEvents?.().length?e.getCoalescedEvents():[e]){const p=punto(q);trazo(tr,p);tr=p}};
res.onpointerup=res.onpointercancel=()=>{if(tr){tr=null;botones();guia(1)}};
function trazo(a,b){
  const r=14*b[2],dx=b[0]-a[0],dy=b[1]-a[1],L=dx*dx+dy*dy||1,x0=Math.max(0,Math.min(a[0],b[0])-r|0),x1=Math.min(f.w,Math.max(a[0],b[0])+r+1|0),y0=Math.max(0,Math.min(a[1],b[1])-r|0),y1=Math.min(f.h,Math.max(a[1],b[1])+r+1|0),ref=gr[ga].ref;
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const t=Math.min(1,Math.max(0,((x-a[0])*dx+(y-a[1])*dy)/L)),d=Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy),v=Math.min(1,(r-d)/(r*.25))*255|0;if(v<=0)continue;
    const i=y*f.w+x;if(her=='goma')A[i]=Math.min(A[i],255-v);else if(v>A[i]||G[i]!=ga&&v>127){A[i]=Math.max(A[i],v);G[i]=ga;R[i]=luz(f.Y[i],ref)}
  }
  pinta(x0,y0,x1,y1);
}

/* ---------- mandos ---------- */
function aviso(t,c){const a=$('#av');a.textContent='';const s=document.createElement('span');s.textContent=t;a.append(s);a.classList.toggle('ca',!!c);
  if(Q.has('prueba')){const z=v=>v?(v/1000).toFixed(1)+' s':'–',m=document.createElement('small');m.textContent=`${diag.motor||'…'} · ${diag.hilos||'–'} hilos · carga ${z(diag.carga)} · foto ${z(diag.foto)} · toque ${z(diag.toque)}${diag.aviso?' · '+diag.aviso:''}`;s.append(m)}}
function guia(ya){
  if(her!='toque')aviso(her=='pincel'?'Pasa el dedo por donde falte color.':'Pasa el dedo por donde sobre color.');
  else if(!lista)aviso('Analizando tu foto…',1);
  else aviso(ya||pasos.length?'Toca otra pared o cambia el color.':'Toca la pared que quieres pintar.');
}
function usa(h,calla){her=h;for(const b of $$('[data-h]'))b.setAttribute('aria-pressed',b.dataset.h==h);es.classList.toggle('di',h!='toque');if(!calla)guia()}
for(const b of $$('[data-h]'))b.onclick=()=>{compara(false);usa(b.dataset.h)};
function compara(v){$('#cm').hidden=!v;es.classList.toggle('cmp',v);$('#cp').setAttribute('aria-pressed',v)}
$('#cp').onclick=()=>compara($('#cm').hidden);
$('#cm input').oninput=e=>es.style.setProperty('--x',e.target.value+'%');

function panel(){
  const a=gr[ga].c;$('#nc').textContent=nombre(a);
  for(const b of $$('#pl>*'))b.setAttribute('aria-pressed',b.dataset.c==a||(b.tagName=='LABEL'&&typeof a!='number'));
  const s=$('#gs');s.textContent='';
  if(gr.length>1)gr.forEach((g,i)=>{const b=document.createElement('button');b.className='gp';b.setAttribute('aria-pressed',i==ga);b.setAttribute('aria-label',`Color ${i+1}: ${nombre(g.c)}`);b.innerHTML='<i></i>';b.style.setProperty('--c',hex(g.c));b.onclick=()=>{ga=i;panel()};s.append(b)});
  if(gr.length<4){const b=document.createElement('button');b.textContent='+ Otro color';b.onclick=()=>{const l=[1,8,18,10].find(c=>!gr.some(g=>g.c==c));gr.push({c:l,ref:0});ga=gr.length-1;panel();compara(false);usa('toque',1);aviso('Elige el color nuevo y toca la pared que lo lleva.')};s.append(b)}
}
function tinta(c){gr[ga].c=c;panel();if(f)pinta()}
$('#pl').append(...COLORES.map(([t,h],i)=>{const b=document.createElement('button');b.dataset.c=i;b.title=t;b.setAttribute('aria-label',t);b.style.setProperty('--c',h);b.onclick=()=>tinta(i);return b}));
{const l=document.createElement('label');l.title='Elegir otro color';l.innerHTML='<input type="color" value="#7fa8a0" aria-label="Elegir cualquier color">';const e=l.firstChild;let q;e.oninput=()=>{cancelAnimationFrame(q);q=requestAnimationFrame(()=>tinta(e.value))};$('#pl').append(l)}

/* ---------- enviar ---------- */
const usados=()=>gr.filter((g,i)=>{for(let k=0;k<A.length;k++)if(A[k]>127&&G[k]==i)return true}).map(g=>typeof g.c=='number'?nombre(g.c):g.c.toUpperCase());
async function imagen(){
  await document.fonts.load('700 20px Figtree');
  const c=document.createElement('canvas'),x=c.getContext('2d'),v=f.h>=f.w,w=v?f.w*2+8:f.w,e=v?f.h:f.h*2+8,p=Math.round(w*.035),b=Math.round(p*3.4);
  c.width=w;c.height=e+b;x.fillStyle='#fff';x.fillRect(0,0,w,e+b);x.drawImage(org,0,0);x.drawImage(res,v?f.w+8:0,v?0:f.h+8);
  const et=(t,X,Y,fo,ti)=>{x.font=`700 ${p}px Figtree,Arial`;const a=x.measureText(t).width+p*1.2;x.fillStyle=fo;x.beginPath();x.roundRect?x.roundRect(X,Y-p*1.9,a,p*1.9,p*.4):x.rect(X,Y-p*1.9,a,p*1.9);x.fill();x.fillStyle=ti;x.fillText(t,X+p*.6,Y-p*.6)};
  et('Ahora',p,(v?f.h:f.h)-p,'#012456','#fff');et('Simulación',(v?f.w+8:0)+p,e-p,'#fec302','#04143a');
  x.fillStyle='#012456';x.fillRect(0,e,w,b);x.fillStyle='#fff';
  const l=(t,y,s,m)=>{do x.font=`${m} ${s}px Figtree,Arial`;while(x.measureText(t).width>w-2*p&&(s-=1)>8);x.fillText(t,p,y)};
  l('Color: '+usados().join(', '),e+b*.43,p,700);l('Te Pinto · 666 312 111 · Simulación orientativa',e+b*.78,p*.8,500);
  return new Promise(r=>c.toBlob(q=>r(new File([q],'te-pinto-simulacion.jpg',{type:'image/jpeg'})),'image/jpeg',.9));
}
let img;
const enlace=()=>{const nm=$('#nm').value.trim(),s=$('#se').value,u=usados();$('#ws').href=`https://wa.me/${TELEFONO}?text=`+encodeURIComponent(`Hola, Juan Camilo.${nm?` Soy ${nm}.`:''} He probado el simulador de tu web y quiero pedirte presupuesto.\nEspacio: ${s}\nColor: ${u.join(', ')}\nTe envío la imagen por aquí.`)};
$('#me').onclick=async()=>{img=await imagen();$('#co').hidden=!navigator.canShare?.({files:[img]});enlace();$('#dl').showModal()};
$('#nm').oninput=$('#se').onchange=enlace;
$('#gu').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(img);a.download=img.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9e3)};
$('#co').onclick=()=>navigator.share({files:[img]}).catch(()=>0);
panel_inicial();function panel_inicial(){gr=[{c:14,ref:0}];panel()}
}
