import {label} from './bindings.js'

let device='keys',family='xbox'
export const usingPad=()=>device==='pad'
export const promptText=text=>label(text,device,family)

// Keep the original string on its own element. Relabeling a journal row
// only changes its leading text node, preserving gifts, focus and scroll.
const previous=new WeakMap()
export function writePrompt(node,text=''){
  if(previous.get(node)===text)return
  previous.set(node,text)
  if(node.dataset){
    if(text.includes('['))node.dataset.prompt=text
    else if(node.dataset.prompt)delete node.dataset.prompt
  }
  node.textContent=promptText(text)
}

// Ask for it again when the same keyboard turns out to have other letters.
export function showDevice(next,style,again=false){
  if(!again&&next===device&&(next==='keys'||family===style))return false
  device=next;family=style
  document.body.classList.toggle('pad',usingPad())
  for(const node of document.querySelectorAll('[data-prompt]')){
    const text=promptText(node.dataset.prompt)
    if(node.firstChild?.nodeType===3)node.firstChild.data=text
    else node.textContent=text
  }
  for(const node of document.querySelectorAll('[data-tip]'))node.title=promptText(node.dataset.tip)
  for(const node of document.querySelectorAll('[data-aria]'))node.setAttribute('aria-label',promptText(node.dataset.aria))
  return true
}
