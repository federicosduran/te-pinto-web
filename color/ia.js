// Busca la pared que se toca. Todo ocurre en el dispositivo: la foto no se envía a ningún sitio.
const gpu=new URLSearchParams(location.search).get('m')=='gpu',base=new URL('./',location.href).href;
const ARCH=gpu
  ?[['motor/ort-wasm-simd-threaded.asyncify.wasm',28747738],['modelo/foto-fp16.onnx',12170657],['modelo/toque-int8.onnx',4903810]]
  :[['motor/ort-wasm-simd-threaded.wasm',14848852],['modelo/foto-int8.onnx',8882165],['modelo/toque-int8.onnx',4903810]];
const TOTAL=ARCH.reduce((a,x)=>a+x[1],0),CACHE='te-pinto-color-1';
let ort,enc,dec,emb,foto,hecho=0;

async function baja([f,n]){
  const u=base+f;let c,r;
  try{c=await caches.open(CACHE);r=await c.match(u)}catch{}
  if(r){const b=await r.arrayBuffer();if(b.byteLength==n){hecho+=n;avance();return b}}
  r=await fetch(u);if(!r.ok)throw Error('descarga '+r.status);
  const b=new Uint8Array(n),l=r.body.getReader();let p=0;
  for(;;){const{done,value}=await l.read();if(done)break;if(p+value.length>n)throw Error('tamaño');b.set(value,p);p+=value.length;hecho+=value.length;avance()}
  if(p!=n)throw Error('descarga incompleta');
  try{await c.put(u,new Response(b))}catch{}
  return b.buffer;
}
let ult=-1;const avance=()=>{const p=Math.floor(hecho/TOTAL*100);if(p!=ult)postMessage({t:'avance',p:ult=p})};

const listo=(async()=>{
  const t=performance.now(),[w,f,q]=await Promise.all(ARCH.map(baja));
  ort=await import(base+'motor/'+(gpu?'ort.webgpu.min.mjs':'ort.wasm.min.mjs'));
  ort.env.wasm.wasmPaths=base+'motor/';ort.env.wasm.wasmBinary=w;ort.env.logLevel='error';
  ort.env.wasm.numThreads=self.crossOriginIsolated?Math.min(4,navigator.hardwareConcurrency||2):1;
  enc=await ort.InferenceSession.create(f,{executionProviders:[gpu?'webgpu':'wasm']});
  dec=await ort.InferenceSession.create(q,{executionProviders:['wasm']});
  postMessage({t:'motor',ms:performance.now()-t,hilos:ort.env.wasm.numThreads});
})();

async function analiza({px,rw,rh,gris,w,h,id}){
  await listo;const t=performance.now(),N=1048576,x=new Float32Array(3*N),M=[.485,.456,.406],S=[.229,.224,.225];
  for(let y=0;y<rh;y++)for(let i=0;i<rw;i++){const a=(y*rw+i)*4,b=y*1024+i;for(let c=0;c<3;c++)x[b+c*N]=(px[a+c]/255-M[c])/S[c]}
  const r=await enc.run({pixel_values:new ort.Tensor('float32',x,[1,3,1024,1024])});
  const v=r.image_embeddings.data;for(let i=0;i<v.length;i+=997)if(!Number.isFinite(v[i]))throw Error('resultado no válido');
  emb=r;foto={w,h,s:rw/w,gris,id};
  postMessage({t:'lista',id,ms:performance.now()-t});
}

// Media por cajas, para ajustar el recorte a los bordes reales de la foto
function caja(a,w,h,r){
  const t=new Float32Array(w*h),o=new Float32Array(w*h);
  for(let y=0;y<h;y++){let s=0;const b=y*w;for(let x=0;x<=r&&x<w;x++)s+=a[b+x];for(let x=0;x<w;x++){t[b+x]=s/(Math.min(w-1,x+r)-Math.max(0,x-r)+1);if(x+r+1<w)s+=a[b+x+r+1];if(x-r>=0)s-=a[b+x-r]}}
  const s=new Float64Array(w);for(let y=0;y<=r&&y<h;y++)for(let x=0;x<w;x++)s[x]+=t[y*w+x];
  for(let y=0;y<h;y++){const n=Math.min(h-1,y+r)-Math.max(0,y-r)+1,b=y*w;for(let x=0;x<w;x++)o[b+x]=s[x]/n;
    if(y+r+1<h)for(let x=0;x<w;x++)s[x]+=t[(y+r+1)*w+x];if(y-r>=0)for(let x=0;x<w;x++)s[x]-=t[(y-r)*w+x]}
  return o;
}
async function toque({x,y,id,n,k:v}){
  if(!emb||foto.id!=id)return;
  const t=performance.now(),{w,h,s,gris}=foto;
  const r=await dec.run({input_points:new ort.Tensor('float32',[x*s,y*s],[1,1,1,2]),input_labels:new ort.Tensor('int64',BigInt64Array.from([1n]),[1,1,1]),image_embeddings:emb.image_embeddings,image_positional_embeddings:emb.image_positional_embeddings});
  const q=r.iou_scores.data,k=[0,1,2].sort((a,b)=>q[b]-q[a])[v%3]; // el modelo propone tres recortes
  const m=r.pred_masks.data.subarray(k*65536,(k+1)*65536),p=new Float32Array(w*h),g=new Float32Array(w*h),gg=new Float32Array(w*h),gp=new Float32Array(w*h);
  for(let j=0;j<h;j++){
    const e=Math.max(0,(j+.5)*s/4-.5),v0=Math.min(255,e|0),v1=Math.min(255,v0+1),fv=e-v0;
    for(let i=0;i<w;i++){
      const u=Math.max(0,(i+.5)*s/4-.5),u0=Math.min(255,u|0),u1=Math.min(255,u0+1),fu=u-u0;
      const z=(m[v0*256+u0]*(1-fu)+m[v0*256+u1]*fu)*(1-fv)+(m[v1*256+u0]*(1-fu)+m[v1*256+u1]*fu)*fv;
      const o=j*w+i,c=gris[o]/255,a=Math.min(1,Math.max(0,.5+z*.5));p[o]=a;g[o]=c;gg[o]=c*c;gp[o]=c*a;
    }
  }
  const R=Math.max(3,Math.round(Math.max(w,h)/220)),mg=caja(g,w,h,R),mp=caja(p,w,h,R),mgg=caja(gg,w,h,R),mgp=caja(gp,w,h,R);
  for(let i=0;i<p.length;i++){const a=(mgp[i]-mg[i]*mp[i])/(mgg[i]-mg[i]*mg[i]+2e-4);mgg[i]=a;mgp[i]=mp[i]-a*mg[i]}
  const A=caja(mgg,w,h,R),B=caja(mgp,w,h,R),o=new Uint8Array(w*h);
  for(let i=0;i<o.length;i++)o[i]=Math.min(1,Math.max(0,(A[i]*g[i]+B[i]-.2)/.5))*255;
  postMessage({t:'zona',id,n,m:o,ms:performance.now()-t},[o.buffer]);
}
let cola=Promise.resolve();
const falla=e=>postMessage({t:'error',e:String(e&&e.message||e)});
listo.catch(falla);
onmessage=({data:d})=>{cola=cola.then(()=>d.t=='foto'?analiza(d):toque(d)).catch(falla)};
