(function (root) {
  'use strict';
  const WB = root.WB = root.WB || {};
  const UI = WB.UI, U = WB.U, esc = U.esc, ic = UI.ic;
  const Views = WB.Views = WB.Views || {};
  const B = WB.ViewBits;

  function charFilterOptions(data, selected, placeholder, coreOnly) {
    const core = data.characters.filter(WB.isCoreCharacter);
    const rest = coreOnly ? [] : data.characters.filter((c) => !WB.isCoreCharacter(c));
    const opt = (c) => '<option value="' + esc(c.id) + '"' + (c.id === selected ? ' selected' : '') + '>' + esc(c.name) + '</option>';
    let html = '<option value="">' + esc(placeholder) + '</option>';
    if (core.length) html += '<optgroup label="核心人物">' + core.map(opt).join('') + '</optgroup>';
    if (rest.length) html += '<optgroup label="角色池">' + rest.map(opt).join('') + '</optgroup>';
    return html;
  }

  function statusCounts(items, key) {
    const c = { confirmed: 0, directional: 0, pending: 0, suggested: 0 };
    items.forEach((it) => { const s = key ? it[key] : it; if (c[s] != null) c[s] += 1; });
    return c;
  }
  function countsHtml(c) {
    const parts = [];
    if (c.confirmed) parts.push('<span class="count-chip cc-green">已确认 ' + c.confirmed + '</span>');
    if (c.directional) parts.push('<span class="count-chip cc-gold">方向已定 ' + c.directional + '</span>');
    if (c.pending) parts.push('<span class="count-chip cc-red">待定 ' + c.pending + '</span>');
    if (c.suggested) parts.push('<span class="count-chip cc-blue">建议 ' + c.suggested + '</span>');
    return parts.join('');
  }
  function hasAnyFilter(f) { return Boolean(f.q || f.status || f.actor || f.char || f.dim || f.target || f.scope); }

  // ============================================================
  // Purposes & motives
  // ============================================================
  Views.purposes = function (ctx) {
    const d = ctx.data;
    const ui = ctx.ui.purposes || (ctx.ui.purposes = { tab: 'actor', actor: '', status: '', q: '' });
    const tab = ui.tab || 'actor';
    const rows = [];
    const events = d.events.slice().sort((a, b) => (a.order || 0) - (b.order || 0));
    for (const ev of events) {
      for (const p of ev.purposes || []) {
        if (ui.actor) {
          if (ui.actor === '__other') { if (p.actorId) continue; }
          else if (p.actorId !== ui.actor) continue;
        }
        if (ui.status && p.status !== ui.status) continue;
        if (ui.q) {
          const c = p.actorId ? B.charOf(d, p.actorId) : null;
          const hay = [ev.code, ev.title, p.goal, p.actorName, c ? c.name : ''].join(' ');
          if (!U.includesText(hay, ui.q)) continue;
        }
        rows.push({ ev: ev, p: p });
      }
    }
    const counts = statusCounts(rows.map((r) => r.p));

    let content = '';
    if (tab === 'actor') {
      const groups = [];
      const map = {};
      for (const r of rows) {
        const key = r.p.actorId || 'name:' + (r.p.actorName || '未注明行动者');
        if (!map[key]) { map[key] = { key: key, actorId: r.p.actorId || null, actorName: r.p.actorName || '未注明行动者', rows: [] }; groups.push(map[key]); }
        map[key].rows.push(r);
      }
      groups.sort((a, b) => b.rows.length - a.rows.length);
      content = groups.length ? '<div class="group-grid">' + groups.map((g) => {
        const cc = statusCounts(g.rows.map((x) => x.p));
        return '<section class="card group-card">' +
          '<div class="group-card-head"><div class="actor-title">' + (g.actorId ? UI.charChip(d, g.actorId) : '<span class="actor-name">' + esc(g.actorName) + '</span>') + '<span class="muted">' + g.rows.length + ' 项目的</span></div><div class="count-chips">' + countsHtml(cc) + '</div></div>' +
          '<div class="track-list">' + g.rows.map((r) =>
            '<div class="track-row"><a class="track-event" href="#/event/' + encodeURIComponent(r.ev.id) + '"><em class="mono">' + esc(r.ev.code) + '</em> ' + esc(r.ev.title) + '</a><p class="track-text">' + esc(r.p.goal || '—') + '</p><div class="track-status">' + UI.itemStatus(r.p.status) + '</div></div>'
          ).join('') + '</div>' +
        '</section>';
      }).join('') + '</div>' : '<div class="card">' + UI.empty('没有符合条件的目的记录。', 'target') + '</div>';
    } else {
      const byEvent = [];
      for (const ev of events) {
        const list = rows.filter((r) => r.ev.id === ev.id);
        if (list.length) byEvent.push({ ev: ev, list: list });
      }
      content = byEvent.length ? byEvent.map((g) =>
        '<section class="card section-card"><div class="track-ev-head"><a class="track-event" href="#/event/' + encodeURIComponent(g.ev.id) + '"><em class="mono">' + esc(g.ev.code) + '</em> ' + esc(g.ev.title) + '</a>' + UI.eventStatus(g.ev.status) + '</div>' +
          '<div class="track-list">' + g.list.map((r) =>
            '<div class="track-row"><div class="track-actor">' + B.actorHtml(d, r.p) + '</div><p class="track-text">' + esc(r.p.goal || '—') + '</p><div class="track-status">' + UI.itemStatus(r.p.status) + '</div></div>'
          ).join('') + '</div>' +
        '</section>'
      ).join('') : '<div class="card">' + UI.empty('没有符合条件的目的记录。', 'target') + '</div>';
    }

    const actorOpts = '<option value="">全部行动者</option>' + d.characters.filter(WB.isCoreCharacter).map((c) => '<option value="' + esc(c.id) + '"' + (ui.actor === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('') + '<option value="__other"' + (ui.actor === '__other' ? ' selected' : '') + '>其他 / 集体行动者（朝廷等）</option>';
    const statusOpts = '<option value="">全部状态</option>' + Object.keys(UI.ITEM_STATUS).map((k) => '<option value="' + k + '"' + (ui.status === k ? ' selected' : '') + '>' + UI.ITEM_STATUS[k].label + '</option>').join('');

    const html =
      '<div class="toolbar card">' +
        '<div class="tab-row"><button type="button" class="tab-btn' + (tab === 'actor' ? ' is-active' : '') + '" data-pt-tab="actor">按人物</button><button type="button" class="tab-btn' + (tab === 'event' ? ' is-active' : '') + '" data-pt-tab="event">按事件</button></div>' +
        '<div class="search-field">' + ic('search', 16) + '<input id="f-purposes-q" type="search" placeholder="搜索目的、人物、事件…" value="' + esc(ui.q || '') + '"></div>' +
        '<div class="toolbar-selects"><select id="f-purposes-actor">' + actorOpts + '</select><select id="f-purposes-status">' + statusOpts + '</select></div>' +
        (hasAnyFilter(ui) ? '<div class="toolbar-actions"><button class="btn btn-ghost btn-sm" id="purposes-clear" type="button">' + ic('close', 14) + ' 清除</button></div>' : '') +
      '</div>' +
      '<div class="stats-strip"><span>共 <strong>' + rows.length + '</strong> 条目的</span>' + countsHtml(counts) + '</div>' +
      content;

    return {
      title: '目的与动机', subtitle: '谁因何推动事件：把每个行动者的目的单独拎出来检查',
      html: html,
      mount: function (rootEl) {
        rootEl.querySelectorAll('[data-pt-tab]').forEach((b) => b.addEventListener('click', () => { ui.tab = b.dataset.ptTab; ctx.render(); }));
        const bindInput = (sel, key, evt) => { const el = rootEl.querySelector(sel); if (el) el.addEventListener(evt || 'change', (e) => { ui[key] = e.target.value; ctx.render(); }); };
        bindInput('#f-purposes-q', 'q', 'input'); bindInput('#f-purposes-actor', 'actor'); bindInput('#f-purposes-status', 'status');
        const clear = rootEl.querySelector('#purposes-clear');
        if (clear) clear.addEventListener('click', () => { ui.actor = ''; ui.status = ''; ui.q = ''; ctx.render(); });
      }
    };
  };

  // ============================================================
  // Participants
  // ============================================================
  Views.participants = function (ctx) {
    const d = ctx.data;
    const ui = ctx.ui.participants || (ctx.ui.participants = { char: '', status: '', q: '' });
    const events = d.events.slice().sort((a, b) => (a.order || 0) - (b.order || 0));
    const rows = [];
    for (const ev of events) {
      for (const p of ev.participants || []) {
        if (ui.char && p.characterId !== ui.char) continue;
        if (ui.status && p.status !== ui.status) continue;
        if (ui.q) {
          const c = B.charOf(d, p.characterId);
          const hay = [ev.code, ev.title, p.role, p.action, c ? c.name : ''].join(' ');
          if (!U.includesText(hay, ui.q)) continue;
        }
        rows.push({ ev: ev, p: p });
      }
    }
    const counts = statusCounts(rows.map((r) => r.p));
    const secretCount = rows.filter((r) => r.p.secret).length;

    const groups = [];
    const map = {};
    for (const r of rows) {
      const key = r.p.characterId || '__unknown';
      if (!map[key]) {
        const char = B.charOf(d, r.p.characterId);
        map[key] = { key: key, char: char || null, rows: [] };
        groups.push(map[key]);
      }
      map[key].rows.push(r);
    }
    const coreOrder = (g) => g.char && WB.isCoreCharacter(g.char) ? 0 : 1;
    const firstOrder = (g) => g.rows[0] ? (g.rows[0].ev.order || 0) : 999;
    groups.sort((a, b) => coreOrder(a) - coreOrder(b) || firstOrder(a) - firstOrder(b));

    const cardHtml = groups.length ? '<div class="group-grid">' + groups.map((g) => {
      const cc = statusCounts(g.rows.map((x) => x.p));
      const evIds = Array.from(new Set(g.rows.map((x) => x.ev.id)));
      return '<section class="card group-card">' +
        '<div class="group-card-head"><div class="actor-title">' + (g.char ? UI.charChip(d, g.char.id) : '<span class="actor-name">未指定角色</span>') + '<span class="muted">' + evIds.length + ' 起事件 / ' + g.rows.length + ' 次参与</span></div><div class="count-chips">' + countsHtml(cc) + '</div></div>' +
        '<div class="track-list">' + g.rows.map((r) =>
          '<div class="track-row"><div class="track-ev-col"><a class="track-event" href="#/event/' + encodeURIComponent(r.ev.id) + '"><em class="mono">' + esc(r.ev.code) + '</em> ' + esc(r.ev.title) + '</a><span class="role-tag">' + esc(r.p.role || '参与者') + '</span>' + (r.p.secret ? UI.secretBadge('隐秘参与') : '') + '</div><p class="track-text">' + esc(r.p.action || '—') + '</p><div class="track-status">' + UI.itemStatus(r.p.status) + '</div></div>'
        ).join('') + '</div>' +
      '</section>';
    }).join('') + '</div>' : '<div class="card">' + UI.empty('没有符合条件的参与者记录。', 'users') + '</div>';

    const charOpts = charFilterOptions(d, ui.char, '全部角色', false);
    const statusOpts = '<option value="">全部状态</option>' + Object.keys(UI.ITEM_STATUS).map((k) => '<option value="' + k + '"' + (ui.status === k ? ' selected' : '') + '>' + UI.ITEM_STATUS[k].label + '</option>').join('');

    const html =
      '<div class="toolbar card">' +
        '<div class="search-field">' + ic('search', 16) + '<input id="f-parts-q" type="search" placeholder="搜索参与动作、角色定位、事件…" value="' + esc(ui.q || '') + '"></div>' +
        '<div class="toolbar-selects"><select id="f-parts-char">' + charOpts + '</select><select id="f-parts-status">' + statusOpts + '</select></div>' +
        (hasAnyFilter(ui) ? '<div class="toolbar-actions"><button class="btn btn-ghost btn-sm" id="parts-clear" type="button">' + ic('close', 14) + ' 清除</button></div>' : '') +
      '</div>' +
      '<div class="stats-strip"><span>共 <strong>' + rows.length + '</strong> 次参与记录</span>' + countsHtml(counts) + (secretCount ? '<span class="count-chip cc-purple">隐秘参与 ' + secretCount + '</span>' : '') + '</div>' +
      cardHtml;

    return {
      title: '事件参与者', subtitle: '谁在场、谁行动、谁承受，以及每个角色究竟被卷入了哪些事件',
      html: html,
      mount: function (rootEl) {
        const bindInput = (sel, key, evt) => { const el = rootEl.querySelector(sel); if (el) el.addEventListener(evt || 'change', (e) => { ui[key] = e.target.value; ctx.render(); }); };
        bindInput('#f-parts-q', 'q', 'input'); bindInput('#f-parts-char', 'char'); bindInput('#f-parts-status', 'status');
        const clear = rootEl.querySelector('#parts-clear');
        if (clear) clear.addEventListener('click', () => { ui.char = ''; ui.status = ''; ui.q = ''; ctx.render(); });
      }
    };
  };

  // ============================================================
  // Hidden observers
  // ============================================================
  Views.observers = function (ctx) {
    const d = ctx.data;
    const events = d.events.slice().sort((a, b) => (a.order || 0) - (b.order || 0));
    const observerRows = [];
    const secretRows = [];
    const specific = [];
    const generic = [];
    for (const ev of events) {
      for (const o of ev.observers || []) observerRows.push({ ev: ev, o: o });
      for (const p of ev.participants || []) if (p.secret) secretRows.push({ ev: ev, p: p });
      const gap = (ev.observerGap || '').trim();
      if (gap && !/^(现有资料未确认|现有资料未登记|尚未登记|尚未确认)/.test(gap)) specific.push({ ev: ev, gap: gap });
      else generic.push({ ev: ev, gap: gap || '尚未登记暗中观察者与观察盲区。' });
    }

    const stat = (value, label, tone) => '<div class="mini-stat' + (tone ? ' ms-' + tone : '') + '"><strong>' + value + '</strong><span>' + label + '</span></div>';

    const observerList = observerRows.length ? '<div class="group-card card"><div class="track-list">' + observerRows.map((r) =>
      '<div class="track-row"><div class="track-ev-col"><a class="track-event" href="#/event/' + encodeURIComponent(r.ev.id) + '"><em class="mono">' + esc(r.ev.code) + '</em> ' + esc(r.ev.title) + '</a>' + UI.charChip(d, r.o.characterId) + '</div><p class="track-text">' + esc(r.o.note || '暗中观察') + '</p></div>'
    ).join('') + '</div></div>' : '<div class="card">' + UI.empty('现有资料中还没有明确写出的暗中观察者。谁在暗处看着？看到了什么、为何不出手？可在事件编辑器的「暗中观察者」中补记。', 'eyeOff', '<a class="btn btn-secondary btn-sm" href="#/events">去事件库补充</a>') + '</div>';

    const secretList = secretRows.length ? '<div class="group-card card"><div class="track-list">' + secretRows.map((r) =>
      '<div class="track-row"><div class="track-ev-col"><a class="track-event" href="#/event/' + encodeURIComponent(r.ev.id) + '"><em class="mono">' + esc(r.ev.code) + '</em> ' + esc(r.ev.title) + '</a>' + UI.charChip(d, r.p.characterId) + '<span class="role-tag">' + esc(r.p.role || '参与者') + '</span>' + UI.secretBadge('隐秘参与') + '</div><p class="track-text">' + esc(r.p.action || '—') + '</p></div>'
    ).join('') + '</div></div>' : '<div class="card">' + UI.empty('目前没有标记为“隐秘参与”的角色。', 'eyeOff') + '</div>';

    const specificHtml = specific.length ? '<div class="group-card card"><div class="track-list">' + specific.map((r) =>
      '<div class="track-row"><div class="track-ev-col"><a class="track-event" href="#/event/' + encodeURIComponent(r.ev.id) + '"><em class="mono">' + esc(r.ev.code) + '</em> ' + esc(r.ev.title) + '</a></div><p class="track-text gap-text">' + ic('eyeOff', 14) + ' ' + esc(r.gap) + '</p></div>'
    ).join('') + '</div></div>' : '<div class="card">' + UI.empty('暂无写明的具体观察盲区。', 'eyeOff') + '</div>';

    const genericHtml = '<details class="card details-card"><summary><span>' + ic('eyeOff', 16) + ' 其余 ' + generic.length + ' 起事件：尚未登记观察者线索</span><span class="muted">展开查看</span></summary><div class="track-list gap-list">' + generic.map((r) =>
      '<div class="track-row"><a class="track-event" href="#/event/' + encodeURIComponent(r.ev.id) + '"><em class="mono">' + esc(r.ev.code) + '</em> ' + esc(r.ev.title) + '</a><p class="track-text gap-text">' + esc(r.gap) + '</p></div>'
    ).join('') + '</div></details>';

    const html =
      '<section class="card callout-card"><div class="callout-icon">' + ic('eyeOff', 22) + '</div><div><h3>谁在暗处看着？</h3><p>第一故事的大多数事件尚无明确“暗中观察者”记录。本页把三件事集中起来：<strong>已登记的观察者</strong>、<strong>读者尚不知情的隐秘参与者</strong>，以及<strong>每起事件的观察盲区</strong>。补记观察者时，请写清“谁看见、看见多少、为何不出手”，避免事后临时加人。</p></div></section>' +
      '<div class="mini-stat-row">' + stat(observerRows.length, '已登记观察记录', observerRows.length ? 'gold' : '') + stat(secretRows.length, '隐秘参与条目', secretRows.length ? 'purple' : '') + stat(specific.length, '写明具体盲区的事件', specific.length ? 'gold' : '') + stat(generic.length, '尚未登记线索的事件', 'muted') + '</div>' +
      '<section class="section-block"><h3 class="sec-title">' + ic('eyeOff', 17) + ' 已登记的暗中观察者</h3>' + observerList + '</section>' +
      '<section class="section-block"><h3 class="sec-title">' + ic('lock', 17) + ' 隐秘参与者（读者与其他人物不知情）</h3>' + secretList + '</section>' +
      '<section class="section-block"><h3 class="sec-title">' + ic('warning', 17) + ' 观察盲区：已写出疑点的事件</h3>' + specificHtml + '</section>' +
      genericHtml;

    return { title: '暗中观察者', subtitle: '暗处的眼睛、隐秘参与者与尚未补全的观察盲区', html: html, mount: function () {} };
  };

  // ============================================================
  // Effects
  // ============================================================
  function targetPill(data, target) {
    const name = target || '未注明对象';
    const c = data.characters.find((ch) => ch.name === name || ch.id === target);
    if (c) return UI.charChip(data, c.id);
    if (/读者/.test(name)) return '<span class="target-pill target-reader">' + esc(name) + '</span>';
    return '<span class="target-pill">' + esc(name) + '</span>';
  }

  Views.effects = function (ctx) {
    const d = ctx.data;
    const ui = ctx.ui.effects || (ctx.ui.effects = { dim: '', target: '', status: '', q: '' });
    const events = d.events.slice().sort((a, b) => (a.order || 0) - (b.order || 0));
    const all = [];
    for (const ev of events) for (const e of ev.effects || []) all.push({ ev: ev, e: e });
    const dims = Array.from(new Set(all.map((x) => x.e.dimension).filter(Boolean)));
    const targets = Array.from(new Set(all.map((x) => x.e.target).filter(Boolean)));
    const rows = all.filter((r) => {
      if (ui.dim && r.e.dimension !== ui.dim) return false;
      if (ui.target && r.e.target !== ui.target) return false;
      if (ui.status && r.e.status !== ui.status) return false;
      if (ui.q) {
        const hay = [r.ev.code, r.ev.title, r.e.target, r.e.dimension, r.e.description].join(' ');
        if (!U.includesText(hay, ui.q)) return false;
      }
      return true;
    });
    const counts = statusCounts(rows.map((r) => r.e));
    const readerCount = rows.filter((r) => r.e.target === '读者' || /读者/.test(r.e.target || '')).length;

    const groups = [];
    const map = {};
    for (const r of rows) {
      const key = r.e.target || '未注明对象';
      if (!map[key]) { map[key] = { target: key, rows: [] }; groups.push(map[key]); }
      map[key].rows.push(r);
    }
    groups.sort((a, b) => b.rows.length - a.rows.length);

    const cards = groups.length ? '<div class="group-grid">' + groups.map((g) =>
      '<section class="card group-card">' +
        '<div class="group-card-head"><div class="actor-title">' + targetPill(d, g.target) + '<span class="muted">' + g.rows.length + ' 条影响</span></div><div class="count-chips">' + countsHtml(statusCounts(g.rows.map((x) => x.e))) + '</div></div>' +
        '<div class="track-list">' + g.rows.map((r) =>
          '<div class="track-row"><div class="track-ev-col"><a class="track-event" href="#/event/' + encodeURIComponent(r.ev.id) + '"><em class="mono">' + esc(r.ev.code) + '</em> ' + esc(r.ev.title) + '</a>' + (r.e.dimension ? '<span class="role-tag">' + esc(r.e.dimension) + '</span>' : '') + '</div><div class="track-text"><div>' + esc(r.e.description || '—') + '</div>' + ((r.e.before || r.e.after) ? '<div class="wb-state-change"><span>' + esc(r.e.before || '未记录') + '</span><b>→</b><strong>' + esc(r.e.after || '未记录') + '</strong></div>' : '') + '</div><div class="track-status">' + UI.itemStatus(r.e.status) + '</div></div>'
        ).join('') + '</div>' +
      '</section>'
    ).join('') + '</div>' : '<div class="card">' + UI.empty('没有符合条件的事件影响。', 'impact') + '</div>';

    const dimOpts = '<option value="">全部维度</option>' + dims.map((x) => '<option value="' + esc(x) + '"' + (ui.dim === x ? ' selected' : '') + '>' + esc(x) + '</option>').join('');
    const targetOpts = '<option value="">全部受影响对象</option>' + targets.map((x) => '<option value="' + esc(x) + '"' + (ui.target === x ? ' selected' : '') + '>' + esc(x) + '</option>').join('');
    const statusOpts = '<option value="">全部状态</option>' + Object.keys(UI.ITEM_STATUS).map((k) => '<option value="' + k + '"' + (ui.status === k ? ' selected' : '') + '>' + UI.ITEM_STATUS[k].label + '</option>').join('');

    const html =
      '<div class="toolbar card">' +
        '<div class="search-field">' + ic('search', 16) + '<input id="f-effects-q" type="search" placeholder="搜索影响描述、对象、维度…" value="' + esc(ui.q || '') + '"></div>' +
        '<div class="toolbar-selects"><select id="f-effects-target">' + targetOpts + '</select><select id="f-effects-dim">' + dimOpts + '</select><select id="f-effects-status">' + statusOpts + '</select></div>' +
        (hasAnyFilter(ui) ? '<div class="toolbar-actions"><button class="btn btn-ghost btn-sm" id="effects-clear" type="button">' + ic('close', 14) + ' 清除</button></div>' : '') +
      '</div>' +
      '<div class="stats-strip"><span>共 <strong>' + rows.length + '</strong> 条影响 · ' + groups.length + ' 个受影响对象</span>' + countsHtml(counts) + (readerCount ? '<span class="count-chip cc-purple">读者信息 ' + readerCount + '</span>' : '') + '</div>' +
      cards;

    return {
      title: '事件影响', subtitle: '每起事件具体改变了谁的认知、状态、关系、局势或规则',
      html: html,
      mount: function (rootEl) {
        const bindInput = (sel, key, evt) => { const el = rootEl.querySelector(sel); if (el) el.addEventListener(evt || 'change', (e) => { ui[key] = e.target.value; ctx.render(); }); };
        bindInput('#f-effects-q', 'q', 'input'); bindInput('#f-effects-target', 'target'); bindInput('#f-effects-dim', 'dim'); bindInput('#f-effects-status', 'status');
        const clear = rootEl.querySelector('#effects-clear');
        if (clear) clear.addEventListener('click', () => { ui.target = ''; ui.dim = ''; ui.status = ''; ui.q = ''; ctx.render(); });
      }
    };
  };

  // ============================================================
  // Consequences & causal links
  // ============================================================
  Views.consequences = function (ctx) {
    const d = ctx.data;
    const ui = ctx.ui.consequences || (ctx.ui.consequences = { tab: 'list', scope: '', status: '', q: '' });
    const tab = ui.tab || 'list';
    const events = d.events.slice().sort((a, b) => (a.order || 0) - (b.order || 0));

    let content = '';
    if (tab === 'list') {
      const rows = [];
      for (const ev of events) for (const c of ev.consequences || []) {
        if (ui.scope && c.scope !== ui.scope) continue;
        if (ui.status && c.status !== ui.status) continue;
        if (ui.q) {
          const hay = [ev.code, ev.title, c.text, c.scope].join(' ');
          if (!U.includesText(hay, ui.q)) continue;
        }
        rows.push({ ev: ev, c: c });
      }
      const counts = statusCounts(rows.map((r) => r.c));
      const scopes = [['即时', '即时后果', 'now'], ['后续', '推向后续的后果', 'later'], ['长线', '长线后果 / 伏笔', 'long']];
      let sections = '';
      for (const sc of scopes) {
        const list = rows.filter((r) => (r.c.scope || '即时') === sc[0]);
        if (!list.length) continue;
        sections += '<section class="section-block"><h3 class="scope-head"><span class="scope-badge scope-' + sc[2] + '">' + sc[0] + '</span> ' + sc[1] + ' <span class="muted">' + list.length + ' 条</span></h3>' +
          '<div class="group-card card"><div class="track-list">' + list.map((r) =>
            '<div class="track-row"><div class="track-ev-col"><a class="track-event" href="#/event/' + encodeURIComponent(r.ev.id) + '"><em class="mono">' + esc(r.ev.code) + '</em> ' + esc(r.ev.title) + '</a></div><p class="track-text">' + esc(r.c.text || '—') + '</p><div class="track-status">' + UI.itemStatus(r.c.status) + '</div></div>'
          ).join('') + '</div></div></section>';
        }
      content = '<div class="stats-strip"><span>共 <strong>' + rows.length + '</strong> 条后果</span>' + countsHtml(counts) + '</div>' + (sections || '<div class="card">' + UI.empty('没有符合条件的后果记录。', 'next') + '</div>');
    } else {
      const links = [];
      for (const ev of events) for (const l of ev.links || []) {
        const to = B.eventOf(d, l.to);
        if (!to) continue;
        if (ui.q) {
          const hay = [ev.code, ev.title, to.code, to.title, l.label, l.type].join(' ');
          if (!U.includesText(hay, ui.q)) continue;
        }
        links.push({ from: ev, to: to, link: l });
      }
      let chain = '';
      for (const src of events) {
        const list = links.filter((x) => x.from.id === src.id);
        if (!list.length) continue;
        chain += '<section class="card chain-card"><div class="chain-card-head"><a class="track-event" href="#/event/' + encodeURIComponent(src.id) + '"><em class="mono">' + esc(src.code) + '</em> ' + esc(src.title) + '</a>' + UI.eventStatus(src.status) + '</div>' +
          '<div class="link-list">' + list.map((x) =>
            '<a class="link-row" href="#/event/' + encodeURIComponent(x.to.id) + '"><span class="link-type">' + UI.linkTypeBadge(x.link.type) + '</span><span class="link-target"><em class="mono">' + esc(x.to.code) + '</em> ' + esc(x.to.title) + '</span><span class="link-label">' + esc(x.link.label || '') + '</span></a>'
          ).join('') + '</div></section>';
      }
      const sinks = events.filter((e) => !(e.links || []).some((l) => B.eventOf(d, l.to)));
      const sinkHtml = sinks.length ? '<section class="card section-card"><h3 class="sec-title">' + ic('next', 17) + ' 当前链路终点（尚无后续事件链接）</h3><div class="chip-row">' + sinks.map((e) => '<a class="ref-chip ref-event" href="#/event/' + encodeURIComponent(e.id) + '"><span class="ref-code">' + esc(e.code) + '</span> ' + esc(e.title) + '</a>').join('') + '</div><p class="muted">链路终点不一定是坏事；但如果是漏写后续，请回到事件编辑器补上因果链接。</p></section>' : '';
      content = '<div class="stats-strip"><span>共 <strong>' + links.length + '</strong> 条因果 / 时序链接</span><span class="count-chip cc-green">导致 ' + links.filter((x) => x.link.type === 'cause').length + '</span><span class="count-chip cc-blue">促成 ' + links.filter((x) => x.link.type === 'enable').length + '</span><span class="count-chip cc-gold">时序 ' + links.filter((x) => x.link.type === 'sequence').length + '</span></div>' +
        (chain || '<div class="card">' + UI.empty('没有符合条件的因果链接。', 'link') + '</div>') + sinkHtml;
    }

    const scopeOpts = tab === 'list' ? '<select id="f-conseq-scope"><option value="">全部范围</option>' + ['即时', '后续', '长线'].map((s) => '<option value="' + s + '"' + (ui.scope === s ? ' selected' : '') + '>' + s + '</option>').join('') + '</select>' : '';
    const statusOpts = tab === 'list' ? '<select id="f-conseq-status"><option value="">全部状态</option>' + Object.keys(UI.ITEM_STATUS).map((k) => '<option value="' + k + '"' + (ui.status === k ? ' selected' : '') + '>' + UI.ITEM_STATUS[k].label + '</option>').join('') + '</select>' : '';
    const filterActive = tab === 'list' ? Boolean(ui.scope || ui.status || ui.q) : Boolean(ui.q);

    const html =
      '<div class="toolbar card">' +
        '<div class="tab-row"><button type="button" class="tab-btn' + (tab === 'list' ? ' is-active' : '') + '" data-ct-tab="list">后果清单</button><button type="button" class="tab-btn' + (tab === 'chain' ? ' is-active' : '') + '" data-ct-tab="chain">因果链</button></div>' +
        '<div class="search-field">' + ic('search', 16) + '<input id="f-conseq-q" type="search" placeholder="搜索后果、链接说明、事件…" value="' + esc(ui.q || '') + '"></div>' +
        '<div class="toolbar-selects">' + scopeOpts + statusOpts + '</div>' +
        (filterActive ? '<div class="toolbar-actions"><button class="btn btn-ghost btn-sm" id="conseq-clear" type="button">' + ic('close', 14) + ' 清除</button></div>' : '') +
      '</div>' + content;

    return {
      title: '后果与后续', subtitle: '一起事件留下什么代价、把谁推向哪里，又连接到哪些后续事件',
      html: html,
      mount: function (rootEl) {
        rootEl.querySelectorAll('[data-ct-tab]').forEach((b) => b.addEventListener('click', () => { ui.tab = b.dataset.ctTab; ctx.render(); }));
        const bindInput = (sel, key, evt) => { const el = rootEl.querySelector(sel); if (el) el.addEventListener(evt || 'change', (e) => { ui[key] = e.target.value; ctx.render(); }); };
        bindInput('#f-conseq-q', 'q', 'input'); bindInput('#f-conseq-scope', 'scope'); bindInput('#f-conseq-status', 'status');
        const clear = rootEl.querySelector('#conseq-clear');
        if (clear) clear.addEventListener('click', () => { ui.scope = ''; ui.status = ''; ui.q = ''; ctx.render(); });
      }
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
