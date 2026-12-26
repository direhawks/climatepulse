# ClimatePulse

Control a heat pump and check up to 12 temperature and humidity pairs on one Home Assistant dashboard card.

![ClimatePulse with five simulated rooms](assets/preview.png)

*Compact 12 · Aurora glass rendered with fictional sensors and stand-in icons. Available menus depend on the climate entity.*

## Install

Add `direhawks/climatepulse` in HACS as a custom **Dashboard** repository. Install ClimatePulse, refresh Home Assistant and add **ClimatePulse** in your dashboard editor.

For manual installation, copy [climatepulse-card.js](https://github.com/direhawks/climatepulse/releases/latest/download/climatepulse-card.js) to `/config/www/` and register `/local/climatepulse-card.js` as a JavaScript module.

## Configure

The five sections start collapsed. Opening one closes the previous section.

- **Design and size** offers 22 Compact and ten Original designs. Compact 1 is the default. Under **Resize controls**, select the room tiles, dropdowns, heat pump or buttons and drag the height and width sliders. Content scales together. Wider tiles may wrap. **Reset size** restores the previous sizing for that element. **Text and spacing** lets you fine-tune individual labels, icons and gaps.
- **Colours** groups text, icons and backgrounds by area. Click a swatch to change it, or use ↺ to restore the previous colour. Adjust opacity with the slider.
- **Heat pump** selects your climate entity, language, animation and motion. The default fans follow the mode, even in standby. Choose active operation only, a still image or a camera here.
- **Rooms** pairs sensors and supports custom colours and icons for each room. Drag a room by its handle or use the up and down arrows. Sensors, icons and colours move together. Tap either value for details or hold a tile for humidity. Empty rooms disappear.
- **Dashboard buttons** shows or hides controls and device options and lets you change dropdown icons.

Under **Design and size → Temperature and +/−**, adjust the button diameter, symbol size and target temperature font separately. Symbols scale with the buttons until explicitly sized. Narrow cards shrink the group to keep it centred.

Choose **Compact → 11 · Nordic glass** for detailed water or **12–22** for lightweight glass effects. These animate SVG and CSS layers and reuse them when readings change. The level follows each room’s humidity. Motion pauses off screen and respects reduced motion by default. Choose **Static image** for still water.

Under **Design and size → Outer margins**, adjust Top, Right, Bottom and Left independently from 0 to 64 px. Bottom adds space before the next dashboard card. Reset restores saved YAML margins or zero. The same settings are available as `margin_top`, `margin_right`, `margin_bottom` and `margin_left` under `appearance`.

Both temperature buttons default to 50 × 50 px. Existing YAML options remain supported. Slider sizes take precedence over manual dimensions until reset. For hidden elements the editor estimates the current size using a temporary sample.

```yaml
type: custom:climatepulse-card
entity: climate.example
animation: 4
compact: 1
rooms:
  - name: Studio
    temperature: sensor.studio_temperature
    humidity: sensor.studio_humidity
```

Use `compact: 1` through `compact: 22` to choose a compact layout. For the original designs, set `compact: 0` and choose `sensor_design: 1` through `sensor_design: 10`. Cards that already specify `sensor_design` without `compact` retain their original selection. Pump animations are independent of card layout.

## Development

Install Python Playwright and Chromium. Run `python tests/check.py logic` and `python tests/check.py layout`. Refresh the preview with `python tests/check.py shot`. Keep test data anonymous.
