// The briefing uses the same filters and snapshot as Analytics.
function marketBriefing(data,filters){
  const current=data.at(-1)
  const prior=quarterly()?data.at(-2):data.at(-13)
  const changes=Object.fromEntries(Object.keys(metrics).map(key=>[key,
    quarterly()?percent(current.qoq[key]):growth(current,prior,key)]))
  const names={total:'FPS payments',rtctp:'Credit transfers',rtddp:'Direct debits',bat_payment:'Batch payments',
    online:'Online payments',pos:'Point-of-sale payments',p2p:'P2P transfers',credit:'Credit card transactions',debit:'Debit card transactions'}
  const comparison=quarterly()?'quarter on quarter':'year on year'
  const trend=changes.volume
  const direction=trend.startsWith('-')?'fell':'rose'
  const headline=zh?(trend==='—'||parseFloat(trend)===0?
    tr(channelNames[category])+'交易共'+compact(current.volume)+'宗':
    tr(channelNames[category])+'交易宗數'+(quarterly()?'按季':'按年')+(trend.startsWith('-')?'下跌':'上升')+'<span>'+trend.replace(/^[+-]/,'')+'</span>'):trend==='—'||parseFloat(trend)===0?
    `${compact(current.volume)} ${names[category]} in ${date(end)}`:
    `${names[category]} ${direction} <span>${trend.replace(/^[+-]/,'')}</span> ${comparison}`
  const note=zh?date(end)+'共錄得'+compact(current.volume)+'宗交易，總額為'+compact(current.value)+'港元，平均每宗為'+exact(current.average)+'港元。':trend==='—'||parseFloat(trend)===0?
    `Transactions totalled HK$${compact(current.value)}, averaging HK$${exact(current.average)} each.`:
    `In ${date(end)}, ${compact(current.volume)} transactions totalled HK$${compact(current.value)}, averaging HK$${exact(current.average)} each.`
  const right=icon('M4 12h16m-6-6 6 6-6 6')
  const history=data.slice(quarterly()?-8:-12)
  const order=Object.keys(cats).filter(key=>key!=='total')
  const group=rows.filter(o=>o.month===end && o.category!=='total').sort((a,b)=>b.volume-a.volume)
  const peak=Math.max(...group.map(o=>o.volume),1)
  const scope=cardMode()?'Hong Kong-issued cards':svf()?'Stored value facilities':'Faster Payment System'
  return `<section class="dispatch" aria-labelledby="finding">
    <div class="story">
      <div class="kicker">${scope} <span>/</span> ${date(end)}</div>
      <h2 id="finding">${headline}</h2>
      <p>${note}</p>
      <div class="story-links"><a href="#reports">${icon(navIcons[3])} Read report</a><a href="#analytics">Explore analytics ${right}</a></div>
    </div>
  </section>
  ${filters}
  <div class="briefing-grid">
    <section class="indicators">
      <div class="row"><h2>Key indicators</h2><small>${quarterly()?'Quarterly':'Monthly'} · ${date(end)}</small></div>
      <div class="indicator headings"><span>Measure</span><span>${history.length>1?history.length+(quarterly()?' quarters':' months'):''}</span><span>Current</span><span>${quarterly()?'QoQ':'YoY'}</span></div>
      ${Object.entries(metrics).map(([k,label],i)=>`<a class="indicator" href="#analytics" data-measure="${k}">
        <span>${label}</span><span>${history.length>1?spark(history.map(p=>p[k]),i):''}</span>
        <b>${money(k)}${k==='average'?exact(current[k]):compact(current[k])}</b><span>${badge(changes[k])}</span>
      </a>`).join('')}
    </section>
    <section class="ranking">
      <div class="row"><h2>${cardMode()?'Card activity':'Channel activity'}</h2><small>${date(end)}</small></div>
      <p>Transaction count by ${cardMode()?'card type':'channel'}</p>
      ${group.map(o=>`<a href="#analytics" data-channel="${o.category}">
        <span class="row"><span>${cats[o.category]}</span><b>${compact(o.volume)}</b></span>
        <span class="rail"><span style="--series:${colors[order.indexOf(o.category)]};width:${100*o.volume/peak}%"></span></span>
      </a>`).join('')}
      ${cardMode()?`<p>${compact(series('credit').at(-1).circulation)} credit cards in circulation. Credit and debit activity may overlap.</p>`:svf()?'<p>P2P transfers are separate from spending.</p>':''}
    </section>
  </div>
  <section class="home-assistant">${researchView(true)}</section>`
}
