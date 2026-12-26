// ClimatePulse 1.5.0
const modes = {
  heat:['Varme','Heat','fire','#ffad60'],
  cool:['Køl','Cool','snowflake','#71ceff'],
  dry:['Affugtning','Dry','water-outline','#6ee3d6'],
  auto:['Auto','Auto','autorenew','#aedb86'],
  heat_cool:['Varme/køl','Heat/cool','sun-snowflake','#d0afff'],
  fan_only:['Ventilation','Fan','fan','#9ed8fc'],
  off:['Slukket','Off','power','#adb8c4']
};
const escapeHTML = s => String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
function rooms(c){
  return (c.rooms||[]).filter(r=>r?.temperature||r?.humidity).slice(0,12);
}
function reading(state,unit,lang){
  if(!state)return '—';
  const n=Number(state.state);
  return state.state?.trim() && Number.isFinite(n)
    ? n.toLocaleString(lang,{minimumFractionDigits:1,maximumFractionDigits:1})+(state.attributes?.unit_of_measurement||unit)
    : '—';
}
function icon(name){
  if(/^\/(?!\/)[^\\]+\.(png|webp|gif|jpe?g)$/i.test(name))return '<img alt="" src="'+escapeHTML(name)+'">';
  return '<ha-icon icon="'+escapeHTML(name||'mdi:thermometer')+'"></ha-icon>';
}
const animations=[
  ['Bevægelige lameller','Moving vanes'],['Luftstrømme','Airflow'],
  ['Lys i fronten','Front lighting'],['Synlig blæser','Visible fan'],
  ['Luftbølger','Air waves'],['Kamera / billede','Camera / image']
];
const optionGroups=[
  ['fan_mode','Blæser','Fan'],['swing_mode','Lodret','Vertical'],
  ['swing_horizontal_mode','Vandret','Horizontal'],['preset_mode','Program','Preset']
];
const choices=(attrs,k)=>Array.isArray(attrs[k+'s'])?attrs[k+'s'].filter(v=>typeof v==='string'):[];
const visible=(c,k)=>c.controls?.[k]!==false;
const optionKey=(k,v)=>k+'_'+Array.from(v,x=>x.codePointAt(0).toString(16)).join('_');
const menuIcons={fan_mode:'fan',swing_mode:'swap-vertical',swing_horizontal_mode:'swap-horizontal',preset_mode:'format-list-bulleted'};
const chevron='<svg class="arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg>';
function optionText(v,key){
  if(v==null)return '—';
  const compact=String(v).toLowerCase().replace(/[^a-z0-9]/g,'');
  if(key==='preset_mode'&&/^(heat|heating)?8c?15c?$/.test(compact))return '8°/15°';
  const map=key==='swing_mode'?{up:'Top',upmid:'Mid-top',mid:'Middle',downmid:'Mid-bottom',middown:'Mid-bottom',down:'Bottom'}:
    key==='fan_mode'?{mid:'Medium',lowmid:'Medium-Low',midlow:'Medium-Low',highmid:'Medium-High',midhigh:'Medium-High'}:{};
  return Object.hasOwn(map,compact)?map[compact]:String(v).replace(/_/g,' ').replace(/(^|[ -])\w/g,x=>x.toUpperCase()).replace('Mid-Top','Mid-top').replace('Mid-Bottom','Mid-bottom');
}
function consoleView(c,p,da,unit){
  const a=p?.attributes||{},mode=p?.state,off=mode==='off',ready=Object.hasOwn(modes,mode);
  const hvac=choices(a,'hvac_mode'),tr=(d,e)=>da?d:e;
  const show=k=>visible(c,k);
  const power=show('power')&&(hvac.includes('off')||a.supported_features&384)?
    command('power',off?'on':'off','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v10M7 5a9 9 0 1 0 10 0"/></svg>',ready&&!off,!ready,tr('Tænd/sluk','Power')):'';
  let temp='';
  if(show('temperature')&&Number.isFinite(a.temperature)&&!off&&ready){
    const adjust=mode!=='fan_only'&&(a.supported_features==null||a.supported_features&1);
    const step=(dir,key,ch)=>adjust&&show(key)?command('step',dir,ch,false,dir<0?a.temperature<=a.min_temp:a.temperature>=a.max_temp,tr(dir<0?'Sænk':'Hæv',dir<0?'Decrease':'Increase')):'';
    temp='<div class="setpoint">'+step(-1,'minus','−')+'<strong>'+a.temperature.toLocaleString(da?'da':'en')+escapeHTML(unit)+'</strong>'+step(1,'plus','+')+'</div>';
  }
  const menus={};
  if(show('mode')&&ready){
    const items=hvac.filter(k=>k!=='off'&&show(k)&&Object.hasOwn(modes,k));
    if(items.length)menus.hvac_mode={items,label:tr('Drift','Mode'),selected:mode};
  }
  let rows='';
  for(const [k,d,e] of optionGroups){
    if(!show(k))continue;
    const items=choices(a,k).filter(v=>show(optionKey(k,v)));
    if(!items.length)continue;
    const label=k==='swing_mode'&&!choices(a,'swing_horizontal_mode').length?tr('Sving','Swing'):tr(d,e);
    menus[k]={items,label,selected:a[k]};
    rows+='<button type="button" class="drop" aria-haspopup="dialog" data-menu="'+k+'" '+(off||!ready?'disabled':'')+'>'+
      icon(c.menu_icons?.[k]||'mdi:'+menuIcons[k])+'<span><small>'+label+'</small><span class="value">'+escapeHTML(optionText(a[k],k))+'</span></span>'+chevron+'</button>';
  }
  return {power,temp,rows:rows?'<div class="dropsBar">'+rows+'</div>':'',menus};
}
function itemIcon(k,v,i){
  if(k==='hvac_mode')return icon('mdi:'+modes[v][2]);
  if(k==='fan_mode')return icon('mdi:alpha-'+(v.toLowerCase()==='auto'?'a':'f')+'-circle-outline').replace('alpha-f','numeric-'+Math.min(9,i+1));
  const symbol={top:'arrow-up','mid-top':'arrow-top-right',middle:'arrow-right','mid-bottom':'arrow-bottom-right',bottom:'arrow-down',auto:'shuffle',swing:'swap-vertical',quiet:'leaf',powerful:'arm-flex','8°/15°':'sun-thermometer-outline'};
  return icon('mdi:'+(symbol[optionText(v,k).toLowerCase()]||menuIcons[k]));
}
function command(key,value,caption,current=false,disabled=false,title=''){
  return '<button type="button" class="key" data-command="'+key+'" data-value="'+escapeHTML(value)+'"'+
    (title?' aria-label="'+escapeHTML(title)+'"':'')+(disabled?' disabled':'')+
    (current?' aria-pressed="true"':'')+'>'+caption+'</button>';
}
function syncStage(stage,p,motion){
  const a=p?.attributes||{},mode=p?.state;
  const running=mode!=='off'&&Object.hasOwn(modes,mode)&&(motion!=='activity'||!['idle','off'].includes(a.hvac_action));
  const v=optionText(a.swing_mode,'swing_mode').toLowerCase(),h=String(a.swing_horizontal_mode).toLowerCase();
  const fan=String(['quiet','powerful'].includes(String(a.preset_mode).toLowerCase())?a.preset_mode:optionText(a.fan_mode,'fan_mode')).toLowerCase();
  stage.className='stage '+(running?'active':'off')+(['on','auto','swing','vertical','both'].includes(v)?' swing':'')+(['on','auto','swing'].includes(h)||['horizontal','both'].includes(v)?' side':'');
  stage.style.setProperty('--speed',(({'medium-low':1.95,'medium-high':.95,low:2.5,high:.65,quiet:3,powerful:.5})[fan]??1.35)+'s');
  stage.style.setProperty('--tilt',(h==='left'?-34:h==='right'?34:0)+'deg');
  stage.style.setProperty('--angle',({'top':.13,'mid-top':.31,middle:.52,'mid-bottom':.73,bottom:.96,up:.16,down:.88})[v]??.48);
  stage.querySelector('.drops').style.display=running&&mode==='dry'?'':'none';
  stage.querySelector('.lamp').style.opacity=running?1:0;
  stage.querySelectorAll('.jet').forEach(el=>{
    const j=Number(el.dataset.i),x=145+j*26,dx=(j-6)*(mode==='heat'?8:4)+(h==='left'?-46:h==='right'?46:0);
    el.setAttribute('d','M'+x+' 143q0 24 '+dx+' '+(v==='up'?28:v==='down'?65:mode==='cool'?43:61));
  });
}

const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join("");
function machine(d){
 const id=n=>'url(#'+n+d+')';
 const grad=(n,stops,rad=false)=>{const tag=rad?'radialGradient':'linearGradient';return '<'+tag+' id="'+n+d+'" '+(rad?'':'x2="0" y2="1"')+'>'+stops.map(([offset,color,opacity=1])=>'<stop offset="'+offset+'%" stop-color="'+color+'" stop-opacity="'+opacity+'"/>').join('')+'</'+tag+'>'};
 let effect=[
  '<g class="flow" opacity=".8">'+many(7,i=>'<path class="vaneFlow" d="M'+(150+i*50)+' 151q2 8 0 16" stroke="var(--a)" opacity=".25"  stroke-width="2"/>')+'</g>',
  '<g class="flow" stroke="var(--a)" stroke-width="2" fill="none" stroke-linecap="round">'+many(13,i=>'<path class="jet" data-i="'+i+'" style="animation-delay:-'+i*.153+'s" opacity="'+(.25+i%3*.18)+'"/>')+'</g>',
  '<g class="beam"><path d="M126 140H474L527 212H73Z" fill="'+id('fade')+'" opacity=".6"/></g>',
  '<g class="glow"><ellipse cx="300" cy="148" rx="210" ry="37" fill="'+id('halo')+'"/></g>',
  '<g class="rings" fill="none" stroke="var(--a)" stroke-width="2">'+many(4,i=>'<path class="pulse" style="animation-delay:-'+i*.63+'s" d="M118 151Q300 222 482 151"/>')+'</g>'
 ][d-1];
 return '<svg viewBox="0 0 600 215" role="img" aria-label="Panasonic med bevægeligt spjæld"><defs>'+
 grad('body',[[0,'#cacdd0'],[3,'#fff'],[13,'#fafafa'],[67,'#ededee'],[79,'#dadbde'],[81,'#fff'],[85,'#d4d7db'],[100,'#9b9fa4']])+
 grad('flap',[[0,'#fff'],[18,'#e4e6e9'],[86,'#bec1c5'],[100,'#74787d']])+
 grad('fade',[[0,'var(--a)',.75],[100,'var(--a)',0]])+
 grad('halo',[[0,'var(--a)',.56],[100,'var(--a)',0]],true)+
 '<filter id="shadow'+d+'" x="-30%" y="-50%" width="160%" height="220%"><feGaussianBlur stdDeviation="8"/></filter></defs>'+
 '<rect x="86" y="34" width="428" height="128" rx="20" fill="#050607" opacity=".85" filter="'+id('shadow')+'"/>'+effect+
 '<path fill="'+id('body')+'" stroke="#b3b6b9" d="M88 22Q77 22 77 32L79 120Q79 146 92 155H508Q521 147 521 120L523 32Q523 22 512 22Z"/>'+
 '<path d="M83 115Q300 112 517 115M83 118H517" fill="none" stroke="#96999d" opacity=".55"/><path d="M86 29Q300 24 515 29" stroke="white" fill="none" stroke-width="2"/>'+
 '<text x="92" y="107" fill="#3c444b" font-family="Arial,sans-serif" font-weight="900" font-size="8">Panasonic</text>'+
 '<rect x="462" y="99" width="40" height="6" rx="3" fill="#555b60"/><rect class="lamp" x="465" y="101" width="18" height="2" rx="1" fill="var(--a)"/>'+
 (d===3?'<path class="strip meter" d="M90 115H510" stroke="var(--a)" stroke-width="3"/><rect class="glow" x="80" y="84" width="440" height="59" fill="'+id('halo')+'"/>':'')+
 (d===4?many(3,i=>'<g transform="translate('+(213+i*87)+' 70)"><g class="rotor"><circle r="33" fill="#1e252c" stroke="#555b66" stroke-width="3"/>'+many(8,j=>'<path transform="rotate('+j*45+')" d="M0 0Q-16 -23 2 -29Q16 -27 5 -19Z" fill="var(--a)"/>')+'<circle r="6" fill="#eee"/></g></g>'):'')+
 '<path d="M107 125H493L484 151H116Z" fill="#161c22" stroke="#777" stroke-width="2"/><path d="M110 128H489L483 150H117Z" fill="'+id('fade')+'" class="glow"/>'+
 many(21,i=>'<rect class="blade" x="'+(120+17.8*i)+'" y="129" width="3.8" height="19" rx="1" fill="#8f959a"/>')+
 '<path class="flap" d="M108 125H492L484 152H116Z" fill="'+id('flap')+'" stroke="#96999b"/>'+
 '<g class="drops" fill="var(--a)">'+many(9,i=>'<g transform="translate('+(144+39*i)+' 152)"><path class="particle" style="--dx:'+(i-4)*3+'px;animation-delay:-'+(i*.39)+'s" d="M0 0Q-8 11 0 12Q8 11 0 0"/></g>')+'</g></svg>'
}
// The same field definitions drive the visual editor and the CSS applied to each part.
const droplet='<svg viewBox="0 0 16 20" fill="currentColor"><path d="M8 1C6 5 1 9 1 12a7 7 0 1 0 14 0C15 9 10 5 8 1Z"/><path d="M4 12q0 3 3 4" stroke="#fff" opacity=".8" fill="none" stroke-width="1.5" stroke-linecap="round"/></svg>';
const line=[
'M8 24v-9q0-5 5-5h22q5 0 5 5v9M24 10v17M12 30v-6a4.5 4.5 0 0 0-9 0v10q0 3 4 3h34q4 0 4-3V24a4.5 4.5 0 0 0-9 0v6H12ZM8 37v4M40 37v4',
'M6 25V12q0-4 4-4h28q4 0 4 4v13M3 38V28q0-5 4-5h34q4 0 4 5v10M3 33h42M11 23v-5q0-3 3-3h5q3 0 3 3v5M26 23v-5q0-3 3-3h5q3 0 3 3v5',
'M3 24h42M6 24q0 14 10 14h16q10 0 10-14M14 38l-2 4M34 38l2 4M8 24V10q0-8 9-4l3 3M15 13l9-7M21 16l1 2M26 13l1 2M30 10l1 2',
'M4 42V19L24 4l20 15v23ZM4 19h40M15 19l9-15 9 15M24 42V31M24 36q-12 0-12-10 12 0 12 10ZM24 31q0-9 12-9 0 9-12 9Z',
'M3 39l14-23 9 13 6-8 13 18ZM12 25l5 3 4-5M31 15a6 6 0 1 0-1-8M38 5l2-2M41 12h4M22 9h-3M31 3V1',
'M9 6v14q0 4 6 4t6-4V6M15 6v36M32 42V18Q32 6 40 6v36M32 28h8',
'M4 7h40v26H4ZM18 41h12M24 33v8M4 27h40',
'M9 42V6h29v36M5 42h38M31 24v2',
'M4 13v28M44 41V26H4v10h40M12 20h6M23 26v-8h14q7 0 7 8',
'M4 41V14L24 5l20 9v27M10 41V19h28v22M11 26h26M11 34h26',
'M3 25L24 5l21 20M9 21v20h30V21M19 23h10v9H19Z',
'M5 7h38v34H5ZM5 16h38M5 25h38M5 34h38M15 7v9M31 16v9M16 25v9M31 34v7'
];
const art=[
'<path fill="#805437" d="M7 33h5v9H7zM36 33h5v9h-5z"/><rect x="6" y="9" width="36" height="23" rx="7" fill="A"/><path d="M24 11v17" stroke="#8c4a29" opacity=".5"/><rect x="8" y="24" width="32" height="9" rx="4" fill="B"/><rect x="11" y="16" width="10" height="9" rx="2" fill="#ffebc5" transform="rotate(-12 16 21)"/><rect x="28" y="16" width="9" height="9" rx="2" fill="#ee965f" transform="rotate(13 32 21)"/><path fill="A" d="M3 24a4 4 0 0 1 8 0v6h26v-6a4 4 0 0 1 8 0v10q0 4-4 4H7q-4 0-4-4Z"/><path d="M12 30H36" stroke="#fff" opacity=".65"/>',
'<rect x="5" y="8" width="38" height="22" rx="5" fill="A"/><rect x="9" y="14" width="14" height="10" rx="3" fill="#faf6ff"/><rect x="25" y="14" width="14" height="10" rx="3" fill="#e1ddff"/><path fill="B" d="M7 20h34l5 11H2Z"/><path fill="A" d="M2 29h44v8H2zM5 37h4v4H5zM39 37h4v4h-4z"/><path stroke="#f8eeff" stroke-width="1.5" d="M4 26h40"/>',
'<path d="M9 27V10q0-6 7-5l4 4M14 38l-2 4M34 38l2 4" fill="none" stroke="#a8bed9" stroke-width="3"/><path fill="A" d="M14 13Q13 3 24 6Z"/><path d="M22 14l2 3M27 11l2 3M18 17l2 3" stroke="#82ddff" stroke-width="2"/><path fill="B" d="M5 24h38q-1 16-11 16H16Q6 40 5 24Z"/><path fill="A" d="M5 26h38q-2 10-10 10H15Q7 36 5 26Z"/><rect x="2" y="22" width="44" height="5" rx="2.5" fill="#d8f6ff"/><circle cx="34" cy="18" r="3" fill="#b3ebff"/><circle cx="39" cy="12" r="1.8" fill="#b3ebff"/>',
'<path fill="A" opacity=".35" d="M4 42V18L24 4l20 14v24Z"/><path d="M4 42V18L24 4l20 14v24ZM4 18h40M14 18 24 4l10 14" stroke="B" stroke-width="2.6" fill="none"/><path fill="A" d="M23 36Q10 35 10 25q13 0 13 11M24 31q0-11 13-11 0 11-13 11"/><path d="M24 42V29" stroke="#bafc99" stroke-width="2"/><rect x="2" y="40" width="44" height="4" rx="2" fill="A"/>',
'<circle cx="32" cy="13" r="9" fill="#ffcf64"/><path fill="B" d="M13 40 32 17l15 23Z"/><path fill="A" d="M1 40 17 10l20 30Z"/><path fill="#f3fbff" d="M10 23 17 10l9 13-6-3-3 4-3-4ZM27 23l5-6 4 6-4-2Z"/><path fill="#69bdac" d="M31 40q3-10 16-9v9Z"/>'
];

