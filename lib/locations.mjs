// GeoNames admin1 identifiers used by all-the-cities. Named region coverage
// is deliberately explicit; other locations can still resolve at country level.
import cities from 'all-the-cities'
const regionNames=new Intl.DisplayNames('en',{type:'region'})
export const norm=s=>(typeof s==='string'?s:'').trim().normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/\s+/g,' ')
const definitions={
 CA:'01:Alberta:AB|02:British Columbia:BC|03:Manitoba:MB|04:New Brunswick:NB|05:Newfoundland and Labrador:NL,Newfoundland|07:Nova Scotia:NS|08:Ontario:ON|09:Prince Edward Island:PE,PEI|10:Quebec:QC,PQ|11:Saskatchewan:SK|12:Yukon:YT|13:Northwest Territories:NT,NWT|14:Nunavut:NU',
 US:'AL:Alabama|AK:Alaska|AZ:Arizona|AR:Arkansas|CA:California|CO:Colorado|CT:Connecticut|DE:Delaware|DC:District of Columbia:Washington DC|FL:Florida|GA:Georgia|HI:Hawaii|ID:Idaho|IL:Illinois|IN:Indiana|IA:Iowa|KS:Kansas|KY:Kentucky|LA:Louisiana|ME:Maine|MD:Maryland|MA:Massachusetts|MI:Michigan|MN:Minnesota|MS:Mississippi|MO:Missouri|MT:Montana|NE:Nebraska|NV:Nevada|NH:New Hampshire|NJ:New Jersey|NM:New Mexico|NY:New York|NC:North Carolina|ND:North Dakota|OH:Ohio|OK:Oklahoma|OR:Oregon|PA:Pennsylvania|RI:Rhode Island|SC:South Carolina|SD:South Dakota|TN:Tennessee|TX:Texas|UT:Utah|VT:Vermont|VA:Virginia|WA:Washington|WV:West Virginia|WI:Wisconsin|WY:Wyoming',
 AU:'01:Australian Capital Territory:ACT|02:New South Wales:NSW|03:Northern Territory:NT|04:Queensland:QLD|05:South Australia:SA|06:Tasmania:TAS|07:Victoria:VIC|08:Western Australia:WA',
 GB:'ENG:England|NIR:Northern Ireland|SCT:Scotland|WLS:Wales',
 FR:'11:Île-de-France|24:Centre-Val de Loire|27:Bourgogne-Franche-Comté|28:Normandie:Normandy|32:Hauts-de-France|44:Grand Est|52:Pays de la Loire|53:Bretagne:Brittany|75:Nouvelle-Aquitaine|76:Occitanie|84:Auvergne-Rhône-Alpes|93:Provence-Alpes-Côte d’Azur:PACA|94:Corse:Corsica'
}
const regional=new Map(),aliases=new Map(),byCountry=new Map(),byName=new Map(),byId=new Map(),byRegion=new Map()
for(const [country,entries] of Object.entries(definitions)){
 for(const entry of entries.split('|')){
  const [code,name,extra='']=entry.split(':')
  const key=country+'/'+code
  const region={code,name,country,key}
  regional.set(key,region)
  for(const alias of [code,name,...extra.split(',')].filter(Boolean))aliases.set(country+'/'+norm(alias),region)
 }
}
for(const city of cities){
 const code=city.country
 if(!byCountry.has(code))byCountry.set(code,[])
 byCountry.get(code).push(city)
 const key=code+'/'+norm(city.name)
 if(!byName.has(key))byName.set(key,[])
 byName.get(key).push(city)
 const region=code+'/'+city.adminCode
 if(!byRegion.has(region))byRegion.set(region,[])
 byRegion.get(region).push(city)
 byId.set(city.cityId,city)
}
// Place the marker at an approximate spherical mean of gazetteer points,
// never at an individual's exact position. Handles the antimeridian.
function center(points){
 let x=0,y=0,z=0
 for(const point of points){
  const [lon,lat]=point.loc.coordinates.map(n=>n*Math.PI/180)
  x+=Math.cos(lat)*Math.cos(lon);y+=Math.cos(lat)*Math.sin(lon);z+=Math.sin(lat)
 }
 return [Math.atan2(y,x),Math.atan2(z,Math.hypot(x,y))].map(n=>Number((n*180/Math.PI).toFixed(2)))
}
const broad=new Map()
function broadPlace(country,region){
 const id=region?'region-'+country+'-'+region.code:'country-'+country
 if(broad.has(id))return broad.get(id)
 const points=(region?byRegion.get(region.key):byCountry.get(country))||[]
 if(!points.length)return
 const countryName=regionNames.of(country)
 const place={id,kind:region?'region':'country',name:region?.name||countryName,country:countryName,countryCode:country,coords:center(points)}
 broad.set(id,place);return place
}
function cityPlace(city){
 return {id:city.cityId,kind:'city',name:city.name,city:city.name,country:regionNames.of(city.country),countryCode:city.country,coords:city.loc.coordinates.map(n=>Number(n.toFixed(2)))}
}
function countryName(country){try{return regionNames.of(country)}catch{return ''}}
export function resolvePlace(country,location){
 country=typeof country==='string'?country.trim().toUpperCase():''
 if(!byCountry.has(country))return
 const parts=typeof location==='string'?location.split(',').map(norm).filter(Boolean):[]
 const countryAlias=[norm(countryName(country)),norm(country)]
 if(parts.length>1&&countryAlias.includes(parts.at(-1)))parts.pop()
 const [name,qualifier]=parts
 if(!name||countryAlias.includes(name)&&!qualifier)return broadPlace(country)
 // A province/state explicitly entered on its own is never a city guess.
 const region=aliases.get(country+'/'+name)
 if(!qualifier&&region)return broadPlace(country,region)||broadPlace(country)
 let matches=byName.get(country+'/'+name)||[]
 if(qualifier){
  const r=aliases.get(country+'/'+qualifier)
  if(r)matches=matches.filter(c=>c.adminCode===r.code)
  else if(qualifier.length<=3)matches=matches.filter(c=>norm(c.adminCode)===qualifier)
  // Unknown free-text qualifier cannot safely disambiguate duplicate cities.
  else if(matches.length>1)return broadPlace(country)
 }
 const sorted=matches.slice().sort((a,b)=>b.population-a.population)
 if(!sorted.length||sorted.length>1&&sorted[0].population<10*sorted[1].population)return broadPlace(country)
 return cityPlace(sorted[0])
}
export function lookupPlace(id){
 if(typeof id==='number'||/^\d+$/.test(String(id))){
  const city=byId.get(Number(id));return city&&cityPlace(city)
 }
 const match=/^(country|region)-([A-Z]{2})(?:-([A-Z0-9]{1,3}))?$/.exec(String(id))
 if(!match)return
 const [,kind,country,code]=match
 if(kind==='country'&&!code)return broadPlace(country)
 if(kind==='region'&&code){const region=regional.get(country+'/'+code);if(region)return broadPlace(country,region)}
}
export function placeLabel(p){
 return p.kind==='country'?p.name+' (country)':p.name+', '+p.country+(p.kind==='region'?' (region)':'')
}
// A single static public catalog. No draft locations or queries are sent
// over the network; filtering happens on the user's device.
export function locationCatalog(){
 const catalog={}
 for(const [country,items] of byCountry){
  const regions=[...regional.values()].filter(r=>r.country===country).map(r=>[r.name,'region'])
  const names=new Set()
  const options=[]
  for(const c of items.slice().sort((a,b)=>b.population-a.population)){
   const r=regional.get(country+'/'+c.adminCode)
   const name=c.name+(r?', '+r.name:'')
   if(name.length>80||names.has(name))continue
   names.add(name);options.push(name)
  }
  catalog[country]={regions:regions.map(r=>r[0]),cities:options}
 }
 return catalog
}

