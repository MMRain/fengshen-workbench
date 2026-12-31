(function (root) {
  'use strict';
  const WB = root.WB = root.WB || {};
  const UI = WB.UI, U = WB.U, esc = U.esc, ic = UI.ic;
  const Views = WB.Views = WB.Views || {};
  const B = WB.ViewBits;

  function sortedEvents(data) { return data.events.slice().sort((a, b) => (a.order || 0) - (b.order || 0)); }

  function chapterAnchor(event) {
    const value = Number(event && event.chapterNo);
    if (Number.isInteger(value) && value > 0) return value;
    const match = /(?:第\s*)?(\d+)\s*章/.exec(String(event && event.chapter || ''));
    return match ? Number(match[1]) : null;
  }

  function eventSignalsFor(event, characterId) {
    const signals = [];
    const addDirectSignal = (status, directLabel, pendingLabel, suggestedLabel) => {
      const state = String(status || '').toLowerCase();
      if (state === 'confirmed' || state === 'directional') {
        signals.push({ rank: 3, label: directLabel });
      } else if (state === 'pending') {
        signals.push({ rank: 1, label: pendingLabel });
      } else if (state === 'suggested') {
        signals.push({ rank: 1, label: suggestedLabel });
      } else {
        signals.push({ rank: 1, label: directLabel === '直接参与' ? '参与记录' : '目的记录' });
      }
    };
    (event.participants || []).forEach((person) => {
      if (person && String(person.characterId) === String(characterId)) addDirectSignal(person.status, '直接参与', '待定参与', '建议参与');
    });
    (event.purposes || []).forEach((purpose) => {
      if (purpose && String(purpose.actorId) === String(characterId)) addDirectSignal(purpose.status, '推动目的', '待定目的', '建议目的');
    });
    if ((event.observers || []).some((observer) => observer && String(observer.characterId) === String(characterId))) {
      signals.push({ rank: 2, label: '观察' });
    }
    if (String(event.povCharacterId || '') === String(characterId)) signals.push({ rank: 1, label: '视角' });
    return signals;
  }

  function compareStoryTimeDescending(left, right) {
    const leftTime = UI.eventTimeSort(left.event);
    const rightTime = UI.eventTimeSort(right.event);
    if (leftTime.day != null && rightTime.day != null) {
      if (leftTime.day !== rightTime.day) return rightTime.day - leftTime.day;
      if (leftTime.slot !== rightTime.slot) return rightTime.slot - leftTime.slot;
      if (leftTime.clock !== rightTime.clock) return rightTime.clock - leftTime.clock;
    } else if (leftTime.day != null) return -1;
    else if (rightTime.day != null) return 1;
    return 0;
  }

  function compareActivity(left, right) {
    if (left.kind !== right.kind) return right.kind - left.kind;
    if (left.kind === 1 && left.chapterNo !== right.chapterNo) return right.chapterNo - left.chapterNo;
    if (left.kind === 0) {
      const timeOrder = compareStoryTimeDescending(left, right);
      if (timeOrder) return timeOrder;
      const leftHasTime = UI.eventTimeSort(left.event).day != null;
      const rightHasTime = UI.eventTimeSort(right.event).day != null;
      if (!leftHasTime && !rightHasTime) {
        const orderDifference = Number(right.event.order || 0) - Number(left.event.order || 0);
        if (orderDifference) return orderDifference;
      }
    }
    if (left.signal.rank !== right.signal.rank) return right.signal.rank - left.signal.rank;
    if (left.kind === 1) {
      const timeOrder = compareStoryTimeDescending(left, right);
      if (timeOrder) return timeOrder;
    }
    const orderDifference = Number(right.event.order || 0) - Number(left.event.order || 0);
    return orderDifference || right.eventIndex - left.eventIndex;
  }

  function recentCharacterActivities(data) {
    const events = sortedEvents(data);
    const characterIds = new Set((data.characters || []).map((character) => String(character.id)));
    const chapterNos = Array.from(new Set(events.map(chapterAnchor).filter((value) => value != null))).sort((a, b) => b - a).slice(0, 3);
    const recentChapters = new Set(chapterNos);
    const activities = new Map();
    events.forEach((event, eventIndex) => {
      const chapterNo = chapterAnchor(event);
      if (chapterNo != null && !recentChapters.has(chapterNo)) return;
      const kind = chapterNo == null ? 0 : 1;
      const linkedIds = new Set();
      (event.participants || []).forEach((person) => { if (person && person.characterId) linkedIds.add(String(person.characterId)); });
      (event.purposes || []).forEach((purpose) => { if (purpose && purpose.actorId) linkedIds.add(String(purpose.actorId)); });
      (event.observers || []).forEach((observer) => { if (observer && observer.characterId) linkedIds.add(String(observer.characterId)); });
      if (event.povCharacterId) linkedIds.add(String(event.povCharacterId));
      linkedIds.forEach((id) => {
        if (!characterIds.has(id)) return;
        const signal = eventSignalsFor(event, id).sort((a, b) => b.rank - a.rank)[0];
        if (!signal) return;
        const candidate = { kind: kind, chapterNo: chapterNo, event: event, eventIndex: eventIndex, signal: signal };
        const current = activities.get(id);
        if (!current || compareActivity(candidate, current) < 0) activities.set(id, candidate);
      });
    });
    return { activities: activities, hasNumberedChapters: chapterNos.length > 0 };
  }


  // ============================================================
  // Characters list
  // ============================================================
  Views.characters = function (ctx) {
    const d = ctx.data;
    const ui = ctx.ui.characters || (ctx.ui.characters = { q: '', status: '', category: '', subcategory: '' });
    const q = ui.q || '';
    const status = ui.status || '';
    const category = ui.category || '';
    const subcategory = ui.subcategory || '';
    const taxonomy = WB.getNarrativeTaxonomy('character', d);
    const categoryNames = Array.from(new Set(taxonomy.map((item) => item.title).concat(
      (d.characters || []).map((character) => String(character.category || '').trim()).filter(Boolean)
    )));
    const activeCategory = taxonomy.find((item) => item.title === category);
    const subcategoryNames = activeCategory ? activeCategory.subcategories : [];
    const categoryOptions = '<option value="">全部叙事分类</option>' + categoryNames.map((name) =>
      '<option value="' + esc(name) + '"' + (category === name ? ' selected' : '') + '>' + esc(name) + '</option>'
    ).join('');
    const subcategoryOptions = '<option value="">全部二级分类</option>' + subcategoryNames.map((name) =>
      '<option value="' + esc(name) + '"' + (subcategory === name ? ' selected' : '') + '>' + esc(name) + '</option>'
    ).join('');
    const statusOptions = '<option value="">全部档案状态</option>' + Array.from(new Set((d.characters || [])
      .map((character) => String(character.status || '').trim()).filter(Boolean)))
      .sort((a, b) => a.localeCompare(b, 'zh-CN'))
      .map((value) => '<option value="' + esc(value) + '"' + (status === value ? ' selected' : '') + '>' + esc(value) + '</option>')
      .join('');
    const recordTags = (character) => WB.NarrativeClassification.tags(character);
    const matches = (character) => {
      if (category && String(character.category || '') !== category) return false;
      if (subcategory && String(character.subcategory || '') !== subcategory) return false;
      if (status && character.status !== status) return false;
      if (!q) return true;
      const haystack = [
        character.name, character.id, character.role, character.identity, character.faction,
        character.tier, character.status, character.summary, character.goal, character.abilities,
        character.authorTruth, character.readerKnown, character.category, character.subcategory,
        recordTags(character).join(' ')
      ].join(' ');
      return U.includesText(haystack, q);
    };
    const filtered = (d.characters || []).filter(matches);
    const recent = recentCharacterActivities(d);
    const categoryRank = new Map(categoryNames.map((name, index) => [name, index]));
    const comparePeople = (left, right) => {
      const leftRank = categoryRank.has(String(left.category || '').trim()) ? categoryRank.get(String(left.category || '').trim()) : categoryNames.length;
      const rightRank = categoryRank.has(String(right.category || '').trim()) ? categoryRank.get(String(right.category || '').trim()) : categoryNames.length;
      if (leftRank !== rightRank) return leftRank - rightRank;
      const leftActivity = recent.activities.get(String(left.id));
      const rightActivity = recent.activities.get(String(right.id));
      if (leftActivity && !rightActivity) return -1;
      if (!leftActivity && rightActivity) return 1;
      if (leftActivity && rightActivity) return compareActivity(leftActivity, rightActivity);
      return 0;
    };
    const activityCue = (character) => {
      const activity = recent.activities.get(String(character.id));
      if (!activity) return recent.hasNumberedChapters ? '近三章暂无记录' : '暂无参与记录';
      const signal = activity.signal.label;
      if (activity.kind === 1) return '第' + activity.chapterNo + '章 · ' + signal;
      const fallback = UI.eventTimeSort(activity.event).day != null ? '按故事时间' : '按情节点顺序';
      return fallback + ' · ' + signal;
    };
    const characterCard = (character) => {
      const pinned = Boolean(character.libraryPinned);
      const importance = String(character.category || '').trim() || '未分类';
      const activity = recent.activities.get(String(character.id));
      const eventLink = activity ? '#/event/' + encodeURIComponent(activity.event.id) : '';
      const activityText = activityCue(character);
      return '<article class="char-card wb-library-card' + (pinned ? ' is-pinned' : '') + '" style="--accent:' + esc(character.color || '#999') + '">' +
        '<div class="wb-library-card-top"><a class="wb-library-main" href="#/characters/' + encodeURIComponent(character.id) + '"><span class="avatar">' + esc(U.initial(character.name)) + '</span><span class="char-card-title"><strong>' + esc(character.name || character.id) + (character.secret ? ' ' + ic('lock', 12) : '') + '</strong><small>' + esc(character.role || character.identity || '') + '</small></span></a>' +
          '<button class="wb-library-pin' + (pinned ? ' is-active' : '') + '" type="button" data-character-pin="' + esc(character.id) + '" aria-pressed="' + (pinned ? 'true' : 'false') + '" aria-label="' + (pinned ? '取消' : '手动') + '置顶 ' + esc(character.name || character.id) + '" title="' + (pinned ? '取消手动置顶' : '手动置顶') + '">' + ic('pin', 14) + '<span>' + (pinned ? '已置顶' : '置顶') + '</span></button></div>' +
        '<div class="wb-library-card-info"><span class="wb-taxonomy-chip wb-library-importance">' + esc(importance) + '</span>' + (character.subcategory ? '<span class="wb-taxonomy-chip wb-library-subcategory">' + esc(character.subcategory) + '</span>' : '') + '</div>' +
        '<a class="wb-library-activity" href="' + (eventLink || '#/characters/' + encodeURIComponent(character.id)) + '" title="' + esc(activityText) + '">' + ic(activity && activity.signal.rank >= 3 ? 'users' : 'clock', 13) + '<span>' + esc(activityText) + '</span></a>' +
      '</article>';
    };

    const sortPeople = (people) => people.slice().sort(comparePeople);
    const pinnedPeople = sortPeople(filtered.filter((character) => character.libraryPinned));
    const groups = categoryNames.map((name) => ({
      name: name,
      people: sortPeople(filtered.filter((character) => !character.libraryPinned && String(character.category || '').trim() === name))
    })).filter((group) => group.people.length);
    const unclassified = sortPeople(filtered.filter((character) => !character.libraryPinned && !String(character.category || '').trim()));
    if (unclassified.length) groups.push({ name: '未分类（保留旧人物）', people: unclassified });

    const content = pinnedPeople.length || groups.length
      ? (pinnedPeople.length ? '<section class="section-block wb-library-group wb-library-pinned-group"><h3 class="sec-title">' + ic('pin', 17) + ' 手动置顶 <span class="muted">' + pinnedPeople.length + ' 位</span></h3><div class="char-grid wb-character-library-grid">' + pinnedPeople.map(characterCard).join('') + '</div></section>' : '') +
        groups.map((group) =>
          '<section class="section-block wb-library-group"><h3 class="sec-title">' + ic('users', 17) + ' ' + esc(group.name) + ' <span class="muted">' + group.people.length + ' 位</span></h3>' +
          '<div class="char-grid wb-character-library-grid">' + group.people.map(characterCard).join('') + '</div></section>'
        ).join('')
      : '<div class="card">' + UI.empty('没有符合条件的人物。', 'characters') + '</div>';

    const html =
      '<section class="wb-page-intro"><div><span class="eyebrow">人物 · 按叙事分量整理</span><h2>人物库</h2><p>先看手动置顶，再按叙事分量与近三章参与排序；待定 / 建议记录不计为强参与。筛选和搜索用于辅助定位。</p></div><div class="wb-intro-actions"><button class="btn btn-secondary" type="button" data-manage-narrative-taxonomy="character">管理人物分类</button><button class="btn btn-primary" id="char-new" type="button">' + ic('plus', 16) + ' 新增人物</button></div></section>' +
      '<div class="wb-filterbar wb-library-filterbar"><label class="wb-filter-select"><span>叙事分类</span><select id="f-chars-category">' + categoryOptions + '</select></label><label class="wb-filter-select"><span>细分分类</span><select id="f-chars-subcategory"' + (category ? '' : ' disabled') + '>' + subcategoryOptions + '</select></label><label class="wb-filter-select"><span>档案状态</span><select id="f-chars-status">' + statusOptions + '</select></label><div class="wb-search"><span>' + ic('search', 15) + '</span><input id="f-chars-q" type="search" placeholder="搜索姓名、身份、简介、标签…" value="' + esc(q) + '"></div><span class="wb-filter-count">' + filtered.length + ' / ' + (d.characters || []).length + ' 位人物</span></div>' +
      content;

    return {
      title: '人物库',
      subtitle: '按叙事分量归类人物；未分类旧记录保持原样',
      html: html,
      mount: function (rootEl) {
        rootEl.querySelector('#f-chars-q')?.addEventListener('input', (event) => { ui.q = event.target.value; ctx.render(); });
        rootEl.querySelector('#f-chars-status')?.addEventListener('change', (event) => { ui.status = event.target.value; ctx.render(); });
        rootEl.querySelector('#f-chars-category')?.addEventListener('change', (event) => { ui.category = event.target.value; ui.subcategory = ''; ctx.render(); });
        rootEl.querySelector('#f-chars-subcategory')?.addEventListener('change', (event) => { ui.subcategory = event.target.value; ctx.render(); });
        rootEl.querySelector('[data-manage-narrative-taxonomy="character"]')?.addEventListener('click', () => WB.openNarrativeClassificationManager('character'));
        rootEl.querySelector('#char-new')?.addEventListener('click', () => WB.Edit.character(null));
        rootEl.querySelectorAll('[data-character-pin]').forEach((button) => button.addEventListener('click', (event) => {
          event.preventDefault();
          event.stopPropagation();
          const character = (WB.Store.data.characters || []).find((item) => String(item.id) === String(button.dataset.characterPin));
          if (!character) return;
          WB.Store.touch(() => { character.libraryPinned = !character.libraryPinned; });
        }));
      }
    };
  };
  // ============================================================
  // Character detail
  // ============================================================
  Views.character = function (ctx) {
    const d = ctx.data;
    const c = B.charOf(d, ctx.route.id);
    if (!c) return Views.notFound(ctx, '找不到这个角色', '角色可能已被删除，或链接有误。');
    const ui = ctx.ui || (ctx.ui = {});
    const workspaceTabs = ui.characterWorkspace || (ui.characterWorkspace = {});
    const tabNames = ['story', 'relations', 'abilities', 'profile'];
    const activeTab = tabNames.includes(workspaceTabs[c.id]) ? workspaceTabs[c.id] : 'story';

    const list = d.characters || [];
    const idx = list.findIndex((x) => x.id === c.id);
    const prev = idx > 0 ? list[idx - 1] : null;
    const next = idx >= 0 && idx < list.length - 1 ? list[idx + 1] : null;
    const events = sortedEvents(d);
    const eventById = new Map(events.map((e) => [e.id, e]));
    const threads = (d.threads || []).filter((t) => (t.characterIds || []).includes(c.id));
    const characterRelations = (d.relationships || []).filter((r) =>
      r.fromType === 'character' && r.toType === 'character' &&
      (r.fromId === c.id || r.toId === c.id)
    );
    const currentCharacterRelations = characterRelations.filter((relation) =>
      relation.status === 'confirmed' && !String(relation.endChapter || '').trim() &&
      list.some((character) => String(character.id) === String(relation.fromId === c.id ? relation.toId : relation.fromId))
    );
    const knowledgeRelations = (d.relationships || []).filter((r) =>
      r.type === 'knows' && r.fromType === 'character' && r.fromId === c.id
    );
    const states = (d.characterStates || []).filter((s) => s.characterId === c.id || (WB.characterStateRelationTarget && WB.characterStateRelationTarget(s) === c.id)).slice().sort((a, b) => {
      const eventA = a.eventId && eventById.get(a.eventId);
      const eventB = b.eventId && eventById.get(b.eventId);
      const orderA = eventA ? Number(eventA.order || 0) : (a.chapterNo ? Number(a.chapterNo) * 100000 : Number.MAX_SAFE_INTEGER);
      const orderB = eventB ? Number(eventB.order || 0) : (b.chapterNo ? Number(b.chapterNo) * 100000 : Number.MAX_SAFE_INTEGER);
      return orderA - orderB;
    });
    const activityEvents = events.filter((e) =>
      (e.participants || []).some((p) => p.characterId === c.id) ||
      (e.purposes || []).some((p) => p.actorId === c.id) ||
      (e.observers || []).some((o) => o.characterId === c.id)
    );
    const revs = (d.revelations || []).filter((r) => (r.characterIds || []).includes(c.id));
    const fores = (d.foreshadows || []).filter((f) => (f.characterIds || []).includes(c.id));
    const quests = (d.openQuestions || []).filter((q) => (q.characterIds || []).includes(c.id));
    const worlds = (d.world || []).filter((w) => (w.relatedCharacterIds || []).includes(c.id));
    const characterAbilities = (d.abilities || []).filter((ability) => ability && ability.characterId === c.id);
    const abilityById = new Map(characterAbilities.map((ability) => [String(ability.id), ability]));
    const allAbilityById = new Map((d.abilities || []).filter(Boolean).map((ability) => [String(ability.id), ability]));
    const powerSystemById = new Map((d.world || []).map((item) => [String(item.id), item]));

    const relationStatus = { confirmed: '已确认', directional: '方向已定', pending: '待定', suggested: '建议' };
    const relationHtml = characterRelations.length
      ? '<div class="wb-relation-list">' + characterRelations.map((r) => {
          const otherId = r.fromId === c.id ? r.toId : r.fromId;
          const other = list.find((x) => x.id === otherId);
          if (!other) return '';
          const type = (WB.RelationTypes || []).find((x) => x.value === r.type);
          const direction = r.fromId === c.id ? '当前人物 →' : '← 当前人物';
          return '<article class="wb-relation-card' + (r.secret ? ' is-secret' : '') + '">' +
            '<div class="wb-character-relation-line"><span>' + direction + '</span><strong>' + esc(type ? type.label : r.type || '关系待定') + '</strong><a href="#/characters/' + encodeURIComponent(other.id) + '">' + esc(other.name) + '</a></div>' +
            '<div class="wb-relation-meta"><span class="wb-status wb-status-' + esc(r.status || 'pending') + '">' + esc(relationStatus[r.status] || r.status || '待定') + '</span>' +
              (r.startChapter ? '<span>第' + esc(r.startChapter) + '章起</span>' : '') +
              (r.endChapter ? '<span>至第' + esc(r.endChapter) + '章</span>' : '') +
              (r.secret ? '<span class="wb-secret">作者隐藏</span>' : '') +
            '</div>' +
            (r.note ? '<p class="wb-relation-note">' + esc(r.note) + '</p>' : '') +
            '<div class="wb-relation-actions"><button type="button" class="btn btn-ghost btn-sm" data-char-rel-edit="' + esc(r.id) + '">编辑关系</button><button type="button" class="btn btn-ghost btn-sm btn-danger-text" data-char-rel-delete="' + esc(r.id) + '">移除</button></div>' +
          '</article>';
        }).join('') + '</div>'
      : '<div class="wb-empty-inline"><strong>还没有明确登记的人物关系。</strong><span>共同出场不会自动变成信任、对立或结盟；由你决定是否建立关系。</span></div>';

    const knowledgeTargetTypes = {
      foreshadow: { items: d.foreshadows || [], href: (id) => '#/foreshadows?focus=' + encodeURIComponent(id), label: '伏笔' },
      revelation: { items: d.revelations || [], href: (id) => '#/revelations?focus=' + encodeURIComponent(id), label: '信息揭露' },
      hook: { items: d.hooks || [], href: (id) => '#/clues?focus=' + encodeURIComponent(id), label: '钩子 / 悬念' },
      question: { items: d.openQuestions || [], href: (id) => '#/questions?focus=' + encodeURIComponent(id), label: '待定问题' }
    };
    const knowledgeHtml = '<section class="wb-section"><div class="wb-section-heading"><div><h3>人物所知与信息差</h3><p>记录人物明确知道的线索或真相；不自动等同于读者已知。</p></div><button class="btn btn-secondary btn-sm" id="char-knows-new" type="button">' + ic('plus', 13) + ' 记录所知</button></div>' +
      (knowledgeRelations.length ? '<div class="wb-relation-list">' + knowledgeRelations.map((r) => {
        const type = knowledgeTargetTypes[r.toType];
        const target = type && type.items.find((item) => item.id === r.toId);
        if (!type || !target) return '';
        return '<article class="wb-relation-card' + (r.secret ? ' is-secret' : '') + '"><div class="wb-character-relation-line"><span>人物知道</span><strong>' + esc(type.label) + '</strong><a href="' + type.href(target.id) + '">' + esc(target.title || target.name || target.id) + '</a></div>' +
          '<div class="wb-relation-meta"><span class="wb-status wb-status-' + esc(r.status || 'pending') + '">' + esc(relationStatus[r.status] || r.status || '待定') + '</span>' + (r.startChapter ? '<span>第' + esc(r.startChapter) + '章起</span>' : '') + (r.endChapter ? '<span>至第' + esc(r.endChapter) + '章</span>' : '') + (r.secret ? '<span class="wb-secret">作者隐藏</span>' : '') + '</div>' +
          (r.note ? '<p class="wb-relation-note">' + esc(r.note) + '</p>' : '') +
          '<div class="wb-relation-actions"><button type="button" class="btn btn-ghost btn-sm" data-char-knows-edit="' + esc(r.id) + '">编辑</button><button type="button" class="btn btn-ghost btn-sm btn-danger-text" data-char-knows-delete="' + esc(r.id) + '">移除</button></div></article>';
      }).join('') + '</div>' : '<div class="wb-empty-inline"><strong>还没有登记人物所知的线索。</strong><span>从线索、真相或待定问题中手动建立关联，并按需要标注章节范围。</span></div>') + '</section>';

    const stateHtml = states.length
      ? '<div class="wb-state-list">' + states.map((s) => {
          const ev = s.eventId ? eventById.get(s.eventId) : null;
          const time = ev
            ? '<a href="#/event/' + encodeURIComponent(ev.id) + '">' + esc(ev.code || ev.title) + (ev.code ? ' · ' + esc(ev.title) : '') + '</a>'
            : (s.chapterNo ? '第' + esc(s.chapterNo) + '章' : '时间未定');
          return '<article class="wb-state-card"><div class="wb-state-time">' + time + '</div>' +
            '<div class="wb-state-main">' + esc(WB.characterStateDimensionLabel ? WB.characterStateDimensionLabel(d, s, c.id) : (s.dimension || '状态变化')) + (s.abilityId ? ' <span class="wb-shared-change">关联能力 · ' + esc((allAbilityById.get(String(s.abilityId)) || {}).name || s.abilityName || '能力已移除') + '</span>' : '') + (s.characterId !== c.id ? ' <span class="wb-shared-change">共同关系变化</span>' : '') + '</div>' +
            '<div class="wb-state-change"><span>' + esc(s.before || '未记录') + '</span><b>→</b><strong>' + esc(s.after || '未记录') + '</strong></div>' +
            '<div class="wb-relation-meta"><span class="wb-status wb-status-' + esc(s.status || 'pending') + '">' + esc(relationStatus[s.status] || s.status || '待定') + '</span>' + (s.secret ? '<span class="wb-secret">作者隐藏</span>' : '') + '</div>' +
            (s.note ? '<p class="wb-relation-note">' + esc(s.note) + '</p>' : '') +
            '<div class="wb-relation-actions"><button class="btn btn-ghost btn-sm" type="button" data-char-state-edit="' + esc(s.id) + '">编辑变化</button><button class="btn btn-ghost btn-sm btn-danger-text" type="button" data-char-state-delete="' + esc(s.id) + '">移除</button></div>' +
          '</article>';
        }).join('') + '</div>'
      : '<div class="wb-empty-inline"><strong>还没有人物状态轨迹。</strong><span>可以从目标、立场、能力、关系或所知开始，记录一个明确的前后变化。</span></div>';

    const relationshipStates = states.filter((s) => WB.characterStateRelationTarget && WB.characterStateRelationTarget(s));
    const relationshipTrackHtml = relationshipStates.length
      ? '<div class="wb-state-list">' + relationshipStates.map((s) => {
          const ev = s.eventId ? eventById.get(s.eventId) : null;
          const time = ev
            ? '<a href="#/event/' + encodeURIComponent(ev.id) + '">' + esc(ev.code || ev.title) + (ev.code ? ' · ' + esc(ev.title) : '') + '</a>'
            : (s.chapterNo ? '第' + esc(s.chapterNo) + '章' : '时间未定');
          return '<article class="wb-state-card"><div class="wb-state-time">' + time + '</div>' +
            '<div class="wb-state-main">' + esc(WB.characterStateDimensionLabel(d, s, c.id)) + (s.characterId !== c.id ? ' <span class="wb-shared-change">共同关系变化</span>' : '') + '</div>' +
            '<div class="wb-state-change"><span>' + esc(s.before || '未记录') + '</span><b>→</b><strong>' + esc(s.after || '未记录') + '</strong></div>' +
            '<div class="wb-relation-meta"><span class="wb-status wb-status-' + esc(s.status || 'pending') + '">' + esc(relationStatus[s.status] || s.status || '待定') + '</span>' + (s.secret ? '<span class="wb-secret">作者隐藏</span>' : '') + '</div>' +
            (s.note ? '<p class="wb-relation-note">' + esc(s.note) + '</p>' : '') +
            '<div class="wb-relation-actions"><button class="btn btn-ghost btn-sm" type="button" data-char-state-edit="' + esc(s.id) + '">编辑变化</button><button class="btn btn-ghost btn-sm btn-danger-text" type="button" data-char-state-delete="' + esc(s.id) + '">移除</button></div>' +
          '</article>';
        }).join('') + '</div>'
      : '<div class="wb-empty-inline"><strong>还没有关系演变记录。</strong><span>在具体情节点中记录建立、升温、恶化、缓和或破裂，并填写变化前后。</span></div>';

    const activityHtml = activityEvents.length
      ? '<div class="wb-time-list">' + activityEvents.map((event) => {
          const parts = (event.participants || []).filter((p) => p.characterId === c.id);
          const purposes = (event.purposes || []).filter((p) => p.actorId === c.id);
          const observers = (event.observers || []).filter((o) => o.characterId === c.id);
          const notes = [];
          parts.forEach((p) => notes.push('<p class="wb-character-activity-note"><b>参与 · ' + esc(p.role || '参与者') + '</b><span>' + esc(p.action || '具体行动尚未记录') + '</span>' + (p.secret ? '<em>作者隐藏</em>' : '') + '</p>'));
          purposes.forEach((p) => notes.push('<p class="wb-character-activity-note"><b>推动目的</b><span>' + esc(p.goal || '目的尚未记录') + '</span></p>'));
          observers.forEach((o) => notes.push('<p class="wb-character-activity-note"><b>观察</b><span>' + esc(o.note || '观察内容尚未记录') + '</span></p>'));
          const lineChips = (event.threads || []).map((id) => {
            const t = (d.threads || []).find((x) => x.id === id);
            return t ? '<a class="wb-line-chip" href="#/threads" style="--line-color:' + esc(t.color || '#9b8a69') + '">' + esc(t.name) + '</a>' : '';
          }).join('');
          const chapter = event.chapterNo ? '第' + esc(event.chapterNo) + '章' : '章节未定';
          return '<article class="wb-time-item wb-character-activity"><span class="wb-time-mark">' + esc(event.code || event.id) + '</span><div class="wb-time-main">' +
            '<a href="#/event/' + encodeURIComponent(event.id) + '"><strong>' + esc(event.title || '未命名情节点') + '</strong></a><small>' + chapter + (event.location ? ' · ' + esc(event.location) : '') + '</small>' +
            '<div class="wb-character-activity-notes">' + notes.join('') + '</div>' + (lineChips ? '<div class="wb-character-activity-lines">' + lineChips + '</div>' : '') +
          '</div></article>';
        }).join('') + '</div>'
      : '<div class="wb-empty-inline"><strong>还没有登记出场或行动。</strong><span>可以把人物加入一个已有情节点，或从这里新建情节点并预先带入此人物。</span></div>';

    const commonEvents = events.map((event) => {
      const participants = (event.participants || []).filter((p) => p.characterId !== c.id);
      const isParticipant = (event.participants || []).some((p) => p.characterId === c.id);
      const people = participants.map((p) => list.find((x) => x.id === p.characterId)).filter(Boolean);
      return isParticipant && people.length ? { event, people } : null;
    }).filter(Boolean);
    const commonHtml = commonEvents.length
      ? '<div class="wb-common-list">' + commonEvents.map((row) => '<article class="wb-common-card"><div><span class="mono">' + esc(row.event.code || row.event.id) + '</span> · <a href="#/event/' + encodeURIComponent(row.event.id) + '">' + esc(row.event.title || '未命名情节点') + '</a></div><div class="wb-person-chips">' + row.people.map((person) => '<a class="wb-person-chip" href="#/characters/' + encodeURIComponent(person.id) + '">' + esc(person.name) + '</a>').join('') + '</div><small>共同参与情节点只作为共同出场证据，不自动推断人物关系。</small></article>').join('') + '</div>'
      : '<div class="wb-empty-inline"><strong>没有共同参与的情节点。</strong><span>共同出场只作为证据；人物关系仍需单独登记。</span></div>';

    const currentRelationshipList = currentCharacterRelations.length
      ? '<ul class="wb-character-current-relations">' + currentCharacterRelations.slice(0, 3).map((relation) => {
          const otherId = relation.fromId === c.id ? relation.toId : relation.fromId;
          const other = list.find((character) => String(character.id) === String(otherId));
          const type = (WB.RelationTypes || []).find((item) => item.value === relation.type);
          return '<li><span aria-label="' + (relation.fromId === c.id ? '当前人物指向' : '指向当前人物') + '">' + (relation.fromId === c.id ? '→' : '←') + '</span><a href="#/characters/' + encodeURIComponent(other.id) + '">' + esc(other.name) + '</a><strong>' + esc(type ? type.label : relation.type || '关系待定') + '</strong></li>';
        }).join('') + '</ul>'
      : '<p class="wb-character-no-current-relations">暂无已确认且未标结束章节的明确关系。</p>';
    const driveHtml =
      '<section class="wb-character-overview" aria-label="人物概览"><div class="wb-character-overview-grid">' +
        '<section><span>人物定位</span><strong>' + esc(c.role || '尚未填写定位') + '</strong><small>' + esc([c.identity, c.faction].filter(Boolean).join(' · ') || '身份与所属待补') + '</small>' + (c.summary ? '<p>' + esc(c.summary) + '</p>' : '') + '</section>' +
        '<section><span>叙事重要程度</span><strong>' + esc(c.category || '未分类') + (c.subcategory ? ' · ' + esc(c.subcategory) : '') + '</strong>' + (c.tier ? '<small>人物层级摘要：' + esc(c.tier) + '（不跨体系换算）</small>' : '<small>按人物在作品中的叙事分量归类。</small>') + '</section>' +
        '<section><span>当前状态</span><strong>' + esc(c.status || '待定') + '</strong></section>' +
        '<section class="wb-character-overview-relations"><div class="wb-character-overview-relations-head"><span>当前明确关系</span><small>' + currentCharacterRelations.length + ' 条</small></div>' + currentRelationshipList + '<button class="btn btn-ghost btn-sm" type="button" data-char-open-tab="relations">查看完整关系网络 ' + ic('arrowRight', 13) + '</button></section>' +
      '</div></section>' +
      '<div class="wb-character-goal"><span>目标与动机</span><p>' + esc(c.goal || '尚未填写。') + '</p></div>';

    const profileHtml =
      '<details class="wb-section wb-disclosure wb-character-more"' + (activeTab === 'profile' ? ' open' : '') + '><summary><strong>人物档案与作者资料</strong><span>身份、能力、信息分层与创作提醒</span></summary><div class="wb-character-more-body">' +
        '<div class="wb-character-drive-grid">' +
          '<section><span>种族 / 出身</span><p>' + esc(c.identity || '—') + '</p></section>' +
          '<section><span>阵营 / 所属</span><p>' + esc(c.faction || '—') + '</p></section>' +
          '<section><span>旧能力概述 / 限制（原文保留）</span><p>' + esc(c.abilities || '尚未填写。') + '</p></section>' +
          (c.authorTruth ? '<section>' + UI.layerBox({ kind: 'truth', label: '作者真相（仅作者可见）', text: c.authorTruth }) + '</section>' : '') +
          (c.readerKnown ? '<section>' + UI.layerBox({ kind: 'reader', label: '读者目前已知', text: c.readerKnown }) + '</section>' : '') +
          (c.openNote ? '<section><span>待定边界 / 创作提醒</span><p>' + esc(c.openNote) + '</p></section>' : '') +
        '</div>' +
        (c.poolDetail ? '<details class="card details-card"><summary><span>' + ic('book', 16) + ' 历史角色池资料</span><span class="muted">旧字段保留，不参与人物分类或追踪</span></summary><div class="prose pre-line">' + esc(c.poolDetail) + '</div></details>' : '') +
        ((c.sources || []).length ? '<div class="sources-row"><span class="muted">资料来源：</span>' + c.sources.map((s) => '<span class="tag">' + esc(s) + '</span>').join('') + '</div>' : '') +
      '</div></details>';

    const abilityValueRows = (ability) => {
      const rows = [];
      const propertyLabels = { range: '范围', conditions: '条件', source: '力量来源', cost: '代价', limitations: '限制' };
      Object.keys(ability.properties || {}).forEach((key) => {
        const value = ability.properties[key];
        if (value == null || value === '') return;
        const label = propertyLabels[key] || key;
        const text = typeof value === 'string' ? value : JSON.stringify(value);
        rows.push('<div class="wb-ability-value"><span>' + esc(label) + '</span><strong>' + esc(text) + '</strong></div>');
      });
      (ability.powerSystemIds || []).forEach((systemId) => {
        const system = powerSystemById.get(String(systemId));
        const values = ability.systemValues && ability.systemValues[String(systemId)] || {};
        const schema = system && system.powerSystem && Array.isArray(system.powerSystem.fields) ? system.powerSystem.fields : [];
        Object.keys(values).forEach((fieldId) => {
          const value = values[fieldId];
          if (value == null || value === '') return;
          const field = schema.find((item) => String(item.id) === String(fieldId));
          const label = (system ? system.title : String(systemId)) + ' · ' + (field ? field.name : String(fieldId));
          rows.push('<div class="wb-ability-value"><span>' + esc(label) + '</span><strong>' + esc(value) + '</strong></div>');
        });
      });
      (ability.customFields || []).forEach((field) => {
        if (!field || (!field.name && !field.value)) return;
        rows.push('<div class="wb-ability-value"><span>' + esc(field.name || '专属字段') + '</span><strong>' + esc(field.value || '') + '</strong></div>');
      });
      return rows.length ? '<div class="wb-ability-value-grid">' + rows.join('') + '</div>' : '';
    };
    const abilityLink = (ability, label) => {
      if (!ability) return '<span class="wb-entity wb-entity-missing">能力已移除</span>';
      const owner = list.find((item) => String(item.id) === String(ability.characterId));
      const href = owner ? '#/characters/' + encodeURIComponent(owner.id) : '#/characters';
      return '<a class="wb-ability-relation-endpoint" href="' + href + '"><strong>' + esc(label || ability.name || ability.id) + '</strong>' + (owner ? '<small>' + esc(owner.name) + '</small>' : '') + '</a>';
    };
    const abilityPropertyLabel = (target, property) => {
      if (!target || !property || typeof property !== 'object') return '';
      if (property.kind === 'property') {
        const labels = { range: '范围', conditions: '条件', source: '力量来源', cost: '代价', limitations: '限制' };
        return labels[property.key] || property.key || '能力属性';
      }
      if (property.kind === 'system') {
        const system = powerSystemById.get(String(property.systemId));
        const field = system && system.powerSystem && (system.powerSystem.fields || []).find((item) => String(item.id) === String(property.fieldId));
        return (system ? system.title || system.id : property.systemId) + ' · ' + (field ? field.name || field.id : property.fieldId);
      }
      if (property.kind === 'custom') {
        const field = (target.customFields || []).find((item) => item && String(item.id) === String(property.fieldId));
        return '专属属性 · ' + (field ? field.name || field.id : property.fieldId);
      }
      return property.name || property.label || '';
    };
    const abilityPropertyValue = (target, property) => {
      if (!target || !property || typeof property !== 'object') return '';
      if (property.kind === 'property') return target.properties && target.properties[property.key];
      if (property.kind === 'system') return target.systemValues && target.systemValues[String(property.systemId)] && target.systemValues[String(property.systemId)][String(property.fieldId)];
      if (property.kind === 'custom') {
        const field = (target.customFields || []).find((item) => item && String(item.id) === String(property.fieldId));
        return field && field.value;
      }
      return '';
    };
    const abilityRelationLabels = new Map();
    (d.world || []).forEach((item) => {
      const powerSystem = item && item.powerSystem;
      if (!powerSystem) return;
      [].concat(powerSystem.relationshipTypes || [], powerSystem.relationTypes || []).forEach((value) => {
        const key = value && typeof value === 'object' ? String(value.value || value.id || value.name || '') : String(value || '');
        if (key) abilityRelationLabels.set(key, value && typeof value === 'object' ? String(value.label || value.name || key) : key);
      });
    });
    const abilityRelationLabel = (type) => ({ counters: '克制', resists: '抗性', synergizes: '协同' })[type] || abilityRelationLabels.get(String(type)) || type || '能力关系';
    const abilityChildren = new Map();
    characterAbilities.forEach((ability) => {
      const parentId = String(ability.parentId || '');
      if (!parentId || parentId === String(ability.id) || !abilityById.has(parentId)) return;
      if (!abilityChildren.has(parentId)) abilityChildren.set(parentId, []);
      abilityChildren.get(parentId).push(ability);
    });
    const abilityCardHtml = (ability) => {
      const systems = (ability.powerSystemIds || []).map((systemId) => {
        const system = powerSystemById.get(String(systemId));
        return '<span class="wb-ability-system-chip">' + esc(system ? system.title : String(systemId) + ' · 未找到') + '</span>';
      }).join('');
      const parent = ability.parentId ? abilityById.get(String(ability.parentId)) : null;
      const valueRows = abilityValueRows(ability);
      const abilityChanges = states.filter((state) => String(state.characterId) === String(c.id) && String(state.abilityId || '') === String(ability.id));
      const abilityChangesHtml = abilityChanges.length
        ? '<div class="wb-state-list wb-ability-change-list">' + abilityChanges.slice().reverse().map((state) => {
            const event = state.eventId ? eventById.get(state.eventId) : null;
            const chapter = state.chapterNo || (event && event.chapterNo);
            return '<article class="wb-state-card"><div class="wb-state-time">' + (chapter ? '第' + esc(chapter) + '章' : '时间未定') + (event ? ' · <a href="#/event/' + encodeURIComponent(event.id) + '">' + esc(event.code || event.title) + '</a>' : '') + '</div>' +
              '<div class="wb-state-change"><span>' + esc(state.before || '未记录') + '</span><b>→</b><strong>' + esc(state.after || '未记录') + '</strong></div>' +
              '<div class="wb-relation-meta"><span class="wb-status wb-status-' + esc(state.status || 'pending') + '">' + esc(relationStatus[state.status] || state.status || '待定') + '</span>' + (state.secret ? '<span class="wb-secret">作者隐藏</span>' : '') + '</div>' +
              (state.note ? '<p class="wb-relation-note">' + esc(state.note) + '</p>' : '') +
              '<div class="wb-relation-actions"><button class="btn btn-ghost btn-sm" type="button" data-char-state-edit="' + esc(state.id) + '">编辑变化</button><button class="btn btn-ghost btn-sm btn-danger-text" type="button" data-char-state-delete="' + esc(state.id) + '">移除</button></div>' +
            '</article>';
          }).join('') + '</div>'
        : '<div class="wb-empty-inline"><strong>还没有关联到这项能力的变化。</strong><span>可记录能力提升、受限或失去等历史；旧的未关联记录会继续保留在故事轨迹中。</span></div>';
      const relatedAbilityRelations = (d.relationships || []).filter((relation) =>
        (relation.fromType === 'ability' && String(relation.fromId) === String(ability.id)) ||
        (relation.toType === 'ability' && String(relation.toId) === String(ability.id))
      );
      const abilityRelationsHtml = relatedAbilityRelations.length
        ? '<div class="wb-relation-list wb-ability-relation-list">' + relatedAbilityRelations.map((relation) => {
            const from = relation.fromType === 'ability' ? allAbilityById.get(String(relation.fromId)) : null;
            const target = relation.toType === 'ability' ? allAbilityById.get(String(relation.toId)) : null;
            const propertyLabel = abilityPropertyLabel(target, relation.toProperty);
            const propertyValue = abilityPropertyValue(target, relation.toProperty);
            const targetLabel = target ? (target.name || target.id) + (propertyLabel ? ' · ' + propertyLabel + (propertyValue != null && propertyValue !== '' ? '：' + propertyValue : '') : '') : '能力已移除';
            return '<article class="wb-relation-card"><div class="wb-relation-pair">' + abilityLink(from, from && from.name) + '<span class="wb-relation-verb"><i aria-hidden="true">→</i><strong>' + esc(abilityRelationLabel(relation.type)) + '</strong><i aria-hidden="true">→</i></span>' + abilityLink(target, targetLabel) + '</div>' +
              '<div class="wb-relation-meta"><span class="wb-status wb-status-' + esc(relation.status || 'pending') + '">' + esc(relationStatus[relation.status] || relation.status || '待定') + '</span></div>' +
              (relation.conditions ? '<p class="wb-relation-note"><strong>成立条件：</strong>' + esc(relation.conditions) + '</p>' : '') +
              (relation.note ? '<p class="wb-relation-note">' + esc(relation.note) + '</p>' : '') +
              '<div class="wb-relation-actions"><button type="button" class="btn btn-ghost btn-sm" data-char-ability-rel-edit="' + esc(relation.id) + '">编辑关系</button><button type="button" class="btn btn-ghost btn-sm btn-danger-text" data-char-ability-rel-delete="' + esc(relation.id) + '">移除</button></div></article>';
          }).join('') + '</div>'
        : '<div class="wb-empty-inline"><strong>还没有能力关系。</strong><span>克制、抗性和协同等关系由作者明确记录，不从共同出场或能力描述推断。</span></div>';
      return '<article class="wb-ability-card"><div class="wb-ability-card-head"><div><h4>' + esc(ability.name || '未命名能力') + '</h4>' +
        (ability.group ? '<span class="wb-ability-group">' + esc(ability.group) + '</span>' : '') +
        (parent ? '<span class="wb-ability-parent">子项 · ' + esc(parent.name || parent.id) + '</span>' : '') +
        '</div><div class="wb-ability-actions"><button class="btn btn-ghost btn-sm" type="button" data-char-ability-rel-new="' + esc(ability.id) + '">建立关系</button><button class="btn btn-ghost btn-sm" type="button" data-char-ability-edit="' + esc(ability.id) + '">编辑</button><button class="btn btn-ghost btn-sm btn-danger-text" type="button" data-char-ability-delete="' + esc(ability.id) + '">移除</button></div></div>' +
        '<p class="wb-ability-effect">' + esc(ability.effect || '') + '</p>' +
        (systems ? '<div class="wb-ability-system-chips">' + systems + '</div>' : '') +
        (valueRows ? '<details class="wb-ability-inline-details"><summary>体系与专属字段</summary>' + valueRows + '</details>' : '') +
        '<details class="wb-ability-inline-details"><summary>关系 ' + relatedAbilityRelations.length + ' 条 · 变化历史 ' + abilityChanges.length + ' 条</summary>' +
          '<section class="wb-ability-subsection"><div class="wb-section-heading"><div><h5>能力关系</h5></div></div>' + abilityRelationsHtml + '</section>' +
          '<section class="wb-ability-subsection"><div class="wb-section-heading"><div><h5>能力变化历史</h5><p>历史与当前能力资料分开保存，并保留章节或情节点锚点。</p></div><button class="btn btn-secondary btn-sm" type="button" data-char-ability-state-new="' + esc(ability.id) + '">记录变化</button></div>' + abilityChangesHtml + '</section>' +
        '</details>' +
      '</article>';
    };
    const renderedAbilityIds = new Set();
    const renderAbilityTree = (ability, depth, ancestors) => {
      const id = String(ability.id);
      if (ancestors.has(id) || renderedAbilityIds.has(id)) return '';
      renderedAbilityIds.add(id);
      const nextAncestors = new Set(ancestors);
      nextAncestors.add(id);
      const children = abilityChildren.get(id) || [];
      const childHtml = children.map((child) => renderAbilityTree(child, depth + 1, nextAncestors)).join('');
      return '<div class="wb-ability-node' + (depth ? ' is-nested' : '') + '">' + abilityCardHtml(ability) + (childHtml ? '<div class="wb-ability-children" aria-label="' + esc(ability.name || '能力') + '的子能力">' + childHtml + '</div>' : '') + '</div>';
    };
    const rootAbilities = characterAbilities.filter((ability) => !ability.parentId || !abilityById.has(String(ability.parentId)) || String(ability.parentId) === String(ability.id));
    const abilityGroupMap = new Map();
    rootAbilities.forEach((ability) => {
      const group = String(ability.group || '').trim() || '独立能力';
      if (!abilityGroupMap.has(group)) abilityGroupMap.set(group, []);
      abilityGroupMap.get(group).push(ability);
    });
    const abilityGroupsHtml = Array.from(abilityGroupMap.entries()).map(([group, abilities]) =>
      '<section class="wb-ability-group-section"><h4>' + esc(group) + '<span>' + abilities.length + '</span></h4><div class="wb-ability-list">' + abilities.map((ability) => renderAbilityTree(ability, 0, new Set())).join('') + '</div></section>'
    ).join('');
    const unattachedAbilities = characterAbilities.filter((ability) => !renderedAbilityIds.has(String(ability.id)));
    const ungroupedCycleHtml = unattachedAbilities.length
      ? '<section class="wb-ability-group-section"><h4>关系待整理<span>' + unattachedAbilities.length + '</span></h4><div class="wb-ability-list">' + unattachedAbilities.map((ability) => renderAbilityTree(ability, 0, new Set())).join('') + '</div></section>'
      : '';
    const abilityCards = characterAbilities.length
      ? '<div class="wb-ability-groups">' + abilityGroupsHtml + ungroupedCycleHtml + '</div>'
      : '<div class="wb-empty-inline"><strong>还没有结构化能力条目。</strong><span>旧能力概述仍保存在「档案与信息」中；可以从一项能力开始逐步建立详录。</span></div>';
    const abilitiesHtml = '<section class="wb-section"><div class="wb-section-heading"><div><h3>人物能力</h3><p>按分组与子能力整理；力量体系、专属字段、关系与变化历史均可按需展开。</p></div><button class="btn btn-primary btn-sm" id="char-ability-new" type="button">' + ic('plus', 13) + ' 新增能力</button></div>' + abilityCards + '</section>';

    const threadHtml =
      '<section class="wb-section"><div class="wb-section-heading"><div><h3>人物关联的故事线</h3><p>关联由你明确设置；情节点共属不会自动改变人物与故事线的关系。</p></div><div class="wb-inline-actions"><span class="wb-count">' + threads.length + ' 条</span><button class="btn btn-secondary btn-sm" id="char-threads-edit" type="button">' + ic('edit', 13) + ' 调整关联</button></div></div>' +
      (threads.length ? '<div class="rel-thread-list">' + threads.map((t) =>
        '<a class="rel-thread" href="#/threads" style="--accent:' + esc(t.color || '#9b8a69') + '"><strong>' + esc(t.name) + '</strong><span>' + esc(U.truncate(t.summary || '', 70)) + '</span></a>'
      ).join('') + '</div>' : '<div class="wb-empty-inline"><strong>还没有关联故事线。</strong><span>可以从这里明确选择人物参与或贯穿的故事线。</span></div>') + '</section>';

    const otherRelations = (revs.length || fores.length || quests.length || worlds.length)
      ? '<details class="wb-section wb-disclosure wb-character-more"' + (activeTab === 'profile' ? ' open' : '') + '><summary><strong>其他关联资料</strong><span>世界观、信息揭露、伏笔与待定问题</span></summary><div class="wb-character-more-body">' +
          (revs.length ? '<h4 class="sub-h">信息揭露</h4><div class="rel-list">' + revs.map((r) => '<a class="rel-row" href="#/revelations?focus=' + encodeURIComponent(r.id) + '"><strong>' + esc(r.id) + '</strong><span>' + esc(r.title) + '</span></a>').join('') + '</div>' : '') +
          (fores.length ? '<h4 class="sub-h">伏笔</h4><div class="rel-list">' + fores.map((f) => '<a class="rel-row" href="#/foreshadows?focus=' + encodeURIComponent(f.id) + '"><strong>' + esc(f.id) + '</strong><span>' + esc(f.title) + '</span></a>').join('') + '</div>' : '') +
          (quests.length ? '<h4 class="sub-h">待定问题</h4><div class="rel-list">' + quests.map((q) => '<a class="rel-row" href="#/questions?focus=' + encodeURIComponent(q.id) + '"><strong>' + esc(q.id) + '</strong><span>' + esc(q.title) + '</span>' + UI.itemStatus(q.status === 'open' ? 'pending' : 'confirmed') + '</a>').join('') + '</div>' : '') +
          (worlds.length ? '<h4 class="sub-h">相关世界观与设定</h4><div class="rel-list">' + worlds.map((w) => '<a class="rel-row" href="#/world/' + encodeURIComponent(w.id) + '"><strong>' + esc(w.kind === 'setting' ? '设定' : '世界观') + '</strong><span>' + esc(w.title) + '</span></a>').join('') + '</div>' : '') +
        '</div></details>'
      : '';

    const html =
      '<div class="detail-nav"><a class="crumb" href="#/characters">' + ic('arrowLeft', 15) + ' 返回人物库</a><div class="pager">' +
        (prev ? '<a class="btn btn-ghost btn-sm" href="#/characters/' + encodeURIComponent(prev.id) + '">' + ic('arrowLeft', 14) + ' ' + esc(prev.name) + '</a>' : '') +
        (next ? '<a class="btn btn-ghost btn-sm" href="#/characters/' + encodeURIComponent(next.id) + '">' + esc(next.name) + ' ' + ic('chevronRight', 14) + '</a>' : '') +
      '</div></div>' +
      '<section class="detail-hero card char-hero" style="--accent:' + esc(c.color || '#999') + '">' +
        '<div class="char-hero-main"><span class="avatar avatar-lg">' + esc(U.initial(c.name)) + '</span>' +
          '<div><div class="detail-kicker">' + [c.category, c.subcategory].filter(Boolean).map((value) => '<span class="wb-taxonomy-chip">' + esc(value) + '</span>').join('') + '<span class="wb-library-tracking' + (WB.isCharacterTracked(c) ? ' is-tracked' : '') + '">' + (WB.isCharacterTracked(c) ? '看板追踪中' : '未追踪') + '</span>' + (c.tier ? '<span class="wb-legacy-tier">旧级别记录 · ' + esc(c.tier) + '</span>' : '') + (c.secret ? UI.secretBadge('隐藏设定') : '') + '</div>' +
          '<h2>' + esc(c.name) + '</h2><p class="char-role-line">' + esc([c.role, c.identity, c.faction].filter(Boolean).join(' · ')) + '</p></div></div>' +
        '<div class="detail-meta"><div><span>出场 / 行动</span><strong>' + activityEvents.length + ' 个情节点</strong></div><div><span>明确人物关系</span><strong>' + characterRelations.length + ' 条</strong></div><div><span>状态变化</span><strong>' + states.length + ' 条</strong></div><div><span>关联故事线</span><strong>' + threads.length + ' 条</strong></div></div>' +
        '<div class="detail-actions"><button class="btn btn-primary btn-sm" id="char-edit" type="button">' + ic('edit', 15) + ' 编辑人物</button><button class="btn btn-ghost btn-sm btn-danger-text" id="char-del" type="button">' + ic('trash', 15) + ' 删除人物</button></div>' +
      '</section>' +
      driveHtml +
      '<div class="wb-character-tabs" role="tablist" aria-label="人物工作区视图">' +
        '<button type="button" role="tab" id="char-tab-story" aria-controls="char-panel" tabindex="' + (activeTab === 'story' ? '0' : '-1') + '" aria-selected="' + (activeTab === 'story' ? 'true' : 'false') + '" class="wb-character-tab' + (activeTab === 'story' ? ' is-active' : '') + '" data-char-tab="story">故事轨迹 <span>' + (activityEvents.length + states.length) + '</span></button>' +
        '<button type="button" role="tab" id="char-tab-relations" aria-controls="char-panel" tabindex="' + (activeTab === 'relations' ? '0' : '-1') + '" aria-selected="' + (activeTab === 'relations' ? 'true' : 'false') + '" class="wb-character-tab' + (activeTab === 'relations' ? ' is-active' : '') + '" data-char-tab="relations">关系网络 <span>' + (characterRelations.length + relationshipStates.length + commonEvents.length) + '</span></button>' +
        '<button type="button" role="tab" id="char-tab-abilities" aria-controls="char-panel" tabindex="' + (activeTab === 'abilities' ? '0' : '-1') + '" aria-selected="' + (activeTab === 'abilities' ? 'true' : 'false') + '" class="wb-character-tab' + (activeTab === 'abilities' ? ' is-active' : '') + '" data-char-tab="abilities">能力 <span>' + characterAbilities.length + '</span></button>' +
        '<button type="button" role="tab" id="char-tab-profile" aria-controls="char-panel" tabindex="' + (activeTab === 'profile' ? '0' : '-1') + '" aria-selected="' + (activeTab === 'profile' ? 'true' : 'false') + '" class="wb-character-tab' + (activeTab === 'profile' ? ' is-active' : '') + '" data-char-tab="profile">档案与信息 <span>' + (knowledgeRelations.length + revs.length + fores.length + quests.length + worlds.length + (c.authorTruth ? 1 : 0) + (c.readerKnown ? 1 : 0)) + '</span></button>' +
      '</div>' +
      (activeTab === 'story'
        ? '<div class="wb-character-panel" id="char-panel" role="tabpanel" aria-labelledby="char-tab-story" tabindex="0"><div class="wb-character-workgrid"><section class="wb-section"><div class="wb-section-heading"><div><h3>人物状态轨迹</h3><p>把健康、能力、物品、目标、所知和关系变化放回触发它的情节点中查看。</p></div><button class="btn btn-secondary btn-sm" id="char-state-new" type="button">' + ic('plus', 13) + ' 记录变化</button></div>' + stateHtml + '</section><section class="wb-section"><div class="wb-section-heading"><div><h3>在故事中的行动</h3><p>按情节点回看人物的参与、推动目的与观察记录。</p></div><div class="wb-inline-actions"><button class="btn btn-secondary btn-sm" id="char-event-attach" type="button">' + ic('link', 13) + ' 加入已有情节点</button><button class="btn btn-primary btn-sm" id="char-event-new" type="button">' + ic('plus', 13) + ' 新建情节点</button></div></div>' + activityHtml + '</section></div>' + threadHtml + '</div>'
        : activeTab === 'relations'
          ? '<div class="wb-character-panel" id="char-panel" role="tabpanel" aria-labelledby="char-tab-relations" tabindex="0"><section class="wb-section"><div class="wb-section-heading"><div><h3>人物之间的明确关系</h3><p>先在此登记双方关系；升温、恶化或破裂等转折，请在情节点上记录关系变化。</p></div><div class="wb-inline-actions"><button class="btn btn-secondary btn-sm" id="char-relation-change-new" type="button">' + ic('spark', 13) + ' 记录关系变化</button><button class="btn btn-secondary btn-sm" id="char-relation-new" type="button">' + ic('plus', 13) + ' 建立关系</button></div></div>' + relationHtml + '<div class="wb-relation-history"><div class="wb-section-heading"><div><h3>关系的建立与演变</h3><p>每次转折绑定情节点；这条双人关系轨迹也会显示在另一方人物页。</p></div><span class="wb-count">' + relationshipStates.length + ' 次</span></div>' + relationshipTrackHtml + '</div></section><section class="wb-section"><div class="wb-section-heading"><div><h3>共同参与的情节点</h3><p>共同出场是事实记录，不等同于人物关系。</p></div><span class="wb-count">' + commonEvents.length + ' 个</span></div>' + commonHtml + '</section></div>'
          : activeTab === 'abilities'
            ? '<div class="wb-character-panel" id="char-panel" role="tabpanel" aria-labelledby="char-tab-abilities" tabindex="0">' + abilitiesHtml + '</div>'
            : '<div class="wb-character-panel" id="char-panel" role="tabpanel" aria-labelledby="char-tab-profile" tabindex="0">' + knowledgeHtml + profileHtml + otherRelations + '</div>');

    return {
      title: c.name,
      subtitle: '人物档案 · ' + [c.role, c.category, c.subcategory].filter(Boolean).join(' · '),
      html: html,
      mount: function (rootEl) {
        const workspaceTabButtons = Array.from(rootEl.querySelectorAll('[data-char-tab]'));
        workspaceTabButtons.forEach((btn) => {
          btn.addEventListener('click', () => {
            const targetTab = btn.dataset.charTab;
            workspaceTabs[c.id] = targetTab;
            ctx.render();
            document.getElementById('char-tab-' + targetTab)?.focus();
          });
          btn.addEventListener('keydown', (event) => {
            const current = workspaceTabButtons.indexOf(btn);
            let next = current;
            if (event.key === 'ArrowRight') next = (current + 1) % workspaceTabButtons.length;
            else if (event.key === 'ArrowLeft') next = (current - 1 + workspaceTabButtons.length) % workspaceTabButtons.length;
            else if (event.key === 'Home') next = 0;
            else if (event.key === 'End') next = workspaceTabButtons.length - 1;
            else return;
            event.preventDefault();
            workspaceTabButtons[next].click();
          });
        });
        rootEl.querySelectorAll('[data-char-open-tab]').forEach((button) => {
          button.addEventListener('click', () => {
            const targetTab = button.dataset.charOpenTab;
            workspaceTabs[c.id] = targetTab;
            ctx.render();
            document.getElementById('char-tab-' + targetTab)?.focus();
          });
        });
        rootEl.querySelector('#char-edit')?.addEventListener('click', () => WB.Edit.character(c));
        rootEl.querySelector('#char-ability-new')?.addEventListener('click', () => WB.Edit.ability(null, c.id));
        rootEl.querySelectorAll('[data-char-ability-edit]').forEach((button) => button.addEventListener('click', () => {
          const ability = (WB.Store.data.abilities || []).find((item) => item.id === button.dataset.charAbilityEdit);
          if (ability) WB.Edit.ability(ability, c.id);
        }));
        rootEl.querySelectorAll('[data-char-ability-delete]').forEach((button) => button.addEventListener('click', async () => {
          const ability = (WB.Store.data.abilities || []).find((item) => item.id === button.dataset.charAbilityDelete);
          if (!ability) return;
          const ok = await UI.confirm({ title: '移除人物能力', message: '确定移除能力「' + (ability.name || ability.id) + '」？', detail: '人物的旧能力概述不会受影响；子能力会变为独立条目。能力关系将清理，已关联的变化历史会保留为未关联记录。', confirmText: '移除能力', danger: true });
          if (ok) WB.Store.deleteAbility(ability.id);
        }));
        rootEl.querySelectorAll('[data-char-ability-rel-new]').forEach((button) => button.addEventListener('click', () => {
          const ability = (WB.Store.data.abilities || []).find((item) => String(item.id) === String(button.dataset.charAbilityRelNew));
          if (ability && WB.openAbilityRelationEditor) WB.openAbilityRelationEditor(ability, null);
        }));
        rootEl.querySelectorAll('[data-char-ability-rel-edit]').forEach((button) => button.addEventListener('click', () => {
          const relation = (WB.Store.data.relationships || []).find((item) => String(item.id) === String(button.dataset.charAbilityRelEdit));
          const ability = relation && (WB.Store.data.abilities || []).find((item) => String(item.id) === String(relation.fromId));
          if (relation && ability && WB.openAbilityRelationEditor) WB.openAbilityRelationEditor(ability, relation);
        }));
        rootEl.querySelectorAll('[data-char-ability-rel-delete]').forEach((button) => button.addEventListener('click', async () => {
          const relation = (WB.Store.data.relationships || []).find((item) => String(item.id) === String(button.dataset.charAbilityRelDelete));
          if (!relation) return;
          const ok = await UI.confirm({ title: '移除能力关系', message: '确定移除这条能力关系？', detail: '只移除关系，不会删除任何能力。', confirmText: '移除关系', danger: true });
          if (ok) WB.Store.deleteRelationship(relation.id);
        }));
        rootEl.querySelectorAll('[data-char-ability-state-new]').forEach((button) => button.addEventListener('click', () => {
          const ability = (WB.Store.data.abilities || []).find((item) => String(item.id) === String(button.dataset.charAbilityStateNew));
          if (ability && WB.openCharacterStateEditor) WB.openCharacterStateEditor(ability.characterId, null, { category: 'ability', abilityId: ability.id });
        }));
        rootEl.querySelector('#char-state-new')?.addEventListener('click', () => WB.openCharacterStateEditor && WB.openCharacterStateEditor(c.id, null));
        rootEl.querySelector('#char-relation-new')?.addEventListener('click', () => WB.openRelationEditor && WB.openRelationEditor('character', null, { fromType: 'character', fromId: c.id }));
        rootEl.querySelector('#char-relation-change-new')?.addEventListener('click', () => WB.openCharacterStateEditor && WB.openCharacterStateEditor(c.id, null, 'relationship'));
        rootEl.querySelector('#char-knows-new')?.addEventListener('click', () => WB.openRelationEditor && WB.openRelationEditor('clue', null, { fromType: 'character', fromId: c.id }));
        rootEl.querySelector('#char-threads-edit')?.addEventListener('click', () => {
          const available = WB.Store.data.threads || [];
          if (!available.length) { UI.toast('还没有故事线；请先在故事线管理中建立。', 'info'); return; }
          const selected = new Set(available.filter((thread) => (thread.characterIds || []).includes(c.id)).map((thread) => thread.id));
          const options = available.map((thread) => '<label class="wb-thread-association-option"><input class="wb-char-thread-check" type="checkbox" value="' + esc(thread.id) + '"' + (selected.has(thread.id) ? ' checked' : '') + '><span><strong>' + esc(thread.name) + '</strong><small>' + esc(thread.typeLabel || thread.type || '故事线') + '</small></span></label>').join('');
          UI.modal({
            title: '调整人物的故事线关联',
            subtitle: '仅保存你勾选的明确关联；不会根据情节点共属自动添加或删除。',
            size: 'md',
            body: '<div class="wb-thread-association-list">' + options + '</div>',
            footer: '<button type="button" class="btn btn-ghost" data-modal-close>取消</button><button type="button" class="btn btn-primary" id="char-threads-save">保存关联</button>',
            onMount: function (modalEl) {
              modalEl.querySelector('#char-threads-save')?.addEventListener('click', () => {
                const nextIds = new Set(Array.from(modalEl.querySelectorAll('.wb-char-thread-check:checked')).map((input) => input.value));
                WB.Store.touch(() => {
                  (WB.Store.data.threads || []).forEach((thread) => {
                    const ids = Array.isArray(thread.characterIds) ? thread.characterIds : [];
                    thread.characterIds = nextIds.has(thread.id)
                      ? Array.from(new Set(ids.concat(c.id)))
                      : ids.filter((id) => id !== c.id);
                  });
                });
                UI.closeModal();
                UI.toast('人物故事线关联已更新');
              });
            }
          });
        });
        rootEl.querySelector('#char-event-new')?.addEventListener('click', () => WB.openEventEditor && WB.openEventEditor(null, { characterId: c.id }));

        rootEl.querySelector('#char-event-attach')?.addEventListener('click', () => {
          if (!events.length) { UI.toast('还没有可关联的情节点；可以先新建一个。', 'info'); return; }
          const options = events.map((event) => {
            const alreadyLinked = (event.participants || []).some((p) => p.characterId === c.id);
            return '<option value="' + esc(event.id) + '">' + esc((event.code || event.id) + ' · ' + (event.title || '未命名情节点') + (alreadyLinked ? '（已在参与者中）' : '')) + '</option>';
          }).join('');
          UI.modal({
            title: '把人物加入情节点',
            subtitle: '选择后会打开情节点编辑器；请核对人物的参与方式并保存情节点。',
            size: 'md',
            body: '<label class="fld"><span class="fld-label">选择情节点</span><select id="char-attach-event">' + options + '</select></label>',
            footer: '<button type="button" class="btn btn-ghost" data-modal-close>取消</button><button type="button" class="btn btn-primary" id="char-attach-open">' + ic('arrowRight', 14) + ' 打开编辑</button>',
            onMount: function (modalEl) {
              modalEl.querySelector('#char-attach-open')?.addEventListener('click', () => {
                const eventId = modalEl.querySelector('#char-attach-event')?.value;
                const event = events.find((x) => x.id === eventId);
                if (!event) { UI.toast('请选择一个情节点', 'err'); return; }
                UI.closeModal();
                WB.openEventEditor && WB.openEventEditor(event, { characterId: c.id });
              });
            }
          });
        });

        rootEl.querySelectorAll('[data-char-rel-edit]').forEach((btn) => btn.addEventListener('click', () => {
          const relation = (WB.Store.data.relationships || []).find((x) => x.id === btn.dataset.charRelEdit);
          if (relation) WB.openRelationEditor && WB.openRelationEditor('character', relation, {});
        }));
        rootEl.querySelectorAll('[data-char-rel-delete]').forEach((btn) => btn.addEventListener('click', async () => {
          const ok = await UI.confirm({ title: '移除人物关系', message: '确定移除这条明确登记的人物关系？', detail: '只移除关系，不会删除任一人物。', confirmText: '移除关系', danger: true });
          if (ok) WB.Store.deleteRelationship(btn.dataset.charRelDelete);
        }));
        rootEl.querySelectorAll('[data-char-knows-edit]').forEach((btn) => btn.addEventListener('click', () => {
          const relation = (WB.Store.data.relationships || []).find((x) => x.id === btn.dataset.charKnowsEdit);
          if (relation) WB.openRelationEditor && WB.openRelationEditor('clue', relation, {});
        }));
        rootEl.querySelectorAll('[data-char-knows-delete]').forEach((btn) => btn.addEventListener('click', async () => {
          const ok = await UI.confirm({ title: '移除人物所知关联', message: '确定移除这条人物与线索的认知关联？', detail: '只移除关联，不会删除线索或人物。', confirmText: '移除关联', danger: true });
          if (ok) WB.Store.deleteRelationship(btn.dataset.charKnowsDelete);
        }));
        rootEl.querySelectorAll('[data-char-state-edit]').forEach((btn) => btn.addEventListener('click', () => {
          const state = (WB.Store.data.characterStates || []).find((x) => x.id === btn.dataset.charStateEdit);
          if (state) WB.openCharacterStateEditor && WB.openCharacterStateEditor(state.characterId, state);
        }));
        rootEl.querySelectorAll('[data-char-state-delete]').forEach((btn) => btn.addEventListener('click', async () => {
          const ok = await UI.confirm({ title: '移除状态变化', message: '确定移除这条人物状态变化？', confirmText: '移除', danger: true });
          if (ok) WB.Store.deleteCharacterState(btn.dataset.charStateDelete);
        }));
        rootEl.querySelector('#char-del')?.addEventListener('click', async () => {
          const ok = await UI.confirm({ title: '删除角色', message: '确定删除角色「' + c.name + '」？', detail: '删除后，该角色在事件目的、参与者、暗线观察、故事线与关联资料中的引用也会一并清理。', confirmText: '删除角色', danger: true });
          if (!ok) return;
          location.hash = '#/people';
          WB.Store.deleteCharacter(c.id);
          UI.toast('角色已删除', 'info');
        });
      }
    };
  };
// @end

  // ============================================================
  // World / Settings list
  // ============================================================
  function loreListView(ctx, kind, routeName) {
    const d = ctx.data;
    const uiKey = kind === 'setting' ? 'settings' : 'world';
    const ui = ctx.ui[uiKey] || (ctx.ui[uiKey] = { q: '', category: '' });
    const list = d.world.filter((w) => w.kind === kind);
    const categories = Array.from(new Set(list.map((w) => w.category || '未分类')));
    const q = ui.q || '', category = ui.category || '';
    const filtered = list.filter((w) => {
      if (category && (w.category || '未分类') !== category) return false;
      if (q) {
        const hay = [w.title, w.category, w.status, w.summary, (w.points || []).join(' '), w.authorTruth, w.readerKnown].join(' ');
        if (!U.includesText(hay, q)) return false;
      }
      return true;
    });
    const isSetting = kind === 'setting';
    const label = isSetting ? '设定规则' : '世界观';
    let content = '';
    categories.forEach((cat) => {
      const items = filtered.filter((w) => (w.category || '未分类') === cat);
      if (!items.length) return;
      content += '<section class="section-block"><h3 class="sec-title"><span class="cat-dot"></span>' + esc(cat) + ' <span class="muted">' + items.length + ' 条</span></h3>' +
        '<div class="lore-grid">' + items.map((w) =>
          '<article class="lore-card' + (w.secret ? ' is-secret' : '') + '" data-goto="#/world/' + encodeURIComponent(w.id) + '" tabindex="0" role="link">' +
            '<div class="lore-head"><div><span class="badge bd-gray">' + esc(w.category || '未分类') + '</span> ' + (w.secret ? UI.secretBadge('隐藏设定') : '') + (WB.isPowerSystem && WB.isPowerSystem(w) ? '<span class="badge bd-gray">力量体系</span>' : '') + '</div><span class="lore-status">' + esc(w.status || '') + '</span></div>' +
            '<h4>' + esc(w.title) + '</h4>' +
            '<p>' + esc(U.truncate(w.summary || '', 110)) + '</p>' +
            ((w.points || []).length ? '<ul class="lore-points">' + w.points.slice(0, 3).map((p) => '<li>' + esc(U.truncate(p, 52)) + '</li>').join('') + '</ul>' : '') +
            '<div class="lore-foot"><span>' + (w.relatedEventIds || []).length + ' 起相关事件 · ' + (w.relatedCharacterIds || []).length + ' 位角色</span><span class="mini-link">查看条目 →</span></div>' +
          '</article>'
        ).join('') + '</div></section>';
    });
    if (!filtered.length) content = '<div class="card">' + UI.empty('没有符合条件的' + label + '条目。', 'world') + '</div>';

    const html =
      '<div class="toolbar card">' +
        '<div class="search-field">' + ic('search', 16) + '<input id="f-lore-q" type="search" placeholder="搜索' + label + '标题、规则、要点…" value="' + esc(q) + '"></div>' +
        '<div class="toolbar-selects"><select id="f-lore-cat"><option value="">全部分类</option>' + categories.map((c) => '<option value="' + esc(c) + '"' + (c === category ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></div>' +
        '<div class="toolbar-actions"><button class="btn btn-primary btn-sm" id="lore-new" type="button">' + ic('plus', 15) + ' 新建' + label + '条目</button></div>' +
      '</div>' +
      '<div class="stats-strip"><span>共 <strong>' + filtered.length + '</strong> / ' + list.length + ' 条' + label + '</span><span class="muted">' + (isSetting ? '能力体系、规则限制、制度与写作约束' : '时代背景、地理环境、势力格局与世界趋势') + '</span></div>' +
      content;

    return {
      title: label, subtitle: isSetting ? '能力体系、人物能力、制度与叙事约束' : '时代背景、地理环境、势力结构与历史脉络',
      html: html,
      mount: function (rootEl) {
        const qEl = rootEl.querySelector('#f-lore-q');
        if (qEl) qEl.addEventListener('input', (e) => { ui.q = e.target.value; ctx.render(); });
        const catEl = rootEl.querySelector('#f-lore-cat');
        if (catEl) catEl.addEventListener('change', (e) => { ui.category = e.target.value; ctx.render(); });
        const add = rootEl.querySelector('#lore-new');
        if (add) add.addEventListener('click', () => WB.Edit.world(null, kind));
      }
    };
  }
  Views.world = function (ctx) {
    if (ctx.route.id) return loreDetailView(ctx, ctx.route.id);
    return loreListView(ctx, 'world', 'world');
  };
  Views.settings = function (ctx) { return loreListView(ctx, 'setting', 'settings'); };

  // ============================================================
  // World / Setting detail
  // ============================================================
  function loreDetailView(ctx, id) {
    const d = ctx.data;
    const w = d.world.find((x) => x.id === id);
    if (!w) return Views.notFound(ctx, '找不到这个条目', '条目可能已被删除，或链接有误。');
    const kind = w.kind === 'setting' ? 'setting' : 'world';
    const siblings = d.world.filter((x) => (x.kind === 'setting' ? 'setting' : 'world') === kind);
    const idx = siblings.findIndex((x) => x.id === w.id);
    const prev = idx > 0 ? siblings[idx - 1] : null;
    const next = idx >= 0 && idx < siblings.length - 1 ? siblings[idx + 1] : null;
    const backHash = kind === 'setting' ? '#/settings' : '#/world';
    const relEvents = (w.relatedEventIds || []).map((eid) => B.eventOf(d, eid)).filter(Boolean);
    const relChars = (w.relatedCharacterIds || []).map((cid) => B.charOf(d, cid)).filter(Boolean);
    const powerFieldTypes = { select: '可选项', levels: '有序层级', number: '数值 / 单位', text: '简短文本' };
    const powerFields = WB.isPowerSystem && WB.isPowerSystem(w) && Array.isArray(w.powerSystem.fields) ? w.powerSystem.fields.filter((field) => field && typeof field === 'object') : [];
    const powerSystemHtml = WB.isPowerSystem && WB.isPowerSystem(w)
      ? '<section class="card section-card"><h3 class="sec-title">可复用力量体系字段</h3><p class="muted">人物能力可关联此体系；每个字段都可以留空。</p>' +
        (powerFields.length ? '<div class="wb-ability-value-grid">' + powerFields.map((field) => {
          const type = powerFieldTypes[field.type] || powerFieldTypes.text;
          const detail = field.type === 'select' || field.type === 'levels'
            ? (Array.isArray(field.options) ? field.options.join(field.type === 'levels' ? ' → ' : ' / ') : '')
            : field.type === 'number' ? (field.unit ? '单位：' + field.unit : '数值') : '可输入简短文本';
          return '<div class="wb-ability-value"><span>' + esc(field.name || '未命名字段') + ' · ' + esc(type) + '</span><strong>' + esc(detail || '尚未配置选项') + '</strong></div>';
        }).join('') + '</div>' : '<p class="muted">尚未配置字段。</p>') +
      '</section>'
      : '';

    const html =
      '<div class="detail-nav"><a class="crumb" href="' + backHash + '">' + ic('arrowLeft', 15) + ' 返回' + (kind === 'setting' ? '设定规则' : '世界观') + '</a><div class="pager">' +
        (prev ? '<a class="btn btn-ghost btn-sm" href="#/world/' + encodeURIComponent(prev.id) + '">' + ic('arrowLeft', 14) + ' ' + esc(U.truncate(prev.title, 10)) + '</a>' : '') +
        (next ? '<a class="btn btn-ghost btn-sm" href="#/world/' + encodeURIComponent(next.id) + '">' + esc(U.truncate(next.title, 10)) + ' ' + ic('chevronRight', 14) + '</a>' : '') +
      '</div></div>' +
      '<section class="detail-hero card" style="--accent:' + (kind === 'setting' ? '#5aa087' : '#6d94b8') + '">' +
        '<div class="detail-kicker"><span class="badge bd-gray">' + esc(kind === 'setting' ? '设定规则' : '世界观') + '</span><span class="badge bd-gray">' + esc(w.category || '未分类') + '</span>' + (w.secret ? UI.secretBadge('隐藏设定') : '') + '</div>' +
        '<div class="detail-title-row"><h2>' + esc(w.title) + '</h2><div class="detail-badges"><span class="status-note">' + esc(w.status || '') + '</span></div></div>' +
        '<div class="detail-actions"><button class="btn btn-primary btn-sm" id="world-edit" type="button">' + ic('edit', 15) + ' 编辑条目</button><button class="btn btn-ghost btn-sm btn-danger-text" id="world-del" type="button">' + ic('trash', 15) + ' 删除</button></div>' +
      '</section>' +
      '<section class="card section-card"><p class="prose">' + esc(w.summary || '尚未填写概述。') + '</p>' +
        ((w.points || []).length ? '<ul class="point-list">' + w.points.map((p) => '<li>' + esc(p) + '</li>').join('') + '</ul>' : '') +
      '</section>' +
      powerSystemHtml +
      ((w.authorTruth || w.readerKnown) ? '<div class="grid-2">' +
        (w.authorTruth ? UI.layerBox({ kind: 'truth', label: '作者真相 / 实际规则', text: w.authorTruth }) : '') +
        (w.readerKnown ? UI.layerBox({ kind: 'reader', label: '读者目前已知', text: w.readerKnown }) : '') +
      '</div>' : '') +
      '<section class="card section-card"><h3 class="sec-title">' + ic('link', 17) + ' 关联事件与角色</h3>' +
        (relEvents.length ? '<div class="track-list">' + relEvents.sort((a, b) => (a.order || 0) - (b.order || 0)).map((e) => '<div class="track-row"><div class="track-ev-col"><a class="track-event" href="#/event/' + encodeURIComponent(e.id) + '"><em class="mono">' + esc(e.code) + '</em> ' + esc(e.title) + '</a>' + UI.eventStatus(e.status) + '</div></div>').join('') + '</div>' : '<p class="muted">尚未关联事件。</p>') +
        (relChars.length ? '<div class="thread-chars" style="margin-top:12px"><span class="muted">关联角色</span><div class="chip-row">' + relChars.map((c) => UI.charChip(d, c.id)).join('') + '</div></div>' : '') +
      '</section>' +
      ((w.sources || []).length ? '<div class="sources-row"><span class="muted">资料来源：</span>' + w.sources.map((s) => '<span class="tag">' + esc(s) + '</span>').join('') + '</div>' : '');

    return {
      title: w.title, subtitle: (kind === 'setting' ? '设定规则' : '世界观') + ' · ' + (w.category || '未分类'),
      html: html,
      mount: function (rootEl) {
        const edit = rootEl.querySelector('#world-edit');
        if (edit) edit.addEventListener('click', () => WB.Edit.world(w));
        const del = rootEl.querySelector('#world-del');
        if (del) del.addEventListener('click', async () => {
          const ok = await UI.confirm({ title: '删除条目', message: '确定删除「' + w.title + '」？', detail: '删除后不可恢复（本地历史除外）。关联事件与角色仍会保留。', confirmText: '删除条目', danger: true });
          if (!ok) return;
          location.hash = backHash;
          WB.Store.deleteWorld(w.id);
          UI.toast('条目已删除', 'info');
        });
      }
    };
  }
})(typeof window !== 'undefined' ? window : globalThis);
