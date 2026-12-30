const $=selector=>document.querySelector(selector)
const input=$('input'),list=$('#list'),statusLine=$('[role=status]'),action=$('#action'),clearButton=$('#clear')
const el=(type,cls,text)=>{
 const node=document.createElement(type)
 node.className=cls
 node.textContent=text
 return node
}
const timezone=$('#timezone'),languages=$('#languages')
const initial=new URLSearchParams(location.search)
for(const box of [timezone,languages]){
 box.value=(initial.get(box.id)||'').slice(0,box.maxLength)
 box.oninput=()=>search(400)
 box.onkeydown=e=>{if(e.key==='Enter')search()}
}
for(const value of ['Pacific Time','Mountain Time','Central Time','Eastern Time',...(Intl.supportedValuesOf?.('timeZone')||[])]){
 const option=document.createElement('option')
 option.value=value
 $('#zones').append(option)
}
function cv(row){
 const name=row.person||row.handle
 const link=el('a','cv','')
 link.href='/'+encodeURIComponent(row.handle)
 const initials=el('span','initials',name.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase())
 initials.setAttribute('aria-hidden','true')
 const details=el('span','details','')
 details.append(el('strong','',name),el('span','role',row.role||''))
 const skills=(row.skills||[]).slice(0,3)
 if(skills.length)details.append(el('span','skills',skills.join(' · ')))
 if(row.github_languages?.length){
  const wanted=languages.value.toLowerCase().split(',').map(s=>s.trim())
  const matched=row.github_languages.filter(v=>wanted.includes(v.toLowerCase()))
  if(matched.length)details.append(el('span','skills','GitHub · '+matched.join(' · ')))
 }
 const location=[row.location,row.country].filter(Boolean).join(', ')
 const meta=el('span','meta',[location,timezone.value.trim()?row.time_zone:'',row.work_setting].filter(Boolean).join('\n'))
 const arrow=el('span','arrow','→')
 arrow.setAttribute('aria-hidden','true')
 link.append(initials,details,meta,arrow)
 return link
}
const fieldButtons=[...document.querySelectorAll('#fields button')]
const initialField=new URLSearchParams(location.search).get('field')?.toLowerCase()
let field=fieldButtons.find(button=>button.value===initialField)?.value||''
function showField(){
 for(const button of fieldButtons)button.setAttribute('aria-pressed',String(button.value===field))
}
for(const button of fieldButtons){
 button.onclick=()=>{
  field=field===button.value?'':button.value
  showField()
  search()
 }
}
showField()
const cityButton=$('#city')
let city=new URLSearchParams(location.search).get('city')||'',place=new URLSearchParams(location.search).get('place')||''
cityButton.hidden=!(city||place)
cityButton.textContent='Location filter ×'
let within=initial.get('within')==='1'
const where=$('#where'),places=$('#places')
const norm=s=>s.trim().normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
let catalog,pending
function chooseLocation(){
 if(!catalog)return
 const q=norm(where.value)
 places.replaceChildren()
 if(!q)return
 const exact=[],prefix=[]
 for(const entry of catalog){
  const [label,id,code,normalized]=entry
  if(code?.toLowerCase()!==q&&!normalized.startsWith(q))continue
  const name=normalized.split(',')[0]
  if(normalized===q){applyLocation(entry);return}
  if(name===q||code?.toLowerCase()===q)exact.push(entry)
  else if(prefix.length<12)prefix.push(entry)
 }
 const matches=[...exact,...prefix].slice(0,12)
 for(const [label] of matches){
  const option=document.createElement('option')
  option.value=label
  places.append(option)
 }
 if(exact.length===1||(exact.length&&typeof exact[0][1]==='string'&&norm(exact[0][0].split(',')[0])===q))applyLocation(exact[0])
 else statusLine.textContent=matches.length?'Choose a location from the suggestions.':'No location found. Try a nearby city or country.'
}
function applyLocation([label,id]){
 city=typeof id==='number'?String(id):''
 place=city?'':id
 within=!!place
 cityButton.hidden=true
 search(200)
}
async function suggest(){
 if(!catalog){
  pending??=fetch('/places.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>data.map(([label,id,code])=>[label,id,code,norm(label)]))
  try{catalog=await pending}catch{pending=null;statusLine.textContent='Couldn’t load locations. Try again.';return}
 }
 if(where.value)chooseLocation()
}
where.onfocus=()=>{if(!catalog)suggest()}
where.onkeydown=e=>{
 if(e.key==='Enter'&&places.firstChild&&!city&&!place){
  e.preventDefault()
  where.value=places.firstChild.value
  chooseLocation()
 }
}
where.oninput=()=>{
 city=place='';within=false;cityButton.hidden=true
 if(!where.value.trim()){places.replaceChildren();search();return}
 const params=new URLSearchParams(location.search)
 for(const key of ['city','place','within'])params.delete(key)
 history.replaceState(null,'',location.pathname+(params.size?'?'+params:''))
 clearTimeout(timer);request?.abort();list.replaceChildren();action.hidden=true
 statusLine.textContent='Looking up locations…'
 suggest()
}
cityButton.onclick=()=>{where.value='';where.oninput();where.focus()}
let timer,request
async function load(url){
 const current=request=new AbortController()
 action.hidden=true
 statusLine.textContent='Loading public CVs…'
 try{
  const response=await fetch(url,{signal:current.signal})
  if(!response.ok)throw Error()
  const {results,next,cityLabel,warning}=await response.json()
  if(current.signal.aborted)return
  if(!where.value&&(city||place)&&cityLabel)cityButton.textContent=cityLabel+' ×'
  const start=list.childElementCount
  list.append(...results.map(cv))
  const count=list.childElementCount
  statusLine.textContent=count?count+(next?'+':'')+' public CV'+(count===1?'':'s'):next?'More profiles to check.':timezone.value.trim()||languages.value.trim()?'No matches. Try fewer filters.':input.value.trim()?'No matches. Try fewer words.':field?'No public CVs match this filter.':(city||place)?'No public CVs in this location.':'No public CVs yet.'
  if(warning)statusLine.textContent+=' '+warning
  if(start&&results.length)list.children[start].focus()
  if(next){
   action.textContent='Show more'
   action.onclick=()=>load('/api/search'+new URL(next).search)
   action.hidden=false
  }
 }catch{
  if(current.signal.aborted)return
  statusLine.textContent='Couldn’t load public CVs.'
  action.textContent='Try again'
  action.onclick=()=>load(url)
  action.hidden=false
 }
}
function search(delay=0){
 clearTimeout(timer)
 request?.abort()
 list.replaceChildren()
 action.hidden=true
 if(where.value.trim()&&!city&&!place){chooseLocation();return}
 clearButton.hidden=!input.value
 const q=input.value.trim()
 const params=new URLSearchParams()
 if(timezone.value.trim())params.set('timezone',timezone.value.trim())
 const names=languages.value.split(',').map(s=>s.trim()).filter(Boolean)
 if(names.length>10||names.some(s=>s.length>60)){statusLine.textContent='Use up to 10 languages, each under 61 characters.';return}
 if(names.length)params.set('languages',names.join(','))
 if(field)params.set('field',field)
 if(city)params.set('city',city)
 if(place)params.set('place',place)
 if(place&&within)params.set('within','1')
 if(q)params.set('q',q)
 history.replaceState(null,'',location.pathname+(params.size?'?'+params:''))
 params.set('limit','20')
 if(q.split(/\s+/).length>20){statusLine.textContent='Use up to 20 words.';return}
 statusLine.textContent='Searching…'
 timer=setTimeout(()=>load('/api/search?'+params),delay)
}
$('form').onsubmit=e=>{e.preventDefault();search()}
input.oninput=()=>search(250)
clearButton.onclick=()=>{input.value='';input.focus();search()}
input.value=(new URLSearchParams(location.search).get('q')||'').slice(0,200)
search()
