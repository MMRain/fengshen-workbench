(function (root) {
  'use strict';
  const WB = root.WB = root.WB || {};
  const UI = WB.UI, U = WB.U, esc = U.esc, ic = UI.ic;
  const Views = WB.Views = WB.Views || {};

  function conflictChoice(message) {
    return new Promise((resolve) => {
      let done = false;
      const finish = (v) => { if (done) return; done = true; UI.closeModal(); resolve(v); };
      UI.modal({
        title: '远端与本地都有改动',
        subtitle: '为避免覆盖另一边的修改，推送已暂停',
        size: 'md',
        body: '<p class="confirm-msg">' + esc(message) + '</p>' +
          '<ul class="conflict-list">' +
            '<li><strong>拉取远端覆盖本地</strong>：用 GitHub 上的数据替换当前浏览器数据，本地未推送的改动会丢失。</li>' +
            '<li><strong>强制覆盖远端</strong>：用当前浏览器数据替换 GitHub 上的数据，远端较新的修改会丢失。</li>' +
          '</ul>',
        footer: '<button class="btn btn-ghost" type="button" id="cf-cancel">取消</button><button class="btn btn-danger" type="button" id="cf-force">' + ic('warning', 15) + ' 强制覆盖远端</button><button class="btn btn-primary" type="button" id="cf-pull">' + ic('download', 15) + ' 拉取远端覆盖本地</button>',
        onClose: () => finish('cancel')
      });
      document.getElementById('cf-cancel').addEventListener('click', () => finish('cancel'));
      document.getElementById('cf-force').addEventListener('click', () => finish('force'));
      document.getElementById('cf-pull').addEventListener('click', () => finish('pull'));
    });
  }

  Views.data = function (ctx) {
    const Store = WB.Store;
    const d = ctx.data;
    const hasData = Boolean(d);
    const meta = Store.meta || {};
    const cfg = Store.config || {};
    const ui = ctx.ui.data || (ctx.ui.data = { busy: '', lastError: '' });
    const busy = ui.busy || '';
    const status = Store.syncStatus();
    const remote = Store.remote;
    const tokenSet = Boolean(cfg.token);
    const hasSeed = Boolean(root.STORY_SEED && Array.isArray(root.STORY_SEED.events));
    const dataPath = Store.dataPath();

    function syncFormToConfig(rootEl) {
      if (!rootEl) return;
      const g = (sel) => { const el = rootEl.querySelector(sel); return el ? String(el.value || '').trim() : ''; };
      const patch = {};
      [['#data-owner', 'owner'], ['#data-repo', 'repo'], ['#data-branch', 'branch'], ['#data-dir', 'dataDir']].forEach((pair) => {
        const el = rootEl.querySelector(pair[0]);
        if (el) patch[pair[1]] = String(el.value || '').trim();
      });
      const tokEl = rootEl.querySelector('#data-token');
      const tok = tokEl ? String(tokEl.value || '').trim() : '';
      if (tok) patch.token = tok;
      Store.setConfig(patch);
    }

    async function doPull(rootEl) {
      syncFormToConfig(rootEl);
      ui.busy = '正在拉取远端数据…'; ui.lastError = '';
      ctx.render();
      try {
        const res = await Store.pullRemote();
        UI.toast('已拉取远端数据：' + res.events + ' 起事件');
      } catch (err) {
        ui.lastError = err && err.message ? err.message : String(err);
        UI.toast(ui.lastError, 'err');
      }
      ui.busy = '';
      if (WB.App && WB.App.updateChrome) WB.App.updateChrome();
      ctx.render();
    }

    async function doPush(rootEl, force) {
      if (force) {
        const ok = await UI.confirm({ title: '强制覆盖远端', message: '确定用当前本地数据覆盖 GitHub 数据仓库？', detail: '远端的 ' + dataPath + ' 会被直接替换，本页面无法撤销这次覆盖。', confirmText: '强制覆盖远端', danger: true });
        if (!ok) return;
      }
      syncFormToConfig(rootEl);
      ui.busy = force ? '正在强制推送…' : '正在推送到 GitHub…'; ui.lastError = '';
      ctx.render();
      try {
        await Store.pushRemote({ force: Boolean(force) });
        ui.busy = '';
        UI.toast(force ? '已强制覆盖远端数据' : '已推送到 GitHub 数据仓库');
        if (WB.App && WB.App.updateChrome) WB.App.updateChrome();
        ctx.render();
        return;
      } catch (err) {
        ui.busy = '';
        if (WB.App && WB.App.updateChrome) WB.App.updateChrome();
        ctx.render();
        if (!force && (WB.isGitHubConflict(err) || err.code === 'remote_changed' || err.code === 'conflict')) {
          const choice = await conflictChoice(err.message || '远端已有更新');
          if (choice === 'pull') {
            const ok = await UI.confirm({ title: '拉取远端覆盖本地', message: '本地尚未推送的改动将丢失，确定拉取远端数据？', confirmText: '拉取远端', danger: true });
            if (ok) await doPull(rootEl);
          } else if (choice === 'force') {
            await doPush(rootEl, true);
          }
          return;
        }
        ui.lastError = err && err.message ? err.message : String(err);
        UI.toast(ui.lastError, 'err');
        ctx.render();
      }
    }

    async function runAction(rootEl, label, fn) {
      syncFormToConfig(rootEl);
      ui.busy = label + '…'; ui.lastError = '';
      ctx.render();
      try {
        const msg = await fn();
        if (msg) UI.toast(msg, 'ok');
      } catch (err) {
        ui.lastError = err && err.message ? err.message : String(err);
        UI.toast(ui.lastError, 'err');
      }
      ui.busy = '';
      if (WB.App && WB.App.updateChrome) WB.App.updateChrome();
      ctx.render();
    }

    function metaRow(label, value) {
      return '<div class="kv"><span>' + esc(label) + '</span><strong>' + value + '</strong></div>';
    }
    function shortSha(sha) { return sha ? String(sha).slice(0, 8) : '—'; }

    // ---------- onboarding / no data ----------
    const onboarding = !hasData ? '<section class="card callout-card onboarding">' +
      '<div class="callout-icon">' + ic('cloud', 24) + '</div>' +
      '<div><h3>尚未载入剧情数据</h3>' +
      '<p>为避免剧透，公开部署的页面<strong>不包含任何剧情文件</strong>。请任选一种方式载入：</p>' +
      '<ol class="step-list"><li>在下方填写你的 GitHub 配置并点击<strong>拉取远端数据</strong>。</li><li>也可以从本地导入 JSON 备份，或先创建空白作品再逐步整理。</li></ol>' +
      '<p class="muted">公开部署不会附带作品数据或本地种子内容。</p></div></section>' : '';

    // ---------- local card ----------
    const localStats = hasData ? '<div class="mini-stat-row">' +
      '<div class="mini-stat"><strong>' + d.events.length + '</strong><span>事件</span></div>' +
      '<div class="mini-stat"><strong>' + d.characters.length + '</strong><span>角色</span></div>' +
      '<div class="mini-stat"><strong>' + d.threads.length + '</strong><span>故事线</span></div>' +
      '<div class="mini-stat"><strong>' + d.world.length + '</strong><span>世界观 / 设定</span></div>' +
      '<div class="mini-stat"><strong>' + d.openQuestions.length + '</strong><span>待定问题</span></div>' +
    '</div>' : '';
    const storageWarn = (!Store.lastPersistOk) ? '<div class="alert alert-warn">' + ic('warning', 16) + ' <div><strong>浏览器本地存储写入失败。</strong>可能是隐私模式、存储空间不足或浏览器禁用了 LocalStorage。当前改动只保存在内存中，请立刻导出 JSON 或推送到 GitHub。</div></div>' : '';
    const lastErrorHtml = ui.lastError ? '<div class="alert alert-error">' + ic('warning', 16) + ' <div><strong>最近一次操作失败：</strong>' + esc(ui.lastError) + '</div></div>' : '';

    const localCard = '<section class="card section-card">' +
      UI.sectionHead('本地数据与备份', '未启用远端同步时，所有修改只保存在当前浏览器') +
      storageWarn + lastErrorHtml + localStats +
      '<div class="kv-grid">' +
        metaRow('当前数据来源', esc(Store.storageLabel())) +
        metaRow('本地最后保存', esc(U.fmtDateTime(meta.savedAt))) +
        metaRow('未推送改动', meta.dirty ? '<span class="badge bd-orange">有改动未推送</span>' : '<span class="badge bd-green">无未推送改动</span>') +
        metaRow('最近拉取远端', esc(U.fmtDateTime(meta.lastPulledAt))) +
        metaRow('最近推送远端', esc(U.fmtDateTime(meta.lastPushedAt))) +
      '</div>' +
      '<div class="btn-row">' +
        '<button class="btn btn-secondary btn-sm" id="data-export" type="button"' + (hasData ? '' : ' disabled') + '>' + ic('download', 15) + ' 导出 JSON 备份</button>' +
        '<button class="btn btn-secondary btn-sm" id="data-import" type="button">' + ic('upload', 15) + ' 导入 JSON</button>' +
        (hasSeed ? '<button class="btn btn-ghost btn-sm btn-danger-text" id="data-reset-seed" type="button"' + (hasData ? '' : ' disabled') + '>' + ic('refresh', 15) + ' 重置为种子数据</button>' : '') +
        '<input type="file" id="data-import-file" accept="application/json,.json" hidden>' +
      '</div>' +
      '<p class="muted small">导入或重置只会修改当前浏览器数据，不会自动推送远端；确认无误后再点击推送。导出的 JSON 可能包含作品内容，请妥善保管，不要提交到公开仓库。</p>' +
    '</section>';

    // ---------- github card ----------
    const remoteInfo = (remote && remote.info) ? '<div class="remote-info">' +
      '<span class="badge bd-' + (remote.info.isPrivate ? 'green' : 'red') + '">' + (remote.info.isPrivate ? '私有仓库' : '公开仓库 · 注意剧透') + '</span>' +
      '<span class="badge bd-' + (remote.info.canPush ? 'green' : 'red') + '">' + (remote.info.canPush ? '有写入权限' : '无写入权限') + '</span>' +
      '<span class="muted">' + esc(remote.info.fullName || '') + ' · 默认分支 ' + esc(remote.info.defaultBranch || '') + '</span>' +
    '</div>' : '';
    const remoteStatus = remote ? (remote.error ? '<span class="badge bd-red">检查失败</span>' : (remote.exists ? '<span class="badge bd-gold">远端已有数据文件</span> sha ' + esc(shortSha(remote.sha)) : '<span class="badge bd-gray">远端还没有数据文件</span>')) : '<span class="badge bd-gray">尚未检查</span>';

    const githubCard = '<section class="card section-card">' +
      UI.sectionHead('GitHub 数据仓库同步', '页面代码公开、数据私有：数据通过 GitHub Contents API 读写你的私有数据仓库',
        '<span class="sync-pill tone-' + esc(status.tone) + '"><i class="dot"></i>' + esc(status.label) + '</span>') +
      '<div class="sync-banner tone-' + esc(status.tone) + '"><strong>' + esc(status.label) + '</strong><span>' + esc(status.hint || '') + '</span></div>' +
      '<div class="ed-grid ed-grid-2">' +
        '<label class="fld"><span class="fld-label">GitHub 用户名 / 组织</span><input id="data-owner" type="text" value="' + esc(cfg.owner || '') + '" placeholder="GitHub 所有者" autocomplete="off" spellcheck="false"></label>' +
        '<label class="fld"><span class="fld-label">私有数据仓库名</span><input id="data-repo" type="text" value="' + esc(cfg.repo || '') + '" placeholder="你的私有数据仓库" autocomplete="off" spellcheck="false"></label>' +
        '<label class="fld"><span class="fld-label">分支</span><input id="data-branch" type="text" value="' + esc(cfg.branch || 'main') + '" placeholder="main" autocomplete="off" spellcheck="false"></label>' +
        '<label class="fld"><span class="fld-label">数据目录</span><input id="data-dir" type="text" value="' + esc(cfg.dataDir || 'data') + '" placeholder="data" autocomplete="off" spellcheck="false"></label>' +
        '<div class="fld span-2"><span class="fld-label">GitHub Personal Access Token ' + (tokenSet ? '<span class="badge bd-green">已保存在本浏览器</span>' : '<span class="badge bd-gray">未配置</span>') + '</span>' +
          '<div class="token-field"><input id="data-token" type="password" autocomplete="off" spellcheck="false" placeholder="' + (tokenSet ? '已保存 Token；留空保持不变，输入新值可替换' : '粘贴 fine-grained PAT（仅对该数据仓库开放 Contents 读写）') + '"><button class="btn btn-ghost btn-sm" type="button" id="data-toggle-token">显示</button></div>' +
          '<span class="fld-hint">Token 只保存在当前浏览器的 LocalStorage，不会写入页面代码或提交到 Git。建议使用仅授权目标私有数据仓库、权限为 Contents: Read and write 的 fine-grained token。</span>' +
        '</div>' +
      '</div>' +
      '<div class="data-path-line">' + ic('cloud', 14) + ' 数据文件路径：<code>' + esc((cfg.owner || 'owner') + '/' + (cfg.repo || 'repo') + '@' + (cfg.branch || 'main') + ':' + dataPath) + '</code></div>' +
      '<div class="kv-grid">' +
        '<div class="kv"><span>远端状态</span><strong>' + remoteStatus + '</strong></div>' +
        '<div class="kv"><span>最近检查</span><strong>' + esc(U.fmtDateTime(remote && remote.checkedAt || meta.remoteCheckedAt)) + '</strong></div>' +
        '<div class="kv"><span>本地同步基线</span><strong>' + (meta.remoteSha ? '<code>' + esc(shortSha(meta.remoteSha)) + '</code>' : '尚未与远端同步') + '</strong></div>' +
      '</div>' + remoteInfo +
      '<div class="btn-row">' +
        '<button class="btn btn-primary btn-sm" id="data-save-config" type="button"' + (busy ? ' disabled' : '') + '>' + ic('save', 15) + ' 保存配置</button>' +
        '<button class="btn btn-secondary btn-sm" id="data-check" type="button"' + (busy ? ' disabled' : '') + '>' + ic('sync', 15) + ' 测试连接 / 检查远端</button>' +
        '<button class="btn btn-secondary btn-sm" id="data-pull" type="button"' + (busy ? ' disabled' : '') + '>' + ic('download', 15) + ' 拉取远端</button>' +
        '<button class="btn btn-primary btn-sm" id="data-push" type="button"' + (busy || !hasData ? ' disabled' : '') + '>' + ic('upload', 15) + ' 推送到 GitHub</button>' +
        (tokenSet ? '<button class="btn btn-ghost btn-sm btn-danger-text" id="data-clear-token" type="button"' + (busy ? ' disabled' : '') + '>清除 Token</button>' : '') +
      '</div>' +
      (busy ? '<div class="busy-line">' + ic('sync', 15) + ' ' + esc(busy) + '</div>' : '') +
      '<p class="muted small">推送前会自动检查远端是否已有更新；若远端与本地上次同步后都有改动，会暂停并让你选择“拉取远端”或“强制覆盖远端”。</p>' +
    '</section>';

    // ---------- guide ----------
    const guide = '<section class="card section-card">' +
      '<details class="guide-details" open><summary>' + ic('book', 17) + ' 部署到 GitHub（公开页面 + 私有数据）</summary>' +
        '<ol class="step-list">' +
          '<li><strong>公开页面仓库</strong>：只上传 <code>index.html</code>、<code>css/</code>、<code>js/</code>（以及 <code>.nojekyll</code>、<code>README.md</code>）。<strong>不要上传</strong> <code>data/</code>、<code>tools/</code>——真实剧情会泄露。</li>' +
          '<li><strong>私有数据仓库</strong>：使用一个保持私有的仓库存放作品 JSON；如远端尚无数据文件，可由本页面首次推送时创建。</li>' +
          '<li><strong>开启 GitHub Pages</strong>：在公开页面仓库 Settings → Pages 选择从 <code>main</code> 分支根目录部署，打开 <code>https://用户名.github.io/页面仓库名/</code>。</li>' +
          '<li><strong>创建 fine-grained PAT</strong>：GitHub Settings → Developer settings → Personal access tokens → Fine-grained tokens。Repository access 只选私有数据仓库，Repository permissions 仅给 <code>Contents: Read and write</code>。</li>' +
          '<li><strong>连接并同步</strong>：在部署后的页面打开「数据与同步」，填写数据仓库与 Token，点击“检查远端”→ 若远端为空，先在本机用“重置为种子数据”载入初始数据后“推送到 GitHub”。换设备后只需 Token + 拉取。</li>' +
        '</ol>' +
        '<p class="muted small">公开页面仓库不应包含剧情数据、访问令牌或本地备份；请分别检查页面发布目标与数据仓库的可见性。</p>' +
        '<p class="muted small">安全提醒：Token 存在浏览器本地，公共电脑请用后清除；不要把带 Token 的快捷链接发给别人；私有数据仓库不要设为 Public。公开页面仓库即使被别人看到，也读不到私有数据。</p>' +
      '</details>' +
    '</section>';

    const html = onboarding + localCard + githubCard + guide;
    const topTitle = hasData ? '数据与同步' : '连接数据源';

    return {
      title: topTitle, subtitle: hasData ? '本地备份、导入导出与 GitHub 私有数据仓库同步' : '当前站点没有内置剧情数据，请连接私有数据仓库',
      html: html,
      mount: function (rootEl) {
        // token show/hide
        const toggle = rootEl.querySelector('#data-toggle-token');
        if (toggle) toggle.addEventListener('click', () => {
          const inp = rootEl.querySelector('#data-token');
          if (!inp) return;
          const show = inp.type === 'password';
          inp.type = show ? 'text' : 'password';
          toggle.textContent = show ? '隐藏' : '显示';
        });
        const saveCfg = rootEl.querySelector('#data-save-config');
        if (saveCfg) saveCfg.addEventListener('click', () => runAction(rootEl, '保存配置', async () => 'GitHub 配置已保存（仅保存在当前浏览器）'));
        const checkBtn = rootEl.querySelector('#data-check');
        if (checkBtn) checkBtn.addEventListener('click', () => runAction(rootEl, '检查远端', async () => {
          const r = await Store.checkRemote();
          return '连接成功：' + (r.info && r.info.fullName ? r.info.fullName : '') + (r.exists ? '，远端已有数据文件' : '，远端还没有数据文件（首次推送会创建）');
        }));
        const pullBtn = rootEl.querySelector('#data-pull');
        if (pullBtn) pullBtn.addEventListener('click', async () => {
          if (Store.meta.dirty) {
            const ok = await UI.confirm({ title: '拉取远端覆盖本地', message: '当前浏览器有尚未推送的改动，拉取远端会覆盖它们。', detail: '建议先导出 JSON 备份，或先尝试推送。', confirmText: '继续拉取', danger: true });
            if (!ok) return;
          }
          await doPull(rootEl);
        });
        const pushBtn = rootEl.querySelector('#data-push');
        if (pushBtn) pushBtn.addEventListener('click', () => doPush(rootEl, false));
        const clearToken = rootEl.querySelector('#data-clear-token');
        if (clearToken) clearToken.addEventListener('click', async () => {
          const ok = await UI.confirm({ title: '清除 Token', message: '确定从当前浏览器清除已保存的 GitHub Token？', detail: '清除后不影响远端数据，但需要重新填写 Token 才能同步。', confirmText: '清除 Token', danger: true });
          if (!ok) return;
          Store.clearToken();
          UI.toast('已清除 Token', 'info');
          if (WB.App && WB.App.updateChrome) WB.App.updateChrome();
          ctx.render();
        });

        const exportBtn = rootEl.querySelector('#data-export');
        if (exportBtn) exportBtn.addEventListener('click', () => {
          if (!Store.data) return;
          const name = 'story-data-' + new Date().toISOString().slice(0, 10) + '.json';
          U.downloadFile(name, Store.exportJSON(), 'application/json;charset=utf-8');
          UI.toast('已导出作品 JSON 备份，请妥善保管');
        });
        const importBtn = rootEl.querySelector('#data-import');
        const fileInput = rootEl.querySelector('#data-import-file');
        if (importBtn && fileInput) {
          importBtn.addEventListener('click', () => fileInput.click());
          fileInput.addEventListener('change', async () => {
            const file = fileInput.files && fileInput.files[0];
            if (!file) return;
            try {
              const text = await file.text();
              const ok = await UI.confirm({ title: '导入 JSON 数据', message: '导入将替换当前浏览器中的全部剧情数据（不会自动推送远端）。', detail: '文件：' + file.name + '（' + Math.round(file.size / 1024) + ' KB）', confirmText: '确认导入', danger: true });
              if (!ok) { fileInput.value = ''; return; }
              const res = Store.importData(text);
              UI.toast('已导入 ' + res.events + ' 起事件、' + res.characters + ' 位角色');
              if (WB.App && WB.App.updateChrome) WB.App.updateChrome();
              ctx.render();
            } catch (err) {
              UI.toast(err && err.message ? err.message : String(err), 'err');
              fileInput.value = '';
            }
          });
        }
        const resetBtn = rootEl.querySelector('#data-reset-seed');
        if (resetBtn) resetBtn.addEventListener('click', async () => {
          const ok = await UI.confirm({ title: '重置为种子数据', message: '确定丢弃当前浏览器中的修改，恢复为随项目提供的种子数据？', detail: '如果尚未推送到 GitHub，这些修改将无法找回。', confirmText: '重置为种子数据', danger: true });
          if (!ok) return;
          try {
            Store.resetToSeed();
            UI.toast('已重置为种子数据');
            if (WB.App && WB.App.updateChrome) WB.App.updateChrome();
            ctx.render();
          } catch (err) { UI.toast(err.message || String(err), 'err'); }
        });
      }
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
