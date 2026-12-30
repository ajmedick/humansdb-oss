import {rows} from '../lib/discovery.mjs'
import {summarize} from '../lib/world.mjs'
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('X-Robots-Tag','noindex')
 if(!['GET','HEAD'].includes(req.method))return res.status(405).end()
 try{
  const profiles=[]
  let cursor=''
  do{
   const batch=await rows('cv_profiles?select=handle,role:profile->>role,skills:profile->>skills,location:profile->>location,country:profile->>country&order=handle.asc&limit=500'+(cursor?'&handle=gt.'+encodeURIComponent(cursor):''))
   if(!batch.length)break
   profiles.push(...batch)
   cursor=batch.at(-1).handle
  }while(cursor)
  res.json(summarize(profiles))
 }catch{res.status(503).json({error:'World data temporarily unavailable'})}
}
