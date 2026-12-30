import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StreamableHTTPClientTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import {createServer} from 'node:http'
import assert from 'node:assert/strict'
import handler from '../api/mcp.mjs'
const live=process.argv.includes('--live')
let http
if(!live){
 http=createServer(handler)
 await new Promise(resolve=>http.listen(0,'127.0.0.1',resolve))
 const real=global.fetch
 global.fetch=async(input,opts)=>{
  const url=new URL(input.url||input)
  if(url.hostname==='127.0.0.1')return real(input,opts)
  if(url.pathname==='/api/github')return Response.json({languages:{JavaScript:10,Python:5,'C++':1},recent_languages:['Python']})
  if(url.searchParams.get('select')==='jobs:profile->jobs,github:profile->>github')return Response.json([{github:'https://github.com/demo'}])
  assert(url.hostname.endsWith('.supabase.co'))
  if(url.pathname.endsWith('/rpc/team_read')){
   const {credential,target}=JSON.parse(opts.body)
   if(credential!=='hdb_'+'a'.repeat(64))return Response.json({}, {status:403})
   if(target==='')return Response.json(true)
   if(target===null)return Response.json([{handle:'opted',private:true,country:'US',location:'Reno'}])
   return Response.json(target==='opted'?{private:true,profile:{person:'Opted',bio:'Agent sample',contact:'team@example.test',setting:'Hybrid'}}:null)
  }
  if(url.pathname.endsWith('/rpc/search_cvs')){
   const f=JSON.parse(url.searchParams.get('filters'))
   if(f.country==='US'){
    assert(!f.location)
    assert.equal(f.role,undefined)
    return Response.json(['Las Vegas','Las Vegas, NM','Nevada',''].map((location,i)=>({handle:'test'+i,country:'US',location,role:'Developer'})))
   }
   if(f.skills)assert.deepEqual(f.skills,['C++','SEO'])
   return Response.json([{handle:'demo',role:'Builder',skills:['SEO','Marketing'],time_zone:'America/Los_Angeles'},{handle:'example',skills:['C++','SEO'],time_zone:'America/Toronto'}])
  }
  assert(url.pathname.endsWith('/cv_profiles'))
  return Response.json(url.searchParams.get('handle')==='eq.demo'?[{profile:{person:'Demo',photo:'not-for-agents',setting:'Hybrid'}}]:[])
 }
}
const endpoint=new URL(live?process.env.SITE_ORIGIN+'/mcp':'http://127.0.0.1:'+http.address().port+'/mcp')
const client=new Client({name:'humansdb-test',version:'1.0.0'})
const call=(name,args)=>client.callTool({name,arguments:args})
try{
 for(const method of ['GET','HEAD']){
  const browser=await fetch(endpoint,{method,headers:{Accept:'text/html,application/xhtml+xml'},redirect:'manual'})
  assert.equal(browser.status,307)
  assert.equal(browser.headers.get('location'),'/MCP')
 }
 for(const Accept of ['*/*','text/event-stream','text/event-stream,text/html']){
  assert.equal((await fetch(endpoint,{headers:{Accept},redirect:'manual'})).status,405)
 }
 assert.equal((await fetch(endpoint,{method:'POST',headers:{Origin:'https://example.invalid'}})).status,403)
 await client.connect(new StreamableHTTPClientTransport(endpoint))
 if(!live){
  const team=new Client({name:'team',version:'1'})
  await team.connect(new StreamableHTTPClientTransport(endpoint,{requestInit:{headers:{Authorization:'Bearer hdb_'+'a'.repeat(64)}}}))
  const cv=await team.callTool({name:'get_cv',arguments:{handle:'opted'}})
  assert(cv.structuredContent.private && cv.structuredContent.markdown.includes('team@example.test'))
  assert((await call('get_cv',{handle:'opted'})).isError)
  const regional=await team.callTool({name:'search_humans',arguments:{location:'Nevada'}})
  assert.equal(regional.structuredContent.results[0].handle,'opted')
  await team.close()
  for(const location of ['Nevada','NV','Nevada, United States']){
   const found=await call('search_humans',{location,role:'developer'})
   assert.deepEqual(found.structuredContent.results.map(r=>r.handle),['test0','test2'])
  }
 }
 if(!live){
  const dev=await call('search_humans',{role:'developer'})
  assert.equal(dev.structuredContent.results[0].role_match.source,'github')
  assert.equal(dev.structuredContent.results[1].role_match.source,'declared_skills')
  for(const timezone of ['ET','EST','EDT','Eastern Time','America/Toronto']){
   const found=await call('search_humans',{timezone})
   assert.deepEqual(found.structuredContent.results.map(r=>r.handle),['example'])
  }
  for(const timezone of ['PST','PDT','Pacific Time']){
   const found=await call('search_humans',{timezone,languages:['javascript','Python']})
   assert.deepEqual(found.structuredContent.results.map(r=>r.handle),['demo'])
   assert.deepEqual(found.structuredContent.results[0].github_languages,['JavaScript','Python','C++'])
  }
  assert.equal((await call('search_humans',{skills:['Python','Rust']})).structuredContent.count,0)
 }
 const {tools}=await client.listTools()
 assert.deepEqual(tools.map(t=>t.name).sort(),['get_cv','get_github_evidence','get_opportunities','search_humans'])
 assert(tools.every(t=>t.annotations.readOnlyHint))
 console.log('Connected',client.getServerVersion(),tools.map(t=>t.name))
 const search=await call('search_humans',live?{limit:1}:{skills:['C++','SEO'],limit:1})
 assert(!search.isError,search.content[0].text)
 const {results,next_after}=search.structuredContent
 assert.equal(results.length,1)
 const {handle}=results[0]
 assert.equal(next_after,handle)
 if(live){
  const second=await call('search_humans',{after:next_after,limit:1})
  assert.notEqual(second.structuredContent.results[0].handle,handle)
 }
 const cv=await call('get_cv',{handle})
 assert(cv.structuredContent.markdown.includes('https://instance.example/'+handle))
 assert(!cv.structuredContent.markdown.includes('not-for-agents'))
 const prefs=await call('get_opportunities',{handle})
 assert('wants' in prefs.structuredContent)
 if(!live)assert.equal(prefs.structuredContent.work_setting,'Hybrid')
 for(const tool of ['get_cv','get_opportunities'])assert((await call(tool,{handle:'unavailable-test-7c0374'})).isError)
 assert((await call('search_humans',{limit:100})).isError)
 console.log('Search, pagination, CV, preferences and error checks passed')
}finally{await client.close();http?.close()}

