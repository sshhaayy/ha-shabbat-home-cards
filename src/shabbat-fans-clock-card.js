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
