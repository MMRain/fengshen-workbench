(function (root) {
  'use strict';
  const WB = root.WB = root.WB || {};
  const Views = WB.Views = WB.Views || {};
  const UI = WB.UI, U = WB.U, esc = U.esc, ic = UI.ic;

  const ENTITY_TYPES = [
    { id: 'story', label: '故事' },
    { id: 'event', label: '情节点' },
    { id: 'thread', label: '故事线' },
    { id: 'character', label: '人物' },
    { id: 'ability', label: '人物能力' },
    { id: 'world', label: '世界对象 / 规则' },
    { id: 'foreshadow', label: '伏笔' },
    { id: 'revelation', label: '揭露' },
    { id: 'hook', label: '钩子 / 悬念' },
    { id: 'question', label: '待定问题' },
    { id: 'reader', label: '读者信息层' },
    { id: 'chapter', label: '章节' },
    { id: 'phase', label: '故事阶段' }
  ];

  const RELATION_TYPES = [
    { domain: 'story', value: 'causes', label: '导致', from: ['event'], to: ['event'] },
    { domain: 'story', value: 'enables', label: '促成 / 使之可能', from: ['event'], to: ['event'] },
    { domain: 'story', value: 'blocks', label: '阻碍', from: ['event'], to: ['event'] },
    { domain: 'story', value: 'sequence', label: '时序衔接', from: ['event'], to: ['event'] },
    { domain: 'story', value: 'line-influences', label: '影响另一条故事线', from: ['thread'], to: ['thread'] },
    { domain: 'story', value: 'line-intersects', label: '与另一条故事线交会', from: ['thread'], to: ['thread'] },
    { domain: 'people', value: 'trusts', label: '信任', from: ['character'], to: ['character'] },
    { domain: 'people', value: 'opposes', label: '对立 / 敌视', from: ['character'], to: ['character'] },
    { domain: 'people', value: 'allies', label: '结盟 / 合作', from: ['character'], to: ['character'] },
    { domain: 'people', value: 'owes', label: '亏欠 / 负有恩义', from: ['character'], to: ['character'] },
    { domain: 'people', value: 'mentors', label: '教导 / 师承', from: ['character'], to: ['character'] },
    { domain: 'people', value: 'participates', label: '参与', from: ['character'], to: ['event'] },
    { domain: 'people', value: 'observes', label: '观察 / 暗中观察', from: ['character'], to: ['event'] },
    { domain: 'people', value: 'drives', label: '推动 / 追求目标', from: ['character'], to: ['event'] },
    { domain: 'people', value: 'changes-state', label: '改变人物状态', from: ['event'], to: ['character'], stateChange: true },
    { domain: 'ability', value: 'counters', label: '克制', from: ['ability'], to: ['ability'] },
    { domain: 'ability', value: 'resists', label: '抗性', from: ['ability'], to: ['ability'] },
    { domain: 'ability', value: 'synergizes', label: '协同', from: ['ability'], to: ['ability'] },
    { domain: 'world', value: 'constrains', label: '限制 / 约束', from: ['world'], to: ['event', 'character', 'world'] },
    { domain: 'world', value: 'enables-world', label: '允许 / 支持', from: ['world'], to: ['event', 'character', 'world'] },
    { domain: 'world', value: 'depends-on', label: '依赖', from: ['world'], to: ['world'] },
    { domain: 'world', value: 'located-in', label: '位于 / 属于', from: ['world'], to: ['world'] },
    { domain: 'world', value: 'uses-rule', label: '使用 / 体现规则', from: ['event', 'character'], to: ['world'] },
    { domain: 'clue', value: 'planted-at', label: '埋设于', from: ['foreshadow', 'hook'], to: ['event', 'chapter'] },
    { domain: 'clue', value: 'echoed-at', label: '呼应于', from: ['foreshadow', 'hook'], to: ['event', 'chapter'] },
    { domain: 'clue', value: 'revealed-at', label: '揭示于', from: ['foreshadow', 'hook', 'revelation'], to: ['event', 'chapter'] },
    { domain: 'clue', value: 'paid-off-at', label: '回收于', from: ['foreshadow', 'hook'], to: ['event', 'chapter'] },
    { domain: 'clue', value: 'answers', label: '回答 / 解决', from: ['event', 'revelation'], to: ['question', 'hook'] },
    { domain: 'clue', value: 'story-includes-clue', label: '纳入故事线索池', from: ['story'], to: ['foreshadow', 'revelation', 'question'] },
    { domain: 'clue', value: 'knows', label: '已知 / 已获知', from: ['character', 'reader'], to: ['foreshadow', 'revelation', 'hook', 'question'] }
  ];

  const STATUS_OPTIONS = [
    ['pending', '待定'],
    ['directional', '方向已定'],
    ['confirmed', '已确认'],
    ['suggested', '建议']
  ];

  function collection(data, type) {
    if (!data) return [];
    if (type === 'story') return data.stories || [];
    if (type === 'event') return data.events || [];
    if (type === 'thread') return data.threads || [];
    if (type === 'character') return data.characters || [];
    if (type === 'ability') return data.abilities || [];
    if (type === 'world') return data.world || [];
    if (type === 'foreshadow') return data.foreshadows || [];
    if (type === 'revelation') return data.revelations || [];
    if (type === 'hook') return data.hooks || [];
    if (type === 'question') return data.openQuestions || [];
    if (type === 'reader') return [{ id: 'reader', name: '读者' }];
    if (type === 'chapter') return data.chapters || [];
    if (type === 'phase') return data.phases || [];
    return [];
  }

  function entityId(type, item) {
    if (type === 'chapter') return String(item.no);
    return String(item.id || '');
  }

  function entityName(type, item) {
    if (!item) return '未找到对象';
    if (type === 'event') return (item.code ? item.code + ' · ' : '') + (item.title || '未命名情节点');
    if (type === 'ability') {
      const owner = (root.WB && root.WB.Store && root.WB.Store.data && root.WB.Store.data.characters || []).find((character) => String(character.id) === String(item.characterId));
      return (item.name || '未命名能力') + (owner ? ' · ' + owner.name : '');
    }
    if (type === 'chapter') return '第' + item.no + '章' + (item.title ? ' · ' + item.title : '');
    if (type === 'phase') return item.full || item.name || item.id;
    if (type === 'foreshadow' || type === 'revelation') return (item.id ? item.id + ' · ' : '') + (item.title || '');
    if (type === 'question') return item.title || item.id;
    return item.name || item.title || item.id || '未命名对象';
  }

  function findEntity(data, type, id) {
    return collection(data, type).find((item) => entityId(type, item) === String(id)) || null;
  }

  function entityHref(type, id) {
    const encoded = encodeURIComponent(id);
    if (type === 'story') return '#/story';
    if (type === 'event') return '#/event/' + encoded;
    if (type === 'character') return '#/characters/' + encoded;
    if (type === 'ability') {
      const ability = findEntity(WB.Store && WB.Store.data, 'ability', id);
      return ability ? '#/characters/' + encodeURIComponent(ability.characterId) : '#/characters';
    }
    if (type === 'world') return '#/world/' + encoded;
    if (type === 'thread') return '#/threads';
    if (type === 'foreshadow') return '#/foreshadows?focus=' + encoded;
    if (type === 'revelation') return '#/revelations?focus=' + encoded;
    if (type === 'question') return '#/questions?focus=' + encoded;
    if (type === 'chapter') return '#/chapters?focus=' + encoded;
    if (type === 'phase') return '#/story?phase=' + encoded;
    if (type === 'hook') return '#/clues?focus=' + encoded;
    if (type === 'reader') return '#/clues';
    return '#/overview';
  }

  function entityAnchor(data, type, id, label) {
    const item = findEntity(data, type, id);
    if (!item) return '<span class="wb-entity wb-entity-missing">' + esc(label || id || '对象未找到') + '</span>';
    return '<a class="wb-entity wb-entity-' + esc(type) + '" href="' + entityHref(type, entityId(type, item)) + '">' +
      '<span class="wb-entity-type">' + esc((ENTITY_TYPES.find((x) => x.id === type) || {}).label || type) + '</span>' +
      '<strong>' + esc(label || entityName(type, item)) + '</strong></a>';
  }

  function relationLabel(type) {
    const def = RELATION_TYPES.find((x) => x.value === type);
    if (def) return def.label;
    const abilityTypes = { counters: '克制', resists: '抗性', synergizes: '协同' };
    if (abilityTypes[type]) return abilityTypes[type];
    return (UI.LINK_TYPES[type] && UI.LINK_TYPES[type].label) || type || '关联';
  }

  function relationOptions(data, types) {
    return (types || []).flatMap((type) =>
      collection(data, type).map((item) => ({
        type: type,
        id: entityId(type, item),
        label: entityName(type, item)
      }))
    );
  }

  function refValue(type, id) { return type + '::' + id; }
  function parseRef(value) {
    const i = String(value || '').indexOf('::');
    return i < 0 ? null : { type: value.slice(0, i), id: value.slice(i + 2) };
  }

  function statusLabel(status) {
    return {
      confirmed: '已确认',
      directional: '方向已定',
      pending: '待定',
      suggested: '建议',
      draft: '草稿'
    }[status] || status || '待定';
  }

  function relationCard(data, relation, opts) {
    const o = opts || {};
    const from = entityAnchor(data, relation.fromType, relation.fromId);
    const to = entityAnchor(data, relation.toType, relation.toId);
    const def = RELATION_TYPES.find((x) => x.value === relation.type);
    return '<article class="wb-relation-card' + (relation.secret ? ' is-secret' : '') + '">' +
      '<div class="wb-relation-pair">' + from + '<span class="wb-relation-verb"><i aria-hidden="true">→</i><strong>' + esc(relationLabel(relation.type)) + '</strong><i aria-hidden="true">→</i></span>' + to + '</div>' +
      '<div class="wb-relation-meta">' +
        '<span class="wb-status wb-status-' + esc(relation.status || 'pending') + '">' + esc(statusLabel(relation.status)) + '</span>' +
        (relation.startChapter ? '<span>第' + esc(relation.startChapter) + '章起</span>' : '') +
        (relation.endChapter ? '<span>至第' + esc(relation.endChapter) + '章</span>' : '') +
        (relation.secret ? '<span class="wb-secret">作者隐藏</span>' : '') +
      '</div>' +
      (def && def.stateChange ? '<div class="wb-state-change"><span>' + esc((relation.dimension ? relation.dimension + ' · ' : '') + (relation.before || '未记录')) + '</span><b>→</b><strong>' + esc(relation.after || '未记录') + '</strong></div>' : '') +
      (relation.note ? '<p class="wb-relation-note">' + esc(relation.note) + '</p>' : '') +
      (o.actions === false ? '' : '<div class="wb-relation-actions"><button type="button" class="btn btn-ghost btn-sm" data-rel-edit="' + esc(relation.id) + '" data-rel-domain="' + esc(o.editorDomain || (def ? def.domain : o.domain || 'story')) + '">编辑关系</button><button type="button" class="btn btn-ghost btn-sm btn-danger-text" data-rel-delete="' + esc(relation.id) + '">移除</button></div>') +
    '</article>';
  }

  function relationEditor(domain, relation, prefill) {
    const d = WB.Store.data;
    const defs = RELATION_TYPES.filter((x) => domain === 'all' || (domain === 'character'
      ? x.domain === 'people' && x.from.length === 1 && x.from[0] === 'character' && x.to.length === 1 && x.to[0] === 'character'
      : x.domain === domain));
    const hint = prefill || {};
    const initialDef = defs.find((x) => x.value === (relation && relation.type)) ||
      defs.find((x) => hint.fromType && x.from.includes(hint.fromType)) || defs[0];
    if (!initialDef) return;
    const title = relation ? '编辑关系' : '建立关系';
    const body =
      '<div class="wb-form-grid">' +
        '<div class="fld span-2"><label for="wr-type">关系含义</label><select id="wr-type">' + defs.map((x) => '<option value="' + esc(x.value) + '"' + (x.value === initialDef.value ? ' selected' : '') + '>' + esc(x.label) + '</option>').join('') + '</select><small>明确选择关系含义；不要把“同时出现”误记成信任或结盟。</small></div>' +
        '<div class="fld"><label for="wr-from">起点对象</label><select id="wr-from"></select></div>' +
        '<div class="fld"><label for="wr-to">终点对象</label><select id="wr-to"></select></div>' +
        '<div class="fld"><label for="wr-start">开始章节（可选）</label><input id="wr-start" type="number" min="1" step="1" value="' + esc(relation && relation.startChapter || '') + '" placeholder="例如 3"></div>' +
        '<div class="fld"><label for="wr-end">结束章节（可选）</label><input id="wr-end" type="number" min="1" step="1" value="' + esc(relation && relation.endChapter || '') + '" placeholder="持续至今可留空"></div>' +
        '<div class="fld wb-state-relation-field"' + (initialDef.stateChange ? '' : ' hidden') + '><label for="wr-dimension">变化维度</label><input id="wr-dimension" type="text" value="' + esc(relation && relation.dimension || '') + '" placeholder="目标、立场、能力、所知……"></div>' +
        '<div class="fld wb-state-relation-field"' + (initialDef.stateChange ? '' : ' hidden') + '><label for="wr-before">变化前</label><input id="wr-before" type="text" value="' + esc(relation && relation.before || '') + '"></div>' +
        '<div class="fld wb-state-relation-field"' + (initialDef.stateChange ? '' : ' hidden') + '><label for="wr-after">变化后</label><input id="wr-after" type="text" value="' + esc(relation && relation.after || '') + '"></div>' +
        '<div class="fld span-2"><label for="wr-note">说明 / 依据</label><textarea id="wr-note" rows="3" placeholder="这条关系为何成立？它如何影响故事？">' + esc(relation && relation.note || '') + '</textarea></div>' +
        '<div class="fld"><label for="wr-status">确认状态</label><select id="wr-status">' + STATUS_OPTIONS.map((x) => '<option value="' + x[0] + '"' + ((relation && relation.status || 'pending') === x[0] ? ' selected' : '') + '>' + x[1] + '</option>').join('') + '</select></div>' +
        '<div class="fld"><label class="wb-check-label"><input id="wr-secret" type="checkbox"' + (relation && relation.secret ? ' checked' : '') + '> 作者隐藏信息</label><small>用于作者真相、暗线关系或尚不向读者揭露的内容。</small></div>' +
      '</div>';

    UI.modal({
      title: title,
      subtitle: '关系是独立数据，可在故事、人物、世界和线索视图中重复观察。',
      size: 'md',
      body: body,
      footer: '<button type="button" class="btn btn-ghost" data-modal-close>取消</button><button type="button" class="btn btn-primary" id="wr-save">' + ic('check', 15) + ' 保存关系</button>',
      onMount: function (modalEl) {
        const typeEl = modalEl.querySelector('#wr-type');
        const fromEl = modalEl.querySelector('#wr-from');
        const toEl = modalEl.querySelector('#wr-to');
        const initialFrom = relation ? refValue(relation.fromType, relation.fromId) : (hint.fromType && hint.fromId ? refValue(hint.fromType, hint.fromId) : '');
        const initialTo = relation ? refValue(relation.toType, relation.toId) : (hint.toType && hint.toId ? refValue(hint.toType, hint.toId) : '');

        function fillSelect(el, types, selected) {
          const options = relationOptions(d, types);
          el.innerHTML = options.length
            ? options.map((x) => '<option value="' + esc(refValue(x.type, x.id)) + '"' + (refValue(x.type, x.id) === selected ? ' selected' : '') + '>' + esc(x.label) + '</option>').join('')
            : '<option value="">暂无可选对象，请先创建对应对象</option>';
        }
        function syncForm() {
          const def = RELATION_TYPES.find((x) => x.value === typeEl.value) || initialDef;
          const previousFrom = parseRef(fromEl.value) ? fromEl.value : initialFrom;
          const previousTo = parseRef(toEl.value) ? toEl.value : initialTo;
          fillSelect(fromEl, def.from, previousFrom);
          fillSelect(toEl, def.to, previousTo);
          if (!relation && fromEl.value && fromEl.value === toEl.value) {
            const fromRef = parseRef(fromEl.value);
            const alternative = Array.from(toEl.options).find((option) => {
              const candidate = parseRef(option.value);
              return candidate && fromRef && candidate.type === fromRef.type && candidate.id !== fromRef.id;
            });
            if (alternative) toEl.value = alternative.value;
          }
          const stateFields = modalEl.querySelectorAll('.wb-state-relation-field');
          stateFields.forEach((el) => { el.hidden = !def.stateChange; });
        }
        typeEl.addEventListener('change', syncForm);
        syncForm();

        const save = modalEl.querySelector('#wr-save');
        if (save) save.addEventListener('click', () => {
          const def = RELATION_TYPES.find((x) => x.value === typeEl.value);
          const from = parseRef(fromEl.value), to = parseRef(toEl.value);
          if (!from || !to) { UI.toast('请先创建关系两端的对象', 'err'); return; }
          if (from.type === to.type && from.id === to.id) { UI.toast('关系两端需要是不同对象', 'err'); return; }
          if (!def || !def.from.includes(from.type) || !def.to.includes(to.type)) { UI.toast('对象类型与关系含义不匹配', 'err'); return; }
          const start = modalEl.querySelector('#wr-start').value.trim();
          const end = modalEl.querySelector('#wr-end').value.trim();
          if (start && end && Number(start) > Number(end)) { UI.toast('关系结束章节不能早于开始章节', 'err'); return; }
          const record = Object.assign({}, relation || {}, {
            id: relation && relation.id || 'rel-' + Date.now().toString(36),
            fromType: from.type,
            fromId: from.id,
            type: def.value,
            toType: to.type,
            toId: to.id,
            startChapter: start,
            endChapter: end,
            status: modalEl.querySelector('#wr-status').value,
            secret: modalEl.querySelector('#wr-secret').checked,
            note: modalEl.querySelector('#wr-note').value.trim(),
            updatedAt: new Date().toISOString()
          });
          if (def.stateChange) {
            record.dimension = (modalEl.querySelector('#wr-dimension') || {}).value || '';
            record.before = (modalEl.querySelector('#wr-before') || {}).value || '';
            record.after = (modalEl.querySelector('#wr-after') || {}).value || '';
          }
          WB.Store.upsertRelationship(record);
          UI.closeModal();
          UI.toast(relation ? '关系已更新' : '已建立关系');
        });
      }
    });
  }

  function relationRows(data, predicate, domain) {
    return (data.relationships || []).filter(predicate).map((r) => relationCard(data, r, { domain: domain })).join('');
  }

  function chapterOptions(data, selected) {
    return '<option value="">未指定章节</option>' + (data.chapters || []).map((ch) =>
      '<option value="' + esc(ch.no) + '"' + (String(ch.no) === String(selected || '') ? ' selected' : '') + '>第' + esc(ch.no) + '章' + (ch.title ? ' · ' + esc(ch.title) : '') + '</option>'
    ).join('');
  }

  function volumeEditor(volume) {
    const item = volume || {};
    const data = WB.Store.data || {};
    const body =
      '<div class="wb-form-grid">' +
        '<div class="fld span-2"><label for="vo-title">卷 / 部名称</label><input id="vo-title" maxlength="120" value="' + esc(item.title || '') + '" placeholder="例如：第一卷 · 开篇"></div>' +
        '<div class="fld"><label for="vo-status">状态</label><input id="vo-status" type="text" value="' + esc(item.status || '') + '" placeholder="如：方向已定 / 待定"></div>' +
        '<div class="fld"><label for="vo-color">识别色</label><input id="vo-color" type="color" value="' + esc(item.color || '#9b8a69') + '"></div>' +
        '<div class="fld span-2"><label for="vo-summary">卷说明（可选）</label><textarea id="vo-summary" rows="3" placeholder="这一卷的核心冲突与局势变化">' + esc(item.summary || '') + '</textarea></div>' +
      '</div>';
    UI.modal({
      title: volume ? '编辑卷 / 部' : '新建卷 / 部',
      subtitle: '卷在最上层，下面可以放多个故事；故事下再分阶段与情节点。',
      size: 'md',
      body: body,
      footer: '<button type="button" class="btn btn-ghost" data-modal-close>取消</button>' +
        (volume ? '<button type="button" class="btn btn-ghost btn-danger-text" id="vo-delete">删除卷</button>' : '') +
        '<button type="button" class="btn btn-primary" id="vo-save">保存卷</button>',
      onMount: function (modalEl) {
        modalEl.querySelector('#vo-save')?.addEventListener('click', () => {
          const title = modalEl.querySelector('#vo-title').value.trim();
          if (!title) { UI.toast('请填写卷名称', 'err'); return; }
          const existing = (data.volumes || []);
          const next = Object.assign({}, item, {
            id: item.id || 'vol-' + Date.now().toString(36),
            title: title,
            status: modalEl.querySelector('#vo-status').value.trim(),
            summary: modalEl.querySelector('#vo-summary').value.trim(),
            color: modalEl.querySelector('#vo-color').value || '#9b8a69',
            order: item.order || existing.length + 1
          });
          WB.Store.upsertVolume(next);
          UI.closeModal();
          UI.toast(volume ? '卷已更新' : '已新建卷');
        });
        modalEl.querySelector('#vo-delete')?.addEventListener('click', async () => {
          const ok = await UI.confirm({ title: '删除卷', message: '确定删除这个卷？', detail: '卷下的故事不会被删除，只会解除归卷；故事、阶段与情节点保持不变。', confirmText: '删除卷', danger: true });
          if (!ok) return;
          WB.Store.deleteVolume(item.id);
          UI.closeModal();
          UI.toast('卷已删除', 'info');
        });
      }
    });
  }

  function storyCluePicker(data, selectedRefs) {
    const types = [
      { id: 'foreshadow', label: '伏笔', rows: data.foreshadows || [] },
      { id: 'revelation', label: '信息揭露', rows: data.revelations || [] },
      { id: 'question', label: '待定问题', rows: data.openQuestions || [] }
    ];
    const options = types.flatMap((type) => type.rows.map((item) => {
      const ref = refValue(type.id, item.id);
      const title = entityName(type.id, item);
      const status = type.id === 'foreshadow' && item.resolved ? '已回收' : (item.status || '待定');
      const detail = item.clue || item.plannedReveal || item.truth || item.detail || item.question || '';
      const search = (type.label + ' ' + title + ' ' + item.id + ' ' + status + ' ' + detail).toLowerCase();
      return '<label class="wb-story-clue-option" data-story-clue-search="' + esc(search) + '"><input type="checkbox" class="f-story-clue" value="' + esc(ref) + '"' + (selectedRefs.has(ref) ? ' checked' : '') + '><span><strong>' + esc(title) + '</strong><small>' + esc(type.label + ' · ' + (item.id || '') + ' · ' + status) + '</small>' + (detail ? '<em>' + esc(U.truncate(detail, 95)) + '</em>' : '') + '</span></label>';
    }));
    return '<div class="wb-story-clue-picker" id="st-clue-picker"><label class="ed-event-search"><span aria-hidden="true">' + ic('search', 14) + '</span><input id="st-clue-search" type="search" placeholder="搜索标题、编号、类型、状态" autocomplete="off"></label>' +
      '<div class="wb-story-clue-options">' + options.join('') + (options.length ? '' : '<span class="wb-muted">还没有线索记录；可先在「线索」中创建。</span>') + '</div>' +
      '<small id="st-clue-count">已选择 ' + Array.from(selectedRefs).length + ' 条</small></div>';
  }

  function storyContainerEditor(story, defaultVolumeId) {
    const item = story || {};
    const data = WB.Store.data || {};
    const selectedVolume = item.volumeId || defaultVolumeId || '';
    const volumes = (data.volumes || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0));
    const volumeOpts = '<option value="">未归卷</option>' + volumes.map((v) =>
      '<option value="' + esc(v.id) + '"' + (v.id === selectedVolume ? ' selected' : '') + '>' + esc(v.title) + '</option>'
    ).join('');
    const threads = data.threads || [];
    const selectedThreads = new Set(threads.filter((t) => (t.storyIds || []).includes(item.id)).map((t) => t.id));
    const selectedClues = new Set((data.relationships || []).filter((relation) => relation.fromType === 'story' && String(relation.fromId) === String(item.id) && relation.type === 'story-includes-clue').map((relation) => String(relation.toType) + '::' + String(relation.toId)));
    const threadOpts = threads.map((t) =>
      '<option value="' + esc(t.id) + '"' + (selectedThreads.has(t.id) ? ' selected' : '') + '>' + esc(t.name) + ' · ' + esc(t.typeLabel || t.type) + '</option>'
    ).join('');
    const body =
      '<div class="wb-form-grid">' +
        '<div class="fld span-2"><label for="st-title">故事名称</label><input id="st-title" maxlength="120" value="' + esc(item.title || '') + '" placeholder="例如：第一个故事 / 尸变围城"></div>' +
        '<div class="fld"><label for="st-volume">所属卷 / 部</label><select id="st-volume">' + volumeOpts + '</select></div>' +
        '<div class="fld"><label for="st-order">排序序号</label><input id="st-order" type="number" min="1" step="1" value="' + esc(item.order || ((data.stories || []).length + 1)) + '"></div>' +
        '<div class="fld"><label for="st-status">状态</label><input id="st-status" type="text" value="' + esc(item.status || '') + '" placeholder="如：方向已定 / 待定"></div>' +
        '<div class="fld"><label for="st-color">识别色</label><input id="st-color" type="color" value="' + esc(item.color || '#d8a657') + '"></div>' +
        '<div class="fld span-2"><label for="st-summary">故事梗概（可选）</label><textarea id="st-summary" rows="3" placeholder="这个故事的核心冲突、起因与走向">' + esc(item.summary || '') + '</textarea></div>' +
        '<div class="fld span-2"><label for="st-result">故事结果 / 收束（可选）</label><textarea id="st-result" rows="3" placeholder="这个故事最终造成了什么结果、留下什么后续">' + esc(item.result || '') + '</textarea></div>' +
        '<div class="fld"><label for="st-author">作者备注（可选）</label><textarea id="st-author" rows="2">' + esc(item.authorNote || '') + '</textarea></div>' +
        '<div class="fld"><label for="st-reader">读者视角（可选）</label><textarea id="st-reader" rows="2">' + esc(item.readerNote || '') + '</textarea></div>' +
        '<div class="fld span-2"><label for="st-threads">关联故事线（可多选）</label><select id="st-threads" multiple size="6">' + (threadOpts || '<option value="" disabled>还没有故事线</option>') + '</select><span class="fld-hint">故事线独立于章节，可跨越多个故事；这里关联后，故事卡片与故事线管理页会互相对应。</span></div>' +
        '<div class="fld span-2"><span class="fld-label">故事线索池（可搜索、多选）</span>' + storyCluePicker(data, selectedClues) + '<span class="fld-hint">先把相关伏笔、揭露、问题和悬念收进故事范围；它们具体出现、呼应或回收在哪个情节点，再到情节点编辑器中选择。</span></div>' +
      '</div>';
    UI.modal({
      title: story ? '编辑故事' : '新建故事',
      subtitle: '故事位于卷之下、阶段之上；一个故事可以包含多个阶段与情节点。',
      size: 'md',
      body: body,
      footer: '<button type="button" class="btn btn-ghost" data-modal-close>取消</button>' +
        (story ? '<button type="button" class="btn btn-ghost btn-danger-text" id="st-delete">删除故事</button>' : '') +
        '<button type="button" class="btn btn-primary" id="st-save">保存故事</button>',
      onMount: function (modalEl) {
        const clueSearch = modalEl.querySelector('#st-clue-search');
        const clueRefresh = () => {
          const query = String(clueSearch && clueSearch.value || '').trim().toLowerCase();
          let visible = 0, selectedCount = 0;
          modalEl.querySelectorAll('.wb-story-clue-option').forEach((option) => {
            option.hidden = Boolean(query && !option.dataset.storyClueSearch.includes(query));
            if (!option.hidden) visible += 1;
            if (option.querySelector('.f-story-clue')?.checked) selectedCount += 1;
          });
          const count = modalEl.querySelector('#st-clue-count');
          if (count) count.textContent = '已选择 ' + selectedCount + ' 条' + (visible ? '' : ' · 当前搜索无匹配项');
        };
        if (clueSearch) clueSearch.addEventListener('input', clueRefresh);
        modalEl.querySelector('#st-clue-picker')?.addEventListener('change', clueRefresh);
        clueRefresh();
        modalEl.querySelector('#st-save')?.addEventListener('click', () => {
          const title = modalEl.querySelector('#st-title').value.trim();
          if (!title) { UI.toast('请填写故事名称', 'err'); return; }
          const orderVal = parseInt(modalEl.querySelector('#st-order').value, 10);
          const next = Object.assign({}, item, {
            id: item.id || 'story-' + Date.now().toString(36),
            title: title,
            volumeId: modalEl.querySelector('#st-volume').value,
            status: modalEl.querySelector('#st-status').value.trim(),
            summary: modalEl.querySelector('#st-summary').value.trim(),
            result: modalEl.querySelector('#st-result').value.trim(),
            authorNote: modalEl.querySelector('#st-author').value.trim(),
            readerNote: modalEl.querySelector('#st-reader').value.trim(),
            color: modalEl.querySelector('#st-color').value || '#d8a657',
            order: Number.isFinite(orderVal) ? orderVal : ((data.stories || []).length + 1)
          });
          WB.Store.upsertStory(next);
          const threadIds = Array.from((modalEl.querySelector('#st-threads')?.selectedOptions) || []).map((o) => o.value).filter(Boolean);
          WB.Store.setStoryThreads(next.id, threadIds);
          const clueRefs = Array.from(modalEl.querySelectorAll('.f-story-clue:checked')).map((input) => parseRef(input.value)).filter(Boolean);
          WB.Store.setStoryClues(next.id, clueRefs);
          UI.closeModal();
          UI.toast(story ? '故事已更新' : '已新建故事');
        });
        modalEl.querySelector('#st-delete')?.addEventListener('click', async () => {
          const ok = await UI.confirm({ title: '删除故事', message: '确定删除「' + (item.title || '这个故事') + '」？', detail: '故事下的阶段与情节点不会被删除，只会解除故事归属。', confirmText: '删除故事', danger: true });
          if (!ok) return;
          WB.Store.deleteStory(item.id);
          UI.closeModal();
          UI.toast('故事已删除', 'info');
        });
      }
    });
  }

  function phaseEditor(phase, defaultStoryId) {
    const item = phase || {};
    const data = WB.Store.data || {};
    const stories = (data.stories || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0));
    const selectedStory = item.storyId || defaultStoryId || '';
    const storyOpts = '<option value="">未归入故事</option>' + stories.map((s) =>
      '<option value="' + esc(s.id) + '"' + (s.id === selectedStory ? ' selected' : '') + '>' + esc(s.title) + '</option>'
    ).join('');
    const body =
      '<div class="wb-form-grid">' +
        '<div class="fld span-2"><label for="ph-full">阶段名称</label><input id="ph-full" maxlength="120" value="' + esc(item.full || item.name || '') + '" placeholder="例如：村庄初战 / 围屋与回城"></div>' +
        '<div class="fld"><label for="ph-short">短标签（可选）</label><input id="ph-short" maxlength="24" value="' + esc(item.short || '') + '" placeholder="时间线短标签"></div>' +
        '<div class="fld"><label for="ph-story">所属故事</label><select id="ph-story">' + storyOpts + '</select></div>' +
        '<div class="fld"><label for="ph-order">排序序号</label><input id="ph-order" type="number" min="1" step="1" value="' + esc(item.order || ((data.phases || []).length + 1)) + '"></div>' +
        '<div class="fld"><label for="ph-color">识别色</label><input id="ph-color" type="color" value="' + esc(item.color || '#9b8a69') + '"></div>' +
        '<div class="fld span-2"><label for="ph-summary">阶段说明（可选）</label><textarea id="ph-summary" rows="3" placeholder="这一阶段在故事内部的作用">' + esc(item.summary || '') + '</textarea></div>' +
      '</div>';
    UI.modal({
      title: phase ? '编辑阶段' : '新建阶段',
      subtitle: '阶段是故事内部的分段；阶段下面是情节点。',
      size: 'md',
      body: body,
      footer: '<button type="button" class="btn btn-ghost" data-modal-close>取消</button>' +
        (phase ? '<button type="button" class="btn btn-ghost btn-danger-text" id="ph-delete">删除阶段</button>' : '') +
        '<button type="button" class="btn btn-primary" id="ph-save">保存阶段</button>',
      onMount: function (modalEl) {
        modalEl.querySelector('#ph-save')?.addEventListener('click', () => {
          const full = modalEl.querySelector('#ph-full').value.trim();
          if (!full) { UI.toast('请填写阶段名称', 'err'); return; }
          const short = modalEl.querySelector('#ph-short').value.trim();
          const orderVal = parseInt(modalEl.querySelector('#ph-order').value, 10);
          WB.Store.upsertPhase(Object.assign({}, item, {
            id: item.id || 'phase-' + Date.now().toString(36),
            name: short || full,
            full: full,
            short: short,
            storyId: modalEl.querySelector('#ph-story').value,
            order: Number.isFinite(orderVal) ? orderVal : ((data.phases || []).length + 1),
            summary: modalEl.querySelector('#ph-summary').value.trim(),
            color: modalEl.querySelector('#ph-color').value || '#9b8a69'
          }));
          UI.closeModal();
          UI.toast(phase ? '阶段已更新' : '已新建阶段');
        });
        modalEl.querySelector('#ph-delete')?.addEventListener('click', async () => {
          const ok = await UI.confirm({ title: '删除阶段', message: '确定删除「' + (item.full || item.name) + '」？', detail: '阶段下的情节点不会被删除，只会变成未归入阶段。', confirmText: '删除阶段', danger: true });
          if (!ok) return;
          WB.Store.deletePhase(item.id);
          UI.closeModal();
          UI.toast('阶段已删除', 'info');
        });
      }
    });
  }

  function configuredAbilityRelationTypes(data) {
    const types = [
      { value: 'counters', label: '克制' },
      { value: 'resists', label: '抗性' },
      { value: 'synergizes', label: '协同' }
    ];
    const seen = new Set(types.map((item) => item.value));
    (data.world || []).forEach((item) => {
      const powerSystem = item && item.powerSystem;
      if (!powerSystem || typeof powerSystem !== 'object') return;
      const configured = [].concat(powerSystem.relationshipTypes || [], powerSystem.relationTypes || []);
      configured.forEach((value) => {
        const type = value && typeof value === 'object'
          ? String(value.value || value.id || value.name || '').trim()
          : String(value || '').trim();
        if (!type || seen.has(type)) return;
        seen.add(type);
        types.push({ value: type, label: value && typeof value === 'object' ? String(value.label || value.name || type) : type });
      });
    });
    return types;
  }

  function abilityPropertyOptions(data, ability) {
    if (!ability) return [];
    const options = [];
    const propertyLabels = { range: '范围', conditions: '条件', source: '力量来源', cost: '代价', limitations: '限制' };
    Object.keys(ability.properties || {}).forEach((key) => {
      options.push({
        ref: { kind: 'property', key: key },
        label: propertyLabels[key] || key
      });
    });
    const systems = new Map((data.world || []).map((item) => [String(item.id), item]));
    (ability.powerSystemIds || []).forEach((systemId) => {
      const system = systems.get(String(systemId));
      const fields = system && system.powerSystem && Array.isArray(system.powerSystem.fields) ? system.powerSystem.fields : [];
      fields.forEach((field) => {
        if (!field || field.id == null) return;
        options.push({
          ref: { kind: 'system', systemId: String(systemId), fieldId: String(field.id) },
          label: (system.title || system.id) + ' · ' + (field.name || field.id)
        });
      });
    });
    (ability.customFields || []).forEach((field) => {
      if (!field || field.id == null) return;
      options.push({
        ref: { kind: 'custom', fieldId: String(field.id) },
        label: '专属属性 · ' + (field.name || field.id)
      });
    });
    return options;
  }

  function abilityRelationEditor(ability, relation) {
    const data = WB.Store.data;
    if (!data || !ability) return;
    const source = relation && relation.fromType === 'ability'
      ? findEntity(data, 'ability', relation.fromId)
      : ability;
    if (!source) return;
    const typeOptions = configuredAbilityRelationTypes(data);
    const isConfiguredType = typeOptions.some((item) => item.value === (relation && relation.type));
    const initialType = relation && relation.type && isConfiguredType ? relation.type : '__custom';
    const targetAbilities = (data.abilities || []).filter((item) => item &&
      (String(item.id) !== String(source.id) || String(relation && relation.toId || '') === String(item.id)));
    const targetId = relation && relation.toType === 'ability' ? String(relation.toId) : '';
    const ownerById = new Map((data.characters || []).map((character) => [String(character.id), character]));
    const targetOptions = targetAbilities.map((item) => {
      const owner = ownerById.get(String(item.characterId));
      return '<option value="' + esc(item.id) + '"' + (String(item.id) === targetId ? ' selected' : '') + '>' +
        esc((item.name || '未命名能力') + (owner ? ' · ' + owner.name : '')) + '</option>';
    }).join('');
    const typeSelectOptions = typeOptions.map((item) => '<option value="' + esc(item.value) + '"' + (initialType === item.value ? ' selected' : '') + '>' + esc(item.label) + '</option>').join('');
    const customTypeValue = relation && !isConfiguredType ? relation.type || '' : '';
    const existingProperty = relation && relation.toProperty ? JSON.stringify(relation.toProperty) : '';
    const statusOptions = STATUS_OPTIONS.map((item) => '<option value="' + item[0] + '"' + ((relation && relation.status || 'pending') === item[0] ? ' selected' : '') + '>' + item[1] + '</option>').join('');
    const body =
      '<div class="wb-form-grid">' +
        '<div class="fld"><label>起点能力</label><input type="text" value="' + esc(source.name || source.id) + '" disabled></div>' +
        '<div class="fld"><label for="war-target">目标能力</label><select id="war-target"><option value="">选择目标能力</option>' + targetOptions + '</select></div>' +
        '<div class="fld"><label for="war-type">关系类型</label><select id="war-type">' + typeSelectOptions + '<option value="__custom"' + (initialType === '__custom' ? ' selected' : '') + '>自定义</option></select></div>' +
        '<div class="fld" id="war-custom-type-wrap"' + (initialType === '__custom' ? '' : ' hidden') + '><label for="war-custom-type">自定义类型</label><input id="war-custom-type" value="' + esc(customTypeValue) + '" placeholder="输入关系类型"></div>' +
        '<div class="fld span-2"><label for="war-property">目标属性（可选）</label><select id="war-property"><option value="">整项能力</option></select><small>可选择目标能力当前关联的体系字段、能力属性或专属属性。</small></div>' +
        '<div class="fld span-2"><label for="war-conditions">成立条件（可选）</label><textarea id="war-conditions" rows="2" placeholder="例如：仅在近距离或特定环境下成立">' + esc(relation && relation.conditions || '') + '</textarea></div>' +
        '<div class="fld span-2"><label for="war-note">说明 / 依据（可选）</label><textarea id="war-note" rows="3" placeholder="记录关系成立的依据及影响">' + esc(relation && relation.note || '') + '</textarea></div>' +
        '<div class="fld"><label for="war-status">确认状态</label><select id="war-status">' + statusOptions + '</select></div>' +
      '</div>';
    UI.modal({
      title: relation ? '编辑能力关系' : '建立能力关系',
      subtitle: '方向由起点能力指向目标能力；可选目标属性，也可让多条关系并存。',
      size: 'md',
      body: body,
      footer: '<button type="button" class="btn btn-ghost" data-modal-close>取消</button><button type="button" class="btn btn-primary" id="war-save">保存关系</button>',
      onMount: function (modalEl) {
        const targetEl = modalEl.querySelector('#war-target');
        const propertyEl = modalEl.querySelector('#war-property');
        const typeEl = modalEl.querySelector('#war-type');
        const customWrap = modalEl.querySelector('#war-custom-type-wrap');
        const selectedProperty = existingProperty;
        const fillProperties = () => {
          const target = findEntity(data, 'ability', targetEl.value);
          const preserveProperty = String(targetEl.value) === String(targetId) ? selectedProperty : '';
          const options = abilityPropertyOptions(data, target);
          propertyEl.innerHTML = '<option value="">整项能力</option>' + options.map((item) => {
            const value = JSON.stringify(item.ref);
            return '<option value="' + esc(value) + '"' + (value === preserveProperty ? ' selected' : '') + '>' + esc(item.label) + '</option>';
          }).join('');
          if (preserveProperty && !Array.from(propertyEl.options).some((item) => item.value === preserveProperty)) {
            propertyEl.insertAdjacentHTML('beforeend', '<option value="' + esc(preserveProperty) + '" selected>原属性引用（当前未找到）</option>');
          }
        };
        const syncType = () => {
          const custom = typeEl.value === '__custom';
          customWrap.hidden = !custom;
          customWrap.style.display = custom ? '' : 'none';
        };
        targetEl.addEventListener('change', fillProperties);
        typeEl.addEventListener('change', syncType);
        fillProperties();
        syncType();
        modalEl.querySelector('#war-save')?.addEventListener('click', () => {
          const target = findEntity(data, 'ability', targetEl.value);
          const type = typeEl.value === '__custom' ? modalEl.querySelector('#war-custom-type').value.trim() : typeEl.value;
          if (!target || !type) { UI.toast('请选择目标能力并填写关系类型', 'err'); return; }
          if (String(source.id) === String(target.id)) { UI.toast('能力关系需要指向另一项能力', 'err'); return; }
          const record = Object.assign({}, relation || {}, {
            id: relation && relation.id || U.uid('rel'),
            fromType: 'ability',
            fromId: String(source.id),
            type: type,
            toType: 'ability',
            toId: String(target.id),
            conditions: modalEl.querySelector('#war-conditions').value.trim(),
            note: modalEl.querySelector('#war-note').value.trim(),
            status: modalEl.querySelector('#war-status').value,
            updatedAt: new Date().toISOString()
          });
          if (propertyEl.value) {
            try { record.toProperty = JSON.parse(propertyEl.value); }
            catch (err) { UI.toast('目标属性引用无效', 'err'); return; }
          } else delete record.toProperty;
          WB.Store.upsertRelationship(record);
          UI.closeModal();
          UI.toast(relation ? '能力关系已更新' : '已建立能力关系');
        });
      }
    });
  }


  const STATE_RELATION_PREFIX = '@relationship|';
  const STATE_CATEGORY_OPTIONS = [
    { id: 'health', label: '健康 / 伤病', dimension: '健康' },
    { id: 'ability', label: '能力', dimension: '能力' },
    { id: 'item', label: '物品', dimension: '物品' },
    { id: 'relationship', label: '人物关系', dimension: '' },
    { id: 'goal', label: '目标与动机', dimension: '目标' },
    { id: 'knowledge', label: '所知与认知', dimension: '所知' },
    { id: 'position', label: '立场与身份', dimension: '立场' },
    { id: 'custom', label: '自定义', dimension: '' }
  ];
  const STATE_TEMPLATES = {
    health: [
      ['sick', '生病 / 受伤', '健康 / 未受伤', '患病 / 受伤（补充具体情况）'],
      ['recovered', '痊愈 / 好转', '患病 / 受伤', '痊愈 / 好转（补充恢复情况）'],
      ['worsened', '健康恶化', '原有身体状态', '身体状态恶化（补充具体情况）']
    ],
    ability: [
      ['gained', '获得能力', '尚未掌握', '获得能力（补充能力名称）'],
      ['improved', '能力提升', '原有水平', '能力提升（补充具体变化）'],
      ['limited', '能力受限', '正常使用', '能力受限（补充限制）'],
      ['lost', '失去能力', '拥有该能力', '失去 / 无法使用该能力']
    ],
    item: [
      ['acquired', '获得物品', '未持有', '获得物品（补充物品名称）'],
      ['lost', '失去物品', '持有该物品', '失去物品（补充物品名称）']
    ],
    relationship: [
      ['established', '建立关系', '尚无明确关系', '建立关系（补充关系走向）'],
      ['improved', '关系升温 / 信任加深', '原有关系状态', '关系升温 / 信任加深'],
      ['worsened', '关系恶化 / 信任下降', '原有关系状态', '关系恶化 / 信任下降'],
      ['repaired', '关系缓和 / 修复', '关系紧张 / 破裂', '关系缓和 / 开始修复'],
      ['broken', '关系破裂 / 断绝', '原有关系状态', '关系破裂 / 断绝往来']
    ],
    goal: [
      ['formed', '目标确立', '目标未明', '目标确立（补充目标）'],
      ['changed', '目标改变', '原有目标', '目标改变（补充新目标）'],
      ['strengthened', '动机增强', '原有动机', '动机增强（补充原因）'],
      ['weakened', '动机动摇', '原有动机', '动机动摇（补充原因）']
    ],
    knowledge: [
      ['learned', '获得信息 / 真相', '尚未知晓', '得知信息（补充内容）'],
      ['misunderstood', '产生误解', '原有认知', '形成误解（补充内容）'],
      ['corrected', '误解解除', '持有误解', '认清事实（补充内容）']
    ],
    position: [
      ['shifted', '立场转变', '原有立场', '立场转变（补充新立场）'],
      ['identity', '身份变化', '原有身份', '身份变化（补充新身份）']
    ]
  };

  function parseCharacterRelationState(dimension) {
    const raw = String(dimension || '');
    if (raw.indexOf(STATE_RELATION_PREFIX) !== 0) return null;
    const values = raw.slice(STATE_RELATION_PREFIX.length).split('|');
    try {
      return {
        characterId: decodeURIComponent(values.shift() || ''),
        relationKind: decodeURIComponent(values.join('|') || '')
      };
    } catch (err) {
      return null;
    }
  }

  function characterStateRelationTarget(state) {
    const parsed = state && parseCharacterRelationState(state.dimension);
    return parsed ? parsed.characterId : '';
  }

  function characterStateDimensionLabel(data, state, viewerId) {
    const parsed = state && parseCharacterRelationState(state.dimension);
    if (!parsed) return state && state.dimension || '状态变化';
    const otherId = String(viewerId || '') === String(parsed.characterId)
      ? state.characterId
      : parsed.characterId;
    const other = (data && data.characters || []).find((item) => String(item.id) === String(otherId));
    const otherName = other ? other.name : '人物已移除';
    return '与' + otherName + '的关系' + (parsed.relationKind ? ' · ' + parsed.relationKind : '');
  }

  WB.characterStateRelationTarget = characterStateRelationTarget;
  WB.characterStateDimensionLabel = characterStateDimensionLabel;

  function stateCategoryFromDimension(dimension) {
    const raw = String(dimension || '').trim();
    if (parseCharacterRelationState(raw)) return 'relationship';
    const options = STATE_CATEGORY_OPTIONS.filter((option) => option.dimension);
    for (const option of options) {
      if (raw === option.dimension || raw.indexOf(option.dimension + '：') === 0) return option.id;
    }
    return raw ? 'custom' : '';
  }

  function stateDetailFromDimension(dimension, category) {
    const raw = String(dimension || '').trim();
    if (category === 'relationship') {
      const parsed = parseCharacterRelationState(raw);
      return parsed ? parsed.relationKind : '';
    }
    const option = STATE_CATEGORY_OPTIONS.find((x) => x.id === category);
    if (!option || !option.dimension) return raw;
    if (raw === option.dimension) return '';
    const prefix = option.dimension + '：';
    return raw.indexOf(prefix) === 0 ? raw.slice(prefix.length) : raw;
  }

  function stateEditor(characterId, state, initialCategory) {
    const d = WB.Store.data;
    const item = state || {};
    const stateOptions = initialCategory && typeof initialCategory === 'object' ? initialCategory : {};
    const relationState = parseCharacterRelationState(item.dimension);
    const ownerId = String(characterId || item.characterId || '');
    const selectedCategory = stateOptions.category || (typeof initialCategory === 'string' ? initialCategory : stateCategoryFromDimension(item.dimension));
    const selectedAbilityId = String(stateOptions.abilityId || item.abilityId || '');
    const chars = (ownerId ? '' : '<option value="" selected>选择人物</option>') + (d.characters || []).map((c) =>
      '<option value="' + esc(c.id) + '"' + (ownerId === String(c.id) ? ' selected' : '') + '>' + esc(c.name) + '</option>'
    ).join('');
    const relationChars = (d.characters || []).filter((c) => String(c.id) !== ownerId).map((c) =>
      '<option value="' + esc(c.id) + '"' + (relationState && relationState.characterId === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>'
    ).join('');
    const abilityOptions = (selectedOwnerId, selectedId) => {
      const abilities = (d.abilities || []).filter((ability) => ability && String(ability.characterId) === String(selectedOwnerId));
      const options = abilities.map((ability) => '<option value="' + esc(ability.id) + '"' + (String(ability.id) === String(selectedId) ? ' selected' : '') + '>' + esc(ability.name || ability.id) + '</option>').join('');
      const selectedExists = abilities.some((ability) => String(ability.id) === String(selectedId));
      return '<option value="">不关联具体能力</option>' + options + (selectedId && !selectedExists ? '<option value="' + esc(selectedId) + '" selected>原关联能力未找到</option>' : '');
    };
    const events = (d.events || []).map((e) =>
      '<option value="' + esc(e.id) + '"' + (String(item.eventId || '') === String(e.id) ? ' selected' : '') + '>' + esc((e.code || e.id) + ' · ' + e.title) + '</option>'
    ).join('');
    const categoryOptions = '<option value="">选择变化类别</option>' + STATE_CATEGORY_OPTIONS.map((option) =>
      '<option value="' + option.id + '"' + (selectedCategory === option.id ? ' selected' : '') + '>' + option.label + '</option>'
    ).join('');
    const body =
      '<div class="wb-form-grid">' +
        '<div class="fld"><label for="cs-character">主要人物</label><select id="cs-character">' + chars + '</select></div>' +
        '<div class="fld"><label for="cs-chapter">发生章节</label><select id="cs-chapter">' + chapterOptions(d, item.chapterNo) + '</select></div>' +
        '<div class="fld span-2"><label for="cs-event">对应情节点</label><select id="cs-event"><option value="">尚未关联情节点</option>' + events + '</select><small>优先关联触发这次变化的情节点；暂时未定时可先留空。</small></div>' +
        '<div class="fld"><label for="cs-kind">变化类别</label><select id="cs-kind">' + categoryOptions + '</select></div>' +
        '<div class="fld"><label id="cs-detail-label" for="cs-detail">具体对象 / 项目</label><input id="cs-detail" value="' + esc(stateDetailFromDimension(item.dimension, selectedCategory)) + '" placeholder="例如：具体疾病、能力或物品"></div>' +
        '<div class="fld span-2" id="cs-ability-wrap"' + (selectedCategory === 'ability' ? '' : ' hidden') + '><label for="cs-ability">关联结构化能力（可选）</label><select id="cs-ability">' + abilityOptions(ownerId, selectedAbilityId) + '</select><small>不选择时仍按原有通用能力变化记录保存；旧历史不会自动匹配能力。</small></div>' +
        '<div class="fld span-2" id="cs-relation-wrap"' + (selectedCategory === 'relationship' ? '' : ' hidden') + '><label for="cs-related-character">关系对象</label><select id="cs-related-character"><option value="">选择另一位人物</option>' + relationChars + '</select><small>这条关系变化会显示在双方的人物轨迹中；不会自动建立或推断其他关系。</small></div>' +
        '<div class="fld span-2"><label for="cs-template">快速变化模板（可选）</label><select id="cs-template"><option value="">选择模板，或直接填写前后变化</option></select></div>' +
        '<div class="fld"><label for="cs-before">变化前</label><textarea id="cs-before" rows="2">' + esc(item.before || '') + '</textarea></div>' +
        '<div class="fld"><label for="cs-after">变化后</label><textarea id="cs-after" rows="2">' + esc(item.after || '') + '</textarea></div>' +
        '<div class="fld"><label for="cs-status">确认状态</label><select id="cs-status">' + STATUS_OPTIONS.map((x) => '<option value="' + x[0] + '"' + ((item.status || 'pending') === x[0] ? ' selected' : '') + '>' + x[1] + '</option>').join('') + '</select></div>' +
        '<div class="fld"><label class="wb-check-label"><input id="cs-secret" type="checkbox"' + (item.secret ? ' checked' : '') + '> 作者隐藏变化</label></div>' +
        '<div class="fld span-2"><label for="cs-note">说明 / 事件影响</label><textarea id="cs-note" rows="2">' + esc(item.note || '') + '</textarea></div>' +
      '</div>';
    UI.modal({
      title: state ? '编辑人物变化轨迹' : '记录人物变化轨迹',
      subtitle: '选择变化类别，填写变化前后，并尽量关联它发生的情节点。',
      size: 'md',
      body: body,
      footer: '<button type="button" class="btn btn-ghost" data-modal-close>取消</button><button type="button" class="btn btn-primary" id="cs-save">保存变化</button>',
      onMount: function (modalEl) {
        const kindEl = modalEl.querySelector('#cs-kind');
        const detailEl = modalEl.querySelector('#cs-detail');
        const detailLabel = modalEl.querySelector('#cs-detail-label');
        const templateEl = modalEl.querySelector('#cs-template');
        const beforeEl = modalEl.querySelector('#cs-before');
        const afterEl = modalEl.querySelector('#cs-after');
        const relationWrap = modalEl.querySelector('#cs-relation-wrap');
        const abilityWrap = modalEl.querySelector('#cs-ability-wrap');
        const abilitySelect = modalEl.querySelector('#cs-ability');
        const ownerSelect = modalEl.querySelector('#cs-character');
        const relationSelect = modalEl.querySelector('#cs-related-character');

        function syncRelatedCharacters() {
          const selected = relationSelect.value;
          const options = (d.characters || []).filter((c) => String(c.id) !== String(ownerSelect.value)).map((c) =>
            '<option value="' + esc(c.id) + '"' + (String(c.id) === selected ? ' selected' : '') + '>' + esc(c.name) + '</option>'
          ).join('');
          relationSelect.innerHTML = '<option value="">选择另一位人物</option>' + options;
        }

        function syncAbilities() {
          const current = abilitySelect.value;
          const selectedAbility = (d.abilities || []).find((ability) => String(ability.id) === String(current));
          const selected = selectedAbility && String(selectedAbility.characterId) === String(ownerSelect.value) ? current : '';
          abilitySelect.innerHTML = abilityOptions(ownerSelect.value, selected);
        }

        function syncCategory() {
          const kind = kindEl.value;
          const option = STATE_CATEGORY_OPTIONS.find((x) => x.id === kind);
          relationWrap.hidden = kind !== 'relationship';
          relationWrap.style.display = kind === 'relationship' ? '' : 'none';
          abilityWrap.hidden = kind !== 'ability';
          abilityWrap.style.display = kind === 'ability' ? '' : 'none';
          detailLabel.textContent = kind === 'relationship' ? '关系类型 / 变化主题' : '具体对象 / 项目';
          detailEl.placeholder = kind === 'relationship'
            ? '信任、对立、结盟、师承……'
            : kind === 'health' ? '疾病、伤势或健康状态'
              : kind === 'ability' ? '能力名称或具体变化'
                : kind === 'item' ? '物品名称'
                  : kind === 'goal' ? '目标或动机'
                    : kind === 'knowledge' ? '信息、真相或误解'
                      : kind === 'position' ? '立场或身份'
                        : '填写具体变化对象';
          const templates = STATE_TEMPLATES[kind] || [];
          templateEl.innerHTML = '<option value="">选择模板，或直接填写前后变化</option>' + templates.map((row) =>
            '<option value="' + row[0] + '">' + row[1] + '</option>'
          ).join('');
          if (!option) detailEl.setAttribute('aria-label', '具体对象或变化维度');
          syncAbilities();
        }

        kindEl.addEventListener('change', syncCategory);
        ownerSelect.addEventListener('change', () => { syncRelatedCharacters(); syncAbilities(); });
        abilitySelect.addEventListener('change', () => {
          const ability = (d.abilities || []).find((item) => String(item.id) === String(abilitySelect.value));
          if (ability && !detailEl.value.trim()) detailEl.value = ability.name || '';
        });
        syncRelatedCharacters();
        syncCategory();
        templateEl.addEventListener('change', () => {
          const template = (STATE_TEMPLATES[kindEl.value] || []).find((row) => row[0] === templateEl.value);
          if (!template) return;
          if (!beforeEl.value.trim()) beforeEl.value = template[2];
          if (!afterEl.value.trim()) afterEl.value = template[3];
        });

        const save = modalEl.querySelector('#cs-save');
        if (!save) return;
        save.addEventListener('click', () => {
          const character = modalEl.querySelector('#cs-character').value;
          const kind = kindEl.value;
          const detail = detailEl.value.trim();
          const before = beforeEl.value.trim();
          const after = afterEl.value.trim();
          const selectedAbilityId = kind === 'ability' ? abilitySelect.value : '';
          const linkedAbility = selectedAbilityId ? (d.abilities || []).find((ability) =>
            String(ability.id) === String(selectedAbilityId) && String(ability.characterId) === String(character)
          ) : null;
          if (!character || !kind || (!before && !after)) {
            UI.toast('请选择变化类别，并填写变化前或变化后', 'err');
            return;
          }
          if (selectedAbilityId && !linkedAbility) {
            UI.toast('关联能力必须属于所选人物', 'err');
            return;
          }
          let dimension = '';
          if (kind === 'relationship') {
            const relatedCharacter = modalEl.querySelector('#cs-related-character').value;
            if (!relatedCharacter || relatedCharacter === character) {
              UI.toast('关系变化需要选择另一位人物', 'err');
              return;
            }
            dimension = STATE_RELATION_PREFIX + encodeURIComponent(relatedCharacter) + '|' + encodeURIComponent(detail || '关系');
          } else {
            const category = STATE_CATEGORY_OPTIONS.find((x) => x.id === kind);
            dimension = kind === 'custom'
              ? detail
              : (category.dimension + (detail ? '：' + detail : (linkedAbility ? '：' + (linkedAbility.name || '') : '')));
          }
          if (!dimension) {
            UI.toast('请填写具体变化对象或维度', 'err');
            return;
          }
          const nextState = Object.assign({}, item, {
            id: item.id || 'state-' + Date.now().toString(36),
            characterId: character,
            chapterNo: modalEl.querySelector('#cs-chapter').value,
            eventId: modalEl.querySelector('#cs-event').value,
            dimension: dimension,
            before: before,
            after: after,
            status: modalEl.querySelector('#cs-status').value,
            secret: modalEl.querySelector('#cs-secret').checked,
            note: modalEl.querySelector('#cs-note').value.trim()
          });
          if (linkedAbility) {
            nextState.abilityId = String(linkedAbility.id);
            nextState.abilityName = linkedAbility.name || '';
          } else {
            delete nextState.abilityId;
            delete nextState.abilityName;
          }
          WB.Store.upsertCharacterState(nextState);
          UI.closeModal();
          UI.toast(state ? '人物变化已更新' : '已记录人物变化轨迹');
        });
      }
    });
  }


  function hookEditor(hook) {
    const item = hook || {};
    const d = WB.Store.data;
    const threadOptions = (d.threads || []).map((t) => '<option value="' + esc(t.id) + '"' + ((item.threadIds || []).includes(t.id) ? ' selected' : '') + '>' + esc(t.name) + '</option>').join('');
    const body =
      '<div class="wb-form-grid">' +
        '<div class="fld span-2"><label for="hk-title">钩子 / 悬念标题</label><input id="hk-title" value="' + esc(item.title || '') + '" placeholder="用一句话标记读者会追问什么"></div>' +
        WB.NarrativeClassification.fields('clue', d, item, 'hk') +
        '<div class="fld"><label for="hk-kind">类型</label><select id="hk-kind">' +
          [['cliffhanger','章末悬念'],['mystery','待解谜团'],['promise','故事承诺'],['question','读者疑问']].map((x) => '<option value="' + x[0] + '"' + ((item.kind || 'cliffhanger') === x[0] ? ' selected' : '') + '>' + x[1] + '</option>').join('') +
        '</select></div>' +
        '<div class="fld"><label for="hk-status">推进状态</label><select id="hk-status">' +
          [['open','尚未回应'],['planned','已规划回应'],['resolved','已回应 / 回收'],['deferred','有意延后']].map((x) => '<option value="' + x[0] + '"' + ((item.status || 'open') === x[0] ? ' selected' : '') + '>' + x[1] + '</option>').join('') +
        '</select></div>' +
        '<div class="fld"><label for="hk-created">提出章节</label><select id="hk-created">' + chapterOptions(d, item.chapterNo) + '</select></div>' +
        '<div class="fld"><label for="hk-payoff">计划回应章节</label><select id="hk-payoff">' + chapterOptions(d, item.payoffChapterNo) + '</select></div>' +
        '<div class="fld span-2"><label for="hk-question">读者会追问什么？</label><textarea id="hk-question" rows="3" placeholder="记录悬念本身，不必提前写出完整答案">' + esc(item.question || '') + '</textarea></div>' +
        '<div class="fld span-2"><label for="hk-note">作者备注</label><textarea id="hk-note" rows="2">' + esc(item.note || '') + '</textarea></div>' +
        '<div class="fld span-2"><label for="hk-threads">关联故事线</label><select id="hk-threads" multiple size="4">' + threadOptions + '</select><small>可多选；以后也能从线索网络中直接建立与情节点的关系。</small></div>' +
      '</div>';
    UI.modal({
      title: hook ? '编辑钩子 / 悬念' : '新增钩子 / 悬念',
      subtitle: '钩子管理读者期待，不等同于伏笔；二者可以互相关联，但不必然相同。',
      size: 'md',
      body: body,
      footer: '<button type="button" class="btn btn-ghost" data-modal-close>取消</button><button type="button" class="btn btn-primary" id="hk-save">保存钩子</button>',
      onMount: function (modalEl) {
        WB.NarrativeClassification.bind(modalEl, 'clue', d, 'hk');
        const save = modalEl.querySelector('#hk-save');
        if (!save) return;
        save.addEventListener('click', () => {
          const title = modalEl.querySelector('#hk-title').value.trim();
          if (!title) { UI.toast('请填写钩子标题', 'err'); return; }
          WB.Store.upsertHook(Object.assign({
            id: item.id || 'hook-' + Date.now().toString(36),
            title: title,
            kind: modalEl.querySelector('#hk-kind').value,
            status: modalEl.querySelector('#hk-status').value,
            chapterNo: modalEl.querySelector('#hk-created').value,
            payoffChapterNo: modalEl.querySelector('#hk-payoff').value,
            question: modalEl.querySelector('#hk-question').value.trim(),
            note: modalEl.querySelector('#hk-note').value.trim(),
            threadIds: Array.from(modalEl.querySelector('#hk-threads').selectedOptions).map((x) => x.value)
          }, WB.NarrativeClassification.read(modalEl, 'hk')));
          UI.closeModal();
          UI.toast(hook ? '钩子已更新' : '已新增钩子');
        });
      }
    });
  }

  function allExplicitRelations(data) {
    return Array.isArray(data.relationships) ? data.relationships : [];
  }

  function bindRelationActions(rootEl, ctx) {
    rootEl.addEventListener('click', async (e) => {
      const edit = e.target.closest('[data-rel-edit]');
      if (edit) {
        const relation = allExplicitRelations(ctx.data).find((x) => x.id === edit.dataset.relEdit);
        if (relation) relationEditor(edit.dataset.relDomain || 'all', relation, {});
        return;
      }
      const del = e.target.closest('[data-rel-delete]');
      if (del) {
        const relation = allExplicitRelations(ctx.data).find((x) => x.id === del.dataset.relDelete);
        if (!relation) return;
        const ok = await UI.confirm({ title: '移除关系', message: '确定移除这条关系？', detail: '只移除关系，不会删除两端对象。', confirmText: '移除关系', danger: true });
        if (ok) { WB.Store.deleteRelationship(relation.id); UI.toast('关系已移除', 'info'); }
      }
    });
  }

  function storySubnav(active) {
    const links = [
      ['story', '#/story', '故事'],
      ['threads', '#/threads', '故事线管理'],
      ['events', '#/events', '情节点库']
    ];
    return '<nav class="wb-subnav" aria-label="故事视图">' +
      links.map((x) => '<a class="wb-subnav-link' + (x[0] === active ? ' is-active' : '') + '" href="' + x[1] + '">' + x[2] + '</a>').join('') +
      '<details class="wb-subnav-more"><summary>更多分析</summary><div class="wb-subnav-pop">' +
        [['graph','因果图','#/graph'],['timeline','时间线','#/timeline'],['chapters','章节进度','#/chapters'],['purposes','目的与动机','#/purposes'],['participants','参与者','#/participants'],['observers','暗中观察','#/observers'],['effects','影响','#/effects'],['consequences','后果与后续','#/consequences']].map((x) => '<a class="' + (x[0] === active ? 'is-active' : '') + '" href="' + x[2] + '">' + x[1] + '</a>').join('') +
      '</div></details>' +
    '</nav>';
  }

  function personSubnav(active) {
    return '<nav class="wb-subnav" aria-label="人物视图">' +
      '<a class="wb-subnav-link' + (active === 'characters' ? ' is-active' : '') + '" href="#/characters">人物库</a>' +
      '<a class="wb-subnav-link' + (active === 'people' ? ' is-active' : '') + '" href="#/people">人物看板</a>' +
    '</nav>';
  }

  function worldSubnav(active) {
    return '<nav class="wb-subnav" aria-label="世界视图">' +
      '<a class="wb-subnav-link' + (active === 'worldmap' ? ' is-active' : '') + '" href="#/worldmap">设定总览</a>' +
      '<a class="wb-subnav-link' + (active === 'world' ? ' is-active' : '') + '" href="#/world">世界观条目</a>' +
      '<a class="wb-subnav-link' + (active === 'settings' ? ' is-active' : '') + '" href="#/settings">设定规则</a>' +
      '<a class="wb-subnav-link' + (active === 'worldrelations' ? ' is-active' : '') + '" href="#/worldrelations">关联网络</a>' +
    '</nav>';
  }

  function cluesSubnav(active) {
    return '<nav class="wb-subnav" aria-label="线索视图">' +
      '<a class="wb-subnav-link' + (active === 'clues' ? ' is-active' : '') + '" href="#/clues">线索网络</a>' +
      '<a class="wb-subnav-link' + (active === 'foreshadows' ? ' is-active' : '') + '" href="#/foreshadows">伏笔</a>' +
      '<a class="wb-subnav-link' + (active === 'revelations' ? ' is-active' : '') + '" href="#/revelations">信息揭露</a>' +
      '<a class="wb-subnav-link' + (active === 'questions' ? ' is-active' : '') + '" href="#/questions">待定问题</a>' +
      '<a class="wb-subnav-link' + (active === 'continuity' ? ' is-active' : '') + '" href="#/continuity">检查台</a>' +
    '</nav>';
  }

  function eventEdges(data) {
    const edges = [];
    (data.events || []).forEach((event) => (event.links || []).forEach((link) => {
      if (!findEntity(data, 'event', link.to)) return;
      edges.push({ fromId: event.id, toId: link.to, type: link.type, label: link.label || '', note: '', source: 'legacy' });
    }));
    (data.relationships || []).forEach((relation) => {
      if (relation.fromType !== 'event' || relation.toType !== 'event') return;
      if (!findEntity(data, 'event', relation.fromId) || !findEntity(data, 'event', relation.toId)) return;
      edges.push({ fromId: relation.fromId, toId: relation.toId, type: relation.type, label: relation.note || '', note: relation.note || '', source: 'relation' });
    });
    const unique = new Map();
    edges.forEach((edge) => {
      const canonical = { cause: 'causes', enable: 'enables' }[edge.type] || edge.type;
      const key = [edge.fromId, edge.toId, canonical].join('|');
      if (!unique.has(key) || edge.source === 'relation') unique.set(key, edge);
    });
    return Array.from(unique.values());
  }

  function eventNode(data, event, thread, opts) {
    const o = opts || {};
    const outgoing = eventEdges(data).filter((edge) => edge.fromId === event.id).map((edge) => {
      const target = findEntity(data, 'event', edge.toId);
      return target ? '<a class="wb-node-edge" href="#/event/' + esc(target.id) + '" title="' + esc(edge.label || '') + '"><span>' + esc(relationLabel(edge.type)) + '</span><strong>' + esc(target.code) + '</strong></a>' : '';
    }).join('');
    const lineChips = (event.threads || []).map((id) => {
      const t = findEntity(data, 'thread', id);
      return t ? '<span class="wb-line-chip" style="--line-color:' + esc(t.color || '#9b8a69') + '">' + esc(t.name) + '</span>' : '';
    }).join('');
    const clueRefs = [];
    const addClueRef = (type, item, role) => {
      if (!item || clueRefs.some((row) => row.type === type && String(row.item.id) === String(item.id))) return;
      clueRefs.push({ type: type, item: item, role: role || '' });
    };
    (event.foreshadows || []).forEach((id) => addClueRef('foreshadow', findEntity(data, 'foreshadow', id)));
    (event.revelations || []).forEach((id) => addClueRef('revelation', findEntity(data, 'revelation', id)));
    (data.foreshadows || []).filter((item) => (item.eventIds || []).some((id) => String(id) === String(event.id))).forEach((item) => addClueRef('foreshadow', item));
    (data.revelations || []).filter((item) => (item.eventIds || []).some((id) => String(id) === String(event.id))).forEach((item) => addClueRef('revelation', item));
    (data.openQuestions || []).filter((item) => (item.eventIds || []).some((id) => String(id) === String(event.id))).forEach((item) => addClueRef('question', item));
    allExplicitRelations(data).forEach((relation) => {
      if (String(relation.toId) === String(event.id) && relation.toType === 'event' && ['planted-at', 'echoed-at', 'revealed-at', 'paid-off-at'].includes(relation.type)) {
        addClueRef(relation.fromType, findEntity(data, relation.fromType, relation.fromId), relationLabel(relation.type));
      }
      if (relation.fromType === 'event' && String(relation.fromId) === String(event.id) && relation.type === 'answers') {
        addClueRef(relation.toType, findEntity(data, relation.toType, relation.toId), relationLabel(relation.type));
      }
    });
    const clueChips = clueRefs.slice(0, 4).map((row) => {
      const typeLabel = (ENTITY_TYPES.find((item) => item.id === row.type) || {}).label || row.type;
      return '<a class="wb-plot-clue" href="#/clues?focus=' + encodeURIComponent(row.item.id) + '" title="' + esc(typeLabel + ' · ' + row.item.title) + '"><span>' + esc(typeLabel) + '</span><strong>' + esc(U.truncate(row.item.title || row.item.id, 22)) + '</strong>' + (row.role ? '<small>' + esc(row.role) + '</small>' : '') + '</a>';
    }).join('') + (clueRefs.length > 4 ? '<a class="wb-plot-clue-more" href="#/clues">+' + (clueRefs.length - 4) + ' 条</a>' : '');
    const participants = (event.participants || []).slice(0, 3).map((p) => {
      const c = findEntity(data, 'character', p.characterId);
      return c ? '<a class="wb-person-chip' + (p.secret ? ' is-secret' : '') + '" href="#/characters/' + esc(c.id) + '" title="' + esc((p.role || '参与') + (p.secret ? ' · 作者隐藏' : '')) + '">' + esc(c.name) + '</a>' : '';
    }).join('');
    const timeLabel = UI.eventTimeLabel(event);
    const badges = UI.eventBadges(event);
    const offscreen = UI.isOffscreen(event);
    let moveButtons = '';
    if (o.threadId) {
      moveButtons = '<div class="wb-plot-actions"><button type="button" class="icon-btn order-btn" data-node-move="up" data-thread-id="' + esc(o.threadId) + '" data-event-id="' + esc(event.id) + '" title="在本故事线上移" aria-label="在本故事线上移"' + (o.threadIndex === 0 ? ' disabled' : '') + '>' + '↑</button><button type="button" class="icon-btn order-btn" data-node-move="down" data-thread-id="' + esc(o.threadId) + '" data-event-id="' + esc(event.id) + '" title="在本故事线下移" aria-label="在本故事线下移"' + (o.threadIndex === o.threadLen - 1 ? ' disabled' : '') + '>' + '↓</button></div>';
    } else if (o.phaseId) {
      moveButtons = '<div class="wb-plot-actions"><button type="button" class="icon-btn order-btn" data-phase-node-move="up" data-phase-id="' + esc(o.phaseId) + '" data-event-id="' + esc(event.id) + '" title="在本阶段内上移" aria-label="在本阶段内上移"' + (o.moveIndex === 0 ? ' disabled' : '') + '>' + '↑</button><button type="button" class="icon-btn order-btn" data-phase-node-move="down" data-phase-id="' + esc(o.phaseId) + '" data-event-id="' + esc(event.id) + '" title="在本阶段内下移" aria-label="在本阶段内下移"' + (o.moveIndex === o.moveLen - 1 ? ' disabled' : '') + '>' + '↓</button></div>';
    }
    return '<article class="wb-plot-card' + (offscreen ? ' is-offscreen' : '') + (event.nodeLevel === 'scene' ? ' is-scene' : '') + '" style="--line-color:' + esc(thread && thread.color || '#9b8a69') + '">' +
      '<a class="wb-plot-main" href="#/event/' + esc(event.id) + '">' +
        '<div class="wb-plot-top"><span class="mono">' + esc(event.code || event.id) + ' · ' + esc(event.nodeLevel === 'scene' ? '场景' : '情节点') + '</span><span class="wb-status wb-status-' + esc(event.status || 'draft') + '">' + esc(statusLabel(event.status)) + '</span></div>' +
        '<h4>' + esc(event.title) + '</h4>' +
        '<p>' + esc(U.truncate(event.summary || '', 105)) + '</p>' +
        '<div class="wb-plot-meta">' + (event.chapterNo ? '<span>第' + esc(event.chapterNo) + '章</span>' : '<span>章节未定</span>') + (timeLabel ? '<span>' + esc(timeLabel) + '</span>' : '') + (event.location ? '<span>' + esc(U.truncate(event.location, 16)) + '</span>' : '') + '</div>' +
        (badges ? '<div class="wb-chip-row">' + badges + '</div>' : '') +
      '</a>' +
      (lineChips ? '<div class="wb-plot-lines">' + lineChips + '</div>' : '') +
      (clueChips ? '<div class="wb-plot-clues"><span class="wb-mini-label">线索链</span><div>' + clueChips + '</div></div>' : '') +
      (participants ? '<div class="wb-plot-people">' + participants + '</div>' : '') +
      (outgoing ? '<div class="wb-plot-edges"><span class="wb-mini-label">后续关系</span>' + outgoing + '</div>' : '') +
      moveButtons +
    '</article>';
  }

  Views.story = function (ctx) {
    const d = ctx.data;
    const ui = ctx.ui.story || (ctx.ui.story = { mode: 'library', q: '', phase: '' });
    if (!ui.collapsedLanes) ui.collapsedLanes = {};
    if (!ui.collapsedStories) ui.collapsedStories = {};
    if (!ui.collapsedStages) ui.collapsedStages = {};
    const threads = d.threads || [];
    const phases = (d.phases || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0));
    const stories = (d.stories || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0));
    const volumes = (d.volumes || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0));
    const storyById = new Map(stories.map((s) => [s.id, s]));
    const volumeById = new Map(volumes.map((v) => [v.id, v]));
    const isMobile = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(max-width: 900px)').matches;
    const mainThread = threads.find((t) => t.type === 'main') || threads[0];
    if (!ui.mode) ui.mode = 'library';
    if (!ui.threadTouched && isMobile && mainThread) ui.thread = mainThread.id;
    if (!Object.prototype.hasOwnProperty.call(ui, 'phase')) ui.phase = (ctx.route.query && ctx.route.query.phase) || '';
    if (ctx.route.query && ctx.route.query.phase) ui.phase = ctx.route.query.phase;
    const query = ui.q || '';
    const selectedThread = ui.thread || '';
    const selectedPhase = ui.phase || '';
    const mode = ui.mode;
    const allEdges = eventEdges(d);
    const belongsToThread = (event, thread) => (event.threads || []).includes(thread.id) || (thread.eventIds || []).includes(event.id);
    const matchesQuery = (event) => {
      if (!query) return true;
      const people = (event.participants || []).map((p) => {
        const c = findEntity(d, 'character', p.characterId);
        return c ? c.name : '';
      }).join(' ');
      const lineNames = (event.threads || []).map((id) => {
        const t = findEntity(d, 'thread', id);
        return t ? t.name : '';
      }).join(' ');
      const st = UI.storyTimeOf(event);
      const funcs = UI.eventFunctionLabels(event).map((f) => f.label).join(' ');
      return U.includesText([event.title, event.summary, event.code, event.chapter, event.location, people, lineNames,
        event.structureRole, UI.STRUCTURE_ROLES[event.structureRole] || '', funcs,
        UI.eventTimeLabel(event), st.startLabel, st.endLabel, event.time].join(' '), query);
    };
    const visibleEvents = (d.events || []).filter((event) =>
      (!selectedThread || belongsToThread(event, findEntity(d, 'thread', selectedThread) || { id: selectedThread, eventIds: [] })) &&
      (!selectedPhase || event.phase === selectedPhase) &&
      matchesQuery(event)
    ).sort((a, b) => (a.order || 0) - (b.order || 0));
    const libraryEvents = (d.events || []).filter(matchesQuery).sort((a, b) => (a.order || 0) - (b.order || 0));
    const threadFilter = '<option value="">查看全部故事线</option>' + threads.map((t) =>
      '<option value="' + esc(t.id) + '"' + (t.id === selectedThread ? ' selected' : '') + '>' + esc(t.name) + ' · ' + esc(t.typeLabel || t.type) + '</option>'
    ).join('');
    const phaseFilter = '<option value="">全部阶段</option>' + phases.map((p) => {
      const st = storyById.get(p.storyId);
      return '<option value="' + esc(p.id) + '"' + (p.id === selectedPhase ? ' selected' : '') + '>' + esc((st ? st.title + ' / ' : '') + (p.full || p.name)) + '</option>';
    }).join('');
    const search = '<div class="wb-search"><span>' + ic('search', 15) + '</span><input id="story-q" type="search" value="' + esc(query) + '" placeholder="搜索情节点、故事、故事线、角色、功能"></div>';
    const modes = [['library', '故事库'], ['lines', '按故事线'], ['causal', '因果'], ['time', '时间']];
    const modeSwitch = '<div class="wb-view-switch" role="group" aria-label="故事视图">' + modes.map((x) =>
      '<button class="wb-view-switch-btn' + (mode === x[0] ? ' is-active' : '') + '" type="button" data-story-mode="' + x[0] + '" aria-pressed="' + (mode === x[0] ? 'true' : 'false') + '">' + x[1] + '</button>'
    ).join('') + '</div>';

    // ---------- Top collapsible hierarchy: volumes -> stories -> phases ----------
    const phaseNode = (p, siblings) => {
      const idx = siblings.findIndex((x) => x.id === p.id);
      const count = (d.events || []).filter((e) => e.phase === p.id).length;
      return '<div class="wb-structure-phase" style="--line-color:' + esc(p.color || '#9b8a69') + '">' +
        '<span class="wb-line-chip" style="--line-color:' + esc(p.color || '#9b8a69') + '">' + esc(p.short || p.name) + '</span>' +
        '<span class="muted">' + count + ' 个情节点</span>' +
        '<span class="wb-structure-order">' +
          '<button class="icon-btn order-btn" type="button" data-phase-move="up" data-phase-id="' + esc(p.id) + '" title="阶段上移" aria-label="阶段上移"' + (idx <= 0 ? ' disabled' : '') + '>↑</button>' +
          '<button class="icon-btn order-btn" type="button" data-phase-move="down" data-phase-id="' + esc(p.id) + '" title="阶段下移" aria-label="阶段下移"' + (idx >= siblings.length - 1 ? ' disabled' : '') + '>↓</button>' +
          '<button class="btn btn-ghost btn-sm" type="button" data-edit-phase="' + esc(p.id) + '">编辑</button>' +
        '</span>' +
      '</div>';
    };
    const storyNode = (st, siblings) => {
      const stPhases = phases.filter((p) => p.storyId === st.id);
      const stEvents = (d.events || []).filter((e) => stPhases.some((p) => p.id === e.phase)).length;
      const idx = siblings.findIndex((x) => x.id === st.id);
      return '<div class="wb-structure-story" style="--line-color:' + esc(st.color || '#d8a657') + '">' +
        '<div class="wb-structure-story-head">' +
          '<span class="wb-line-chip" style="--line-color:' + esc(st.color || '#d8a657') + '">' + esc(st.title) + '</span>' +
          '<span class="muted">' + stPhases.length + ' 个阶段 · ' + stEvents + ' 个情节点' + (st.status ? ' · ' + esc(st.status) : '') + '</span>' +
          '<span class="wb-structure-actions-inline">' +
            '<button class="icon-btn order-btn" type="button" data-story-move="up" data-story-id="' + esc(st.id) + '" title="故事上移" aria-label="故事上移"' + (idx <= 0 ? ' disabled' : '') + '>↑</button>' +
            '<button class="icon-btn order-btn" type="button" data-story-move="down" data-story-id="' + esc(st.id) + '" title="故事下移" aria-label="故事下移"' + (idx >= siblings.length - 1 ? ' disabled' : '') + '>↓</button>' +
            '<button class="btn btn-ghost btn-sm" type="button" data-add-phase-to-story="' + esc(st.id) + '">+ 阶段</button>' +
            '<button class="btn btn-ghost btn-sm" type="button" data-edit-story="' + esc(st.id) + '">编辑</button>' +
          '</span>' +
        '</div>' +
        (stPhases.length ? '<div class="wb-structure-phases">' + stPhases.map((p) => phaseNode(p, stPhases)).join('') + '</div>' : '<p class="wb-structure-empty">这个故事还没有阶段。</p>') +
      '</div>';
    };
    const volumesHtml = volumes.map((v) => {
      const vStories = stories.filter((st) => st.volumeId === v.id);
      return '<div class="wb-structure-vol" style="--accent:' + esc(v.color || '#9b8a69') + '">' +
        '<div class="wb-structure-vol-head"><span class="wb-structure-dot"></span><strong>' + esc(v.title) + '</strong>' +
          (v.status ? '<span class="muted">' + esc(v.status) + '</span>' : '') +
          '<span class="wb-structure-actions-inline">' +
            '<button class="btn btn-ghost btn-sm" type="button" data-add-story-to-volume="' + esc(v.id) + '">+ 故事</button>' +
            '<button class="btn btn-ghost btn-sm" type="button" data-edit-volume="' + esc(v.id) + '">编辑</button>' +
          '</span>' +
        '</div>' +
        (vStories.length ? '<div class="wb-structure-stories">' + vStories.map((st) => storyNode(st, vStories)).join('') + '</div>' : '<p class="wb-structure-empty">这个卷下还没有故事。</p>') +
      '</div>';
    }).join('');
    const looseStories = stories.filter((st) => !st.volumeId || !volumeById.has(st.volumeId));
    const looseStoriesHtml = looseStories.length ? '<div class="wb-structure-vol is-loose">' +
      '<div class="wb-structure-vol-head"><span class="wb-structure-dot"></span><strong>未归卷的故事</strong></div>' +
      '<div class="wb-structure-stories">' + looseStories.map((st) => storyNode(st, looseStories)).join('') + '</div>' +
    '</div>' : '';
    const loosePhases = phases.filter((p) => !p.storyId || !storyById.has(p.storyId));
    const loosePhasesHtml = loosePhases.length ? '<div class="wb-structure-vol is-loose">' +
      '<div class="wb-structure-vol-head"><span class="wb-structure-dot"></span><strong>未归入故事的阶段</strong></div>' +
      '<div class="wb-structure-phases">' + loosePhases.map((p) => phaseNode(p, loosePhases)).join('') + '</div>' +
    '</div>' : '';
    const structurePanel = '<details class="wb-structure-panel card"' + (ui.structureOpen ? ' open' : '') + '>' +
      '<summary>层级结构 <span>' + volumes.length + ' 卷 · ' + stories.length + ' 故事 · ' + phases.length + ' 阶段 · ' + (d.events || []).length + ' 情节点</span></summary>' +
      '<div class="wb-structure-body">' +
        '<p class="wb-structure-hint">这里只负责梳理故事的发展顺序（卷 → 故事 → 阶段），可以收起；下方“故事库”会按同一顺序展示故事详情、阶段与情节点。</p>' +
        (volumesHtml || '<p class="wb-structure-empty">还没有卷 / 部。可以先建立第一卷；故事也可以先放在“未归卷”里。</p>') +
        looseStoriesHtml + loosePhasesHtml +
        '<div class="wb-structure-actions">' +
          '<button class="btn btn-secondary btn-sm" type="button" id="story-add-volume-inline">' + ic('plus', 14) + ' 新建卷 / 部</button>' +
          '<button class="btn btn-ghost btn-sm" type="button" id="story-add-story-inline">' + ic('plus', 14) + ' 新建故事</button>' +
          '<button class="btn btn-ghost btn-sm" type="button" id="story-add-phase-inline2">' + ic('plus', 14) + ' 新建阶段</button>' +
        '</div>' +
      '</div></details>';

    // ---------- Story library (default mode) ----------
    const stageNode = (p, eventsCache) => {
      const list = eventsCache.filter((e) => e.phase === p.id).sort((a, b) => (a.order || 0) - (b.order || 0));
      const pCollapsed = !!ui.collapsedStages[p.id];
      const story = storyById.get(p.storyId);
      const stPhases = story ? phases.filter((x) => x.storyId === story.id) : loosePhases;
      const pIdx = stPhases.findIndex((x) => x.id === p.id);
      return '<section class="wb-stage-card" style="--line-color:' + esc(p.color || '#9b8a69') + '">' +
        '<header class="wb-stage-head">' +
          '<div class="wb-stage-title"><span class="wb-stage-index">阶段 ' + (pIdx >= 0 ? pIdx + 1 : '—') + '</span><div><h4>' + esc(p.full || p.name) + '</h4>' +
            '<p class="wb-stage-meta">' + list.length + ' 个情节点' + (p.color ? '' : '') + '</p></div></div>' +
          '<div class="wb-lane-tools">' +
            '<button class="icon-btn order-btn" type="button" data-phase-move="up" data-phase-id="' + esc(p.id) + '" title="阶段上移" aria-label="阶段上移"' + (pIdx <= 0 ? ' disabled' : '') + '>↑</button>' +
            '<button class="icon-btn order-btn" type="button" data-phase-move="down" data-phase-id="' + esc(p.id) + '" title="阶段下移" aria-label="阶段下移"' + (pIdx >= stPhases.length - 1 ? ' disabled' : '') + '>↓</button>' +
            '<button class="btn btn-ghost btn-sm" type="button" data-stage-toggle="' + esc(p.id) + '" aria-expanded="' + (pCollapsed ? 'false' : 'true') + '">' + (pCollapsed ? '展开' : '收起') + '</button>' +
            '<button class="btn btn-secondary btn-sm" type="button" data-add-event-to-phase="' + esc(p.id) + '">' + ic('plus', 13) + ' 情节点</button>' +
            '<button class="btn btn-ghost btn-sm" type="button" data-edit-phase="' + esc(p.id) + '">编辑阶段</button>' +
          '</div>' +
        '</header>' +
        (p.summary ? '<p class="wb-stage-summary">' + esc(p.summary) + '</p>' : '') +
        (pCollapsed ? '' : '<div class="wb-stage-events">' + (list.length
          ? list.map((e, i) => eventNode(d, e, null, { phaseId: p.id, moveIndex: i, moveLen: list.length })).join('')
          : '<div class="wb-lane-empty">这个阶段还没有情节点。<button class="btn btn-ghost btn-sm" type="button" data-add-event-to-phase="' + esc(p.id) + '">' + ic('plus', 13) + ' 在这个阶段新建情节点</button></div>') + '</div>') +
      '</section>';
    };
    const storyLibraryCard = (st, orderedStories) => {
      const vol = volumeById.get(st.volumeId);
      const stPhases = phases.filter((p) => p.storyId === st.id);
      const stEvents = libraryEvents.filter((e) => stPhases.some((p) => p.id === e.phase));
      const allStEvents = (d.events || []).filter((e) => stPhases.some((p) => p.id === e.phase));
      const lineIds = threads.filter((t) => (t.storyIds || []).includes(st.id)).map((t) => t.id);
      const storyClues = (d.relationships || []).filter((relation) => relation.fromType === 'story' && String(relation.fromId) === String(st.id) && relation.type === 'story-includes-clue');
      const collapsed = !!ui.collapsedStories[st.id];
      const stIdx = orderedStories.findIndex((x) => x.id === st.id);
      const detailItems = [];
      if (st.summary) detailItems.push('<div class="wb-story-detail-item"><span>故事梗概</span><p>' + esc(st.summary) + '</p></div>');
      if (st.result) detailItems.push('<div class="wb-story-detail-item"><span>结果 / 收束</span><p>' + esc(st.result) + '</p></div>');
      if (st.authorNote) detailItems.push('<div class="wb-story-detail-item"><span>作者备注</span><p>' + esc(st.authorNote) + '</p></div>');
      if (st.readerNote) detailItems.push('<div class="wb-story-detail-item"><span>读者视角</span><p>' + esc(st.readerNote) + '</p></div>');
      if (!detailItems.length) detailItems.push('<div class="wb-story-detail-item is-empty"><span>故事详情</span><p>还没有填写故事梗概与结果。点右上角“编辑故事”补充。</p></div>');
      return '<section class="wb-story-lib-card card' + (collapsed ? ' is-collapsed' : '') + '" style="--accent:' + esc(st.color || '#d8a657') + '">' +
        '<header class="wb-story-lib-head">' +
          '<div class="wb-story-lib-title"><div class="wb-story-lib-kicker">故事 · ' + esc(vol ? vol.title : '未归卷') + (st.status ? ' · ' + esc(st.status) : '') + '</div>' +
            '<h3>' + esc(st.title) + '</h3>' +
            '<div class="wb-story-lib-meta"><span>' + stPhases.length + ' 个阶段</span><span>' + stEvents.length + ' 个情节点</span><span>' + lineIds.length + ' 条故事线</span></div>' +
          '</div>' +
          '<div class="wb-lane-tools">' +
            '<button class="icon-btn order-btn" type="button" data-story-move="up" data-story-id="' + esc(st.id) + '" title="故事上移" aria-label="故事上移"' + (stIdx <= 0 ? ' disabled' : '') + '>↑</button>' +
            '<button class="icon-btn order-btn" type="button" data-story-move="down" data-story-id="' + esc(st.id) + '" title="故事下移" aria-label="故事下移"' + (stIdx >= orderedStories.length - 1 ? ' disabled' : '') + '>↓</button>' +
            '<button class="btn btn-ghost btn-sm" type="button" data-story-toggle="' + esc(st.id) + '" aria-expanded="' + (collapsed ? 'false' : 'true') + '">' + (collapsed ? '展开故事' : '收起故事') + '</button>' +
            '<button class="btn btn-ghost btn-sm" type="button" data-add-phase-to-story="' + esc(st.id) + '">' + ic('plus', 13) + ' 阶段</button>' +
            '<button class="btn btn-secondary btn-sm" type="button" data-edit-story="' + esc(st.id) + '">编辑故事</button>' +
          '</div>' +
        '</header>' +
        (collapsed ? '' :
          '<div class="wb-story-lib-body">' +
            '<div class="wb-story-detail-grid">' + detailItems.join('') + '</div>' +
            '<div class="wb-story-lib-lines"><span class="wb-mini-label">关联故事线</span>' + (lineIds.length ? lineIds.map((id) => {
              const t = findEntity(d, 'thread', id);
              return t ? '<button type="button" class="wb-line-chip wb-line-chip-btn" data-goto-thread="' + esc(t.id) + '" style="--line-color:' + esc(t.color || '#9b8a69') + '">' + esc(t.name) + ' · ' + esc(t.typeLabel || t.type) + '</button>' : '';
            }).join('') : '<span class="muted">还没有关联故事线，可点“编辑故事”选择。</span>') + '</div>' +
            '<div class="wb-story-lib-clues"><span class="wb-mini-label">故事线索池</span><div>' + (storyClues.length ? storyClues.map((relation) => entityAnchor(d, relation.toType, relation.toId)).join('') : '<span class="muted">还没有选择线索；可点“编辑故事”建立候选清单。</span>') + '</div><small>此处表示故事范围内的候选；具体埋设、揭示或回收节点由情节点明确关联。</small></div>' +
            '<div class="wb-story-stages">' +
              (stPhases.length ? stPhases.map((p) => stageNode(p, libraryEvents)).join('') :
                '<div class="wb-lane-empty">这个故事还没有阶段。<button class="btn btn-ghost btn-sm" type="button" data-add-phase-to-story="' + esc(st.id) + '">' + ic('plus', 13) + ' 新建阶段</button></div>') +
              (stPhases.length ? '<div class="wb-story-add-stage"><button class="btn btn-secondary btn-sm" type="button" data-add-phase-to-story="' + esc(st.id) + '">' + ic('plus', 14) + ' 继续添加阶段</button></div>' : '') +
            '</div>' +
          '</div>') +
      '</section>';
    };
    const orderedLibraryStories = stories.slice().sort((a, b) => {
      const va = volumeById.get(a.volumeId);
      const vb = volumeById.get(b.volumeId);
      const voA = va ? (va.order || 0) : 999999;
      const voB = vb ? (vb.order || 0) : 999999;
      return voA - voB || (a.order || 0) - (b.order || 0);
    });
    const libraryHtml =
      (orderedLibraryStories.length ? orderedLibraryStories.map((st) => storyLibraryCard(st, orderedLibraryStories)).join('') :
        '<section class="wb-empty card"><div class="wb-empty-icon">' + ic('threads', 23) + '</div><h3>还没有故事</h3><p>先建立第一个故事；故事下面再分阶段与情节点。</p><button class="btn btn-primary" id="story-empty-new-story" type="button">新建第一个故事</button></section>') +
      (loosePhases.length ? '<section class="wb-story-lib-orphans"><div class="wb-section-heading"><div><h3>未归入故事的阶段</h3><p>可以在阶段编辑器里把阶段归入某个故事。</p></div></div>' + loosePhases.map((p) => stageNode(p, libraryEvents)).join('') + '</section>' : '') +
      (() => {
        const knownPhaseIds = new Set(phases.map((p) => p.id));
        const orphanEvents = libraryEvents.filter((e) => !e.phase || !knownPhaseIds.has(e.phase));
        if (!orphanEvents.length) return '';
        return '<section class="wb-story-lib-orphans"><div class="wb-section-heading"><div><h3>未归入阶段的情节点</h3><p>可在情节点编辑器里指定所属故事阶段。</p></div></div><div class="wb-stage-events">' +
          orphanEvents.map((e) => eventNode(d, e, null)).join('') + '</div></section>';
      })();

    // ---------- By story line (horizontal view) ----------
    const lanes = threads.filter((t) => !selectedThread || t.id === selectedThread).map((t) => {
      const orderMap = new Map((t.eventIds || []).map((id, i) => [id, i]));
      const events = visibleEvents.filter((e) => belongsToThread(e, t)).sort((a, b) => {
        const ai = orderMap.has(a.id) ? orderMap.get(a.id) : 99999;
        const bi = orderMap.has(b.id) ? orderMap.get(b.id) : 99999;
        return ai - bi || (a.order || 0) - (b.order || 0);
      });
      const color = t.color || '#9b8a69';
      const threadIdx = threads.findIndex((x) => x.id === t.id);
      const collapsed = !!ui.collapsedLanes[t.id];
      const assocStories = (t.storyIds || []).map((id) => storyById.get(id)).filter(Boolean);
      return '<section class="wb-story-lane' + (collapsed ? ' is-collapsed' : '') + '" style="--line-color:' + esc(color) + '">' +
        '<header class="wb-lane-head"><div class="wb-lane-title"><span class="wb-lane-dot"></span><div><h3>' + esc(t.name) + ' <span class="wb-lane-count">' + events.length + '</span></h3><p>' + esc(t.typeLabel || t.type || '故事线') + ' · ' + esc(t.status || '状态未定') + '</p>' +
          (assocStories.length ? '<p class="wb-lane-story-links">关联故事：' + assocStories.map((s) => esc(s.title)).join('、') + '</p>' : '') +
        '</div></div>' +
        '<div class="wb-lane-tools">' +
          '<button class="icon-btn order-btn" type="button" data-thread-move="up" data-thread-id="' + esc(t.id) + '" title="故事线上移" aria-label="故事线上移"' + (threadIdx <= 0 ? ' disabled' : '') + '>↑</button>' +
          '<button class="icon-btn order-btn" type="button" data-thread-move="down" data-thread-id="' + esc(t.id) + '" title="故事线下移" aria-label="故事线下移"' + (threadIdx >= threads.length - 1 ? ' disabled' : '') + '>↓</button>' +
          '<button class="btn btn-ghost btn-sm" type="button" data-lane-toggle="' + esc(t.id) + '" aria-expanded="' + (collapsed ? 'false' : 'true') + '">' + (collapsed ? '展开' : '收起') + '</button>' +
          '<button class="btn btn-ghost btn-sm" type="button" data-edit-thread="' + esc(t.id) + '">编辑</button>' +
        '</div></header>' +
        (collapsed ? '' : ((t.summary ? '<p class="wb-lane-summary">' + esc(t.summary) + '</p>' : '') +
        '<div class="wb-lane-track">' + (events.length ? events.map((e, i) => eventNode(d, e, t, { threadId: t.id, threadIndex: i, threadLen: events.length })).join('<span class="wb-lane-arrow" aria-hidden="true">↓</span>') : '<div class="wb-lane-empty">这条故事线还没有关联情节点。<a href="#/events">去情节点库添加</a></div>') + '</div>')) +
      '</section>';
    }).join('');

    const explicitLineRelations = relationRows(d, (r) => r.fromType === 'thread' && r.toType === 'thread', 'story');
    const lineLinks = [];
    allEdges.forEach((edge) => {
      const e = findEntity(d, 'event', edge.fromId);
      const target = findEntity(d, 'event', edge.toId);
      if (!target || !e) return;
      const fromThreads = e.threads || [], toThreads = target.threads || [];
      fromThreads.forEach((fromId) => toThreads.forEach((toId) => {
        if (fromId !== toId && (!selectedThread || fromId === selectedThread || toId === selectedThread)) {
          const fromThread = findEntity(d, 'thread', fromId), toThread = findEntity(d, 'thread', toId);
          if (fromThread && toThread) lineLinks.push({ fromThread, toThread, e, target, type: edge.type, label: edge.label });
        }
      }));
    });
    const bridgeKeys = new Set();
    const bridgeList = lineLinks.filter((x) => {
      const key = [x.fromThread.id, x.toThread.id, x.e.id, x.target.id, x.type].join('|');
      if (bridgeKeys.has(key)) return false;
      bridgeKeys.add(key); return true;
    }).map((x) =>
      '<article class="wb-bridge-card">' +
        '<div><span class="wb-line-chip" style="--line-color:' + esc(x.fromThread.color || '#9b8a69') + '">' + esc(x.fromThread.name) + '</span><span class="wb-bridge-arrow">→</span><span class="wb-line-chip" style="--line-color:' + esc(x.toThread.color || '#9b8a69') + '">' + esc(x.toThread.name) + '</span></div>' +
        '<p><a href="#/event/' + esc(x.e.id) + '">' + esc(x.e.code) + ' · ' + esc(U.truncate(x.e.title, 28)) + '</a> ' + esc(relationLabel(x.type)) + ' <a href="#/event/' + esc(x.target.id) + '">' + esc(x.target.code) + ' · ' + esc(U.truncate(x.target.title, 28)) + '</a></p>' +
      '</article>'
    );

    const causalRows = visibleEvents.map((event) => {
      const incoming = allEdges.filter((edge) => edge.toId === event.id);
      const outgoing = allEdges.filter((edge) => edge.fromId === event.id);
      const edgeList = (edges, side) => edges.length
        ? edges.map((edge) => {
            const other = findEntity(d, 'event', side === 'before' ? edge.fromId : edge.toId);
            return other ? '<a class="wb-causal-edge" href="#/event/' + esc(other.id) + '"><span>' + esc(relationLabel(edge.type)) + '</span><strong>' + esc(other.code || other.id) + ' · ' + esc(U.truncate(other.title, 40)) + '</strong></a>' : '';
          }).join('')
        : '<span class="wb-causal-none">没有已登记的' + (side === 'before' ? '前置' : '后续') + '关系</span>';
      const thread = selectedThread ? findEntity(d, 'thread', selectedThread) : null;
      return '<article class="wb-causal-row"><div class="wb-causal-neighbors"><span class="wb-mini-label">前置</span>' + edgeList(incoming, 'before') + '</div>' +
        eventNode(d, event, thread) +
        '<div class="wb-causal-neighbors"><span class="wb-mini-label">后续</span>' + edgeList(outgoing, 'after') + '</div></article>';
    }).join('');

    const timelinePreview = WB.TimelineBits && WB.TimelineBits.build
      ? WB.TimelineBits.build(d, visibleEvents.slice().sort(UI.compareTime), { scale: 'all', compact: true })
      : '';
    const timeHtml = timelinePreview
      ? '<div class="wb-time-preview">' + timelinePreview + '</div><div class="wb-phase-empty">这里是故事时间预览；完整时间轴可切换大 / 中 / 小轴、查看日事件包与并行泳道。<a class="wb-text-link" href="#/timeline">打开完整时间线 →</a></div>'
      : '<div class="wb-empty-inline"><strong>当前筛选下没有可显示的时间节点。</strong><span>可以到完整时间线中设置时间精度与日期。</span></div>';

    const storyContent = mode === 'library' ? libraryHtml
      : mode === 'causal'
        ? (causalRows ? '<div class="wb-causal-list">' + causalRows + '</div>' : '<div class="wb-empty-inline"><strong>当前筛选下没有情节点。</strong><span>调整故事线、阶段或搜索条件。</span></div>')
        : mode === 'time'
          ? timeHtml
          : (!threads.length
            ? '<section class="wb-empty card"><div class="wb-empty-icon">' + ic('threads', 23) + '</div><h3>先建立故事线</h3><p>主线、明线、暗线或人物线可以先独立建立，再逐步连接情节点。</p><button class="btn btn-primary" id="story-empty-line" type="button">建立第一条故事线</button></section>'
            : '<div class="wb-story-lanes">' + lanes + '</div>');

    const filterbar = mode === 'library'
      ? '<div class="wb-filterbar"><div class="wb-search"><span>' + ic('search', 15) + '</span><input id="story-q" type="search" value="' + esc(query) + '" placeholder="搜索情节点、阶段、剧情摘要…"></div><span class="wb-filter-count">' + libraryEvents.length + ' 个情节点 · ' + phases.length + ' 个阶段 · ' + stories.length + ' 个故事</span></div>'
      : '<div class="wb-filterbar"><label class="wb-filter-select"><span>只看故事线</span><select id="story-thread">' + threadFilter + '</select></label>' +
        (phases.length ? '<label class="wb-filter-select"><span>只看阶段</span><select id="story-phase">' + phaseFilter + '</select></label>' : '') +
        search + '<span class="wb-filter-count">' + visibleEvents.length + ' 个情节点 · ' + threads.length + ' 条故事线</span></div>';

    const html =
      storySubnav('story') +
      '<section class="wb-page-intro"><div><span class="eyebrow">故事 · 结构与详情</span><h2>梳理故事的发展顺序</h2><p>层级结构负责纵向梳理卷 → 故事 → 阶段；故事库按同样顺序展示每个故事的详情、阶段与情节点。故事线是横向线索，可在「按故事线」中查看。</p></div><div class="wb-intro-actions"><button class="btn btn-primary" id="story-add-node" type="button">' + ic('plus', 16) + ' 新建情节点</button><button class="btn btn-secondary" id="story-add-story" type="button">' + ic('plus', 16) + ' 新建故事</button><button class="btn btn-ghost" id="story-add-line" type="button">' + ic('plus', 16) + ' 新建故事线</button><button class="btn btn-ghost" id="story-add-event-relation" type="button">' + ic('link', 16) + ' 连接情节点</button></div></section>' +
      structurePanel +
      modeSwitch +
      filterbar +
      storyContent +
      (mode === 'lines' ? '<section class="wb-section"><div class="wb-section-heading"><div><h3>故事线之间的直接关系</h3><p>只显示作者明确登记的关系；不由情节点归属自动推导跨线箭头。</p></div><button class="btn btn-secondary btn-sm" type="button" id="story-add-line-relation">添加关系</button></div>' +
        (explicitLineRelations ? '<div class="wb-relation-list">' + explicitLineRelations + '</div>' : '<div class="wb-empty-inline"><strong>还没有明确登记的故事线关系。</strong><span>可以手动登记“影响另一条故事线”或“与另一条故事线交会”；系统不会根据同一情节点属于多条线自动生成。</span></div>') + '</section>' : '');

    return {
      title: '故事',
      subtitle: '故事库、层级结构、故事线、因果与时间',
      html: html,
      mount: function (rootEl) {
        rootEl.querySelector('#story-add-node')?.addEventListener('click', () => WB.openEventEditor(null, selectedPhase ? { phase: selectedPhase } : undefined));
        rootEl.querySelector('#story-add-line')?.addEventListener('click', () => WB.Edit.thread(null));
        rootEl.querySelector('#story-add-story')?.addEventListener('click', () => storyContainerEditor(null));
        rootEl.querySelector('#story-add-volume')?.addEventListener('click', () => volumeEditor(null));
        rootEl.querySelector('#story-add-volume-inline')?.addEventListener('click', () => volumeEditor(null));
        rootEl.querySelector('#story-add-story-inline')?.addEventListener('click', () => storyContainerEditor(null));
        rootEl.querySelector('#story-add-phase-inline2')?.addEventListener('click', () => phaseEditor(null));
        rootEl.querySelector('#story-empty-new-story')?.addEventListener('click', () => storyContainerEditor(null));
        rootEl.querySelector('#story-add-event-relation')?.addEventListener('click', () => relationEditor('story', null, { fromType: 'event' }));
        rootEl.querySelector('#story-empty-line')?.addEventListener('click', () => WB.Edit.thread(null));
        rootEl.querySelector('#story-add-line-relation')?.addEventListener('click', () => relationEditor('story', null, { fromType: 'thread' }));
        rootEl.querySelectorAll('[data-story-mode]').forEach((btn) => btn.addEventListener('click', () => { ui.mode = btn.dataset.storyMode; ctx.render(); }));
        rootEl.querySelector('#story-thread')?.addEventListener('change', (e) => { ui.thread = e.target.value; ui.threadTouched = true; ctx.render(); });
        rootEl.querySelector('#story-phase')?.addEventListener('change', (e) => { ui.phase = e.target.value; ctx.render(); });
        rootEl.querySelector('#story-q')?.addEventListener('input', (e) => { ui.q = e.target.value; ctx.render(); });
        const structEl = rootEl.querySelector('.wb-structure-panel');
        if (structEl) structEl.addEventListener('toggle', () => { ui.structureOpen = structEl.open; });
        rootEl.querySelectorAll('[data-edit-phase]').forEach((btn) => btn.addEventListener('click', () => {
          const phase = findEntity(ctx.data, 'phase', btn.dataset.editPhase);
          if (phase) phaseEditor(phase);
        }));
        rootEl.querySelectorAll('[data-edit-volume]').forEach((btn) => btn.addEventListener('click', () => {
          const vol = (ctx.data.volumes || []).find((v) => v.id === btn.dataset.editVolume);
          if (vol) volumeEditor(vol);
        }));
        rootEl.querySelectorAll('[data-edit-story]').forEach((btn) => btn.addEventListener('click', () => {
          const st = (ctx.data.stories || []).find((x) => x.id === btn.dataset.editStory);
          if (st) storyContainerEditor(st);
        }));
        rootEl.querySelectorAll('[data-edit-thread]').forEach((btn) => btn.addEventListener('click', () => {
          const thread = findEntity(ctx.data, 'thread', btn.dataset.editThread);
          if (thread) WB.Edit.thread(thread);
        }));
        rootEl.querySelectorAll('[data-add-story-to-volume]').forEach((btn) => btn.addEventListener('click', () => storyContainerEditor(null, btn.dataset.addStoryToVolume)));
        rootEl.querySelectorAll('[data-add-phase-to-story]').forEach((btn) => btn.addEventListener('click', () => phaseEditor(null, btn.dataset.addPhaseToStory)));
        rootEl.querySelectorAll('[data-add-event-to-phase]').forEach((btn) => {
          btn.addEventListener('click', () => WB.openEventEditor(null, { phase: btn.dataset.addEventToPhase }));
        });
        rootEl.querySelectorAll('[data-stage-toggle]').forEach((btn) => btn.addEventListener('click', () => {
          const id = btn.dataset.stageToggle;
          ui.collapsedStages[id] = !ui.collapsedStages[id];
          ctx.render();
        }));
        rootEl.querySelectorAll('[data-story-toggle]').forEach((btn) => btn.addEventListener('click', () => {
          const id = btn.dataset.storyToggle;
          ui.collapsedStories[id] = !ui.collapsedStories[id];
          ctx.render();
        }));
        rootEl.querySelectorAll('[data-lane-toggle]').forEach((btn) => btn.addEventListener('click', () => {
          const id = btn.dataset.laneToggle;
          ui.collapsedLanes[id] = !ui.collapsedLanes[id];
          ctx.render();
        }));
        rootEl.querySelectorAll('[data-goto-thread]').forEach((btn) => btn.addEventListener('click', () => {
          ui.mode = 'lines';
          ui.thread = btn.dataset.gotoThread;
          ui.threadTouched = true;
          ctx.render();
        }));
        rootEl.querySelectorAll('[data-phase-move]').forEach((btn) => btn.addEventListener('click', () => {
          WB.Store.movePhase(btn.dataset.phaseId, btn.dataset.phaseMove === 'up' ? -1 : 1);
        }));
        rootEl.querySelectorAll('[data-story-move]').forEach((btn) => btn.addEventListener('click', () => {
          WB.Store.moveStory(btn.dataset.storyId, btn.dataset.storyMove === 'up' ? -1 : 1);
        }));
        rootEl.querySelectorAll('[data-thread-move]').forEach((btn) => btn.addEventListener('click', () => {
          WB.Store.moveThread(btn.dataset.threadId, btn.dataset.threadMove === 'up' ? -1 : 1);
        }));
        rootEl.querySelectorAll('[data-node-move]').forEach((btn) => btn.addEventListener('click', () => {
          WB.Store.moveEventInThread(btn.dataset.threadId, btn.dataset.eventId, btn.dataset.nodeMove === 'up' ? -1 : 1);
        }));
        rootEl.querySelectorAll('[data-phase-node-move]').forEach((btn) => btn.addEventListener('click', () => {
          WB.Store.moveEventInPhase(btn.dataset.phaseId, btn.dataset.eventId, btn.dataset.phaseNodeMove === 'up' ? -1 : 1);
        }));
        bindRelationActions(rootEl, ctx);
      }
    };
  };

  function explicitCharacterRelations(data, selected) {
    return allExplicitRelations(data).filter((r) =>
      (r.fromType === 'character' && r.toType === 'character' &&
        (!selected || (r.fromType === 'character' && r.fromId === selected) || (r.toType === 'character' && r.toId === selected)))
    );
  }

  function commonAppearanceRows(data, selected) {
    return (data.events || []).map((event) => {
      const participants = (event.participants || []).filter((p) => !selected || p.characterId === selected);
      if (participants.length < (selected ? 1 : 2)) return null;
      const people = participants.map((p) => findEntity(data, 'character', p.characterId)).filter(Boolean);
      return { event, people, participants };
    }).filter(Boolean);
  }

  Views.people = function (ctx) {
    const d = ctx.data;
    const ui = ctx.ui.people || (ctx.ui.people = { character: '', q: '' });
    const trackedCharacters = (d.characters || []).filter(WB.isCharacterTracked);
    const trackedIds = new Set(trackedCharacters.map((character) => String(character.id)));
    const routeCharacter = ctx.route.query && ctx.route.query.character ? String(ctx.route.query.character) : '';
    if (routeCharacter && trackedIds.has(routeCharacter)) ui.character = routeCharacter;
    if (ui.character && !trackedIds.has(String(ui.character))) ui.character = '';
    const selected = String(ui.character || '');
    const selectedChar = trackedCharacters.find((character) => String(character.id) === selected) || null;
    const query = ui.q || '';
    const events = d.events || [];
    const eventById = new Map(events.map((event) => [String(event.id), event]));
    const allStates = (d.characterStates || []).map((state, index) => ({ state: state, index: index }));
    const chapterOf = (state) => {
      const event = state.eventId ? eventById.get(String(state.eventId)) : null;
      const value = Number(state.chapterNo || (event && event.chapterNo) || 0);
      return value > 0 ? value : Number.MAX_SAFE_INTEGER;
    };
    const orderOf = (state) => {
      const event = state.eventId ? eventById.get(String(state.eventId)) : null;
      return Number(event && event.order || 0);
    };
    const compareState = (left, right) =>
      chapterOf(left.state) - chapterOf(right.state) ||
      orderOf(left.state) - orderOf(right.state) ||
      left.index - right.index;
    const relationTarget = (state) => WB.characterStateRelationTarget ? WB.characterStateRelationTarget(state) : '';
    const isRelationState = (state) => Boolean(relationTarget(state));
    const involvesFocus = (state) => {
      const ownerId = String(state.characterId || '');
      const otherId = String(relationTarget(state) || '');
      if (selected) return ownerId === selected || otherId === selected;
      return trackedIds.has(ownerId) || trackedIds.has(otherId);
    };
    const stateRows = allStates.filter((row) => involvesFocus(row.state)).sort(compareState);
    const filteredTracked = trackedCharacters.filter((character) => !query ||
      U.includesText([
        character.name, character.role, character.identity, character.faction, character.status,
        character.category, character.subcategory, WB.NarrativeClassification.tags(character).join(' ')
      ].join(' '), query)
    );
    const charsForSnapshot = selectedChar ? [selectedChar] : trackedCharacters;
    const stateRowsForOwner = allStates.filter((row) =>
      trackedIds.has(String(row.state.characterId || '')) &&
      (!selected || String(row.state.characterId || '') === selected) &&
      !isRelationState(row.state)
    ).sort(compareState);
    const latestBy = (rows, keyOf) => {
      const latest = new Map();
      rows.forEach((row) => latest.set(keyOf(row.state), row));
      return Array.from(latest.values()).sort((a, b) => compareState(b, a));
    };
    const latestStatuses = latestBy(stateRowsForOwner, (state) => String(state.characterId) + '|' + String(state.dimension || ''));
    const snapshotStatusHtml = charsForSnapshot.length
      ? '<div class="wb-state-list">' + charsForSnapshot.map((character) => {
          const personRows = latestStatuses.filter((row) => String(row.state.characterId) === String(character.id));
          return '<article class="wb-state-card wb-current-person-state"><div class="wb-state-main"><a href="#/characters/' + esc(character.id) + '">' + esc(character.name) + '</a></div>' +
            '<div class="wb-current-summary"><span>档案状态摘要</span><strong>' + esc(character.status || '尚未填写') + '</strong></div>' +
            (personRows.length
              ? '<div class="wb-current-dimensions">' + personRows.map((row) => {
                  const state = row.state;
                  const event = state.eventId ? findEntity(d, 'event', state.eventId) : null;
                  const chapter = state.chapterNo || (event && event.chapterNo);
                  return '<div class="wb-current-dimension"><span>' + esc(characterStateDimensionLabel(d, state, state.characterId)) + '</span><strong>' + esc(state.after || '未记录') + '</strong><small>' + (chapter ? '第' + esc(chapter) + '章' : '时间未定') + (state.status ? ' · ' + esc(statusLabel(state.status)) : '') + '</small></div>';
                }).join('') + '</div>'
              : '<p class="wb-muted wb-current-no-history">尚无按维度记录的状态变化；上方显示人物档案摘要。</p>') +
            '</article>';
        }).join('') + '</div>'
      : '<div class="wb-empty-inline"><strong>当前没有符合条件的追踪人物。</strong><span>可到人物库调整分类，或在人物档案中设置手动追踪。</span><a href="#/characters">打开人物库</a></div>';

    const currentRelationRecords = latestBy(stateRows.filter((row) => isRelationState(row.state)), (state) =>
      String(state.characterId) + '|' + String(relationTarget(state)) + '|' + String(state.dimension || '')
    );
    const currentRelationHtml = [];
    currentRelationRecords.forEach((row) => {
      const state = row.state;
      const from = findEntity(d, 'character', state.characterId);
      const to = findEntity(d, 'character', relationTarget(state));
      const event = state.eventId ? findEntity(d, 'event', state.eventId) : null;
      const chapter = state.chapterNo || (event && event.chapterNo);
      const dimension = characterStateDimensionLabel(d, state, state.characterId);
      currentRelationHtml.push(
        '<article class="wb-state-card wb-current-relation"><div class="wb-relation-pair">' +
          (from ? '<a class="wb-entity" href="#/characters/' + esc(from.id) + '"><span class="wb-entity-type">关系记录起点</span><strong>' + esc(from.name) + '</strong></a>' : '<span class="wb-entity-missing">人物已移除</span>') +
          '<span class="wb-relation-verb"><i aria-hidden="true">→</i><strong>' + esc(dimension.replace(/^与.*?的关系(?:\s*[·:：]?\s*)?/, '') || '关系变化') + '</strong><i aria-hidden="true">→</i></span>' +
          (to ? '<a class="wb-entity" href="#/characters/' + esc(to.id) + '"><span class="wb-entity-type">关系对象</span><strong>' + esc(to.name) + '</strong></a>' : '<span class="wb-entity-missing">人物已移除</span>') +
        '</div><div class="wb-state-change"><span>前次记录：' + esc(state.before || '未记录') + '</span><b>→</b><strong>' + esc(state.after || '未记录') + '</strong></div>' +
        '<div class="wb-relation-meta"><span class="wb-status wb-status-' + esc(state.status || 'pending') + '">' + esc(statusLabel(state.status)) + '</span>' + (chapter ? '<span>第' + esc(chapter) + '章</span>' : '<span>时间未定</span>') + (event ? '<a href="#/event/' + esc(event.id) + '">' + esc(event.code || event.title) + '</a>' : '') + '</div>' +
        (state.note ? '<p class="wb-relation-note">' + esc(state.note) + '</p>' : '') +
        '<div class="wb-relation-actions"><button class="btn btn-ghost btn-sm" type="button" data-state-edit="' + esc(state.id) + '">编辑变化</button><button class="btn btn-ghost btn-sm btn-danger-text" type="button" data-state-delete="' + esc(state.id) + '">移除</button></div></article>'
      );
    });
    const explicitRelations = (d.relationships || []).filter((relation) =>
      relation.fromType === 'character' && relation.toType === 'character' &&
      (!selected
        ? trackedIds.has(String(relation.fromId)) || trackedIds.has(String(relation.toId))
        : String(relation.fromId) === selected || String(relation.toId) === selected)
    );
    const relationHtml = currentRelationHtml.length || explicitRelations.length
      ? (explicitRelations.length ? '<h4 class="wb-subsection-title">明确登记的关系</h4><div class="wb-relation-list">' + explicitRelations.map((relation) => relationCard(d, relation, { domain: 'people', editorDomain: 'character' })).join('') + '</div>' : '') +
        (currentRelationHtml.length ? '<h4 class="wb-subsection-title">由最近关系变化记录呈现</h4><div class="wb-relation-list">' + currentRelationHtml.join('') + '</div>' : '')
      : '<div class="wb-empty-inline"><strong>还没有当前人物关系记录。</strong><span>关系只来自明确登记或作者记录的关系变化，不从共同出场推断。</span></div>';

    const statusHistory = stateRows.filter((row) => !isRelationState(row.state)).slice().reverse();
    const statusHistoryHtml = statusHistory.length
      ? '<div class="wb-state-list">' + statusHistory.map((row) => {
          const state = row.state;
          const character = findEntity(d, 'character', state.characterId);
          const event = state.eventId ? findEntity(d, 'event', state.eventId) : null;
          const chapter = state.chapterNo || (event && event.chapterNo);
          return '<article class="wb-state-card"><div class="wb-state-time">' + (chapter ? '第' + esc(chapter) + '章' : '时间未定') + (event ? ' · <a href="#/event/' + esc(event.id) + '">' + esc(event.code || event.title) + '</a>' : '') + '</div>' +
            '<div class="wb-state-main">' + (character ? '<a href="#/characters/' + esc(character.id) + '">' + esc(character.name) + '</a>' : '人物已移除') + ' · ' + esc(characterStateDimensionLabel(d, state, selected || state.characterId)) + '</div>' +
            '<div class="wb-state-change"><span>' + esc(state.before || '未记录') + '</span><b>→</b><strong>' + esc(state.after || '未记录') + '</strong></div>' +
            '<div class="wb-relation-meta"><span class="wb-status wb-status-' + esc(state.status || 'pending') + '">' + esc(statusLabel(state.status)) + '</span>' + (state.secret ? '<span class="wb-secret">作者隐藏</span>' : '') + '</div>' +
            (state.note ? '<p class="wb-relation-note">' + esc(state.note) + '</p>' : '') +
            '<div class="wb-relation-actions"><button class="btn btn-ghost btn-sm" type="button" data-state-edit="' + esc(state.id) + '">编辑变化</button><button class="btn btn-ghost btn-sm btn-danger-text" type="button" data-state-delete="' + esc(state.id) + '">移除</button></div>' +
          '</article>';
        }).join('') + '</div>'
      : '<div class="wb-empty-inline"><strong>还没有状态变化历史。</strong><span>人物状态可按目标、健康、能力、所知、立场等维度记录，并关联章节或情节点。</span></div>';

    const relationshipHistory = stateRows.filter((row) => isRelationState(row.state)).slice().reverse();
    const relationshipHistoryHtml = relationshipHistory.length
      ? '<div class="wb-state-list">' + relationshipHistory.map((row) => {
          const state = row.state;
          const owner = findEntity(d, 'character', state.characterId);
          const other = findEntity(d, 'character', relationTarget(state));
          const event = state.eventId ? findEntity(d, 'event', state.eventId) : null;
          const chapter = state.chapterNo || (event && event.chapterNo);
          return '<article class="wb-state-card"><div class="wb-state-time">' + (chapter ? '第' + esc(chapter) + '章' : '时间未定') + (event ? ' · <a href="#/event/' + esc(event.id) + '">' + esc(event.code || event.title) + '</a>' : '') + '</div>' +
            '<div class="wb-state-main">' + (owner ? '<a href="#/characters/' + esc(owner.id) + '">' + esc(owner.name) + '</a>' : '人物已移除') + ' → ' + (other ? '<a href="#/characters/' + esc(other.id) + '">' + esc(other.name) + '</a>' : '人物已移除') + ' · ' + esc(characterStateDimensionLabel(d, state, state.characterId)) + '</div>' +
            '<div class="wb-state-change"><span>' + esc(state.before || '未记录') + '</span><b>→</b><strong>' + esc(state.after || '未记录') + '</strong></div>' +
            '<div class="wb-relation-meta"><span class="wb-status wb-status-' + esc(state.status || 'pending') + '">' + esc(statusLabel(state.status)) + '</span>' + (state.secret ? '<span class="wb-secret">作者隐藏</span>' : '') + '</div>' +
            (state.note ? '<p class="wb-relation-note">' + esc(state.note) + '</p>' : '') +
            '<div class="wb-relation-actions"><button class="btn btn-ghost btn-sm" type="button" data-state-edit="' + esc(state.id) + '">编辑变化</button><button class="btn btn-ghost btn-sm btn-danger-text" type="button" data-state-delete="' + esc(state.id) + '">移除</button></div>' +
          '</article>';
        }).join('') + '</div>'
      : '<div class="wb-empty-inline"><strong>还没有关系变化历史。</strong><span>记录具体人物对、方向、关系类型及其章节变化；不同关系可以并存。</span></div>';

    const modeLabel = (character) => {
      const mode = WB.characterTrackingMode(character);
      if (mode === 'on') return '手动追踪';
      if (mode === 'off') return '手动不追踪';
      return character.category ? '跟随分类默认' : '沿用旧人物标记';
    };
    const trackedPeopleHtml = filteredTracked.length
      ? '<div class="wb-people-grid">' + filteredTracked.map((character) => {
          const selectedClass = String(character.id) === selected ? ' is-selected' : '';
          const category = [character.category, character.subcategory].filter(Boolean).join(' · ');
          return '<article class="wb-person-card' + selectedClass + '">' +
            '<span class="wb-person-avatar" style="--person-color:' + esc(character.color || '#9b8a69') + '">' + esc(U.initial(character.name)) + '</span>' +
            '<span class="wb-person-main"><strong>' + esc(character.name) + '</strong><small>' + esc(character.role || character.identity || '人物') + '</small><span class="wb-person-membership is-tracked">' + esc(modeLabel(character)) + '</span></span>' +
            '<span class="wb-person-classification">' + (category ? '<i>' + esc(category) + '</i>' : '<i>旧人物 · 未分类</i>') + WB.NarrativeClassification.tags(character).slice(0, 3).map((tag) => '<i class="is-tag">#' + esc(tag) + '</i>').join('') + '</span>' +
            '<span class="wb-person-stats">' + esc(character.status || '档案状态待补') + '</span>' +
            '<span class="wb-person-card-actions"><button class="btn btn-ghost btn-sm" type="button" data-people-focus="' + esc(character.id) + '">' + (String(character.id) === selected ? '正在聚焦' : '查看轨迹') + '</button><button class="btn btn-ghost btn-sm" type="button" data-tracking-edit="' + esc(character.id) + '">编辑追踪</button></span>' +
          '</article>';
        }).join('') + '</div>'
      : '<div class="wb-empty-inline"><strong>' + (trackedCharacters.length ? '没有匹配的追踪人物。' : '当前没有追踪中的人物。') + '</strong><span>分类提供新人物的默认追踪规则；未分类旧人物沿用原名单标记。可在人物库打开档案调整追踪状态。</span><a href="#/characters">打开人物库</a></div>';

    const charOptions = '<option value="">全部追踪人物</option>' + trackedCharacters.map((character) =>
      '<option value="' + esc(character.id) + '"' + (String(character.id) === selected ? ' selected' : '') + '>' + esc(character.name) + '</option>'
    ).join('');
    const currentFocusLabel = selectedChar ? esc(selectedChar.name) : '全部追踪人物';
    const html =
      personSubnav('people') +
      '<section class="wb-page-intro"><div><span class="eyebrow">人物 · 追踪状态与变化</span><h2>' + (selectedChar ? currentFocusLabel + ' · 人物看板' : '人物看板') + '</h2><p>只聚焦追踪名单。档案摘要、状态轨迹、当前关系和关系变化历史分开呈现；没有记录的内容不会自动推断。</p></div><div class="wb-intro-actions"><button class="btn btn-primary" id="people-add-character" type="button">' + ic('plus', 16) + ' 新增人物</button><button class="btn btn-secondary" id="people-add-relation" type="button">' + ic('link', 16) + ' 建立人物关系</button><button class="btn btn-secondary" id="people-add-state" type="button">' + ic('spark', 16) + ' 记录状态变化</button></div></section>' +
      '<div class="wb-filterbar"><label class="wb-filter-select"><span>聚焦人物</span><select id="people-character">' + charOptions + '</select></label><div class="wb-search"><span>' + ic('search', 15) + '</span><input id="people-q" type="search" value="' + esc(query) + '" placeholder="搜索追踪人物"></div><span class="wb-filter-count">' + trackedCharacters.length + ' 位追踪人物</span></div>' +
      '<section class="wb-section"><div class="wb-section-heading"><div><h3>追踪名单</h3><p>已分类人物跟随分类默认值；未分类旧人物沿用原标记。手动追踪或不追踪不会改写人物分类。</p></div><span class="wb-count">' + filteredTracked.length + ' / ' + trackedCharacters.length + ' 位</span></div>' + trackedPeopleHtml + '</section>' +
      '<section class="wb-section"><div class="wb-section-heading"><div><h3>当前状态' + (selectedChar ? ' · ' + currentFocusLabel : '') + '</h3><p>显示人物档案摘要及各状态维度最近一次记录；轨迹记录保留章节锚点和确认状态。</p></div><button class="btn btn-secondary btn-sm" id="people-state-new" type="button">记录变化</button></div>' + snapshotStatusHtml + '</section>' +
      '<section class="wb-section"><div class="wb-section-heading"><div><h3>状态变化历史</h3><p>仅显示追踪人物相关记录；关系变化单列，避免与一般状态混在一起。</p></div><span class="wb-count">' + statusHistory.length + ' 条</span></div>' + statusHistoryHtml + '</section>' +
      '<section class="wb-section"><div class="wb-section-heading"><div><h3>当前关系' + (selectedChar ? ' · ' + currentFocusLabel : '') + '</h3><p>合并查看明确登记关系与关系变化记录的最近状态；方向和关系类型分别保留。</p></div><span class="wb-count">' + (explicitRelations.length + currentRelationRecords.length) + ' 条</span></div>' + relationHtml + '</section>' +
      '<section class="wb-section"><div class="wb-section-heading"><div><h3>关系变化历史</h3><p>按人物对保留每次变化，不用最新关系覆盖过去的关系记录。</p></div><span class="wb-count">' + relationshipHistory.length + ' 条</span></div>' + relationshipHistoryHtml + '</section>';

    return {
      title: '人物看板',
      subtitle: '追踪人物的当前状态、关系与变化历史',
      html: html,
      mount: function (rootEl) {
        const addRelation = () => relationEditor('character', null, selected ? { fromType: 'character', fromId: selected } : { fromType: 'character' });
        rootEl.querySelector('#people-add-character')?.addEventListener('click', () => WB.Edit.character(null));
        rootEl.querySelector('#people-add-relation')?.addEventListener('click', addRelation);
        rootEl.querySelector('#people-add-state')?.addEventListener('click', () => stateEditor(selected, null));
        rootEl.querySelector('#people-state-new')?.addEventListener('click', () => stateEditor(selected, null));
        rootEl.querySelector('#people-character')?.addEventListener('change', (event) => { ui.character = event.target.value; ctx.render(); });
        rootEl.querySelector('#people-q')?.addEventListener('input', (event) => { ui.q = event.target.value; ctx.render(); });
        rootEl.querySelectorAll('[data-people-focus]').forEach((button) => button.addEventListener('click', () => {
          ui.character = button.dataset.peopleFocus;
          ctx.render();
        }));
        rootEl.querySelectorAll('[data-tracking-edit]').forEach((button) => button.addEventListener('click', () => {
          const character = (ctx.data.characters || []).find((item) => String(item.id) === String(button.dataset.trackingEdit));
          if (character) WB.Edit.character(character);
        }));
        rootEl.querySelectorAll('[data-state-edit]').forEach((button) => button.addEventListener('click', () => {
          const state = (ctx.data.characterStates || []).find((item) => String(item.id) === String(button.dataset.stateEdit));
          if (state) stateEditor(state.characterId, state);
        }));
        rootEl.querySelectorAll('[data-state-delete]').forEach((button) => button.addEventListener('click', async () => {
          const ok = await UI.confirm({ title: '移除状态变化', message: '确定移除这条人物状态变化？', confirmText: '移除', danger: true });
          if (ok) WB.Store.deleteCharacterState(button.dataset.stateDelete);
        }));
        bindRelationActions(rootEl, ctx);
      }
    };
  };
  function oldWorldAssociations(data, item) {
    const rows = [];
    (item.relatedEventIds || []).forEach((id) => {
      const ev = findEntity(data, 'event', id);
      if (ev) rows.push({ type: 'event', id: id, label: entityName('event', ev) });
    });
    (item.relatedCharacterIds || []).forEach((id) => {
      const char = findEntity(data, 'character', id);
      if (char) rows.push({ type: 'character', id: id, label: entityName('character', char) });
    });
    return rows;
  }

  Views.worldrelations = function (ctx) {
    const d = ctx.data;
    const ui = ctx.ui.worldrelations || (ctx.ui.worldrelations = { kind: 'all', q: '', object: '' });
    const routeObject = ctx.route.query && ctx.route.query.object ? String(ctx.route.query.object) : '';
    if (routeObject) ui.object = routeObject;
    const selectedObject = ui.object || '';
    const focusedObject = findEntity(d, 'world', selectedObject);
    const kinds = [['all', '全部世界对象'], ['world', '世界观'], ['setting', '设定规则']];
    const items = (d.world || []).filter((w) => (ui.kind === 'all' || w.kind === ui.kind) &&
      (!ui.q || U.includesText([w.title, w.category, w.summary, w.status, (w.points || []).join(' ')].join(' '), ui.q))
    );
    const allWorldRelations = allExplicitRelations(d).filter((r) => r.fromType === 'world' || r.toType === 'world');
    const explicit = allWorldRelations.filter((r) => !selectedObject ||
      (r.fromType === 'world' && r.fromId === selectedObject) || (r.toType === 'world' && r.toId === selectedObject)
    );
    const relationCards = explicit.length
      ? '<div class="wb-relation-list">' + explicit.map((r) => relationCard(d, r, { domain: 'world' })).join('') + '</div>'
      : '<div class="wb-empty-inline"><strong>还没有明确登记的世界关系。</strong><span>世界条目之间的“相关”不等于依赖、限制或因果；关系需要作者明确指定。</span></div>';

    const html =
      worldSubnav('worldrelations') +
      '<section class="wb-page-intro"><div><span class="eyebrow">世界 · 系统与关联</span><h2>' + (focusedObject ? esc(focusedObject.title) + ' 的关联网络' : '让规则、势力与故事互相可见') + '</h2><p>世界设定可以连接人物、规则与情节点；选定关系类型后，才能用于后续连续性检查。</p></div><div class="wb-intro-actions"><button class="btn btn-primary" id="world-add-relation" type="button">' + ic('link', 16) + ' 建立世界关系</button><button class="btn btn-secondary" id="world-add-entry" type="button">' + ic('plus', 16) + ' 新建世界对象</button></div></section>' +
      '<div class="wb-filterbar"><label class="wb-filter-select"><span>对象类别</span><select id="world-kind">' + kinds.map((x) => '<option value="' + x[0] + '"' + (ui.kind === x[0] ? ' selected' : '') + '>' + x[1] + '</option>').join('') + '</select></label><label class="wb-filter-select"><span>聚焦对象</span><select id="world-object"><option value="">查看全部关系</option>' + (d.world || []).map((w) => '<option value="' + esc(w.id) + '"' + (w.id === selectedObject ? ' selected' : '') + '>' + esc(w.title) + '</option>').join('') + '</select></label><div class="wb-search"><span>' + ic('search', 15) + '</span><input id="world-q" type="search" value="' + esc(ui.q || '') + '" placeholder="搜索世界对象与规则"></div></div>' +
      (selectedObject && !focusedObject ? '<div class="wb-empty-inline"><strong>选中的世界对象不存在。</strong><button class="btn btn-ghost btn-sm" type="button" id="world-clear-focus">清除聚焦</button></div>' : '') +
      '<section class="wb-section"><div class="wb-section-heading"><div><h3>' + (focusedObject ? esc(focusedObject.title) + ' · 关系' : '明确登记的关系') + '</h3><p>一条规则可以影响多个人物和情节点；一处地点也可以连接多条故事线。</p></div><span class="wb-count">' + explicit.length + ' 条关系</span></div>' + relationCards + '</section>' +
      '<section class="wb-section"><div class="wb-section-heading"><div><h3>世界对象</h3><p>' + items.length + ' 个对象 · 关系图按类型组织，不把设定堆成孤立条目。</p></div><div class="wb-inline-actions"><button class="btn btn-ghost btn-sm" id="world-add-setting" type="button">新建设定规则</button></div></div>' +
        (items.length ? '<div class="wb-world-grid">' + items.map((w) => {
          const legacy = oldWorldAssociations(d, w);
          const relationCount = explicit.filter((r) => (r.fromType === 'world' && r.fromId === w.id) || (r.toType === 'world' && r.toId === w.id)).length;
          return '<article class="wb-world-card' + (w.secret ? ' is-secret' : '') + '">' +
            '<a class="wb-world-main" href="#/world/' + esc(w.id) + '">' +
              '<div class="wb-world-top"><span class="wb-world-kind">' + esc(w.kind === 'setting' ? '设定规则' : '世界观') + ' · ' + esc(w.category || '未分类') + '</span>' +
              (w.secret ? '<span class="wb-secret">作者隐藏</span>' : '') + '</div>' +
              '<h4>' + esc(w.title) + '</h4><p>' + esc(U.truncate(w.summary || '', 120)) + '</p>' +
              '<span class="wb-world-meta">' + relationCount + ' 条明确关系 · ' + legacy.length + ' 条待分类关联</span>' +
            '</a>' +
            (legacy.length ? '<div class="wb-legacy-links"><span class="wb-mini-label">现有“关联”</span>' + legacy.slice(0, 5).map((x) => entityAnchor(d, x.type, x.id)).join('') + '</div>' : '') +
            '<div class="wb-inline-actions"><button class="btn btn-ghost btn-sm" type="button" data-world-focus="' + esc(w.id) + '">查看关联</button><button class="btn btn-ghost btn-sm" type="button" data-world-link="' + esc(w.id) + '">添加关系</button></div>' +
          '</article>';
        }).join('') + '</div>' : '<div class="wb-empty card"><div class="wb-empty-icon">' + ic('world', 23) + '</div><h3>还没有世界对象</h3><p>创建规则、地点、势力、能力或其他世界要素，再把它们连接到人物和故事。</p><button class="btn btn-primary" id="world-empty-new" type="button">创建第一个对象</button></div>') +
      '</section>';

    return {
      title: '世界关联网络',
      subtitle: '世界对象、规则与对人物和故事的作用关系',
      html: html,
      mount: function (rootEl) {
        rootEl.querySelector('#world-add-relation')?.addEventListener('click', () => relationEditor('world', null, { fromType: 'world' }));
        rootEl.querySelector('#world-add-entry')?.addEventListener('click', () => WB.Edit.world(null, 'world'));
        rootEl.querySelector('#world-add-setting')?.addEventListener('click', () => WB.Edit.world(null, 'setting'));
        rootEl.querySelector('#world-empty-new')?.addEventListener('click', () => WB.Edit.world(null, 'world'));
        rootEl.querySelector('#world-kind')?.addEventListener('change', (e) => { ui.kind = e.target.value; ctx.render(); });
        rootEl.querySelector('#world-object')?.addEventListener('change', (e) => { ui.object = e.target.value; ctx.render(); });
        rootEl.querySelector('#world-q')?.addEventListener('input', (e) => { ui.q = e.target.value; ctx.render(); });
        rootEl.querySelector('#world-clear-focus')?.addEventListener('click', () => { ui.object = ''; ctx.render(); });
        rootEl.querySelectorAll('[data-world-focus]').forEach((btn) => btn.addEventListener('click', () => { ui.object = btn.dataset.worldFocus; ctx.render(); }));
        rootEl.querySelectorAll('[data-world-link]').forEach((btn) => btn.addEventListener('click', () => relationEditor('world', null, { fromType: 'world', fromId: btn.dataset.worldLink })));
        bindRelationActions(rootEl, ctx);
      }
    };
  };

  function worldTaxonomy(data) {
    return typeof WB.getWorldTaxonomy === 'function' ? WB.getWorldTaxonomy(data) : (WB.WORLD_TAXONOMY || []);
  }

  function openWorldTaxonomyManager(ctx, focus) {
    const data = WB.Store.data || {};
    const taxonomy = worldTaxonomy(data);
    const preferred = focus || {};
    const domainOptions = taxonomy.map((domain) => '<option value="' + esc(domain.title) + '"' + (domain.title === preferred.domainTitle ? ' selected' : '') + '>' + esc(domain.title) + '</option>').join('');
    const groupOptions = (domainTitle, selected) => {
      const domain = taxonomy.find((item) => item.title === domainTitle);
      return (domain ? domain.groups : []).map((group) => '<option value="' + esc(group.title) + '"' + (group.title === selected ? ' selected' : '') + '>' + esc(group.title) + '</option>').join('');
    };
    const body = '<div class="wb-taxonomy-manager">' +
      '<p class="wb-taxonomy-intro">新增的目录会随作品数据保存，可继续同步到私有数据仓库。这里只增加分类框架，不会自动搬动或改写已有设定。</p>' +
      '<section class="wb-taxonomy-level"><div><span>一级</span><h4>领域</h4><p>例如：科技、宗教、生态。</p></div><div class="wb-taxonomy-form"><label class="fld"><span class="fld-label">领域名称</span><input id="wt-domain-title" type="text" placeholder="输入新领域名称"></label><label class="fld"><span class="fld-label">简短说明</span><input id="wt-domain-description" type="text" placeholder="可选"></label><label class="fld"><span class="fld-label">默认条目类型</span><select id="wt-domain-kind"><option value="world">世界观</option><option value="setting">设定规则</option></select></label><button class="btn btn-secondary btn-sm" type="button" data-world-taxonomy-add="domain">新增领域</button></div></section>' +
      '<section class="wb-taxonomy-level"><div><span>二级</span><h4>小类</h4><p>归属某个领域，便于继续细分。</p></div><div class="wb-taxonomy-form"><label class="fld"><span class="fld-label">所属领域</span><select id="wt-group-domain">' + domainOptions + '</select></label><label class="fld"><span class="fld-label">小类名称</span><input id="wt-group-title" type="text" placeholder="输入新小类名称"></label><button class="btn btn-secondary btn-sm" type="button" data-world-taxonomy-add="group">新增小类</button></div></section>' +
      '<section class="wb-taxonomy-level"><div><span>三级</span><h4>设定项</h4><p>用于条目中的快速补充字段。</p></div><div class="wb-taxonomy-form"><label class="fld"><span class="fld-label">所属领域</span><select id="wt-field-domain">' + domainOptions + '</select></label><label class="fld"><span class="fld-label">所属小类</span><select id="wt-field-group">' + groupOptions(preferred.domainTitle || (taxonomy[0] && taxonomy[0].title), preferred.groupTitle) + '</select></label><label class="fld"><span class="fld-label">设定项名称</span><input id="wt-field-title" type="text" placeholder="输入新设定项名称"></label><button class="btn btn-secondary btn-sm" type="button" data-world-taxonomy-add="field">新增设定项</button></div></section>' +
      '</div>';
    UI.modal({
      title: '管理世界观分类',
      subtitle: '可在三个层级分别增加目录项目',
      body: body,
      size: 'lg',
      footer: '<button type="button" class="btn btn-ghost" data-modal-close>完成</button>',
      onMount: function (modalEl) {
        const domainSelect = modalEl.querySelector('#wt-field-domain');
        const groupSelect = modalEl.querySelector('#wt-field-group');
        domainSelect?.addEventListener('change', () => {
          const old = groupSelect.value;
          groupSelect.innerHTML = groupOptions(domainSelect.value, old);
        });
        modalEl.addEventListener('click', (event) => {
          const button = event.target.closest('[data-world-taxonomy-add]');
          if (!button) return;
          const level = button.dataset.worldTaxonomyAdd;
          let entry, nextFocus;
          if (level === 'domain') {
            const title = String(modalEl.querySelector('#wt-domain-title').value || '').trim();
            entry = { level: level, title: title, description: modalEl.querySelector('#wt-domain-description').value, kind: modalEl.querySelector('#wt-domain-kind').value, icon: 'world' };
            nextFocus = { domainTitle: title };
          } else if (level === 'group') {
            const domainTitle = modalEl.querySelector('#wt-group-domain').value;
            const title = String(modalEl.querySelector('#wt-group-title').value || '').trim();
            entry = { level: level, domainTitle: domainTitle, title: title };
            nextFocus = { domainTitle: domainTitle, groupTitle: title };
          } else {
            const domainTitle = modalEl.querySelector('#wt-field-domain').value;
            const groupTitle = modalEl.querySelector('#wt-field-group').value;
            const title = String(modalEl.querySelector('#wt-field-title').value || '').trim();
            entry = { level: level, domainTitle: domainTitle, groupTitle: groupTitle, title: title };
            nextFocus = { domainTitle: domainTitle, groupTitle: groupTitle };
          }
          const result = WB.Store.addWorldTaxonomyCustom(entry);
          if (!result.ok) { UI.toast(result.error, 'err'); return; }
          UI.toast(level === 'domain' ? '已新增领域' : level === 'group' ? '已新增小类' : '已新增设定项');
          UI.closeModal();
          openWorldTaxonomyManager(ctx, nextFocus);
        });
      }
    });
  }

  function worldCategoryPath(domain, group) {
    return domain + ' / ' + group;
  }

  function worldCategoryDomain(category, domains) {
    return (domains || []).find((domain) => String(category || '').indexOf(domain.title + ' / ') === 0) || null;
  }

  function worldEntryCard(item, opts) {
    const options = opts || {};
    const points = (item.points || []).slice(0, 3);
    return '<article class="wb-world-entry-card' + (item.secret ? ' is-secret' : '') + '">' +
      '<a class="wb-world-entry-main" href="#/world/' + encodeURIComponent(item.id) + '">' +
        '<span class="wb-world-entry-kind">' + esc(item.category || '未分类') + '</span>' +
        '<h4>' + esc(item.title || '未命名条目') + '</h4>' +
        (item.summary ? '<p>' + esc(U.truncate(item.summary, 100)) + '</p>' : '') +
        (points.length ? '<div class="wb-world-entry-points">' + points.map((point) => '<span>' + esc(U.truncate(point, 28)) + '</span>').join('') + '</div>' : '') +
      '</a>' +
      '<div class="wb-world-entry-actions"><span class="wb-world-entry-status">' + esc(item.status || '方向待定') + '</span>' +
        (options.legacy ? '<button class="btn btn-ghost btn-sm" type="button" data-world-edit="' + esc(item.id) + '">整理分类</button>' : '') +
      '</div>' +
    '</article>';
  }

  Views.worldmap = function (ctx) {
    const d = ctx.data;
    const taxonomy = worldTaxonomy(d);
    const ui = ctx.ui.worldmap || (ctx.ui.worldmap = { domain: '', subcategory: '', q: '' });
    const query = ctx.route.query || {};
    if (Object.prototype.hasOwnProperty.call(query, 'domain')) ui.domain = String(query.domain || '');
    else { ui.domain = ''; ui.subcategory = ''; }
    if (Object.prototype.hasOwnProperty.call(query, 'subcategory')) ui.subcategory = String(query.subcategory || '');
    const domain = taxonomy.find((item) => item.title === ui.domain) || null;
    const allItems = d.world || [];
    const domainItems = domain ? allItems.filter((item) => worldCategoryDomain(item.category, [domain])) : [];
    const domainItemIds = new Set(domainItems.map((item) => item.id));
    const legacyItems = allItems.filter((item) => !domainItemIds.has(item.id) && !worldCategoryDomain(item.category, taxonomy));
    const activeGroup = domain && domain.groups.find((group) => group.title === ui.subcategory);
    const visibleItems = domainItems.filter((item) =>
      (!activeGroup || item.category === worldCategoryPath(domain.title, activeGroup.title)) &&
      (!ui.q || U.includesText([item.title, item.category, item.summary, (item.points || []).join(' ')].join(' '), ui.q))
    );
    const html = worldSubnav('worldmap') +
      '<section class="wb-page-intro wb-world-intro"><div><span class="eyebrow">世界 · 设定工作区</span><h2>' + (domain ? esc(domain.title) : '把世界拆成可整理的设定卡') + '</h2><p>' + (domain ? esc(domain.description) : '从基础信息、日常生活到地图与势力，按主题逐块搭建。每条只记一个重点。') + '</p></div>' +
        '<div class="wb-world-intro-actions"><button class="btn btn-secondary btn-sm" type="button" data-world-taxonomy-manage>' + ic('plus', 14) + ' 管理分类</button><div class="wb-world-intro-stats"><strong>' + allItems.length + '</strong><span>条已有设定</span></div></div></section>' +
      (domain ?
        '<div class="wb-world-domain-toolbar"><button class="btn btn-ghost btn-sm" type="button" id="world-back-domains">' + ic('arrowLeft', 14) + ' 全部领域</button><button class="btn btn-secondary btn-sm" type="button" data-world-taxonomy-manage>管理分类</button><div class="wb-search"><span>' + ic('search', 15) + '</span><input id="world-domain-q" type="search" value="' + esc(ui.q || '') + '" placeholder="搜本领域"></div></div>' +
        '<div class="wb-world-subcategories">' +
          '<button class="wb-world-subcategory' + (!activeGroup ? ' is-active' : '') + '" type="button" data-world-subcategory=""><strong>全部</strong><span>' + domainItems.length + '</span></button>' +
          domain.groups.map((group) => {
            const count = domainItems.filter((item) => item.category === worldCategoryPath(domain.title, group.title)).length;
            return '<button class="wb-world-subcategory' + (activeGroup === group ? ' is-active' : '') + '" type="button" data-world-subcategory="' + esc(group.title) + '"><strong>' + esc(group.title) + '</strong><span>' + count + '</span></button>';
          }).join('') +
        '</div>' +
        '<section class="wb-section"><div class="wb-section-heading"><div><h3>' + (activeGroup ? esc(activeGroup.title) : '该领域的设定') + '</h3><p>' + visibleItems.length + ' 条 · 点开卡片继续编辑，也可以先选上方小类。</p></div>' +
          (activeGroup ? '<button class="btn btn-primary btn-sm" type="button" id="world-add-current">' + ic('plus', 14) + ' 新建短设定</button>' : '') +
        '</div>' +
        (visibleItems.length ? '<div class="wb-world-entry-grid">' + visibleItems.map((item) => worldEntryCard(item)).join('') + '</div>' :
          '<div class="wb-world-empty"><span class="wb-world-empty-mark">' + esc(domain.title.slice(0, 1)) + '</span><div><strong>' + (activeGroup ? '这个小类还没有条目' : '这个领域还没有条目') + '</strong><p>选一个小类后，用几项短信息开始搭建；不需要一次写完整。</p></div></div>') +
        '</section>' +
        (activeGroup ? '' : '<section class="wb-world-section-prompts"><div class="wb-section-heading"><div><h3>从一个具体小类开始</h3><p>小类是快捷入口，不会替你补设定。</p></div></div><div class="wb-world-prompt-grid">' + domain.groups.map((group) => {
          const count = domainItems.filter((item) => item.category === worldCategoryPath(domain.title, group.title)).length;
          return '<button type="button" class="wb-world-prompt" data-world-pick-subcategory="' + esc(group.title) + '"><span class="wb-world-prompt-main"><strong>' + esc(group.title) + '</strong><small>' + esc(group.fields.slice(0, 3).join(' · ')) + '</small></span><span class="wb-world-prompt-count">' + count + ' 条</span></button>';
        }).join('') + '</div></section>')
      :
        '<section class="wb-world-domain-grid" aria-label="世界设定领域">' + taxonomy.map((item) => {
          const items = allItems.filter((entry) => worldCategoryDomain(entry.category, [item]));
          return '<button class="wb-world-domain-card" type="button" data-world-domain="' + esc(item.title) + '">' +
            '<span class="wb-world-domain-icon">' + ic(item.icon, 20) + '</span><span class="wb-world-domain-copy"><strong>' + esc(item.title) + '</strong><small>' + esc(item.description) + '</small></span><span class="wb-world-domain-count">' + items.length + '<small>条</small></span>' +
            '<span class="wb-world-domain-subcats">' + item.groups.map((group) => esc(group.title)).join(' · ') + '</span>' +
          '</button>';
        }).join('') + '</section>' +
        (legacyItems.length ? '<section class="wb-section wb-world-legacy"><div class="wb-section-heading"><div><h3>现有设定</h3><p>这些条目保留原分类；可以逐条整理，不会自动搬动。</p></div><span class="wb-count">' + legacyItems.length + ' 条</span></div><div class="wb-world-entry-grid">' + legacyItems.map((item) => worldEntryCard(item, { legacy: true })).join('') + '</div></section>' : '')
      );
    return {
      title: domain ? domain.title : '世界观总览',
      subtitle: '用交互式分类卡片逐步搭建世界设定',
      html: html,
      mount: function (rootEl) {
        rootEl.querySelectorAll('[data-world-taxonomy-manage]').forEach((button) => button.addEventListener('click', () => openWorldTaxonomyManager(ctx, domain ? { domainTitle: domain.title } : {})));
        rootEl.querySelectorAll('[data-world-domain]').forEach((button) => button.addEventListener('click', () => {
          ui.q = ''; location.hash = '#/worldmap?domain=' + encodeURIComponent(button.dataset.worldDomain);
        }));
        rootEl.querySelector('#world-back-domains')?.addEventListener('click', () => { ui.q = ''; location.hash = '#/worldmap'; });
        rootEl.querySelectorAll('[data-world-subcategory], [data-world-pick-subcategory]').forEach((button) => button.addEventListener('click', () => {
          const selected = button.dataset.worldSubcategory != null ? button.dataset.worldSubcategory : button.dataset.worldPickSubcategory;
          ui.q = '';
          location.hash = '#/worldmap?domain=' + encodeURIComponent(domain.title) + (selected ? '&subcategory=' + encodeURIComponent(selected) : '');
        }));
        rootEl.querySelector('#world-domain-q')?.addEventListener('input', (e) => { ui.q = e.target.value; ctx.render(); });
        rootEl.querySelector('#world-add-current')?.addEventListener('click', () => {
          const category = worldCategoryPath(domain.title, activeGroup.title);
          WB.Edit.world(null, domain.kind || 'world', category);
        });
        rootEl.querySelectorAll('[data-world-edit]').forEach((button) => button.addEventListener('click', () => {
          const item = allItems.find((entry) => entry.id === button.dataset.worldEdit);
          if (item) WB.Edit.world(item);
        }));
      }
    };
  };

  function clueRelations(data, type, id) {
    return allExplicitRelations(data).filter((r) =>
      (r.fromType === type && r.fromId === String(id)) ||
      (r.toType === type && r.toId === String(id))
    );
  }

  function clueRelationSummary(data, type, id, relation) {
    const clueIsFrom = relation.fromType === type && String(relation.fromId) === String(id);
    const otherType = clueIsFrom ? relation.toType : relation.fromType;
    const otherId = clueIsFrom ? relation.toId : relation.fromId;
    const other = findEntity(data, otherType, otherId);
    const otherName = entityName(otherType, other) || otherId;
    return clueIsFrom
      ? relationLabel(relation.type) + ' → ' + otherName
      : otherName + ' → ' + relationLabel(relation.type);
  }

  function clueEventIds(data, type, item) {
    const ids = new Set((item.eventIds || []).map(String));
    if (type === 'foreshadow' || type === 'revelation') {
      const field = type === 'foreshadow' ? 'foreshadows' : 'revelations';
      (data.events || []).forEach((event) => {
        if ((event[field] || []).some((id) => String(id) === String(item.id))) ids.add(String(event.id));
      });
    }
    return Array.from(ids);
  }

  function clueEventPath(data, event) {
    const phase = (data.phases || []).find((item) => String(item.id) === String(event.phase));
    const story = phase && (data.stories || []).find((item) => String(item.id) === String(phase.storyId));
    const volume = story && (data.volumes || []).find((item) => String(item.id) === String(story.volumeId));
    const parts = [];
    if (story) parts.push((volume ? volume.title + ' / ' : '') + story.title);
    if (phase) parts.push(phase.full || phase.name);
    (event.threads || []).forEach((id) => {
      const thread = findEntity(data, 'thread', id);
      if (thread) parts.push('故事线 · ' + thread.name);
    });
    return parts;
  }

  function clueRelatedIds(data, type, item, targetType) {
    const id = String(item && item.id || '');
    const ids = new Set();
    if (targetType === 'event') clueEventIds(data, type, item).forEach((value) => ids.add(String(value)));
    if (targetType === 'character') {
      (item.characterIds || []).forEach((value) => ids.add(String(value)));
      (item.relatedCharacterIds || []).forEach((value) => ids.add(String(value)));
    }
    if (targetType === 'story') {
      (item.storyIds || []).forEach((value) => ids.add(String(value)));
      if (item.storyId) ids.add(String(item.storyId));
      if (type === 'hook') (item.threadIds || []).forEach((threadId) => {
        const thread = findEntity(data, 'thread', threadId);
        (thread && thread.storyIds || []).forEach((storyId) => ids.add(String(storyId)));
      });
      clueEventIds(data, type, item).forEach((eventId) => {
        const event = findEntity(data, 'event', eventId);
        const phase = event && (data.phases || []).find((row) => String(row.id) === String(event.phase));
        if (phase && phase.storyId) ids.add(String(phase.storyId));
        (event && event.threads || []).forEach((threadId) => {
          const thread = findEntity(data, 'thread', threadId);
          (thread && thread.storyIds || []).forEach((storyId) => ids.add(String(storyId)));
        });
      });
    }
    allExplicitRelations(data).forEach((relation) => {
      const sourceIsItem = String(relation.fromId) === id && relation.fromType === type;
      const targetIsItem = String(relation.toId) === id && relation.toType === type;
      if (sourceIsItem && relation.toType === targetType) ids.add(String(relation.toId));
      if (targetIsItem && relation.fromType === targetType) ids.add(String(relation.fromId));
    });
    return ids;
  }

  function clueHasLink(data, row, targetType, targetId) {
    return clueRelatedIds(data, row.type, row.item, targetType).has(String(targetId));
  }

  function clueTaxonomySelect(id, label, options, disabled) {
    return '<label class="wb-filter-select"><span>' + esc(label) + '</span><select id="' + id + '"' + (disabled ? ' disabled' : '') + '>' + options + '</select></label>';
  }

  function clueCard(data, type, item) {
    const id = entityId(type, item);
    let status = item.status || '未定';
    let extra = '';
    let links = [];
    if (type === 'hook') {
      status = { open: '尚未回应', planned: '已规划回应', resolved: '已回应 / 回收', deferred: '有意延后' }[item.status] || status;
      extra = item.question || item.note || '';
      if (item.chapterNo) links.push('提出于第' + item.chapterNo + '章');
      if (item.payoffChapterNo) links.push('计划第' + item.payoffChapterNo + '章回应');
    } else if (type === 'foreshadow') {
      extra = item.clue || item.surface || '';
      if (item.plannedChapter) links.push('计划第' + item.plannedChapter + '章揭露');
      if (item.resolved) links.push('已回收');
    } else if (type === 'revelation') {
      extra = item.truth || '';
      if (item.plannedChapter) links.push('计划第' + item.plannedChapter + '章揭露');
    } else {
      extra = item.detail || '';
      if (item.priority) links.push(item.priority + '优先级');
      status = { open: '待定', resolved: '已解决', parked: '暂缓' }[item.status] || status;
    }
    const route = '#/clues?focus=' + encodeURIComponent(id);
    const rels = clueRelations(data, type, id);
    const associatedIds = type === 'foreshadow' || type === 'revelation' || type === 'question' ? clueEventIds(data, type, item) : [];
    const associatedEvents = associatedIds.map((eventId) => findEntity(data, 'event', eventId)).filter(Boolean);
    const tags = WB.NarrativeClassification.tags(item);
    const classification = type === 'question' ? '' : [item.category, item.subcategory].filter(Boolean).map((text) => '<span>' + esc(text) + '</span>').join('') + tags.map((tag) => '<span class="is-tag">#' + esc(tag) + '</span>').join('');
    return '<article class="wb-clue-card">' +
      '<a class="wb-clue-main" href="' + route + '">' +
        '<div class="wb-clue-top"><span class="wb-clue-kind">' + esc((ENTITY_TYPES.find((x) => x.id === type) || {}).label) + '</span><span class="wb-status wb-status-' + esc(item.status || 'pending') + '">' + esc(status) + '</span></div>' +
        '<h4>' + esc(entityName(type, item)) + '</h4>' +
        (extra ? '<p>' + esc(U.truncate(extra, 120)) + '</p>' : '') +
        (classification ? '<div class="wb-clue-taxonomy">' + classification + '</div>' : '') +
        (links.length ? '<div class="wb-clue-meta">' + links.map((x) => '<span>' + esc(x) + '</span>').join('') + '</div>' : '') +
      '</a>' +
      (associatedEvents.length ? '<div class="wb-clue-lineage"><span class="wb-mini-label">关联路径 · 故事 → 情节点</span>' + associatedEvents.map((event) => {
        const path = clueEventPath(data, event);
        return '<div class="wb-clue-path-row"><div>' + (path.length ? path.map((part) => '<span>' + esc(part) + '</span>').join('<i aria-hidden="true">›</i>') : '<span>尚未归入故事 / 故事线</span>') + '</div>' + entityAnchor(data, 'event', event.id) + '</div>';
      }).join('') + '</div>' : '') +
      (rels.length ? '<div class="wb-card-relations">' + rels.map((r) => '<span>' + esc(clueRelationSummary(data, type, id, r)) + '</span>').join('') + '</div>' : '') +
      (type === 'hook' && item.threadIds && item.threadIds.length ? '<div class="wb-plot-lines">' + item.threadIds.map((threadId) => { const t = findEntity(data, 'thread', threadId); return t ? '<span class="wb-line-chip" style="--line-color:' + esc(t.color || '#9b8a69') + '">' + esc(t.name) + '</span>' : ''; }).join('') + '</div>' : '') +
      '<div class="wb-clue-actions"><button class="btn btn-ghost btn-sm" type="button" data-clue-rel="' + esc(type) + '" data-clue-id="' + esc(id) + '">' + (type === 'question' ? '记录问题回应' : '连接对象') + '</button><button class="btn btn-ghost btn-sm" type="button" data-clue-knows="' + esc(type) + '" data-clue-id="' + esc(id) + '">记录知情者</button>' +
        '<button class="btn btn-ghost btn-sm" type="button" data-clue-edit="' + esc(type) + '" data-clue-id="' + esc(id) + '">编辑</button>' +
        '<button class="btn btn-ghost btn-sm btn-danger-text" type="button" data-clue-delete="' + esc(type) + '" data-clue-id="' + esc(id) + '">移除</button>' +
      '</div>' +
    '</article>';
  }

  Views.clues = function (ctx) {
    const d = ctx.data;
    const ui = ctx.ui.clues || (ctx.ui.clues = { filter: 'all', q: '', category: '', subcategory: '', status: '', recovery: '', storyId: '', characterId: '', eventId: '' });
    const q = ui.q || '';
    const focusId = ctx.focus || '';
    const activeFilter = focusId ? 'all' : ui.filter;
    const category = ui.category || '';
    const subcategory = ui.subcategory || '';
    const taxonomy = WB.getNarrativeTaxonomy('clue', d);
    const activeCategory = taxonomy.find((item) => item.title === category);
    const categoryOptions = '<option value="">全部一级分类</option>' + taxonomy.map((item) => '<option value="' + esc(item.title) + '"' + (category === item.title ? ' selected' : '') + '>' + esc(item.title) + '</option>').join('');
    const subcategoryOptions = '<option value="">全部二级分类</option>' + (activeCategory ? activeCategory.subcategories : []).map((item) => '<option value="' + esc(item) + '"' + (subcategory === item ? ' selected' : '') + '>' + esc(item) + '</option>').join('');
    const hooks = d.hooks || [];
    const candidates = [
      ...hooks.map((x) => ({ type: 'hook', item: x })),
      ...(d.foreshadows || []).map((x) => ({ type: 'foreshadow', item: x })),
      ...(d.revelations || []).map((x) => ({ type: 'revelation', item: x })),
      ...(d.openQuestions || []).map((x) => ({ type: 'question', item: x }))
    ];
    const statuses = Array.from(new Set(candidates.map((row) => String(row.item.status || '')).filter(Boolean)));
    const statusLabels = { open: '待回应 / 待定', planned: '已规划回应', resolved: '已回应 / 已解决', deferred: '有意延后', parked: '暂缓' };
    const statusOptions = '<option value="">全部状态</option>' + statuses.map((value) => '<option value="' + esc(value) + '"' + (ui.status === value ? ' selected' : '') + '>' + esc(statusLabels[value] || value) + '</option>').join('');
    const storyOptions = '<option value="">全部故事</option>' + (d.stories || []).map((story) => '<option value="' + esc(story.id) + '"' + (String(ui.storyId) === String(story.id) ? ' selected' : '') + '>' + esc(story.title || story.name || story.id) + '</option>').join('');
    const characterOptions = '<option value="">全部人物</option>' + (d.characters || []).map((character) => '<option value="' + esc(character.id) + '"' + (String(ui.characterId) === String(character.id) ? ' selected' : '') + '>' + esc(character.name || character.id) + '</option>').join('');
    const eventOptions = '<option value="">全部情节点</option>' + (d.events || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0)).map((event) => '<option value="' + esc(event.id) + '"' + (String(ui.eventId) === String(event.id) ? ' selected' : '') + '>' + esc(entityName('event', event)) + '</option>').join('');
    const allItems = candidates.filter((row) => activeFilter === 'all' || row.type === activeFilter)
      .filter((row) => !focusId || String(row.item.id) === String(focusId))
      .filter((row) => !category || (row.type !== 'question' && row.item.category === category))
      .filter((row) => !subcategory || (row.type !== 'question' && row.item.subcategory === subcategory))
      .filter((row) => !ui.status || String(row.item.status || '') === ui.status)
      .filter((row) => !ui.recovery || (row.type === 'foreshadow' && Boolean(row.item.resolved) === (ui.recovery === 'resolved')))
      .filter((row) => !ui.storyId || clueHasLink(d, row, 'story', ui.storyId))
      .filter((row) => !ui.characterId || clueHasLink(d, row, 'character', ui.characterId))
      .filter((row) => !ui.eventId || clueHasLink(d, row, 'event', ui.eventId))
      .filter((row) => !q || U.includesText([entityName(row.type, row.item), row.item.title, row.item.question, row.item.truth, row.item.clue, row.item.surface, row.item.detail, row.item.category, row.item.subcategory, WB.NarrativeClassification.tags(row.item).join(' ')].join(' '), q));

    const filters = [['all','全部'],['hook','钩子'],['foreshadow','伏笔'],['revelation','揭露'],['question','待定问题']].map((x) =>
      '<button class="wb-filter-chip' + (activeFilter === x[0] ? ' is-active' : '') + '" type="button" data-clue-filter="' + x[0] + '">' + x[1] + '</button>'
    ).join('');
    const html =
      cluesSubnav('clues') +
      '<section class="wb-page-intro"><div><span class="eyebrow">线索 · 信息流动</span><h2>看见信息如何埋设、揭示和回收</h2><p>伏笔、钩子和谜团各自有不同生命周期；作者真相、人物所知和读者所知也可以分层管理。</p></div><div class="wb-intro-actions"><button class="btn btn-secondary" type="button" data-manage-narrative-taxonomy="clue">管理线索分类</button><button class="btn btn-primary" id="clue-new-hook" type="button">' + ic('plus', 16) + ' 新增钩子</button><details class="wb-subnav-more"><summary>新增其他对象</summary><div class="wb-subnav-pop"><button type="button" data-new-clue="foreshadow">新建伏笔</button><button type="button" data-new-clue="revelation">新建信息揭露</button><button type="button" data-new-clue="question">新建待定问题</button></div></details>' + (focusId ? '<a class="btn btn-ghost" href="#/clues">显示全部</a>' : '') + '</div></section>' +
      '<div class="wb-filterbar"><div class="wb-filter-chips">' + filters + '</div>' +
        clueTaxonomySelect('clue-category', '一级分类', categoryOptions, false) +
        clueTaxonomySelect('clue-subcategory', '二级分类', subcategoryOptions, !category) +
        clueTaxonomySelect('clue-status', '记录状态', statusOptions, false) +
        clueTaxonomySelect('clue-recovery', '伏笔回收', '<option value="">全部回收状态</option><option value="unresolved"' + (ui.recovery === 'unresolved' ? ' selected' : '') + '>尚未回收</option><option value="resolved"' + (ui.recovery === 'resolved' ? ' selected' : '') + '>已回收</option>', false) +
        clueTaxonomySelect('clue-story', '故事', storyOptions, false) +
        clueTaxonomySelect('clue-character', '人物', characterOptions, false) +
        clueTaxonomySelect('clue-event', '情节点', eventOptions, false) +
        '<div class="wb-search"><span>' + ic('search', 15) + '</span><input id="clue-q" type="search" value="' + esc(q) + '" placeholder="搜索标题、内容、分类、标签"></div>' +
        '<button class="btn btn-ghost btn-sm" type="button" id="clue-reset-filters">重置筛选</button></div>' +
      '<section class="wb-section"><div class="wb-section-heading"><div><h3>线索与信息对象</h3><p>选择对象后查看它关联的故事线、人物、章节和情节点。</p></div><span class="wb-count">' + allItems.length + ' 项</span></div>' +
        (allItems.length ? '<div class="wb-clue-grid">' + allItems.map((x) => clueCard(d, x.type, x.item)).join('') + '</div>' : '<div class="wb-empty card"><div class="wb-empty-icon">' + ic('spark', 23) + '</div><h3>当前还没有这类线索</h3><p>可以先创建钩子，或从原始资料导入后逐步补充线索关系。</p><button class="btn btn-primary" id="clue-empty-hook" type="button">新建钩子 / 悬念</button></div>') +
      '</section>';

    return {
      title: '线索与信息差',
      subtitle: '伏笔、钩子、揭露与人物 / 读者所知',
      html: html,
      mount: function (rootEl) {
        rootEl.querySelector('#clue-new-hook')?.addEventListener('click', () => hookEditor(null));
        rootEl.querySelector('#clue-empty-hook')?.addEventListener('click', () => hookEditor(null));
        rootEl.querySelector('[data-manage-narrative-taxonomy="clue"]')?.addEventListener('click', () => WB.openNarrativeClassificationManager('clue'));
        rootEl.querySelectorAll('[data-new-clue]').forEach((btn) => btn.addEventListener('click', () => {
          if (btn.dataset.newClue === 'foreshadow') WB.Edit.foreshadow(null);
          else if (btn.dataset.newClue === 'revelation') WB.Edit.revelation(null);
          else if (btn.dataset.newClue === 'question') WB.Edit.question(null);
        }));
        rootEl.querySelector('#clue-q')?.addEventListener('input', (e) => { ui.q = e.target.value; ctx.render(); });
        rootEl.querySelector('#clue-category')?.addEventListener('change', (e) => { ui.category = e.target.value; ui.subcategory = ''; ctx.render(); });
        rootEl.querySelector('#clue-subcategory')?.addEventListener('change', (e) => { ui.subcategory = e.target.value; ctx.render(); });
        rootEl.querySelector('#clue-status')?.addEventListener('change', (e) => { ui.status = e.target.value; ctx.render(); });
        rootEl.querySelector('#clue-recovery')?.addEventListener('change', (e) => { ui.recovery = e.target.value; ctx.render(); });
        rootEl.querySelector('#clue-story')?.addEventListener('change', (e) => { ui.storyId = e.target.value; ctx.render(); });
        rootEl.querySelector('#clue-character')?.addEventListener('change', (e) => { ui.characterId = e.target.value; ctx.render(); });
        rootEl.querySelector('#clue-event')?.addEventListener('change', (e) => { ui.eventId = e.target.value; ctx.render(); });
        rootEl.querySelector('#clue-reset-filters')?.addEventListener('click', () => {
          Object.assign(ui, { filter: 'all', q: '', category: '', subcategory: '', status: '', recovery: '', storyId: '', characterId: '', eventId: '' });
          if (focusId) ctx.navigate('#/clues');
          else ctx.render();
        });
        rootEl.querySelectorAll('[data-clue-filter]').forEach((btn) => btn.addEventListener('click', () => {
          ui.filter = btn.dataset.clueFilter;
          if (focusId) ctx.navigate('#/clues');
          else ctx.render();
        }));
        rootEl.querySelectorAll('[data-clue-rel]').forEach((btn) => btn.addEventListener('click', () => {
          const type = btn.dataset.clueRel, id = btn.dataset.clueId;
          if (type === 'question') relationEditor('clue', null, { fromType: 'event', toType: 'question', toId: id });
          else relationEditor('clue', null, { fromType: type, fromId: id });
        }));
        rootEl.querySelectorAll('[data-clue-knows]').forEach((btn) => btn.addEventListener('click', () => {
          relationEditor('clue', null, { fromType: 'reader', toType: btn.dataset.clueKnows, toId: btn.dataset.clueId });
        }));
        rootEl.querySelectorAll('[data-clue-edit]').forEach((btn) => btn.addEventListener('click', () => {
          const type = btn.dataset.clueEdit, id = btn.dataset.clueId;
          if (type === 'hook') {
            const hook = hooks.find((x) => x.id === id);
            if (hook) hookEditor(hook);
          } else if (type === 'foreshadow') {
            const item = (ctx.data.foreshadows || []).find((x) => x.id === id);
            if (item) WB.Edit.foreshadow(item);
          } else if (type === 'revelation') {
            const item = (ctx.data.revelations || []).find((x) => x.id === id);
            if (item) WB.Edit.revelation(item);
          } else if (type === 'question') {
            const item = (ctx.data.openQuestions || []).find((x) => x.id === id);
            if (item) WB.Edit.question(item);
          }
        }));
        rootEl.querySelectorAll('[data-clue-delete]').forEach((btn) => btn.addEventListener('click', async () => {
          const type = btn.dataset.clueDelete, id = btn.dataset.clueId;
          const ok = await UI.confirm({ title: '移除线索对象', message: '确定移除此对象？', detail: '它关联的关系也会一并移除；其他对象不会删除。', confirmText: '移除', danger: true });
          if (!ok) return;
          if (type === 'hook') WB.Store.deleteHook(id);
          else if (type === 'foreshadow') WB.Store.deleteForeshadow(id);
          else if (type === 'revelation') WB.Store.deleteRevelation(id);
          else if (type === 'question') WB.Store.deleteQuestion(id);
        }));
        bindRelationActions(rootEl, ctx);
      }
    };
  };

  Views.continuity = function (ctx) {
    const d = ctx.data;
    const relations = allExplicitRelations(d);
    const events = d.events || [];
    const eventIds = new Set(events.map((event) => String(event.id)));
    const invalidRelations = relations.filter((r) =>
      !findEntity(d, r.fromType, r.fromId) || !findEntity(d, r.toType, r.toId)
    );
    const invalidRanges = relations.filter((r) =>
      r.startChapter && r.endChapter && Number(r.startChapter) > Number(r.endChapter)
    );
    const openQuestions = (d.openQuestions || []).filter((item) => !item.status || item.status === 'open');
    const unresolvedForeshadows = (d.foreshadows || []).filter((item) => !item.resolved);
    const unplannedRevelations = (d.revelations || []).filter((item) => !item.plannedChapter && !(item.eventIds || []).length);
    const unresolvedHooks = (d.hooks || []).filter((item) => item.status !== 'resolved');
    const unanchoredStates = (d.characterStates || []).filter((s) => !s.chapterNo && !s.eventId);
    const brokenRefs = new Map();
    let brokenRefCount = 0;
    const addBrokenRef = (key, label, href, detail) => {
      brokenRefCount += 1;
      if (!brokenRefs.has(key)) brokenRefs.set(key, { label: label, href: href, details: [], count: 0 });
      const group = brokenRefs.get(key);
      group.count += 1;
      if (detail && group.details.length < 5) group.details.push(detail);
    };
    [['foreshadow', d.foreshadows || []], ['revelation', d.revelations || []], ['question', d.openQuestions || []]].forEach(([type, items]) => {
      items.forEach((item) => (item.eventIds || []).forEach((eventId) => {
        if (!eventIds.has(String(eventId))) addBrokenRef('event:' + eventId, '缺失情节点 · ' + eventId, '#/story', entityName(type, item));
      }));
    });
    events.forEach((event) => {
      (event.foreshadows || []).forEach((id) => { if (!findEntity(d, 'foreshadow', id)) addBrokenRef('foreshadow:' + id, '缺失伏笔 · ' + id, entityHref('event', event.id), entityName('event', event)); });
      (event.revelations || []).forEach((id) => { if (!findEntity(d, 'revelation', id)) addBrokenRef('revelation:' + id, '缺失信息揭露 · ' + id, entityHref('event', event.id), entityName('event', event)); });
    });
    const pendingCount = openQuestions.length + unresolvedForeshadows.length + unplannedRevelations.length + unresolvedHooks.length;
    const brokenCount = invalidRelations.length + brokenRefCount;
    const anchoredEvents = events.filter((event) => event.chapterNo || event.chapter || (event.storyTime && (event.storyTime.startDay != null || event.storyTime.startLabel || event.storyTime.startSlot)));
    const hasTimeAnchors = Boolean((d.chapters || []).length || anchoredEvents.length);
    const followupCards = [
      ...openQuestions.map((item) => ({ type: 'question', item: item, reason: '待作者决定' })),
      ...unresolvedForeshadows.map((item) => ({ type: 'foreshadow', item: item, reason: item.plannedChapter ? '计划第' + item.plannedChapter + '章推进' : '尚未标记为已回收' })),
      ...unplannedRevelations.map((item) => ({ type: 'revelation', item: item, reason: '尚未关联揭露情节点或计划章节' })),
      ...unresolvedHooks.map((item) => ({ type: 'hook', item: item, reason: item.question || '悬念尚未标记为已回应' }))
    ].map((row) => '<article class="wb-check-item"><strong>' + esc(entityName(row.type, row.item)) + '</strong><span>' + esc(row.reason) + '</span><a href="' + entityHref(row.type, row.item.id) + '">打开记录 →</a></article>');
    const dataIssues = [
      ...invalidRelations.map((relation) => relationCard(d, relation, { actions: false })),
      ...Array.from(brokenRefs.values()).map((item) => '<article class="wb-check-item"><strong>' + esc(item.label) + ' · ' + item.count + ' 条引用</strong><span>受影响记录：' + esc(item.details.join('、') || '对象引用') + (item.count > item.details.length ? ' 等' : '') + '</span><a href="' + item.href + '">查看相关对象 →</a></article>')
    ];
    const followupHtml = followupCards.length ? '<div class="wb-check-list">' + followupCards.join('') + '</div>' : '<div class="wb-check-clear wb-check-neutral"><span>—</span>目前没有明确标记的创作待办；不代表剧情已完成检查。</div>';
    const issueHtml = dataIssues.length ? '<div class="wb-check-list">' + dataIssues.join('') + '</div>' : '<div class="wb-check-clear wb-check-neutral"><span>—</span>没有发现已登记关系或引用中的断链。</div>';
    const timeHtml = (invalidRanges.length || unanchoredStates.length)
      ? '<div class="wb-check-list">' + invalidRanges.map((relation) => '<article class="wb-check-item"><strong>' + esc(relationLabel(relation.type)) + '</strong><span>章节范围倒置：' + esc(relation.startChapter) + ' → ' + esc(relation.endChapter) + '</span></article>').join('') + unanchoredStates.map((state) => '<article class="wb-check-item"><strong>' + esc(entityName('character', findEntity(d, 'character', state.characterId))) + ' · ' + esc(characterStateDimensionLabel(d, state, state.characterId)) + '</strong><span>' + esc(state.before || '未记录') + ' → ' + esc(state.after || '未记录') + ' · 缺少章节或情节点锚点</span></article>').join('') + '</div>'
      : '<div class="wb-check-clear wb-check-neutral"><span>—</span>' + (hasTimeAnchors ? '当前没有发现明确的章节范围倒置。' : '尚无章节或有日期的情节点，时序暂不可判断；这是信息不足，不是检查通过。') + '</div>';
    const html =
      cluesSubnav('continuity') +
      '<section class="wb-page-intro"><div><span class="eyebrow">线索 · 创作检查台</span><h2>把待推进内容和数据问题分开看</h2><p>待办是创作提醒，断链是结构问题；时序只有在已有章节或日期锚点时才可核对。这里不判断剧情对错。</p></div></section>' +
      '<div class="wb-audit-stats"><article><small>创作待处理</small><strong>' + pendingCount + '</strong><span>问题、伏笔、揭露与悬念；不是错误数</span></article><article><small>数据断链</small><strong>' + brokenCount + '</strong><span>无效关系或失效的事件引用</span></article><article><small>时序检查</small><strong>' + (hasTimeAnchors ? '可核对' : '暂不可判') + '</strong><span>' + (hasTimeAnchors ? anchoredEvents.length + ' 个情节点含时间锚点' : '缺少章节或日期锚点') + '</span></article></div>' +
      '<section class="wb-audit-section"><div class="wb-section-heading"><div><h3>创作待处理</h3><p>按已有状态列出，逐条进入记录修改；未回收不等于有误。</p></div><span class="wb-count">' + pendingCount + '</span></div>' + followupHtml + '</section>' +
      '<section class="wb-audit-section"><div class="wb-section-heading"><div><h3>数据断链与范围问题</h3><p>只报告当前数据中可以明确验证的引用和章节范围。</p></div><span class="wb-count">' + brokenCount + '</span></div>' + issueHtml + '</section>' +
      '<section class="wb-audit-section"><div class="wb-section-heading"><div><h3>时序与人物变化</h3><p>没有锚点时标记为暂不可判断，不显示为通过。</p></div><span class="wb-count">' + (invalidRanges.length + unanchoredStates.length) + '</span></div>' + timeHtml + '</section>';
    return { title: '检查台', subtitle: '创作待办、数据断链与时序可判断性', html: html, mount: function (rootEl) { bindRelationActions(rootEl, ctx); } };
  };

  Views.overview = function (ctx) {
    const d = ctx.data;
    const relationCount = (d.relationships || []).length;
    const openQuestions = (d.openQuestions || []).filter((q) => !q.status || q.status === 'open').length;
    const openHooks = (d.hooks || []).filter((h) => h.status !== 'resolved').length;
    const cards = [
      { href: '#/story', icon: 'threads', title: '故事网络', metric: (d.threads || []).length + ' 条故事线', detail: (d.volumes || []).length + ' 卷 · ' + (d.stories || []).length + ' 故事 · ' + (d.phases || []).length + ' 阶段 · ' + (d.events || []).length + ' 个情节点', tone: 'gold' },
      { href: '#/people', icon: 'characters', title: '人物关系', metric: (d.characters || []).length + ' 位人物', detail: (d.characterStates || []).length + ' 条状态变化 · ' + relationCount + ' 条明确关系', tone: 'blue' },
      { href: '#/worldmap', icon: 'world', title: '世界观总览', metric: (d.world || []).length + ' 条已有设定', detail: '按生活、地理、势力等领域搭建设定', tone: 'green' },
      { href: '#/clues', icon: 'spark', title: '线索与信息差', metric: (d.foreshadows || []).length + ' 条伏笔 · ' + (d.hooks || []).length + ' 个钩子', detail: openQuestions + ' 个待定问题 · ' + openHooks + ' 个未回应悬念', tone: 'purple' }
    ];
    const cardsHtml = cards.map((c) =>
      '<a class="wb-home-card tone-' + c.tone + '" href="' + c.href + '">' +
        '<span class="wb-home-icon">' + ic(c.icon, 19) + '</span><span class="wb-home-title">' + esc(c.title) + '</span>' +
        '<strong>' + esc(c.metric) + '</strong><small>' + esc(c.detail) + '</small><span class="wb-home-arrow">打开关系视图 →</span>' +
      '</a>'
    ).join('');
    const mainThread = (d.threads || []).find((t) => t.type === 'main') || (d.threads || [])[0];
    const mainEvents = mainThread ? (mainThread.eventIds || []).map((id) => findEntity(d, 'event', id)).filter(Boolean) : [];
    const recentStates = (d.characterStates || []).slice().sort((a, b) => Number(b.chapterNo || 0) - Number(a.chapterNo || 0)).slice(0, 3);
    const statusLine = d.meta.statusLine || '';
    const html =
      '<section class="wb-home-hero card"><div><span class="eyebrow">作品关系工作台</span><h2>' + esc(d.meta.title || '未命名作品') + '</h2>' +
        (statusLine ? '<p>' + esc(statusLine) + '</p>' : '<p>从故事线、人物、世界对象或线索开始；所有关系都可以逐步补充。</p>') +
      '</div><div class="wb-home-actions"><a class="btn btn-primary" href="#/story">' + ic('graph', 16) + ' 打开故事网络</a><a class="btn btn-secondary" href="#/data">' + ic('cloud', 16) + ' 数据与同步</a></div></section>' +
      '<section class="wb-home-grid" aria-label="创作关系入口">' + cardsHtml + '</section>' +
      '<div class="wb-home-columns">' +
        '<section class="wb-home-panel"><div class="wb-section-heading"><div><h3>故事线交汇</h3><p>从主线或任一条故事线继续整理关系。</p></div><a class="wb-text-link" href="#/story">查看全部 →</a></div>' +
          (mainThread ? '<a class="wb-main-thread" href="#/story"><span class="wb-line-chip" style="--line-color:' + esc(mainThread.color || '#9b8a69') + '">' + esc(mainThread.typeLabel || '主线') + '</span><strong>' + esc(mainThread.name) + '</strong><small>' + esc(U.truncate(mainThread.summary || '', 105)) + '</small><span>' + mainEvents.length + ' 个情节点</span></a>' : '<div class="wb-empty-inline"><strong>还没有故事线</strong><a href="#/story">建立第一条故事线</a></div>') +
        '</section>' +
        '<section class="wb-home-panel"><div class="wb-section-heading"><div><h3>需要继续整理</h3><p>只呈现明确标记的待办，不代替作者做剧情判断。</p></div><a class="wb-text-link" href="#/continuity">打开检查台 →</a></div>' +
          (recentStates.length ? '<div class="wb-state-mini">' + recentStates.map((s) => '<a href="#/people"><strong>' + esc(entityName('character', findEntity(d, 'character', s.characterId))) + '</strong><span>' + esc(characterStateDimensionLabel(d, s, s.characterId)) + ' · ' + esc(s.before || '未记录') + ' → ' + esc(s.after || '未记录') + '</span></a>').join('') + '</div>' :
            '<div class="wb-empty-inline"><strong>状态轨迹待建立</strong><span>创建人物后，可以记录某个节点前后的目标、立场、能力或所知变化。</span><a href="#/people">打开人物关系 →</a></div>') +
        '</section>' +
      '</div>' +
      '<section class="wb-home-foot"><span>' + ic('link', 16) + '</span><p>故事线、人物、世界规则与线索共用同一套对象关系。添加一次关系，就能在对应的多个视图中查看。</p><button class="btn btn-ghost btn-sm" id="home-add-relation" type="button">建立一条关系</button></section>';

    return {
      title: '总览',
      subtitle: '故事、人物、世界与线索的关系工作台',
      html: html,
      mount: function (rootEl) {
        rootEl.querySelector('#home-add-relation')?.addEventListener('click', () => relationEditor('all', null, {}));
      }
    };
  };

  function addSubnav(viewName, createNav) {
    const original = Views[viewName];
    if (typeof original !== 'function') return;
    Views[viewName] = function (ctx) {
      const view = original(ctx);
      if (!view || typeof view.html !== 'string') return view;
      return Object.assign({}, view, { html: createNav(ctx) + view.html });
    };
  }

  [
    ['threads', () => storySubnav('threads')],
    ['events', () => storySubnav('events')],
    ['event', () => storySubnav('events')],
    ['graph', () => storySubnav('graph')],
    ['timeline', () => storySubnav('timeline')],
    ['chapters', () => storySubnav('chapters')],
    ['purposes', () => storySubnav('purposes')],
    ['participants', () => storySubnav('participants')],
    ['observers', () => storySubnav('observers')],
    ['effects', () => storySubnav('effects')],
    ['consequences', () => storySubnav('consequences')],
    ['characters', () => personSubnav('characters')],
    ['character', () => personSubnav('characters')],
    ['world', (ctx) => worldSubnav(ctx.route && ctx.route.from === 'settings' ? 'settings' : 'world')],
    ['settings', () => worldSubnav('settings')],
    ['foreshadows', () => cluesSubnav('foreshadows')],
    ['revelations', () => cluesSubnav('revelations')],
    ['questions', () => cluesSubnav('questions')]
  ].forEach((item) => addSubnav(item[0], item[1]));

  WB.RelationTypes = RELATION_TYPES;
  WB.openRelationEditor = relationEditor;
  WB.openAbilityRelationEditor = abilityRelationEditor;
  WB.openCharacterStateEditor = stateEditor;
  WB.openHookEditor = hookEditor;
  WB.openPhaseEditor = phaseEditor;
})(typeof window !== 'undefined' ? window : globalThis);
