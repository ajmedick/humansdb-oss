// Match regional names year-round. Numeric offsets refer to the search instant.
const normalize=s=>s.trim().toLowerCase().replaceAll('−','-').replaceAll('_',' ').replace(/\s+/g,' ').replace(/ time zone$/,' time')
const groups=[
 ['pacific','pt pst pdt'],['mountain','mt mst mdt'],['central','ct cst cdt'],['eastern','et est edt'],
 ['atlantic','at ast adt'],['newfoundland','nt nst ndt'],['alaska','akt akst akdt'],['hawaii-aleutian','hst hdt hast hadt'],
 ['central european','cet cest'],['eastern european','eet eest'],['western european','wet west'],
 ['united kingdom','uk bst'],['ireland','ist'],['india','ist'],['israel','ist idt'],
 ['china','cst'],['taipei','cst'],['cuba','cst cdt'],['japan','jst'],['korean','kst'],['singapore','sgt'],
 ['australian eastern','aet aest aedt'],['australian central','act acst acdt'],['australian western','awst'],
 ['new zealand','nzst nzdt'],['chatham','chast chadt'],['nepal','npt'],['pakistan','pkt'],['bangladesh','bdt bst'],
 ['hong kong','hkt'],['philippine','pht'],['indochina','ict'],['gulf','gst'],['arabian','ast'],['moscow','msk'],
 ['south africa','sast'],['east africa','eat'],['central africa','cat'],['west africa','wat'],['brasilia','brt brst'],['argentina','art']
]
function canonical(zone){
 try{return new Intl.DateTimeFormat('en-US',{timeZone:zone}).resolvedOptions().timeZone}
 catch{return null}
}
function minutes(s){
 const m=/^(?:utc|gmt)?\s*([+-])(\d{1,2})(?::?(\d\d))?$/.exec(s)
 if(!m||+m[2]>23||+m[3]>=60)return null
 return (m[1]==='-'?-1:1)*(60*Number(m[2])+Number(m[3]||0))
}
export function zoneMatcher(input,now=new Date()){
 if(!input)return ()=>true
 const term=normalize(input)
 const offset=['utc','gmt','z','greenwich mean time','coordinated universal time'].includes(term)?0:minutes(term)
 const exact=canonical(input.trim().replaceAll(' ','_'))
 const cache=new Map()
 function matches(value){
  if(!value||typeof value!=='string')return false
  const raw=normalize(value)
  if(raw===term)return true
  const zone=canonical(value)
  if(exact&&input.includes('/'))return zone===exact
  if(!zone)return false
  const label=(timeZoneName,date=now)=>normalize(new Intl.DateTimeFormat('en-US',{timeZone:zone,timeZoneName})
   .formatToParts(date).find(p=>p.type==='timeZoneName').value)
  if(offset!==null){
   const name=label('shortOffset')
   return (name==='gmt'?0:minutes(name))===offset
  }
  if(zone===exact||raw.split('/').includes(term))return true
  const year=now.getUTCFullYear()
  const names=[label('longGeneric'),...[0,6].map(month=>label('long',new Date(Date.UTC(year,month,15))))]
  if(names.includes(term))return true
  const regions=names.map(n=>n.replace(/ (?:standard|daylight|summer)?\s*time$/,''))
  const words=term.split('/')
  return regions.includes(term)||groups.some(([region,codes])=>regions.includes(region)&&
   (term===region+' time'||words.every(w=>codes.split(' ').includes(w.trim()))))
 }
 return value=>{
  if(!cache.has(value))cache.set(value,matches(value))
  return cache.get(value)
 }
}
