// Pin the browser runtime and verify every external dependency before use.
const base='https://cdn.jsdelivr.net/pyodide/v0.27.7/full/'
const hashes={
 'pyodide-lock.json':'9c45b916001a750f4102fc287494f3eab215909c7535c626a20db80fd6333e2c',
 'pyodide.asm.js':'6b4c90de5b7172873f04f21884d0e9d2274e305fe32116558fe3e4fbe3618d51',
 'pyodide.asm.wasm':'a50dd1843f805a0b7c45b61037ee0d7b26dfe85efe0e18ef95a34ad24e401f5f',
 'pyodide.js':'b4cb23a53aba19c221659b9fb40a2f18281d685691dc06647fb0afd0681baf98',
 'python_stdlib.zip':'16611534726e5d8ac2bd8f926410b2dcb8d6f49aa24913463533b457a2115c16',
 'sqlite3-1.0.0-cp312-cp312-pyodide_2024_0_wasm32.whl':'43061928762b03482676a1e11dcef99a003148e59fe914b6a3e41180c382cfc3'
}
async function boot(){
 const bundle=await (await fetch('engine.json')).json()
 const responses=new Map()
 await Promise.all(Object.entries(hashes).map(async ([file,sha])=>{
   const url=base+file
   const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer'})
   const bytes=await response.arrayBuffer()
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')
   if(!response.ok || digest!==sha)throw Error('Runtime check failed '+file)
   responses.set(url,new Response(bytes,{headers:{'Content-Type':file.endsWith('wasm')?'application/wasm':'application/octet-stream'}}))
 }))
 self.fetch=async url=>{
   const data=responses.get(String(url))
   if(!data)throw Error('Unknown dependency')
   return data.clone()
 }
 for(const file of ['pyodide.js','pyodide.asm.js']){
   const src=URL.createObjectURL(new Blob([await (await fetch(base+file)).arrayBuffer()],{type:'text/javascript'}))
   try{importScripts(src)}finally{URL.revokeObjectURL(src)}
 }
 const py=await loadPyodide({indexURL:base})
 await py.loadPackage('sqlite3')
 responses.clear()
 for(const [file,content] of Object.entries(bundle.modules))py.FS.writeFile(file,content)
 py.FS.mkdir('data')
 py.FS.writeFile('data/synthetic.sqlite',Uint8Array.from(atob(bundle.db),s=>s.charCodeAt(0)))
 py.runPython('from engine import request')
 return py.globals.get('request')
}
const ready=boot().catch(e=>{console.error(e);return null})
self.onmessage=async({data:{id,route,body}})=>{
 try{
   const request=await ready
   if(!request)throw Error('Runtime unavailable')
   self.postMessage({id,result:JSON.parse(request(route,body))})
 }catch(e){console.error(e);self.postMessage({id,failed:true})}
}
