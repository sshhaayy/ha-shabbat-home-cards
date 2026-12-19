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
