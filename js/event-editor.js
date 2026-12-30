(function (root) {
  'use strict';
  const WB = root.WB = root.WB || {};
  const U = WB.U;
  const UI = WB.UI;
  const esc = U.esc;

  const DIMENSIONS = ['认知', '状态', '关系', '局势', '规则', '读者信息', '情绪', '能力', '立场', '信息差', '代价'];

  const ERA_OPTIONS = ['天复', '崇祯', '万历'];
  const LUNAR_MONTHS = ['正月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '冬月', '腊月'];
  const LUNAR_DAYS = ['初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十', '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十', '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十'];
  const TRADITIONAL_HOURS = ['子时', '丑时', '寅时', '卯时', '辰时', '巳时', '午时', '未时', '申时', '酉时', '戌时', '亥时'];

  function chineseNumber(value) {
    const digits = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
    const n = Number(value);
    if (!Number.isFinite(n) || n < 1 || n > 99) return String(value || '');
    if (n <= 10) return n === 10 ? '十' : digits[n];
    if (n < 20) return '十' + digits[n % 10];
    return digits[Math.floor(n / 10)] + '十' + (n % 10 ? digits[n % 10] : '');
  }

  function parseChineseNumber(value) {
    if (value === '元') return 1;
    const digits = { 零: 0, 〇: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
    let total = 0, current = 0;
    String(value || '').split('').forEach((char) => {
      if (char === '十') { total += (current || 1) * 10; current = 0; }
      else if (char === '百') { total += (current || 1) * 100; current = 0; }
      else if (digits[char] != null) current = digits[char];
    });
    return total + current || null;
  }

  function parseCalendarLabel(label) {
    const value = String(label || '').trim().replace(/[\s·,，]/g, '');
    const match = /^(?:(.+?)(元|[一二三四五六七八九十百零〇]+)年)?(闰)?(正月|冬月|腊月|[二三四五六七八九十]+月)?(初[一二三四五六七八九十]|廿[一二三四五六七八九]?|三十|十[一二三四五六七八九])?$/.exec(value);
    if (!match || (!match[2] && !match[4] && !match[5])) return null;
    const monthIndex = match[4] ? (match[4] === '正月' ? 1 : match[4] === '冬月' ? 11 : match[4] === '腊月' ? 12 : parseChineseNumber(match[4].slice(0, -1))) : null;
    const dayLabel = match[5] || '';
    const dayIndex = dayLabel ? (dayLabel.startsWith('初') ? parseChineseNumber(dayLabel.slice(1)) : dayLabel.startsWith('廿') ? 20 + (parseChineseNumber(dayLabel.slice(1)) || 0) : parseChineseNumber(dayLabel)) : null;
    return { era: match[1], year: parseChineseNumber(match[2]), month: monthIndex, leap: Boolean(match[3]), day: dayIndex };
  }

  function calendarPicker(prefix, st, isNew, legacyLabel) {
    const parsed = parseCalendarLabel(legacyLabel || '');
    const fallback = parsed || {};
    const startDefault = prefix === 'start' && isNew && !legacyLabel;
    const era = fallback.era || (startDefault ? '天复' : '');
    const year = fallback.year || (startDefault ? 3 : '');
    const eraSelect = '<select id="ed-time-' + prefix + '-era" class="ed-time-era"><option value="">年号未定</option>' + ERA_OPTIONS.map((item) => '<option value="' + item + '"' + (item === era ? ' selected' : '') + '>' + item + '</option>').join('') + '<option value="__custom"' + (era && !ERA_OPTIONS.includes(era) ? ' selected' : '') + '>其他年号</option></select>';
    const customEra = era && !ERA_OPTIONS.includes(era) ? era : '';
    const years = '<option value="">年未定</option>' + Array.from({ length: 60 }, (_, i) => i + 1).map((n) => '<option value="' + n + '"' + (String(n) === String(year) ? ' selected' : '') + '>' + chineseNumber(n) + '年</option>').join('');
    const months = '<option value="">月未定</option>' + LUNAR_MONTHS.map((name, i) => '<option value="' + (i + 1) + '"' + (String(i + 1) === String(fallback.month || '') ? ' selected' : '') + '>' + name + '</option>').join('');
    const days = '<option value="">日未定</option>' + LUNAR_DAYS.map((name, i) => '<option value="' + (i + 1) + '"' + (String(i + 1) === String(fallback.day || '') ? ' selected' : '') + '>' + name + '</option>').join('');
    const oldSlot = prefix === 'start' ? st.startSlot : st.endSlot;
    const slotOptions = '<option value="">時辰未定</option>' + TRADITIONAL_HOURS.map((name) => '<option value="' + name + '"' + (name === oldSlot ? ' selected' : '') + '>' + name + '</option>').join('') +
      (oldSlot && !TRADITIONAL_HOURS.includes(oldSlot) ? '<option value="' + esc(oldSlot) + '" selected>' + esc(oldSlot) + '（旧标注）</option>' : '');
    return '<div class="ed-calendar-row" data-calendar-prefix="' + prefix + '">' +
      '<label class="ed-calendar-cell"><span>年号</span>' + eraSelect + '</label>' +
      '<label class="ed-calendar-cell ed-calendar-year"><span>年份</span><select id="ed-time-' + prefix + '-year">' + years + '</select></label>' +
      '<label class="ed-calendar-cell"><span>月份</span><select id="ed-time-' + prefix + '-month">' + months + '</select></label>' +
      '<label class="ed-calendar-cell"><span>日期</span><select id="ed-time-' + prefix + '-day">' + days + '</select></label>' +
      '<label class="ed-calendar-cell"><span>时辰</span><select id="ed-time-' + prefix + '-slot">' + slotOptions + '</select></label>' +
      '<label class="ed-leap-month"><input type="checkbox" id="ed-time-' + prefix + '-leap"' + (fallback.leap ? ' checked' : '') + (!fallback.month ? ' disabled' : '') + '><span>闰月</span></label>' +
      '<label class="ed-calendar-custom-era"' + (customEra ? '' : ' hidden') + '><span>年号</span><input id="ed-time-' + prefix + '-custom-era" type="text" value="' + esc(customEra) + '" placeholder="填写年号"></label>' +
    '</div>';
  }

  function calendarLabel(rootEl, prefix, legacyLabel, clearLegacy) {
    const eraSelect = rootEl.querySelector('#ed-time-' + prefix + '-era');
    const era = eraSelect && eraSelect.value === '__custom' ? (rootEl.querySelector('#ed-time-' + prefix + '-custom-era')?.value.trim() || '') : (eraSelect?.value || '');
    const year = rootEl.querySelector('#ed-time-' + prefix + '-year')?.value || '';
    const month = Number(rootEl.querySelector('#ed-time-' + prefix + '-month')?.value || 0);
    const day = Number(rootEl.querySelector('#ed-time-' + prefix + '-day')?.value || 0);
    const leap = Boolean(rootEl.querySelector('#ed-time-' + prefix + '-leap')?.checked);
    const yearPart = year ? (era || '') + chineseNumber(year) + '年' : '';
    const monthPart = month ? (leap ? '闰' : '') + LUNAR_MONTHS[month - 1] : '';
    const dayPart = day ? LUNAR_DAYS[day - 1] : '';
    const datePart = yearPart && (monthPart || dayPart) ? yearPart + '·' + monthPart + dayPart : yearPart + monthPart + dayPart;
    return datePart || (clearLegacy ? '' : String(legacyLabel || ''));
  }

  function calendarSortDay(rootEl, prefix, legacyDay) {
    const year = Number(rootEl.querySelector('#ed-time-' + prefix + '-year')?.value || 0);
    const month = Number(rootEl.querySelector('#ed-time-' + prefix + '-month')?.value || 0);
    const day = Number(rootEl.querySelector('#ed-time-' + prefix + '-day')?.value || 0);
    if (!year && !month && !day) return legacyDay == null ? null : legacyDay;
    return (Math.max(0, year - 1) * 372) + (Math.max(0, month - 1) * 31) + Math.max(0, day - 1);
  }

  function statusOptions(selected) {
    return ['confirmed', 'directional', 'pending', 'suggested'].map((k) => {
      const s = UI.ITEM_STATUS[k];
      return '<option value="' + k + '"' + (k === (selected || 'pending') ? ' selected' : '') + '>' + s.label + '</option>';
    }).join('');
  }

  function linkTypeOptions(selected) {
    return ['cause', 'enable', 'blocks', 'sequence'].map((k) => {
      const t = UI.LINK_TYPES[k];
      return '<option value="' + k + '"' + (k === (selected || 'cause') ? ' selected' : '') + '>' + t.label + '</option>';
    }).join('');
  }

  function charOptions(data, selectedId, includeEmpty) {
    const tracked = data.characters.filter(WB.isCharacterTracked);
    const rest = data.characters.filter((character) => !WB.isCharacterTracked(character));
    const opt = (character) => '<option value="' + esc(character.id) + '"' + (character.id === selectedId ? ' selected' : '') + '>' + esc(character.name) + (character.role ? ' · ' + esc(U.truncate(character.role, 14)) : '') + '</option>';
    let html = includeEmpty ? '<option value="">— 选择人物 —</option>' : '';
    if (tracked.length) html += '<optgroup label="看板追踪中">' + tracked.map(opt).join('') + '</optgroup>';
    if (rest.length) html += '<optgroup label="未追踪人物">' + rest.map(opt).join('') + '</optgroup>';
    return html;
  }

  function actorSelect(data, item) {
    const selected = item.actorId || (item.actorName ? '__custom' : '');
    return '<select class="f-actor"><option value="">— 选择行动者 —</option>' + charOptions(data, selected, false) + '<option value="__custom"' + (selected === '__custom' ? ' selected' : '') + '>其他 / 自定义行动者</option></select>' +
      '<input class="f-actor-custom" type="text" placeholder="如：人物、组织、临时群体" value="' + esc(item.actorName || '') + '"' + (selected === '__custom' ? '' : ' style="display:none"') + '>';
  }

  function changeKindOptions(selected) {
    return '<option value="">未分类</option>' + Object.keys(UI.CHANGE_KINDS).map((k) =>
      '<option value="' + esc(k) + '"' + (k === selected ? ' selected' : '') + '>' + esc(UI.CHANGE_KINDS[k]) + '</option>'
    ).join('');
  }

  function rowHtml(kind, item, data, selfId) {
    const it = item || {};
    if (kind === 'purpose') {
      return '<div class="ed-row ed-row-purpose"><div class="ed-row-body">' +
        '<div class="ed-grid ed-grid-3"><div class="ed-actor-wrap">' + actorSelect(data, it) + '</div><select class="f-status" title="该目的的状态">' + statusOptions(it.status) + '</select></div>' +
        '<textarea class="f-goal" rows="2" placeholder="目的 / 动机：想达成什么、为什么推动或参与？">' + esc(it.goal || '') + '</textarea>' +
        '</div><button type="button" class="icon-btn ed-row-del" data-remove-row title="删除这一条" aria-label="删除">' + UI.ic('trash', 16) + '</button></div>';
    }
    if (kind === 'participant') {
      return '<div class="ed-row ed-row-participant"><div class="ed-row-body">' +
        '<div class="ed-grid ed-grid-3"><select class="f-char">' + charOptions(data, it.characterId, true) + '</select>' +
        '<input class="f-role" type="text" placeholder="角色定位：发起者 / 见证者 / 协助者…" value="' + esc(it.role || '') + '">' +
        '<select class="f-status" title="参与状态">' + statusOptions(it.status) + '</select></div>' +
        '<textarea class="f-action" rows="2" placeholder="具体做了什么，或经历了什么？">' + esc(it.action || '') + '</textarea>' +
        '<label class="check-inline"><input type="checkbox" class="f-secret"' + (it.secret ? ' checked' : '') + '><span>隐秘参与（读者或其他人物不知情）</span></label>' +
        '</div><button type="button" class="icon-btn ed-row-del" data-remove-row title="删除这一条" aria-label="删除">' + UI.ic('trash', 16) + '</button></div>';
    }
    if (kind === 'observer') {
      return '<div class="ed-row ed-row-observer"><div class="ed-row-body"><div class="ed-grid ed-grid-2">' +
        '<select class="f-char">' + charOptions(data, it.characterId, true) + '</select>' +
        '<input class="f-note" type="text" placeholder="观察方式 / 看到了什么 / 目的" value="' + esc(it.note || '') + '">' +
        '</div></div><button type="button" class="icon-btn ed-row-del" data-remove-row title="删除这一条" aria-label="删除">' + UI.ic('trash', 16) + '</button></div>';
    }
    if (kind === 'effect') {
      const subject = it.subject != null ? it.subject : (it.target || '');
      return '<div class="ed-row ed-row-effect"><div class="ed-row-body">' +
        '<div class="ed-grid ed-grid-3">' +
          '<select class="f-change-kind" title="变化类型">' + changeKindOptions(it.changeKind || '') + '</select>' +
          '<input class="f-target" type="text" placeholder="对象 / 主体：人物、关系、局势、读者…" value="' + esc(subject) + '">' +
          '<select class="f-status" title="变化状态">' + statusOptions(it.status) + '</select>' +
        '</div>' +
        '<div class="ed-grid ed-grid-2">' +
          '<input class="f-before" type="text" placeholder="变化前（可选）" value="' + esc(it.before || '') + '">' +
          '<input class="f-after" type="text" placeholder="变化后（可选）" value="' + esc(it.after || '') + '">' +
        '</div>' +
        '<textarea class="f-desc" rows="2" placeholder="具体改变了什么？依据是什么？">' + esc(it.description || '') + '</textarea>' +
        '<input class="f-legacy-dim" type="hidden" value="' + esc(it.dimension || '') + '">' +
        '</div><button type="button" class="icon-btn ed-row-del" data-remove-row title="删除这一条" aria-label="删除">' + UI.ic('trash', 16) + '</button></div>';
    }
    if (kind === 'consequence') {
      return '<div class="ed-row ed-row-consequence"><div class="ed-row-body">' +
        '<textarea class="f-text" rows="2" placeholder="造成什么后果？是否引出新的问题或后续节点？">' + esc(it.text || '') + '</textarea>' +
        '<div class="ed-grid ed-grid-2"><select class="f-scope">' + ['即时', '后续', '长线'].map((s) => '<option' + (s === (it.scope || '即时') ? ' selected' : '') + '>' + s + '</option>').join('') + '</select>' +
        '<select class="f-status" title="后果状态">' + statusOptions(it.status) + '</select></div>' +
        '</div><button type="button" class="icon-btn ed-row-del" data-remove-row title="删除这一条" aria-label="删除">' + UI.ic('trash', 16) + '</button></div>';
    }
    if (kind === 'link') {
      const data2 = WB.Store.data;
      const opts = ['<option value="">— 选择后续情节点 —</option>'].concat(data2.events.filter((e) => e.id !== selfId).map((e) =>
        '<option value="' + esc(e.id) + '"' + (e.id === it.to ? ' selected' : '') + '>' + esc(e.code) + ' · ' + esc(U.truncate(e.title, 22)) + '</option>'
      )).join('');
      return '<div class="ed-row ed-row-link"><div class="ed-row-body"><div class="ed-grid ed-grid-3">' +
        '<select class="f-to">' + opts + '</select>' +
        '<select class="f-type">' + linkTypeOptions(it.type) + '</select>' +
        '<input class="f-label" type="text" placeholder="关系说明：为何连接到该情节点" value="' + esc(it.label || '') + '">' +
        '</div></div><button type="button" class="icon-btn ed-row-del" data-remove-row title="删除这一条" aria-label="删除">' + UI.ic('trash', 16) + '</button></div>';
    }
    return '';
  }

  function checkPills(name, items, selectedIds, colorOf) {
    const sel = new Set(selectedIds || []);
    return items.map((it) => {
      const id = it.id;
      const color = colorOf ? colorOf(it) : '';
      return '<label class="chk-pill"><input type="checkbox" class="' + name + '" value="' + esc(id) + '"' + (sel.has(id) ? ' checked' : '') + '><span' + (color ? ' style="--chip-color:' + esc(color) + '"' : '') + '>' + esc(it.label) + '</span></label>';
    }).join('');
  }

  const CLUE_PICKER_TYPES = [
    { id: 'foreshadow', label: '伏笔', collection: 'foreshadows' },
    { id: 'revelation', label: '信息揭露', collection: 'revelations' },
    { id: 'question', label: '待定问题', collection: 'openQuestions' }
  ];

  function clueStatus(type, item) {
    if (type === 'foreshadow') return item.resolved ? '已回收' : (item.status || (item.plannedChapter ? '已计划' : '待跟进'));
    if (type === 'revelation') return item.status || (item.plannedChapter ? '已安排' : '未安排揭露');
    return ({ open: '待定', resolved: '已解决', parked: '暂缓' })[item.status] || item.status || '待定';
  }

  function clueDetail(type, item) {
    if (type === 'foreshadow') return item.clue || item.surface || item.truth || '';
    if (type === 'revelation') return item.plannedReveal || item.truth || item.actualStatus || '';
    return item.detail || item.category || '';
  }

  function eventClueLinked(type, item, event) {
    if (type === 'foreshadow') return (event.foreshadows || []).includes(item.id) || (item.eventIds || []).some((id) => String(id) === String(event.id));
    if (type === 'revelation') return (event.revelations || []).includes(item.id) || (item.eventIds || []).some((id) => String(id) === String(event.id));
    return (item.eventIds || []).some((id) => String(id) === String(event.id));
  }

  function eventStoryClues(data, event) {
    const storyIds = new Set();
    const phase = (data.phases || []).find((item) => String(item.id) === String(event.phase));
    if (phase && phase.storyId) storyIds.add(String(phase.storyId));
    (event.threads || []).forEach((id) => {
      const thread = (data.threads || []).find((item) => String(item.id) === String(id));
      (thread && thread.storyIds || []).forEach((storyId) => storyIds.add(String(storyId)));
    });
    const refs = new Set((data.relationships || []).filter((relation) => relation.fromType === 'story' && relation.type === 'story-includes-clue' && storyIds.has(String(relation.fromId))).map((relation) => String(relation.toType) + '::' + String(relation.toId)));
    return { storyIds: storyIds, refs: refs };
  }

  function clueOptionHtml(type, item, selected, inStory) {
    const typeLabel = (CLUE_PICKER_TYPES.find((x) => x.id === type) || {}).label || type;
    const title = item.title || item.id || '未命名条目';
    const search = [typeLabel, item.id, title, clueStatus(type, item), clueDetail(type, item)].join(' ').toLowerCase();
    return '<label class="ed-clue-option" data-clue-type="' + esc(type) + '" data-clue-search="' + esc(search) + '" data-story-clue="' + (inStory ? 'true' : 'false') + '">' +
      '<input class="f-clue-ref" type="checkbox" data-clue-kind="' + esc(type) + '" value="' + esc(item.id) + '"' + (selected ? ' checked' : '') + '>' +
      '<span class="ed-clue-option-main"><span class="ed-clue-option-head"><strong>' + esc(title) + '</strong><small>' + esc(typeLabel) + (item.id ? ' · ' + esc(item.id) : '') + '</small></span>' +
      '<span class="ed-clue-option-meta"><span>' + esc(clueStatus(type, item)) + '</span>' + (clueDetail(type, item) ? '<span>' + esc(U.truncate(clueDetail(type, item), 90)) + '</span>' : '') + '</span></span></label>';
  }

  function nextClueId(items, prefix, digits) {
    const pattern = new RegExp('^' + prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(\\d+)$');
    const max = (items || []).reduce((value, item) => {
      const match = pattern.exec(String(item.id || ''));
      return match ? Math.max(value, Number(match[1]) || 0) : value;
    }, 0);
    return prefix + String(max + 1).padStart(digits, '0');
  }

  function eventCluePicker(data, event) {
    const types = CLUE_PICKER_TYPES.map((type) => {
      const items = data[type.collection] || [];
      return Object.assign({}, type, { items: items });
    });
    const count = types.reduce((total, type) => total + type.items.length, 0);
    const storyContext = eventStoryClues(data, event);
    const storyCount = types.reduce((total, type) => total + type.items.filter((item) => storyContext.refs.has(type.id + '::' + item.id)).length, 0);
    const filterRows = [['all', '全部', count]].concat(storyContext.storyIds.size ? [['story', '本故事', storyCount]] : []).concat(types.map((type) => [type.id, type.label, type.items.length]));
    const filters = filterRows.map((item, index) =>
      '<button type="button" class="ed-clue-filter' + (index === 0 ? ' is-active' : '') + '" data-ed-clue-filter="' + esc(item[0]) + '">' + esc(item[1]) + '<span>' + item[2] + '</span></button>'
    ).join('');
    const selected = (type, item) => eventClueLinked(type.id, item, event);
    const options = types.map((type) => type.items.map((item) => clueOptionHtml(type.id, item, selected(type, item), storyContext.refs.has(type.id + '::' + item.id))).join('')).join('');
    return '<section class="ed-section ed-clue-section">' +
      '<div class="ed-section-head"><h4>关联线索与信息</h4><p>从故事已有记录中选择；选中后会同步显示在对应线索和情节点里。未回收或未揭露不代表错误。</p></div>' +
      '<div class="ed-clue-toolbar"><div class="ed-clue-filters">' + filters + '</div>' +
      '<label class="ed-clue-search"><span aria-hidden="true">' + UI.ic('search', 15) + '</span><input id="ed-clue-search" type="search" placeholder="搜索标题、编号、状态" autocomplete="off"></label></div>' +
      '<div class="ed-clue-selected"><strong id="ed-clue-selected-count">已选 0 项</strong><span id="ed-clue-selected-summary">选择后会显示在情节点和所属故事线上。</span></div>' +
      '<div class="ed-clue-options" id="ed-clue-options">' + options + '</div>' +
      '<div class="ed-clue-create"><select id="ed-clue-create-type" aria-label="新建记录类型">' + types.map((type) => '<option value="' + esc(type.id) + '">' + esc(type.label) + '</option>').join('') + '</select>' +
      '<input id="ed-clue-create-title" type="text" maxlength="120" placeholder="新记录标题 / 待回答的问题">' +
      '<input id="ed-clue-create-detail" type="text" maxlength="180" placeholder="一句短说明（可留空）">' +
      '<button class="btn btn-secondary btn-sm" type="button" id="ed-clue-create">新增并关联</button></div>' +
      '<div class="ed-clue-no-results" id="ed-clue-no-results" hidden>没有匹配项。可以清空搜索，或直接新建一条。</div>' +
    '</section>';
  }

  function field(label, control, hint, cls) {
    return '<label class="fld ' + (cls || '') + '"><span class="fld-label">' + esc(label) + '</span>' + control + (hint ? '<span class="fld-hint">' + esc(hint) + '</span>' : '') + '</label>';
  }

  function selectOptions(map, selected, emptyLabel) {
    let html = emptyLabel != null ? '<option value="">' + esc(emptyLabel) + '</option>' : '';
    Object.keys(map).forEach((k) => {
      html += '<option value="' + esc(k) + '"' + (k === selected ? ' selected' : '') + '>' + esc(map[k]) + '</option>';
    });
    return html;
  }

  function openEventEditor(input, prefill) {
    const data = WB.Store.data;
    if (!data) { UI.toast('当前没有数据，请先连接数据源', 'err'); return; }
    const isNew = !input;
    const prefillData = prefill || {};
    const st = UI.storyTimeOf(input || { storyTime: { startLabel: '天复三年' } });
    const pendingClues = [];
    const original = input ? U.clone(input) : {
      id: U.uid('ev'), code: '', order: data.events.length + 1, phase: prefillData.phase || (data.phases[0] && data.phases[0].id) || '',
      nodeLevel: 'plot', parentId: '',
      title: '', chapterNo: null, chapter: '', time: '', location: '', status: 'draft', statusNote: '',
      summary: '', purposes: [], participants: [], observers: [], observerGap: '', effects: [], consequences: [],
      links: [], threads: [], authorTruth: '', readerChapter: null, readerSummary: '', gapNote: '',
      revelations: [], foreshadows: [], sources: [],
      structureRole: '', primaryFunction: '', secondaryFunctions: [],
      storyTime: { precision: 'large', startDay: null, endDay: null, startLabel: '天复三年', endLabel: '', startSlot: '', endSlot: '', startTime: '', endTime: '' },
      narrativeMode: 'onscreen', povCharacterId: '', appearedInText: false, includeInTimeline: true
    };
    const ev = original;
    if (prefillData.characterId) {
      ev.participants = Array.isArray(ev.participants) ? ev.participants : [];
      if (!ev.participants.some((p) => p.characterId === prefillData.characterId)) {
        ev.participants.push({ characterId: prefillData.characterId, role: '', action: '', status: 'pending' });
      }
    }
    const volById = new Map((data.volumes || []).map((v) => [v.id, v]));
    const storyById = new Map((data.stories || []).map((s) => [s.id, s]));
    let phaseOpts = '<option value="">未归入阶段</option>';
    const usedPhaseIds = new Set();
    (data.stories || []).forEach((story) => {
      const list = data.phases.filter((p) => p.storyId === story.id);
      if (!list.length) return;
      const vol = volById.get(story.volumeId);
      const groupLabel = (vol ? vol.title + ' / ' : '') + story.title + '（故事）';
      phaseOpts += '<optgroup label="' + esc(groupLabel) + '">' + list.map((p) => {
        usedPhaseIds.add(p.id);
        return '<option value="' + esc(p.id) + '"' + (p.id === ev.phase ? ' selected' : '') + '>' + esc(p.full || p.name) + '</option>';
      }).join('') + '</optgroup>';
    });
    const loosePhases = data.phases.filter((p) => !usedPhaseIds.has(p.id));
    if (loosePhases.length) {
      phaseOpts += '<optgroup label="未归入故事的阶段">' + loosePhases.map((p) =>
        '<option value="' + esc(p.id) + '"' + (p.id === ev.phase ? ' selected' : '') + '>' + esc(p.full || p.name) + '</option>'
      ).join('') + '</optgroup>';
    }
    const statusValues = Object.keys(UI.EVENT_STATUS).map((key) => [key, UI.EVENT_STATUS[key].label]);
    if (ev.status && !Object.prototype.hasOwnProperty.call(UI.EVENT_STATUS, ev.status)) statusValues.push([ev.status, ev.status]);
    const statusOpts = statusValues.map(([key, label]) => '<option value="' + esc(key) + '"' + (key === ev.status ? ' selected' : '') + '>' + esc(label) + '</option>').join('');
    const threadPills = checkPills('f-thread', data.threads.map((t) => ({ id: t.id, label: t.name })), ev.threads, (t) => t.color);
    const parentOpts = '<option value="">无上级情节点</option>' + data.events.filter((e) => e.id !== ev.id).map((e) =>
      '<option value="' + esc(e.id) + '"' + (e.id === ev.parentId ? ' selected' : '') + '>' + esc(e.code || e.id) + ' · ' + esc(U.truncate(e.title, 24)) + (e.nodeLevel === 'scene' ? '（场景）' : '') + '</option>'
    ).join('');
    const secondaryFuncs = new Set(ev.secondaryFunctions || []);
    const secondaryPills = Object.keys(UI.PLOT_FUNCTIONS).map((k) =>
      '<label class="chk-pill"><input type="checkbox" class="f-secondary-func" value="' + esc(k) + '"' + (secondaryFuncs.has(k) ? ' checked' : '') + '><span>' + esc(UI.PLOT_FUNCTIONS[k]) + '</span></label>'
    ).join('');
    const roleOpts = selectOptions(UI.STRUCTURE_ROLES, ev.structureRole || '', '未指定结构角色');
    const primaryFuncOpts = selectOptions(UI.PLOT_FUNCTIONS, ev.primaryFunction || '', '未指定主功能');
    const narrativeOpts = selectOptions(UI.NARRATIVE_MODES, UI.narrativeModeOf(ev), null);
    const povOpts = '<option value="">未指定视角人物</option>' + data.characters.map((c) =>
      '<option value="' + esc(c.id) + '"' + (c.id === ev.povCharacterId ? ' selected' : '') + '>' + esc(c.name) + '</option>'
    ).join('');
    const hasTimeRange = Boolean(st.endLabel || st.endDay != null || st.endSlot || st.endTime);
    const startLegacyLabel = st.startLabel && !parseCalendarLabel(st.startLabel) ? st.startLabel : '';
    const endLegacyLabel = st.endLabel && !parseCalendarLabel(st.endLabel) ? st.endLabel : '';
    const legacyTimeNote = (prefix, label) => label ? '<label class="ed-time-legacy"><input type="checkbox" id="ed-time-clear-' + prefix + '"><span>保留旧时间标注：' + esc(label) + ' <small>勾选可清除</small></span></label>' : '';

    const body =
      '<div class="ed-form" id="ed-form">' +
      '<datalist id="ed-dims">' + DIMENSIONS.map((d) => '<option value="' + esc(d) + '">').join('') + '</datalist>' +

      '<section class="ed-section">' +
        '<div class="ed-section-head"><h4>基本信息</h4><p>情节点是什么、属于哪个层级与故事阶段、目前写到哪一步。</p></div>' +
        '<div class="ed-grid ed-grid-2">' +
          field('情节点标题', '<input id="ed-title" type="text" value="' + esc(ev.title || '') + '" placeholder="用一句话概括发生了什么">', '', 'span-2') +
          field('所属故事阶段', '<select id="ed-phase">' + phaseOpts + '</select>') +
          field('节点层级', '<select id="ed-node-level">' + selectOptions(UI.EVENT_LEVELS, ev.nodeLevel || 'plot', null) + '</select>') +
          field('上级情节点（场景可选）', '<select id="ed-parent">' + parentOpts + '</select>') +
          field('叙事排序序号', '<input id="ed-order" type="number" min="1" step="1" value="' + esc(ev.order || data.events.length + 1) + '">', '保存后自动重排 E01、E02…；也可在事件库/故事线中上下移动') +
          field('章节序号', '<input id="ed-chapter-no" type="number" min="1" step="1" value="' + (ev.chapterNo == null ? '' : esc(ev.chapterNo)) + '" placeholder="如 6">') +
          field('章节标签', '<input id="ed-chapter" type="text" value="' + esc(ev.chapter || '') + '" placeholder="如 第6章《…》">') +
          field('地点', '<input id="ed-location" type="text" value="' + esc(ev.location || '') + '" placeholder="如：城镇 / 山谷">') +
          field('情节点状态', '<select id="ed-status">' + statusOpts + '</select>') +
          field('状态备注', '<input id="ed-status-note" type="text" value="' + esc(ev.statusNote || '') + '" placeholder="如：方向待定">') +
          field('情节点摘要', '<textarea id="ed-summary" rows="3" placeholder="用几句话说清经过">' + esc(ev.summary || '') + '</textarea>', '', 'span-2') +
        '</div>' +
        '<div class="fld"><span class="fld-label">所属故事线（可多选、横向贯穿）</span><div class="chk-pills">' + (threadPills || '<span class="ed-muted">暂无故事线</span>') + '</div></div>' +
      '</section>' +

      '<section class="ed-section">' +
        '<div class="ed-section-head"><h4>结构角色与情节功能</h4><p>结构角色相对于所属故事阶段；功能区分主作用与次要作用，避免每个节点都“兼而有之”。</p></div>' +
        '<div class="ed-grid ed-grid-2">' +
          field('结构角色', '<select id="ed-role">' + roleOpts + '</select>', '起因、铺垫、发展、转折、危机、高潮、收束、过渡') +
          field('主功能（最主要作用）', '<select id="ed-primary-func">' + primaryFuncOpts + '</select>', '战斗、揭露、塑造人物、关系变化、世界规则、悬念、主题、节奏') +
        '</div>' +
        '<div class="fld"><span class="fld-label">次要功能（可多选，建议最多 2–3 个）</span><div class="chk-pills">' + secondaryPills + '</div></div>' +
      '</section>' +

      '<section class="ed-section">' +
        '<div class="ed-section-head"><h4>故事时间</h4><p>按古代纪年选择；各项都可不填，新建情节点默认天复三年。</p></div>' +
        '<div class="ed-time-picker">' +
          '<div class="ed-time-point"><div class="ed-time-point-head"><strong>发生时间</strong><span>年号 · 年 · 月 · 日 · 时辰</span></div>' +
            calendarPicker('start', st, isNew, st.startLabel) + legacyTimeNote('start', startLegacyLabel) +
          '</div>' +
          '<label class="ed-time-range-toggle"><input type="checkbox" id="ed-time-range"' + (hasTimeRange ? ' checked' : '') + '><span>这是持续一段时间的情节点</span></label>' +
          '<div class="ed-time-point ed-time-end" id="ed-time-end-wrap"' + (hasTimeRange ? '' : ' hidden') + '><div class="ed-time-point-head"><strong>结束时间</strong><span>留空表示不确定</span></div>' +
            calendarPicker('end', st, false, st.endLabel) + legacyTimeNote('end', endLegacyLabel) +
          '</div>' +
          '<label class="check-inline ed-time-timeline"><input id="ed-in-timeline" type="checkbox"' + (ev.includeInTimeline !== false ? ' checked' : '') + '><span>纳入故事时间轴</span></label>' +
        '</div>' +
      '</section>' +

      '<section class="ed-section">' +
        '<div class="ed-section-head"><h4>叙事呈现</h4><p>故事时间之外，单独记录读者如何看到它：明写、幕后、传闻或仅作者知道。</p></div>' +
        '<div class="ed-grid ed-grid-3">' +
          field('呈现方式', '<select id="ed-narrative-mode">' + narrativeOpts + '</select>') +
          field('视角人物（可选）', '<select id="ed-pov">' + povOpts + '</select>') +
          '<div class="fld"><span class="fld-label">正文状态</span><label class="check-inline"><input id="ed-appeared" type="checkbox"' + (ev.appearedInText ? ' checked' : '') + '><span>正文中已出现</span></label></div>' +
        '</div>' +
      '</section>' +

      '<section class="ed-section">' +
        '<div class="ed-section-head"><h4>目的与动机</h4><p>谁因为什么推动、参与或利用了这起事件？</p><button type="button" class="btn btn-ghost btn-sm" data-add-row="purpose">' + UI.ic('plus', 14) + ' 添加目的</button></div>' +
        '<div class="ed-list" id="ed-list-purpose">' + (ev.purposes || []).map((p) => rowHtml('purpose', p, data, ev.id)).join('') + '</div>' +
      '</section>' +

      '<section class="ed-section">' +
        '<div class="ed-section-head"><h4>参与者</h4><p>谁在场？谁行动、谁承受、谁只是被波及？</p><button type="button" class="btn btn-ghost btn-sm" data-add-row="participant">' + UI.ic('plus', 14) + ' 添加参与者</button></div>' +
        '<div class="ed-list" id="ed-list-participant">' + (ev.participants || []).map((p) => rowHtml('participant', p, data, ev.id)).join('') + '</div>' +
      '</section>' +

      '<section class="ed-section">' +
        '<div class="ed-section-head"><h4>暗中观察者</h4><p>谁在暗处知情或旁观？没有线索时，把盲区写进下方观察盲区。</p><button type="button" class="btn btn-ghost btn-sm" data-add-row="observer">' + UI.ic('plus', 14) + ' 添加观察者</button></div>' +
        '<div class="ed-list" id="ed-list-observer">' + (ev.observers || []).map((o) => rowHtml('observer', o, data, ev.id)).join('') + '</div>' +
        field('观察盲区 / 待补线索', '<textarea id="ed-observer-gap" rows="2" placeholder="尚未确认；哪些人可能观察到此事？">' + esc(ev.observerGap || '') + '</textarea>') +
      '</section>' +

      '<section class="ed-section">' +
        '<div class="ed-section-head"><h4>变化记录</h4><p>这个节点具体改变了什么：信息状态、人物状态、人物关系、局势、资源或规则。标签只是概括，变化才是核心。</p><button type="button" class="btn btn-ghost btn-sm" data-add-row="effect">' + UI.ic('plus', 14) + ' 添加变化</button></div>' +
        '<div class="ed-list" id="ed-list-effect">' + (ev.effects || []).map((p) => rowHtml('effect', p, data, ev.id)).join('') + '</div>' +
      '</section>' +

      '<section class="ed-section">' +
        '<div class="ed-section-head"><h4>后果与后续</h4><p>事件留下什么后果？哪些是即时代价，哪些会推向后续事件？</p><button type="button" class="btn btn-ghost btn-sm" data-add-row="consequence">' + UI.ic('plus', 14) + ' 添加后果</button></div>' +
        '<div class="ed-list" id="ed-list-consequence">' + (ev.consequences || []).map((p) => rowHtml('consequence', p, data, ev.id)).join('') + '</div>' +
      '</section>' +

      '<section class="ed-section">' +
        '<div class="ed-section-head"><h4>因果链接</h4><p>导致、促成、阻碍或时序衔接到哪些情节点？反向链接会自动汇总到对方页面。</p><button type="button" class="btn btn-ghost btn-sm" data-add-row="link">' + UI.ic('plus', 14) + ' 添加链接</button></div>' +
        '<div class="ed-list" id="ed-list-link">' + (ev.links || []).map((p) => rowHtml('link', p, data, ev.id)).join('') + '</div>' +
      '</section>' +

      '<section class="ed-section">' +
        '<div class="ed-section-head"><h4>信息分层：作者真相 / 读者视角</h4><p>区分“作者知道的”“读者已经看到的”和“还没写清的信息差”。</p></div>' +
        field('作者真相（仅作者可见）', '<textarea id="ed-author-truth" rows="3" placeholder="作者层面的真实情况、规则与意图">' + esc(ev.authorTruth || '') + '</textarea>') +
        '<div class="ed-grid ed-grid-2">' +
          field('读者首次获知章节', '<input id="ed-reader-chapter" type="number" min="1" step="1" value="' + (ev.readerChapter == null ? '' : esc(ev.readerChapter)) + '" placeholder="留空表示尚未揭露">') +
          field('读者视角摘要', '<textarea id="ed-reader-summary" rows="3" placeholder="读者目前实际看到了什么">' + esc(ev.readerSummary || '') + '</textarea>') +
          field('信息差 / 待定边界', '<textarea id="ed-gap-note" rows="3" placeholder="哪些信息还不能让读者知道？哪些规则尚未确定？">' + esc(ev.gapNote || '') + '</textarea>', '', 'span-2') +
        '</div>' +
        field('资料来源', '<textarea id="ed-sources" rows="2" placeholder="每行一条，如：资料来源">' + esc((ev.sources || []).join('\n')) + '</textarea>') +
      '</section>' +
      eventCluePicker(data, ev) +
      '</div>';

    const footer =
      '<button type="button" class="btn btn-ghost" data-modal-close>取消</button>' +
      '<button type="button" class="btn btn-primary" id="ed-save">' + UI.ic('save', 16) + ' 保存情节点</button>';

    UI.modal({
      title: isNew ? '新建情节点' : '编辑情节点 · ' + (ev.code || ev.title || ''),
      subtitle: isNew ? '新情节点保存后会自动插入叙事序列并生成编号' : '修改会立即保存到浏览器本地，并可同步到 GitHub 数据仓库',
      body: body,
      footer: footer,
      size: 'xl',
      onMount: (rootEl) => {
        function refreshCluePicker() {
          const query = String(rootEl.querySelector('#ed-clue-search')?.value || '').trim().toLowerCase();
          const activeType = rootEl.querySelector('.ed-clue-filter.is-active')?.dataset.edClueFilter || 'all';
          let visible = 0;
          rootEl.querySelectorAll('.ed-clue-option').forEach((option) => {
            const matchesType = activeType === 'all' || (activeType === 'story' ? option.dataset.storyClue === 'true' : option.dataset.clueType === activeType);
            const matches = matchesType && (!query || option.dataset.clueSearch.includes(query));
            option.hidden = !matches;
            if (matches) visible += 1;
          });
          rootEl.querySelectorAll('.ed-clue-filter').forEach((button) => {
            const type = button.dataset.edClueFilter;
            const total = Array.from(rootEl.querySelectorAll('.ed-clue-option')).filter((option) =>
              type === 'all' || (type === 'story' ? option.dataset.storyClue === 'true' : option.dataset.clueType === type)
            ).length;
            const badge = button.querySelector('span');
            if (badge) badge.textContent = String(total);
          });
          const checks = Array.from(rootEl.querySelectorAll('.f-clue-ref:checked'));
          const count = rootEl.querySelector('#ed-clue-selected-count');
          const summary = rootEl.querySelector('#ed-clue-selected-summary');
          if (count) count.textContent = '已选 ' + checks.length + ' 项';
          if (summary) {
            const names = checks.map((input) => input.closest('.ed-clue-option')?.querySelector('.ed-clue-option-head strong')?.textContent || input.value);
            summary.textContent = names.length ? names.join('、') : '选择后会显示在情节点和所属故事线上。';
          }
          const noResults = rootEl.querySelector('#ed-clue-no-results');
          if (noResults) noResults.hidden = visible > 0;
        }

        function createQuickClue() {
          const type = rootEl.querySelector('#ed-clue-create-type')?.value || 'foreshadow';
          const titleInput = rootEl.querySelector('#ed-clue-create-title');
          const detailInput = rootEl.querySelector('#ed-clue-create-detail');
          const title = titleInput ? titleInput.value.trim() : '';
          const detail = detailInput ? detailInput.value.trim() : '';
          if (!title) { UI.toast('请先填写记录标题', 'err'); if (titleInput) titleInput.focus(); return; }
          const typeDef = CLUE_PICKER_TYPES.find((item) => item.id === type) || CLUE_PICKER_TYPES[0];
          const prefix = type === 'foreshadow' ? 'F-' : type === 'revelation' ? 'R-' : 'q';
          const rows = (data[typeDef.collection] || []).concat(pendingClues.filter((item) => item.type === type).map((item) => item.record));
          const id = nextClueId(rows, prefix, 2);
          let record;
          if (type === 'foreshadow') {
            record = { id: id, title: title, clue: detail, surface: '', truth: '', status: '待补充', eventIds: [], characterIds: [], plannedChapter: null, source: '', resolved: false };
          } else if (type === 'revelation') {
            record = { id: id, title: title, truth: detail, characterKnowledge: '', plannedReveal: '', actualStatus: '', plannedChapter: null, eventIds: [], characterIds: [], source: '', status: '未安排揭露' };
          } else {
            record = { id: id, category: '待分类', priority: '中', status: 'open', title: title, detail: detail, eventIds: [], characterIds: [], source: '' };
          }
          pendingClues.push({ type: type, record: record });
          const optionList = rootEl.querySelector('#ed-clue-options');
          if (optionList) optionList.insertAdjacentHTML('beforeend', clueOptionHtml(type, record, true));
          const filter = rootEl.querySelector('[data-ed-clue-filter="' + type + '"]');
          if (filter) {
            rootEl.querySelectorAll('.ed-clue-filter').forEach((button) => button.classList.remove('is-active'));
            filter.classList.add('is-active');
          }
          const search = rootEl.querySelector('#ed-clue-search');
          if (search) search.value = '';
          if (titleInput) titleInput.value = '';
          if (detailInput) detailInput.value = '';
          refreshCluePicker();
          UI.toast('已加入当前情节点；保存情节点后会一并创建记录');
        }

        rootEl.querySelector('#ed-clue-search')?.addEventListener('input', refreshCluePicker);
        rootEl.addEventListener('change', (e) => { if (e.target && e.target.classList.contains('f-clue-ref')) refreshCluePicker(); });
        refreshCluePicker();

        rootEl.addEventListener('click', (e) => {
          const clueFilter = e.target.closest('[data-ed-clue-filter]');
          if (clueFilter) {
            rootEl.querySelectorAll('.ed-clue-filter').forEach((button) => button.classList.remove('is-active'));
            clueFilter.classList.add('is-active');
            refreshCluePicker();
            return;
          }
          if (e.target.closest('#ed-clue-create')) { createQuickClue(); return; }
          const addBtn = e.target.closest('[data-add-row]');
          if (addBtn) {
            const kind = addBtn.dataset.addRow;
            const list = rootEl.querySelector('#ed-list-' + kind);
            if (list) {
              list.insertAdjacentHTML('beforeend', rowHtml(kind, {}, data, ev.id));
              const last = list.lastElementChild;
              if (last) last.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
            }
            return;
          }
          const delBtn = e.target.closest('[data-remove-row]');
          if (delBtn) {
            const row = delBtn.closest('.ed-row');
            if (row) row.remove();
          }
        });

        rootEl.addEventListener('change', (e) => {
          const sel = e.target.closest('.f-actor');
          if (sel) {
            const wrap = sel.closest('.ed-actor-wrap');
            const custom = wrap ? wrap.querySelector('.f-actor-custom') : null;
            if (custom) {
              const isCustom = sel.value === '__custom';
              custom.style.display = isCustom ? '' : 'none';
              if (isCustom) custom.focus();
            }
          }
          if (e.target && e.target.id === 'ed-time-range') rootEl.querySelector('#ed-time-end-wrap').hidden = !e.target.checked;
          if (e.target && /-month$/.test(e.target.id || '')) {
            const prefix = e.target.id.replace('ed-time-', '').replace('-month', '');
            const leap = rootEl.querySelector('#ed-time-' + prefix + '-leap');
            if (leap) { leap.disabled = !e.target.value; if (leap.disabled) leap.checked = false; }
          }
          if (e.target && e.target.classList.contains('ed-time-era')) {
            const prefix = e.target.id.replace('ed-time-', '').replace('-era', '');
            const custom = rootEl.querySelector('#ed-time-' + prefix + '-custom-era');
            if (custom) custom.closest('.ed-calendar-custom-era').hidden = e.target.value !== '__custom';
          }
        });

        function save() {
          const v = (sel) => { const el = rootEl.querySelector(sel); return el ? el.value.trim() : ''; };
          const title = v('#ed-title');
          if (!title) { UI.toast('请填写情节点标题', 'err'); const t = rootEl.querySelector('#ed-title'); if (t) t.focus(); return; }

          const next = U.clone(ev);
          next.title = title;
          next.phase = v('#ed-phase');
          next.nodeLevel = v('#ed-node-level') || 'plot';
          next.parentId = v('#ed-parent');
          next.order = parseInt(v('#ed-order'), 10) || (isNew ? data.events.length + 1 : ev.order);
          next.chapterNo = v('#ed-chapter-no') ? parseInt(v('#ed-chapter-no'), 10) : null;
          next.chapter = v('#ed-chapter');
          next.location = v('#ed-location');
          next.status = v('#ed-status') || 'draft';
          next.statusNote = v('#ed-status-note');
          next.summary = v('#ed-summary');
          next.threads = Array.prototype.slice.call(rootEl.querySelectorAll('.f-thread:checked')).map((x) => x.value);
          next.observerGap = v('#ed-observer-gap');
          next.authorTruth = v('#ed-author-truth');
          next.readerChapter = v('#ed-reader-chapter') ? parseInt(v('#ed-reader-chapter'), 10) : null;
          next.readerSummary = v('#ed-reader-summary');
          next.gapNote = v('#ed-gap-note');
          const clueSelection = { foreshadows: [], revelations: [], questions: [] };
          rootEl.querySelectorAll('.f-clue-ref:checked').forEach((input) => {
            const key = input.dataset.clueKind === 'foreshadow' ? 'foreshadows' : input.dataset.clueKind === 'revelation' ? 'revelations' : 'questions';
            clueSelection[key].push(input.value);
          });
          next.revelations = clueSelection.revelations;
          next.foreshadows = clueSelection.foreshadows;
          next.sources = U.splitLines(v('#ed-sources'));

          next.structureRole = v('#ed-role');
          next.primaryFunction = v('#ed-primary-func');
          next.secondaryFunctions = Array.prototype.slice.call(rootEl.querySelectorAll('.f-secondary-func:checked')).map((x) => x.value).filter((x) => x !== next.primaryFunction);

          const timeRange = rootEl.querySelector('#ed-time-range').checked;
          const clearStartLegacy = Boolean(rootEl.querySelector('#ed-time-clear-start')?.checked);
          const clearEndLegacy = Boolean(rootEl.querySelector('#ed-time-clear-end')?.checked);
          const startSlot = v('#ed-time-start-slot');
          const endSlot = timeRange ? v('#ed-time-end-slot') : '';
          const startLabel = calendarLabel(rootEl, 'start', startLegacyLabel, clearStartLegacy);
          const endLabel = timeRange ? calendarLabel(rootEl, 'end', endLegacyLabel, clearEndLegacy) : '';
          const startDay = calendarSortDay(rootEl, 'start', st.startDay);
          const endDay = timeRange ? calendarSortDay(rootEl, 'end', st.endDay) : null;
          const hasExactDay = Boolean(rootEl.querySelector('#ed-time-start-day').value || (timeRange && rootEl.querySelector('#ed-time-end-day').value));
          const hasTraditionalHour = Boolean(startSlot || endSlot);
          const storyTime = {
            precision: hasExactDay || hasTraditionalHour ? 'medium' : 'large',
            startDay: startDay,
            endDay: endDay,
            startLabel: startLabel,
            endLabel: endLabel,
            startSlot: startSlot,
            endSlot: endSlot,
            startTime: st.startTime,
            endTime: timeRange ? st.endTime : ''
          };
          if (storyTime.startDay != null && !Number.isFinite(storyTime.startDay)) storyTime.startDay = null;
          if (storyTime.endDay != null && !Number.isFinite(storyTime.endDay)) storyTime.endDay = null;
          if (storyTime.startDay != null && storyTime.endDay != null && storyTime.endDay < storyTime.startDay) {
            UI.toast('结束日序不能早于起始日序', 'err');
            return;
          }
          next.storyTime = storyTime;
          next.includeInTimeline = rootEl.querySelector('#ed-in-timeline').checked;
          next.narrativeMode = v('#ed-narrative-mode') || 'onscreen';
          next.povCharacterId = v('#ed-pov');
          next.appearedInText = rootEl.querySelector('#ed-appeared').checked;

          const errors = [];
          next.purposes = Array.prototype.slice.call(rootEl.querySelectorAll('.ed-row-purpose')).map((row) => {
            const actorSel = row.querySelector('.f-actor');
            const custom = row.querySelector('.f-actor-custom');
            const actorVal = actorSel ? actorSel.value : '';
            const goal = row.querySelector('.f-goal').value.trim();
            const status = row.querySelector('.f-status').value;
            const out = { goal: goal, status: status };
            if (actorVal === '__custom') {
              const name = custom ? custom.value.trim() : '';
              if (name) out.actorName = name;
            } else if (actorVal) {
              out.actorId = actorVal;
            }
            return out;
          }).filter((p) => p.actorId || p.actorName || p.goal);

          next.participants = Array.prototype.slice.call(rootEl.querySelectorAll('.ed-row-participant')).map((row) => {
            const characterId = row.querySelector('.f-char').value;
            const role = row.querySelector('.f-role').value.trim();
            const action = row.querySelector('.f-action').value.trim();
            const status = row.querySelector('.f-status').value;
            const secret = row.querySelector('.f-secret').checked;
            if ((role || action) && !characterId) errors.push('参与者条目缺少角色选择');
            const out = { characterId: characterId, role: role, action: action, status: status };
            if (secret) out.secret = true;
            return out;
          }).filter((p) => p.characterId || p.action || p.role);
          if (errors.length) { UI.toast(errors[0], 'err'); return; }

          next.observers = Array.prototype.slice.call(rootEl.querySelectorAll('.ed-row-observer')).map((row) => ({
            characterId: row.querySelector('.f-char').value,
            note: row.querySelector('.f-note').value.trim()
          })).filter((o) => o.characterId || o.note);

          next.effects = Array.prototype.slice.call(rootEl.querySelectorAll('.ed-row-effect')).map((row) => {
            const kindKey = row.querySelector('.f-change-kind') ? row.querySelector('.f-change-kind').value : '';
            const subject = row.querySelector('.f-target') ? row.querySelector('.f-target').value.trim() : '';
            const before = row.querySelector('.f-before') ? row.querySelector('.f-before').value.trim() : '';
            const after = row.querySelector('.f-after') ? row.querySelector('.f-after').value.trim() : '';
            const description = row.querySelector('.f-desc') ? row.querySelector('.f-desc').value.trim() : '';
            const status = row.querySelector('.f-status') ? row.querySelector('.f-status').value : 'pending';
            const legacyDim = row.querySelector('.f-legacy-dim') ? row.querySelector('.f-legacy-dim').value : '';
            const dimension = kindKey ? (UI.CHANGE_KINDS[kindKey] || kindKey) : legacyDim;
            return { changeKind: kindKey, subject: subject, target: subject, before: before, after: after, dimension: dimension, description: description, status: status };
          }).filter((x) => x.subject || x.description || x.before || x.after || x.changeKind);

          next.consequences = Array.prototype.slice.call(rootEl.querySelectorAll('.ed-row-consequence')).map((row) => ({
            text: row.querySelector('.f-text').value.trim(),
            scope: row.querySelector('.f-scope').value,
            status: row.querySelector('.f-status').value
          })).filter((x) => x.text);

          next.links = Array.prototype.slice.call(rootEl.querySelectorAll('.ed-row-link')).map((row) => ({
            to: row.querySelector('.f-to').value,
            type: row.querySelector('.f-type').value,
            label: row.querySelector('.f-label').value.trim()
          })).filter((x) => x.to && x.to !== next.id);

          clueSelection.newClues = pendingClues;
          WB.Store.upsertEvent(next, clueSelection);
          UI.closeModal();
          UI.toast(isNew ? '已新建情节点' : '情节点已保存');
          if (isNew) location.hash = '#/event/' + encodeURIComponent(next.id);
        }

        if (prefillData.characterId) {
          const participantSection = rootEl.querySelector('#ed-list-participant')?.closest('.ed-section');
          if (participantSection) requestAnimationFrame(() => participantSection.scrollIntoView({ block: 'start', behavior: 'smooth' }));
        }

        const saveBtn = rootEl.querySelector('#ed-save');
        if (saveBtn) saveBtn.addEventListener('click', save);
        rootEl.addEventListener('keydown', (e) => {
          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
            e.preventDefault();
            save();
          }
        });
      }
    });
  }

  WB.openEventEditor = openEventEditor;
})(typeof window !== 'undefined' ? window : globalThis);
