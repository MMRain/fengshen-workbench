(function (root) {
  'use strict';
  const WB = root.WB = root.WB || {};
  const UI = WB.UI, U = WB.U, Store = WB.Store, esc = U.esc, ic = UI.ic;

  if (!WB.isGitHubConflict) {
    WB.isGitHubConflict = function (err) {
      return Boolean(err && (err.code === 'remote_changed' || err.code === 'conflict' || err.status === 409));
    };
  }

  // ============================================================
  // Navigation
  // ============================================================
  // 主导航按作者工作的对象领域组织；因果、时间、参与者等是领域内的观察视图。
  const NAV = [
    { label: '创作关系', items: [
      { route: 'overview', hash: '#/overview', icon: 'overview', label: '总览' },
      { route: 'story', hash: '#/story', icon: 'graph', label: '故事', count: (d) => (d.threads || []).length },
      { route: 'people', hash: '#/people', icon: 'characters', label: '人物', count: (d) => (d.characters || []).length },
      { route: 'worldmap', hash: '#/worldmap', icon: 'world', label: '世界', count: (d) => (d.world || []).length },
      { route: 'clues', hash: '#/clues', icon: 'spark', label: '线索', count: (d) => (d.foreshadows || []).length + (d.hooks || []).length }
    ] },
    { label: '设置', items: [
      { route: 'data', hash: '#/data', icon: 'data', label: '数据与同步' }
    ] }
  ];
  const MOBILE_NAV = NAV[0].items;

  const App = WB.App = {
    ui: {},
    currentRoute: null,
    currentView: null,
    started: false
  };

  let lastRouteKey = '';

  // ============================================================
  // Routing
  // ============================================================
  function parseHash() {
    let raw = String(location.hash || '').replace(/^#\/?/, '');
    const qi = raw.indexOf('?');
    let queryRaw = '';
    if (qi >= 0) { queryRaw = raw.slice(qi + 1); raw = raw.slice(0, qi); }
    const query = {};
    if (queryRaw) {
      queryRaw.split('&').forEach((pair) => {
        if (!pair) return;
        const i = pair.indexOf('=');
        let k = i >= 0 ? pair.slice(0, i) : pair;
        let v = i >= 0 ? pair.slice(i + 1) : '';
        try { k = decodeURIComponent(k.replace(/\+/g, ' ')); v = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (e) {}
        if (k) query[k] = v;
      });
    }
    const segs = raw.split('/').filter(Boolean).map((s) => { try { return decodeURIComponent(s); } catch (e) { return s; } });
    let name = segs[0] || 'overview';
    let id = null;
    let from = '';
    if (name === 'index.html' || name === '') name = 'overview';
    if (name === 'event') {
      if (segs[1]) { id = segs[1]; } else { name = 'events'; }
    } else if (name === 'characters' && segs[1]) {
      name = 'character'; id = segs[1];
    } else if ((name === 'world' || name === 'settings') && segs[1]) {
      from = name; name = 'world'; id = segs[1];
    }
    const fullRaw = raw + (queryRaw ? '?' + queryRaw : '');
    if (!WB.Views[name]) {
      return { name: 'unknown', rawName: segs[0] || '', id: null, query: query, rawPath: fullRaw };
    }
    if (from) return { name: name, id: id, query: query, rawPath: fullRaw + '@' + from, from: from };
    return { name: name, id: id, query: query, rawPath: fullRaw };
  }

  function routeKeyOf(route) {
    return route.name + '|' + (route.id || '') + '|' + (route.from || '') + '|' + route.rawPath;
  }

  function navActiveKey(route, data) {
    if (!route || route.name === 'unknown') return '';
    if (['story', 'threads', 'events', 'event', 'graph', 'timeline', 'chapters', 'purposes', 'participants', 'observers', 'effects', 'consequences'].includes(route.name)) return 'story';
    if (['people', 'characters', 'character'].includes(route.name)) return 'people';
    if (['worldmap', 'world', 'settings', 'worldrelations'].includes(route.name)) return 'worldmap';
    if (['clues', 'foreshadows', 'revelations', 'questions', 'continuity'].includes(route.name)) return 'clues';
    return route.name;
  }

  // ============================================================
  // Theme
  // ============================================================
  function currentTheme() {
    return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  }
  function applyTheme(theme) {
    const t = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem((WB.STORE_KEYS && WB.STORE_KEYS.theme) || 'fs_wb_theme', t); } catch (e) {}
    updateThemeButton();
  }
  function updateThemeButton() {
    const btn = document.getElementById('theme-btn');
    if (!btn) return;
    const dark = currentTheme() === 'dark';
    btn.innerHTML = ic(dark ? 'sun' : 'moon', 18);
    btn.setAttribute('aria-label', dark ? '切换到浅色主题' : '切换到深色主题');
    btn.title = dark ? '切换到浅色主题' : '切换到深色主题';
  }

  // ============================================================
  // Sidebar / mobile drawer
  // ============================================================
  function renderNav() {
    const nav = document.getElementById('nav');
    if (!nav) return;
    nav.innerHTML = NAV.map((group) =>
      '<div class="nav-group"><div class="nav-label">' + esc(group.label) + '</div>' +
      group.items.map((item) =>
        '<a class="nav-item" href="' + item.hash + '" data-nav="' + item.route + '">' +
          ic(item.icon, 17) +
          '<span class="nav-text">' + esc(item.label) + '</span>' +
          (item.count ? '<span class="nav-badge' + (item.alert ? ' is-alert' : '') + '" data-count="' + item.route + '"></span>' : '') +
        '</a>'
      ).join('') + '</div>'
    ).join('');
  }

  function renderMobileNav() {
    const nav = document.getElementById('mobile-nav');
    if (!nav) return;
    nav.innerHTML = MOBILE_NAV.map((item) =>
      '<a class="mobile-nav-item" href="' + item.hash + '" data-mobile-nav="' + item.route + '">' +
        ic(item.icon, 19) + '<span>' + esc(item.label) + '</span>' +
      '</a>'
    ).join('');
  }

  function openNav() {
    const sb = document.getElementById('sidebar'), bd = document.getElementById('nav-backdrop'), mb = document.getElementById('menu-btn');
    if (!sb) return;
    sb.classList.add('is-open');
    if (bd) bd.classList.add('is-open');
    document.body.classList.add('nav-open');
    if (mb) mb.setAttribute('aria-expanded', 'true');
  }
  function closeNav() {
    const sb = document.getElementById('sidebar'), bd = document.getElementById('nav-backdrop'), mb = document.getElementById('menu-btn');
    if (sb) sb.classList.remove('is-open');
    if (bd) bd.classList.remove('is-open');
    document.body.classList.remove('nav-open');
    if (mb) mb.setAttribute('aria-expanded', 'false');
  }

  // ============================================================
  // Chrome (topbar / sidebar status)
  // ============================================================
  function updateChrome() {
    const data = Store.data;
    // nav active + counts
    const activeKey = navActiveKey(App.currentRoute || parseHash(), data);
    document.querySelectorAll('#nav .nav-item').forEach((el) => {
      const on = el.getAttribute('data-nav') === activeKey;
      el.classList.toggle('is-active', on);
      if (on) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current');
    });
    document.querySelectorAll('#mobile-nav .mobile-nav-item').forEach((el) => {
      const on = el.getAttribute('data-mobile-nav') === activeKey;
      el.classList.toggle('is-active', on);
      if (on) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current');
    });
    NAV.forEach((g) => g.items.forEach((item) => {
      if (!item.count) return;
      const el = document.querySelector('[data-count="' + item.route + '"]');
      if (!el) return;
      const n = data ? item.count(data) : 0;
      el.textContent = n ? String(n) : '';
    }));
    // sync pills
    const status = Store.syncStatus();
    const pill = document.getElementById('sync-pill');
    if (pill) {
      pill.className = 'sync-pill tone-' + status.tone;
      pill.title = status.hint || status.label;
      pill.setAttribute('aria-label', '数据与同步：' + status.label + (status.hint ? '。' + status.hint : ''));
      pill.innerHTML = '<i class="dot"></i>' + ic('cloud', 14, 'sync-icon') + '<span>' + esc(status.label) + '</span>';
    }
    const sideSync = document.getElementById('side-sync');
    if (sideSync) {
      sideSync.className = 'sidebar-sync tone-' + status.tone;
      sideSync.title = status.hint || status.label;
      sideSync.innerHTML = '<i class="dot"></i><span>' + esc(status.label) + '</span>' + ic('chevronRight', 13, 'side-sync-arrow');
    }
    updateThemeButton();
  }

  function setTopbar(view) {
    const t = document.getElementById('top-title'), s = document.getElementById('top-sub');
    if (t) { t.textContent = view.title || ''; t.title = view.title || ''; }
    if (s) { s.textContent = view.subtitle || ''; s.title = view.subtitle || ''; }
    const storyTitle = Store.data && Store.data.meta && Store.data.meta.title ? Store.data.meta.title : '叙事关系';
    document.title = (view.title ? view.title + ' · ' : '') + storyTitle + ' · 创作工作台';
  }

  // ============================================================
  // Focus / scroll helpers for soft re-renders
  // ============================================================
  function captureFocus() {
    const viewEl = document.getElementById('view');
    const ae = document.activeElement;
    if (!viewEl || !ae || !viewEl.contains(ae) || !ae.id) return null;
    const info = { id: ae.id, start: null, end: null, tag: ae.tagName };
    try {
      if (typeof ae.selectionStart === 'number') { info.start = ae.selectionStart; info.end = ae.selectionEnd; }
    } catch (e) {}
    return info;
  }
  function restoreFocus(info) {
    if (!info) return;
    const el = document.getElementById(info.id);
    if (!el) return;
    try {
      el.focus({ preventScroll: true });
      if (info.start != null && typeof el.setSelectionRange === 'function') {
        const len = el.value != null ? String(el.value).length : 0;
        el.setSelectionRange(Math.min(info.start, len), Math.min(info.end == null ? info.start : info.end, len));
      }
    } catch (e) {}
  }

  // ============================================================
  // No-data landing view
  // ============================================================
  function noDataLanding() {
    const html =
      '<section class="hero card">' +
        '<div class="hero-mark">叙</div>' +
        '<div class="hero-main">' +
          '<div class="eyebrow">本地优先 · 公开页面不包含作品数据</div>' +
          '<h2>从作品关系开始搭建</h2>' +
          '<p class="hero-status">工作台不要求先写完一份大纲。你可以从空白作品开始，逐步建立故事线、人物、世界对象与线索，再把它们连接起来；也可以载入已有的私有作品数据。</p>' +
        '</div>' +
        '<div class="hero-actions">' +
          '<button class="btn btn-primary" id="create-blank-project" type="button">' + ic('plus', 16) + ' 创建空白作品</button>' +
          '<a class="btn btn-secondary" href="#/data">' + ic('cloud', 16) + ' 连接或导入作品</a>' +
        '</div>' +
      '</section>' +
      '<div class="grid-2">' +
        '<section class="card section-card">' +
          UI.sectionHead('公开页面 · 私有数据', '页面代码与作者数据彻底分离') +
          '<ol class="step-list">' +
            '<li><strong>公开页面仓库</strong>只保存 <code>index.html</code>、<code>css/</code>、<code>js/</code>，通过 GitHub Pages 托管。</li>' +
            '<li><strong>私有数据仓库</strong>保存 <code>data/story.json</code>，只有你和授权 Token 能读写。</li>' +
            '<li>在「数据与同步」填写数据仓库与 fine-grained PAT，数据只保存在当前浏览器与私有仓库。</li>' +
          '</ol>' +
        '</section>' +
        '<section class="card section-card">' +
          UI.sectionHead('从哪里开始', '对象可以先独立创建，再逐步建立关系') +
          '<ol class="step-list">' +
            '<li>先创建一条故事线、一个人物或一个世界对象。</li>' +
            '<li>在各对象视图中继续添加关系、时间变化、线索与信息差。</li>' +
            '<li>已有作品可从「数据与同步」拉取私有数据或导入 JSON 备份。</li>' +
          '</ol>' +
        '</section>' +
      '</div>' +
      '<div class="card note-card"><div class="note-row">' + ic('shield', 18) + '<div><strong>安全提醒：</strong>Token 保存在当前浏览器的 LocalStorage，不会上传到页面仓库。公共电脑使用后请在「数据与同步」中清除 Token。</div></div></div>';
    return {
      title: '开始一个作品',
      subtitle: '从空白关系网开始，或载入已有作品',
      html: html,
      mount: function (rootEl) {
        const button = rootEl.querySelector('#create-blank-project');
        if (!button) return;
        button.addEventListener('click', () => {
          UI.modal({
            title: '创建空白作品',
            subtitle: '只在当前浏览器建立空白数据；之后可从「数据与同步」导出或推送到私有仓库。',
            size: 'sm',
            body: '<div class="fld"><label for="blank-project-title">作品名称</label><input id="blank-project-title" type="text" maxlength="120" placeholder="例如：未命名作品" autocomplete="off"></div>',
            footer: '<button type="button" class="btn btn-ghost" data-modal-close>取消</button><button type="button" class="btn btn-primary" id="blank-project-create">创建作品</button>',
            onMount: function (modalEl) {
              const input = modalEl.querySelector('#blank-project-title');
              const submit = modalEl.querySelector('#blank-project-create');
              if (input) setTimeout(() => input.focus(), 0);
              if (submit) submit.addEventListener('click', () => {
                try {
                  Store.createBlankProject(input ? input.value : '');
                  UI.closeModal();
                  location.hash = '#/overview';
                  UI.toast('空白作品已创建，可从任一对象开始');
                } catch (err) {
                  UI.toast(err.message || '创建失败', 'err');
                }
              });
            }
          });
        });
      }
    };
  }

  // ============================================================
  // Render
  // ============================================================
  function renderCurrent() {
    let viewEl = document.getElementById('view');
    if (!viewEl) return;
    const route = parseHash();
    const key = routeKeyOf(route);
    const isRouteChange = key !== lastRouteKey;
    const prevRoute = App.currentRoute;
    const prevView = App.currentView;

    let focusInfo = null;
    let scrollY = 0;
    if (!isRouteChange) {
      focusInfo = captureFocus();
      scrollY = window.scrollY || window.pageYOffset || 0;
    }

    // Query params → UI state on navigation only
    if (isRouteChange && route.name === 'events') {
      const q = route.query || {};
      const keys = ['phase', 'thread', 'status', 'role', 'func', 'mode', 'precision', 'q'];
      if (keys.some((k) => k in q)) {
        const next = { collapsedPhases: (App.ui.events && App.ui.events.collapsedPhases) || {} };
        keys.forEach((k) => { next[k] = q[k] || ''; });
        App.ui.events = next;
      } else {
        App.ui.events = { phase: '', thread: '', status: '', role: '', func: '', mode: '', precision: '', q: '', collapsedPhases: (App.ui.events && App.ui.events.collapsedPhases) || {} };
      }
    }

    const ctx = {
      data: Store.data,
      route: route,
      ui: App.ui,
      focus: isRouteChange && route.query && route.query.focus ? String(route.query.focus) : '',
      navigate: function (hash) {
        if (location.hash === hash) renderCurrent();
        else location.hash = hash;
      },
      render: function () { renderCurrent(); }
    };

    let view;
    try {
      if (route.name === 'unknown') {
        view = WB.Views.notFound(ctx, '找不到这个页面', '链接可能有误，或该页面已不存在。');
      } else if (!Store.data && route.name !== 'data') {
        view = noDataLanding();
      } else {
        view = WB.Views[route.name](ctx);
      }
      if (!view || typeof view.html !== 'string') throw new Error('视图没有返回有效内容');
    } catch (err) {
      console.error('[render error]', err);
      view = {
        title: '页面出错了', subtitle: '渲染时遇到问题',
        html: '<div class="card">' + UI.empty('页面渲染出错：' + (err && err.message ? err.message : String(err)), 'warning', '<button class="btn btn-secondary btn-sm" type="button" id="err-reload">重新加载</button>') + '</div>',
        mount: function (el) { const b = el.querySelector('#err-reload'); if (b) b.addEventListener('click', () => location.reload()); }
      };
    }

    lastRouteKey = key;
    App.currentRoute = route;
    App.currentView = view;

    // Replace the view container on every render so delegated listeners bound
    // to #view (graphs, lists, matrices…) are discarded with the old DOM.
    const freshView = viewEl.cloneNode(false);
    viewEl.replaceWith(freshView);
    viewEl = freshView;

    viewEl.innerHTML = view.html;
    try {
      if (typeof view.mount === 'function') view.mount(viewEl, ctx);
    } catch (err) {
      console.error('[mount error]', err);
    }

    setTopbar(view);
    updateChrome();

    if (isRouteChange) {
      // only scroll to top if the view name/id actually changed, not for pure filter / focus changes
      const sameBase = prevRoute && prevView && prevRoute.name === route.name && (prevRoute.id || '') === (route.id || '');
      if (!sameBase) {
        window.scrollTo(0, 0);
      }
    } else {
      window.scrollTo(0, scrollY);
      restoreFocus(focusInfo);
    }
    if (route.name === 'unknown' || !isRouteChange) {
      // nothing else
    }
  }

  // ============================================================
  // Global search
  // ============================================================
  function buildSearchIndex(data) {
    const idx = [];
    if (!data) return idx;
    (data.events || []).forEach((e) => idx.push({
      type: '情节点', key: 'event', hash: '#/event/' + encodeURIComponent(e.id),
      title: (e.code ? e.code + ' · ' : '') + e.title,
      sub: [e.chapter, WB.UI.eventTimeLabel(e), e.location].filter(Boolean).join(' · '),
      text: [e.code, e.title, e.summary, e.authorTruth, e.readerSummary, e.gapNote, e.location, e.time, e.chapter, e.observerGap,
        WB.UI.eventTimeLabel(e), WB.UI.STRUCTURE_ROLES[e.structureRole] || '', WB.UI.PLOT_FUNCTIONS[e.primaryFunction] || '',
        (e.secondaryFunctions || []).map((k) => WB.UI.PLOT_FUNCTIONS[k] || '').join(' '),
        WB.UI.NARRATIVE_MODES[WB.UI.narrativeModeOf(e)] || ''].join(' ')
    }));
    (data.volumes || []).forEach((v) => idx.push({
      type: '卷', key: 'volume', hash: '#/story',
      title: v.title, sub: v.status || '',
      text: [v.title, v.summary, v.status].join(' ')
    }));
    (data.stories || []).forEach((s) => idx.push({
      type: '故事', key: 'story', hash: '#/story',
      title: s.title, sub: s.status || '',
      text: [s.title, s.summary, s.status].join(' ')
    }));
    (data.characters || []).forEach((c) => idx.push({
      type: '人物', key: 'char', hash: '#/characters/' + encodeURIComponent(c.id),
      title: c.name, sub: [c.category || '未分类', WB.isCharacterTracked(c) ? '看板追踪中' : '未追踪', c.role, c.faction].filter(Boolean).join(' · '),
      text: [c.name, c.role, c.identity, c.faction, c.tier, c.status, c.summary, c.goal, c.abilities, c.authorTruth, c.readerKnown, c.poolDetail].join(' ')
    }));
    (data.threads || []).forEach((t) => idx.push({
      type: '故事线', key: 'thread', hash: '#/threads',
      title: t.name, sub: [t.typeLabel, t.status].filter(Boolean).join(' · '),
      text: [t.name, t.typeLabel, t.status, t.summary, t.authorNote, t.readerNote].join(' ')
    }));
    (data.world || []).forEach((w) => idx.push({
      type: w.kind === 'setting' ? '设定' : '世界观', key: 'world', hash: '#/world/' + encodeURIComponent(w.id),
      title: w.title, sub: [w.category, w.status].filter(Boolean).join(' · '),
      text: [w.title, w.category, w.status, w.summary, (w.points || []).join(' '), w.authorTruth, w.readerKnown].join(' ')
    }));
    (data.revelations || []).forEach((r) => idx.push({
      type: '揭露', key: 'rev', hash: '#/revelations?focus=' + encodeURIComponent(r.id),
      title: r.id + ' · ' + r.title, sub: r.status || '',
      text: [r.id, r.title, r.truth, r.characterKnowledge, r.plannedReveal, r.actualStatus, r.status, r.source].join(' ')
    }));
    (data.foreshadows || []).forEach((f) => idx.push({
      type: '伏笔', key: 'fore', hash: '#/foreshadows?focus=' + encodeURIComponent(f.id),
      title: f.id + ' · ' + f.title, sub: f.status || '',
      text: [f.id, f.title, f.clue, f.surface, f.truth, f.status, f.source].join(' ')
    }));
    (data.openQuestions || []).forEach((q) => idx.push({
      type: '问题', key: 'q', hash: '#/questions?focus=' + encodeURIComponent(q.id),
      title: q.title, sub: [q.category, (q.priority || '') + '优先', (q.status || 'open') === 'open' ? '待定' : '已处理'].filter(Boolean).join(' · '),
      text: [q.id, q.title, q.detail, q.category, q.source].join(' ')
    }));
    (data.chapters || []).forEach((c) => idx.push({
      type: '章节', key: 'chapter', hash: '#/chapters',
      title: '第' + c.no + '章' + (c.title ? '《' + c.title + '》' : ''), sub: c.status || '',
      text: [c.title, c.summary, c.status, '第' + c.no + '章'].join(' ')
    }));
    return idx;
  }

  function searchIndex(entries, q) {
    const tokens = String(q || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!tokens.length) return [];
    const out = [];
    for (const it of entries) {
      const hay = (it.title + ' ' + it.sub + ' ' + it.text).toLowerCase();
      let ok = true;
      for (const tk of tokens) { if (hay.indexOf(tk) === -1) { ok = false; break; } }
      if (!ok) continue;
      const titleLower = it.title.toLowerCase();
      let score = 0;
      tokens.forEach((tk) => { if (titleLower.indexOf(tk) >= 0) score += 10; if (titleLower.indexOf(tk) === 0) score += 5; });
      out.push({ it: it, score: score });
    }
    out.sort((a, b) => b.score - a.score || a.it.title.localeCompare(b.it.title, 'zh'));
    return out.slice(0, 40).map((x) => x.it);
  }

  function snippetAround(text, q, len) {
    const s = String(text || '').replace(/\s+/g, ' ').trim();
    if (!s) return '';
    const i = s.toLowerCase().indexOf(String(q || '').trim().toLowerCase());
    if (i < 0) return U.truncate(s, len);
    const start = Math.max(0, i - Math.floor(len / 3));
    const cut = s.slice(start, start + len);
    return (start > 0 ? '…' : '') + cut + (start + len < s.length ? '…' : '');
  }

  function openSearch() {
    if (!Store.data) { location.hash = '#/data'; return; }
    const entries = buildSearchIndex(Store.data);
    const suggestions = ['故事线', '人物关系', '世界规则', '情节点', '伏笔', '信息差', '状态变化'];
    const body =
      '<div class="sr-wrap">' +
        '<div class="sr-input-wrap">' + ic('search', 18) + '<input id="sr-input" type="search" autocomplete="off" spellcheck="false" placeholder="输入关键词：设定、角色、故事、真相…" aria-label="搜索关键词"></div>' +
        '<div class="sr-hint-row"><span class="muted">共索引 ' + entries.length + ' 条资料 · ↑↓ 选择 · Enter 打开 · Esc 关闭</span></div>' +
        '<div id="sr-results" class="sr-results"></div>' +
      '</div>';
    UI.modal({
      title: '全局搜索', subtitle: '可搜索情节点、故事线、人物、世界对象、状态变化、关系、钩子、揭露、伏笔与待定问题',
      size: 'lg', body: body,
      onMount: function (rootEl) {
        const input = rootEl.querySelector('#sr-input');
        const resultsEl = rootEl.querySelector('#sr-results');
        let activeIdx = -1;
        let current = [];

        function renderEmpty() {
          activeIdx = -1; current = [];
          resultsEl.innerHTML =
            '<div class="sr-suggest-wrap"><div class="sr-group-label">试试这些关键词</div><div class="sr-suggest-row">' +
            suggestions.map((s) => '<button type="button" class="sr-suggest" data-q="' + esc(s) + '">' + esc(s) + '</button>').join('') +
            '</div></div>' +
            '<div class="sr-empty">' + ic('search', 22) + '<p>输入关键词开始搜索全部设定、角色与故事资料</p></div>';
        }
        function renderResults(q) {
          const list = searchIndex(entries, q);
          current = list; activeIdx = list.length ? 0 : -1;
          if (!list.length) {
            resultsEl.innerHTML = '<div class="sr-empty">' + ic('info', 22) + '<p>没有找到与「' + esc(q) + '」相关的资料。</p></div>';
            return;
          }
          const q1 = String(q || '').trim().split(/\s+/)[0] || '';
          resultsEl.innerHTML = '<div class="sr-group-label">找到 ' + list.length + ' 条结果</div>' + list.map((it, i) =>
            '<a class="sr-item' + (i === 0 ? ' is-active' : '') + '" href="' + it.hash + '" data-idx="' + i + '">' +
              '<span class="sr-type type-' + it.key + '">' + esc(it.type) + '</span>' +
              '<span class="sr-main"><strong>' + U.highlight(it.title, q1) + '</strong>' +
                '<small>' + (it.sub ? esc(it.sub) + ' · ' : '') + U.highlight(snippetAround(it.text, q1, 62), q1) + '</small>' +
              '</span>' +
              ic('chevronRight', 14) +
            '</a>'
          ).join('');
        }
        function setActive(idx) {
          if (!current.length) return;
          activeIdx = (idx + current.length) % current.length;
          resultsEl.querySelectorAll('.sr-item').forEach((el, i) => el.classList.toggle('is-active', i === activeIdx));
          const on = resultsEl.querySelector('.sr-item.is-active');
          if (on && on.scrollIntoView) { try { on.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
        }
        function update() {
          const q = input.value.trim();
          if (!q) renderEmpty(); else renderResults(q);
        }

        renderEmpty();
        setTimeout(() => { try { input.focus(); } catch (e) {} }, 20);
        input.addEventListener('input', update);
        input.addEventListener('keydown', function (e) {
          if (e.key === 'ArrowDown') { e.preventDefault(); if (current.length) setActive(activeIdx + 1); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); if (current.length) setActive(activeIdx - 1); }
          else if (e.key === 'Enter') {
            e.preventDefault();
            const pick = current[activeIdx] || current[0];
            if (pick) { UI.closeModal(); location.hash = pick.hash; }
            else {
              const q = input.value.trim();
              if (q) {
                // fall back to event library search
                UI.closeModal();
                location.hash = '#/events?q=' + encodeURIComponent(q);
              }
            }
          }
        });
        resultsEl.addEventListener('click', function (e) {
          const sug = e.target.closest('[data-q]');
          if (sug) { input.value = sug.getAttribute('data-q'); update(); input.focus(); return; }
          const item = e.target.closest('.sr-item');
          if (item) UI.closeModal();
        });
        resultsEl.addEventListener('mousemove', function (e) {
          const item = e.target.closest('.sr-item');
          if (item && Number(item.dataset.idx) !== activeIdx) setActive(Number(item.dataset.idx));
        });
      }
    });
  }
  UI.openSearch = openSearch;

  // ============================================================
  // Global events
  // ============================================================
  function navigateTo(hash) {
    if (!hash) return;
    if (location.hash === hash) { renderCurrent(); return; }
    location.hash = hash;
  }

  function bindGlobalEvents() {
    window.addEventListener('hashchange', function () {
      closeNav();
      renderCurrent();
    });

    // data-goto click
    document.addEventListener('click', function (e) {
      const go = e.target.closest ? e.target.closest('[data-goto]') : null;
      if (!go) return;
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (typeof e.button === 'number' && e.button !== 0)) return;
      const inter = e.target.closest ? e.target.closest('a,button,input,select,textarea,label,summary') : null;
      if (inter && inter !== go && go.contains(inter)) return;
      const hash = go.getAttribute('data-goto');
      if (!hash) return;
      e.preventDefault();
      navigateTo(hash);
    });

    // data-goto keyboard
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const t = e.target;
      if (!t || !t.matches || !t.matches('[data-goto][tabindex]')) return;
      if (t.tagName === 'A' || t.tagName === 'BUTTON' || t.tagName === 'INPUT') return;
      e.preventDefault();
      navigateTo(t.getAttribute('data-goto'));
    });

    // sidebar nav: close drawer on click (mobile)
    const nav = document.getElementById('nav');
    if (nav) nav.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('a.nav-item')) closeNav();
    });
    const backdrop = document.getElementById('nav-backdrop');
    if (backdrop) backdrop.addEventListener('click', closeNav);
    const menuBtn = document.getElementById('menu-btn');
    if (menuBtn) menuBtn.addEventListener('click', openNav);
    const navClose = document.getElementById('nav-close');
    if (navClose) navClose.addEventListener('click', closeNav);
    const sideSync = document.getElementById('side-sync');
    if (sideSync) sideSync.addEventListener('click', closeNav);
    window.addEventListener('resize', function () { if (window.innerWidth > 900) closeNav(); });

    // topbar actions
    const searchBtn = document.getElementById('search-btn');
    if (searchBtn) searchBtn.addEventListener('click', openSearch);
    const themeBtn = document.getElementById('theme-btn');
    if (themeBtn) themeBtn.addEventListener('click', function () { applyTheme(currentTheme() === 'dark' ? 'light' : 'dark'); });

    // global shortcuts
    document.addEventListener('keydown', function (e) {
      const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
      const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable);
      const modalOpen = document.body.classList.contains('modal-open');
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        if (modalOpen) return;
        e.preventDefault();
        openSearch();
        return;
      }
      if (e.key === '/' && !typing && !modalOpen) {
        e.preventDefault();
        openSearch();
        return;
      }
      if (e.key === 'Escape' && !modalOpen) closeNav();
    });
  }

  // ============================================================
  // Boot
  // ============================================================
  async function backgroundSync() {
    const cfg = Store.config;
    if (!cfg.token) { updateChrome(); return; }
    try {
      const remote = await Store.checkRemote();
      updateChrome();
      if (Store.data && App.currentRoute && App.currentRoute.name === 'data') renderCurrent();
      if (!Store.data && remote.exists) {
        try {
          const res = await Store.pullRemote();
          updateChrome();
          UI.toast('已从私有数据仓库载入：' + res.events + ' 起事件', 'ok');
        } catch (err) {
          UI.toast(err && err.message ? err.message : String(err), 'err');
          updateChrome();
          if (App.currentRoute && App.currentRoute.name === 'data') renderCurrent();
        }
      } else if (!Store.data) {
        if (App.currentRoute && App.currentRoute.name === 'data') renderCurrent();
      }
    } catch (err) {
      updateChrome();
      if (App.currentRoute && App.currentRoute.name === 'data') renderCurrent();
    }
  }

  App.render = renderCurrent;
  App.openSearch = openSearch;
  App.navigate = navigateTo;
  App.updateChrome = updateChrome;
  App.closeNav = closeNav;

  function paintStaticIcons() {
    const mb = document.querySelector('#menu-btn');
    if (mb) mb.innerHTML = ic('menu', 19);
    const nc = document.getElementById('nav-close');
    if (nc) nc.innerHTML = ic('close', 18);
    const st = document.querySelector('#search-btn .st-icon');
    if (st) st.innerHTML = ic('search', 16);
  }

  App.start = function () {
    if (App.started) return;
    App.started = true;
    paintStaticIcons();
    Store.init();
    Store.subscribe(function () {
      renderCurrent();
    });
    renderNav();
    renderMobileNav();
    bindGlobalEvents();
    applyTheme(currentTheme());
    if (!location.hash || location.hash === '#' || location.hash === '#/') {
      // keep URL clean; treat as overview
      try { history.replaceState(null, '', location.pathname + location.search + '#/overview'); } catch (e) {}
    }
    renderCurrent();
    backgroundSync();
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () { App.start(); });
    } else {
      App.start();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
