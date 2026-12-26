// For a draw that rewrites its entire active prefix every frame. Even
// after a hidden frame the newest prefix replaces every pending change
// that can be seen. A full buffer needs no range bookkeeping in Three.
export function upload(attribute,count){
  if(!count)return
  attribute.clearUpdateRanges()
  if(count<attribute.count)attribute.addUpdateRange(0,count*attribute.itemSize)
  attribute.needsUpdate=true
}
