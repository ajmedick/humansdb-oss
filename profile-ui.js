const regionNames=new Intl.DisplayNames(['en'],{type:'region'})
function locationLine(city,code){
 const country=code&&regionNames.of(code)
 return [city,country].filter(Boolean).join(', ')
}
function github(raw){
 const path=raw.replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\//i,'').replace(/^@/,'').replace(/\/$/,'')
 return /^[a-z\d][a-z\d-]{0,38}(?:\/[\w.-]+)?$/i.test(path)&&!path.endsWith('/..')&&!path.endsWith('/.')?'https://github.com/'+path:''
}
function website(raw){
 if(!raw||/[\s\\]/.test(raw))return ''
 try{
  const u=new URL(/^https?:\/\//i.test(raw)?raw:'https://'+raw)
  if(!u.hostname.includes('.')||u.username||u.password||u.hostname.split('.').some(part=>!part))return ''
  return u.href
 }catch{return ''}
}
function xProfile(raw){
 const match=raw.match(/^(?:(?:https?:\/\/)?(?:www\.)?(?:x|twitter)\.com\/)?@?([a-z0-9_]{1,15})\/?$/i)
 return match?'https://x.com/'+match[1]:''
}
const formats={github,website,x:xProfile}
function links(d){
 return Object.entries(formats).map(([key,normalize])=>[key,normalize(d[key]||'')]).filter(([,url])=>url)
}
const sheet=$('#sheet').attachShadow({mode:'open'})
sheet.innerHTML=`
<link rel="stylesheet" href="cv.css">
<style>
:host{display:block;font:16px/1.55 "Helvetica Neue",Arial,sans-serif;color:#38383d;--ink:#38383d;container-type:inline-size}
article{overflow-wrap:anywhere}
.stage{font:12px Menlo,monospace;color:#707075;letter-spacing:0}
.gh-top{display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap}
.repo{border:var(--line);padding:14px 16px;border-radius:8px;margin:20px 0;background:#fbfbfb}
.repo b{font:600 13px Menlo,monospace}
.repo p{font-size:14px;margin-top:5px}
.activity{font-size:15px;break-inside:avoid}
.activity #wall{grid-auto-columns:minmax(0,1fr)}
#wall i:hover{outline:1px solid #717178}
.caption{font:12px/1.45 "Helvetica Neue",Arial,sans-serif;display:block;margin-top:10px;color:#67676b}
.retry{margin:10px 0;padding:0;text-decoration:underline}
dialog a{text-decoration:underline}
.job h3{margin-bottom:2px}
.job time{letter-spacing:0}
.preference{display:flex;justify-content:space-between;align-items:baseline;gap:12px}
.preference small{flex-shrink:0}
@container(max-width:650px){#wall{gap:1px}.legend{flex-wrap:wrap}.activity{font-size:14px}}
@media print{.retry{display:none}}

p{white-space:pre-line}
.hero>div:not(.contact){min-width:0}
.work small{display:block;margin:0 0 5px}
.work a,.row{font-size:14px}
.work a{text-decoration:underline}
.preference{font-size:14px;margin:0 0 12px}
.preference small{display:block}
aside:empty{display:none}
.grid:has(aside:empty),.grid:has(section:empty){grid-template-columns:1fr}
section:empty{display:none}
@container(max-width:780px){
.hero{padding:24px;gap:16px;flex-wrap:wrap}
figure{width:72px}h1{font-size:31px;letter-spacing:-1.5px}
.title{font-size:15px}section,aside{padding:24px}
}
@container(max-width:620px){.grid{display:block}aside{border-left:none;border-top:var(--line)}}
@container(max-width:540px){
.hero{display:grid;grid-template-columns:auto minmax(0,1fr);row-gap:12px}
.hero .contact{grid-column:2;margin:0;width:auto;text-align:left}
.hero .contact .cta{max-width:100%;white-space:normal;overflow-wrap:anywhere}
}
@container(max-width:440px){.hero{padding:20px 16px;gap:12px}figure{width:60px}.title{font-size:14px}section,aside{padding:22px 17px}}
@media print{.hint{display:none}.work{break-inside:avoid}article{overflow:visible}}
</style>
<article><div class="hero"><figure></figure><div><h1></h1><div class="title"></div><div class="meta"></div></div><div class="contact"><button class="cta"></button></div></div><div class="grid"><section></section><aside></aside></div></article>
<dialog><h3>Contact</h3><p></p><button class="cta">Close</button></dialog>`
const cv=q=>sheet.querySelector(q)
cv('.cta').onclick=()=>cv('dialog').showModal()
cv('dialog button').onclick=()=>cv('dialog').close()
let ghTimer
function renderProfile(d,photo,values,labels,editing=false){
 clearTimeout(ghTimer)
 const first=d.person.split(/\s+/)[0]
 const fig=cv('figure')
 fig.textContent=d.person?d.person.split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase():'—'
 if(editing)$('#thumb').hidden=$('#remove').hidden=!photo
 if(photo){
  const img=el('img');img.alt='';img.src=photo;fig.replaceChildren(img)
  if(editing)$('#thumb').src=photo
 }else if(editing)$('#thumb').removeAttribute('src')
 if(editing)$('#upload').textContent=photo?'Change photo':'Upload photo'
 cv('h1').textContent=d.person||'Your name'
 cv('.title').textContent=d.role||'Your headline'
 cv('.title').classList.toggle('hint',!d.role)
 cv('.meta').textContent=[locationLine(d.location,d.country),zoneLabel(d.time_zone)].filter(Boolean).join(' · ')
 cv('.contact').hidden=!d.contact
 cv('.cta').textContent='Contact '+first+'　↗'
 cv('dialog h3').textContent='Contact '+first
 const address=put(cv('dialog p'),'a',d.contact||'')
 address.href='mailto:'+encodeURIComponent(d.contact||'').replace('%40','@')
 cv('dialog p').replaceChildren(address)
 const main=cv('section'),side=cv('aside')
 main.replaceChildren();side.replaceChildren()
 function put(parent,tag,value,cls=''){
  const node=el(tag);node.textContent=value;node.className=cls;parent.append(node);return node
 }
 function heading(parent,text){
  if(parent.childElementCount)parent.append(el('hr'))
  put(parent,'h2',text)
 }
 if(d.bio){heading(main,'About');put(main,'p',d.bio)}
 for(const id of ['projects','jobs']){
  const list=values(id)
  if(!list.length)continue
  heading(main,labels[id])
  for(const item of list){
   const box=put(main,'div','',id==='jobs'?'work job':'work')
   const title=put(box,'h3',item.company||item.name||'')
   if(id==='projects'&&item.name)put(title,'span',' / in development','stage')
   if(item.dates)put(title,'time',item.dates)
   if(item.title)put(box,'small',item.title)
   if(item.result||item.description)put(box,'p',item.result||item.description)

  }
 }
 if(d.github){
  heading(main,'GitHub activity')
  const host=put(main,'div','','activity')
  ghTimer=setTimeout(()=>drawGithub(host,d.github),publicData.size?450:650)
 }
 if(d.skills){
  heading(side,'Skills')
  const tags=put(side,'div','','tags')
  for(const skill of d.skills.split(/[,;•|\n]/).map(s=>s.trim()).filter(Boolean))put(tags,'code',skill)
 }
 if(d.next||d.type||d.setting){
  heading(side,'Opportunities')
  for(const k of ['type','setting'])if(d[k]){
   const row=put(side,'div','','preference')
   put(row,'small',labels[k]);row.append(d[k])
  }
  if(d.next)put(side,'p',d.next)
 }
 const visibleLinks=links(d)
 if(visibleLinks.length)heading(side,'Links')
 for(const [id,url] of visibleLinks){
  const anchor=put(side,'a',id==='github'&&url.split('/').length>4?'GitHub repo':labels[id],'row')
  anchor.href=url;anchor.target='_blank';anchor.rel='noopener noreferrer'
  put(anchor,'span','↗')
 }
 const schools=values('education')
 if(schools.length)heading(side,'Education')
 for(const e of schools){
  const box=put(side,'div','','work')
  if(e.school)put(box,'p',e.school)
  if(e.study)put(box,'small',e.study)
 }
 if(editing&&!main.childElementCount&&!side.childElementCount){
  put(main,'h2','About','hint');put(main,'p','Your introduction will appear here.','hint')
  put(side,'h2','Skills','hint');put(side,'p','Add your skills.','hint')
 }
}
