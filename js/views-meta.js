(function (root) {
  'use strict';
  const WB = root.WB = root.WB || {};
  const UI = WB.UI, U = WB.U, esc = U.esc, ic = UI.ic;
  const Views = WB.Views = WB.Views || {};
  const B = WB.ViewBits;

  function revTone(status) {
    const s = String(status || '');
    if (/未安排|仅作者|未揭露|未定/.test(s)) return 'purple';
    if (/待审|待复核|待核对|待补/.test(s)) return 'gold';
    if (/已确认|已定|完成/.test(s)) return 'green';
    return 'blue';
  }
  const Q_STATUS = { open: { label: '待定', tone: 'red' }, resolved: { label: '已解决', tone: 'green' }, parked: { label: '暂缓', tone: 'gray' } };

  // ============================================================
  // Revelations
  // ============================================================
  Views.revelations = function (ctx) {
    const d = ctx.data;
    const ui = ctx.ui.revelations || (ctx.ui.revelations = { q: '', status: '' });
    const focusId = ctx.focus || '';
    if (focusId && (ui.q || ui.status)) { ui.q = ''; ui.status = ''; }
    const statuses = Array.from(new Set(d.revelations.map((r) => r.status).filter(Boolean)));
    const rows = d.revelations.filter((r) => {
      if (ui.status && r.status !== ui.status) return false;
      if (ui.q) {
        const hay = [r.id, r.title, r.truth, r.characterKnowledge, r.plannedReveal, r.actualStatus, r.status, r.source].join(' ');
        if (!U.includesText(hay, ui.q)) return false;
      }
      return true;
    });
    const planned = d.revelations.filter((r) => r.plannedChapter).length;
    const unplanned = d.revelations.filter((r) => /未安排|仅作者/.test(r.status || '')).length;

    const cards = rows.length ? rows.map((r) =>
      '<article class="meta-card card reveal-card" data-rev-id="' + esc(r.id) + '">' +
        '<div class="meta-head"><div class="meta-title"><span class="id-badge">' + esc(r.id) + '</span><h3>' + esc(r.title) + '</h3></div>' +
          '<div class="meta-actions"><span class="badge bd-' + revTone(r.status) + '">' + esc(r.status || '未定') + '</span>' +
            '<button class="icon-btn" type="button" data-edit-rev="' + esc(r.id) + '" title="编辑" aria-label="编辑">' + ic('edit', 16) + '</button>' +
            '<button class="icon-btn danger" type="button" data-del-rev="' + esc(r.id) + '" title="删除" aria-label="删除">' + ic('trash', 16) + '</button>' +
          '</div></div>' +
        '<div class="meta-grid">' +
          UI.layerBox({ kind: 'truth', label: '作者真相', text: r.truth || '—' }) +
          UI.layerBox({ kind: 'info', label: '人物认知（谁知道、知道多少）', text: r.characterKnowledge || '—' }) +
          UI.layerBox({ kind: 'info', label: '计划揭露方式', text: r.plannedReveal || '—' }) +
          UI.layerBox({ kind: 'reader', label: '正文实际揭露状态', text: r.actualStatus || '尚无正文记录' }) +
        '</div>' +
        '<div class="meta-foot">' +
          (r.plannedChapter ? '<span class="badge bd-gold">计划第 ' + esc(r.plannedChapter) + ' 章</span>' : '<span class="badge bd-gray">未定章节</span>') +
          ((r.eventIds || []).length ? '<div class="chip-row">' + r.eventIds.map((id) => UI.eventChip(d, id)).join('') + '</div>' : '') +
          ((r.characterIds || []).length ? '<div class="chip-row">' + r.characterIds.map((id) => UI.charChip(d, id)).join('') + '</div>' : '') +
          (r.source ? '<span class="source-note">' + ic('book', 13) + ' ' + esc(r.source) + '</span>' : '') +
        '</div>' +
      '</article>'
    ).join('') : '<div class="card">' + UI.empty('没有符合条件的信息揭露条目。', 'revelations') + '</div>';

    const html =
      '<div class="toolbar card">' +
        '<div class="search-field">' + ic('search', 16) + '<input id="f-rev-q" type="search" placeholder="搜索真相、人物认知、揭露方式…" value="' + esc(ui.q || '') + '"></div>' +
        '<div class="toolbar-selects"><select id="f-rev-status"><option value="">全部状态</option>' + statuses.map((s) => '<option value="' + esc(s) + '"' + (ui.status === s ? ' selected' : '') + '>' + esc(s) + '</option>').join('') + '</select></div>' +
        '<div class="toolbar-actions"><button class="btn btn-primary btn-sm" id="rev-new" type="button">' + ic('plus', 15) + ' 新建揭露</button></div>' +
      '</div>' +
      '<div class="stats-strip"><span>共 <strong>' + rows.length + '</strong> / ' + d.revelations.length + ' 条信息揭露</span><span class="count-chip cc-blue">已安排章节 ' + planned + '</span><span class="count-chip cc-purple">未安排揭露 ' + unplanned + '</span></div>' +
      '<div class="meta-list">' + cards + '</div>';

    return {
      title: '信息揭露', subtitle: '作者真相、人物认知、计划揭露与正文实际进度，四栏分开追踪',
      html: html,
      mount: function (rootEl) {
        const qEl = rootEl.querySelector('#f-rev-q');
        if (qEl) qEl.addEventListener('input', (e) => { ui.q = e.target.value; ctx.render(); });
        const sEl = rootEl.querySelector('#f-rev-status');
        if (sEl) sEl.addEventListener('change', (e) => { ui.status = e.target.value; ctx.render(); });
        const add = rootEl.querySelector('#rev-new');
        if (add) add.addEventListener('click', () => WB.Edit.revelation(null));
        if (focusId) {
          const el = rootEl.querySelector('[data-rev-id="' + focusId + '"]');
          if (el) { el.classList.add('is-focus'); setTimeout(() => { try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (err) {} }, 80); }
        }
        rootEl.addEventListener('click', async (e) => {
          const edit = e.target.closest('[data-edit-rev]');
          if (edit) { const r = d.revelations.find((x) => x.id === edit.dataset.editRev); if (r) WB.Edit.revelation(r); return; }
          const del = e.target.closest('[data-del-rev]');
          if (del) {
            const r = d.revelations.find((x) => x.id === del.dataset.delRev);
            if (!r) return;
            const ok = await UI.confirm({ title: '删除信息揭露', message: '确定删除「' + r.id + ' ' + r.title + '」？', detail: '事件中对该条的关联引用也会被清理。', confirmText: '删除', danger: true });
            if (!ok) return;
            WB.Store.deleteRevelation(r.id);
            UI.toast('信息揭露条目已删除', 'info');
          }
        });
      }
    };
  };

  // ============================================================
  // Foreshadows
  // ============================================================
  Views.foreshadows = function (ctx) {
    const d = ctx.data;
    const ui = ctx.ui.foreshadows || (ctx.ui.foreshadows = { q: '' });
    const focusId = ctx.focus || '';
    if (focusId && ui.q) ui.q = '';
    const rows = d.foreshadows.filter((f) => {
      if (ui.q) {
        const hay = [f.id, f.title, f.clue, f.surface, f.truth, f.status, f.source].join(' ');
        if (!U.includesText(hay, ui.q)) return false;
      }
      return true;
    });
    const resolvedCount = d.foreshadows.filter((f) => f.resolved).length;

    const cards = rows.length ? rows.map((f) =>
      '<article class="meta-card card reveal-card" data-fore-id="' + esc(f.id) + '">' +
        '<div class="meta-head"><div class="meta-title"><span class="id-badge">' + esc(f.id) + '</span><h3>' + esc(f.title) + '</h3></div>' +
          '<div class="meta-actions"><span class="badge ' + (f.resolved ? 'bd-green' : 'bd-gold') + '">' + (f.resolved ? '已回收' : '待回收') + '</span>' +
            '<button class="icon-btn" type="button" data-edit-fore="' + esc(f.id) + '" title="编辑" aria-label="编辑">' + ic('edit', 16) + '</button>' +
            '<button class="icon-btn danger" type="button" data-del-fore="' + esc(f.id) + '" title="删除" aria-label="删除">' + ic('trash', 16) + '</button>' +
          '</div></div>' +
        '<div class="meta-grid">' +
          UI.layerBox({ kind: 'info', label: '表面线索（读者 / 人物看到什么）', html: '<p>' + esc(f.clue || '—') + '</p>' + (f.surface ? '<p class="layer-sub">' + esc(f.surface) + '</p>' : '') }) +
          UI.layerBox({ kind: 'truth', label: '真实含义 / 回收方式', text: f.truth || '—' }) +
        '</div>' +
        '<div class="meta-foot">' +
          (f.plannedChapter ? '<span class="badge bd-gold">埋设于第 ' + esc(f.plannedChapter) + ' 章</span>' : '<span class="badge bd-gray">章节未定</span>') +
          '<span class="status-text">' + esc(f.status || '') + '</span>' +
          ((f.eventIds || []).length ? '<div class="chip-row">' + f.eventIds.map((id) => UI.eventChip(d, id)).join('') + '</div>' : '') +
          ((f.characterIds || []).length ? '<div class="chip-row">' + f.characterIds.map((id) => UI.charChip(d, id)).join('') + '</div>' : '') +
          (f.source ? '<span class="source-note">' + ic('book', 13) + ' ' + esc(f.source) + '</span>' : '') +
        '</div>' +
      '</article>'
    ).join('') : '<div class="card">' + UI.empty('没有符合条件的伏笔。', 'spark') + '</div>';

    const notes = d.foreshadowNotes || { observations: [], longTerm: [] };
    const notesHtml =
      '<div class="grid-2 notes-grid">' +
        '<section class="card section-card"><h3 class="sec-title">' + ic('eye', 17) + ' 观察点（尚未正式登记为伏笔）</h3>' +
          ((notes.observations || []).length ? '<div class="note-list">' + notes.observations.map((n) =>
            '<div class="note-item"><h4>' + esc(n.title) + '</h4><p>' + esc(n.text) + '</p>' + ((n.eventIds || []).length ? '<div class="chip-row">' + n.eventIds.map((id) => UI.eventChip(d, id)).join('') + '</div>' : '') + '</div>'
          ).join('') + '</div>' : '<p class="muted">暂无观察点。</p>') +
        '</section>' +
        '<section class="card section-card"><h3 class="sec-title">' + ic('clock', 17) + ' 长期谜团（尚未安排埋设与回收）</h3>' +
          ((notes.longTerm || []).length ? '<div class="note-list">' + notes.longTerm.map((n) =>
            '<div class="note-item"><h4>' + esc(n.title) + '</h4><p>' + esc(n.text) + '</p>' + ((n.eventIds || []).length ? '<div class="chip-row">' + n.eventIds.map((id) => UI.eventChip(d, id)).join('') + '</div>' : '') + '</div>'
          ).join('') + '</div>' : '<p class="muted">暂无长期谜团记录。</p>') +
        '</section>' +
      '</div>';

    const html =
      '<div class="toolbar card">' +
        '<div class="search-field">' + ic('search', 16) + '<input id="f-fore-q" type="search" placeholder="搜索线索、表层理解、真实含义…" value="' + esc(ui.q || '') + '"></div>' +
        '<div class="toolbar-actions"><button class="btn btn-primary btn-sm" id="fore-new" type="button">' + ic('plus', 15) + ' 新建伏笔</button></div>' +
      '</div>' +
      '<div class="stats-strip"><span>共 <strong>' + rows.length + '</strong> / ' + d.foreshadows.length + ' 条正式伏笔</span><span class="count-chip cc-green">已回收 ' + resolvedCount + '</span><span class="count-chip cc-gold">待回收 ' + (d.foreshadows.length - resolvedCount) + '</span></div>' +
      '<div class="meta-list">' + cards + '</div>' +
      notesHtml;

    return {
      title: '伏笔回收', subtitle: '表层线索、真实含义、埋设章节与回收状态',
      html: html,
      mount: function (rootEl) {
        const qEl = rootEl.querySelector('#f-fore-q');
        if (qEl) qEl.addEventListener('input', (e) => { ui.q = e.target.value; ctx.render(); });
        const add = rootEl.querySelector('#fore-new');
        if (add) add.addEventListener('click', () => WB.Edit.foreshadow(null));
        if (focusId) {
          const el = rootEl.querySelector('[data-fore-id="' + focusId + '"]');
          if (el) { el.classList.add('is-focus'); setTimeout(() => { try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (err) {} }, 80); }
        }
        rootEl.addEventListener('click', async (e) => {
          const edit = e.target.closest('[data-edit-fore]');
          if (edit) { const f = d.foreshadows.find((x) => x.id === edit.dataset.editFore); if (f) WB.Edit.foreshadow(f); return; }
          const del = e.target.closest('[data-del-fore]');
          if (del) {
            const f = d.foreshadows.find((x) => x.id === del.dataset.delFore);
            if (!f) return;
            const ok = await UI.confirm({ title: '删除伏笔', message: '确定删除「' + f.id + ' ' + f.title + '」？', detail: '事件中对该伏笔的关联引用也会被清理。', confirmText: '删除', danger: true });
            if (!ok) return;
            WB.Store.deleteForeshadow(f.id);
            UI.toast('伏笔已删除', 'info');
          }
        });
      }
    };
  };

  // ============================================================
  // Open questions
  // ============================================================
  Views.questions = function (ctx) {
    const d = ctx.data;
    const ui = ctx.ui.questions || (ctx.ui.questions = { q: '', priority: '', status: 'open', category: '' });
    const focusId = ctx.focus || '';
    if (focusId) {
      const fq = d.openQuestions.find((x) => x.id === focusId);
      const fqStatus = fq ? (fq.status || 'open') : 'open';
      const hidden = (ui.status && ui.status !== 'all' && ui.status !== fqStatus) || (ui.category && fq && ui.category !== fq.category) || (ui.priority && fq && ui.priority !== fq.priority) || (ui.q && fq && ![fq.id, fq.title, fq.detail, fq.category].join(' ').toLowerCase().includes(String(ui.q).toLowerCase()));
      if (hidden || (fq && !ui.status)) { ui.q = ''; ui.priority = ''; ui.category = ''; ui.status = 'all'; }
    }
    const categories = Array.from(new Set(d.openQuestions.map((q) => q.category).filter(Boolean)));
    const priOrder = { '高': 0, '中': 1, '低': 2 };
    const rows = d.openQuestions.filter((q) => {
      const st = q.status || 'open';
      if (ui.status && ui.status !== 'all' && st !== ui.status) return false;
      if (ui.priority && q.priority !== ui.priority) return false;
      if (ui.category && q.category !== ui.category) return false;
      if (ui.q) {
        const hay = [q.id, q.title, q.detail, q.category, q.source].join(' ');
        if (!U.includesText(hay, ui.q)) return false;
      }
      return true;
    }).sort((a, b) => {
      const sa = (a.status || 'open') === 'open' ? 0 : 1, sb = (b.status || 'open') === 'open' ? 0 : 1;
      return sa - sb || (priOrder[a.priority] == null ? 9 : priOrder[a.priority]) - (priOrder[b.priority] == null ? 9 : priOrder[b.priority]) || String(a.id).localeCompare(String(b.id));
    });
    const openCount = d.openQuestions.filter((q) => (q.status || 'open') === 'open').length;
    const highOpen = d.openQuestions.filter((q) => (q.status || 'open') === 'open' && q.priority === '高').length;
    const resolvedCount = d.openQuestions.filter((q) => q.status === 'resolved').length;

    const cards = rows.length ? rows.map((q) => {
      const st = q.status || 'open';
      const s = Q_STATUS[st] || Q_STATUS.open;
      const open = st === 'open';
      return '<article class="q-card card' + (open ? '' : ' is-closed') + '" data-qid="' + esc(q.id) + '">' +
        '<div class="q-card-head"><div class="q-tags">' + UI.priorityBadge(q.priority) + '<span class="badge bd-gray">' + esc(q.category || '未分类') + '</span><span class="badge bd-' + s.tone + '">' + s.label + '</span><span class="muted mono">' + esc(q.id) + '</span></div>' +
          '<div class="q-actions">' +
            (open ? '<button class="btn btn-ghost btn-sm" type="button" data-q-resolve="' + esc(q.id) + '">' + ic('check', 14) + ' 标记已解决</button>' : '<button class="btn btn-ghost btn-sm" type="button" data-q-reopen="' + esc(q.id) + '">' + ic('refresh', 14) + ' 重新打开</button>') +
            '<button class="icon-btn" type="button" data-q-edit="' + esc(q.id) + '" title="编辑" aria-label="编辑">' + ic('edit', 16) + '</button>' +
            '<button class="icon-btn danger" type="button" data-q-del="' + esc(q.id) + '" title="删除" aria-label="删除">' + ic('trash', 16) + '</button>' +
          '</div></div>' +
        '<h3>' + esc(q.title) + '</h3>' +
        '<p class="q-detail">' + esc(q.detail || '') + '</p>' +
        '<div class="q-foot">' +
          ((q.eventIds || []).length ? '<div class="chip-row">' + q.eventIds.map((id) => UI.eventChip(d, id)).join('') + '</div>' : '') +
          ((q.characterIds || []).length ? '<div class="chip-row">' + q.characterIds.map((id) => UI.charChip(d, id)).join('') + '</div>' : '') +
          (q.source ? '<span class="source-note">' + ic('book', 13) + ' ' + esc(q.source) + '</span>' : '') +
        '</div>' +
      '</article>';
    }).join('') : '<div class="card">' + UI.empty(ui.status === 'open' ? '没有待定问题。可以切换到“全部”查看已解决与暂缓的问题。' : '没有符合条件的问题。', 'questions') + '</div>';

    const priOpts = '<option value="">全部优先级</option>' + ['高', '中', '低'].map((p) => '<option value="' + p + '"' + (ui.priority === p ? ' selected' : '') + '>' + p + '</option>').join('');
    const statusOpts = [['open', '待定'], ['all', '全部状态'], ['resolved', '已解决'], ['parked', '暂缓']].map((x) => '<option value="' + x[0] + '"' + ((ui.status || 'open') === x[0] ? ' selected' : '') + '>' + x[1] + '</option>').join('');
    const catOpts = '<option value="">全部分类</option>' + categories.map((c) => '<option value="' + esc(c) + '"' + (ui.category === c ? ' selected' : '') + '>' + esc(c) + '</option>').join('');

    const html =
      '<div class="toolbar card">' +
        '<div class="search-field">' + ic('search', 16) + '<input id="f-q-q" type="search" placeholder="搜索待定问题…" value="' + esc(ui.q || '') + '"></div>' +
        '<div class="toolbar-selects"><select id="f-q-priority">' + priOpts + '</select><select id="f-q-status">' + statusOpts + '</select><select id="f-q-cat">' + catOpts + '</select></div>' +
        '<div class="toolbar-actions"><button class="btn btn-primary btn-sm" id="q-new" type="button">' + ic('plus', 15) + ' 新建问题</button></div>' +
      '</div>' +
      '<div class="stats-strip"><span>待定 <strong>' + openCount + '</strong> 项</span><span class="count-chip cc-red">高优先级 ' + highOpen + '</span><span class="count-chip cc-green">已解决 ' + resolvedCount + '</span><span class="muted">显示 ' + rows.length + ' / ' + d.openQuestions.length + ' 项</span></div>' +
      '<div class="q-list">' + cards + '</div>';

    return {
      title: '待定问题', subtitle: '还没决定、但会影响事件因果与人物动机的关键问题',
      html: html,
      mount: function (rootEl) {
        const bind = (sel, key, evt) => { const el = rootEl.querySelector(sel); if (el) el.addEventListener(evt || 'change', (e) => { ui[key] = e.target.value; ctx.render(); }); };
        bind('#f-q-q', 'q', 'input'); bind('#f-q-priority', 'priority'); bind('#f-q-status', 'status'); bind('#f-q-cat', 'category');
        const add = rootEl.querySelector('#q-new');
        if (add) add.addEventListener('click', () => WB.Edit.question(null));
        rootEl.addEventListener('click', async (e) => {
          const resolve = e.target.closest('[data-q-resolve]');
          if (resolve) { WB.Store.setQuestionStatus(resolve.dataset.qResolve, 'resolved'); UI.toast('已标记为已解决'); return; }
          const reopen = e.target.closest('[data-q-reopen]');
          if (reopen) { WB.Store.setQuestionStatus(reopen.dataset.qReopen, 'open'); UI.toast('问题已重新打开', 'info'); return; }
          const edit = e.target.closest('[data-q-edit]');
          if (edit) { const q = d.openQuestions.find((x) => x.id === edit.dataset.qEdit); if (q) WB.Edit.question(q); return; }
          const del = e.target.closest('[data-q-del]');
          if (del) {
            const q = d.openQuestions.find((x) => x.id === del.dataset.qDel);
            if (!q) return;
            const ok = await UI.confirm({ title: '删除待定问题', message: '确定删除「' + q.title + '」？', confirmText: '删除', danger: true });
            if (!ok) return;
            WB.Store.deleteQuestion(q.id);
            UI.toast('待定问题已删除', 'info');
          }
        });
        if (focusId) {
          const el = rootEl.querySelector('[data-qid="' + focusId + '"]');
          if (el) {
            el.classList.add('is-focus');
            setTimeout(() => { try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (err) {} }, 60);
          }
        }
      }
    };
  };

  // ============================================================
  // Chapters
  // ============================================================
  Views.chapters = function (ctx) {
    const d = ctx.data;
    const chapters = d.chapters.slice().sort((a, b) => (a.no || 0) - (b.no || 0));
    const kindMap = {
      draft: { label: '已有稿 / 修订稿', tone: 'gold' },
      directional: { label: '方向已定', tone: 'blue' },
      suggested: { label: '节奏建议', tone: 'gray' },
      confirmed: { label: '已定稿', tone: 'green' }
    };
    const draftCount = chapters.filter((c) => c.kind === 'draft').length;
    const dirCount = chapters.filter((c) => c.kind === 'directional').length;
    const estCount = chapters.filter((c) => c.kind === 'suggested').length;

    const list = chapters.map((c) => {
      const km = kindMap[c.kind] || { label: c.kind || '未分类', tone: 'gray' };
      const evs = (c.eventIds || []).map((id) => B.eventOf(d, id)).filter(Boolean);
      return '<article class="chapter-card card kind-' + esc(c.kind || 'suggested') + '">' +
        '<div class="chapter-no"><span>第</span><strong>' + esc(c.no) + '</strong><span>章</span></div>' +
        '<div class="chapter-body">' +
          '<div class="chapter-head"><div class="chapter-title"><h3>' + (c.title ? '《' + esc(c.title) + '》' : '未命名') + '</h3><span class="badge bd-' + km.tone + '">' + km.label + '</span></div>' +
            '<button class="icon-btn" type="button" data-edit-chapter="' + esc(c.no) + '" title="编辑章节" aria-label="编辑章节">' + ic('edit', 16) + '</button></div>' +
          '<p class="chapter-status">' + esc(c.status || '') + '</p>' +
          '<p class="chapter-summary">' + esc(c.summary || '尚未填写摘要。') + '</p>' +
          ((evs.length) ? '<div class="chip-row chapter-events">' + evs.map((e) => '<a class="ref-chip ref-event" href="#/event/' + encodeURIComponent(e.id) + '"><span class="ref-code">' + esc(e.code) + '</span> ' + esc(e.title) + '</a>').join('') + '</div>' : '') +
        '</div>' +
      '</article>';
    }).join('');

    const html =
      '<div class="toolbar card"><div class="chapter-summary-bar"><span class="count-chip cc-gold">已有稿 ' + draftCount + ' 章</span><span class="count-chip cc-blue">方向已定 ' + dirCount + ' 章</span><span class="count-chip cc-gray">节奏建议 ' + estCount + ' 章</span><span class="muted">章数与字数仍是工作估算，以作者最终决定为准</span></div>' +
        '<div class="toolbar-actions"><button class="btn btn-primary btn-sm" id="chapter-new" type="button">' + ic('plus', 15) + ' 新建章节</button></div></div>' +
      '<div class="chapter-list">' + (list || '<div class="card">' + UI.empty('还没有章节规划。', 'book') + '</div>') + '</div>';

    return {
      title: '章节进度', subtitle: '稿件状态、章节摘要与覆盖事件，一眼看清哪些是定稿、方向与估算',
      html: html,
      mount: function (rootEl) {
        const add = rootEl.querySelector('#chapter-new');
        if (add) add.addEventListener('click', () => WB.Edit.chapter(null));
        rootEl.addEventListener('click', (e) => {
          const btn = e.target.closest('[data-edit-chapter]');
          if (!btn) return;
          const ch = d.chapters.find((c) => String(c.no) === String(btn.dataset.editChapter));
          if (ch) WB.Edit.chapter(ch);
        });
      }
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