const {roleEvidence}=await import('../lib/role-match.mjs')
const builder={role:'Builder',skills:['Marketing']}
assert.equal(roleEvidence('developer',builder,[{title:'Software Engineer'}]).source,'experience_title')
assert.equal(roleEvidence('developer',builder,[{result:'Built customer APIs'}]).source,'experience_description')
assert.equal(roleEvidence('developer',{role:'Business Developer'}),undefined)
assert.equal(roleEvidence('developer',builder,[],['Markdown']),undefined)
assert.equal(roleEvidence('marketing manager',builder,[{title:'Senior Marketing Manager'}]).source,'experience_title')
for(const [role,skill,title,result] of [
 ['marketing','SEO','Head of Demand Generation','Grew organic traffic by 30%'],
 ['sales','Cold calling','Account Executive','Closed 12 enterprise deals']
]){
 const other=role==='marketing'?'sales':'marketing'
 const row={role:'Builder',skills:[skill]}
 assert.equal(roleEvidence(role,row).source,'declared_skills')
 assert.equal(roleEvidence(role,{role:'Founder'},[{title}]).source,'experience_title')
 assert.equal(roleEvidence(role,{role:'Founder'},[{result}]).source,'experience_description')
 assert.equal(roleEvidence(other,row,[{title,result}]),undefined)
 assert.equal(roleEvidence(role,{role:'Salesforce Developer',skills:['CRM','Leadership']},[{result:'Supported sales and marketing teams'}]),undefined)
 assert.equal(roleEvidence(role+' director',row),undefined)
}