function roomPic(j,d,index){
 const id='room'+index,c=tones[j%5],gold=d===3,rich=[1,5,9,10].includes(d)&&j<5;
 const grad=(k,a,b,e)=>'<linearGradient id="'+id+k+'" x2=".28" y2="1"><stop stop-color="'+a+'"/><stop offset=".48" stop-color="'+b+'"/><stop offset="1" stop-color="'+e+'"/></linearGradient>';
 const defs='<defs>'+grad('a','#ffffff',c,'#334358')+grad('b','#ffffff',c,c)+grad('g','#fff3bc','#e4ba78','#a17537')+'</defs>';
 const content=rich?art[j].replaceAll('"A"','"url(#'+id+'a)"').replaceAll('"B"','"url(#'+id+'b)"'):'<path d="'+line[j]+'" fill="none" stroke="'+(gold?'url(#'+id+'g)':'currentColor')+'" stroke-width="'+(gold?3.1:2.8)+'" stroke-linecap="round" stroke-linejoin="round"/>';
 return '<svg viewBox="0 0 48 48" class="'+(rich?'art':'')+'" aria-hidden="true">'+defs+'<g stroke-linecap="round" stroke-linejoin="round">'+content+'</g></svg>';
}
// The positions and depth terms are identical across rooms and frames.
// Build the table only when a water tile is actually mounted.
let waterBands;
const shineColours=Array.from({length:67},(_,i)=>'#dffffc'+(4+i).toString(16).padStart(2,'0'));
// Each room has a fixed phase. Retain its stationary ripple only as
// long as the corresponding canvas lives.
const waterDetails=new WeakMap();
function makeWaterBands(){
 const {PI,cos,exp}=Math;
 return Array.from({length:14},(_,j)=>{
   const z=j/13;
   const points=new Float64Array(45*5);
   for(let x=0,k=0;x<=132;x+=3){
     const u=x/132,a=PI*u;
     points[k++]=cos(a);
     points[k++]=cos(2*a+.55*z);
     points[k++]=cos(3*a-z);
     points[k++]=4*a;
     points[k++]=2.6*(exp(-u*39)+exp((u-1)*39));
   }
   return {z,points,weight:cos(PI*z)};
 });
}
function drawWater(g,i,h,t){
 const {sin,cos,pow}=Math;
 const p=['#172329','#198b96','#155768','#102d3a','#9ffff4','#dffffc'];
 const W=132,H=114,phase=1.79*i;
 g.setTransform(2,0,0,2,0,0);g.clearRect(0,0,W,H);
 const amp=4.3,depth=5;
 const A=amp*sin(t+phase),B=amp*.40*sin(2*t+phase*1.5),C=amp*.16*cos(3*t-phase);
 waterBands??=makeWaterBands();
 let details=waterDetails.get(g);
 if(!details || details.room!==i){
   const ripple=Array.from({length:13},(_,j)=>{
     const ph=j*3.84+phase;
     return Float64Array.from({length:67},(_,k)=>1.2*cos(2*k*.17+ph));
   });
   details={room:i,ripple};
   waterDetails.set(g,details);
 }
 const path=j=>{
   const {z,points,weight}=waterBands[j];
   const offset=1.15*sin(2*t+phase+z*3)*weight;
   const line=new Path2D();
   for(let x=0,k=0;x<=W;x+=3,k+=5){
     line.lineTo(x,y+A*points[k]+B*points[k+1]+C*points[k+2]+offset+
       .48*cos(points[k+3]+2*t+z*5+phase)-depth*z-points[k+4]);
   }
   return line;
 };
 const fill=(line,colour)=>{const a=new Path2D(line);a.lineTo(W,H);a.lineTo(0,H);a.closePath();g.fillStyle=colour;g.fill(a);return a};
 const grad=(x,y,X,Y,...stops)=>{const a=g.createLinearGradient(x,y,X,Y);for(const [v,col] of stops)a.addColorStop(v,col);return a};
 const y=H*(1-h),water=path(0),back=path(13);
 const stroke=(line,col,w)=>{g.strokeStyle=col;g.lineWidth=w;g.stroke(line)};
 fill(back,p[2]);stroke(back,p[4]+'88',.8);
 g.globalCompositeOperation='lighter';
 for(let j=12;j>=1;j--){
   const z=j/13;
   const band=path(j),shine=g.createLinearGradient(0,0,W,0);
   for(let l=0;l<=16;l++){
     const x=l/16,light=.5+.5*cos(17*x+2.2*sin(9*x+z*7+t+phase)+3*z+2*t+phase);
     shine.addColorStop(x,shineColours[Math.round(4+66*pow(light,7))-4]);
   }
   stroke(band,shine,.85);
 }
 g.globalCompositeOperation='source-over';
 const clip=fill(water,grad(0,y-4,0,H+3,[0,p[1]],[.33,p[2]],[1,p[3]]));
 g.save();
 g.clip(clip);
 g.globalCompositeOperation='screen';
 for(let j=0;j<20;j++){
   const x0=j/18-.04,dx=.095*cos(8*x0+phase+2*t)+.06*sin(17*x0-t);
   const v=x0*W,light=grad(v,y,v+dx*W,H,[0,p[4]+'12'],[1,p[4]+'00']);
   g.beginPath();g.moveTo(v-4,y-8);g.lineTo(v+3,y-8);g.lineTo(v+dx*W+11,H);g.lineTo(v+dx*W-13,H);g.fillStyle=light;g.fill();
 }
 // Moving caustics from two families of refracted wave fronts
 for(let j=0;j<13;j++){
   const ph=j*3.84+phase;
   const curve=new Path2D();
   const yy=y+(.16+.85*j/13)*(H-y);
   for(let x=0;x<=W;x+=2){
    const val=yy+5*sin(x*.047+t+ph)+3*sin(x*.09-2*t+ph*.9)+details.ripple[j][x/2];
    curve.lineTo(x,val);
   }
   const spot=(.5+.49*sin(ph+t))*W;
   const light=grad(spot-28,0,spot+28,0,[0,p[4]+'00'],[.47,p[4]+'10'],[1,p[4]+'00']);
   stroke(curve,light,1.15);stroke(curve,light,3.8);
 }
 g.fillStyle=grad(0,0,W,0,[0,p[4]+'30'],[.024,p[4]+'08'],[.10,p[4]+'00'],[.92,p[4]+'00'],[.99,p[4]+'18'],[1,p[4]+'04']);g.fillRect(0,0,W,H);
 g.restore();
 g.save();g.translate(0,1.6);stroke(water,'#00182d44',1.45);g.restore();
 stroke(water,p[4]+'88',1.35);
 for(let j=0;j<4;j++){
    const a=13+34*j+11*sin(t+phase+1.5*j);
    stroke(water,grad(a-20,0,a+20,0,[0,p[5]+'00'],[.5,p[5]+'f4'],[1,p[5]+'00']),1.1);
 }
}

// One clock per visible card. Keep the wave phase across HA state updates.
function startWater(card){
  card.stopWater?.();
  const tiles=[];
  for(const canvas of card.shadowRoot.querySelectorAll('canvas.water')){
    const g=canvas.getContext('2d');
    if(g)tiles.push([g,Number(canvas.dataset.room),Number(canvas.dataset.level)/100]);
  }
  if(!tiles.length||!card.isConnected)return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let stop,visible=false;
  function paint(now){
    for(const tile of tiles)drawWater(...tile,now*Math.PI/4000);
  }
  function update(){
    stop?.();
    stop=null;
    if(!visible||document.hidden||card.c.motion==='still'||
       (reduced.matches&&card.c.motion!=='always'))return;
    if(card.pulseFrameClock){
      stop=card.pulseFrameClock.subscribe(paint,20);
    }else{
      const timer=setInterval(()=>paint(performance.now()),50);
      stop=()=>clearInterval(timer);
    }
  }
  card.addEventListener('pulse-clock-change',update);
  paint(performance.now());
  const observer=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    update();
  });
  observer.observe(card);
  reduced.addEventListener('change',update);
  document.addEventListener('visibilitychange',update);
  card.stopWater=()=>{
    stop?.();
    card.removeEventListener('pulse-clock-change',update);
    observer.disconnect();
    reduced.removeEventListener('change',update);
    document.removeEventListener('visibilitychange',update);
    card.stopWater=null;
  };
}

function glassSurface(n,i){
 if(n===12){
   const d='M0 11 C52 12 50 -3 102 6 S146 13 180 4';
   return '<svg class="rim" viewBox="0 0 180 16" preserveAspectRatio="none">'+
     '<path d="'+d+'V18H0Z" fill="var(--glint)" opacity=".37" transform="translate(180 -2) scale(-1 1)"/>'+
     '<path d="'+d+'V18H0Z" fill="var(--water)"/><path d="'+d+'" stroke="var(--glint)" fill="none"/>'+
     '<path d="'+d+'" stroke="#ffffff55" fill="none" transform="translate(0 3)" stroke-width=".7"/></svg>';
 }
 const a=['M0 9 Q30 -4 60 8 T120 8 T180 8','M0 9 C30 14 55 0 85 5 S134 15 180 5','M0 8 Q22 -1 45 8 T90 8 T135 8 T180 8','M0 11 Q55 -4 93 7 T180 7'][(n+i-2)%4];
 const b='M0 7 Q45 16 90 6 T180 8';
 const ribbon=(d,c,edge)=>'<svg class="rim '+c+'" viewBox="0 0 180 16" preserveAspectRatio="none"><path fill="'+(c==='back'?'var(--glint)':'var(--water)')+'" d="'+d+'V24H0Z"/><path d="'+d+'" stroke="'+edge+'" fill="none" stroke-width="1.4"/><path d="'+d+'" stroke="#ffffff55" fill="none" transform="translate(0 3)"/></svg>';
 let extra='';
 if(n===22){
  const id='p'+i;
  extra='<svg class="pearl"><defs><radialGradient id="'+id+'" cx=".31" cy=".27" r=".75"><stop stop-color="white"/><stop offset=".24" stop-color="#fce6ff"/><stop offset=".56" stop-color="#e0bce2"/><stop offset=".83" stop-color="#8496bf"/><stop offset="1" stop-color="#bdfff6"/></radialGradient></defs>'+[[10,58,5],[17,79,2.4],[91,35,3.8],[87,78,2],[6,22,1.8]].map(([x,y,r])=>'<circle cx="'+x+'%" cy="'+y+'%" r="'+r+'" fill="url(#'+id+')"/>').join('')+'</svg>';
 }else if([14,20].includes(n)){
  extra='<svg class="stars">'+Array.from({length:15},(_,j)=>'<circle cx="'+(j*31%97)+'%" cy="'+(j*17%99)+'%" r="'+(.6+j%4*.3)+'" fill="var(--glint)"/>').join('')+'</svg>';
 }
 return ribbon(b,'back','var(--glint)')+ribbon(a,'crest',n===22?'#fff5f9':'var(--glint)')+'<div class="glow">'+extra+'</div>';
}

// HA also updates cards when unrelated entities change. Only touch changed
// readings and keep the animated layers mounted across sensor updates.
function refreshGlass(card,c,h,lang,layout){
  const list=rooms(c);
  const values=list.map(r=>{
    const t=h[r.temperature],wet=h[r.humidity];
    return [t?.state,t?.attributes?.unit_of_measurement,wet?.state,wet?.attributes?.unit_of_measurement,
      r.name||h[r.temperature||r.humidity]?.attributes?.friendly_name];
  });
  const prev=card.glassData;
  card.glassData=values;
  if(!prev||prev.length!==values.length||values.some((v,i)=>v[4]!==prev[i][4]))return false;
  let changed=false;
  for(const [i,v] of values.entries()){
    if(v.every((x,j)=>x===prev[i][j]))continue;
    const r=list[i],el=card.shadowRoot.querySelector('.sensors').children[i];
    if(r.temperature&&(v[0]!==prev[i][0]||v[1]!==prev[i][1])){
      el.querySelector('.temp').innerHTML=temperatureText(h[r.temperature],lang);
    }
    if(r.humidity&&(v[2]!==prev[i][2]||v[3]!==prev[i][3])){
      const wet=h[r.humidity],level=Math.min(100,Math.max(0,numeric(wet)??0));
      el.querySelector('.hum').lastChild.textContent=reading(wet,'%',lang);
      el.style.setProperty('--rh',level+'%');
      const lake=el.querySelector('.lake');
      if(!level)lake?.remove();
      else if(!lake)el.insertAdjacentHTML('beforeend',glassLayer(layout,i));
    }
    changed=true;
  }
  if(changed)card.last=null;
  if(changed&&c.sizes?.room)resizeParts(card.shadowRoot,c);
  return true;
}
function glassLayer(layout,i){
  return '<div class="lake" aria-hidden="true" style="--delay:-'+(i*2.7+layout*.6)+'s">'+glassSurface(layout,i)+'</div>';
}
function temperatureText(t,lang){
  const raw=numeric(t),unit=t?.attributes?.unit_of_measurement||'°C';
  return raw===null?'—':raw.toLocaleString(lang,{minimumFractionDigits:1,maximumFractionDigits:1})+'<sup>'+escapeHTML(unit)+'</sup>';
}
function watchGlass(card){
  const panel=card.shadowRoot.querySelector('.glass');
  if(!panel||!card.isConnected||card.glassObserver)return;
  card.glassObserver=new IntersectionObserver(([entry])=>{
    panel.classList.toggle('inView',entry.isIntersecting);
  });
  card.glassObserver.observe(panel);
}

