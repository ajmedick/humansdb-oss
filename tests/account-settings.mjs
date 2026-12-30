import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const js=readFileSync(new URL('../publish.js',import.meta.url),'utf8')
for(const fail of [true,false]){
 const nodes=new Map(),removed=[],calls=[]
 const el=tag=>({tag,children:[],classList:{toggle(){}},focus(){},showModal(){this.open=true},close(){this.open=false},
  append(...children){this.children.push(...children)},replaceChildren(){this.children=[]},
  querySelector(tag){for(const child of this.children){if(child.tag===tag)return child;const found=child.querySelector(tag);if(found)return found}}
 })
 const $=id=>{if(!nodes.has(id))nodes.set(id,el(id));return nodes.get(id)}
 const storage={removeItem:k=>removed.push(k),setItem(){},getItem:()=>null}
 const dbClient={
  auth:{getSession:async()=>({data:{session:{user:{id:'fixture',email:'test@example.invalid'}}}}),onAuthStateChange(){},signOut:async()=>calls.push('signout')},
  from:table=>({select(){return this},eq(){return this},maybeSingle:async()=>({data:table==='cv_handles'?{handle:'sample'}:null})}),
  rpc:async(name,params)=>{calls.push([name,params.expected_account,params.confirmation]);return {data:!fail,error:fail}}
 }
 const location={search:'',replace:path=>calls.push(path)}
 vm.runInNewContext(js,{$,el,dbClient,location,URLSearchParams,handle:'',key:'draft/account/fixture',drafts:storage,sessionStorage:storage})
 await $('#settings').onclick()
 $('#body').children.find(e=>e.textContent==='Privacy').onclick()
 const choices=$('#body').children
 assert.deepEqual(choices.map(c=>c.children[0].value),['public','private'])
 assert(choices.every(c=>!c.children[0].disabled))
 assert.match(choices[0].children[1].children[1].textContent,/automatically.*MCP/)
 assert.match(choices[1].children[1].children[1].textContent,/stays out of MCP/)
 assert($('#advance').disabled)
 choices[0].children[0].onchange()
 assert(!$('#advance').disabled)
 $('#previous').onclick()
 const choose=()=>$('#body').children.find(e=>e.textContent==='Delete account').onclick()
 choose()
 assert($('#advance').disabled)
 $('#previous').onclick()
 assert.equal(calls.length,0)
 choose()
 const input=$('#body').querySelector('input')
 input.value='delete';input.oninput();assert($('#advance').disabled)
 input.value='DELETE';input.oninput();assert(!$('#advance').disabled)
 await $('#steps').onsubmit({preventDefault(){}})
 assert.deepEqual(calls[0],['delete_my_account','fixture','DELETE'])
 if(fail){
  assert.equal(removed.length,0)
  assert.equal(calls.length,1)
  assert($('#advance').disabled)
 }else{
  assert(removed.includes('draft/account/fixture'))
  assert(removed.includes('draft/account/fixture/backup'))
  assert.deepEqual(calls.slice(1),['signout','/'])
 }
}
console.log('Settings confirmation, cancel, failure and cleanup passed')
