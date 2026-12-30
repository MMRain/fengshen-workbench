(function (root) {
  'use strict';
  const WB = root.WB = root.WB || {};
  const UI = WB.UI, U = WB.U, esc = U.esc, ic = UI.ic;
  const Views = WB.Views = WB.Views || {};
  const B = WB.ViewBits;

  const COL_X = 300, NODE_W = 208, NODE_H = 64, ROW_H = 86, PAD_X = 36, TOP_Y = 88;
  let gT = null;
  let gKey = '';
  let gSize = { W: 0, H: 0 };
  let lastNodeClick = { id: '', t: 0 };

  function graphStatusColor(s) {
    return { draft: '#d8a657', directional: '#6d94b8', suggested: '#8c8374', confirmed: '#5aa087' }[s] || '#8c8374';
  }
  function wrapTitle(title, maxChars) {
    const t = String(title || '');
    const lines = [];
    for (let i = 0; i < t.length && lines.length < 3; i += maxChars) lines.push(t.slice(i, i + maxChars));
    if (lines.length > 2) {
      lines.length = 2;
      lines[1] = lines[1].slice(0, maxChars - 1) + '…';
    }
    return lines;
  }
  function computeLayout(data, events) {
    const cols = data.phases.map((p, i) => ({
      phase: p, x: PAD_X + i * COL_X,
      events: events.filter((e) => e.phase === p.id).sort((a, b) => (a.order || 0) - (b.order || 0))
    }));
    const maxRows = Math.max(1, ...cols.map((c) => c.events.length));
    const W = PAD_X * 2 + (data.phases.length - 1) * COL_X + NODE_W + 44;
    const H = TOP_Y + maxRows * ROW_H + 34;
    const pos = {};
    cols.forEach((c) => c.events.forEach((e, j) => { pos[e.id] = { x: c.x, y: TOP_Y + j * ROW_H }; }));
    return { cols: cols, W: W, H: H, pos: pos };
  }
  function edgeGeometry(a, b) {
    if (Math.abs(a.x - b.x) < 1) {
      const sx = a.x + NODE_W, sy = a.y + NODE_H / 2;
      const tx = b.x + NODE_W, ty = b.y + NODE_H / 2;
      const off = 48;
      const d = 'M ' + sx + ' ' + sy + ' C ' + (sx + off) + ' ' + sy + ', ' + (tx + off) + ' ' + ty + ', ' + tx + ' ' + ty;
      const mx = (sx + 3 * (sx + off) + 3 * (tx + off) + tx) / 8;
      const my = (sy + 3 * sy + 3 * ty + ty) / 8;
      return { d: d, mx: mx + 5, my: my };
    }
    const sx = a.x + NODE_W, sy = a.y + NODE_H / 2;
    const tx = b.x, ty = b.y + NODE_H / 2;
    const dx = Math.max(40, (tx - sx) * 0.52);
    const d = 'M ' + sx + ' ' + sy + ' C ' + (sx + dx) + ' ' + sy + ', ' + (tx - dx) + ' ' + ty + ', ' + tx + ' ' + ty;
    const mx = (sx + 3 * (sx + dx) + 3 * (tx - dx) + tx) / 8;
    const my = (sy + 3 * sy + 3 * ty + ty) / 8;
    return { d: d, mx: mx, my: my };
  }

  Views.graph = function (ctx) {
    const d = ctx.data;
    const ui = ctx.ui.graph || (ctx.ui.graph = { thread: '', status: '', labels: true, selected: '' });
    const visible = d.events.filter((e) => {
      if (ui.thread && !(e.threads || []).includes(ui.thread)) return false;
      if (ui.status && e.status !== ui.status) return false;
      return true;
    });
    const layout = computeLayout(d, visible);
    const key = layout.W + 'x' + layout.H + '|' + (ui.thread || '') + '|' + (ui.status || '');
    if (key !== gKey) { gKey = key; gT = null; }
    gSize = { W: layout.W, H: layout.H };
    const pos = layout.pos;
    if (ui.selected && !pos[ui.selected]) ui.selected = '';
    const selected = ui.selected;
    const edges = B.allEdges(d).filter((e) => pos[e.from] && pos[e.to]);
    const related = new Set();
    if (selected) {
      related.add(selected);
      edges.forEach((e) => { if (e.from === selected || e.to === selected) { related.add(e.from); related.add(e.to); } });
    }

    const typeColors = { cause: '#c96050', enable: '#5aa087', sequence: '#8f8577' };
    const defs = '<defs>' + ['cause', 'enable', 'sequence'].map((k) =>
      '<marker id="g-arrow-' + k + '" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="' + typeColors[k] + '"/></marker>'
    ).join('') + '</defs>';

    const colRects = layout.cols.map((c) =>
      '<rect class="g-col" x="' + (c.x - 16) + '" y="16" width="' + (NODE_W + 32) + '" height="' + (layout.H - 32) + '" rx="18"/>' +
      '<text class="g-col-title" x="' + c.x + '" y="42">' + esc(c.phase.short || c.phase.name) + '</text>' +
      '<text class="g-col-count" x="' + (c.x + NODE_W) + '" y="42" text-anchor="end">' + c.events.length + ' 起</text>'
    ).join('');

    const edgesSvg = edges.map((edge) => {
      const a = pos[edge.from], b = pos[edge.to];
      const geo = edgeGeometry(a, b);
      const isActive = selected && (edge.from === selected || edge.to === selected);
      const faded = selected && !isActive;
      const cls = 'g-edge g-edge-' + edge.type + (isActive ? ' is-active' : '') + (faded ? ' is-faded' : '');
      const showLabel = (ui.labels || isActive) && edge.label;
      const label = showLabel ? '<text class="g-edge-label" x="' + geo.mx.toFixed(1) + '" y="' + geo.my.toFixed(1) + '" text-anchor="middle">' + esc(U.truncate(edge.label, 12)) + '</text>' : '';
      return '<g class="' + cls + '" data-from="' + esc(edge.from) + '" data-to="' + esc(edge.to) + '"><path class="g-edge-line" d="' + geo.d + '" marker-end="url(#g-arrow-' + edge.type + ')"/>' + label + '</g>';
    }).join('');

    const nodesSvg = layout.cols.map((c) => c.events.map((ev) => {
      const p = pos[ev.id];
      const lines = wrapTitle(ev.title, 12);
      const isSel = ev.id === selected;
      const isDim = selected && !related.has(ev.id);
      const cls = 'g-node' + (isSel ? ' is-selected' : '') + (isDim ? ' is-dimmed' : '');
      const chap = ev.chapterNo ? '第' + ev.chapterNo + '章' : '章节未定';
      const titleEls = lines.length <= 1
        ? '<text class="g-node-title" x="24" y="46">' + esc(lines[0] || '') + '</text>'
        : '<text class="g-node-title" x="24" y="38">' + esc(lines[0]) + '</text><text class="g-node-title" x="24" y="54">' + esc(lines[1]) + '</text>';
      return '<g class="' + cls + '" data-node="' + esc(ev.id) + '" transform="translate(' + p.x + ' ' + p.y + ')" tabindex="0" role="button" aria-label="' + esc(ev.code + ' ' + ev.title) + '">' +
        '<rect class="g-node-bg" width="' + NODE_W + '" height="' + NODE_H + '" rx="12"/>' +
        '<rect x="10" y="9" width="5" height="' + (NODE_H - 18) + '" rx="2.5" fill="' + esc(c.phase.color) + '"/>' +
        '<text class="g-node-code" x="24" y="21">' + esc(ev.code) + ' · ' + esc(chap) + '</text>' +
        titleEls +
        '<circle cx="' + (NODE_W - 16) + '" cy="17" r="4" fill="' + graphStatusColor(ev.status) + '"/>' +
      '</g>';
    }).join('')).join('');

    const svgHtml = '<svg id="graph-svg" xmlns="http://www.w3.org/2000/svg" aria-label="事件因果图">' +
      defs +
      '<g id="g-viewport">' + colRects + edgesSvg + nodesSvg + '</g>' +
    '</svg>';

    let infoHtml = '';
    if (selected) {
      const selEv = B.eventOf(d, selected);
      const ph = B.phaseOf(d, selEv.phase);
      const outs = edges.filter((e) => e.from === selected);
      const ins = edges.filter((e) => e.to === selected);
      const linkList = (list, dir) => list.length ? list.map((e) => {
        const other = B.eventOf(d, dir === 'out' ? e.to : e.from);
        return '<a class="gi-link" href="#/event/' + encodeURIComponent(other.id) + '"><span class="gi-code mono">' + esc(other.code) + '</span><span>' + esc(U.truncate(other.title, 15)) + '</span></a>';
      }).join('') : '<span class="muted">无</span>';
      infoHtml = '<div class="graph-info" id="graph-info">' +
        '<div class="gi-head"><div><span class="ref-code">' + esc(selEv.code) + '</span> ' + UI.eventStatus(selEv.status) + '</div><button class="icon-btn gi-close" id="g-info-close" type="button" aria-label="关闭">' + ic('close', 16) + '</button></div>' +
        '<h4>' + esc(selEv.title) + '</h4>' +
        '<p class="gi-meta">' + esc(ph.short) + ' · ' + esc(selEv.chapter || '章节未定') + ' · ' + esc(selEv.time || '时间未定') + '</p>' +
        '<p class="gi-summary">' + esc(U.truncate(selEv.summary || '', 88)) + '</p>' +
        '<div class="gi-links"><div class="gi-label">由此引发 / 衔接</div>' + linkList(outs, 'out') + '<div class="gi-label">由何而来</div>' + linkList(ins, 'in') + '</div>' +
        '<a class="btn btn-primary btn-sm gi-open" href="#/event/' + encodeURIComponent(selEv.id) + '">' + ic('arrowUpRight', 14) + ' 打开事件档案</a>' +
      '</div>';
    }

    const threadOpts = '<option value="">全部故事线</option>' + d.threads.map((t) => '<option value="' + esc(t.id) + '"' + (t.id === ui.thread ? ' selected' : '') + '>' + esc(t.name) + '</option>').join('');
    const statusOpts = '<option value="">全部状态</option>' + Object.keys(UI.EVENT_STATUS).map((k) => '<option value="' + k + '"' + (k === ui.status ? ' selected' : '') + '>' + esc(UI.EVENT_STATUS[k].short) + '</option>').join('');

    const html =
      '<div class="toolbar card graph-toolbar">' +
        '<div class="toolbar-selects">' +
          '<select id="g-thread" aria-label="按故事线筛选">' + threadOpts + '</select>' +
          '<select id="g-status" aria-label="按状态筛选">' + statusOpts + '</select>' +
        '</div>' +
        '<label class="check-inline"><input type="checkbox" id="g-labels"' + (ui.labels ? ' checked' : '') + '><span>显示连线说明</span></label>' +
        '<div class="toolbar-actions">' +
          '<button class="btn btn-ghost btn-sm" id="g-zoom-out" type="button" aria-label="缩小">' + ic('zoomOut', 16) + '</button>' +
          '<button class="btn btn-ghost btn-sm" id="g-zoom-in" type="button" aria-label="放大">' + ic('zoomIn', 16) + '</button>' +
          '<button class="btn btn-secondary btn-sm" id="g-fit" type="button">' + ic('fit', 15) + ' 适配画布</button>' +
        '</div>' +
      '</div>' +
      '<div class="graph-wrap card">' +
        '<div class="graph-canvas" id="graph-canvas">' + svgHtml + infoHtml +
          (visible.length ? '' : '<div class="graph-empty">' + UI.empty('当前筛选条件下没有可显示的事件。', 'graph') + '</div>') +
        '</div>' +
        '<div class="graph-legend">' +
          '<span class="legend-item"><i class="legend-line lg-cause"></i>' + UI.LINK_TYPES.cause.label + '</span>' +
          '<span class="legend-item"><i class="legend-line lg-enable"></i>' + UI.LINK_TYPES.enable.label + '</span>' +
          '<span class="legend-item"><i class="legend-line lg-sequence"></i>' + UI.LINK_TYPES.sequence.label + '</span>' +
          '<span class="legend-sep"></span>' +
          '<span class="legend-item"><i class="legend-dot" style="background:#d8a657"></i>作者稿</span>' +
          '<span class="legend-item"><i class="legend-dot" style="background:#6d94b8"></i>方向已定</span>' +
          '<span class="legend-item"><i class="legend-dot" style="background:#8c8374"></i>节奏建议</span>' +
          '<span class="legend-item"><i class="legend-dot" style="background:#5aa087"></i>已确认</span>' +
          '<span class="legend-hint">滚轮缩放 · 拖动画布 · 点击节点看关系 · 双击打开事件 · 共 ' + visible.length + ' 个节点 / ' + edges.length + ' 条连线</span>' +
        '</div>' +
      '</div>';

    return {
      title: '因果图', subtitle: '把事件连成因果链：谁推动、改变了什么、又引向哪里',
      html: html,
      mount: function (rootEl) {
        const svg = rootEl.querySelector('#graph-svg');
        const viewport = rootEl.querySelector('#g-viewport');
        if (!svg || !viewport) return;
        let t = gT;
        function fit() {
          const rect = svg.getBoundingClientRect();
          const rw = rect.width || 900, rh = rect.height || 520;
          const k = Math.min(rw / gSize.W, rh / gSize.H) * 0.94;
          const kk = Math.min(k, 1.25);
          t = { k: kk, x: (rw - gSize.W * kk) / 2, y: (rh - gSize.H * kk) / 2 };
        }
        function apply() {
          if (!t) return;
          viewport.setAttribute('transform', 'translate(' + t.x.toFixed(1) + ' ' + t.y.toFixed(1) + ') scale(' + t.k.toFixed(3) + ')');
          gT = t;
        }
        if (!t) fit();
        apply();

        function zoomAt(factor, cx, cy) {
          const k2 = U.clamp(t.k * factor, 0.3, 2.8);
          const ratio = k2 / t.k;
          t.x = cx - (cx - t.x) * ratio;
          t.y = cy - (cy - t.y) * ratio;
          t.k = k2;
          apply();
        }
        function zoomCenter(factor) {
          const rect = svg.getBoundingClientRect();
          zoomAt(factor, rect.width / 2, rect.height / 2);
        }

        svg.addEventListener('wheel', (e) => {
          e.preventDefault();
          const rect = svg.getBoundingClientRect();
          const cx = e.clientX - rect.left, cy = e.clientY - rect.top;
          zoomAt(Math.exp(-e.deltaY * 0.0015), cx, cy);
        }, { passive: false });

        let drag = null;
        svg.addEventListener('pointerdown', (e) => {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          const node = e.target.closest ? e.target.closest('.g-node') : null;
          drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: t.x, oy: t.y, moved: false, nodeId: node ? node.getAttribute('data-node') : null };
          try { svg.setPointerCapture(e.pointerId); } catch (err) {}
        });
        svg.addEventListener('pointermove', (e) => {
          if (!drag || e.pointerId !== drag.id) return;
          const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
          if (Math.abs(dx) + Math.abs(dy) > 5) drag.moved = true;
          if (drag.moved) {
            e.preventDefault();
            t.x = drag.ox + dx; t.y = drag.oy + dy;
            apply();
          }
        });
        function endDrag(e) {
          if (!drag || e.pointerId !== drag.id) return;
          const dd = drag; drag = null;
          try { svg.releasePointerCapture(e.pointerId); } catch (err) {}
          if (dd.moved) return;
          if (dd.nodeId) {
            const now = Date.now();
            if (lastNodeClick.id === dd.nodeId && now - lastNodeClick.t < 450) {
              lastNodeClick = { id: '', t: 0 };
              ctx.navigate('#/event/' + encodeURIComponent(dd.nodeId));
              return;
            }
            lastNodeClick = { id: dd.nodeId, t: now };
            ui.selected = dd.nodeId;
            ctx.render();
          } else if (ui.selected) {
            ui.selected = '';
            ctx.render();
          }
        }
        svg.addEventListener('pointerup', endDrag);
        svg.addEventListener('pointercancel', () => { drag = null; });
        svg.addEventListener('dblclick', (e) => {
          const node = e.target.closest ? e.target.closest('.g-node') : null;
          if (node) ctx.navigate('#/event/' + encodeURIComponent(node.getAttribute('data-node')));
        });
        svg.addEventListener('keydown', (e) => {
          const node = e.target.closest ? e.target.closest('.g-node') : null;
          if (!node) return;
          if (e.key === 'Enter') {
            e.preventDefault();
            const nid = node.getAttribute('data-node');
            if (ui.selected === nid) ctx.navigate('#/event/' + encodeURIComponent(nid));
            else { ui.selected = nid; ctx.render(); }
          }
        });

        const zIn = rootEl.querySelector('#g-zoom-in'); if (zIn) zIn.addEventListener('click', () => zoomCenter(1.22));
        const zOut = rootEl.querySelector('#g-zoom-out'); if (zOut) zOut.addEventListener('click', () => zoomCenter(1 / 1.22));
        const fitBtn = rootEl.querySelector('#g-fit'); if (fitBtn) fitBtn.addEventListener('click', () => { fit(); apply(); });
        const thSel = rootEl.querySelector('#g-thread'); if (thSel) thSel.addEventListener('change', (e) => { ui.thread = e.target.value; ui.selected = ''; ctx.render(); });
        const stSel = rootEl.querySelector('#g-status'); if (stSel) stSel.addEventListener('change', (e) => { ui.status = e.target.value; ui.selected = ''; ctx.render(); });
        const lab = rootEl.querySelector('#g-labels'); if (lab) lab.addEventListener('change', (e) => { ui.labels = e.target.checked; ctx.render(); });
        const infoClose = rootEl.querySelector('#g-info-close'); if (infoClose) infoClose.addEventListener('click', () => { ui.selected = ''; ctx.render(); });
      }
    };
  };

  // ============================================================
  // Threads
  // ============================================================
  Views.threads = function (ctx) {
    const d = ctx.data;
    const ui = ctx.ui.threads || (ctx.ui.threads = { tab: 'cards' });
    const tab = ui.tab || 'cards';

    const tabsHtml = '<div class="tab-row">' +
      [['cards', '故事线总览'], ['matrix', '故事线矩阵'], ['chars', '角色出场矩阵']].map((x) =>
        '<button type="button" class="tab-btn' + (tab === x[0] ? ' is-active' : '') + '" data-th-tab="' + x[0] + '">' + x[1] + '</button>'
      ).join('') + '</div>';

    let content = '';
    if (tab === 'cards') {
      const cards = d.threads.map((t) => {
        const evs = (t.eventIds || []).map((id) => B.eventOf(d, id)).filter(Boolean).sort((a, b) => (a.order || 0) - (b.order || 0));
        const chars = (t.characterIds || []).map((id) => UI.charChip(d, id)).join('');
        const assocStories = (t.storyIds || []).map((id) => (d.stories || []).find((s) => s.id === id)).filter(Boolean);
        return '<article class="thread-card" style="--accent:' + esc(t.color) + '">' +
          '<div class="thread-card-head"><div class="thread-title"><span class="badge bd-gray">' + esc(t.typeLabel || t.type) + '</span><h3>' + esc(t.name) + '</h3></div>' +
            '<div class="thread-actions"><button class="icon-btn" type="button" data-edit-thread="' + esc(t.id) + '" title="编辑故事线" aria-label="编辑故事线">' + ic('edit', 16) + '</button><button class="icon-btn danger" type="button" data-del-thread="' + esc(t.id) + '" title="删除故事线" aria-label="删除故事线">' + ic('trash', 16) + '</button></div>' +
          '</div>' +
          '<p class="thread-summary">' + esc(t.summary || '') + '</p>' +
          '<div class="thread-status">' + ic('compass', 14) + ' ' + esc(t.status || '') + '</div>' +
          '<div class="thread-events">' + (evs.length ? evs.map((e) => '<a class="thread-ev" href="#/event/' + encodeURIComponent(e.id) + '"><em class="mono">' + esc(e.code) + '</em> ' + esc(U.truncate(e.title, 14)) + '</a>').join('') : '<span class="muted">尚未关联事件</span>') + '</div>' +
          (t.authorNote ? UI.layerBox({ kind: 'truth', label: '作者备注 · 因果与不可写崩', text: t.authorNote }) : '') +
          (t.readerNote ? UI.layerBox({ kind: 'reader', label: '读者视角', text: t.readerNote }) : '') +
          (assocStories.length ? '<div class="thread-chars"><span class="muted">关联故事</span><div class="chip-row">' + assocStories.map((s) => '<span class="tag">' + esc(s.title) + '</span>').join('') + '</div></div>' : '') +
          (chars ? '<div class="thread-chars"><span class="muted">关联角色</span><div class="chip-row">' + chars + '</div></div>' : '') +
        '</article>';
      }).join('');
      content = '<div class="threads-grid">' + (cards || '<div class="card">' + UI.empty('还没有故事线', 'threads') + '</div>') + '</div>';
    } else if (tab === 'matrix') {
      const events = d.events.slice().sort((a, b) => (a.order || 0) - (b.order || 0));
      let rows = '';
      for (const p of d.phases) {
        const list = events.filter((e) => e.phase === p.id);
        if (!list.length) continue;
        rows += '<tr class="matrix-group"><td colspan="' + (d.threads.length + 1) + '"><span class="dot" style="background:' + esc(p.color) + '"></span>' + esc(p.full || p.name) + '</td></tr>';
        for (const e of list) {
          rows += '<tr><td class="matrix-event"><a href="#/event/' + encodeURIComponent(e.id) + '"><em class="mono">' + esc(e.code) + '</em> ' + esc(e.title) + '</a></td>' +
            d.threads.map((t) => {
              const on = (e.threads || []).includes(t.id);
              return '<td class="m-cell"><button type="button" class="m-toggle' + (on ? ' on' : '') + '" data-matrix-event="' + esc(e.id) + '" data-matrix-thread="' + esc(t.id) + '" style="--accent:' + esc(t.color) + '" aria-pressed="' + (on ? 'true' : 'false') + '" title="' + esc((on ? '移出：' : '加入：') + t.name + ' / ' + e.title) + '"><span></span></button></td>';
            }).join('') + '</tr>';
        }
      }
      const head = '<tr><th class="sticky-col">事件</th>' + d.threads.map((t) => '<th class="m-th"><span class="dot" style="background:' + esc(t.color) + '"></span>' + esc(t.name) + '<em>' + (t.eventIds || []).length + '</em></th>').join('') + '</tr>';
      content = '<div class="card section-card"><div class="table-scroll"><table class="matrix"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div>' +
        '<p class="muted table-hint">点击圆点即可把事件加入或移出对应故事线；改动立即保存到本地。</p></div>';
    } else {
      const chars = d.characters.filter(WB.isCharacterTracked);
      const events = d.events.slice().sort((a, b) => (a.order || 0) - (b.order || 0));
      let rows = '';
      for (const p of d.phases) {
        const list = events.filter((e) => e.phase === p.id);
        if (!list.length) continue;
        rows += '<tr class="matrix-group"><td colspan="' + (chars.length + 1) + '"><span class="dot" style="background:' + esc(p.color) + '"></span>' + esc(p.full || p.name) + '</td></tr>';
        for (const e of list) {
          rows += '<tr><td class="matrix-event"><a href="#/event/' + encodeURIComponent(e.id) + '"><em class="mono">' + esc(e.code) + '</em> ' + esc(e.title) + '</a></td>' +
            chars.map((c) => {
              const parts = (e.participants || []).filter((x) => x.characterId === c.id);
              const purposes = (e.purposes || []).filter((x) => x.actorId === c.id);
              const hasPart = parts.length > 0, hasPurp = purposes.length > 0;
              if (!hasPart && !hasPurp) return '<td class="m-cell"><span class="m-empty">·</span></td>';
              const secret = parts.some((x) => x.secret);
              const cls = 'm-char-dot' + (hasPart && hasPurp ? ' both' : hasPart ? ' part' : ' actor') + (secret ? ' secret' : '');
              const tips = [];
              purposes.forEach((x) => tips.push('目的：' + (x.goal || '')));
              parts.forEach((x) => tips.push((x.role || '参与') + (x.secret ? '（隐秘）' : '') + '：' + (x.action || '')));
              return '<td class="m-cell"><span class="' + cls + '" style="--c:' + esc(c.color) + '" title="' + esc(c.name + ' — ' + tips.join(' / ')) + '"></span></td>';
            }).join('') + '</tr>';
        }
      }
      const head = '<tr><th class="sticky-col">事件</th>' + chars.map((c) => '<th class="m-char-head"><span class="dot" style="background:' + esc(c.color) + '"></span>' + esc(c.name) + '</th>').join('') + '</tr>';
      content = '<div class="card section-card"><div class="table-scroll"><table class="matrix matrix-char"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div>' +
        '<div class="matrix-legend"><span><i class="m-char-dot both" style="--c:#9a8f7e"></i> 参与并推动</span><span><i class="m-char-dot part" style="--c:#9a8f7e"></i> 参与者</span><span><i class="m-char-dot actor" style="--c:#9a8f7e"></i> 目的推动者</span><span><i class="m-char-dot part secret" style="--c:#9a8f7e"></i> 隐秘参与</span><span class="muted">悬停圆点可看具体动作与动机</span></div></div>';
    }

    const html =
      '<div class="toolbar card">' + tabsHtml +
        '<div class="toolbar-actions"><button class="btn btn-primary btn-sm" id="thread-new" type="button">' + ic('plus', 15) + ' 新建故事线</button></div>' +
      '</div>' + content;

    return {
      title: '故事线', subtitle: '主线、支线、暗线与人物线如何交错推进',
      html: html,
      mount: function (rootEl) {
        rootEl.querySelectorAll('[data-th-tab]').forEach((btn) => btn.addEventListener('click', () => { ui.tab = btn.dataset.thTab; ctx.render(); }));
        const newBtn = rootEl.querySelector('#thread-new');
        if (newBtn) newBtn.addEventListener('click', () => WB.Edit.thread(null));
        rootEl.addEventListener('click', async (e) => {
          const editBtn = e.target.closest('[data-edit-thread]');
          if (editBtn) {
            const t = B.threadOf(ctx.data, editBtn.dataset.editThread);
            if (t) WB.Edit.thread(t);
            return;
          }
          const delBtn = e.target.closest('[data-del-thread]');
          if (delBtn) {
            const t = B.threadOf(ctx.data, delBtn.dataset.delThread);
            if (!t) return;
            const ok = await UI.confirm({ title: '删除故事线', message: '确定删除故事线「' + t.name + '」？', detail: '删除后，事件仍会保留，只是不再归入这条故事线。', confirmText: '删除故事线', danger: true });
            if (!ok) return;
            WB.Store.deleteThread(t.id);
            UI.toast('故事线已删除', 'info');
            return;
          }
          const toggle = e.target.closest('[data-matrix-event]');
          if (toggle && toggle.dataset.matrixThread) {
            WB.Store.toggleEventThread(toggle.dataset.matrixEvent, toggle.dataset.matrixThread);
          }
        });
      }
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
