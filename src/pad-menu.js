import {buttons} from './bindings.js'

export function focusable(page){
  return [...page.querySelectorAll('button,input,select,summary,[tabindex]')]
    .filter(x=>!x.disabled&&x.tabIndex>=0&&x.getClientRects().length)
}

// Tab goes round inside the open panel. From anywhere else it comes in.
export function holdTab(page,e){
  const stops=focusable(page),end=e.shiftKey?0:stops.length-1
  if(!stops.length||stops.includes(e.target)&&e.target!==stops[end])return
  e.preventDefault()
  stops[e.shiftKey?stops.length-1:0].focus()
}

// Score distance along the requested direction, with a preference for
// overlapping rows/columns. Include scrolled-off controls so focus can
// bring the next setting or journal entry into view. Left and Right keep to
// their own row while it has anything to offer.
export function nearest(rects,index,dir){
  const from=rects[index]
  if(!from)return rects.length?0:-1
  const horizontal=dir>=14,sign=dir===12||dir===14?-1:1
  let best=Infinity,result=-1
  for(let i=0;i<rects.length;i++){
    if(i===index)continue
    const r=rects[i]
    const dx=r.left+r.width/2-from.left-from.width/2
    const dy=r.top+r.height/2-from.top-from.height/2
    const along=sign*(horizontal?dx:dy)
    if(along<2)continue
    const cross=Math.abs(horizontal?dy:dx)
    const gap=Math.max(0,cross-(horizontal?r.height+from.height:r.width+from.width)/2)
    const score=along+cross*.08+gap*3+(horizontal&&gap?1e4:0)
    if(score<best){result=i;best=score}
  }
  return result
}

// A row that has scrolled out of a list waits just past the edge it left by, in
// its order. Where it really lies could be a whole page beyond the panel, and
// Down would step over the list to the buttons under it.
export function waiting(rect,box){
  const {left,width,height}=rect,over=box.top-rect.top-height,under=rect.top-box.top-box.height
  if(over<0&&under<0)return rect
  return {left,width,height,top:over>=0?box.top-height-over*.001:box.top+box.height-height*.5+under*.001}
}

export function adjust(control,delta){
  if(control.type==='range'){
    // Single steps would take ten seconds from one end of a volume to the other.
    const steps=Number(control.step)>1?1:5
    if(delta<0)control.stepDown(steps)
    else control.stepUp(steps)
    control.dispatchEvent(new Event('input',{bubbles:true}))
  }else if(control.tagName==='SELECT'){
    const options=control.options
    let next=control.selectedIndex+delta
    while(options[next]?.disabled||options[next]?.hidden)next+=delta
    if(!options[next])return true
    control.selectedIndex=next
  }else return false
  control.dispatchEvent(new Event('change',{bubbles:true}))
  return true
}

export function padMenu(el,map){
  const journal=el('journal'),overlay=el('overlay'),records=el('records')
  const canvas=el('atlas'),cursor=el('mapCursor')
  let x=.5,y=.5
  function hideCursor(){
    if(!cursor.hidden){cursor.hidden=true;map.leave()}
  }
  function reset(){
    hideCursor()
    x=y=.5
  }
  function point(select){
    const box=canvas.getBoundingClientRect()
    map.pickAt(box.left+x*box.width,box.top+y*box.height,select)
  }
  function moveCursor(s,dt){
    if(el('route').disabled)return
    if(cursor.hidden){
      canvas.focus({preventScroll:true})
      canvas.scrollIntoView({block:'nearest'})
      cursor.hidden=false
    }
    x=Math.min(1,Math.max(0,x+s.lookX*dt*.8))
    y=Math.min(1,Math.max(0,y+s.lookY*dt*.8))
    cursor.style.left=x*100+'%'
    cursor.style.top=y*100+'%'
    point(false)
  }
  function navigate(page,dir){
    const target=document.activeElement
    if(target===canvas&&dir===13){el('route').focus();return}
    if(dir>=14&&adjust(target,dir===14?-1:1))return
    const stops=focusable(page)
    // Keep Tab's scroll stop for plain text, but don't insert a stop
    // halfway through an actionable list on the way to the next row.
    if(page===journal&&target!==records&&stops.includes(records)&&stops.some(n=>n!==records&&records.contains(n))){
      stops.splice(stops.indexOf(records),1)
    }
    const rects=stops.map(node=>{
      // The whole checkbox label is a click target. The tiny box at the
      // left edge alone would make Down skip it after a wide slider.
      const target=node.type==='checkbox'?node.closest('label'):node
      const rect=target.getBoundingClientRect()
      return node!==records&&records.contains(node)?waiting(rect,records.getBoundingClientRect()):rect
    })
    let index=stops.indexOf(target)
    if(target===canvas){index=rects.length;rects.push(canvas.getBoundingClientRect())}
    const next=nearest(rects,index,dir)
    stops[next]?.focus()
  }
  function update(s,dt){
    const inBook=!journal.hidden,page=inBook?journal:overlay
    if(s.pressed&(buttons.leftShoulder|buttons.rightShoulder)){
      hideCursor()
      const right=!!(s.pressed&buttons.rightShoulder)
      const tabs=el(inBook?'chapters':'optionsTabs').children
      const index=[...tabs].findIndex(b=>b.getAttribute('aria-pressed')==='true')
      const next=tabs[(index+(right?1:-1)+tabs.length)%tabs.length]
      next.click();next.focus()
      return
    }
    // A shortcut to the camera, like the letter on the keyboard.
    if(!inBook&&s.pressed&buttons.photo){hideCursor();el('photoButton').click();return}
    if(s.direction>=0){
      hideCursor()
      navigate(page,s.direction)
    }else if(inBook){
      if(s.lookY)records.scrollTop+=s.lookY*dt*580
    }else if(s.lookX||s.lookY)moveCursor(s,dt)
    if(!(s.pressed&buttons.confirm))return
    if(!cursor.hidden){point(true);return}
    const target=document.activeElement
    if(!page.contains(target))return
    if(target.matches('button,input[type=checkbox],summary')){
      target.click()
      // A journal link can rebuild the list, retiring the focused row.
      if(!page.hidden&&!page.contains(document.activeElement))records.focus()
    }
  }
  return {reset,update}
}
