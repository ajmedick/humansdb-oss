import {origin} from '../lib/discovery.mjs'
import {parse,searchPublic} from '../lib/search.mjs'
import {candidates} from '../lib/candidate-search.mjs'
export {parse}
export default async function search(req,res){
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('Access-Control-Allow-Origin','*')
 res.setHeader('X-Robots-Tag','noindex')
 res.setHeader('Allow','GET, HEAD')
 if(!['GET','HEAD'].includes(req.method))return res.status(405).json({error:'Use GET'})
 let options
 try{options=parse(req.query)}catch{return res.status(400).json({error:'Invalid search parameters',docs:origin+'/llms.txt'})}
 try{
  if(options.languages||options.filters.time_zone){
   const {next_after,...page}=await candidates(req.query,options,null,options.languages)
   const next=next_after?origin+'/api/search?'+new URLSearchParams({...req.query,after:next_after}):null
   return res.json({...page,next})
  }
  return res.json(await searchPublic(req.query,options))
 }catch{return res.status(503).json({error:'Search temporarily unavailable'})}
}
