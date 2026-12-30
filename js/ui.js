(function (root) {
  'use strict';
  const WB = root.WB = root.WB || {};
  const U = WB.U;

  const EVENT_STATUS = {
    draft: { label: '草稿', short: '草稿', tone: 'gray', hint: '尚待整理的情节点' },
    pending: { label: '待确认', short: '待确认', tone: 'gold', hint: '仍有信息需要确认' },
    directional: { label: '方向已定', short: '方向已定', tone: 'blue', hint: '结构方向已确定，细节可以继续补充' },
    suggested: { label: '建议', short: '建议', tone: 'purple', hint: '尚未确认的创作建议' },
    confirmed: { label: '已确认', short: '已确认', tone: 'green', hint: '作者已确认的情节点' },
    parked: { label: '暂缓', short: '暂缓', tone: 'gray', hint: '暂时不推进' }
  };
  const ITEM_STATUS = {
    confirmed: { label: '已确认', tone: 'green' },
    directional: { label: '方向已定', tone: 'gold' },
    pending: { label: '待定', tone: 'red' },
    suggested: { label: '建议', tone: 'blue' }
  };
  const LINK_TYPES = {
    cause: { label: '导致', symbol: '→', tone: 'red', hint: '前一事件直接导致后一事件' },
    enable: { label: '促成 / 提供条件', symbol: '⇢', tone: 'green', hint: '前一事件创造条件或前提，推动后一事件' },
    blocks: { label: '阻碍', symbol: '⊣', tone: 'orange', hint: '前一事件阻碍或妨碍后一事件' },
    sequence: { label: '时序衔接', symbol: '→', tone: 'gray', hint: '时间上紧接或先后发生，非强因果' }
  };
  const SCOPE_TONE = { '即时': 'gold', '后续': 'blue', '长线': 'purple' };

  // 结构角色：相对于所属故事阶段的位置，而不是节点的绝对属性。
  const STRUCTURE_ROLES = {
    trigger: '起因 / 触发',
    setup: '铺垫',
    development: '发展 / 升级',
    turn: '转折 / 反转',
    crisis: '危机',
    climax: '高潮',
    wrapup: '收束 / 余波',
    transition: '过渡 / 衔接'
  };
  // 情节功能：主功能单选，次功能可多选。
  const PLOT_FUNCTIONS = {
    battle: '战斗 / 动作',
    reveal: '信息揭露 / 隐瞒',
    character: '人物塑造',
    relationship: '人物关系变化',
    world: '世界规则 / 设定展示',
    suspense: '悬念 / 氛围',
    theme: '主题表达 / 价值抉择',
    transition: '节奏过渡'
  };
  const CHANGE_KINDS = {
    information: '信息状态',
    character: '人物状态 / 能力',
    relationship: '人物关系',
    situation: '局势',
    resource: '资源 / 势力',
    rule: '世界规则',
    other: '其他'
  };
  const TIME_PRECISION = {
    large: '大轴 · 年 / 月',
    medium: '中轴 · 日 / 时段',
    small: '小轴 · 时分'
  };
  const NARRATIVE_MODES = {
    onscreen: '明写',
    offscreen: '幕后 / 背景',
    rumor: '传闻',
    author: '仅作者知道'
  };
  const TIME_SLOTS = ['子时', '丑时', '寅时', '卯时', '辰时', '巳时', '午时', '未时', '申时', '酉时', '戌时', '亥时'];
  const SLOT_ORDER = TIME_SLOTS.reduce((m, s, i) => { m[s] = i; return m; }, {});
  const EVENT_LEVELS = { plot: '情节点', scene: '场景 / 细节' };

  function finiteNumber(v) {
    if (v === '' || v == null) return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  function storyTimeOf(ev) {
    const raw = ev && ev.storyTime && typeof ev.storyTime === 'object' ? ev.storyTime : {};
    return {
      precision: raw.precision || 'large',
      startDay: finiteNumber(raw.startDay),
      endDay: finiteNumber(raw.endDay),
      startLabel: String(raw.startLabel || ''),
      endLabel: String(raw.endLabel || ''),
      startSlot: String(raw.startSlot || ''),
      endSlot: String(raw.endSlot || ''),
      startTime: String(raw.startTime || ''),
      endTime: String(raw.endTime || '')
    };
  }

  function parseClock(v) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(v || '').trim());
    if (!m) return null;
    const h = Math.min(23, parseInt(m[1], 10));
    const min = Math.min(59, parseInt(m[2], 10));
    return h * 60 + min;
  }

  function timePointLabel(st, side) {
    const label = side === 'start' ? st.startLabel : st.endLabel;
    const slot = side === 'start' ? st.startSlot : st.endSlot;
    const clock = side === 'start' ? st.startTime : st.endTime;
    const parts = [];
    if (label) parts.push(label);
    if (slot) parts.push(slot);
    if (clock) parts.push(clock);
    return parts.join(' ');
  }

  function eventTimeLabel(ev) {
    const st = storyTimeOf(ev);
    const start = timePointLabel(st, 'start');
    const end = timePointLabel(st, 'end');
    if (start || end) {
      if (start && end && end !== start) return start + ' → ' + end;
      return start || end;
    }
    if (st.startDay != null) {
      const endDay = st.endDay != null && st.endDay !== st.startDay ? '–' + st.endDay : '';
      return '第' + st.startDay + endDay + '日';
    }
    return String((ev && ev.time) || '');
  }

  function eventTimeSort(ev) {
    const st = storyTimeOf(ev);
    const startDay = st.startDay != null ? st.startDay : (st.endDay != null ? st.endDay : null);
    const slot = st.startSlot ? (SLOT_ORDER[st.startSlot] != null ? SLOT_ORDER[st.startSlot] : 50) : 49;
    const clock = parseClock(st.startTime);
    return {
      day: startDay,
      endDay: st.endDay,
      slot: slot,
      clock: clock == null ? 24 * 60 : clock,
      order: Number((ev && ev.order) || 0)
    };
  }

  function compareTime(a, b) {
    const ta = eventTimeSort(a), tb = eventTimeSort(b);
    const da = ta.day == null ? Number.POSITIVE_INFINITY : ta.day;
    const db = tb.day == null ? Number.POSITIVE_INFINITY : tb.day;
    if (da !== db) return da - db;
    if (ta.slot !== tb.slot) return ta.slot - tb.slot;
    if (ta.clock !== tb.clock) return ta.clock - tb.clock;
    return ta.order - tb.order;
  }

  function narrativeModeOf(ev) {
    const mode = ev && ev.narrativeMode;
    return NARRATIVE_MODES[mode] ? mode : 'onscreen';
  }
  function isOffscreen(ev) {
    return narrativeModeOf(ev) !== 'onscreen';
  }

  function eventFunctionLabels(ev) {
    const out = [];
    if (ev && ev.primaryFunction && PLOT_FUNCTIONS[ev.primaryFunction]) out.push({ key: ev.primaryFunction, label: PLOT_FUNCTIONS[ev.primaryFunction], primary: true });
    ((ev && ev.secondaryFunctions) || []).forEach((key) => {
      if (key !== (ev && ev.primaryFunction) && PLOT_FUNCTIONS[key]) out.push({ key: key, label: PLOT_FUNCTIONS[key], primary: false });
    });
    return out;
  }

  function eventBadges(ev) {
    const out = [];
    const st = storyTimeOf(ev);
    if (st.precision && TIME_PRECISION[st.precision]) out.push('<span class="wb-chip wb-chip-precision" title="时间精度">' + U.esc(TIME_PRECISION[st.precision].split(' · ')[0]) + '</span>');
    if (ev && ev.structureRole && STRUCTURE_ROLES[ev.structureRole]) out.push('<span class="wb-chip wb-chip-role">' + U.esc(STRUCTURE_ROLES[ev.structureRole]) + '</span>');
    const funcs = eventFunctionLabels(ev);
    funcs.forEach((f) => {
      out.push('<span class="wb-chip wb-chip-func' + (f.primary ? ' is-primary' : '') + '">' + (f.primary ? '主 · ' : '') + U.esc(f.label) + '</span>');
    });
    const mode = narrativeModeOf(ev);
    if (mode !== 'onscreen') out.push('<span class="wb-chip wb-chip-mode">' + U.esc(NARRATIVE_MODES[mode]) + '</span>');
    if (ev && ev.nodeLevel === 'scene') out.push('<span class="wb-chip wb-chip-level">场景 / 细节</span>');
    return out.join('');
  }

  let currentModal = null;
  let modalSeq = 0;

  function ic(name, size, cls) { return WB.icon(name, size, cls); }

  function eventStatus(status) {
    const s = EVENT_STATUS[status] || {
      label: String(status || '待定'),
      short: U.truncate(String(status || '待定'), 18),
      tone: 'gray',
      hint: '作者自定义状态'
    };
    return '<span class="badge bd-' + s.tone + '" title="' + U.esc(s.hint) + '">' + U.esc(s.short) + '</span>';
  }
  function itemStatus(status) {
    const s = ITEM_STATUS[status] || ITEM_STATUS.pending;
    return '<span class="badge bd-' + s.tone + '">' + U.esc(s.label) + '</span>';
  }
  function priorityBadge(p) {
    const tone = p === '高' ? 'red' : p === '中' ? 'gold' : 'gray';
    return '<span class="badge bd-' + tone + '">' + U.esc(p || '未定') + '优先</span>';
  }
  function linkTypeBadge(type) {
    const t = LINK_TYPES[type] || LINK_TYPES.sequence;
    return '<span class="badge bd-' + t.tone + '">' + U.esc(t.label) + '</span>';
  }
  function secretBadge(text) {
    return '<span class="badge bd-purple">' + ic('lock', 12) + ' ' + U.esc(text || '隐藏设定') + '</span>';
  }

  function charChip(data, id, opts) {
    const c = data.characters.find((x) => x.id === id);
    if (!c) return '<span class="ref-chip ref-missing">' + U.esc(id || '未指定') + '</span>';
    const o = opts || {};
    return '<a class="ref-chip ref-char" href="#/characters/' + encodeURIComponent(c.id) + '" style="--chip-color:' + U.esc(c.color || '#999') + '">' +
      '<span class="dot"></span>' + U.esc(c.name) + (o.role ? ' <em>' + U.esc(o.role) + '</em>' : '') + '</a>';
  }

  function eventChip(data, id, opts) {
    const e = data.events.find((x) => x.id === id);
    if (!e) return '<span class="ref-chip ref-missing">' + U.esc(id) + '</span>';
    const o = opts || {};
    const title = o.full ? e.title : U.truncate(e.title, 16);
    return '<a class="ref-chip ref-event" href="#/event/' + encodeURIComponent(e.id) + '">' +
      '<span class="ref-code">' + U.esc(e.code || '') + '</span> ' + U.esc(title) + '</a>';
  }

  function threadChips(data, ids) {
    return (ids || []).map((id) => {
      const t = data.threads.find((x) => x.id === id);
      if (!t) return '';
      return '<span class="ref-chip ref-thread" style="--chip-color:' + U.esc(t.color || '#999') + '"><span class="dot"></span>' + U.esc(t.name) + '</span>';
    }).join('');
  }

  function refChips(list, data) {
    // generic text arrays (e.g. sources)
    return (list || []).map((s) => '<span class="tag">' + U.esc(s) + '</span>').join('');
  }

  function sectionHead(title, sub, right) {
    return '<div class="section-head"><div><h3>' + U.esc(title) + '</h3>' + (sub ? '<p>' + U.esc(sub) + '</p>' : '') + '</div>' + (right ? '<div class="section-right">' + right + '</div>' : '') + '</div>';
  }

  function empty(text, icon, actionHtml) {
    return '<div class="empty-state">' + ic(icon || 'info', 28) + '<p>' + U.esc(text) + '</p>' + (actionHtml || '') + '</div>';
  }

  function layerBox(opts) {
    const kind = opts.kind || 'truth';
    const label = opts.label;
    const iconName = kind === 'truth' ? 'eyeOff' : kind === 'reader' ? 'eye' : 'info';
    return '<div class="layer-box layer-' + kind + '"><div class="layer-label">' + ic(iconName, 14) + ' ' + U.esc(label) + '</div><div class="layer-body">' + (opts.html || U.esc(opts.text || '—')) + '</div></div>';
  }

  function toast(message, tone, ms) {
    let rootEl = document.getElementById('toast-root');
    if (!rootEl) {
      rootEl = document.createElement('div');
      rootEl.id = 'toast-root';
      rootEl.className = 'toast-root';
      document.body.appendChild(rootEl);
    }
    const el = document.createElement('div');
    const t = tone || 'ok';
    el.className = 'toast toast-' + t;
    el.innerHTML = ic(t === 'err' ? 'warning' : t === 'info' ? 'info' : 'check', 16) + '<span>' + U.esc(message) + '</span>';
    rootEl.appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => {
      el.classList.remove('show');
      setTimeout(() => el.remove(), 260);
    }, ms || 3200);
  }

  function closeModal() {
    if (!currentModal) return;
    const m = currentModal;
    currentModal = null;
    try { m.el.remove(); } catch (e) {}
    document.body.classList.remove('modal-open');
    if (typeof m.onClose === 'function') {
      try { m.onClose(); } catch (e) { console.error(e); }
    }
  }

  function modal(opts) {
    closeModal();
    const o = opts || {};
    const id = 'wb-modal-' + (++modalSeq);
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.id = id;
    const size = o.size || 'md';
    wrap.innerHTML =
      '<div class="modal modal-' + size + '" role="dialog" aria-modal="true" aria-label="' + U.esc(o.title || '对话框') + '">' +
        '<header class="modal-head">' +
          '<div><h3>' + U.esc(o.title || '') + '</h3>' + (o.subtitle ? '<p>' + U.esc(o.subtitle) + '</p>' : '') + '</div>' +
          '<button class="icon-btn" type="button" data-modal-close aria-label="关闭">' + ic('close', 18) + '</button>' +
        '</header>' +
        '<div class="modal-body">' + (o.body || '') + '</div>' +
        (o.footer ? '<footer class="modal-foot">' + o.footer + '</footer>' : '') +
      '</div>';
    document.body.appendChild(wrap);
    document.body.classList.add('modal-open');
    currentModal = { el: wrap, onClose: o.onClose };
    wrap.addEventListener('mousedown', (e) => { if (e.target === wrap && !o.persistent) closeModal(); });
    wrap.querySelectorAll('[data-modal-close]').forEach((b) => b.addEventListener('click', closeModal));
    if (typeof o.onMount === 'function') o.onMount(wrap.querySelector('.modal'), wrap);
    return wrap;
  }

  function confirmDialog(opts) {
    const o = opts || {};
    return new Promise((resolve) => {
      let done = false;
      const finish = (value) => {
        if (done) return;
        done = true;
        closeModal();
        resolve(value);
      };
      modal({
        title: o.title || '请确认',
        size: 'sm',
        body: '<p class="confirm-msg">' + U.esc(o.message || '') + '</p>' + (o.detail ? '<p class="confirm-detail">' + U.esc(o.detail) + '</p>' : ''),
        footer: '<button class="btn btn-ghost" type="button" id="cf-no">取消</button><button class="btn ' + (o.danger ? 'btn-danger' : 'btn-primary') + '" type="button" id="cf-yes">' + U.esc(o.confirmText || '确认') + '</button>',
        onClose: () => finish(false)
      });
      document.getElementById('cf-yes').addEventListener('click', () => finish(true));
      document.getElementById('cf-no').addEventListener('click', () => finish(false));
    });
  }

  function openSearch() {}
  // keyboard: Esc closes modal
  if (typeof document !== 'undefined') {
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && currentModal) {
        e.preventDefault();
        closeModal();
      }
    });
  }

  WB.UI = {
    EVENT_STATUS, ITEM_STATUS, LINK_TYPES, SCOPE_TONE,
    STRUCTURE_ROLES, PLOT_FUNCTIONS, CHANGE_KINDS, TIME_PRECISION, NARRATIVE_MODES, TIME_SLOTS, EVENT_LEVELS,
    storyTimeOf, eventTimeLabel, eventTimeSort, compareTime, parseClock, narrativeModeOf, isOffscreen,
    eventFunctionLabels, eventBadges,
    ic, eventStatus, itemStatus, priorityBadge, linkTypeBadge, secretBadge,
    charChip, eventChip, threadChips, refChips, sectionHead, empty, layerBox,
    toast, modal, closeModal, confirm: confirmDialog, openSearch
  };
})(typeof window !== 'undefined' ? window : globalThis);
