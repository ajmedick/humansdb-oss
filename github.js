// Public data only. Never send the draft, photo or contact details.
const publicData=new Map()
function lookup(path){
 if(!publicData.has(path)){
  const [kind,owner,repo]=path.split('/')
  const target=['localhost','127.0.0.1'].includes(location.hostname)?'http://127.0.0.1:8874/github/'+path:'/api/github?'+new URLSearchParams({kind,owner,...(repo?{repo}:{})})
  const request=fetch(target,{referrerPolicy:'no-referrer'})
   .then(r=>r.ok?r.json():null).catch(()=>null)
   .then(data=>{if(!data)publicData.delete(path);return data})
  publicData.set(path,request)
 }
 return publicData.get(path)
}
function drawGithub(host,url){
 const name=url.slice('https://github.com/'.length),owner=name.split('/')[0]
 const colors=['#edf1f0','#c4ded7','#91bfb6','#60998f','#3c766f']
 const palette={JavaScript:'#d3ad66',Python:'#708ea6',CSS:'#a288b0',HTML:'#c8836f',Shell:'#76a398',PHP:'#75799e'}
 const make=(parent,tag,text='',cls='')=>{
  const e=document.createElement(tag);e.textContent=text;e.className=cls;parent.append(e);return e
 }
 const top=make(host,'div','','gh-top'),count=make(top,'b','GitHub activity')
 make(top,'small','@'+owner)
 const chart=make(host,'div'),repo=make(host,'div'),stack=make(host,'div')
 const loading=make(chart,'small','Reading public activity…')
 const refresh=make(host,'button','Retry GitHub','retry');refresh.hidden=true
 refresh.onclick=()=>{host.replaceChildren();drawGithub(host,url)}
 const tasks=[lookup('calendar/'+owner),lookup('repos/'+name)]
 tasks[0].then(rows=>{
  loading.remove()
  if(!rows?.length)return
  const sum=rows.reduce((n,r)=>n+r[2],0)
  count.textContent=sum.toLocaleString()+' contribution'+(sum===1?'':'s')
  const wall=make(chart,'div');wall.id='wall';wall.tabIndex=0
  wall.setAttribute('aria-label','Daily GitHub contributions. Explore with left and right arrow keys.')
  const legend=make(chart,'div','','legend'),output=make(legend,'output'),scale=make(legend,'div','Less ')
  for(const color of colors)make(scale,'i').style.setProperty('--c',color)
  scale.append(' More')
  const date=str=>new Date(str+'T12:00Z')
  const month=str=>date(str).toLocaleDateString('en-US',{month:'short',year:'numeric',timeZone:'UTC'})
  const reset=()=>output.textContent=month(rows[0][0])+' – '+month(rows.at(-1)[0])
  let active=rows.length-1
  function select(n){active=n;output.textContent=rows[n][0]+' · '+rows[n][2]+' contributions'}
  for(let i=0;i<date(rows[0][0]).getUTCDay();i++)make(wall,'i')
  rows.forEach(([day,level,n],i)=>{
   const square=make(wall,'i')
   square.style.setProperty('--c',colors[level])
   square.onpointerenter=square.onclick=()=>select(i)
  })
  wall.onpointerleave=wall.onblur=reset;wall.onfocus=()=>select(active)
  wall.onkeydown=e=>{
   if(!['ArrowLeft','ArrowRight'].includes(e.key))return
   e.preventDefault();select(Math.max(0,Math.min(rows.length-1,active+(e.key==='ArrowRight'?1:-1))))
  }
  reset()
 })
 tasks[1].then(data=>{
  if(!data?.repo)return
  const box=make(repo,'div','','repo'),line=make(box,'div','','gh-top')
  make(line,'b',data.repo)
  if(data.stars)make(line,'small','☆ '+data.stars.toLocaleString())
  if(data.description)make(box,'p',data.description)
  const langs=Object.entries(data.languages),sum=langs.reduce((v,[,n])=>v+n,0)
  if(!sum)return
  make(stack,'b','Languages used')
  const bar=make(stack,'div'),key=make(stack,'div')
  bar.id='bar';key.id='key'
  for(const [lang,n] of langs){
   const color=palette[lang]||'#828b87',seg=make(bar,'div'),entry=make(key,'div',lang+' ')
   seg.style.background=color;seg.style.flex=n+' 1 0%'
   entry.style.setProperty('--color',color)
   make(entry,'small',(100*n/sum).toFixed(1)+'%')
  }
  make(stack,'small',name.includes('/')?'By code volume in this repository.':'By code volume in up to 10 recently updated public repos, excluding forks.','caption')
 })
 Promise.all(tasks).then(([days,data])=>{
  if(!days?.length&&!data?.repo){
   count.textContent='GitHub'
   make(chart,'small','Public activity unavailable.')
   refresh.hidden=false
  }
 })
}
