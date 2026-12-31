(function (root) {
  'use strict';
  const WB = root.WB = root.WB || {};
  const U = WB.U;
  const UI = WB.UI;
  const esc = U.esc;

  // Legacy compatibility only; new UI grouping and defaults use tracking/category helpers below.
  function isCoreCharacter(character) {
    if (!character) return false;
    const category = String(character.category || '').trim();
    return category ? category === '主角' || category === '核心角色' : Boolean(character.core);
  }
  WB.isCoreCharacter = isCoreCharacter;

  const TRACKED_BY_DEFAULT = new Set(['主角', '核心角色', '重要配角', '主要配角', '关键配角']);
  function characterTrackingMode(character) {
    const mode = String(character && character.trackingMode || '').trim();
    if (mode === 'on' || mode === 'off' || mode === 'auto') return mode;
    if (character && typeof character.tracking === 'boolean') return character.tracking ? 'on' : 'off';
    return 'auto';
  }
  function isCharacterTracked(character) {
    if (!character) return false;
    const mode = characterTrackingMode(character);
    if (mode === 'on') return true;
    if (mode === 'off') return false;
    const category = String(character.category || '').trim();
    if (!category) return Boolean(character.core); // Keep the old explicit flag for unclassified records.
    return TRACKED_BY_DEFAULT.has(category);
  }
  WB.characterTrackingMode = characterTrackingMode;
  WB.isCharacterTracked = isCharacterTracked;

  function fld(label, control, hint, cls) {
    return '<label class="fld ' + (cls || '') + '"><span class="fld-label">' + esc(label) + '</span>' + control + (hint ? '<span class="fld-hint">' + esc(hint) + '</span>' : '') + '</label>';
  }
  function check(label, cls, checked, hint) {
    return '<label class="check-inline"><input type="checkbox" class="' + cls + '"' + (checked ? ' checked' : '') + '><span>' + esc(label) + (hint ? ' <em class="muted">' + esc(hint) + '</em>' : '') + '</span></label>';
  }
  function options(list, selected) {
    return list.map((o) => '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(selected == null ? '' : selected) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('');
  }
  function charSelectOptions(data, selected, emptyLabel) {
    const tracked = data.characters.filter(isCharacterTracked);
    const rest = data.characters.filter((c) => !isCharacterTracked(c));
    const opt = (c) => '<option value="' + esc(c.id) + '"' + (c.id === selected ? ' selected' : '') + '>' + esc(c.name) + '</option>';
    let html = emptyLabel ? '<option value="">' + esc(emptyLabel) + '</option>' : '';
    if (tracked.length) html += '<optgroup label="看板追踪中">' + tracked.map(opt).join('') + '</optgroup>';
    if (rest.length) html += '<optgroup label="未追踪人物">' + rest.map(opt).join('') + '</optgroup>';
    return html;
  }
  function multi(cls, items, selected, size) {
    const sel = new Set(selected || []);
    return '<select class="' + cls + '" multiple size="' + (size || 7) + '">' + items.map((it) =>
      '<option value="' + esc(it.id) + '"' + (sel.has(it.id) ? ' selected' : '') + '>' + esc(it.label) + '</option>'
    ).join('') + '</select>';
  }
  function selectedValues(rootEl, cls) {
    const el = rootEl.querySelector('.' + cls);
    if (!el) return [];
    return Array.prototype.slice.call(el.selectedOptions || []).map((o) => o.value);
  }
  function selectedChecks(rootEl, cls) {
    return Array.prototype.slice.call(rootEl.querySelectorAll('input.' + cls + ':checked')).map((input) => input.value);
  }
  function val(rootEl, sel) { const el = rootEl.querySelector(sel); return el ? el.value.trim() : ''; }
  function numOrNull(v) { return v === '' || v == null ? null : parseInt(v, 10); }

  function eventItems(data) { return data.events.map((e) => ({ id: e.id, label: (e.code || '') + ' · ' + e.title })); }
  function linkedEventIds(data, field, itemId, ids) {
    const result = new Set((ids || []).map(String));
    (data.events || []).forEach((event) => {
      if ((event[field] || []).some((id) => String(id) === String(itemId))) result.add(String(event.id));
    });
    return Array.from(result);
  }
  function eventPicker(cls, data, selectedIds) {
    const selected = new Set((selectedIds || []).map(String));
    const events = (data.events || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0));
    const rows = events.map((event) => {
      const label = (event.code || event.id) + ' · ' + (event.title || '未命名情节点');
      const search = (label + ' ' + (event.chapter || '') + ' ' + (event.status || '')).toLowerCase();
      return '<label class="ed-event-choice" data-event-search="' + esc(search) + '"><input type="checkbox" class="' + esc(cls) + '" value="' + esc(event.id) + '"' + (selected.has(String(event.id)) ? ' checked' : '') + '><span><strong>' + esc(label) + '</strong><small>' + esc(event.chapter || (event.chapterNo ? '第' + event.chapterNo + '章' : '章节未定')) + ' · ' + esc(event.status || '草稿') + '</small></span></label>';
    }).join('');
    return '<div class="ed-event-picker" data-event-picker><label class="ed-event-search"><span aria-hidden="true">' + UI.ic('search', 14) + '</span><input type="search" placeholder="搜索情节点标题、编号、章节" autocomplete="off"></label>' +
      '<div class="ed-event-picker-list">' + (rows || '<span class="ed-muted">还没有情节点；可以先从情节点库创建。</span>') + '</div>' +
      '<small class="ed-event-picker-count">已关联 ' + selected.size + ' 个情节点</small></div>';
  }
  function bindEventPickers(rootEl) {
    rootEl.querySelectorAll('[data-event-picker]').forEach((picker) => {
      const search = picker.querySelector('.ed-event-search input');
      const refresh = () => {
        const query = String(search && search.value || '').trim().toLowerCase();
        let selected = 0;
        picker.querySelectorAll('.ed-event-choice').forEach((choice) => {
          choice.hidden = Boolean(query && !choice.dataset.eventSearch.includes(query));
          if (choice.querySelector('input')?.checked) selected += 1;
        });
        const count = picker.querySelector('.ed-event-picker-count');
        if (count) count.textContent = '已关联 ' + selected + ' 个情节点';
      };
      if (search) search.addEventListener('input', refresh);
      picker.addEventListener('change', refresh);
      refresh();
    });
  }
  function characterPicker(cls, data, selectedIds) {
    const selected = new Set((selectedIds || []).map(String));
    const people = data.characters || [];
    const rows = people.map((character) => {
      const label = character.name || character.id || '未命名角色';
      const tracked = isCharacterTracked(character);
      const detail = [tracked ? '看板追踪中' : '未追踪', character.role || character.identity || ''].filter(Boolean).join(' · ');
      const search = [label, character.id, character.role, character.identity, character.faction, tracked ? '看板追踪中' : '未追踪'].join(' ').toLowerCase();
      return '<label class="ed-character-choice" data-character-search="' + esc(search) + '"><input type="checkbox" class="' + esc(cls) + '" value="' + esc(character.id) + '"' + (selected.has(String(character.id)) ? ' checked' : '') + '><span><strong>' + esc(label) + '</strong><small>' + esc(detail) + '</small></span></label>';
    }).join('');
    return '<div class="ed-character-picker" data-character-picker><label class="ed-event-search"><span aria-hidden="true">' + UI.ic('search', 14) + '</span><input type="search" placeholder="搜索角色姓名、身份或编号" autocomplete="off"></label>' +
      '<div class="ed-character-picker-list">' + (rows || '<span class="ed-muted">还没有角色；可以先在人设库中创建。</span>') + '</div>' +
      '<small class="ed-character-picker-count">已关联 ' + selected.size + ' 位角色</small></div>';
  }
  function bindCharacterPickers(rootEl) {
    rootEl.querySelectorAll('[data-character-picker]').forEach((picker) => {
      const search = picker.querySelector('.ed-event-search input');
      const refresh = () => {
        const query = String(search && search.value || '').trim().toLowerCase();
        let selected = 0;
        picker.querySelectorAll('.ed-character-choice').forEach((choice) => {
          choice.hidden = Boolean(query && !choice.dataset.characterSearch.includes(query));
          if (choice.querySelector('input')?.checked) selected += 1;
        });
        const count = picker.querySelector('.ed-character-picker-count');
        if (count) count.textContent = '已关联 ' + selected + ' 位角色';
      };
      if (search) search.addEventListener('input', refresh);
      picker.addEventListener('change', refresh);
      refresh();
    });
  }
  function storyItems(data) { return (data.stories || []).map((s) => ({ id: s.id, label: s.title })); }

  const NARRATIVE_TAXONOMY_DEFAULTS = {
    character: [
      { title: '主角', subcategories: ['单主角', '共同主角', '视角主角'] },
      { title: '核心角色', subcategories: ['长期盟友', '主要对手', '关键关系角色', '主线行动者'] },
      { title: '重要配角', subcategories: ['跨篇章参与', '本卷关键', '故事线关键'] },
      { title: '一般配角', subcategories: ['局部推进', '单节点影响', '背景补充'] },
      { title: '临时人物 / 群体', subcategories: ['临时人物', '一次性人物', '群像单位'] }
    ],
    clue: [
      { title: '人物身份与来历', subcategories: ['身份', '出身', '过往'] },
      { title: '动机与秘密', subcategories: ['目标', '隐瞒', '真实意图'] },
      { title: '事件真相与因果', subcategories: ['事件真相', '责任归属', '幕后因果'] },
      { title: '世界规则与历史', subcategories: ['规则', '历史', '禁忌'] },
      { title: '势力计划', subcategories: ['阴谋', '政治安排', '资源计划'] },
      { title: '关系与立场', subcategories: ['关系变化', '忠诚', '背叛'] },
      { title: '物件与能力', subcategories: ['物件来历', '能力机制', '使用限制'] }
    ]
  };
  WB.NARRATIVE_TAXONOMY_DEFAULTS = NARRATIVE_TAXONOMY_DEFAULTS;

  function narrativeRecords(scope, data) {
    if (scope === 'character') return data.characters || [];
    return [].concat(data.foreshadows || [], data.revelations || [], data.hooks || []);
  }
  function getNarrativeTaxonomy(scope, data) {
    const taxonomy = U.clone(NARRATIVE_TAXONOMY_DEFAULTS[scope] || []);
    if (!data) return taxonomy;
    const same = (left, right) => String(left || '').trim().toLocaleLowerCase() === String(right || '').trim().toLocaleLowerCase();
    (narrativeRecords(scope, data)).forEach((record) => {
      const title = String(record && record.category || '').trim();
      if (title && !taxonomy.some((category) => same(category.title, title))) taxonomy.push({ title: title, subcategories: [], legacy: true });
    });
    (Array.isArray(data.narrativeTaxonomyCustom) ? data.narrativeTaxonomyCustom : []).filter((item) => item && item.scope === scope).forEach((item) => {
      if (!item.title) return;
      if (item.level === 'category') {
        if (!taxonomy.some((category) => same(category.title, item.title))) taxonomy.push({ title: item.title, subcategories: [], custom: true });
        return;
      }
      if (item.level === 'subcategory') {
        let category = taxonomy.find((entry) => same(entry.title, item.categoryTitle));
        if (!category) {
          category = { title: item.categoryTitle, subcategories: [], custom: true };
          taxonomy.push(category);
        }
        if (!category.subcategories.some((name) => same(name, item.title))) category.subcategories.push(item.title);
      }
    });
    return taxonomy;
  }
  WB.getNarrativeTaxonomy = getNarrativeTaxonomy;

  function categorySelectOptions(taxonomy, selected) {
    return '<option value="">未分类</option>' + taxonomy.map((category) =>
      '<option value="' + esc(category.title) + '"' + (category.title === selected ? ' selected' : '') + '>' + esc(category.title) + (category.legacy ? ' · 现有' : '') + '</option>'
    ).join('');
  }
  function subcategorySelectOptions(taxonomy, categoryTitle, selected) {
    const category = taxonomy.find((item) => item.title === categoryTitle);
    const children = category ? category.subcategories || [] : [];
    let html = '<option value="">不限 / 未细分</option>' + children.map((item) =>
      '<option value="' + esc(item) + '"' + (item === selected ? ' selected' : '') + '>' + esc(item) + '</option>'
    ).join('');
    if (selected && !children.includes(selected)) html += '<option value="' + esc(selected) + '" selected>' + esc(selected) + ' · 现有</option>';
    return html;
  }
  function narrativeClassificationFields(scope, data, item, prefix) {
    const record = item || {};
    const taxonomy = getNarrativeTaxonomy(scope, data);
    const category = String(record.category || '');
    const subcategory = String(record.subcategory || '');
    const tags = Array.isArray(record.tags) ? record.tags.join('，') : String(record.tags || '');
    const tagHint = scope === 'character'
      ? '用于对手 / 盟友、阵营、种族、视角等横向信息；分类只表示叙事分量。'
      : '标签可表示线索呈现形式、读者视角或其他检索词；不替代分类、状态和关系。';
    const categoryHint = scope === 'character'
      ? '按人物在整部作品中的叙事分量归档；临时篇章作用可用标签补充。'
      : '按内容主题归档；旧分类会保留并标为“现有”。';
    return fld('一级分类', '<select id="' + esc(prefix) + '-category">' + categorySelectOptions(taxonomy, category) + '</select>', categoryHint) +
      fld('二级分类', '<select id="' + esc(prefix) + '-subcategory"' + (category ? '' : ' disabled') + '>' + subcategorySelectOptions(taxonomy, category, subcategory) + '</select>') +
      fld('检索标签', '<input id="' + esc(prefix) + '-tags" type="text" value="' + esc(tags) + '" placeholder="多个标签用逗号分开">', tagHint, 'span-2');
  }
  function bindNarrativeClassification(rootEl, scope, data, prefix) {
    const category = rootEl.querySelector('#' + prefix + '-category');
    const subcategory = rootEl.querySelector('#' + prefix + '-subcategory');
    if (!category || !subcategory) return;
    const taxonomy = getNarrativeTaxonomy(scope, data);
    category.addEventListener('change', () => {
      subcategory.innerHTML = subcategorySelectOptions(taxonomy, category.value, '');
      subcategory.disabled = !category.value;
    });
  }
  function readNarrativeClassification(rootEl, prefix) {
    const rawTags = val(rootEl, '#' + prefix + '-tags');
    const tags = [];
    const seen = new Set();
    rawTags.split(/[，,、;；\n]+/).forEach((tag) => {
      const value = tag.trim();
      const key = value.toLocaleLowerCase();
      if (value && !seen.has(key)) { seen.add(key); tags.push(value); }
    });
    return { category: val(rootEl, '#' + prefix + '-category'), subcategory: val(rootEl, '#' + prefix + '-subcategory'), tags: tags };
  }
  function narrativeTags(record) {
    if (!record) return [];
    if (Array.isArray(record.tags)) return record.tags.map((tag) => String(tag || '').trim()).filter(Boolean);
    return String(record.tags || '').split(/[，,、;；\n]+/).map((tag) => tag.trim()).filter(Boolean);
  }
  WB.NarrativeClassification = {
    taxonomy: getNarrativeTaxonomy,
    fields: narrativeClassificationFields,
    bind: bindNarrativeClassification,
    read: readNarrativeClassification,
    tags: narrativeTags
  };

  function openNarrativeClassificationManager(scope, focus) {
    const data = WB.Store.data || {};
    const taxonomy = getNarrativeTaxonomy(scope, data);
    const title = scope === 'character' ? '管理人物分类' : '管理线索与信息分类';
    const defaultCategory = focus && focus.categoryTitle || '';
    const optionsHtml = taxonomy.map((category) => '<option value="' + esc(category.title) + '"' + (category.title === defaultCategory ? ' selected' : '') + '>' + esc(category.title) + '</option>').join('');
    const tree = taxonomy.length ? '<div class="wb-classification-tree">' + taxonomy.map((category) =>
      '<div class="wb-classification-tree-row"><strong>' + esc(category.title) + (category.legacy ? ' <small>现有分类</small>' : '') + '</strong><span>' + (category.subcategories.length ? category.subcategories.map(esc).join(' · ') : '尚无二级分类') + '</span></div>'
    ).join('') + '</div>' : '<p class="wb-muted">还没有分类。</p>';
    const body = '<div class="wb-classification-manager"><p class="wb-taxonomy-intro">分类可逐步扩展；记录本身不会因新增分类而被自动搬动。标签、状态、人物和情节点关系仍可单独筛选。</p>' + tree +
      '<section class="wb-classification-level"><div><span>一级</span><h4>新增分类</h4></div><div class="wb-classification-form"><label class="fld"><span class="fld-label">分类名称</span><input id="nt-category-title" type="text" placeholder="例如：人物身份与来历"></label><button class="btn btn-secondary btn-sm" type="button" data-narrative-taxonomy-add="category">新增一级分类</button></div></section>' +
      '<section class="wb-classification-level"><div><span>二级</span><h4>新增子分类</h4></div><div class="wb-classification-form"><label class="fld"><span class="fld-label">所属分类</span><select id="nt-subcategory-parent">' + optionsHtml + '</select></label><label class="fld"><span class="fld-label">子分类名称</span><input id="nt-subcategory-title" type="text" placeholder="例如：身份"></label><button class="btn btn-secondary btn-sm" type="button" data-narrative-taxonomy-add="subcategory">新增二级分类</button></div></section></div>';
    UI.modal({
      title: title,
      subtitle: '一级分类 + 二级分类；多标签不受层级限制',
      body: body,
      size: 'lg',
      footer: '<button type="button" class="btn btn-ghost" data-modal-close>完成</button>',
      onMount: function (modalEl) {
        modalEl.addEventListener('click', (event) => {
          const button = event.target.closest('[data-narrative-taxonomy-add]');
          if (!button) return;
          const level = button.dataset.narrativeTaxonomyAdd;
          const item = level === 'category'
            ? { scope: scope, level: level, title: modalEl.querySelector('#nt-category-title').value }
            : { scope: scope, level: level, categoryTitle: modalEl.querySelector('#nt-subcategory-parent').value, title: modalEl.querySelector('#nt-subcategory-title').value };
          const result = WB.Store.addNarrativeTaxonomyCustom(item);
          if (!result.ok) { UI.toast(result.error, 'err'); return; }
          UI.toast(level === 'category' ? '已新增一级分类' : '已新增二级分类');
          const nextFocus = level === 'category' ? { categoryTitle: String(item.title).trim() } : { categoryTitle: item.categoryTitle };
          UI.closeModal();
          openNarrativeClassificationManager(scope, nextFocus);
        });
      }
    });
  }
  WB.openNarrativeClassificationManager = openNarrativeClassificationManager;

  const WORLD_TAXONOMY = [
    { title: '世界基础', icon: 'world', description: '先定下这个世界的大致面貌。', groups: [
      { title: '时代与纪年', fields: ['年号', '历法', '时代阶段', '时代背景'] },
      { title: '世界概貌', fields: ['世界构成', '地理范围', '气候', '核心特征'] },
      { title: '历史与现状', fields: ['重要历史', '当前局势', '主要矛盾', '待定问题'] },
      { title: '文明与技术', fields: ['生产水平', '日常技术', '交通水平', '知识传播'] }
    ] },
    { title: '衣食住行', icon: 'users', description: '按生活场景拆成短条目。', groups: [
      { title: '衣着', fields: ['常见衣料', '身份差异', '地域差异', '季节差异'] },
      { title: '饮食', fields: ['主食', '常见菜食', '调味与烹饪', '饮食禁忌'] },
      { title: '居住', fields: ['常见房屋', '建造材料', '城镇与乡村', '居住差异'] },
      { title: '出行', fields: ['常用交通', '道路水路', '行程耗时', '出行限制'] }
    ] },
    { title: '风俗习惯', icon: 'spark', description: '记录人们日常会遵循的做法。', groups: [
      { title: '礼仪与禁忌', fields: ['称呼礼节', '待客礼仪', '日常禁忌', '身份规矩'] },
      { title: '节日与礼俗', fields: ['节日', '祭祀仪式', '庆典活动', '岁时习惯'] },
      { title: '家庭与人生仪式', fields: ['婚姻习俗', '生育习俗', '成年仪式', '丧葬习俗'] },
      { title: '信仰与文化', fields: ['民间信仰', '语言文字', '艺术娱乐', '教育传承'] }
    ] },
    { title: '地图与地理', icon: 'compass', description: '从区域到地点，逐步搭起空间。', groups: [
      { title: '大区域', fields: ['区域名称', '所属方位', '边界范围', '相邻区域'] },
      { title: '城镇与地点', fields: ['地点类型', '地标', '人口规模', '所在区域'] },
      { title: '地形与气候', fields: ['地貌', '水系', '气候', '物产环境'] },
      { title: '道路与航路', fields: ['路线类型', '起点终点', '行程耗时', '通行条件'] }
    ] },
    { title: '势力与组织', icon: 'graph', description: '先记清各自是谁、控制什么。', groups: [
      { title: '国家与政权', fields: ['政体', '统治范围', '权力结构', '主要目标'] },
      { title: '官府与军队', fields: ['机构职责', '管辖范围', '兵力构成', '调动方式'] },
      { title: '宗门与家族', fields: ['组织类型', '势力范围', '成员结构', '核心利益'] },
      { title: '商会与其他组织', fields: ['组织类型', '活动范围', '资源来源', '运作方式'] }
    ] },
    { title: '种族与族群', icon: 'characters', description: '分清生理上的种族与文化族群。', groups: [
      { title: '物种与族类', fields: ['外形特征', '寿命', '特殊能力', '生存限制'] },
      { title: '民族与族群', fields: ['族群身份', '语言', '生活地域', '文化特征'] },
      { title: '分布与身份', fields: ['聚居地', '迁徙情况', '社会身份', '群体差异'] }
    ] },
    { title: '资源与物产', icon: 'spark', description: '记录来源、用途与谁能取得。', groups: [
      { title: '农产与食物', fields: ['主要物产', '产地', '收获季节', '流通方式'] },
      { title: '矿产与材料', fields: ['资源种类', '产地', '稀缺程度', '主要用途'] },
      { title: '特殊资源', fields: ['资源属性', '获取方式', '使用代价', '掌控者'] },
      { title: '生产与贸易', fields: ['生产方式', '主要商品', '贸易路线', '供需情况'] }
    ] },
    { title: '制度与力量规则', icon: 'shield', description: '把社会秩序和超凡力量分开记。', kind: 'setting', groups: [
      { title: '政治与法律', fields: ['制度类型', '权责关系', '法律规则', '执行方式'] },
      { title: '身份与社会秩序', fields: ['身份等级', '权利义务', '晋升方式', '社会限制'] },
      { title: '力量体系', fields: ['力量来源', '修习方式', '能力层级', '适用范围'] },
      { title: '代价与限制', fields: ['使用代价', '能力上限', '克制方式', '失控后果'] }
    ] }
  ];
  WB.WORLD_TAXONOMY = WORLD_TAXONOMY;

  function worldTaxonomyFor(data) {
    const taxonomy = U.clone(WORLD_TAXONOMY);
    const custom = data && Array.isArray(data.worldTaxonomyCustom) ? data.worldTaxonomyCustom : [];
    custom.forEach((item) => {
      if (!item || !item.level || !item.title) return;
      if (item.level === 'domain') {
        if (!taxonomy.some((domain) => domain.title === item.title)) {
          taxonomy.push({ title: item.title, icon: item.icon || 'world', description: item.description || '自定义世界设定领域。', kind: item.kind || 'world', groups: [] });
        }
        return;
      }
      const domain = taxonomy.find((entry) => entry.title === item.domainTitle);
      if (!domain) return;
      if (item.level === 'group') {
        if (!domain.groups.some((group) => group.title === item.title)) domain.groups.push({ title: item.title, fields: [] });
        return;
      }
      if (item.level === 'field') {
        const group = domain.groups.find((entry) => entry.title === item.groupTitle);
        if (group && !group.fields.includes(item.title)) group.fields.push(item.title);
      }
    });
    return taxonomy;
  }
  WB.getWorldTaxonomy = worldTaxonomyFor;

  function worldCategory(domainTitle, groupTitle) {
    return domainTitle + ' / ' + groupTitle;
  }

  function worldCategoryOptions(data, selected) {
    const taxonomy = worldTaxonomyFor(data);
    const groups = taxonomy.map((domain) => '<optgroup label="' + esc(domain.title) + '">' + domain.groups.map((group) => {
      const value = worldCategory(domain.title, group.title);
      return '<option value="' + esc(value) + '"' + (value === selected ? ' selected' : '') + '>' + esc(group.title) + '</option>';
    }).join('') + '</optgroup>').join('');
    const existing = Array.from(new Set((data.world || []).map((item) => item.category).filter((value) => value && !taxonomy.some((domain) => domain.groups.some((group) => worldCategory(domain.title, group.title) === value)))));
    const legacyOptions = existing.length ? '<optgroup label="现有分类（保持原样）">' + existing.map((value) => '<option value="' + esc(value) + '"' + (value === selected ? ' selected' : '') + '>' + esc(value) + '</option>').join('') + '</optgroup>' : '';
    return '<option value="">选择设定分类</option>' + groups + legacyOptions + '<option value="__custom"' + (selected === '__custom' ? ' selected' : '') + '>自定义分类…</option>';
  }

  function worldFieldsFor(category, data) {
    for (const domain of worldTaxonomyFor(data)) {
      for (const group of domain.groups) {
        if (worldCategory(domain.title, group.title) === category) return group.fields;
      }
    }
    return ['核心特征', '适用范围', '来源 / 依据', '补充'];
  }

  function threadEventMulti(data, selectedIds) {
    const all = data.events || [];
    const byId = new Map(all.map((e) => [e.id, e]));
    const chosen = (selectedIds || []).filter((id) => byId.has(id));
    const rest = all.filter((e) => !chosen.includes(e.id)).slice().sort((a, b) => (a.order || 0) - (b.order || 0));
    const ordered = chosen.map((id) => byId.get(id)).concat(rest);
    return '<select class="te-events" multiple size="10">' + ordered.map((e) =>
      '<option value="' + esc(e.id) + '"' + (chosen.includes(e.id) ? ' selected' : '') + '>' +
        esc((e.code || e.id) + ' · ' + e.title) + (e.nodeLevel === 'scene' ? '（场景）' : '') +
      '</option>'
    ).join('') + '</select>';
  }

  function nextId(existing, prefix, pad) {
    let max = 0;
    const re = new RegExp('^' + prefix + '(\\d+)$');
    for (const id of existing) {
      const m = re.exec(id || '');
      if (m) max = Math.max(max, parseInt(m[1], 10));
    }
    let next = max + 1;
    let candidate = prefix + String(next).padStart(pad || 2, '0');
    const set = new Set(existing);
    while (set.has(candidate)) { next += 1; candidate = prefix + String(next).padStart(pad || 2, '0'); }
    return candidate;
  }

  const POWER_FIELD_TYPES = [
    ['select', '可选项'],
    ['levels', '有序层级'],
    ['number', '数值 / 单位'],
    ['text', '简短文本']
  ];
  function isPowerSystem(item) {
    return Boolean(item && item.kind === 'setting' && item.powerSystem && item.powerSystem.enabled === true);
  }
  WB.isPowerSystem = isPowerSystem;

  function powerSystemFieldRow(field) {
    const item = field || {};
    const type = POWER_FIELD_TYPES.some((entry) => entry[0] === item.type) ? item.type : 'text';
    const optionTypes = ['select', 'levels'];
    return '<div class="wb-power-field-row" data-power-field-row>' +
      '<input type="hidden" data-power-field-id value="' + esc(item.id || U.uid('powerfield')) + '">' +
      '<input type="text" data-power-field-name value="' + esc(item.name || '') + '" placeholder="字段名称，如：力量来源" aria-label="力量字段名称">' +
      '<select data-power-field-type aria-label="字段类型">' + options(POWER_FIELD_TYPES, type) + '</select>' +
      '<textarea data-power-field-options' + (optionTypes.includes(type) ? '' : ' hidden') + ' rows="2" placeholder="每行一个选项；层级按此顺序排列" aria-label="可选值或有序层级">' + esc((Array.isArray(item.options) ? item.options : []).join('\n')) + '</textarea>' +
      '<input type="text" data-power-field-unit' + (type === 'number' ? '' : ' hidden') + ' value="' + esc(item.unit || '') + '" placeholder="单位，如：米、次" aria-label="数值单位">' +
      '<button class="icon-btn we-row-remove" type="button" data-power-field-remove aria-label="移除力量字段">' + UI.ic('close', 14) + '</button>' +
    '</div>';
  }

  function powerSystemRelationshipTypeRow(type) {
    const item = type || {};
    return '<div class="wb-power-relation-row" data-power-relation-row>' +
      '<input type="text" data-power-relation-value value="' + esc(item.value || '') + '" placeholder="类型标识，如：amplifies" aria-label="关系类型标识">' +
      '<input type="text" data-power-relation-label value="' + esc(item.label || item.value || '') + '" placeholder="显示名称，如：增幅" aria-label="关系类型名称">' +
      '<button class="icon-btn we-row-remove" type="button" data-power-relation-remove aria-label="移除关系类型">' + UI.ic('close', 14) + '</button>' +
    '</div>';
  }

  // ---------------- Character ----------------
  function openCharacterEditor(input) {
    const data = WB.Store.data;
    if (!data) return;
    const isNew = !input;
    const c = input ? U.clone(input) : {
      id: U.uid('char'), name: '', role: '', identity: '', faction: '', tier: '', color: '#8a8f9c',
      status: '待定', secret: false, core: false, trackingMode: 'auto', inPool: false, summary: '', goal: '', abilities: '', authorTruth: '',
      readerKnown: '', openNote: '', sources: [], category: '', subcategory: '', tags: []
    };
    const suggestedField = (label, id, key, value, placeholder, hint) => {
      const suggestions = Array.from(new Set((data.characters || []).map((character) => String(character[key] || '').trim()).filter(Boolean)))
        .sort((a, b) => a.localeCompare(b, 'zh-CN'));
      const listId = id + '-options';
      return fld(label, '<input id="' + esc(id) + '" type="text" list="' + esc(listId) + '" value="' + esc(value || '') + '" placeholder="' + esc(placeholder || '') + '"><datalist id="' + esc(listId) + '">' + suggestions.map((option) => '<option value="' + esc(option) + '"></option>').join('') + '</datalist>', hint || '可搜索已有词汇，也可直接输入新增值。');
    };
    const body =
      '<div class="ed-form ce-workspace-form">' +
        '<section class="ed-section"><div class="ed-section-head"><h4>人物起点</h4><p>先抓住人物是谁、想要什么；其他资料可以在创作过程中逐步补充。</p></div>' +
          '<div class="ed-grid ed-grid-2">' +
            fld('姓名 / 称呼', '<input id="ce-name" type="text" value="' + esc(c.name) + '" placeholder="如：主人公">', '', 'span-2') +
            suggestedField('故事中的定位', 'ce-role', 'role', c.role, '如：主角 / 见证者') +
            narrativeClassificationFields('character', data, c, 'ce') +
            suggestedField('身份 / 出身', 'ce-identity', 'identity', c.identity, '如：旅人 / 某族群') +
            suggestedField('阵营 / 所属', 'ce-faction', 'faction', c.faction, '如：所属组织 / 未定') +
            suggestedField('人物层级摘要', 'ce-tier', 'tier', c.tier, '如：组织级别 / 境界', '可搜索已有词汇或自由填写；仅作描述，不跨力量体系换算。') +
            fld('当前状态', '<input id="ce-status" type="text" value="' + esc(c.status || '') + '" placeholder="如：存活 / 失踪 / 待定">', '一句话概况；有时间节点的变化另记在人物看板。') +
            fld('人物简介 / 定位补充', '<textarea id="ce-summary" rows="2" placeholder="用一两句话概括人物">' + esc(c.summary || '') + '</textarea>', '', 'span-2') +
            fld('目标 / 动机', '<textarea id="ce-goal" rows="2" placeholder="人物当下想要什么？">' + esc(c.goal || '') + '</textarea>', '', 'span-2') +
            fld('旧能力概述 / 限制（原文保留）', '<textarea id="ce-abilities" rows="3" placeholder="保留已有能力文字；结构化能力可在档案的“能力”页签另行维护">' + esc(c.abilities || '') + '</textarea>', '编辑结构化能力不会覆盖这段原文。', 'span-2') +
          '</div>' +
        '</section>' +
        '<details class="details-card ce-extra-details"><summary><span>更多资料与创作提醒</span><span class="muted">较少维护的内容，可稍后填写</span></summary><div class="ce-extra-body"><div class="ed-grid ed-grid-2">' +
          fld('看板追踪', '<select id="ce-tracking-mode">' + options([['auto', '跟随分类 / 旧人物默认'], ['on', '始终追踪'], ['off', '不追踪']], characterTrackingMode(c)) + '</select>', '已分类人物中，主角、核心角色、重要配角默认追踪；其他分类默认不追踪。未分类旧人物沿用原名单标记，可手动覆盖。') +
          fld('代表色', '<input id="ce-color" type="color" value="' + esc(c.color || '#8a8f9c') + '">', '', 'fld-color') +
          '<div class="fld span-2"><span class="fld-label">属性</span><div class="chk-pills">' +
            check('隐藏设定（不得提前向读者显露）', 'ce-secret', c.secret) +
          '</div></div>' +
          fld('作者真相（仅作者可见）', '<textarea id="ce-author" rows="3">' + esc(c.authorTruth || '') + '</textarea>') +
          fld('读者目前已知', '<textarea id="ce-reader" rows="3">' + esc(c.readerKnown || '') + '</textarea>') +
          fld('待定边界 / 创作提醒', '<textarea id="ce-open" rows="2">' + esc(c.openNote || '') + '</textarea>', '', 'span-2') +
          fld('资料来源（每行一条）', '<textarea id="ce-sources" rows="2">' + esc((c.sources || []).join('\n')) + '</textarea>', '', 'span-2') +
        '</div></div></details>' +
      '</div>';
    UI.modal({
      title: isNew ? '新建角色' : '编辑角色 · ' + c.name,
      body: body, size: 'lg',
      footer: '<button type="button" class="btn btn-ghost" data-modal-close>取消</button><button type="button" class="btn btn-primary" id="ce-save">' + UI.ic('save', 16) + ' 保存角色</button>',
      onMount: (rootEl) => {
        bindNarrativeClassification(rootEl, 'character', data, 'ce');
        rootEl.querySelector('#ce-save').addEventListener('click', () => {
          const name = val(rootEl, '#ce-name');
          if (!name) { UI.toast('请填写角色姓名', 'err'); return; }
          const next = U.clone(c);
          next.name = name;
          next.role = val(rootEl, '#ce-role');
          Object.assign(next, readNarrativeClassification(rootEl, 'ce'));
          next.identity = val(rootEl, '#ce-identity');
          next.faction = val(rootEl, '#ce-faction');
          next.tier = val(rootEl, '#ce-tier');
          next.status = val(rootEl, '#ce-status');
          next.color = val(rootEl, '#ce-color') || '#8a8f9c';
          next.secret = rootEl.querySelector('.ce-secret').checked;
          if (next.category) next.core = isCoreCharacter(next); // Compatibility for older views and exports.
          next.trackingMode = val(rootEl, '#ce-tracking-mode') || 'auto';
          delete next.tracking;
          next.summary = val(rootEl, '#ce-summary');
          next.goal = val(rootEl, '#ce-goal');
          next.abilities = val(rootEl, '#ce-abilities');
          next.authorTruth = val(rootEl, '#ce-author');
          next.readerKnown = val(rootEl, '#ce-reader');
          next.openNote = val(rootEl, '#ce-open');
          next.sources = U.splitLines(val(rootEl, '#ce-sources'));
          WB.Store.upsertCharacter(next);
          UI.closeModal();
          UI.toast(isNew ? '已新建角色' : '角色已保存');
          if (isNew) location.hash = '#/characters/' + encodeURIComponent(next.id);
        });
      }
    });
  }

  // ---------------- Character ability ----------------
  function openAbilityEditor(input, characterId) {
    const data = WB.Store.data;
    if (!data) return;
    const isNew = !input;
    const existing = (data.abilities || []).filter((ability) => ability && ability.characterId === characterId);
    const ability = input ? U.clone(input) : {
      id: U.uid('ability'), characterId: characterId, name: '', effect: '', group: '', parentId: '',
      powerSystemIds: [], systemValues: {}, properties: {}, customFields: []
    };
    ability.powerSystemIds = Array.isArray(ability.powerSystemIds) ? ability.powerSystemIds : [];
    ability.systemValues = ability.systemValues && typeof ability.systemValues === 'object' && !Array.isArray(ability.systemValues) ? ability.systemValues : {};
    ability.properties = ability.properties && typeof ability.properties === 'object' && !Array.isArray(ability.properties) ? ability.properties : {};
    ability.customFields = Array.isArray(ability.customFields) ? ability.customFields : [];

    const systems = (data.world || []).filter((item) => item && item.powerSystem && typeof item.powerSystem === 'object');
    const activeSystems = systems.filter(isPowerSystem);
    const linkedSystems = ability.powerSystemIds.map((id) => systems.find((item) => String(item.id) === String(id))).filter(Boolean);
    const choicesById = new Map();
    activeSystems.concat(linkedSystems).forEach((item) => choicesById.set(String(item.id), item));
    const systemChoices = Array.from(choicesById.values());
    const unavailableLinks = ability.powerSystemIds.filter((id) => !systemChoices.some((item) => String(item.id) === String(id)));
    const parentAbilities = existing.filter((item) => item.id !== ability.id);
    const parentOptions = '<option value="">无（独立能力）</option>' + parentAbilities.map((item) =>
      '<option value="' + esc(item.id) + '"' + (item.id === ability.parentId ? ' selected' : '') + '>' + esc(item.name || item.id) + '</option>'
    ).join('');
    const systemChecks = systemChoices.map((system) => {
      const linked = ability.powerSystemIds.some((id) => String(id) === String(system.id));
      const isAvailable = isPowerSystem(system);
      return '<label class="wb-ability-system-choice"><input type="checkbox" class="ab-system-check" value="' + esc(system.id) + '"' + (linked ? ' checked' : '') + '><span><strong>' + esc(system.title || system.id) + '</strong><small>' + (isAvailable ? '可复用力量体系' : '已关联 · 当前未启用') + '</small></span></label>';
    }).join('') + unavailableLinks.map((id) =>
      '<label class="wb-ability-system-choice is-missing"><input type="checkbox" class="ab-system-check" value="' + esc(id) + '" checked><span><strong>' + esc(id) + '</strong><small>原关联条目不存在；取消勾选可移除此引用</small></span></label>'
    ).join('');

    const fieldControl = (system, field, systemValues) => {
      const values = systemValues[String(system.id)] || {};
      const value = values[String(field.id)] == null ? '' : String(values[String(field.id)]);
      const attr = ' data-ability-system-value data-system-id="' + esc(system.id) + '" data-field-id="' + esc(field.id) + '"';
      if (field.type === 'select' || field.type === 'levels') {
        const fieldOptions = Array.isArray(field.options) ? field.options : [];
        const optionsHtml = '<option value="">不填写</option>' + fieldOptions.map((option) =>
          '<option value="' + esc(option) + '"' + (String(option) === value ? ' selected' : '') + '>' + esc(option) + '</option>'
        ).join('') + (value && !fieldOptions.some((option) => String(option) === value) ? '<option value="' + esc(value) + '" selected>' + esc(value) + '（现有值）</option>' : '');
        return '<select' + attr + '>' + optionsHtml + '</select>';
      }
      if (field.type === 'number') {
        return '<div class="wb-ability-number"><input type="number" step="any" value="' + esc(value) + '"' + attr + '>' + (field.unit ? '<span>' + esc(field.unit) + '</span>' : '') + '</div>';
      }
      return '<input type="text" value="' + esc(value) + '"' + attr + ' placeholder="可留空">';
    };
    const renderSystemFields = (selectedIds, systemValues) => {
      const selected = new Set((selectedIds || []).map(String));
      const rows = systemChoices.filter((system) => selected.has(String(system.id))).map((system) => {
        const fields = Array.isArray(system.powerSystem.fields) ? system.powerSystem.fields.filter((field) => field && typeof field === 'object') : [];
        if (!fields.length) return '<section class="wb-ability-system-fields"><h4>' + esc(system.title || system.id) + '</h4><p>此力量体系尚未配置字段。</p></section>';
        return '<section class="wb-ability-system-fields"><h4>' + esc(system.title || system.id) + '</h4><div class="wb-ability-field-grid">' + fields.map((field) => {
          const control = fieldControl(system, field, systemValues);
          return '<label class="wb-ability-field"><span>' + esc(field.name || '未命名字段') + '</span>' + control + (field.type === 'levels' ? '<small>按体系中定义的顺序排列</small>' : '') + '</label>';
        }).join('') + '</div></section>';
      }).join('');
      return rows || '<p class="wb-ability-fields-empty">选择一个或多个力量体系；没有合适的体系字段时，可添加能力专属字段。</p>';
    };
    const customFieldRow = (field) => '<div class="wb-ability-custom-row" data-ability-custom-row>' +
      '<input type="hidden" data-ability-custom-id value="' + esc(field && field.id || U.uid('abilityfield')) + '">' +
      '<input type="text" data-ability-custom-name value="' + esc(field && field.name || '') + '" placeholder="字段名称，如：适用对象">' +
      '<input type="text" data-ability-custom-value value="' + esc(field && field.value || '') + '" placeholder="内容">' +
      '<button class="icon-btn we-row-remove" type="button" data-ability-custom-remove aria-label="移除能力专属字段">' + UI.ic('close', 14) + '</button>' +
    '</div>';
    const properties = ability.properties;
    const hasAdvancedAbilityDetails = Boolean(
      ability.group || ability.parentId || ability.powerSystemIds.length ||
      Object.keys(ability.systemValues).length || Object.keys(properties).length || ability.customFields.length
    );
    const body =
      '<div class="ed-form wb-ability-editor"><div class="ed-grid ed-grid-2">' +
        fld('能力名称', '<input id="ab-name" type="text" value="' + esc(ability.name || '') + '" placeholder="简短名称">', '', 'span-2') +
        fld('简短效果', '<textarea id="ab-effect" rows="2" placeholder="这项能力能做到什么？">' + esc(ability.effect || '') + '</textarea>', '必填；保留为简短、可单独阅读的效果说明。', 'span-2') +
      '</div>' +
      '<details class="wb-ability-advanced"' + (hasAdvancedAbilityDetails ? ' open' : '') + '><summary><strong>更多能力资料</strong><span>分组、子能力、力量体系与专属字段 · 全部选填</span></summary><div class="wb-ability-advanced-body">' +
        '<div class="ed-grid ed-grid-2">' +
          fld('分组', '<input id="ab-group" type="text" value="' + esc(ability.group || '') + '" placeholder="可选，如：身法 / 招式组">', '可留空；简单能力不必归组。') +
          fld('上级能力', '<select id="ab-parent">' + parentOptions + '</select>', '可选；用于记录子能力或招式。') +
        '</div>' +
        '<section class="wb-ability-editor-section"><div class="we-builder-head"><div><strong>关联力量体系</strong><small>可多选；体系字段全部为可选项。</small></div></div>' +
          '<div class="wb-ability-system-list">' + (systemChecks || '<p class="wb-ability-fields-empty">还没有启用的力量体系。可在「世界」中编辑设定规则条目并配置力量字段。</p>') + '</div>' +
          '<div id="ab-system-fields">' + renderSystemFields(ability.powerSystemIds, ability.systemValues) + '</div></section>' +
        '<section class="wb-ability-editor-section"><div class="we-builder-head"><div><strong>能力专属属性</strong><small>不依赖力量体系；按需填写范围、条件、来源、代价与限制。</small></div></div>' +
          '<div class="ed-grid ed-grid-2">' +
            fld('范围', '<input type="text" data-ability-property="range" value="' + esc(properties.range || '') + '" placeholder="可选">') +
            fld('条件', '<input type="text" data-ability-property="conditions" value="' + esc(properties.conditions || '') + '" placeholder="可选">') +
            fld('力量来源', '<input type="text" data-ability-property="source" value="' + esc(properties.source || '') + '" placeholder="可选">') +
            fld('代价', '<input type="text" data-ability-property="cost" value="' + esc(properties.cost || '') + '" placeholder="可选">') +
            fld('限制', '<input type="text" data-ability-property="limitations" value="' + esc(properties.limitations || '') + '" placeholder="可选">') +
          '</div>' +
          '<div class="wb-ability-custom-head"><span>其他专属字段</span><button type="button" class="btn btn-ghost btn-sm" id="ab-add-custom">' + UI.ic('plus', 14) + ' 添加字段</button></div>' +
          '<div class="wb-ability-custom-list" id="ab-custom-list">' + ability.customFields.map(customFieldRow).join('') + '</div></section>' +
      '</div></details></div>';
    UI.modal({
      title: isNew ? '新增人物能力' : '编辑能力 · ' + (ability.name || ''),
      body: body, size: 'lg',
      footer: '<button type="button" class="btn btn-ghost" data-modal-close>取消</button><button type="button" class="btn btn-primary" id="ab-save">' + UI.ic('save', 16) + ' 保存能力</button>',
      onMount: (rootEl) => {
        let draftSystemValues = U.clone(ability.systemValues || {});
        const readSystemValues = () => {
          const values = U.clone(draftSystemValues || {});
          rootEl.querySelectorAll('[data-ability-system-value]').forEach((input) => {
            const systemId = String(input.dataset.systemId || '');
            const fieldId = String(input.dataset.fieldId || '');
            if (!values[systemId] || typeof values[systemId] !== 'object' || Array.isArray(values[systemId])) values[systemId] = {};
            if (input.value === '') delete values[systemId][fieldId];
            else values[systemId][fieldId] = input.value;
            if (!Object.keys(values[systemId]).length) delete values[systemId];
          });
          return values;
        };
        const renderSelectedSystemFields = () => {
          const values = readSystemValues();
          draftSystemValues = values;
          const selected = Array.from(rootEl.querySelectorAll('.ab-system-check:checked')).map((input) => input.value);
          rootEl.querySelector('#ab-system-fields').innerHTML = renderSystemFields(selected, values);
        };
        rootEl.querySelector('.wb-ability-system-list')?.addEventListener('change', (event) => {
          if (event.target.matches('.ab-system-check')) renderSelectedSystemFields();
        });
        rootEl.querySelector('#ab-custom-list')?.addEventListener('click', (event) => {
          const remove = event.target.closest('[data-ability-custom-remove]');
          if (remove) remove.closest('[data-ability-custom-row]').remove();
        });
        rootEl.querySelector('#ab-add-custom')?.addEventListener('click', () => {
          rootEl.querySelector('#ab-custom-list').insertAdjacentHTML('beforeend', customFieldRow({ id: U.uid('abilityfield') }));
        });
        rootEl.querySelector('#ab-save').addEventListener('click', () => {
          const name = val(rootEl, '#ab-name');
          const effect = val(rootEl, '#ab-effect');
          if (!name || !effect) { UI.toast('请填写能力名称和简短效果', 'err'); return; }
          const next = U.clone(ability);
          next.name = name;
          next.effect = effect;
          next.group = val(rootEl, '#ab-group');
          next.parentId = val(rootEl, '#ab-parent');
          next.powerSystemIds = Array.from(new Set(Array.from(rootEl.querySelectorAll('.ab-system-check:checked')).map((input) => input.value)));
          next.systemValues = readSystemValues();
          const nextProperties = Object.assign({}, ability.properties || {});
          rootEl.querySelectorAll('[data-ability-property]').forEach((input) => {
            const key = input.dataset.abilityProperty;
            const value = input.value.trim();
            if (value) nextProperties[key] = value;
            else delete nextProperties[key];
          });
          next.properties = nextProperties;
          const previousCustomFields = new Map((ability.customFields || []).filter((field) => field && typeof field === 'object').map((field) => [String(field.id || ''), field]));
          next.customFields = Array.from(rootEl.querySelectorAll('[data-ability-custom-row]')).map((row) => {
            const id = row.querySelector('[data-ability-custom-id]').value || U.uid('abilityfield');
            const fieldName = row.querySelector('[data-ability-custom-name]').value.trim();
            const value = row.querySelector('[data-ability-custom-value]').value.trim();
            if (!fieldName && !value) return null;
            return Object.assign({}, previousCustomFields.get(String(id)) || {}, { id: id, name: fieldName, value: value });
          }).filter(Boolean);
          WB.Store.upsertAbility(next);
          UI.closeModal();
          UI.toast(isNew ? '已新增人物能力' : '能力已保存');
        });
      }
    });
  }

  // ---------------- World / Setting ----------------
  function openWorldEditor(input, defaultKind, defaultCategory) {
    const data = WB.Store.data;
    if (!data) return;
    const isNew = !input;
    const taxonomy = worldTaxonomyFor(data);
    const defaultDomain = taxonomy.find((domain) => domain.groups.some((group) => worldCategory(domain.title, group.title) === defaultCategory));
    const w = input ? U.clone(input) : {
      id: U.uid('world'), kind: defaultKind || (defaultDomain && defaultDomain.kind) || 'world', category: defaultCategory || '', title: '', status: '方向待定', secret: false,
      summary: '', points: [], authorTruth: '', readerKnown: '', relatedEventIds: [], relatedCharacterIds: [], sources: []
    };
    const kinds = [['world', '世界观'], ['setting', '设定规则']];
    const fieldOptions = (fields, selected) => '<option value="">选择设定项</option>' + fields.map((item) => '<option value="' + esc(item) + '"' + (item === selected ? ' selected' : '') + '>' + esc(item) + '</option>').join('');
    const currentFields = worldFieldsFor(w.category, data);
    const parsePoint = (point) => {
      const match = /^([^：:]+)[：:](.*)$/.exec(String(point || ''));
      return match && currentFields.includes(match[1].trim()) ? { key: match[1].trim(), value: match[2].trim() } : null;
    };
    const structuredPoints = (w.points || []).map(parsePoint).filter(Boolean);
    const legacyPoints = (w.points || []).filter((point) => !parsePoint(point));
    const powerSystem = w.powerSystem && typeof w.powerSystem === 'object' ? w.powerSystem : {};
    const powerFields = Array.isArray(powerSystem.fields) ? powerSystem.fields : [];
    const powerRelationshipTypes = WB.Ability.systemRelationshipTypes(powerSystem);
    const pointRow = (item) => '<div class="we-point-row">' +
      '<select class="we-point-key" aria-label="设定项">' + fieldOptions(currentFields, item && item.key) + '</select>' +
      '<input class="we-point-value" type="text" value="' + esc(item && item.value || '') + '" placeholder="几个词或一句短说明" aria-label="设定内容">' +
      '<button class="icon-btn we-row-remove" type="button" data-we-remove aria-label="移除此项">' + UI.ic('close', 14) + '</button>' +
    '</div>';
    const legacyRows = legacyPoints.map((point) => '<div class="we-point-row we-point-row-legacy"><input class="we-point-legacy" type="text" value="' + esc(point) + '" aria-label="已有要点"><button class="icon-btn we-row-remove" type="button" data-we-remove aria-label="移除此项">' + UI.ic('close', 14) + '</button></div>').join('');
    const categorySelect = '<select id="we-category">' + worldCategoryOptions(data, w.category) + '</select>';
    const categoryCustom = w.category && !taxonomy.some((domain) => domain.groups.some((group) => worldCategory(domain.title, group.title) === w.category)) &&
      !(data.world || []).some((item) => item.category === w.category) ? w.category : '';
    const body =
      '<div class="ed-form we-editor">' +
        '<div class="we-editor-core">' +
          fld('设定分类', categorySelect, '按领域归档；从世界观首页进入时会自动选好。', 'span-2') +
          '<div class="fld span-2 we-category-custom-wrap"' + (w.category === '__custom' ? '' : ' hidden') + '><span class="fld-label">自定义分类</span><input id="we-category-custom" type="text" value="' + esc(categoryCustom) + '" placeholder="输入短分类名"></div>' +
          fld('条目名称', '<input id="we-title" type="text" value="' + esc(w.title || '') + '" placeholder="如：王城 / 主粮 / 冬至祭">', '一个条目只讲一个对象或一个主题。', 'span-2') +
          fld('一句话设定', '<input id="we-summary" type="text" value="' + esc(w.summary || '') + '" placeholder="先用一句话定下来">', '', 'span-2') +
        '</div>' +
        '<section class="we-builder"><div class="we-builder-head"><div><strong>快速补充设定</strong><small>选择一个维度，再填短内容；不用写成长段。</small></div><button type="button" class="btn btn-ghost btn-sm" id="we-add-point">' + UI.ic('plus', 14) + ' 添加一项</button></div>' +
          '<div class="we-point-list" id="we-point-list">' + legacyRows + structuredPoints.map((point) => pointRow(point)).join('') + (!legacyRows && !structuredPoints.length ? pointRow(null) : '') + '</div>' +
        '</section>' +
        '<section class="wb-power-system-builder"><div class="we-builder-head"><div><strong>可复用力量体系</strong><small>配置字段后，请在“更多信息与关联”中将条目类型设为“设定规则”，再供人物能力关联。</small></div></div>' +
          '<label class="check-inline"><input id="we-power-enabled" type="checkbox"' + (powerSystem.enabled === true ? ' checked' : '') + '><span>将此设定条目作为力量体系</span></label>' +
          '<div id="we-power-fields-wrap"' + (powerSystem.enabled === true ? '' : ' hidden') + '><div class="wb-power-fields-head"><span>可复用字段</span><button type="button" class="btn btn-ghost btn-sm" id="we-power-add-field">' + UI.ic('plus', 14) + ' 添加字段</button></div>' +
            '<div class="wb-power-field-list" id="we-power-field-list">' + powerFields.map(powerSystemFieldRow).join('') + '</div>' +
            '<div class="wb-power-relations-head"><span>可复用关系类型</span><button type="button" class="btn btn-ghost btn-sm" id="we-power-add-relation">' + UI.ic('plus', 14) + ' 添加类型</button></div>' +
            '<div class="wb-power-relation-list" id="we-power-relation-list">' + powerRelationshipTypes.map(powerSystemRelationshipTypeRow).join('') + '</div>' +
            '<p class="fld-hint">这些类型会出现在能力关系编辑器中；未配置的临时类型仍可在编辑关系时直接输入。</p>' +
            '<p class="fld-hint">有序层级按选项顺序保存。字段和值均可留空；现有条目内容与要点不会被自动解析或替换。</p></div>' +
        '</section>' +
        '<details class="we-more"><summary>更多信息与关联 <span>可选</span></summary><div class="we-more-grid">' +
          fld('条目类型', '<select id="we-kind">' + options(kinds, w.kind) + '</select>') +
          fld('状态', '<input id="we-status" type="text" value="' + esc(w.status || '') + '" placeholder="方向待定 / 已确认">') +
          '<div class="fld"><span class="fld-label">可见性</span><div class="chk-pills">' + check('作者隐藏设定', 'we-secret', w.secret, '不提前展示给读者') + '</div></div>' +
          fld('作者真相 / 实际规则', '<input id="we-author" type="text" value="' + esc(w.authorTruth || '') + '" placeholder="可留空">') +
          fld('读者目前已知', '<input id="we-reader" type="text" value="' + esc(w.readerKnown || '') + '" placeholder="可留空">') +
          fld('关联情节点（可多选）', multi('we-events', eventItems(data), w.relatedEventIds, 5), '', 'span-2') +
          fld('关联人物（可搜索、多选）', characterPicker('we-chars', data, w.relatedCharacterIds), '', 'span-2') +
          '<div class="fld span-2"><span class="fld-label">资料来源</span><div class="we-source-list" id="we-source-list">' + (w.sources || []).map((source) => '<div class="we-point-row"><input class="we-source-value" type="text" value="' + esc(source) + '" placeholder="资料名称或链接"><button class="icon-btn we-row-remove" type="button" data-we-remove aria-label="移除来源">' + UI.ic('close', 14) + '</button></div>').join('') + '</div><button type="button" class="btn btn-ghost btn-sm" id="we-add-source">' + UI.ic('plus', 14) + ' 添加来源</button></div>' +
        '</div></details>' +
      '</div>';
    UI.modal({
      title: isNew ? (w.kind === 'setting' ? '新建设定规则' : '新建世界观条目') : '编辑 · ' + (w.title || ''),
      body: body, size: 'lg',
      footer: '<button type="button" class="btn btn-ghost" data-modal-close>取消</button><button type="button" class="btn btn-primary" id="we-save">' + UI.ic('save', 16) + ' 保存条目</button>',
      onMount: (rootEl) => {
        bindCharacterPickers(rootEl);
        rootEl.querySelector('#we-save').addEventListener('click', () => {
          const title = val(rootEl, '#we-title');
          if (!title) { UI.toast('请填写标题', 'err'); return; }
          const next = U.clone(w);
          next.kind = val(rootEl, '#we-kind') || 'world';
          const chosenCategory = val(rootEl, '#we-category');
          next.category = chosenCategory === '__custom' ? val(rootEl, '#we-category-custom') : chosenCategory;
          next.title = title;
          next.status = val(rootEl, '#we-status') || '方向待定';
          next.secret = rootEl.querySelector('.we-secret').checked;
          next.summary = val(rootEl, '#we-summary');
          const legacy = Array.prototype.slice.call(rootEl.querySelectorAll('#we-point-list .we-point-legacy')).map((el) => el.value.trim()).filter(Boolean);
          const points = Array.prototype.slice.call(rootEl.querySelectorAll('#we-point-list .we-point-row:not(.we-point-row-legacy)')).map((row) => {
            const key = row.querySelector('.we-point-key').value;
            const value = row.querySelector('.we-point-value').value.trim();
            return key && value ? key + '：' + value : '';
          }).filter(Boolean);
          next.points = legacy.concat(points);
          next.authorTruth = val(rootEl, '#we-author');
          next.readerKnown = val(rootEl, '#we-reader');
          next.relatedEventIds = selectedValues(rootEl, 'we-events');
          next.relatedCharacterIds = selectedChecks(rootEl, 'we-chars');
          next.sources = Array.prototype.slice.call(rootEl.querySelectorAll('.we-source-value')).map((el) => el.value.trim()).filter(Boolean);
          const previousFields = new Map((powerFields || []).filter((field) => field && typeof field === 'object').map((field) => [String(field.id || ''), field]));
          const configuredFields = Array.prototype.slice.call(rootEl.querySelectorAll('[data-power-field-row]')).map((row) => {
            const id = row.querySelector('[data-power-field-id]').value || U.uid('powerfield');
            const name = row.querySelector('[data-power-field-name]').value.trim();
            if (!name) return null;
            const type = row.querySelector('[data-power-field-type]').value;
            const field = Object.assign({}, previousFields.get(String(id)) || {}, { id: id, name: name, type: type });
            if (type === 'select' || type === 'levels') field.options = U.splitLines(row.querySelector('[data-power-field-options]').value);
            else delete field.options;
            if (type === 'number') field.unit = row.querySelector('[data-power-field-unit]').value.trim();
            else delete field.unit;
            return field;
          }).filter(Boolean);
          const previousRelationshipTypes = new Map(powerRelationshipTypes.map((type) => [String(type.value), type]));
          const seenRelationshipTypes = new Set();
          const configuredRelationshipTypes = Array.prototype.slice.call(rootEl.querySelectorAll('[data-power-relation-row]')).map((row) => {
            const value = row.querySelector('[data-power-relation-value]').value.trim();
            const label = row.querySelector('[data-power-relation-label]').value.trim();
            if (!value || seenRelationshipTypes.has(value)) return null;
            seenRelationshipTypes.add(value);
            return Object.assign({}, previousRelationshipTypes.get(value) || {}, { value: value, label: label || value });
          }).filter(Boolean);
          const enablePowerSystem = rootEl.querySelector('#we-power-enabled').checked;
          if (enablePowerSystem || Object.keys(powerSystem).length || configuredFields.length) {
            next.powerSystem = Object.assign({}, powerSystem, {
              enabled: enablePowerSystem,
              fields: configuredFields,
              relationshipTypes: configuredRelationshipTypes
            });
            if (Object.prototype.hasOwnProperty.call(powerSystem, 'relationTypes')) {
              next.powerSystem.relationTypes = configuredRelationshipTypes;
            }
          } else {
            delete next.powerSystem;
          }
          WB.Store.upsertWorld(next);
          UI.closeModal();
          UI.toast(isNew ? '已新建条目' : '条目已保存');
          if (isNew) location.hash = '#/world/' + encodeURIComponent(next.id);
        });
        rootEl.addEventListener('click', (e) => {
          const remove = e.target.closest('[data-we-remove]');
          if (remove) { remove.closest('.we-point-row').remove(); return; }
          const removePowerField = e.target.closest('[data-power-field-remove]');
          if (removePowerField) { removePowerField.closest('[data-power-field-row]').remove(); return; }
          const removePowerRelation = e.target.closest('[data-power-relation-remove]');
          if (removePowerRelation) { removePowerRelation.closest('[data-power-relation-row]').remove(); return; }
          if (e.target.closest('#we-add-point')) {
            const fields = worldFieldsFor(val(rootEl, '#we-category'), data);
            rootEl.querySelector('#we-point-list').insertAdjacentHTML('beforeend', pointRow({ key: '', value: '' }));
            const row = rootEl.querySelector('#we-point-list').lastElementChild;
            const select = row.querySelector('.we-point-key');
            select.innerHTML = fieldOptions(fields, '');
            return;
          }
          if (e.target.closest('#we-add-source')) {
            rootEl.querySelector('#we-source-list').insertAdjacentHTML('beforeend', '<div class="we-point-row"><input class="we-source-value" type="text" placeholder="资料名称或链接"><button class="icon-btn we-row-remove" type="button" data-we-remove aria-label="移除来源">' + UI.ic('close', 14) + '</button></div>');
          }
          if (e.target.closest('#we-power-add-field')) {
            rootEl.querySelector('#we-power-field-list').insertAdjacentHTML('beforeend', powerSystemFieldRow({ id: U.uid('powerfield'), type: 'text' }));
          }
          if (e.target.closest('#we-power-add-relation')) {
            rootEl.querySelector('#we-power-relation-list').insertAdjacentHTML('beforeend', powerSystemRelationshipTypeRow(null));
          }
        });
        rootEl.querySelector('#we-power-enabled')?.addEventListener('change', (event) => {
          rootEl.querySelector('#we-power-fields-wrap').hidden = !event.target.checked;
        });
        rootEl.querySelector('#we-power-field-list')?.addEventListener('change', (event) => {
          const fieldType = event.target.closest('[data-power-field-type]');
          if (!fieldType) return;
          const row = fieldType.closest('[data-power-field-row]');
          const type = fieldType.value;
          row.querySelector('[data-power-field-options]').hidden = type !== 'select' && type !== 'levels';
          row.querySelector('[data-power-field-unit]').hidden = type !== 'number';
        });
        rootEl.querySelector('#we-category')?.addEventListener('change', (e) => {
          const value = e.target.value;
          rootEl.querySelector('.we-category-custom-wrap').hidden = value !== '__custom';
          const fields = worldFieldsFor(value, data);
          rootEl.querySelectorAll('.we-point-key').forEach((select) => {
            const old = select.value;
            select.innerHTML = fieldOptions(fields, fields.includes(old) ? old : '');
            if (old && !fields.includes(old)) select.insertAdjacentHTML('beforeend', '<option value="' + esc(old) + '" selected>' + esc(old) + '</option>');
          });
        });
      }
    });
  }

  // ---------------- Revelation ----------------
  function openRevelationEditor(input) {
    const data = WB.Store.data;
    if (!data) return;
    const isNew = !input;
    const r = input ? U.clone(input) : {
      id: nextId(data.revelations.map((x) => x.id), 'R-', 2), title: '', truth: '', characterKnowledge: '', plannedReveal: '',
      actualStatus: '', plannedChapter: null, eventIds: [], characterIds: [], source: '', status: '未安排揭露', category: '', subcategory: '', tags: []
    };
    r.eventIds = linkedEventIds(data, 'revelations', r.id, r.eventIds);
    const body =
      '<div class="ed-form"><div class="ed-grid ed-grid-2">' +
        fld('编号', '<input id="re-id" type="text" value="' + esc(r.id) + '"' + (isNew ? '' : ' disabled') + '>', isNew ? '自动生成，可修改' : '编号创建后不可改') +
        fld('状态', '<input id="re-status" type="text" value="' + esc(r.status || '') + '" placeholder="如：计划揭示 / 已揭示 / 待定">') +
        fld('标题', '<input id="re-title" type="text" value="' + esc(r.title || '') + '" placeholder="这条信息揭露是什么">', '', 'span-2') +
        narrativeClassificationFields('clue', data, r, 're') +
        fld('作者真相', '<textarea id="re-truth" rows="3">' + esc(r.truth || '') + '</textarea>', '', 'span-2') +
        fld('人物认知（谁知道、知道多少）', '<textarea id="re-knowledge" rows="3">' + esc(r.characterKnowledge || '') + '</textarea>') +
        fld('计划揭露方式', '<textarea id="re-planned" rows="3">' + esc(r.plannedReveal || '') + '</textarea>') +
        fld('正文实际揭露状态', '<textarea id="re-actual" rows="2">' + esc(r.actualStatus || '') + '</textarea>', '', 'span-2') +
        fld('计划章节', '<input id="re-chapter" type="number" min="1" step="1" value="' + (r.plannedChapter == null ? '' : esc(r.plannedChapter)) + '" placeholder="留空表示未安排">') +
        fld('关联情节点（可搜索、多选）', eventPicker('re-events', data, r.eventIds)) +
        fld('关联角色（可搜索、多选）', characterPicker('re-chars', data, r.characterIds)) +
        fld('来源 / 备注', '<input id="re-source" type="text" value="' + esc(r.source || '') + '">', '', 'span-2') +
      '</div></div>';
    UI.modal({
      title: isNew ? '新建信息揭露' : '编辑信息揭露 · ' + r.id,
      body: body, size: 'lg',
      footer: '<button type="button" class="btn btn-ghost" data-modal-close>取消</button><button type="button" class="btn btn-primary" id="re-save">' + UI.ic('save', 16) + ' 保存</button>',
      onMount: (rootEl) => {
        bindEventPickers(rootEl);
        bindCharacterPickers(rootEl);
        bindNarrativeClassification(rootEl, 'clue', data, 're');
        rootEl.querySelector('#re-save').addEventListener('click', () => {
          const title = val(rootEl, '#re-title');
          if (!title) { UI.toast('请填写标题', 'err'); return; }
          const next = U.clone(r);
          next.id = isNew ? (val(rootEl, '#re-id') || r.id) : r.id;
          next.title = title;
          Object.assign(next, readNarrativeClassification(rootEl, 're'));
          next.status = val(rootEl, '#re-status');
          next.truth = val(rootEl, '#re-truth');
          next.characterKnowledge = val(rootEl, '#re-knowledge');
          next.plannedReveal = val(rootEl, '#re-planned');
          next.actualStatus = val(rootEl, '#re-actual');
          next.plannedChapter = numOrNull(val(rootEl, '#re-chapter'));
          next.eventIds = selectedChecks(rootEl, 're-events');
          next.characterIds = selectedChecks(rootEl, 're-chars');
          next.source = val(rootEl, '#re-source');
          WB.Store.upsertRevelation(next);
          UI.closeModal();
          UI.toast(isNew ? '已新建信息揭露' : '已保存');
        });
      }
    });
  }

  // ---------------- Foreshadow ----------------
  function openForeshadowEditor(input) {
    const data = WB.Store.data;
    if (!data) return;
    const isNew = !input;
    const f = input ? U.clone(input) : {
      id: nextId(data.foreshadows.map((x) => x.id), 'F-', 2), title: '', clue: '', surface: '', truth: '', status: '',
      eventIds: [], characterIds: [], plannedChapter: null, source: '', resolved: false, category: '', subcategory: '', tags: []
    };
    f.eventIds = linkedEventIds(data, 'foreshadows', f.id, f.eventIds);
    const body =
      '<div class="ed-form"><div class="ed-grid ed-grid-2">' +
        fld('编号', '<input id="fe-id" type="text" value="' + esc(f.id) + '"' + (isNew ? '' : ' disabled') + '>') +
        fld('埋设章节', '<input id="fe-chapter" type="number" min="1" step="1" value="' + (f.plannedChapter == null ? '' : esc(f.plannedChapter)) + '" placeholder="留空表示未定">') +
        fld('标题', '<input id="fe-title" type="text" value="' + esc(f.title || '') + '" placeholder="伏笔名称">', '', 'span-2') +
        narrativeClassificationFields('clue', data, f, 'fe') +
        fld('表面线索（读者 / 人物看到什么）', '<textarea id="fe-clue" rows="3">' + esc(f.clue || '') + '</textarea>', '', 'span-2') +
        fld('表层理解', '<textarea id="fe-surface" rows="2">' + esc(f.surface || '') + '</textarea>') +
        fld('真实含义 / 回收方式', '<textarea id="fe-truth" rows="2">' + esc(f.truth || '') + '</textarea>') +
        fld('状态', '<input id="fe-status" type="text" value="' + esc(f.status || '') + '">', '', 'span-2') +
        '<div class="fld span-2"><span class="fld-label">回收情况</span><div class="chk-pills">' + check('已在正文中完成回收', 'fe-resolved', f.resolved) + '</div></div>' +
        fld('关联情节点（可搜索、多选）', eventPicker('fe-events', data, f.eventIds)) +
        fld('关联角色（可搜索、多选）', characterPicker('fe-chars', data, f.characterIds)) +
        fld('来源 / 备注', '<input id="fe-source" type="text" value="' + esc(f.source || '') + '">', '', 'span-2') +
      '</div></div>';
    UI.modal({
      title: isNew ? '新建伏笔' : '编辑伏笔 · ' + f.id,
      body: body, size: 'lg',
      footer: '<button type="button" class="btn btn-ghost" data-modal-close>取消</button><button type="button" class="btn btn-primary" id="fe-save">' + UI.ic('save', 16) + ' 保存</button>',
      onMount: (rootEl) => {
        bindEventPickers(rootEl);
        bindCharacterPickers(rootEl);
        bindNarrativeClassification(rootEl, 'clue', data, 'fe');
        rootEl.querySelector('#fe-save').addEventListener('click', () => {
          const title = val(rootEl, '#fe-title');
          if (!title) { UI.toast('请填写标题', 'err'); return; }
          const next = U.clone(f);
          next.id = isNew ? (val(rootEl, '#fe-id') || f.id) : f.id;
          next.title = title;
          Object.assign(next, readNarrativeClassification(rootEl, 'fe'));
          next.clue = val(rootEl, '#fe-clue');
          next.surface = val(rootEl, '#fe-surface');
          next.truth = val(rootEl, '#fe-truth');
          next.status = val(rootEl, '#fe-status');
          next.plannedChapter = numOrNull(val(rootEl, '#fe-chapter'));
          next.resolved = rootEl.querySelector('.fe-resolved').checked;
          next.eventIds = selectedChecks(rootEl, 'fe-events');
          next.characterIds = selectedChecks(rootEl, 'fe-chars');
          next.source = val(rootEl, '#fe-source');
          WB.Store.upsertForeshadow(next);
          UI.closeModal();
          UI.toast(isNew ? '已新建伏笔' : '已保存');
        });
      }
    });
  }

  // ---------------- Question ----------------
  function openQuestionEditor(input) {
    const data = WB.Store.data;
    if (!data) return;
    const isNew = !input;
    const q = input ? U.clone(input) : {
      id: nextId(data.openQuestions.map((x) => x.id), 'q', 2), category: '待分类', priority: '中', status: 'open',
      title: '', detail: '', eventIds: [], characterIds: [], source: ''
    };
    const body =
      '<div class="ed-form"><div class="ed-grid ed-grid-2">' +
        fld('标题（待定问题）', '<input id="qe-title" type="text" value="' + esc(q.title || '') + '" placeholder="需要作者决定的问题">', '', 'span-2') +
        fld('问题领域', '<input id="qe-category" type="text" value="' + esc(q.category || '') + '" placeholder="独立于故事线索分类，如：章节安排 / 设定待定">') +
        fld('优先级', '<select id="qe-priority">' + options([['高', '高'], ['中', '中'], ['低', '低']], q.priority) + '</select>') +
        fld('状态', '<select id="qe-status">' + options([['open', '待定'], ['resolved', '已解决'], ['parked', '暂缓']], q.status || 'open') + '</select>') +
        fld('说明 / 需要决定什么', '<textarea id="qe-detail" rows="4">' + esc(q.detail || '') + '</textarea>', '', 'span-2') +
        fld('关联情节点（可搜索、多选）', eventPicker('qe-events', data, q.eventIds)) +
        fld('关联角色（可搜索、多选）', characterPicker('qe-chars', data, q.characterIds)) +
        fld('来源 / 备注', '<input id="qe-source" type="text" value="' + esc(q.source || '') + '">', '', 'span-2') +
      '</div></div>';
    UI.modal({
      title: isNew ? '新建待定问题' : '编辑待定问题',
      body: body, size: 'lg',
      footer: '<button type="button" class="btn btn-ghost" data-modal-close>取消</button><button type="button" class="btn btn-primary" id="qe-save">' + UI.ic('save', 16) + ' 保存</button>',
      onMount: (rootEl) => {
        bindEventPickers(rootEl);
        bindCharacterPickers(rootEl);
        rootEl.querySelector('#qe-save').addEventListener('click', () => {
          const title = val(rootEl, '#qe-title');
          if (!title) { UI.toast('请填写问题标题', 'err'); return; }
          const next = U.clone(q);
          next.title = title;
          next.category = val(rootEl, '#qe-category');
          next.priority = val(rootEl, '#qe-priority');
          next.status = val(rootEl, '#qe-status');
          next.detail = val(rootEl, '#qe-detail');
          next.eventIds = selectedChecks(rootEl, 'qe-events');
          next.characterIds = selectedChecks(rootEl, 'qe-chars');
          next.source = val(rootEl, '#qe-source');
          WB.Store.upsertQuestion(next);
          UI.closeModal();
          UI.toast(isNew ? '已新建待定问题' : '已保存');
        });
      }
    });
  }

  // ---------------- Chapter ----------------
  function openChapterEditor(input) {
    const data = WB.Store.data;
    if (!data) return;
    const isNew = !input;
    const ch = input ? U.clone(input) : { no: Math.max(0, ...data.chapters.map((c) => c.no || 0)) + 1, title: '', status: '待定', kind: 'suggested', eventIds: [], summary: '' };
    const body =
      '<div class="ed-form"><div class="ed-grid ed-grid-2">' +
        fld('章节序号', '<input id="che-no" type="number" min="1" step="1" value="' + esc(ch.no) + '"' + (isNew ? '' : ' disabled') + '>', isNew ? '新章节默认追加在末尾' : '序号创建后不可改') +
        fld('章节标题', '<input id="che-title" type="text" value="' + esc(ch.title || '') + '" placeholder="如：转折点">') +
        fld('稿件 / 安排状态', '<input id="che-status" type="text" value="' + esc(ch.status || '') + '">') +
        fld('阶段类型', '<select id="che-kind">' + options([['draft', '草稿 / 修订中'], ['directional', '大纲已定 · 待细化'], ['suggested', '构思建议 · 待确认'], ['confirmed', '已确认']], ch.kind) + '</select>') +
        fld('本章摘要', '<textarea id="che-summary" rows="3">' + esc(ch.summary || '') + '</textarea>', '', 'span-2') +
        fld('覆盖事件（可多选）', multi('che-events', eventItems(data), ch.eventIds, 8), '', 'span-2') +
      '</div></div>';
    UI.modal({
      title: isNew ? '新建章节' : '编辑章节 · 第' + ch.no + '章',
      body: body, size: 'lg',
      footer: '<button type="button" class="btn btn-ghost" data-modal-close>取消</button><button type="button" class="btn btn-primary" id="che-save">' + UI.ic('save', 16) + ' 保存</button>',
      onMount: (rootEl) => {
        rootEl.querySelector('#che-save').addEventListener('click', () => {
          const next = U.clone(ch);
          if (isNew) next.no = numOrNull(val(rootEl, '#che-no')) || ch.no;
          next.title = val(rootEl, '#che-title');
          next.status = val(rootEl, '#che-status');
          next.kind = val(rootEl, '#che-kind');
          next.summary = val(rootEl, '#che-summary');
          next.eventIds = selectedValues(rootEl, 'che-events');
          WB.Store.upsertChapter(next);
          UI.closeModal();
          UI.toast('章节已保存');
        });
      }
    });
  }

  // ---------------- Thread ----------------
  function openThreadEditor(input) {
    const data = WB.Store.data;
    if (!data) return;
    const isNew = !input;
    const t = input ? U.clone(input) : {
      id: U.uid('thread'), name: '', type: 'side', typeLabel: '支线', color: '#c9744a', summary: '', status: '待完善',
      eventIds: [], characterIds: [], authorNote: '', readerNote: ''
    };
    const types = [['main', '主线'], ['side', '支线 / 明线'], ['dark', '暗线'], ['character', '人物线'], ['world', '世界观线'], ['mystery', '悬念线']];
    const body =
      '<div class="ed-form"><div class="ed-grid ed-grid-2">' +
        fld('故事线名称', '<input id="te-name" type="text" value="' + esc(t.name || '') + '">', '', 'span-2') +
        fld('类型', '<select id="te-type">' + options(types, t.type) + '</select>') +
        fld('类型标签（显示用）', '<input id="te-typelabel" type="text" value="' + esc(t.typeLabel || '') + '" placeholder="如：主线 / 人物线">') +
        fld('状态', '<input id="te-status" type="text" value="' + esc(t.status || '') + '">') +
        fld('代表色', '<input id="te-color" type="color" value="' + esc(t.color || '#c9744a') + '">', '', 'fld-color') +
        fld('故事线梗概', '<textarea id="te-summary" rows="3">' + esc(t.summary || '') + '</textarea>', '', 'span-2') +
        fld('作者备注（因果 / 不能写崩的部分）', '<textarea id="te-author" rows="3">' + esc(t.authorNote || '') + '</textarea>', '', 'span-2') +
        fld('读者视角', '<textarea id="te-reader" rows="2">' + esc(t.readerNote || '') + '</textarea>', '', 'span-2') +
        '<div class="fld span-2"><span class="fld-label">包含情节点（按故事线顺序）</span>' +
          '<div class="thread-order-tools">' + threadEventMulti(data, t.eventIds) +
            '<div class="order-btns"><button type="button" class="btn btn-ghost btn-sm" id="te-ev-up" title="上移选中项">' + UI.ic('arrowUpRight', 14) + ' 上移</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" id="te-ev-down" title="下移选中项">' + UI.ic('chevronDown', 14) + ' 下移</button>' +
            '<span class="fld-hint">按住 Ctrl / ⌘ 可多选；选中后用上移 / 下移调整它在本故事线中的顺序，不影响其他故事线。</span></div>' +
          '</div></div>' +
        fld('关联角色（可搜索、多选）', characterPicker('te-chars', data, t.characterIds)) +
        fld('关联故事（可多选）', multi('te-stories', storyItems(data), t.storyIds || [], 6), '故事线与故事是多对多关系：一条故事线可以跨越多个故事，一个故事也可以关联多条故事线。', 'span-2') +
      '</div></div>';
    UI.modal({
      title: isNew ? '新建故事线' : '编辑故事线 · ' + t.name,
      body: body, size: 'lg',
      footer: '<button type="button" class="btn btn-ghost" data-modal-close>取消</button><button type="button" class="btn btn-primary" id="te-save">' + UI.ic('save', 16) + ' 保存</button>',
      onMount: (rootEl) => {
        bindCharacterPickers(rootEl);
        const typeSelect = rootEl.querySelector('#te-type');
        const typeLabelInput = rootEl.querySelector('#te-typelabel');
        const defaultLabels = { main: '主线', side: '支线', dark: '暗线', character: '人物线', world: '世界观线', mystery: '悬念线' };
        let previousDefaultLabel = defaultLabels[t.type] || t.typeLabel || '';
        typeSelect.addEventListener('change', () => {
          if (typeLabelInput.value.trim() === previousDefaultLabel || !typeLabelInput.value.trim()) {
            typeLabelInput.value = defaultLabels[typeSelect.value] || typeSelect.value;
          }
          previousDefaultLabel = defaultLabels[typeSelect.value] || typeSelect.value;
        });
        const evSelect = rootEl.querySelector('.te-events');
        const moveSelected = (dir) => {
          if (!evSelect || evSelect.selectedIndex < 0) return;
          const opt = evSelect.options[evSelect.selectedIndex];
          const sib = dir < 0 ? opt.previousElementSibling : opt.nextElementSibling;
          if (!sib || !sib.selected) return;
          if (dir < 0) evSelect.insertBefore(opt, sib);
          else evSelect.insertBefore(sib, opt);
          evSelect.focus();
          evSelect.dispatchEvent(new Event('change', { bubbles: true }));
        };
        const upBtn = rootEl.querySelector('#te-ev-up');
        const downBtn = rootEl.querySelector('#te-ev-down');
        if (upBtn) upBtn.addEventListener('click', () => moveSelected(-1));
        if (downBtn) downBtn.addEventListener('click', () => moveSelected(1));
        rootEl.querySelector('#te-save').addEventListener('click', () => {
          const name = val(rootEl, '#te-name');
          if (!name) { UI.toast('请填写故事线名称', 'err'); return; }
          const next = U.clone(t);
          next.name = name;
          next.type = val(rootEl, '#te-type');
          next.typeLabel = val(rootEl, '#te-typelabel');
          next.status = val(rootEl, '#te-status');
          next.color = val(rootEl, '#te-color') || '#c9744a';
          next.summary = val(rootEl, '#te-summary');
          next.authorNote = val(rootEl, '#te-author');
          next.readerNote = val(rootEl, '#te-reader');
          next.eventIds = selectedValues(rootEl, 'te-events');
          next.characterIds = selectedChecks(rootEl, 'te-chars');
          next.storyIds = selectedValues(rootEl, 'te-stories');
          WB.Store.upsertThread(next);
          UI.closeModal();
          UI.toast(isNew ? '已新建故事线' : '故事线已保存');
        });
      }
    });
  }

  WB.Edit = {
    character: openCharacterEditor, ability: openAbilityEditor, world: openWorldEditor, revelation: openRevelationEditor,
    foreshadow: openForeshadowEditor, question: openQuestionEditor, chapter: openChapterEditor, thread: openThreadEditor
  };
})(typeof window !== 'undefined' ? window : globalThis);
