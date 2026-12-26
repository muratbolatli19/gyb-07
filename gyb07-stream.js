/* GYB-07: serve the original fast-start MP4 with proper byte-range streaming. */
const FILE_SIZE=12830962, PART_SIZE=737280, PATH=new URL("medya/gyb07-tanitim.mp4",self.registration.scope).pathname;
self.addEventListener("install",e=>e.waitUntil(self.skipWaiting()));
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(u.origin===self.location.origin&&u.pathname===PATH&&(e.request.method==="GET"||e.request.method==="HEAD"))e.respondWith(serve(e.request))});
async function serve(req){
 const range=req.headers.get("Range");let start=0,end=FILE_SIZE-1;
 if(range){const m=/^bytes=(\d*)-(\d*)$/.exec(range);if(!m||(!m[1]&&!m[2]))return invalid();if(m[1]){start=Number(m[1]);if(m[2])end=Math.min(end,Number(m[2]))}else{const n=Number(m[2]);if(n<=0)return invalid();start=Math.max(0,FILE_SIZE-n)}if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>end||start>=FILE_SIZE)return invalid();}
 const headers={"Content-Type":"video/mp4","Content-Length":String(end-start+1),"Accept-Ranges":"bytes","Cache-Control":"no-store"};
 if(range)headers["Content-Range"]="bytes "+start+"-"+end+"/"+FILE_SIZE;
 if(req.method==="HEAD")return new Response(null,{status:range?206:200,headers});
 let pos=start,aborted=false;const abort=new AbortController();
 const stream=new ReadableStream({
  async pull(controller){
   if(aborted)return;if(pos>end){controller.close();return;}
   try{
    const i=Math.floor(pos/PART_SIZE),offset=pos-i*PART_SIZE;
    const name="medya/gyb07-"+String(i+1).padStart(2,"0")+".bin";
    const r=await fetch(new URL(name,self.registration.scope),{cache:"force-cache",signal:abort.signal});
    if(!r.ok)throw Error("HTTP "+r.status);
    const bytes=new Uint8Array(await r.arrayBuffer()),expected=Math.min(PART_SIZE,FILE_SIZE-i*PART_SIZE);
    if(bytes.length!==expected)throw Error("Film bölümü eksik");
    if(aborted)return;
    const n=Math.min(end-pos+1,bytes.length-offset);
    controller.enqueue(bytes.subarray(offset,offset+n));pos+=n;
    if(pos>end)controller.close();
   }catch(e){if(!aborted)controller.error(e)}
  },
  cancel(){aborted=true;abort.abort();}
 });
 return new Response(stream,{status:range?206:200,headers});
}
function invalid(){return new Response(null,{status:416,headers:{"Content-Range":"bytes */"+FILE_SIZE,"Accept-Ranges":"bytes"}})}
