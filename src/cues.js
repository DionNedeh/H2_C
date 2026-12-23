import {degree,harmony,inScale} from './score.js'

// A game asks for plain frequencies. Pull any that would fall between the keys
// up to the next note of G major. Those already in tune pass through untouched,
// so the bells of the listening puzzles keep their exact pitch.
export function inKey(hz){
  const n=69+12*Math.log2(hz/440),near=Math.round(n)
  if(inScale(near)&&Math.abs(n-near)<.14)return hz
  const next=inScale(near)?near:degree(near,1)
  return 440*2**((next-69)/12)
}
const five=[0,2,4,7,9]
// Steps up a ladder of five notes from the G below middle C.
export const rung=i=>67+five[((i%5)+5)%5]+12*Math.floor(i/5)

// The results of what the player does. The main tune of each still comes with
// the event. These parts dress it: every reward has an instrument, a shape and
// a direction of its own, and all of them sit in the key of the score.
export function rewards({note,grain}){
  let place=-99,shimmer=0
  const run=(name,notes,gap,length,level,delay=0,side=.4)=>notes.forEach((n,i)=>
    note(name,n,delay+i*gap,length,level*(.8+.2*i/Math.max(1,notes.length-1)),side*(2*i/Math.max(1,notes.length-1)-1)))
  const chord=(name,notes,delay,length,level,roll=.018)=>notes.forEach((n,i)=>
    note(name,n,delay+i*roll,length,level,(i/Math.max(1,notes.length-1)-.5)*.7))
  const up=(from,count)=>Array.from({length:count},(_,i)=>rung(from+i))
  const parts={
    // The night grows a little: finishing a quest, a delivery, an order.
    complete(){
      chord('choir',[55,62,67,71],0,3,.021,.05);chord('choir',[60,64,67,76],1.05,2.4,.015,.05)
      run('harp',up(0,14),.066,1.5,.021,.04,.7)
      for(const [i,n] of [86,83,81,79,74,83,79].entries())note('bell',n,1.05+i*.182,1.9,.019,i%2?.45:-.45)
      note('bass',43,0,1.6,.05,0)
    },
    posted(best){
      // An envelope, a stamp, and the last chord coming home to G.
      chord('pluck',[62,66,69],0,.7,.02);chord('pluck',[55,62,67,71],.43,1.4,.026,.028)
      run('celesta',[79,83,86,91],.07,1.1,.019,.5);note('bell',67,.43,2,.018)
      if(best)run('box',[86,88,91,95,98].map(n=>Math.min(96,n)),.082,1,.02,.98,.6)
    },
    served(){
      // The first bar of the theme on a music box, like a lid being lifted.
      chord('harp',[43,55,62,67,71,74],0,1.8,.02,.045);chord('pad',[55,62,71],.1,2.2,.016)
      for(const [i,n] of [83,86,88,86].entries())note('box',n,.62+[0,.24,.36,.6][i],1.2,.027,-.2+.15*i)
      note('glass',91,1.5,1.8,.012,.4)
    },
    crafted(i=1){
      const root=[67,69,71][(i-1)%3]??67
      chord('pluck',[root,degree(root,2),degree(root,4)],0,.7,.02,.03)
      note('celesta',degree(root,7),.13,1,.019,.35);note('glass',degree(root,9),.24,1,.009,-.4)
    },
    chime(i=0){
      const n=rung(3+i%8)
      note('kalimba',n,0,.9,.03,-.2);note('celesta',n+12,.055,1.1,.015,.3);note('glass',degree(n,2),.12,1.2,.009,-.35)
    },
    ring(){run('celesta',up(6,7),.041,.8,.02,0,.6);note('bell',74,.03,2,.024);note('glass',91,.3,1.6,.011,.3)},
    weave(){run('harp',[86,83,79,76,74,76,79,83,86,91],.058,1,.016,0,.6);note('glass',86,.6,1.8,.011,.2)},
    learn(){run('harp',up(-5,16),.058,1.4,.022,0,.7);chord('choir',[62,67,74],.5,2,.018);run('celesta',[91,86,91,95],.09,1,.015,1)},
    ride(){run('harp',up(1,8),.044,.9,.018,.02,.5)},
    // The inn answers from across the water, then lights its windows.
    summon(){
      for(const [i,n] of [43,50,55].entries())note('squeeze',n,.18+i*.02,2.4,.024,-.3+.2*i)
      note('squeeze',59,.95,1.7,.02,-.1);note('bass',43,.18,1.8,.04,-.2);run('glass',[79,83,86],.21,1.6,.01,1.5)
    },
    arrive(){chord('choir',[55,62,67,74],.05,2.6,.018,.05);run('celesta',[91,86,83,79,74],.085,1.1,.015,.5);note('bell',62,.4,2.4,.02)},
    crossing(){note('bell',67,0,1.7,.022,-.3);note('bell',74,.27,1.9,.02,.3);chord('squeeze',[55,59,62],.6,1,.015,.01)},
    aurora(){
      chord('choir',[43,55,62,67,71],0,3.4,.026,.09);chord('choir',[48,55,64,67,76],2.05,3.4,.024,.07)
      run('harp',up(-5,16),.115,2,.021,.1,.8);run('celesta',up(9,8).map(n=>Math.min(98,n)),.115,1.8,.015,2,.6)
      note('bell',55,0,3,.028);note('bell',67,2.05,3,.024)
    },
    memory(){
      chord('pad',[55,62,71,74],0,2.8,.02,.05);run('harp',[62,67,71,74,79,83],.09,1.6,.019,.1)
      note('box',86,.75,1.5,.018,.3);note('box',91,.99,1.6,.015,.45)
    },
    award(){note('box',86,.05,1.2,.022,.25);note('box',91,.17,1.4,.022,.42);note('glass',95>93?93:95,.3,1.3,.007,.5)},
    rank(){
      run('harp',up(0,11),.05,1.4,.02,0,.6);chord('choir',[55,62,67,74],.45,2.4,.02,.04)
      for(const [i,n] of [79,83,86,91].entries())note('bell',n,.55+i*.13,2,.016,-.4+.27*i)
    },
    door(room){
      // The bell on its spring over the shop door, only on the way in.
      if(!room)return
      for(const [i,n] of [91,88,91].entries())note('chime',n,.05+i*.115,.5,.016-.004*i,.3)
    },
    place(_,now){
      if(now-place<16)return
      place=now
      const [,fifth,,top]=harmony(shimmer++*8)
      note('glass',fifth+24,0,2,.011,-.4);note('glass',top+12,.2,2.2,.011,.4)
    },
    hint(){note('felt',62,0,.4,.03,.05);note('felt',59,.11,.6,.026,-.05)},
    rescue(){run('glass',[86,83,79,74,71,67],.075,1.2,.013,0,-.5);chord('pad',[55,62,67],.4,1.7,.017)},
    // A tap on the dial, a hello, the moon looking round.
    tick(){note('tick',81,0,.1,.03,0)},
    greet(){note('kalimba',74,.03,.6,.018,-.1);note('kalimba',79,.1,.7,.016,.1)},
    mooncall(){run('glass',[86,91],.14,1.9,.013,.16,.4);note('pad',74,.2,1.2,.008,.2)}
  }
  return (kind,data,now=0)=>{
    const part=parts[kind]
    if(part)part(data,now)
    return !!part
  }
}
