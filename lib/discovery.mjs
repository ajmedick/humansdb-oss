import {createHash} from 'node:crypto'
import { config } from './config.mjs'
export const origin=config.origin
const {url:base,key}=config
export const valid=s=>typeof s==='string'&&/^[a-z0-9_-]{1,32}$/i.test(s)
export const clean=s=>typeof s==='string'?s.replace(/\s+/g,' ').trim():''
export const escape=s=>clean(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export const json=data=>JSON.stringify(data).replaceAll('<','\\u003c')
export const photo=d=>typeof d.photo==='string'&&/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(d.photo)?d.photo:''
export const version=d=>createHash('sha256').update(JSON.stringify([d.person,d.role,d.photo])).digest('hex').slice(0,16)
export async function rows(path){
 const response=await fetch(base+'/rest/v1/'+path,{headers:{apikey:key},cache:'no-store',signal:AbortSignal.timeout(7000)})
 if(!response.ok)throw Error('Profile store unavailable')
 return response.json()
}
export async function lookup(name){
 if(!valid(name))return null
 const filter='&handle=eq.'+name.toLowerCase()
 const [row]=await rows('cv_profiles?select=profile'+filter)
 if(row)return {data:row.profile,limited:false}
 const [header]=await rows('cv_headers?select=person,role,photo,location,country,time_zone,updated_at'+filter)
 return header?{data:header,limited:true}:null
}
export function metadata(name,{data:d,limited}){
 const url=origin+'/'+name
 const title=limited?'Private CV · humansDB':[clean(d.person),clean(d.role),'CV · humansDB'].filter(Boolean).join(' — ')
 const skills=clean(d.skills)?.split(/[,;•|]/).map(clean).filter(Boolean)
 const summary=[clean(d.role),[clean(d.location),clean(d.country)].filter(Boolean).join(', ')].filter(Boolean).join(' · ')
 const text=limited?'This CV is private.':([clean(d.bio)||summary,clean(d.skills),clean(d.next)].filter(Boolean).join(' · ')||'View '+clean(d.person)+'’s CV on humansDB.')
 const chars=Array.from(text)
 const description=chars.length<=160?text:chars.slice(0,159).join('').replace(/\s+\S*$/u,'')+'…'
 const image=origin+'/share/'+name+'.png'+(limited?'':'?v='+version(d))
 const alt=limited?'humansDB · Private CV':'Find my CV · '+title
 const meta={description,robots:limited?'noindex,nofollow,noarchive':'index,follow,max-image-preview:large','og:title':title,'og:description':description,'og:type':limited?'website':'profile','og:site_name':'humansDB','og:url':url,'og:image':image,'og:image:width':'1200','og:image:height':'630','og:image:type':'image/png','og:image:alt':alt,'twitter:card':'summary_large_image','twitter:title':title,'twitter:description':description,'twitter:image':image,'twitter:image:alt':alt}
 let html='<title>'+escape(title)+'</title><link rel="canonical" href="'+url+'">'+Object.entries(meta).map(([k,v])=>'<meta '+(k.startsWith('og:')?'property':'name')+'="'+k+'" content="'+escape(v)+'">').join('\n')
 if(limited)return html
 const entity={'@type':name==='humansdb'?'Organization':'Person',name:clean(d.person),url,description,alternateName:'@'+name}
 if(entity['@type']==='Person'&&clean(d.role))entity.jobTitle=clean(d.role)
 if(skills?.length)entity.knowsAbout=skills
 if(clean(d.location)||clean(d.country))entity.address={'@type':'PostalAddress',addressLocality:clean(d.location)||undefined,addressCountry:clean(d.country)||undefined}
 const schema={'@context':'https://schema.org','@type':'ProfilePage',url,mainEntity:entity}
 return html+'<link rel="alternate" type="text/markdown" href="'+url+'.md"><link rel="alternate" type="application/json" href="'+url+'.json"><script type="application/ld+json">'+json(schema)+'</script>'
}
export function readable(d){
 const group=(label,items)=>items.filter(clean).length?'<h2>'+label+'</h2>'+items.filter(clean).map(v=>'<p>'+escape(v)+'</p>').join(''):''
 function list(k,keys){return Array.isArray(d[k])?d[k].map(item=>keys.map(key=>clean(item?.[key])).filter(Boolean).join(' · ')):[]}
 return '<article id="readable"><div class="hero"><div><h1>'+escape(d.person)+'</h1><div class="title">'+escape(d.role)+'</div><div class="meta">'+[d.location,d.country,d.time_zone].map(escape).filter(Boolean).join(' · ')+'</div></div></div><section>'+
 group('About',[d.bio])+group('Skills',[d.skills])+group('What I’m building',list('projects',['name','description']))+
 group('Selected experience',list('jobs',['company','title','dates','result']))+group('Opportunities',[d.next,d.type,d.setting])+group('Education',list('education',['school','study']))+group('Links',[d.website,d.github,d.x])+'</section></article>'
}

// Credentials stay out of URLs, query strings and client-visible responses.
export async function teamRead(credential,target,options={}){
 const response=await fetch(base+'/rest/v1/rpc/team_read',{
  method:'POST',headers:{apikey:key,'Content-Type':'application/json'},
  body:JSON.stringify({credential,target,filters:options.filters,after_handle:options.after,page_size:options.limit}),
  cache:'no-store',signal:AbortSignal.timeout(7000)
 })
 if(!response.ok)throw Object.assign(Error('Team access unavailable'),{status:response.status})
 return response.json()
}
