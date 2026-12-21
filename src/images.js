// Share one short URL per image between Three and the journal. Keep the
// backing blob available for the life of the page, including context loss.
export function imageURL(encoded){
  const raw=atob(encoded),bytes=new Uint8Array(raw.length)
  for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i)
  return URL.createObjectURL(new Blob([bytes],{type:'image/webp'}))
}
