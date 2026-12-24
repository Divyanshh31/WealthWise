// No financial responses or credentials are cached on disk.
self.addEventListener("fetch",event=>{
 if(event.request.mode==="navigate")event.respondWith(fetch(event.request).catch(()=>new Response("WealthWise needs a connection to the local server.")))
})
