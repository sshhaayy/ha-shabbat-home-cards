/* ha-shabbat-home-cards v2.0.0 — combined bundle */

/* === ac-timer-clock-card.js === */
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

/* === ceiling-fan-card.js === */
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

/* === shabbat-clock-card.js === */
(() => {
/**
 * Shabbat Clock Card v2 — Multi-Profile Living Room AC 48-Pin Mechanical Dial
 * Zero-dependency RTL Hebrew ES module Web Component.
 * Backwards-compatible with legacy '0'/'1' pins (maps '1' -> Profile 1).
 * Tabs: שעון | פרופילים ומעלות | זמנים יחסיים
 */

const AC_MODES = ['שעון אוטומטי', 'דלוק קבוע', 'כבוי קבוע'];
const HVAC_OPTIONS = ['קירור', 'חימום', 'אוורור'];
const FAN_OPTIONS = ['נמוך', 'בינוני', 'גבוה', 'טורבו'];

const PROFILE_COLORS = {
  '0': '#64748b',
  '1': '#2196f3',
  '2': '#26a69a',
  '3': '#ff7043',
};

const REL_LABELS = {
  pre_in: { title: 'לפני כניסת שבת', anchor: 'candle', sign: -1, hint: 'מתחיל עוד לפני כניסת שבת' },
  pre_out: { title: 'לפני צאת שבת', anchor: 'havdalah', sign: -1, hint: 'גובר על השעון עד צאת שבת' },
  post_out: { title: 'אחרי צאת שבת', anchor: 'havdalah', sign: +1, hint: 'פעולה חד-פעמית במוצאי שבת' },
};

const pad2 = (n) => String(n).padStart(2, '0');
const slotToTime = (s, end = false) => {
  if (end && s === 48) return '24:00';
  const k = ((s % 48) + 48) % 48;
  return `${pad2(Math.floor(k / 2))}:${k % 2 ? '30' : '00'}`;
};
const dateToSlot = (d) => (d.getHours() * 60 + d.getMinutes()) / 30;
const formatHM = (d) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

function safeJson(str, fallback) {
  try {
    const v = JSON.parse(str);
    return v && typeof v === 'object' ? v : fallback;
  } catch {
    return fallback;
  }
}

function normalizePins(raw) {
  const s = String(raw || '').trim();
  if (s.length === 48 && /^[0-3]+$/.test(s)) return s;
  return '0'.repeat(48);
}

function polar(cx, cy, r, slot) {
  const ang = ((slot / 48) * 360 - 90) * (Math.PI / 180);
  return { x: cx + r * Math.cos(ang), y: cy + r * Math.sin(ang) };
}

function arcPath(cx, cy, rOuter, rInner, s0, s1) {
  const a0 = polar(cx, cy, rOuter, s0);
  const a1 = polar(cx, cy, rOuter, s1);
  const b1 = polar(cx, cy, rInner, s1);
  const b0 = polar(cx, cy, rInner, s0);
  const large = s1 - s0 > 24 ? 1 : 0;
  return `M ${a0.x.toFixed(2)} ${a0.y.toFixed(2)} A ${rOuter} ${rOuter} 0 ${large} 1 ${a1.x.toFixed(2)} ${a1.y.toFixed(2)} L ${b1.x.toFixed(2)} ${b1.y.toFixed(2)} A ${rInner} ${rInner} 0 ${large} 0 ${b0.x.toFixed(2)} ${b0.y.toFixed(2)} Z`;
}

class ShabbatClockCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._hass = null;
    this._config = {};
    this._tab = 'clock';
    this._brush = '1';
    this._dragging = false;
    this._draftPins = null;
    this._lastSig = null;
    this._pendingRender = false;
    this.shadowRoot.addEventListener('focusout', () => {
      if (this._pendingRender && !this._dragging) {
        this._pendingRender = false;
        setTimeout(() => {
          if (!this._isEditingControl()) this._render();
        }, 0);
      }
    });
  }

  setConfig(config) {
    this._config = {
      title: 'שעון שבת — מזגן סלון',
      pins_entity: 'input_text.shabbat_ac_pins',
      enabled_entity: 'input_boolean.shabbat_ac_enabled',
      clock_mode_entity: 'input_select.shabbat_ac_clock_mode',
      hvac_entity: 'input_select.shabbat_ac_hvac_mode',
      temp_entity: 'input_number.shabbat_ac_temp',
      fan_entity: 'input_select.shabbat_ac_fan_mode',
      profiles_entity: 'input_text.shabbat_ac_profiles',
      rel_entity: 'input_text.shabbat_ac_rel_rules',
      candle_entity: 'sensor.jewish_calendar_upcoming_candle_lighting_2',
      havdalah_entity: 'sensor.jewish_calendar_upcoming_havdalah_2',
      ...config,
    };
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: 'auto' };
  }

  getCardSize() {
    return 8;
  }

  _isEditingControl() {
    const tag = this.shadowRoot?.activeElement?.tagName;
    return tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA';
  }

  _stateSignature(hass) {
    const states = hass?.states || {};
    const ids = [
      this._config.pins_entity,
      this._config.enabled_entity,
      this._config.clock_mode_entity,
      this._config.hvac_entity,
      this._config.temp_entity,
      this._config.fan_entity,
      this._config.profiles_entity,
      this._config.rel_entity,
      this._config.candle_entity,
      this._config.havdalah_entity,
    ];
    if (this._config.climate_entity) ids.push(this._config.climate_entity);
    return ids.map((id) => `${id}=${states[id]?.state ?? ''}`).join('|');
  }

  set hass(hass) {
    this._hass = hass;
    const sig = this._stateSignature(hass);
    if (this._lastSig === sig) return;
    if (this._dragging || this._isEditingControl()) {
      this._pendingRender = true;
      return;
    }
    this._lastSig = sig;
    this._render();
  }

  _getPins() {
    if (this._draftPins !== null) return this._draftPins;
    return normalizePins(this._hass?.states?.[this._config.pins_entity]?.state);
  }

  _getProfiles() {
    const def = {
      '1': { h: 'קירור', t: 23, f: 'טורבו', n: 'קירור חזק' },
      '2': { h: 'קירור', t: 25, f: 'נמוך', n: 'לילה שקט' },
      '3': { h: 'חימום', t: 24, f: 'בינוני', n: 'חימום' },
    };
    const parsed = safeJson(this._hass?.states?.[this._config.profiles_entity]?.state, {});
    return {
      '1': { ...def['1'], ...(parsed['1'] || {}) },
      '2': { ...def['2'], ...(parsed['2'] || {}) },
      '3': { ...def['3'], ...(parsed['3'] || {}) },
    };
  }

  _saveProfiles(prof) {
    const str = JSON.stringify(prof);
    if (str.length <= 255) {
      this._hass?.callService('input_text', 'set_value', { entity_id: this._config.profiles_entity, value: str });
    }
    // Keep Profile 1 mirrored in legacy helpers
    if (prof['1']) {
      this._hass?.callService('input_select', 'select_option', { entity_id: this._config.hvac_entity, option: prof['1'].h });
      this._hass?.callService('input_number', 'set_value', { entity_id: this._config.temp_entity, value: Number(prof['1'].t) });
      this._hass?.callService('input_select', 'select_option', { entity_id: this._config.fan_entity, option: prof['1'].f });
    }
  }

  _getRules() {
    const def = {
      pre_in: { en: 0, m: 30, v: 1 },
      pre_out: { en: 0, m: 60, v: 0 },
      post_out: { en: 0, m: 15, v: 0 },
    };
    const parsed = safeJson(this._hass?.states?.[this._config.rel_entity]?.state, {});
    return {
      pre_in: { ...def.pre_in, ...(parsed.pre_in || {}) },
      pre_out: { ...def.pre_out, ...(parsed.pre_out || {}) },
      post_out: { ...def.post_out, ...(parsed.post_out || {}) },
    };
  }

  _saveRules(rules) {
    const str = JSON.stringify(rules);
    if (str.length <= 255) {
      this._hass?.callService('input_text', 'set_value', { entity_id: this._config.rel_entity, value: str });
    }
  }

  _getShabbatTimes() {
    const cStr = this._hass?.states?.[this._config.candle_entity]?.state;
    const hStr = this._hass?.states?.[this._config.havdalah_entity]?.state;
    const candle = cStr ? new Date(cStr) : null;
    const havdalah = hStr ? new Date(hStr) : null;
    return {
      candle: candle && !isNaN(candle.getTime()) ? candle : null,
      havdalah: havdalah && !isNaN(havdalah.getTime()) ? havdalah : null,
    };
  }

  _ruleTime(key, rule, times) {
    const meta = REL_LABELS[key];
    const base = meta.anchor === 'candle' ? times.candle : times.havdalah;
    if (!base) return null;
    return new Date(base.getTime() + meta.sign * Number(rule.m || 0) * 60000);
  }

  _profileLabel(id, prof) {
    if (String(id) === '0') return 'כבוי';
    const p = prof[String(id)];
    return p ? `פרופיל ${id}: ${p.h} ${p.t}°` : `פרופיל ${id}`;
  }

  _summary(pins, prof) {
    const out = [];
    let s = 0;
    while (s < 48) {
      const ch = pins[s];
      let e = s + 1;
      while (e < 48 && pins[e] === ch) e++;
      if (ch !== '0') out.push(`${this._profileLabel(ch, prof)} (${slotToTime(s)}–${slotToTime(e, true)})`);
      s = e;
    }
    return out.length ? out.join(' · ') : 'המזגן כבוי (24 שעות)';
  }

  _buildDial(pins, prof, rules, times) {
    const cx = 160, cy = 160, rOut = 132, rIn = 86;
    const parts = [];
    for (let i = 0; i < 48; i++) {
      const pId = pins[i];
      const fill = pId === '0' ? 'rgba(148,163,184,0.22)' : PROFILE_COLORS[pId];
      parts.push(`<path data-slot="${i}" class="pin" d="${arcPath(cx, cy, rOut, rIn, i + 0.08, i + 0.92)}" fill="${fill}" stroke="var(--card-background-color, #1e293b)" stroke-width="1"><title>${slotToTime(i)}–${slotToTime(i + 1, true)} · ${this._profileLabel(pId, prof)}</title></path>`);
    }
    if (rules.pre_out.en && times.havdalah) {
      const t0 = this._ruleTime('pre_out', rules.pre_out, times);
      const s0 = dateToSlot(t0);
      let s1 = dateToSlot(times.havdalah);
      if (s1 < s0) s1 += 48;
      parts.push(`<path d="${arcPath(cx, cy, rOut + 11, rOut + 3, s0, Math.min(s1, s0 + 47))}" fill="${PROFILE_COLORS[String(rules.pre_out.v)]}" opacity="0.92"><title>לפני צאת שבת: ${formatHM(t0)}–${formatHM(times.havdalah)}</title></path>`);
    }
    if (rules.pre_in.en && times.candle) {
      const t0 = this._ruleTime('pre_in', rules.pre_in, times);
      const pt = polar(cx, cy, rOut + 7, dateToSlot(t0));
      parts.push(`<circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="5" fill="${PROFILE_COLORS[String(rules.pre_in.v)]}" stroke="#fff" stroke-width="1.5"><title>לפני כניסת שבת: ${formatHM(t0)}</title></circle>`);
    }
    if (rules.post_out.en && times.havdalah) {
      const t0 = this._ruleTime('post_out', rules.post_out, times);
      const pt = polar(cx, cy, rOut + 7, dateToSlot(t0));
      parts.push(`<circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="5" fill="${PROFILE_COLORS[String(rules.post_out.v)]}" stroke="#fff" stroke-width="1.5"><title>אחרי צאת שבת: ${formatHM(t0)}</title></circle>`);
    }
    for (let h = 0; h < 24; h += 3) {
      const p = polar(cx, cy, rIn - 16, h * 2);
      parts.push(`<text x="${p.x.toFixed(1)}" y="${(p.y + 4).toFixed(1)}" text-anchor="middle" font-size="11" fill="var(--secondary-text-color, #94a3b8)">${pad2(h)}</text>`);
    }
    if (times.candle) {
      const p = polar(cx, cy, rOut + 20, dateToSlot(times.candle));
      parts.push(`<text x="${p.x.toFixed(1)}" y="${(p.y + 4).toFixed(1)}" text-anchor="middle" font-size="13"><title>כניסת שבת: ${formatHM(times.candle)}</title>🕯️</text>`);
    }
    if (times.havdalah) {
      const p = polar(cx, cy, rOut + 20, dateToSlot(times.havdalah));
      parts.push(`<text x="${p.x.toFixed(1)}" y="${(p.y + 4).toFixed(1)}" text-anchor="middle" font-size="13"><title>צאת שבת: ${formatHM(times.havdalah)}</title>✨</text>`);
    }
    const now = new Date();
    const cur = pins[Math.floor(dateToSlot(now))] || '0';
    parts.push(`<circle cx="${cx}" cy="${cy}" r="38" fill="var(--card-background-color, #0f172a)" stroke="${PROFILE_COLORS[cur]}" stroke-width="2.5"/>`);
    parts.push(`<text x="${cx}" y="${cy - 5}" text-anchor="middle" font-size="13" font-weight="700" fill="var(--primary-text-color, #f8fafc)">${formatHM(now)}</text>`);
    parts.push(`<text x="${cx}" y="${cy + 13}" text-anchor="middle" font-size="10" fill="${PROFILE_COLORS[cur]}">${cur === '0' ? 'כבוי' : `פרופיל ${cur} · ${prof[cur].t}°`}</text>`);
    return `<svg class="dial" viewBox="-12 -12 344 344" width="100%">${parts.join('')}</svg>`;
  }

  _render() {
    if (!this._hass) return;
    this._lastSig = this._stateSignature(this._hass);
    this._pendingRender = false;
    const pins = this._getPins();
    const prof = this._getProfiles();
    const rules = this._getRules();
    const times = this._getShabbatTimes();
    const enabled = this._hass.states[this._config.enabled_entity]?.state === 'on';
    const clockMode = this._hass.states[this._config.clock_mode_entity]?.state || 'שעון אוטומטי';

    const style = `
      <style>
        :host { display: block; direction: rtl; font-family: inherit; }
        ha-card { padding: 14px; border-radius: 16px; }
        .hdr { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px; }
        .title { font-size: 16px; font-weight: 700; color: var(--primary-text-color); }
        .toggle-btn { border: none; border-radius: 999px; padding: 4px 11px; font-size: 11px; font-weight: 700; cursor: pointer; color: #fff; background: #64748b; }
        .toggle-btn.on { background: #10b981; }
        .tabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-bottom: 12px; }
        .tab { border: 1px solid var(--divider-color, rgba(255,255,255,0.12)); background: transparent; color: var(--secondary-text-color); border-radius: 10px; padding: 7px 6px; font-size: 12px; font-weight: 600; cursor: pointer; }
        .tab.active { background: var(--primary-color, #38bdf8); color: #fff; border-color: transparent; }
        .row { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; margin-bottom: 8px; }
        .brush { display: inline-flex; align-items: center; gap: 5px; border: 2px solid transparent; border-radius: 999px; padding: 5px 10px; font-size: 11px; font-weight: 600; cursor: pointer; color: var(--primary-text-color); background: rgba(148,163,184,0.12); }
        .brush.active { border-color: #fff; box-shadow: 0 0 0 1px var(--primary-color); }
        .dot { width: 10px; height: 10px; border-radius: 50%; display: inline-block; }
        .dial-wrap { max-width: 320px; margin: 0 auto 8px; touch-action: none; user-select: none; }
        .pin { cursor: pointer; }
        .summary { font-size: 11px; color: var(--secondary-text-color); text-align: center; margin-top: 6px; line-height: 1.5; }
        .pcard { border: 1px solid var(--divider-color); border-radius: 12px; padding: 10px; margin-bottom: 8px; }
        .pctrl { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; font-size: 12px; margin-top: 6px; }
        .pctrl select, .pctrl input { background: var(--secondary-background-color, rgba(15,23,42,0.6)); color: var(--primary-text-color); border: 1px solid var(--divider-color); border-radius: 8px; padding: 4px 7px; font-size: 12px; }
        .rel-time { font-size: 11px; color: var(--primary-color); font-weight: 600; }
      </style>
    `;

    let body = '';
    if (this._tab === 'clock') {
      body = `
        <div class="row">
          ${AC_MODES.map((m) => `<button class="brush ${clockMode === m ? 'active' : ''}" data-cm="${m}">${m}</button>`).join('')}
        </div>
        <div class="row">
          ${['0', '1', '2', '3'].map((id) => `
            <button class="brush ${this._brush === id ? 'active' : ''}" data-brush="${id}">
              <span class="dot" style="background:${PROFILE_COLORS[id]}"></span>${this._profileLabel(id, prof)}
            </button>`).join('')}
        </div>
        <div class="dial-wrap">${this._buildDial(pins, prof, rules, times)}</div>
        <div class="summary">${this._summary(pins, prof)}</div>
      `;
    } else if (this._tab === 'profiles') {
      body = ['1', '2', '3'].map((id) => {
        const p = prof[id];
        return `
          <div class="pcard">
            <strong style="color:${PROFILE_COLORS[id]}">פרופיל ${id} — ${p.n || ''}</strong>
            <div class="pctrl">
              <label>מצב: <select data-pf="${id}:h">${HVAC_OPTIONS.map((o) => `<option value="${o}" ${p.h === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
              <label>מעלות: <input type="number" min="16" max="30" step="1" value="${p.t}" style="width:54px" data-pf="${id}:t"></label>
              <label>אוורור: <select data-pf="${id}:f">${FAN_OPTIONS.map((o) => `<option value="${o}" ${p.f === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
            </div>
          </div>`;
      }).join('');
    } else {
      body = Object.keys(REL_LABELS).map((k) => {
        const meta = REL_LABELS[k];
        const r = rules[k];
        const dt = this._ruleTime(k, r, times);
        return `
          <div class="pcard">
            <div class="hdr" style="margin:0">
              <div><strong style="font-size:13px">${meta.title}</strong><div class="summary" style="text-align:right;margin:0">${meta.hint}</div></div>
              <button class="toggle-btn ${r.en ? 'on' : ''}" data-rtog="${k}">${r.en ? 'פעיל' : 'כבוי'}</button>
            </div>
            <div class="pctrl">
              <label>דקות: <input type="number" min="0" max="180" step="5" value="${r.m}" style="width:56px" data-rmin="${k}"></label>
              <label>יעד: <select data-rval="${k}">${['0', '1', '2', '3'].map((id) => `<option value="${id}" ${String(r.v) === id ? 'selected' : ''}>${this._profileLabel(id, prof)}</option>`).join('')}</select></label>
              <span class="rel-time">${dt ? `בשבת הקרובה: ${formatHM(dt)}` : ''}</span>
            </div>
          </div>`;
      }).join('');
    }

    this.shadowRoot.innerHTML = `${style}
      <ha-card>
        <div class="hdr">
          <div class="title">❄️ ${this._config.title}</div>
          <button class="toggle-btn ${enabled ? 'on' : ''}" data-master="1">${enabled ? 'פעיל' : 'מושבת'}</button>
        </div>
        <div class="tabs">
          <button class="tab ${this._tab === 'clock' ? 'active' : ''}" data-tab="clock">שעון</button>
          <button class="tab ${this._tab === 'profiles' ? 'active' : ''}" data-tab="profiles">פרופילים ומעלות</button>
          <button class="tab ${this._tab === 'rel' ? 'active' : ''}" data-tab="rel">זמנים יחסיים</button>
        </div>
        ${body}
      </ha-card>`;

    this.shadowRoot.querySelector('[data-master]')?.addEventListener('click', () => {
      this._hass?.callService('input_boolean', 'toggle', { entity_id: this._config.enabled_entity });
    });
    this.shadowRoot.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { this._tab = b.dataset.tab; this._render(); }; });
    this.shadowRoot.querySelectorAll('[data-cm]').forEach((b) => {
      b.onclick = () => this._hass?.callService('input_select', 'select_option', { entity_id: this._config.clock_mode_entity, option: b.dataset.cm });
    });
    this.shadowRoot.querySelectorAll('[data-brush]').forEach((b) => { b.onclick = () => { this._brush = b.dataset.brush; this._render(); }; });
    this.shadowRoot.querySelectorAll('[data-pf]').forEach((el) => {
      el.onchange = () => {
        const [id, f] = el.dataset.pf.split(':');
        const np = this._getProfiles();
        np[id][f] = f === 't' ? Math.max(16, Math.min(30, Number(el.value) || 23)) : el.value;
        this._saveProfiles(np);
      };
    });
    this.shadowRoot.querySelectorAll('[data-rtog]').forEach((b) => {
      b.onclick = () => { const nr = this._getRules(); nr[b.dataset.rtog].en = nr[b.dataset.rtog].en ? 0 : 1; this._saveRules(nr); };
    });
    this.shadowRoot.querySelectorAll('[data-rmin]').forEach((el) => {
      el.onchange = () => { const nr = this._getRules(); nr[el.dataset.rmin].m = Math.max(0, Math.min(180, Number(el.value) || 0)); this._saveRules(nr); };
    });
    this.shadowRoot.querySelectorAll('[data-rval]').forEach((el) => {
      el.onchange = () => { const nr = this._getRules(); nr[el.dataset.rval].v = Number(el.value) || 0; this._saveRules(nr); };
    });

    const dial = this.shadowRoot.querySelector('.dial');
    if (dial) {
      const paint = (slot) => {
        const arr = (this._draftPins !== null ? this._draftPins : pins).split('');
        if (arr[slot] === this._brush) return;
        arr[slot] = this._brush;
        this._draftPins = arr.join('');
        const el = dial.querySelector(`[data-slot="${slot}"]`);
        if (el) el.setAttribute('fill', this._brush === '0' ? 'rgba(148,163,184,0.22)' : PROFILE_COLORS[this._brush]);
      };
      const slotFromEvent = (ev) => {
        const t = this.shadowRoot.elementFromPoint(ev.clientX, ev.clientY);
        return t?.dataset?.slot !== undefined ? Number(t.dataset.slot) : null;
      };
      dial.onpointerdown = (ev) => {
        const s = slotFromEvent(ev);
        if (s === null) return;
        this._dragging = true;
        dial.setPointerCapture?.(ev.pointerId);
        paint(s);
      };
      dial.onpointermove = (ev) => {
        if (!this._dragging) return;
        const s = slotFromEvent(ev);
        if (s !== null) paint(s);
      };
      const finish = () => {
        if (!this._dragging) return;
        this._dragging = false;
        if (this._draftPins !== null) {
          const out = this._draftPins;
          this._draftPins = null;
          this._hass?.callService('input_text', 'set_value', { entity_id: this._config.pins_entity, value: out });
        }
      };
      dial.onpointerup = finish;
      dial.onpointercancel = finish;
    }
  }
}

