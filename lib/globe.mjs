import {geoOrthographic,geoPath,geoGraticule10,geoDistance} from 'd3-geo'
import {feature,mesh} from 'topojson-client'
import atlas from 'world-atlas/countries-110m.json'
const land=feature(atlas,atlas.objects.land), borders=mesh(atlas,atlas.objects.countries,(a,b)=>a!==b)
const $=s=>document.querySelector(s),canvas=$('canvas'),ctx=canvas.getContext('2d')
const projection=geoOrthographic().precision(.4),path=geoPath(projection,ctx),grid=geoGraticule10()
let lon=-95,lat=26,places=[],selected,drag,frame,loaded=false
const count=(n,label,plural=label+'s')=>n.toLocaleString()+' '+(n===1?label:plural)
function schedule(){
 if(!frame)frame=requestAnimationFrame(draw)
}
function draw(){
 frame=0
 const w=canvas.clientWidth,h=canvas.clientHeight,r=.455*h,cx=w/2,cy=h/2
 const ratio=Math.min(devicePixelRatio||1,2)
 if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)
 }
 ctx.setTransform(ratio,0,0,ratio,0,0)
 ctx.clearRect(0,0,w,h)
 projection.scale(r).translate([cx,cy]).rotate([-lon,-lat])
 const globe={type:'Sphere'}
 function paint(shape,fill,stroke,width=.6){
  ctx.beginPath();path(shape)
  if(fill){ctx.fillStyle=fill;ctx.fill()}
  if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke()}
 }
 ctx.save()
 ctx.shadowColor='#25253724';ctx.shadowBlur=32;ctx.shadowOffsetY=10
 paint(globe,'#fafafa');ctx.restore()
 paint(grid,null,'#dcdce3')
 paint(land,'#d3d4db','#989ba6')
 ctx.save();ctx.clip()
 ctx.fillStyle='#8e909b'
 for(let y=cy-r;y<cy+r;y+=4)for(let x=cx-r;x<cx+r;x+=4)ctx.fillRect(x,y,1.45,1.45)
 ctx.restore()
 paint(borders,null,'#fafafa',.9)
 const shade=ctx.createRadialGradient(cx-r*.22,cy-r*.25,0,cx,cy,r)
 shade.addColorStop(0,'#ffffff30');shade.addColorStop(.74,'#ffffff00');shade.addColorStop(1,'#37374722')
 paint(globe,shade,'#b7b9c2',1)
 for(const place of places){
  const pin=place.pin
  pin.hidden=geoDistance(place.coords,[lon,lat])>=Math.PI/2
  if(pin.hidden)continue
  const [x,y]=projection(place.coords)
  pin.style.left=x+'px';pin.style.top=y+'px'
  const tag=pin.querySelector('span')
  tag.hidden=place.id!==selected||y<62
  tag.style.left=12+Math.max(0,84-x)-Math.max(0,84-w+x)+'px'
  pin.style.zIndex=place.id===selected?2:1
 }
}
function focusPlace(place){
 selected=place?.id
 const [x,y]=place?.coords||[-95,26]
 lon=x+12;lat=Math.min(76,Math.max(-76,y-6))
 for(const p of places)p.row.setAttribute('aria-pressed',p===place)
 schedule()
}
function rotate(x,y){
 lon=(lon+x)%360;lat=Math.max(-88,Math.min(88,lat+y));schedule()
}
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=e}
canvas.onpointermove=e=>{
 if(!drag||drag.pointerId!==e.pointerId)return
 const speed=135/canvas.clientHeight
 rotate((drag.clientX-e.clientX)*speed,(e.clientY-drag.clientY)*speed)
 drag=e
}
canvas.onlostpointercapture=()=>drag=null
canvas.onkeydown=e=>{
 const step={ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,10],ArrowDown:[0,-10]}[e.key]
 if(step){e.preventDefault();rotate(...step)}
}
$('#west').onclick=()=>rotate(-25,0)
$('#east').onclick=()=>rotate(25,0)
$('#reset').onclick=()=>focusPlace(places[0])
new ResizeObserver(schedule).observe(canvas)
function add(parent,type,text,cls=''){
 const node=document.createElement(type)
 node.textContent=text;node.className=cls;parent.append(node);return node
}
function display(data){
 $('#total').textContent=data.total.toLocaleString()
 $('#countries').textContent=count(data.countries,'country','countries')
 $('#cities').textContent=count(data.places.length,'location')
 $('#fields').replaceChildren()
 for(const [name,n] of Object.entries(data.counts)){
  const pct=data.total?+(100*n/data.total).toFixed(1):0
  const link=add($('#fields'),'a','','field')
  link.href='/humans?field='+name.toLowerCase()
  const stat=add(link,'div',name,'stat')
  add(stat,'b',n+' · '+pct+'%')
  const track=add(link,'div','','track')
  add(track,'div','').style.width=pct+'%'
 }
 $('#places').replaceChildren();$('#pins').replaceChildren()
 places=data.places
 for(const p of places){
  p.row=add($('#places'),'button','','place')
  const label=p.kind==='country'?p.name+' (country)':(p.name||p.city)+', '+p.country+(p.kind==='region'?' (region)':'')
  add(p.row,'span',label)
  add(p.row,'b',p.count)
  p.pin=add($('#pins'),'a',p.count,'pin'+(p.kind==='region'||p.kind==='country'?' broad':''))
  p.pin.href='/humans?'+(typeof p.id==='number'?'city':'place')+'='+encodeURIComponent(p.id)
  p.pin.title='View public CVs in '+label+' · '+count(p.count,'profile')
  p.pin.setAttribute('aria-label',p.pin.title)
  add(p.pin,'span',label)
  p.row.onclick=()=>focusPlace(p)
  p.row.setAttribute('aria-pressed',p.id===selected)
 }
 $('#coverage').textContent=places.length?data.mapped+' of '+data.total+' mapped · Approximate locations':'No public locations to map yet.'
 if(!loaded||!places.some(p=>p.id===selected))focusPlace(places[0])
 else schedule()
 loaded=true
}
let previous='',busy=false
async function refresh(){
 if(document.hidden||busy)return
 busy=true
 try{
  const r=await fetch('/api/world',{cache:'no-store',signal:AbortSignal.timeout(12000)})
  if(!r.ok)throw Error()
  const data=await r.json(),key=JSON.stringify(data)
  if(key!==previous){display(data);previous=key}
  $('#status').textContent='Live · '+new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'})
  $('#status').classList.add('on')
 }catch{
  $('#status').textContent=loaded?'Last known data · Retrying':'Offline · Retrying'
  $('#status').classList.remove('on')
 }finally{busy=false}
}
refresh()
setInterval(refresh,30000)
document.addEventListener('visibilitychange',refresh)
