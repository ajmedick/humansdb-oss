import {valid} from '../lib/discovery.mjs'
import {publicGithubVerification} from '../lib/github-verification.mjs'
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('X-Robots-Tag','noindex')
 if(req.method!=='GET')return res.status(405).json({verified:false})
 if(!valid(req.query.handle))return res.status(400).json({verified:false})
 try{return res.json(await publicGithubVerification(req.query.handle.toLowerCase()))}
 catch{return res.json({verified:false})}
}
