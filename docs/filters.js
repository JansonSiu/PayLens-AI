// A select-only combobox. Focus stays on the trigger while the list is open.
function filterMarkup(id,label,choices,value){
  const calendar=id==='month'?icon('M4 5h16v16H4zM4 10h16M8 3v4m8-4v4'):''
  const items=Object.entries(choices).map(([key,name],i)=>
    `<div role="option" id="${id}-${i}" data-value="${key}" aria-selected="${key===value}">${name}${icon('M5 12l4 4 10-10')}</div>`
  ).join('')
  return `<div class="filter ${id}-filter">
    <div class="filter-body">
      <button type="button" role="combobox" id="${id}" aria-label="${label}" aria-controls="${id}-list" aria-expanded="false">
        ${calendar}<span>${choices[value]}</span>${icon('M6 9l6 6 6-6')}
      </button>
      <div class="fold"><div class="clip">
        <div id="${id}-list" role="listbox" aria-label="${label}" inert>${items}</div>
      </div></div>
    </div>
  </div>`
}

function bindFilter(id,change){
  const trigger=$('#'+id)
  const body=trigger.parentElement
  const list=$('#'+id+'-list')
  const items=Array.from(list.children)
  const selected=items.findIndex(item=>item.getAttribute('aria-selected')==='true')
  let index=selected, query='', lastKey=0
  function highlight(next){
    items[index].classList.remove('highlight')
    index=Math.max(0,Math.min(next,items.length-1))
    const item=items[index]
    item.classList.add('highlight')
    trigger.setAttribute('aria-activedescendant',item.id)
    const top=item.offsetTop, bottom=top+item.offsetHeight
    if(top<list.scrollTop)list.scrollTop=top
    if(bottom>list.scrollTop+list.clientHeight)list.scrollTop=bottom-list.clientHeight
  }
  function open(){
    trigger.focus({preventScroll:true})
    body.getAnimations({subtree:true}).forEach(animation=>animation.cancel())
    list.inert=false
    trigger.setAttribute('aria-expanded','true')
    body.classList.add('open')
    highlight(selected)
  }
  function close(){
    query=''
    list.inert=true
    body.classList.remove('open')
    trigger.setAttribute('aria-expanded','false')
    trigger.removeAttribute('aria-activedescendant')
  }
  async function choose(item){
    const height=body.querySelector('.fold').offsetHeight
    const scroll=list.scrollTop
    close()
    if(item===items[selected])return
    if(id==='dataset')trigger.disabled=true
    try{
      await change(item.dataset.value)
    }catch{
      trigger.disabled=false
      $('#notice').textContent=zh?'未能載入資料，請重試。':'Could not load the selected data. Please retry.'
      return
    }
    render()
    if(!$('#'+id))return
    // The dashboard re-renders on selection. Continue the fold on the new control.
    const next=$('#'+id).parentElement
    if(!reduced.matches){
      const timing={duration:180,easing:'cubic-bezier(.23,1,.32,1)'}
      const options=next.querySelector('[role=listbox]')
      options.scrollTop=scroll
      next.animate([{zIndex:2},{zIndex:2}],timing)
      next.querySelector('.fold').animate([{height:height+'px'},{height:'0px'}],timing)
      options.animate([{opacity:1},{opacity:0}],timing)
      next.querySelector('button svg:last-child').animate([{transform:'rotate(180deg)'},{transform:'none'}],timing)
    }
  }
  trigger.onclick=()=>list.inert?open():close()
  trigger.onblur=close
  list.onmousedown=e=>e.preventDefault()
  list.onclick=e=>{
    const item=e.target.closest('[role=option]')
    if(item)choose(item)
  }
  trigger.onkeydown=e=>{
    const key=e.key
    if(e.ctrlKey||e.metaKey||e.altKey)return
    if(key==='Escape' || key==='Tab'){
      close()
      return
    }
    if(key==='Enter'||key===' '){
      e.preventDefault()
      if(!e.repeat)list.inert?open():choose(items[index])
      return
    }
    const jumps={ArrowDown:index+1,ArrowUp:index-1,Home:0,End:items.length-1,PageDown:index+5,PageUp:index-5}
    if(Object.hasOwn(jumps,key)){
      e.preventDefault()
      if(list.inert)open()
      highlight(jumps[key])
    }else if(key.length===1){
      e.preventDefault()
      if(list.inert)open()
      query=(e.timeStamp-lastKey<750?query:'')+key.toLowerCase()
      lastKey=e.timeStamp
      const match=items.findIndex(item=>item.textContent.toLowerCase().startsWith(query))
      if(match>=0)highlight(match)
    }
  }
}
