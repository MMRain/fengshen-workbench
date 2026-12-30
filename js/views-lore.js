(function (root) {
  'use strict';
  const WB = root.WB = root.WB || {};
  const UI = WB.UI, U = WB.U, esc = U.esc, ic = UI.ic;
  const Views = WB.Views = WB.Views || {};
  const B = WB.ViewBits;

  function sortedEvents(data) { return data.events.slice().sort((a, b) => (a.order || 0) - (b.order || 0)); }

  // ============================================================
  // Characters list
  // ============================================================
  Views.characters = function (ctx) {
    const d = ctx.data;
    const ui = ctx.ui.characters || (ctx.ui.characters = { q: '', filter: 'all', tier: '', status: '', category: '', subcategory: '' });
    const q = ui.q || '';
    const filter = ui.filter || 'all';
    const tier = ui.tier || '';
    const status = ui.status || '';
    const category = ui.category || '';
    const subcategory = ui.subcategory || '';
    const taxonomy = WB.getNarrativeTaxonomy('character', d);
    const activeCategory = taxonomy.find((item) => item.title === category);
    const categoryOptions = '<option value="">全部一级分类</option>' + taxonomy.map((item) => '<option value="' + esc(item.title) + '"' + (category === item.title ? ' selected' : '') + '>' + esc(item.title) + '</option>').join('');
    const subcategoryOptions = '<option value="">全部二级分类</option>' + (activeCategory ? activeCategory.subcategories : []).map((item) => '<option value="' + esc(item) + '"' + (subcategory === item ? ' selected' : '') + '>' + esc(item) + '</option>').join('');
    const statusOptions = '<option value="">全部状态</option>' + Array.from(new Set((d.characters || []).map((character) => String(character.status || '').trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'zh-CN')).map((value) => '<option value="' + esc(value) + '"' + (status === value ? ' selected' : '') + '>' + esc(value) + '</option>').join('');
    const recordTags = (c) => WB.NarrativeClassification.tags(c);
    const match = (c) => {
      if (filter === 'core' && !WB.isCoreCharacter(c)) return false;
      if (filter === 'pool' && WB.isCoreCharacter(c)) return false;
      if (tier && !(c.tier || '').includes(tier)) return false;
      if (status && c.status !== status) return false;
      if (category && c.category !== category) return false;
      if (subcategory && c.subcategory !== subcategory) return false;
      if (q) {
        const hay = [c.name, c.role, c.identity, c.faction, c.tier, c.status, c.summary, c.goal, c.abilities, c.authorTruth, c.readerKnown, c.poolDetail, c.category, c.subcategory, recordTags(c).join(' ')].join(' ');
        if (!U.includesText(hay, q)) return false;
      }
      return true;
    };
    const core = d.characters.filter((c) => WB.isCoreCharacter(c) && match(c));
    const pool = d.characters.filter((c) => !WB.isCoreCharacter(c) && match(c));

    const eventCount = (c) => {
      let n = 0;
      for (const e of d.events) {
        const hit = (e.participants || []).some((p) => p.characterId === c.id) || (e.purposes || []).some((p) => p.actorId === c.id) || (e.observers || []).some((o) => o.characterId === c.id);
        if (hit) n += 1;
      }
      return n;
    };
    const threadCount = (c) => d.threads.filter((t) => (t.characterIds || []).includes(c.id)).length;

    const coreHtml = core.length ? '<div class="char-grid">' + core.map((c) =>
      '<a class="char-card" href="#/characters/' + encodeURIComponent(c.id) + '" style="--accent:' + esc(c.color || '#999') + '">' +
        '<div class="char-card-head"><span class="avatar">' + esc(U.initial(c.name)) + '</span><div class="char-card-title"><h3>' + esc(c.name) + (c.secret ? ' ' + ic('lock', 13) : '') + '</h3><p>' + esc(c.role || '') + '</p></div></div>' +
        '<div class="char-tags"><span class="badge bd-gray">' + esc(c.tier || '未分级') + '</span>' + (c.identity ? '<span class="role-tag">' + esc(c.identity) + '</span>' : '') +
          [c.category, c.subcategory].filter(Boolean).map((text) => '<span class="wb-taxonomy-chip">' + esc(text) + '</span>').join('') +
          recordTags(c).slice(0, 3).map((tag) => '<span class="wb-taxonomy-chip is-tag">#' + esc(tag) + '</span>').join('') + '</div>' +
        '<p class="char-summary">' + esc(U.truncate(c.summary || '', 96)) + '</p>' +
        '<div class="char-foot"><span class="char-status">' + esc(c.status || '') + '</span><span class="muted">' + eventCount(c) + ' 起事件 · ' + threadCount(c) + ' 条故事线</span></div>' +
      '</a>'
    ).join('') + '</div>' : '';

    const poolHtml = pool.length ? '<div class="pool-grid">' + pool.map((c) =>
      '<a class="pool-card" href="#/characters/' + encodeURIComponent(c.id) + '" style="--accent:' + esc(c.color || '#999') + '">' +
        '<span class="avatar avatar-sm">' + esc(U.initial(c.name)) + '</span>' +
        '<span class="pool-main"><strong>' + esc(c.name) + '</strong><small>' + esc(U.truncate(c.summary || c.role || '', 42)) + '</small></span>' +
        '<span class="pool-tags"><span class="badge bd-gray">' + esc((c.tier || '').replace(' · 角色池', '')) + '</span>' + [c.category, c.subcategory].filter(Boolean).map((text) => '<i class="wb-taxonomy-chip">' + esc(text) + '</i>').join('') + recordTags(c).slice(0, 2).map((tag) => '<i class="wb-taxonomy-chip is-tag">#' + esc(tag) + '</i>').join('') + '</span>' +
      '</a>'
    ).join('') + '</div>' : '';

    const filterTabs = [['all', '全部'], ['core', '核心角色'], ['pool', '角色池']].map((x) =>
      '<button type="button" class="tab-btn' + (filter === x[0] ? ' is-active' : '') + '" data-char-filter="' + x[0] + '">' + x[1] + '</button>'
    ).join('');

    let content = '';
    if (core.length) content += '<section class="section-block"><h3 class="sec-title">' + ic('users', 17) + ' 核心人物角色 <span class="muted">' + core.length + ' 位</span></h3>' + coreHtml + '</section>';
    if (pool.length) content += '<section class="section-block"><h3 class="sec-title">' + ic('layers', 17) + ' 角色池 <span class="muted">' + pool.length + ' 位 · 重要能力者候选，非最终参赛名单</span></h3>' + poolHtml + '</section>';
    if (!core.length && !pool.length) content = '<div class="card">' + UI.empty('没有符合条件的角色。', 'characters') + '</div>';

    const html =
      '<div class="toolbar card">' +
        '<div class="tab-row">' + filterTabs + '</div>' +
        '<div class="search-field">' + ic('search', 16) + '<input id="f-chars-q" type="search" placeholder="搜索姓名、身份、能力、分类、标签…" value="' + esc(q) + '"></div>' +
        '<div class="toolbar-selects"><select id="f-chars-tier"><option value="">全部档位</option>' + ['一档', '二档', '三档'].map((t) => '<option value="' + t + '"' + (tier === t ? ' selected' : '') + '>' + t + '</option>').join('') + '</select><select id="f-chars-status">' + statusOptions + '</select><select id="f-chars-category">' + categoryOptions + '</select><select id="f-chars-subcategory"' + (category ? '' : ' disabled') + '>' + subcategoryOptions + '</select></div>' +
        '<div class="toolbar-actions"><button class="btn btn-secondary btn-sm" type="button" data-manage-narrative-taxonomy="character">管理人物分类</button><button class="btn btn-primary btn-sm" id="char-new" type="button">' + ic('plus', 15) + ' 新建角色</button></div>' +
      '</div>' +
      content;

    return {
      title: '人物列表', subtitle: '人物一级分类决定核心人物 / 角色池归属；未分类旧记录保留原有手动标记。',
      html: html,
      mount: function (rootEl) {
        const qEl = rootEl.querySelector('#f-chars-q');
        if (qEl) qEl.addEventListener('input', (e) => { ui.q = e.target.value; ctx.render(); });
        rootEl.querySelectorAll('[data-char-filter]').forEach((b) => b.addEventListener('click', () => { ui.filter = b.dataset.charFilter; ctx.render(); }));
        const tEl = rootEl.querySelector('#f-chars-tier');
        if (tEl) tEl.addEventListener('change', (e) => { ui.tier = e.target.value; ctx.render(); });
        rootEl.querySelector('#f-chars-status')?.addEventListener('change', (e) => { ui.status = e.target.value; ctx.render(); });
        rootEl.querySelector('#f-chars-category')?.addEventListener('change', (e) => { ui.category = e.target.value; ui.subcategory = ''; ctx.render(); });
        rootEl.querySelector('#f-chars-subcategory')?.addEventListener('change', (e) => { ui.subcategory = e.target.value; ctx.render(); });
        rootEl.querySelector('[data-manage-narrative-taxonomy="character"]')?.addEventListener('click', () => WB.openNarrativeClassificationManager('character'));
        const add = rootEl.querySelector('#char-new');
        if (add) add.addEventListener('click', () => WB.Edit.character(null));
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
    const tabNames = ['story', 'relations', 'profile'];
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
            '<div class="wb-state-main">' + esc(WB.characterStateDimensionLabel ? WB.characterStateDimensionLabel(d, s, c.id) : (s.dimension || '状态变化')) + (s.characterId !== c.id ? ' <span class="wb-shared-change">共同关系变化</span>' : '') + '</div>' +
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

    const driveHtml =
      '<div class="wb-character-drive-grid">' +
        '<section><span>人物定位</span><p>' + esc(c.summary || '尚未填写简介。') + '</p></section>' +
        '<section><span>目标与动机</span><p>' + esc(c.goal || '尚未填写。') + '</p></section>' +
      '</div>';

    const profileHtml =
      '<details class="wb-section wb-disclosure wb-character-more"' + (activeTab === 'profile' ? ' open' : '') + '><summary><strong>人物档案与作者资料</strong><span>身份、能力、信息分层与创作提醒</span></summary><div class="wb-character-more-body">' +
        '<div class="wb-character-drive-grid">' +
          '<section><span>种族 / 出身</span><p>' + esc(c.identity || '—') + '</p></section>' +
          '<section><span>阵营 / 所属</span><p>' + esc(c.faction || '—') + '</p></section>' +
          '<section><span>能力与限制</span><p>' + esc(c.abilities || '尚未填写。') + '</p></section>' +
          (c.authorTruth ? '<section>' + UI.layerBox({ kind: 'truth', label: '作者真相（仅作者可见）', text: c.authorTruth }) + '</section>' : '') +
          (c.readerKnown ? '<section>' + UI.layerBox({ kind: 'reader', label: '读者目前已知', text: c.readerKnown }) + '</section>' : '') +
          (c.openNote ? '<section><span>待定边界 / 创作提醒</span><p>' + esc(c.openNote) + '</p></section>' : '') +
        '</div>' +
        (c.poolDetail ? '<details class="card details-card"><summary><span>' + ic('book', 16) + ' 角色池原始设定详档</span><span class="muted">展开查看</span></summary><div class="prose pre-line">' + esc(c.poolDetail) + '</div></details>' : '') +
        ((c.sources || []).length ? '<div class="sources-row"><span class="muted">资料来源：</span>' + c.sources.map((s) => '<span class="tag">' + esc(s) + '</span>').join('') + '</div>' : '') +
      '</div></details>';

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
      '<div class="detail-nav"><a class="crumb" href="#/people">' + ic('arrowLeft', 15) + ' 返回人物看板</a><div class="pager">' +
        (prev ? '<a class="btn btn-ghost btn-sm" href="#/characters/' + encodeURIComponent(prev.id) + '">' + ic('arrowLeft', 14) + ' ' + esc(prev.name) + '</a>' : '') +
        (next ? '<a class="btn btn-ghost btn-sm" href="#/characters/' + encodeURIComponent(next.id) + '">' + esc(next.name) + ' ' + ic('chevronRight', 14) + '</a>' : '') +
      '</div></div>' +
      '<section class="detail-hero card char-hero" style="--accent:' + esc(c.color || '#999') + '">' +
        '<div class="char-hero-main"><span class="avatar avatar-lg">' + esc(U.initial(c.name)) + '</span>' +
          '<div><div class="detail-kicker"><span class="badge bd-gray">' + esc(c.tier || '未分级') + '</span>' + (c.inPool ? '<span class="badge bd-gold">角色池 #' + esc(c.poolNo || '—') + '</span>' : '') + (c.secret ? UI.secretBadge('隐藏设定') : '') + '</div>' +
          '<h2>' + esc(c.name) + '</h2><p class="char-role-line">' + esc([c.role, c.identity, c.faction].filter(Boolean).join(' · ')) + '</p></div></div>' +
        '<div class="detail-meta"><div><span>出场 / 行动</span><strong>' + activityEvents.length + ' 个情节点</strong></div><div><span>明确人物关系</span><strong>' + characterRelations.length + ' 条</strong></div><div><span>状态变化</span><strong>' + states.length + ' 条</strong></div><div><span>关联故事线</span><strong>' + threads.length + ' 条</strong></div></div>' +
        '<div class="detail-actions"><button class="btn btn-primary btn-sm" id="char-edit" type="button">' + ic('edit', 15) + ' 编辑人物</button><button class="btn btn-ghost btn-sm btn-danger-text" id="char-del" type="button">' + ic('trash', 15) + ' 删除人物</button></div>' +
      '</section>' +
      driveHtml +
      '<div class="wb-character-tabs" role="tablist" aria-label="人物工作区视图">' +
        '<button type="button" role="tab" id="char-tab-story" aria-controls="char-panel" tabindex="' + (activeTab === 'story' ? '0' : '-1') + '" aria-selected="' + (activeTab === 'story' ? 'true' : 'false') + '" class="wb-character-tab' + (activeTab === 'story' ? ' is-active' : '') + '" data-char-tab="story">故事轨迹 <span>' + (activityEvents.length + states.length) + '</span></button>' +
        '<button type="button" role="tab" id="char-tab-relations" aria-controls="char-panel" tabindex="' + (activeTab === 'relations' ? '0' : '-1') + '" aria-selected="' + (activeTab === 'relations' ? 'true' : 'false') + '" class="wb-character-tab' + (activeTab === 'relations' ? ' is-active' : '') + '" data-char-tab="relations">关系网络 <span>' + (characterRelations.length + relationshipStates.length + commonEvents.length) + '</span></button>' +
        '<button type="button" role="tab" id="char-tab-profile" aria-controls="char-panel" tabindex="' + (activeTab === 'profile' ? '0' : '-1') + '" aria-selected="' + (activeTab === 'profile' ? 'true' : 'false') + '" class="wb-character-tab' + (activeTab === 'profile' ? ' is-active' : '') + '" data-char-tab="profile">档案与信息 <span>' + (knowledgeRelations.length + revs.length + fores.length + quests.length + worlds.length + (c.authorTruth ? 1 : 0) + (c.readerKnown ? 1 : 0)) + '</span></button>' +
      '</div>' +
      (activeTab === 'story'
        ? '<div class="wb-character-panel" id="char-panel" role="tabpanel" aria-labelledby="char-tab-story" tabindex="0"><div class="wb-character-workgrid"><section class="wb-section"><div class="wb-section-heading"><div><h3>人物状态轨迹</h3><p>把健康、能力、物品、目标、所知和关系变化放回触发它的情节点中查看。</p></div><button class="btn btn-secondary btn-sm" id="char-state-new" type="button">' + ic('plus', 13) + ' 记录变化</button></div>' + stateHtml + '</section><section class="wb-section"><div class="wb-section-heading"><div><h3>在故事中的行动</h3><p>按情节点回看人物的参与、推动目的与观察记录。</p></div><div class="wb-inline-actions"><button class="btn btn-secondary btn-sm" id="char-event-attach" type="button">' + ic('link', 13) + ' 加入已有情节点</button><button class="btn btn-primary btn-sm" id="char-event-new" type="button">' + ic('plus', 13) + ' 新建情节点</button></div></div>' + activityHtml + '</section></div>' + threadHtml + '</div>'
        : activeTab === 'relations'
          ? '<div class="wb-character-panel" id="char-panel" role="tabpanel" aria-labelledby="char-tab-relations" tabindex="0"><section class="wb-section"><div class="wb-section-heading"><div><h3>人物之间的明确关系</h3><p>先在此登记双方关系；升温、恶化或破裂等转折，请在情节点上记录关系变化。</p></div><div class="wb-inline-actions"><button class="btn btn-secondary btn-sm" id="char-relation-change-new" type="button">' + ic('spark', 13) + ' 记录关系变化</button><button class="btn btn-secondary btn-sm" id="char-relation-new" type="button">' + ic('plus', 13) + ' 建立关系</button></div></div>' + relationHtml + '<div class="wb-relation-history"><div class="wb-section-heading"><div><h3>关系的建立与演变</h3><p>每次转折绑定情节点；这条双人关系轨迹也会显示在另一方人物页。</p></div><span class="wb-count">' + relationshipStates.length + ' 次</span></div>' + relationshipTrackHtml + '</div></section><section class="wb-section"><div class="wb-section-heading"><div><h3>共同参与的情节点</h3><p>共同出场是事实记录，不等同于人物关系。</p></div><span class="wb-count">' + commonEvents.length + ' 个</span></div>' + commonHtml + '</section></div>'
          : '<div class="wb-character-panel" id="char-panel" role="tabpanel" aria-labelledby="char-tab-profile" tabindex="0">' + knowledgeHtml + profileHtml + otherRelations + '</div>');

    return {
      title: c.name,
      subtitle: '人物工作区 · ' + [c.role, c.tier].filter(Boolean).join(' · '),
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
        rootEl.querySelector('#char-edit')?.addEventListener('click', () => WB.Edit.character(c));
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
            '<div class="lore-head"><div><span class="badge bd-gray">' + esc(w.category || '未分类') + '</span> ' + (w.secret ? UI.secretBadge('隐藏设定') : '') + '</div><span class="lore-status">' + esc(w.status || '') + '</span></div>' +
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
