[![Release](https://img.shields.io/github/v/release/KartoffelToby/better-thermostat-ui-card?style=for-the-badge&color=009688)](https://github.com/KartoffelToby/better-thermostat-ui-card/releases)
[![Discord](https://img.shields.io/discord/925725316540923914.svg?style=for-the-badge)](https://discord.gg/9BUegWTG3K)
[![hacs_badge](https://img.shields.io/badge/HACS-Default-41BDF5.svg?style=for-the-badge)](https://github.com/hacs/integration)

# UI Card for Better Thermostat

This is a advanced climate card for HA, but with some improvements for the custom [better_thermostat](https://github.com/KartoffelToby/better_thermostat) integration. (you need at least 1.8.0)

Note: The Eco toggle uses the preset-based API introduced in better_thermostat 1.8.0 (preset_mode "eco"). The card will prefer calling `climate.set_preset_mode` with `preset_mode: "eco"` when the preset is available; a fallback to the legacy `better_thermostat.set_eco_mode` service is kept for older installations.

As for now the main improvement is the ability to see the extra status from better_thermostat like if a window open is detected etc.
You can configure the cards as you like, we use the latest HA UI Configuration tool.

## Better Thermostat Normal UI Card

![Normal card — Heating](/assets/3_1.png)
![Normal card — Eco preset](/assets/3_2.png)
![Normal card — Off](/assets/3_3.png)
![Normal card — Window open](/assets/3_4.png)
![Normal card — Door open](/assets/normal_door_open.png)
![Normal card — Idle](/assets/normal_idle.png)
![Normal card — Summer mode](/assets/normal_summer.png)
![Normal card — Heat/Cool dual target](/assets/normal_cool.png)
![Normal card — No heat delivery (BT 2.1)](/assets/normal_no_heat.png)
![Normal card — Valve stuck open (BT 2.1)](/assets/normal_valve_stuck.png)
![Normal card — Suspected open window (BT 2.1)](/assets/normal_suspected_window.png)
![Normal card — Airing finished (BT 2.1)](/assets/normal_airing_finished.png)
![Normal card — Devices released (BT 2.1)](/assets/normal_devices_released.png)
![Normal card — Degraded mode](/assets/3_5.png)
![Normal card — Connection lost](/assets/3_6.png)
![Normal card — Low battery](/assets/3_7.png)
![Normal card — Multiple simultaneous alerts](/assets/normal_multi_alerts.png)
![Normal card — Preset overlay](/assets/3_8.png)
![Normal card — Custom colors](/assets/normal_custom_colors.png)

## Better Thermostat Mini UI Card

![Mini card — Heating](/assets/3_9.png)
![Mini card — Preset overlay](/assets/3_10.png)
![Mini card — Eco preset](/assets/3_11.png)
![Mini card — Off](/assets/3_12.png)
![Mini card — Window open](/assets/3_13.png)
![Mini card — Door open](/assets/mini_door_open.png)
![Mini card — Idle](/assets/3_14.png)
![Mini card — Summer mode](/assets/mini_summer.png)
![Mini card — Heat/Cool dual target](/assets/mini_cool.png)
![Mini card — No heat delivery (BT 2.1)](/assets/mini_no_heat.png)
![Mini card — Valve stuck open (BT 2.1)](/assets/mini_valve_stuck.png)
![Mini card — Suspected open window (BT 2.1)](/assets/mini_suspected_window.png)
![Mini card — Airing finished (BT 2.1)](/assets/mini_airing_finished.png)
![Mini card — Devices released (BT 2.1)](/assets/mini_devices_released.png)
![Mini card — Low battery](/assets/3_15.png)
![Mini card — Connection lost](/assets/3_16.png)
![Mini card — Degraded mode](/assets/3_17.png)
![Mini card — Multiple simultaneous alerts](/assets/mini_multi_alerts.png)
![Mini card — Custom colors](/assets/mini_custom_colors.png)

## Better Thermostat 2.1 malfunction & status indicators

Both the Normal and Mini cards share identical support for Better Thermostat 2.1 attributes (`anomalies`, `trv_anomalies`, `heating_blocked_by`, `airing`, `devices_released`):

- **Malfunctions (critical):** `no_heat_delivery` (*No heat delivery*) and `valve_stuck_open` (*Valve stuck open*) highlight the card in the anomaly color (`--bt-color-anomaly`) with a subtle pulsing border and interactive alert chip/badge targeting the affected TRV entity.
- **Thermal warnings:** `unexpected_rapid_loss` (*Suspected open window*) and `sustained_parasitic_loss` (*Sustained heat loss*) appear as amber alerts alongside the active state.
- **Operational states:** `airing_finished` (window open with `airing: "finished"`), `valve_maintenance`, and `devices_released` are displayed on both cards in matching colors.
- **Multiple alerts:** When several warnings are active simultaneously, the Normal card centers all alert chips above the state label; the Mini card shows the highest-priority alert on the icon badge and any remaining alerts as compact chips on the trailing edge of the header.
- **Warnings config options:** Toggle `disable_anomaly_warning` or preview with `debug_anomaly: true` (or a specific anomaly code such as `"valve_stuck_open"`) in YAML or the visual editor.

## Optional preset temperature control

Enable **Adjust the active preset temperature** under **Interaction** to
edit the temperature of the currently active Better Thermostat preset.
The control follows preset changes and adjusts the thermostat target
directly when no preset is active. If the active preset's number entity is
missing or unavailable, the control blocks edits until it is available.

```yaml
type: custom:better-thermostat-normal-climate-card
entity: climate.living_room
control_active_preset: true
```

For the Mini card, also enable **Show temperature control**
(`show_temperature_control: true`). The option is off by default. Existing
`preset_temperature_entity` settings opt into the new automatic behavior
and can be replaced with `control_active_preset: true`.

## Custom colors

Both cards accept a `colors:` option to recolor HVAC modes (including `off`), `idle`, Better Thermostat presets, and status states (`summer`, `window_open`, `anomaly`, `humidity`) — the dial, icon, mode/preset buttons, badges, and features follow the same colors. Use the color pickers in the visual editor ("Colors" section — clear a picker to restore the default), or set it in YAML. Values are HA theme color tokens (`red`, `deep-orange`, `light-green`, …), RGB tuples (`[255, 0, 128]`), or any raw CSS color as escape hatch:

```yaml
type: custom:better-thermostat-normal-climate-card
entity: climate.living_room
colors:
  heat: deep-orange
  off: blue-grey
  idle: grey
  eco: light-green
  boost: "#ff00ff"
  summer: amber
  window_open: cyan
  anomaly: red
  humidity: light-blue
```

Available keys (19): `auto`, `cool`, `dry`, `fan_only`, `heat`, `heat_cool`, `off`, `idle`, `eco`, `away`, `boost`, `sleep`, `comfort`, `activity`, `home`, `summer`, `window_open`, `anomaly`, `humidity`.

Themes can override the same colors globally via the `--bt-color-<key>` CSS variables (underscores become dashes, e.g. `--bt-color-fan-only`, `--bt-color-window-open`, `--bt-color-anomaly`); the legacy `--bt-state-*` RGB-triplet theme variables keep working as defaults.

## Goals

- [X] Add better_thermostat support for showing the extra status
- [X] Improve the UI for Touch devices
- [X] Show also the Humidity in the UI

## Help wanted!

It would be awsome if you help me to translate this card to other languages.

Create a PR, the Translation is done in json files checkout the en translation [here](https://github.com/KartoffelToby/better-thermostat-ui-card/blob/master/src/localize/languages/en.json)

Please add your language to this list as well while you are making your PR. Put it in alphabetical order and according to [ISO 639-1](https://en.wikipedia.org/wiki/List_of_ISO_639-1_codes).

## Translations

[INLANG Editor](https://fink.inlang.com/github.com/KartoffelToby/better-thermostat-ui-card)

[![inlang status badge](https://badge.inlang.com/?url=github.com/KartoffelToby/better-thermostat-ui-card)](https://fink.inlang.com/github.com/KartoffelToby/better-thermostat-ui-card?ref=badge)

What we have so far:
- en - Reference
- bg
- ca
- cn
- cs
- da
- de
- el
- es
- eu
- fi
- fr
- gl
- hr
- hu
- it
- kr
- lt
- lv
- nl
- no
- pl
- pt
- pt-BR
- ro
- ru
- sk
- sl
- sv
- tr
- uk

## Support me
<a href="https://www.buymeacoffee.com/kartoffeltoby"><img src="https://img.buymeacoffee.com/button-api/?text=Buy me a coffee&emoji=&slug=kartoffeltoby&button_colour=0ac982&font_colour=000000&font_family=Cookie&outline_colour=000000&coffee_colour=ffffff"></a>
