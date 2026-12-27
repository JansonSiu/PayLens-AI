// All user text is escaped before insertion. URLs come from the server's HKMA allowlist.
const escapeText=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const fmt=(n,u)=>u==='%'?percent(n):u==='HKD'?'HK$'+exact(n):exact(n)+' payments'
const channelNames={total:'FPS',rtctp:'FPS credit transfers',rtddp:'FPS direct debits',bat_payment:'FPS batch payments',
  credit:'credit cards',debit:'debit cards',online:'SVF online',pos:'SVF POS',p2p:'SVF P2P'}
let pending=false,engine='baseline',threadScope=null,pendingQuestion=''
function researchView(compactView=false){
  const topic=channelNames[category]+' in '+englishDate(end)
  const prompts=['Summarise '+topic,'Show '+(quarterly()?'QoQ':'YoY')+' volume growth for '+topic,
    'What was the average payment for '+topic+'?']
  if(series(category).length>=4)prompts.push('Compare '+channelNames[category]+' over the last '+(quarterly()?'2 quarters':'3 months'))
  if(cardMode())prompts.push('Compare credit and debit card volume in '+date(end))
  else if(svf())prompts.push('Compare online and POS value in '+date(end))
  else prompts.push('What was the total transaction value for '+topic+'?')
  if(engine==='rag'&&!cardMode())prompts.unshift('What changed in the SVF withdrawal classification?','When was FPS launched?')
  if(threadScope){
    prompts.unshift('And YoY?',threadScope.period.includes('Q')?'What about the previous quarter?':'What about the previous month?')
  }
  const active=historyLog.length>0||pending
  const scope=threadScope?`<div class="row thread-scope"><small>Following · ${threadScope.categories.map(c=>channelNames[c]).join(' + ')} · ${date(threadScope.period)} · ${threadScope.metrics.join(' / ')} ${threadScope.change==='level'?'':labelChange(threadScope.change)}</small><button id="resetScope">New topic</button></div>`:''
  const form=`<form id="ask"><input aria-label="Financial question" maxlength="350" minlength="3" required placeholder="${zh?date(end)+' · '+tr(channelNames[category]):'Ask about '+topic}"><button class="primary" aria-label="Send question">${pending?'Checking…':'Ask'} ${icon('M12 20V4m-6 6 6-6 6 6')}</button></form>`
  const waiting=pending?`<div class="turn"><h2>${escapeText(pendingQuestion)}</h2><p role="status">${engine==='rag'?'Searching HKMA documents…':'Checking local records…'}</p></div>`:''
  const suggestions=prompts.slice(0,compactView||active?3:4).map((q,i)=>
    `<button data-q="${i}" data-query="${escapeText(q)}">${escapeText(zh?zhQuestion(q):q)}</button>`).join('')
  if(compactView)return `<div class="research">
    <div class="row"><h2>${icon(navIcons[2])} Ask PayLens</h2><a href="#assistant">Open assistant ${icon('M5 12h14m-5-5 5 5-5 5')}</a></div>
    <p>${engine==='rag'?'Local RAG':'Local calculations'} · Include a channel and period, or try a suggested question.</p>
    ${scope}${form}<div class="prompts">${suggestions}</div>
    <div id="answers" aria-live="polite">${waiting||(historyLog.length?turnView(historyLog[0],0):'')}</div></div>`
  const engineNames={baseline:'Calculations',rag:'Local RAG'}
  const toolbar=`<div class="row chat-tools">
    <div class="switch" role="group" aria-label="Research engine">
      ${(datasets.public?['baseline']:['baseline','rag']).map(k=>`<button type="button" data-engine="${k}" aria-pressed="${engine===k}" class="${engine===k?'on':''}">${engineNames[k]}</button>`).join('')}
    </div><div class="chat-actions">
    ${historyLog.length?`<select id="saveChat" aria-label="Download conversation" ${pending?'disabled':''}><option value="">Download chat</option>${datasets.public?'':'<option value="pdf">PDF (.pdf)</option>'}<option value="md">Markdown (.md)</option>${datasets.public?'':'<option value="json">JSON (.json)</option>'}</select>`:''}<button id="clear">${icon('M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7')} Clear history</button></div></div>`
  const intro=`<div class="chat-intro">
    <div class="assistant-mark">${icon(navIcons[2])}</div>
    <h2>What would you like to explore?</h2>
    <p>${engine==='rag'?'Search HKMA documents and check figures with local Qwen.':'Ask about payment figures, growth or how HKMA defines a measure.'}</p>
    <div class="prompts">${suggestions}</div></div>`
  return `<div class="research chat">${toolbar}
    ${active?'':intro}
    <div id="answers" role="log" aria-label="Conversation" ${active?'tabindex="0"':''}>${historyLog.map(turnView).reverse().join('')}${waiting}</div>
    <div class="composer">${scope}${active&&!pending?`<div class="prompts">${suggestions}</div>`:''}${form}
      <small>${engine==='rag'?'Check AI responses against the cited documents.':'For figures, include a period or use “latest”. Definitions need no date.'} History clears on reload.</small>
    </div></div>`
}
function sourceLink(url){
  const names={'/demo-data/fps-vol':'FPS · volume','/demo-data/fps-val':'FPS · value','/demo-data/cards':'Cards','/demo-data/svf':'SVF'}
  if(Object.hasOwn(names,url))return `<a href="${url}" target="_blank" rel="noopener noreferrer">${zh?'模擬數據':'Synthetic data'} · ${tr(names[url])} ↗</a>`
  const parsed=new URL(url)
  if(parsed.protocol!=='https:'||!['www.hkma.gov.hk','api.hkma.gov.hk','apidocs.hkma.gov.hk'].includes(parsed.hostname))return ''
  const file=parsed.pathname.split('/').at(-1)
  const stamp=file.slice(0,8)
  const issued=/^\d{8}$/.test(stamp)?new Date(stamp.slice(0,4)+'-'+stamp.slice(4,6)+'-'+stamp.slice(6)+'T00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):stamp
  const text=url.endsWith('.pdf')?(datasets.cards.some(row=>row.url===url)?'Card annex · ':'SVF annex · ')+issued:
    'FPS '+(parsed.pathname.includes('-vol')?'volume':'value')+(parsed.hostname.startsWith('apidocs')?' dictionary':'')
  return `<a href="${escapeText(url)}" target="_blank" rel="noopener noreferrer">HKMA ${text} ↗</a>`
}
function answerBody(r,usedEngine){
  const heading=`<div class="byline">${icon(navIcons[2])} PayLens AI <small>${usedEngine==='rag'?'Local RAG':'Calculations'}</small></div>${r.resolved&&r.context?`<small>Applied context · ${r.context.categories.map(c=>channelNames[c]).join(' + ')} · ${date(r.context.period)} · ${r.context.metrics.join(' / ')} ${r.context.change==='level'?'':labelChange(r.context.change)}</small>`:''}`
  if(r.status!=='checked')return heading+`<p role="status">${escapeText(zh?zhMessage(r):r.message)}</p>`
  if(r.comparison)return heading+`<small>Verified calendar totals · Local calculation</small>${comparisonResult(r.comparison)}`
  if(r.definition)return heading+`<p><strong>HKMA definition</strong></p><p>${escapeText(r.definition)}</p>${sourceLink(r.source)}`
  const claims=r.claims.map((c,i)=>{
    const u=c.metric==='volume'?'payments':'HKD'
    const calc=r.calculations[i]
    const evidence=c.evidence.map(row=>{
      const facts=[]
      if(c.metric!=='value')facts.push(fmt(row.volume,'payments'))
      if(c.metric!=='volume')facts.push(fmt(row.value,'HKD'))
      return `${row.period} · ${facts.join(' · ')}`
    })
    const equation=c.change==='level'?calc.formula:`100 × (${fmt(c.inputs[0],u)} / ${fmt(c.inputs[1],u)} − 1)`
    return `<div class="claim"><p>${c.label} · ${c.period} · ${metrics[c.metric]} ${c.change==='level'?'':c.change==='qoq'?'QoQ':'YoY'}</p>
      <b>${fmt(c.value,c.unit)}</b>
      <details><summary>View calculation</summary><p><strong>Facts</strong>${evidence.join('<br>')}</p>
      <p><strong>Calculation</strong>${c.metric==='average'&&c.change!=='level'?'Average = HKD / payments. ':''}${equation}</p></details>
      ${c.urls.map(sourceLink).join(' · ')}</div>`
  }).join('')
  const noComparison=r.claims.length===1&&r.claims[0].change==='level'&&!r.analysis
  const comparisonNote=noComparison?`<p><small>No ${r.claims[0].period.includes('Q')?'quarter-on-quarter':'year-on-year'} comparison is available for this period.</small></p>`:''
  return heading+`<div class="row"><span class="gain">${r.claims.length?'Checked against local records':'Source passage retrieved'}</span><small>${r.latency_ms} ms · US$0 API</small></div>
    ${claims}${comparisonNote}${(r.interpretation||zh&&r.interpretation_zh)?`<p><strong>Interpretation</strong>${escapeText(zh&&r.interpretation_zh||r.interpretation)}</p>`:''}${r.analysis?`<p><strong>${escapeText(r.analysis.signal)}</strong>${escapeText(r.analysis.text)}</p>${r.analysis.bridge?`<details><summary>Break down the change in turnover</summary><p>${escapeText(zh?zhBridge(r.analysis):r.analysis.bridge)}</p></details>`:''}${r.analysis.action?`<p><strong>What to check next</strong> ${escapeText(r.analysis.action)}</p>`:''}${r.analysis.urls.map(sourceLink).join(' · ')}`:''}${evidenceView(r)}
    ${r.claims.length?`<small>${escapeText(r.limitation)} Calculations use unrounded inputs. Local checks cannot confirm the intended meaning of a question.</small>`:''}`
}
function bindResearch(){
  bindDownloads()
  const form=$('#ask')
  const log=$('.chat #answers')
  if(log?.lastElementChild)log.scrollTop=log.lastElementChild.offsetTop
  form.querySelector('input').disabled=pending
  form.querySelector('input').onkeydown=e=>{
    if(e.key==='Enter' && (e.isComposing||e.keyCode===229||e.repeat))e.preventDefault()
  }
  for(const b of document.querySelectorAll('.research button'))b.disabled=pending
  for(const b of document.querySelectorAll('[data-engine]'))b.onclick=()=>{
    engine=b.dataset.engine
    render()
    document.querySelector('[data-engine="'+engine+'"]').focus()
  }
  if($('#clear')){
    $('#clear').disabled=pending||!historyLog.length
    $('#clear').onclick=()=>{historyLog=[];threadScope=null;render()}
  }
  if($('#resetScope'))$('#resetScope').onclick=()=>{threadScope=null;render()}
  for(const b of document.querySelectorAll('[data-q]'))b.onclick=()=>{
    form.querySelector('input').value=b.textContent
    form.dataset.query=b.dataset.query||''
    form.requestSubmit()
  }
  form.onsubmit=async e=>{
    e.preventDefault()
    const question=form.querySelector('input').value.trim()
    if(pending||question.length<3)return
    const query=form.dataset.query||question
    if(!query||query.length<3||query.length>350){
      historyLog.unshift({question,engine,time:new Date().toISOString(),response:{status:'refused',message:'未能辨識問題。請註明支付類別、統計期及指標，或選用建議問題。'}})
      form.reset()
      render()
      return
    }
    pendingQuestion=question
    pending=true
    render()
    try{
      const res=await apiFetch(engine==='rag'?'/api/rag':'/api/research',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:query,context:threadScope})})
      if(!res.ok)throw Error()
      const response=await res.json()
      if(response.status==='checked')threadScope=response.context||null
      historyLog.unshift({question,query:response.query||query,response,engine,time:new Date().toISOString()})
    }catch{
      historyLog.unshift({question,engine,time:new Date().toISOString(),response:{status:'error',message:'Research service unavailable. Check your local server and retry.'}})
    }finally{
      pendingQuestion=''
      pending=false
      if($('#ask')){render();$('#ask input').focus({preventScroll:true})}
    }
  }
}
function showEvaluation(el){
  const result=zh?'這是模擬示範。請於專案資料夾執行下方測試。測試會檢查季度加總、加權平均數、中英文查詢及拒答。':'This demo uses generated observations. Run the tests below from the project folder to check quarterly sums, weighted averages, bilingual questions and refusals.'
  el.innerHTML=`<h2>${zh?'驗證計算':'Verify the calculations'}</h2><p>${result}</p><code>python -m unittest discover -s tests</code><p>${zh?'完整原型另有132題測試，其中117題為數值題，117題均通過。拒答測試通過9題中的8題。':'In a separate 132-question evaluation of the original prototype, both engines passed 117 of 117 numerical checks and 8 of 9 refusal checks. These results describe that archived run only.'}</p>`
}

