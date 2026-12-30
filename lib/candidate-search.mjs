import {origin,rows,teamRead} from './discovery.mjs'
import {githubTarget} from './github-evidence.mjs'
import {searchPublic} from './search.mjs'

import {zoneMatcher} from './time-zone.mjs'
const lower=s=>s.trim().toLowerCase()

async function githubLanguages(row){
 if(row.private)return []
 const github=(await rows('cv_profiles?select=github:profile->>github&handle=eq.'+encodeURIComponent(row.handle)))[0]?.github
 const target=githubTarget(github)
 if(!target)return []
 const {owner,repo}=target
 const args=new URLSearchParams({kind:'repos',owner,...(repo?{repo}:{})})
 const response=await fetch(origin+'/api/github?'+args,{signal:AbortSignal.timeout(8500)})
 if(!response.ok)throw Error()
 const data=await response.json()
 return Object.entries(data.languages||{}).filter(([,bytes])=>bytes>0).map(([name])=>name)
}

export async function candidates(query,options,key,languages=[]){
 const {limit}=options,filters={...options.filters}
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
    if(!inZone(row.time_zone))return
    const declared=(row.skills||[]).map(lower)
    const missing=requested.filter(s=>!declared.includes(s))
    if(!missing.length)return row
    try{
     const names=await githubLanguages(row)
     if(missing.every(s=>names.map(lower).includes(s)))return {...row,github_languages:names}
    }catch{incomplete=true}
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
  ...(incomplete?{warning:'Some GitHub language checks failed. Results may be incomplete.'}:{})}
}
