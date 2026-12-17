import {here} from './land.js'
import {Vector3} from 'three'

// The exterior, map and indoor simulation share a single address book.
// Every trade has three keepers, requests and glazing colors.
export const trades={
  inn:{kind:'owl',label:'Walking inn',tint:0xd55651,stations:['Copper kettle','Pastry stand','Honey jars'],guest:'Bram',goods:['Midnight supper'],request:[
    'Bram has walked all night. Brew the kettle, find the honey and warm a pastry. He likes the one shaped like the sky tonight.'
  ],thanks:'Warm paws at last! Look up when you leave. The inn keeps a star for everyone who feeds a stranger.'},
  bakery:{kind:'rabbit',label:'Bakery',tint:0xe78855,stations:['Dough board','Brick oven','Icing bowl'],guest:'Fig',goods:['Moon bun','Sun tart','Comet roll'],request:[
    'Fig wants a crescent he can eat on the train. Roll it thin and dress it in sugar stars.',
    'It’s Fig’s first sunrise tomorrow. Let’s bake a round golden tart with a citrus glaze.',
    'A comet tore through Fig’s picnic. We owe him a long braided roll with a tail of plum jelly.'
  ],thanks:'I’ll save half for Luna. Does she eat the little stars first?'},
  clockworks:{kind:'cat',label:'Clockworks',tint:0x6294ae,stations:['Gear press','Clock dial','Pendulum'],guest:'Tick',goods:['Dawn alarm','Noon chime','Twilight watch'],request:[
    'Tick’s alarm forgot the sunrise. Give it a brass gear and set it to six in the morning.',
    'Our town has missed lunch twice. Fit a silver gear, then set the great hand to noon.',
    'Tick catches moths at nine each night. This watch needs a copper gear before we set it.'
  ],thanks:'Hear that? Those are my missing minutes finding their way back to me.'},
  apothecary:{kind:'moth',label:'Apothecary',tint:0x69b29e,stations:['Flower press','Cauldron','Vial rack'],guest:'Linn',goods:['Cloud balm','Night dew','Tide tonic'],request:[
    'Linn scraped a wing on a cloud. Press a rose petal and seal the balm in the pink vial.',
    'Linn cannot sleep while the moon is up. Steep lavender and bottle the dew in violet.',
    'A remedy for seasickness, please. Start with blue lotus and use the blue vial.'
  ],thanks:'That smells like the gardens above the clouds. My wings feel a lot lighter already.'},
  lanterns:{kind:'otter',label:'Lantern shop',tint:0xe39e4f,stations:['Glass bench','Wick flame','Lantern frame'],guest:'Reed',goods:['Koi lantern','Moth lantern','Whale lantern'],request:[
    'Reed needs a lamp for the fish parade. Cut amber glass and choose the frame with scales.',
    'The moth dancers leave at dusk. They asked Reed for lilac glass in a winged frame.',
    'Reed wants the whales to see this from above. Give him sea glass and a frame with fins.'
  ],thanks:'See how it leans into the wind? This one remembers how to swim.'},
  library:{kind:'owl',label:'Bookshop',tint:0x9078bc,stations:['Book stand','Inkwell','Star chart'],guest:'Quill',goods:['Fox atlas','Koi almanac','Moth folio'],request:[
    'Quill needs the star map of a fox. Start in the woodland volume and mark its tail in gold.',
    'Quill is tracking the sky fish. Consult the river volume and trace its scales in silver.',
    'Quill found a constellation with wings. Find the insect volume and mark its wings in blue.'
  ],thanks:'The stars shift every time I close the cover. I’d better read it on the walk home.'},
  teahouse:{kind:'mouse',label:'Teahouse',tint:0xdb7c9c,stations:['Tea caddy','Singing kettle','Sugar bowl'],guest:'Peony',goods:['Rose tea','Winter mint','Star jasmine'],request:[
    'Peony likes a fragrant rose tea with one cube. The kettle whistles when the water is ready.',
    'Peony brought frost from the belfry. Brew mint and add two cubes for the chill.',
    'It’s the longest night of the year. Peony wants jasmine and three whole cubes of sugar.'
  ],thanks:'A sip for each mile until home. I may need to take smaller steps.'}
}
function place(id,trade,name,host,variant){
  const entry=trades[trade]
  return {...entry,id,trade,name,host,variant,item:entry.goods[variant],story:entry.request[variant]}
}
export const inn=place('inn','inn','The Wandering Inn','Orla',0)
export const shops=[
  [-27,-56,1.3,'teahouse','The Blushing Cup','Clover',0],
  [-22,-62,.2,'lanterns','The Gilded Wick','Bay',0],
  [-17,-64,.2,'bakery','Crescent & Crumb','Pipkin',0],
  [-7,-57,-.3,'clockworks','The Early Bird','Aster',0],
  [-6,-46,2.89,'apothecary','The Cloud Garden','Rue',0],
  [1,-46,2.88,'library','The Paper Fox','Wren',0],
  [7,-58,.88,'teahouse','Peppermint Hall','Mallow',1],
  [4,-61,-.16,'lanterns','Mothlight','Tansy',1],
  [26,-59,-1.3,'bakery','Sun Flour','Biscuit',1],
  [22,-50,-1.65,'clockworks','The Twelfth Chime','Felix',1],
  [19,-39,-.99,'apothecary','Sleepy Hollow','Vivi',1],
  [-2,-38,-.32,'library','The Ink Tide','Folio',1],
  [11,-24,2.72,'bakery','The Comet Oven','Bun',2],
  [12,-32,-1.66,'teahouse','Jasmine House','Dew',2],
  [15,-34,-2,'library','The Velvet Page','Plume',2],
  [37,-9,-1.7,'lanterns','The Little Beacon','Maris',2],
  [36,-20,-1.18,'clockworks','Nine Lives','Topaz',2],
  [18,-8,-.46,'apothecary','The Lotus Bottle','Iris',2]
].map(([x,z,angle,trade,name,host,variant])=>{
  const door=here(x+2.73*Math.sin(angle),z+2.73*Math.cos(angle))
  return {...place(trade+variant,trade,name,host,variant),x,z,angle,door}
})
export const addresses=[inn,...shops]
export const furniture={
  host:new Vector3(0,0,-4.4),guest:new Vector3(3.65,0,2.6),
  left:new Vector3(-5,0,0),right:new Vector3(5,0,0),back:new Vector3(-4,0,-4.65),exit:new Vector3(0,0,6.64)
}
export const stationKeys=['left','right','back']
export function residents(){
  return [
    ['Dandy','My clock sings for lunch. Usually mine, occasionally somebody else’s.'],
    ['Skiff','The little gold lights mark doors. Try the crescent buns at Pipkin’s!'],
    ['Mimi','Cato saves Luna a seat every night. She keeps leaving little silver crumbs on the roof.'],
    ['Kit','The map lists every shop in Vesper. Pin one and press T to face its door.'],
    ['Flora','Iris makes a tonic from blue lotus. Find her striped awning beyond the pavilion.'],
    ['Dusty','Even when the inn is walking, you can climb aboard. Press B near its feet.']
  ].map(([name,line])=>({name,line,p:new Vector3(0,-100,0)}))
}
