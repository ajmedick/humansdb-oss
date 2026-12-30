import cities from 'all-the-cities'
import {clean} from './discovery.mjs'
const regions=new Intl.DisplayNames('en',{type:'region'})
const norm=s=>clean(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
const index=new Map()
for(const city of cities){
 const key=city.country+'/'+norm(city.name)
 if(!index.has(key))index.set(key,[])
 index.get(key).push(city)
}
const fields={
 Sales:/\b(sales|selling|account executive|business development|sdr|bdr|salesperson|prospecting)\b/i,
 Marketing:/\b(marketing|marketer|marketers|seo|demand gen(?:eration)?|growth marketer|copywriting|copywriter|sem|cmo)\b/i,
 Engineering:/\b(engineer(?:ing|s)?|developer|programmer|devops|software development|full[ -]?stack|front[ -]?end|back[ -]?end|javascript|typescript|python|react|rust|kubernetes|cto)\b/i
}
function locate(country,location){
 const [city,region]=clean(location).split(',').map(norm)
 const matches=index.get(country+'/'+city)||[]
 const regional=region?matches.filter(c=>norm(c.adminCode)===region):[]
 if(region&&country==='US'&&region.length===2&&!regional.length)return
 const sorted=(regional.length?regional:matches).slice().sort((a,b)=>b.population-a.population)
 if(sorted.length>1&&sorted[0].population<10*sorted[1].population)return
 return sorted[0]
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
  const city=locate(country,p.location)
  if(!city)continue
  if(!places.has(city.cityId))places.set(city.cityId,{id:city.cityId,city:city.name,country:regions.of(country),coords:city.loc.coordinates.map(n=>Number(n.toFixed(2))),count:0})
  places.get(city.cityId).count++
  mapped++
 }
 return {total:profiles.length,countries:countries.size,mapped,counts,places:[...places.values()].sort((a,b)=>b.count-a.count||a.city.localeCompare(b.city))}
}

// Resolve rows with the same rules as the globe, including ambiguous city names.
export async function cityPage(id,filters,limit,page,cursor='',field){
 const matches=[]
 const pattern=field&&fields[Object.keys(fields).find(key=>key.toLowerCase()===field.toLowerCase())]
 let cityLabel,city
 if(id){
  city=cities.find(c=>c.cityId===id)
  if(!city)return {matches,cityLabel:'Unknown city'}
  cityLabel=city.name+', '+regions.of(city.country)
  if(filters.country&&filters.country.toUpperCase()!==city.country)return {matches,cityLabel}
  filters.country=city.country
 }
 while(matches.length<=limit){
  const batch=await page(cursor)
  for(const row of batch){
   if(city&&locate(city.country,row.location)?.cityId!==id)continue
   if(pattern&&!matchesField(row,pattern))continue
   matches.push(row)
  }
  if(batch.length<51)break
  cursor=batch.at(-1).handle
 }
 return {matches,cityLabel}
}
