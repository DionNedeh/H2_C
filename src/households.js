import {Color} from 'three'
import {allAddresses} from './places.js'

// Who lives here. Every trade has a look of its own, and every address has an
// accent, a few keepsakes, a picture and a note of its own within it. This
// file only holds the facts. The rooms are dressed from them.
export const souls={
  inn:        {velvet:0xbe3150,wall:0xffecd8,rug:0xfff3e4,wood:0xfff0e2,ceiling:0xffe2c4,carpet:'square',dye:[0x4660ff,0],pane:0x6f7dff,sway:3.2,blossom:0xd397dc},
  bakery:     {velvet:0xec7353,wall:0xffe6c6,rug:0xeccfa8,wood:0xffdcae,ceiling:0xffd9a4,carpet:'cushion',dye:[0xe88a2c,.72],pane:0xffa956,sway:1,blossom:0xffc583},
  clockworks: {velvet:0x236397,wall:0xd8e6ff,rug:0xdcd6f2,wood:0xc4d0ee,ceiling:0xcad9ff,carpet:'octagon',dye:[0x1f86c8,.6],pane:0x56b1ff,sway:.8,blossom:0x9fb2ff},
  apothecary: {velvet:0x3c9874,wall:0xb6ffcc,rug:0xe9ffe6,wood:0xc6ddc2,ceiling:0xbdf5cc,carpet:'square',dye:[0x14a56a,.68],pane:0x58f0a4,sway:1.1,blossom:0xc9a2ff},
  lanterns:   {velvet:0xd24b2e,wall:0xffe0c2,rug:0xfff1d4,wood:0xff9c80,ceiling:0xffc48f,carpet:'round',dye:[0xd8461c,.62],pane:0xff8a4c,sway:1.2,blossom:0xffa877},
  library:    {velvet:0x74509c,wall:0xeadcff,rug:0xe9d9ff,wood:0xd2b2dc,ceiling:0xd8c6ff,carpet:'cut',dye:[0x7a35d6,.7],pane:0xb27cff,sway:.8,blossom:0xb79cff},
  teahouse:   {velvet:0xd97096,wall:0xffe9e4,rug:0xdcaeb2,wood:0xffc4b4,ceiling:0xffcfd6,carpet:'scalloped',dye:[0xe04c8c,.6],pane:0xff8fc0,sway:1.3,blossom:0xffa9c6}
}
// The three branches of each trade dress their rooms for dawn, daylight and
// twilight. Orla's inn keeps the exact burgundy and gold of its sign.
const hours=[0xffffff,0xffefa9,0xbec8ff],shores=[0xffffff,0xffd7ac,0xbdeaff]
const woods=[0xffffff,0xf6ddc4,0xe2edf2]
const gentle=(hex,k)=>new Color(1,1,1).lerp(new Color(hex),k)
export function paletteOf(room){
  const soul=souls[room.trade],region=room.city?.id||0,{variant}=room
  const tone=new Color(hours[variant]).multiply(new Color(shores[region]))
  const hue=[0,.087,-.118][variant]+[0,-.061,.178][region]
  // The rugs and papers carry a painted palette. Turn it only part of the
  // way to the accent, or six dyes would come out as one.
  const accent=new Color(soul.velvet).offsetHSL(hue,0,0)
  const cloth=tone.clone().lerp(new Color(1,1,1),.35)
  const leaning=new Color(soul.dye[0]).offsetHSL(hue*.8,0,0)
  return {
    accent,velvet:accent.clone(),wall:new Color(soul.wall).multiply(cloth),rug:new Color(soul.rug).multiply(cloth),
    wood:new Color(soul.wood).multiply(new Color(woods[region])).multiply(gentle(hours[variant],.4)),
    ceiling:new Color(soul.ceiling).multiply(cloth),
    blossom:new Color(soul.blossom).offsetHSL(hue*.7,0,0),
    // How far the blue of the window leans to the trade, and what it lends the air.
    dye:leaning,lean:soul.dye[1],pane:new Color(soul.pane).offsetHSL(hue*.8,0,0),
    carpet:soul.carpet,sway:soul.sway,trade:room.trade,room
  }
}

