// Standard layout in physical button order. A key can have more than
// one meaning, but a prompt always describes a specific action.
const layout=[
  ['Space','A','✕','B'],['X','B','○','A'],['E','X','□','Y'],['L','Y','△','X'],
  ['C','LB','L1','L'],['B','RB','R1','R'],['Q','LT','L2','ZL'],['Shift','RT','R2','ZR'],
  ['J','View','Create','−'],['G','Menu','Options','+'],['T','LS click','L3','LS click'],['F','RS click','R3','RS click'],
  ['ZoomIn','D-pad ↑'],['ZoomOut','D-pad ↓'],['H','D-pad ←'],['M','D-pad →']
]
// Bit masks for simultaneous buttons and held directions, in layout order.
export const buttons={
  confirm:1<<0,back:1<<1,use:1<<2,photo:1<<3,leftShoulder:1<<4,rightShoulder:1<<5,aim:1<<6,sprint:1<<7,
  journal:1<<8,map:1<<9,leftClick:1<<10,rightClick:1<<11,
  up:1<<12,down:1<<13,left:1<<14,right:1<<15
}
const notes=[null,'KeyS','KeyA','KeyD']
const codes=layout.map(([key])=>key.length===1?'Key'+key:key==='Shift'?'ShiftLeft':key)
const columns={xbox:1,playstation:2,switch:3}
const caps={}
for(const [family,col] of Object.entries(columns)){
  const map=caps[family]={WASD:'Left stick',Look:'Right stick'}
  for(const row of layout)map[row[0]]=row[col]??row[1]
  Object.assign(map,{P:map.Q,V:map.L,Esc:map.G,Enter:map.Space,A:map.H,S:map.ZoomOut,D:map.M,
    R:family==='playstation'?'L3 + R3':'Click both sticks'})
}

export function padKey(button,{puzzle,room,aiming,menu}){
  if(menu){
    if(button===1)return 'Escape'
    if(button===8||button===9||button===10)return codes[button]
    return null
  }
  if(puzzle&&button===0)return 'Enter'
  if(button===1&&room&&!puzzle)return 'KeyB'
  if(button===6&&room)return 'KeyP'
  if(button>=12){
    if(puzzle)return notes[button-12]
    if(aiming&&button>=14)return null
  }
  return codes[button]
}

// The game listens to places on the keyboard, so WASD is the same cross on
// every layout. A prompt has to name the letter that is printed there.
let printed={}
export function setKeycaps(letters={}){printed=letters}
export const keycap=key=>printed[key]??key
const keyboard=key=>key==='WASD'?[...key].map(keycap).join(''):keycap(key)

const token=/\[([a-zA-Z]+)\]/g
export function label(text,device='keys',family='xbox'){
  if(!text?.includes('['))return text
  const map=device==='pad'?(caps[family]??caps.xbox):null
  if(map)text=text.replaceAll('[A] / [S] / [D]','D-pad ← / ↓ / →')
    .replaceAll('[A] / [D]','D-pad ← / →').replaceAll('[A], [S] and [D]','D-pad ←, ↓ and →')
  return text.replace(token,(match,key)=>map?.[key]??(key in caps.xbox?keyboard(key):match))
}
