import assert from 'node:assert/strict'
import {publicGithubProof,proofMatches,verifiedGithubEvidence,publicGithubVerification} from '../lib/github-verification.mjs'
import {githubTarget} from '../lib/github-evidence.mjs'
let proof={login:'example-builder',github_id:'123',verified_at:'2026-01-01T00:00:00Z'}
let githubId=123, calls=0
global.fetch=async(input,opts)=>{
 const url=new URL(input.url||input)
 if(url.hostname.endsWith('.supabase.co')){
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
assert(!result.notice.includes('account control, individual authorship'))
githubId=124
assert.equal((await publicGithubVerification('example')).verified,false)
proof={...proof,github_id:'124'}
assert.equal((await verifiedGithubEvidence('example',target)).ownership_verified,false)
proof=null;const n=calls
assert.equal((await publicGithubVerification('example')).verified,false)
assert.equal(calls,n)
assert.equal((await verifiedGithubEvidence('example',target)).ownership_verified,false)
console.log('GitHub ownership evidence checks passed: current ID, revocation, privacy and mismatch')
