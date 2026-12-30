import {clean,valid,origin,rows} from '../lib/discovery.mjs'
// Treat profile fields as text, never as user-supplied HTML or Markdown.
const md=v=>clean(v).replace(/[\\*_<>#~!\[\]`|&]/g,c=>'\\'+c)
export function markdown(handle,d){
 const lines=['# '+md(d.person),'',origin+'/'+handle]
 const section=(title,items)=>{
  const values=items.filter(Boolean)
  if(values.length)lines.push('','## '+title,'',...values)
 }
 const list=(key,keys)=>Array.isArray(d[key])?d[key].map(item=>keys.map(k=>md(item?.[k])).filter(Boolean).join(' · ')).filter(Boolean).map(v=>'- '+v):[]
 const fields=entries=>Object.entries(entries).filter(([key])=>clean(d[key])).map(([key,label])=>'- '+label+': '+md(d[key]))
 if(clean(d.role))lines.push('',md(d.role))
 const place=[d.location,d.country,d.time_zone].map(md).filter(Boolean).join(' · ')
 if(place)lines.push('',place)
 section('About',[md(d.bio)])
 section('Skills',[md(d.skills)])
 section('Selected experience',list('jobs',['title','company','dates','result']))
 section('Projects in development',list('projects',['name','description']))
 section('Opportunities',fields({next:'What I want next',type:'Job type',setting:'Work setting'}))
 section('Education',list('education',['school','study']))
 section('Contact and links',fields({contact:'Email',github:'GitHub',website:'Website',x:'X'}))
 return lines.join('\n')+'\n'
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('Access-Control-Allow-Origin','*')
 res.setHeader('X-Robots-Tag','noindex')
 res.setHeader('Content-Type','text/markdown; charset=utf-8')
 if(!['GET','HEAD'].includes(req.method))return res.status(405).end()
 if(!valid(req.query.username))return res.status(404).end()
 const name=req.query.username.toLowerCase()
 try{
  const [row]=await rows('cv_profiles?select=profile&handle=eq.'+name)
  if(!row)return res.status(404).end('Profile unavailable')
  res.setHeader('Link','<'+origin+'/'+name+'>; rel="canonical"')
  res.end(markdown(name,row.profile))
 }catch{return res.status(503).end('Temporarily unavailable')}
}
