/**
 * Shabbat & Home Cards Suite (ha-shabbat-home-cards)
 * Combined HACS bundle: shabbat-clock-card, ac-timer-clock-card, ceiling-fan-card
 * License: MIT
 */

// === shabbat-clock-card.js ===
(() => {
/**
 * Shabbat Clock Card — Zero-dependency mechanical timer dial Web Component
 * Physical 24-hour 48-pin mechanical timer dial for Home Assistant.
 * Supports RTL Hebrew (default) and English (language: "en").
 */

const HVAC_COLORS = {
  'קירור': '#2196f3',
  'חימום': '#ff7043',
  'אוורור': '#26a69a',
  cool: '#2196f3',
  heat: '#ff7043',
  fan_only: '#26a69a',
};

const HVAC_OPTIONS = ['קירור', 'חימום', 'אוורור'];
const FAN_OPTIONS = ['נמוך', 'בינוני', 'גבוה', 'טורבו'];
const SHABBAT_MODES = ['שעון אוטומטי', 'דלוק קבוע', 'כבוי קבוע'];
const TIMER_MODES = ['כבוי', 'חד-פעמי', 'יומי חוזר', 'דלוק קבוע'];

const I18N = {
  he: {
    defaultShabbatTitle: 'שעון שבת — מזגן סלון',
    defaultTimerTitle: 'טיימר יומי — מזגן סלון',
    noData: 'אין נתונים',
    noHours: 'אין שעות מוגדרות',
    alwaysOn24: 'דלוק קבוע (24 שעות)',
    shabbatActive: 'שבת / חג פעיל',
    weekday: 'יום חול',
    enableTooltip: 'הפעלה/השבתה של שעון השבת',
    enabled: 'פעיל',
    disabled: 'מושבת',
    summerPreset: 'שבת קיץ',
    winterPreset: 'שבת חורף',
    clearAll: 'נקה הכל',
    quick30m: '+30 דק׳',
    quick1h: '+שעה',
    quick2h: '+שעתיים',
    quick3h: '+3 שעות',
    dialAria: 'שעון שבת 24 שעות',
    acOn: 'פועל',
    acOff: 'כבוי',
    tempDownAria: 'הורד טמפרטורה',
    tempUpAria: 'העלה טמפרטורה',
    slotPrefix: 'משבצת',
    slotOn: 'דלוק',
    slotOff: 'כבוי',
    hoverPrompt: 'לחץ או גרור על הפינים לבחירת שעות',
    clockModeAria: 'מצב שעון',
    hvacAria: 'מצב פעולה',
    fanAria: 'עוצמת אוורור',
    hvacLabels: { 'קירור': 'קירור', 'חימום': 'חימום', 'אוורור': 'אוורור' },
    fanLabels: { 'נמוך': 'נמוך', 'בינוני': 'בינוני', 'גבוה': 'גבוה', 'טורבו': 'טורבו' },
    modeLabels: {
      'שעון אוטומטי': 'שעון אוטומטי',
      'דלוק קבוע': 'דלוק קבוע',
      'כבוי קבוע': 'כבוי קבוע',
      'כבוי': 'כבוי',
      'חד-פעמי': 'חד-פעמי',
      'יומי חוזר': 'יומי חוזר',
    },
  },
  en: {
    defaultShabbatTitle: 'Shabbat Clock — Living Room AC',
    defaultTimerTitle: 'Daily Timer — Living Room AC',
    noData: 'No data',
    noHours: 'No hours scheduled',
    alwaysOn24: 'Always On (24 hours)',
    shabbatActive: 'Shabbat / Yom Tov',
    weekday: 'Weekday',
    enableTooltip: 'Enable / disable Shabbat clock',
    enabled: 'Enabled',
    disabled: 'Disabled',
    summerPreset: 'Summer Shabbat',
    winterPreset: 'Winter Shabbat',
    clearAll: 'Clear All',
    quick30m: '+30m',
    quick1h: '+1h',
    quick2h: '+2h',
    quick3h: '+3h',
    dialAria: '24-hour Shabbat timer dial',
    acOn: 'On',
    acOff: 'Off',
    tempDownAria: 'Decrease temperature',
    tempUpAria: 'Increase temperature',
    slotPrefix: 'Slot',
    slotOn: 'On',
    slotOff: 'Off',
    hoverPrompt: 'Click or drag pins to schedule hours',
    clockModeAria: 'Clock mode',
    hvacAria: 'HVAC mode',
    fanAria: 'Fan speed',
    hvacLabels: { 'קירור': 'Cool', 'חימום': 'Heat', 'אוורור': 'Fan' },
    fanLabels: { 'נמוך': 'Low', 'בינוני': 'Mid', 'גבוה': 'High', 'טורבו': 'Turbo' },
    modeLabels: {
      'שעון אוטומטי': 'Auto Clock',
      'דלוק קבוע': 'Always On',
      'כבוי קבוע': 'Always Off',
      'כבוי': 'Off',
      'חד-פעמי': 'One-time',
      'יומי חוזר': 'Daily Repeat',
    },
  },
};

function pad2(n) {
  return String(n).padStart(2, '0');
}

function slotToTime(slot, isEnd = false) {
  if (isEnd && slot === 48) return '24:00';
  const s = ((slot % 48) + 48) % 48;
  const h = Math.floor(s / 2);
  const m = s % 2 === 1 ? 30 : 0;
  return `${pad2(h)}:${pad2(m)}`;
}

function computeRanges(pinsStr, t = I18N.he) {
  if (!pinsStr || pinsStr.length !== 48) return t.noData;
  if (!pinsStr.includes('1')) return t.noHours;
  if (!pinsStr.includes('0')) return t.alwaysOn24;
  const ranges = [];
  let start = null;
  for (let i = 0; i < 48; i++) {
    if (pinsStr[i] === '1' && start === null) {
      start = i;
    } else if (pinsStr[i] === '0' && start !== null) {
      ranges.push(`${slotToTime(start)}–${slotToTime(i, true)}`);
      start = null;
    }
  }
  if (start !== null) {
    ranges.push(`${slotToTime(start)}–24:00`);
  }
  return ranges.join(' · ');
}

function buildPresetPins(ranges) {
  const arr = new Array(48).fill('0');
  for (const [s, e] of ranges) {
    for (let i = s; i < e; i++) {
      arr[((i % 48) + 48) % 48] = '1';
    }
  }
  return arr.join('');
}

// Presets: summer Shabbat (18:00-23:00 & 09:30-18:00), winter Shabbat (17:00-22:30, 08:00-12:00, 14:00-17:00)
const PRESET_SUMMER = buildPresetPins([[36, 46], [19, 36]]);
const PRESET_WINTER = buildPresetPins([[34, 45], [16, 24], [28, 34]]);
const PRESET_CLEAR = '0'.repeat(48);

class ShabbatClockCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._config = {};
    this._hass = null;
    this._dragging = false;
    this._paintVal = '1';
    this._lastSlot = null;
    this._draftPins = null;
    this._hoverSlot = null;
    this._timer = null;
    this._lastRenderKey = null;
    this._renderedOnce = false;
  }

  static getStubConfig() {
    return {
      mode: 'shabbat',
      title: 'שעון שבת — מזגן סלון',
    };
  }

  setConfig(config) {
    const mode = config.mode === 'timer' ? 'timer' : 'shabbat';
    const lang = config.language === 'en' ? 'en' : 'he';
    const t = I18N[lang];
    this._config = {
      mode,
      language: lang,
      title: config.title || (mode === 'timer' ? t.defaultTimerTitle : t.defaultShabbatTitle),
      pins_entity: config.pins_entity || (mode === 'timer' ? 'input_text.ac_timer_pins' : 'input_text.shabbat_ac_pins'),
      clock_mode_entity: config.clock_mode_entity || (mode === 'timer' ? 'input_select.ac_timer_clock_mode' : 'input_select.shabbat_ac_clock_mode'),
      hvac_mode_entity: config.hvac_mode_entity || (mode === 'timer' ? 'input_select.ac_timer_hvac_mode' : 'input_select.shabbat_ac_hvac_mode'),
      temp_entity: config.temp_entity || (mode === 'timer' ? 'input_number.ac_timer_temp' : 'input_number.shabbat_ac_temp'),
      fan_mode_entity: config.fan_mode_entity || (mode === 'timer' ? 'input_select.ac_timer_fan_mode' : 'input_select.shabbat_ac_fan_mode'),
      climate_entity: config.climate_entity || 'climate.living_room_ac',
      enable_entity: config.enable_entity || 'input_boolean.shabbat_ac_enabled',
      issur_melacha_entity: config.issur_melacha_entity || 'binary_sensor.jewish_calendar_issur_melacha_in_effect',
    };
    this._lastRenderKey = null;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._dragging) {
      this._render();
    }
  }

  connectedCallback() {
    this._timer = setInterval(() => {
      if (!this._dragging && this._hass) {
        this._lastRenderKey = null;
        this._render();
      }
    }, 30000);
    if (this._hass) this._render();
  }

  disconnectedCallback() {
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
  }

  getCardSize() {
    return 7;
  }

  getGridOptions() {
    return {
      columns: 12,
      min_columns: 6,
      rows: 'auto',
    };
  }

  _state(entityId, fallback = '') {
    if (!this._hass || !entityId || !this._hass.states[entityId]) return fallback;
    return this._hass.states[entityId].state;
  }

  _getPins() {
    if (this._draftPins) return this._draftPins;
    const raw = this._state(this._config.pins_entity, '');
    if (/^[01]{48}$/.test(raw)) return raw;
    return '0'.repeat(48);
  }

  _call(domain, service, data) {
    if (!this._hass) return;
    this._hass.callService(domain, service, data);
  }

  _commitPins(pinsStr) {
    this._call('input_text', 'set_value', {
      entity_id: this._config.pins_entity,
      value: pinsStr,
    });
  }

  _getCurrentSlot() {
    const now = new Date();
    return now.getHours() * 2 + (now.getMinutes() >= 30 ? 1 : 0);
  }

  _slotFromPointer(e, svgEl) {
    const rect = svgEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    // 00:00 is at top (-90 deg), clockwise
    let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
    if (deg < 0) deg += 360;
    return Math.floor((deg / 360) * 48) % 48;
  }

  _hvacIconSvg(hvacLabel, isOn, color) {
    const stroke = isOn ? color : 'var(--secondary-text-color, #9e9e9e)';
    if (hvacLabel === 'חימום') {
      return `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2c1.5 3.5 4 5.5 4 9a4 4 0 1 1-8 0c0-1.6.6-3.1 1.5-4.3.2 1.3 1 2.3 2 2.3 0-2.5.5-4.8.5-7z"/></svg>`;
    }
    if (hvacLabel === 'אוורור') {
      return `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round"><path d="M12 12c0-3 2.5-5 5-5 1.8 0 3 1.2 3 2.8 0 1.8-1.5 2.2-3 2.2H12z"/><path d="M12 12c3 0 5 2.5 5 5 0 1.8-1.2 3-2.8 3-1.8 0-2.2-1.5-2.2-3V12z"/><path d="M12 12c0 3-2.5 5-5 5-1.8 0-3-1.2-3-2.8 0-1.8 1.5-2.2 3-2.2h5z"/><path d="M12 12c-3 0-5-2.5-5-5 0-1.8 1.2-3 2.8-3 1.8 0 2.2 1.5 2.2 3v5z"/></svg>`;
    }
    // cool / snowflake
    return `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round"><path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1"/></svg>`;
  }

  _buildDialSvg(pins, activeColor, currentSlot) {
    const cx = 160;
    const cy = 160;
    const now = new Date();
    const nowHours = now.getHours() + now.getMinutes() / 60;
    const handAngle = ((nowHours / 24) * 360 - 90) * (Math.PI / 180);
    const hx = cx + Math.cos(handAngle) * 72;
    const hy = cy + Math.sin(handAngle) * 72;

    let pinsSvg = '';
    for (let i = 0; i < 48; i++) {
      const angleDeg = (i / 48) * 360 - 90;
      const rad = (angleDeg * Math.PI) / 180;
      const isOn = pins[i] === '1';
      const isCurrent = i === currentSlot;
      const isHovered = this._hoverSlot === i;

      const rInner = isOn ? 105 : 95;
      const rOuter = isOn ? 131 : 107;
      const x1 = cx + Math.cos(rad) * rInner;
      const y1 = cy + Math.sin(rad) * rInner;
      const x2 = cx + Math.cos(rad) * rOuter;
      const y2 = cy + Math.sin(rad) * rOuter;

      const pinColor = isOn ? activeColor : 'var(--divider-color, rgba(128,128,128,0.35))';
      const strokeW = isOn ? 6.5 : 4.5;

      pinsSvg += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${pinColor}" stroke-width="${strokeW}" stroke-linecap="round" class="pin" data-slot="${i}" />`;

      if (isCurrent || isHovered) {
        const rx = cx + Math.cos(rad) * 139;
        const ry = cy + Math.sin(rad) * 139;
        const dotColor = isHovered ? '#ffca28' : activeColor;
        pinsSvg += `<circle cx="${rx.toFixed(1)}" cy="${ry.toFixed(1)}" r="${isCurrent ? 3.5 : 2.8}" fill="${dotColor}" />`;
      }
    }

    let ticksSvg = '';
    for (let h = 0; h < 24; h++) {
      const angleDeg = (h / 24) * 360 - 90;
      const rad = (angleDeg * Math.PI) / 180;
      const tx1 = cx + Math.cos(rad) * 89;
      const ty1 = cy + Math.sin(rad) * 89;
      const tx2 = cx + Math.cos(rad) * 93;
      const ty2 = cy + Math.sin(rad) * 93;
      ticksSvg += `<line x1="${tx1.toFixed(1)}" y1="${ty1.toFixed(1)}" x2="${tx2.toFixed(1)}" y2="${ty2.toFixed(1)}" stroke="var(--secondary-text-color, #888)" stroke-width="${h % 6 === 0 ? 1.8 : 1}" opacity="0.7" />`;

      const lx = cx + Math.cos(rad) * 77;
      const ly = cy + Math.sin(rad) * 77;
      const isMajor = h % 3 === 0;
      ticksSvg += `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="${isMajor ? 10.5 : 8.5}" font-weight="${isMajor ? '700' : '500'}" fill="var(--secondary-text-color, #888)" opacity="${isMajor ? '0.95' : '0.65'}">${pad2(h)}</text>`;
    }

    return `
      <svg class="dial-svg" viewBox="0 0 320 320" aria-label="${I18N[this._config.language || 'he'].dialAria}">
        <circle cx="${cx}" cy="${cy}" r="144" fill="var(--secondary-background-color, rgba(128,128,128,0.08))" stroke="var(--divider-color, rgba(128,128,128,0.22))" stroke-width="1.5" />
        <circle cx="${cx}" cy="${cy}" r="102" fill="var(--card-background-color, #fff)" stroke="var(--divider-color, rgba(128,128,128,0.25))" stroke-width="1.5" />
        ${ticksSvg}
        ${pinsSvg}
        <line x1="${cx}" y1="${cy}" x2="${hx.toFixed(1)}" y2="${hy.toFixed(1)}" stroke="${activeColor}" stroke-width="2" stroke-linecap="round" opacity="0.45" />
        <circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="3" fill="${activeColor}" opacity="0.8" />
        <circle cx="${cx}" cy="${cy}" r="58" fill="var(--card-background-color, #fff)" stroke="var(--divider-color, rgba(128,128,128,0.25))" stroke-width="1.5" />
      </svg>
    `;
  }

  _render() {
    if (!this._hass || !this._config.pins_entity) return;

    const pins = this._getPins();
    const clockMode = this._state(this._config.clock_mode_entity, this._config.mode === 'timer' ? 'כבוי' : 'שעון אוטומטי');
    const hvacLabel = this._state(this._config.hvac_mode_entity, 'קירור');
    const fanLabel = this._state(this._config.fan_mode_entity, 'בינוני');
    const tempVal = parseInt(this._state(this._config.temp_entity, '23'), 10) || 23;
    const climateState = this._state(this._config.climate_entity, 'off');
    const enabledState = this._state(this._config.enable_entity, 'on');
    const issurState = this._state(this._config.issur_melacha_entity, 'off');
    const currentSlot = this._getCurrentSlot();

    const lang = this._config.language || 'he';
    const t = I18N[lang];

    const renderKey = [
      pins, clockMode, hvacLabel, fanLabel, tempVal, climateState,
      enabledState, issurState, currentSlot, this._hoverSlot ?? '', lang
    ].join('|');

    if (this._renderedOnce && renderKey === this._lastRenderKey) return;
    this._lastRenderKey = renderKey;
    this._renderedOnce = true;

    const activeColor = HVAC_COLORS[hvacLabel] || '#2196f3';
    const acIsOn = climateState && climateState !== 'off' && climateState !== 'unavailable' && climateState !== 'unknown';
    const isShabbat = this._config.mode === 'shabbat';
    const modeOptions = isShabbat ? SHABBAT_MODES : TIMER_MODES;
    const rangesText = computeRanges(pins, t);
    const dialSvg = this._buildDialSvg(pins, activeColor, currentSlot);

    const statusBadge = isShabbat
      ? `<span class="badge ${issurState === 'on' ? 'badge-active' : 'badge-muted'}">${issurState === 'on' ? t.shabbatActive : t.weekday}</span>`
      : `<span class="badge ${clockMode !== 'כבוי' ? 'badge-active' : 'badge-muted'}">${t.modeLabels[clockMode] || clockMode}</span>`;

    const enableToggleHtml = isShabbat
      ? `<button class="toggle-btn ${enabledState === 'on' ? 'on' : 'off'}" data-action="toggle-enable" title="${t.enableTooltip}">
          <span class="dot"></span>
          <span>${enabledState === 'on' ? t.enabled : t.disabled}</span>
        </button>`
      : '';

    const bottomActionsHtml = isShabbat
      ? `<div class="section-row">
          <button class="action-chip" data-preset="summer">${t.summerPreset}</button>
          <button class="action-chip" data-preset="winter">${t.winterPreset}</button>
          <button class="action-chip danger" data-preset="clear">${t.clearAll}</button>
        </div>`
      : `<div class="section-row">
          <button class="action-chip" data-quick="1">${t.quick30m}</button>
          <button class="action-chip" data-quick="2">${t.quick1h}</button>
          <button class="action-chip" data-quick="4">${t.quick2h}</button>
          <button class="action-chip" data-quick="6">${t.quick3h}</button>
          <button class="action-chip danger" data-quick="0">${t.clearAll}</button>
        </div>`;

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          direction: ${lang === 'he' ? 'rtl' : 'ltr'};
          font-family: var(--paper-font-body1_-_font-family, system-ui, -apple-system, sans-serif);
          color: var(--primary-text-color, #212121);
        }
        ha-card {
          padding: 14px 16px 16px;
          border-radius: var(--ha-card-border-radius, 14px);
          background: var(--card-background-color, #fff);
          box-shadow: var(--ha-card-box-shadow, 0 2px 8px rgba(0,0,0,0.08));
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          flex-wrap: wrap;
        }
        .title-wrap {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .title {
          font-size: 1.05rem;
          font-weight: 700;
        }
        .badge {
          font-size: 0.75rem;
          font-weight: 600;
          padding: 3px 9px;
          border-radius: 999px;
        }
        .badge-active {
          background: color-mix(in srgb, ${activeColor} 18%, transparent);
          color: ${activeColor};
        }
        .badge-muted {
          background: var(--secondary-background-color, rgba(128,128,128,0.12));
          color: var(--secondary-text-color, #757575);
        }
        .toggle-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          border: 1px solid var(--divider-color, rgba(128,128,128,0.3));
          background: var(--secondary-background-color, rgba(128,128,128,0.1));
          color: var(--primary-text-color);
          border-radius: 999px;
          padding: 4px 11px;
          font-size: 0.78rem;
          font-weight: 600;
          cursor: pointer;
        }
        .toggle-btn.on .dot {
          background: #4caf50;
          box-shadow: 0 0 6px #4caf50;
        }
        .toggle-btn.off .dot {
          background: #9e9e9e;
        }
        .toggle-btn .dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
        }

        .dial-wrap {
          position: relative;
          width: 100%;
          max-width: 310px;
          margin: 0 auto;
          aspect-ratio: 1 / 1;
          user-select: none;
          -webkit-user-select: none;
        }
        .dial-svg {
          width: 100%;
          height: 100%;
          display: block;
          touch-action: none;
          cursor: pointer;
        }
        .pin {
          transition: stroke 0.12s ease;
        }
        .center-readout {
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          width: 106px;
          height: 106px;
          border-radius: 50%;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 2px;
          pointer-events: none;
        }
        .center-state {
          font-size: 0.75rem;
          font-weight: 700;
          color: ${acIsOn ? activeColor : 'var(--secondary-text-color, #888)'};
        }
        .temp-row {
          display: flex;
          align-items: center;
          gap: 4px;
          pointer-events: auto;
        }
        .temp-btn {
          width: 24px;
          height: 24px;
          border-radius: 50%;
          border: 1px solid var(--divider-color, rgba(128,128,128,0.35));
          background: var(--secondary-background-color, rgba(128,128,128,0.12));
          color: var(--primary-text-color);
          font-size: 0.95rem;
          font-weight: 700;
          line-height: 1;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 0;
        }
        .temp-btn:active {
          transform: scale(0.92);
        }
        .temp-val {
          font-size: 1.15rem;
          font-weight: 800;
          min-width: 36px;
          text-align: center;
          direction: ltr;
        }
        .hover-hint {
          text-align: center;
          font-size: 0.78rem;
          color: var(--secondary-text-color);
          min-height: 1.1em;
        }
        .ranges-box {
          text-align: center;
          font-size: 0.82rem;
          font-weight: 600;
          padding: 6px 10px;
          border-radius: 10px;
          background: var(--secondary-background-color, rgba(128,128,128,0.08));
          color: var(--primary-text-color);
          direction: ${lang === 'he' ? 'rtl' : 'ltr'};
        }
        .selector-group {
          display: flex;
          background: var(--secondary-background-color, rgba(128,128,128,0.12));
          border-radius: 10px;
          padding: 3px;
          gap: 3px;
        }
        .sel-btn {
          flex: 1;
          border: none;
          background: transparent;
          color: var(--secondary-text-color);
          font-size: 0.78rem;
          font-weight: 600;
          padding: 7px 4px;
          border-radius: 8px;
          cursor: pointer;
          transition: background 0.15s, color 0.15s;
        }
        .sel-btn.active {
          background: ${activeColor};
          color: #fff;
          box-shadow: 0 1px 4px rgba(0,0,0,0.18);
        }
        .pills-grid {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          gap: 8px;
        }
        .pill-group {
          display: flex;
          gap: 4px;
          flex-wrap: wrap;
        }
        .pill {
          border: 1px solid var(--divider-color, rgba(128,128,128,0.3));
          background: transparent;
          color: var(--primary-text-color);
          border-radius: 999px;
          padding: 4px 10px;
          font-size: 0.76rem;
          font-weight: 600;
          cursor: pointer;
        }
        .pill.active {
          background: color-mix(in srgb, ${activeColor} 20%, transparent);
          border-color: ${activeColor};
          color: ${activeColor};
        }
        .section-row {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          justify-content: center;
        }
        .action-chip {
          border: 1px solid var(--divider-color, rgba(128,128,128,0.3));
          background: var(--secondary-background-color, rgba(128,128,128,0.08));
          color: var(--primary-text-color);
          border-radius: 8px;
          padding: 6px 10px;
          font-size: 0.76rem;
          font-weight: 600;
          cursor: pointer;
        }
        .action-chip:active {
          transform: scale(0.96);
        }
        .action-chip.danger {
          color: #e53935;
          border-color: rgba(229,57,53,0.35);
        }
      </style>
      <ha-card>
        <div class="header">
          <div class="title-wrap">
            <span class="title">${this._config.title}</span>
            ${statusBadge}
          </div>
          ${enableToggleHtml}
        </div>

        <div class="dial-wrap">
          ${dialSvg}
          <div class="center-readout">
            ${this._hvacIconSvg(hvacLabel, acIsOn, activeColor)}
            <div class="center-state">${acIsOn ? t.acOn : t.acOff}</div>
            <div class="temp-row">
              <button class="temp-btn" data-temp="-1" aria-label="${t.tempDownAria}">−</button>
              <span class="temp-val">${tempVal}°</span>
              <button class="temp-btn" data-temp="1" aria-label="${t.tempUpAria}">+</button>
            </div>
          </div>
        </div>

        <div class="hover-hint">
          ${this._hoverSlot !== null ? `${t.slotPrefix}: ${slotToTime(this._hoverSlot)}–${slotToTime(this._hoverSlot + 1, true)} (${pins[this._hoverSlot] === '1' ? t.slotOn : t.slotOff})` : t.hoverPrompt}
        </div>

        <div class="ranges-box">${rangesText}</div>

        <div class="selector-group" role="group" aria-label="${t.clockModeAria}">
          ${modeOptions.map((opt) => `<button class="sel-btn ${clockMode === opt ? 'active' : ''}" data-clock-mode="${opt}">${t.modeLabels[opt] || opt}</button>`).join('')}
        </div>

        <div class="pills-grid">
          <div class="pill-group" aria-label="${t.hvacAria}">
            ${HVAC_OPTIONS.map((opt) => `<button class="pill ${hvacLabel === opt ? 'active' : ''}" data-hvac="${opt}">${t.hvacLabels[opt] || opt}</button>`).join('')}
          </div>
          <div class="pill-group" aria-label="${t.fanAria}">
            ${FAN_OPTIONS.map((opt) => `<button class="pill ${fanLabel === opt ? 'active' : ''}" data-fan="${opt}">${t.fanLabels[opt] || opt}</button>`).join('')}
          </div>
        </div>

        ${bottomActionsHtml}
      </ha-card>
    `;

    this._attachListeners();
  }

  _attachListeners() {
    const root = this.shadowRoot;
    const svg = root.querySelector('.dial-svg');
    if (svg) {
      svg.addEventListener('pointerdown', (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        e.preventDefault();
        svg.setPointerCapture(e.pointerId);
        const slot = this._slotFromPointer(e, svg);
        const curPins = this._getPins().split('');
        this._paintVal = curPins[slot] === '1' ? '0' : '1';
        curPins[slot] = this._paintVal;
        this._draftPins = curPins.join('');
        this._dragging = true;
        this._lastSlot = slot;
        this._hoverSlot = slot;
        this._render();
      });

      svg.addEventListener('pointermove', (e) => {
        const slot = this._slotFromPointer(e, svg);
        if (!this._dragging) {
          if (this._hoverSlot !== slot) {
            this._hoverSlot = slot;
            this._render();
          }
          return;
        }
        if (slot !== this._lastSlot && this._draftPins) {
          const arr = this._draftPins.split('');
          // Fill along shortest circular path between _lastSlot and slot
          let diff = (slot - this._lastSlot + 48) % 48;
          if (diff > 24) diff -= 48;
          const step = diff >= 0 ? 1 : -1;
          let cur = this._lastSlot;
          while (cur !== slot) {
            cur = (cur + step + 48) % 48;
            arr[cur] = this._paintVal;
          }
          this._draftPins = arr.join('');
          this._lastSlot = slot;
          this._hoverSlot = slot;
          this._render();
        }
      });

      const finishDrag = () => {
        if (!this._dragging) return;
        const finalPins = this._draftPins;
        this._dragging = false;
        this._lastSlot = null;
        this._draftPins = null;
        if (finalPins) {
          this._commitPins(finalPins);
        }
        this._render();
      };

      svg.addEventListener('pointerup', finishDrag);
      svg.addEventListener('pointercancel', finishDrag);
      svg.addEventListener('pointerleave', () => {
        if (!this._dragging && this._hoverSlot !== null) {
          this._hoverSlot = null;
          this._render();
        }
      });
    }

    root.querySelectorAll('[data-temp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const delta = parseInt(btn.getAttribute('data-temp'), 10);
        const cur = parseInt(this._state(this._config.temp_entity, '23'), 10) || 23;
        const next = Math.min(30, Math.max(16, cur + delta));
        if (next !== cur) {
          this._call('input_number', 'set_value', {
            entity_id: this._config.temp_entity,
            value: next,
          });
        }
      });
    });

    root.querySelectorAll('[data-clock-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._call('input_select', 'select_option', {
          entity_id: this._config.clock_mode_entity,
          option: btn.getAttribute('data-clock-mode'),
        });
      });
    });

    root.querySelectorAll('[data-hvac]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._call('input_select', 'select_option', {
          entity_id: this._config.hvac_mode_entity,
          option: btn.getAttribute('data-hvac'),
        });
      });
    });

    root.querySelectorAll('[data-fan]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._call('input_select', 'select_option', {
          entity_id: this._config.fan_mode_entity,
          option: btn.getAttribute('data-fan'),
        });
      });
    });

    const toggleBtn = root.querySelector('[data-action="toggle-enable"]');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        this._call('input_boolean', 'toggle', {
          entity_id: this._config.enable_entity,
        });
      });
    }

    root.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = btn.getAttribute('data-preset');
        const val = p === 'summer' ? PRESET_SUMMER : p === 'winter' ? PRESET_WINTER : PRESET_CLEAR;
        this._commitPins(val);
      });
    });

    root.querySelectorAll('[data-quick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const count = parseInt(btn.getAttribute('data-quick'), 10);
        if (count === 0) {
          this._commitPins(PRESET_CLEAR);
          return;
        }
        const arr = this._getPins().split('');
        const startSlot = this._getCurrentSlot();
        for (let k = 0; k < count; k++) {
          arr[(startSlot + k) % 48] = '1';
        }
        this._commitPins(arr.join(''));
        const curMode = this._state(this._config.clock_mode_entity, 'כבוי');
        if (curMode === 'כבוי') {
          this._call('input_select', 'select_option', {
            entity_id: this._config.clock_mode_entity,
            option: 'חד-פעמי',
          });
        }
      });
    });
  }
}

if (!customElements.get('shabbat-clock-card')) {
  customElements.define('shabbat-clock-card', ShabbatClockCard);
}

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === 'shabbat-clock-card')) {
  window.customCards.push({
    type: 'shabbat-clock-card',
    name: 'שעון שבת מכני',
    description: 'שעון שבת 24 שעות עם 48 פינים לבחירה בגרירה או לחיצה',
  });
}
})();

// === ac-timer-clock-card.js ===
(() => {
/**
 * AC Timer Clock Card — Zero-dependency mechanical countdown dial Web Component
 * Supports RTL Hebrew (default) and English (language: "en").
 */

const HVAC_COLORS = {
  'קירור': '#2196f3',
  'חימום': '#ff7043',
  'אוורור': '#26a69a',
  cool: '#2196f3',
  heat: '#ff7043',
  fan_only: '#26a69a',
};

const HVAC_OPTIONS = ['קירור', 'חימום', 'אוורור'];
const FAN_OPTIONS = ['נמוך', 'בינוני', 'גבוה', 'טורבו'];
const ACTION_OPTIONS = ['הפעל עכשיו וכבה בסיום', 'כבה בסיום', 'הדלק בסיום'];

const I18N = {
  he: {
    defaultTitle: 'טיימר מזגן סלון',
    idle: 'כבוי',
    active: 'פעיל',
    paused: 'מושהה',
    endsAt: (t) => `יסתיים ב-${t}`,
    selectedDur: (m) => `משך נבחר: ${m} דק׳`,
    start: '▶ הפעל',
    resume: '▶ המשך',
    pause: '⏸ השהה',
    cancel: '⏹ בטל',
    plus15: '+15 דק׳',
    chips: [
      { label: '15 דק׳', min: 15 },
      { label: '30 דק׳', min: 30 },
      { label: '45 דק׳', min: 45 },
      { label: 'שעה', min: 60 },
      { label: 'שעה וחצי', min: 90 },
      { label: 'שעתיים', min: 120 },
      { label: '3 שעות', min: 180 },
    ],
    hvacLabels: { 'קירור': 'קירור', 'חימום': 'חימום', 'אוורור': 'אוורור' },
    fanLabels: { 'נמוך': 'נמוך', 'בינוני': 'בינוני', 'גבוה': 'גבוה', 'טורבו': 'טורבו' },
    actionLabels: {
      'הפעל עכשיו וכבה בסיום': 'הפעל עכשיו וכבה בסיום',
      'כבה בסיום': 'כבה בסיום',
      'הדלק בסיום': 'הדלק בסיום',
    },
  },
  en: {
    defaultTitle: 'Living Room AC Timer',
    idle: 'Idle',
    active: 'Running',
    paused: 'Paused',
    endsAt: (t) => `Ends at ${t}`,
    selectedDur: (m) => `Selected: ${m} min`,
    start: '▶ Start',
    resume: '▶ Resume',
    pause: '⏸ Pause',
    cancel: '⏹ Cancel',
    plus15: '+15m',
    chips: [
      { label: '15m', min: 15 },
      { label: '30m', min: 30 },
      { label: '45m', min: 45 },
      { label: '1h', min: 60 },
      { label: '1.5h', min: 90 },
      { label: '2h', min: 120 },
      { label: '3h', min: 180 },
    ],
    hvacLabels: { 'קירור': 'Cool', 'חימום': 'Heat', 'אוורור': 'Fan' },
    fanLabels: { 'נמוך': 'Low', 'בינוני': 'Mid', 'גבוה': 'High', 'טורבו': 'Turbo' },
    actionLabels: {
      'הפעל עכשיו וכבה בסיום': 'On now, Off at end',
      'כבה בסיום': 'Off at end',
      'הדלק בסיום': 'On at end',
    },
  },
};

function pad2(n) {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

function parseHmsToSeconds(hms) {
  if (!hms || typeof hms !== 'string') return 0;
  const parts = hms.split(':').map((x) => parseInt(x, 10) || 0);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

function formatSecondsHms(sec) {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return `${pad2(h)}:${pad2(m)}:${pad2(rem)}`;
}

class AcTimerClockCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._config = {};
    this._hass = null;
    this._selectedMinutes = 60;
    this._dragging = false;
    this._tickInterval = null;
    this._lastRenderKey = null;
    this._renderedOnce = false;
  }

  static getStubConfig() {
    return {
      title: 'טיימר מזגן סלון',
      timer_entity: 'timer.ac_countdown',
    };
  }

  setConfig(config) {
    const lang = config.language === 'en' ? 'en' : 'he';
    const t = I18N[lang];
    this._config = {
      language: lang,
      title: config.title || t.defaultTitle,
      timer_entity: config.timer_entity || 'timer.ac_countdown',
      action_entity: config.action_entity || 'input_select.ac_timer_action',
      hvac_mode_entity: config.hvac_mode_entity || 'input_select.ac_timer_hvac_mode',
      temp_entity: config.temp_entity || 'input_number.ac_timer_temp',
      fan_mode_entity: config.fan_mode_entity || 'input_select.ac_timer_fan_mode',
      climate_entity: config.climate_entity || 'climate.living_room_ac',
    };
    this._lastRenderKey = null;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._dragging) this._render();
  }

  connectedCallback() {
    this._tickInterval = setInterval(() => {
      if (!this._dragging && this._hass) {
        const st = this._timerStateObj();
        if (st && st.state === 'active') {
          this._updateLiveReadout();
        }
      }
    }, 1000);
    if (this._hass) this._render();
  }

  disconnectedCallback() {
    if (this._tickInterval) {
      clearInterval(this._tickInterval);
      this._tickInterval = null;
    }
  }

  getCardSize() {
    return 7;
  }

  getGridOptions() {
    return {
      columns: 12,
      min_columns: 6,
      rows: 'auto',
    };
  }

  _state(entityId, fallback = '') {
    if (!this._hass || !entityId || !this._hass.states[entityId]) return fallback;
    return this._hass.states[entityId].state;
  }

  _timerStateObj() {
    if (!this._hass || !this._config.timer_entity) return null;
    return this._hass.states[this._config.timer_entity] || null;
  }

  _getRemainingSeconds() {
    const obj = this._timerStateObj();
    if (!obj) return this._selectedMinutes * 60;
    if (obj.state === 'active') {
      const fin = obj.attributes?.finishes_at;
      if (fin) {
        const diff = (new Date(fin).getTime() - Date.now()) / 1000;
        return Math.max(0, Math.round(diff));
      }
      return parseHmsToSeconds(obj.attributes?.remaining);
    }
    if (obj.state === 'paused') {
      return parseHmsToSeconds(obj.attributes?.remaining);
    }
    return this._selectedMinutes * 60;
  }

  _call(domain, service, data) {
    if (!this._hass) return;
    this._hass.callService(domain, service, data);
  }

  _minutesFromPointer(e, svgEl) {
    const rect = svgEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
    if (deg < 0) deg += 360;
    const rawMin = (deg / 360) * 180;
    let snapped = Math.round(rawMin / 5) * 5;
    if (snapped === 0) snapped = 180; // full circle top when dragging past 175
    return Math.min(180, Math.max(5, snapped));
  }

  _describeArc(cx, cy, r, startAngleDeg, endAngleDeg) {
    if (endAngleDeg - startAngleDeg >= 359.9) {
      return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r}`;
    }
    const startRad = ((startAngleDeg - 90) * Math.PI) / 180;
    const endRad = ((endAngleDeg - 90) * Math.PI) / 180;
    const x1 = cx + r * Math.cos(startRad);
    const y1 = cy + r * Math.sin(startRad);
    const x2 = cx + r * Math.cos(endRad);
    const y2 = cy + r * Math.sin(endRad);
    const largeArc = endAngleDeg - startAngleDeg > 180 ? 1 : 0;
    return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
  }

  _buildDialSvg(minutes, activeColor) {
    const cx = 150;
    const cy = 150;
    const r = 112;
    const clampedMin = Math.min(180, Math.max(0, minutes));
    const sweepDeg = (clampedMin / 180) * 360;
    const handleRad = ((sweepDeg - 90) * Math.PI) / 180;
    const hx = cx + r * Math.cos(handleRad);
    const hy = cy + r * Math.sin(handleRad);

    let ticks = '';
    for (let i = 0; i < 60; i++) {
      const deg = (i / 60) * 360 - 90;
      const rad = (deg * Math.PI) / 180;
      const isMajor = i % 5 === 0; // every 15 min
      const r1 = isMajor ? 88 : 94;
      const r2 = 100;
      const x1 = cx + Math.cos(rad) * r1;
      const y1 = cy + Math.sin(rad) * r1;
      const x2 = cx + Math.cos(rad) * r2;
      const y2 = cy + Math.sin(rad) * r2;
      ticks += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="var(--secondary-text-color, #888)" stroke-width="${isMajor ? 2 : 1}" opacity="${isMajor ? 0.85 : 0.45}" />`;

      if (isMajor) {
        const minLabel = i * 3;
        const lx = cx + Math.cos(rad) * 76;
        const ly = cy + Math.sin(rad) * 76;
        ticks += `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="9.5" font-weight="600" fill="var(--secondary-text-color, #888)">${minLabel}</text>`;
      }
    }

    const arcPath = clampedMin > 0 ? `<path class="arc-fill" d="${this._describeArc(cx, cy, r, 0, sweepDeg)}" fill="none" stroke="${activeColor}" stroke-width="14" stroke-linecap="round" />` : '';

    return `
      <svg class="dial-svg" viewBox="0 0 300 300" aria-label="Timer Dial">
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--secondary-background-color, rgba(128,128,128,0.16))" stroke-width="14" />
        ${ticks}
        ${arcPath}
        <circle class="handle" cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="10" fill="${activeColor}" stroke="#fff" stroke-width="2.5" />
      </svg>
    `;
  }

  _updateLiveReadout() {
    const root = this.shadowRoot;
    const cdEl = root.querySelector('.countdown-val');
    const subEl = root.querySelector('.countdown-sub');
    const obj = this._timerStateObj();
    if (!cdEl || !obj) return;
    const remSec = this._getRemainingSeconds();
    cdEl.textContent = formatSecondsHms(remSec);
    if (subEl && obj.state === 'active' && obj.attributes?.finishes_at) {
      const t = I18N[this._config.language];
      const d = new Date(obj.attributes.finishes_at);
      subEl.textContent = t.endsAt(`${pad2(d.getHours())}:${pad2(d.getMinutes())}`);
    }
  }

  _render() {
    if (!this._hass || !this._config.timer_entity) return;
    const lang = this._config.language;
    const t = I18N[lang];
    const timerObj = this._timerStateObj();
    const timerState = timerObj ? timerObj.state : 'idle';
    const actionVal = this._state(this._config.action_entity, ACTION_OPTIONS[0]);
    const hvacLabel = this._state(this._config.hvac_mode_entity, 'קירור');
    const fanLabel = this._state(this._config.fan_mode_entity, 'בינוני');
    const tempVal = parseInt(this._state(this._config.temp_entity, '23'), 10) || 23;
    const climateState = this._state(this._config.climate_entity, 'off');

    const remSec = this._getRemainingSeconds();
    const dialMinutes = timerState === 'idle' ? this._selectedMinutes : Math.min(180, Math.ceil(remSec / 60));

    const renderKey = [
      timerState, dialMinutes, actionVal, hvacLabel, fanLabel, tempVal, climateState, lang
    ].join('|');

    if (this._renderedOnce && renderKey === this._lastRenderKey && !this._dragging) return;
    this._lastRenderKey = renderKey;
    this._renderedOnce = true;

    const activeColor = HVAC_COLORS[hvacLabel] || '#2196f3';
    const statusLabel = timerState === 'active' ? t.active : timerState === 'paused' ? t.paused : t.idle;
    let subText = t.selectedDur(this._selectedMinutes);
    if (timerState === 'active' && timerObj?.attributes?.finishes_at) {
      const d = new Date(timerObj.attributes.finishes_at);
      subText = t.endsAt(`${pad2(d.getHours())}:${pad2(d.getMinutes())}`);
    } else if (timerState === 'paused') {
      subText = t.paused;
    }

    const controlsHtml = timerState === 'active'
      ? `<button class="ctrl-btn" data-ctrl="pause">${t.pause}</button>
         <button class="ctrl-btn primary" data-ctrl="plus15">${t.plus15}</button>
         <button class="ctrl-btn danger" data-ctrl="cancel">${t.cancel}</button>`
      : timerState === 'paused'
      ? `<button class="ctrl-btn primary" data-ctrl="resume">${t.resume}</button>
         <button class="ctrl-btn danger" data-ctrl="cancel">${t.cancel}</button>`
      : `<button class="ctrl-btn primary" data-ctrl="start">${t.start}</button>`;

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          direction: ${lang === 'he' ? 'rtl' : 'ltr'};
          font-family: var(--paper-font-body1_-_font-family, system-ui, -apple-system, sans-serif);
          color: var(--primary-text-color, #212121);
        }
        ha-card {
          padding: 14px 16px 16px;
          border-radius: var(--ha-card-border-radius, 14px);
          background: var(--card-background-color, #fff);
          box-shadow: var(--ha-card-box-shadow, 0 2px 8px rgba(0,0,0,0.08));
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .title {
          font-size: 1.05rem;
          font-weight: 700;
        }
        .badge {
          font-size: 0.75rem;
          font-weight: 700;
          padding: 3px 10px;
          border-radius: 999px;
        }
        .badge.on {
          background: color-mix(in srgb, ${activeColor} 18%, transparent);
          color: ${activeColor};
        }
        .badge.off {
          background: var(--secondary-background-color, rgba(128,128,128,0.12));
          color: var(--secondary-text-color);
        }
        .dial-wrap {
          position: relative;
          width: 100%;
          max-width: 280px;
          margin: 0 auto;
          aspect-ratio: 1 / 1;
          user-select: none;
          -webkit-user-select: none;
        }
        .dial-svg {
          width: 100%;
          height: 100%;
          display: block;
          touch-action: none;
          cursor: pointer;
        }
        .center-info {
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          text-align: center;
          pointer-events: none;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 3px;
        }
        .countdown-val {
          font-size: 1.35rem;
          font-weight: 800;
          direction: ltr;
          font-variant-numeric: tabular-nums;
        }
        .countdown-sub {
          font-size: 0.75rem;
          color: var(--secondary-text-color);
          font-weight: 600;
        }
        .chips-row {
          display: flex;
          flex-wrap: wrap;
          gap: 5px;
          justify-content: center;
        }
        .chip {
          border: 1px solid var(--divider-color, rgba(128,128,128,0.3));
          background: var(--secondary-background-color, rgba(128,128,128,0.08));
          color: var(--primary-text-color);
          border-radius: 999px;
          padding: 4px 10px;
          font-size: 0.75rem;
          font-weight: 600;
          cursor: pointer;
        }
        .chip.active {
          background: ${activeColor};
          border-color: ${activeColor};
          color: #fff;
        }
        .action-group {
          display: flex;
          background: var(--secondary-background-color, rgba(128,128,128,0.12));
          border-radius: 10px;
          padding: 3px;
          gap: 3px;
        }
        .act-btn {
          flex: 1;
          border: none;
          background: transparent;
          color: var(--secondary-text-color);
          font-size: 0.74rem;
          font-weight: 600;
          padding: 7px 4px;
          border-radius: 8px;
          cursor: pointer;
        }
        .act-btn.active {
          background: ${activeColor};
          color: #fff;
        }
        .ac-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 8px;
        }
        .pill-group {
          display: flex;
          gap: 4px;
          flex-wrap: wrap;
        }
        .pill {
          border: 1px solid var(--divider-color, rgba(128,128,128,0.3));
          background: transparent;
          color: var(--primary-text-color);
          border-radius: 999px;
          padding: 4px 9px;
          font-size: 0.74rem;
          font-weight: 600;
          cursor: pointer;
        }
        .pill.active {
          background: color-mix(in srgb, ${activeColor} 18%, transparent);
          border-color: ${activeColor};
          color: ${activeColor};
        }
        .temp-ctrl {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          background: var(--secondary-background-color, rgba(128,128,128,0.1));
          border-radius: 999px;
          padding: 2px 8px;
        }
        .t-btn {
          width: 22px;
          height: 22px;
          border-radius: 50%;
          border: none;
          background: transparent;
          color: var(--primary-text-color);
          font-size: 1rem;
          font-weight: 700;
          cursor: pointer;
        }
        .t-val {
          font-weight: 700;
          font-size: 0.9rem;
          direction: ltr;
        }
        .controls-row {
          display: flex;
          gap: 8px;
        }
        .ctrl-btn {
          flex: 1;
          border: 1px solid var(--divider-color, rgba(128,128,128,0.3));
          background: var(--secondary-background-color, rgba(128,128,128,0.1));
          color: var(--primary-text-color);
          border-radius: 10px;
          padding: 9px 12px;
          font-size: 0.85rem;
          font-weight: 700;
          cursor: pointer;
        }
        .ctrl-btn.primary {
          background: ${activeColor};
          border-color: ${activeColor};
          color: #fff;
        }
        .ctrl-btn.danger {
          color: #e53935;
          border-color: rgba(229,57,53,0.4);
        }
      </style>
      <ha-card>
        <div class="header">
          <span class="title">${this._config.title}</span>
          <span class="badge ${timerState !== 'idle' ? 'on' : 'off'}">${statusLabel}</span>
        </div>

        <div class="dial-wrap">
          ${this._buildDialSvg(dialMinutes, activeColor)}
          <div class="center-info">
            <div class="countdown-val">${formatSecondsHms(remSec)}</div>
            <div class="countdown-sub">${subText}</div>
          </div>
        </div>

        <div class="chips-row">
          ${t.chips.map((c) => `<button class="chip ${dialMinutes === c.min ? 'active' : ''}" data-min="${c.min}">${c.label}</button>`).join('')}
        </div>

        <div class="action-group">
          ${ACTION_OPTIONS.map((opt) => `<button class="act-btn ${actionVal === opt ? 'active' : ''}" data-action-opt="${opt}">${t.actionLabels[opt]}</button>`).join('')}
        </div>

        <div class="ac-row">
          <div class="pill-group">
            ${HVAC_OPTIONS.map((opt) => `<button class="pill ${hvacLabel === opt ? 'active' : ''}" data-hvac="${opt}">${t.hvacLabels[opt]}</button>`).join('')}
          </div>
          <div class="temp-ctrl">
            <button class="t-btn" data-temp="-1">−</button>
            <span class="t-val">${tempVal}°C</span>
            <button class="t-btn" data-temp="1">+</button>
          </div>
        </div>

        <div class="pill-group">
          ${FAN_OPTIONS.map((opt) => `<button class="pill ${fanLabel === opt ? 'active' : ''}" data-fan="${opt}">${t.fanLabels[opt]}</button>`).join('')}
        </div>

        <div class="controls-row">
          ${controlsHtml}
        </div>
      </ha-card>
    `;

    this._attachListeners();
  }

  _attachListeners() {
    const root = this.shadowRoot;
    const svg = root.querySelector('.dial-svg');
    if (svg) {
      svg.addEventListener('pointerdown', (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        e.preventDefault();
        svg.setPointerCapture(e.pointerId);
        this._dragging = true;
        this._selectedMinutes = this._minutesFromPointer(e, svg);
        this._lastRenderKey = null;
        this._render();
      });
      svg.addEventListener('pointermove', (e) => {
        if (!this._dragging) return;
        const m = this._minutesFromPointer(e, svg);
        if (m !== this._selectedMinutes) {
          this._selectedMinutes = m;
          this._lastRenderKey = null;
          this._render();
        }
      });
      const endDrag = () => {
        if (!this._dragging) return;
        this._dragging = false;
        const st = this._timerStateObj()?.state;
        if (st === 'active') {
          this._call('timer', 'start', {
            entity_id: this._config.timer_entity,
            duration: formatSecondsHms(this._selectedMinutes * 60),
          });
        }
        this._lastRenderKey = null;
        this._render();
      };
      svg.addEventListener('pointerup', endDrag);
      svg.addEventListener('pointercancel', endDrag);
    }

    root.querySelectorAll('[data-min]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const m = parseInt(btn.getAttribute('data-min'), 10);
        this._selectedMinutes = m;
        const st = this._timerStateObj()?.state;
        if (st === 'active') {
          this._call('timer', 'start', {
            entity_id: this._config.timer_entity,
            duration: formatSecondsHms(m * 60),
          });
        } else {
          this._lastRenderKey = null;
          this._render();
        }
      });
    });

    root.querySelectorAll('[data-action-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._call('input_select', 'select_option', {
          entity_id: this._config.action_entity,
          option: btn.getAttribute('data-action-opt'),
        });
      });
    });

    root.querySelectorAll('[data-hvac]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._call('input_select', 'select_option', {
          entity_id: this._config.hvac_mode_entity,
          option: btn.getAttribute('data-hvac'),
        });
      });
    });

    root.querySelectorAll('[data-fan]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._call('input_select', 'select_option', {
          entity_id: this._config.fan_mode_entity,
          option: btn.getAttribute('data-fan'),
        });
      });
    });

    root.querySelectorAll('[data-temp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const delta = parseInt(btn.getAttribute('data-temp'), 10);
        const cur = parseInt(this._state(this._config.temp_entity, '23'), 10) || 23;
        const next = Math.min(30, Math.max(16, cur + delta));
        if (next !== cur) {
          this._call('input_number', 'set_value', {
            entity_id: this._config.temp_entity,
            value: next,
          });
        }
      });
    });

    root.querySelectorAll('[data-ctrl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const c = btn.getAttribute('data-ctrl');
        const eid = this._config.timer_entity;
        if (c === 'start') {
          this._call('timer', 'start', {
            entity_id: eid,
            duration: formatSecondsHms(this._selectedMinutes * 60),
          });
        } else if (c === 'resume') {
          this._call('timer', 'start', { entity_id: eid });
        } else if (c === 'pause') {
          this._call('timer', 'pause', { entity_id: eid });
        } else if (c === 'cancel') {
          this._call('timer', 'cancel', { entity_id: eid });
        } else if (c === 'plus15') {
          const nextSec = this._getRemainingSeconds() + 15 * 60;
          this._call('timer', 'start', {
            entity_id: eid,
            duration: formatSecondsHms(nextSec),
          });
        }
      });
    });
  }
}

