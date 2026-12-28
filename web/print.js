// Print-only edition. All numbers come from the same snapshot as the web brief.
function printChart(r,key){
  const points=r.history
  const values=points.map(p=>p[key])
  const high=Math.max(...values),low=Math.min(...values)
  const base=low
  const x=i=>42+576*i/Math.max(points.length-1,1)
  const y=v=>high===base?81:128-94*(v-base)/(high-base)
  const line=points.map((p,i)=>x(i)+','+y(p[key])).join(' ')
  const label=v=>key==='average'?tableNumber(key,v):compact(v)
  return `<div class="print-heading">${metrics[key]}${key==='volume'?'':' (HKD)'}</div>
  <svg class="print-chart" viewBox="0 0 660 158" role="img" aria-label="${metrics[key]} history">
  ${[34,81,128].map(h=>`<path d="M0 ${h}H660" stroke="#d3dfdf" stroke-dasharray="3 4"/>`).join('')}
  <polyline points="${line}" fill="none" stroke="#007964" stroke-width="2.4"/>
  ${points.map((p,i)=>{
    const px=points.length===1?330:x(i), py=y(p[key])
    const last=i===points.length-1
    const valley=(values[i-1]>p[key] || values[i+1]>p[key]) && py<112
    const show=last||i===0||points.length<=8||i%2===0&&i<points.length-2
    // A separate background keeps PDF viewers from painting a stroke over the digits.
    const baseline=valley?py+19:py-11
    const number=label(p[key])
    const width=number.length*6.5+5
    return `<g transform="translate(${px},0)" text-anchor="middle">
      <circle cy="${py}" r="${last?5:4}" fill="#007964" stroke="white" stroke-width="1.5"/>
      ${show?`<rect x="${-width/2}" y="${baseline-10}" width="${width}" height="13" fill="white"/>
      <text y="${baseline}">${number}</text><text y="149">${date(p.period)}</text>`:''}
    </g>`
  }).join('')}</svg>`
}

function printEdition(r,key){
  const period=date(r.period)+(zh?' · 模擬數據':' · Synthetic')
  const card=['credit','debit'].includes(r.category)
  const contextTitle=card?'Credit and debit activity':'Market context'
  const mast=`<div class="print-row mast"><b>PayLens AI</b><span>Hong Kong payments &nbsp; / &nbsp; ${period}</span></div>`
  const folio=n=>`<div class="print-row folio"><span>${edition(r)} &nbsp; / &nbsp; ${r.created.slice(0,10)}</span><b>0${n} &nbsp; / &nbsp; 02</b></div>`
  const history=[['Period','Payments','Value (HKD)','Average (HKD)'],...r.history.map(p=>
    [date(p.period),...reportMetrics.map(k=>tableNumber(k,p[k]))])]
  const art=Array.from({length:19},(_,i)=>`<circle cx="225" cy="175" r="${39+i*9}"/>`).join('')
  return `<div class="print-edition ${r.engine==='rag'?'review':'calculated'}">
    <div class="sheet">
      ${mast}
      <div class="print-title">
        <svg viewBox="0 0 250 175" fill="none" stroke="#62c9af" aria-hidden="true">${art}</svg>
        <div class="eyebrow">${r.period.includes('Q')?'Quarterly':'Monthly'} market brief</div>
        <div class="headline">${r.category==='total'?'Faster Payment System':escapeText(r.label)}</div>
      </div>
      <div class="lead"><div class="print-heading">${escapeText(r.signal)}</div>${escapeText(r.summary)}</div>
      ${reportTable(reportRows(r))}
      <div class="fine">${precisionNote(r)}</div>
      <div class="print-plot">${printChart(r,key)}</div>
      ${r.bridge?`<div class="turnover"><b>What changed turnover?</b> ${escapeText(r.bridge)}</div>`:''}
      <div class="print-action">
        <div class="eyebrow">Product implications${r.lens?' &nbsp; / &nbsp; '+escapeText(r.lens):''}</div>
        ${[r.implication,r.action,r.question].filter(Boolean).map(t=>`<div ${t===r.question||t===r.action&&r.generated?.includes('action')?'data-original':''}>${escapeText(t)}</div>`).join('')}
        ${r.engine==='rag'?`<div class="fine">${r.generated.length?'AI text for review · '+escapeText(r.generated.join(' and ')):'AI wording withheld. Showing a standard review step.'}${r.retrieval?' · '+escapeText(r.retrieval):''}</div>`:''}
      </div>
      ${folio(1)}
    </div>
    <div class="sheet ${r.history.length<=8?'short-series':''}">
      ${mast}
      <div class="appendix"><div class="eyebrow">${escapeText(r.label)}</div>${contextTitle}</div>
      ${escapeText(r.benchmark)}
      ${reportTable(peerRows(r))}
      <div class="print-heading">Historical figures</div>
      <div class="history-table">${reportTable(history)}</div>
      <div class="print-heading">Scope and limitations</div>
      <div class="method">${escapeText(r.risk)} ${disclaimer}</div>
      <div class="print-heading">Sources</div>
      <div class="citations">${sourceList(r).map(sourceLink).join(' &nbsp; · &nbsp; ')}</div>
      <div class="fine">${document.querySelector('footer.wrap').innerHTML}</div>
      ${folio(2)}
    </div>
  </div>`
}