customElements.define('shabbat-clock-card', ShabbatClockCard);
window.customCards = window.customCards || [];
window.customCards.push({
  type: 'shabbat-clock-card',
  name: 'Shabbat AC Clock v2 (3 Profiles)',
  description: 'שעון שבת למזגן סלון עם 3 פרופילי מעלות וזמנים יחסיים',
});
})();

/* === shabbat-fans-clock-card.js === */
(() => {
/**
 * Shabbat Fans & Fan-Lights Clock Card — Zero-dependency RTL Hebrew ES module
 * Dual-ring 48-pin mechanical dial per room (Room 1, Room 3, Room 2):
 * - Outer ring: fan speed (0..6 or 0..3)
 * - Inner ring: fan light (0=off, 1=on)
 * - Tabs: חדר 1 | חדר 3 | חדר 2 | סיכום | זמנים יחסיים
 */

const ROOMS = [
  { id: 'room1', label: 'חדר 1', maxSpeed: 6, fanPins: 'input_text.shabbat_fan_room1_pins', lightPins: 'input_text.shabbat_fan_light_room1_pins' },
  { id: 'room3', label: 'חדר 3', maxSpeed: 3, fanPins: 'input_text.shabbat_fan_room3_pins', lightPins: 'input_text.shabbat_fan_light_room3_pins' },
  { id: 'room2', label: 'חדר 2', maxSpeed: 6, fanPins: 'input_text.shabbat_fan_room2_pins', lightPins: 'input_text.shabbat_fan_light_room2_pins' },
];

const SPEED_COLORS = ['#64748b', '#38bdf8', '#0ea5e9', '#10b981', '#84cc16', '#f59e0b', '#ef4444'];
const ANCHOR_LABELS = {
  pre_in: { title: 'לפני כניסת שבת', anchor: 'candle', sign: -1 },
  pre_out: { title: 'לפני צאת שבת', anchor: 'havdalah', sign: -1 },
  post_out: { title: 'אחרי צאת שבת', anchor: 'havdalah', sign: +1 },
};

const pad2 = (n) => String(n).padStart(2, '0');
const slotToTime = (s, end = false) => {
  if (end && s === 48) return '24:00';
  const k = ((s % 48) + 48) % 48;
  return `${pad2(Math.floor(k / 2))}:${k % 2 ? '30' : '00'}`;
};
const dateToSlot = (d) => (d.getHours() * 60 + d.getMinutes()) / 30;
const formatHM = (d) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

function normalizePins(raw, maxDigit = 6) {
  const s = String(raw || '').trim();
  const re = new RegExp(`^[0-${maxDigit}]+$`);
  if (s.length === 48 && re.test(s)) return s;
  return '0'.repeat(48);
}

function safeRules(raw) {
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function polar(cx, cy, r, slot) {
  const ang = ((slot / 48) * 360 - 90) * (Math.PI / 180);
  return { x: cx + r * Math.cos(ang), y: cy + r * Math.sin(ang) };
}

function arcPath(cx, cy, rOuter, rInner, s0, s1) {
  const a0 = polar(cx, cy, rOuter, s0);
  const a1 = polar(cx, cy, rOuter, s1);
  const b1 = polar(cx, cy, rInner, s1);
  const b0 = polar(cx, cy, rInner, s0);
  const large = s1 - s0 > 24 ? 1 : 0;
  return `M ${a0.x.toFixed(2)} ${a0.y.toFixed(2)} A ${rOuter} ${rOuter} 0 ${large} 1 ${a1.x.toFixed(2)} ${a1.y.toFixed(2)} L ${b1.x.toFixed(2)} ${b1.y.toFixed(2)} A ${rInner} ${rInner} 0 ${large} 0 ${b0.x.toFixed(2)} ${b0.y.toFixed(2)} Z`;
}

class ShabbatFansClockCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._hass = null;
    this._config = {};
    this._tab = 'room1';
    this._brushTarget = 'both'; // 'fan' | 'light' | 'both' | 'off'
    this._brushSpeed = 2;
    this._brushLight = 1;
    this._dragging = false;
    this._draftFan = null;
    this._draftLight = null;
    this._lastSig = null;
    this._pendingRender = false;
    this.shadowRoot.addEventListener('focusout', () => {
      if (this._pendingRender && !this._dragging) {
        this._pendingRender = false;
        setTimeout(() => {
          if (!this._isEditingControl()) this._render();
        }, 0);
      }
    });
  }

  setConfig(config) {
    this._config = {
      title: 'שעון שבת — מאווררים + תאורת מאווררים',
      enabled_entity: 'input_boolean.shabbat_fans_enabled',
      rel_entity: 'input_text.shabbat_fans_rel_rules',
      candle_entity: 'sensor.jewish_calendar_upcoming_candle_lighting_2',
      havdalah_entity: 'sensor.jewish_calendar_upcoming_havdalah_2',
      ...config,
    };
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: 'auto' };
  }

  getCardSize() {
    return 8;
  }

  _isEditingControl() {
    const tag = this.shadowRoot?.activeElement?.tagName;
    return tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA';
  }

  _stateSignature(hass) {
    const states = hass?.states || {};
    const ids = [
      this._config.enabled_entity,
      this._config.rel_entity,
      this._config.candle_entity,
      this._config.havdalah_entity,
      ...ROOMS.flatMap((r) => [r.fanPins, r.lightPins]),
    ];
    return ids.map((id) => `${id}=${states[id]?.state ?? ''}`).join('|');
  }

  set hass(hass) {
    this._hass = hass;
    const sig = this._stateSignature(hass);
    if (this._lastSig === sig) return;
    if (this._dragging || this._isEditingControl()) {
      this._pendingRender = true;
      return;
    }
    this._lastSig = sig;
    this._render();
  }

  _room(id) {
    return ROOMS.find((r) => r.id === id) || ROOMS[0];
  }

  _getFanPins(room) {
    if (this._draftFan && this._tab === room.id) return this._draftFan;
    return normalizePins(this._hass?.states?.[room.fanPins]?.state, room.maxSpeed);
  }

  _getLightPins(room) {
    if (this._draftLight && this._tab === room.id) return this._draftLight;
    return normalizePins(this._hass?.states?.[room.lightPins]?.state, 1);
  }

  _getRules() {
    return safeRules(this._hass?.states?.[this._config.rel_entity]?.state);
  }

  _saveRules(rules) {
    const str = JSON.stringify(rules.slice(0, 4));
    if (str.length <= 255) {
      this._hass?.callService('input_text', 'set_value', {
        entity_id: this._config.rel_entity,
        value: str,
      });
    }
  }

  _getShabbatTimes() {
    const cStr = this._hass?.states?.[this._config.candle_entity]?.state;
    const hStr = this._hass?.states?.[this._config.havdalah_entity]?.state;
    const candle = cStr ? new Date(cStr) : null;
    const havdalah = hStr ? new Date(hStr) : null;
    return {
      candle: candle && !isNaN(candle.getTime()) ? candle : null,
      havdalah: havdalah && !isNaN(havdalah.getTime()) ? havdalah : null,
    };
  }

  _ruleTime(rule, times) {
    const meta = ANCHOR_LABELS[rule.an] || ANCHOR_LABELS.pre_out;
    const base = meta.anchor === 'candle' ? times.candle : times.havdalah;
    if (!base) return null;
    return new Date(base.getTime() + meta.sign * Number(rule.m || 0) * 60000);
  }

  _buildRoomDial(room, fPins, lPins, rules, times) {
    const cx = 160, cy = 160, rFanOut = 132, rFanIn = 104, rLightOut = 100, rLightIn = 78;
    const parts = [];

    for (let i = 0; i < 48; i++) {
      const sp = Number(fPins[i] || 0);
      const lt = Number(lPins[i] || 0);
      const fColor = sp === 0 ? 'rgba(148,163,184,0.20)' : SPEED_COLORS[Math.min(sp, 6)];
      const lColor = lt === 1 ? '#fbbf24' : 'rgba(148,163,184,0.14)';
      parts.push(`<path data-ring="fan" data-slot="${i}" class="pin" d="${arcPath(cx, cy, rFanOut, rFanIn, i + 0.08, i + 0.92)}" fill="${fColor}" stroke="var(--card-background-color, #1e293b)" stroke-width="0.9"><title>${slotToTime(i)}–${slotToTime(i + 1, true)} · מאוורר: ${sp === 0 ? 'כבוי' : 'רמה ' + sp}</title></path>`);
      parts.push(`<path data-ring="light" data-slot="${i}" class="pin" d="${arcPath(cx, cy, rLightOut, rLightIn, i + 0.08, i + 0.92)}" fill="${lColor}" stroke="var(--card-background-color, #1e293b)" stroke-width="0.9"><title>${slotToTime(i)}–${slotToTime(i + 1, true)} · אור מאוורר: ${lt === 1 ? 'דלוק' : 'כבוי'}</title></path>`);
    }

    // Highlight enabled relative rules for this room
    rules.filter((r) => r.en && r.rm === room.id).forEach((r) => {
      const dt = this._ruleTime(r, times);
      if (!dt) return;
      const color = r.l === 1 ? '#fbbf24' : (r.f > 0 ? SPEED_COLORS[Math.min(r.f, 6)] : '#94a3b8');
      if (r.an === 'pre_out' && times.havdalah) {
        const s0 = dateToSlot(dt);
        let s1 = dateToSlot(times.havdalah);
        if (s1 < s0) s1 += 48;
        parts.push(`<path d="${arcPath(cx, cy, rFanOut + 10, rFanOut + 3, s0, Math.min(s1, s0 + 47))}" fill="${color}" opacity="0.92"><title>${ANCHOR_LABELS[r.an].title}: ${formatHM(dt)}–${formatHM(times.havdalah)}</title></path>`);
      } else {
        const p = polar(cx, cy, rFanOut + 7, dateToSlot(dt));
        parts.push(`<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="5" fill="${color}" stroke="#fff" stroke-width="1.5"><title>${ANCHOR_LABELS[r.an].title}: ${formatHM(dt)}</title></circle>`);
      }
    });

    // Hour labels
    for (let h = 0; h < 24; h += 3) {
      const p = polar(cx, cy, rLightIn - 15, h * 2);
      parts.push(`<text x="${p.x.toFixed(1)}" y="${(p.y + 4).toFixed(1)}" text-anchor="middle" font-size="11" fill="var(--secondary-text-color, #94a3b8)">${pad2(h)}</text>`);
    }

    // Upcoming Shabbat markers
    if (times.candle) {
      const p = polar(cx, cy, rFanOut + 20, dateToSlot(times.candle));
      parts.push(`<text x="${p.x.toFixed(1)}" y="${(p.y + 4).toFixed(1)}" text-anchor="middle" font-size="13"><title>כניסת שבת: ${formatHM(times.candle)}</title>🕯️</text>`);
    }
    if (times.havdalah) {
      const p = polar(cx, cy, rFanOut + 20, dateToSlot(times.havdalah));
      parts.push(`<text x="${p.x.toFixed(1)}" y="${(p.y + 4).toFixed(1)}" text-anchor="middle" font-size="13"><title>צאת שבת: ${formatHM(times.havdalah)}</title>✨</text>`);
    }

    const now = new Date();
    const cur = Math.floor(dateToSlot(now));
    parts.push(`<circle cx="${cx}" cy="${cy}" r="34" fill="var(--card-background-color, #0f172a)" stroke="var(--primary-color, #38bdf8)" stroke-width="2"/>`);
    parts.push(`<text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="12" font-weight="700" fill="var(--primary-text-color, #f8fafc)">${room.label}</text>`);
    parts.push(`<text x="${cx}" y="${cy + 12}" text-anchor="middle" font-size="10" fill="var(--secondary-text-color)">מ:${fPins[cur]} · א:${lPins[cur] === '1' ? 'דלוק' : 'כבוי'}</text>`);

    return `<svg class="dial" viewBox="-12 -12 344 344" width="100%">${parts.join('')}</svg>`;
  }

  _render() {
    if (!this._hass) return;
    this._lastSig = this._stateSignature(this._hass);
    this._pendingRender = false;
    const enabled = this._hass.states[this._config.enabled_entity]?.state === 'on';
    const rules = this._getRules();
    const times = this._getShabbatTimes();

    const style = `
      <style>
        :host { display: block; direction: rtl; font-family: inherit; }
        ha-card { padding: 14px; border-radius: 16px; }
        .hdr { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px; }
        .title { font-size: 16px; font-weight: 700; color: var(--primary-text-color); }
        .toggle-btn { border: none; border-radius: 999px; padding: 4px 11px; font-size: 11px; font-weight: 700; cursor: pointer; color: #fff; background: #64748b; }
        .toggle-btn.on { background: #10b981; }
        .tabs { display: grid; grid-template-columns: repeat(5, 1fr); gap: 5px; margin-bottom: 12px; }
        .tab { border: 1px solid var(--divider-color, rgba(255,255,255,0.12)); background: transparent; color: var(--secondary-text-color); border-radius: 9px; padding: 6px 3px; font-size: 11px; font-weight: 600; cursor: pointer; }
        .tab.active { background: var(--primary-color, #38bdf8); color: #fff; border-color: transparent; }
        .dial-wrap { max-width: 315px; margin: 0 auto 8px; touch-action: none; user-select: none; }
        .pin { cursor: pointer; }
        .row { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; margin-bottom: 8px; align-items: center; }
        .chip { border: 1px solid var(--divider-color); background: rgba(148,163,184,0.12); color: var(--primary-text-color); border-radius: 999px; padding: 4px 9px; font-size: 11px; font-weight: 600; cursor: pointer; }
        .chip.active { background: var(--primary-color, #38bdf8); color: #fff; border-color: transparent; }
        .hint { font-size: 11px; color: var(--secondary-text-color); text-align: center; margin-bottom: 6px; }
        .sum-row { margin-bottom: 10px; }
        .sum-lbl { font-size: 12px; font-weight: 700; margin-bottom: 4px; display: flex; justify-content: space-between; }
        .bar { display: grid; grid-template-columns: repeat(48, 1fr); height: 10px; border-radius: 5px; overflow: hidden; margin-bottom: 3px; gap: 1px; background: rgba(148,163,184,0.12); }
        .bar-lbls { display: flex; justify-content: space-between; font-size: 10px; color: var(--secondary-text-color); }
        .rel-card { border: 1px solid var(--divider-color); border-radius: 12px; padding: 10px; margin-bottom: 8px; display: flex; flex-direction: column; gap: 7px; }
        .rel-ctrl { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; font-size: 11px; }
        .rel-ctrl select, .rel-ctrl input { background: var(--secondary-background-color, rgba(15,23,42,0.6)); color: var(--primary-text-color); border: 1px solid var(--divider-color); border-radius: 7px; padding: 3px 6px; font-size: 11px; }
        .rel-time { font-size: 11px; color: var(--primary-color); font-weight: 600; }
      </style>
    `;

    let body = '';
    if (this._tab === 'summary') {
      body = ROOMS.map((rm) => {
        const fp = this._getFanPins(rm);
        const lp = this._getLightPins(rm);
        return `
          <div class="sum-row">
            <div class="sum-lbl"><span>${rm.label}</span><span style="font-size:10px;color:var(--secondary-text-color)">עליון: מאוורר · תחתון: אור</span></div>
            <div class="bar">${fp.split('').map((c, i) => `<span title="${slotToTime(i)} רמה ${c}" style="background:${c === '0' ? 'rgba(148,163,184,0.18)' : SPEED_COLORS[Number(c)]}"></span>`).join('')}</div>
            <div class="bar">${lp.split('').map((c, i) => `<span title="${slotToTime(i)} אור ${c === '1' ? 'דלוק' : 'כבוי'}" style="background:${c === '1' ? '#fbbf24' : 'rgba(148,163,184,0.12)'}"></span>`).join('')}</div>
          </div>`;
      }).join('') + `<div class="bar-lbls"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>24:00</span></div>`;
    } else if (this._tab === 'rel') {
      body = rules.map((r, idx) => {
        const dt = this._ruleTime(r, times);
        return `
          <div class="rel-card">
            <div class="hdr" style="margin:0">
              <strong style="font-size:12px">חוק ${idx + 1} · ${this._room(r.rm).label}</strong>
              <div style="display:flex;gap:5px">
                <button class="toggle-btn ${r.en ? 'on' : ''}" data-rtog="${idx}">${r.en ? 'פעיל' : 'כבוי'}</button>
                <button class="chip" data-rdel="${idx}">✕</button>
              </div>
            </div>
            <div class="rel-ctrl">
              <select data-rfield="${idx}:rm">${ROOMS.map((rm) => `<option value="${rm.id}" ${r.rm === rm.id ? 'selected' : ''}>${rm.label}</option>`).join('')}</select>
              <select data-rfield="${idx}:an">${Object.entries(ANCHOR_LABELS).map(([k, v]) => `<option value="${k}" ${r.an === k ? 'selected' : ''}>${v.title}</option>`).join('')}</select>
              <label>דק׳ <input type="number" min="0" max="180" step="5" value="${r.m}" style="width:52px" data-rfield="${idx}:m"></label>
            </div>
            <div class="rel-ctrl">
              <label>מאוורר:
                <select data-rfield="${idx}:f">
                  <option value="-1" ${r.f == -1 ? 'selected' : ''}>ללא שינוי</option>
                  <option value="0" ${r.f == 0 ? 'selected' : ''}>כבוי</option>
                  ${[1, 2, 3, 4, 5, 6].map((n) => `<option value="${n}" ${r.f == n ? 'selected' : ''}>רמה ${n}</option>`).join('')}
                </select>
              </label>
              <label>אור:
                <select data-rfield="${idx}:l">
                  <option value="-1" ${r.l == -1 ? 'selected' : ''}>ללא שינוי</option>
                  <option value="0" ${r.l == 0 ? 'selected' : ''}>כבוי</option>
                  <option value="1" ${r.l == 1 ? 'selected' : ''}>דלוק</option>
                </select>
              </label>
              <span class="rel-time">${dt ? `בשבת: ${formatHM(dt)}` : ''}</span>
            </div>
          </div>`;
      }).join('') + (rules.length < 4 ? `<div class="row"><button class="chip active" data-radd="1">+ הוסף חוק יחסי לחדר</button></div>` : '')
      + `<div class="hint">חוק "לפני צאת שבת" גובר על השעון עד צאת שבת ומוצג על הגלגל של החדר</div>`;
    } else {
      const rm = this._room(this._tab);
      const fp = this._getFanPins(rm);
      const lp = this._getLightPins(rm);
      const spVal = Math.min(this._brushSpeed, rm.maxSpeed);
      body = `
        <div class="hint">טבעת חיצונית: מאוורר (0–${rm.maxSpeed}) · טבעת פנימית: אור מאוורר</div>
        <div class="row">
          ${[['fan', 'מאוורר'], ['light', 'תאורה'], ['both', 'שניהם'], ['off', 'כבה']].map(([k, lbl]) => `
            <button class="chip ${this._brushTarget === k ? 'active' : ''}" data-bt="${k}">${lbl}</button>`).join('')}
        </div>
        ${this._brushTarget === 'fan' || this._brushTarget === 'both' ? `
          <div class="row">
            ${Array.from({ length: rm.maxSpeed + 1 }, (_, n) => `
              <button class="chip ${spVal === n ? 'active' : ''}" data-bs="${n}" style="${spVal === n ? `background:${SPEED_COLORS[n]};color:#fff` : ''}">${n === 0 ? 'כבוי' : n}</button>`).join('')}
          </div>` : ''}
        ${this._brushTarget === 'light' || this._brushTarget === 'both' ? `
          <div class="row">
            <button class="chip ${this._brushLight === 1 ? 'active' : ''}" data-bl="1">אור דלוק</button>
            <button class="chip ${this._brushLight === 0 ? 'active' : ''}" data-bl="0">אור כבוי</button>
          </div>` : ''}
        <div class="dial-wrap">${this._buildRoomDial(rm, fp, lp, rules, times)}</div>
        <div class="row"><button class="chip" data-rclear="${rm.id}">נקה חדר ${rm.label}</button></div>
      `;
    }

    this.shadowRoot.innerHTML = `${style}
      <ha-card>
        <div class="hdr">
          <div class="title">🌀 ${this._config.title}</div>
          <button class="toggle-btn ${enabled ? 'on' : ''}" data-master="1">${enabled ? 'פעיל' : 'מושבת'}</button>
        </div>
        <div class="tabs">
          ${ROOMS.map((rm) => `<button class="tab ${this._tab === rm.id ? 'active' : ''}" data-tab="${rm.id}">${rm.label}</button>`).join('')}
          <button class="tab ${this._tab === 'summary' ? 'active' : ''}" data-tab="summary">סיכום</button>
          <button class="tab ${this._tab === 'rel' ? 'active' : ''}" data-tab="rel">יחסיים</button>
        </div>
        ${body}
      </ha-card>`;

    this.shadowRoot.querySelector('[data-master]')?.addEventListener('click', () => {
      this._hass?.callService('input_boolean', 'toggle', { entity_id: this._config.enabled_entity });
    });
    this.shadowRoot.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { this._tab = b.dataset.tab; this._render(); }; });
    this.shadowRoot.querySelectorAll('[data-bt]').forEach((b) => { b.onclick = () => { this._brushTarget = b.dataset.bt; this._render(); }; });
    this.shadowRoot.querySelectorAll('[data-bs]').forEach((b) => { b.onclick = () => { this._brushSpeed = Number(b.dataset.bs); this._render(); }; });
    this.shadowRoot.querySelectorAll('[data-bl]').forEach((b) => { b.onclick = () => { this._brushLight = Number(b.dataset.bl); this._render(); }; });
    this.shadowRoot.querySelector('[data-rclear]')?.addEventListener('click', (e) => {
      const rm = this._room(e.currentTarget.dataset.rclear);
      this._hass?.callService('input_text', 'set_value', { entity_id: rm.fanPins, value: '0'.repeat(48) });
      this._hass?.callService('input_text', 'set_value', { entity_id: rm.lightPins, value: '0'.repeat(48) });
    });
    // Relative rules handlers
    this.shadowRoot.querySelector('[data-radd]')?.addEventListener('click', () => {
      const nr = this._getRules();
      nr.push({ rm: 'room2', an: 'pre_out', m: 60, en: 1, f: -1, l: 1 });
      this._saveRules(nr);
    });
    this.shadowRoot.querySelectorAll('[data-rtog]').forEach((b) => {
      b.onclick = () => { const nr = this._getRules(); const i = Number(b.dataset.rtog); nr[i].en = nr[i].en ? 0 : 1; this._saveRules(nr); };
    });
    this.shadowRoot.querySelectorAll('[data-rdel]').forEach((b) => {
      b.onclick = () => { const nr = this._getRules(); nr.splice(Number(b.dataset.rdel), 1); this._saveRules(nr); };
    });
    this.shadowRoot.querySelectorAll('[data-rfield]').forEach((el) => {
      el.onchange = () => {
        const [idxStr, field] = el.dataset.rfield.split(':');
        const nr = this._getRules();
        const i = Number(idxStr);
        nr[i][field] = (field === 'm' || field === 'f' || field === 'l') ? Number(el.value) : el.value;
        this._saveRules(nr);
      };
    });

    // Pointer painting on dual-ring dial
    const dial = this.shadowRoot.querySelector('.dial');
    if (dial && ROOMS.some((r) => r.id === this._tab)) {
      const rm = this._room(this._tab);
      const paint = (slot) => {
        const fArr = (this._draftFan !== null ? this._draftFan : this._getFanPins(rm)).split('');
        const lArr = (this._draftLight !== null ? this._draftLight : this._getLightPins(rm)).split('');
        const sp = Math.min(this._brushSpeed, rm.maxSpeed);
        if (this._brushTarget === 'off') {
          fArr[slot] = '0'; lArr[slot] = '0';
        } else {
          if (this._brushTarget === 'fan' || this._brushTarget === 'both') fArr[slot] = String(sp);
          if (this._brushTarget === 'light' || this._brushTarget === 'both') lArr[slot] = String(this._brushLight);
        }
        this._draftFan = fArr.join('');
        this._draftLight = lArr.join('');
        const fe = dial.querySelector(`[data-ring="fan"][data-slot="${slot}"]`);
        const le = dial.querySelector(`[data-ring="light"][data-slot="${slot}"]`);
        if (fe) fe.setAttribute('fill', fArr[slot] === '0' ? 'rgba(148,163,184,0.20)' : SPEED_COLORS[Number(fArr[slot])]);
        if (le) le.setAttribute('fill', lArr[slot] === '1' ? '#fbbf24' : 'rgba(148,163,184,0.14)');
      };
      const slotFromEvent = (ev) => {
        const t = this.shadowRoot.elementFromPoint(ev.clientX, ev.clientY);
        return t?.dataset?.slot !== undefined ? Number(t.dataset.slot) : null;
      };
      dial.onpointerdown = (ev) => {
        const s = slotFromEvent(ev);
        if (s === null) return;
        this._dragging = true;
        dial.setPointerCapture?.(ev.pointerId);
        paint(s);
      };
      dial.onpointermove = (ev) => {
        if (!this._dragging) return;
        const s = slotFromEvent(ev);
        if (s !== null) paint(s);
      };
      const finish = () => {
        if (!this._dragging) return;
        this._dragging = false;
        if (this._draftFan !== null) {
          const fo = this._draftFan, lo = this._draftLight;
          this._draftFan = null; this._draftLight = null;
          this._hass?.callService('input_text', 'set_value', { entity_id: rm.fanPins, value: fo });
          this._hass?.callService('input_text', 'set_value', { entity_id: rm.lightPins, value: lo });
        }
      };
      dial.onpointerup = finish;
      dial.onpointercancel = finish;
    }
  }
}

