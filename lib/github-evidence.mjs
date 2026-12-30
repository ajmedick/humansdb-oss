// Public evidence, not identity, authorship or hiring suitability verification.
// Only the explicitly published GitHub link is used; no profile data or credentials leave humansDB.
const login=/^[a-z0-9][a-z0-9-]{0,38}$/i
const repoName=/^[a-z0-9_.-]{1,100}$/i
export function githubTarget(value){
 if(typeof value!=='string'||value.length>180)return null
 const match=/^https:\/\/github\.com\/([a-z0-9][a-z0-9-]{0,38})(?:\/([a-z0-9_.-]{1,100}))?\/?$/i.exec(value.trim())
 if(!match||['.','..'].includes(match[2]))return null
 const [,owner,repo]=match
 return {owner:owner.toLowerCase(),...(repo?{repo:repo.toLowerCase()}:{}),url:'https://github.com/'+owner+(repo?'/'+repo:'')}
}
const notice='Self-reported GitHub link; account control, individual authorship, skill level and hiring suitability are not verified. Activity can be incomplete or manipulated. Missing or low activity is not evidence of poor ability. Do not rank or reject people on these metrics.'
const cache=new Map(),ttl=15*60*1000
const safeCount=n=>Number.isSafeInteger(n)&&n>=0?n:null
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(v)?v:null
async function api(path,params){
 const url=new URL('https://api.github.com/'+path)
 if(params)url.search=new URLSearchParams(params).toString()
 try{
  const response=await fetch(url,{signal:AbortSignal.timeout(4500),redirect:'error',headers:{'User-Agent':'humansDB-public-evidence',Accept:'application/vnd.github+json'}})
  if(!response.ok)return null
  return await response.json()
 }catch{return null}
}
function accountId(user){return Number.isSafeInteger(user?.id)&&user.id>0?String(user.id):null}
export async function githubAccountIdentity(owner){
 if(typeof owner!=='string'||!login.test(owner))return null
 const user=await api('users/'+owner.toLowerCase())
 return user?.type==='User'&&typeof user.login==='string'&&user.login.toLowerCase()===owner.toLowerCase()?accountId(user):null
}
function repoEvidence(r){
 if(!r||typeof r.full_name!=='string'||r.private!==false)return null
 const [owner,repo,...rest]=r.full_name.split('/')
 if(rest.length||!repo||!login.test(owner)||!repoName.test(repo)||['.','..'].includes(repo))return null
 return {name:r.full_name,url:'https://github.com/'+r.full_name,primary_language:typeof r.language==='string'?r.language.slice(0,80):null,last_push:date(r.pushed_at),fork:r.fork===true,stars:safeCount(r.stargazers_count)}
}
async function searchCount(kind,q){
 const data=await api('search/'+kind,{q,per_page:'1'})
 return {count:data?.incomplete_results===false?safeCount(data.total_count):null,source_url:'https://github.com/search?'+new URLSearchParams({q,type:kind==='issues'?'pullrequests':'commits'})}
}
async function fetchEvidence(target){
 const now=new Date(), since=new Date(now.getTime()-365*86400000).toISOString().slice(0,10)
 const base={source:'GitHub public API',linked_url:target.url,ownership_verified:false,checked_at:now.toISOString(),notice}
 if(target.repo){
  const r=repoEvidence(await api('repos/'+target.owner+'/'+target.repo))
  return {...base,scope:'linked_repository',status:r?'available':'unavailable',repository:r,notice:notice+' Repository metadata is about the project, not the candidate.'}
 }
 const user=await api('users/'+target.owner)
 if(!user||typeof user.login!=='string'||user.login.toLowerCase()!==target.owner)return {...base,scope:'linked_account',status:'unavailable'}
 if(user.type!=='User')return {...base,scope:'linked_account',status:'unsupported_account_type',notice:notice+' This is not an individual GitHub user account.'}
 const [list,commits,prs]=await Promise.all([
  api('users/'+target.owner+'/repos',{type:'owner',sort:'pushed',direction:'desc',per_page:'20'}),
  searchCount('commits','author:'+target.owner+' author-date:>='+since),
  searchCount('issues','is:pr is:merged author:'+target.owner+' merged:>='+since)
 ])
 const repositories=Array.isArray(list)?list.map(repoEvidence).filter(r=>r&&!r.fork).slice(0,10):null
 const publicRepos=safeCount(user.public_repos)
 return {...base,scope:'linked_account',status:repositories===null||commits.count===null||prs.count===null||publicRepos===null?'partial':'available',
  account_url:'https://github.com/'+target.owner,github_account_id:accountId(user),public_repository_count:publicRepos,
  activity_since:since,public_default_branch_authored_commits:commits,public_merged_pull_requests:prs,
  recent_owned_nonfork_repositories:repositories,repository_sample_limit:10,
  observed_primary_languages:repositories===null?null:[...new Set(repositories.map(r=>r.primary_language).filter(Boolean))].sort(),
  activity_note:'Search counts cover indexed public results since the stated UTC date; commits are default-branch only. Null means unavailable or incomplete, not zero. Language labels describe the sampled repositories, not proficiency or individual code ownership.'}
}
export async function githubEvidence(target){
 const key=target.owner+'/'+(target.repo||''), old=cache.get(key)
 if(old&&old.expires>Date.now())return old.value
 const value=await fetchEvidence(target)
 // Bounded process-local cache; do not cache profile data. Always re-check publication before calling this helper.
 if(cache.size>=128)cache.delete(cache.keys().next().value)
 cache.set(key,{expires:Date.now()+(value.status==='available'?ttl:60_000),value})
 return value
}
