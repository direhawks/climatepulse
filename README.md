# ClimatePulse

Control a heat pump and check up to 12 temperature and humidity pairs on one Home Assistant dashboard card.

![ClimatePulse with five simulated rooms](assets/preview.png)

*Card rendered with fictional sensors and stand-in icons. Available menus depend on the climate entity.*

## Install

Add `direhawks/climatepulse` in HACS as a custom **Dashboard** repository. Install ClimatePulse, refresh Home Assistant and add **ClimatePulse** in your dashboard editor.

For manual installation, copy [climatepulse-card.js](https://github.com/direhawks/climatepulse/releases/latest/download/climatepulse-card.js) to `/config/www/` and register `/local/climatepulse-card.js` as a JavaScript module.

## Configure

The editor starts with five collapsed sections.

- **Heat pump** selects the entity, language, animation and motion. The default fans follow the mode, even in standby. Choose active operation only, a still image or a camera here. Mode icons accept MDI names or local images.
- **Sensor design and button size** offers **Compact** and **Original** under **Card layout**, with ten designs each. Compact 1 (Low water level) is the default. At 560 px wide with five rooms it measures 359 px tall, down from 477 px for Original 6. Height varies with card width, controls and room count. Both temperature buttons default to 50 × 50 px. Saved overrides take priority.
- **Rooms** pairs sensors and suggests illustrations from room names. Choose your own icon under **Room icon**. Tap either value for details or hold a tile for humidity. Empty rooms disappear.
- **Dashboard buttons** shows or hides controls and individual options supported by your device.
- **Advanced appearance** groups dimensions, spacing, typography and colours by element. Style fields show current values from the matching card preview. Hidden elements use a temporary sample at the preview or editor width. Only edits are saved, so automatic dimensions can still adapt to the dashboard. Clear a field or reset an element to restore defaults.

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

Use `compact: 1` through `compact: 10` to choose a compact layout. For the original designs, set `compact: 0` and choose `sensor_design: 1` through `sensor_design: 10`. Cards that already specify `sensor_design` without `compact` retain their original selection. Pump animations are independent of card layout.

## Development

Install Python Playwright and Chromium. Run `python tests/check.py logic` and `python tests/check.py layout`. Refresh the preview with `python tests/check.py shot`. Keep test data anonymous.
