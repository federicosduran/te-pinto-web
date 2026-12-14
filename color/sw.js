// Aísla la página para que el navegador permita usar varios núcleos del procesador
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
  if(new URL(e.request.url).origin!=location.origin)return;
  e.respondWith(fetch(e.request).then(r=>{
    if(!r.status||r.type=='opaqueredirect')return r;
    const h=new Headers(r.headers);
    h.set('Cross-Origin-Opener-Policy','same-origin');h.set('Cross-Origin-Embedder-Policy','require-corp');
    return new Response([204,304].includes(r.status)?null:r.body,{status:r.status,statusText:r.statusText,headers:h});
  }));
});
