// Compare calendar totals independently of the existing chart endpoint selection.
const stampText=stamp=>stamp?new Date(stamp).toLocaleString('en-GB',{
  timeZone:'Asia/Hong_Kong',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'
})+' HKT':'Unavailable'
function freshnessLine(){
  const f=datasets.freshness
  const state={snapshot:'Snapshot retrieved',failed:'Update failed',restored:'Snapshot restored',
    unknown:'Check time unavailable',overdue:'Check overdue',checked:'Checked'}[f.status]
  const time=f.status==='snapshot'?f.retrieved:f.status==='checked'?f.last_success:f.attempted
  const affected=f.revisions.filter(r=>r.category===category)
  const changed=affected.some(r=>r.period===end||(
    mode==='quarters'&&r.period.slice(0,4)===end.slice(0,4)&&Math.ceil(Number(r.period.slice(5))/3)===Number(end.at(-1))))
  const note=changed?' · Selected period revised':affected.length?' · Revisions recorded':''
  return `<a class="fresh-line ${f.status}" href="#sources"><i></i>Latest ${date(rows.at(-1).month)} · ${state}${time?' '+stampText(time):''}${note} ↗</a>`
}

function revisionPanel(){
  const f=datasets.freshness
  const messages={
    snapshot:'This release uses a fixed snapshot. Scheduled updates run only in the private app.',
    failed:'The last check failed. The previous validated snapshot remains available.',
    overdue:'The last successful check was over 48 hours ago. Check the local update job.',
    restored:'A previous snapshot was restored. Check the source dates before using these figures.',
    unknown:'No scheduled check is recorded. See the retrieval dates below.',
    checked:'The update check succeeded. Reporting periods reflect the latest figures in this snapshot.'}
  const fmt=(k,v)=>v==null?'—':(k==='value'?'HK$':'')+exact(v)
  const revisions=f.revisions
  return `<div class="revision-panel ${f.status}"><div class="row"><h2>Data freshness</h2><small>${f.status==='snapshot'?'Retrieved '+stampText(f.retrieved):'Last successful check · '+stampText(f.last_success)}</small></div>
    <p>${messages[f.status]} ${f.status==='failed'?'Last attempt · '+stampText(f.attempted):''}</p>
    ${f.status==='snapshot'?'':revisions.length?`<details><summary>${revisions.length} revised figures across ${new Set(revisions.map(r=>r.category+r.period)).size} observations</summary>
      <p>Latest recorded correction for each figure still in this snapshot. Values are shown before display rounding.</p>
      <div class="scroll"><table><thead><tr><th>Period</th><th>Series</th><th>Measure</th><th>Previous</th><th>Revised</th><th>Detected (HKT)</th><th>Source</th></tr></thead><tbody>
      ${revisions.map(r=>`<tr><td>${date(r.period)}</td><td>${escapeText(r.label)}</td><td>${metrics[r.metric]||'Circulation'}</td><td>${fmt(r.metric,r.old)}</td><td><b>${fmt(r.metric,r.new)}</b></td><td>${stampText(r.checked).replace(' HKT','')}</td><td>${sourceLink(r.url||sources.find(x=>x.kind===(r.metric==='value'?'val':'vol')).url)}</td></tr>`).join('')}
      </tbody></table></div></details>`:'<small>No changes to earlier figures recorded in this snapshot.</small>'}
  </div>`
}

