import assert from 'node:assert/strict'
import search,{parse} from '../api/search.mjs'
import handler,{markdown} from '../api/markdown.mjs'
assert.deepEqual(parse({skills:'C++, SEO',work_setting:'Remote',wants:'SaaS'}).filters,{skills:['C++','SEO'],setting:'Remote',next:'SaaS'})
for(const query of [{limit:'51'},{q:['a','b']},{skills:'SEO,'},{after:'a&b'},{unknown:'x'},{place:'region-CA-08',city:'123'},{place:'bad'}])assert.throws(()=>parse(query))
const doc=markdown('demo',{person:'Demo',bio:'<script>\n# Heading',jobs:[{company:'Acme',dates:'2020'}],photo:'hidden',next:'Advisory'})
assert(doc.includes('Acme · 2020')&&doc.includes('Advisory')&&!doc.includes('<script>')&&!doc.includes('hidden'))
const response={setHeader(){},status(code){this.code=code;return this},end(body){this.body=body},json(body){this.body=body}}
global.fetch=async url=>({ok:true,json:async()=>url.includes('/rpc/')?[{handle:'demo'},{handle:'next'}]:[]})
await search({method:'GET',query:{limit:'1',skills:'C++'}},response)
assert.equal(response.body.count,1)
assert.equal(response.body.results[0].markdown,'https://instance.example/demo.md')
assert.equal(new URL(response.body.next).searchParams.get('skills'),'C++')
assert.equal(new URL(response.body.next).searchParams.get('after'),'demo')
await handler({method:'GET',query:{username:'private'}},response)
assert.equal(response.code,404)
console.log('Agent endpoint checks passed')

assert.deepEqual(parse({place:'region-CA-08'}).filters,{})
global.fetch=async url=>{
 const params=new URL(url).searchParams
 assert.equal(JSON.parse(params.get('filters')).country,'CA')
 return {ok:true,json:async()=>[{handle:'demo-region',location:'Ontario'},{handle:'demo-city',location:'Toronto, Ontario'}]}
}
await search({method:'GET',query:{place:'region-CA-08'}},response)
assert.equal(response.body.cityLabel,'Ontario, Canada (region)')
assert.deepEqual(response.body.results.map(x=>x.handle),['demo-region'])
console.log('Regional search endpoint checks passed')
for(const languages of ['JS,',Array(12).fill('JS').join(',')])assert.throws(()=>parse({languages}))
global.fetch=async url=>{
 const u=new URL(url)
 if(u.pathname==='/api/github')return Response.json({languages:{Python:100}})
 if(u.pathname.endsWith('/cv_profiles'))return Response.json([{github:'https://github.com/demo'}])
 return Response.json(['demo','next','wrong'].map(handle=>({handle,location:'Ontario',skills:['JavaScript'],time_zone:handle==='wrong'?'Asia/Tokyo':'America/Toronto'})))
}
await search({method:'GET',query:{place:'region-CA-08',timezone:'ET',languages:'JavaScript, Python',limit:'1'}},response)
assert.equal(response.body.cityLabel,'Ontario, Canada (region)')
assert.deepEqual(response.body.results[0].github_languages,['Python'])
assert.equal(new URL(response.body.next).searchParams.get('after'),'demo')
assert.equal(new URL(response.body.next).searchParams.get('timezone'),'ET')
console.log('Combined directory filters passed')
