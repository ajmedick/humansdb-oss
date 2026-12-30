import assert from 'node:assert/strict'
import {summarize} from '../lib/world.mjs'
const data=summarize([
 {country:'US',location:'Las Vegas',role:'Builder',skills:'sales, marketing',contact:'hidden'},
 {country:'US',location:'Las Vegas, NV',role:'Software Engineer',skills:'Python'},
 {country:'FR',location:'Paris',role:'Recruiter'},
 {country:'US',location:'123 Example Street',skills:'SEO'},
 {}
])
assert.deepEqual(data.counts,{Sales:1,Marketing:2,Engineering:1})
assert.equal(data.total,5)
assert.equal(data.countries,2)
assert.equal(data.mapped,4)
assert.equal(data.places.length,3)
assert.equal(data.places[0].count,2)
assert.equal(data.places[0].coords[0],-115.14)
assert(!JSON.stringify(data).includes('hidden'))
assert.equal(summarize([]).total,0)
console.log('World aggregation tests passed')
const {cityPage}=await import('../lib/world.mjs')
const vegas=data.places[0].id
const page=await cityPage(vegas,{},2,async after=>after?
 [{location:'Las Vegas, NV'},{location:'Las Vegas, NM'},{location:'Las Vegas'}]:
 Array(51).fill({handle:'other',location:'North Las Vegas'}))
assert.equal(page.matches.length,2)
assert.equal(page.cityLabel,'Las Vegas, United States')
assert.deepEqual((await cityPage(vegas,{country:'FR'},2)).matches,[])
const candidates=[{role:'Account executive',skills:['SEO'],location:'Las Vegas'},{role:'Builder',skills:['Python'],location:'Paris'}]
for(const field of ['sales','marketing','engineering']){
 const expected=candidates[field==='engineering'?1:0]
 assert.deepEqual((await cityPage(undefined,{},5,async()=>candidates,'',field)).matches,[expected])
}
assert.deepEqual((await cityPage(vegas,{},5,async()=>candidates,'','engineering')).matches,[])

const {resolvePlace,lookupPlace,locationCatalog}=await import('../lib/locations.mjs')
const ontario=resolvePlace('CA','Ontario')
assert.equal(ontario.id,'region-CA-08')
assert.equal(ontario.kind,'region')
assert.equal(ontario.name,'Ontario')
assert.equal(resolvePlace('CA','ON').id,ontario.id)
assert.equal(resolvePlace('CA','Ontario, Canada').id,ontario.id)
assert.equal(resolvePlace('CA','Toronto, Ontario').kind,'city')
assert.equal(resolvePlace('CA','London, ON').kind,'city')
assert.equal(resolvePlace('CA','').id,'country-CA')
assert.equal(resolvePlace('CA','Unknown location').id,'country-CA')
assert.equal(resolvePlace('','Ontario'),undefined)
assert.equal(resolvePlace('US','California').kind,'region')
assert.equal(resolvePlace('US','Las Vegas, NM').kind,'city')
assert.equal(resolvePlace('AU','New South Wales').kind,'region')
assert.deepEqual(lookupPlace(ontario.id),ontario)
const broadRows=[{handle:'region',location:'Ontario'},{handle:'city',location:'Toronto, Ontario'},{handle:'country',location:''},{handle:'alias',location:'ON'}]
const regionalPage=await cityPage(ontario.id,{},10,async()=>broadRows)
assert.deepEqual(regionalPage.matches.map(x=>x.handle),['region','alias'])
assert.deepEqual((await cityPage('country-CA',{},10,async()=>broadRows)).matches.map(x=>x.handle),['country'])
const world=summarize(broadRows.map(row=>({...row,country:'CA'})))
assert.equal(world.mapped,4)
assert.equal(world.places.find(p=>p.id===ontario.id).count,2)
assert(!JSON.stringify(world).includes('handle'))
const catalog=locationCatalog()
assert(catalog.CA.regions.includes('Ontario'))
assert(catalog.CA.cities.includes('Toronto, Ontario'))
assert(catalog.US.regions.includes('Nevada'))
assert(!JSON.stringify(catalog.CA).includes('coords'))
console.log('Region, country, directory and autocomplete data tests passed')
assert.deepEqual((await cityPage(ontario.id,{},10,async()=>broadRows,'',null,true)).matches.map(x=>x.handle),['region','city','alias'])
assert.equal((await cityPage('country-CA',{},10,async()=>broadRows,'',null,true)).matches.length,4)
const nv=await cityPage('region-US-NV',{},10,async()=>['Las Vegas','Nevada','Las Vegas, NM',''].map(location=>({location})),'',null,true)
assert.deepEqual(nv.matches.map(r=>r.location),['Las Vegas','Nevada'])
const {directoryPlace,withinPlace}=await import('../lib/locations.mjs')
for(const name of ['NV','Nevada','Nevada, US']){
 const state=directoryPlace(name)
 assert(withinPlace(state,'Las Vegas'))
 assert(!withinPlace(state,'Las Vegas, NM'))
 assert(!withinPlace(state,''))
}
assert(withinPlace(directoryPlace('Ontario','CA'),'Toronto'))
assert.equal(directoryPlace('United States').id,'country-US')
assert.equal(directoryPlace('Las Vegas, NV').id,vegas)
assert.equal(directoryPlace('Los Angeles, CA').countryCode,'US')
assert.equal(directoryPlace('Paris, France').countryCode,'FR')
assert.equal(directoryPlace('Nevada, US','CA'),false)
