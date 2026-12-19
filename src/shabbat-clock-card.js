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
