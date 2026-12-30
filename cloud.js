(()=>{
 const panel=$('#cloud'),note=$('#cloudNote'),form=$('#cloudLogin'),actions=$('#cloudActions')
 let owner,remote
 function status(text){note.textContent=text}
 const send=form.querySelector('button'),cooldownKey='humansdb-resend-after'
 let sending=false,working=false,until=0,timer
 function seconds(){
  try{until=Math.max(until,Number(localStorage.getItem(cooldownKey))||0)}catch{}
  return Math.max(0,Math.ceil((until-Date.now())/1000))
 }
 function tick(){
  clearTimeout(timer)
  const left=seconds()
  send.disabled=working||sending||left>0
  send.textContent=sending?'Requesting link…':left?'Resend in '+left+'s':'Email me a sign-in link'
  if(left)timer=setTimeout(tick,500)
 }
 function busy(on){
  working=on
  panel.querySelectorAll('button:not(.close)').forEach(b=>b.disabled=on)
  tick()
 }
 function cooldown(n){
  until=Date.now()+n*1000
  try{localStorage.setItem(cooldownKey,String(until))}catch{}
  tick()
 }
 tick()
 async function run(fn){
  busy(true)
  try{await fn()}catch{status('Could not connect to Supabase. Your local draft is unchanged.')}
  finally{busy(false)}
 }
 async function inspect(){
  form.hidden=actions.hidden=true
  status('Checking sign-in…')
  const {data:{session}}=await dbClient.auth.getSession()
  if(!session){form.hidden=false;status(seconds()?'Check your inbox and spam folder before requesting another link.':'Sign in to store one private CV in Supabase. Nothing is published.');return}
  const {data:{user},error}=await dbClient.auth.getUser()
  if(error||!user)throw Error()
  owner=user.id
  const result=await dbClient.from('cv_drafts').select('document,revision,updated_at').eq('owner_id',owner).maybeSingle()
  if(result.error)throw result.error
  remote=result.data
  actions.hidden=false
  $('#restore').hidden=!remote
  $('#saveOnline').textContent=remote?'Update private copy':'Save private copy'
  status(user.email+' · '+(remote?'Saved '+new Date(remote.updated_at).toLocaleString():'No private copy yet.'))
 }
 $('#sync').onclick=()=>{panel.showModal();run(inspect)}
 panel.querySelector('.close').onclick=()=>panel.close()
 form.onsubmit=e=>{
  e.preventDefault()
  if(sending||working||seconds())return
  sending=true
  run(async()=>{
   try{
    localStorage.setItem('pending-draft',handle)
    const {error}=await dbClient.auth.signInWithOtp({email:$('#loginEmail').value.trim(),options:{emailRedirectTo:location.origin+'/auth.html'}})
    if(!error){
     cooldown(60)
     status('Check your inbox and spam folder. Open the link in this browser, then reopen Private sync.')
    }else if(error.status===429){
     const wait=error.message?.match(/(\d+) seconds?/i)
     cooldown(wait?Number(wait[1]):60)
     status(wait?'A link was recently requested. Check your inbox and spam folder first.':'Supabase has limited email requests. Check your inbox or try again later.')
    }else{
     status('Sign-in request failed ('+(error.code||error.status||'connection error')+'). No new link was confirmed.')
    }
   }finally{sending=false}
  })
 }
 $('#saveOnline').onclick=()=>run(async()=>{
  if(!read().person){status('Add your name before saving.');return}
  if(remote&&!confirm('Replace the existing private cloud copy with this draft?'))return
  const document={...read(),jobs:values('jobs'),projects:values('projects'),education:values('education'),photo}
  const table=dbClient.from('cv_drafts')
  const request=remote?table.update({document}).eq('owner_id',owner).eq('revision',remote.revision):table.insert({document})
  const {data,error}=await request.select('revision').maybeSingle()
  if(error||!data){status('Could not save. Reopen Private sync to check the latest copy.');return}
  await inspect()
 })
 $('#restore').onclick=()=>{
  if(!remote||!confirm('Replace this browser draft with your private cloud copy?'))return
  try{drafts.setItem(key,JSON.stringify(remote.document));location.reload()}catch{status('Browser storage is full.')}
 }
 $('#signout').onclick=()=>run(async()=>{
  const {error}=await dbClient.auth.signOut({scope:'local'})
  if(error)throw error
  owner=remote=null
  await inspect()
 })
})()
