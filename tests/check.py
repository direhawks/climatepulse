from pathlib import Path
import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    p=browser.new_page(viewport={'width':560,'height':650})
    p.set_content('<style>body{margin:0}climatepulse-card{display:block}</style><climatepulse-card></climatepulse-card>')
    p.add_script_tag(path='src/climatepulse-card.js')
    p.evaluate("""()=>{
      const card=document.querySelector('climatepulse-card');
      window.render=(n,mode='heat')=>{
        const states={'climate.demo':{state:mode,attributes:{temperature:21}}};
        const rooms=Array.from({length:n},(_,i)=>{
          states['sensor.t'+i]={state:String(20+i*.5)};
          states['sensor.h'+i]={state:String(48-i)};
          return {name:['Studio','Library','Hall','Kitchen'][i]||'Zone '+i,temperature:'sensor.t'+i,humidity:'sensor.h'+i};
        });
        card.setConfig({entity:'climate.demo',rooms:[{},...rooms],icons:{dry:'mdi:water'}});
        card.hass={states,language:'en'};
      };
      addEventListener('hass-more-info',e=>window.last=e.detail.entityId);
      render(4);
    }""")
    if 'shot' in sys.argv:
        p.add_style_tag(content='ha-icon{display:inline-block}')
        p.evaluate("""()=>{for(const el of document.querySelector('climatepulse-card').shadowRoot.querySelectorAll('ha-icon')){
        el.innerHTML='<svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="'+(el.closest('.pump')?'M12 2C14 9 21 9 20 15A8 8 0 0 1 4 15Q4 11 8 8L9 12Z':'M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0M12 10v9')+'"/></svg>'}}""")
        p.locator('climatepulse-card').screenshot(path='assets/preview.png')
    if 'logic' in sys.argv:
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
            for n in range(13):
                p.evaluate('n=>render(n)',n)
                assert p.locator('.room').count()==n
                assert p.locator('.panel').evaluate('e=>e.scrollWidth<=e.clientWidth')
        p.evaluate("""()=>{const el=document.createElement('climatepulse-editor');el.setConfig({});el.hass={language:'da'};document.body.append(el)}""")
        assert p.locator('details[open]').count()==0
        p.get_by_text('Rum · 0/12').click()
        for i in range(12): p.get_by_text('+ Tilføj rum').click()
        assert p.get_by_text('+ Tilføj rum').count()==0
    browser.close()
