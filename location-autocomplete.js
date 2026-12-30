// Suggestions are optional, based on a static gazetteer. No location query,
// address, IP geolocation, or GPS request is sent to a lookup service.
function attachLocationAutocomplete(input,country){
 const list=document.createElement('datalist')
 list.id='location-suggestions';input.setAttribute('list',list.id)
 input.setAttribute('autocomplete','off')
 input.after(list)
 const hint=document.createElement('small')
 hint.id='location-hint';hint.className='location-hint'
 hint.textContent='Optional. Choose a country for suggestions, or enter any city, region or broad location. Leave blank to share no city or region.'
 input.setAttribute('aria-describedby',hint.id);list.after(hint)
 let catalog,pending
 const normalize=s=>s.trim().normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
 function draw(){
  list.replaceChildren()
  if(!catalog||!country.value)return
  const data=catalog[country.value]
  if(!data)return
  const q=normalize(input.value),seen=new Set()
  const add=(s,type)=>{
   if(seen.has(s)||list.childElementCount>=20)return
   seen.add(s)
   const opt=document.createElement('option');opt.value=s;opt.label=type;list.append(opt)
  }
  for(const name of data.regions)if(!q||normalize(name).startsWith(q))add(name,'Region')
  if(!q)return
  for(const name of data.cities)if(normalize(name).startsWith(q))add(name,'City')
 }
 async function ensure(){
  if(catalog){draw();return}
  if(!pending)pending=fetch('/locations.json',{cache:'force-cache'}).then(r=>{
   if(!r.ok)throw Error('Location catalog unavailable')
   return r.json()
  }).then(data=>{catalog=data}).catch(()=>{}).finally(()=>{pending=null})
  await pending;draw()
 }
 input.addEventListener('focus',()=>{if(country.value)ensure()})
 input.addEventListener('input',()=>{draw();if(!catalog&&country.value)ensure()})
 country.addEventListener('change',()=>{draw();if(!catalog&&country.value)ensure()})
}
