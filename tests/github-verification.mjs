import assert from 'node:assert/strict'
import {publicGithubProof,proofMatches,verifiedGithubEvidence,publicGithubVerification} from '../lib/github-verification.mjs'
import {githubTarget} from '../lib/github-evidence.mjs'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {InMemoryTransport} from '@modelcontextprotocol/sdk/inMemory.js'
import {buildServer} from '../api/mcp.mjs'
import handler from '../api/github-verification.mjs'
let proof={login:'example-builder',github_id:'123',verified_at:'2026-01-01T00:00:00Z'}
let githubId=123, calls=0, published=true
global.fetch=async(input,opts)=>{
 const url=new URL(input.url||input)
 if(url.hostname.endsWith('.supabase.co')){
  if(url.pathname.endsWith('/cv_profiles')){
   assert.equal(url.searchParams.get('handle'),'eq.example')
   return Response.json(published?[{profile:{person:'Example',github:'https://github.com/example-builder'}}]:[])
  }
  assert(url.pathname.endsWith('/rpc/github_verification_for'))
  assert.equal(url.searchParams.get('public_handle'),'example')
  return Response.json(proof)
 }
 assert.equal(url.hostname,'api.github.com');assert(!JSON.stringify(opts.headers).includes('Bearer'));calls++
 if(url.pathname==='/users/example-builder')return Response.json({login:'example-builder',type:'User',id:githubId,public_repos:0})
 if(url.pathname.endsWith('/repos'))return Response.json([])
 if(url.pathname.startsWith('/search/'))return Response.json({total_count:0,incomplete_results:false})
 throw Error('Unexpected request')
}
assert(proofMatches(proof,'example-builder','123'))
assert(!proofMatches(proof,'other','123'))
assert(!proofMatches(proof,'example-builder','124'))
assert(!proofMatches(proof,'example-builder',123))
assert(await publicGithubProof('example'))
assert.equal((await publicGithubVerification('example')).verified,true)
const target=githubTarget('https://github.com/example-builder')
const result=await verifiedGithubEvidence('example',target)
assert.equal(result.ownership_verified,true)
assert.equal(result.ownership_verified_at,proof.verified_at)
assert(result.notice.includes('authorship, skill level and hiring suitability are not verified'))
githubId=124
assert.equal((await publicGithubVerification('example')).verified,false)
proof={...proof,github_id:'124'}
assert.equal((await verifiedGithubEvidence('example',target)).ownership_verified,false)
proof=null;const n=calls
assert.equal((await publicGithubVerification('example')).verified,false)
assert.equal(calls,n)
assert.equal((await verifiedGithubEvidence('example',target)).ownership_verified,false)
// Exercise both MCP tool responses and the status endpoint without a listening socket.
githubId=123
proof={login:'example-builder',github_id:'123',verified_at:'2026-01-01T00:00:00Z'}
const server=buildServer(),client=new Client({name:'verification-test',version:'1.0.0'})
const [a,b]=InMemoryTransport.createLinkedPair()
const call=name=>client.callTool({name,arguments:{handle:'example'}})
async function status(method='GET',handle='example'){
 const result={status:200,headers:{}}
 const res={setHeader(k,v){result.headers[k]=v},status(n){result.status=n;return this},json(body){result.body=body;return this}}
 await handler({method,query:{handle}},res)
 return result
}
try{
 await server.connect(a);await client.connect(b)
 assert.equal((await call('get_github_evidence')).structuredContent.ownership_verified,true)
 assert.equal((await call('get_cv')).structuredContent.github_evidence.ownership_verified,true)
 const visible=await status();assert.equal(visible.body.verified,true)
 assert.equal(visible.headers['Cache-Control'],'private, no-store')
 assert.equal((await status('POST')).status,405)
 assert.equal((await status('GET','bad/path')).status,400)
 proof=null
 assert.equal((await call('get_github_evidence')).structuredContent.ownership_verified,false)
 assert.equal((await status()).body.verified,false)
 published=false;const count=calls
 assert((await call('get_github_evidence')).isError)
 assert((await call('get_cv')).isError)
 assert.equal(calls,count)
}finally{await client.close();await server.close()}
console.log('GitHub ownership evidence checks passed: current ID, revocation, privacy, mismatch, MCP and public endpoint')
