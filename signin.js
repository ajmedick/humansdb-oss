const form=document.querySelector('form'),send=form.querySelector('button'),note=document.querySelector('#note'),message=document.querySelector('#message')
const cooldown='humansdb-resend-after'
let busy=false
function tick(){
 const wait=Math.ceil((Number(localStorage.getItem(cooldown))-Date.now())/1000)
 send.disabled=busy||wait>0
 send.textContent=busy?'Sending…':wait>0?'Resend in '+wait+'s':'Email me a sign-in link'
}
form.onsubmit=async e=>{
 e.preventDefault()
 if(send.disabled)return
 busy=true;tick();localStorage.removeItem('pending-draft')
 try{
  const {error}=await dbClient.auth.signInWithOtp({email:form.elements.email.value.trim(),options:{shouldCreateUser:false,emailRedirectTo:location.origin+'/auth.html'}})
  if(error&&error.status!==429)throw error
  if(!error&&new URLSearchParams(location.search).get('next')==='admin')localStorage.setItem('pending-draft','admin:overview')
  localStorage.setItem(cooldown,String(Date.now()+60000))
  note.textContent=error?'Please wait before trying again.':'Check your inbox and open the link in this browser.'
 }catch{note.textContent='Could not send the link. Check your account email and try again.'}
 finally{busy=false;tick()}
}
async function start(){
 const {data:{user}}=await dbClient.auth.getUser()
 if(!user){
  form.hidden=false;message.textContent='Use the email you signed up with. No password needed.'
  tick();setInterval(tick,1000);return
 }
 if(new URLSearchParams(location.search).get('next')==='admin'){location.replace('/admin');return}
 const [draft,claim]=await Promise.all(['cv_drafts','cv_handles'].map(table=>dbClient.from(table).select('*').eq('owner_id',user.id).maybeSingle()))
 if(draft.error||claim.error)throw Error()
 const options=[]
 const cacheKey='draft/account/'+user.id
 const local=sessionStorage.getItem(cacheKey)
 if(local)options.push(['Continue this tab’s edits',JSON.parse(local)])
 if(draft.data)options.push(['Edit private draft',draft.data.document])
 if(claim.data){
  const shared=await dbClient.rpc('team_action',{action:'own'})
  if(shared.data)options.push(['Edit CV shared with hiring teams',shared.data])
  const {data,error}=await dbClient.from('cv_profiles').select('profile').eq('handle',claim.data.handle).maybeSingle()
  if(error)throw error
  if(data)options.push(['Edit last full CV',data.profile])
 }
 function enter(doc){
  sessionStorage.setItem(cacheKey,JSON.stringify(doc))
  sessionStorage.setItem('editor-owner',user.id)
  location.replace('editor.html?account=1')
 }
 if(options.length<2)return enter(options[0]?.[1]||{})
 document.querySelector('h1').textContent='Welcome back'
 message.textContent='Choose the version you want to edit. Your public CV stays as it is until you publish again.'
 for(const [label,doc] of options){
  const button=document.createElement('button')
  button.className='cta';button.textContent=label
  button.onclick=()=>enter(doc)
  document.querySelector('#choices').append(button)
 }
}
start().catch(()=>note.textContent='Unable to load your CV. Refresh to retry.')
