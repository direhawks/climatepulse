from pathlib import Path
import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    p=browser.new_page(viewport={'width':560,'height':650})
    p.set_default_timeout(3000)
    p.on('pageerror',lambda e: print(e))
    p.set_content('<style>body{margin:0}climatepulse-card{display:block}</style><climatepulse-card></climatepulse-card>')
    p.add_script_tag(path='src/climatepulse-card.js')
    p.evaluate("""()=>{
      const card=document.querySelector('climatepulse-card');
      window.render=(n,mode='heat',sensor_design)=>{
        const states={'climate.demo':{state:mode,attributes:{temperature:21,hvac_modes:['heat','cool','off'],fan_modes:['Auto','Low','Medium-Low','Medium','Medium-High','High'],fan_mode:'Medium',swing_modes:['Auto','Top','Mid-top','Middle','Mid-bottom','Bottom','Swing'],swing_mode:'Mid-top',preset_modes:['None','Quiet','Powerful','+8/15°C'],preset_mode:'None'}}};
        const rooms=Array.from({length:n},(_,i)=>{
          states['sensor.t'+i]={state:String([22.3,20.4,21.1,9.2,6][i]??20+i*.5)};
          states['sensor.h'+i]={state:String([33,52,61,83,42][i]??48-i)};
          return {name:['Lounge','Bedroom','Bath','Garden','Patio'][i]||'Zone '+i,temperature:'sensor.t'+i,humidity:'sensor.h'+i};
        });
        card.setConfig({entity:'climate.demo',sensor_design,rooms:[{},...rooms],icons:{dry:'mdi:water'}});
        card.hass={states,language:'en'};
      };
      addEventListener('hass-more-info',e=>window.last=e.detail.entityId);
      render(5);
    }""")
    assert p.locator('.s6 .wave').count()==5
    if 'shot' in sys.argv:
        p.add_style_tag(content='ha-icon{display:inline-block}')
        p.evaluate("""()=>{for(const el of document.querySelector('climatepulse-card').shadowRoot.querySelectorAll('ha-icon')){
        const icons={'mdi:fan':'M12 12Q5 1 13 2T12 12Q23 5 22 13T12 12Q19 23 11 22T12 12Q1 19 2 11T12 12','mdi:swap-vertical':'M8 3v15M3 8l5-5 5 5M16 21V6M11 16l5 5 5-5','mdi:format-list-bulleted':'M6 7h15M6 12h15M6 17h15M3 7h.1M3 12h.1M3 17h.1'};
        el.innerHTML='<svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="'+(icons[el.getAttribute('icon')]||(el.closest('.pump')?'M12 2C14 9 21 9 20 15A8 8 0 0 1 4 15Q4 11 8 8L9 12Z':'M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0M12 10v9'))+'"/></svg>'}}""")
        p.locator('climatepulse-card').screenshot(path='assets/preview.png')
    if 'logic' in sys.argv:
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
        for w in [280,360,540,900]:
            p.set_viewport_size({'width':w,'height':720})
            p.evaluate('''()=>{
                const root=document.querySelector('climatepulse-card').shadowRoot;
                for(let d=1;d<=10;d++)for(const n of [1,3,5,8,12]){
                    render(n,'heat',d);
                    const panel=root.querySelector('.panel');
                    if(root.querySelectorAll('.s'+d+' .room').length!==n ||
                       panel.scrollWidth>panel.clientWidth ||
                       root.querySelectorAll('.temp').length!==n || root.querySelectorAll('.hum').length!==n)
                        throw Error([innerWidth,d,n]);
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
        p.locator('details[data-key=sensor_design] summary').click()
        fields=p.locator('details[data-key=sensor_design] ha-form')
        assert fields.first.evaluate("f=>f.schema[0].selector.select.options.length===10 && f.data.sensor_design==='6'")
        assert fields.last.evaluate('f=>f.data.size')==50
        fields.first.evaluate("f=>f.dispatchEvent(new CustomEvent('value-changed',{detail:{value:{sensor_design:'10'}}}))")
        assert p.locator('climatepulse-editor').evaluate('e=>e.c.sensor_design')==10
        assert p.locator('details[data-key=part_plus]').count()==0
        for key in ['advanced','area_buttons','part_plus','plus_height']:
            p.locator(f'details[data-key={key}] > summary').click()
        p.locator('details[data-key=plus_height] ha-form').wait_for(state='attached')
        p.get_by_text('Rum · 0/12').click()
        for i in range(12): p.get_by_text('+ Tilføj rum').click()
        assert p.get_by_text('+ Tilføj rum').count()==0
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
    browser.close()
