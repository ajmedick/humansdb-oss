import assert from 'node:assert/strict'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {InMemoryTransport} from '@modelcontextprotocol/sdk/inMemory.js'
import {buildServer} from '../api/mcp.mjs'
import {githubTarget} from '../lib/github-evidence.mjs'
for(const value of ['https://github.com.evil.test/name','https://github.com@evil.test/name','https://github.com/name/..','https://github.com/name/project/extra','http://github.com/name','https://github.com/name?query=foo','https://github.com/name/%2f'])assert.equal(githubTarget(value),null)
const fixtures={ demo:'https://github.com/example-builder', project:'https://github.com/example-org/project', broken:'https://github.com/broken-builder', partial:'https://github.com/partial-builder', org:'https://github.com/example-org', empty:'', unsafe:'https://example.invalid/test' }
const requested=[]
const repo={full_name:'example-builder/project',private:false,language:'Python',pushed_at:'2026-01-01T00:00:00Z',fork:false,stargazers_count:1}
global.fetch=async(input,opts)=>{
 const url=new URL(input.url||input)
 if(url.hostname.endsWith('.supabase.co')){
  assert(url.pathname.endsWith('/cv_profiles'))
  assert.equal(url.searchParams.get('select'),'profile')
  const handle=url.searchParams.get('handle').slice(3)
  return Response.json(Object.hasOwn(fixtures,handle)?[{profile:{person:'Example',github:fixtures[handle],contact:'private-fixture@example.invalid'}}]:[])
 }
 assert.equal(url.hostname,'api.github.com');assert.equal(opts.redirect,'error');assert(!JSON.stringify(opts.headers).includes('Bearer'));assert(!url.href.includes('private-fixture'))
 requested.push(url.href)
 if(url.pathname==='/repos/example-org/project')return Response.json({...repo,full_name:'example-org/project'})
 if(url.pathname==='/users/broken-builder')return new Response('',{status:429})
 if(url.pathname==='/users/example-org')return Response.json({login:'example-org',type:'Organization'})
 if(url.pathname.match(/^\/users\/(example-builder|partial-builder)$/))return Response.json({login:url.pathname.split('/').at(-1),type:'User',public_repos:14})
 if(url.pathname.endsWith('/repos'))return Response.json([repo,{...repo,full_name:'example-builder/fork',fork:true},{...repo,full_name:'example-builder/secret',private:true}])
 if(url.pathname==='/search/commits'){
  assert.match(url.searchParams.get('q'),/^author:(example-builder|partial-builder) author-date:>=\d{4}-\d{2}-\d{2}$/)
  return Response.json({total_count:42,incomplete_results:url.searchParams.get('q').includes('partial-builder')})
 }
 if(url.pathname==='/search/issues')return Response.json({total_count:4,incomplete_results:false})
 throw Error('Unexpected request '+url)
}
async function withClient(credential,fn){
 const server=buildServer(credential),client=new Client({name:'test',version:'1.0.0'})
 const [a,b]=InMemoryTransport.createLinkedPair()
 try{await server.connect(a);await client.connect(b);await fn(client)}finally{await client.close();await server.close()}
}
const evidence=(client,handle)=>client.callTool({name:'get_github_evidence',arguments:{handle}})
await withClient(undefined,async client=>{
 const {tools}=await client.listTools();assert(tools.find(t=>t.name==='get_github_evidence').annotations.readOnlyHint)
 for(const handle of ['empty','unsafe','private','unpublished']){
  const n=requested.length,r=await evidence(client,handle)
  if(handle==='empty'||handle==='unsafe')assert.equal(r.structuredContent.status,'no_link');else assert(r.isError)
  assert.equal(requested.length,n)
 }
 const cv=await client.callTool({name:'get_cv',arguments:{handle:'demo'}});assert.equal(cv.structuredContent.github_evidence_linked,true);assert.equal(cv.structuredContent.github_evidence.public_default_branch_authored_commits.count,42);assert.equal(requested.length,4)
 const d=(await evidence(client,'demo')).structuredContent
 assert.equal(d.status,'available');assert.equal(d.ownership_verified,false);assert.equal(d.public_repository_count,14);assert.equal(d.public_default_branch_authored_commits.count,42);assert.equal(d.public_merged_pull_requests.count,4);assert.deepEqual(d.observed_primary_languages,['Python']);assert.equal(d.recent_owned_nonfork_repositories.length,1);assert.equal(requested.length,4)
 assert(!JSON.stringify(d).includes('private-fixture'));assert(d.notice.includes('not verified'))
 await evidence(client,'demo');assert.equal(requested.length,4)
 const p=(await evidence(client,'project')).structuredContent;assert.equal(p.scope,'linked_repository');assert.equal(p.repository.name,'example-org/project');assert(!('public_default_branch_authored_commits' in p));assert.equal(requested.length,5)
 assert.equal((await evidence(client,'broken')).structuredContent.status,'unavailable')
 const partial=(await evidence(client,'partial')).structuredContent;assert.equal(partial.status,'partial');assert.equal(partial.public_default_branch_authored_commits.count,null)
 assert.equal((await evidence(client,'org')).structuredContent.status,'unsupported_account_type')
 delete fixtures.demo;const n=requested.length;assert((await evidence(client,'demo')).isError);assert.equal(requested.length,n)
})
await withClient('hdb_'+'a'.repeat(64),async client=>{const n=requested.length;assert((await evidence(client,'private')).isError);assert.equal(requested.length,n)})
console.log('GitHub evidence MCP checks passed: provenance, public-only access, no credentials, cache, partial results, repository scope, privacy transitions and invalid links')
