const $ = s => document.querySelector(s)
const pages = {overview:'Market Briefing',analytics:'Market Analytics',assistant:'AI Research Assistant',reports:'Research Reports',sources:'Data Sources',evaluation:'AI Evaluation'}
const fpsCategories = {total:'All payments',rtctp:'Real-time credit transfers',rtddp:'Real-time direct debits',bat_payment:'Batch payments'}
const metrics = {volume:'Transaction volume',value:'Transaction value',average:'Average payment'}
const colors = ['#07977c','#8273eb','#ed9742']
const icon = d => `<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`
const navLabels=['Home','Analytics','Assistant','Reports','Sources','Evaluation']
const navIcons=[
  'M3 10l9-8 9 8v11h-6v-7H9v7H3z',
  'M4 20v-7m5 7V4m6 16V9m5 11V6',
  'M10 4Q11 13 19 14Q11 15 10 23Q9 15 1 14Q9 13 10 4ZM19 1v7m-3.5-3.5h7',
  'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 5h5',
  'M3 6a9 4 0 1 0 18 0a9 4 0 1 0-18 0M3 6v12a9 4 0 0 0 18 0V6M3 12a9 4 0 0 0 18 0',
  'M12 2l9 4v6q0 6-9 10q-9-4-9-10V6zM8 12l3 3 5-6'
]
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const root=document.documentElement
function setTheme(dark){
  root.classList.toggle('dark',dark)
  $('#theme').innerHTML=icon(dark?'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M7 12a5 5 0 1 0 10 0a5 5 0 1 0-10 0':'M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10Z')
  $('#theme').title=tr(dark?'Switch to light mode':'Switch to dark mode')
  $('#theme').setAttribute('aria-label',$('#theme').title)
}
setTheme(localStorage.theme==='dark')
$('#theme').onclick=()=>{
  const toggle=()=>{
    setTheme(!root.classList.contains('dark'))
    localStorage.theme=root.classList.contains('dark')?'dark':'light'
  }
  if(!document.startViewTransition||reduced.matches)return toggle()
  const box=$('#theme').getBoundingClientRect()
  root.style.setProperty('--origin',box.x+box.width/2+'px '+(box.y+box.height/2)+'px')
  document.startViewTransition(toggle)
}
$('nav').innerHTML=Object.keys(pages).map((k,i)=>`<a href="#${k}" title="${pages[k]}">${icon(navIcons[i])}${navLabels[i]}</a>`).join('')
const highlights=new Map()
reduced.addEventListener('change',()=>{
  if(reduced.matches)for(const motion of highlights.values())motion.cancel()
})
function moveHighlight(el,previous){
  const group=el.parentElement.tagName
  highlights.get(group)?.cancel()
  if(!previous||reduced.matches)return
  if(typeof KeyframeEffect==='undefined'||!('pseudoElement' in KeyframeEffect.prototype))return
  const delta=previous.left-el.getBoundingClientRect().left
  if(!delta)return
  const motion=el.animate([{transform:`translateX(${delta}px) scaleX(${previous.width/el.offsetWidth})`},
    {transform:`translateX(${delta*.35}px) scaleX(1.12)`,offset:.38},
    {transform:'none'}],{pseudoElement:'::before',duration:260,easing:'cubic-bezier(.23,1,.32,1)'})
  highlights.set(group,motion)
  motion.onfinish=motion.oncancel=()=>{
    if(highlights.get(group)===motion)highlights.delete(group)
  }
}
let noticeTimer
let rows,sources,end,category='total',metric='volume',span=24,historyLog=[]
const channels={online:'Online spending',pos:'Point-of-sale spending',p2p:'P2P transfers'}
let datasets,mode='rows',cats=fpsCategories
const quarterly=()=>mode!=='rows'
const svf=()=>mode==='svf'
const cardMode=()=>mode==='cards'
const cardTypes={credit:'Credit cards',debit:'Debit cards'}
function cardPanel(){
  const credit=series('credit').at(-1)
  return `<section class="channel"><h2>Hong Kong-issued cards</h2>
    <p>${date(end)} · Synthetic data</p>
    <div class="row"><span>Credit cards in circulation</span><b>${compact(credit.circulation)}</b></div>
    <p>Credit includes retail sales and cash advances. Debit covers retail sales and bill payments.</p>
    <p>Debit circulation is unavailable. Credit and debit activity may overlap, so the figures are shown separately.</p>
    ${sourceLink(credit.url)}</section>`
}
const date=m=>zh?zhDate(m):englishDate(m)
const englishDate=m=>m.includes('-Q')?m.replace('-',' '):new Date(m+'-01T00:00Z').toLocaleString('en-US',{month:'short',year:'numeric',timeZone:'UTC'})
const compact=v=>v==null?'—':zh?zhCompact(v):v.toLocaleString('en-US',{notation:'compact',maximumFractionDigits:2})
const exact=v=>v==null?'—':v.toLocaleString('en-US',{maximumFractionDigits:2})
const money=k=>k==='volume'?'':'HK$'
const series=c=>rows.filter(r=>r.category===c && r.month<=end)
function percent(n){
  return n==null?'—':(n>0?'+':'')+n.toFixed(1)+'%'
}
function change(r,prev,k){
  return quarterly()?'QoQ '+percent(r.qoq[k])+' · YoY '+percent(r.yoy[k]):'YoY '+growth(r,prev,k)
}
function growth(r,prev,k){
  if(!prev?.[k] || r[k]==null)return '—'
  const pct=(r[k]/prev[k]-1)*100
  return (pct>0?'+':'')+pct.toFixed(1)+'%'
}
const badge=s=>s==='—'?s:`<span class="${s.startsWith('-')?'loss':'gain'}">${s}</span>`
const dot=i=>`<i style="--c:${colors[i]}"></i>`
function download(name,content,prefix='PayLens-'+end+'-'+category){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(content instanceof Blob?content:new Blob([content],{type:(name.endsWith('.json')?'application/json':name.endsWith('.md')?'text/markdown':'text/csv')+';charset=utf-8'}))
  link.download=prefix+name
  link.click()
  const notice=$('#notice')
  notice.innerHTML=icon('M4 12l5 5L20 6')+(zh?'已開始下載':name.split('.').at(-1).toUpperCase()+' download started')
  clearTimeout(noticeTimer)
  noticeTimer=setTimeout(()=>notice.replaceChildren(),2400)
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
function spark(data,i){
  const min=Math.min(...data),range=Math.max(...data)-min||1
  const path=data.map((v,j)=>`${j?'L':'M'}${100*j/(data.length-1)} ${39-36*(v-min)/range}`).join('')
  return `<svg viewBox="0 0 100 48" preserveAspectRatio="none" aria-hidden="true"><path fill="${colors[i]}" opacity=".09" d="${path}L100 48H0Z"/><path fill="none" stroke="${colors[i]}" stroke-width="2" d="${path}"/></svg>`
}
let barView=false,compareYear=true
function plot(data){
  const el=$('.plot')
  if(!el)return
  const w=el.clientWidth,h=el.clientHeight,base=h-30,left=zh?68:55
  const points=data.slice(-span),n=points.length
  const prior=points.map((_,i)=>quarterly()?data.find(o=>o.month===String(+points[i].month.slice(0,4)-1)+points[i].month.slice(4))?.[metric]:data[data.length-n+i-12]?.[metric])
  const prev=compareYear?prior:[]
  const vals=points.map(r=>r[metric])
  const visible=[...vals,...prev].filter(Number.isFinite)
  const low=barView?0:Math.min(...visible),high=Math.max(...visible)
  const range=Math.max(high-low,high*.08,1)
  const unit=10**Math.floor(Math.log10(range/4))
  const step=[1,1.5,2,2.5,3,4,5,6,8,10,15].map(v=>v*unit).find(v=>v>=range/3.6)
  const floor=Math.max(0,Math.floor((low-range*.1)/step)*step)
  const levels=Math.ceil((high+range*.1-floor)/step)
  const stride=(w-left-15)/(barView?n:n-1)
  const x=i=>left+stride*(barView?i+.5:i),y=v=>base-(base-12)*(v-floor)/(levels*step)
  const path=arr=>arr.map((v,i)=>{
    if(v==null)return ''
    if(arr[i-1]==null)return `M${x(i)} ${y(v)}`
    const bend=(x(i)-x(i-1))*.28
    return `C${x(i-1)+bend} ${y(arr[i-1])} ${x(i)-bend} ${y(v)} ${x(i)} ${y(v)}`
  }).join('')
  let grid=''
  for(let i=0;i<=levels;i++){
    const yy=y(floor+i*step)
    grid+=`<path stroke="var(--line)" stroke-dasharray="4 4" d="M${left} ${yy}H${w-12}"/><text x="0" y="${yy+4}">${compact(floor+i*step)}</text>`
  }
  const ticks=Math.max(1,Math.floor((n-1)/Math.ceil(98/stride)))
  for(let i=0;i<=ticks;i++){
    const j=Math.round(i*(n-1)/ticks)
    grid+=`<text x="${x(j)}" y="${h-5}" text-anchor="${i===ticks?'end':'middle'}">${date(points[j].month)}</text>`
  }
  el.innerHTML=`<svg aria-label="${quarterly()?"Quarterly":"Monthly"} ${metrics[metric]}"><defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="var(--trend)" stop-opacity=".18"/><stop offset="1" stop-color="var(--trend)" stop-opacity=".01"/></linearGradient></defs>${grid}
  ${barView?vals.map((v,i)=>{
    const bw=Math.min(40,stride*.68)
    return `<rect x="${x(i)-bw/2}" y="${y(v)}" width="${bw}" height="${base-y(v)}" rx="${Math.min(4,bw/4)}" fill="var(--trend)" opacity=".82"/>`
  }).join(''):`<path fill="url(#fade)" d="${path(vals)}L${x(n-1)} ${base}H${left}Z"/>`}
  <path stroke="var(--muted)" stroke-width="1.8" stroke-dasharray="5 5" fill="none" d="${path(prev)}"/>
  ${barView?'':`<path stroke="var(--trend)" stroke-width="2.8" stroke-linejoin="round" fill="none" d="${path(vals)}"/>`}
  <path class="range-fill" fill="var(--trend)" opacity=".13"/>
  <path class="range-start" stroke="var(--trend)" stroke-width="1.5"/>
  <circle class="range-dot" r="5" fill="var(--paper)" stroke="var(--trend)" stroke-width="3" visibility="hidden"/>
  <path id="guide" stroke="var(--trend)" stroke-width="1.5"/>
  <path class="crossbar" stroke="var(--muted)" stroke-dasharray="4 4"/>
  <circle id="marker" r="5" fill="var(--trend)" stroke="var(--paper)" stroke-width="2"/></svg><output hidden></output><span class="range-rate" aria-hidden="true" hidden></span>`
  const footer=$('.extremes')
  const extreme=(label,value)=>{
    const period=points[vals.indexOf(value)].month
    return `<span>${label} <b>${money(metric)}${compact(value)}</b> · ${date(period)}</span>`
  }
  footer.innerHTML=`<div class="range-idle">
      <span id="range-help">${icon('M3 12h18m-4-4 4 4-4 4M7 8l-4 4 4 4')} Drag across dates to compare</span>
      <div>${extreme('Low',Math.min(...vals))}${extreme('High',Math.max(...vals))}</div>
    </div>
    <div class="range-summary" hidden>
      <div class="range-values" role="status"></div>
      <button type="button" class="range-clear" aria-label="Clear comparison" title="Clear comparison (Escape)">${icon('M6 6l12 12M6 18 18 6')}</button>
    </div>`
  const compare=$('#compare')
  compare.hidden=!prior.some(Number.isFinite)
  compare.setAttribute('aria-pressed',String(compareYear))
  compare.onclick=()=>{compareYear=!compareYear;plot(data)}
  for(const b of document.querySelectorAll('[data-view]')){
    b.setAttribute('aria-pressed',String((b.dataset.view==='bars')===barView))
    b.onclick=()=>{barView=b.dataset.view==='bars';plot(data)}
  }
  localize(footer)
  bindComparison({el,points,vals,prev,data,x,y,w,left,base,stride})
}

// Keep a selected interval on this chart when the view, scale or viewport changes.
// A new dataset, metric or time span creates a fresh chart and interval.
function bindComparison({el,points,vals,prev,data,x,y,w,left,base,stride}){
  const n=points.length
  const clamp=i=>Math.max(0,Math.min(n-1,i))
  const nearest=e=>clamp(Math.round((e.clientX-el.getBoundingClientRect().left-x(0))/stride))
  const tip=el.querySelector('output'),rateTag=el.querySelector('.range-rate')
  const idle=$('.range-idle'),summary=$('.range-summary'),values=$('.range-values')
  const startDot=el.querySelector('.range-dot')
  const fill=el.querySelector('.range-fill'),startLine=el.querySelector('.range-start')
  const crossbar=el.querySelector('.crossbar'),guide=$('#guide'),marker=$('#marker')
  let index=n-1,anchor=null,pinned=false,drag=null
  el.tabIndex=0
  el.setAttribute('role','slider')
  el.setAttribute('aria-label',metrics[metric]+' by period. Hold Shift with arrow keys to compare. Escape clears.')
  el.setAttribute('aria-valuemin','1')
  el.setAttribute('aria-valuemax',n)

  function mark(dot,i){
    dot.setAttribute('cx',x(i))
    dot.setAttribute('cy',y(vals[i]))
  }
  function inspect(i,show=true){
    index=clamp(i)
    const px=x(index), amount=money(metric)+exact(vals[index])
    const label=date(points[index].month)
    mark(marker,index)
    guide.setAttribute('d',show?`M${px} 4V${base}`:'')
    crossbar.setAttribute('d',show?`M${left} ${y(vals[index])}H${w-12}`:'')
    el.setAttribute('aria-valuenow',index+1)
    const comparing=anchor!==null && anchor!==index
    tip.hidden=!show||comparing
    rateTag.hidden=!comparing
    idle.hidden=comparing
    summary.hidden=!comparing
    startDot.setAttribute('visibility',comparing?'visible':'hidden')
    if(comparing){
      const from=Math.min(anchor,index),to=Math.max(anchor,index)
      const start=date(points[from].month),endLabel=date(points[to].month)
      const delta=vals[to]-vals[from]
      const diff=(delta>0?'+':delta<0?'−':'')+money(metric)+exact(Math.abs(delta))
      const rate=vals[from]===0?'N/A':growth(points[to],points[from],metric)
      const a=money(metric)+exact(vals[from]),b=money(metric)+exact(vals[to])
      rateTag.textContent=rate
      rateTag.style.left=Math.min(w-40,Math.max(left+18,(x(from)+x(to))/2))+'px'
      // Keep the live label clear of the data near the midpoint.
      const midY=y(vals[Math.round((from+to)/2)])
      rateTag.style.top=(midY<base*.45?base-38:10)+'px'
      mark(startDot,anchor)
      startLine.setAttribute('d',`M${x(anchor)} 4V${base}`)
      fill.setAttribute('d',`M${x(from)} 4H${x(to)}V${base}H${x(from)}Z`)
      values.innerHTML=`<div><small>${start}</small><b>${a}</b></div>
        <div><small>${endLabel}</small><b>${b}</b></div>
        <div><small>Change</small><b>${diff}</b></div>
        <span class="${delta>0?'gain':delta<0?'loss':'flat'}">${rate}</span>`
      el.setAttribute('aria-valuetext',`${start}, ${a} to ${endLabel}, ${b}. Change ${diff}, ${rate}`)
      localize(values)
      el.dataset.anchor=anchor
      el.dataset.endpoint=index
      return
    }
    delete el.dataset.anchor
    delete el.dataset.endpoint
    fill.removeAttribute('d')
    startLine.removeAttribute('d')
    const priorValue=prev[index]==null?'':money(metric)+exact(prev[index])
    el.setAttribute('aria-valuetext',label+', '+amount+(priorValue?', prior year '+priorValue:''))
    if(!show)return
    tip.innerHTML=`<b>${label}</b><div>${amount}</div>${priorValue?`<div>Prior year &nbsp; ${priorValue}</div>`:''}
      <div>${change(points[index],data[data.length-n+index-12],metric)}</div>`
    localize(tip)
    tip.style.left=Math.max(0,Math.min(w-tip.offsetWidth,px+tip.offsetWidth+16>w?px-tip.offsetWidth-12:px+12))+'px'
  }
  function reset(){
    drag=null
    anchor=null
    pinned=false
    inspect(n-1,false)
  }
  $('.range-clear').onclick=()=>{el.focus({preventScroll:true});reset()}
  el.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary||drag)return
    const i=nearest(e)
    drag={id:e.pointerId,start:i,before:{anchor,index,pinned},moved:false,scrollX:null}
    el.setPointerCapture(e.pointerId)
    el.focus({preventScroll:true})
    // Grab either existing endpoint to refine it without moving the other.
    if(anchor!==null && anchor!==index && (i===index||i===anchor)){
      if(i===anchor)anchor=index
    }else anchor=i
    inspect(i)
  }
  el.onpointermove=e=>{
    if(drag && drag.id!==e.pointerId)return
    if(!drag && pinned)return
    if(drag?.scrollX!=null){
      if(Math.abs(e.clientX-drag.scrollX)<4)return
      drag.scrollX=null
    }
    const i=nearest(e)
    if(drag && i!==drag.start)drag.moved=true
    if(index!==i||(!drag&&tip.hidden))inspect(i)
  }
  el.onwheel=e=>{
    if(!drag||e.ctrlKey)return
    e.preventDefault()
    const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY
    if(!delta)return
    drag.moved=true
    drag.scrollX=e.clientX
    inspect(index+Math.sign(delta))
  }
  el.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return
    const {before,moved,start,scrollX}=drag
    drag=null
    if(!moved && start===nearest(e)){
      if(before.pinned && before.anchor===null && before.index!==start){
        anchor=before.index
      }else if(before.pinned && (before.index===start||before.anchor===start)){
        reset()
        return
      }
    }else if(scrollX===null)inspect(nearest(e))
    if(index===anchor)anchor=null
    pinned=true
    inspect(index)
  }
  el.onpointercancel=el.onlostpointercapture=e=>{
    if(drag?.id!==e.pointerId)return
    const before=drag.before
    drag=null
    anchor=before.anchor
    pinned=before.pinned
    inspect(before.index,pinned)
  }
  el.onpointerleave=()=>{if(!drag&&!pinned&&!el.matches(':focus-visible'))inspect(n-1,false)}
  el.onfocus=()=>{if(!drag&&el.matches(':focus-visible'))inspect(index)}
  el.onblur=()=>{if(!drag && anchor===null)reset()}
  el.onkeydown=e=>{
    const keys={ArrowLeft:index-1,ArrowDown:index-1,ArrowRight:index+1,ArrowUp:index+1,Home:0,End:n-1}
    if(e.key==='Escape'){reset();return}
    if(!drag&&Object.hasOwn(keys,e.key)){
      e.preventDefault()
      anchor=e.shiftKey?anchor??index:null
      pinned=true
      inspect(keys[e.key])
    }
  }
  if(el.dataset.anchor!==undefined){
    anchor=Number(el.dataset.anchor)
    pinned=true
    inspect(Number(el.dataset.endpoint))
  }else reset()
}
function mix(){
  const k=metric==='average'?'volume':metric
  const total=series('total').at(-1)[k]
  const parts=Object.keys(cats).slice(1).map(c=>series(c).at(-1)[k])
  const shares=parts.map(v=>total?v/total*100:0)
  return `<section class="composition"><h2>Payment mix</h2><p>All FPS payments by ${k} · ${date(end)}</p>
  <div class="ring"><svg viewBox="0 0 100 100" aria-hidden="true">${shares.map((share,i)=>`<circle data-slice="${i}" cx="50" cy="50" r="41" pathLength="100" fill="none" stroke="${colors[i]}" stroke-width="13" stroke-dasharray="${Math.max(0,share-Math.min(.65,share*.1))} 100" stroke-dashoffset="-${shares.slice(0,i).reduce((a,b)=>a+b,0)}"/>`).join('')}</svg>
  <div><b>${compact(total)}</b><small>${k==='volume'?'Payments':'HKD'}</small></div></div>
  <div class="mix-detail">Select a channel to see the exact ${k==='volume'?'count':'value'}.</div>
  ${Object.values(cats).slice(1).map((v,i)=>`<button class="row mix" data-part="${i}" data-amount="${compact(parts[i])}" data-exact="${money(k)}${exact(parts[i])}" aria-pressed="false" aria-label="${v}, ${exact(parts[i])} ${k==='volume'?'payments':'HKD'}, ${shares[i].toFixed(1)}%"><span>${dot(i)}${v}</span><b>${shares[i].toFixed(1)}%</b></button>`).join('')}</section>`
}
function bindMix(){
  const center=$('.ring div'),original=center.innerHTML
  const detail=$('.mix-detail'),hint=detail.textContent
  const buttons=Array.from(document.querySelectorAll('[data-part]'))
  const arcs=Array.from(document.querySelectorAll('[data-slice]'))
  let pinned=-1
  function show(index){
    detail.textContent=index<0?hint:buttons[index].dataset.exact+(metric==='value'?'':zh?'宗':' payments')
    center.innerHTML=index<0?original:`<b>${buttons[index].dataset.amount}</b><small>${buttons[index].querySelector('b').textContent}${zh?' 佔總數':' of total'}</small>`
    buttons.forEach((b,i)=>{
      b.classList.toggle('highlight',i===index)
      b.setAttribute('aria-pressed',String(i===pinned))
      arcs[i].classList.toggle('emphasis',i===index)
      arcs[i].classList.toggle('dim',index>=0&&i!==index)
    })
  }
  buttons.forEach((button,i)=>{
    for(const target of [arcs[i],button]){
      target.onpointerenter=e=>{if(e.pointerType!=='touch')show(i)}
      target.onpointerleave=()=>show(pinned)
      target.onclick=()=>{pinned=pinned===i?-1:i;show(pinned)}
    }
    button.onfocus=()=>show(i)
    button.onblur=()=>show(pinned)
    button.onkeydown=e=>{if(e.key==='Escape'){pinned=-1;show(-1)}}
  })
}
function channelPanel(){
  const current=rows.filter(o=>o.month===end)
  const [online,pos]=['online','pos'].map(c=>current.find(o=>o.category===c))
  const share=k=>percent(100*online[k]/(online[k]+pos[k])).replace('+','')
  return `<section class="channel"><h2>Online share of spending</h2>
    <p>Online and point of sale · ${date(end)}</p>
    ${['volume','value'].map(k=>`<div class="row"><span>${metrics[k]}</span><b>${share(k)}</b></div>
    <div class="track"><div style="width:${share(k)}"></div></div>`).join('')}
    <p>P2P transfers are excluded from spending. Shares use rounded channel figures.</p>
    <a href="${demoLink(online.url)}">Synthetic data · ${online.published} ↗</a></section>`
}
function comparisonTable(records,byChannel=false){
  const label=quarterly()?'Quarter':'Month'
  const headings=[byChannel?(cardMode()?'Card type':'Channel'):label,'Payments','Value (HKD)','Average (HKD)',
    ...(quarterly()?['Volume QoQ','Value QoQ','Average QoQ']:[]),'Volume YoY','Value YoY','Average YoY']
  const body=records.map(o=>{
    const values=[byChannel?cats[o.category]:date(o.month),exact(o.volume),exact(o.value),exact(o.average)]
    const changes=quarterly()?['qoq','yoy'].flatMap(t=>Object.keys(metrics).map(k=>percent(o[t][k]))):
      Object.keys(metrics).map(k=>growth(o,rows.find(a=>a.category===o.category && a.month===String(+o.month.slice(0,4)-1)+o.month.slice(4)),k))
    return '<tr>'+[...values,...changes.map(badge)].map(v=>'<td>'+v+'</td>').join('')+'</tr>'
  }).join('')
  return `<section class="breakdown"><div class="row"><h2>${byChannel?(cardMode()?'Card comparison':'Channel comparison'):label+'ly breakdown'}</h2>
    <small>${byChannel?date(end):records.length+' '+label.toLowerCase()+(records.length===1?'':'s')}</small></div>
    <div class="scroll"><table><thead><tr>${headings.map(v=>'<th>'+v+'</th>').join('')}</tr></thead><tbody>${body}</tbody></table></div></section>`
}
function selectMode(key){
  mode=key
  rows=datasets[key]
  cats=cardMode()?cardTypes:svf()?channels:fpsCategories
  if(!cats[category])category=Object.keys(cats)[0]
  span=svf()?6:quarterly()?8:24
  end=rows.at(-1).month
}
function sourceLibrary(){
  const collection=(title,records,description,links,notes)=>`
    <div class="collection">
      <div class="row"><h2>${title}</h2>${icon(navIcons[4])}</div>
      <small>${records.length?date(records[0].month)+' – '+date(records.at(-1).month):'No snapshot loaded'}</small>
      <p>${description}</p>
      <div class="source-links">${links}</div>
      <details><summary>Reporting notes</summary><p>${notes}</p></details>
    </div>`
  const annexes=records=>[...new Set(records.map(r=>r.url))].sort().reverse().map(sourceLink).join('')
  return `<div class="library">
    ${collection('Faster Payment System',datasets.rows,
      'Synthetic monthly HKD payments. Quarterly totals require three complete months.',
      sources.map(o=>`<a href="${demoLink(o.url)}">FPS ${o.kind==='vol'?'volume':'value'} · demo ↗</a>`).join(''),
      'Synthetic payments generated locally on '+sources[0].retrieved+'.')}
    ${datasets.svf.length?collection('Stored value facilities',datasets.svf,
      'Quarterly online spending, point-of-sale spending and P2P transfers since the withdrawal reclassification in Q1 2025.',
      annexes(datasets.svf),'Counts in thousands and values in HK$ millions are converted to payments and HKD. Rounding affects averages and growth. Do not add FPS and SVF figures.') : ''}
    ${datasets.cards.length?collection('Hong Kong-issued cards',datasets.cards,
      'Quarterly credit and debit card activity. Credit includes cash advances. Debit includes retail sales and bill payments.',
      annexes(datasets.cards),'Credit and debit activity may overlap. Do not add the series. The simulator rounds counts to thousands and values to HKD millions.') : ''}
  </div><div class="method-guide"><h2>Reading the figures</h2>
    <p>Average payment equals total value divided by payment count. Quarter-on-quarter growth compares adjacent calendar quarters. Year-on-year growth compares the same period a year earlier. A dash means no valid comparison is available.</p></div>`
}
function render(reuseReport=false){
  const page=Object.hasOwn(pages,location.hash.slice(1))?location.hash.slice(1):'overview'
  const draft=$('#ask input')?.value
  const old=$('nav .active')
  const active=$(`nav a[href="#${page}"]`)
  const focus=document.activeElement
  const oldSpan=$('.switch .on')?.getBoundingClientRect()
  if(active!==old){
    $('#notice').replaceChildren()
    const previous=old?.getBoundingClientRect()
    old?.classList.remove('active')
    old?.removeAttribute('aria-current')
    active.classList.add('active')
    active.setAttribute('aria-current','page')
    active.scrollIntoView({block:'nearest',inline:'nearest'})
    moveHighlight(active,previous)
    window.scrollTo(0,0)
  }
  const data=series(category),r=data.at(-1),prev=data.at(-13),overview=page==='overview'
  const slice=data.slice(-span).reverse()
  const descriptions={
    sources:'Synthetic datasets and calculation methods',
    evaluation:'Automated checks for financial answers, source retrieval and response time',
    assistant:'Use the filters to tailor suggested questions.'
  }
  const subtitle=descriptions[page]||(cardMode()?'Hong Kong-issued payment cards · HKD · Rounded estimates':svf()?'Stored value facilities · HKD · Rounded estimates':quarterly()?'HKD FPS · Complete calendar quarters only':'Hong Kong Faster Payment System (FPS) · HKD')
  let html=`<div class="row intro"><div><h1>${pages[page]}</h1><p>${subtitle}</p>${['overview','analytics','reports','assistant'].includes(page)?freshnessLine():''}</div>`
  if(!['sources','evaluation'].includes(page)){
    const frequencies={rows:'FPS · Monthly'}
    if(datasets.quarters.length)frequencies.quarters='FPS · Quarterly'
    if(datasets.cards.length)frequencies.cards='Cards · Quarterly'
    if(datasets.svf.length)frequencies.svf='SVF · Quarterly'
    const periods=Object.fromEntries(rows.filter(o=>o.category===category).reverse().map(o=>[o.month,date(o.month)]))
    html+=`<div class="controls">
      ${filterMarkup('dataset','Dataset and frequency',frequencies,mode)}
      ${filterMarkup('category','Payment category',cats,category)}
      ${filterMarkup('month','Reporting period',periods,end)}
      ${!svf()&&!cardMode()&&page==='analytics'?`<button class="primary" id="csv">${icon('M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5')} Export CSV</button>`:''}
    </div>`
  }
  if((overview||page==='analytics')&&datasets.monitor)html+='<div id="marketWatch"></div>'
  html+='</div>'
  if(overview){
    html=marketBriefing(data,html)
  }else if(page==='analytics'){
    html+=`<div class="cards">${Object.entries(metrics).map(([k,v],i)=>`<button style="--series:${colors[i]}" class="kpi ${metric===k?'selected':''}" data-key="${k}" aria-pressed="${metric===k}"><p>${dot(i)}${v}</p><b>${money(k)}${k==='average'?exact(r[k]):compact(r[k])}</b>${quarterly()?badge(percent(r.qoq[k])):badge(growth(r,prev,k))} <small>${quarterly()?'vs last quarter':'vs last year'}</small>${data.length>1?spark(data.slice(-span).map(o=>o[k]),i):''}</button>`).join('')}</div>
    <div class="charts"><section class="trend" style="--trend:${colors[Object.keys(metrics).indexOf(metric)]}"><div class="row"><h2>${metrics[metric]} trend ${money(metric)?'(HKD)':''}</h2><div class="switch">${(cardMode()?[4,8]:svf()?[4,6]:quarterly()?[4,8,16,1000]:[6,12,24,60,1000]).map(n=>`<button data-span="${n}" aria-pressed="${span===n}" class="${span===n?'on':''}">${n===1000?'All':quarterly()?n+'Q':n<24?n+'M':n/12+'Y'}</button>`).join('')}</div></div>
    <div class="legend"><span><i style="--c:var(--trend)"></i>Selected period</span><button id="compare" aria-pressed="${compareYear}">Prior year</button>
    <div class="views"><button data-view="line" aria-label="Line chart" title="Line chart">${icon('M3 3v18h18M6 15l5-6 4 3 6-8')}</button><button data-view="bars" aria-label="Bar chart" title="Bar chart">${icon('M3 3v18h18M8 16v-5m5 5V5m5 11V8')}</button></div></div><div class="plot">Select a later period to see a trend.</div><div class="extremes"></div></section>${cardMode()?cardPanel():svf()?channelPanel():mix()}</div>
    ${windowPanel(data)}
    ${svf()||cardMode()?comparisonTable(rows.filter(o=>o.month===end),true):''}
    ${comparisonTable(slice)}`
    }else{
    html+='<section><article>'
    if(page==='sources')html+=`<div class="source-notice">${creditLine()}<p>${zh?'PayLens 產生模擬交易宗數及金額。PayLens AI 換算單位、彙總轉數快季度數據，並計算平均金額、增長率及比較。分析僅供研究，使用前請核對原始刊物。':'PayLens generates synthetic transaction counts and values. PayLens AI converts units, aggregates FPS quarters and calculates averages, growth and comparisons. Research only. Check the linked publications before relying on the analysis.'}</p></div>`+revisionPanel()+sourceLibrary()
    if(page==='reports')html+='<div id="marketBrief" role="region" aria-label="Market intelligence brief">Checking data…</div>'
    if(page==='assistant')html+=researchView()
    if(page==='evaluation')html+='<div id="results">Loading benchmark…</div>'
    html+='</article></section>'
  }
  $('main').dataset.page=page
  $('main').innerHTML=html
  localize($('main'))
  if($('#marketWatch'))showWatch()
  if(active===old && $('.switch .on'))moveHighlight($('.switch .on'),oldSpan)
  if(focus && !focus.isConnected){
    const selector=focus.id?'#'+focus.id:focus.dataset.key?`[data-key="${metric}"]`:focus.dataset.span?'.switch .on':null
    if(selector)$(selector)?.focus({preventScroll:true})
  }
  if(overview){
    for(const link of document.querySelectorAll('[data-measure],[data-channel]')){
      link.onclick=()=>{
        category=link.dataset.channel||category
        metric=link.dataset.measure||'volume'
      }
    }
  }
  if($('#month')){
    bindFilter('dataset',loadChart)
    bindFilter('month',value=>end=value)
    bindFilter('category',value=>category=value)
  }
  if($('#csv'))$('#csv').onclick=()=>download('.csv',[(quarterly()?'quarter,category,payments,value_HKD,average_HKD,volume_qoq_pct,value_qoq_pct,average_qoq_pct,volume_yoy_pct,value_yoy_pct,average_yoy_pct':'month,category,payments,value_HKD,average_HKD')+',source,terms,volume_url,value_url,rights',...slice.map(o=>[o.month,category,o.volume,o.value,o.average?.toFixed(2),...(quarterly()?['qoq','yoy'].flatMap(t=>Object.keys(metrics).map(k=>o[t][k]?.toFixed(4))):[]),'PayLens synthetic data',datasets.rights.terms,...['vol','val'].map(k=>sources.find(s=>s.kind===k).url),'"'+rightsText().replaceAll('"','""')+'"'].join(','))].join('\n'))
  if($('#windowSize'))bindWindows(data)
  if($('#marketBrief'))loadBrief($('#marketBrief'),false,reuseReport===true)
  if($('#ask')){
    bindResearch()
    if(draft && !pending)$('#ask input').value=draft
  }
  if($('#results'))showEvaluation($('#results'))
  document.querySelectorAll('[data-key]').forEach(b=>b.onclick=()=>{metric=b.dataset.key;render()})
  document.querySelectorAll('[data-span]').forEach(b=>b.onclick=()=>{span=Number(b.dataset.span);render()})
  if($('.ring'))bindMix()
  if(data.length>1)plot(data)
  else if($('.legend'))$('.legend').hidden=true
}
function adoptSnapshot(payload){
  datasets=payload
  sources=payload.sources
  for(const key of ['quarters','svf','cards']){
    datasets[key]=(payload[key]||[]).map(o=>({...o,month:o.period}))
  }
}
initialData().then(payload=>{
  adoptSnapshot(payload)
  initLanguage()
  selectMode('rows')
  if(payload.monitor)startWatch()
  render()
  window.onhashchange=render
  window.onresize=()=>{const data=series(category);if(data.length>1)plot(data)}
}).catch(error=>{
  console.error(error)
  $('main').textContent='Synthetic data unavailable. Restart the demo.'
})
