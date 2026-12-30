import { config } from '../lib/config.mjs'
const {url:base,key}=config
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store')
 const name=req.query.username
 if(typeof name!=='string'||!/^[a-z0-9_-]{1,32}$/i.test(name))return res.status(404).end()
 const result=await fetch(base+'/rest/v1/cv_profiles?select=profile&handle=eq.'+name.toLowerCase(),{headers:{apikey:key}})
 if(!result.ok)return res.status(503).end()
 const [row]=await result.json()
 if(!row){
  const limited=await fetch(base+'/rest/v1/cv_headers?select=person,role,photo,location,country,time_zone,updated_at&handle=eq.'+name.toLowerCase(),{headers:{apikey:key}})
  if(!limited.ok)return res.status(503).end()
  const [header]=await limited.json()
  if(!header)return res.status(404).json({error:'Profile unavailable'})
  return res.json(header)
 }
 res.json(row.profile)
}
