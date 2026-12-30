(()=>{
const modal=$('#flow'),body=$('#body'),next=$('#advance'),back=$('#previous')
const reserved=new Set('admin api agents agent auth account accounts billing blog contact dashboard discover directory edit editor help home index join login logout mcp me new onboarding preview privacy profile profiles publish register robots search settings signin signup sitemap static support terms users humans world www'.split(' '))
const clean=value=>value.toLowerCase().trim()
function issue(s){
 if(!/^[a-z0-9](?:[a-z0-9_-]{0,30}[a-z0-9])?$/.test(s))return 'Use 1–32 letters or numbers, with hyphens or underscores between them.'
 if(reserved.has(s))return 'Reserved for humansDB. Choose another name.'
 return ''
}
const notice=$('.notice'),title=$('#flowTitle'),host=$('#url')
let accountEmail=''
let sharing=false
let current='',live=false,limited=false,account='',slug='',step='',busy=false,entry=''
function screen(id,name,description,action=''){
 step=id;body.replaceChildren();title.textContent=name
 $('#step').textContent=account?'Profile settings':'humansDB'
 notice.textContent=description
 next.hidden=!action;next.disabled=false;next.textContent=action
 $('#copyPublished').hidden=id!=='done'
 back.hidden=id==='menu'||id==='done';back.textContent='Cancel'
 next.classList.toggle('danger',id==='delete'||id==='deleteAccount')
 if(!modal.open)modal.showModal()
 title.focus()
}
function add(tag,text,cls=''){
 const e=el(tag);e.textContent=text;e.className=cls;body.append(e);return e
}
function item(label,detail,fn,danger=false){
 const b=add('button',label,'manage'+(danger?' danger':''));b.type='button'
 const span=el('span');span.textContent=detail+' ›';b.append(span);b.onclick=fn
}
function path(){
 return location.origin+'/'+current
}
function refresh(){
 host.textContent=current?' / '+current:'Private draft'
 $('#tools small').textContent=live?'Preview · changes require publishing':'Private preview'
 $('#publish').textContent=live?'Update public CV ↗':'Publish CV ↗'
}
async function identify(){
 const {data:{session}}=await dbClient.auth.getSession()
 account='';current='';live=limited=false
 if(session){
  const {data,error}=await dbClient.from('cv_handles').select('handle').maybeSingle()
  if(error)throw error
  accountEmail=session.user.email||'';account=session.user.id;current=data?.handle||''
  if(current){
   const result=await dbClient.from('cv_profiles').select('handle').eq('handle',current).maybeSingle()
   if(result.error)throw result.error
   const header=await dbClient.from('cv_headers').select('handle').eq('handle',current).maybeSingle()
   if(header.error)throw header.error
   limited=!!header.data
   sharing=false
   if(limited){
    const status=await dbClient.rpc('team_action',{action:'shared'})
    if(status.error)throw status.error
    sharing=status.data===true
   }
   live=!!result.data&&!limited
  }
 }
 refresh()
}
async function open(mode){
 if(busy)return
 entry=mode;busy=true
 screen('loading','Checking your account…','')
 try{
  await identify()
  if(!modal.open)return
  slug=current||handle||read().person.toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,32)
  if(mode==='publish'&&!read().person){
   screen('edit','Add your name first','Your name is the only required CV field.','Edit CV')
  }else if(!account&&mode==='publish')registration()
  else if(!account){
   screen('login','Sign in to continue','Sign in through Private sync, then return here. Your draft stays on this device.','Sign in with email →')
  }else if(mode==='menu')menu()
  else if(!current)choose()
  else privacy()
 }catch{screen('error','Couldn’t load your profile','Check your connection or sign in again.')}
 finally{busy=false}
}
const resendKey='humansdb-resend-after'
let emailField,interval
function registration(email=''){
 screen('register','Save your CV','Your sign-in email stays private unless you also list it as your contact email.','Email me a link →')
 $('#step').textContent='01 / 03 · Account'
 add('p','Use your email to create a free account or sign in. Then choose your URL and who can see your CV.')
 const label=add('label','Email address')
 emailField=el('input')
 Object.assign(emailField,{type:'email',required:true,autocomplete:'email',placeholder:'you@example.com',value:email})
 label.append(emailField)
 body.append($('#cloudLogin .account-terms').cloneNode(true))
 emailField.focus()
}
function inbox(email){
 screen('inbox','Check your inbox','Your CV stays in this browser. Nothing has been published.','Resend link')
 $('#step').textContent='01 / 03 · Verify email'
 add('p','Open the link sent to '+email+' in this browser to continue. Check spam if it’s missing.')
 back.textContent='Change email'
 clearInterval(interval)
 function tick(){
  if(step!=='inbox'||!modal.open){clearInterval(interval);return}
  const seconds=Math.max(0,Math.ceil((Number(localStorage.getItem(resendKey))-Date.now())/1000))
  next.disabled=busy||seconds>0
  next.textContent=seconds?'Resend in '+seconds+'s':'Resend link'
  if(!seconds)clearInterval(interval)
 }
 interval=setInterval(tick,500)
 tick()
}
async function register(){
 const email=emailField.value.trim()
 if(!saveDraft()){notice.textContent='Browser storage is full. Free some space before continuing.';return}
 next.textContent='Sending…'
 try{
  const {error}=await dbClient.auth.signInWithOtp({email,options:{shouldCreateUser:true,emailRedirectTo:location.origin+'/auth.html'}})
  if(error)throw error
  localStorage.setItem('pending-draft','publish:'+handle)
  localStorage.setItem(resendKey,String(Date.now()+60000))
  inbox(email)
 }catch(error){
  registration(email)
  notice.textContent=error.status===429?'Too many requests. Check your inbox for a recent link or try again later.':'Couldn’t send the email. Check your address and try again. Your local CV is safe.'
 }
}
async function firstCopy(){
 const {data:{session}}=await dbClient.auth.getSession()
 if(!account||session?.user.id!==account)throw Error()
 const document={...read(),photo,jobs:values('jobs'),projects:values('projects'),education:values('education')}
 const {error}=await dbClient.from('cv_drafts').insert({document})
 if(error&&error.code!=='23505')throw error
}
async function githubVerification(action='status',github_login=null){
 if(busy)return
 busy=true
 screen('githubVerification','Verify GitHub account','Checking verification status…')
 try{
  const {data,error}=await dbClient.rpc('github_verification_action',{action,github_login})
  if(error||!data)throw Error()
  if(!modal.open||step!=='githubVerification')return
  screen('githubVerification','Verify GitHub account','Optional. No GitHub sign-in, tokens or repository permissions are requested.')
  const messages={verified:'Account control confirmed. You can now remove the code from your GitHub bio.',revoked:'Verification removed.',invalid_login:'Enter a GitHub username.',retry_later:'Please wait a moment before trying again.',expired:'This code expired. Create a new code.',github_unavailable:'GitHub is unavailable or the account is not a public individual account. Try again later.',code_not_found:'The code was not found in your public GitHub bio. Save the bio and try again.',already_linked:'This GitHub account is already verified on another humansDB account. Remove the old verification first.'}
  if(messages[data.status])notice.textContent=messages[data.status]
  // Recover active challenge after an unsuccessful check; the backend never trusts browser-supplied codes.
  let state=data
  if(!['ready','challenge','verified','revoked'].includes(data.status)){
   const status=await dbClient.rpc('github_verification_action',{action:'status'})
   if(!status.error&&status.data)state=status.data
  }
  if(!modal.open||step!=='githubVerification')return
  if(state.verified_login){
   add('p','Account control verified for @'+state.verified_login+' on '+new Date(state.verified_at).toLocaleDateString()+'.')
   add('small','This confirms control at the time of verification, not employment, authorship or skill. To show it publicly, use your GitHub profile URL (not a repository URL) on your published CV.')
   item('Remove verification','',()=>{if(confirm('Remove GitHub account verification?'))githubVerification('revoke')},true)
  }
  if(state.challenge){
   const challenge=state.challenge
   add('p','Copy this one-time code into the Bio field of your GitHub public profile. Save it there, then select Check verification. Remove it after success.')
   const code=add('div',challenge.code,'summary')
   code.style.overflowWrap='anywhere'
   add('small','Expires '+new Date(challenge.expires_at).toLocaleTimeString()+'.')
   item('Copy verification code','',async()=>{try{await navigator.clipboard.writeText(challenge.code);notice.textContent='Code copied.'}catch{notice.textContent='Select the code above to copy it.'}})
   item('Open GitHub profile settings','',()=>window.open('https://github.com/settings/profile','_blank','noopener,noreferrer'))
   item('Check verification','',()=>githubVerification('confirm'))
  }else{
   const label=add('label','GitHub username'),input=el('input')
   input.autocomplete='off';input.maxLength=39;input.placeholder='your-github-username'
   input.value=state.verified_login||github(read().github||'').split('/')[3]||''
   label.append(input)
   item(state.verified_login?'Verify again or change account':'Create verification code','',()=>githubVerification('start',input.value.trim()))
  }
 }catch{if(modal.open&&step==='githubVerification'){screen('githubVerification','Verify GitHub account','Could not load verification. Sign in again or try later.')}}
 finally{busy=false}
}

function menu(){
 screen('menu','Settings','Editing a draft never changes a published CV until you publish again.')
 item('Edit CV','',()=>{modal.close();show(false)})
 item('Personal URL',current||'Choose',choose)
 item('Verify GitHub account','Optional',()=>githubVerification())
 item('Privacy',live?'Public':limited?'Private':'Unpublished',()=>current?privacy():choose())
 if(limited&&sharing)item('Stop hiring team access','',()=>screen('stopTeams','Stop team access?','Your header will stay visible. Teams may retain copies they already retrieved.','Stop sharing'))
 if(live||limited){
  item(limited?'View private page':'View public CV','',()=>window.open(path(),'_blank','noopener'))
  item('Copy link','',async()=>{try{await navigator.clipboard.writeText(path());notice.textContent='Link copied.'}catch{notice.textContent=path()}})
  item('Unpublish CV','',withdraw)
 }
 item('Delete local draft','',remove,true)
 item('Delete account','',confirmAccountDeletion,true)
}
function choose(){
 screen('name','Where can people find you?',live||limited?'Renaming changes your live address immediately. The old name becomes available to others.':'Claim your name now. Your CV stays private until you publish.',current?'Save URL':'Claim username')
 if(!current){
  $('#step').textContent='02 / 03 · Your URL'
  notice.textContent='Claiming saves your first private draft, including your photo. Existing saved drafts stay unchanged.'
 }
 const label=add('label','Username'),wrap=el('span'),field=el('input')
 wrap.className='path';wrap.append(location.host+'/',field);label.append(wrap)
 field.maxLength=32;field.autocapitalize='none';field.value=slug
 const msg=add('output','')
 function validate(){
  slug=clean(field.value)
  const problem=issue(slug)
  msg.textContent=problem||'Availability is checked when you save.'
  next.disabled=!!problem
 }
 field.oninput=validate;validate()
}
function privacy(){
 screen('privacy','Who can discover you?','','Continue →')
 if(entry==='publish'&&!live)$('#step').textContent='03 / 03 · Visibility'
 next.disabled=true
 for(const [value,label,desc] of [
  ['public','Public','Anyone can find your CV, including search engines. Publishing automatically makes it searchable by AI agents through humansDB’s MCP server.'],
  ['private','Private','Anyone with your link can see your name, photo, headline, location, time zone and update date. Your full CV stays out of MCP unless you choose to share it with approved hiring teams next.']
 ]){
  const line=add('label','','choice'),r=el('input'),detail=el('div'),span=el('span')
  r.type='radio';r.name='visibility';r.value=value;r.onchange=()=>next.disabled=false
  detail.append(label)
  span.textContent=desc;detail.append(span);line.append(r,detail)
 }
}
let snapshot
function review(){
 const d=published()
 if(!d.person){screen('edit','Add your name first','A name is required to publish.','Edit CV');return}
 snapshot={...d,photo,jobs:values('jobs'),projects:values('projects'),education:values('education')}
 screen('review',live?'Update your public CV?':'Publish your CV?', 'This makes the current preview publicly readable, including its photo and links. Anyone can copy it. Your private sync copy is separate.',live?'Update public CV':'Publish publicly')
 add('p','Your profile will be public immediately at '+path())
 add('div',[d.person,'/'+current,d.contact?'Public email: '+d.contact:'No contact email'].join('\n'),'summary')
 back.textContent='Back'
}
function withdraw(){
 screen('withdraw','Unpublish your CV?','Your username and private copy stay in place. Copies saved elsewhere may still exist.','Unpublish CV')
 add('p','Remove /'+current+' from public access now?')
}
function confirmAccountDeletion(){
 screen('deleteAccount','Delete your account?','This can’t be undone. Copies on other devices and in search results may remain.','Delete account')
 add('p','This permanently deletes your account, CV, photo, private copy and the draft open in this editor.')
 const details=[accountEmail]
 if(current)details.push('/'+current+' will be available for anyone to claim immediately.')
 add('div',details.join('\n'),'summary')
 const label=add('label','Type DELETE to confirm'),input=el('input')
 input.autocomplete='off'
 input.spellcheck=false
 label.append(input)
 next.disabled=true
 input.oninput=()=>{next.disabled=busy||input.value!=='DELETE'}
}
async function deleteAccount(){
 const input=body.querySelector('input')
 if(!account||input.value!=='DELETE')return
 const id=account
 input.readOnly=true
 next.textContent='Deleting…'
 try{
  const {data,error}=await dbClient.rpc('delete_my_account',{expected_account:id,confirmation:input.value})
  if(error||data!==true)throw Error()
 }catch{
  input.readOnly=false
  input.value=''
  next.textContent='Delete account'
  notice.textContent='Couldn’t confirm deletion. Sign in again to check your account or contact Support.'
  return
 }
 try{
  for(const k of [key,key+'/backup','publish-demo/'+handle])drafts.removeItem(k)
  for(const suffix of ['','/backup'])sessionStorage.removeItem('draft/account/'+id+suffix)
  if(sessionStorage.getItem('editor-owner')===id)sessionStorage.removeItem('editor-owner')
  sessionStorage.setItem('humansdb-account-deleted','yes')
 }catch{}
 try{
  const {data:{session}}=await dbClient.auth.getSession()
  if(session?.user.id===id)await dbClient.auth.signOut({scope:'local'})
 }finally{location.replace('/')}
}
function remove(){
 screen('delete','Delete local draft?','Only this browser draft and its photo will be erased. Your account, public CV and cloud copy are unaffected.','Delete local draft')
 const label=add('label','Type DELETE to confirm'),i=el('input')
 label.append(i);next.disabled=true;i.oninput=()=>next.disabled=i.value!=='DELETE'
}
async function change(operation){
 const {data:{session}}=await dbClient.auth.getSession()
 if(!account||session?.user.id!==account)throw Error()
 const {error}=await dbClient.rpc('cv_change',{previous_handle:current||null,desired_handle:slug,operation,snapshot:['publish','private'].includes(operation)?snapshot:null})
 if(error)throw error
 current=slug
 if(operation!=='claim'){live=operation==='publish';limited=operation==='private'}
 refresh()
}
$('#steps').onsubmit=async event=>{
 event.preventDefault()
 if(busy||next.disabled)return
 busy=true;next.disabled=true;back.disabled=true;$('#dismiss').disabled=true
 try{
  if(step==='register'||step==='inbox'){await register();return}
  if(step==='login'){modal.close();$('#sync').click();return}
  if(step==='edit'){modal.close();show(false);inputs.person.closest('details').open=true;inputs.person.focus();return}
  if(step==='deleteAccount'){await deleteAccount();return}
  if(step==='delete'){
   if(body.querySelector('input').value!=='DELETE')return
   for(const k of [key,key+'/backup','publish-demo/'+handle])drafts.removeItem(k)
   location.replace('index.html');return
  }
  if(step==='name'){
   if(issue(slug))return
   if(!current){
    if(!read().person){screen('edit','Add your name first','','Edit CV');return}
    try{await firstCopy()}catch{notice.textContent='Unable to save your private CV. Check your connection and try again.';return}
   }
   await change('claim')
   if(entry==='menu')menu();else privacy()
   return
  }
  if(step==='privacy'){
   const selected=body.querySelector('input:checked')?.value
   if(!['public','private'].includes(selected))return
   if(selected==='public')review()
   else {
    const {person,role,location:city,country,time_zone}=read()
    if(!person){screen('edit','Add your name first','','Edit CV');return}
    snapshot={person,role,location:city,country,time_zone,photo}
    screen('limited','Show only your header?', 'Anyone with your URL can see these details and the update date. Only your header appears on the website.', 'Save private profile')
    add('div',[person,role,locationLine(city,country),zoneLabel(time_zone),photo?'Photo included':''].filter(Boolean).join('\n'),'summary')
    const label=add('label','','choice'),box=el('input')
    box.type='checkbox';box.id='shareTeams'
    label.append(box,'Allow approved hiring teams to search and read this full CV through MCP, including contact details. Their AI tools can show it to recruiters.')
    if(sharing)add('p','You’re currently sharing. Saving unchecked stops team access. Checking the box replaces the shared CV with this preview.')
    back.textContent='Back'
   }
   return
  }
  if(step==='stopTeams'){
   const result=await dbClient.rpc('team_action',{action:'stop',input:{handle:current}})
   if(result.error||result.data!==true)throw Error()
   sharing=false;menu();notice.textContent='Team access stopped.';return
  }
  if(step==='limited'){
   if(body.querySelector('#shareTeams').checked){
    const doc={...published(),photo,jobs:values('jobs'),projects:values('projects'),education:values('education')}
    const result=await dbClient.rpc('team_action',{action:'share',input:{handle:current,consent:true,snapshot:doc}})
    if(result.error||result.data!==true)throw Error()
    live=false;limited=sharing=true;refresh()
   }else{await change('private');sharing=false}
   screen('done','Your CV is private',sharing?'Visitors see your header. Approved hiring teams can read your full CV through MCP.':'Only your header is visible to visitors.','View private page ↗')
   add('p',path())
   return
  }
  if(step==='withdraw'){await change('unpublish');menu();notice.textContent='Unpublished. Your username is still yours.';return}
  if(step==='review'){
   await change('publish')
   screen('done','Your CV is public','Draft edits stay private until you publish again.','View your CV ↗')
   add('p',path())
   const list=add('ul','','discovery')
   for(const text of ['Search metadata and share preview ready','Listed in the humansDB sitemap','Searchable on humansDB and through MCP']){
    const item=el('li')
    item.textContent=text
    list.append(item)
   }
   add('small','Google decides whether and when your CV appears in search results.','indexing-note')
   return
  }
  if(step==='done'){modal.close();window.open(path(),'_blank','noopener')}
 }catch(e){
  notice.textContent=e.code==='23505'?'That name is taken. Try another.':'Could not confirm this change. Reopen Settings to check your account.'
 }finally{busy=false;if(step!=='inbox')next.disabled=step==='deleteAccount'||(step==='privacy'&&!body.querySelector('input:checked'));back.disabled=false;$('#dismiss').disabled=false}
}
$('#copyPublished').onclick=async()=>{
 try{await navigator.clipboard.writeText(path());notice.textContent='Link copied.'}
 catch{notice.textContent='Select the address above to copy it.'}
}
$('#dismiss').onclick=()=>modal.close()
modal.oncancel=e=>{if(busy)e.preventDefault()}
back.onclick=()=>{if(step==='inbox')registration(emailField.value);else if(step==='review'||step==='limited')privacy();else if(entry==='menu'&&account&&step!=='error'){slug=current;menu()}else modal.close()}
$('#settings').onclick=()=>open('menu')
$('#publish').onclick=()=>open('publish')
if(new URLSearchParams(location.search).get('resume')==='publish'&&saved.person){
 history.replaceState(null,'','editor.html'+(handle?'?username='+encodeURIComponent(handle):''))
 show(true)
 open('publish')
}else identify().catch(()=>{})
dbClient.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){account=current='';live=limited=false;refresh();modal.close()}})
})()
