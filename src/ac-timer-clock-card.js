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
