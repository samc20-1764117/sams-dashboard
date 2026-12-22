// US CPI-U (CPIAUCSL, monthly, from FRED's public CSV — no key). Returns {"YYYY-MM":value,...}.
// Edge-cached 24h (Cache API); CPI only changes monthly. No user data is sent upstream.
export async function onRequestGet({request}){
  const cache=caches.default,key=new Request(new URL(request.url).origin+'/api/cpi?v=1');
  const hit=await cache.match(key);if(hit)return hit;
  const goodKey=new Request(new URL(request.url).origin+'/api/cpi?good=1'); // long-lived last-good copy: FRED sometimes 520s from the edge
  try{
    let r;
    for(let i=0;i<3;i++){r=await fetch('https://fred.stlouisfed.org/graph/fredgraph.csv?id=CPIAUCSL&cosd=1990-01-01',{cf:{cacheTtl:86400}});if(r.ok)break;}
    if(!r.ok)throw new Error('FRED '+r.status);
    const out={};
    (await r.text()).split('\n').slice(1).forEach(l=>{const[d,v]=l.trim().split(',');const n=parseFloat(v);if(d&&!isNaN(n))out[d.slice(0,7)]=n;});
    if(Object.keys(out).length<100)throw new Error('bad data');
    const res=new Response(JSON.stringify(out),{headers:{'Content-Type':'application/json','Cache-Control':'public, max-age=86400'}});
    await cache.put(key,res.clone());
    await cache.put(goodKey,new Response(JSON.stringify(out),{headers:{'Content-Type':'application/json','Cache-Control':'public, max-age=2592000'}}));
    return res;
  }catch(e){
    const stale=await cache.match(goodKey);if(stale)return stale;
    return new Response(JSON.stringify({error:String(e.message||e)}),{status:502,headers:{'Content-Type':'application/json'}});}
}
