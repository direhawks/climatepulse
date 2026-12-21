// ClimatePulse 1.0.1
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
function applyDesign(root,c){
  for(const [part,values] of Object.entries(c.design||{})){
    if(!Object.hasOwn(parts,part)||!values)continue;
    for(const el of root.querySelectorAll(parts[part][2])){
      for(const [prop,val] of Object.entries(values)){
        if(!Object.hasOwn(properties,prop)||val==null||val==='')continue;
        if(prop==='icon-color'){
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
summary::-webkit-details-marker{display:none}
summary ha-icon{color:var(--link);--mdc-icon-size:20px}
summary:after{content:'›';margin-left:auto;font-size:20px;color:var(--sub)}
details[open]>summary,summary:hover{color:var(--link);background:var(--chosen)}
details[open]>summary:after{transform:rotate(90deg)}
button{padding:7px 10px;margin:9px;min-height:36px;border:1px solid var(--edge);border-radius:8px;background:var(--field);color:var(--link);cursor:pointer}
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
.grid{display:flex;flex-wrap:wrap;gap:var(--gap,7px);margin-top:var(--gap,7px)}
.room{flex:1 1 78px;min-width:0;background:var(--tile,#1e1f21);display:flex;align-items:center;justify-content:center;flex-direction:column;gap:4px;border-radius:var(--radius,13px);padding:10px 3px;text-align:center;cursor:pointer;user-select:none;-webkit-touch-callout:none;border:1px solid #8883}
.room .top{display:grid;justify-items:center;gap:4px;font-weight:600;max-width:100%}
.pic{color:var(--ic,#2196f3)}.temp{font-weight:650;font-size:var(--ts,1.23em);color:var(--tc,#ff9e14)}
.hum{color:var(--hc,#b4b5ba);font-size:var(--hs,.93em)}
.error{color:#ff998b;text-align:center}
@container(max-width:480px){.drop{flex-direction:column;gap:3px;text-align:center;font-size:.93em}.drop .arrow,.unit .arrow{display:none}.setpoint{gap:6px;font-size:1.25em}header{padding:9px 7px}.unit{padding:7px;gap:4px}.room{flex-basis:65px;font-size:.93em}}
@container(max-width:365px){.unit .caption{display:none}.key{width:34px;height:34px}.setpoint{font-size:1.12em}.dropsBar{padding:6px;gap:4px}}
@media(prefers-reduced-motion:reduce){.stage:not([data-motion=always]) *{animation:none!important;transition:none!important}.stage:not([data-motion=always]) .particle{display:none}}
.stage[data-motion=still] *{animation:none!important;transition:none!important}
.stage[data-motion=still] .particle,.drops[style*="none"] .particle{display:none;animation:none!important}
.active .vaneFlow{animation:vaneFlow var(--speed) ease-out infinite}
@keyframes vaneFlow{0%{opacity:0;transform:translateY(-4px)}35%{opacity:.65}100%{opacity:0;transform:translateY(25px)}}
.flap{transform-origin:300px 140px;transform:scaleY(.21);transition:transform .65s ease}.blade{transform-box:fill-box;transform-origin:center;transform:skewX(var(--tilt));transition:transform .5s}.active .flap{transform:scaleY(var(--angle))}.active.swing .flap{animation:swing 4.8s ease-in-out infinite alternate}.active.side .blade{animation:side 3.2s ease-in-out infinite alternate}.active .rotor{animation:spin var(--speed) linear infinite;transform-box:fill-box;transform-origin:center}.flow,.rotor,.glow,.beam,.meter,.rings{opacity:0;transition:opacity .5s}.active .flow,.active .glow,.active .beam,.active .meter,.active .rings{opacity:1}.active .rotor{opacity:.6}.active .jet{animation:jet var(--speed) linear infinite;stroke-dasharray:16 32}.active .particle{animation:fall calc(var(--speed)*1.7) ease-out infinite both}.active .glow{animation:glow 2.8s ease-in-out infinite alternate}.beam{transform-origin:300px 142px}.active .beam{animation:sweep calc(var(--speed)*3) ease-in-out infinite alternate}.active .pulse{animation:pulse calc(var(--speed)*2.1) ease-out infinite both;transform-origin:300px 135px}.paused *{animation-play-state:paused!important}.off .flap{transform:scaleY(1.05);transform-origin:300px 126px}.active .strip{animation:scan calc(var(--speed)*2.8) linear infinite;stroke-dasharray:55 365}
@keyframes swing{from{transform:scaleY(.16)}to{transform:scaleY(.95)}}@keyframes side{from{transform:skewX(-35deg)}to{transform:skewX(35deg)}}@keyframes spin{to{transform:rotate(360deg)}}@keyframes jet{to{stroke-dashoffset:-96}}@keyframes fall{0%{opacity:0;transform:translate(0,0)}20%{opacity:.9}100%{opacity:0;transform:translate(var(--dx),57px)}}@keyframes glow{from{opacity:.22}to{opacity:.95}}@keyframes sweep{from{transform:skewX(-16deg)}to{transform:skewX(16deg)}}@keyframes pulse{from{opacity:.8;transform:scale(.6,.12)}to{opacity:0;transform:scale(1.15,1.3)}}@keyframes scan{to{stroke-dashoffset:-420}}
`;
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
  disconnectedCallback(){clearTimeout(this.timer)}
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
    const tiles=rooms(c).map((r,i)=>{
      const id=r.temperature||r.humidity;
      return '<div class="room"><div class="top">'+btn(id,'pic',icon(r.icon))+escapeHTML(r.name||h[id]?.attributes?.friendly_name||id)+'</div>'+
        (r.temperature?btn(r.temperature,'temp',escapeHTML(reading(h[r.temperature],'°C',lang))):'')+
        (r.humidity?btn(r.humidity,'hum',escapeHTML(reading(h[r.humidity],'%',lang))):'')+'</div>';
    }).join('');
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
    const content=photo+'<header>'+modeButton+temp+power+'</header>'+rows+'<div class="error" role="status"></div><div class="grid">'+tiles+'</div>';
    const key=JSON.stringify(urls);
    const root=this.shadowRoot;
    if(!root.firstChild)root.innerHTML='<style>'+css+'</style><ha-card><div class="panel"><div class="stage"></div><div class="body"></div><dialog></dialog></div></ha-card>';
    const panel=root.querySelector('.panel'),stage=panel.querySelector('.stage');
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
    apply(panel,c);applyDesign(root,c);
    panel.querySelectorAll('.room').forEach((el,i)=>apply(el,rooms(c)[i]));
  }
}
class ClimateEditor extends HTMLElement{
  constructor(){
    super();this.attachShadow({mode:'open'});
    this.shadowRoot.innerHTML='<style>'+editorCSS+'</style><section></section>';
    this.ui=this.shadowRoot.querySelector('section');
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
      if(refresh)this.draw();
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
      parent.append(f);
    };
    const styleFields=['bg','ink','tile','font','size','gap','pad','icon','radius','ic','tc','hc','ts','hs'].map((k,i)=>[k,(da?
      ['Baggrund','Tekst','Feltfarve','Skrifttype','Tekststørrelse','Afstand','Indermargen','Ikonstørrelse','Hjørner','Ikonfarve','Temperaturfarve','Fugtfarve','Temperaturstørrelse','Fugtstørrelse']:
      ['Background','Text','Tile','Font','Font size','Gap','Padding','Icon size','Radius','Icon colour','Temperature colour','Humidity colour','Temperature size','Humidity size'])[i],
      [4,5,6,7,8,12,13].includes(i)?{number:{min:0,max:100,mode:'box',unit_of_measurement:'px'}}:undefined]);
    form(group(this.ui,'general',tr('Kort og fælles indstillinger','Card and defaults')),this.c,[['entity',tr('Varmepumpe','Heat pump'),{entity:{domain:'climate'}}],['camera_image',tr('Kamera','Camera'),{entity:{domain:'camera'}}],['image',tr('Reservebillede','Fallback image')],['language',tr('Sprog','Language'),{select:{options:['da','en']}}]],v=>update({entity:v.entity,language:v.language,image:v.image,camera_image:v.camera_image},v.language!==this.c.language||v.entity!==this.c.entity));
    const design=group(this,'design',tr('Tilpas elementer','Customise elements'));
    const help=document.createElement('small');
    help.textContent=tr('Tomme felter bruger standarden. Farver kan angives som #RRGGBB eller var(--primary-color).','Empty fields use defaults. Colours accept #RRGGBB or var(--primary-color).');
    design.append(help);
    for(const [part,[d,e,selector,mdi]] of Object.entries(parts)){
      const sub=group(design,'part_'+part,tr(d,e),mdi);
      const fields=Object.entries(properties).map(([k,[dk,en]])=>{
        const text=k.endsWith('color')||k==='font-family';
        const opacity=k==='opacity',weight=k==='font-weight';
        return [k,tr(dk,en),text?{text:{}}:{number:{mode:'box',min:weight?100:0,max:opacity?100:weight?900:1600,step:weight?100:1,...(weight?{}:{unit_of_measurement:opacity?'%':'px'})}}];
      });
      const load=()=>{
        if(sub.querySelector('ha-form'))return;
        form(sub,this.c.design?.[part],fields,v=>update({design:{...this.c.design,[part]:v}}));
        const reset=document.createElement('button');
        reset.type='button';reset.textContent=tr('Nulstil element','Reset element');
        reset.onclick=()=>{const design={...this.c.design};delete design[part];update({design},true)};
        sub.append(reset);
      };
      sub.addEventListener('toggle',()=>{if(sub.open)load()});
      if(sub.open)load();
    }
    form(group(this,'menu_icons',tr('Dropdown-ikoner','Dropdown icons')),this.c.menu_icons,optionGroups.map(([k,d,e])=>[k,tr(d,e),{icon:{}}]),menu_icons=>update({menu_icons}));
    const animation=group(this.ui,'animation',tr('Varmepumpens animation','Heat pump animation'));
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
    form(group(this.ui,'style',tr('Udseende og afstand','Style and spacing')),this.c.style,styleFields,style=>update({style}));
    form(group(this.ui,'icons',tr('Tilstande · mdi: eller /local/','Modes · mdi: or /local/')),this.c.icons,Object.entries(modes).map(([k,m])=>[k,m[da?0:1]]),icons=>update({icons}));
    const list=this.c.rooms||[],root=group(this.ui,'rooms',tr('Rum','Rooms')+' · '+list.length+'/12');
    const action=(parent,label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;parent.append(b)};
    list.forEach((r,i)=>{
      const g=group(root,'r'+i,r.name||'#'+(i+1));
      const change=patch=>update({rooms:this.c.rooms.map((v,j)=>j===i?{...v,...patch}:v)});
      form(g,r,[['name',tr('Navn','Name')],['icon',tr('Ikon eller billede','Icon or image')],['temperature',tr('Temperatur','Temperature'),{entity:{domain:'sensor'}}],['humidity',tr('Fugt','Humidity'),{entity:{domain:'sensor'}}]],v=>{change({temperature:v.temperature,humidity:v.humidity,icon:v.icon,name:v.name});g.firstChild.lastChild.textContent=v.name||'#'+(i+1)});
      form(group(g,'s'+i,tr('Udseende','Style')),r.style,styleFields.slice(7),style=>change({style}));
      action(g,tr('Fjern rum','Remove room'),()=>update({rooms:this.c.rooms.filter((_,j)=>j!==i)},true));
    });
    if(list.length<12)action(root,tr('+ Tilføj rum','+ Add room'),()=>update({rooms:[...(this.c.rooms||[]),{}]},true));
  }
}
customElements.define('climatepulse-card',ClimatePulse);
customElements.define('climatepulse-editor',ClimateEditor);
(window.customCards??=[]).push({type:'climatepulse-card',name:'ClimatePulse',description:'Heat pump and room sensors'});
