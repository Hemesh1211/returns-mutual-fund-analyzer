// Read-only NAV proxy. No user portfolio data leaves the browser.
const headers={"Content-Type":"application/json; charset=utf-8","X-Content-Type-Options":"nosniff"};
const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers});
async function getNav(code,env){
 const key="nav:"+code;
 let cached=null;try{cached=await env.NAV_CACHE?.get(key,"json");}catch(_){}
 if(cached&&Date.now()-cached.fetchedAt<3600000)return {...cached,source:"cache"};
 try{
 const response=await fetch("https://api.mfapi.in/mf/"+code,{signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error("Upstream unavailable");
 const data=await response.json();
 if(!Array.isArray(data.data)||!data.data.length)throw Error("No NAV");
 const record={data,fetchedAt:Date.now()};
 try{await env.NAV_CACHE?.put(key,JSON.stringify(record),{expirationTtl:604800});}catch(_){}
 return {...record,source:"upstream"};
 }catch(e){if(cached)return {...cached,source:"stale-cache"};throw e;}
}
export default {
 async fetch(request,env){
 const u=new URL(request.url);
 if(!u.pathname.startsWith("/api/"))return env.ASSETS.fetch(request);
 if(request.method!=="GET")return json({error:"Method not allowed"},405);
 if(u.pathname==="/api/health")return json({ok:true});
 const match=/^\/api\/nav\/(\d{1,12})$/.exec(u.pathname);
 if(!match)return json({error:"Not found"},404);
 try{return json(await getNav(match[1],env));}catch(_){return json({error:"NAV unavailable"},503);}
 },
 async scheduled(event,env,ctx){
 const codes=String(env.TRACKED_CODES||"").split(",").map(x=>x.trim()).filter(x=>/^\d{1,12}$/.test(x)).slice(0,20);
 ctx.waitUntil(Promise.allSettled(codes.map(code=>getNav(code,env))));
 }
};
