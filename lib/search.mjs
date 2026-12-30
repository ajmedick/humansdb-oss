import {origin,rows,valid} from '../lib/discovery.mjs'
const fields=new Map(Object.entries({role:'role',location:'location',country:'country',timezone:'time_zone',job_type:'type',work_setting:'setting',wants:'next'}))
const allowed=new Set([...fields.keys(),'q','languages','skills','after','limit','city','place','within','field'])
export function parse(query){
 const filters={}
 for(const [key,value] of Object.entries(query)){
  if(!allowed.has(key)||typeof value!=='string'||!value.trim()||value.length>200)throw Error()
  if(fields.has(key))filters[fields.get(key)]=value.trim()
 }
 if(query.country&&!/^[a-z]{2}$/i.test(query.country))throw Error()
 if(query.field&&!/^(sales|marketing|engineering)$/i.test(query.field))throw Error()
 if(query.city&&!/^[1-9][0-9]{0,9}$/.test(query.city))throw Error()
 if(query.place&&!/^(?:country-[A-Z]{2}|region-[A-Z]{2}-[A-Z0-9]{1,3})$/.test(query.place))throw Error()
 if(query.within&&(query.within!=='1'||!query.place))throw Error()
 if(query.city&&query.place)throw Error()
 if(query.after&&!valid(query.after))throw Error()
 if(query.limit&&!/^([1-9]|[1-4][0-9]|50)$/.test(query.limit))throw Error()
 if(query.q)filters.terms=query.q.trim().split(/\s+/)
 if(query.skills)filters.skills=query.skills.split(',').map(s=>s.trim())
 if(filters.skills?.some(s=>!s)||filters.skills?.length>10||filters.terms?.length>20)throw Error()
 const languages=query.languages?.split(',').map(s=>s.trim())
 if(languages?.length>10||languages?.some(s=>!s||s.length>60))throw Error()
 return {...(languages?{languages}:{}),filters,limit:Number(query.limit||10),after:query.after?.toLowerCase()||''}
}
export async function searchPublic(query,options=parse(query)){
 const {filters,limit,after}=options
 const args=new URLSearchParams({filters:JSON.stringify(filters),after_handle:after,page_size:String(limit+1)})
 let cityLabel
 const page=()=>rows('rpc/search_cvs?'+args)
 let matches
 if(query.city||query.place||query.field){
  const {cityPage}=await import('./world.mjs')
  ;({matches,cityLabel}=await cityPage(query.place||Number(query.city),filters,limit,cursor=>{
   args.set('after_handle',cursor)
   args.set('filters',JSON.stringify(filters))
   args.set('page_size','51')
   return page()
  },after,query.field,query.within==='1'))
 }else matches=await page()
 const results=matches.slice(0,limit).map(row=>{
  const url=origin+'/'+row.handle
  return {...row,url,markdown:url+'.md',json:url+'.json'}
 })
 const next=matches.length>limit?origin+'/api/search?'+new URLSearchParams({...query,after:results.at(-1).handle}):null
 return {count:results.length,results,next,...(cityLabel?{cityLabel}:{})}
}