// What the weather does beyond the glass: 0 a clear night, 1 rain on the
// pane, 2 petals, feathers or foam going by.
// keep: three things behind the counter. picture: what the frame on the wall
// shows. note: the slip of paper pinned under it. pet: who sleeps on the books.
const at={
  inn:{sky:0,keep:['boots','keys','bell'],picture:['inn','Orla, first step'],note:['Stars kept for','strangers: 1','(more on the way)'],coat:0xc77741},
  teahouse0:{sky:2,keep:['rose','cup','fan'],picture:['cup','Clover & Peony'],note:['Peony: ONE cube.','She will ask for two.'],coat:0xf2b8c0},
  lanterns0:{sky:0,keep:['koi','float','spool'],picture:['koi','The fish parade'],note:['Parade at dusk.','Reed carries the','front lantern.'],coat:0xf0a45c},
  bakery0:{sky:0,keep:['crescent','jar','chair'],picture:['moon','Luna’s seat'],note:['Cato: one bun,','extra crumbs.','They are for the roof.'],coat:0xf6dcb8},
  clockworks0:{sky:0,keep:['cuckoo','watch','oil'],picture:['bird','Aster & the bird'],note:['Tick: SIX o’clock.','Not six-ish.'],coat:0x8a8fb4},
  apothecary0:{sky:0,keep:['cloud','jar','mortar'],picture:['wing','Linn, mended'],note:['Linn: no cartwheels','until Thursday.'],coat:0xd9c7f0},
  library0:{sky:0,keep:['fox','quill','inkpot'],picture:['fox','The Paper Fox'],note:['If the fox is not on','the shelf, look under','the shelf.'],coat:0xd98a4e},
  teahouse1:{sky:2,keep:['mint','cup','snow'],picture:['bell','Frost, High Belfry'],note:['Keep the frost cold.','Keep Peony warm.'],coat:0xcfeedd},
  lanterns1:{sky:2,keep:['moth','spool','float'],picture:['moth','Poppy Cove dance'],note:['12 moths, 11 lamps.','Tansy goes without.'],coat:0xb7a3d6},
  bakery1:{sky:0,keep:['sunflower','jar','whisk'],picture:['sun','First sunrise'],note:['First tray goes to','Pip by the pond.'],coat:0xffd98c},
  clockworks1:{sky:1,keep:['bell','watch','oil'],picture:['bell','The twelfth chime'],note:['Dandy’s clock sings','for lunch. It is not','one of ours.'],coat:0x9aa8c0},
  apothecary1:{sky:1,keep:['poppy','cap','jar'],picture:['moon','Vivi, not asleep'],note:['Ring softly.','Then wait.','Then ring softly.'],coat:0xb9c6ef},
  library1:{sky:1,keep:['ship','quill','inkpot'],picture:['koi','Tide tables'],note:['Tideglass Pier:','high tide at nine,','fry at half past.'],coat:0x9cc3cf},
  bakery2:{sky:0,keep:['comet','whisk','jar'],picture:['comet','What hit the picnic'],note:['Fig: we are SORRY','about the sandwiches.'],coat:0xe6b0a0},
  teahouse2:{sky:2,keep:['jasmine','cup','fan'],picture:['bonsai','Ninety winters'],note:['The longest night:','three cubes, no','questions.'],coat:0xf4efd8},
  library2:{sky:0,keep:['moth','quill','candle'],picture:['moth','A folio with wings'],note:['Quill: three volumes','overdue. Bring the','stars back too.'],coat:0xa98ad0},
  lanterns2:{sky:1,keep:['lighthouse','float','whale'],picture:['whale','Seen from above'],note:['Kelp still wants to','be a lighthouse.','Send the brochure.'],coat:0x8fc7d8},
  clockworks2:{sky:0,keep:['cat','candle','watch'],picture:['cat','Topaz, aged six'],note:['Lives used: 3','Lives left: 6','Watches: 9'],coat:0xe8b765},
  apothecary2:{sky:0,keep:['lotus','jar','mortar'],picture:['lotus','Flora’s awning'],note:['Flora brought more','lotus. The bath is','full. So is the sink.'],coat:0x9ab7f2},
  'port1-clockworks':{sky:0,keep:['thirteen','feather','watch'],picture:['swallow','It went that way'],note:['Minutes caught: 1','Minutes bitten by: 1'],coat:0xd9a05a},
  'port1-bakery':{sky:0,keep:['matches','apricot','jar'],picture:['pie','The whole street'],note:['One match.','Malloway, ONE.'],coat:0xeea76a},
  'port1-library':{sky:0,keep:['fox','leaf','quill'],picture:['fox','Tuck’s runaway'],note:['Pressed leaves:','please do not press','the reader.'],coat:0xc9743c},
  'port1-lanterns':{sky:0,keep:['moth','spool','feather'],picture:['lamp','Watt, on time'],note:['The lilac one flies','a minute ahead.','Leave the door open.'],coat:0xc6a0d8},
  'port1-teahouse':{sky:0,keep:['calendar','cup','spoon'],picture:['cup','Tomorrow, 4 o’clock'],note:['Cricket: thank you','for tomorrow. It was','delicious.'],coat:0xe0bc8a},
  'port1-apothecary':{sky:0,keep:['wing','oil','rose'],picture:['wing','Wisp, upstroke'],note:['Wisp: two drops on','each hinge. Not in','the ears.'],coat:0xd8b08c},
  'port2-library':{sky:1,keep:['shell','inkpot','ship'],picture:['ray','Dimple’s river'],note:['The rays were born','where the river','turns round.'],coat:0x8fd6d8},
  'port2-lanterns':{sky:2,keep:['whale','float','shell'],picture:['whale','Floe, listening'],note:['Leave a light in the','deepest pool.','They do look.'],coat:0x7fc4e6},
  'port2-teahouse':{sky:1,keep:['glasses','cup','starfish'],picture:['cloud','Yesterday’s weather'],note:['Found in a cup: one','pair of spectacles.','Ask for Chalk.'],coat:0xb6e2df},
  'port2-apothecary':{sky:2,keep:['ship','shell','ticket'],picture:['wave','Brine’s window seat'],note:['Do not open the sea','inside a tunnel.','Do not ask how we','know.'],coat:0x86b4ec},
  'port2-clockworks':{sky:0,keep:['oyster','watch','shell'],picture:['oyster','Up at nine'],note:['Fawn: nine means','NINE. The oyster','sulks.'],coat:0xd7c3e6},
  'port2-bakery':{sky:0,keep:['crescent','salt','chair'],picture:['moon','The seat by the glass'],note:['RESERVED','for Luna.','(Mica is only','keeping it warm.)'],coat:0xf0e2ea}
}
export const homes=new Map(allAddresses.map(room=>[room.id,at[room.id]]))
export const homeOf=room=>homes.get(room.id)