// Broad directory filters include more specific public locations, never the reverse.
export function withinPlace(place,location){
 if(place.kind==='country')return true
 const actual=resolvePlace(place.countryCode,location)
 if(actual?.id===place.id)return true
 return place.kind==='region'&&actual?.kind==='city'&&
  place.id==='region-'+place.countryCode+'-'+byId.get(actual.id)?.adminCode
}
export function directoryCatalog(){
 const result=[]
 for(const country of byCountry.keys())result.push([countryName(country),'country-'+country,country])
 for(const r of regional.values()){
  if(byRegion.has(r.key))result.push([r.name+', '+countryName(r.country),'region-'+r.country+'-'+r.code,r.code])
 }
 const seen=new Set()
 for(const city of [...byId.values()].sort((a,b)=>b.population-a.population)){
  const region=regional.get(city.country+'/'+city.adminCode)
  const label=[city.name,region?.name,countryName(city.country)].filter(Boolean).join(', ')
  if(!seen.has(label))result.push([label,city.cityId])
  seen.add(label)
 }
 return result
}

// Resolve MCP place names before SQL applies its literal location filter.
const countries=new Map([['usa','US'],['uk','GB']])
for(const code of byCountry.keys()){
 countries.set(norm(countryName(code)),code)
 countries.set(norm(code),code)
}
export function directoryPlace(value,country){
 const parts=value.split(',').map(norm).filter(Boolean)
 const last=countries.get(parts.at(-1))
 const state=parts.length===2&&aliases.get((country?.toUpperCase()||'US')+'/'+parts[1])
 const local=state&&byName.get(state.country+'/'+parts[0])?.some(c=>c.adminCode===state.code)
 const suffix=parts.length>1&&last&&!local?last:null
 if(suffix)parts.pop()
 const code=country?.toUpperCase()||suffix
 if(country&&suffix&&suffix!==code)return false
 const [name]=parts
 if(parts.length===1){
  const region=code?aliases.get(code+'/'+name):aliases.get('US/'+name)||
   [...regional.values()].find(r=>norm(r.name)===name)
  if(region)return broadPlace(region.country,region)
  const nation=countries.get(name)
  if(nation&&(!code||code===nation))return broadPlace(nation)
 }
 const scope=code||state?.country
 if(scope){
  const place=resolvePlace(scope,parts.join(','))
  if(place?.kind==='city')return place
  if(suffix)return false
 }
}
