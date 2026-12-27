// The watch always covers the newest complete observations, independently of chart filters.
let watchOpen=false,watchHistory=false,watchSnapshot
function showWatch(snapshot=watchSnapshot||datasets){
  const el=$('#marketWatch')
  if(!el||!snapshot.monitor)return
  const {active,recent,assessed,total,rules}=snapshot.monitor
  const t=(en,cn)=>zh?cn:en
  let seen=new Set()
  try{
    const ids=JSON.parse(localStorage.paylensSeen||'[]')
    if(Array.isArray(ids))seen=new Set(ids)
  }catch{ /* Ignore invalid local preferences. */ }
  const unread=active.filter(row=>!seen.has(row.id)).length
  const list=watchHistory?recent:active
  const name=r=>tr(channelNames[r.category])
  const unit=r=>r.mode==='rows'?t('MoM','按月'):t('QoQ','按季')
  const amount=(r,v)=>{
    const suffix=zh?(r.metric==='volume'?'宗':'港元'):''
    const prefix=zh?'':money(r.metric)
    const value=r.metric==='average'?exact(v):compact(v)
    return `<span title="${prefix}${exact(v)}${suffix}">${prefix}${value}${suffix}</span>`
  }
  const check=snapshot.freshness
  const stale=false
  const summary=t('Market watch','市場監察')
  const count=t(active.length+(active.length===1?' alert':' alerts'),active.length+' 項提示')
  const headline=active.length?date(active[0].period)+' · '+name(active[0])+' · '+tr(metrics[active[0].metric])+' '+percent(active[0].rate)+' '+unit(active[0]):t('No thresholds crossed','沒有觸及提示門檻')
  el.innerHTML=`<details ${watchOpen?'open':''}><summary><span class="watch-label">${icon('M5 17h14l-2-3V9a5 5 0 0 0-10 0v5l-2 3M10 20h4')}${summary}</span>
    <b>${count}</b>${unread?`<span class="watch-new">${unread} ${t('unread','項未讀')}</span>`:''}
    <span class="watch-lead">${headline}</span></summary>
    <div class="watch-content">
    <p>${t('All markets · Latest complete periods, independent of your filters.','所有市場 · 涵蓋各系列最新完整統計期，不受篩選條件影響。')} ${assessed}/${total} ${t('measures checked','項指標已核對')} · ${t('Simulation generated','模擬數據產生時間')} ${tr(stampText(check.retrieved))}</p>
    ${stale?'<p class="watch-warning">'+t('Check update status in Sources before relying on this snapshot.','使用前請在資料來源頁核對更新狀況。')+'</p>':''}
    <div class="row watch-tools"><div>
      <button data-watch="current" aria-pressed="${!watchHistory}">${t('Latest','最新')} (${active.length})</button>
      <button data-watch="history" aria-pressed="${watchHistory}">${t('Earlier alerts','過往提示')} (${recent.length})</button>
    </div>${unread?'<button id="watchRead">'+t('Mark all read','全部標為已讀')+'</button>':''}</div>
    ${watchHistory?'<p>'+t('Previous 11 months and 3 quarters, recalculated with current revisions.','過去11個月及3季，按最新修訂數字重新計算。')+'</p>':''}
    ${list.map((r,i)=>`<div class="watch-entry">
      <div><b>${name(r)} · ${tr(metrics[r.metric])}</b><small>${date(r.prior)} → ${date(r.period)} · ${amount(r,r.base)} → ${amount(r,r.current)}</small>
      <small>${r.reason==='large'?t('Absolute change ≥ ','變動幅度達 ')+(r.priority?rules.extreme:rules.large)+'%':t('Outside recent range','超出近期範圍')}${r.band===null?'':t(' · Median ',' · 中位數 ')+percent(r.median)+' ± '+r.band.toFixed(1)+t(' pp',' 個百分點')+' ('+r.history+t(' prior changes',' 次過往變動')+')'}</small></div>
      <span>${badge(percent(r.rate))} ${unit(r)}</span>
      <button data-inspect="${i}">${t('Inspect','查看分析')} ↗</button></div>`).join('')||'<p>'+t('No movements flagged in this period.','此期間沒有提示。')+'</p>'}
    <details class="watch-method"><summary>${t('How alerts work','提示規則')}</summary>
    <p>${t('We flag changes of at least 10% from the previous month or quarter. At 20% they receive higher priority. With 6–12 previous changes we also flag moves of at least 5% that differ from the median by at least 5 percentage points or 3.5 scaled median absolute deviations, whichever is greater. Calendar effects, rounding and revisions can affect these signals. Open a comparison for sources.','按月或按季變動達10%便發出提示，達20%則優先顯示。若有6至12次歷史變動，亦標示變動達5%且偏離歷史中位數至少5個百分點或3.5倍經調整的絕對偏差中位數（取較大者）的項目。日數、四捨五入及修訂可能影響結果。查看比較可核對來源。')}</p></details>
    </div></details>`
  el.firstElementChild.ontoggle=e=>{if(e.target.isConnected)watchOpen=e.target.open}
  for(const btn of el.querySelectorAll('[data-watch]'))btn.onclick=()=>{
    watchHistory=btn.dataset.watch==='history'
    showWatch(snapshot)
    el.querySelector('[aria-pressed=true]').focus({preventScroll:true})
  }
  if($('#watchRead'))$('#watchRead').onclick=()=>{
    localStorage.paylensSeen=JSON.stringify([...new Set([...seen,...active.map(r=>r.id)])].slice(-500))
    showWatch(snapshot)
  }
  for(const btn of el.querySelectorAll('[data-inspect]'))btn.onclick=()=>{
    const r=list[+btn.dataset.inspect]
    if(snapshot!==datasets){adoptSnapshot(snapshot);watchSnapshot=null}
    selectMode(r.mode)
    end=r.period
    category=r.category
    metric=r.metric
    selectedLength[mode]=1
    selectedPrior[mode]='previous'
    watchOpen=false
    if(location.hash==='#analytics')render()
    else location.hash='analytics'
  }
}
function startWatch(){
  let last=Date.now()
  async function check(){
    if(document.hidden||!$('#marketWatch')||Date.now()-last<300000)return
    last=Date.now()
    try{
      const res=await apiFetch('/api/fps',{cache:'no-store'})
      if(!res.ok)throw Error()
      const fresh=await res.json()
      if(fresh.monitor){
        watchSnapshot=fresh
        if(!$('#marketWatch')?.contains(document.activeElement))showWatch()
      }
    }catch{
      const target=$('#marketWatch .watch-lead')
      if(target)target.textContent=zh?'未能連接本機服務，現顯示上次紀錄。':'Offline · Showing the last available scan.'
    }
  }
  window.addEventListener('hashchange',check)
  setInterval(check,300000)
  document.addEventListener('visibilitychange',check)
}
