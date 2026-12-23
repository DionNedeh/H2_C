import {MeshBasicMaterial} from 'three'
import {harborAtlas,columns,rows,awning} from './harbor-atlas.js'
import {hearth} from './finishes.js'
import {roomSheet,roomFragment} from './window-rooms.js'

// The tall houses on the sea walls of both cities. Across the water a front is
// one small painted tile, and there that is plenty. Nyx also walks right past
// their doors, so near to him the wall is laid again at its true size: single
// bricks, oak frames, carved arches, and rooms that are lived in behind the
// glass. Nothing is added to the mesh. Every wall carries a slip with its
// width, its height, its number and the way it faces.
export const near=[24,42]
const glsl=n=>n.toFixed(4)
export const facade=`
varying vec3 sight;flat varying vec4 slip;
vec3 pane,gaze;float lodger;
const float surfaceKind=6.;
${roomFragment}
float dice3(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
float mist(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(dice3(vec3(i,1.)),dice3(vec3(i+vec2(1.,0.),1.)),f.x),
    mix(dice3(vec3(i+vec2(0.,1.),1.)),dice3(vec3(i+1.,1.)),f.x),f.y);
}
// Below zero inside an opening that stands on y=0 under a round head.
float doorway(vec2 p,float half_,float tall){
  vec2 q=vec2(abs(p.x),p.y-tall+half_);
  return q.y>0.?length(q)-half_:max(q.x-half_,-p.y);
}
// One inside a line of this half width, faded where it is finer than a pixel.
float line(float d,float width,float aa){return (1.-smoothstep(width-aa,width+aa,abs(d)))*min(1.,2.*width/aa);}
// Bricks in running bond, or dressed blocks. Red: the joint. Green: a shade
// for each stone. Blue: the lit upper edge.
vec3 courses(vec2 m,vec2 size,float joint,float aa){
  vec2 at=m/size;at.x+=.5*mod(floor(at.y),2.);
  vec2 cell=floor(at),f=fract(at)*size,gap=min(f,size-f);
  float clear=1.-smoothstep(.25*size.y,.8*size.y,aa);
  float edge=1.-smoothstep(joint-aa,joint+aa,min(gap.x,gap.y));
  return vec3(edge*clear,mix(.5,dice3(vec3(cell,slip.z)),clear),(1.-smoothstep(joint,joint+.03+aa,size.y-f.y))*(1.-edge)*clear);
}
// How soft a drawn edge has to be when the wall moves on this far per pixel.
float finest(vec4 to){return max(.0015,.7*length(abs(to.xy)+abs(to.zw)));}
// cellTo is how the cell changes from pixel to pixel and slantTo how the view
// through the glass does. Both are measured before anybody asks whether
// this is a wall at all, see window-rooms.js.
vec3 townHouse(vec3 painted,vec3 shade,vec2 cell,float id,float away,vec4 cellTo,vec4 slantTo){
  vec2 m=cell*slip.xy;
  vec4 to=cellTo*slip.xyxy;
  float aa=finest(to);
  float code=floor(slip.z),kind=floor(code*.25),house=fract(slip.z);
  bool front=mod(code,4.)<.5,rose=id<4.5,lilac=id>4.5&&id<5.5,ochre=id>5.5&&id<6.5;
  vec3 up=vec3(0.,1.,0.),n=vec3(sin(slip.w),0.,cos(slip.w)),across=vec3(n.z,0.,-n.x);
  float grain=mist(m*vec2(3.1,2.7)+house*31.),fine=mist(m*17.+house*77.);

  // The wall itself.
  vec3 coat=rose?vec3(.34,.093,.062):lilac?vec3(.2,.115,.27):ochre?vec3(.53,.235,.14):vec3(.07,.115,.2);
  coat*=mix(.42,1.,(1.-smoothstep(.72,1.,cell.y)))*mix(.62,1.,smoothstep(0.,.24,cell.y));
  if(rose||!ochre&&!lilac){
    vec3 lay=courses(m,rose?vec2(.29,.105):vec2(.62,.3),rose?.011:.014,aa);
    coat*=.7+.6*lay.g+.25*lay.b;
    coat=mix(coat,rose?vec3(.26,.15,.13):vec3(.05,.06,.12),lay.r*.75);
    coat*=.86+.28*fine;
  }else{
    // Limewash, patched and rubbed, with the trowel still to be seen in it.
    coat*=.78+.34*grain+.16*fine;
    coat=mix(coat,coat*vec3(.72,.62,.66),smoothstep(.6,.86,mist(m*1.3+house*53.))*.7);
  }
  vec3 wall=coat;
  float glazed=0.;
  if(ochre){
    // Oak posts, rails and a brace in each upper corner.
    float u=min(cell.x,1.-cell.x)*slip.x,bay=slip.x*.343,h=m.y;
    float post=min(abs(u-.09),abs(u-bay))-.075;
    float rail=min(min(abs(h-.1),abs(h-slip.y*.53)),abs(h-slip.y+.13))-.08;
    vec2 a=vec2(.16,slip.y*.53+.62),b=vec2(bay-.05,slip.y-.2);
    vec2 pa=vec2(u,h)-a,ba=b-a;
    float brace=length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.))-.055;
    brace=max(brace,slip.y*.89-h);
    float beam=min(min(post,rail),brace);
    vec3 oak=vec3(.075,.034,.031)*(.7+.9*mist(vec2(m.x*(rail<post?2.:34.),m.y*(rail<post?34.:2.))));
    oak+=vec3(.05,.026,.02)*(1.-smoothstep(.0,.02+aa,abs(beam+.02)));
    wall*=1.-.45*(1.-smoothstep(0.,.09,beam));
    wall=mix(wall,oak,1.-smoothstep(-aa,aa,beam));
  }else{
    // Dressed stones climb the corners, long and short by turns.
    float j=floor(m.y/.3),wide=mod(j,2.)<.5?.42:.28,f=fract(m.y/.3)*.3;
    float quoin=min(m.x,slip.x-m.x)-wide,joint=min(f,.3-f);
    vec3 dressed=(rose?vec3(.36,.2,.15):vec3(.33,.28,.4))*(.72+.4*dice3(vec3(j,house,step(slip.x*.5,m.x)))+.2*fine);
    dressed*=1.-.55*line(joint,.008,aa);dressed+=.05*(1.-smoothstep(.01,.05+aa,.3-f));
    wall*=1.-.35*(1.-smoothstep(0.,.07,quoin));
    wall=mix(wall,dressed,1.-smoothstep(-aa,aa,quoin));
  }

  // Which opening is this one nearest to?
  float column=min(2.,floor(cell.x*3.)),upper=step(.5,cell.y);
  vec3 row=upper>.5?vec3(${rows[1].map(glsl)}):vec3(${rows[0].map(glsl)});
  float middle=column<.5?${glsl(columns[0])}:column<1.5?${glsl(columns[1])}:${glsl(columns[2])};
  bool entry=front&&upper<.5&&(kind>1.5?column==1.:kind>.5&&column==0.);
  // A workshop takes the room of two windows and brings a glass of its own.
  bool blank=front&&upper<.5&&kind>.5&&kind<1.5&&column>.5;
  vec2 p=vec2((cell.x-middle)*slip.x,(cell.y-row.x)*slip.y);
  float half_=.5*row.z*slip.x,tall=row.y*slip.y;
  if(entry){p.y=m.y;half_=max(half_,.42);tall=clamp(slip.y*.4,1.85,2.5);}
  float d=blank?9.:doorway(p,half_,tall),spring=tall-half_;
  float number=column+3.*upper+7.*mod(code,4.);
  // The painted sheet knows who is at home. Ask it beside the glazing bar, so
  // that no lamp goes out as Nyx comes nearer.
  vec2 lamp=vec2(middle+.2*row.z,row.x+.42*row.y)-.5;
  vec3 hint=textureLod(map,vec2((mod(id,4.)+.5)*.25,.625)+lamp*.23,1.).rgb;
  float home=entry||hint.r>.42?1.:0.;
  vec3 warm=mix(vec3(1.,.55,.22),vec3(1.,.72,.4),dice3(vec3(number,house,4.)));
  // Lamplight spills over the reveal and out along the wall.
  wall+=(wall*2.6+.015)*warm*home*exp(-3.6*max(0.,d-.1))*.9;

  // Carved surround, a stone at a time, with a keystone.
  float ring=entry?.2:.15,angle=atan(p.x,p.y-spring);
  float stones=p.y>spring?angle*(half_+.1)/.2:(p.y-spring)/.24+.5*sign(p.x)+40.;
  float rib=abs(fract(stones)-.5),rim=ring+.05*step(.5,fract(floor(stones)*.5))*step(p.y,spring);
  vec3 trim=ochre?vec3(.34,.17,.1):rose?vec3(.42,.27,.2):vec3(.42,.36,.5);
  vec3 arch=trim*(.7+.45*dice3(vec3(floor(stones),number,house))+.2*fine);
  arch*=1.-.5*smoothstep(.46-aa*3.,.5,rib)*(1.-smoothstep(.04,.12,aa));
  arch*=.72+.55*(1.-smoothstep(.03,ring+.02,d));
  arch+=arch*warm*home*2.2*exp(-9.*max(0.,d-.03));
  wall*=1.-.5*(1.-smoothstep(rim-.01,rim+.13,d))*smoothstep(-.3,-.05,p.y);
  wall=mix(wall,arch,(1.-smoothstep(rim-aa,rim+aa,d))*step(-.02,p.y));
  float key=max(abs(p.x)-.075-.12*(p.y-tall),max(p.y-tall-.27,tall-.03-p.y));
  if(!blank)wall=mix(wall,trim*(1.25+.5*smoothstep(.0,.2,p.y-tall)),1.-smoothstep(-aa,aa,key));

  if(entry){
    // A panelled door under a lit fan. Every house has chosen its colour.
    if(d<.02+3.*aa){
      float pick=dice3(vec3(house,9.,2.));
      vec3 dye=pick<.25?vec3(.03,.13,.14):pick<.5?vec3(.2,.035,.06):pick<.75?vec3(.05,.05,.17):vec3(.11,.045,.13);
      vec2 q=vec2(abs(p.x),p.y);
      vec3 leaf=dye*(.75+.5*mist(vec2(p.x*42.,p.y*2.+house*9.)));
      vec2 panel=abs(q-vec2(half_*.5,p.y<spring*.5?spring*.27:spring*.73))-vec2(half_*.28,spring*.17);
      float inset=max(panel.x,panel.y);
      leaf*=1.-.5*line(inset,.018,aa);leaf+=dye*.9*line(inset-.03,.01,aa)*step(p.y,spring);
      leaf=mix(leaf,vec3(.02,.01,.025),line(p.x,.008,aa));
      vec2 rose4=abs(q-vec2(half_*.5,spring*.73));
      leaf=mix(leaf,vec3(.85,.48,.17),1.-smoothstep(-aa,aa,rose4.x*1.8+rose4.y-.1));
      float knob=length(p-vec2(.07,spring*.47))-.034;
      leaf=mix(leaf,vec3(1.,.66,.26)*(1.+.5*(1.-smoothstep(-.03,.0,knob+.4*(p.y-spring*.47)))),1.-smoothstep(-aa,aa,knob));
      if(p.y>spring){
        float a=atan(p.x,p.y-spring)*2.55,r=length(vec2(p.x,p.y-spring))/half_;
        float bar=max(line((fract(a+.5)-.5)*r*.36,.011,aa),line((r-.42)*half_,.014,aa));
        vec3 glass=warm*(1.25-.45*r)*(.75+.5*dice3(vec3(floor(a+.5),number,house)));
        glass=mix(glass,glass*vec3(1.1,.62,.5),step(.6,dice3(vec3(floor(a+.5),house,step(.42,r)))));
        leaf=mix(glass,vec3(.03,.014,.024),bar);
        glazed=(1.-smoothstep(-.06,-.05,d))*(1.-bar);
      }
      leaf=mix(leaf,vec3(.07,.032,.034),max(line(p.y-spring,.045,aa),smoothstep(-.06,-.05,d)));
      leaf*=.55+.45*(1.-smoothstep(-.12,0.,d));
      wall=mix(wall,leaf,1.-smoothstep(-aa,aa,d));
    }
  }else if(d<.02+3.*aa){
    // A room, and a little beyond it for a soft rim.
    float span=2.*half_;
    pane=vec3(p.x,p.y-spring,spring)/span;
    gaze=vec3(dot(sight,across),dot(sight,up),dot(sight,n));
    lodger=fract(dice3(vec3(number,floor(house*977.),3.)));
    float along=clamp(-gaze.z/max(.01,length(sight)),0.,1.);
    vec3 mirrored=mix(vec3(.5,.26,.42),vec3(.13,.1,.38),smoothstep(-.05,.4,sight.y/length(sight)));
    vec3 glass=roomLight(warm*home,mirrored,along,away,to/span,slantTo);
    float bars=max(line(p.x,.017,aa),line(p.y-spring,.022,aa));
    bars=max(bars,line(p.y-spring*.5,.013,aa));
    bars=max(bars,smoothstep(-.05,-.04,d));
    vec3 sash=vec3(.12,.055,.045)*(1.+warm*home*(.9+1.2*(1.-smoothstep(0.,.2,abs(p.x)))));
    wall=mix(wall,mix(glass,sash,bars),1.-smoothstep(-aa,aa,d));
    glazed=(1.-bars)*(1.-smoothstep(-aa,aa,d));
  }
  // A sill to lean on, with its shadow, and flowers on most of the upper ones.
  if(!entry&&!blank){
    float reach=half_+.17,ledge=max(abs(p.x)-reach,abs(p.y+.055)-.05);
    float under=max(abs(p.x)-reach,abs(p.y+.2)-.12);
    wall*=1.-.5*(1.-smoothstep(-.08,.02,under));
    wall=mix(wall,trim*(.8+.9*smoothstep(-.06,-.01,p.y))+warm*home*.12*smoothstep(-.03,-.005,p.y),1.-smoothstep(-aa,aa,ledge));
    if(upper>.5&&dice3(vec3(number,house,8.))>.34){
      float box=max(abs(p.x)-half_-.06,abs(p.y+.0)-.085);
      wall=mix(wall,(lilac||!rose&&!ochre?vec3(.05,.17,.2):vec3(.24,.09,.05))*(.8+.5*smoothstep(-.08,.08,p.y)),1.-smoothstep(-aa,aa,box));
      if(p.y>-.14&&p.y<.36&&abs(p.x)<reach+.1)for(int i=0;i<9;i++){
        vec2 g=p/.084,c=floor(g)+vec2(float(i%3)-1.,float(i/3)-1.),r=vec2(dice3(vec3(c,number+house)),dice3(vec3(c.yx,number-house)));
        vec2 at=(c+.5+.8*(r-.5))*.084;
        float mound=.2-.07*abs(at.x)/half_-.1*r.x;
        if(at.y>mound||at.y<-.02-.16*r.y*r.y||abs(at.x)>half_+.05)continue;
        vec2 o=p-at;float R=.036+.03*r.x,e=length(o*vec2(1.,1.25))-R;
        bool bloom=r.y>.6;
        vec3 leafy=mix(vec3(.02,.075,.05),vec3(.07,.17,.08),r.x)*(1.+2.*(o.y+R)/R*.5);
        vec3 petal=(r.x<.4?vec3(.62,.16,.36):r.x<.72?vec3(.42,.24,.72):vec3(.9,.5,.36))*(.55+.7*smoothstep(-R,R,o.y));
        petal=mix(petal,vec3(1.,.8,.4),1.-smoothstep(R*.2,R*.3,length(o)));
        wall=mix(wall,(bloom?petal:leafy)*(.8+warm*home*.6),1.-smoothstep(-aa,aa,e));
        glazed*=smoothstep(-aa,aa,e);
      }
    }
  }

  if(rose||ochre){
    // The awning hangs out over the lower windows and shades them.
    float top=${glsl(awning[1])}*slip.y,foot=${glsl(awning[0])}*slip.y,stripe=slip.x/floor(slip.x/.2+.5),s=m.x/stripe;
    float across=2.*fract(s)-1.,hem=foot-.055*sqrt(max(0.,1.-across*across));
    float fall=(m.y-foot)/(top-foot);
    wall*=1.-.42*smoothstep(foot-.5,foot-.05,m.y)*step(m.y,foot+.05)*(1.-.75*glazed);
    vec3 canvas=mod(floor(s),2.)<.5?vec3(.24,.036,.034):vec3(.72,.5,.33);
    canvas*=(.5+.62*smoothstep(0.,1.,fall))*(.88+.2*fine)*(1.-.22*pow(abs(across),6.));
    canvas*=1.-.45*line(m.y-foot-.05,.012,aa);
    canvas+=canvas*warm*1.1*(1.-smoothstep(-.1,.35,fall));
    float cloth=smoothstep(hem-aa,hem+aa,m.y)*(1.-smoothstep(top-aa,top+aa,m.y))*step(.02,min(cell.x,1.-cell.x));
    wall=mix(wall,canvas,cloth);glazed*=1.-cloth;
  }
  // Damp climbs from the ground, and the eaves keep their own dusk.
  float damp=1.-smoothstep(.0,.55+.35*grain,m.y);
  wall=mix(wall,wall*vec3(.5,.62,.6)+vec3(.0,.008,.005),damp*.75*step(aa,d));
  // The house is dyed, but not so deeply up close, and lamplight is its own.
  vec3 dyed=mix(vec3(dot(shade,vec3(.3,.6,.1))),shade,.5);
  return wall*mix(dyed*1.08,vec3(1.18),glazed);
}
// Straps and copings: a moulded profile with a nail every other pace.
vec3 moulding(vec3 flat_,vec2 cell,vec4 cellTo){
  vec2 m=cell*slip.xy;
  float aa=finest(cellTo*slip.xyxy),v=cell.y,ridge=(v-.66)*7.;
  float form=.44+.5*smoothstep(.0,.3,v)+.62*exp(-ridge*ridge)-.4*smoothstep(.78,1.,v);
  form*=.9+.2*mist(m*vec2(4.,30.)+slip.z);
  vec2 nail=vec2((fract(m.x/.46)-.5)*.46,(v-.36)*slip.y);
  float head=length(nail)-.024;
  form*=1.-.45*(1.-smoothstep(.0,.02,head));
  form=mix(form,1.25+9.*nail.y,1.-smoothstep(-aa,aa,head));
  return flat_*mix(vec3(.62,.44,.36),vec3(1.,.86,.66),clamp(form-.3,0.,1.))*form;
}
`
let material
export function frontage(){
  if(material)return material
  material=new MeshBasicMaterial({map:harborAtlas(),vertexColors:true})
  const recess=roomSheet()
  material.onBeforeCompile=shader=>{
    shader.uniforms.recess={value:recess}
    shader.uniforms.hearth=hearth
    shader.vertexShader='attribute vec4 lot;varying vec3 sight;flat varying vec4 slip;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      slip=lot;sight=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_pars_fragment>','#include <map_pars_fragment>\n'+facade)
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        float away=length(sight),close=1.-smoothstep(${near.map(n=>n.toFixed(1))},away);
        vec4 cellTo=4.*vec4(dFdx(vMapUv),dFdy(vMapUv));
        vec3 faces=vec3(sin(slip.w),0.,cos(slip.w));
        vec2 slant=vec2(dot(sight,vec3(faces.z,0.,-faces.x)),sight.y)/max(-dot(sight,faces),.001);
        vec4 slantTo=vec4(dFdx(slant),dFdy(slant));
        if(slip.x>0.&&close>0.){
          vec2 page=vec2(vMapUv.x,1.-vMapUv.y)*4.;
          float id=floor(page.x)+4.*floor(page.y);
          vec2 cell=vec2(fract(page.x),1.-fract(page.y))-.5;
          vec3 full=diffuseColor.rgb;
          if(id>3.5&&id<7.5)full=townHouse(sampledDiffuseColor.rgb,vColor,clamp(cell/.92+.5,0.,1.),id,away,cellTo/.92,slantTo);
          else if(id<.5&&slip.y<.5)full=moulding(full,clamp(cell/.32+.5,0.,1.),cellTo/.32);
          else if(id>10.5&&id<11.5){
            vec2 m=clamp(cell/.92+.5,0.,1.)*slip.xy;
            vec3 lay=courses(m,vec2(.66,.27),.013,finest(cellTo/.92*slip.xyxy));
            full*=(.72+.5*lay.g+.3*lay.b)*(1.-.5*lay.r);
          }
          diffuseColor.rgb=mix(diffuseColor.rgb,full,close);
        }
      `)
  }
  return material
}
