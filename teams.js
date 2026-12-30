(()=>{
const host=document.querySelector('#teamForm'),note=document.querySelector('#teamNote')
let generation=0
function add(tag,text='',parent=host){
 const node=document.createElement(tag)
 node.textContent=text
 parent.append(node)
 return node
}
function button(label,fn,parent=host){
 const btn=add('button',label,parent)
 btn.className='cta'
 btn.type='button'
 btn.onclick=async()=>{
  btn.disabled=true
  try{await fn()}catch{note.textContent='Couldn’t complete that action. Try again or contact support.'}
  finally{btn.disabled=false}
 }
}
function entry(label,type,submit,fn){
 const form=add('form')
 const input=add('input','',add('label',label,form))
 input.type=type;input.required=true;input.minLength=2;input.maxLength=type==='email'?254:80
 const b=add('button',submit,form);b.className='cta'
 form.onsubmit=async e=>{
  e.preventDefault()
  if(b.disabled)return
  b.disabled=true
  try{await fn(input.value.trim())}
  catch{note.textContent='Couldn’t complete that request. Try again or contact support.'}
  finally{b.disabled=false}
 }
}
async function rpc(action,input={}){
 const {data,error}=await dbClient.rpc('team_action',{action,input})
 if(error)throw error
 return data
}
async function show(){
 const id=++generation
 host.replaceChildren()
 note.textContent=''
 const {data:{session}}=await dbClient.auth.getSession()
 if(id!==generation)return
 if(!session){
  entry('Work email','email','Email me a link',async email=>{
   const {error}=await dbClient.auth.signInWithOtp({email,options:{emailRedirectTo:location.origin+'/auth.html'}})
   if(error)throw error
   localStorage.setItem('pending-draft','team:access')
   note.textContent='Check your email. Open the link in this browser to continue.'
  })
  add('small','By creating an account you agree to our ')
  const line=host.lastChild
  add('a','Terms of Service',line).href='/terms'
  line.append(' and ')
  add('a','Privacy Policy',line).href='/privacy'
  return
 }
 const team=await rpc('status')
 if(id!==generation)return
 add('small','Signed in as '+session.user.email)
 if(!team.state){
  entry('Organization','text','Request access',async organization=>{
   await rpc('request',{organization})
   await show()
  })
  add('small','The site owner will review your organization and verified email. Return here to check approval.')
 }else{
  add('p',team.organization+' · '+team.state)
  if(team.state==='approved'){
   add('small',team.expires?'Key expires '+new Date(team.expires).toLocaleDateString()+'. Replacing it disables the old key immediately.':'Keys expire after 90 days. Save yours when it appears.')
   button(team.expires?'Replace key':'Create key',async()=>{
    if(team.expires&&!confirm('Replace the current key? Existing integrations will lose access.'))return
    const {key}=await rpc('rotate')
    if(id!==generation)return
    host.replaceChildren()
    add('p','Copy this key now. It won’t be shown again.')
    add('code',key)
    button('Copy key',async()=>{await navigator.clipboard.writeText(key);note.textContent='Copied.'})
    button('Done',show)
   })
   if(team.expires)button('Disable key',async()=>{if(confirm('Disable the current key?')){await rpc('disable');await show()}})
  }else if(team.state==='pending')button('Check status',show)
  else add('a','Contact support').href='/support'
 }
 button('Sign out',async()=>{await dbClient.auth.signOut({scope:'local'});await show()})
}
const refresh=()=>show().catch(()=>note.textContent='Couldn’t load access status. Reload to retry.')
dbClient.auth.onAuthStateChange(event=>{
 if(['SIGNED_OUT','SIGNED_IN'].includes(event)){
  ++generation;host.replaceChildren();setTimeout(refresh,0)
 }
})
window.addEventListener('pagehide',()=>{++generation;host.replaceChildren()})
window.addEventListener('pageshow',e=>{if(e.persisted)refresh()})
refresh()
})()
