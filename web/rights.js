function apiFetch(path,options={}){return fetch(path,options)}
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
