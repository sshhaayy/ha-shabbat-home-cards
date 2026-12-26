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
