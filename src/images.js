// Share one short URL per image between Three and the journal. Keep the
// backing blob available for the life of the page, including context loss.
export function imageURL(encoded){
  // Recent browsers decode the whole text at once. Others go letter by letter.
  let bytes=Uint8Array.fromBase64?.(encoded)
  if(!bytes){
    const raw=atob(encoded)
    bytes=new Uint8Array(raw.length)
    for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i)
  }
  return URL.createObjectURL(new Blob([bytes],{type:'image/webp'}))
}
