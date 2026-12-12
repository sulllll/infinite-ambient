// Sakura Drift · Infinite Ambient
// The free camera and the illustrated view share textures and a clock.
(function () {
'use strict';
const images={
  "sky": "art/sky.png",
  "ink": "art/ink.png",
  "petals": "art/petals.png",
  "title": "art/title.png",
  "valley": "art/valley.png",
  "swifts": "art/swifts.png"
};
const back=document.getElementById('back'), root=document.getElementById('scene'),help=document.getElementById('help');
const settings=window.sakuraSettings;
async function run(){
 const [T,terrain]=await Promise.all([
   import('./vendor/three.module.js'),
   fetch('art/height.f32').then(r=>{if(!r.ok)throw Error('Terrain '+r.status);return r.arrayBuffer()})
 ]);
 const pics={};await Promise.all(Object.keys(images).map(async k=>{const i=new Image();i.src=images[k];await i.decode();pics[k]=i}));
 const {sin,cos,abs,PI,min,max,pow,sqrt,exp,hypot,floor,round}=Math,TAU=PI*2;
 const V=T.Vector3,Color=T.Color,vec=(...v)=>new V(...v);
 const clamp=(v,lo=0,hi=1)=>min(hi,max(lo,v)),mix=(a,b,x)=>a+(b-a)*x;
 let seed=414899;const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296),rand=(a,b)=>mix(a,b,rnd());
 function smooth(a,b,v){let t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
 const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',alpha:false});
 const canvas=renderer.domElement;
 root.appendChild(canvas);renderer.outputColorSpace=T.SRGBColorSpace;
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(48,1,.16,640);
 const U={time:{value:0},aspect:{value:1},pitch:{value:0},angle:{value:0},map:{value:0},show:{value:1},px:{value:1}};
 for(const [n,im] of Object.entries(pics)){
  let tex=new T.Texture(im);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());tex.needsUpdate=true;
  U[n]={value:tex};
 }
 const attr=(g,k,data,n)=>g.setAttribute(k,new T.Float32BufferAttribute(data,n));
 const mesh=(g,mat)=>{const m=new T.Mesh(g,mat);scene.add(m);return m};
 const shader=(v,f,o={})=>new T.ShaderMaterial({uniforms:U,vertexShader:v,fragmentShader:f,...o});
 const C=s=>new T.Color(s),col=(a,b,x)=>a.clone().lerp(b,clamp(x));
 const grain=new Uint8Array(256*256*4);
 for(let i=0;i<grain.length;i+=4){grain[i]=rnd()*256;grain[i+1]=rnd()*256;grain[i+2]=rnd()*256;grain[i+3]=255}
 const nTex=new T.DataTexture(grain,256,256);nTex.wrapS=nTex.wrapT=T.RepeatWrapping;nTex.magFilter=T.LinearFilter;nTex.minFilter=T.LinearMipmapLinearFilter;nTex.generateMipmaps=true;nTex.needsUpdate=true;U.grain={value:nTex};


// ---- Atmosphere ----
U.walkYaw={value:0};U.walkPitch={value:0};U.travel={value:0};U.walking={value:0};
// Sculpt a continuous valley in world coordinates. One unit is approximately one metre.
function noise(x,z){
 const i=floor(x),j=floor(z),u=smooth(0,1,x-i),v=smooth(0,1,z-j);
 const k=((i&255)+((j&255)<<8))*4,b=((i&255)+(((j+1)&255)<<8))*4;
 return (mix(mix(grain[k],grain[(k&~1023)+((k+4)&1023)],u),mix(grain[b],grain[(b&~1023)+((b+4)&1023)],u),v)/127.5)-1
}
function ridge(x,z){return noise(x,z)*.56+noise(x*2.07+13,z*2.07-27)*.26+noise(x*4.16,z*4.16)*.13+.05*noise(x*8.41,z*8.41)}
function square(x){return x*x}
const center=z=>0, SHOT_SECONDS=140,fullscreen=new T.PlaneGeometry(2,2);U.cover={value:0};U.mirror={value:0};
const pointsGeo=new T.BufferGeometry(),specks=[],props=[];
for(let i=0;i<2150;i++){
 let z=rand(-67,65),x=rand(-52,52);
 if(i<1400){x=center(z)+rand(-14,14)}
 specks.push(x,rnd(),z);
 props.push(rand(.014,.12),rand(0,TAU),rand(.005,.021),rnd());
}
attr(pointsGeo,'position',specks,3);attr(pointsGeo,'props',props,4);
const fireflies=new T.Points(pointsGeo,shader(`
 uniform float px,time,walking,travel;attribute vec4 props;varying float brightness;varying vec3 warm;
 void main(){float p=props.y,t=time;
 float u=fract(position.y+t*props.z);vec3 q=position;q.y=u*28.;if(walking>.5){q.z=mod(q.z+travel+73.,85.)-73.;q.x+=cameraPosition.x*.85;q.y=q.y*.70-8.6+cameraPosition.y;}
 q.x+=1.1*sin(p+t*.24)+.53*cos(p*1.9+t*.49);q.z+=.7*sin(t*.25+p);
 float d=length(cameraPosition-q);
 brightness=.46*pow(.52+.48*cos(t*(.63+props.w*.46)+p),2.15)*smoothstep(0.,.11,u)*(1.-smoothstep(.79,1.,u))*smoothstep(2.,5.,d);
 warm=mix(vec3(.61,.85,1.),vec3(1.,.57,.19),props.w);
 gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);
 gl_PointSize=clamp(px*props.x*5.8/max(1.,d),1.8,41.);
 }`,`
 varying float brightness;varying vec3 warm;
 void main(){float r=length(gl_PointCoord-.5);float a=exp(-11.*r)*1.3+.17*exp(-5.*r);
 gl_FragColor=vec4(warm+exp(-20.*r),min(.94,brightness*a));
 #include <colorspace_fragment>
 }`,{blending:T.AdditiveBlending,transparent:true,depthWrite:false}));
fireflies.frustumCulled=false;fireflies.renderOrder=8;scene.add(fireflies);

// ---- Watercolor sky and water ----
// The centre square of the 16:9 plate is registered to the supplied sleeve.
// A fixed distant wash, an embossed brush-line and the pool are separate from
// the moving near banks. Colour comes from paint, without a specular light pass.
const trail=new T.Scene(),sections=new Map(),SECTION=20;
let distanceWalked=0,walkSpeed=.86,pace=.86,lookX=0,lookY=0,yawAim=0,pitchAim=0,prebuilt=0;
const trailX=s=>.84*sin(.091*s)+.65*sin(.057*s-.2)+.32*sin(.167*s+.6);
function sectionRandom(id){
 let k=(Math.imul(id+5347,1274126177)^1495181)>>>0;
 return (a=0,b=1)=>{k=(Math.imul(1664525,k)+1013904223)>>>0;return a+(b-a)*k/4294967296}
}
U.narrow={value:0};
const archiveSky=new T.Mesh(fullscreen,shader(`
 varying vec3 ray;
 void main(){
   ray=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.)*mat3(viewMatrix);
   gl_Position=vec4(position.xy,.999999,1.);
 }`,`
 uniform sampler2D ink,sky,grain,title;
 uniform float time,show,narrow;
 varying vec3 ray;
 void main(){
   vec2 q=ray.xy/max(.2,-ray.z)-cameraPosition.xy/vec2(-320.);
   vec2 uv=q*vec2(.5625,1.)+vec2(.507,.499);
   vec2 st=vec2(1.-abs(1.-mod(uv.x,2.)),.995-abs(.995-uv.y));
   vec3 c=texture2D(ink,clamp(st,.001,.999)).rgb;
   vec3 ether=texture2D(sky,vec2(.5+.485*sin(uv.x*2.-1.),clamp(.884-.45*abs(uv.y-1.),.03,.97))).rgb;
   vec3 midnight=texture2D(sky,vec2(.17+.78*(uv.x-.51)*(.36+.64*narrow),clamp(.525+.945*(uv.y-.88),.125,.989))).rgb;
   float wash=texture2D(grain,uv*vec2(.027,.024)).r;
   midnight*=vec3(.68,.66,.85)*(.59+.62*wash);
   midnight+=vec3(.021,.003,.05)*texture2D(grain,uv*vec2(.073,.093)).r;
   c=mix(c,midnight+ether*.006,smoothstep(mix(.995,.898,narrow),mix(1.152,1.058,narrow),uv.y));
   float border=smoothstep(.448,.615,abs(uv.x-.5));
   c=mix(c,ether*.39,.44*border*smoothstep(.49,.98,uv.y));
   float warm=1.-smoothstep(.09,.53,length((uv-vec2(.507,.53))*vec2(1.7778,1.)));
   c+=vec3(.023,.007,.009)*warm;
   vec2 glyph=(uv-vec2(.517,.467))*vec2(10.24,19.72)+.5;
   if(min(glyph.x,glyph.y)>0.&&max(glyph.x,glyph.y)<1.)c=mix(c,vec3(1.,.95,.904),texture2D(title,glyph).a*show*.97);
   float stars=pow(texture2D(grain,st*vec2(1.87,1.1)).r,50.)*(.51+.49*sin(time*.72+uv.x*107.+uv.y*223.));
   c+=stars*.72*smoothstep(.47,.94,st.y);
   gl_FragColor=vec4(c,1.);
   #include <colorspace_fragment>
 }`,{depthWrite:false,depthTest:false}));
archiveSky.frustumCulled=false;archiveSky.renderOrder=-80;trail.add(archiveSky);
const landSheet=new T.BufferGeometry(),landP=[],landUV=[],landI=[];
const CX=292,CY=145;
for(let y=0;y<=CY;y++)for(let x=0;x<=CX;x++){
 const u=(x/CX-.5)*1.74+.5,v=y/CY*1.42-.41;
 const w=abs(u-.507)*2,crest=.395+.411*smooth(.06,1.06,w);
 const b=smooth(.016,.356,crest-v),near=1-smooth(-.15,.37,v-.067*w);
 let d=(1-.45*min(1,w))*(138-53*b)-near*41;
 d=max(12.4,d)+(.73+2.21*b)*ridge(13*u,9*v)+.39*noise(53*u,25*v);
 const lake=1-smooth(.09,.225,abs(u-.502)*1.34);
 d=mix(d,clamp(16.8/max(.126,.5-v),21,132),lake*(1-smooth(.254,.419,v)));
 landP.push((u-.507)*d*16/9,(v-.499)*d,-d);
 landUV.push(u,v);
 const j=y*(CX+1)+x;
 if(x<CX&&y<CY)landI.push(j,j+1,j+CX+1,j+CX+1,j+1,j+CX+2)
}
attr(landSheet,'position',landP,3);attr(landSheet,'uv',landUV,2);landSheet.setIndex(landI);
const bankPaint=new T.Mesh(landSheet,shader(`
 uniform float narrow;
 varying vec2 st;varying float widthTaper;
 void main(){st=uv;vec3 p=position;
  widthTaper=narrow*smoothstep(.012,.29,abs(st.x-.507));p.x*=1.-.37*widthTaper;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,`
 uniform sampler2D valley,ink,grain;
 uniform float time,travel,narrow;
 varying vec2 st;varying float widthTaper;
 float paper(vec2 p){return texture2D(grain,p/256.).r;}
 void main(){
   float farX=abs(st.x-.5);
   float taper=farX<.378?farX:.378+.122*(1.-exp(-8.19672*(farX-.378)));
   vec2 uv=vec2(.5+sign(st.x-.5)*taper,st.y>.008?st.y:.008-.22*(st.y-.008));
   float lake=(1.-smoothstep(.34,1.0,length((uv-vec2(.509,.222))*vec2(9.31,19.8))))*(1.-smoothstep(.242,.266,uv.y));
   float f=paper(uv*vec2(82.,436.)+vec2(.085*time,.23*time))-.5;
   float r=paper(uv*vec2(27.,246.)+vec2(-.19*time,.33*time))-.5;
   uv+=lake*vec2(.0022*f+.0013*sin(uv.y*389.+1.33*time),r*.0019);
   vec4 paint=texture2D(valley,uv);
   if(paint.a<.025)discard;
   vec3 c=paint.rgb;
   c=mix(c,vec3(.005,.001,.014),1.-smoothstep(-.064,.032,st.y));
   float mist=smoothstep(.27,.458,st.y)*exp(-pow(abs(uv.x-.51)*4.11,2.));
   c+=vec3(.036,.016,.019)*mist;
   c+=lake*vec3(.38,.21,.147)*smoothstep(.24,.514,r+.22*f);
   float extended=1.-smoothstep(-.23,.036,st.y);
   vec3 shade=texture2D(ink,vec2(.814+.083*cos(st.x*8.79+st.y*4.17),.132+.094*sin(st.y*14.16-st.x*10.11))).rgb;
   c=mix(c,shade*.33+vec3(.001,.0004,.005),smoothstep(-.05,.072,-st.y));
   c*=1.-.46*extended;
   c*=1.-.16*smoothstep(.48,.71,abs(st.x-.5));
   gl_FragColor=vec4(c,paint.a);
   #include <colorspace_fragment>
 }`,{side:T.DoubleSide,forceSinglePass:true,transparent:true}));
bankPaint.renderOrder=-36;bankPaint.frustumCulled=false;trail.add(bankPaint);

// ---- Painted hills and trees ----
// Folds of dark ink and the long, pointed leaves recur in world space at the edge
// of the frame. They are the moving foreground, not a new skyline.
const fringeMaterial=shader(`
 attribute vec3 brush;
 varying vec3 stroke;varying vec3 place;
 void main(){
   place=(modelMatrix*vec4(position,1.)).xyz;
   stroke=brush;
   gl_Position=projectionMatrix*viewMatrix*vec4(place,1.);
 }`,`
 uniform sampler2D ink,grain;uniform float narrow;
 varying vec3 stroke;varying vec3 place;
 void main(){
   vec2 p=stroke.xy;
   float d=-place.z;
   float n=texture2D(grain,p*vec2(.12,.133)).r;
   vec2 uv=vec2(.065+.113*(.5+.5*sin(p.x*.19+.12*sin(p.y*.4)))+.009*n,
         .09+.069*sin(.58*p.y+.45*sin(.34*p.x))+.048*cos(.16*p.x)+.002*n);
   if(place.x>0.)uv.x=1.-uv.x;
   vec3 c=texture2D(ink,uv).rgb;
   float pool=texture2D(grain,p*.011).r;
   c=mix(c,vec3(.017,.0006,.023),.23+.24*pool);
   c+=vec3(.024,.001,.013)*n*pool;
   float alpha=1.-smoothstep(7.,23.,d);
   alpha*=.9*smoothstep(.065,.24,stroke.z)*smoothstep(.8,3.,d);
   if(alpha<.01)discard;
   gl_FragColor=vec4(c,alpha);
   #include <colorspace_fragment>
 }`,{side:T.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:false});
const fanMaterial=shader(`
 attribute vec3 dye;attribute vec2 leaf;
 varying vec3 hue;varying vec3 place;varying vec2 detail;
 uniform float time;
 void main(){
   place=(modelMatrix*vec4(position,1.)).xyz;
   place.x+=leaf.x*leaf.x*leaf.y*(.055*sin(time*.89+place.x*1.19)+.015*sin(time*2.1+place.z));
   hue=dye;detail=leaf;gl_Position=projectionMatrix*viewMatrix*vec4(place,1.);
 }`,`
 uniform sampler2D grain;
 varying vec3 hue,place;varying vec2 detail;
 void main(){
   float d=-place.z;
   float fleck=texture2D(grain,place.xy*.326).r;
   float alpha=(1.-smoothstep(10.,23.,d))*smoothstep(1.7,3.9,d);
   if(alpha<.004)discard;
   vec3 c=hue*(.56+.61*fleck);
   gl_FragColor=vec4(c,alpha*.849);
   #include <colorspace_fragment>
 }`,{side:T.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:false});
function roots(x,z){return -6.24+.94*ridge(x*.154,z*.113)+.47*sin(x*.51+z*.087)+min(3.8,abs(x)*.21)}
function* buildSection(id){
 const base=id*SECTION,r=sectionRandom(id),g=new T.Group();
 const ps=[],brush=[],ix=[],rPos=[],dyes=[],detail=[];
 const swatches=['#fe8a72','#ec4d7f','#f9da8f','#89d2b1','#c8d7c4','#8a7dbb','#ffa9a0'].map(C);
 for(let side of [-1,1]){
  const nx=35,ny=48,k0=ps.length/3;
  for(let j=0;j<=ny;j++){
   if(j%16===0)yield;
   const z=base+j*SECTION/ny;
   for(let i=0;i<=nx;i++){
    const x=side*(1.47+.027*i*i);
    const y=roots(x,z);
    ps.push(x,y,base-z);brush.push(x,z,i/nx);
    const k=k0+(nx+1)*j+i;
    if(i<nx&&j<ny)ix.push(k,k+1,k+nx+1,k+1,k+nx+2,k+nx+1)
   }
  }
 }
 function fan(x,z,S,count){
  const baseY=roots(x,z)+.035,orientation=r(-.6,.6);
  let step=floor(r(0,swatches.length));
  for(let j=0;j<count;j++){
   const a=orientation+2.39996*j,angle=j/(count-1),len=S*r(.74,1.14),curl=r(.36,.72);
   const bright=swatches[(j+step)%swatches.length],warm=swatches[(j+step+1)%swatches.length];
   const u=vec(cos(a)*.78+(cos(a)<0?-.31:.31),0,.59*sin(a)),pitch=r(-.116,.124);
   function pt(t,k){
    const over=len*(.39+.76*angle)*t**1.13;
    const w=k*len*.071*max(0,sin(t*PI))**.97;
    let y=baseY+len*(1.08-.59*angle)*sin(t*(1.76+curl+angle*.49))+pitch*t;
    const sideBend=.95*cos(t*(1.76+curl+angle*.49)),direction=u.x<0.?-1:1;
    const color=col(bright,warm,.83*t).multiplyScalar((.006+1.09*t**1.45)*(k>.0?.74:1.));
    rPos.push(x+u.x*over-w*sideBend*direction,y+w*(.24+t*.79),base-z+u.z*over+u.x*w*.46);
    dyes.push(color.r,color.g,color.b);detail.push(t,len)
   }
   for(let i=0;i<17;i++){const a=i/17,b=(i+1)/17;pt(a,-1);pt(b,-1);pt(b,1);pt(b,1);pt(a,1);pt(a,-1)}
  }
 }
 for(let j=0;j<10;j++){
   if(j%3===0)yield;
   const z=base+j*2+r(.33,1.67),x=(j%2===0?1:-1)*r(4.1,11.3),h=r(.69,1.54);
   fan(x,z,h,20);
   if(r()>.54)fan(x+r(-1.32,1.21),z+.24,h*.66,13)
 }
 const foliage=new T.BufferGeometry(),clothGeo=new T.BufferGeometry();
 attr(clothGeo,'position',ps,3);attr(clothGeo,'brush',brush,3);clothGeo.setIndex(ix);attr(foliage,'position',rPos,3);attr(foliage,'dye',dyes,3);attr(foliage,'leaf',detail,2);
 const leaves=new T.Mesh(foliage,fanMaterial),cloth=new T.Mesh(clothGeo,fringeMaterial);
 cloth.renderOrder=-22;leaves.renderOrder=-19;g.add(cloth,leaves);
 return g
}

// ---- Birds, seeds and wind ----
// Curved paper-thin petals roll about their own long axes, and drift in three volumes.
function petalsInAir(count,layer){
 const geo=new T.InstancedBufferGeometry(),plane=new T.PlaneGeometry(1,1,6,6);
 geo.index=plane.index;geo.setAttribute('position',plane.attributes.position);geo.setAttribute('uv',plane.attributes.uv);
 const seeds=[],params=[],colors=[],rng=sectionRandom(899+layer);
 const tints=['#fffdef','#fff8ec','#ffebc8','#faa9da','#9ceae7','#fff2a4','#c0bcee','#ff9d89','#f6dfde','#ffe8f5','#8eb1d4','#ffe6b4','#fff9f9','#fef1d6','#cc6082','#f9ecbd','#fffefe','#a8d4af'].map(C);
 const zMax=[98,52,21][layer],zMin=[37,12,2.6][layer];
 const scale=[1.12,1.53,1.89][layer];
 for(let i=0;i<count;i++){
  const tile=floor(rng(0,12)),sp=layer===2?(.58+.66*rng()):.235+rng()**1.54;
  let x=rng(-.87,.87)*zMax,y=rng(),z=rng();
  if(layer===2&&i<18){x=rng(-10.9,10.9);y=rng(.641,.98);z=rng(.24,.79)}
  seeds.push(x,y,z,sp*scale);params.push(tile%4,2-floor(tile/4),rng(0,TAU),rng(.44,1.11));
  let c=tints[floor(rng(0,tints.length))];
  if(layer===2)c=col(c,C('#fff5db'),.47);
  colors.push(c.r,c.g,c.b,rng(-1,1));
 }
 geo.instanceCount=count;
 for(let [key,d] of Object.entries({pseed:seeds,spin:params,paint:colors}))geo.setAttribute(key,new T.InstancedBufferAttribute(new Float32Array(d),4));
 const material=shader(`
 attribute vec4 pseed,spin,paint;
 uniform float time,travel,flightLayer,edge,depth;
 varying vec2 st;varying vec3 tint;varying float visibility;
 mat2 twirl(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
 void main(){
   float phase=spin.z;float age=time*spin.w;
   float cycle=fract(pseed.y+age*(.008+flightLayer*.0035));
   float lane=fract(pseed.z-(travel+time*.072*paint.w)/depth);
   float d=edge+depth*lane;
   float x=pseed.x+(.112*d+.44)*sin(.19*age+phase)+.41*sin(age*.65+phase);
   float y=(.5-cycle)*(edge+depth)*1.07+.030*d*cos(age*.25+phase)+.22*cos(age*.78+phase);
   vec3 hub=vec3(x,y,-d);
   vec3 b=position;b.z=.65*b.x*b.x+.22*b.y*b.y+(.074*sin(b.y*4.+age*.61))*b.x;
   b.yz=twirl(.87*sin(.53*age+phase))*b.yz;
   b.xz=twirl(phase+.51*age+.62*sin(age*.21+phase))*b.xz;
   b.xy=twirl(.78*phase+.29*age*paint.w+.19*sin(age*.7+phase))*b.xy;
   vec4 center=viewMatrix*vec4(hub,1.);
   vec4 clip=projectionMatrix*center;
   vec2 q=clip.xy/max(.15,clip.w);
   float protect=smoothstep(.086,.295,length((q-vec2(.0,-.057))*vec2(1.64,1.)));
   float fade=smoothstep(.0,.108,lane)*(1.-smoothstep(.85,1.,lane));
   float front=1.-smoothstep(1.5,2.,flightLayer);
   visibility=smoothstep(.005,.094,cycle)*(1.-smoothstep(.92,.999,cycle))*fade*mix(.05,1.,protect);
   visibility*=smoothstep(2.9,6.3,-center.z);
   float w=pseed.w*mix(.72,1.,protect)*mix(.67,1.,smoothstep(.08,.29,abs(q.y))+.0);
   w=min(w,max(.08,-center.z)*.268);
   gl_Position=projectionMatrix*(center+vec4(mat3(viewMatrix)*b*w,0.));
   st=(spin.xy+uv*.97+.015)/vec2(4.,3.);
   tint=paint.xyz*(1.03+.16*b.z+.09*cos(phase+age*.41));
 }`,`
 uniform sampler2D petals;uniform float flightLayer;
 varying vec2 st;varying vec3 tint;varying float visibility;
 void main(){
   vec4 c=texture2D(petals,st);float a=c.a*visibility;if(a<.027)discard;
   vec3 paint=c.rgb*tint;
   paint=mix(paint,vec3(.991,.783,.754),.11*(1.-smoothstep(.0,1.1,flightLayer)));
   gl_FragColor=vec4(paint,a);
   #include <colorspace_fragment>
 }`,{side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true});
 material.uniforms={...U,flightLayer:{value:layer},edge:{value:zMin},depth:{value:zMax-zMin}};
 const petal=new T.Mesh(geo,material);petal.renderOrder=layer*3;petal.frustumCulled=false;trail.add(petal)
}
petalsInAir(339,0);petalsInAir(219,1);petalsInAir(62,2);
// Twelve original painted poses, sampled separately for each bird as it banks in space.
const swallows=[];
const birdsOnPaper=shader(`
 varying vec2 st;
 void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,`
 uniform sampler2D swifts;uniform vec3 frameSel;varying vec2 st;
 vec4 cel(float i){
   vec2 tile=vec2(mod(i,4.),2.-floor(i/4.));
   vec4 c=texture2D(swifts,(tile+st*.967+.0165)/vec2(4.,3.));
   return vec4(c.rgb*c.a,c.a);
 }
 void main(){
   vec4 c=mix(cel(frameSel.x),cel(frameSel.y),frameSel.z);
   if(c.a<.08)discard;
   gl_FragColor=vec4(c.rgb/c.a*vec3(.96,.93,1.06),c.a);
   #include <colorspace_fragment>
 }`,{side:T.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:false});
const bPlane=new T.PlaneGeometry(1,1,1,1);
const poseSeq=[0,1,2,3,4,5,6,7,8,9,10,11];
const flightPaths=[
 [-.39,.035,21,.0094,2.71,1], [ .34,.018,29,.0089,2.46,-1],
 [-.154,-.163,32,.0124,2.54,1],[.185,-.144,39,.0098,2.71,-1],
 [.013,.277,63,.0061,2.53,1],[-.107,.286,69,.0058,2.42,1],
 [-.32,.25,68,.0092,2.,1],[.252,.307,58,.0095,2.69,-1],
 [-.076,-.258,24,.0148,2.95,-1],[.439,-.098,30,.0103,3.14,-1],
 [-.56,-.13,29,.012,2.82,1],[.631,.14,45,.008,3.41,-1],
 [.021,-.094,55,.009,1.91,1],[.085,-.085,59,.008,1.82,1],
 [-.688,.222,52,.009,2.54,1],[.722,-.164,31,.0094,3.01,-1]
];
for(let i=0;i<flightPaths.length;i++){
 const mat=new T.ShaderMaterial({vertexShader:birdsOnPaper.vertexShader,fragmentShader:birdsOnPaper.fragmentShader,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,uniforms:{swifts:U.swifts,frameSel:{value:new T.Vector3()}}});
 const o=new T.Mesh(bPlane,mat);o.renderOrder=2;trail.add(o);swallows.push(o)
}
function followWind(t){
 for(let i=0;i<swallows.length;i++){
   const o=swallows[i],[start,b,dist,v,w,sign]=flightPaths[i],k=i*2.392;
   const depth=dist*(1+.077*sin(.148*t+k));
   const phase=(start+1.31+sign*v*t)%2.62;
   const xx=(phase<0?phase+2.62:phase)-1.31;
   const yy=b+.025*sin(.22*t+k)+.019*sin(.071*t+k*.19)+.0047*sin(.89*t+k);
   o.position.set(xx*dist,yy*dist,-depth);
   o.scale.set(sign*w,w*(.916+.062*cos(.52*t+k)),1);
   o.rotation.z=sign*(.175*cos(.22*t+k)+.109*sin(.37*t+k*.72));
   const tick=t*(.59+.087*cos(k))+.24*i,loop=tick%3.0;
   const value=((loop<2?loop:2.)*12+2.42)%12,fr=floor(value);
   o.material.uniforms.frameSel.value.set(fr,(fr+1)%12,smooth(.25,.84,value-fr));
 }
}
const fireDust=fireflies.clone();fireDust.material=new T.ShaderMaterial({uniforms:U,vertexShader:fireflies.material.vertexShader.replace('brightness=.46','brightness=.213').replace('5.8/max','3.52/max'),fragmentShader:fireflies.material.fragmentShader,blending:T.AdditiveBlending,transparent:true,depthWrite:false});
fireDust.renderOrder=12;trail.add(fireDust);

// A high band of coloured flecks, then a slower ribbon close to the dark water.
const floatPaper=new T.InstancedBufferGeometry(),paperUnit=new T.PlaneGeometry(1,1,6,5);
floatPaper.index=paperUnit.index;floatPaper.setAttribute('position',paperUnit.attributes.position);floatPaper.setAttribute('uv',paperUnit.attributes.uv);
const breaks=[],bend=[],granules=[],roll=sectionRandom(2713);
const rainbow=['#ffedec','#ffea99','#ff759e','#bc2b54','#802d9b','#fffff3','#7cbdc7','#66b4bf','#d1689e','#7699ae','#ffbb92','#8cac6a','#f3effe','#ebf7ff','#fffefa'].map(C);
for(let i=0;i<161;i++){
 let high=i<100;
 const tile=i>=147?floor(roll(0,9)):floor(roll(0,12)),phi=roll(0,TAU);
 let x=roll(-.91,.91),y=high?roll(.063,.536):roll(-.511,-.193);
 if(i%6===0)x*=.64;
 if(i>=147){x=roll(-.33,.45);y=roll(-.502,-.304);if(i%3===0)x+=.27}
 const w=high?.014+.057*roll()**1.57:.035+.12*roll()**1.72;
 const d=high?roll(21,72):roll(5.8,19.);
 breaks.push(x,y,d,w);
 bend.push(tile%4,2-floor(tile/4),phi,roll(-1,1));
 const c=high?rainbow[floor(roll(0,rainbow.length))]:col(C('#ffe988'),C('#fffefd'),roll(.08,1));
 granules.push(c.r,c.g,c.b,high?1:0)
}
floatPaper.instanceCount=breaks.length/4;
for(let [name,data] of Object.entries({layer:breaks,curl:bend,dust:granules}))floatPaper.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(data),4));
const colouredLeaves=new T.Mesh(floatPaper,shader(`
 attribute vec4 layer,curl,dust;
 uniform float time,travel,narrow;
 varying vec2 tex;varying vec4 tone;
 mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
 void main(){
  float a=curl.z,t=time*(.82+.31*abs(curl.w)),d=layer.z,k=dust.w;
  float v=.28*t+a;
  float range=mix(17.,55.,k);
  float f=fract((d-mix(4.5,19.,k)-travel*.44+t*.095*curl.w)/range);
  float z=mix(4.5,19.,k)+range*f;
  float radius=layer.w*d*mix(.91,1.17,1.-k);
  float x=d*(layer.x+.104*sin(v*.6+a)+.021*cos(v*1.45));
  float y=d*(layer.y+.066*sin(.57*v+1.52*a)+.038*sin(.92*v+a*.45));
  if(k<.5)y*=1.+.20*narrow;
  vec3 b=position;b.z=.44*b.y*b.y+.51*b.x*b.x+.11*sin(v+4.*b.x)*b.y;
  b.yz=spin(.72*cos(v+a))*b.yz;b.xz=spin(.55*sin(v*1.2)+a*1.8)*b.xz;
  b.xy=spin(a+.54*sin(v*.84)+.091*t*curl.w)*b.xy;
  vec4 eye=viewMatrix*vec4(x,y,-z,1.);
  gl_Position=projectionMatrix*(eye+vec4(mat3(viewMatrix)*b*min(radius,z*.227),0.));
  vec4 center=projectionMatrix*eye;
  vec2 screen=center.xy/max(.15,center.w);
  float titleClear=smoothstep(.068,.244,length((screen+vec2(0.,.052))*vec2(1.44,1.)));
  float alpha=smoothstep(.0,.135,f)*(1.-smoothstep(.85,1.,f))*titleClear;
  tex=(curl.xy+.016+.968*uv)/vec2(4.,3.);
  tone=vec4(dust.rgb*(.99+.22*b.z+.105*sin(v)),alpha*mix(.99,.822,k));
 }`,`
 uniform sampler2D petals;varying vec2 tex;varying vec4 tone;
 void main(){vec4 c=texture2D(petals,tex);if(c.a*tone.a<.019)discard;
  gl_FragColor=vec4(c.rgb*tone.rgb,c.a*tone.a);
  #include <colorspace_fragment>
 }`,{side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true}));
colouredLeaves.renderOrder=5;colouredLeaves.frustumCulled=false;trail.add(colouredLeaves);

// ---- Artwork camera paths ----
let pendingRange=null;
function ensureSections(s){
 let at=floor(s/SECTION);
 for(let [id,o] of sections){
  if(id<at-1||id>at+4){
   trail.remove(o);o.children.forEach(m=>m.geometry.dispose());sections.delete(id)
  }
 }
 for(let n=at-1;n<=at+4;n++){
  if(!sections.has(n)){let g;if(pendingRange?.id===n&&pendingRange.group){g=pendingRange.group;pendingRange=null;prebuilt++}else{const it=buildSection(n);let part;do{part=it.next()}while(!part.done);g=part.value}trail.add(g);sections.set(n,g)}
  sections.get(n).position.z=s-n*SECTION
 }
 if(pendingRange?.id!==at+5)pendingRange={id:at+5,it:buildSection(at+5)};
 if(!pendingRange.group){const budget=performance.now()+1.7;do{const part=pendingRange.it.next();if(part.done){pendingRange.group=part.value;break}}while(performance.now()<budget)}
}

// All automatic views share the same hand-painted horizon. Move the lens gently
// among the near objects instead of changing the surface or lighting of the peaks.
let lens=1;
const paintShots=[[0,0,0,0,0,1],[.39,-.52,-1.75,.022,.093,.855],[-1.38,-.13,-.72,-.163,.041,.88],[.19,.68,-.06,.063,-.109,.897],[1.42,.087,-.41,.135,.001,.895],[0,.38,.62,.002,.003,1.063]];
function focusAt(s){
 if(route==='fixed')return paintShots[selected];
 if(route==='auto'){
   const k=6*clock/SHOT_SECONDS,i=floor(k),v=smooth(.19,.92,k-i);
   return paintShots[i].map((a,j)=>mix(a,paintShots[(i+1)%6][j],v))
 }
 return [trailX(s),.28*sin(.115*s)+.132*sin(.042*s),-.83*sin(.080*s)-.47*sin(.14*s),.021*sin(.068*s)-.016*sin(.114*s),.006+.024*sin(.103*s)+.013*sin(.185*s),.978-.016*sin(.107*s)]
}
function renderTrail(dt){
 const d=distanceWalked;ensureSections(d);
 if(!dragging&&time-lastLook>3.6){yawAim*=exp(-dt*.66);pitchAim*=exp(-dt*.66)}
 lookX=mix(lookX,yawAim,1-exp(-dt*6.3));lookY=mix(lookY,pitchAim,1-exp(-dt*6.3));
 let [x,y,z,yaw,pitch,zoom]=focusAt(d);
 const portrait=1-smooth(.53,1.21,cam.aspect);
 const scale=zoom*lens*min(1.,1.89/cam.aspect)*max(1.,min(1.51,.689/cam.aspect));
 yaw=yaw*(1-.65*portrait)+lookX;
 pitch+=lookY;
 x*=1.-.56*portrait;
 cam.fov=360/PI*Math.atan(.5*scale);cam.updateProjectionMatrix();
 current={eye:[x,y,z],target:[x+26*sin(yaw),y-26*Math.tan(pitch),z-26*cos(yaw)],index:selected,fov:cam.fov,pitch,yaw};
 cam.position.set(x,y,z);cam.up.set(0,1,0);cam.lookAt(vec(...current.target));cam.updateMatrixWorld();
 U.time.value=time;U.show.value=showTitle?1:0;U.walking.value=1;U.narrow.value=portrait;
 U.px.value=canvas.height/scale;U.travel.value=d%371960;U.cover.value=1;U.map.value=0;U.mirror.value=0;
 followWind(time);renderer.setRenderTarget(null);renderer.render(trail,cam);frame++;
}
function goWalk(){lens=1;route='walk';prior=null;blend=null;orbit=null;lookX=yawAim=lookY=pitchAim=0;draw(0)}


// ---- Tiled landscape and reflections ----
// Blender heightfield, one metre per sample, little-endian float32.
const world=new T.Scene(), sourceMesh=new Float32Array(terrain);
if(sourceMesh.length!==193*257)throw Error('Missing terrain');
const cycle=(x,w)=>x-w*floor(x/w);
const streamAxis=s=>7*sin(TAU*s/128)+4*sin(TAU*s/64+.35);
function groundAt(x,s){
 const a=192-abs(cycle(x+96,384)-192),b=cycle(s,256);
 const i=min(191,floor(a)),j=floor(b),k=j*193+i;
 const u=a-i,v=b-j;
 return u>v ? (1-u)*sourceMesh[k]+(u-v)*sourceMesh[k+1]+v*sourceMesh[k+194] : (1-v)*sourceMesh[k]+(v-u)*sourceMesh[k+193]+u*sourceMesh[k+194]
}
const mirrorCam=new T.PerspectiveCamera();mirrorCam.up.set(0,-1,0);
const reflected=new T.WebGLRenderTarget(640,350,{depthBuffer:true});
U.reflection={value:reflected.texture};U.viewport={value:new T.Vector2(1,1)};U.offset={value:new T.Vector2()};U.camHeight={value:4.6};U.vista={value:0};
const farArt=`vec3 paintDistance(vec3 ray){
 float north=-ray.z;
 float az=atan(ray.x,max(.00001,north)),phi=asin(clamp(ray.y,-1.,1.));
 float fac=1.+.13*narrow;
 vec2 uv=vec2(.507+az*.526*fac,.448+phi*.926*fac+.105*smoothstep(.14,.46,phi));
 float incline=smoothstep(.26,.68,ray.y);
 vec2 sk=vec2(.5+.39*ray.x+.077*ray.z,.55+.528*ray.y+.087*ray.z);
 vec3 tint=texture2D(sky,clamp(sk,vec2(.01),vec2(.99))).rgb;
 tint=mix(tint,texture2D(sky,vec2(.183,.849)+ray.xz*vec2(.147,.099)).rgb,incline);
 vec3 c=texture2D(ink,clamp(uv,.002,.998)).rgb;
 float outer=max(1.-smoothstep(.57,.812,north),max(smoothstep(.33,.492,abs(uv.x-.5)),smoothstep(.881,.997,uv.y)));
 c=mix(c,tint,outer);
 float sun=pow(max(0.,north),4.);
 vec3 fog=mix(vec3(.308,.136,.389),vec3(1.,.631,.577),sun);
 float fogFade=1.-smoothstep(-.032,.069,phi+.035);
 c=mix(c,fog,.58*fogFade);
 c=mix(c,fog,1.-smoothstep(-.128,-.022,phi));
 c=mix(c,vec3(.084,.022,.126),smoothstep(.126,.786,-phi));
 vec2 glyph=(uv-vec2(.516,.466))*vec2(10.24,19.72)+.5;
 if(north>.8&&min(glyph.x,glyph.y)>0.&&max(glyph.x,glyph.y)<1.)c=mix(c,vec3(1.,.961,.846),texture2D(title,glyph).a*show);
 return c;
}
`;
const dome=new T.Mesh(fullscreen,shader(`
 varying vec3 lightRay;
 void main(){lightRay=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.)*mat3(viewMatrix);gl_Position=vec4(position.xy,.99999,1.);}`,`
 uniform sampler2D ink,sky,grain,title;
 uniform float show,time,narrow,camHeight;
 varying vec3 lightRay;
 ${farArt}
 void main(){
 vec3 ray=normalize(lightRay);
 vec3 c=paintDistance(ray);
 vec2 p=vec2(ray.x*.99+.32*ray.z,ray.y*.636+.61*ray.z);
 c+=pow(texture2D(grain,p).r,49.)*(.46+.41*sin(time*1.38+ray.x*55.))*smoothstep(.168,.51,ray.y);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,{depthTest:false,depthWrite:false}));dome.frustumCulled=false;dome.renderOrder=-200;world.add(dome);
const atmosphere=`
 uniform sampler2D grain,ink,sky,title; uniform vec2 offset; uniform float show,narrow;
 ${farArt}

 uniform float mirror,time,map,camHeight;
 float noiseP(vec2 x){return texture2D(grain,(x+.5)/256.).r;}
 vec3 washLand(vec3 dye,vec3 worldP){
   vec3 diff=worldP-cameraPosition;
   float d=length(diff);
   vec3 ray=normalize(diff);
   float sun=pow(max(0.,-ray.z),6.);
   float h=smoothstep(15.,88.,d);
   vec3 rim=mix(vec3(.244,.11,.352),vec3(.826,.255,.347),sun);
   vec3 pearl=mix(vec3(.61,.334,.599),vec3(1.,.71,.666),sun);
   float far=smoothstep(65.,130.,d);
   float fog=.264*h+.027*smoothstep(8.,30.,d);
   dye=mix(dye,rim,fog*(1.-.87*map));
   dye=mix(dye,pearl,.50*far*(1.-map));
   if(d>59.&&map<.5)dye=mix(dye,paintDistance(ray),smoothstep(59.,129.,d));
   return dye;
 }
 `;
const groundMat=shader(`
 varying vec3 place,axis,nrm;
 void main(){
   axis=position;place=(modelMatrix*vec4(position,1.)).xyz;
   nrm=normalize(mat3(modelMatrix)*normal);
   gl_Position=projectionMatrix*viewMatrix*vec4(place,1.);
 }`,atmosphere+`
 varying vec3 place,axis,nrm;
 void main(){
   if(mirror>.5&&place.y<0.)discard;
   vec3 n=normalize(nrm);
   vec2 p=place.xz+offset;float h=axis.y;
   float broad=noiseP(p*.223+vec2(10.1,22.9)), chip=noiseP(p*1.14);
   float grains=noiseP(p*7.31), tooth=noiseP(p*36.7);
   float m=dot(n,normalize(vec3(.29,.64,-.76)))*.32+.45;
   float a=.29*broad+.23*chip+.24*grains+.13*tooth+.11*m;
   float stain=noiseP(p*vec2(.133,.061)+vec2(9.7,6.2)+broad*.61);
   vec2 tap=vec2(.076+.058*sin(.215*p.x+.066*p.y+stain*.29)+.027*(broad-.5),.171+.082*sin(.244*p.y+.339*p.x+chip*.16)+.02*(grains-.5));
   if(axis.x>0.)tap.x=1.-tap.x;
   vec3 paint=texture2D(ink,tap).rgb;
   vec3 base=mix(vec3(.0017,.0014,.009),vec3(.084,.002,.032),stain);
   base+=paint*.52;
   float ribbon=smoothstep(.53,.813,a*.58+.34*stain+.26*m);
   base=mix(base,vec3(.123,.001,.042)+.26*paint,.58*ribbon);
   base=mix(base,vec3(.008,.012,.068),.77*smoothstep(.52,.86,chip*.21+stain*.83));
   base*=.28+.72*tooth+.45*grains;
   float reef=smoothstep(.06,.98,.33*broad+.49*stain+.35*m);
   float ledge=smoothstep(.65,.93,.29*chip+.36*broad+.38*grains+.118*m);
   base+=vec3(.39,.007,.081)*ledge*reef;
   // Translucent vertical brushwork is modulated by terrain slope and hand-painted pigment.
   float q=p.y*.41+p.x*.73+h*.107+.125*broad+.14*chip;
   float chisel=noiseP(vec2(q*3.41,h*.617));
   float marks=noiseP(vec2(q*7.86,h*1.06));
   vec2 u=vec2(.099+.072*sin(q*.32)+.016*(chisel-.5),.602+.058*sin(h*.48+p.x*.071)+.022*marks);
   if(axis.x>0.)u.x=1.-u.x;
   vec3 stripes=texture2D(ink,u).rgb;
   float light=smoothstep(.49,.96,m*.54+.37*broad+.42*chisel);
   float relief=smoothstep(1.42,7.63,h+1.1*(broad-.45));
   vec3 mineral=mix(vec3(.009,.002,.034),stripes,.29+.65*light);
   mineral*=.16+.36*marks+.49*chisel+.24*light;
   mineral+=vec3(.24,.025,.061)*light*chip;
   mineral=mix(mineral,mineral*vec3(.35,.67,1.)+vec3(.003,.001,.036),.82*smoothstep(.52,.93,stain));
   vec3 dye=mix(base,mineral,relief*.94);
   float crest=smoothstep(3.,14.,h)*smoothstep(.55,.85,.65*m+.48*grains);
   dye+=vec3(.468,.132,.083)*crest;
   float shore=1.-smoothstep(.0,.36,h+.071*(tooth-.5));
   dye+=vec3(.46,.103,.069)*shore*(.17+.53*grains)*smoothstep(-.09,.0,h);
   gl_FragColor=vec4(washLand(dye,place),1.);
   #include <colorspace_fragment>
 }`,{side:T.DoubleSide});
const waterMat=shader(`
 varying vec3 place;
 void main(){
   place=(modelMatrix*vec4(position,1.)).xyz;
   gl_Position=projectionMatrix*viewMatrix*vec4(place,1.);
 }`,atmosphere+`
 uniform sampler2D reflection;uniform vec2 viewport;
 varying vec3 place;
 void main(){
   vec2 p=place.xz+offset;float t=time;
   float wind=noiseP(p*vec2(.36,1.12)+vec2(t*.11,-.23*t));
   float w=noiseP(p*vec2(1.56,6.45)+vec2(t*.19,.64*t)+wind*.93);
   float glint=noiseP(p*vec2(2.47,21.3)+vec2(.18*t,-.79*t)+w*.54);
   float wave=.39*wind+.35*w+.26*glint;
   vec2 screen=gl_FragCoord.xy/viewport;
   vec2 delta=vec2((glint-.5)*.014+(w-.5)*.019,(w-.5)*.033+(wind-.5)*.04);
   vec3 shine=texture2D(reflection,clamp(vec2(1.-screen.x,screen.y)+delta,.001,.999)).rgb;
   float d=distance(cameraPosition,place);
   vec3 v=normalize(place-cameraPosition);
   float sun=pow(max(0.,-v.z),16.);
   float strip=noiseP(vec2(.051*p.x+.087*sin(p.y*.14),.11*p.y+wind*.18));
   vec3 lake=mix(vec3(.003,.009,.039),vec3(.022,.054,.15),wind);
   lake=mix(lake,vec3(.022,.189,.257),smoothstep(.39,.89,strip)*.55);
   lake=mix(lake,vec3(.28,.006,.084),.81*smoothstep(.15,.88,1.-strip+.14*wind));
   vec3 tint=mix(lake*.76,shine*vec3(.88,.62,.84),(.072+.497*smoothstep(.45,.95,1.+v.y))*(1.-.84*map));
   tint+=sun*vec3(.75,.024,.095)*(.013+.38*wave)+vec3(.98,.53,.21)*smoothstep(.72,.91,wave)*(.21+.89*sun);
   tint*=.49+.31*w+.21*glint;
   tint*=mix(vec3(.63,.53,.73),vec3(1.),smoothstep(2.,24.,d));
   tint+=vec3(.004,.052,.084)*wind*strip;
   tint=mix(tint,vec3(.91,.277,.34),.23*smoothstep(25.,91.,d)*(1.-map));
   if(map>.5)tint=mix(lake*.75,vec3(.049,.28,.369),.26+.14*strip);
   gl_FragColor=vec4(washLand(tint,place),1.);
   #include <colorspace_fragment>
 }`,{side:T.DoubleSide});
const lake=new T.Mesh(new T.PlaneGeometry(610,640),waterMat);lake.rotation.x=-PI/2;lake.renderOrder=-22;world.add(lake);
const pieces=[],squares=[];
function patchGeometry(ix,jy){
 const geo=new T.BufferGeometry(),p=[],t=[],n=[];
 for(let y=0;y<=32;y++)for(let x=0;x<=32;x++){
  const X=ix+x,Z=jy+y,k=y*33+x;
  p.push(X,groundAt(X,Z),-Z);
  const normal=vec(groundAt(X-1,Z)-groundAt(X+1,Z),2,groundAt(X,Z+1)-groundAt(X,Z-1)).normalize();
  n.push(normal.x,normal.y,normal.z);
  if(x<32&&y<32)t.push(k,k+1,k+34,k,k+34,k+33)
 }
 attr(geo,'position',p,3);attr(geo,'normal',n,3);geo.setIndex(t);geo.computeBoundingSphere();return geo
}
for(let col=0;col<6;col++)for(let row=0;row<8;row++){
 const x0=-96+col*32,s0=32*row,geom=patchGeometry(x0,s0);
 squares.push({x0,s0,geom,extras:[]})
}

// ---- Banks and foliage ----
const pigmentMat=shader(`
 attribute vec3 color;attribute float lift;uniform float time;
 varying vec3 dye,place;
 void main(){
   vec3 p=position;
   p.x+=lift*(.056*sin(time*.85+position.x*.67+position.z*.15)+.018*sin(time*2.12+position.y));
   place=(modelMatrix*vec4(p,1.)).xyz;dye=color;
   gl_Position=projectionMatrix*viewMatrix*vec4(place,1.);
 }`,atmosphere+`
 varying vec3 dye,place;
 void main(){
   float tooth=noiseP(place.xy*vec2(15.4,22.7));
   gl_FragColor=vec4(washLand(dye*(.61+.65*tooth),place),1.);
   #include <colorspace_fragment>
 }`,{side:T.DoubleSide});
const dabMat=shader(`
 attribute vec3 pigment;attribute vec2 scaleRoll;
 uniform float time,px,mirror;varying float roll;varying vec3 place,hue;
 void main(){
   place=(modelMatrix*vec4(position,1.)).xyz;
   place.x+=.047*scaleRoll.x*sin(.934*time+position.x*.85+position.y*.47);
   vec4 eye=viewMatrix*vec4(place,1.);gl_Position=projectionMatrix*eye;
   gl_PointSize=clamp(scaleRoll.x*px/(max(.2,-eye.z))*mix(1.,.48,mirror),.7,54.);
   roll=scaleRoll.y;hue=pigment;
 }`,atmosphere+`
 varying float roll;varying vec3 place,hue;
 void main(){
   vec2 q=2.*gl_PointCoord-1.;
   float d=length(q);
   float t=atan(q.y,q.x)+roll;
   float n=noiseP(q*4.+roll);
   float edge=.748+.105*cos(t*5.)+.147*(n-.5)+.048*sin(t*11.);
   if(d>edge)discard;
   vec3 inked=hue*(.92+.32*(n-.5)-.17*q.y);
   inked=mix(inked,vec3(.98,.55,.24),.27*(1.-smoothstep(.02,.37,d)));
   gl_FragColor=vec4(washLand(inked,place),.96*(1.-smoothstep(edge-.198,edge,d)));
   #include <colorspace_fragment>
 }`,{transparent:true});
const leafInk=['#41a7a0','#f2b363','#fd6476','#ec88ac','#7865aa','#fff2a8','#a06194','#53bfaf','#ee9c7d'].map(C);
const flowerInk=['#650537','#8f1e51','#bf285e','#f76780','#f5ab86','#ffd1af','#fff5d9'].map(C);
const grassInk=['#ec4b61','#f8c575','#fb9cbb','#fa8971','#9e1c61','#f4854a','#c52b4a'].map(C);
const flowerCenters=[];
function botanical(tile,index){
 const {x0,s0,extras}=tile,r=sectionRandom(9634+index);
 const points=[],dots=[],swatch=[],P=[],V=[],B=[];
 const randCol=colors=>colors[floor(r(0,colors.length))];
 function vertex(x,y,z,c,s=0,k=1){P.push(x,y,z);V.push(c.r*k,c.g*k,c.b*k);B.push(s)}
 function dab(x,y,z,c,w,l=1){points.push(x,y,z);dots.push(w,r(0,TAU));swatch.push(c.r*l,c.g*l,c.b*l)}
 function fan(x,y,s,H){
  let m=floor(r(11,20)),rot=r(0,TAU);
  for(let j=0;j<m;j++){
   const a=j*2.40+rot,k=j/m,h=H*r(.71,1.16),b=randCol(leafInk),top=randCol(leafInk),segments=7;
   const bend=r(.42,.85),reach=h*(.214+k*.891),dy=h*(1.24-.57*k),skew=r(-.06,.06);
   function v(t,side){
    const d=reach*t**1.42,w=side*h*.078*max(0,sin(PI*t))**.86;
    let theta=t*(1.69+bend+.82*k);
    const c=col(b,top,t*.8),tint=(side<0?.91:.73)*(.04+t**1.16)*1.15;
    vertex(x+d*cos(a)-sin(a)*w,y+dy*sin(theta)+.023+skew*t+.24*w,-s+d*sin(a)+cos(a)*w,c,h*t*t,tint)
   }
   for(let l=0;l<segments;l++){
    const a=l/segments,b=(l+1)/segments;
    v(a,-1);v(a,1);v(b,1);v(b,1);v(b,-1);v(a,-1)
   }
  }
 }
 const plum=C('#21112d'),brown=C('#6c2846');
 function limb(from,to,r0,r1){
  let axis=to.clone().sub(from).normalize(),perp=vec(.3,.05,1).cross(axis).normalize(),bin=axis.clone().cross(perp);
  for(let j=0;j<5;j++){
   const point=(b,y)=>vec().copy(b?to:from).addScaledVector(perp,(b?r1:r0)*cos(y)).addScaledVector(bin,(b?r1:r0)*sin(y));
   const tint=col(plum,brown,.38+.35*sin(j*1.257)),a=j*TAU/5,b=(j+1)*TAU/5;
   for(let pt of [point(0,a),point(0,b),point(1,b),point(1,b),point(1,a),point(0,a)])vertex(pt.x,pt.y,pt.z,tint)
  }
 }
 function blossom(x,y,s,H,dir){
  const origin=vec(x,y-.22,-s),elbow=vec(x+H*.12*dir,y+H*.34,-s+H*.04),crown=vec(x+dir*H*.3,y+.58*H,-s-.079*H);
  flowerCenters.push([crown.x,crown.y+.24*H,-crown.z,H]);
  limb(origin,elbow,.052*H,.037*H);limb(elbow,crown,.037*H,.024*H);
  const phase=r(0,6.28);
  for(let j=0;j<11;j++){
    const k=j/11,angle=j*2.39+phase,d=H*(.62-.45*k)*r(.67,1.);
    const tip=crown.clone().add(vec(d*cos(angle)+dir*H*.11,H*(.02+.39*k+r(-.087,.06)),d*sin(angle)));
    let mid=elbow.clone().lerp(tip,.64);mid.y-=.021*H;
    limb(j<3?elbow:crown,mid,.017*H,.008*H);limb(mid,tip,.009*H,.003*H);
    for(let n=0;n<4;n++){
     const rad=H*r(.095,.195),phi=angle+n*1.57;
     let here=tip.clone().add(vec(.76*rad*cos(phi),rad*r(-.37,.56),rad*.73*sin(phi)));limb(mid,here,.005*H,.001*H);
     for(let m=0;m<42;m++){
       const a=r(0,TAU),z=r(-1,1),b=sqrt(1-z*z)*r()**.47;
       let u=clamp(.308+.32*k+.21*z+.2*cos(a)+r(-.14,.16))*5.9999;
       let c=col(flowerInk[floor(u)],flowerInk[floor(u)+1],u%1);
       dab(here.x+rad*b*cos(a),here.y+z*rad*.56,here.z+rad*b*sin(a),c,rad*r(.138,.628))
     }
    }
  }
 }
 const inner=abs(x0+16)<48;const num=inner?97:21;
 for(let i=0;i<num;i++){
   const x=x0+r(.15,31.85),s=s0+r(.15,31.85),h=groundAt(x,s);
   if(h<.02)continue;
   let side=x<streamAxis(s)?1:-1;
   if(i<(inner?4:1)&&h<6.4&&abs(x-streamAxis(s))>10.3)blossom(x,h,s,r(2.37,5.83),side);
   else if(i<26&&h<9)fan(x,h-.028,s,r(.48,1.98));
   const w=r(.26,2.4);
   for(let j=0;j<(inner?48:17);j++){
    let a=r(0,TAU),len=w*sqrt(r()),u=x+len*cos(a),v=s+len*.63*sin(a),height=groundAt(u,v);
    if(height<.005)continue;
    dab(u,height+r(.015,.184),-v,randCol(grassInk),r(.026,.18),r(.21,.98))
   }
 }
 // Tiny ink slivers against the skyline, all planted on the terrain, not billboards.
 for(let j=0;j<(inner?162:335);j++){
   let x=x0+r(0,32),s=s0+r(0,32),y=groundAt(x,s);
   if(y<1.88)continue;
   const H=r(.206,2.5),c=randCol(flowerInk),width=r(.018,.109);
   vertex(x-width,y-.18,-s,plum);vertex(x+width,y-.14,-s,plum);vertex(x+r(-.18,.15),y+H,-s+.07,c,H*.14,.85);
   dab(x,y+H,-s,c,width*r(1.22,4.2),.67)
 }
 if(P.length){const p=new T.BufferGeometry();attr(p,'position',P,3);attr(p,'color',V,3);attr(p,'lift',B,1);extras.push(new T.Mesh(p,pigmentMat))}
 if(points.length){const d=new T.BufferGeometry();attr(d,'position',points,3);attr(d,'pigment',swatch,3);attr(d,'scaleRoll',dots,2);extras.push(new T.Points(d,dabMat))}
}
squares.forEach(botanical);
// Re-use the same geometry and materials at each seamless wrap. Only draw nearby patches.
const visibleTiles=new Map();
function placeLandscape(x,s){
 const l=floor((x+96)/192),k=floor(s/256);
 const keep=new Set();
 for(let across=l-1;across<=l+1;across++)for(let along=k-1;along<=k+1;along++){
   const dx=across*192,dz=-along*256,flip=across%2?-1:1;
   if(abs(dx-x)>267||abs(128-dz-s)>292)continue;
   for(let t=0;t<squares.length;t++){
    const seg=squares[t],cx=dx+flip*(seg.x0+16),cs=seg.s0+16-dz;
    const d=hypot(x-cx,s-cs);if(d>163)continue;
    const key=across+','+along+','+t;keep.add(key);
    let group=visibleTiles.get(key);
    if(!group){
      group=new T.Group();group.position.set(dx,0,dz);group.scale.x=flip;
      const m=new T.Mesh(seg.geom,groundMat);m.renderOrder=-35;group.add(m);
      for(let j of seg.extras){const ext=j.clone();ext.renderOrder=ext.isPoints?1:-27;group.add(ext)}
      visibleTiles.set(key,group);world.add(group)
    }
    for(let j=1;j<group.children.length;j++)group.children[j].visible=d<99
   }
 }
 for(const [key,group] of visibleTiles)if(!keep.has(key)){world.remove(group);visibleTiles.delete(key)}
 lake.position.set(x,0,-s)
}

// ---- Birds and drifting particles ----
// Volumetric currents, each periodic in world coordinates so that turning reveals
// a different part of the drift. Depth testing lets leaves pass behind both banks.
const gusts=[];
function windVolume(n,span,dim){
 const g=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry(1,1,5,5);
 g.index=quad.index;g.setAttribute('position',quad.attributes.position);g.setAttribute('uv',quad.attributes.uv);
 const data=[],style=[],hue=[],r=sectionRandom(n),tints=['#fff5dd','#fed593','#fffdf9','#f0ede6','#ffc3c9','#ffb58d','#ebb5e2','#bfd6f4','#9fe4ce','#f9ee8c','#fcb88d'].map(C);
 for(let i=0;i<n;i++){
  const k=floor(r(0,12)),col=tints[floor(r(0,tints.length))];
  data.push(r(-.5,.5)*span,r(-.5,.5)*span*.65,r(-.5,.5)*span,dim*(.14+1.05*r()**2.19));
  style.push(k%4,2-floor(k/4),r(0,TAU),r(.37,1.04));hue.push(col.r,col.g,col.b)
 }
 for(const [a,b,m] of [['origin',data,4],['kind',style,4],['hue',hue,3]])g.setAttribute(a,new T.InstancedBufferAttribute(new Float32Array(b),m));
 g.instanceCount=n;
 const mat=shader(`
 attribute vec4 origin,kind;attribute vec3 hue;uniform float time,span,mirror;uniform vec2 offset;
 varying vec2 tex;varying vec4 dye;
 mat2 turn(float n){return mat2(cos(n),sin(n),-sin(n),cos(n));}
 void main(){
   float t=time*kind.w,p=kind.z;
   vec3 box=span*vec3(1.,.65,1.);
   vec3 point=origin.xyz+vec3(2.2*sin(t*.49+p)+.58*sin(t+p)+t*.091,-.35*t+.66*cos(t*.6+p),1.94*cos(p+.346*t)-.12*t);
   vec3 diff=mod(point-cameraPosition-vec3(offset.x,0.,offset.y)+box*.5,box)-box*.5;
   vec3 pos=cameraPosition+diff;
   vec3 b=position;
   b.z=.61*b.x*b.x+.28*b.y*b.y+.08*sin(5.3*b.y+t)*b.x;
   b.xy=turn(.53*p-.07*t)*b.xy;b.yz=turn(.91*sin(t*.56+p))*b.yz;
   b.xz=turn(t*.38+p+.54*cos(.41*t))*b.xz;b.xy=turn(p+.40*sin(.37*t+p))*b.xy;
   vec4 eye=viewMatrix*vec4(pos,1.);
   float w=min(origin.w,.083*max(0.,-eye.z));
   gl_Position=projectionMatrix*viewMatrix*vec4(pos+w*b,1.);
   tex=(kind.xy+uv*.96+.02)/vec2(4.,3.);
   vec3 f=abs(diff/box);
   float a=(1.-smoothstep(.38,.499,max(f.x,max(f.y,f.z))))*smoothstep(1.22,3.5,-eye.z)*smoothstep(.03,1.,pos.y);
   dye=vec4(hue*(1.09+.24*b.z+.11*cos(t*.6+p)),a);
 }`,`
 uniform sampler2D petals;varying vec2 tex;varying vec4 dye;
 void main(){vec4 tulip=texture2D(petals,tex);
  if(tulip.a*dye.a<.025)discard;
  gl_FragColor=tulip*dye;
  #include <colorspace_fragment>
 }`,{transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false});
 mat.uniforms={...U,span:{value:span}};
 const field=new T.Mesh(g,mat);field.frustumCulled=false;field.renderOrder=8;world.add(field);gusts.push(field)
}
windVolume(738,112.,1.26);windVolume(282,42.,.533);windVolume(79,18.,.257);
const birds3=swallows.map(b=>{const m=b.clone();world.add(m);return m});
const mote3=fireDust.clone();mote3.material=new T.ShaderMaterial({uniforms:U,vertexShader:`
 attribute vec4 props;uniform float time,px;varying float brightness;varying vec3 warm;
 void main(){float p=props.y;
  vec3 base=vec3(position.x+1.6*sin(time*.22+p),position.y*26.+time*props.z*18.,position.z+.8*cos(time*.26+p));
  vec3 box=vec3(64.,26.,64.);
  vec3 diff=mod(base-cameraPosition+box*.5,box)-box*.5;
  float d=length(diff);warm=mix(vec3(.59,.83,1.),vec3(1.,.582,.28),props.w);
  brightness=.39*pow(.52+.48*cos(time*(.63+props.w*.46)+p),2.)*smoothstep(1.6,5.,d)*(1.-smoothstep(.37,.5,max(abs(diff.y)/26.,max(abs(diff.x),abs(diff.z))/64.)));
  gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+diff,1.);
  gl_PointSize=clamp(px*props.x*3.48/max(1.,d),1.6,23.);
 }`,fragmentShader:fireDust.material.fragmentShader,blending:T.AdditiveBlending,transparent:true,depthWrite:false});
mote3.frustumCulled=false;world.add(mote3);
function wildlife(t,pilot,show){
 const {x,y,s}=pilot;
 for(const f of gusts)f.visible=show;
 mote3.visible=show;
 followWind(t);
 for(let i=0;i<birds3.length;i++){
   const o=birds3[i],b=swallows[i],group=i%4;
   o.visible=show;
   if(!show)continue;
   const q=.097*t*(group%2?1:-1)+group*1.57+.12*floor(i/4),r=18+8*group+i*.46;
   const bx=x+r*sin(q)+sin(.3*t+i)*.95,bs=s+14.+r*cos(q)+1.42*floor(i/4);
   const by=max(groundAt(bx,bs)+2.65,4.81+group*2.94+1.84*sin(q*1.48)+sin(.43*t+i)+.426*y);
   o.position.set(bx,by,-bs);
   const dot=cos(q)*cos(pilot.yaw)-sin(q)*sin(pilot.yaw);
   const size=1.22+.18*(i%5);
   o.quaternion.copy(cam.quaternion);o.rotateZ(.14*sin(.43*t+i)+.08*sin(t+i));
   o.scale.set(size*(group%2?1:-1)*(dot>0?1:-1)*(.51+.49*abs(dot)),size,1)
 }
}

// Softly floating, fully depth-tested petals ride the surface. World-coordinates anchor the drift.
const currentPlane=new T.PlaneGeometry(1,1,2,2),rafts3=new T.InstancedBufferGeometry();
rafts3.index=currentPlane.index;rafts3.setAttribute('position',currentPlane.attributes.position);rafts3.setAttribute('uv',currentPlane.attributes.uv);
const cluster=[],rafr=sectionRandom(9339);
for(let j=0;j<160;j++){
 const x=rafr(-31,31),z=rafr(-31,31),radius=rafr(.4,2.7);
 for(let i=0;i<rafr(3,10);i++)cluster.push(x+rafr(-1,1)*radius,z+rafr(-1,1)*radius,rafr(.039,.144),rafr(0,TAU))
}
rafts3.instanceCount=cluster.length/4;rafts3.setAttribute('bud',new T.InstancedBufferAttribute(new Float32Array(cluster),4));
const driftWater=new T.Mesh(rafts3,shader(`
 attribute vec4 bud;uniform float time;uniform vec2 offset;
 varying vec2 st;varying float opacity;
 void main(){
  float a=bud.w+time*.068;
  vec2 dr=mod(bud.xy-cameraPosition.xz-offset+32.+.33*vec2(sin(time*.3+bud.w),cos(.44*time+bud.w)),64.)-32.;
  vec2 q=cameraPosition.xz+dr+mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*bud.z;
  vec3 pos=vec3(q.x,.021+.007*sin(2.*time+bud.w)+position.y*position.y*.032,q.y);
  gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
  st=(vec2(floor(mod(bud.w*13.3,4.)),floor(mod(bud.w*6.,3.)))+.011+uv*.978)/vec2(4.,3.);
  opacity=(1.-smoothstep(19.,30.,length(dr)))*.86;
 }`,`
 uniform sampler2D petals;varying vec2 st;varying float opacity;
 void main(){
   vec4 c=texture2D(petals,st);
   if(c.a*opacity<.09)discard;
   gl_FragColor=vec4(c.rgb*vec3(.99,.71,.73),c.a*opacity);
   #include <colorspace_fragment>
 }`,{side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true}));
driftWater.frustumCulled=false;driftWater.renderOrder=4;world.add(driftWater);gusts.push(driftWater);

// ---- Blossom geometry, wind and surface ripples ----
// A cherry petal has a narrow root, a shallow cup and two soft lobes at its lip.
// Geometry, wind and settling are in metres. The paper flecks remain as a distant layer.
const blossomCount=1880,impactCount=128;
const leafGrid=new T.PlaneGeometry(1,1,8,12),shower=new T.InstancedBufferGeometry();
shower.index=leafGrid.index;shower.setAttribute('position',leafGrid.attributes.position);shower.setAttribute('uv',leafGrid.attributes.uv);
function movingField(geo,key,count){
 const attr=new T.InstancedBufferAttribute(new Float32Array(count*4),4);
 attr.setUsage(T.DynamicDrawUsage);geo.setAttribute(key,attr);return attr
}
const where=movingField(shower,'rooted',blossomCount),angles=movingField(shower,'pose',blossomCount),genes=movingField(shower,'variety',blossomCount);
shower.instanceCount=blossomCount;
const fallMaterial=shader(`
 attribute vec4 rooted,pose,variety;
 uniform float time;
 varying vec4 petal;varying vec3 tone,worldP;
 mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
 void main(){
   float u=uv.x*2.-1.,v=uv.y,alpha=pose.w,seed=variety.x;
   float curve=.98+.19*cos(seed*17.);
   float halfWidth=(.021+.417*pow(max(.0,sin(v*2.782)),.677))*(.77+.34*v);
   float asym=.055*sin(v*3.14)*cos(11.*seed);
   float notch=.128*exp(-u*u*10.2)+.057*u*u;
   float y=v-notch*smoothstep(.71,1.,v)-.467;
   float x=halfWidth*u+.02*sin(3.*v+seed)*v+asym;
   float flutter=.068*sin(time*3.39+seed*16.+v*2.69);
   float z=(.157*u*u+.137*y*y+.107*u*y+flutter*u*v+.052*sin(v*3.14159))*curve;
   vec3 p=vec3(x,y,z);
   p.xy=turn(pose.x)*p.xy;
   p.xz=turn(pose.z)*p.xz;
   p.yz=turn(pose.y)*p.yz;
   worldP=rooted.xyz+p*rooted.w;
   vec4 eye=viewMatrix*vec4(worldP,1.);
   gl_Position=projectionMatrix*eye;
   float fade=smoothstep(.28,1.04,-eye.z);
   float far=1.-smoothstep(18.,42.,-eye.z);
   petal=vec4(u,v,seed,alpha*fade*far);
   tone=variety.yzw;
 }`,`
 varying vec4 petal;varying vec3 tone,worldP;
 uniform sampler2D grain;
 void main(){
   if(petal.w<.02)discard;
   float u=petal.x,v=petal.y,k=petal.z;
   vec3 n=normalize(cross(dFdx(worldP),dFdy(worldP)));
   vec3 ray=normalize(worldP-cameraPosition);
   float through=pow(max(0.,-ray.z*.97+ray.y*.17),3.);
   float light=.43+.51*abs(dot(n,normalize(vec3(-.36,.64,-.72))))+.19*through;
   float root=exp(-v*(3.89+k*1.74))*(1.-.52*abs(u));
   float filament=exp(-abs(u+.027*sin(7.*v+k))*35.);
   float veins=pow(max(0.,cos(20.*u+v*(6.1*u+1.9*k)+.56*sin(10.*v+u*5.))),15.);
   float grit=texture2D(grain,vec2(u,v)*vec2(.069,.12)+k).r-.5;
   vec3 ink=mix(tone,vec3(.86,.042,.134),.87*root);
   ink=mix(ink,vec3(1.,.79,.72),.211*filament+.14*veins*(1.-v));
   ink*=1.+grit*.096-.095*u*u+.051*sin(5.*v+2.*u+k);
   ink*=light;
   ink+=vec3(.26,.125,.072)*through*(.121+.65*abs(u));
   float edge=smoothstep(.65,1.,abs(u))+.37*smoothstep(.86,1.,v);
   ink+=vec3(.127,.05,.052)*edge*light;
   gl_FragColor=vec4(ink,petal.w);
   #include <colorspace_fragment>
 }`,{side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true});
const petals3=new T.Mesh(shower,fallMaterial);petals3.frustumCulled=false;petals3.renderOrder=10;world.add(petals3);gusts.push(petals3);
const disc=new T.PlaneGeometry(1,1),contact=new T.InstancedBufferGeometry();
contact.index=disc.index;contact.setAttribute('position',disc.attributes.position);contact.setAttribute('uv',disc.attributes.uv);
const splash=movingField(contact,'impact',impactCount);
const rings3=new T.Mesh(contact,shader(`
 attribute vec4 impact;varying vec2 q;varying vec2 pulse;
 void main(){
  q=uv*2.-1.;float f=impact.z;
  float wid=(.03+.83*f-.275*f*f)*impact.w;
  vec3 p=vec3(impact.x+q.x*wid,.012,impact.y+q.y*wid);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  pulse=vec2(f,1.-smoothstep(9.,22.,distance(p,cameraPosition)));
 }`,`
 varying vec2 q,pulse;
 void main(){
  float t=pulse.x,d=length(q);
  float w=max(.029,fwidth(d)*.79);
  float ring=exp(-abs(d-.79)/w)+.4*exp(-abs(d-.47)/w);
  float fade=smoothstep(.016,.094,t)*(1.-smoothstep(.23,.982,t));
  gl_FragColor=vec4(.99,.68,.626,.54*fade*ring*pulse.y);
  #include <colorspace_fragment>
 }`,{transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true}));rings3.frustumCulled=false;rings3.renderOrder=6;world.add(rings3);gusts.push(rings3);
const showerRng=sectionRandom(312018),leavesAir=[],impacts=[];
const blush=['#ffb9c9','#fff8ed','#ffcfda','#ffe7e9','#ffded4','#ffb1c4','#ffecec','#fff5ef','#ffd4d8','#f794b1'].map(C);
for(let j=0;j<blossomCount;j++){
 const r=showerRng,k=r(),c=blush[floor(r(0,blush.length))];
 const radius=j<226?6.4:j<903?15.5:30.7;
 const pet={r:radius,phase:r(0,TAU),curl:r(-1,1),bias:r(-1,1),size:r(.039,.091)*(j<226?1.12:j<903?1.28:1.68),sink:r(.31,.81),freq:r(1.53,3.2),life:0,seed:k};
 leavesAir.push(pet);genes.setXYZW(j,k,c.r,c.g,c.b)
}
genes.needsUpdate=true;
let previousCloud=null,recentSources=[],cloudStats={landed:0,water:0,fromTree:0,rings:0,air:0};
function windSources(p){
 recentSources=[];
 const cell=round(p.x/192),start=cell*192,side=cell%2?-1:1;
 for(const [x0,h,s0,H] of flowerCenters){
  const x=x0*side+start,s=s0+256*round((p.s-s0)/256);
  if(hypot(x-p.x,s-p.s)<29&&abs(h-p.y)<18)recentSources.push([x,h,s,H])
 }
}
function seedPetal(o,p,warm){
 const r=showerRng,R=o.r,angle=r(0,TAU),rad=R*sqrt(r());
 const next=recentSources.length&&R>20&&r()<.24?recentSources[floor(r(0,recentSources.length))]:null;
 if(next){
  const [x,h,s,H]=next;
  o.x=x+r(-.39,.39)*H;o.s=s+r(-.35,.35)*H;o.y=h+r(-.147,.176)*H;
  cloudStats.fromTree++
 }else{
  o.x=p.x+rad*cos(angle);o.s=p.s+rad*sin(angle);
  const bottom=max(.065,p.y-.699*R,groundAt(o.x,o.s)+.09);
  o.y=mix(bottom,max(bottom+1,p.y+R*.62),warm?r():r(.2,.99))
 }
 o.t=r(0,15);o.a=r(-PI,PI);o.vx=.36;o.vs=.046;o.vy=-o.sink;
 o.bank=r(-1.,1.);o.roll=r(-1.,1.);o.fallen=false;o.sea=false;
 o.life=warm?r(.6,1.2):0;o.settle=0;o.maxAge=r(4.1,11.37)
}
function sakuraFrame(t,p,x,s,map){
 if(map)return;
 const prior=previousCloud;
 let reset=!prior||t<prior.t||t-prior.t>.56||hypot(p.x-prior.x,p.s-prior.s,p.y-prior.y)>14;
 const dt=reset?0:min(.12,t-prior.t),r=showerRng;
 if(reset){impacts.length=0;windSources(p)}
 if(!reset&&floor(t*2)!==floor(prior.t*2))windSources(p);
 previousCloud={x:p.x,y:p.y,s:p.s,t};
 const nudge=1.-exp(-dt*3.69),tip=1.-exp(-dt*5.36);
 let down=0,flat=0;
 for(let j=0;j<leavesAir.length;j++){
  const o=leavesAir[j];
  if(reset||o.dead||hypot(o.x-p.x,o.s-p.s)>o.r*1.014||abs(o.y-p.y)>.78*o.r){
   seedPetal(o,p,reset);o.dead=false
  }
  const f=o.freq*o.t+o.phase,l=o.phase;
  o.life+=dt;o.t+=dt;
  if(!o.fallen){
   const wind=sin(.26*o.x-.097*o.s+.72*t)+.54*cos(.141*o.s-.63*t+.11*o.y);
   const eddy=sin(.205*o.s+.163*o.x+.79*t+.15*o.y);
   const pose=.5+.5*sin(f*.62);
   // Terminal descent increases edge-on. The broad face briefly catches a rising current.
   const gust=.49+.38*wind+.24*eddy;
   const tilt=.84*sin(f)+.31*o.bias+.26*cos(f*.54);
   o.vx+=nudge*(gust+.35*sin(f+.63)+.10*o.bias-o.vx);
   o.vs+=nudge*(.21*eddy+.24*cos(f*.82+l)+.12*cos(t*.35)-o.vs);
   o.vy+=nudge*(-o.sink*(.63+.66*abs(tilt))+.33*cos(2*f)+.22*eddy+.21*max(0.,wind)-o.vy);
   o.x+=o.vx*dt;o.s+=o.vs*dt;o.y+=o.vy*dt;
   o.a+=dt*(o.curl*1.04+.49*wind+.85*cos(f*.52));
   o.bank+=tip*(1.28+tilt+.36*cos(f*.73)+PI*smooth(.64,.918,pose)-o.bank);
   o.roll+=tip*(.54*cos(f*.78)+o.bias*.36+.32*wind-o.roll);
   const ground=groundAt(o.x,o.s);
   if(o.y<=max(0,ground)+.019){
    o.fallen=true;o.sea=ground<-.028;o.settle=0;o.y=max(0,ground)+.022;
    if(o.sea&&hypot(o.x-p.x,o.s-p.s)<22){
      impacts.push({x:o.x,s:o.s,t,size:clamp(o.size*12.7,.59,1.43)});if(impacts.length>impactCount)impacts.shift()
    }
   }
  }else{
   o.settle+=dt;
   if(o.sea){o.x+=dt*(.067+.057*cos(.42*t+l));o.s+=dt*.105;o.a+=dt*.14*sin(f*.36)}
   const bed=groundAt(o.x,o.s);o.y=max(0,bed)+.018+sin(1.47*t+o.phase)*.003;
   o.bank+=tip*(1.568-o.bank);o.roll+=tip*(.022-o.roll);
   if(o.settle>o.maxAge)o.dead=true;
   down++;if(o.sea)flat++
  }
  const d=hypot(p.x-o.x,p.s-o.s,p.y-o.y);
  const alpha=smooth(.022,.76,o.life)*(1.-smooth(.84,1.,o.settle/o.maxAge))*(1.-smooth(.77,1.03,d/o.r));
  where.setXYZW(j,x+(o.x-p.x),o.y,-s-(o.s-p.s),o.size*(j%16===0?0.:1.));
  if(j%16===0){
    flowerHubs.setXYZW(j/16,x+(o.x-p.x),o.y,-s-(o.s-p.s),o.size*1.31);
    flowerSpin.setXYZW(j/16,o.a,o.bank,o.roll,alpha)
  }
  angles.setXYZW(j,o.a,o.bank,o.roll,alpha)
 }
 let n=0;
 for(let i=impacts.length-1;i>=0;i--){
  const w=impacts[i],age=(t-w.t)/1.63;
  if(age>=1){impacts.splice(i,1);continue}
  splash.setXYZW(n++,x+(w.x-p.x),-s-(w.s-p.s),age,w.size)
 }
 flowerHubs.needsUpdate=flowerSpin.needsUpdate=true;contact.instanceCount=n;splash.needsUpdate=true;where.needsUpdate=angles.needsUpdate=true;
 cloudStats.air=blossomCount-down;cloudStats.landed=down;cloudStats.water=flat;cloudStats.rings=n
}

// A small fraction of blossoms detach at the stem as intact five-petal flowers.
const flowers3D=new T.InstancedBufferGeometry(),wholeP=[],wholeUV=[],wholeI=[];
for(let sector=0;sector<5;sector++){
 const k0=wholeP.length/3;
 for(let i=0;i<=8;i++)for(let j=0;j<=8;j++){
   const u=j/4-1,v=i/8;
   const a0=sector*TAU/5+.11;
   const w=u*(.087+.345*pow(max(0,sin(2.72*v)),.69))*(.44+.56*v);
   const l=.76*v*(1-.143*exp(-12*u*u)*v**5-.082*u*u*v*v);
   const S=sin(a0),C0=cos(a0);wholeP.push(l*C0-w*S,l*S+w*C0,.123*l*l+.081*v*u*u+.028*sin(sector*5.3)*v);
   wholeUV.push(u,v);const k=k0+9*i+j;if(i<8&&j<8)wholeI.push(k,k+1,k+9,k+9,k+1,k+10)
 }
}
flowers3D.setIndex(wholeI);attr(flowers3D,'position',wholeP,3);attr(flowers3D,'uv',wholeUV,2);
const flowerCount=Math.ceil(blossomCount/16);
const flowerHubs=movingField(flowers3D,'centre',flowerCount),flowerSpin=movingField(flowers3D,'spin',flowerCount);flowers3D.instanceCount=flowerCount;
const flowerSails=new T.Mesh(flowers3D,shader(`
 attribute vec4 centre,spin;varying vec2 vein,f;varying float opacity,glow;
 mat2 rotation(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
 void main(){
  vec3 p=position;vein=uv;f=p.xy;
  p.xy=rotation(spin.x)*p.xy;p.xz=rotation(spin.z)*p.xz;p.yz=rotation(spin.y)*p.yz;
  vec4 eye=viewMatrix*vec4(centre.xyz+p*centre.w,1.);
  opacity=spin.w*smoothstep(.38,1.11,-eye.z);
  glow=.75+.22*sin(spin.x*.68);
  gl_Position=projectionMatrix*eye;
 }`,`
 varying vec2 vein,f;varying float opacity,glow;
 void main(){
  if(opacity<.04)discard;
  float l=length(f),a=atan(f.y,f.x);
  float ribs=pow(max(0.,cos(a*17.)),11.);
  float filaments=(1.-smoothstep(.158,.193,l))*ribs;
  float tips=1.-smoothstep(.012,.024,length(vec2((1.-ribs)*.045,l-.148-.026*cos(9.*a))));
  vec3 c=mix(vec3(.739,.052,.185),vec3(1.,.735,.778),smoothstep(.01,.39,l));
  c=mix(c,vec3(1.,.909,.841),vein.y*.71)*glow;
  c=mix(c,vec3(1.,.643,.141),max(filaments,tips));
  gl_FragColor=vec4(c,opacity);
  #include <colorspace_fragment>
 }`,{side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false}));
flowerSails.frustumCulled=false;flowerSails.renderOrder=11;world.add(flowerSails);gusts.push(flowerSails);

// ---- Camera and navigation ----
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches,coarse=matchMedia('(pointer:coarse)').matches;
let time=0,clock=0,selected=0,playing=!reduce,route='flight',last=0,raf=0,frame=0;
let lastLook=-10,current=null,preset=null,blend=null,prior=null,dragging=false,showTitle=true,orbit=null;
const ui=Object.fromEntries(['travel','overlook','artview','keys','intro','lift','higher','lower','marker','stick'].map(k=>[k,document.getElementById(k)]));
const pilot={x:1.37,y:5.4,s:0,yaw:0,pitch:.043,aimX:0,aimY:.043,level:5.4,auto:!reduce,rate:2.45,pace:0,mapSpan:94};
const held=new Set(),hands=new Map(),stick={x:0,y:0},moveKeys=['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
let timer=0,startHelp=0,heldLift=0,stickID=null,lookID=null,dragged=false;
const inPaper=()=>['walk','auto','fixed'].includes(route);
const keyDown=(a,b)=>held.has(a)||held.has(b)?1:0;
const angleWrap=t=>Math.atan2(sin(t),cos(t));
function say(msg,duration=3100){
 ui.intro.textContent=msg;ui.intro.classList.add('active');clearTimeout(timer);timer=setTimeout(()=>ui.intro.classList.remove('active'),duration)
}
function reflectUI(){
 const paper=inPaper(),map=route==='map';
 ui.marker.hidden=!map;
 ui.travel.hidden=map;ui.overlook.textContent=map?'Fly':'Map';
 ui.artview.textContent=paper?'Free flight':'Artwork';
 ui.travel.textContent=paper?(route==='auto'?'Hold view':'Cycle views'):(pilot.auto&&playing?'Stop drift':'Drift');
 ui.lift.hidden=paper||map;
 ui.keys.textContent=help.classList.contains('show')?'Close':'Controls';
 help.textContent=paper?'B   Return to 3D flight\n1–6   Views     C   Next view     A   Cycle views\nDrag to look   ·   Scroll for speed\nY   Sound     F   Full screen     H   Close':map?
 'Drag to pan   ·   Scroll or pinch to zoom\nClick or tap a spot to fly there\nM   Flight     R   Reset     H   Close':
 (coarse?'Move on the left   ·   Look on the right\nHold Up or Down to change altitude\nPinch to fly higher or lower':'Enter   Free flight or drift\nW A S D or arrows   Move   ·   Drag to look\nQ / E or scroll   Altitude     Shift   Boost')+
 '\nM   Map     R   Reset     B   Artwork\nY   Sound     G   Settings     F   Full screen     H   Close';
}
function tips(){
 say(coarse&&innerWidth<800?'Move on the left   ·   Look on the right   ·   Tap for sound':'Sakura Drift    ·    Enter to fly    ·    Drag to look    ·    G settings    ·    Y sound',5600)
}
function resetHands(){
 held.clear();hands.clear();stick.x=stick.y=heldLift=0;stickID=lookID=null;dragging=false;ui.stick.hidden=true
}
function setRoute(next){
 const art=inPaper();route=next;resetHands();
 if(art!==inPaper()||route==='map')help.classList.remove('show');
 const hash=inPaper()?'#art':route==='map'?'#map':'#3d';
 if(location.hash!==hash)try{history.replaceState(null,'',hash)}catch{}
 reflectUI();last=0
}
function manual(){
 if(pilot.auto||!playing){pilot.auto=false;pilot.pace=0;playing=true;reflectUI()}
}
function switchArt(){
 if(!inPaper()){setRoute('walk');goWalk();say('Artwork   ·   B to return to flight',2500)}
 else{setRoute('flight');say('Free flight',1550)}
}
function toggleMap(){
 if(route==='map'){ui.intro.classList.remove('active');setRoute('flight');return}
 setRoute('map');say(coarse?'Tap a spot to fly there':'Click to fly there   ·   Drag to pan   ·   Scroll to zoom',3600)
}
function resetView(){
 Object.assign(pilot,{x:1.37,y:5.4,s:0,yaw:0,pitch:.043,aimX:0,aimY:.043,level:5.4,auto:!reduce,pace:0,mapSpan:94});
 setRoute('flight');playing=!reduce;reflectUI();say('Back at the start',1350)
}
function setAuto(){
 if(inPaper()){if(route==='auto')route='fixed';else route='auto';playing=true;reflectUI();return}
 if(route==='map')setRoute('flight');
 pilot.auto=!pilot.auto||!playing;playing=true;pilot.pace=0;reflectUI()
}
function choose(idx){
 selected=cycle(idx,6);clock=selected/6*SHOT_SECONDS;lookX=yawAim=lookY=pitchAim=0;lens=1;
 setRoute('fixed')
}
function flightStep(dt){
 const p=pilot;
 if(!playing||dt<=0)return;
 const f=clamp(keyDown('KeyW','ArrowUp')-keyDown('KeyS','ArrowDown')+stick.y,-1,1);
 const side=clamp(keyDown('KeyD','ArrowRight')-keyDown('KeyA','ArrowLeft')+stick.x,-1,1);
 const vertical=clamp(keyDown('KeyE')-keyDown('KeyQ')+heldLift,-1,1);
 const scale=keyDown('ShiftLeft','ShiftRight')?2.42:1;
 if(route==='map'){
  p.x+=side*dt*p.mapSpan*.46;p.s+=f*dt*p.mapSpan*.46;
  p.y=max(p.level,groundAt(p.x,p.s)+2.2);return
 }
 if(p.auto){
  const flow=streamAxis(p.s+5.9),gradient=.58*(streamAxis(p.s+14)-streamAxis(p.s+1))/13;
  const nextX=192*round(p.x/192),flip=abs(round(p.x/192))%2?-1:1;
  const diff=nextX+flow*flip*.79-p.x;
  p.pace=mix(p.pace,p.rate,1-exp(-dt*2.4));
  p.x+=clamp(diff*.242,-4.1,4.1)*dt;p.s+=p.pace*dt;
  p.aimX=angleWrap(Math.atan(gradient*flip)*.34+clamp(diff*.017,-.51,.51)+.04*sin(p.s*.067));
  p.aimY=.032+.053*sin(p.s*.039)+.019*sin(p.s*.115);
  p.level=5.3+2.96*sin(p.s*.052)+1.96*sin(p.s*.116+.51)+5.84*(.5+.5*cos(p.s*.035-2.6))**3;
 }else{
  const velocity=8.45*scale*dt/max(1,hypot(side,f));
  p.x+=velocity*(f*sin(p.yaw)+side*cos(p.yaw));p.s+=velocity*(f*cos(p.yaw)-side*sin(p.yaw));
  p.level=clamp(p.level+vertical*dt*scale*7.7,.89,72)
 }
 const response=1-exp(-dt*(p.auto?1.44:18));
 p.yaw=angleWrap(p.yaw+angleWrap(p.aimX-p.yaw)*response);p.pitch=mix(p.pitch,p.aimY,response);
 // Ahead-of-camera clearance avoids clipping the bank when moving uphill.
 const clearance=max(0,groundAt(p.x,p.s))+.97;
 const dx=(f*sin(p.yaw)+side*cos(p.yaw))*scale,dz=(f*cos(p.yaw)-side*sin(p.yaw))*scale;
 const ahead=max(clearance,groundAt(p.x+dx,p.s+dz)+1.07);
 if(!p.auto&&p.level<clearance)p.level=clearance;
 p.y=max(clearance,mix(p.y,max(ahead,p.level),1-exp(-dt*(p.auto?2.1:9.6))));
}
function resize(){
 const w=max(1,innerWidth),h=max(1,innerHeight);
 renderer.setPixelRatio(settings.pixelRatio(w,h));
 renderer.setSize(w,h,false);U.viewport.value.set(canvas.width,canvas.height);
 reflected.setSize(min(785,round(canvas.width*.57)),min(495,round(canvas.height*.56)));cam.aspect=w/h;U.aspect.value=cam.aspect
}
function renderFree(){
 const p=pilot,map=route==='map';
 const x=cycle(p.x+192,384)-192,s=cycle(p.s+128,256)-128;
 const h=map?p.mapSpan:p.y,yaw=map?0:p.yaw,pitch=map?PI/2-.0001:p.pitch;
 const eye=vec(x,h,-s),view=vec(sin(yaw)*cos(pitch),-sin(pitch),-cos(yaw)*cos(pitch)),target=eye.clone().addScaledVector(view,28);
 cam.fov=map?51:54+max(0,1-cam.aspect)*17;
 cam.position.copy(eye);cam.up.set(0,1,0);cam.lookAt(target);cam.updateProjectionMatrix();cam.updateMatrixWorld();
 current={eye:eye.toArray(),target:target.toArray(),yaw,pitch,fov:cam.fov};
 if(map)ui.marker.style.transform='translate(-50%,-50%) rotate('+p.yaw+'rad)';
 U.offset.value.set(p.x-x,s-p.s);placeLandscape(x,s);U.px.value=canvas.height/(2*Math.tan(cam.fov*PI/360));
 U.map.value=map?1:0;U.time.value=time;U.walking.value=0;U.camHeight.value=h;U.show.value=showTitle?1:0;
 U.narrow.value=1-smooth(.45,1.31,cam.aspect);U.cover.value=0;
 wildlife(time,{x,y:h,s,yaw},!map);sakuraFrame(time,p,x,s,map);
 if(!map){
   mirrorCam.projectionMatrix.copy(cam.projectionMatrix);mirrorCam.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
   mirrorCam.position.set(x,-h,-s);mirrorCam.lookAt(target.x,-target.y,target.z);mirrorCam.updateMatrixWorld();
   U.mirror.value=1;lake.visible=false;
   for(const o of [...birds3,mote3,...gusts])o.visible=false;
   renderer.setRenderTarget(reflected);renderer.render(world,mirrorCam);
   lake.visible=true;U.mirror.value=0;
   for(const o of [...birds3,mote3,...gusts])o.visible=true
 }
 renderer.setRenderTarget(null);renderer.render(world,cam);frame++
}

// ---- Frame loop and input ----
function draw(dt){if(inPaper())renderTrail(dt);else renderFree()}
function tick(ms){
 if(document.hidden || settings.still)return;
 if(!settings.frameDue(ms)){raf=requestAnimationFrame(tick);return}
 const dt=last?min(.15,(ms-last)*.001):0;last=ms;
 if(playing){
   time+=dt;
   if(route==='walk'){pace=mix(pace,walkSpeed,1-exp(-dt*2.7));distanceWalked+=pace*dt}
   if(route==='auto')clock=(clock+dt)%SHOT_SECONDS;
   if(!inPaper())flightStep(dt)
 }
 draw(dt);settings.measure(ms,canvas);raf=requestAnimationFrame(tick)
}
function full(){if(document.fullscreenElement)document.exitFullscreen()?.catch(()=>{});else document.documentElement.requestFullscreen?.().catch(()=>{})}
function showHelp(){help.classList.toggle('show');ui.intro.classList.remove('active');reflectUI()}
function toggleTime(){
 if(inPaper()){playing=!playing;reflectUI();return}
 if(route==='map'){setRoute('flight');return}
 if(playing&&pilot.auto){pilot.auto=false;pilot.pace=0}
 else if(playing){playing=false;resetHands()}
 else{playing=true;pilot.auto=true}
 reflectUI()
}
function action(code){
 if(/^Digit[1-6]$/.test(code))return choose(+code.slice(5)-1);
 switch(code){
 case 'Enter':if(route==='flight'&&pilot.auto)manual();else if(inPaper())setRoute('flight');else setAuto();break;
 case 'KeyB':switchArt();break;
 case 'KeyM':toggleMap();break;
 case 'KeyH':showHelp();break;
 case 'KeyF':full();break;
 case 'KeyT':showTitle=!showTitle;break;
 case 'Escape':if(help.classList.contains('show'))showHelp();else if(route!=='flight')setRoute('flight');else if(!pilot.auto)setAuto();break;
 case 'KeyY':window.musicControl();break;
 case 'KeyR':case 'Home':inPaper()?choose(0):resetView();break;
 case 'KeyC':choose(selected+1);break;
 case 'Space':if(inPaper())toggleTime();else setAuto();break;
 case 'KeyP':playing=!playing;reflectUI();break;
 case 'KeyA':if(inPaper())setAuto();break;
 case 'Equal':case 'Minus':
   const more=code==='Equal';
   if(inPaper())lens=clamp(lens*(more?.93:1.07),.77,1.14);
   else if(route==='map')pilot.mapSpan=clamp(pilot.mapSpan*(more?.89:1.13),36,135);
   else pilot.rate=clamp(pilot.rate+(more?.39:-.39),.45,9.2);
   break;
 }
}
addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.target.closest?.('#ia-panel')||e.metaKey||e.ctrlKey||e.altKey||e.target.closest?.('button,a')&&['Space','Enter'].includes(e.code))return;
 if(e.code==='KeyS'&&route==='flight'&&pilot.auto&&!held.size){if(!e.repeat)window.musicControl();return}
 if(moveKeys.includes(e.code)||e.code==='Space')e.preventDefault();
 if(e.repeat)return;
 if(moveKeys.includes(e.code)&&!(inPaper()&&e.code==='KeyA')){
   if(inPaper())setRoute('flight');manual();held.add(e.code);ui.intro.classList.remove('active')
 }else if(e.code.startsWith('Shift'))held.add(e.code);
 else action(e.code);
 window.revealControls?.()
});
addEventListener('keyup',e=>held.delete(e.code));addEventListener('blur',resetHands);
function activate(node,fn){node.addEventListener('click',()=>{fn();node.blur();window.revealControls?.()})}
activate(ui.travel,setAuto);activate(ui.overlook,toggleMap);activate(ui.artview,switchArt);activate(ui.keys,showHelp);
for(const [node,dir] of [[ui.higher,1],[ui.lower,-1]]){
 node.onpointerdown=e=>{node.setPointerCapture(e.pointerId);manual();heldLift=dir;pilot.level=clamp(pilot.level+dir*.6,.92,72)};
 node.onlostpointercapture=node.onpointerup=node.onpointercancel=()=>{heldLift=0}
}
function pinch(){const a=Array.from(hands.values());return hypot(a[0].x-a[1].x,a[0].y-a[1].y)}
function panAxes(){return 2*pilot.mapSpan*Math.tan(51*PI/360)/innerHeight}
function slip(dx,dy){
 if(inPaper()){
    yawAim=clamp(yawAim-dx*1.9,-.32,.32);pitchAim=clamp(pitchAim-dy*1.4,-.2,.22);lastLook=time;
    if(!playing){lookX=yawAim;lookY=pitchAim}return
 }
 manual();pilot.aimX-=dx*3.44;pilot.aimY=clamp(pilot.aimY-dy*2.18,-1.25,1.48)
}
root.addEventListener('pointerdown',e=>{
 root.setPointerCapture(e.pointerId);root.focus({preventScroll:true});
 const x=e.clientX,y=e.clientY;
 hands.set(e.pointerId,{x,y,x0:x,y0:y,start:performance.now(),drag:false});dragging=true;
 if(route==='flight'&&e.pointerType==='touch'&&x<innerWidth*.44&&stickID===null){
  manual();stickID=e.pointerId;ui.stick.hidden=false;ui.stick.style.left=x+'px';ui.stick.style.top=y+'px';ui.stick.firstElementChild.style.transform='none'
 }else if(lookID===null)lookID=e.pointerId;
});
root.addEventListener('pointermove',e=>{
 const p=hands.get(e.pointerId);if(!p)return;
 const old=hands.size===2?pinch():0;
 const x=e.clientX,y=e.clientY,dx=x-p.x,dy=y-p.y;p.x=x;p.y=y;
 if(hypot(x-p.x0,y-p.y0)>4)p.drag=true;
 if(!p.drag)return;
 ui.intro.classList.remove('active');
 if(hands.size===2&&stickID===null){
   const k=pinch()/max(2,old);
   if(route==='map')pilot.mapSpan=clamp(pilot.mapSpan/k,36,135);
   else if(inPaper())lens=clamp(lens/k,.77,1.14);
   else {manual();pilot.level=clamp(pilot.level+Math.log(max(.01,k))*18,.9,72)}
 }else if(e.pointerId===stickID){
   const dist=max(44,hypot(x-p.x0,y-p.y0));
   stick.x=(x-p.x0)/dist;stick.y=(p.y0-y)/dist;
   ui.stick.firstElementChild.style.transform='translate('+stick.x*37+'px,'+(-stick.y*37)+'px)'
 }else if(route==='map'){
   manual();const k=panAxes();pilot.x-=dx*k;pilot.s+=dy*k;pilot.y=max(pilot.level,groundAt(pilot.x,pilot.s)+2)
 }else if(e.pointerId===lookID)slip(dx/max(320,innerWidth),dy/max(320,innerHeight))
});
function endTouch(e){
 const p=hands.get(e.pointerId);if(!p)return;hands.delete(e.pointerId);dragging=!!hands.size;
 if(stickID===e.pointerId){stick.x=stick.y=0;stickID=null;ui.stick.hidden=true}
 if(lookID===e.pointerId)lookID=null;
 if(route==='map'&&!p.drag&&e.type==='pointerup'&&performance.now()-p.start<480){
   const k=panAxes();const x=pilot.x,s=pilot.s,rx=(p.x-innerWidth*.5)*k,rs=(innerHeight*.5-p.y)*k;
   let t=1;for(let i=0;i<5;i++)t=1-max(0,groundAt(x+rx*t,s+rs*t))/pilot.mapSpan;
   pilot.x=x+rx*t;pilot.s=s+rs*t;pilot.y=pilot.level=max(4.2,groundAt(pilot.x,pilot.s)+2.7);manual();setRoute('flight');say('Free flight',1200)
 }
}
for(const name of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(name,endTouch);
root.addEventListener('wheel',e=>{
 e.preventDefault();const d=clamp(e.deltaY*(e.deltaMode===1?16:1),-240,240);
 if(route==='map')pilot.mapSpan=clamp(pilot.mapSpan*exp(d*.0016),36,135);
 else if(inPaper()){if(route==='walk')walkSpeed=clamp(walkSpeed*exp(-d*.0012),.18,2.8);else lens=clamp(lens*exp(d*.0007),.77,1.14)}
 else {manual();pilot.level=clamp(pilot.level-d*.019,.94,72)}
},{passive:false});
function byAddress(){
 const a=location.hash;
 if(a==='#art'){route='walk';lookX=lookY=yawAim=pitchAim=0}
 else if(a==='#map'){route='map';pilot.auto=false}
 else{route='flight';pilot.auto=!reduce&&a!=='#free'}
 reflectUI()
}
addEventListener('hashchange',byAddress);
addEventListener('resize',()=>{resize();draw(0)});
document.addEventListener('visibilitychange',()=>{resetHands();last=0;cancelAnimationFrame(raf);if(!document.hidden)raf=requestAnimationFrame(tick)});
window.wallpaperPropertyListener={setPaused(flag){playing=!flag;last=0;reflectUI()}};
let restoreTimer;
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();restoreTimer=setTimeout(()=>location.reload(),15000);back.style.opacity=1;cancelAnimationFrame(raf)});
canvas.addEventListener('webglcontextrestored',()=>{clearTimeout(restoreTimer);last=0;draw(0);back.style.opacity=0;cancelAnimationFrame(raf);raf=requestAnimationFrame(tick)});
renderer.debug.onShaderError=(gl,p,vs,fs)=>console.error('shader',gl.getProgramInfoLog(p),gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs));
byAddress();
time=settings.start;
if(time>0){
 pilot.s=time*pilot.rate;
 pilot.x=.79*streamAxis(pilot.s);
 pilot.pace=pilot.rate;
 if(pilot.auto)flightStep(.001);
 pilot.y=max(pilot.level,groundAt(pilot.x,pilot.s)+1.15);
 distanceWalked=time*walkSpeed;
}
root.addEventListener('dblclick',full);
document.getElementById('ia-full').addEventListener('click',full);
settings.onResize=()=>{resize();draw(0)};
resize();draw(0);
back.style.opacity=0;
document.body.dataset.live='ready';
if(route==='flight'&&!settings.noHint)tips();
if(!settings.still)raf=requestAnimationFrame(tick);
}
function problem(message, href, link) {
 const box=document.getElementById('ia-err'),a=document.createElement('a');
 a.href=href;a.textContent=link;box.textContent=message+' ';box.append(a);box.style.display='block';
 document.body.dataset.live='fallback';
}
if(location.protocol==='file:'){
 problem('Sakura Drift loads its 3D terrain over HTTP. Serve this folder locally or','https://sulllll.github.io/infinite-ambient/sakura/'+location.search+location.hash,'open the live scene.');
}else{
 run().catch(e=>{
   console.error(e);back.style.opacity=1;
   problem('The 3D scene could not load. Check your connection and WebGL 2 support.','../index.html','All scenes');
 });
}
})();