function zhLocation(location){
  return {'Page 1':'第1頁','Notes, pp. 1–2':'附註，第1至2頁','Dictionary':'數據字典'}[location]||location
}
function evidenceView(r){
  if(!r.documents?.length)return ''
  const selected=r.documents.find(d=>String(d.id)===r.citation)
  // The Chinese explanation above is grounded in the selected passage.
  const content=zh&&r.generation_kind==='summary'?
    (r.interpretation_zh?'':'<p>未能核對中文摘要，請參閱下方原文。</p>'):
    r.generation_kind==='verified_options'?
    (r.suggestion?`<p><strong>Explore the same period</strong></p><div class="prompts"><button type="button" data-q="follow-up" data-query="${escapeText(r.suggestion)}">${escapeText(zh?zhQuestion(r.suggestion):r.suggestion)}</button></div>`:''):
    r.generation_kind==='extract'?`<p><strong>HKMA source excerpt</strong> <span data-original>${escapeText(r.extract)}</span></p>`:r.generated?
    `<p><strong>${r.generation_kind==='summary'?'AI summary':'AI follow-up'} · Review against source</strong><span data-original>${escapeText(r.generated)}</span></p>`:
    `<p>AI draft withheld · ${escapeText(r.draft_check)}</p>`
  const passages=[selected,...r.documents.filter(d=>d!==selected)].filter(Boolean)
  return `<div class="rag-evidence">${content}
    ${passages.map((doc,i)=>`<details ${!i&&!r.claims.length?'open':''}>
      <summary>${datasets.cards.some(row=>row.url===doc.url)?(zh?'PayLens AI 支付卡摘要':'PayLens AI card summary'):(i?'Supporting passage':'Selected passage')} · ${escapeText(zh?zhLocation(doc.location):doc.location)}</summary>
      <blockquote>${escapeText(doc.body)}</blockquote>
      ${sourceLink(doc.url)}</details>`).join('')}
    <small>${escapeText(r.retrieval||"BM25")} · Tool · ${escapeText(r.tool.name)} · ${r.tokens} tokens · Local Qwen</small></div>`
}
