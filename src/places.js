import {here,plazas,roadPaths} from './land.js'
import {vesperLots,brassLots,pearlLots} from './plots.js'
import {brass,pearl,spot} from './isles.js'
import {Vector3,QuadraticBezierCurve3} from 'three'

// The exterior, map and indoor simulation share a single address book.
// Each trade has three recipes, with a different order at every address.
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
  ['teahouse','The Blushing Cup','Clover',0],
  ['lanterns','The Gilded Wick','Bay',0],
  ['bakery','Crescent & Crumb','Pipkin',0],
  ['clockworks','The Early Bird','Aster',0],
  ['apothecary','The Cloud Garden','Rue',0],
  ['library','The Paper Fox','Wren',0],
  ['teahouse','Peppermint Hall','Mallow',1],
  ['lanterns','Mothlight','Tansy',1],
  ['bakery','Sun Flour','Biscuit',1],
  ['clockworks','The Twelfth Chime','Felix',1],
  ['apothecary','Sleepy Hollow','Vivi',1],
  ['library','The Ink Tide','Folio',1],
  ['bakery','The Comet Oven','Bun',2],
  ['teahouse','Jasmine House','Dew',2],
  ['library','The Velvet Page','Plume',2],
  ['lanterns','The Little Beacon','Maris',2],
  ['clockworks','Nine Lives','Topaz',2],
  ['apothecary','The Lotus Bottle','Iris',2]
].map(([trade,name,host,variant])=>{
  const [x,z,angle]=vesperLots[trade+variant]
  const door=here(x+2.73*Math.sin(angle),z+2.73*Math.cos(angle))
  return {...place(trade+variant,trade,name,host,variant),x,z,angle,door}
})
export const addresses=[inn,...shops]
// Run a short walk straight out of each doorway, then bend into the
// nearest street or square. Stop just inside its edge to keep plazas open.
export const shopWalks=shops.map(({door,angle})=>{
  const out=new Vector3(Math.sin(angle),0,Math.cos(angle))
  const foot=door.clone().setY(0),start=foot.clone().addScaledVector(out,-.83)
  let gap=Infinity,end
  function consider(p,width){
    const d=p.distanceTo(foot),length=d-width
    if(length>=gap)return
    gap=length
    end=foot.clone().lerp(p,Math.max(0,length+.54)/Math.max(d,.01))
  }
  for(const {width,route} of roadPaths)for(const p of route)consider(p,width)
  for(const [x,z,r] of plazas)consider(new Vector3(x,0,z),r)
  const bend=foot.clone().addScaledVector(out,Math.min(.88,Math.max(0,gap)*.57))
  return new QuadraticBezierCurve3(start,bend,end).getPoints(24)
})
// Each new house uses the tools of a trade, with its own keeper, guest,
// order, shop sign and dress. The original addresses keep their save IDs.
const branches=[
  [brass,'clockworks',1,'The Thirteenth Hour','Fenn','Midge','Stolen minute',
    'Midge caught a minute running backwards. Give it a silver gear and set it to noon. Roux will know how to put it back.',
    'There! The minute stopped biting. Take it to the three hands under the great clock.'],
  [brass,'bakery',2,'Apricot & Ash','Barley','Malloway','Braided fuse',
    'Malloway lights her oven with a long braided fuse. Plum jelly keeps it burning until breakfast.',
    'One match will bake the whole street a pie. Stand well back from the crust!'],
  [brass,'library',0,'Leaf by Leaf','Fable','Tuck','Clockwork fox',
    'Tuck’s paper fox refuses to run. Find a woodland star map and gild the tail in gold.',
    'It hopped right out of the book. I hope it remembers its page.'],
  [brass,'lanterns',1,'Fire & Filigree','Saffron','Watt','Lilac ticker',
    'Watt needs a lilac lamp with wings to keep up with the minute hand. Make it bright enough to read by.',
    'A lantern for my late shifts! It flies a minute ahead so I can see where I’ll be.'],
  [brass,'teahouse',2,'The Late Teapot','Sorrel','Tilly','Tea for tomorrow',
    'Tilly takes jasmine and three cubes. Pour before tomorrow arrives or we’ll be a whole day late.',
    'My saucer just sent me a thank-you note. Dated yesterday.'],
  [brass,'apothecary',0,'Petal & Pinion','Calico','Wisp','Wing oil',
    'Wisp’s brass wings squeak on the upstroke. Rose oil in a pink bottle should quiet the hinges.',
    'All I hear now is the wind. And the clock. And the baker singing.'],
  [pearl,'library',1,'The Sunken Index','Tern','Dimple','Tide atlas',
    'Dimple needs the river charts in silver ink. Trace the sky fish to find where the little rays were born.',
    'Read it by moonlight. Three prisms will wake, then the little ones can find the shell.'],
  [pearl,'lanterns',2,'Afloat','Kelpie','Floe','Whale beacon',
    'Floe needs a light for the deepest pool. Cut sea glass, fit a pair of fins and give it a spark.',
    'Look at it breach! The whales will know where to gather.'],
  [pearl,'teahouse',1,'Low Tide Tea','Minnow','Chalk','Fog in a cup',
    'Chalk wants a cloud of mint with two sugar cubes. Catch the kettle before the fog spills out.',
    'My glasses steamed up. For a moment all I could see was yesterday’s weather.'],
  [pearl,'apothecary',2,'Vial of Blue','Cym','Brine','Pocket ocean',
    'Brine misses the sea on long train rides. A lotus in a blue vial will hold a whole tide.',
    'It sounds just like home. I’ll open it a crack whenever we pass a tunnel.'],
  [pearl,'clockworks',2,'The Tidal Watch','Skip','Fawn','Pearl timer',
    'Fawn’s oyster wakes at nine. Fit the timer with a copper gear and set the hand.',
    'Right on time! The oyster is yawning and the pearls are rolling out.'],
  [pearl,'bakery',0,'Salt & Stardust','Posy','Mica','Silver croissant',
    'Mica is saving a seat for the moon. Serve a crescent sprinkled with sugar stars.',
    'Tell Luna we’ll leave her a seat even on the nights when she’s full.']
]
export const guestHouses=branches.map(([city,trade,variant,name,host,guest,item,story,thanks])=>{
  const [u,w,angle]=(city===brass?brassLots:pearlLots)[trade]
  return {
    ...place('port'+city.id+'-'+trade,trade,name,host,variant),city,guest,item,story,thanks,
    x:city.x+u,z:city.z+w,angle,door:spot(city,u+2.82*Math.sin(angle),w+2.82*Math.cos(angle))
  }
})
export const allShops=[...shops,...guestHouses],allAddresses=[inn,...allShops]
export const furniture={
  host:new Vector3(0,0,-4.4),guest:new Vector3(3.65,0,2.6),
  left:new Vector3(-5,0,0),right:new Vector3(5,0,0),back:new Vector3(-4,0,-4.65),exit:new Vector3(0,0,6.64)
}
export const stationKeys=['left','right','back']
// Regulars pause their walk to ask about the creatures in their ward.
export const ramblers=[
  [brass,'Micael','cat',-8,3,2.8,-.56,2,
    'Listen for a ticking in the southern orchard. Stand very still and you might see the tickmouse.',
    'You found my smallest apprentice! She can fix a watch in her sleep.'],
  [brass,'Soot','moth',18,-3,1.13,3.58,3,
    'I keep finding warm little tracks on the eastern sea wall. I think my cousin is visiting.',
    'A cinder moth! I knew it. Tell her we’re having tea last Thursday.'],
  [pearl,'Beryl','otter',-9,6,2.16,1.95,4,
    'Have you seen a jellyfish with a veil? I hear her bells in the northwest at low tide.',
    'You saw the little fish too? Now I know why the bell sounds like a choir.'],
  [pearl,'Tippet','moth',11,12.35,1.89,2.38,5,
    'There’s a little ray by the southeast shore. I gave her a ribbon so she could find her tail.',
    'She kept the ribbon! I have a box full of them if her friends want one.']
].map(([city,name,kind,x,z,dx,dz,sketch,line,after])=>({city,name,kind,center:spot(city,x,z),dx,dz,sketch,line,after}))
export function residents(){
  return [
    ['Dandy','My clock sings for lunch. Usually mine, occasionally somebody else’s.'],
    ['Skiff','The little gold lights mark doors. Try the crescent buns at Pipkin’s!'],
    ['Mimi','Cato saves Luna a seat every night. She keeps leaving little silver crumbs on the roof.'],
    ['Kit','The map lists every shop in Vesper. Pin one and press [T] to face its door.'],
    ['Flora','Iris makes a tonic from blue lotus. Find her striped awning beyond the pavilion.'],
    ['Dusty','Even when the inn is walking, you can climb aboard. Press [B] near its feet.']
  ].map(([name,line])=>({name,line,p:new Vector3(0,-100,0)}))
    .concat(ramblers.map(local=>({...local,p:new Vector3(0,-100,0)})))
}
