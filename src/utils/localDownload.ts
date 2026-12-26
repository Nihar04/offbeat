// Download only after a user clicks a ready file. No remote transfer.
export function safeDownloadName(label:string,kind:'wav'|'png'){
  const clean=Array.from(label.normalize('NFC').replace(/[\u0000-\u001f\u007f<>:"/\\|?*]/g,'-').trim().replace(/^[. ]+|[. ]+$/g,'')).slice(0,60).join('').trim().replace(/[. ]+$/g,'')
  return 'OFFBEAT-'+(clean||'untitled')+'.'+kind
}
export function downloadBlob(blob:Blob,filename:string){
  const url=URL.createObjectURL(blob)
  const link=document.createElement('a')
  try{
    link.href=url;link.download=filename;link.style.display='none'
    document.body.appendChild(link);link.click()
    window.setTimeout(()=>URL.revokeObjectURL(url),30000)
  }catch(error){URL.revokeObjectURL(url);throw error}
  finally{link.remove()}
}
