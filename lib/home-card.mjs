import {ImageResponse} from '@vercel/og'
import {config} from './config.mjs'
const host=new URL(config.origin).host
const box=(style,...children)=>({type:'div',props:{style:{display:'flex',boxSizing:'border-box',...style},children}})
const spaced={justifyContent:'space-between',alignItems:'center'}
const pixels=Array.from({length:15},(_,i)=>box({width:14,height:14,marginLeft:7,borderRadius:3,background:['#dddde2','#aaaab3','#38383d','#74747e'][(i*i+Math.floor(i/4))%4]}))
export function homeCard(mcp=false){
 const [label,lines,caption,url]={
  home:['FREE CV BUILDER',['Get hired without','becoming a thought leader.'],'One CV for people and AI agents.',''],
  mcp:['MODEL CONTEXT PROTOCOL',['Find a human.','With your AI assistant.'],'ChatGPT · Claude · Grok','/MCP'],
  humans:['PUBLIC CV DIRECTORY',['Find a human.','Search public CVs.'],'Skills · Roles · Locations','/humans'],
  privacy:['PRIVACY POLICY',['Who can see your CV?'],'Visibility · Storage · Deletion','/privacy'],
  terms:['TERMS OF SERVICE',['Using humansDB'],'Publishing · Search · AI agents','/terms'],
  support:['SUPPORT',['How can I help?','Contact your instance operator.'],'Questions · Bugs · Feedback','/support']
 }[mcp===true?'mcp':mcp||'home']
 const tree=box({width:'100%',height:'100%',padding:'48px 68px',flexDirection:'column',color:'#38383d',background:'#f8f8f8'},
  box({...spaced,borderBottom:'2px solid #dedee2',paddingBottom:28},box({fontSize:46,letterSpacing:-2.4,fontWeight:700},'humansDB'),box({},...pixels)),
  box({flex:1,flexDirection:'column',justifyContent:'center'},
   box({fontSize:23,letterSpacing:3,color:'#626269',marginBottom:20},'// '+label),
   ...lines.map(line=>box({fontSize:82,lineHeight:1.1,letterSpacing:-4,fontWeight:700},line))),
  box({...spaced,borderTop:'2px solid #dedee2',paddingTop:25,fontSize:30},
   box({color:'#59595f'},caption),box({fontWeight:700},host+url+' ↗')))
 return new ImageResponse(tree,{width:1200,height:630}).arrayBuffer()
}

export async function worldCard(){
 const {geoOrthographic,geoPath,geoGraticule10}=await import('d3-geo')
 const {feature}=await import('topojson-client')
 const {readFileSync}=await import('node:fs')
 const atlas=JSON.parse(readFileSync('node_modules/world-atlas/countries-110m.json'))
 const projection=geoOrthographic().translate([190,190]).scale(184).rotate([90,-26])
 const path=geoPath(projection)
 const [x,y]=projection([-115.14,36.17])
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="380" height="380">
 <circle cx="190" cy="190" r="184" fill="white" stroke="#b7b7bf" stroke-width="2"/>
 <path d="${path(feature(atlas,atlas.objects.land))}" fill="#bbbcc5"/>
 <path d="${path(geoGraticule10())}" fill="none" stroke="#8e8e99" stroke-opacity=".36"/>
 <circle cx="${x}" cy="${y}" r="18" fill="#be5535" opacity=".23"/>
 <circle cx="${x}" cy="${y}" r="11" fill="#b34b2d" stroke="white" stroke-width="3"/></svg>`
 const tree=box({width:'100%',height:'100%',padding:'42px 68px',flexDirection:'column',color:'#38383d',background:'#f8f8f8'},
  box({...spaced,borderBottom:'2px solid #dedee2',paddingBottom:18},box({fontSize:46,letterSpacing:-2.4,fontWeight:700},'humansDB'),box({},...pixels)),
  box({...spaced,flex:1},box({flexDirection:'column'},
   box({fontSize:23,letterSpacing:3,color:'#626269',marginBottom:20},'// WORLD'),
   ...['Where the','humans are.'].map(line=>box({fontSize:96,lineHeight:1.05,letterSpacing:-5,fontWeight:700},line))),
   {type:'img',props:{width:380,height:380,src:'data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64')}}),
  box({...spaced,borderTop:'2px solid #dedee2',paddingTop:20,fontSize:30},
   box({color:'#59595f'},'Explore the live map of public CVs.'),box({fontWeight:700},host+'/world ↗')))
 return new ImageResponse(tree,{width:1200,height:630}).arrayBuffer()
}
