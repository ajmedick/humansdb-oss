async function get(url){
 const response=await fetch(url,{signal:AbortSignal.timeout(6000),headers:{'User-Agent':'humansDB-public'}})
 if(!response.ok)throw Error()
 return response
}
export default async function handler(req,res){
 const {owner,repo,kind}=req.query
 if(typeof owner!=='string'||!(/^[a-z0-9][a-z0-9-]{0,38}$/i.test(owner))||
 (repo!==undefined&&(typeof repo!=='string'||!(/^[\w.-]{1,100}$/.test(repo))||['.','..'].includes(repo))))return res.status(400).json(null)
 try{
  res.setHeader('Cache-Control','public, s-maxage=1800')
  if(kind==='calendar'){
   const html=await (await get('https://github.com/users/'+owner+'/contributions')).text()
   const counts=new Map([...html.matchAll(/for="(contribution-day-component-[^"]+)".*?>(No|[0-9,]+) contribution/g)].map(m=>[m[1],Number(m[2].replaceAll(',',''))||0]))
   const rows=[...html.matchAll(/data-date="([0-9-]+)" id="([^"]+)" data-level="([0-4])"/g)]
    .filter(m=>counts.has(m[2])&&Date.parse(m[1])<=Date.now()).map(m=>[m[1],+m[3],counts.get(m[2])]).sort().slice(-365)
   return res.json(rows)
  }
  const api=async path=>(await get('https://api.github.com/'+path)).json()
  const items=repo?[await api('repos/'+owner+'/'+repo)]:(await api('users/'+owner+'/repos?sort=pushed&per_page=100')).filter(r=>!r.fork)
  const best=[...items].sort((a,b)=>b.stargazers_count-a.stargazers_count)[0]
  if(!best)return res.json({})
  const recent_languages=[...new Set(items.filter(r=>!r.fork&&!r.archived&&r.language&&Date.parse(r.pushed_at)>=Date.now()-365*86400000).slice(0,10).map(r=>r.language))]
  const languages={}
  for(const map of await Promise.all(items.filter(r=>r.language).slice(0,10).map(r=>api('repos/'+r.full_name+'/languages').catch(()=>({}))))){
   for(const [k,v] of Object.entries(map))languages[k]=(languages[k]||0)+v
  }
  res.json({repo:best.full_name,description:best.description,stars:best.stargazers_count,languages,recent_languages})
 }catch{res.status(503).json(null)}
}
