(()=>{
const $=s=>document.querySelector(s)
const zone='America/Los_Angeles'
const when=date=>new Date(date).toLocaleString('en-US',{timeZone:zone,month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})
function add(parent,tag,text='',cls=''){
 const node=document.createElement(tag)
 node.textContent=text
 node.className=cls
 parent.append(node)
 return node
}
const panels=['teams','stats','chart','recent','mail','checks','issues']
function clear(){
 $('main').hidden=true
 for(const id of panels)$('#'+id).replaceChildren()
 $('#updated').textContent=$('#range').textContent=''
}
function gate(msg,mode){
 clear()
 $('#gate').hidden=false
 $('#message').textContent=msg
 $('#login').hidden=mode!=='login'
 $('#logout').hidden=mode!=='denied'
 $('#retry').hidden=mode!=='retry'
}
function row(id,label,value,cls='',date){
 const line=add($('#'+id),'div','','row')
 const left=add(line,'div',label)
 if(date)add(left,'time',when(date))
 add(line,'div',value,cls)
 return left
}
const names={'humansdb-signup-alerts':'Signup alerts','humansdb-publication-receipts':'Publication','humansdb-deletion-receipts':'Deletion','humansdb-service-checks':'Scheduled checks'}
const status=code=>({0:'Connection failed','-1':'Unexpected response','-2':'Job failed','-3':'Delayed',200:'OK'})[code]||'HTTP '+code
function renderTeams(teams){
 const host=$('#teams')
 host.replaceChildren()
 if(!teams){add(host,'p','Couldn’t load requests. Refresh to retry.','bad');return}
 if(!teams.length)add(host,'p','No pending or approved teams.')
 for(const team of teams){
  const line=add(host,'div','','team')
  const info=add(line,'div',team.organization)
  add(info,'small',team.email)
  const pending=team.state==='pending'
  add(info,'small',pending?'Requested '+when(team.requested):'Approved · '+(team.expires?'Key expiry '+when(team.expires):'No active key'))
  const buttons=add(line,'div')
  for(const action of pending?['Approve','Decline']:['Revoke']){
   const btn=add(buttons,'button',action)
   btn.onclick=async()=>{
    const warning=action==='Approve'?' This allows access to all opt-in CVs, including contact details.':''
    if(!confirm(action+' '+team.email+'?'+warning))return
    ++generation
    for(const b of buttons.querySelectorAll('button'))b.disabled=true
    const {error}=await dbClient.rpc('team_action',{action:action.toLowerCase(),input:{id:team.id}})
    if(error)alert('Could not confirm the change. Check the refreshed list.')
    await load()
   }
  }
 }
}
function render(data,teams){
 clear()
 renderTeams(teams)
 const {days,total,confirmed,recent,checks,jobs,issues}=data
 const weekly=days.slice(-7).reduce((sum,d)=>sum+d.n,0)
 for(const [label,n,detail] of [['Accounts',total,confirmed+' verified'],['Signups · 7 days',weekly,days.at(-1).n+' today'],['Public CVs',data.public,'In the directory'],['Private CVs',data.private,'Header only']]){
  const block=add($('#stats'),'div')
  add(block,'small',label)
  add(block,'strong',n)
  add(block,'small',detail)
 }
 const max=Math.max(1,...days.map(d=>d.n))
 for(const {day,n} of days){
  const bar=add($('#chart'),'div',n,'bar')
  bar.title=day+' · '+n+' signups'
  add(bar,'i').style.height=(80*n/max)+'px'
  add(bar,'span',day.slice(-2))
 }
 $('#range').textContent=days[0].day+' – '+days.at(-1).day+' · Pacific time'
 for(const a of recent||[]){
  const left=row('recent','',a.confirmed?a.visibility:'Unverified')
  if(a.handle)add(left,'a','@'+a.handle).href='/'+encodeURIComponent(a.handle)
  else add(left,'span',a.masked||'Account')
  add(left,'time',when(a.created_at))
 }
 for(const name of ['Directory search','World','MCP']){
  const c=checks?.find(v=>v.service===name)
  const stale=!c||Date.now()-Date.parse(c.at_time)>20*60000
  row('checks',name,stale?'Overdue':status(c.code),!stale&&c.code===200?'ok':'bad',c?.at_time)
 }
 for(const [name,label] of Object.entries(names)){
  const j=jobs?.find(v=>v.jobname===name),monitor=name==='humansdb-service-checks'
  const ok=j?.active&&j.last_ok&&Date.now()-Date.parse(j.last_ok)<(monitor?20:4)*60000
  if(!monitor||!ok)row(monitor?'checks':'mail',label,ok?'Running':'Check job',ok?'ok':'bad',j?.last_ok)
 }
 row('mail','Pending emails',data.queued)
 if(!issues?.length)add($('#issues'),'p','No recorded issues.','ok')
 for(const i of issues||[])row('issues',names[i.service]||i.service,status(i.code),'bad',i.at_time)
 $('#updated').textContent='Updated '+when(Date.now())+' PT'
 $('#logout').hidden=false
 $('#gate').hidden=true
 $('main').hidden=false
}
let generation=0
async function load(){
 const id=++generation
 const timeout=setTimeout(()=>{
  if(id!==generation)return
  ++generation
  gate('Account check timed out. Please try again.','retry')
 },12000)
 $('#refresh').disabled=true
 try{
  const {data:{session}}=await dbClient.auth.getSession()
  if(id!==generation)return
  if(!session)return gate('Sign in with your humansDB owner account to continue.','login')
  const {data,error}=await dbClient.rpc('admin_overview')
  if(id!==generation)return
  if(error?.code==='42501')return gate('This account doesn’t have dashboard access.','denied')
  if(error||!data)throw Error()
  const teams=await dbClient.rpc('team_action',{action:'list'})
  if(id===generation)render(data,teams.error?null:teams.data)
 }catch{
  if(id===generation)gate('Dashboard unavailable. Check your connection and try again.','retry')
 }finally{clearTimeout(timeout);if(id===generation)$('#refresh').disabled=false}
}
$('#refresh').onclick=$('#retry').onclick=load
$('#logout').onclick=async()=>{
 ++generation
 gate('Signing out…')
 const {error}=await dbClient.auth.signOut({scope:'local'})
 if(error)gate('Sign-out failed. Try again.','denied')
 else location.replace('/admin')
}
dbClient.auth.onAuthStateChange(event=>{
 if(event==='SIGNED_OUT'||event==='SIGNED_IN'){
  ++generation
  gate('Checking your account…')
  setTimeout(load,0)
 }
})
window.addEventListener('pagehide',()=>{++generation;clear()})
window.addEventListener('pageshow',e=>{if(e.persisted)load()})
setInterval(()=>{if(!document.hidden&&!$('main').hidden)load()},60000)
load()
})()
