import {origin} from '../lib/discovery.mjs'
import {parse,searchPublic} from '../lib/search.mjs'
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
  return res.json(await searchPublic(req.query,options))
 }catch{return res.status(503).json({error:'Search temporarily unavailable'})}
}