const compactDesigns=[
 ['Lavt vandspejl','Low water level'],['Fugtringe','Humidity rings'],['Messing','Brass'],
 ['Temperaturzoner','Temperature zones'],['Sidepanel','Side panel'],['Buemålere','Arc gauges'],
 ['Tal på række','Minimal readings'],['Glas','Glass'],['Rum i midten','Rooms in the middle'],['Nordlys','Northern lights'],
 ['Nordisk glas','Nordic glass'],
 ['Nordlys glas','Aurora glass'],
 ['Polarlys','Polar light'],
 ['Flydende rav','Liquid amber'],
 ['Solhverv','Solstice'],
 ['Ametyst','Amethyst'],
 ['Kobberglød','Copper glow'],
 ['Jadefjord','Jade fjord'],
 ['Ravkrystal','Amber crystal'],
 ['Stjerneskær','Starlight'],
 ['Ravfjord','Amber fjord'],
 ['Perlemor','Mother of pearl']
];
function layoutNumber(c){
  // Keep explicit sensor selections from 1.0.2.
  if(c.compact==null&&c.sensor_design!=null)return 0;
  const n=Number(c.compact);
  return Number.isInteger(n)&&n>=0&&n<=compactDesigns.length?n:1;
}
const currentCards=new Set();
const sensorDesigns=[
 ['Rum i farver','Colourful rooms'],['Fugtringe','Humidity rings'],['Børstet messing','Brushed brass'],
 ['Varme og kulde','Warm and cool'],['Fugt på linje','Humidity bars'],['Vandspejl','Water level'],
 ['Enkel talrække','Minimal readings'],['Temperaturbuer','Temperature arcs'],
 ['Temperaturskala','Temperature bars'],['Farvet glas','Tinted glass']
];
const tones=['#ffb56e','#bdabff','#68cfff','#7ce2ab','#8ab7ff'];
const symbols=['Stue|Living room','Værelse|Bedroom','Bad|Bathroom','Drivhus|Greenhouse','Ude|Outdoors','Køkken|Kitchen','Kontor|Office','Entré|Hall','Gæsteværelse|Guest room','Garage|Garage','Loft|Attic','Kælder|Basement'];
const roomMatchers=[/stue|living|lounge/,/værelse|bedroom|sove/,/bad|bath/,/drivhus|greenhouse/,/ude|outside|outdoor|garden|have|patio/,/køkken|kitchen/,/kontor|office|studio/,/entré|hall|entry/,/gæst|guest/,/garage/,/loft|attic/,/kælder|basement/];
function roomSymbol(r,name){
  if(Number.isInteger(r.symbol)&&r.symbol>=0&&r.symbol<12)return r.symbol;
  const text=String(name).toLowerCase();
  if(/gæst|guest/.test(text))return 8;
  return roomMatchers.findIndex(re=>re.test(text));
}
function designNumber(c){
  const n=Number(c.sensor_design);
  return Number.isInteger(n)&&n>=1&&n<=10?n:6;
}
function numeric(s){
  const raw=String(s?.state??'').trim();
  return raw!==''&&Number.isFinite(Number(raw))?Number(raw):null;
}
function tileMarkup(r,i,d,h,lang,btn,layout){
  const primary=r.temperature||r.humidity;
  const label=r.name||h[primary]?.attributes?.friendly_name||primary;
  const j=roomSymbol(r,label),t=h[r.temperature],humidity=h[r.humidity];
  const raw=numeric(t),rh=numeric(humidity),unit=t?.attributes?.unit_of_measurement||'°C';
  const celsius=raw===null?null:unit==='°F'?(raw-32)*5/9:raw;
  const pct=Math.max(0,Math.min(100,(celsius??0)/30*100));
  const heat=celsius===null?'#aab2bd':celsius<12?'#68caff':celsius<21?'#71dfc7':celsius<24?'#ffbf6a':'#ff9068';
  const level=Math.min(100,Math.max(0,rh??0));
  const pic=btn(primary,'pic',r.icon||j<0?icon(r.icon):roomPic(j,d,i));
  const name='<span class="top name">'+([2,6].includes(d)?pic:'')+escapeHTML(label)+'</span>';
  const text=temperatureText(t,lang);
  const hot=r.temperature?btn(r.temperature,'hot temp',text):'';
  const wet=r.humidity?btn(r.humidity,'wet hum',droplet+escapeHTML(reading(humidity,'%',lang))):'';
  const track='<span class="track" aria-hidden="true"><i></i></span>';
  const dial='<span class="dial"><svg viewBox="0 0 100 66" fill="none" stroke-width="6" stroke-linecap="round"><path d="M8 51a42 42 0 0 1 84 0" stroke="#39404a"/><path pathLength="100" d="M8 51a42 42 0 0 1 84 0" stroke="'+heat+'" stroke-dasharray="'+pct+' 100"/></svg>'+hot+'</span>';
  let body=pic+name+hot+wet;
  if(d===2)body=name+(rh===null?hot:'<span class="meter">'+(hot||wet)+'</span>')+(hot||rh===null?wet:'');
  if(d===4&&rh!==null)body+=track;
  if(d===5)body=pic+name+hot+(rh===null?'':track)+wet;
  if(d===6)body=name+hot+wet+(level?'<span class="wave" aria-hidden="true"></span>':'');
  if(d===7)body=pic+hot+name+wet;
  if(d===8&&raw!==null)body=pic+name+dial+wet;
  if(d===9)body=pic+name+(raw===null?'':track)+hot+wet;
  if(layout){
    const row='<span class="top name">'+pic+'<span>'+escapeHTML(label)+'</span></span>';
    if([3,4,8,10].includes(layout))body=row+hot+wet+(layout===4?track:'');
    if([5,9].includes(layout))body=row+hot+track+wet;
    if(layout===6)body=row+(raw===null?hot:dial)+wet;
    if(layout===7)body=row+hot+wet;
    if(layout>=12)body=name+hot+wet+(level?glassLayer(layout,i):'');
    if(layout===11)body=name+hot+wet+(level?'<canvas class="water" aria-hidden="true" width="264" height="228" data-room="'+i+'" data-level="'+level+'"></canvas>':'');
  }
  return '<div class="tile room" style="--tone:'+tones[(j<0?i:j)%5]+';--heat:'+heat+';--rh:'+level+'%;--pct:'+pct+'%">'+body+'</div>';
}

