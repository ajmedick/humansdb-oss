import {origin,rows,teamRead} from './discovery.mjs'
import {githubTarget} from './github-evidence.mjs'
import {searchPublic} from './search.mjs'

import {zoneMatcher} from './time-zone.mjs'
const lower=s=>s.trim().toLowerCase()

import {roleEvidence,isDeveloper} from './role-match.mjs'
async function githubData(github){
 const empty={names:[],recent:[]}
 const target=githubTarget(github)
 if(!target)return empty
 const {owner,repo}=target
 const args=new URLSearchParams({kind:'repos',evidence:'1',owner,...(repo?{repo}:{})})
 const response=await fetch(origin+'/api/github?'+args,{signal:AbortSignal.timeout(8500)})
 if(!response.ok)throw Error()
 const data=await response.json()
 return {recent:data.recent_languages||[],names:Object.entries(data.languages||{}).filter(([,bytes])=>bytes>0).map(([name])=>name)}
}

export async function candidates(query,options,key,languages=[],mcp=false){
 const {limit}=options,filters={...options.filters}
 const role=mcp&&filters.role
 if(role)delete filters.role
 let matchesPlace
 if(filters.location){
  const {directoryPlace,withinPlace}=await import('./locations.mjs')
  const place=directoryPlace(filters.location,filters.country)
  if(place===false)return {count:0,results:[],next_after:null}
  if(place){
   delete filters.location
   filters.country=place.countryCode
   matchesPlace=row=>row.country?.toUpperCase()===place.countryCode&&withinPlace(place,row.location)
  }
 }
 const inZone=zoneMatcher(filters.time_zone)
 delete filters.time_zone
 const requested=[...new Set([...(filters.skills||[]),...languages].map(lower))]
 delete filters.skills
 let cityLabel,after=options.after,incomplete=false,more=false
 const results=[]
 // Filter authorized rows in handle order before computing the page cursor.
 for(let page=0;page<4;page++){
  const batch={filters,after,limit:25}
  const page=key?null:await searchPublic(query,batch)
  if(page?.cityLabel)cityLabel=page.cityLabel
  const list=key?await teamRead(key,null,batch):page.results
  for(let i=0;i<list.length;i+=5){
   const checked=await Promise.all(list.slice(i,i+5).map(async row=>{
    if(!inZone(row.time_zone)||(matchesPlace&&!matchesPlace(row)))return
    const declared=(row.skills||[]).map(lower)
    const missing=requested.filter(s=>!declared.includes(s))
    let evidence=role&&roleEvidence(role,row)
    let details
    if((role&&!evidence)||missing.length){
     try{
      details=row.private?(await teamRead(key,row.handle))?.profile:
       (await rows('cv_profiles?select=jobs:profile->jobs,github:profile->>github&handle=eq.'+encodeURIComponent(row.handle)))[0]
     }catch{incomplete=true;return}
     if(!details)return
     if(role&&!evidence)evidence=roleEvidence(role,row,details.jobs)
    }
    if(role&&!evidence&&!isDeveloper(role))return
    if(missing.length||(role&&!evidence)){
     if(row.private)return
     try{
      const {names,recent}=await githubData(details.github)
      if(!missing.every(s=>names.map(lower).includes(s)))return
      if(missing.length)row={...row,github_languages:names}
      if(role&&!evidence)evidence=roleEvidence(role,row,details.jobs,recent)
     }catch{incomplete=true;return}
    }
    if(role&&!evidence)return
    return role?{...row,role_match:evidence}:row
   }))
   results.push(...checked.filter(Boolean))
   if(results.length>limit)break
  }
  after=list.at(-1)?.handle
  more=list.length===25
  if(!more||results.length>limit)break
 }
 const matches=results.slice(0,limit).map(row=>({...row,url:origin+'/'+row.handle}))
 return {...(cityLabel?{cityLabel}:{}),count:matches.length,results:matches,next_after:results.length>limit?matches.at(-1).handle:more?after:null,
  ...(incomplete?{warning:'Some CV or GitHub checks failed. Results may be incomplete.'}:{})}
}