customElements.define('shabbat-fans-clock-card', ShabbatFansClockCard);
window.customCards = window.customCards || [];
window.customCards.push({
  type: 'shabbat-fans-clock-card',
  name: 'Shabbat Fans & Lights Clock (48-Pin)',
  description: 'שעון שבת כפול-טבעת למאווררי תקרה ותאורתם עם לשוניות לפי חדר וזמנים יחסיים',
});
})();

/* === shabbat-lights-clock-card.js === */
(() => {
/**
 * Shabbat Lights Clock Card — Zero-dependency RTL Hebrew ES module Web Component
 * 24-hour 48-pin multi-mode mechanical dial for regular Shabbat lights with:
 * - Tab 1: שעון (48-pin colored dial 0..4 + upcoming Shabbat candle/havdalah & relative rule arcs)
 * - Tab 2: מצבים (1–4) (comparison matrix of 6 light zones across input_boolean.shabbat_p1..p4_*)
 * - Tab 3: זמנים יחסיים (pre_in, pre_out, post_out rules with exact upcoming Shabbat clock times)
 */

const LIGHT_MODES = [
  { id: '0', label: 'כבוי', color: '#64748b', bg: 'rgba(100,116,139,0.18)' },
  { id: '1', label: 'בוקר (1)', color: '#f59e0b', bg: 'rgba(245,158,11,0.22)' },
  { id: '2', label: 'צהריים (2)', color: '#38bdf8', bg: 'rgba(56,189,248,0.22)' },
  { id: '3', label: 'ערב (3)', color: '#f97316', bg: 'rgba(249,115,22,0.22)' },
  { id: '4', label: 'לילה (4)', color: '#8b5cf6', bg: 'rgba(139,92,246,0.22)' },
];

const LIGHT_ZONES = [
  { key: 'kitchen', label: 'מטבח' },
  { key: 'dining', label: 'כניסה למטבח' },
  { key: 'door_light', label: 'אור דלת' },
  { key: 'sofa', label: 'ספה' },
  { key: 'living_hall', label: 'סלון מסדרון' },
  { key: 'hallway_bulbs', label: 'מנורות מסדרון' },
];

const REL_LABELS = {
  pre_in: { title: 'לפני כניסת שבת', anchor: 'candle', sign: -1, hint: 'נדלק עוד לפני כניסת שבת' },
  pre_out: { title: 'לפני צאת שבת', anchor: 'havdalah', sign: -1, hint: 'גובר על השעון עד צאת שבת' },
  post_out: { title: 'אחרי צאת שבת', anchor: 'havdalah', sign: +1, hint: 'פעולה חד-פעמית במוצאי שבת' },
};

const pad2 = (n) => String(n).padStart(2, '0');
const slotToTime = (s, end = false) => {
  if (end && s === 48) return '24:00';
  const k = ((s % 48) + 48) % 48;
  return `${pad2(Math.floor(k / 2))}:${k % 2 ? '30' : '00'}`;
};
const dateToSlot = (d) => (d.getHours() * 60 + d.getMinutes()) / 30;
const formatHM = (d) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

function safeJson(str, fallback) {
  try {
    const v = JSON.parse(str);
    return v && typeof v === 'object' ? v : fallback;
  } catch {
    return fallback;
  }
}

function normalizePins(raw) {
  const s = String(raw || '').trim();
  if (s.length === 48 && /^[0-4]+$/.test(s)) return s;
  return '0'.repeat(48);
}

function polar(cx, cy, r, slot) {
  const ang = ((slot / 48) * 360 - 90) * (Math.PI / 180);
  return { x: cx + r * Math.cos(ang), y: cy + r * Math.sin(ang) };
}

function arcPath(cx, cy, rOuter, rInner, s0, s1) {
  const a0 = polar(cx, cy, rOuter, s0);
  const a1 = polar(cx, cy, rOuter, s1);
  const b1 = polar(cx, cy, rInner, s1);
  const b0 = polar(cx, cy, rInner, s0);
  const large = s1 - s0 > 24 ? 1 : 0;
  return `M ${a0.x.toFixed(2)} ${a0.y.toFixed(2)} A ${rOuter} ${rOuter} 0 ${large} 1 ${a1.x.toFixed(2)} ${a1.y.toFixed(2)} L ${b1.x.toFixed(2)} ${b1.y.toFixed(2)} A ${rInner} ${rInner} 0 ${large} 0 ${b0.x.toFixed(2)} ${b0.y.toFixed(2)} Z`;
}

function modeColor(m) {
  const found = LIGHT_MODES.find((x) => x.id === String(m));
  return found ? found.color : '#64748b';
}

function modeLabel(m) {
  const found = LIGHT_MODES.find((x) => x.id === String(m));
  return found ? found.label : 'כבוי';
}

function summarizeRanges(pins) {
  const out = [];
  let start = 0;
  while (start < 48) {
    const ch = pins[start];
    let end = start + 1;
    while (end < 48 && pins[end] === ch) end++;
    if (ch !== '0') {
      out.push(`${modeLabel(ch)}: ${slotToTime(start)}–${slotToTime(end, true)}`);
    }
    start = end;
  }
  return out.length ? out.join(' · ') : 'כל התאורה כבויה (24 שעות)';
}

class ShabbatLightsClockCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._hass = null;
    this._config = {};
    this._tab = 'clock';
    this._brush = '3';
    this._dragging = false;
    this._draftPins = null;
    this._rendered = false;
    this._lastSig = null;
    this._pendingRender = false;
    this.shadowRoot.addEventListener('focusout', () => {
      if (this._pendingRender && !this._dragging) {
        this._pendingRender = false;
        setTimeout(() => {
          if (!this._isEditingControl()) this._render();
        }, 0);
      }
    });
  }

  setConfig(config) {
    this._config = {
      title: 'שעון שבת — תאורה רגילה',
      pins_entity: 'input_text.shabbat_lights_pins',
      rel_entity: 'input_text.shabbat_lights_rel_rules',
      candle_entity: 'sensor.jewish_calendar_upcoming_candle_lighting_2',
      havdalah_entity: 'sensor.jewish_calendar_upcoming_havdalah_2',
      ...config,
    };
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: 'auto' };
  }

  getCardSize() {
    return 8;
  }

  _isEditingControl() {
    const tag = this.shadowRoot?.activeElement?.tagName;
    return tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA';
  }

  _stateSignature(hass) {
    const states = hass?.states || {};
    const ids = [
      this._config.pins_entity,
      this._config.rel_entity,
      this._config.candle_entity,
      this._config.havdalah_entity,
      'binary_sensor.jewish_calendar_issur_melacha_in_effect_2',
      ...LIGHT_MODES.slice(1).flatMap((m) =>
        LIGHT_ZONES.map((z) => `input_boolean.shabbat_p${m.id}_${z.key}`)
      ),
    ];
    return ids.map((id) => `${id}=${states[id]?.state ?? ''}`).join('|');
  }

  set hass(hass) {
    this._hass = hass;
    const sig = this._stateSignature(hass);
    if (this._lastSig === sig) return;
    if (this._dragging || this._isEditingControl()) {
      this._pendingRender = true;
      return;
    }
    this._lastSig = sig;
    this._render();
  }

  _getPins() {
    if (this._draftPins !== null) return this._draftPins;
    return normalizePins(this._hass?.states?.[this._config.pins_entity]?.state);
  }

  _getRules() {
    const def = {
      pre_in: { en: 0, m: 30, v: 3 },
      pre_out: { en: 0, m: 60, v: 3 },
      post_out: { en: 0, m: 15, v: 0 },
    };
    const raw = this._hass?.states?.[this._config.rel_entity]?.state;
    const parsed = safeJson(raw, {});
    return {
      pre_in: { ...def.pre_in, ...(parsed.pre_in || {}) },
      pre_out: { ...def.pre_out, ...(parsed.pre_out || {}) },
      post_out: { ...def.post_out, ...(parsed.post_out || {}) },
    };
  }

  _getShabbatTimes() {
    const cStr = this._hass?.states?.[this._config.candle_entity]?.state;
    const hStr = this._hass?.states?.[this._config.havdalah_entity]?.state;
    const candle = cStr ? new Date(cStr) : null;
    const havdalah = hStr ? new Date(hStr) : null;
    return {
      candle: candle && !isNaN(candle.getTime()) ? candle : null,
      havdalah: havdalah && !isNaN(havdalah.getTime()) ? havdalah : null,
    };
  }

  _computeRuleTime(key, rule, times) {
    const meta = REL_LABELS[key];
    const base = meta.anchor === 'candle' ? times.candle : times.havdalah;
    if (!base) return null;
    return new Date(base.getTime() + meta.sign * Number(rule.m || 0) * 60000);
  }

  _savePins(pins) {
    this._hass?.callService('input_text', 'set_value', {
      entity_id: this._config.pins_entity,
      value: pins,
    });
  }

  _saveRules(rules) {
    const str = JSON.stringify(rules);
    if (str.length <= 255) {
      this._hass?.callService('input_text', 'set_value', {
        entity_id: this._config.rel_entity,
        value: str,
      });
    }
  }

  _toggleZone(modeId, zoneKey) {
    const eid = `input_boolean.shabbat_p${modeId}_${zoneKey}`;
    this._hass?.callService('input_boolean', 'toggle', { entity_id: eid });
  }

  _applyPreset(name) {
    let arr = new Array(48).fill('0');
    const fill = (s, e, m) => { for (let i = s; i < e; i++) arr[i] = m; };
    if (name === 'classic') {
      fill(20, 26, '1'); // 10-13 בוקר
      fill(26, 30, '2'); // 13-15 צהריים
      fill(30, 44, '3'); // 15-22 ערב
      fill(44, 47, '4'); // 22-23:30 לילה
    } else if (name === 'night') {
      fill(32, 48, '4');
      fill(0, 14, '4');
    } else if (name === 'clear') {
      arr.fill('0');
    }
    this._draftPins = null;
    this._savePins(arr.join(''));
    this._render();
  }

  _buildWheelSvg(pins, rules, times) {
    const cx = 160, cy = 160, rOut = 132, rIn = 86;
    const parts = [];
    // Subtle outer guide
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${rOut + 8}" fill="none" stroke="var(--divider-color, rgba(255,255,255,0.12))" stroke-width="1"/>`);

    // 48 clickable pin wedges
    for (let i = 0; i < 48; i++) {
      const m = pins[i];
      const d = arcPath(cx, cy, rOut, rIn, i + 0.08, i + 0.92);
      const fill = m === '0' ? 'rgba(148,163,184,0.22)' : modeColor(m);
      parts.push(`<path data-slot="${i}" class="pin" d="${d}" fill="${fill}" stroke="var(--card-background-color, #1e293b)" stroke-width="1"><title>${slotToTime(i)}–${slotToTime(i + 1, true)} · ${modeLabel(m)}</title></path>`);
    }

    // Relative-rule override arc overlay (outside the pins)
    if (rules.pre_out.en && times.havdalah) {
      const tStart = this._computeRuleTime('pre_out', rules.pre_out, times);
      const s0 = dateToSlot(tStart);
      const s1 = dateToSlot(times.havdalah);
      const endS = s1 < s0 ? s1 + 48 : s1;
      const d = arcPath(cx, cy, rOut + 11, rOut + 3, s0, Math.min(endS, s0 + 47));
      parts.push(`<path d="${d}" fill="${modeColor(rules.pre_out.v)}" opacity="0.92"><title>לפני צאת שבת: ${formatHM(tStart)}–${formatHM(times.havdalah)} → ${modeLabel(rules.pre_out.v)}</title></path>`);
    }
    if (rules.pre_in.en && times.candle) {
      const tStart = this._computeRuleTime('pre_in', rules.pre_in, times);
      const p = polar(cx, cy, rOut + 7, dateToSlot(tStart));
      parts.push(`<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="5" fill="${modeColor(rules.pre_in.v)}" stroke="#fff" stroke-width="1.5"><title>לפני כניסת שבת: ${formatHM(tStart)} → ${modeLabel(rules.pre_in.v)}</title></circle>`);
    }
    if (rules.post_out.en && times.havdalah) {
      const tPost = this._computeRuleTime('post_out', rules.post_out, times);
      const p = polar(cx, cy, rOut + 7, dateToSlot(tPost));
      parts.push(`<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="5" fill="${modeColor(rules.post_out.v)}" stroke="#fff" stroke-width="1.5"><title>אחרי צאת שבת: ${formatHM(tPost)} → ${modeLabel(rules.post_out.v)}</title></circle>`);
    }

    // Hour labels (0, 3, 6, 9, 12, 15, 18, 21)
    for (let h = 0; h < 24; h += 3) {
      const p = polar(cx, cy, rIn - 16, h * 2);
      parts.push(`<text x="${p.x.toFixed(1)}" y="${(p.y + 4).toFixed(1)}" text-anchor="middle" font-size="11" fill="var(--secondary-text-color, #94a3b8)">${pad2(h)}</text>`);
    }

    // Upcoming Shabbat markers (candle lighting & havdalah)
    if (times.candle) {
      const p = polar(cx, cy, rOut + 20, dateToSlot(times.candle));
      parts.push(`<text x="${p.x.toFixed(1)}" y="${(p.y + 4).toFixed(1)}" text-anchor="middle" font-size="13"><title>כניסת שבת הקרובה: ${formatHM(times.candle)}</title>🕯️</text>`);
    }
    if (times.havdalah) {
      const p = polar(cx, cy, rOut + 20, dateToSlot(times.havdalah));
      parts.push(`<text x="${p.x.toFixed(1)}" y="${(p.y + 4).toFixed(1)}" text-anchor="middle" font-size="13"><title>צאת שבת הקרובה: ${formatHM(times.havdalah)}</title>✨</text>`);
    }

    // Center indicator (current time slot)
    const now = new Date();
    const curSlot = Math.floor(dateToSlot(now));
    const curMode = pins[curSlot] || '0';
    const handEnd = polar(cx, cy, rIn - 2, dateToSlot(now));
    parts.push(`<line x1="${cx}" y1="${cy}" x2="${handEnd.x.toFixed(1)}" y2="${handEnd.y.toFixed(1)}" stroke="var(--primary-color, #38bdf8)" stroke-width="2" stroke-linecap="round" opacity="0.7"/>`);
    parts.push(`<circle cx="${cx}" cy="${cy}" r="38" fill="var(--card-background-color, #0f172a)" stroke="${modeColor(curMode)}" stroke-width="2.5"/>`);
    parts.push(`<text x="${cx}" y="${cy - 5}" text-anchor="middle" font-size="13" font-weight="700" fill="var(--primary-text-color, #f8fafc)">${formatHM(now)}</text>`);
    parts.push(`<text x="${cx}" y="${cy + 13}" text-anchor="middle" font-size="11" fill="${modeColor(curMode)}">${modeLabel(curMode)}</text>`);

    return `<svg class="dial" viewBox="-12 -12 344 344" width="100%">${parts.join('')}</svg>`;
  }

  _render() {
    if (!this._hass) return;
    this._lastSig = this._stateSignature(this._hass);
    this._pendingRender = false;
    const pins = this._getPins();
    const rules = this._getRules();
    const times = this._getShabbatTimes();
    const issurOn = this._hass.states['binary_sensor.jewish_calendar_issur_melacha_in_effect_2']?.state === 'on';

    const style = `
      <style>
        :host { display: block; direction: rtl; font-family: inherit; }
        ha-card { padding: 14px; border-radius: 16px; }
        .hdr { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px; }
        .title { font-size: 16px; font-weight: 700; color: var(--primary-text-color); display: flex; align-items: center; gap: 6px; }
        .badge { font-size: 11px; padding: 3px 8px; border-radius: 999px; font-weight: 600; background: ${issurOn ? 'rgba(245,158,11,0.22)' : 'rgba(100,116,139,0.2)'}; color: ${issurOn ? '#f59e0b' : 'var(--secondary-text-color)'}; }
        .tabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-bottom: 12px; }
        .tab { border: 1px solid var(--divider-color, rgba(255,255,255,0.12)); background: transparent; color: var(--secondary-text-color); border-radius: 10px; padding: 7px 6px; font-size: 12px; font-weight: 600; cursor: pointer; }
        .tab.active { background: var(--primary-color, #38bdf8); color: #fff; border-color: transparent; }
        .dial-wrap { max-width: 320px; margin: 0 auto 8px; touch-action: none; user-select: none; }
        .pin { cursor: pointer; transition: opacity .12s; }
        .pin:hover { opacity: 0.82; }
        .brushes { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; margin-bottom: 8px; }
        .brush { display: inline-flex; align-items: center; gap: 5px; border: 2px solid transparent; border-radius: 999px; padding: 5px 10px; font-size: 12px; font-weight: 600; cursor: pointer; color: var(--primary-text-color); background: rgba(148,163,184,0.12); }
        .brush.active { border-color: #fff; box-shadow: 0 0 0 1px var(--primary-color); }
        .dot { width: 10px; height: 10px; border-radius: 50%; display: inline-block; }
        .presets { display: flex; gap: 6px; justify-content: center; margin-top: 8px; flex-wrap: wrap; }
        .pbtn { border: 1px solid var(--divider-color); background: transparent; color: var(--primary-text-color); border-radius: 8px; padding: 5px 10px; font-size: 11px; cursor: pointer; }
        .summary { font-size: 11px; color: var(--secondary-text-color); text-align: center; margin-top: 6px; line-height: 1.5; }
        .shab-info { font-size: 11px; color: var(--secondary-text-color); text-align: center; margin-bottom: 6px; }
        table.mx { width: 100%; border-collapse: collapse; font-size: 12px; }
        table.mx th, table.mx td { padding: 6px 4px; text-align: center; border-bottom: 1px solid var(--divider-color, rgba(255,255,255,0.08)); }
        table.mx th.zone, table.mx td.zone { text-align: right; font-weight: 600; }
        .cell-btn { width: 30px; height: 24px; border-radius: 7px; border: 1px solid var(--divider-color); background: rgba(100,116,139,0.18); color: var(--secondary-text-color); cursor: pointer; font-weight: 700; }
        .cell-btn.on { color: #fff; border-color: transparent; }
        .rel-row { border: 1px solid var(--divider-color, rgba(255,255,255,0.12)); border-radius: 12px; padding: 10px; margin-bottom: 8px; display: flex; flex-direction: column; gap: 8px; }
        .rel-top { display: flex; justify-content: space-between; align-items: center; }
        .rel-title { font-size: 13px; font-weight: 700; }
        .rel-time { font-size: 11px; color: var(--primary-color, #38bdf8); font-weight: 600; }
        .rel-ctrl { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; font-size: 12px; }
        .rel-ctrl input[type=number], .rel-ctrl select { background: var(--secondary-background-color, rgba(15,23,42,0.6)); color: var(--primary-text-color); border: 1px solid var(--divider-color); border-radius: 8px; padding: 4px 7px; font-size: 12px; }
        .toggle-btn { border: none; border-radius: 999px; padding: 4px 10px; font-size: 11px; font-weight: 700; cursor: pointer; color: #fff; background: #64748b; }
        .toggle-btn.on { background: #10b981; }
      </style>
    `;

    let body = '';
    if (this._tab === 'clock') {
      const shabLine = [
        times.candle ? `🕯️ כניסה ${formatHM(times.candle)}` : '',
        times.havdalah ? `✨ יציאה ${formatHM(times.havdalah)}` : '',
      ].filter(Boolean).join(' · ');

      body = `
        <div class="shab-info">${shabLine || 'ממתין לזמני השבת הקרובה'}</div>
        <div class="brushes">
          ${LIGHT_MODES.map((m) => `
            <button class="brush ${this._brush === m.id ? 'active' : ''}" data-brush="${m.id}">
              <span class="dot" style="background:${m.color}"></span>${m.label}
            </button>`).join('')}
        </div>
        <div class="dial-wrap">${this._buildWheelSvg(pins, rules, times)}</div>
        <div class="summary">${summarizeRanges(pins)}</div>
        <div class="presets">
          <button class="pbtn" data-preset="classic">שבת רגילה</button>
          <button class="pbtn" data-preset="night">לילה בלבד</button>
          <button class="pbtn" data-preset="clear">נקה הכול</button>
        </div>
      `;
    } else if (this._tab === 'modes') {
      body = `
        <table class="mx">
          <thead>
            <tr>
              <th class="zone">אזור תאורה</th>
              ${LIGHT_MODES.slice(1).map((m) => `<th style="color:${m.color}">${m.label}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${LIGHT_ZONES.map((z) => `
              <tr>
                <td class="zone">${z.label}</td>
                ${LIGHT_MODES.slice(1).map((m) => {
                  const on = this._hass.states[`input_boolean.shabbat_p${m.id}_${z.key}`]?.state === 'on';
                  return `<td><button class="cell-btn ${on ? 'on' : ''}" style="${on ? `background:${m.color}` : ''}" data-mode="${m.id}" data-zone="${z.key}">${on ? '✓' : '—'}</button></td>`;
                }).join('')}
              </tr>
            `).join('')}
          </tbody>
        </table>
        <div class="summary">לחץ על כל תא כדי לבחור מי דולק ומתי בכל מצב</div>
      `;
    } else {
      body = Object.keys(REL_LABELS).map((k) => {
        const meta = REL_LABELS[k];
        const r = rules[k];
        const dt = this._computeRuleTime(k, r, times);
        return `
          <div class="rel-row">
            <div class="rel-top">
              <div>
                <div class="rel-title">${meta.title}</div>
                <div class="summary" style="text-align:right;margin:0">${meta.hint}</div>
              </div>
              <button class="toggle-btn ${r.en ? 'on' : ''}" data-rel-toggle="${k}">${r.en ? 'פעיל' : 'כבוי'}</button>
            </div>
            <div class="rel-ctrl">
              <label>דקות: <input type="number" min="0" max="180" step="5" value="${r.m}" data-rel-min="${k}"></label>
              <label>מצב:
                <select data-rel-val="${k}">
                  ${LIGHT_MODES.map((m) => `<option value="${m.id}" ${String(r.v) === m.id ? 'selected' : ''}>${m.label}</option>`).join('')}
                </select>
              </label>
              <span class="rel-time">${dt ? `בשבת הקרובה: ${formatHM(dt)}` : ''}</span>
            </div>
          </div>
        `;
      }).join('');
    }

    this.shadowRoot.innerHTML = `${style}
      <ha-card>
        <div class="hdr">
          <div class="title">💡 ${this._config.title}</div>
          <span class="badge">${issurOn ? 'שבת פעילה' : 'מצב המתנה'}</span>
        </div>
        <div class="tabs">
          <button class="tab ${this._tab === 'clock' ? 'active' : ''}" data-tab="clock">שעון</button>
          <button class="tab ${this._tab === 'modes' ? 'active' : ''}" data-tab="modes">מצבים (1–4)</button>
          <button class="tab ${this._tab === 'rel' ? 'active' : ''}" data-tab="rel">זמנים יחסיים</button>
        </div>
        ${body}
      </ha-card>`;

    // Bind tabs
    this.shadowRoot.querySelectorAll('[data-tab]').forEach((b) => {
      b.onclick = () => { this._tab = b.dataset.tab; this._render(); };
    });
    // Bind brushes
    this.shadowRoot.querySelectorAll('[data-brush]').forEach((b) => {
      b.onclick = () => { this._brush = b.dataset.brush; this._render(); };
    });
    // Bind presets
    this.shadowRoot.querySelectorAll('[data-preset]').forEach((b) => {
      b.onclick = () => this._applyPreset(b.dataset.preset);
    });
    // Bind matrix toggles
    this.shadowRoot.querySelectorAll('[data-mode][data-zone]').forEach((b) => {
      b.onclick = () => this._toggleZone(b.dataset.mode, b.dataset.zone);
    });
    // Bind relative rules
    this.shadowRoot.querySelectorAll('[data-rel-toggle]').forEach((b) => {
      b.onclick = () => {
        const k = b.dataset.relToggle;
        const nr = this._getRules();
        nr[k].en = nr[k].en ? 0 : 1;
        this._saveRules(nr);
      };
    });
    this.shadowRoot.querySelectorAll('[data-rel-min]').forEach((inp) => {
      inp.onchange = () => {
        const k = inp.dataset.relMin;
        const nr = this._getRules();
        nr[k].m = Math.max(0, Math.min(180, parseInt(inp.value, 10) || 0));
        this._saveRules(nr);
      };
    });
    this.shadowRoot.querySelectorAll('[data-rel-val]').forEach((sel) => {
      sel.onchange = () => {
        const k = sel.dataset.relVal;
        const nr = this._getRules();
        nr[k].v = parseInt(sel.value, 10) || 0;
        this._saveRules(nr);
      };
    });

    // Bind pointer painting on 48-pin SVG
    const dial = this.shadowRoot.querySelector('.dial');
    if (dial) {
      const paint = (slot) => {
        const cur = (this._draftPins !== null ? this._draftPins : pins).split('');
        if (cur[slot] === this._brush) return;
        cur[slot] = this._brush;
        this._draftPins = cur.join('');
        const el = dial.querySelector(`[data-slot="${slot}"]`);
        if (el) el.setAttribute('fill', this._brush === '0' ? 'rgba(148,163,184,0.22)' : modeColor(this._brush));
      };
      const slotFromEvent = (ev) => {
        const t = this.shadowRoot.elementFromPoint(ev.clientX, ev.clientY);
        return t?.dataset?.slot !== undefined ? Number(t.dataset.slot) : null;
      };
      dial.onpointerdown = (ev) => {
        const s = slotFromEvent(ev);
        if (s === null) return;
        this._dragging = true;
        dial.setPointerCapture?.(ev.pointerId);
        paint(s);
      };
      dial.onpointermove = (ev) => {
        if (!this._dragging) return;
        const s = slotFromEvent(ev);
        if (s !== null) paint(s);
      };
      const finish = () => {
        if (!this._dragging) return;
        this._dragging = false;
        if (this._draftPins !== null) {
          const out = this._draftPins;
          this._draftPins = null;
          this._savePins(out);
        }
      };
      dial.onpointerup = finish;
      dial.onpointercancel = finish;
    }
  }
}

customElements.define('shabbat-lights-clock-card', ShabbatLightsClockCard);
window.customCards = window.customCards || [];
window.customCards.push({
  type: 'shabbat-lights-clock-card',
  name: 'Shabbat Lights Clock (48-Pin)',
  description: 'שעון שבת צבעוני לתאורה רגילה עם 4 מצבים וזמנים יחסיים',
});
})();
