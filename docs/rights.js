const demoLink=value=>value.startsWith('/demo-data/')?new URL(value.slice(11)+'.json',document.baseURI).href:value
let calcWorker,sequence=0
const jobs=new Map()
function startWorker(){
 if(calcWorker)return
 const worker=calcWorker=new Worker('worker.js')
 worker.onmessage=({data})=>jobs.get(data.id)?.(data)
 worker.onerror=()=>{for(const finish of jobs.values())finish({failed:true})}
}
function apiFetch(route,options={}){
 if(route==='/api/fps')return fetch('snapshot.json',options)
 startWorker()
 const id=++sequence
 return new Promise(resolve=>{
   const timer=setTimeout(()=>jobs.get(id)?.({failed:true}),60000)
   jobs.set(id,({result,failed})=>{
     jobs.delete(id)
     clearTimeout(timer)
     if(failed){
       calcWorker?.terminate()
       calcWorker=null
       result={detail:zh?'未能載入計算工具，請檢查網絡連線後重試。':'Calculator unavailable. Check your connection and retry.'}
     }
     resolve(Response.json({...result,rights:datasets.rights},{status:result.detail?422:200}))
   })
   calcWorker.postMessage({id,route,body:options.body})
 })
}
window.addEventListener('load',()=>{if(!navigator.connection?.saveData)startWorker()})
const rightsText=(policy=datasets.rights)=>zh?policy.zh:policy.en
function creditLine(policy=datasets.rights){
  return `<span data-original>${escapeText(rightsText(policy))} <a href="${policy.source}" target="_blank" rel="noopener noreferrer">${zh?'金管局網站':'HKMA website'}</a> · <a href="${policy.terms}" target="_blank" rel="noopener noreferrer">${zh?'使用條款':'Terms of use'}</a></span>`
}
async function initialData(){
  const response=await apiFetch('/api/fps')
  if(!response.ok)throw Error('Demo unavailable')
  return response.json()
}
function loadChart(key){selectMode(key)}
