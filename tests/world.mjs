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
assert.equal(data.mapped,3)
assert.equal(data.places.length,2)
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
