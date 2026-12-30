const handle=(new URLSearchParams(location.search).get('username')||'').replace(/[^a-z0-9_-]/gi,'').slice(0,32).toLowerCase()
const accountMode=new URLSearchParams(location.search).has('account')
const ownerId=accountMode?sessionStorage.getItem('editor-owner'):null
const drafts=accountMode?sessionStorage:localStorage
const key=accountMode?'draft/account/'+ownerId:'draft/'+handle, inputs={}, labels={}
$('#url').textContent=handle?location.host+'/'+handle:'Private draft'
const groups=[
 ['Basics',['person','Name','Your name'],['role','Headline','Product marketer'],['location','City or region (optional)','e.g. Ontario or Paris, Île-de-France'],['contact','Contact email','you@example.com']],
 ['Links',['github','GitHub','Username or github.com/owner/repo'],['website','Website','yourwebsite.com'],['x','X','@username or x.com/username']],
 ['About & skills',['bio','About','What do you do and who do you help?',4],['skills','Skills','Separate skills with commas',3]],
 ['Selected experience'],['Projects'],
 ['Opportunities',['next','What I want next','Describe your ideal next opportunity',3],['type','Job type','Full-time, contract, advisory…'],['setting','Work setting','Remote, hybrid, in office…']],
 ['Education']
]
const limits={website:500,x:100,github:180,person:80,role:100,location:80,contact:180,bio:500,skills:200,projects:400,next:300,type:80,setting:80,education:300}
const saved=load()||{}
const previousLinks=saved.previousLinks||[...(Array.isArray(saved.projects)?saved.projects.map(p=>p.url):[]),/^https?:/.test(saved.contact)?saved.contact:null].filter(Boolean)
if(!('website' in saved)&&previousLinks.length)saved.website=previousLinks[0]
const countries='AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW XK'.split(' ').map(code=>[code,regionNames.of(code)]).sort((a,b)=>a[1].localeCompare(b[1],'en'))
let photo=saved.photo||""
function field(id,label,hint,rows,max,value=''){
 const wrap=el('label'),input=el(rows?'textarea':'input'),count=el('span')
 input.maxLength=max;input.id=id;input.placeholder=hint;input.value=value
 if(rows)input.rows=rows
 count.setAttribute('aria-hidden','true')
 function update(){
  count.textContent=input.value.length+' / '+max
  count.className='counter'+(input.value.length>=max?' limit':'')
 }
 input.addEventListener('input',update);update()
 wrap.append(count,label,input)
 return {wrap,input}
}
const lists={
 jobs:['Selected experience','experience',3,[
  ['company','Company','Company or organization',90],['title','Role','Your role',90],
  ['dates','Dates','2022 – 2025 or 2024 – Present',40],
  ['result','What did you do?','Describe one thing you worked on and what changed.',400,4]]],
 projects:['Projects','project',2,[
  ['name','Project name','What are you building?',90],['description','Description','Who is it for and what does it do?',400,4]]],
 education:['Education','school',3,[
  ['school','School or institution','Where did you study?',110],['study','Degree or field of study','What did you study?',120]]]
}
const entries={}
let serial=0
function values(id){
 return entries[id].map(row=>Object.fromEntries(Object.entries(row).map(([k,i])=>[k,i.value.trim()]))).filter(row=>Object.values(row).some(Boolean))
}
function repeat(group,id){
 const [title,item,max,schema]=lists[id],rows=entries[id]=[],add=el('button'),total=el('small')
 labels[id]=id==='projects'?'What I’m building':title
 group.querySelector('summary').prepend(total)
 add.className='add';group.append(add)
 function update(){
  total.textContent=rows.length+' / '+max
  group.querySelectorAll('.job b').forEach((b,i)=>b.textContent=item[0].toUpperCase()+item.slice(1)+' '+(i+1))
  add.disabled=rows.length>=max
  add.textContent=add.disabled?'Limit reached ('+max+')':'+ Add '+item
 }
 function insert(data={}){
  if(rows.length>=max)return
  const box=el('div'),row=el('div'),remove=el('button'),fields={}
  rows.push(fields);box.className='job';row.className='row';remove.textContent='Remove'
  row.append(el('b'),remove);box.append(row)
  for(const [k,label,hint,limit,lines] of schema){
   const {wrap,input}=field(id+'-'+(++serial),label,hint,lines,limit,data[k])
   fields[k]=input;box.append(wrap)
  }
  remove.onclick=()=>{
   if(Object.values(fields).some(i=>i.value)&&!confirm('Remove this entry?'))return
   rows.splice(rows.indexOf(fields),1);box.remove();update();saveDraft()
  }
  add.before(box);update()
  return Object.values(fields)[0]
 }
 add.onclick=()=>insert()?.focus()
 const prior=Array.isArray(saved[id])?[...saved[id]]:[]
 if(typeof saved[id]==='string'&&saved[id])prior.push(id==='projects'?(saved[id].length<=90?{name:saved[id]}:{description:saved[id]}):{school:saved[id].replace(/[,\s·(]+(?:19|20)\d{2}(?:\s*(?:[-–—]|to)\s*(?:(?:19|20)\d{2}|present))?\)?\s*$/i,'')})
 if(id==='jobs'&&saved.experience)prior.push({result:saved.experience})
 if(prior.length>max){
  const note=el('p');note.textContent='Earlier draft exceeds the limit. Extra entries are kept in your local backup.';group.append(note)
  drafts.setItem(key+'/backup',JSON.stringify(saved))
 }
 for(const entry of prior.slice(0,max))insert(entry)
 if(!prior.length)insert()
}
function published(){
 const d=read()
 for(const key of Object.keys(formats)){
  const url=formats[key](d[key])
  if(url)d[key]=url
  else delete d[key]
 }
 if(!inputs.contact.validity.valid)delete d.contact
 return d
}
for(const [title,...fields] of groups){
 const group=el('details'),summary=el('summary')
 group.open=title==='Basics';summary.textContent=title;group.append(summary)
 $('#fields').append(group)
 if(title==='Basics')group.append($('#photoTemplate').content.cloneNode(true))
 for(const id in lists)if(lists[id][0]===title)repeat(group,id)
 for(const [id,label,hint,rows] of fields){
  const {wrap,input}=field(id,label,hint,rows,limits[id]||Math.max(500,saved.experience.length),saved[id])
  inputs[id]=input;labels[id]=label;group.append(wrap)
  if(id==='location'){
   const countryLabel=el('label'),country=el('select')
   countryLabel.append('Country or region',country)
   country.id='country'
   country.add(new Option('Select a country or region',''))
   for(const [code,name] of countries)country.add(new Option(name,code))
   country.value=saved.country??(/^las vegas,\s*nv$/i.test(saved.location||'')?'US':'')
   inputs.country=country;labels.country='Country or region'
   wrap.before(countryLabel)
   attachLocationAutocomplete(input,country)
   const field=el('label'),select=el('select')
   field.append('Working time zone',select)
   select.id='time_zone'
   select.add(new Option('Don’t show a time zone',''))
   const local=Intl.DateTimeFormat().resolvedOptions().timeZone
   const pacific='America/Los_Angeles'
   const zones=new Set([local,pacific,'UTC',...Intl.supportedValuesOf('timeZone')])
   for(const zone of zones){
    const city=zone===pacific?'Pacific · Los Angeles / Las Vegas':zone.replaceAll('_',' ').replaceAll('/',' / ')
    select.add(new Option(city+' · '+zoneLabel(zone),zone))
   }
   select.value=saved.time_zone??(/^las vegas\b/i.test(saved.location||'')?pacific:'')
   inputs.time_zone=select;labels.time_zone='Working time zone'
   group.append(field)
  }
 }
}
function read(){return Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.value.trim()]))}
function load(){try{return JSON.parse(drafts.getItem(key))}catch{return null}}
function render(){renderProfile(published(),photo,values,labels,true)}
$('#json').onclick=()=>{
 const a=el('a')
 a.download=(handle||'cv')+'.json'
 const data={...published(),country_code:inputs.country.value,country:inputs.country.value?regionNames.of(inputs.country.value):'',jobs:values('jobs'),projects:values('projects'),education:values('education')}
 a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function saveDraft(){
 render()
 try{drafts.setItem(key,JSON.stringify({...read(),previousLinks,photo,jobs:values('jobs'),projects:values('projects'),education:values('education')}));$('#status').textContent=accountMode?'Saved in this tab':'Saved locally';return true}
 catch{$('#status').textContent='Storage unavailable · download to save';return false}
}
function show(preview){
 $('#workspace').classList.toggle('show',preview)
 $('#see').classList.toggle('primary',preview);$('#edit').classList.toggle('primary',!preview)
 window.scrollTo(0,0)
}
$('#fields').oninput=saveDraft
$('#see').onclick=()=>show(true);$('#edit').onclick=()=>show(false)
$('#print').onclick=()=>{if(!read().person){show(false);inputs.person.closest('details').open=true;inputs.person.focus();$('#status').textContent='Add your name before printing';return}window.print()}
$('#md').onclick=()=>{
 const data=published(),a=el('a')
 let text='# '+(data.person||handle||'CV')+'\n'
 for(const [k,v] of Object.entries(data))if(v&&k!=='person')text+='\n## '+labels[k]+'\n\n'+(k==='country'?regionNames.of(v):k==='time_zone'?v+' · '+zoneLabel(v):v)+'\n'
 for(const id in lists){
  const items=values(id)
  if(items.length)text+='\n## '+labels[id]+'\n'
  for(const item of items)text+='\n'+Object.values(item).filter(Boolean).join('  \n')+'\n'
 }
 a.download=(handle||'cv')+'.md';a.href=URL.createObjectURL(new Blob([text],{type:'text/markdown'}))
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}

if(Object.keys(saved).length)$('#status').textContent='Draft restored'
render()

const picker=$('#picker'),help=$('#photoHelp'),hint=help.textContent
$('#upload').onclick=()=>picker.click()
$('#remove').onclick=()=>{photo='';help.textContent=hint;saveDraft()}
picker.onchange=async()=>{
 const file=picker.files[0];picker.value=''
 if(!file)return
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10485760){help.textContent=hint;return}
 try{
  const image=await createImageBitmap(file)
  const canvas=el('canvas'),size=Math.min(image.width,image.height)
  canvas.width=canvas.height=Math.min(480,size)
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.drawImage(image,(image.width-size)/2,(image.height-size)/2,size,size,0,0,canvas.width,canvas.height)
  image.close();photo=canvas.toDataURL('image/jpeg',0.88);help.textContent='Square crop · saved with your draft';saveDraft()
 }catch{help.textContent='Could not read this photo. Try another image.'}
}
inputs.contact.type='email'
for(const [id,hint] of Object.entries({github:'Enter a GitHub username, profile or repository URL.',website:'Enter a website address such as example.com.',x:'Enter an X handle or profile URL.',contact:'Enter an email address. Use Links for a website.'})){
 const input=inputs[id],message=el('small')
 input.after(message)
 function validate(){
  const raw=input.value.trim()
  const valid=!raw||(id==='contact'?input.validity.valid:formats[id](raw))
  message.textContent=valid?'':hint
  input.setAttribute('aria-invalid',String(!valid))
 }
 input.oninput=validate;validate()
}
