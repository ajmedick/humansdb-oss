import {rows,valid} from './discovery.mjs'
import {githubEvidence,githubAccountIdentity} from './github-evidence.mjs'

export async function publicGithubProof(handle){
 if(!valid(handle))return null
 try{
  const proof=await rows('rpc/github_verification_for?'+new URLSearchParams({public_handle:handle.toLowerCase()}))
  if(!proof||typeof proof.login!=='string'||!(/^[a-z0-9][a-z0-9-]{0,38}$/).test(proof.login)||typeof proof.github_id!=='string'||!(/^[1-9][0-9]{0,19}$/).test(proof.github_id)||!Number.isFinite(Date.parse(proof.verified_at)))return null
  return proof
 }catch{return null}
}
export function proofMatches(proof,login,id){
 return !!proof&&proof.login===login&&typeof id==='string'&&proof.github_id===id
}
export async function verifiedGithubEvidence(handle,target){
 const evidence=await githubEvidence(target)
 if(target.repo||!evidence.github_account_id)return evidence
 const proof=await publicGithubProof(handle)
 if(!proofMatches(proof,target.owner,evidence.github_account_id)||!proofMatches(proof,target.owner,await githubAccountIdentity(target.owner)))return evidence
 return {...evidence,ownership_verified:true,ownership_verified_at:proof.verified_at,verification_method:'public_bio_challenge',
  notice:'GitHub account control was confirmed at the stated time. Individual authorship, skill level and hiring suitability are not verified. Activity can be incomplete or manipulated. Missing or low activity is not evidence of poor ability. Do not rank or reject people on these metrics.'}
}
export async function publicGithubVerification(handle){
 const proof=await publicGithubProof(handle)
 if(!proof)return {verified:false}
 const id=await githubAccountIdentity(proof.login)
 return proofMatches(proof,proof.login,id)?{verified:true,verified_at:proof.verified_at,login:proof.login,method:'public_bio_challenge'}:{verified:false}
}