const parts={
 card:['Kort og afstand','Card and spacing','.panel','card-outline'],
 stage:['Varmepumpe','Heat pump','.stage svg,.photo img','air-conditioner'],
 bar:['Temperaturbjælke','Temperature bar','header','thermometer'],
 mode:['Driftsknap','Mode button','.unit','fire'],
 target:['Temperaturværdi','Target temperature','.setpoint strong','thermometer'],
 minus:['Minusknap','Minus button','[data-command=step][data-value="-1"]','minus-circle-outline'],
 plus:['Plusknap','Plus button','[data-command=step][data-value="1"]','plus-circle-outline'],
 power:['Tænd/sluk','Power','[data-command=power]','power'],
 strip:['Dropdown-række','Dropdown row','.dropsBar','view-column-outline'],
 drop:['Alle dropdowns','All dropdowns','.drop','menu-down'],
 title:['Overskrifter','Dropdown labels','.drop small','format-title'],
 value:['Valgte værdier','Selected values','.drop .value','format-text'],
 menu:['Åben menu','Open menu','dialog','menu'],
 choice:['Menupunkter','Menu items','.choice','format-list-bulleted'],
 selected:['Aktivt menupunkt','Selected option','.choice[aria-pressed=true]','check-circle-outline'],
 grid:['Sensorområde','Sensor grid','.grid','view-grid-outline'],
 room:['Sensorfelter','Room tiles','.room','home-thermometer-outline'],
 name:['Rumnavn','Room name','.room .top','format-text'],
 temp:['Temperatur','Temperature','.temp','thermometer'],
 hum:['Luftfugtighed','Humidity','.hum','water-percent']
};
for(const [k,d,e] of optionGroups)parts[k]=[d+' · dropdown',e+' dropdown','.drop[data-menu='+k+']',menuIcons[k]];
const properties={
 height:['Højde','Height'],width:['Bredde','Width'],
 'min-height':['Min. højde','Min. height'],'margin-top':['Margen øverst','Top margin'],'margin-bottom':['Margen nederst','Bottom margin'],
 'margin-inline':['Sidemargener','Side margins'],'padding-block':['Indvendigt lodret','Vertical padding'],'padding-inline':['Indvendigt vandret','Horizontal padding'],
 gap:['Afstand','Spacing'],'border-radius':['Hjørner','Corner radius'],
 'font-size':['Tekststørrelse','Text size'],'--icon':['Ikonstørrelse','Icon size'],
 'font-weight':['Skrifttykkelse','Font weight'],'font-family':['Skrifttype','Font family'],
 color:['Tekstfarve','Text colour'],'icon-color':['Ikonfarve','Icon colour'],'background-color':['Baggrundsfarve','Background colour'],opacity:['Opacitet','Opacity']
};
const outerSides=['top','right','bottom','left'];
function outerMargin(c,side){
  const legacy=c.design?.card;
  const previous=legacy?.['margin-'+side]??(['left','right'].includes(side)?legacy?.['margin-inline']:0);
  const value=c.appearance?.['margin_'+side];
  if(value==null)return Number.isFinite(+previous)?+previous:0;
  return Math.min(64,Math.max(0,Math.round(Number(value)||0)));
}
function applyDesign(root,c){
  // Reserve space outside the visible panel. This avoids collapsing margins
  // and lets getCardSize include the full height of the card.
  const shell=root.querySelector('ha-card');
  const offsets=outerSides.map(side=>outerMargin(c,side));
  shell.style.padding=offsets.some(v=>v>0)?offsets.map(v=>Math.max(0,v)+'px').join(' '):'';
  const panel=shell.querySelector('.panel');
  outerSides.forEach((side,i)=>panel.style.setProperty('margin-'+side,offsets[i]<0?offsets[i]+'px':''));

  for(const [part,values] of Object.entries(c.design||{})){
    if(!Object.hasOwn(parts,part)||!values)continue;
    for(const el of root.querySelectorAll(parts[part][2])){
      for(const [prop,val] of Object.entries(values)){
        if(part==='card'&&prop.startsWith('margin-'))continue;
        if(!Object.hasOwn(properties,prop)||val==null||val==='')continue;
        if(prop==='background-color'&&CSS.supports(prop,val)){
          el.style.background=val;
        }else if(prop==='--icon'&&Number.isFinite(+val)){
          el.style.setProperty('--icon',val+'px');
          for(const node of el.querySelectorAll('.pic,.pic svg,ha-icon,.pic img')){
            node.style.width=node.style.height=val+'px';
            node.style.setProperty('--mdc-icon-size',val+'px');
          }
        }else if(prop==='icon-color'){
          if(CSS.supports('color',val))el.querySelectorAll('ha-icon,svg:not(.arrow)').forEach(x=>x.style.color=val);
        }else if(['font-family','color','background-color'].includes(prop)){
          if(CSS.supports(prop,val))el.style.setProperty(prop,val);
        }else if(Number.isFinite(+val)){
          const value=prop==='opacity'?String(+val/100):prop==='font-weight'?String(val):val+'px';
          el.style.setProperty(prop,value);
          if(prop==='width'&&el.matches('.room,.drop'))el.style.flex='1 1 '+value;
        }
      }
    }
  }
}
const editorCSS=`
:host{display:block;width:100%;min-width:0}
*{box-sizing:border-box;min-width:0}
section{color-scheme:light dark;--fg:light-dark(#192e40,#eaf0f6);--sub:light-dark(#50677b,#a4b4c6);
 --bg:light-dark(#f3f6fc,#19232e);--field:light-dark(#fff,#101923);
 --edge:light-dark(#c2cedb,#364555);--link:light-dark(#006a58,#7cdec5);
 --chosen:color-mix(in srgb,var(--link) 14%,var(--field));--surface:color-mix(in srgb,var(--field) 58%,var(--bg));--hair:color-mix(in srgb,var(--edge) 62%,transparent);
 font:500 13px/1.35 system-ui,-apple-system,sans-serif;color:var(--fg);background:var(--bg);border:1px solid var(--edge);
 border-radius:16px;padding:16px;display:grid;grid-template-columns:minmax(0,1fr);gap:10px;overflow-wrap:anywhere}
details{border:1px solid var(--hair);border-radius:12px;background:var(--surface)}
details details{margin:7px;background:var(--field)}
summary{display:flex;align-items:center;gap:11px;min-height:45px;padding:9px 13px;font-size:13.5px;font-weight:540;cursor:pointer;list-style:none;border-radius:11px}
.roomLine{display:grid;grid-template-columns:36px minmax(0,1fr) 36px 36px;align-items:start;gap:2px;margin:6px}
.roomLine details{margin:0}
.roomLine summary{padding-inline:7px;gap:6px}
.roomLine summary span{overflow-wrap:anywhere}
.roomLine button.move{padding:0;margin:4px 0;font-size:19px}
.roomLine button:disabled{opacity:.3}
.roomLine .grip{touch-action:none;cursor:grab}
.roomLine.over{outline:2px solid var(--link);border-radius:10px}
.roomLine:has(>details[open]){grid-template-columns:36px 1fr 36px 36px}
.roomLine>details[open]{grid-column:1/-1;grid-row:2}
.roomLine .up{grid-column:3}
summary::-webkit-details-marker{display:none}
summary ha-icon{color:var(--link);--mdc-icon-size:20px}
summary:after{content:'›';margin-left:auto;font-size:20px;color:var(--sub)}
details[open]>summary,summary:hover{color:var(--link);background:var(--chosen)}
details[open]>summary:after{transform:rotate(90deg)}
button{padding:7px 10px;margin:9px;min-height:36px;border:1px solid var(--edge);border-radius:8px;background:var(--field);color:var(--link);cursor:pointer}
.quick{padding:14px;display:grid;gap:14px}
.quick select{width:100%;font:inherit;background:var(--field);color:var(--fg);border:1px solid var(--edge);border-radius:9px;padding:10px}
.quick output{float:right;color:var(--link);font-weight:600;font-variant-numeric:tabular-nums}
.quick input[type=range]{display:block;width:100%;accent-color:var(--link);margin:8px 0 0;cursor:pointer;height:26px}
.quick button,.quick small{margin:0}.quick small{padding:0;font-size:12px;line-height:1.55}
.adjust{display:grid;gap:12px}
.local{padding:10px}
.swatch{display:flex;align-items:center;gap:10px}
.swatch label{display:flex;align-items:center;gap:12px;cursor:pointer;flex:1}
.swatch input[type=color]{height:32px;width:44px;background:transparent;padding:0;border:0;cursor:pointer}
.swatch input::-webkit-color-swatch-wrapper{padding:0}
.swatch input::-webkit-color-swatch{border-radius:8px;border:1px solid var(--edge)}
.swatch button{padding:0;margin:0;width:34px;min-height:32px;font-size:19px}

ha-form{display:block;padding:10px}small{display:block;padding:9px 12px;color:var(--sub)}
`;
const css=`
*{box-sizing:border-box}
ha-card{display:block;container-type:inline-size;background:transparent;box-shadow:none;border:none}
[hidden],.grid:empty,header:empty,.error:empty{display:none!important}
.panel{color:var(--ink,#f3f4f6);font:var(--size,14px)/1.3 var(--font,system-ui);--a:var(--accent);padding:var(--pad,0px);overflow-wrap:anywhere}
.stage,.body>header,.dropsBar,.photo{background:var(--bg,#1e1f21)}
.stage,.photo{display:block;border-radius:var(--radius,18px) var(--radius,18px) 0 0;overflow:hidden}
.stage{background:radial-gradient(ellipse,#303034,var(--bg,#1e1f21) 75%)}
.stage svg,.photo img{display:block;width:100%;height:auto;object-fit:contain}
button{color:inherit;cursor:pointer;font:inherit;min-width:0;background:none;border:0;padding:0;overflow-wrap:anywhere;touch-action:manipulation}
button:hover{filter:brightness(1.18)}button:focus-visible{outline:2px solid #65d8ff;outline-offset:-2px}
button:disabled{opacity:.5;cursor:default}
ha-icon{display:inline-block}ha-icon,.pump img,button>img,button>svg{--mdc-icon-size:var(--icon,22px);width:var(--icon,22px);height:var(--icon,22px);vertical-align:middle;object-fit:contain;flex-shrink:0}
header{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:4px;padding:11px 14px}
.body>header{background:#141517}
header:not(:has(.setpoint)){grid-template-columns:1fr 0 1fr}
.unit,.drop,.setpoint,.key,.choice{display:flex;align-items:center;justify-content:center;gap:7px}
.unit{grid-column:1;grid-row:1;justify-self:start;max-width:100%;padding:8px 12px;border-radius:11px;min-height:40px;font-weight:600}
.unit,.key[data-command=power]{color:var(--a);background:color-mix(in srgb,var(--a) 10%,#191a1c)}
.unit.iconOnly :is(.caption,.arrow){display:none}
header .unit.iconOnly{padding-inline:4px}
.unit .caption{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.arrow{width:15px;height:15px;color:#b1b5c3}
.setpoint{grid-area:1/2;gap:12px;min-width:0;font-weight:600;line-height:1.2;font-size:1.5em;font-variant-numeric:tabular-nums}
.setpoint strong{white-space:nowrap}
.key{border-radius:50%;width:40px;height:40px;background:#292b30;font-size:1.14em}
.key[data-command=power]{grid-area:1/3;justify-self:end}
.dropsBar{display:flex;gap:6px;padding:10px;flex-wrap:wrap}
.dropsBar,.body>header:not(:has(+.dropsBar)){border-radius:0 0 var(--radius,18px) var(--radius,18px)}
.drop{flex:1 1 80px;background:#292c2e;padding:9px 5px;text-align:left;border-radius:11px;min-height:54px}
.drop>ha-icon{color:#69d9fa}.drop small{display:block;font-size:.86em;color:#adb2c1;margin-bottom:2px}
dialog{background:#202124;color:inherit;width:min(264px,94vw);max-height:80dvh;padding:7px;border-radius:14px;border:1px solid #ffffff30;box-shadow:0 10px 40px #0006;overscroll-behavior:contain}
dialog::backdrop{background:#03060a66}
.choice{justify-content:flex-start;gap:13px;width:100%;text-align:left;padding:10px;min-height:46px;border-radius:8px}
.choice:hover{background:#ffffff12}.choice[aria-pressed=true]{color:#56d4ff;background:#053042}
.sensors{display:flex;flex-wrap:wrap;gap:var(--gap,7px);align-items:stretch;color:#f1f2f6;--ink:#ffaf50;--wet:#93d6ff;font-size:var(--size,14px);font-variant-numeric:tabular-nums;margin-top:8px}
.tile{flex:1 1 88px;min-width:0;border-radius:var(--radius,16px);padding:13px 5px;background:var(--tile,#1e2024);border:1px solid #ffffff0f;color:inherit;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:5px;line-height:1.25;overflow-wrap:anywhere;position:relative;isolation:isolate;overflow:hidden}
.tile:hover{border-color:var(--tone);filter:brightness(1.1)}.tile>*{max-width:100%}.pic{display:grid;place-items:center;flex-shrink:0;color:var(--tone)}.pic svg{display:block;width:35px;height:35px}.name{font-weight:570}.hot{font-size:1.46em;font-weight:660;letter-spacing:-.045em;color:var(--ink)}.hot sup{font-size:.64em;vertical-align:.35em;font-weight:550;letter-spacing:0;margin-left:1px}.wet{font-size:.96em;display:inline-flex;align-items:center;justify-content:center;gap:3px;color:var(--wet)}.wet svg{width:12px;height:15px;flex-shrink:0}.track{height:5px;background:#ffffff16;border-radius:6px;position:relative;overflow:hidden;width:80%}.track i{display:block;background:var(--wet);width:var(--rh);height:100%;border-radius:8px}.art{filter:drop-shadow(0 3px 3px #0005)}
.s1 .pic svg{width:var(--icon,46px);height:var(--icon,42px)}.s1 .hot{margin-top:4px}.s1 .wet{color:#c3ccd7}.s1 .wet svg{color:#7ed4ff}.s1 .tile{background:linear-gradient(170deg,color-mix(in srgb,var(--tone) 9%,#1d2025),#1d1e21 60%)}
.s2{--ink:white}.s2 .tile{background:#1b2027;gap:7px}.s2 .meter{display:grid;place-items:center;border-radius:50%;width:81px;max-width:94%;aspect-ratio:1;background:radial-gradient(closest-side,#19212a 86%,transparent 89%),conic-gradient(#63cef7 var(--rh),#303d4b 0)}.s2 .meter .hot{font-size:1.21em}.s2 .name,.s6 .name{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:5px;text-align:center}.s2 .pic svg,.s6 .pic svg{width:var(--icon,20px);height:var(--icon,20px)}.s2 .wet{font-weight:600}
.s3{--ink:#f7f3e8;--wet:#a5c9d5}.s3 .tile{background:linear-gradient(125deg,#2c2b28,#191a1a 72%);border:1px solid #af90614f;border-radius:12px;gap:7px}.s3 .pic{width:46px;height:46px;border-radius:50%;box-shadow:inset 0 0 0 1px #ffe2ae35,0 2px 6px #0005;background:radial-gradient(ellipse at 30% 0%,#665138,#24211e 75%)}.s3 .name{color:#ebc58b;font-size:.95em}.s3 .wet{padding-top:6px;border-top:1px solid #b995613b;width:80%}
.s4{--ink:#fff;--wet:#cae7ff}.s4 .tile{background:linear-gradient(155deg,color-mix(in srgb,var(--heat) 30%,#22242b),#1a1e26 72%);border-color:color-mix(in srgb,var(--heat) 27%,transparent);align-items:flex-start;padding:15px 12px;gap:6px}.s4 .pic{color:var(--heat)}.s4 .pic svg{width:var(--icon,32px);height:var(--icon,32px)}.s4 .hot{font-size:1.61em}.s4 .wet{margin-top:4px}.s4 .track{width:100%;height:4px;--wet:#6bcfff}.s4 .name{font-size:.95em}
.s5{background:#1d2126;--ink:#ffbb74;--wet:#a3d8fb;padding:0 12px;gap:0;border-radius:16px}.s5 .tile,.s9 .tile{flex-basis:100%;display:grid;align-items:center;grid-template-columns:36px minmax(64px,1fr) 5em minmax(40px,1fr) 5em;text-align:left;gap:10px;background:none;border:0;border-radius:0;padding:9px 5px}.s5 .tile+.tile{border-top:1px solid #ffffff12}.s5 .hot,.s9 .hot{font-size:1.25em;text-align:right}.s5 .wet,.s9 .wet{justify-content:flex-end}.s5 .track{width:100%;--wet:#65cafa;height:6px}
.s6{--ink:#f6fafb;--wet:#82e7e4}.s6 .tile{background:#172128;gap:9px;padding-bottom:24px}.s6 .hot{font-size:1.65em}.s6 .wave{position:absolute;inset:auto 0 0;height:var(--rh);max-height:100%;z-index:-1;background:linear-gradient(180deg,#1d8da350,#17557055);clip-path:polygon(0 7%,12% 2%,23% 0,36% 2%,60% 9%,72% 10%,87% 7%,100% 1%,100% 100%,0 100%)}.s6 .wet{font-weight:600}.s6 .pic{color:#97d7db}
.s7{background:#202125;border-radius:16px;gap:0;padding:14px 0;--ink:#f5f6f7;--wet:#bac4ce}.s7 .tile{border:0;border-radius:0;padding:4px 5px;gap:7px;background:transparent}.s7 .tile+.tile{border-left:1px solid #ffffff15}.s7 .hot{font-size:1.6em}.s7 .pic svg{width:var(--icon,26px);height:var(--icon,26px)}.s7 .name{color:#d2d7df;font-size:.94em;font-weight:500}.s7 .wet svg{color:#71cfff}
.s8{--ink:#ffbc74;--wet:#8cd3fd}.s8 .tile{background:#1d2026;padding:10px 4px;gap:4px}.s8 .dial{width:100px;position:relative;display:grid;place-items:center}.s8 .dial>svg{width:100%;display:block}.s8 .hot{position:absolute;bottom:2%;font-size:1.22em}.s8 .wet{margin-top:5px}.s8 .pic svg{width:var(--icon,28px);height:var(--icon,28px)}
.s9{--ink:#eef3f6;--wet:#93d6ff;gap:5px}.s9 .tile{background:#1c2026;border-radius:12px;padding:9px 13px;grid-template-columns:42px minmax(70px,1fr) minmax(40px,1.4fr) 5em 5.3em}.s9 .hot{color:var(--heat)}.s9 .track{height:7px;--wet:var(--heat);--rh:var(--pct);width:100%}.s9 .wet{padding:7px 6px;background:#74c6ff12;border-radius:9px;justify-content:center}.s9 .pic svg{height:32px;width:32px}
.s10{--ink:white;--wet:#c0e1ff}.s10 .tile{background:linear-gradient(155deg,color-mix(in srgb,var(--tone) 25%,#20242b),#1d2025 76%);border:1px solid color-mix(in srgb,var(--tone) 24%,transparent);padding:11px 6px;gap:7px}.s10 .pic{border-radius:14px;background:#ffffff0b;box-shadow:inset 0 1px 1px #ffffff26;display:grid;place-items:center;height:50px;width:50px}.s10 .pic svg{height:39px;width:39px}.s10 .wet{border-radius:99px;background:#11172088;font-size:.88em;padding:5px 9px}.s10 .hot{font-size:1.57em}
@container(max-width:530px){.sensors{font-size:13px;gap:5px}.tile{flex-basis:77px}.s4 .tile{padding-inline:7px}.s4 .hot{font-size:1.48em}.s5,.s7{gap:0}.s7 .tile{flex-basis:68px}.s2 .name,.s6 .name{flex-direction:column}.s2 .meter .hot{font-size:1.14em}.s5 .tile,.s9 .tile{gap:5px}.s9 .tile{padding-inline:6px}}
@container(max-width:410px){.tile{flex-basis:95px}.s7 .tile{flex-basis:95px;margin-block:6px}.s5 .tile,.s9 .tile{grid-template-columns:32px minmax(0,1fr) 5em 5.1em}.s5 .track,.s9 .track{grid-row:2;grid-column:2/-1;height:3px}.s9 .pic,.s5 .pic{grid-row:1/3}.s9 .wet{padding:4px 0}}
.setpoint .key{width:50px;height:50px;font:500 29px/1 Arial,sans-serif;background:#303238;box-shadow:inset 0 1px 0 #ffffff17}
.setpoint{gap:14px}.setpoint strong{font-size:24px}
@container(max-width:420px){.setpoint{gap:7px}.unit .caption{display:none}.unit{padding:8px}.setpoint strong{font-size:20px}}
@container(max-width:310px){.setpoint{gap:3px}.setpoint strong{font-size:15px}.unit,.key[data-command=power]{width:30px;padding:3px}}
.sensors:empty{display:none}
.sensors .room{user-select:none;-webkit-touch-callout:none;cursor:pointer}
.sensors .pic{padding:0;background:transparent}
.sensors .pic :is(ha-icon,img){width:var(--icon,23px);height:var(--icon,23px);--mdc-icon-size:var(--icon,23px)}
.sensors .wet svg{flex-shrink:0}
.sensors .wave{pointer-events:none}
.sensors .tile .hot{color:var(--tc,var(--ink))}
.sensors.s9 .tile .hot{color:var(--tc,var(--heat))}
.sensors .tile .wet{color:var(--hc,var(--wet))}
.sensors .tile .pic{color:var(--ic,var(--tone))}
.sensors.s6 .tile .pic{color:var(--ic,#97d7db)}
.sensors.s5 .hot,.sensors.s9 .hot{grid-column:4;grid-row:1}
.sensors.s5 .hot{grid-column:3}
.sensors.s5 .wet,.sensors.s9 .wet{grid-column:5;grid-row:1}
.sensors.s5 .track{grid-column:4;grid-row:1}
.sensors.s9 .track{grid-column:3;grid-row:1}
@container(max-width:410px){
 .sensors:is(.s5,.s9) .hot{grid-column:3}
 .sensors:is(.s5,.s9) .wet{grid-column:4}
 .sensors:is(.s5,.s9) .track{grid-column:2/-1;grid-row:2}
}
.error{color:#ff998b;text-align:center}
@container(max-width:480px){.drop{flex-direction:column;gap:3px;text-align:center;font-size:.93em}.drop .arrow,.unit .arrow{display:none}.setpoint{gap:6px;font-size:1.25em}header{padding:9px 7px}.unit{padding:7px;gap:4px}}
@container(max-width:365px){.unit .caption{display:none}.key{width:34px;height:34px}.setpoint{font-size:1.12em}.dropsBar{padding:6px;gap:4px}}
@media(prefers-reduced-motion:reduce){.stage:not([data-motion=always]) *{animation:none!important;transition:none!important}.stage:not([data-motion=always]) .particle{display:none}}
.stage[data-motion=still] *{animation:none!important;transition:none!important}
.stage[data-motion=still] .particle,.drops[style*="none"] .particle{display:none;animation:none!important}
.active .vaneFlow{animation:vaneFlow var(--speed) ease-out infinite}
@keyframes vaneFlow{0%{opacity:0;transform:translateY(-4px)}35%{opacity:.65}100%{opacity:0;transform:translateY(25px)}}
.flap{transform-origin:300px 140px;transform:scaleY(.21);transition:transform .65s ease}.blade{transform-box:fill-box;transform-origin:center;transform:skewX(var(--tilt));transition:transform .5s}.active .flap{transform:scaleY(var(--angle))}.active.swing .flap{animation:swing 4.8s ease-in-out infinite alternate}.active.side .blade{animation:side 3.2s ease-in-out infinite alternate}.active .rotor{animation:spin var(--speed) linear infinite;transform-box:fill-box;transform-origin:center}.flow,.rotor,.glow,.beam,.stage .meter,.rings{opacity:0;transition:opacity .5s}.active .flow,.active .glow,.active .beam,.active .meter,.active .rings{opacity:1}.active .rotor{opacity:.6}.active .jet{animation:jet var(--speed) linear infinite;stroke-dasharray:16 32}.active .particle{animation:fall calc(var(--speed)*1.7) ease-out infinite both}.active .glow{animation:glow 2.8s ease-in-out infinite alternate}.beam{transform-origin:300px 142px}.active .beam{animation:sweep calc(var(--speed)*3) ease-in-out infinite alternate}.active .pulse{animation:pulse calc(var(--speed)*2.1) ease-out infinite both;transform-origin:300px 135px}.paused *{animation-play-state:paused!important}.off .flap{transform:scaleY(1.05);transform-origin:300px 126px}.active .strip{animation:scan calc(var(--speed)*2.8) linear infinite;stroke-dasharray:55 365}
@keyframes swing{from{transform:scaleY(.16)}to{transform:scaleY(.95)}}@keyframes side{from{transform:skewX(-35deg)}to{transform:skewX(35deg)}}@keyframes spin{to{transform:rotate(360deg)}}@keyframes jet{to{stroke-dashoffset:-96}}@keyframes fall{0%{opacity:0;transform:translate(0,0)}20%{opacity:.9}100%{opacity:0;transform:translate(var(--dx),57px)}}@keyframes glow{from{opacity:.22}to{opacity:.95}}@keyframes sweep{from{transform:skewX(-16deg)}to{transform:skewX(16deg)}}@keyframes pulse{from{opacity:.8;transform:scale(.6,.12)}to{opacity:0;transform:scale(1.15,1.3)}}@keyframes scan{to{stroke-dashoffset:-420}}
.compact{--surface:#202226;--base:#141619;--detail:#292c31;--light:#75e0fa;--pump:25cqw;display:grid;grid-template-columns:100%;grid-template-areas:'pump' 'control' 'menu' 'error' 'rooms';background:var(--base);border-radius:16px;overflow:hidden}
.compact .body{display:contents}
.compact .photo{grid-area:pump;width:100%}
.compact .photo img{height:var(--pump);margin:auto}
.compact:is(.c5,.c8):not(:has(.dropsBar)){grid-template-columns:100%;grid-template-areas:'pump' 'control' 'error' 'rooms'}
.compact:is(.c5,.c8):not(:has(.dropsBar)) .stage svg{height:var(--pump)}
.compact .stage{grid-area:pump;background:radial-gradient(ellipse,#ffffff10,transparent 73%),var(--surface);border-radius:0}
.compact .stage svg{height:var(--pump);margin:auto}
.compact header{grid-area:control;padding:5px 10px;background:var(--base)}
.compact .dropsBar{grid-area:menu;background:var(--surface);padding:5px;gap:4px;border-radius:0}
.compact .drop{padding:3px;min-height:42px;background:var(--detail);font-size:13px;gap:6px;flex-direction:row}
.compact .drop ha-icon{color:var(--light);width:var(--icon,19px);height:var(--icon,19px);--mdc-icon-size:var(--icon,19px)}
.compact .drop small{margin:0}
.compact .error{grid-area:error}
.compact .sensors{grid-area:rooms;margin:0;padding:6px;gap:5px;font-size:13px;background:var(--base);border-radius:0}
.compact .tile{padding:9px 3px;gap:4px;border-radius:11px;flex-basis:85px;text-align:center;justify-content:center;align-items:center}
.compact .pic,.compact .pic svg{width:20px;height:20px}
.compact .hot{font-size:20px}
.compact .name{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:4px}
.compact .wet{font-size:13px}
.compact .unit{padding:6px 9px}
.glass .s6{--wet:var(--glint)}
.glass .tile{padding-block:12px;border-radius:15px;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--glint) 23%,transparent),inset 0 -3px 4px #04182744}
.glass .pic{color:var(--glint)}
.glass :is(.name,.hot,.wet){text-shadow:0 1px 3px #041422,0 0 9px #041422}
.lake{pointer-events:none}
.c12{--glass-bg:#161d35;--water:#398587;--deep:#493381;--glint:#a5ffe9;--tide:6s;--sky:#151f37}
.c13{--glass-bg:#111831;--water:#187987;--deep:#493188;--glint:#8bffe3;--tide:3.3s;--sky:#295968}
.c14{--glass-bg:#261815;--water:#af6323;--deep:#552314;--glint:#ffde96;--tide:3.8s;--sky:#653a20}
.c15{--glass-bg:#142135;--water:#287984;--deep:#a26136;--glint:#ffdfad;--tide:4.2s;--sky:#22485b}
.c16{--glass-bg:#1c1636;--water:#764997;--deep:#372679;--glint:#efc6ff;--tide:3.1s;--sky:#553061}
.c17{--glass-bg:#2a1524;--water:#c37439;--deep:#462249;--glint:#ffcf96;--tide:3.6s;--sky:#6b2c33}
.c18{--glass-bg:#0b2427;--water:#19876f;--deep:#064955;--glint:#c1ffce;--tide:3.3s;--sky:#27584c}
.c19{--glass-bg:#302022;--water:#ac602a;--deep:#51251a;--glint:#ffda93;--tide:4.2s;--sky:#533820}
.c20{--glass-bg:#111533;--water:#32609e;--deep:#2b114d;--glint:#9fefff;--tide:2.9s;--sky:#392c77}
.c21{--glass-bg:#112126;--water:#976134;--deep:#0c505a;--glint:#ffda99;--tide:3.5s;--sky:#69482b}
.c22{--glass-bg:#182234;--water:#618998;--deep:#655080;--glint:#e0fffc;--tide:3.9s;--sky:#3c5264}
.lake{position:absolute;inset:calc(100% - var(--rh)) 0 0;background:linear-gradient(var(--water),var(--deep));z-index:-2}
.rim{position:absolute;bottom:calc(100% - 1px);width:150%;left:-25%;height:16px;overflow:visible}
.lake:after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,#ffffff12,transparent 7%,transparent 93%,#ffffff18)}
@keyframes tide{from{transform:translateX(-13%)}to{transform:translateX(13%)}}
.lake .rim{animation:tide var(--tide) ease-in-out infinite alternate;animation-delay:var(--delay)}
.glass .tile{background:radial-gradient(ellipse at 42% -50%,var(--sky),transparent 74%),var(--glass-bg)}
.c12 .tile{background:linear-gradient(145deg,#ffffff0c,transparent 55%),var(--glass-bg)}
@keyframes rise{from{transform:translate(-12%,1px) scaleY(.85)}to{transform:translate(12%,-2px) scaleY(1.25)}}
@keyframes drift{from{transform:translate(11%,0) skewX(9deg)}to{transform:translate(-11%,0) skewX(-10deg)}}
@keyframes sparkle{0%{transform:translate(0,20%);opacity:0}25%,75%{opacity:1}100%{transform:translate(3%,-85%);opacity:0}}
@keyframes shell{from{transform:translate(-3%,7%) rotate(-5deg)}to{transform:translate(4%,-9%) rotate(5deg)}}
.lake .crest{animation:rise var(--tide) ease-in-out infinite alternate;animation-delay:var(--delay);transform-origin:center bottom}
.lake .back{animation:tide calc(var(--tide)*1.32) ease-in-out infinite alternate-reverse;animation-delay:var(--delay);bottom:calc(100% + 1px);opacity:.66}
.glow{position:absolute;inset:0;overflow:hidden;border-radius:inherit}
.glow:before{content:'';position:absolute;inset:0 -35%;animation:drift calc(var(--tide)*1.24) ease-in-out var(--delay) infinite alternate;background:linear-gradient(108deg,transparent 19%,#54f8d82b 25%,#38ffd682 32%,transparent 42%,#c9acff77 64%,#60dfff3d 72%,transparent 85%)}
.c13 .glow:before{background:repeating-linear-gradient(110deg,transparent 0 6%,#6bfadc2b 8%,#39ffd67a 10%,#a7f4ff25 11%,transparent 19%),linear-gradient(110deg,#3b0fd145,transparent,#60ffc755,transparent)}
.c14 .tile{border-radius:20px}.c14 .glow:before{background:linear-gradient(118deg,transparent 23%,#ffd76c24 29%,#ffe4a484 33%,#f89d3040 40%,transparent 42% 54%,#fff5b845 60%,transparent 66%)}
.c14 .lake:after,.c19 .lake:after{background:linear-gradient(90deg,#ffdc8880,transparent 5%,transparent 92%,#ffb85a66),radial-gradient(ellipse at bottom,#ff8e1e55,transparent 68%)}
.c15 .lake{background:linear-gradient(var(--water),#4b5489 47%,#bd6841)}.c15 .glow:before{background:linear-gradient(115deg,transparent 20%,#2dffe2aa 34%,transparent 52%,#ffa548aa 69%,transparent 80%)}
.c16 .tile{border-radius:10px}.c16 .glow:before{background:repeating-radial-gradient(ellipse at 55% -98%,transparent 0 7px,#f6dcff3b 8px,transparent 10px 15px),linear-gradient(60deg,#f356b955,transparent,#55e2ff55)}
.c17 .lake{background:linear-gradient(var(--water),#a54544 48%,var(--deep))}.c17 .glow:before{background:radial-gradient(ellipse at 50% 0%,#ffcd598c,transparent 52%),repeating-linear-gradient(0deg,#fecb7122 0 1px,transparent 1px 6px)}
.c18 .tile{border-radius:22px}.c18 .glow:before{background:repeating-linear-gradient(72deg,transparent 0 8%,#cdfff233 12%,transparent 13% 17%),linear-gradient(105deg,transparent,#57ff9170,transparent,#c8ff6a66,transparent)}
.c19 .tile{background:radial-gradient(ellipse at 32% -30%,#79442b,transparent 64%),#1d171a}.c19 .glow:before{background:linear-gradient(125deg,#d9973170 30%,transparent 30% 43%,#ffd39155 43% 55%,transparent 55%),linear-gradient(37deg,transparent 40%,#924315a6 40% 62%,transparent 62%)}
.c20 .lake{background:linear-gradient(var(--water),#283799 56%,#2b114d)}.c20 .glow:before{background:linear-gradient(100deg,transparent 20%,#00ffda95 28%,transparent 38%,#ff59dc6b 63%,#5f6fff70 77%,transparent)}
.c21 .tile{background:linear-gradient(145deg,#3a2325,#122328 70%)}.c21 .glow:before{background:linear-gradient(123deg,transparent 14%,#ffab3caa 33%,transparent 44% 48%,#30ffe576 60%,transparent 79%)}
.c22 .tile{border-radius:20px;background:linear-gradient(135deg,#60486858,transparent 55%,#7efcff33),#1a2636}
.c22 .glow:before{background:linear-gradient(115deg,transparent 20%,#b4ffff99 34%,#fbe6ff9e 42%,#ffa2df70 52%,#ffe6b571 61%,#87fcef88 68%,transparent 80%)}
.pearl,.stars{position:absolute;inset:0;width:100%;height:100%;animation:shell 3.8s ease-in-out var(--delay) infinite alternate}
.stars{animation:sparkle 5s linear var(--delay) infinite}
.glass:not(.inView) .lake *,.glass:not(.inView) .glow:before,
.glass[data-motion=still] .lake *,.glass[data-motion=still] .glow:before{animation-play-state:paused}
@media(prefers-reduced-motion:reduce){
 .glass:not([data-motion=always]) .lake *,.glass:not([data-motion=always]) .glow:before{animation-play-state:paused}
}
.c1 .tile,.c11 .tile{padding-block:12px}
.c11 .s6{--wet:#96eee6}
.c11 .tile{background:#172329;box-shadow:inset 0 0 0 1px #c7ffff1f;border-radius:14px}
.c11 .pic{color:#96eee6}
.c11 :is(.name,.hot,.wet){text-shadow:0 1px 3px #001018,0 0 7px #031426bb}
.c11 .water{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:-1}
.c2{--base:#111b20;--surface:#19272e;--detail:#203640;--light:#79e6d6;--pump:23cqw;grid-template-areas:'pump' 'menu' 'control' 'error' 'rooms'}
.c2 .drop,.c7 .drop{background:none;border-radius:0}
.c2 .drop+.drop,.c7 .drop+.drop{border-left:1px solid #ffffff20}
.c2 .meter{width:54px}.c2 .meter .hot{font-size:15px}
.c3{--pump:24cqw;--base:#1a1816;--surface:#292421;--detail:#332e28;--light:#edc588}
.c3 .tile{border:1px solid #e6bc8033}
.c3 .pic{width:25px;height:25px}
.c3 .key,.c3 .unit{border:1px solid #eac28648;background:#352d24;color:#ffdc9c}
.c4{--base:#13161e;--surface:#1d212c;--detail:#2b303d;--pump:26cqw}
.c4 .tile{align-items:flex-start;padding:9px 7px;border-top:2px solid var(--heat)}
.c4 .track{width:100%;height:3px}
.c4 .pic{color:var(--heat)}
.c5{--base:#101c20;--surface:#1b2c31;--light:#78edd9;--detail:#20383c}
.c5 .tile{background:transparent;border:0;border-radius:0;gap:6px}
.c5 .tile+.tile{border-left:1px solid #ffffff24}
.c5 .hot{order:-1;color:#fff}.c5 .track{height:4px;--wet:#7eeed8}
.c5 .wet{color:#7eeed8}
.c6{--surface:#202430;--detail:#303446;--light:#cab9ff;--base:#151720;--pump:25cqw}
.c6 .dial{width:78px}.c6 .dial .hot{font-size:16px}
.c6 .wet{margin:0}
.c7{--base:#141619;--surface:#222529;--light:#e9dfd0;--pump:27cqw}
.c7 .tile{background:transparent;padding-block:10px;border:none;border-radius:0}
.c7 .tile+.tile{border-left:1px solid #ffffff20}
.c7 .hot{color:#ffbd70}
.c7 .pic{display:none}.c7 .name{font-size:14px}
.c8{--base:#101b30;--surface:#19263c;--detail:#283853;--light:#9cbaff;--pump:24cqw}
.c8 .tile{border-radius:18px;padding-block:11px}
.c8 .name{order:2}.c8 .wet{order:1;color:#cee4ff}
.c8 .pic{border-radius:5px}
.c9{--base:#181c1d;--surface:#24292c;--detail:#2f363a;--light:#a4deb6;--pump:24cqw;grid-template-areas:'pump' 'rooms' 'control' 'menu' 'error'}
.c9 .tile{background:var(--surface);padding-block:10px}
.c9 .hot{color:var(--heat)}
.c9 .track{background:linear-gradient(90deg,#65caff,#83ebc7,#ffc060,#ff8a7b);height:3px}
.c9 .track i{display:block;position:absolute;left:var(--pct);width:5px;height:9px;background:white;top:-3px}
.c9 .track{overflow:visible}
.c10{--base:#14161f;--surface:#222433;--light:#b8c2ff;--detail:#303245;--pump:26cqw}
.c10 .tile{background:linear-gradient(180deg,color-mix(in srgb,var(--tone) 15%,#171923),#1b1d27);border-radius:8px}
.c10 .wet{background:#ffffff0b;border-radius:20px;padding:3px 7px}
.c10 .name{color:var(--tone)}
@container(min-width:480px){
 :is(.c5,.c8){grid-template-columns:64% 36%;grid-template-areas:'pump menu' 'control control' 'error error' 'rooms rooms';--pump:28cqw}
 :is(.c5,.c8) .dropsBar{flex-direction:column;padding:7px}
 :is(.c5,.c8) .drop{flex:1 1 36px;justify-content:space-between;padding-inline:12px;min-height:40px}
 :is(.c5,.c8) .stage{display:grid;align-items:center}
 :is(.c5,.c8) .stage svg{height:auto}
 :is(.c5,.c8) .tile{padding-block:14px}
 .c8{grid-template-columns:36% 64%;grid-template-areas:'menu pump' 'control control' 'error error' 'rooms rooms'}
}
@container(max-width:480px){
 .compact .drop{gap:4px;font-size:12px}
 .compact .tile{flex-basis:96px}
 .compact .unit{padding:6px}
 .compact .drop small{font-size:10px}
 .compact .sensors{gap:4px}
 .compact .tile{padding-block:7px}
}
@container(max-width:350px){.compact .drop ha-icon{display:none}.compact .tile{flex-basis:80px}}
.compact .name{flex-direction:row}
.compact .tile{justify-content:center}
.c2 .tile,.c6 .tile{padding-block:5px}
.c2 .meter{width:53px}
.c6{--pump:24cqw}
@container(min-width:480px){
 :is(.c5,.c8) .drop{min-height:45px}
 :is(.c5,.c8) .tile{padding-block:17px}
}
@container(min-width:411px) and (max-width:530px){
 .compact .tile{flex-basis:75px}
 .compact .name{font-size:12px;gap:3px}
 .compact .pic,.compact .pic svg{width:16px;height:16px}
 .compact .hot{font-size:18px}
 .compact .tile{padding-inline:1px}
}
@container(max-width:410px){
 .compact .tile{padding-block:10px}
 .c2 .tile,.c6 .tile{padding-block:5px}
 .compact .name{font-size:12px}
 .compact .pic,.compact .pic svg{width:16px;height:16px}
 .compact .meter{width:47px}
 .compact .meter .hot{font-size:14px}
}
@container(max-width:480px){
 .compact .stage svg{height:31cqw}
 .compact header{padding-block:7px}
}
@container(min-width:481px) and (max-width:530px){
 .compact:not(.c5,.c8) .stage svg{height:27cqw}
 .compact .tile{padding-block:11px}
 :is(.c5,.c8) .tile{padding-block:20px}
 .c2 .tile,.c6 .tile{padding-block:5px}
}
@container(min-width:660px){
 .compact .stage svg{height:23cqw}
 :is(.c5,.c8) .stage svg{height:auto}
 :is(.c5,.c8) .drop{min-height:54px}
}

`;
const sizeGroups={
 room:['Rumfelter','Room tiles',58,170,68,240],
 drop:['Alle dropdowns','All dropdowns',36,100,78,300],
 fan_mode:['Blæser','Fan',36,100,78,300],
 swing_mode:['Sving','Swing',36,100,78,300],
 swing_horizontal_mode:['Vandret sving','Horizontal swing',36,100,78,300],
 preset_mode:['Program','Preset',36,100,78,300],
 steps:['Plus og minus','Plus and minus',34,78,34,78],
 mode:['Driftsknap','Mode button',34,80,40,170],
 power:['Tænd/sluk','Power',34,78,34,78],
 stage:['Varmepumpe','Heat pump',65,320,140,800]
};
const selectorFor=k=>k==='steps'?'.setpoint .key':parts[k][2];
function resizeParts(root,c){
 const sizes=c.sizes||{};
 if(!root.host.isConnected||!root.host.offsetWidth)return;
 const point=root.querySelector('.setpoint');
 const fit=point&&(sizes.steps||sizes.symbol||c.design?.target?.['font-size']);
 if(fit){
   point.style.zoom='1';
   root.querySelector('.unit')?.classList.remove('iconOnly');
 }
 const header=root.querySelector('header');
 for(const k of Object.keys(sizeGroups)){
   const size=sizes[k];
   if(!size)continue;
   const nodes=[...root.querySelectorAll(selectorFor(k))].filter(el=>el.getClientRects().length);
   if(!nodes.length)continue;
   const [,,lo,,left]=sizeGroups[k];
   const w=Math.min(1600,Math.max(1,Number(size.width)||left));
   const h=Math.min(1600,Math.max(1,Number(size.height)||lo));
   if(k==='stage'){
     for(const el of nodes)Object.assign(el.style,{height:h+'px',width:w+'px',maxWidth:'100%',marginInline:'auto',objectFit:'contain'});
     continue;
   }
   const first=nodes[0],parent=first.parentElement;
   const side=getComputedStyle(parent).flexDirection==='column'&&first.matches('.drop');
   if(k==='steps'){
     Object.assign(parent.style,{gap:'clamp(5px,2cqw,14px)'});
     header.style.height='auto';
   }
   if(k==='mode'||k==='power')header.style.height='auto';
   if(first.matches('.room,.drop')){
     Object.assign(parent.style,{justifyContent:'center',height:'auto'});
   }
   const dim=getComputedStyle(parent);
   const space=parent.clientWidth-parseFloat(dim.paddingLeft)-parseFloat(dim.paddingRight);
   const boxes=nodes.map(el=>{
     const style=el.style;
     style.zoom='1';
     let width=Math.min(w,space);
     if(!side&&el.matches('.room,.drop')){
       const count=parent.children.length;
       const even=(space-(parseFloat(dim.columnGap)||0)*(count-1))/count;
       if(width>even&&width-even<=.55)width=even-.05;
     }
     if(k==='steps')width=w;
     if(k==='mode'||k==='power')width=Math.min(w,Math.max(30,(header.clientWidth-(header.querySelector('.setpoint')?.offsetWidth||0))/2-16));
     Object.assign(style,{minHeight:'0',minWidth:'0',height:h+'px',width:width+'px',maxWidth:'100%'});
     if(el.matches('.room,.drop'))style.flex=side?'0 0 auto':'0 1 auto';
     if(side)style.alignSelf='center';
     return {el,width};
   });
   if(k==='mode')first.querySelector('.caption').style.flexShrink='0';
   const base=k==='steps'?50:k==='mode'||k==='power'?40:k==='room'?90:46;
   let zoom=Math.min(1.65,h/base);
   // All siblings share the scale of the longest reading. Zoom participates in
   // layout, while the box retains its requested physical dimensions.
   for(let pass=0;pass<6;pass++){
     for(const {el,width} of boxes){
       Object.assign(el.style,{zoom:String(zoom),width:width/zoom+'px',height:h/zoom+'px'});
     }
     let ratio=1;
     for(const {el} of boxes){
       const box=el.getBoundingClientRect();
       const visible=[...el.children].filter(x=>getComputedStyle(x).position!=='absolute'&&x.getClientRects().length);
       let needX=0,needY=0;
       for(const child of visible){
         const r=child.getBoundingClientRect();
         needX=Math.max(needX,box.left-r.left,r.right-box.right);
         needY=Math.max(needY,box.top-r.top,r.bottom-box.bottom);
       }
       ratio=Math.min(ratio,el.clientHeight/Math.max(1,el.scrollHeight),el.clientWidth/Math.max(1,el.scrollWidth),
         box.height/(box.height+2*needY),box.width/(box.width+2*needX));
     }
     if(ratio>=.995||zoom<=.35)break;
     zoom=Math.max(.35,zoom*ratio*.95);
   }
 }
 if(fit){
   // Measure the uncompressed group first so a wider dashboard restores the requested sizes.
   point.style.width='max-content';
   const symbol=Number(sizes.symbol);
   for(const key of point.querySelectorAll('.key')){
     key.style.flexShrink='0';
     if(symbol>0){
       const zoom=Number(key.style.zoom)||1;
       key.style.fontSize=Math.min(symbol/zoom,key.clientHeight,key.clientWidth)+'px';
     }
   }
   const css=getComputedStyle(header);
   const inner=header.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight);
   const reserve=header.querySelector('.unit,[data-command=power]')?(inner<300?34:44):0;
   const available=inner-2*(reserve+parseFloat(css.columnGap));
   const width=point.getBoundingClientRect().width;
   if(width>available&&available>0)point.style.zoom=String(available/width);
   const caption=header.querySelector('.unit .caption');
   if(caption&&(!caption.clientWidth||caption.scrollWidth>caption.clientWidth)){
     caption.parentElement.classList.add('iconOnly');
   }
 }
}

