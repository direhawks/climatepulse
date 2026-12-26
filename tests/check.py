import os
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    p=browser.new_page(viewport={'width':560,'height':650})
    p.set_default_timeout(3000)
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.set_content('<style>body{margin:0}climatepulse-card{display:block}</style><climatepulse-card></climatepulse-card>')
    p.add_script_tag(path='src/climatepulse-card.js')
    p.evaluate("""()=>{
      const card=document.querySelector('climatepulse-card');
      window.render=(n,mode='heat',sensor_design,compact)=>{
        const states={'climate.demo':{state:mode,attributes:{temperature:21,hvac_modes:['heat','cool','off'],fan_modes:['Auto','Low','Medium-Low','Medium','Medium-High','High'],fan_mode:'Medium',swing_modes:['Auto','Top','Mid-top','Middle','Mid-bottom','Bottom','Swing'],swing_mode:'Mid-top',preset_modes:['None','Quiet','Powerful','+8/15°C'],preset_mode:'None'}}};
        const rooms=Array.from({length:n},(_,i)=>{
          states['sensor.t'+i]={state:String([22.3,20.4,21.1,9.2,6][i]??20+i*.5)};
          states['sensor.h'+i]={state:String([33,52,61,83,42][i]??48-i)};
          return {name:['Lounge','Bedroom','Bath','Garden','Patio'][i]||'Zone '+i,temperature:'sensor.t'+i,humidity:'sensor.h'+i};
        });
        card.setConfig({entity:'climate.demo',sensor_design,compact,rooms:[{},...rooms],icons:{dry:'mdi:water'}});
        card.hass={states,language:'en'};
      };
      addEventListener('hass-more-info',e=>window.last=e.detail.entityId);
      render(5);
    }""")
    assert p.locator('.c1 .s6 .wave').count()==5
    if 'shot' in sys.argv:
        p.evaluate("render(5,'heat',undefined,12)")
        p.add_style_tag(content='ha-icon{display:inline-block}')
        p.evaluate("""()=>{for(const el of document.querySelector('climatepulse-card').shadowRoot.querySelectorAll('ha-icon')){
        const icons={'mdi:fan':'M12 12Q5 1 13 2T12 12Q23 5 22 13T12 12Q19 23 11 22T12 12Q1 19 2 11T12 12','mdi:swap-vertical':'M8 3v15M3 8l5-5 5 5M16 21V6M11 16l5 5 5-5','mdi:format-list-bulleted':'M6 7h15M6 12h15M6 17h15M3 7h.1M3 12h.1M3 17h.1'};
        el.innerHTML='<svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="'+(icons[el.getAttribute('icon')]||(el.closest('.pump')?'M12 2C14 9 21 9 20 15A8 8 0 0 1 4 15Q4 11 8 8L9 12Z':'M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0M12 10v9'))+'"/></svg>'}}""")
        p.locator('climatepulse-card').screenshot(path='assets/preview.png')
        p.evaluate("render(5)")
    if 'logic' in sys.argv:
        for layout in range(12,23):
            p.evaluate("d=>render(5,'heat',undefined,d)",layout)
            assert p.locator('.lake').count()==5 and not p.locator('canvas').count()
            assert p.locator('.lake').first.evaluate('el=>getComputedStyle(el).getPropertyValue("--rh")')=='33%'
        assert p.locator('.pearl').count()==5
        p.evaluate('''()=>{
            const el=document.querySelector('climatepulse-card'),root=el.shadowRoot;
            const layer=root.querySelector('.rim');
            const change=(t,h)=>{
                el.hass={...el.h,states:{...el.h.states,'sensor.t0':{state:t},'sensor.h0':{state:h}}};
            };
            change('24.5','80');
            if(root.querySelector('.rim')!==layer||root.querySelector('.room').style.getPropertyValue('--rh')!=='80%'||
               !root.querySelector('.temp').textContent.includes('24.5')||!root.querySelector('.hum').textContent.includes('80.0'))throw Error('Live glass');
            change('24.5','unavailable');
            if(root.querySelectorAll('.lake').length!==4)throw Error('Unavailable');
            change('24.5','38');
        }''')
        assert p.locator('.pearl').count()==5
        p.wait_for_function("document.querySelector('climatepulse-card').shadowRoot.querySelector('.rim').getAnimations().some(a=>a.playState==='running')")
        p.emulate_media(reduced_motion='reduce')
        p.wait_for_function("document.querySelector('climatepulse-card').shadowRoot.querySelector('.rim').getAnimations().every(a=>a.playState==='paused')")
        p.emulate_media(reduced_motion='no-preference')
        p.locator('.hum').first.click()
        assert p.evaluate('last')=='sensor.h0'
        p.evaluate("render(5,'heat',undefined,11)")
        water=p.locator('.water')
        assert water.count()==5 and water.first.get_attribute('data-level')=='33'
        # Cached bands must remain distinct per humidity level and room.
        frames=water.evaluate_all("tiles=>tiles.map(el=>el.toDataURL())")
        assert len(set(frames))==5
        before=water.first.evaluate('el=>el.toDataURL()')
        p.wait_for_function("before=>document.querySelector('climatepulse-card').shadowRoot.querySelector('canvas').toDataURL()!==before",arg=before)
        p.evaluate("""() => {
          const card=document.querySelector('climatepulse-card');
          card.pulseFrameClock={subscribe(fn,rate){window.rate=rate;return ()=>window.rate=0}};
          card.dispatchEvent(new Event('pulse-clock-change'));
        }""")
        assert p.evaluate('window.rate')==20
        p.emulate_media(reduced_motion='reduce')
        assert p.wait_for_function('window.rate===0')
        p.evaluate("delete document.querySelector('climatepulse-card').pulseFrameClock")
        p.wait_for_timeout(120)
        before=water.first.evaluate('el=>el.toDataURL()')
        p.wait_for_timeout(150)
        assert before==water.first.evaluate('el=>el.toDataURL()')
        p.emulate_media(reduced_motion='no-preference')
        p.evaluate("""()=>{
          const card=document.querySelector('climatepulse-card');
          card.h.states['sensor.h0'].state='unavailable';
          card.h.states['sensor.h1'].state='0';
          card.h.states['sensor.h2'].state='102';
          card.hass=card.h;
        }""")
        assert water.count()==3 and water.first.get_attribute('data-level')=='100'
        p.locator('.hum').first.click()
        assert p.evaluate('last')=='sensor.h0'
        p.evaluate("render(5)")
        assert water.count()==0 and p.evaluate("!document.querySelector('climatepulse-card').stopWater")
        for key,count in [('fan_mode',6),('swing_mode',7),('preset_mode',4)]:
            p.locator(f'[data-menu="{key}"]').click()
            assert p.locator('dialog .choice').count()==count
            p.keyboard.press('Escape')
        for mode,expected in [('cool','Cool'),('dry','Dry'),('fan_only','Fan'),('off','Off'),('unavailable','Unavailable')]:
            p.evaluate('m=>render(15,m)',mode)
            assert p.locator('.unit').inner_text()==expected
            assert p.locator('.room').count()==12
            if mode=='dry': assert p.locator('.pump ha-icon').get_attribute('icon')=='mdi:water'
        for selector,entity in [('.unit','climate.demo'),('.temp','sensor.t0'),('.hum','sensor.h0')]:
            p.locator(selector).first.click()
            assert p.evaluate('last')==entity
    else:
        p.evaluate('''()=>{
            const root=document.querySelector('climatepulse-card').shadowRoot;
            render(5,'heat',6);
            const baseline=root.querySelector('.panel').offsetHeight;
            render(5);
            const compact=root.querySelector('.panel').offsetHeight;
            if(compact>baseline*.8||compact<baseline*.7)throw Error('Unexpected compact height');
            for(const d of [5,8]){
                render(5,'heat',undefined,d);
                const stage=root.querySelector('.stage').getBoundingClientRect();
                const menu=root.querySelector('.dropsBar').getBoundingClientRect();
                if(Math.abs(stage.y-menu.y)>1)throw Error('Side panel');
            }
        }''')
        for w in [280,360,390,440,500,540,720,900]:
            p.set_viewport_size({'width':w,'height':720})
            p.evaluate('''()=>{
                const root=document.querySelector('climatepulse-card').shadowRoot;
                for(const compact of [false,true])for(let d=1;d<=(compact?22:10);d++)for(const n of [1,3,5,8,12]){
                    render(n,'heat',compact?undefined:d,compact?d:undefined);
                    const panel=root.querySelector('.panel');
                    if(root.querySelectorAll((compact?'.c':'.s')+d+' .room').length!==n ||
                       panel.scrollWidth>panel.clientWidth ||
                       root.querySelectorAll('.temp').length!==n || root.querySelectorAll('.hum').length!==n)
                        throw Error([innerWidth,compact,d,n]);
                    if(d===2 && getComputedStyle(root.querySelector('.meter')).opacity==='0')throw Error('Invisible humidity ring');
                    for(const b of root.querySelectorAll('.setpoint .key'))
                        if(b.offsetWidth!==50||b.offsetHeight!==50)throw Error('button size '+innerWidth);
                }
            }''')
            for n in range(13):
                p.evaluate('n=>render(n)',n)
                assert p.locator('.room').count()==n
                assert p.locator('.panel').evaluate('e=>e.scrollWidth<=e.clientWidth')
        p.evaluate("""()=>{const el=document.createElement('climatepulse-editor');el.setConfig({});el.hass={language:'da'};document.body.append(el)}""")
        assert p.locator('details[open]').count()==0
        assert p.evaluate('''()=>document.querySelector('climatepulse-editor').measure(find=>
          Object.values(parts).every(part=>Object.keys(properties).every(prop=>{
            const value=measured(find(part[2]),prop);
            return value!=='' && value!=null && !Number.isNaN(value);
          })))''')
        p.locator('details[data-key=sensor_design] > summary').click()
        fields=p.locator('details[data-key=sensor_design] ha-form')
        def change(field,data):
            field.evaluate("(f,v)=>f.dispatchEvent(new CustomEvent('value-changed',{detail:{value:{...f.data,...v}}}))",data)
        editor=p.locator('climatepulse-editor')
        assert fields.first.evaluate("f=>f.data.family")=='compact'
        assert fields.nth(1).evaluate("f=>f.schema[0].selector.select.options.length===22 && f.schema[0].selector.select.options.every((o,i)=>o.label.startsWith((i+1)+' · ') && +o.value===i+1) && f.schema[0].selector.select.options[10].label.includes('Nordisk glas') && f.data.compact==='1'")
        assert p.locator('section > details').count()==5
        change(fields.nth(1),{'compact':'5'})
        assert editor.evaluate('e=>e.c.compact')==5
        change(fields.first,{'family':'classic'})
        assert fields.nth(1).evaluate("f=>f.schema[0].selector.select.options.length===10 && f.data.sensor_design==='6'")
        change(fields.nth(1),{'sensor_design':'10'})
        assert editor.evaluate('e=>e.c.sensor_design===10 && e.c.compact===0')
        change(fields.first,{'family':'compact'})
        assert p.locator('input[type=number]').count()==0
        editor.evaluate("""e=>{
            const card=document.querySelector('climatepulse-card');
            e.addEventListener('config-changed',ev=>card.setConfig(ev.detail.config));
            e.hass={...card.h,language:'da'};
            e.setConfig({entity:'climate.demo',language:'da',compact:1,style:{hs:16},design:{bar:{'margin-top':4}}});
        }""")
        def expand(key):
            row=p.locator(f'details[data-key={key}]')
            if not row.evaluate("e=>e.open"):
                p.locator(f'details[data-key={key}] > summary').click()
        expand('sensor_design')
        expand('outer')
        margins=p.locator('[data-key=outer] input[type=range]')
        assert margins.evaluate_all("a=>a.length===4 && a.every(el=>el.min==='0'&&el.max==='64'&&el.value==='0')")
        p.evaluate('''()=>{
            const card=document.querySelector('climatepulse-card');
            const next=document.createElement('div');
            next.id='next-card';
            next.style.height='40px';
            card.after(next);
            window.bounds=()=>{
                const r=card.shadowRoot.querySelector('.panel').getBoundingClientRect();
                return [r.top+scrollY,innerWidth-r.right,next.getBoundingClientRect().top-r.bottom,r.left];
            };
        }''')
        # Connect the preview before comparing the two dashboard cards.
        editor.evaluate("e=>document.querySelector('climatepulse-card').setConfig(e.c)")
        before=p.locator('#next-card').evaluate('el=>el.getBoundingClientRect().top+scrollY')
        margins.nth(2).fill('22')
        assert p.locator('#next-card').evaluate('el=>el.getBoundingClientRect().top+scrollY')==before+22
        for i,value in enumerate([8,14,22,18]):
            margins.nth(i).fill(str(value))
        assert p.evaluate('bounds()')==[8,14,22,18]
        p.locator('[data-key=outer] button').click()
        assert p.evaluate('bounds()')==[0,0,0,0]
        editor.evaluate('''e=>{
            const c={...e.c,design:{...e.c.design,card:{'margin-bottom':10,'margin-inline':6}}};
            e.setConfig(c);
            document.querySelector('climatepulse-card').setConfig(c);
        }''')
        assert margins.nth(2).input_value()=='10'
        margins.nth(2).fill('30')
        margins.nth(3).fill('0')
        assert p.evaluate('bounds()')==[0,6,30,0]
        p.locator('[data-key=outer] button').click()
        assert p.evaluate('bounds()')==[0,6,10,6]
        p.locator('#next-card').evaluate('el=>el.remove()')
        expand('setpoint')
        controls=p.locator('[data-key=setpoint] input')
        controls.first.wait_for()
        assert controls.evaluate_all("a=>a.map(x=>+x.value)")==[50,29,24]
        controls.first.fill('64')
        assert controls.nth(1).input_value()=='37'
        controls.nth(1).fill('33')
        controls.last.fill('32')
        assert editor.evaluate('e=>e.c.sizes.steps')=={'height':64,'width':64}
        assert p.locator('.setpoint strong').evaluate("e=>getComputedStyle(e).fontSize")=='32px'
        for key in p.locator('.setpoint .key').all():
            assert key.evaluate("e=>Math.abs(parseFloat(getComputedStyle(e).fontSize)*Number(e.style.zoom)-33)<1")
        p.locator('[data-key=setpoint] button').click()
        assert editor.evaluate("e=>!e.c.sizes.steps && !e.c.sizes.symbol && !e.c.design.target && e.c.design.bar['margin-top']===4")
        expand('quick')
        pick=p.locator('[data-key=quick] select')
        pick.select_option('steps')
        sliders=p.locator('[data-key=quick] input')
        assert sliders.evaluate_all("els=>els.every(e=>e.value==='50') && els.length===2")
        sliders.first.fill('46')
        sliders.last.fill('54')
        assert editor.evaluate('e=>e.c.sizes.steps')=={'height':46,'width':54}
        for button in p.locator('.setpoint .key').all():
            bounds=button.bounding_box()
            assert abs(bounds['width']-54)<1 and abs(bounds['height']-46)<1
        p.locator('[data-key=quick] button').click()
        assert editor.evaluate("e=>!e.c.sizes.steps && e.c.design.bar['margin-top']===4 && e.c.style.hs===16")
        expand('fine')
        p.locator('[data-key=fine] select').select_option('target')
        p.locator('[data-key=fine] input').first.fill('28')
        assert editor.evaluate('e=>e.c.design.target')=={'font-size':28}
        expand('colours')
        p.wait_for_function("document.querySelector('climatepulse-editor').shadowRoot.querySelectorAll('section > details[open]').length===1")
        def colour(locator):
            locator.evaluate("el=>{el.value='#ffaf50';el.dispatchEvent(new Event('input'))}")
        colour(p.locator('[data-key=colours] input[type=color]').nth(1))
        assert editor.evaluate('e=>e.c.design.temp.color')=='#ffaf50'
        p.locator('[data-key=colours] .swatch button').nth(1).click()
        assert editor.evaluate('e=>!e.c.design.temp && e.c.style.hs===16')
        expand('controls')
        expand('menu_icons')
        p.wait_for_function("document.querySelector('climatepulse-editor').shadowRoot.querySelector('[data-key=menu_icons] ha-form').data.swing_mode==='mdi:swap-vertical'")
        p.get_by_text('Rum · 0/12').click()
        for i in range(12): p.get_by_text('+ Tilføj rum').click()
        assert p.get_by_text('+ Tilføj rum').count()==0
        for key in ['r0','s0']:
            p.locator(f'details[data-key={key}] > summary').click()
        colour(p.locator('[data-key=s0] input[type=color]').first)
        assert editor.evaluate('e=>e.c.rooms[0].style')=={'tc':'#ffaf50'}
        editor.evaluate('''e=>e.setConfig({...e.c,rooms:[
            {name:'A',temperature:'sensor.t0',humidity:'sensor.h0',icon:'mdi:star',style:{tc:'#ffaf50'}},
            {name:'B',temperature:'sensor.t1'},{name:'C',temperature:'sensor.t2'}]})''')
        first=editor.evaluate('e=>e.c.rooms[0]')
        assert p.locator('.up').first.is_disabled() and p.locator('.down').last.is_disabled()
        p.locator('.down').first.click()
        assert editor.evaluate('e=>e.c.rooms[1]')==first
        assert p.locator('[data-key=r1]').evaluate('e=>e.open')
        p.locator('[data-key=r1] > summary').click()
        p.locator('.grip').nth(1).drag_to(p.locator('.grip').first)
        assert editor.evaluate('e=>e.c.rooms[0]')==first
        editor.evaluate('e=>e.remove()')
        p.evaluate('''()=>{
            const card=document.querySelector('climatepulse-card');
            for(const compact of [false,true])for(let n=1;n<=(compact?22:10);n++){
                render(5,'heat',compact?undefined:n,compact?n:undefined);
                card.setConfig({...card.c,sizes:{room:{width:148,height:84},steps:{width:44,height:46},drop:{width:140,height:42}}});
                const panel=card.shadowRoot.querySelector('.panel');
                if(panel.scrollWidth>panel.clientWidth+1 || panel.querySelectorAll('.room').length!==5)
                    throw Error('Scaled layout '+[compact,n]);
            }
        }''')
        p.evaluate("""()=>{
          const card=document.querySelector('climatepulse-card');
          render(5);
          window.resizeDemo=(width,height)=>{
            card.setConfig({...card.c,sizes:{room:{width,height},drop:{width:130,height:42}}});
          };
        }""")
        for width in [360,440,600]:
            p.set_viewport_size({'width':width,'height':750})
            p.evaluate('resizeDemo(100,70)')
            assert p.locator('.room').count()==5
            assert p.locator('.room').evaluate_all("els=>els.every(e=>Math.abs(e.getBoundingClientRect().height-70)<1 && e.scrollHeight<=e.clientHeight+1)")
            assert p.locator('.panel').evaluate('e=>e.scrollWidth<=e.clientWidth')
    p.evaluate("""()=>{
        const card=document.querySelector('climatepulse-card');
        window.calls=[];
        const a={temperature:20,min_temp:17,max_temp:25,target_temp_step:0.5,
          hvac_modes:['heat','cool','dry','auto','off'],fan_modes:['auto','low','high'],fan_mode:'low',
          swing_modes:['on','off'],swing_mode:'on',preset_modes:['normal','eco'],preset_mode:'eco'};
        window.pump=(state,extra={})=>card.hass={states:{'climate.demo':{state,attributes:{...a,...extra}}},
          callService:async(...args)=>calls.push(args)};
        card.setConfig({entity:'climate.demo',controls:{dry:false,auto:false}});
        pump('heat');
    }""")
    assert p.locator('.drop').count()==3
    assert p.locator('.rotor').count()==3
    p.locator('.unit').click()
    assert p.locator('dialog button').count()==2
    p.keyboard.press('Escape')
    for cmd,v,service,val in [('step','1','temperature',20.5),('hvac_mode','cool','hvac_mode','cool'),
                              ('fan_mode','high','fan_mode','high'),('swing_mode','off','swing_mode','off'),
                              ('preset_mode','normal','preset_mode','normal'),('power','off','hvac_mode','off')]:
        if cmd not in ('step','power'):
            p.locator(f'[data-menu="{cmd}"]').click()
        p.locator(f'[data-command="{cmd}"][data-value="{v}"]').click()
        assert p.evaluate('calls.at(-1)')==['climate','set_'+service,{'entity_id':'climate.demo',service:val}]
    p.evaluate("pump('heat',{swing_horizontal_modes:['left','right'],temperature:25})")
    assert p.locator('.drop').count()==4
    assert p.locator('[data-command=step][data-value="1"]').is_disabled()
    p.locator('[data-menu=swing_horizontal_mode]').click()
    p.locator('[data-command=swing_horizontal_mode][data-value=left]').click()
    assert p.evaluate('calls.at(-1)[1]')=='set_swing_horizontal_mode'
    p.evaluate("pump('unavailable')")
    assert p.locator('[data-command]:enabled').count()==0
    p.evaluate("pump('heat')")
    for width in [280,320,375,420,540,990]:
        p.set_viewport_size({'width':width,'height':750})
        for controls in [{},{'power':False},{'mode':False},{'mode':False,'power':False}]:
            p.evaluate("controls=>document.querySelector('climatepulse-card').setConfig({entity:'climate.demo',controls})",controls)
            box=p.locator('.setpoint').bounding_box()
            assert abs(box['x']+box['width']/2-width/2)<1
        p.evaluate("document.querySelector('climatepulse-card').setConfig({entity:'climate.demo',sizes:{steps:{width:78,height:78},symbol:48},design:{target:{'font-size':48}}})")
        box=p.locator('.setpoint').bounding_box()
        assert abs(box['x']+box['width']/2-width/2)<1 and box['x']>=36,(width,box)
        assert p.locator('.unit').evaluate("e=>e.getBoundingClientRect().right<=e.nextElementSibling.getBoundingClientRect().left")
    p.evaluate('''()=>{
      const el=document.querySelector('climatepulse-card');
      el.setConfig({entity:'climate.demo',design:{bar:{height:88},drop:{height:75},target:{'font-size':26},plus:{width:50}},controls:{preset_mode:false}});
    }''')
    assert p.locator('header').bounding_box()['height']==88
    assert p.locator('.drop').count()==2 and p.locator('.drop').first.bounding_box()['height']==75
    assert p.locator('.setpoint strong').evaluate('e=>getComputedStyle(e).fontSize')=='26px'
    assert p.locator('[data-value="1"]').bounding_box()['width']==50
    p.evaluate('''()=>{
      window.setVariant=(animation,motion='system')=>document.querySelector('climatepulse-card').setConfig({
        entity:'climate.demo',animation,motion,icons:{heat:'/local/heat.png'}
      });
      setVariant(4);
      pump('heat',{hvac_action:'idle',swing_mode:'UpMid',fan_mode:'Mid',preset_mode:'heat_8_15',preset_modes:['none','heat_8_15']});
    }''')
    assert p.locator('[data-menu=swing_mode] ha-icon').get_attribute('icon')=='mdi:swap-vertical'
    assert p.locator('.drop .value').all_text_contents()==['Medium','Mid-top','8°/15°']
    p.locator('[data-menu=preset_mode]').click()
    p.get_by_text('8°/15°',exact=True).last.click()
    assert p.evaluate('calls.at(-1)[2].preset_mode')=='heat_8_15'
    for i,selector in enumerate(['.vaneFlow','.jet','.beam','.rotor','.pulse'],1):
        p.evaluate('i=>setVariant(i)',i)
        target=p.locator(selector).first
        assert target.is_visible(),selector
        assert target.evaluate('''async el=>{
          const frame=()=>[getComputedStyle(el).transform,getComputedStyle(el).strokeDashoffset].join();
          const before=frame();
          await new Promise(resolve=>setTimeout(resolve,200));
          return frame()!==before;
        }''')
    p.emulate_media(reduced_motion='reduce')
    p.evaluate('setVariant(4)')
    assert p.locator('.rotor').first.evaluate('el=>el.getAnimations().length')==0
    p.evaluate("setVariant(4,'always')")
    assert p.locator('.rotor').first.evaluate('el=>el.getAnimations().length')==1
    p.emulate_media(reduced_motion='no-preference')
    p.evaluate("setVariant(4,'activity')")
    assert p.locator('.stage.off').count()==1
    p.evaluate("pump('off')")
    assert p.locator('.stage.off').count()==1
    assert not errors,errors[:3]
    browser.close()
