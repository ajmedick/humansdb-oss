import {readFileSync} from 'node:fs'
import {lookup,metadata,readable,json} from '../lib/discovery.mjs'
const page=readFileSync(new URL('../profile.html',import.meta.url),'utf8')
export default async function handler(req,res){
 res.setHeader('Content-Type','text/html; charset=utf-8')
 res.setHeader('Cache-Control','private, no-store')
 const name=typeof req.query.handle==='string'?req.query.handle.toLowerCase():''
 let row,code=404
 try{row=await lookup(name)}catch{code=503}
 if(!row||row.limited)res.setHeader('X-Robots-Tag','noindex, noarchive')
 if(!row)return res.status(code).end(page.split('<script>')[0].replace('Loading profile…',code===404?'This profile is unavailable.':'Temporarily unavailable. Please try again later.')+'</html>')
 const content=page.replace(/<title>.*?<\/title>/,()=>metadata(name,row))
 .replace('<!--profile-data-->',()=>'<script id="initial" type="application/json">'+json(row)+'</script>')
 .replace('<main>',()=>'<main>'+(row.limited?'':readable(row.data)))
 .replace('role="status">Loading profile…','role="status" hidden>')
 res.status(200).end(content)
}
