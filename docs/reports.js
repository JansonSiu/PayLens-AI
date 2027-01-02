// Render the Markdown and printable edition from the same checked snapshot.
const labelChange = key => key==='qoq'?'QoQ':'YoY'
const reportMetrics=['volume','value','average']
function tableNumber(k,n){
  return k==='average'?n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}):compact(n)
}
function reportNumber(k,n){
  return (k==='volume'?'':'HK$')+tableNumber(k,n)
}
function precisionNote(r){
  return ['credit','debit'].includes(r.category)||r.label.startsWith('SVF')?
    (zh?'示範宗數以千宗為單位，金額以百萬港元為單位。平均金額按已四捨五入的總額估算。':'Demo counts and values are rounded to thousands and HKD millions. Average payment is an estimate.'):
    'Large totals are abbreviated to two decimal places.'
}
function reportRows(r){
  return [
    ['Measure',date(r.period),...r.trends.map(t=>labelChange(t.change))],
    ...reportMetrics.map(k=>[metrics[k],reportNumber(k,r.metrics[k]),...r.trends.map(t=>percent(t.rates[k]))])]
}
function peerRows(r){
  return [[['credit','debit'].includes(r.category)?'Card type':'Channel','Payments','Value (HKD)','Average (HKD)'],...r.peers.map(p=>[p.label,...reportMetrics.map(k=>tableNumber(k,p[k]))])]
}
const edition=r=>r.engine==='rag'?'Local Qwen · Review draft':'Baseline · Calculated brief'
const disclaimer='Average size equals total value divided by payment count. Growth is calculated before display rounding. Investigative suggestions require additional data.'
function sourceList(r){
  return [...new Set([...r.sources,...(r.documents||[]).map(d=>d.url)])]
}
function markdown(r){
  const table=rows=>[rows[0],rows[0].map(()=>'---'),...rows.slice(1)].map(cols=>'| '+cols.join(' | ')+' |').join('\n')
  return ['# '+r.label+' · '+date(r.period),edition(r)+' · '+r.created.slice(0,10),
    '## '+r.signal,r.summary,r.bridge,table(reportRows(r)),precisionNote(r),
    '## Market context',r.benchmark,table(peerRows(r)),
    '## Historical figures',table([['Period','Payments','HKD','Average HKD'],...r.history.map(o=>[date(o.period),...reportMetrics.map(k=>tableNumber(k,o[k]))])]),
    '## Product implications',r.lens?'Suggested segment · '+r.lens:'',r.implication,r.action,r.question,
    '## Limitations',r.risk,disclaimer,'## Sources',sourceList(r).map((url,i)=>'['+(i+1)+'] '+demoLink(url)).join('\n\n'),
    rightsText()+' ['+(zh?'金管局使用條款':'HKMA terms')+']('+datasets.rights.terms+')'].filter(Boolean).join('\n\n')
}
function reportTable(rows){
  const line=(row,t)=>'<tr>'+row.map(x=>'<'+t+'>'+escapeText(x)+'</'+t+'>').join('')+'</tr>'
  return '<div class="scroll"><table><thead>'+line(rows[0],'th')+'</thead><tbody>'+rows.slice(1).map(row=>line(row,'td')).join('')+'</tbody></table></div>'
}
function chartBrief(r,key){
  const values=r.history.map(p=>p[key])
  const low=Math.min(...values),high=Math.max(...values)
  const x=i=>values.length===1?50:100*i/(values.length-1)
  const y=v=>high===low?50:82-64*(v-low)/(high-low)
  const line=values.map((v,i)=>x(i)+','+y(v)).join(' ')
  return `<div class="row history-label"><b>${metrics[key]}${key==='volume'?'':' (HKD)'}</b>
    <small>Latest &nbsp; ${reportNumber(key,values.at(-1))}</small></div>
    <div class="scroll" tabindex="0" aria-label="${metrics[key]} history">
      <div class="average-track" style="min-width:${values.length*90}px">
      <div class="average-line">
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
          <defs><linearGradient id="report-shade" x2="0" y2="1"><stop stop-color="var(--chart)" stop-opacity=".17"/><stop offset="1" stop-color="var(--chart)" stop-opacity=".01"/></linearGradient></defs>
          ${[18,50,82].map(h=>`<path d="M0 ${h}H100" stroke="var(--line)" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>`).join('')}
          ${values.length>1?`<polygon points="0,100 ${line} 100,100" fill="url(#report-shade)"/>
          <polyline points="${line}" fill="none" stroke="var(--chart)" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`:''}
        </svg>
        ${r.history.map((p,i)=>`<button type="button" class="average-point" style="left:${x(i)}%;top:${y(p[key])}%" data-index="${i}"
          aria-label="${date(p.period)}, ${money(key)}${exact(p[key])}"><b>${tableNumber(key,p[key])}</b></button>
          <small style="left:${x(i)}%">${date(p.period)}</small>`).join('')}
      </div></div>
    </div>`
}
function bindTrend(r,key){
  const chart=$('#briefTrend')
  const track=chart.querySelector('.scroll')
  track.scrollLeft=track.scrollWidth
  const label=chart.querySelector('.history-label small')
  const initial=label.textContent
  for(const point of chart.querySelectorAll('[data-index]')){
    const p=r.history[point.dataset.index]
    const inspect=()=>label.textContent=date(p.period)+' · '+money(key)+exact(p[key])
    point.onfocus=point.onclick=point.onpointerenter=inspect
    point.onpointerleave=()=>{if(!point.matches(':focus'))label.textContent=initial}
    point.onblur=()=>{label.textContent=initial}
  }
}
let displayedReport
async function loadBrief(el,ai=false,reuse=false){
  const activePlot=el.querySelector('[data-plot].on')?.dataset.plot||'average'
  const scope=JSON.stringify({period:end,category,ai})
  if(ai){
    el.querySelector('#makeAI').disabled=true
    el.querySelector('.report-status').textContent=tr('Reviewing HKMA evidence with local Qwen…')
  }
  try{
    if(!reuse||displayedReport?.category!==category||displayedReport.period!==end){
      const res=await apiFetch('/api/report',{method:'POST',headers:{'Content-Type':'application/json'},body:scope})
      const payload=await res.json()
      if(!el.isConnected)return
      if(!res.ok)throw Error(typeof payload.detail==='string'?payload.detail:'Data unavailable')
      displayedReport=payload
    }
    const r={...displayedReport}
    if(zh&&r.trends.length)r.bridge=zhBridge(r.trends.find(t=>t.change===r.lead)||r.trends[0])
    el.innerHTML=`<div class="report-screen">
      <div class="report-cover brief-meta">
        <div class="report-brand">PayLens AI &nbsp; / &nbsp; Market intelligence</div>
        <h2>${r.label} · ${date(r.period)}</h2>
        <small>${edition(r)} · ${r.created.slice(0,10)}</small>
      </div>
      <div class="row brief-tools">
      <button ${datasets.public?'hidden':''} id="makeAI" class="primary">${icon(navIcons[2])} ${r.engine==='rag'?'Regenerate':'Generate AI brief'}</button>
      <button id="brief">${icon('M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5')} Download Markdown</button><button id="printBrief">${icon(navIcons[3])} Print / Save PDF</button></div>
      <p class="report-status" role="status">${escapeText(r.notice||'')}</p>
      <div class="report-body">
      <h3>${r.signal}</h3><p>${r.summary}</p>
      ${reportTable(reportRows(r))}<small>${precisionNote(r)}</small>
      ${r.bridge?`<h3>What changed turnover?</h3><p>${r.bridge}</p>`:''}
      <div class="brief-chart"><div class="switch">${reportMetrics.map(k=>`<button data-plot="${k}" class="${k===activePlot?'on':''}" aria-pressed="${k===activePlot}">${k[0].toUpperCase()+k.slice(1)}</button>`).join('')}</div><div id="briefTrend">${chartBrief(r,activePlot)}</div></div>
      <div class="report-columns"><div><h3>Market context</h3><p>${r.benchmark}</p>${reportTable(peerRows(r))}</div>
      <div class="brief-note"><h3>Product implications</h3>
      ${r.lens?`<small>AI-selected lens · ${escapeText(r.lens)}</small>`:''}
      ${r.implication?`<p>${escapeText(r.implication)}</p>`:''}<p ${r.generated?.includes('action')?'data-original':''}>${escapeText(r.action)}</p>${r.question?`<p data-original>${escapeText(r.question)}</p>`:''}
      ${r.engine==='rag'?`<small>${r.generated.length?'AI text for review · '+r.generated.join(' and '):'AI wording withheld. Showing a standard review step.'} · ${escapeText(r.retrieval)}</small>`:''}</div></div>
      <h3>Scope and limitations</h3><p>${r.risk} ${disclaimer}</p>
      <h3>Sources</h3><small>${creditLine()}</small><div class="source-list">${sourceList(r).map(sourceLink).join(' · ')}</div>
      </div></div>
      ${printEdition(r,activePlot)}`
    localize(el)
    bindTrend(r,activePlot)
    el.querySelector('#makeAI').onclick=()=>loadBrief(el,true)
    $('#brief').onclick=()=>download('.md',markdown(r).split('\n').map(line=>line===r.question||line===r.action&&r.generated?.includes('action')?line:tr(line)).join('\n'))
    $('#printBrief').onclick=()=>window.print()
    for(const b of el.querySelectorAll('[data-plot]'))b.onclick=()=>{
      for(const x of el.querySelectorAll('[data-plot]')){
        x.classList.toggle('on',x===b)
        x.setAttribute('aria-pressed',String(x===b))
      }
      $('#briefTrend').innerHTML=chartBrief(r,b.dataset.plot)
      localize(el)
      bindTrend(r,b.dataset.plot)
      el.querySelector('.print-plot').innerHTML=printChart(r,b.dataset.plot)
    }
  }catch(err){
    if(!el.isConnected)return
    el.innerHTML='<p role="alert">'+escapeText(err.message)+'</p><button>Retry</button>'
    localize(el)
    el.querySelector('button').onclick=()=>loadBrief(el)
  }
}
