import {clean} from './discovery.mjs'
import {resolvePlace,lookupPlace,placeLabel,withinPlace} from './locations.mjs'
const fields={
 Sales:/\b(sales|selling|account executive|business development|sdr|bdr|salesperson|prospecting)\b/i,
 Marketing:/\b(marketing|marketer|marketers|seo|demand gen(?:eration)?|growth marketer|copywriting|copywriter|sem|cmo)\b/i,
 Engineering:/\b(engineer(?:ing|s)?|developer|programmer|devops|software development|full[ -]?stack|front[ -]?end|back[ -]?end|javascript|typescript|python|react|rust|kubernetes|cto)\b/i
}
function matchesField(profile,pattern){
 const skills=Array.isArray(profile.skills)?profile.skills.join(', '):profile.skills
 return pattern.test(clean(profile.role)+' '+clean(skills))
}
export function summarize(profiles){
 const places=new Map(),countries=new Set(),counts={Sales:0,Marketing:0,Engineering:0}
 let mapped=0
 for(const p of profiles){
  for(const [label,pattern] of Object.entries(fields))if(matchesField(p,pattern))counts[label]++
  const country=clean(p.country).toUpperCase()
  if(!/^[A-Z]{2}$/.test(country))continue
  countries.add(country)
  const place=resolvePlace(country,p.location)
  if(!place)continue
  if(!places.has(place.id))places.set(place.id,{...place,count:0})
  places.get(place.id).count++
  mapped++
 }
 return {total:profiles.length,countries:countries.size,mapped,counts,places:[...places.values()].sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name))}
}

// Resolve rows with the same rules as the globe, including ambiguous city names.
export async function cityPage(id,filters,limit,page,cursor='',field,within=false){
 const matches=[]
 const pattern=field&&fields[Object.keys(fields).find(key=>key.toLowerCase()===field.toLowerCase())]
 let cityLabel,place
 if(id){
  place=lookupPlace(id)
  if(!place)return {matches,cityLabel:'Unknown location'}
  cityLabel=placeLabel(place)
  if(filters.country&&filters.country.toUpperCase()!==place.countryCode)return {matches,cityLabel}
  filters.country=place.countryCode
 }
 while(matches.length<=limit){
  const batch=await page(cursor)
  for(const row of batch){
   if(place&&(within?!withinPlace(place,row.location):resolvePlace(place.countryCode,row.location)?.id!==place.id))continue
   if(pattern&&!matchesField(row,pattern))continue
   matches.push(row)
  }
  if(batch.length<51)break
  cursor=batch.at(-1).handle
 }
 return {matches,cityLabel}
}