const windowLabel=w=>w.start===w.end?date(w.end):date(w.start)+' – '+date(w.end)
function comparisonResult(r){
  const a=r.earlier,b=r.current
  const heading=w=>w.start===w.end?date(w.end):date(w.start)+'<br>– '+date(w.end)
  const signed=v=>(v<0?'−':v>0?'+':'')+'HK$'+compact(Math.abs(v))
  const delta=r.net===0?'was flat':(r.net>0?'rose':'fell')+' by HK$'+compact(Math.abs(r.net))
  const driver=Math.abs(r.count_effect)>Math.abs(r.size_effect)?'Payment count':'Average payment size'
  const lead=Math.abs(r.count_effect)===Math.abs(r.size_effect)?'':driver+' had the larger effect.'
  const headingText=zh?'交易總額'+(r.net===0?'持平':(r.net>0?'增加':'減少')+compact(Math.abs(r.net))+'港元')+'。'+(lead?(driver==='Payment count'?'交易宗數':'平均交易金額')+'的影響較大。':''):('Turnover '+delta+'. '+lead)
  const matched=(w,i)=>`<span title="${escapeText(date(w.points[i].period))}">${date(w.points[i].period)} · HK$${compact(w.points[i].value)}</span>`
  return `<div class="window-result">
    <div class="window-caption">${escapeText(r.label)} · ${windowLabel(b)} vs ${windowLabel(a)}</div>
    <h3>${headingText}</h3>
    <div class="window-grid">
      <small>Measure</small><small>${heading(a)}</small><small>${heading(b)}</small><small>Change</small>
      ${['volume','value','average'].map((k,i)=>`<span>${['Payments','Value','Average'][i]}</span><span title="${exact(a[k])}">${reportNumber(k,a[k])}</span><b title="${exact(b[k])}">${reportNumber(k,b[k])}</b><span>${badge(percent(r.rates[k]))}</span>`).join('')}
    </div>
    <div class="effect-pair"><span>Count effect <b>${signed(r.count_effect)}</b></span><span>Size effect <b>${signed(r.size_effect)}</b></span></div>
    ${r.evidence.length?`<p>${escapeText(zh?zhEvidence(r):r.evidence.join(' '))}</p>`:''}
    <div class="window-action"><b>What to check next</b> ${escapeText(r.action)}</div>
    <details><summary>Calculation and sources</summary>
      <p>Average payment is total HKD divided by total payments in each range. Growth uses the earlier range as its base. Displayed figures are rounded.</p>
      <p>${escapeText(zh?zhBridge(r):r.bridge)} These effects describe the arithmetic. Testing causes requires additional data.</p>
      ${r.length>1?`<div class="matched-turnover">${b.points.map((_,i)=>matched(a,i)+matched(b,i)).join('')}</div>`:''}
      ${r.urls.map(sourceLink).join(' · ')}
    </details></div>`
}
let selectedLength={rows:3,quarters:2,svf:2,cards:2}, selectedPrior={}
function windowPanel(data){
  const n=data.length,cap=Math.min(12,Math.floor(n/2))
  if(!cap)return '<section class="windows"><h2>Compare periods</h2><p>Choose a later reporting period to compare two complete ranges.</p></section>'
  const count=Math.min(cap,selectedLength[mode]),unit=quarterly()?'quarter':'month'
  return `<section class="windows"><div class="row"><h2>Compare periods</h2>
    <div class="window-controls"><label>Range ending ${date(end)}
      <select id="windowSize">${Array.from({length:cap},(_,i)=>`<option value="${i+1}" ${i+1===count?'selected':''}>${i+1} ${unit}${i?'s':''}</option>`).join('')}</select></label>
    <label>Compare with<select id="windowPrior"></select></label></div></div>
    <div id="windowResult" aria-live="polite"></div></section>`
}
function bindWindows(data){
  const size=$('#windowSize'),prior=$('#windowPrior'),out=$('#windowResult')
  if(!size)return
  let seq=0
  function populate(){
    const count=+size.value,year=quarterly()?4:12
    const options=[['previous','Previous '+(count===1?(quarterly()?'quarter':'month'):'range')]]
    if(count<=year&&data.length>=year+count)options.push(['year','Same time last year'])
    for(let i=data.length-1-count;i>=count-1;i--){
      options.push([data[i].month,windowLabel({start:data[i-count+1].month,end:data[i].month})])
    }
    prior.replaceChildren(...options.map(([key,label])=>new Option(tr(label),key)))
    prior.value=options.some(([k])=>k===selectedPrior[mode])?selectedPrior[mode]:'previous'
  }
  async function update(){
    const id=++seq,length=+size.value
    const earlier=prior.value==='year'?data.at(-1-(quarterly()?4:12)).month:prior.value==='previous'?null:prior.value
    out.textContent='Checking both ranges…'
    try{
      const res=await apiFetch('/api/compare',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({category,end,length,prior:earlier})})
      const body=await res.json()
      if(id!==seq||!out.isConnected)return
      if(!res.ok){out.textContent=tr(body.detail||'No complete comparison is available.');return}
      out.innerHTML=comparisonResult(body)+`<div class="finding-tools"><button class="finding" id="saveComparison">Download finding</button>
        ${datasets.public?'':'<button class="pdf-save" id="comparisonPDF">↓ PDF</button>'}</div>`
      localize(out)
      const finding={time:new Date().toISOString(),engine:'baseline',response:{comparison:body,status:'checked'}}
      $('#saveComparison').onclick=()=>saveResearch([finding],'comparison')
      if($('#comparisonPDF'))$('#comparisonPDF').onclick=()=>saveResearch([finding],'comparison','pdf')
    }catch{if(id===seq)out.textContent=tr('Comparison unavailable. Please retry.')}
  }
  size.onchange=()=>{selectedLength[mode]=+size.value;populate();update()}
  prior.onchange=()=>{selectedPrior[mode]=prior.value;update()}
  populate();update()
}
