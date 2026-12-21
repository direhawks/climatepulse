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
const css=`
*{box-sizing:border-box}
ha-card{display:block;overflow:hidden;container-type:inline-size}
.panel{padding:var(--pad,14px);background:var(--bg,#191e26);color:var(--ink,#f3f6fb);font:var(--size,14px)/1.35 var(--font,system-ui);border-radius:var(--radius,18px)}
button{cursor:pointer;border:none;background:none;color:inherit;font:inherit;padding:0;min-width:0;overflow-wrap:anywhere}
button:hover{filter:brightness(1.18);text-decoration:underline}
header,.pair,.unit,.top{display:flex;align-items:center;gap:10px;justify-content:center;flex-wrap:wrap}
header{padding:14px;justify-content:space-between;border-radius:var(--radius,16px);background:linear-gradient(115deg,color-mix(in srgb,var(--accent) 15%,transparent),#ffffff04)}
.unit{font-weight:600}.pair{font-size:1.55em;font-weight:600}
.pump,.unit{color:var(--accent)}
ha-icon,img,svg{width:var(--icon,23px);height:var(--icon,23px);--mdc-icon-size:var(--icon,23px);object-fit:contain;vertical-align:middle}
.pump img{width:120px;height:50px}
.grid{display:flex;flex-wrap:wrap;gap:var(--gap,7px)}
.grid:not(:empty){margin-top:var(--gap,7px)}
.room{flex:1 1 92px;min-width:0;background:var(--tile,#ffffff0a);display:flex;align-items:center;justify-content:center;flex-direction:column;gap:5px;border-radius:var(--radius,13px);padding:12px 4px;text-align:center;overflow-wrap:anywhere}
.room .top{flex-direction:column;gap:4px;font-weight:550}
.pic{color:var(--ic,#78caff)}
.temp{font-weight:600;font-size:var(--ts,1.3em);color:var(--tc,#ffb76c)}
.hum{color:var(--hc,#b1c2d5);font-size:var(--hs,.95em)}
`;
class ClimatePulse extends HTMLElement{
  constructor(){
    super();this.attachShadow({mode:'open'});
    this.shadowRoot.addEventListener('click',e=>{
      const entityId=e.target.closest('button')?.dataset.id;
      if(entityId)this.dispatchEvent(new CustomEvent('hass-more-info',{detail:{entityId},bubbles:true,composed:true}));
    });
  }
  static getConfigElement(){return document.createElement('climatepulse-editor')}
  static getStubConfig(h){return {entity:Object.keys(h.states).find(k=>k.startsWith('climate.'))||'',rooms:[]}}
  setConfig(config){this.c=config;this.draw()}
  set hass(h){this.h=h;this.draw()}
  getCardSize(){return Math.ceil((this.shadowRoot.firstElementChild?.nextElementSibling?.offsetHeight||160)/50)}
  draw(){
    if(!this.c||!this.h)return;
    const c=this.c,h=this.h.states,p=h[c.entity],mode=p?.state,da=(c.language||this.h.language||'en').startsWith('da');
    const lang=da?'da':'en',m=Object.hasOwn(modes,mode)?modes[mode]:['Utilgængelig','Unavailable','alert-circle-outline','#bbb'];
    const label=m[da?0:1],target=p?.attributes?.temperature;
    const btn=(id,cl,t)=>'<button type="button" class="'+cl+'" data-id="'+escapeHTML(id)+'">'+t+'</button>';
    const tiles=rooms(c).map((r,i)=>{
      const id=r.temperature||r.humidity;
      return '<div class="room"><div class="top">'+btn(id,'pic',icon(r.icon))+escapeHTML(r.name||h[id]?.attributes?.friendly_name||id)+'</div>'+
        (r.temperature?btn(r.temperature,'temp',escapeHTML(reading(h[r.temperature],'°C',lang))):'')+
        (r.humidity?btn(r.humidity,'hum',escapeHTML(reading(h[r.humidity],'%',lang))):'')+'</div>';
    }).join('');
    const content='<header>'+btn(c.entity,'unit','<span class="pump">'+icon(c.icons?.[mode]||'mdi:'+m[2])+'</span>'+label)+
      btn(c.entity,'pair',target!=null&&mode!=='off'?escapeHTML(target)+(this.h.config?.unit_system?.temperature==='°F'?' °F':' °C'):escapeHTML(c.name||p?.attributes?.friendly_name||'ClimatePulse'))+'</header><div class="grid">'+tiles+'</div>';
    if(this.last===content&&this.old===c)return;
    this.last=content;this.old=c;
    this.shadowRoot.innerHTML='<style>'+css+'</style><ha-card><div class="panel">'+content+'</div></ha-card>';
    const panel=this.shadowRoot.querySelector('.panel');
    panel.style.setProperty('--accent',m[3]);
    const apply=(el,obj)=>{for(const key of ['bg','ink','tile','font','size','gap','pad','icon','radius','ic','tc','hc','ts','hs']){
      const value=obj?.style?.[key];
      if(value!=null&&!/[;{}]|url\s*\(/i.test(value))el.style.setProperty('--'+key,typeof value==='number'?value+'px':value);
    }};
    apply(panel,c);
    panel.querySelectorAll('.room').forEach((el,i)=>apply(el,rooms(c)[i]));
  }
}
class ClimateEditor extends HTMLElement{
  setConfig(c){this.c=c;this.draw()}
  set hass(h){this.h=h;if(!this.children.length)this.draw();else this.querySelectorAll('ha-form').forEach(f=>f.hass=h)}
  draw(){
    if(!this.c||!this.h)return;
    const da=(this.c.language||this.h.language||'en').startsWith('da');
    const tr=(d,e)=>da?d:e;
    const open=new Set([...this.querySelectorAll('details[open]')].map(d=>d.dataset.key));
    this.replaceChildren();
    const update=(patch,refresh=false)=>{
      this.c={...this.c,...patch};
      this.dispatchEvent(new CustomEvent('config-changed',{detail:{config:this.c},bubbles:true,composed:true}));
      if(refresh)this.draw();
    };
    const group=(parent,key,title)=>{
      const d=document.createElement('details'),s=document.createElement('summary');
      s.textContent=title;s.style.cssText='padding:14px 0;cursor:pointer;font-weight:500';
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
    form(group(this,'general',tr('Kort og standarder','Card and defaults')),this.c,[['entity',tr('Varmepumpe','Heat pump'),{entity:{domain:'climate'}}],['language',tr('Sprog','Language'),{select:{options:['da','en']}}]],v=>update(v,v.language!==this.c.language));
    form(group(this,'style',tr('Udseende og afstand','Style and spacing')),this.c.style,styleFields,style=>update({style}));
    form(group(this,'icons',tr('Tilstande · mdi: eller /local/','Modes · mdi: or /local/')),this.c.icons,Object.entries(modes).map(([k,m])=>[k,m[da?0:1]]),icons=>update({icons}));
    const list=this.c.rooms||[],root=group(this,'rooms',tr('Rum','Rooms')+' · '+list.length+'/12');
    const action=(parent,label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;b.style.cssText='padding:10px;margin:8px 0';parent.append(b)};
    list.forEach((r,i)=>{
      const g=group(root,'r'+i,r.name||'#'+(i+1));
      const change=patch=>update({rooms:this.c.rooms.map((v,j)=>j===i?{...v,...patch}:v)});
      form(g,r,[['name',tr('Navn','Name')],['icon',tr('Ikon eller billede','Icon or image')],['temperature',tr('Temperatur','Temperature'),{entity:{domain:'sensor'}}],['humidity',tr('Fugt','Humidity'),{entity:{domain:'sensor'}}]],v=>{change({...v,temperature:v.temperature,humidity:v.humidity,icon:v.icon,name:v.name});g.firstChild.textContent=v.name||'#'+(i+1)});
      form(group(g,'s'+i,tr('Udseende','Style')),r.style,styleFields.slice(7),style=>change({style}));
      action(g,tr('Fjern rum','Remove room'),()=>update({rooms:this.c.rooms.filter((_,j)=>j!==i)},true));
    });
    if(list.length<12)action(root,tr('+ Tilføj rum','+ Add room'),()=>update({rooms:[...(this.c.rooms||[]),{}]},true));
  }
}
customElements.define('climatepulse-card',ClimatePulse);
customElements.define('climatepulse-editor',ClimateEditor);
(window.customCards??=[]).push({type:'climatepulse-card',name:'ClimatePulse',description:'Heat pump and room sensors'});
