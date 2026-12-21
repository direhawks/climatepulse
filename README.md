# ClimatePulse

Control a heat pump and check up to 12 temperature and humidity pairs on one Home Assistant dashboard card.

![ClimatePulse with five simulated rooms](assets/preview.png)

*Card rendered with fictional sensors and stand-in icons. Available menus depend on the climate entity.*

## Install

Add `direhawks/climatepulse` in HACS as a custom **Dashboard** repository. Install ClimatePulse, refresh Home Assistant and add **ClimatePulse** in your dashboard editor.

For manual installation, copy [climatepulse-card.js](https://github.com/direhawks/climatepulse/releases/latest/download/climatepulse-card.js) to `/config/www/` and register `/local/climatepulse-card.js` as a JavaScript module.

## Configure

- **Card and defaults** selects your climate entity and language. The temperature stays centred between the mode menu and the power button.
- **Heat pump animation** offers five designs. The visible fan is the default. Motion follows the selected mode even in standby. Choose active operation only, a static display or an explicit reduced-motion override under **Motion**. Animation is decorative and does not indicate compressor activity. Choose camera / image for a snapshot instead. **Modes** accepts MDI icons or local images per HVAC mode.
- **Dashboard buttons** hides individual actions, menus or options. Fan, swing, horizontal swing and preset menus use the values your device reports.
- **Customise elements** changes dimensions, margins, padding, colours, opacity and typography. Clear a field or reset the element to restore defaults.
- **Rooms** pairs sensors. Tap a temperature or humidity reading for details. Hold a tile to open humidity. Empty rooms disappear.

```yaml
type: custom:climatepulse-card
entity: climate.example
animation: 4
rooms:
  - name: Studio
    temperature: sensor.studio_temperature
    humidity: sensor.studio_humidity
```

## Development

Install Python Playwright and Chromium. Run `python tests/check.py logic` and `python tests/check.py layout`. Refresh the preview with `python tests/check.py shot`. Keep test data anonymous.
