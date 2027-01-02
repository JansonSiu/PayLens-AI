// Session memory only. Keep the original question, response and engine together.
function turnView(turn,index){
  return `<div class="turn"><h2>${escapeText(turn.question)}</h2><div class="reply">
    ${answerBody(turn.response,turn.engine)}
    <small class="answer-credit" data-original>${escapeText(rightsText())}</small>
    <div class="finding-tools"><button class="finding" data-finding="${index}">Download finding</button>
    <button class="pdf-save" data-pdf="${index}">Print / PDF</button></div></div></div>`
}
async function saveResearch(turns,kind,format='md'){
  const json=format==='json'
  const timestamp=new Date().toISOString()
  const terms=datasets.rights.terms
  const title=kind==='conversation'?(zh?'研究對話':'Research conversation'):(zh?'研究結果':'Research finding')
  const rights=rightsText()
  const content=['# PayLens AI · '+title,timestamp,rights+' <'+terms+'>']
  // Escape every untrusted text run. Only the application's validated source links are active.
  function plain(text){
    return text.replace(/\s+/g,' ').trim().replace(/[\\`*_{}\[\]<>#!|~&]/g,'\\$&')
  }
  const table=rows=>[rows[0],rows[0].map(()=>'---'),...rows.slice(1)]
    .map(row=>'| '+row.map(cell=>plain(tr(String(cell)))).join(' | ')+' |').join('\n')
  const heading=s=>'### '+tr(s)
  if(!json)for(const [i,t] of turns.entries()){
    const r=t.response
    const links=new Set()
    const cite=urls=>{for(const url of urls||[])if(url&&sourceLink(url))links.add(url)}
    const note=text=>{if(text)content.push(plain(tr(text)))}
    content.push('## '+(i+1)+'. '+plain(t.question||tr(t.response.comparison?.label||title)),t.time+' · '+tr(t.engine==='rag'?'Local RAG':'Calculations')+' · '+(zh?({checked:'已核對',refused:'未能回答',error:'服務錯誤'}[r.status]||r.status):r.status))
    if(zh&&r.resolved&&r.context){
      const c=r.context
      content.push('沿用上文 · '+zhDate(c.period)+c.categories.map(k=>zhChannels[channelNames[k].toLowerCase()]).join('、')+' · '+c.metrics.map(k=>tr(metrics[k])).join('、')+(c.change==='level'?'':tr(labelChange(c.change))))
    }else if(r.resolved)content.push(tr('Applied context')+' · '+plain(r.resolved))
    if(!zh&&t.query&&t.query!==t.question)content.push((zh?'查詢用語':'Tool query')+' · '+plain(t.query))
    if(r.message)note(zh?zhMessage(r):r.message)
    if(r.definition){
      content.push(heading('HKMA definition'))
      note(r.definition)
      cite([r.source])
    }
    if(r.comparison){
      const c=r.comparison,a=c.earlier,b=c.current
      content.push(heading(c.label),table([['Measure',windowLabel(a),windowLabel(b),'Change'],
        ...reportMetrics.map(k=>[metrics[k],money(k)+exact(a[k]),money(k)+exact(b[k]),percent(c.rates[k])])]))
      note(zh?zhEvidence(c):c.evidence.join(' '))
      content.push(heading('Calculation'))
      note('Average payment is total HKD divided by total payments in each range. Growth uses the earlier range as its base. Displayed figures are rounded.')
      note(zh?zhBridge(c):c.bridge)
      note('These effects describe the arithmetic. Testing causes requires additional data.')
      if(c.length>1)content.push(table([['Period','Payments','Value (HKD)'],...[...a.points,...b.points].map(p=>[date(p.period),exact(p.volume),exact(p.value)])]))
      content.push(heading('What to check next'))
      note(c.action)
      cite(c.urls)
    }
    for(const [j,c] of (r.claims||[]).entries()){
      const calc=r.calculations[j]
      const columns=c.metric==='average'?['volume','value']:[c.metric]
      content.push(heading(c.label+' · '+date(c.period)+' · '+metrics[c.metric]+(c.change==='level'?'':' · '+labelChange(c.change))),
        '**'+plain(tr(fmt(c.value,c.unit)))+'**',heading('Facts'),
        table([['Period',...columns.map(k=>k==='volume'?'Payments':'Value (HKD)')],...c.evidence.map(p=>[date(p.period),...columns.map(k=>exact(p[k]))])]),
        heading('Calculation'))
      note(c.change==='level'?calc.formula:'100 × ('+calc.inputs.map(v=>exact(v)).join(' / ')+' − 1)')
      if(c.metric==='average'&&c.change!=='level')note('HKD / payments')
      cite(c.urls)
    }
    if(r.interpretation||zh&&r.interpretation_zh){content.push(heading('Interpretation'));note(zh&&r.interpretation_zh||r.interpretation)}
    if(r.analysis){
      const a=r.analysis
      content.push(heading(a.signal))
      note(a.text)
      if(a.bridge)note(zh?zhBridge(a):a.bridge)
      if(a.action){content.push(heading('What to check next'));note(a.action)}
      cite(a.urls)
    }
    if(zh&&r.generation_kind==='summary'){
      if(!r.interpretation_zh)note('未能核對中文摘要，請參閱下方原文。')
    }else if(r.generated||r.suggestion||r.extract){
      content.push(heading(r.extract?'HKMA source excerpt':r.suggestion?'Explore the same period':r.generation_kind==='summary'?'AI summary · Review against source':'AI follow-up · Review against source'),plain(r.extract||(zh&&r.suggestion?zhQuestion(r.suggestion):r.suggestion)||r.generated))
    }
    if(r.draft_check&&!r.generated)note('AI draft withheld · '+r.draft_check)
    for(const doc of r.documents||[]){
      content.push(heading(doc.rail==='Cards'||datasets.cards.some(row=>row.url===doc.url)?(zh?'PayLens AI 支付卡摘要':'PayLens AI card summary'):String(doc.id)===r.citation?'Selected passage':'Supporting passage')+' · '+plain(zh?zhLocation(doc.location):doc.location),'> '+plain(doc.body))
      if(sourceLink(doc.url))content.push('<'+doc.url+'>')
    }
    if(r.limitation&&r.claims?.length){content.push(heading('Limitations'));note(r.limitation)}
    if(r.claims?.length)note('Calculations use unrounded inputs. Local checks cannot confirm the intended meaning of a question.')
    if(links.size)content.push(heading('Sources'),[...links].map(url=>'- <'+demoLink(url)+'>').join('\n'))
  }
  if(format==='pdf'){
    const page=window.open('','_blank')
    if(!page){alert(zh?'請允許彈出視窗以列印。':'Allow pop-ups to print or save as PDF.');return}
    page.opener=null
    const doc=page.document
    doc.title='PayLens AI · '+title
    const css=doc.createElement('style')
    css.textContent='@page{margin:18mm}body{font:14px/1.5 system-ui;color:#12383e;max-width:780px;margin:auto;padding:20px;overflow-wrap:anywhere}h1,h2,h3{break-after:avoid;color:#00796c}h1{border-bottom:3px solid}h2{font-size:18px}h3{font-size:15px}table{border-collapse:collapse;width:100%;break-inside:avoid}td,th{padding:6px;border-bottom:1px solid #bdd;text-align:left}th{background:#effaf7}a{color:#00796c;display:block}p{white-space:pre-line}'
    doc.head.append(css)
    function put(tag,text,parent=doc.body){
      const el=doc.createElement(tag)
      el.textContent=text
      parent.append(el)
      return el
    }
    for(const part of content){
      const text=String(part)
      if(text.startsWith('| ')){
        const table=put('table','')
        text.split('\n').forEach((line,i)=>{
          if(i===1)return
          const row=put('tr','',table)
          for(const col of line.slice(1,-1).split(' | '))put(i?'td':'th',col.trim(),row)
        })
      }else if(text.startsWith('- <')){
        for(const line of text.split('\n')){
          const link=line.slice(3,-1)
          if(/^https?:\/\//.test(link))put('a',link).href=link
        }
      }else{
        const h=text.match(/^(#{1,3}) /)
        put(h?'h'+h[1].length:'p',text.slice(h?h[0].length:0).replace(/\\([\\`*_{}\[\]()<>#!|~&])/g,'$1'))
      }
    }
    page.print()
    return
  }
  const body=json?JSON.stringify({exported:timestamp,rights,terms,turns},null,2):content.join('\n\n')
  download('-'+kind+(json?'.json':'.md'),body,'PayLens-'+timestamp.slice(0,19).replaceAll(':','-'))
}
function bindDownloads(){
  for(const button of document.querySelectorAll('[data-finding]')){
    button.onclick=()=>saveResearch([historyLog[button.dataset.finding]],'finding')
  }
  for(const button of document.querySelectorAll('[data-pdf]')){
    button.onclick=()=>saveResearch([historyLog[button.dataset.pdf]],'finding','pdf')
  }
  const select=$('#saveChat')
  if(select)select.onchange=()=>{
    if(select.value)saveResearch([...historyLog].reverse(),'conversation',select.value)
    select.value=''
  }
}
