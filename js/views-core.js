(function (root) {
  'use strict';
  const WB = root.WB = root.WB || {};
  const UI = WB.UI, U = WB.U, esc = U.esc, ic = UI.ic;
  const Views = WB.Views = WB.Views || {};

  function phaseOf(data, id) { return data.phases.find((p) => p.id === id) || data.phases[0] || { name: '未分阶段', short: '未分阶段', color: '#8a8f9c', summary: '' }; }
  function storyOfPhase(data, ph) { return ph ? ((data.stories || []).find((s) => s.id === ph.storyId) || null) : null; }
  function volumeOfStory(data, story) { return story ? ((data.volumes || []).find((v) => v.id === story.volumeId) || null) : null; }
  function charOf(data, id) { return data.characters.find((c) => c.id === id); }
  function eventOf(data, id) { return data.events.find((e) => e.id === id); }
  function threadOf(data, id) { return data.threads.find((t) => t.id === id); }
  function actorHtml(data, p) {
    if (p.actorId) return UI.charChip(data, p.actorId);
    return '<span class="actor-name">' + esc(p.actorName || '未注明行动者') + '</span>';
  }
  function incomingLinks(data, eventId) {
    const list = [];
    for (const e of data.events) {
      for (const l of e.links || []) {
        if (l.to === eventId) list.push({ from: e, link: l });
      }
    }
    return list;
  }
  function outgoingLinks(data, ev) {
    return (ev.links || []).map((l) => ({ to: eventOf(data, l.to), link: l })).filter((x) => x.to);
  }
  function allEdges(data) {
    const edges = [];
    for (const e of data.events) {
      for (const l of e.links || []) {
        if (eventOf(data, l.to)) edges.push({ from: e.id, to: l.to, type: l.type, label: l.label || '' });
      }
    }
    return edges;
  }
  function statusOfEvent(ev) { return UI.EVENT_STATUS[ev.status] || UI.EVENT_STATUS.draft; }

  // ============================================================
  // Overview
  // ============================================================
  Views.overview = function (ctx) {
    const d = ctx.data;
    const S = WB.Store;
    const total = d.events.length;
    const draftCount = d.events.filter((e) => !e.status || e.status === 'draft').length;
    const trackedChars = d.characters.filter(WB.isCharacterTracked).length;
    const untrackedChars = d.characters.length - trackedChars;
    const highQList = d.openQuestions.filter((q) => q.priority === '高' && q.status === 'open');
    const openQ = d.openQuestions.filter((q) => q.status === 'open' || !q.status).length;
    const main = d.threads.find((t) => t.type === 'main') || d.threads[0];
    const mainEvents = main ? (main.eventIds || []).map((id) => eventOf(d, id)).filter(Boolean) : [];
    const worlds = d.world.filter((w) => w.kind !== 'setting');
    const settings = d.world.filter((w) => w.kind === 'setting');
    const trackedList = d.characters.filter(WB.isCharacterTracked);
    const draftChapters = d.chapters.filter((c) => c.kind === 'draft').length;
    const secretChars = d.characters.filter((c) => c.secret).length + d.world.filter((w) => w.secret).length;
    const secretParticipants = d.events.reduce((n, e) => n + (e.participants || []).filter((p) => p.secret).length, 0);
    const truthCount = d.events.filter((e) => e.authorTruth).length + d.revelations.length + d.world.filter((w) => w.authorTruth).length;
    const readerCount = d.events.filter((e) => e.readerSummary || e.readerChapter).length;

    function stat(value, label, sub, goto, iconName, tone) {
      return '<div class="stat-card' + (tone ? ' stat-' + tone : '') + '" data-goto="' + goto + '" tabindex="0" role="link">' +
        '<div class="stat-icon">' + ic(iconName || 'info', 18) + '</div>' +
        '<div class="stat-value">' + esc(value) + '</div>' +
        '<div class="stat-label">' + esc(label) + '</div>' +
        (sub ? '<div class="stat-sub">' + esc(sub) + '</div>' : '') +
      '</div>';
    }

    const phaseCards = d.phases.map((p) => {
      const list = d.events.filter((e) => e.phase === p.id);
      const solid = list.filter((e) => e.status === 'directional' || e.status === 'confirmed').length;
      const pct = list.length ? Math.round((solid / list.length) * 100) : 0;
      return '<div class="phase-card" data-goto="#/events?phase=' + encodeURIComponent(p.id) + '" tabindex="0" role="link" style="--accent:' + esc(p.color) + '">' +
        '<div class="phase-top"><span class="phase-badge">' + esc(p.short || p.name) + '</span><span class="phase-count">' + list.length + ' 起事件</span></div>' +
        '<h4>' + esc(p.full || p.name) + '</h4>' +
        '<p>' + esc(p.summary || '') + '</p>' +
        '<div class="phase-bar"><span style="width:' + pct + '%"></span></div>' +
        '<div class="phase-foot"><span>已确认或方向明确 ' + solid + ' 起</span><span>' + (list.length - solid) + ' 起仍待补充</span></div>' +
      '</div>';
    }).join('');

    const chainHtml = mainEvents.map((e, i) => {
      const ph = phaseOf(d, e.phase);
      return '<a class="chain-item" href="#/event/' + encodeURIComponent(e.id) + '">' +
        '<span class="chain-idx" style="--accent:' + esc(ph.color) + '">' + (i + 1) + '</span>' +
        '<span class="chain-main"><strong><em class="mono">' + esc(e.code) + '</em> ' + esc(e.title) + '</strong>' +
        '<small>' + esc(e.chapter || (e.chapterNo ? '第' + e.chapterNo + '章' : '章节未定')) + ' · ' + esc(U.truncate(e.time || '时间未定', 20)) + '</small></span>' +
        UI.eventStatus(e.status) +
      '</a>';
    }).join('');

    const qHtml = highQList.slice(0, 5).map((q) =>
      '<a class="q-mini" href="#/questions?focus=' + encodeURIComponent(q.id) + '">' +
        '<span class="q-pri q-pri-' + (q.priority === '高' ? 'high' : q.priority === '中' ? 'mid' : 'low') + '">' + esc(q.priority) + '</span>' +
        '<span class="q-mini-main"><strong>' + esc(q.title) + '</strong><small>' + esc(q.category) + ' · ' + esc(U.truncate(q.detail || '', 48)) + '</small></span>' +
      '</a>'
    ).join('');

    const glimpseRow = (href, title, badge) =>
      '<a class="gl-row" href="' + href + '"><span class="gl-title">' + esc(title) + '</span>' + (badge || '') + '</a>';
    const worldRows = worlds.slice(0, 4).map((w) =>
      glimpseRow('#/world/' + encodeURIComponent(w.id), w.title, w.secret ? UI.secretBadge('隐藏') : '<span class="badge bd-gray">' + esc(w.category || '未分类') + '</span>')
    ).join('');
    const settingRows = settings.slice(0, 4).map((w) =>
      glimpseRow('#/world/' + encodeURIComponent(w.id), w.title, w.secret ? UI.secretBadge('隐藏') : '<span class="badge bd-gray">' + esc(w.category || '未分类') + '</span>')
    ).join('');
    const trackedChips = trackedList.map((c) => UI.charChip(d, c.id)).join('');

    const html =
      '<section class="hero card">' +
        '<div class="hero-mark">叙</div>' +
        '<div class="hero-main">' +
          '<div class="eyebrow">作者数据视图 · 请勿公开分享</div>' +
          '<h2>' + esc(d.meta.story || d.meta.title) + '</h2>' +
          '<p class="hero-status">' + esc(d.meta.statusLine || '') + '</p>' +
          '<div class="hero-meta"><span>' + ic('book', 14) + ' ' + esc(d.meta.title) + '</span><span>' + ic('clock', 14) + ' 资料版本 ' + esc(d.meta.updatedAt || '—') + '</span><span>' + ic('layers', 14) + ' ' + esc(d.meta.seedSource || '') + '</span></div>' +
        '</div>' +
        '<div class="hero-actions">' +
          '<button class="btn btn-secondary" id="ov-new-char" type="button">' + ic('plus', 16) + ' 新建角色</button>' +
          '<button class="btn btn-secondary" id="ov-new-world" type="button">' + ic('plus', 16) + ' 新建世界观</button>' +
          '<button class="btn btn-secondary" id="ov-new" type="button">' + ic('plus', 16) + ' 新建事件</button>' +
          '<a class="btn btn-ghost" href="#/data">' + ic('cloud', 16) + ' 数据与同步</a>' +
        '</div>' +
      '</section>' +

      '<section class="stat-grid">' +
        stat(worlds.length + settings.length, '世界观与设定', '世界观 ' + worlds.length + ' 条 · 设定规则 ' + settings.length + ' 条', '#/world', 'world', 'gold') +
        stat(d.characters.length, '人物档案', '看板追踪 ' + trackedChars + ' 位 · 未追踪 ' + untrackedChars + ' 位', '#/characters', 'characters', 'blue') +
        stat(d.threads.length, '故事线', '主线 / 支线 / 暗线', '#/threads', 'threads', 'purple') +
        stat(total, '事件节点', d.phases.length + ' 个阶段 · 已确认 ' + confirmed + ' 起', '#/events', 'events', 'orange') +
        stat(d.chapters.length, '章节规划', draftChapters + ' 章已有稿', '#/chapters', 'book', 'green') +
        stat(d.revelations.length, '信息揭露', '作者真相 vs 读者已知', '#/revelations', 'revelations', 'gold') +
        stat(d.foreshadows.length, '伏笔回收', '表层线索与真实含义', '#/foreshadows', 'spark', 'orange') +
        stat(openQ, '待定问题', highQList.length + ' 项高优先级', '#/questions', 'questions', 'red') +
      '</section>' +

      '<section class="card section-card">' +
        UI.sectionHead('设定与人物', '世界观、规则与角色是故事的底层设定，和情节同等重要') +
        '<div class="glimpse-grid">' +
          '<div class="glimpse-col">' +
            '<div class="glimpse-head"><h4>' + ic('world', 16) + ' 世界观</h4><a class="mini-link" href="#/world">全部 ' + worlds.length + ' 条 →</a></div>' +
            '<div class="gl-list">' + (worldRows || UI.empty('还没有世界观条目', 'world')) + '</div>' +
          '</div>' +
          '<div class="glimpse-col">' +
            '<div class="glimpse-head"><h4>' + ic('rules', 16) + ' 设定规则</h4><a class="mini-link" href="#/settings">全部 ' + settings.length + ' 条 →</a></div>' +
            '<div class="gl-list">' + (settingRows || UI.empty('还没有设定规则', 'rules')) + '</div>' +
          '</div>' +
          '<div class="glimpse-col">' +
            '<div class="glimpse-head"><h4>' + ic('characters', 16) + ' 看板追踪人物</h4><a class="mini-link" href="#/people">全部 ' + trackedChars + ' 位 →</a></div>' +
            '<div class="gl-chips">' + (trackedChips || UI.empty('还没有追踪人物', 'characters')) + '</div>' +
          '</div>' +
        '</div>' +
      '</section>' +

      '<section class="card section-card">' +
        UI.sectionHead('故事推进 · 四阶段', '按写作阶段查看事件分布，点击进入对应阶段的事件列表') +
        '<div class="phase-grid">' + phaseCards + '</div>' +
      '</section>' +

      '<div class="grid-2">' +
        '<section class="card section-card">' +
          UI.sectionHead('主线脉络' + (main ? ' · ' + main.name : ''), main ? main.summary : '', '<a class="mini-link" href="' + (main ? '#/events?thread=' + encodeURIComponent(main.id) : '#/events') + '">按故事线查看 →</a>') +
          '<div class="chain-list">' + (chainHtml || UI.empty('还没有事件', 'events')) + '</div>' +
        '</section>' +
        '<section class="card section-card">' +
          UI.sectionHead('高优先级待定问题', '这些空白会直接影响设定、人物动机与事件因果，建议优先决定', '<a class="mini-link" href="#/questions">全部 ' + d.openQuestions.length + ' 个 →</a>') +
          '<div class="q-mini-list">' + (qHtml || UI.empty('暂无高优先级待定问题', 'check')) + '</div>' +
        '</section>' +
      '</div>' +

      '<section class="card section-card">' +
        UI.sectionHead('信息分层：作者真相 / 读者视角', '同一条故事线，必须明确哪些只有作者知道、哪些已经写进正文') +
        '<div class="layer-grid">' +
          '<div class="layer-card layer-card-truth"><div class="layer-card-icon">' + ic('eyeOff', 20) + '</div><div><h4>隐藏设定 · ' + (secretChars + secretParticipants) + ' 处</h4><p>角色隐藏身份 ' + secretChars + ' 处、隐秘参与者 ' + secretParticipants + ' 处。隐藏设定在正文中只能通过线索暗示，不能提前向读者挑明。</p><a href="#/revelations" class="mini-link">查看信息揭露矩阵 →</a></div></div>' +
          '<div class="layer-card layer-card-author"><div class="layer-card-icon">' + ic('lock', 20) + '</div><div><h4>作者真相 · ' + truthCount + ' 条</h4><p>事件作者真相、世界规则与信息揭露真相只在工作台内部显示。写作时把它们当作“绝不能写崩”的底层事实。</p><a href="#/world" class="mini-link">查看世界观与规则 →</a></div></div>' +
          '<div class="layer-card layer-card-reader"><div class="layer-card-icon">' + ic('eye', 20) + '</div><div><h4>读者可见 · ' + readerCount + ' 起事件</h4><p>每起事件都单独记录“读者视角摘要”与首次揭露章节，确保正文没有提前泄底，也没有遗漏必要信息。</p><a href="#/events" class="mini-link">逐事件检查读者视角 →</a></div></div>' +
        '</div>' +
      '</section>' +

      '<section class="card section-card note-card">' +
        '<div class="note-row">' + ic('shield', 18) + '<div><strong>数据默认只保存在这台设备。</strong> 未配置 GitHub Token 时，所有修改只写入浏览器本地存储；推送到远端前，数据不会离开本机。公开页面仓库不应包含 <code>data/</code> 目录，真实剧情请放入私有数据仓库。</div></div>' +
      '</section>';

    return {
      title: '总览', subtitle: '设定、人物与故事总览',
      html: html,
      mount: function (rootEl) {
        const btn = rootEl.querySelector('#ov-new');
        if (btn) btn.addEventListener('click', () => WB.openEventEditor(null));
        const btnChar = rootEl.querySelector('#ov-new-char');
        if (btnChar) btnChar.addEventListener('click', () => WB.Edit.character(null));
        const btnWorld = rootEl.querySelector('#ov-new-world');
        if (btnWorld) btnWorld.addEventListener('click', () => WB.Edit.world(null, 'world'));
      }
    };
  };

  // ============================================================
  // Events list
  // ============================================================
  function eventCardHtml(data, ev, opts) {
    const o = opts || {};
    const ph = phaseOf(data, ev.phase);
    const story = storyOfPhase(data, ph);
    const vol = volumeOfStory(data, story);
    const links = outgoingLinks(data, ev);
    const observersGap = ev.observerGap && /未确认|待定|尚未/.test(ev.observerGap);
    const badges = UI.eventBadges(ev);
    const timeLabel = UI.eventTimeLabel(ev);
    const offscreen = UI.isOffscreen(ev);
    const moveHtml = o.orderable
      ? '<div class="event-order-tools">' +
          '<button type="button" class="icon-btn order-btn" data-event-move="up" data-event-id="' + esc(ev.id) + '" title="上移情节点" aria-label="上移情节点"' + (o.index === 0 ? ' disabled' : '') + '>↑</button>' +
          '<button type="button" class="icon-btn order-btn" data-event-move="down" data-event-id="' + esc(ev.id) + '" title="下移情节点" aria-label="下移情节点"' + (o.index === o.total - 1 ? ' disabled' : '') + '>↓</button>' +
        '</div>'
      : '';
    return '<article class="event-card' + (offscreen ? ' is-offscreen' : '') + '" data-goto="#/event/' + encodeURIComponent(ev.id) + '" tabindex="0" role="link" style="--accent:' + esc(ph.color) + '">' +
      '<div class="event-order"><span class="mono">' + esc(ev.code || '') + '</span><small>' + esc(ev.nodeLevel === 'scene' ? '场景' : '情节点') + '</small><small>' + esc(ev.chapterNo ? '第' + ev.chapterNo + '章' : '章节未定') + '</small>' + moveHtml + '</div>' +
      '<div class="event-body">' +
        '<div class="event-head"><h4>' + esc(ev.title) + '</h4>' + UI.eventStatus(ev.status) + '</div>' +
        '<div class="event-meta">' +
          '<span>' + ic('clock', 13) + ' ' + esc(timeLabel || '时间未定') + '</span>' +
          '<span>' + ic('pin', 13) + ' ' + esc(U.truncate(ev.location || '地点未定', 22)) + '</span>' +
          '<span>' + ic('book', 13) + ' ' + esc(ev.chapter || ((story ? story.title + ' · ' : '') + ph.short)) + '</span>' +
        '</div>' +
        (badges ? '<div class="wb-chip-row">' + badges + '</div>' : '') +
        '<p class="event-summary">' + esc(ev.summary || '') + '</p>' +
        '<div class="event-foot">' +
          '<div class="chip-row">' + UI.threadChips(data, ev.threads) + '</div>' +
          '<div class="event-counts">' +
            '<span>' + ic('target', 13) + ' 目的 ' + (ev.purposes || []).length + '</span>' +
            '<span>' + ic('users', 13) + ' 参与者 ' + (ev.participants || []).length + '</span>' +
            '<span>' + ic('impact', 13) + ' 变化 ' + (ev.effects || []).length + '</span>' +
            '<span>' + ic('next', 13) + ' 后续 ' + (ev.consequences || []).length + '</span>' +
            (links.length ? '<span>' + ic('link', 13) + ' 链接 ' + links.length + '</span>' : '') +
            (observersGap ? '<span class="warn-text" title="' + esc(ev.observerGap) + '">' + ic('eyeOff', 13) + ' 观察盲区</span>' : '') +
          '</div>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  Views.events = function (ctx) {
    const d = ctx.data;
    const ui = ctx.ui.events || (ctx.ui.events = { phase: '', thread: '', status: '', role: '', func: '', mode: '', precision: '', q: '' });
    if (!ui.collapsedPhases) ui.collapsedPhases = {};
    const phase = ui.phase || '';
    const thread = ui.thread || '';
    const status = ui.status || '';
    const role = ui.role || '';
    const func = ui.func || '';
    const mode = ui.mode || '';
    const precision = ui.precision || '';
    const q = ui.q || '';
    const filtered = d.events.filter((e) => {
      if (phase && e.phase !== phase) return false;
      if (thread && !(e.threads || []).includes(thread)) return false;
      if (status && e.status !== status) return false;
      if (role && e.structureRole !== role) return false;
      if (func && e.primaryFunction !== func && !(e.secondaryFunctions || []).includes(func)) return false;
      if (mode === 'onscreen' && UI.isOffscreen(e)) return false;
      if (mode === 'offscreen' && !UI.isOffscreen(e)) return false;
      if (precision && UI.storyTimeOf(e).precision !== precision) return false;
      if (q) {
        const st = UI.storyTimeOf(e);
        const hay = [e.code, e.title, e.summary, e.authorTruth, e.readerSummary, e.time, e.location, e.chapter, e.gapNote,
          UI.eventTimeLabel(e), st.startLabel, st.endLabel, e.structureRole, UI.STRUCTURE_ROLES[e.structureRole] || '',
          UI.PLOT_FUNCTIONS[e.primaryFunction] || '', (e.secondaryFunctions || []).map((k) => UI.PLOT_FUNCTIONS[k] || '').join(' ')].join(' ');
        if (!U.includesText(hay, q)) return false;
      }
      return true;
    }).sort((a, b) => (a.order || 0) - (b.order || 0));
    const globalIndex = new Map(filtered.map((e, i) => [e.id, i]));

    const hasFilter = Boolean(phase || thread || status || role || func || mode || precision || q);
    const sortedPhases = (d.phases || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0));
    const phaseOpts = '<option value="">全部阶段</option>' + sortedPhases.map((p) => {
      const st = storyOfPhase(d, p);
      return '<option value="' + esc(p.id) + '"' + (p.id === phase ? ' selected' : '') + '>' + esc((st ? st.title + ' / ' : '') + (p.full || p.name)) + '</option>';
    }).join('');
    const threadOpts = '<option value="">全部故事线</option>' + d.threads.map((t) => '<option value="' + esc(t.id) + '"' + (t.id === thread ? ' selected' : '') + '>' + esc(t.name) + '</option>').join('');
    const statusValues = Array.from(new Set(Object.keys(UI.EVENT_STATUS).concat(d.events.map((event) => event.status).filter(Boolean))));
    const statusOpts = '<option value="">全部状态</option>' + statusValues.map((key) => '<option value="' + esc(key) + '"' + (key === status ? ' selected' : '') + '>' + esc((UI.EVENT_STATUS[key] && UI.EVENT_STATUS[key].label) || key) + '</option>').join('');
    const roleOpts = '<option value="">全部结构角色</option>' + Object.keys(UI.STRUCTURE_ROLES).map((k) => '<option value="' + esc(k) + '"' + (k === role ? ' selected' : '') + '>' + esc(UI.STRUCTURE_ROLES[k]) + '</option>').join('');
    const funcOpts = '<option value="">全部功能</option>' + Object.keys(UI.PLOT_FUNCTIONS).map((k) => '<option value="' + esc(k) + '"' + (k === func ? ' selected' : '') + '>' + esc(UI.PLOT_FUNCTIONS[k]) + '</option>').join('');
    const modeOpts = '<option value="">全部呈现</option><option value="onscreen"' + (mode === 'onscreen' ? ' selected' : '') + '>仅明写</option><option value="offscreen"' + (mode === 'offscreen' ? ' selected' : '') + '>仅幕后 / 背景</option>';
    const precisionOpts = '<option value="">全部时间精度</option>' + Object.keys(UI.TIME_PRECISION).map((k) => '<option value="' + esc(k) + '"' + (k === precision ? ' selected' : '') + '>' + esc(UI.TIME_PRECISION[k]) + '</option>').join('');

    const groupHtml = (title, sub, color, items, phaseId) => {
      const collapsed = !!ui.collapsedPhases[phaseId];
      return '<section class="event-group' + (collapsed ? ' is-collapsed' : '') + '">' +
        '<div class="group-head" style="--accent:' + esc(color) + '"><span class="group-dot"></span><div><h3>' + esc(title) + '</h3><p>' + esc(sub || '') + '</p></div>' +
          '<div class="group-head-tools"><span class="group-count">' + items.length + '</span><button class="btn btn-ghost btn-sm" type="button" data-toggle-phase="' + esc(phaseId) + '" aria-expanded="' + (collapsed ? 'false' : 'true') + '">' + (collapsed ? '展开' : '收起') + '</button></div></div>' +
        (collapsed ? '' : '<div class="event-list">' + items.map((e) => eventCardHtml(d, e, { orderable: true, index: globalIndex.get(e.id), total: filtered.length })).join('') + '</div>') +
      '</section>';
    };

    let groupsHtml = '';
    for (const p of sortedPhases) {
      const list = filtered.filter((e) => e.phase === p.id);
      if (!list.length) continue;
      const st = storyOfPhase(d, p);
      const vol = volumeOfStory(d, st);
      groupsHtml += groupHtml((vol ? vol.title + ' / ' : '') + (st ? st.title + ' / ' : '') + (p.full || p.name), p.summary, p.color, list, p.id);
    }
    const loose = filtered.filter((e) => !e.phase || !sortedPhases.some((p) => p.id === e.phase));
    if (loose.length) groupsHtml += groupHtml('未归入阶段', '可以在编辑情节点时指定所属故事阶段。', '#8c8678', loose, '__none');
    if (!filtered.length) {
      groupsHtml = '<div class="card">' + UI.empty('没有符合当前筛选条件的情节点。', 'events') + '</div>';
    }

    const html =
      '<div class="toolbar card">' +
        '<div class="search-field">' + ic('search', 16) + '<input id="f-events-q" type="search" placeholder="搜索标题、摘要、角色、功能、结构角色…" value="' + esc(q) + '"></div>' +
        '<div class="toolbar-selects">' +
          '<select id="f-events-phase" aria-label="按阶段筛选">' + phaseOpts + '</select>' +
          '<select id="f-events-thread" aria-label="按故事线筛选">' + threadOpts + '</select>' +
          '<select id="f-events-status" aria-label="按状态筛选">' + statusOpts + '</select>' +
          '<select id="f-events-role" aria-label="按结构角色筛选">' + roleOpts + '</select>' +
          '<select id="f-events-func" aria-label="按功能筛选">' + funcOpts + '</select>' +
          '<select id="f-events-mode" aria-label="按呈现方式筛选">' + modeOpts + '</select>' +
          '<select id="f-events-precision" aria-label="按时间精度筛选">' + precisionOpts + '</select>' +
        '</div>' +
        '<div class="toolbar-actions">' +
          (hasFilter ? '<button class="btn btn-ghost btn-sm" id="events-clear" type="button">' + ic('close', 14) + ' 清除筛选</button>' : '') +
          '<button class="btn btn-primary btn-sm" id="events-new" type="button">' + ic('plus', 15) + ' 新建情节点</button>' +
        '</div>' +
      '</div>' +
      '<div class="list-summary"><span>共 <strong>' + filtered.length + '</strong> / ' + d.events.length + ' 个情节点</span>' + (hasFilter ? '<span class="muted">筛选已生效</span>' : '<span class="muted">可用 ↑↓ 调整情节点顺序 · 点击阶段标题收起 / 展开</span>') + '</div>' +
      groupsHtml;

    return {
      title: '情节点库', subtitle: '每个情节点的目的、参与者、变化、呈现方式与后续',
      html: html,
      mount: function (rootEl) {
        const qInput = rootEl.querySelector('#f-events-q');
        if (qInput) qInput.addEventListener('input', (e) => { ui.q = e.target.value; ctx.render(); });
        const bind = (id, key) => { const el = rootEl.querySelector(id); if (el) el.addEventListener('change', (e) => { ui[key] = e.target.value; ctx.render(); }); };
        bind('#f-events-phase', 'phase'); bind('#f-events-thread', 'thread'); bind('#f-events-status', 'status');
        bind('#f-events-role', 'role'); bind('#f-events-func', 'func'); bind('#f-events-mode', 'mode'); bind('#f-events-precision', 'precision');
        const clear = rootEl.querySelector('#events-clear');
        if (clear) clear.addEventListener('click', () => {
          ctx.ui.events = { phase: '', thread: '', status: '', role: '', func: '', mode: '', precision: '', q: '', collapsedPhases: ui.collapsedPhases || {} };
          if (location.hash.indexOf('?') >= 0) history.replaceState(null, '', location.pathname + location.search + '#/events');
          ctx.render();
        });
        const add = rootEl.querySelector('#events-new');
        if (add) add.addEventListener('click', () => WB.openEventEditor(null));
        rootEl.querySelectorAll('[data-toggle-phase]').forEach((btn) => btn.addEventListener('click', () => {
          const id = btn.dataset.togglePhase;
          ui.collapsedPhases[id] = !ui.collapsedPhases[id];
          ctx.render();
        }));
        rootEl.querySelectorAll('[data-event-move]').forEach((btn) => btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          WB.Store.moveEventOrder(btn.dataset.eventId, btn.dataset.eventMove === 'up' ? -1 : 1);
        }));
      }
    };
  };

  // ============================================================
  // Event detail
  // ============================================================
  Views.event = function (ctx) {
    const d = ctx.data;
    const ev = eventOf(d, ctx.route.id);
    if (!ev) return Views.notFound(ctx, '找不到这个情节点', '它可能已被删除，或链接有误。');
    const ph = phaseOf(d, ev.phase);
    const story = storyOfPhase(d, ph);
    const vol = volumeOfStory(d, story);
    const parent = ev.parentId ? eventOf(d, ev.parentId) : null;
    const children = (d.events || []).filter((e) => e.parentId === ev.id);
    const sorted = d.events.slice().sort((a, b) => (a.order || 0) - (b.order || 0));
    const idx = sorted.findIndex((e) => e.id === ev.id);
    const prev = idx > 0 ? sorted[idx - 1] : null;
    const next = idx >= 0 && idx < sorted.length - 1 ? sorted[idx + 1] : null;
    const out = outgoingLinks(d, ev);
    const inc = incomingLinks(d, ev.id);
    const st = UI.storyTimeOf(ev);
    const timeLabel = UI.eventTimeLabel(ev);
    const roleLabel = ev.structureRole ? (UI.STRUCTURE_ROLES[ev.structureRole] || ev.structureRole) : '未指定';
    const funcLabels = UI.eventFunctionLabels(ev);
    const pov = ev.povCharacterId ? charOf(d, ev.povCharacterId) : null;
    const badges = UI.eventBadges(ev);
    const timeDetail = [
      ['时间精度', UI.TIME_PRECISION[st.precision] || st.precision],
      ['起始历法标签', st.startLabel || '—'],
      ['结束历法标签', st.endLabel || '—'],
      ['起始日序', st.startDay == null ? '—' : String(st.startDay)],
      ['结束日序', st.endDay == null ? '—' : String(st.endDay)],
      ['起始时段 / 时刻', [st.startSlot, st.startTime].filter(Boolean).join(' ') || '—'],
      ['结束时段 / 时刻', [st.endSlot, st.endTime].filter(Boolean).join(' ') || '—'],
      ['纳入时间轴', ev.includeInTimeline === false ? '否' : '是']
    ].map(([k, v]) => '<div><span>' + esc(k) + '</span><strong>' + esc(v) + '</strong></div>').join('');

    const purposesHtml = (ev.purposes || []).length ? (ev.purposes || []).map((p) =>
      '<div class="drive-item"><div class="drive-actor">' + actorHtml(d, p) + '</div><div class="drive-goal">' + esc(p.goal || '—') + '</div><div class="drive-status">' + UI.itemStatus(p.status) + '</div></div>'
    ).join('') : '<p class="muted">尚未登记目的与动机。</p>';

    const participantsHtml = (ev.participants || []).length ? (ev.participants || []).map((p) =>
      '<div class="drive-item"><div class="drive-actor">' + UI.charChip(d, p.characterId) + (p.secret ? ' ' + UI.secretBadge('隐秘参与') : '') + '</div><div class="drive-goal"><span class="role-tag">' + esc(p.role || '参与者') + '</span>' + esc(p.action || '—') + '</div><div class="drive-status">' + UI.itemStatus(p.status) + '</div></div>'
    ).join('') : '<p class="muted">尚未登记参与者。</p>';

    const observers = ev.observers || [];
    const observerHtml =
      (observers.length ? '<div class="observer-list">' + observers.map((o) =>
        '<div class="observer-item">' + UI.charChip(d, o.characterId) + '<span>' + esc(o.note || '暗中观察') + '</span></div>'
      ).join('') + '</div>' : '') +
      '<div class="gap-box"><div class="gap-label">' + ic('eyeOff', 14) + ' 观察盲区 / 待补线索</div><p>' + esc(ev.observerGap || '现有资料未登记暗中观察者与观察盲区。') + '</p></div>';

    const effectsHtml = (ev.effects || []).length ? (ev.effects || []).map((x) => {
      const kindLabel = x.changeKind ? (UI.CHANGE_KINDS[x.changeKind] || x.changeKind) : (x.dimension || '');
      const subject = x.subject || x.target || '未注明对象';
      const change = (x.before || x.after) ? '<div class="wb-state-change"><span>' + esc(x.before || '未记录') + '</span><b>→</b><strong>' + esc(x.after || '未记录') + '</strong></div>' : '';
      return '<div class="drive-item"><div class="drive-actor"><span class="target-pill">' + esc(subject) + '</span>' + (kindLabel ? '<span class="role-tag">' + esc(kindLabel) + '</span>' : '') + '</div><div class="drive-goal">' + (x.description ? esc(x.description) : '') + change + '</div><div class="drive-status">' + UI.itemStatus(x.status) + '</div></div>';
    }).join('') : '<p class="muted">尚未登记变化记录。</p>';

    const consequencesHtml = (ev.consequences || []).length ? (ev.consequences || []).map((c) =>
      '<div class="conseq-item"><div class="conseq-main"><span class="scope-badge scope-' + esc(c.scope === '后续' ? 'later' : c.scope === '长线' ? 'long' : 'now') + '">' + esc(c.scope || '即时') + '</span><span>' + esc(c.text || '') + '</span></div><div class="drive-status">' + UI.itemStatus(c.status) + '</div></div>'
    ).join('') : '<p class="muted">尚未登记后果与后续。</p>';

    function linkRow(item, dir) {
      if (dir === 'out') {
        return '<a class="link-row" href="#/event/' + encodeURIComponent(item.to.id) + '"><span class="link-type">' + UI.linkTypeBadge(item.link.type) + '</span><span class="link-target"><em class="mono">' + esc(item.to.code) + '</em> ' + esc(item.to.title) + '</span><span class="link-label">' + esc(item.link.label || '') + '</span></a>';
      }
      return '<a class="link-row" href="#/event/' + encodeURIComponent(item.from.id) + '"><span class="link-type">' + UI.linkTypeBadge(item.link.type) + '</span><span class="link-target"><em class="mono">' + esc(item.from.code) + '</em> ' + esc(item.from.title) + '</span><span class="link-label">' + esc(item.link.label || '') + '</span></a>';
    }
    const linksHtml =
      '<div class="link-cols">' +
        '<div><h4 class="sub-h">' + ic('next', 15) + ' 由此引发 / 衔接（' + out.length + '）</h4>' + (out.length ? '<div class="link-list">' + out.map((x) => linkRow(x, 'out')).join('') + '</div>' : '<p class="muted">尚无后续链接。</p>') + '</div>' +
        '<div><h4 class="sub-h">' + ic('arrowLeft', 15) + ' 由何而来（' + inc.length + '）</h4>' + (inc.length ? '<div class="link-list">' + inc.map((x) => linkRow(x, 'in')).join('') + '</div>' : '<p class="muted">尚未登记前置事件。</p>') + '</div>' +
      '</div>';

    const revItems = (ev.revelations || []).map((id) => { const r = d.revelations.find((x) => x.id === id); return r ? '<a class="rel-row" href="#/revelations"><strong>' + esc(r.id) + '</strong><span>' + esc(r.title) + '</span></a>' : ''; }).join('');
    const foreItems = (ev.foreshadows || []).map((id) => { const f = d.foreshadows.find((x) => x.id === id); return f ? '<a class="rel-row" href="#/foreshadows"><strong>' + esc(f.id) + '</strong><span>' + esc(f.title) + '</span></a>' : ''; }).join('');
    const childrenHtml = children.length ? '<section class="card section-card"><h3 class="sec-title">' + ic('layers', 17) + ' 下属场景 / 细节（' + children.length + '）</h3><div class="chip-row">' + children.map((c) => '<a class="ref-chip ref-event" href="#/event/' + encodeURIComponent(c.id) + '"><span class="ref-code">' + esc(c.code) + '</span> ' + esc(c.title) + '</a>').join('') + '</div></section>' : '';

    const html =
      '<div class="detail-nav"><a class="crumb" href="#/events">' + ic('arrowLeft', 15) + ' 返回情节点库</a>' +
        '<div class="pager">' + (prev ? '<a class="btn btn-ghost btn-sm" href="#/event/' + encodeURIComponent(prev.id) + '">' + ic('arrowLeft', 14) + ' ' + esc(prev.code) + '</a>' : '') + (next ? '<a class="btn btn-ghost btn-sm" href="#/event/' + encodeURIComponent(next.id) + '">' + esc(next.code) + ' ' + ic('chevronRight', 14) + '</a>' : '') + '</div>' +
      '</div>' +
      '<section class="detail-hero card' + (UI.isOffscreen(ev) ? ' is-offscreen' : '') + '" style="--accent:' + esc(ph.color) + '">' +
        '<div class="detail-kicker"><span class="ref-code">' + esc(ev.code) + '</span><span class="phase-badge">' + esc((vol ? vol.title + ' / ' : '') + (story ? story.title + ' / ' : '') + (ph.full || ph.name)) + '</span><span class="muted">' + esc(ev.nodeLevel === 'scene' ? '场景 / 细节' : '情节点') + ' · 序号 ' + esc(ev.order) + '</span></div>' +
        '<div class="detail-title-row"><h2>' + esc(ev.title) + '</h2><div class="detail-badges">' + UI.eventStatus(ev.status) + (ev.statusNote ? '<span class="status-note">' + esc(ev.statusNote) + '</span>' : '') + '</div></div>' +
        (badges ? '<div class="wb-chip-row">' + badges + '</div>' : '') +
        '<div class="detail-meta">' +
          '<div><span>章节</span><strong>' + esc(ev.chapter || (ev.chapterNo ? '第' + ev.chapterNo + '章' : '章节未定')) + '</strong></div>' +
          '<div><span>故事时间</span><strong>' + esc(timeLabel || '未定') + '</strong></div>' +
          '<div><span>地点</span><strong>' + esc(ev.location || '未定') + '</strong></div>' +
          '<div><span>故事线</span><strong>' + ((ev.threads || []).length ? UI.threadChips(d, ev.threads) : '未归入') + '</strong></div>' +
        '</div>' +
        ((parent || children.length) ? '<div class="wb-hierarchy-line">' + (parent ? '上级：<a href="#/event/' + esc(parent.id) + '">' + esc(parent.code) + ' · ' + esc(parent.title) + '</a>' : '') + (children.length ? (parent ? ' · ' : '') + '下属 ' + children.length + ' 个场景 / 细节' : '') + '</div>' : '') +
        '<div class="detail-actions"><button class="btn btn-primary btn-sm" id="ev-edit" type="button">' + ic('edit', 15) + ' 编辑情节点</button><button class="btn btn-ghost btn-sm btn-danger-text" id="ev-del" type="button">' + ic('trash', 15) + ' 删除</button></div>' +
      '</section>' +

      '<section class="card section-card"><div class="prose summary-prose">' + esc(ev.summary || '尚未填写情节点摘要。') + '</div></section>' +

      '<div class="grid-2">' +
        '<section class="card section-card"><h3 class="sec-title">' + ic('layers', 17) + ' 结构角色与功能</h3>' +
          '<div class="kb-grid">' +
            '<div class="kb-item"><span>结构角色</span><strong>' + esc(roleLabel) + '</strong></div>' +
            '<div class="kb-item"><span>主功能</span><strong>' + esc(ev.primaryFunction && UI.PLOT_FUNCTIONS[ev.primaryFunction] ? UI.PLOT_FUNCTIONS[ev.primaryFunction] : '未指定') + '</strong></div>' +
            '<div class="kb-item"><span>次功能</span><strong>' + esc(funcLabels.filter((f) => !f.primary).map((f) => f.label).join('、') || '—') + '</strong></div>' +
            '<div class="kb-item"><span>叙事呈现</span><strong>' + esc(UI.NARRATIVE_MODES[UI.narrativeModeOf(ev)] || '明写') + (ev.appearedInText ? ' · 正文已出现' : ' · 正文未出现') + '</strong></div>' +
            '<div class="kb-item"><span>视角人物</span><strong>' + (pov ? '<a href="#/characters/' + esc(pov.id) + '">' + esc(pov.name) + '</a>' : '—') + '</strong></div>' +
          '</div>' +
        '</section>' +
        '<section class="card section-card"><h3 class="sec-title">' + ic('clock', 17) + ' 故事时间与呈现</h3><div class="detail-meta detail-meta-compact">' + timeDetail + '</div>' + (ev.time ? '<p class="muted">旧时间备注：' + esc(ev.time) + '</p>' : '') + '</section>' +
      '</div>' +

      '<div class="grid-2">' +
        '<section class="card section-card"><h3 class="sec-title">' + ic('target', 17) + ' 谁因何推动</h3><div class="drive-list">' + purposesHtml + '</div></section>' +
        '<section class="card section-card"><h3 class="sec-title">' + ic('users', 17) + ' 情节点参与者</h3><div class="drive-list">' + participantsHtml + '</div></section>' +
      '</div>' +

      '<section class="card section-card"><h3 class="sec-title">' + ic('eyeOff', 17) + ' 暗中观察者</h3>' + observerHtml + '</section>' +

      '<div class="grid-2">' +
        '<section class="card section-card"><h3 class="sec-title">' + ic('impact', 17) + ' 变化记录</h3><div class="drive-list">' + effectsHtml + '</div></section>' +
        '<section class="card section-card"><h3 class="sec-title">' + ic('next', 17) + ' 后果与后续</h3><div class="conseq-list">' + consequencesHtml + '</div></section>' +
      '</div>' +

      childrenHtml +
      '<section class="card section-card"><h3 class="sec-title">' + ic('link', 17) + ' 因果链接</h3>' + linksHtml + '</section>' +

      '<section class="card section-card"><h3 class="sec-title">' + ic('layers', 17) + ' 信息分层</h3>' +
        '<div class="grid-2 layer-pair">' +
          UI.layerBox({ kind: 'truth', label: '作者真相（仅作者可见）', text: ev.authorTruth || '尚未填写作者真相。' }) +
          UI.layerBox({ kind: 'reader', label: '读者视角' + (ev.readerChapter ? ' · 第 ' + ev.readerChapter + ' 章' : ''), text: ev.readerSummary || '尚未写定读者目前看到的内容。' }) +
        '</div>' +
        '<div class="gap-box"><div class="gap-label">' + ic('info', 14) + ' 信息差 / 待定边界</div><p>' + esc(ev.gapNote || '现有资料未登记信息差或待定边界。') + '</p></div>' +
        ((revItems || foreItems) ? '<div class="rel-grid">' + (revItems ? '<div><h4 class="sub-h">关联信息揭露</h4><div class="rel-list">' + revItems + '</div></div>' : '') + (foreItems ? '<div><h4 class="sub-h">关联伏笔</h4><div class="rel-list">' + foreItems + '</div></div>' : '') + '</div>' : '') +
        ((ev.sources || []).length ? '<div class="sources-row"><span class="muted">资料来源：</span>' + ev.sources.map((s) => '<span class="tag">' + esc(s) + '</span>').join('') + '</div>' : '') +
      '</section>';

    return {
      title: ev.code + ' · ' + ev.title, subtitle: (vol ? vol.title + ' · ' : '') + (story ? story.title + ' · ' : '') + (ph.full || ph.name) + ' · ' + (ev.chapter || '章节未定'),
      html: html,
      mount: function (rootEl) {
        const edit = rootEl.querySelector('#ev-edit');
        if (edit) edit.addEventListener('click', () => WB.openEventEditor(ev));
        const del = rootEl.querySelector('#ev-del');
        if (del) del.addEventListener('click', async () => {
          const ok = await UI.confirm({ title: '删除情节点', message: '确定删除「' + ev.title + '」？', detail: '删除后，指向它的链接、故事线成员关系等引用也会一并清理。此操作只影响本地数据，推送后才会同步到 GitHub。', confirmText: '删除情节点', danger: true });
          if (!ok) return;
          location.hash = '#/events';
          WB.Store.deleteEvent(ev.id);
          UI.toast('情节点已删除', 'info');
        });
      }
    };
  };

  // ============================================================
  // Story time axis
  // ============================================================
  const TimelineBits = {
    timeScaleOf: function (ev) { return UI.storyTimeOf(ev).precision || 'large'; },
    card: function (data, ev, opts) {
      const o = opts || {};
      const ph = phaseOf(data, ev.phase);
      const badges = UI.eventBadges(ev);
      const timeLabel = UI.eventTimeLabel(ev);
      const offscreen = UI.isOffscreen(ev);
      const threadChips = UI.threadChips(data, ev.threads);
      return '<article class="tl-event-card' + (offscreen ? ' is-offscreen' : '') + '" style="--line-color:' + esc(ph.color || '#9b8a69') + '">' +
        '<a class="tl-event-main" href="#/event/' + esc(ev.id) + '">' +
          '<div class="tl-event-top"><span class="mono">' + esc(ev.code || ev.id) + '</span><span class="wb-status wb-status-' + esc(ev.status || 'draft') + '">' + esc(statusOfEvent(ev).label) + '</span></div>' +
          '<h4>' + esc(ev.title) + '</h4>' +
          '<div class="tl-event-meta">' +
            (o.hideTime ? '' : (timeLabel ? '<span>' + ic('clock', 12) + ' ' + esc(timeLabel) + '</span>' : '')) +
            (ev.chapter ? '<span>' + ic('book', 12) + ' ' + esc(ev.chapter) + '</span>' : '') +
            (ev.location ? '<span>' + ic('pin', 12) + ' ' + esc(U.truncate(ev.location, 18)) + '</span>' : '') +
          '</div>' +
          (badges ? '<div class="wb-chip-row">' + badges + '</div>' : '') +
          (ev.summary ? '<p>' + esc(U.truncate(ev.summary, o.compact ? 72 : 110)) + '</p>' : '') +
        '</a>' +
        (threadChips ? '<div class="wb-plot-lines">' + threadChips + '</div>' : '') +
      '</article>';
    },
    build: function (data, events, opts) {
      const o = opts || {};
      const scale = o.scale || 'all';
      const compact = !!o.compact;
      const includeExcluded = !!o.includeExcluded;
      const list = (events || []).filter((ev) => includeExcluded || ev.includeInTimeline !== false)
        .filter((ev) => scale === 'all' || UI.storyTimeOf(ev).precision === scale);
      if (!list.length) {
        return '<div class="wb-empty-inline"><strong>当前时间轴下没有情节点。</strong><span>时间轴只展示已纳入汇总的情节点；可在情节点编辑器里设置时间精度、历法标签与日序。</span></div>';
      }
      const groups = new Map();
      list.forEach((ev) => {
        const st = UI.storyTimeOf(ev);
        const day = st.startDay;
        let key, sort, title, sub = '';
        if (scale === 'large' && st.precision === 'large') {
          const label = st.startLabel || ev.time || '';
          if (label) { key = 'label:' + label; sort = day == null ? 900000 : day; title = label; }
          else if (day != null) { key = 'day:' + day; sort = day; title = '第' + day + '日'; }
          else { key = 'untimed'; sort = 1e12; title = '时间未定'; }
        } else if (day != null) {
          key = 'day:' + day; sort = day;
          title = st.startLabel || ('第' + day + '日');
          if (st.endDay != null && st.endDay !== day) { title += ' → 第' + st.endDay + '日'; sub = '区间事件'; }
          else if (st.startLabel && st.startLabel !== title) sub = '第' + day + '日';
        } else if (st.startLabel) {
          key = 'label:' + st.startLabel; sort = 900000; title = st.startLabel; sub = '未设日序';
        } else {
          key = 'untimed'; sort = 1e12; title = '时间未定';
        }
        if (!groups.has(key)) groups.set(key, { key: key, sort: sort, title: title, sub: sub, items: [] });
        groups.get(key).items.push(ev);
      });
      const ordered = Array.from(groups.values()).sort((a, b) => a.sort - b.sort || a.title.localeCompare(b.title, 'zh'));
      return ordered.map((g) => {
        const items = g.items.slice().sort(UI.compareTime);
        const threadIds = new Set();
        items.forEach((ev) => (ev.threads || []).forEach((tid) => threadIds.add(tid)));
        let body;
        if (compact || scale === 'large') {
          body = '<div class="tl-event-grid">' + items.map((ev) => TimelineBits.card(data, ev, { compact: compact })).join('') + '</div>';
        } else {
          const lanes = [];
          (data.threads || []).forEach((t) => {
            const laneItems = items.filter((ev) => (ev.threads || []).includes(t.id));
            if (laneItems.length) lanes.push({ thread: t, items: laneItems });
          });
          const unassigned = items.filter((ev) => !(ev.threads || []).some((tid) => (data.threads || []).some((t) => t.id === tid)));
          if (unassigned.length) lanes.push({ thread: null, items: unassigned });
          body = '<div class="tl-day-lanes' + (lanes.length > 1 ? ' is-multi' : '') + '">' + lanes.map((lane) =>
            '<section class="tl-lane"' + (lane.thread ? ' style="--line-color:' + esc(lane.thread.color || '#9b8a69') + '"' : '') + '>' +
              '<header class="tl-lane-head">' + (lane.thread ? '<span class="wb-lane-dot"></span><strong>' + esc(lane.thread.name) + '</strong>' : '<strong>未归入故事线</strong>') + '<span class="muted">' + lane.items.length + '</span></header>' +
              '<div class="tl-lane-cards">' + lane.items.map((ev) => TimelineBits.card(data, ev, { compact: compact })).join('') + '</div>' +
            '</section>'
          ).join('') + '</div>';
        }
        const count = items.length;
        return '<section class="tl-day-group" data-day-group="' + esc(g.key) + '">' +
          '<header class="tl-day-head"><div><span class="tl-day-mark">' + (g.key === 'untimed' ? '未定' : '时间') + '</span><h3>' + esc(g.title) + '</h3>' + (g.sub ? '<small>' + esc(g.sub) + '</small>' : '') + '</div>' +
            '<span class="tl-day-count">' + count + ' 个情节点' + (threadIds.size ? ' · ' + threadIds.size + ' 条故事线' : '') + '</span></header>' +
          body +
        '</section>';
      }).join('');
    }
  };
  WB.TimelineBits = TimelineBits;

  Views.timeline = function (ctx) {
    const d = ctx.data;
    const ui = ctx.ui.timeline || (ctx.ui.timeline = { thread: '', scale: 'large', mode: 'all', showExcluded: false });
    if (!ui.scale) ui.scale = 'large';
    if (!ui.mode) ui.mode = 'all';
    const active = ui.thread || '';
    const mode = ui.mode;
    const scale = ui.scale;
    const allByThread = (d.events || []).filter((e) => !active || (e.threads || []).includes(active));
    const visible = allByThread.filter((e) => mode === 'all' || (mode === 'onscreen' ? !UI.isOffscreen(e) : UI.isOffscreen(e)));
    const countFor = (sc) => visible.filter((e) => (ui.showExcluded || e.includeInTimeline !== false) && (sc === 'all' || UI.storyTimeOf(e).precision === sc)).length;
    const scaleDefs = [
      ['large', '大轴 · 年/月'],
      ['medium', '中轴 · 日/时段'],
      ['small', '小轴 · 时分'],
      ['all', '全部精度']
    ];
    const scaleTabs = '<div class="wb-view-switch tl-scale-switch" role="group" aria-label="时间轴精度">' + scaleDefs.map(([key, label]) =>
      '<button class="wb-view-switch-btn' + (scale === key ? ' is-active' : '') + '" type="button" data-tl-scale="' + key + '" aria-pressed="' + (scale === key ? 'true' : 'false') + '">' + esc(label) + ' <span class="tl-scale-count">' + countFor(key) + '</span></button>'
    ).join('') + '</div>';
    const pills = '<button type="button" class="pill-btn' + (!active ? ' is-active' : '') + '" data-tl-thread="">全部故事线</button>' +
      d.threads.map((t) => '<button type="button" class="pill-btn' + (active === t.id ? ' is-active' : '') + '" data-tl-thread="' + esc(t.id) + '" style="--chip-color:' + esc(t.color) + '"><span class="dot"></span>' + esc(t.name) + '</button>').join('');
    const modeOpts = '<option value="all"' + (mode === 'all' ? ' selected' : '') + '>全部呈现</option><option value="onscreen"' + (mode === 'onscreen' ? ' selected' : '') + '>仅明写</option><option value="offscreen"' + (mode === 'offscreen' ? ' selected' : '') + '>仅幕后 / 其他</option>';
    const hiddenCount = allByThread.filter((e) => e.includeInTimeline === false).length;
    const body = TimelineBits.build(d, visible, { scale: scale, includeExcluded: !!ui.showExcluded });
    const chapterNote = '故事时间轴只展示已纳入汇总的情节点；未填写时间、或关闭“纳入时间轴汇总”的节点仍保留在故事线与事件库中。同一天多条线并行时，中轴 / 小轴按故事线分泳道展示，同时发生不等于因果。';

    const html =
      '<div class="toolbar card tl-toolbar">' +
        '<div class="tl-toolbar-row">' + scaleTabs + '<div class="tl-toolbar-right"><label class="tl-mode-select">呈现<select id="tl-mode">' + modeOpts + '</select></label>' +
          '<label class="check-inline tl-excluded-toggle"><input id="tl-show-excluded" type="checkbox"' + (ui.showExcluded ? ' checked' : '') + '><span>显示未纳入时间轴的节点' + (hiddenCount ? '（' + hiddenCount + '）' : '') + '</span></label></div></div>' +
        '<div class="pill-row">' + pills + '<span class="muted">共 ' + countFor(scale) + ' 个情节点</span></div>' +
      '</div>' +
      '<p class="wb-axis-note">' + esc(chapterNote) + '</p>' +
      body;

    return {
      title: '时间线', subtitle: '按故事时间轴展示：大轴（年/月）、中轴（日/时段）、小轴（时分）与并行泳道',
      html: html,
      mount: function (rootEl) {
        rootEl.querySelectorAll('[data-tl-scale]').forEach((btn) => btn.addEventListener('click', () => { ui.scale = btn.dataset.tlScale; ctx.render(); }));
        rootEl.querySelectorAll('[data-tl-thread]').forEach((btn) => btn.addEventListener('click', () => { ui.thread = btn.dataset.tlThread; ctx.render(); }));
        const modeEl = rootEl.querySelector('#tl-mode');
        if (modeEl) modeEl.addEventListener('change', (e) => { ui.mode = e.target.value; ctx.render(); });
        const excl = rootEl.querySelector('#tl-show-excluded');
        if (excl) excl.addEventListener('change', (e) => { ui.showExcluded = e.target.checked; ctx.render(); });
      }
    };
  };

  // shared exports
  WB.ViewBits = { phaseOf, charOf, eventOf, threadOf, actorHtml, incomingLinks, outgoingLinks, allEdges, statusOfEvent, eventCardHtml };

  Views.notFound = function (ctx, title, message) {
    return {
      title: title || '页面不存在', subtitle: '',
      html: '<div class="card">' + UI.empty(message || '找不到这个页面。', 'compass', '<a class="btn btn-primary btn-sm" href="#/overview">返回总览</a>') + '</div>',
      mount: function () {}
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
