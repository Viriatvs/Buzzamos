const el=id=>document.getElementById(id)
const base='/admin/capacity/'
const colors=['#7eead2','#f8c56d','#bd9cff','#82baff']
const fields=['cpu','memory','lag','response']
function cards(id,items){
  el(id).replaceChildren(...items.map(([name,value],i)=>{
    const card=document.createElement('article')
    const label=document.createElement('span')
    label.textContent=name
    if(id==='metrics')label.style.color=colors[i]
    const number=document.createElement('strong')
    number.textContent=value
    card.append(label,number)
    return card
  }))
}
function graph(history,settings){
  const canvas=el('chart')
  canvas.width=canvas.clientWidth*2
  canvas.height=260
  const ctx=canvas.getContext('2d')
  ctx.strokeStyle='#515c8e'
  for(const y of [20,130,240]){
    ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(canvas.width,y);ctx.stroke()
  }
  fields.forEach((key,i)=>{
    ctx.beginPath()
    ctx.strokeStyle=colors[i]
    ctx.lineWidth=4
    history.forEach((point,j)=>ctx.lineTo(canvas.width*(300-history.length+j)/299,240-220*Math.min(1.08,point[key]/settings[key])))
    ctx.stroke()
  })
}
async function refresh(){
  try{
    const response=await fetch(base+'status')
    if(!response.ok)throw Error()
    const s=await response.json(),cfg=s.settings,last=s.history.at(-1)
    el('error').textContent=''
    el('state').textContent=s.state
    el('state').dataset.warn=s.state!=='Healthy'
    el('rooms').textContent=s.rooms+' / '+cfg.rooms+' rooms'
    el('available').textContent=s.available+' slots available'
    el('load').max=cfg.rooms
    el('load').value=s.rooms
    el('reason').textContent=s.pressure?s.pressure+' protection active. New rooms are waiting.':s.available?'Accepting new rooms':'New rooms will join the queue.'
    cards('counts',[['Connected hosts',s.hosts],['Connected players',s.players],['Waiting groups',s.waiting],['Rooms cleaned up',s.expired]])
    cards('metrics',[['CPU · one core',(last?.cpu??'—')+'%'],['Memory',(last?.memory??'—')+' MiB'],['Event loop p99',(last?.lag??'—')+' ms'],['Command p95',(last?.response??'—')+' ms']])
    graph(s.history,cfg)
    el('updated').textContent='Updated '+new Date().toLocaleTimeString()
    el('limits').textContent='Thresholds · '+cfg.cpu+'% CPU / '+cfg.memory+' MiB / '+cfg.lag+' ms loop delay / '+cfg.response+' ms command processing'
    el('cleanup').textContent='Cleanup after '+cfg.absent/1000+' seconds without a host or '+cfg.idle/1000+' seconds in an idle lobby, paused game or results screen.'
    if(document.activeElement!==el('limit'))el('limit').value=cfg.rooms
  }catch{
    el('state').textContent='Offline'
    el('error').textContent='Unable to refresh. Values may be out of date.'
  }
}
el('form').onsubmit=async event=>{
  event.preventDefault()
  const rooms=el('limit').valueAsNumber
  try{
    const response=await fetch(base+'limit',{method:'PUT',headers:{'Content-Type':'application/json','X-Buzz-Capacity':'1'},body:JSON.stringify({rooms})})
    if(!response.ok)throw Error()
    el('result').textContent='Limit set to '+rooms+' rooms.'
    await refresh()
  }catch{el('result').textContent='Could not apply the new limit.'}
}
async function poll(){await refresh();setTimeout(poll,2000)}
poll()
