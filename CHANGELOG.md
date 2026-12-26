# Changelog

## 1.5.0

- ClimatePulse 1.5.0 adds eleven Compact designs, from 12 · Aurora glass to 22 · Mother of pearl. Existing design numbers and defaults stay unchanged.
- Reorder rooms with a drag handle or arrow buttons. Each room keeps its sensors, icon and colours.
- Use CSS and SVG for the new water effects. Pause them off screen, skip unrelated entity changes and update readings in place.

## 1.4.2

- Reuse the stationary part of each humidity ripple, highlight colours and the water clipping path.

## 1.4.1

- Reuse fixed humidity wave geometry and avoid temporary gradient stop arrays.

## 1.4.0

- Schedule humidity waves only when needed, with optional local ThemePulse pacing and pause.

## 1.3.2

- Check for private files and generated output in CI.

## 1.3.1

- ClimatePulse 1.3.1 brings button diameter, +/− symbol size and temperature font together in one editor section. Reset these sizes without changing colours or spacing.
- Keep the setpoint centred when large controls need to fit a narrow dashboard.

## 1.3.0

- ClimatePulse 1.3.0 adds **Compact → 11 · Nordic glass** (Nordisk glas). Each room has a slowly moving turquoise surface and reflections at its humidity level.
- Water pauses off screen and respects reduced motion by default. Existing designs and selections stay unchanged.

## 1.2.1

- ClimatePulse 1.2.1 adds four outer margin sliders under Design and size, matching EcoPulse (0–64 px).
- Adjust the gap before the next card without changing the inner padding. Reset restores earlier YAML margins without applying them twice.

## 1.2.0

- ClimatePulse 1.2.0 simplifies the editor into five collapsible sections.
- Adjust width and height with sliders. Text and icons scale to fit. Fine-tune typography and spacing separately.
- Pick colours visually, adjust opacity and reset individual colours. Room-specific colours override shared colours.
- Preserve existing YAML settings and all twenty layouts.

## 1.1.0

- ClimatePulse 1.1.0 introduces ten compact layouts. Compact 1 is the new default, with centred 50 px temperature controls.
- Keep all ten original designs and existing explicit sensor selections. Switch layouts under Sensor design and button size.
- Show current sizes, spacing, fonts, colours and icons in the editor. Save only changed properties.
- Fix invisible humidity rings and refresh the preview and regression tests.

## 1.0.2

- ClimatePulse 1.0.2 adds ten sensor designs and automatic room illustrations. Water level (6) is the default.
- Adjust both centred temperature buttons together. The new default is 50 × 50 px.
- Find everyday settings in five collapsed sections. Advanced controls are grouped by element and property.

## 1.0.1

- Keep the selected animation visible in standby. Choose motion behaviour separately from the design.
- Use a vertical swing icon and display 8°/15° without changing device commands.
- Recognise compact fan and vane values. Mode images no longer replace the animated panel.

## 1.0.0

- First ClimatePulse dashboard card for Home Assistant.
- Centred temperature controls and compact menus for HVAC mode, fan, swing and presets. Options come from your climate entity.
- Five animations, camera and image support, up to 12 paired sensor tiles and a Danish / English editor.
- Install through HACS as a custom Dashboard repository or use the JavaScript module below.
