import {rows,origin,valid} from '../lib/discovery.mjs'
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store')
 const urls=['/','/MCP','/world','/humans','/support','/privacy','/terms'].map(path=>'<url><loc>'+origin+path+'</loc></url>')
 try{
  let cursor=''
  while(urls.length<50000){
   const batch=await rows('cv_profiles?select=handle&order=handle.asc&limit=1000'+(cursor?'&handle=gt.'+encodeURIComponent(cursor):''))
   if(!batch.length)break
   for(const {handle} of batch)if(urls.length<50000&&valid(handle))urls.push('<url><loc>'+origin+'/'+handle+'</loc></url>')
   cursor=batch.at(-1).handle
  }
 }catch{return res.status(503).end()}
 res.setHeader('Content-Type','application/xml; charset=utf-8')
 res.end('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.join('')+'</urlset>')
}
