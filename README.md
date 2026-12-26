# Shabbat & Home Cards Suite (`ha-shabbat-home-cards`)

[![HACS Custom](https://img.shields.io/badge/HACS-Custom-41BDF5.svg?style=flat-square)](https://github.com/hacs/integration)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)
[![Cards](https://img.shields.io/badge/Cards-5-blue.svg?style=flat-square)](#included-cards--%D7%94%D7%9B%D7%A8%D7%98%D7%99%D7%A1%D7%99%D7%9D-%D7%91%D7%97%D7%91%D7%99%D7%9C%D7%94)

Zero-dependency, RTL Hebrew & English (`language: "he" | "en"`) custom Lovelace cards for Home Assistant, inspired by classic mechanical Shabbat clocks, countdown AC timers, and smart ceiling fans.

חבילת כרטיסים מותאמים אישית ל-Home Assistant ללא תלויות חיצוניות, עם תמיכה מלאה בעברית (RTL כברירת מחדל) ובאנגלית (`language: "en"`): שעון שבת מכני עם 48 פינים, טיימר מזגן מכני לספירה לאחור, וכרטיס מאוורר תקרה ותאורה מונפש.

![Shabbat & Home Cards Suite Showcase](images/showcase-banner.png)

---

## Included Cards / הכרטיסים בחבילה

| Card Type | Description (EN) | תיאור (HE) |
|---|---|---|
| `custom:shabbat-lights-clock-card` | 48-pin multi-mode Shabbat lights dial (`0=Off`, `1=Morning`, `2=Noon`, `3=Evening`, `4=Night`) with a 6-zone matrix tab and relative Shabbat time rules (`pre_in`, `pre_out`, `post_out`). | שעון תאורה לשבת עם 48 פינים בצבעים לפי מצבים (בוקר/צהריים/ערב/לילה), לשונית מטריצת אזורים (6 אזורים) ולשונית זמנים יחסיים לשבת. |
| `custom:shabbat-fans-clock-card` | Dual-ring 48-pin ceiling fans + fan lights dial per room (outer: fan speed, inner: light), 24h summary tab, and per-room relative Shabbat rules. | שעון מאווררים ותאורה כפול-טבעת לכל חדר (טבעת חיצונית: מהירות מאוורר, פנימית: אור), סיכום 24 שעות וכללים יחסיים לפי חדר. |
| `custom:shabbat-clock-card` | 24-hour 48-pin mechanical Shabbat AC dial (v2: 3 customizable profiles + temperatures + relative Shabbat rules; backwards-compatible with `0`/`1`). | שעון שבת מכני 24 שעות עם 48 פינים למזגן (v2: 3 פרופילי מעלות/מצב/אוורור וזמנים יחסיים לשבת; תאימות לאחור ל־`0`/`1`). |
| `custom:ac-timer-clock-card` | 0–180 minute mechanical countdown dial backed by a native HA `timer.*` entity, live `HH:MM:SS` readout, end-time display, quick chips, and action modes. | חוגת טיימר מכנית (0–180 דקות) מבוססת ישות `timer.*` מובנית, תצוגת ספירה לאחור ושעת סיום, קיצורי דרך ובחירת פעולת סיום. |
| `custom:ceiling-fan-card` | Animated spinning SVG ceiling fan (1–6 speeds, forward/reverse direction, oscillation, breeze/nature modes) + color-temperature light slider & presets. | כרטיס מאוורר תקרה מונפש (1–6 מהירויות, כיוון קיץ/חורף, סיבוב, מצבי רוח) + שליטה בבהירות וטמפרטורת צבע של התאורה. |

---

## Installation / התקנה

### Option 1: HACS (Custom Repository) / התקנה דרך HACS

1. Open **HACS** in Home Assistant → **Frontend** → Menu (`⋮`) → **Custom repositories**.
2. Add the repository URL, select category **Dashboard** (Lovelace), and click **Add**.
3. Search for **Shabbat & Home Cards Suite** and click **Download**.
4. Reload your browser cache (`Ctrl+F5` / `Cmd+Shift+R`).

### Option 2: Manual Installation / התקנה ידנית

1. Copy `dist/ha-shabbat-home-cards.js` (or individual files from `src/`) into your Home Assistant `config/www/` directory.
2. Go to **Settings → Dashboards → Resources** (`⋮`) and add:
   - **URL**: `/local/ha-shabbat-home-cards.js`
   - **Resource type**: `JavaScript Module`

---

## Card 1: `custom:shabbat-clock-card`

![Shabbat Clock Card — Hebrew Dark & English Light](images/shabbat-clock-card.png)

### Example YAML / דוגמת הגדרה

```yaml
type: custom:shabbat-clock-card
mode: shabbat
language: he # or "en"
title: "שעון שבת — מזגן סלון"
pins_entity: input_text.shabbat_ac_pins
clock_mode_entity: input_select.shabbat_ac_clock_mode
hvac_mode_entity: input_select.shabbat_ac_hvac_mode
temp_entity: input_number.shabbat_ac_temp
fan_mode_entity: input_select.shabbat_ac_fan_mode
climate_entity: climate.living_room_ac
enable_entity: input_boolean.shabbat_ac_enabled
issur_melacha_entity: binary_sensor.jewish_calendar_issur_melacha_in_effect
```

### Options / אפשרויות הגדרה

| Key | Type | Default | Description |
|---|---|---|---|
| `mode` | string | `'shabbat'` | `'shabbat'` or `'timer'` (daily 48-pin mode) |
| `language` | string | `'he'` | `'he'` (RTL Hebrew) or `'en'` (LTR English) |
| `title` | string | Auto | Card header title |
| `pins_entity` | string | `input_text.shabbat_ac_pins` | `input_text` storing a 48-char `0`/`1` string |
| `clock_mode_entity` | string | `input_select.shabbat_ac_clock_mode` | `input_select` for Auto / Always On / Always Off |
| `hvac_mode_entity` | string | `input_select.shabbat_ac_hvac_mode` | `input_select` for Cool / Heat / Fan |
| `temp_entity` | string | `input_number.shabbat_ac_temp` | `input_number` for target temperature |
| `fan_mode_entity` | string | `input_select.shabbat_ac_fan_mode` | `input_select` for fan speed |
| `climate_entity` | string | `climate.living_room_ac` | `climate.*` entity used for live ON/OFF status |
| `enable_entity` | string | `input_boolean.shabbat_ac_enabled` | `input_boolean` to enable/disable the Shabbat clock |
| `issur_melacha_entity` | string | `binary_sensor.jewish_calendar_issur_melacha_in_effect` | Binary sensor indicating Shabbat / Yom Tov |

---

## Card 2: `custom:ac-timer-clock-card`

![AC Timer Clock Card — Hebrew Dark & English Light](images/ac-timer-clock-card.png)

### Example YAML / דוגמת הגדרה

```yaml
type: custom:ac-timer-clock-card
language: he # or "en"
title: "טיימר מזגן סלון"
timer_entity: timer.ac_countdown
action_entity: input_select.ac_timer_action
hvac_mode_entity: input_select.ac_timer_hvac_mode
temp_entity: input_number.ac_timer_temp
fan_mode_entity: input_select.ac_timer_fan_mode
climate_entity: climate.living_room_ac
```

### Options / אפשרויות הגדרה

| Key | Type | Default | Description |
|---|---|---|---|
| `language` | string | `'he'` | `'he'` (RTL Hebrew) or `'en'` (LTR English) |
| `title` | string | Auto | Card header title |
| `timer_entity` | string | `timer.ac_countdown` | Native Home Assistant `timer.*` entity |
| `action_entity` | string | `input_select.ac_timer_action` | `input_select` for start/finish action |
| `hvac_mode_entity` | string | `input_select.ac_timer_hvac_mode` | `input_select` for Cool / Heat / Fan |
| `temp_entity` | string | `input_number.ac_timer_temp` | `input_number` for target temperature |
| `fan_mode_entity` | string | `input_select.ac_timer_fan_mode` | `input_select` for fan speed |
| `climate_entity` | string | `climate.living_room_ac` | `climate.*` entity for live AC status |

---

## Card 3: `custom:ceiling-fan-card`

![Ceiling Fan Card — Hebrew Dark & English Light](images/ceiling-fan-card.png)

### Example YAML / דוגמת הגדרה

```yaml
type: custom:ceiling-fan-card
language: he # or "en"
title: "מאוורר חדר שינה"
fan_entity: fan.bedroom_ceiling_fan
light_entity: light.bedroom_ceiling_light
mode_select_entity: select.bedroom_fan_mode # optional
speeds: 6
```

### Options / אפשרויות הגדרה

| Key | Type | Default | Description |
|---|---|---|---|
| `language` | string | `'he'` | `'he'` (RTL Hebrew) or `'en'` (LTR English) |
| `title` | string | Auto | Card header title |
| `fan_entity` | string | **Required** | `fan.*` entity ID |
| `light_entity` | string | `''` | Optional `light.*` entity ID |
| `mode_select_entity` | string | `''` | Optional `select.*` entity for breeze/nature modes |
| `speeds` | number | `6` | Number of discrete fan speed steps |

---

## Home Assistant Packages Setup / הגדרת חבילות YAML

Ready-to-use generic packages are provided under [`packages/`](packages/):

1. [`packages/shabbat_ac_clock.yaml`](packages/shabbat_ac_clock.yaml) — Helpers, `script.shabbat_ac_apply_state`, and 48-pin Shabbat AC schedule automation.
2. [`packages/ac_countdown_timer.yaml`](packages/ac_countdown_timer.yaml) — `timer.ac_countdown`, timer helpers, and `automation.ac_countdown_timer` (automatically disabled during Shabbat/Yom Tov).
3. [`packages/shabbat_fans.yaml`](packages/shabbat_fans.yaml) — Generic Shabbat period fan helpers and automation (Erev Shabbat / Night / Morning / Noon).

### Enabling Packages in `configuration.yaml` / הפעלת Packages

```yaml
homeassistant:
  packages: !include_dir_named packages
```

Copy the desired `.yaml` files into your Home Assistant `config/packages/` folder, replace placeholder entity IDs (`climate.living_room_ac`, `fan.bedroom_ceiling_fan`, `fan.kids_ceiling_fan`) with your own entities, and reload/restart Home Assistant.

---

## License

MIT — see [LICENSE](LICENSE).

---

## v2.0.0 — Tabbed Shabbat Clocks & Relative Shabbat Rules

Two new cards and a v2 upgrade to `custom:shabbat-clock-card` were added:

- **`custom:shabbat-lights-clock-card`** (`src/shabbat-lights-clock-card.js`): 48-pin multi-mode dial (`0=כבוי`, `1=בוקר`, `2=צהריים`, `3=ערב`, `4=לילה`) with tabs for **שעון | מצבים (1–4) | זמנים יחסיים**.
- **`custom:shabbat-fans-clock-card`** (`src/shabbat-fans-clock-card.js`): Dual-ring 48-pin dial (outer: fan speed, inner: fan light) with tabs for **חדר 1 | חדר 2 | חדר 3 | סיכום | זמנים יחסיים** (`room1`, `room2`, `room3`).
- **`custom:shabbat-clock-card` v2** (`src/shabbat-clock-card.js`): Upgraded to support `0=כבוי`, `1..3=פרופילים` with tabs for **שעון | פרופילים ומעלות | זמנים יחסיים**, backwards compatible with legacy `0`/`1`.

Relative rules (`pre_in` / לפני כניסת שבת, `pre_out` / לפני צאת שבת, `post_out` / אחרי צאת שבת) read `sensor.jewish_calendar_upcoming_candle_lighting_2` and `sensor.jewish_calendar_upcoming_havdalah_2` and render visually on the dial.

### Showcase Screenshots (v2.0.0) / צילומי מסך לאפשרויות ולזמנים היחסיים

#### `custom:shabbat-lights-clock-card`
![Shabbat Lights Clock Card — 48-Pin Modes, Zone Matrix & Relative Times](images/shabbat-lights-clock-card.png)

#### `custom:shabbat-fans-clock-card`
![Shabbat Fans & Lights Clock Card — Dual-Ring Dial, Summary & Relative Times](images/shabbat-fans-clock-card.png)

#### `custom:shabbat-clock-card` v2
![Shabbat AC Clock Card v2 — Multi-Profile Dial, Temperatures & Relative Times](images/shabbat-ac-v2-card.png)
