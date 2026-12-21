# ClimatePulse

A Home Assistant dashboard card for a heat pump and up to 12 temperature and humidity pairs.

![ClimatePulse development preview](assets/preview.png)

Development preview with simulated readings and stand-in icons. No release yet.

Choose a climate entity under **Card and defaults**. Under **Modes**, set an MDI icon or a local image per HVAC mode. Add room sensors under **Rooms**. Empty entries are hidden. Select a reading or the pump to open its Home Assistant details. English and Danish are supported.

## Development

Install Python Playwright and its Chromium browser. Run `python tests/check.py logic` and `python tests/check.py layout`. Refresh the preview with `python tests/check.py shot`.