class ClimatePulse extends HTMLElement{
  constructor(){
    super();this.attachShadow({mode:'open'});
    const root=this.shadowRoot;
    const emit=(type,detail)=>this.dispatchEvent(new CustomEvent(type,{detail,bubbles:true,composed:true}));
    const open=entityId=>{if(entityId)emit('hass-more-info',{entityId})};
    let start,held=false;
    const cancel=()=>{clearTimeout(this.timer);start=null};
    root.addEventListener('pointerdown',e=>{
      cancel();held=false;
      const room=e.target.closest('.room');
      if(!room||!e.isPrimary||e.button!==0)return;
      const id=room.querySelector('.hum')?.dataset.id;
      if(!id)return;
      start=[e.clientX,e.clientY];
      this.timer=setTimeout(()=>{
        if(!room.isConnected)return;
        held=true;emit('haptic','heavy');open(id);
      },550);
    });
    root.addEventListener('pointermove',e=>{
      if(start&&Math.hypot(e.clientX-start[0],e.clientY-start[1])>10)cancel();
    });
    for(const kind of ['pointerup','pointercancel','pointerleave'])root.addEventListener(kind,cancel);
    root.addEventListener('contextmenu',e=>{if(e.target.closest('.room'))e.preventDefault()});
    root.addEventListener('click',e=>{
      if(held&&e.detail){held=false;return}
      const room=e.target.closest('.room');
      const menu=e.target.closest('[data-menu]');
      if(menu){this.showMenu(menu);return}
      const dialog=root.querySelector('dialog');
      if(dialog?.open)dialog.close();
      const control=e.target.closest('[data-command]');
      if(control){this.send(control);return}
      open(e.target.closest('button')?.dataset.id||room?.querySelector('button')?.dataset.id);
    });
  }
  showMenu(trigger){
    const k=trigger.dataset.menu,menu=this.menus[k];
    if(!menu||trigger.disabled)return;
    const dlg=this.shadowRoot.querySelector('dialog');
    dlg.setAttribute('aria-label',menu.label);
    dlg.dataset.part='menu';
    const offset=menu.items[0]?.toLowerCase()==='auto'?1:0;
    dlg.innerHTML=menu.items.map((v,i)=>{
      const label=k==='hvac_mode'?modes[v][this.da?0:1]:optionText(v,k);
      return command(k,v,itemIcon(k,v,i-offset)+escapeHTML(label),menu.selected===v).replace('class="key"','class="choice"');
    }).join('');
    applyDesign(this.shadowRoot,this.c);
    dlg.showModal();
    const r=trigger.getBoundingClientRect();
    const x=Math.max(6,Math.min(innerWidth-dlg.offsetWidth-6,r.x));
    const y=Math.max(6,Math.min(innerHeight-dlg.offsetHeight-6,r.bottom+dlg.offsetHeight+6<innerHeight?r.bottom+4:r.top-dlg.offsetHeight-4));
    Object.assign(dlg.style,{margin:'0',left:x+'px',top:y+'px'});
    dlg.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
  }
  async send(button){
    if(button.disabled||this.busy)return;
    const {command:key,value}=button.dataset,entity_id=this.c.entity;
    const p=this.h.states[entity_id],a=p?.attributes||{};
    if(!Object.hasOwn(modes,p?.state))return;
    let service='set_'+key,data={entity_id};
    if(key==='step'){
      const step=Number(a.target_temp_step)>0?Number(a.target_temp_step):1;
      if(!Number.isFinite(a.temperature))return;
      service='set_temperature';
      data.temperature=Number(Math.max(a.min_temp??-Infinity,Math.min(a.max_temp??Infinity,a.temperature+Number(value)*step)).toFixed(3));
    }else if(key==='power'){
      if(p.state!=='off'&&choices(a,'hvac_mode').includes('off')){
        service='set_hvac_mode';data.hvac_mode='off';
      }else service=p.state==='off'?'turn_on':'turn_off';
    }else{
      if(!choices(a,key).includes(value))return;
      data[key]=value;
    }
    this.busy=true;
    const message=this.shadowRoot.querySelector('.error');
    message.textContent='';
    try{await this.h.callService('climate',service,data)}
    catch(err){message.textContent=err?.message||'ClimatePulse: '+service}
    finally{this.busy=false}
  }
  connectedCallback(){
    currentCards.add(this);
    this.resize=new ResizeObserver(([entry])=>{
      const w=entry.contentRect.width;
      if(w!==this.lastWidth){this.lastWidth=w;if(this.c)resizeParts(this.shadowRoot,this.c)}
    });
    this.lastWidth=null;
    this.resize.observe(this);
    watchGlass(this);
    if(this.shadowRoot.querySelector(".c11"))startWater(this);
  }
  disconnectedCallback(){this.glassObserver?.disconnect();this.glassObserver=null;this.stopWater?.();currentCards.delete(this);this.resize?.disconnect();clearTimeout(this.timer)}
  static getConfigElement(){return document.createElement('climatepulse-editor')}
  static getStubConfig(h){return {entity:Object.keys(h.states).find(k=>k.startsWith('climate.'))||'',rooms:[]}}
  setConfig(config){this.c=config;this.draw()}
  set hass(h){this.h=h;this.draw()}
  getCardSize(){return Math.ceil((this.shadowRoot.firstElementChild?.nextElementSibling?.offsetHeight||160)/50)}
  draw(){
    if(!this.c||!this.h)return;
    const c=this.c,h=this.h.states,p=h[c.entity],mode=p?.state,da=(c.language||this.h.language||'en').startsWith('da');
    const lang=da?'da':'en',m=Object.hasOwn(modes,mode)?modes[mode]:['Utilgængelig','Unavailable','alert-circle-outline','#bbb'];
    const label=m[da?0:1];
    const btn=(id,cl,t)=>'<button type="button" class="'+cl+'" data-id="'+escapeHTML(id)+'">'+t+'</button>';
    const layout=layoutNumber(c);
    const d=layout>=12?6:layout?[0,6,2,3,4,1,8,7,10,1,1,6][layout]:designNumber(c);

    if(layout>=12){
      const unit=this.h.config?.unit_system?.temperature;
      const camera=h[c.camera_image];
      if(this.lastConfig!==c||this.glassClimate!==p||this.glassLang!==lang||
         this.glassCamera!==camera||this.glassUnit!==unit)this.glassData=null;
      this.glassClimate=p;this.glassLang=lang;this.glassCamera=camera;this.glassUnit=unit;
      if(refreshGlass(this,c,h,lang,layout))return;
    }else{
      this.glassData=this.glassClimate=this.glassCamera=null;
    }
    const tiles=rooms(c).map((r,i)=>tileMarkup(r,i,d,h,lang,btn,layout)).join('');
    const media=value=>{
      const raw=value?.media_content_id||value;
      if(typeof raw!=='string')return '';
      const upload=raw.match(/^media-source:\/\/image_upload\/([a-z0-9_-]+)$/i);
      if(upload)return '/api/image/serve/'+upload[1]+'/original';
      return /^\/(?!\/)[^\\\s]+$/.test(raw)?raw:'';
    };
    const camera=h[c.camera_image];
    const shot=camera&&!['unavailable','unknown'].includes(camera.state)?media(camera.attributes?.entity_picture):'';
    const override=c.icons?.[mode];
    const variant=Number(c.animation)||4;
    const photos=variant===6?[media(override),shot,media(c.image)]:[];
    const urls=[...new Set(photos.filter(Boolean))];
    const photo=urls.length?btn(c.entity,'photo','<img alt="">'):'';
    const {power,temp,rows,menus}=consoleView(c,p,da,p?.attributes?.temperature_unit||this.h.config?.unit_system?.temperature||'°C');
    this.menus=menus;this.da=da;
    const modeButton=visible(c,'mode')?'<button type="button" class="unit" aria-label="'+escapeHTML(label)+'" '+(menus.hvac_mode?'data-menu="hvac_mode" aria-haspopup="dialog"':'data-id="'+escapeHTML(c.entity)+'"')+'><span class="pump">'+icon((!urls.length&&!media(override)&&override)||'mdi:'+m[2])+'</span><span class="caption">'+label+'</span>'+(menus.hvac_mode?chevron:'')+'</button>':'';
    const content=photo+'<header>'+modeButton+temp+power+'</header>'+rows+'<div class="error" role="status"></div><div class="grid sensors s'+d+'">'+tiles+'</div>';
    const key=JSON.stringify(urls);
    const root=this.shadowRoot;
    if(!root.firstChild)root.innerHTML='<style>'+css+'</style><ha-card><div class="panel"><div class="stage"></div><div class="body"></div><dialog></dialog></div></ha-card>';
    const panel=root.querySelector('.panel'),stage=panel.querySelector('.stage');
    if(this.lastConfig!==c){
      panel.className=layout?'panel compact c'+layout:'panel';
      panel.dataset.motion=c.motion||'system';
      this.glassObserver?.disconnect();
      this.glassObserver=null;
      if(layout>=12){
        panel.classList.add('glass');
        watchGlass(this);
      }
    }
    stage.dataset.motion=c.motion||'system';
    stage.hidden=variant===6||!!photo;
    if(!stage.hidden&&this.variant!==variant){
      stage.innerHTML=machine([1,2,3,4,5].includes(variant)?variant:4);
      this.variant=variant;
    }
    if((!stage.hidden&&this.pumpState!==p)||this.motion!==c.motion||this.lastVariant!==variant||this.photoKey!==key){
      if(!stage.hidden)syncStage(stage,p,c.motion);
      this.motion=c.motion;
      this.pumpState=p;this.lastVariant=variant;
    }
    if(this.last===content&&this.old===c&&this.photoKey===key)return;
    this.photoKey=key;this.last=content;this.old=c;
    if(this.lastConfig!==c){
      panel.removeAttribute('style');
      stage.querySelector('svg')?.removeAttribute('style');
      root.querySelector('dialog').close();
      root.querySelector('dialog').removeAttribute('style');
      this.lastConfig=c;
    }
    const popup=root.querySelector("dialog");
    if(!Object.hasOwn(modes,mode))popup.close();
    if(!popup.open)popup.replaceChildren();
    panel.querySelector('.body').innerHTML=content;
    if(layout===11)startWater(this);else this.stopWater?.();
    const badge=panel.querySelector('.pump');
    if(badge&&!urls.length&&media(override)){
      const custom=document.createElement('img');custom.alt='';custom.src=media(override);
      custom.onload=()=>badge.replaceChildren(custom);
    }
    const img=panel.querySelector('.photo img');
    if(img){
      img.onerror=()=>{if(urls.length)img.src=urls.shift();else img.parentElement.remove()};
      img.src=urls.shift();
    }
    panel.style.setProperty('--accent',m[3]);
    const apply=(el,obj)=>{for(const key of ['bg','ink','tile','font','size','gap','pad','icon','radius','ic','tc','hc','ts','hs']){
      const value=obj?.style?.[key];
      if(value!=null&&!/[;{}]|url\s*\(/i.test(value))el.style.setProperty('--'+key,typeof value==='number'?value+'px':value);
    }};
    apply(panel,c);
    if(layout&&c.style?.bg){
      panel.style.setProperty('--base','var(--bg)');
      panel.style.setProperty('--surface','var(--bg)');
    }
    const grid=panel.querySelector('.grid');
    if(c.style?.gap!=null)grid.style.gap='var(--gap)';
    panel.querySelectorAll('.room').forEach((el,i)=>{
      const r=rooms(c)[i];
      apply(el,r);
      if(c.style?.ink)el.style.color=c.style.ink;
      if(c.style?.icon!=null||r.style?.icon!=null){
        for(const icon of el.querySelectorAll('.pic,.pic svg'))icon.style.width=icon.style.height='var(--icon)';
      }
      if(c.style?.tile)el.style.background='var(--tile)';
      if(c.style?.radius!=null||r.style?.radius!=null)el.style.borderRadius='var(--radius)';
      for(const [key,cl] of [['ts','.temp'],['hs','.hum']]){
        const v=el.querySelector(cl);
        if(v&&(r.style?.[key]!=null||c.style?.[key]!=null))v.style.fontSize='var(--'+key+')';
      }
    });
    applyDesign(root,c);
    panel.querySelectorAll('.room').forEach((el,i)=>{
      const style=rooms(c)[i].style;
      for(const [k,q] of [['tc','.temp'],['hc','.hum'],['ic','.pic svg,.pic ha-icon']]){
        if(style?.[k]&&CSS.supports('color',style[k]))el.querySelectorAll(q).forEach(n=>n.style.color=style[k]);
      }
    });
    resizeParts(root,c);
  }
}
function measured(el,prop){
  const css=getComputedStyle(el);
  const ic=el.querySelector('ha-icon,.pic svg,img,svg:not(.arrow)');
  if(prop==='--icon')return Math.round(ic?.getBoundingClientRect().width||parseFloat(css.getPropertyValue('--icon'))||22);
  if(prop==='icon-color')return getComputedStyle(ic||el).color;
  if(prop==='opacity')return Math.round(+css.opacity*100);
  if(prop==='font-family'||prop.endsWith('color'))return css.getPropertyValue(prop);
  if(prop==='width'||prop==='height')return Math.round(el.getBoundingClientRect()[prop]);
  return Math.round(parseFloat(css.getPropertyValue(prop.replace('inline','left').replace('block','top')))||0);
}

class ClimateEditor extends HTMLElement{
  constructor(){
    super();this.attachShadow({mode:'open'});
    this.shadowRoot.innerHTML='<style>'+editorCSS+'</style><section></section>';
    this.ui=this.shadowRoot.querySelector('section');
    this.ui.addEventListener('toggle',event=>{
      const active=event.target;
      if(!active.open||active.parentElement!==this.ui)return;
      for(const other of this.ui.children)if(other!==active&&other.open)other.open=false;
    },true);
  }
  connectedCallback(){
    this.observer=new ResizeObserver(()=>this.schedule());
    this.observer.observe(this);
    this.schedule();
  }
  disconnectedCallback(){
    this.observer?.disconnect();
    this.preview=null;
    cancelAnimationFrame(this.frame);
  }
  schedule(){
    cancelAnimationFrame(this.frame);
    this.frame=requestAnimationFrame(()=>{
      if(!this.isConnected)return;
      for(const f of this.ui.querySelectorAll('ha-form')){
        if(f.refreshValues&&!f.closest('details:not([open])')&&!f.matches(':focus-within'))f.refreshValues();
      }
    });
  }
  // Prefer the active preview. For hidden elements, measure a temporary card
  // with the same styles, without loading a camera or sending HA commands.
  measure(read){
    const signature=JSON.stringify(this.c);
    const live=[...currentCards].reverse().find(card=>card.offsetWidth&&card.c?.entity===this.c.entity&&
      JSON.stringify(card.c)===signature);
    if(live!==this.preview){
      if(this.preview)this.observer?.unobserve(this.preview);
      this.preview=live;
      if(live)this.observer?.observe(live);
    }
    let sample;
    const fallback=()=>{
      if(sample)return sample.shadowRoot;
      sample=document.createElement('climatepulse-card');
      sample.inert=true;
      sample.style.cssText='position:fixed;left:0;top:0;display:block;visibility:hidden;pointer-events:none;width:'+(live?.offsetWidth||this.clientWidth||480)+'px';
      const a={temperature:20,hvac_modes:['heat','off']};
      for(const [k] of optionGroups){a[k]='Auto';a[k+'s']=['Auto','Low']}
      const demo={name:'Room',temperature:'sensor.t',humidity:'sensor.h'};
      sample.setConfig({...this.c,entity:'climate.sample',icons:{},animation:4,controls:{},
        rooms:rooms(this.c).length?rooms(this.c).map(r=>({...demo,...r,icon:undefined,temperature:'sensor.t',humidity:'sensor.h'})):[demo]});
      sample.hass={language:this.h.language,states:{'climate.sample':{state:'heat',attributes:a},'sensor.t':{state:'21'},'sensor.h':{state:'43'}}};
      this.shadowRoot.append(sample);
      const dialog=sample.shadowRoot.querySelector('dialog');
      dialog.open=true;
      dialog.innerHTML='<button class="choice" aria-pressed="true">Auto</button><button class="choice">Low</button>';
      applyDesign(sample.shadowRoot,this.c);
      resizeParts(sample.shadowRoot,this.c);
      return sample.shadowRoot;
    };
    try{
      return read((selector,index=0)=>{
        const el=live?.shadowRoot.querySelectorAll(selector)[index];
        if(el?.getClientRects().length)return el;
        const nodes=fallback().querySelectorAll(selector);
        return nodes[index]||nodes[0];
      });
    }finally{sample?.remove()}
  }

