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
