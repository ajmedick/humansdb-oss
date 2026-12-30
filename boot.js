(async()=>{
 if(new URLSearchParams(location.search).has('account')){
  const id=sessionStorage.getItem('editor-owner')
  const {data:{user}}=await dbClient.auth.getUser()
  if(!id||user?.id!==id){location.replace('signin.html');return}
  dbClient.auth.onAuthStateChange((event,session)=>{
   if(event==='SIGNED_OUT'||session?.user.id!==id){
    sessionStorage.removeItem('draft/account/'+id)
    sessionStorage.removeItem('draft/account/'+id+'/backup')
    sessionStorage.removeItem('editor-owner')
    if(sessionStorage.getItem('humansdb-account-deleted'))return
    location.replace('signin.html')
   }
  })
  document.querySelector('.intro').textContent='Edits stay in this tab. Use Private sync to save a draft or publish to update your public CV.'
  document.querySelector('#editor>small').hidden=true
 }
 for(const name of ['editor','publish','cloud']){
  const script=document.createElement('script')
  script.src=name+'.js';script.async=false;document.body.append(script)
 }
})()