  setConfig(c){if(JSON.stringify(this.c)===JSON.stringify(c))return;this.c=c;this.draw()}
  set hass(h){
    this.h=h;
    const attrs=h.states?.[this.c?.entity]?.attributes||{};
    const signature=JSON.stringify(['hvac_mode',...optionGroups.map(g=>g[0])].map(k=>choices(attrs,k)));
    if(!this.ui.children.length||this.signature!==signature){this.signature=signature;this.draw();}
    else this.ui.querySelectorAll('ha-form').forEach(f=>f.hass=h)}
  draw(){
    if(!this.c||!this.h)return;
    const da=(this.c.language||this.h.language||'en').startsWith('da');
    const tr=(d,e)=>da?d:e;
    const open=new Set([...this.ui.querySelectorAll('details[open]')].map(d=>d.dataset.key));
    this.ui.replaceChildren();
    const update=(patch,refresh=false)=>{
      this.c={...this.c,...patch};
      this.dispatchEvent(new CustomEvent('config-changed',{detail:{config:this.c},bubbles:true,composed:true}));
      if(refresh)this.draw();else this.schedule();
    };
    const group=(parent,key,title,mdi)=>{
      const glyph={general:'card-outline',animation:'air-conditioner',controls:'gesture-tap-button',modes:'tune-variant',style:'palette-outline',design:'tune',rooms:'folder-outline',icons:'image-outline',menu_icons:'shape-outline'};
      const d=document.createElement('details'),s=document.createElement('summary');
      const ic=document.createElement('ha-icon');ic.setAttribute('icon','mdi:'+(mdi||glyph[key]||menuIcons[key]||'folder-outline'));
      const label=document.createElement('span');label.textContent=title;s.append(ic,label);
      d.dataset.key=key;d.open=open.has(key);d.append(s);parent.append(d);return d;
    };
    const form=(parent,data,fields,save)=>{
      const f=document.createElement('ha-form');f.hass=this.h;f.data=data||{};
      f.schema=fields.map(([name,label,selector])=>({name,label,selector:selector||{text:{}}}));
      f.computeLabel=x=>x.label;
      f.addEventListener('value-changed',e=>{e.stopPropagation();f.data=e.detail.value;save(f.data)});
      parent.append(f);return f;
    };
    // Show effective values without persisting the untouched properties of a form.
    const filled=(parent,fields,overrides,defaults,save)=>{
      let shown={};
      const f=form(parent,{},fields,values=>{
        const next={...overrides()};
        for(const [k] of fields){
          if(String(values[k]??'')===String(shown[k]??''))continue;
          if(values[k]==null||values[k]==='')delete next[k];
          else next[k]=values[k];
        }
        shown={...values};
        save(next);
      });
      f.refreshValues=()=>{
        const values=defaults();
        for(const [key] of fields){
          const value=overrides()?.[key];
          if(value!==undefined&&value!==null&&value!=='')values[key]=value;
        }
        if(JSON.stringify(shown)!==JSON.stringify(values))f.data={...values};
        shown=values;
      };
      parent.addEventListener('toggle',()=>{if(parent.open)f.refreshValues()});
      f.addEventListener('focusout',()=>this.schedule());
      if(parent.open&&this.isConnected)f.refreshValues();
    };
    const roomColours=i=>this.measure(find=>{
      const index=i==null?0:Math.max(0,rooms(this.c).indexOf(this.c.rooms[i]));
      const tile=find('.room',index);
      return {
        ic:measured(tile,'icon-color'),
        tc:measured(tile.querySelector('.temp')||find('.temp'),'color'),
        hc:measured(tile.querySelector('.hum')||find('.hum'),'color')
      };
    });
    const general=group(this.ui,'general',tr('Varmepumpe','Heat pump'),'air-conditioner');
    form(general,{entity:this.c.entity,language:this.c.language},[
      ['entity',tr('Vælg varmepumpe','Choose heat pump'),{entity:{domain:'climate'}}],
      ['language',tr('Sprog','Language'),{select:{options:[{label:'Dansk',value:'da'},{label:'English',value:'en'}]}}]
    ],v=>update({entity:v.entity,language:v.language},true));
    const quick=group(this.ui,'quick',tr('Tilpas størrelse','Resize controls'),'resize');
    const box=document.createElement('div');
    box.className='quick';
    box.innerHTML='<select aria-label="'+tr('Element','Element')+'"></select>'+
      ['height','width'].map(k=>'<label>'+properties[k][da?0:1]+'<output></output><input type="range" name="'+k+'"></label>').join('')+
      '<small>'+tr('Tekst, ikoner og afstande følger størrelsen. Brede felter kan flytte til næste række.','Text, icons and spacing scale together. Wide items can wrap to the next row.')+'</small>'+
      '<button type="button">'+tr('Nulstil størrelse','Reset size')+'</button>';
    quick.append(box);
    const pick=box.querySelector('select');
    for(const [k,v] of Object.entries(sizeGroups))if(!menuIcons[k]||choices(this.h.states?.[this.c.entity]?.attributes||{},k).length)pick.add(new Option(v[da?0:1],k));
    pick.value=this.sizePart||'room';if(!pick.value)pick.value='room';
    const ranges=[...box.querySelectorAll('input')];
    const sync=()=>{
      if(!quick.open||!quick.isConnected)return;
      const key=pick.value;
      const dims=this.measure(find=>{
        const el=find(selectorFor(key));
        return [measured(el,'height'),measured(el,'width')];
      });
      ranges.forEach((range,i)=>{
        const value=this.c.sizes?.[key]?.[range.name]??dims[i];
        const limits=sizeGroups[key];
        range.min=Math.min(value,limits[2+i*2]);range.max=Math.max(value,limits[3+i*2]);
        range.value=value;
        range.previousElementSibling.textContent=value+' px';
      });
    };
    pick.onchange=()=>{this.sizePart=pick.value;sync()};
    quick.addEventListener('toggle',sync);
    for(const range of ranges)range.oninput=()=>{
      for(const x of ranges)x.previousElementSibling.textContent=x.value+' px';
      const size=Object.fromEntries(ranges.map(x=>[x.name,Number(x.value)]));
      update({sizes:{...this.c.sizes,[pick.value]:size}});
    };
    box.querySelector('button').onclick=()=>{
      const sizes={...this.c.sizes};delete sizes[pick.value];update({sizes});
      requestAnimationFrame(sync);
    };
    requestAnimationFrame(sync);
    const appearance=group(this.ui,'sensor_design',tr('Design og størrelse','Design and size'),'view-dashboard-outline');
    const layout=layoutNumber(this.c);
    const designs=(layout?compactDesigns:sensorDesigns).map((pair,i)=>({label:(i+1)+' · '+pair[da?0:1],value:String(i+1)}));
    form(appearance,{family:layout?'compact':'classic'},[
      ['family',tr('Kortlayout','Card layout'),{select:{mode:'dropdown',options:[
        {label:tr('Kompakt','Compact'),value:'compact'},{label:tr('Oprindelig','Original'),value:'classic'}
      ]}}]
    ],v=>update({compact:v.family==='classic'?0:1},true));
    const field=layout?'compact':'sensor_design';
    form(appearance,{[field]:String(layout||designNumber(this.c))},[
      [field,tr('Design','Design'),{select:{mode:'dropdown',options:designs}}]
    ],v=>update({[field]:Number(v[field])||(layout?1:6)},true));
    const list=this.c.rooms||[],root=group(this.ui,'rooms',tr('Rum','Rooms')+' · '+list.length+'/12');
    const setGroup=group(appearance,'setpoint',tr('Temperatur og +/−','Temperature and +/−'),'thermometer');
    appearance.append(quick);
    const marginGroup=group(appearance,'outer',tr('Ydre marginer','Outer margins'),'border-outside');
    const fine=group(appearance,'fine',tr('Tekst og afstand','Text and spacing'),'format-size');
    // The same settings are also available among the detailed controls.
    for(const section of [quick,fine,setGroup])section.addEventListener('toggle',()=>{
      if(section.open)for(const other of [quick,fine,setGroup])if(other!==section)other.open=false;
    });
    const colours=group(this.ui,'colours',tr('Farver','Colours'),'palette-outline');
    const resetText=tr('Nulstil','Reset');
    const choose=(parent,items,initial,draw)=>{
      const wrap=document.createElement('div'),select=document.createElement('select'),body=document.createElement('div');
      wrap.className='quick tune';body.className='adjust';
      select.setAttribute('aria-label',parent.querySelector('summary span').textContent);
      for(const [key,label] of items)select.add(new Option(label,key));
      const key=parent.dataset.key;
      select.value=this.selections?.[key]||initial;
      if(!select.value)select.value=initial;
      const refresh=()=>{
        if(!parent.open||!parent.isConnected)return;
        body.replaceChildren();
        draw(body,select.value);
      };
      select.onchange=()=>{(this.selections??={})[key]=select.value;refresh()};
      wrap.append(select,body);parent.append(wrap);
      parent.addEventListener('toggle',refresh);
      if(parent.open)requestAnimationFrame(refresh);
    };
    const slider=(body,label,min,max,value,unit,save)=>{
      const row=document.createElement('label'),input=document.createElement('input'),out=document.createElement('output');
      input.type='range';input.min=Math.min(min,value);input.max=Math.max(max,value);input.value=value;
      input.setAttribute('aria-label',label);
      const show=()=>{out.textContent=input.value+unit};
      input.oninput=()=>{show();save(Number(input.value))};
      show();row.append(label,out,input);body.append(row);
    };
    const button=(body,title,fn)=>{
      const el=document.createElement('button');el.type='button';el.textContent=title;el.onclick=fn;body.append(el);
    };
    const marginBox=document.createElement('div');
    marginBox.className='quick';
    marginGroup.append(marginBox);
    for(const [i,side] of outerSides.entries()){
      const label=tr(['Top','Højre','Bund','Venstre'][i],['Top','Right','Bottom','Left'][i]);
      slider(marginBox,label,0,64,outerMargin(this.c,side),' px',value=>{
        update({appearance:{...this.c.appearance,['margin_'+side]:value}});
      });
    }
    button(marginBox,tr('Nulstil marginer','Reset margins'),()=>{
      const appearance={...this.c.appearance};
      for(const side of outerSides)delete appearance['margin_'+side];
      update({appearance},true);
    });
    const patch=(part,prop,v)=>{
      const design={...this.c.design},entry={...design[part]};
      if(v==null)delete entry[prop];else entry[prop]=v;
      if(Object.keys(entry).length)design[part]=entry;else delete design[part];
      update({design});
    };
    const setBox=document.createElement('div');
    setBox.className='quick';
    setGroup.append(setBox);
    const showSetpoint=()=>{
      if(!setGroup.open)return;
      setBox.replaceChildren();
      this.measure(find=>{
        const key=find('.setpoint .key'),target=find('.setpoint strong');
        const sizes=this.c.sizes||{};
        const diameter=sizes.steps?.height??measured(key,'height');
        const symbol=sizes.symbol??Math.round(measured(key,'font-size')*(Number(key.style.zoom)||1));
        const font=this.c.design?.target?.['font-size']??measured(target,'font-size');
        slider(setBox,tr('Knapstørrelse +/−','Button size +/−'),34,78,diameter,' px',n=>{
          update({sizes:{...this.c.sizes,steps:{width:n,height:n}}});
          if(!this.c.sizes.symbol){
            const auto=setBox.querySelectorAll('input')[1];
            auto.value=Math.round(n*29/50);
            auto.previousElementSibling.textContent=auto.value+' px';
          }
        });
        slider(setBox,tr('Tegnstørrelse +/−','Symbol size +/−'),12,48,symbol,' px',n=>
          update({sizes:{...this.c.sizes,symbol:n}}));
        slider(setBox,tr('Temperaturtal','Temperature digits'),12,48,font,' px',n=>patch('target','font-size',n));
      });
      button(setBox,tr('Nulstil størrelser','Reset sizes'),()=>{
        const sizes={...this.c.sizes},design={...this.c.design},target={...design.target};
        delete sizes.steps;delete sizes.symbol;delete target['font-size'];
        if(Object.keys(target).length)design.target=target;else delete design.target;
        update({sizes,design},true);
      });
    };
    setGroup.addEventListener('toggle',showSetpoint);
    showSetpoint();
    const settings={
      temp:['font-size'],hum:['font-size'],name:['font-size'],target:['font-size'],
      title:['font-size'],value:['font-size'],mode:['font-size','--icon','border-radius'],
      room:['--icon','gap','border-radius','padding-block'],grid:['gap','margin-top'],
      bar:['padding-block','padding-inline'],drop:['--icon','gap','border-radius'],
      strip:['gap','padding-block'],card:['padding-block','padding-inline']
    };
    choose(fine,Object.keys(settings).map(k=>[k,parts[k][da?0:1]]),'temp',(body,key)=>{
      const props=settings[key];
      this.measure(find=>{
        const el=find(parts[key][2]);
        for(const prop of props){
          const val=this.c.design?.[key]?.[prop]??measured(el,prop);
          slider(body,properties[prop][da?0:1],prop==='font-size'?9:0,prop==='--icon'?56:40,Number(val),' px',n=>patch(key,prop,n));
        }
      });
      button(body,resetText,()=>{
        const design={...this.c.design},entry={...design[key]};
        for(const prop of props)delete entry[prop];
        if(Object.keys(entry).length)design[key]=entry;else delete design[key];
        update({design},true);
      });
    });
    const text='color',bg='background-color',ic='icon-color';
    const palette={
      rooms:[tr('Rum og målinger','Rooms and readings'),[['name',text],['temp',text],['hum',text],['room',ic,tr('Rumikoner','Room icons')],['room',bg,tr('Baggrund','Background')]]],
      bar:[tr('Temperatur og knapper','Temperature and buttons'),[['target',text],['mode',text],['mode',ic,tr('Driftsikon','Mode icon')],['minus',text],['plus',text],['power',ic],['bar',bg,tr('Baggrund','Background')]]],
      menus:[tr('Dropdowns og menuer','Dropdowns and menus'),[['title',text],['value',text],['drop',ic,tr('Ikoner','Icons')],['drop',bg,tr('Dropdown-baggrund','Dropdown background')],['menu',bg],['choice',text],['selected',text]]],
      card:[tr('Kort og baggrunde','Card and backgrounds'),[['card',bg],['grid',bg],['strip',bg],['power',bg],['mode',bg],['minus',bg],['plus',bg]]]
    };
    const hex=colour=>{
      const ctx=document.createElement('canvas').getContext('2d');
      ctx.fillStyle=colour;ctx.fillRect(0,0,1,1);
      return '#'+[...ctx.getImageData(0,0,1,1).data].slice(0,3).map(v=>v.toString(16).padStart(2,'0')).join('');
    };
    const swatch=(body,label,value,save)=>{
      const row=document.createElement('div'),input=document.createElement('input'),caption=document.createElement('label');
      input.type='color';input.value=hex(value);input.setAttribute('aria-label',label);
      input.oninput=()=>save(input.value);
      caption.append(input,label);row.className='swatch';row.append(caption);
      button(row,'↺',()=>save(null));row.lastChild.setAttribute('aria-label',resetText+' '+label);
      body.append(row);
    };
    choose(colours,Object.entries(palette).map(([k,v])=>[k,v[0]]),'rooms',(body,k)=>{
      this.measure(find=>{
        for(const [part,prop,label] of palette[k][1]){
          const value=this.c.design?.[part]?.[prop]||measured(find(parts[part][2]),prop);
          swatch(body,label||parts[part][da?0:1],value,v=>{
            patch(part,prop,v);if(!v)this.draw();
          });
        }
        const target={rooms:'room',menus:'drop',bar:'bar',card:'card'}[k];
        slider(body,tr('Opacitet','Opacity'),0,100,this.c.design?.[target]?.opacity??measured(find(parts[target][2]),'opacity'),' %',n=>patch(target,'opacity',n));
      });
    });
    const camera=group(general,'camera',tr('Kamera og billede','Camera and image'),'camera-outline');
    form(camera,{camera_image:this.c.camera_image,image:this.c.image},[['camera_image',tr('Kamera','Camera'),{entity:{domain:'camera'}}],['image',tr('Reservebillede','Fallback image')]],v=>update({camera_image:v.camera_image,image:v.image}));
    const animation=general;
    form(animation,{animation:String(this.c.animation||4)},[['animation',tr('Visning','Display'),{select:{mode:'dropdown',options:animations.map((pair,i)=>({label:(i<5?(i+1)+' · ':'')+pair[da?0:1],value:String(i+1)}))}}]],v=>update({animation:Number(v.animation)||4}));
    const motionOptions=[
      ['system',tr('Når tændt · følg systemets bevægelsesvalg','When on · respect reduced motion')],
      ['always',tr('Altid når tændt · også ved reduceret bevægelse','Whenever on · override reduced motion')],
      ['activity',tr('Kun under aktiv drift','Only during active operation')],
      ['still',tr('Stillbillede','Static image')]
    ].map(([value,label])=>({value,label}));
    form(animation,{motion:this.c.motion||'system'},[['motion',tr('Bevægelse','Motion'),{select:{mode:'dropdown',options:motionOptions}}]],v=>update({motion:v.motion||'system'}));
    const controls=group(this.ui,'controls',tr('Knapper på forsiden','Dashboard buttons'));
    const attrs=this.h.states?.[this.c.entity]?.attributes||{};
    const toggles=(parent,fields)=>{
      if(!fields.length)return;
      const data=Object.fromEntries(fields.map(([k])=>[k,visible(this.c,k)]));
      form(parent,data,fields.map(([k,name])=>[k,name,{boolean:{}}]),v=>update({controls:{...this.c.controls,...v}}));
    };
    toggles(controls,[['mode',tr('Driftsknap','Mode button')],['power',tr('Tænd/sluk','Power')],['temperature',tr('Måltemperatur og regulering','Target temperature and controls')],['minus',tr('Sænk temperatur','Decrease temperature')],['plus',tr('Hæv temperatur','Increase temperature')]]);
    const hvac=choices(attrs,'hvac_mode');
    toggles(group(controls,'modes',tr('Driftstilstande','Modes')),Object.entries(modes).filter(([k])=>k!=='off'&&(!hvac.length||hvac.includes(k))).map(([k,v])=>[k,v[da?0:1]]));
    for(const [k,d,e] of optionGroups){
      const values=choices(attrs,k);
      if(!values.length)continue;
      const g=group(controls,k,k==='swing_mode'&&!choices(attrs,'swing_horizontal_mode').length?tr('Sving','Swing'):tr(d,e));
      toggles(g,[[k,tr('Vis dropdown','Show dropdown')],...values.map(v=>[optionKey(k,v),optionText(v,k)])]);
    }
    filled(group(controls,'menu_icons',tr('Dropdown-ikoner','Dropdown icons')),optionGroups.map(([k,d,e])=>[k,tr(d,e),{icon:{}}]),()=>this.c.menu_icons,()=>Object.fromEntries(optionGroups.map(([k])=>[k,'mdi:'+menuIcons[k]])),menu_icons=>update({menu_icons}));
    filled(group(general,'icons',tr('Tilstande · mdi: eller /local/','Modes · mdi: or /local/')),Object.entries(modes).map(([k,m])=>[k,m[da?0:1]]),()=>this.c.icons,()=>Object.fromEntries(Object.entries(modes).map(([k,m])=>[k,'mdi:'+m[2]])),icons=>update({icons}));

    const action=(parent,label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;parent.append(b)};
    const moveRoom=(from,to)=>{
      const rooms=[...this.c.rooms];
      if(from===to||to<0||to>=rooms.length)return;
      const order=rooms.map((_,i)=>i);
      order.splice(to,0,order.splice(from,1)[0]);
      // Keep expanded sections attached to the same room.
      for(const node of root.querySelectorAll('details[data-key]')){
        node.dataset.key=node.dataset.key.replace(/\d+$/,i=>order.indexOf(Number(i)));
      }
      update({rooms:order.map(i=>rooms[i])},true);
      this.ui.querySelectorAll('.grip')[to]?.focus({preventScroll:true});
    };
    list.forEach((r,i)=>{
      const row=document.createElement('div');
      row.className='roomLine';row.dataset.index=i;root.append(row);
      const control=(cls,text,label,fn)=>{
        const b=document.createElement('button');
        b.type='button';b.className='move '+cls;b.textContent=text;
        b.title=label+' · '+(r.name||'#'+(i+1));b.setAttribute('aria-label',b.title);
        b.onclick=fn;row.append(b);return b;
      };
      const grip=control('grip','⠿',tr('Træk rum','Drag room'),null);
      grip.onpointerdown=e=>{
        if(!e.isPrimary||e.button!==0)return;
        grip.setPointerCapture(e.pointerId);
        const at=p=>this.shadowRoot.elementFromPoint(p.clientX,p.clientY)?.closest('.roomLine');
        grip.onpointermove=p=>{
          const hit=at(p);
          for(const line of root.querySelectorAll('.roomLine'))line.classList.toggle('over',line===hit);
        };
        grip.onlostpointercapture=grip.onpointercancel=()=>{
          root.querySelector('.over')?.classList.remove('over');
          grip.onpointermove=grip.onpointerup=null;
        };
        grip.onpointerup=p=>{
          const dest=at(p);
          if(dest)moveRoom(i,Number(dest.dataset.index));
        };
      };
      const g=group(row,'r'+i,r.name||'#'+(i+1));
      control('up','↑',tr('Flyt op','Move up'),()=>moveRoom(i,i-1)).disabled=i===0;
      control('down','↓',tr('Flyt ned','Move down'),()=>moveRoom(i,i+1)).disabled=i===list.length-1;
      const change=patch=>update({rooms:this.c.rooms.map((v,j)=>j===i?{...v,...patch}:v)});
      form(g,r,[['name',tr('Navn','Name')],['temperature',tr('Temperatur','Temperature'),{entity:{domain:'sensor'}}],['humidity',tr('Fugt','Humidity'),{entity:{domain:'sensor'}}]],v=>{change({temperature:v.temperature,humidity:v.humidity,name:v.name});g.firstChild.lastChild.textContent=v.name||'#'+(i+1)});
      const roomIcons=group(g,'symbols'+i,tr('Rumikon','Room icon'),'shape-outline');
      form(roomIcons,{symbol:String(r.symbol??-1)},[
        ['symbol',tr('Illustration','Illustration'),{select:{mode:'dropdown',options:[{label:'Auto',value:'-1'},...symbols.map((t,j)=>({value:String(j),label:t.split('|')[da?0:1]}))]}}],
      ],v=>change({symbol:Number(v.symbol??-1)}));
      const custom=group(roomIcons,'custom'+i,tr('Eget ikon eller billede','Custom icon or image'),'image-outline');
      form(custom,{icon:r.icon},[['icon',tr('Tilsidesæt illustration · mdi: eller /local/','Override illustration · mdi: or /local/')]],v=>change({icon:v.icon}));
      const local=group(g,'s'+i,tr('Egne farver','Custom colours'),'palette-outline');
      const render=()=>{
        if(!local.open||!local.isConnected)return;
        local.querySelector('.adjust')?.remove();
        const body=document.createElement('div');body.className='adjust local';local.append(body);
        const vals=roomColours(i);
        for(const [key,label] of [['tc',tr('Temperatur','Temperature')],['hc',tr('Fugt','Humidity')],['ic',tr('Ikon','Icon')]]){
          swatch(body,label,this.c.rooms[i].style?.[key]||vals[key],v=>{
            const style={...this.c.rooms[i].style};
            if(v)style[key]=v;else delete style[key];
            change({style});if(!v)requestAnimationFrame(render);
          });
        }
      };
      local.ontoggle=render;if(local.open)requestAnimationFrame(render);
      action(g,tr('Fjern rum','Remove room'),()=>update({rooms:this.c.rooms.filter((_,j)=>j!==i)},true));
    });
    general.append(camera);
    this.ui.append(appearance,colours,general,root,controls);
    if(list.length<12)action(root,tr('+ Tilføj rum','+ Add room'),()=>update({rooms:[...(this.c.rooms||[]),{}]},true));
  }
}
customElements.define('climatepulse-card',ClimatePulse);
customElements.define('climatepulse-editor',ClimateEditor);
(window.customCards??=[]).push({type:'climatepulse-card',name:'ClimatePulse',description:'Heat pump and room sensors'});
