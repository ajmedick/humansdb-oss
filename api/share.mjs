import {ImageResponse} from '@vercel/og'
import {lookup,photo,clean,origin} from '../lib/discovery.mjs'
const box=(style,...children)=>({type:'div',props:{style:{display:'flex',boxSizing:'border-box',...style},children}})
const clip=(s,n)=>Array.from(s).length<=n?s:Array.from(s).slice(0,n-1).join('')+'…'
export function card(handle,d){
 const name=clip(clean(d?.person)||'Private CV',34)
 const role=clip(clean(d?.role),62)
 const initials=name.split(/\s+/).slice(0,2).map(t=>t[0]).join('').toUpperCase()
 const portrait={width:284,height:284,borderRadius:28}
 const dots=Array.from({length:15},(_,i)=>box({width:14,height:14,marginLeft:7,borderRadius:3,background:['#dddde2','#aaaab3','#38383d','#74747e'][(i*i+Math.floor(i/4))%4]}))
 return box({width:'100%',height:'100%',background:'#f8f8f8',color:'#37373d',padding:'48px 68px',flexDirection:'column'},
  box({alignItems:'center',justifyContent:'space-between',borderBottom:'2px solid #dedee2',paddingBottom:28},box({fontSize:46,letterSpacing:-2.4,fontWeight:700},'humansDB'),box({},...dots)),
  box({flex:1,alignItems:'center',justifyContent:'space-between'},
   box({width:735,flexDirection:'column'},
    box({fontSize:23,letterSpacing:3,color:'#66666f',marginBottom:15},d?'// FIND MY CV':'// HUMANSDB'),
    box({fontSize:name.length>22?54:name.length>14?70:88,lineHeight:1.04,letterSpacing:-2.8,fontWeight:700,wordBreak:'break-word'},name),
    box({fontSize:34,color:'#59595f',marginTop:18,lineHeight:1.16,wordBreak:'break-word'},role)),
   d&&photo(d)?{type:'img',props:{src:d.photo,style:{...portrait,objectFit:'cover'}}}:box({...portrait,background:'#37373d',color:'white',alignItems:'center',justifyContent:'center',fontSize:96},d?initials:'DB')),
  box({borderTop:'2px solid #dedee2',paddingTop:25,alignItems:'center',justifyContent:'space-between',fontSize:32,letterSpacing:-0.6},d?new URL(origin).host+'/'+handle:new URL(origin).host,box({fontSize:38},'↗')))
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('X-Robots-Tag','noindex')
 const name=typeof req.query.username==='string'?req.query.username.toLowerCase():''
 const row=await lookup(name)
 if(!row)return res.status(404).end()
 const d=row.limited?null:row.data
 const render=async data=>Buffer.from(await new ImageResponse(card(name,data),{width:1200,height:630}).arrayBuffer())
 let bytes
 try{bytes=await render(d)}catch{bytes=await render(d?{...d,photo:''}:null)}
 res.setHeader('Content-Type','image/png')
 res.end(bytes)
}