if (!customElements.get('ac-timer-clock-card')) {
  customElements.define('ac-timer-clock-card', AcTimerClockCard);
}

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === 'ac-timer-clock-card')) {
  window.customCards.push({
    type: 'ac-timer-clock-card',
    name: 'טיימר מזגן מכני',
    description: 'חוגת טיימר מכנית לספירה לאחור למזגן',
  });
}
})();

// === ceiling-fan-card.js ===
(() => {
/**
 * Ceiling Fan Card — Zero-dependency animated ceiling fan + light Web Component
 * Supports RTL Hebrew (default) and English (language: "en").
 */

const I18N = {
  he: {
    defaultTitle: 'מאוורר תקרה',
    fanTitle: 'מאוורר',
    lightTitle: 'תאורה',
    on: 'פועל',
    off: 'כבוי',
    speed: 'מהירות',
    summer: 'קיץ / קדימה',
    winter: 'חורף / אחורה',
    oscillate: 'סיבוב',
    mode: 'מצב רוח',
    brightness: 'בהירות',
    colorTemp: 'טמפרטורת צבע',
    presets: [
      { key: 'cool', label: 'אור קר', pct: 100, kelvin: 6500 },
      { key: 'neutral', label: 'אור טבעי', pct: 100, kelvin: 4000 },
      { key: 'warm', label: 'אור חם', pct: 80, kelvin: 2700 },
      { key: 'night', label: 'תאורת לילה', pct: 10, kelvin: 2700 },
    ],
    modeMap: { fresh: 'רענן', nature: 'טבעי', breeze: 'בריזה', sleep: 'שינה', normal: 'רגיל' },
  },
  en: {
    defaultTitle: 'Ceiling Fan',
    fanTitle: 'Fan',
    lightTitle: 'Light',
    on: 'On',
    off: 'Off',
    speed: 'Speed',
    summer: 'Summer / Forward',
    winter: 'Winter / Reverse',
    oscillate: 'Oscillate',
    mode: 'Mode',
    brightness: 'Brightness',
    colorTemp: 'Color Temp',
    presets: [
      { key: 'cool', label: 'Cool', pct: 100, kelvin: 6500 },
      { key: 'neutral', label: 'Neutral', pct: 100, kelvin: 4000 },
      { key: 'warm', label: 'Warm', pct: 80, kelvin: 2700 },
      { key: 'night', label: 'Night', pct: 10, kelvin: 2700 },
    ],
    modeMap: { fresh: 'Fresh', nature: 'Nature', breeze: 'Breeze', sleep: 'Sleep', normal: 'Normal' },
  },
};

function kelvinToRgb(kelvin) {
  const k = Math.min(6500, Math.max(2000, kelvin || 4000));
  const t = (k - 2000) / 4500;
  // Warm amber (#ffb74d) to cool daylight (#e3f2fd)
  const r = Math.round(255 - t * (255 - 220));
  const g = Math.round(183 + t * (242 - 183));
  const b = Math.round(77 + t * (255 - 77));
  return `rgb(${r}, ${g}, ${b})`;
}

class CeilingFanCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._config = {};
    this._hass = null;
    this._lastRenderKey = null;
    this._renderedOnce = false;
  }

  static getStubConfig() {
    return {
      title: 'מאוורר תקרה',
      fan_entity: 'fan.bedroom_ceiling_fan',
      light_entity: 'light.bedroom_ceiling_light',
      speeds: 6,
    };
  }

  setConfig(config) {
    const lang = config.language === 'en' ? 'en' : 'he';
    this._config = {
      language: lang,
      title: config.title || I18N[lang].defaultTitle,
      fan_entity: config.fan_entity || '',
      light_entity: config.light_entity || '',
      mode_select_entity: config.mode_select_entity || '',
      speeds: parseInt(config.speeds, 10) || 6,
    };
    this._lastRenderKey = null;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  getCardSize() {
    return this._config.light_entity ? 6 : 4;
  }

  getGridOptions() {
    return {
      columns: 12,
      min_columns: 6,
      rows: 'auto',
    };
  }

  _call(domain, service, data) {
    if (!this._hass) return;
    this._hass.callService(domain, service, data);
  }

  _render() {
    if (!this._hass || !this._config.fan_entity) return;
    const lang = this._config.language;
    const t = I18N[lang];
    const fanObj = this._hass.states[this._config.fan_entity];
    const lightObj = this._config.light_entity ? this._hass.states[this._config.light_entity] : null;
    const modeObj = this._config.mode_select_entity ? this._hass.states[this._config.mode_select_entity] : null;

    const fanOn = fanObj?.state === 'on';
    const pct = fanObj?.attributes?.percentage || 0;
    const speeds = this._config.speeds;
    const curSpeed = fanOn && pct > 0 ? Math.max(1, Math.min(speeds, Math.round((pct / 100) * speeds))) : 0;
    const dir = fanObj?.attributes?.direction || 'forward';
    const osc = !!fanObj?.attributes?.oscillating;
    const fanFeatures = fanObj?.attributes?.supported_features || 0;
    const supportsDir = (fanFeatures & 4) !== 0 || 'direction' in (fanObj?.attributes || {});
    const supportsOsc = (fanFeatures & 2) !== 0 || 'oscillating' in (fanObj?.attributes || {});
    const presetModes = fanObj?.attributes?.preset_modes || [];
    const curPreset = fanObj?.attributes?.preset_mode || '';

    const lightOn = lightObj?.state === 'on';
    const briPct = lightObj?.attributes?.brightness ? Math.round((lightObj.attributes.brightness / 255) * 100) : 0;
    const minK = lightObj?.attributes?.min_color_temp_kelvin || 2700;
    const maxK = lightObj?.attributes?.max_color_temp_kelvin || 6500;
    const curK = lightObj?.attributes?.color_temp_kelvin || Math.round((minK + maxK) / 2);

    const modeVal = modeObj ? modeObj.state : curPreset;
    const modeOpts = modeObj?.attributes?.options || presetModes;

    const renderKey = [
      fanOn, pct, dir, osc, curPreset, modeVal, (modeOpts || []).join(','),
      lightOn, briPct, curK, lang, speeds, this._config.title
    ].join('|');
    if (this._renderedOnce && renderKey === this._lastRenderKey) return;
    this._lastRenderKey = renderKey;
    this._renderedOnce = true;

    const spinDur = curSpeed > 0 ? (2.2 / curSpeed).toFixed(2) : '0';
    const spinDir = dir === 'reverse' ? 'reverse' : 'normal';
    const haloColor = lightOn ? kelvinToRgb(curK) : 'transparent';

    const speedButtons = Array.from({ length: speeds }, (_, i) => i + 1)
      .map((s) => `<button class="spd-btn ${curSpeed === s ? 'active' : ''}" data-speed="${s}">${s}</button>`)
      .join('');

    const modeHtml = modeOpts && modeOpts.length > 0
      ? `<div class="sub-row">
          <span class="lbl">${t.mode}</span>
          <div class="pill-group">
            ${modeOpts.map((opt) => `<button class="pill ${modeVal === opt ? 'active' : ''}" data-mode="${opt}">${t.modeMap[opt] || opt}</button>`).join('')}
          </div>
        </div>`
      : '';

    const lightHtml = lightObj
      ? `<div class="divider"></div>
         <div class="section">
           <div class="sec-head">
             <span class="sec-title">💡 ${t.lightTitle}</span>
             <button class="pwr-btn ${lightOn ? 'on' : ''}" data-action="toggle-light">${lightOn ? t.on : t.off}</button>
           </div>
           <div class="slider-row">
             <span class="lbl">${t.brightness} (${lightOn ? briPct : 0}%)</span>
             <input type="range" min="1" max="100" value="${lightOn ? Math.max(1, briPct) : 50}" data-slider="bri" />
           </div>
           ${lightObj.attributes?.color_temp_kelvin !== undefined || lightObj.attributes?.min_color_temp_kelvin !== undefined
             ? `<div class="slider-row">
                  <span class="lbl">${t.colorTemp} (${curK}K)</span>
                  <input class="kelvin-slider" type="range" min="${minK}" max="${maxK}" step="100" value="${Math.min(maxK, Math.max(minK, curK))}" data-slider="kelvin" />
                </div>`
             : ''}
           <div class="pill-group">
             ${t.presets.map((p) => `<button class="pill" data-light-preset="${p.key}">${p.label}</button>`).join('')}
           </div>
         </div>`
      : '';

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          direction: ${lang === 'he' ? 'rtl' : 'ltr'};
          font-family: var(--paper-font-body1_-_font-family, system-ui, -apple-system, sans-serif);
          color: var(--primary-text-color, #212121);
        }
        ha-card {
          padding: 14px 16px 16px;
          border-radius: var(--ha-card-border-radius, 14px);
          background: var(--card-background-color, #fff);
          box-shadow: var(--ha-card-box-shadow, 0 2px 8px rgba(0,0,0,0.08));
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }
        .title {
          font-size: 1.08rem;
          font-weight: 700;
        }
        .fan-visual {
          position: relative;
          width: 54px;
          height: 54px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 50%;
          box-shadow: ${lightOn ? `0 0 18px 4px ${haloColor}` : 'none'};
          background: ${lightOn ? `color-mix(in srgb, ${haloColor} 22%, transparent)` : 'var(--secondary-background-color, rgba(128,128,128,0.08))'};
          transition: box-shadow 0.25s ease, background 0.25s ease;
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .fan-svg {
          width: 42px;
          height: 42px;
          color: ${fanOn ? 'var(--primary-color, #03a9f4)' : 'var(--secondary-text-color, #9e9e9e)'};
          ${fanOn && curSpeed > 0 ? `animation: spin ${spinDur}s linear infinite ${spinDir};` : ''}
        }
        .section {
          display: flex;
          flex-direction: column;
          gap: 9px;
        }
        .sec-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
        }
        .sec-title {
          font-size: 0.9rem;
          font-weight: 700;
        }
        .pwr-btn {
          border: 1px solid var(--divider-color, rgba(128,128,128,0.3));
          background: var(--secondary-background-color, rgba(128,128,128,0.1));
          color: var(--secondary-text-color);
          border-radius: 999px;
          padding: 4px 12px;
          font-size: 0.78rem;
          font-weight: 700;
          cursor: pointer;
        }
        .pwr-btn.on {
          background: var(--primary-color, #03a9f4);
          border-color: var(--primary-color, #03a9f4);
          color: #fff;
        }
        .speed-row {
          display: grid;
          grid-template-columns: repeat(${speeds}, 1fr);
          gap: 6px;
        }
        .spd-btn {
          border: 1px solid var(--divider-color, rgba(128,128,128,0.3));
          background: var(--secondary-background-color, rgba(128,128,128,0.08));
          color: var(--primary-text-color);
          border-radius: 8px;
          padding: 8px 0;
          font-size: 0.85rem;
          font-weight: 700;
          cursor: pointer;
        }
        .spd-btn.active {
          background: var(--primary-color, #03a9f4);
          border-color: var(--primary-color, #03a9f4);
          color: #fff;
        }
        .sub-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 6px;
        }
        .lbl {
          font-size: 0.78rem;
          color: var(--secondary-text-color);
          font-weight: 600;
        }
        .pill-group {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
        }
        .pill {
          border: 1px solid var(--divider-color, rgba(128,128,128,0.3));
          background: transparent;
          color: var(--primary-text-color);
          border-radius: 999px;
          padding: 4px 10px;
          font-size: 0.76rem;
          font-weight: 600;
          cursor: pointer;
        }
        .pill.active {
          background: color-mix(in srgb, var(--primary-color, #03a9f4) 18%, transparent);
          border-color: var(--primary-color, #03a9f4);
          color: var(--primary-color, #03a9f4);
        }
        .divider {
          height: 1px;
          background: var(--divider-color, rgba(128,128,128,0.2));
        }
        .slider-row {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }
        input[type="range"] {
          width: 100%;
          accent-color: var(--primary-color, #03a9f4);
          cursor: pointer;
        }
        input[type="range"].kelvin-slider {
          -webkit-appearance: none;
          appearance: none;
          height: 8px;
          border-radius: 999px;
          background: linear-gradient(to right, #ffb74d, #fff8e1, #bbdefb);
        }
      </style>
      <ha-card>
        <div class="header">
          <span class="title">${this._config.title}</span>
          <div class="fan-visual">
            <svg class="fan-svg" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12,11A1,1 0 0,0 11,12A1,1 0 0,0 12,13A1,1 0 0,0 13,12A1,1 0 0,0 12,11M12.5,2C17,2 17.11,5.57 14.75,6.75C13.76,7.24 13.32,8.29 13.13,9.22C13.61,9.42 14.03,9.73 14.35,10.13C18.05,8.13 22.03,8.92 22.03,12.5C22.03,17 18.46,17.1 17.28,14.73C16.78,13.74 15.72,13.3 14.79,13.11C14.59,13.59 14.28,14 13.88,14.34C15.87,18.03 15.08,22 11.5,22C7,22 6.91,18.42 9.27,17.24C10.25,16.75 10.69,15.71 10.89,14.79C10.4,14.59 9.97,14.27 9.65,13.87C5.96,15.85 2,15.07 2,11.5C2,7 5.56,6.89 6.74,9.26C7.24,10.25 8.29,10.68 9.22,10.87C9.41,10.39 9.73,9.97 10.14,9.65C8.15,5.96 8.94,2 12.5,2Z"/>
            </svg>
          </div>
        </div>

        <div class="section">
          <div class="sec-head">
            <span class="sec-title">🌀 ${t.fanTitle}</span>
            <button class="pwr-btn ${fanOn ? 'on' : ''}" data-action="toggle-fan">${fanOn ? t.on : t.off}</button>
          </div>
          <div class="speed-row">${speedButtons}</div>
          ${(supportsDir || supportsOsc)
            ? `<div class="pill-group">
                ${supportsDir ? `<button class="pill ${dir === 'reverse' ? 'active' : ''}" data-action="toggle-dir">${dir === 'reverse' ? t.winter : t.summer}</button>` : ''}
                ${supportsOsc ? `<button class="pill ${osc ? 'active' : ''}" data-action="toggle-osc">${t.oscillate}</button>` : ''}
              </div>`
            : ''}
          ${modeHtml}
        </div>

        ${lightHtml}
      </ha-card>
    `;

    this._attachListeners(fanObj, lightObj, minK, maxK);
  }

  _attachListeners(fanObj, lightObj, minK, maxK) {
    const root = this.shadowRoot;
    const fanId = this._config.fan_entity;
    const lightId = this._config.light_entity;

    root.querySelector('[data-action="toggle-fan"]')?.addEventListener('click', () => {
      this._call('fan', 'toggle', { entity_id: fanId });
    });

    root.querySelectorAll('[data-speed]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const s = parseInt(btn.getAttribute('data-speed'), 10);
        const pct = Math.min(100, Math.round((s / this._config.speeds) * 100));
        this._call('fan', 'set_percentage', { entity_id: fanId, percentage: pct });
      });
    });

    root.querySelector('[data-action="toggle-dir"]')?.addEventListener('click', () => {
      const cur = fanObj?.attributes?.direction || 'forward';
      this._call('fan', 'set_direction', {
        entity_id: fanId,
        direction: cur === 'reverse' ? 'forward' : 'reverse',
      });
    });

    root.querySelector('[data-action="toggle-osc"]')?.addEventListener('click', () => {
      const cur = !!fanObj?.attributes?.oscillating;
      this._call('fan', 'oscillate', { entity_id: fanId, oscillating: !cur });
    });

    root.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const opt = btn.getAttribute('data-mode');
        if (this._config.mode_select_entity) {
          this._call('select', 'select_option', {
            entity_id: this._config.mode_select_entity,
            option: opt,
          });
        } else {
          this._call('fan', 'set_preset_mode', { entity_id: fanId, preset_mode: opt });
        }
      });
    });

    if (lightObj && lightId) {
      root.querySelector('[data-action="toggle-light"]')?.addEventListener('click', () => {
        this._call('light', 'toggle', { entity_id: lightId });
      });

      root.querySelector('[data-slider="bri"]')?.addEventListener('change', (e) => {
        this._call('light', 'turn_on', {
          entity_id: lightId,
          brightness_pct: parseInt(e.target.value, 10),
        });
      });

      root.querySelector('[data-slider="kelvin"]')?.addEventListener('change', (e) => {
        const k = Math.min(maxK, Math.max(minK, parseInt(e.target.value, 10)));
        this._call('light', 'turn_on', {
          entity_id: lightId,
          color_temp_kelvin: k,
        });
      });

      root.querySelectorAll('[data-light-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const key = btn.getAttribute('data-light-preset');
          const p = I18N[this._config.language].presets.find((x) => x.key === key);
          if (!p) return;
          const data = { entity_id: lightId, brightness_pct: p.pct };
          if (lightObj.attributes?.color_temp_kelvin !== undefined || lightObj.attributes?.min_color_temp_kelvin !== undefined) {
            data.color_temp_kelvin = Math.min(maxK, Math.max(minK, p.kelvin));
          }
          this._call('light', 'turn_on', data);
        });
      });
    }
  }
}

if (!customElements.get('ceiling-fan-card')) {
  customElements.define('ceiling-fan-card', CeilingFanCard);
}

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === 'ceiling-fan-card')) {
  window.customCards.push({
    type: 'ceiling-fan-card',
    name: 'כרטיס מאוורר תקרה',
    description: 'כרטיס אנימטיבי לשליטה במאוורר תקרה ותאורה',
  });
}
})();

console.info(
  '%c SHABBAT & HOME CARDS %c v1.0.0 %c Loaded: shabbat-clock-card, ac-timer-clock-card, ceiling-fan-card ',
  'background:#1e88e5;color:#fff;font-weight:700;padding:2px 6px;border-radius:4px 0 0 4px;',
  'background:#26a69a;color:#fff;font-weight:700;padding:2px 6px;',
  'background:#263238;color:#eceff1;padding:2px 6px;border-radius:0 4px 4px 0;'
);
