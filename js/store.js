(function (root) {
  'use strict';
  const WB = root.WB = root.WB || {};
  const LS = {
    data: 'fs_wb_data_v1',
    cfg: 'fs_wb_config_v1',
    meta: 'fs_wb_meta_v1',
    theme: 'fs_wb_theme',
    ui: 'fs_wb_ui_v1'
  };
  const DATA_FILE = 'story.json';
  const DEFAULT_CFG = {
    owner: '',
    repo: '',
    branch: 'main',
    dataDir: 'data',
    token: ''
  };
  const DEFAULT_META = {
    dirty: false,
    savedAt: null,
    remoteSha: null,
    lastPulledAt: null,
    lastPushedAt: null,
    remoteCheckedAt: null,
    remoteExists: null,
    everSynced: false
  };

  function storage() {
    try { return root.localStorage || null; } catch (e) { return null; }
  }
  function readJSON(key, fallback) {
    const ls = storage();
    if (!ls) return fallback;
    try {
      const raw = ls.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function writeJSON(key, value) {
    const ls = storage();
    if (!ls) return false;
    try { ls.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
  }
  function clone(obj) { return obj == null ? obj : JSON.parse(JSON.stringify(obj)); }
  function nowISO() { return new Date().toISOString(); }

  function validateStory(data) {
    if (!data || typeof data !== 'object') throw new Error('数据格式错误：不是对象');
    if (!Array.isArray(data.events)) throw new Error('数据格式错误：缺少 events 事件列表');
    if (!Array.isArray(data.characters)) throw new Error('数据格式错误：缺少 characters 角色列表');
    if (!data.meta || typeof data.meta !== 'object') throw new Error('数据格式错误：缺少 meta 信息');
    return true;
  }

  function normalizeCollections(data) {
    if (!data || typeof data !== 'object') return data;
    ['phases', 'events', 'characters', 'abilities', 'threads', 'world', 'revelations', 'foreshadows',
      'foreshadowNotes', 'openQuestions', 'chapters', 'relationships', 'characterStates', 'hooks', 'volumes', 'stories']
      .forEach((key) => { if (!Array.isArray(data[key])) data[key] = []; });
    data.world.forEach((item) => {
      if (!item || typeof item !== 'object') return;
      if (!item.powerSystem || typeof item.powerSystem !== 'object' || Array.isArray(item.powerSystem)) item.powerSystem = {};
      if (typeof item.powerSystem.enabled !== 'boolean') item.powerSystem.enabled = false;
      if (!Array.isArray(item.powerSystem.fields)) item.powerSystem.fields = [];
      const fieldIds = new Set();
      item.powerSystem.fields.forEach((field, index) => {
        if (!field || typeof field !== 'object') return;
        let id = String(field.id || '').trim() || 'powerfield-' + (index + 1);
        const baseId = id;
        let suffix = 2;
        while (fieldIds.has(id)) { id = baseId + '-' + suffix; suffix += 1; }
        field.id = id;
        fieldIds.add(id);
        if ((field.type === 'select' || field.type === 'levels') && !Array.isArray(field.options)) field.options = [];
      });
    });
    data.abilities.forEach((ability) => {
      if (!ability || typeof ability !== 'object') return;
      if (!Array.isArray(ability.powerSystemIds)) ability.powerSystemIds = [];
      if (!ability.systemValues || typeof ability.systemValues !== 'object' || Array.isArray(ability.systemValues)) ability.systemValues = {};
      if (!ability.properties || typeof ability.properties !== 'object' || Array.isArray(ability.properties)) ability.properties = {};
      if (!Array.isArray(ability.customFields)) ability.customFields = [];
    });
    data.events.forEach((ev) => {
      if (!ev || typeof ev !== 'object') return;
      if (!ev.storyTime || typeof ev.storyTime !== 'object') ev.storyTime = {};
      const st = ev.storyTime;
      if (!st.precision) st.precision = 'large';
      ['startDay', 'endDay'].forEach((k) => {
        if (st[k] === '' || st[k] == null) st[k] = null;
        else { const n = Number(st[k]); st[k] = Number.isFinite(n) ? n : null; }
      });
      ['startLabel', 'endLabel', 'startSlot', 'endSlot', 'startTime', 'endTime'].forEach((k) => {
        if (st[k] == null) st[k] = '';
      });
      if (ev.structureRole == null) ev.structureRole = '';
      if (ev.primaryFunction == null) ev.primaryFunction = '';
      if (!Array.isArray(ev.secondaryFunctions)) ev.secondaryFunctions = [];
      if (ev.narrativeMode == null) ev.narrativeMode = 'onscreen';
      if (ev.povCharacterId == null) ev.povCharacterId = '';
      if (ev.appearedInText == null) ev.appearedInText = false;
      if (ev.includeInTimeline == null) ev.includeInTimeline = true;
      if (ev.nodeLevel == null) ev.nodeLevel = 'plot';
      if (ev.parentId == null) ev.parentId = '';
      if (!Array.isArray(ev.effects)) ev.effects = [];
    });
    data.phases.forEach((p) => { if (p.volumeId == null) p.volumeId = ''; if (p.storyId == null) p.storyId = ''; });
    data.threads.forEach((t) => { if (!Array.isArray(t.storyIds)) t.storyIds = []; });
    data.stories.forEach((s) => {
      if (s.volumeId == null) s.volumeId = '';
      if (s.order == null) s.order = 1;
    });
    // 故事详情字段兼容
    if (data.stories) {
      data.stories.forEach((s) => {
        if (s.result == null) s.result = '';
        if (s.authorNote == null) s.authorNote = '';
        if (s.readerNote == null) s.readerNote = '';
      });
    }
    // 兼容旧数据：已有阶段但还没有故事容器时，自动归入一个可改名的占位故事。
    const loosePhases = data.phases.filter((p) => !p.storyId);
    if (!data.stories.length && loosePhases.length) {
      const volIds = Array.from(new Set(loosePhases.map((p) => p.volumeId).filter(Boolean)));
      const placeholder = {
        id: 'story-opening',
        title: '未命名故事',
        volumeId: volIds.length === 1 ? volIds[0] : '',
        order: 1,
        summary: '',
        status: '',
        color: '#d8a657'
      };
      data.stories.push(placeholder);
      loosePhases.forEach((p) => { p.storyId = placeholder.id; });
    }
    return data;
  }

  class Store {
    constructor() {
      this.listeners = new Set();
      this.data = null;
      this.source = 'empty';
      this.config = Object.assign({}, DEFAULT_CFG, readJSON(LS.cfg, {}));
      this.meta = Object.assign({}, DEFAULT_META, readJSON(LS.meta, {}));
      this.remote = null;
      this.lastPersistOk = true;
    }

    init() {
      const local = readJSON(LS.data, null);
      const seed = root.STORY_SEED && Array.isArray(root.STORY_SEED.events) ? root.STORY_SEED : null;
      if (local && Array.isArray(local.events)) {
        this.data = local;
        this.source = 'local';
      } else if (seed) {
        this.data = clone(seed);
        this.source = 'seed';
        this.meta.dirty = false;
        this.persistLocal();
      } else {
        this.data = null;
        this.source = 'empty';
      }
      if (this.data) normalizeCollections(this.data);
      return this.data;
    }

    subscribe(fn) {
      this.listeners.add(fn);
      return () => this.listeners.delete(fn);
    }

    emit() {
      this.listeners.forEach((fn) => {
        try { fn(this); } catch (e) { console.error(e); }
      });
    }

    persistLocal() {
      if (!this.data) return false;
      const okData = writeJSON(LS.data, this.data);
      const okMeta = writeJSON(LS.meta, this.meta);
      this.lastPersistOk = okData && okMeta;
      return this.lastPersistOk;
    }

    touch(mutator) {
      if (!this.data) return;
      if (typeof mutator === 'function') mutator();
      this.meta.dirty = true;
      this.meta.savedAt = nowISO();
      this.persistLocal();
      this.emit();
    }

    // ---------- lookups ----------
    findEvent(id) { return this.data ? this.data.events.find((e) => e.id === id) : null; }
    findCharacter(id) { return this.data ? this.data.characters.find((c) => c.id === id) : null; }

    // ---------- events ----------
    rebuildThreads() {
      if (!this.data) return;
      this.data.events.sort((a, b) => (a.order || 0) - (b.order || 0));
      const byId = new Map(this.data.events.map((e) => [e.id, e]));
      for (const t of this.data.threads || []) {
        const existing = (t.eventIds || []).filter((id) => {
          const e = byId.get(id);
          return e && (e.threads || []).includes(t.id);
        });
        const seen = new Set(existing);
        const added = this.data.events
          .filter((e) => (e.threads || []).includes(t.id) && !seen.has(e.id))
          .sort((a, b) => (a.order || 0) - (b.order || 0))
          .map((e) => e.id);
        t.eventIds = existing.concat(added);
      }
    }

    renumberEvents() {
      this.data.events.sort((a, b) => (a.order || 0) - (b.order || 0));
      this.data.events.forEach((e, i) => {
        e.order = i + 1;
        e.code = 'E' + String(i + 1).padStart(2, '0');
      });
    }

    upsertEvent(event, clueSelection) {
      this.touch(() => {
        const nextEvent = clone(event);
        const selection = clueSelection && typeof clueSelection === 'object' ? clueSelection : null;
        if (selection) {
          nextEvent.foreshadows = Array.from(new Set((selection.foreshadows || []).map(String)));
          nextEvent.revelations = Array.from(new Set((selection.revelations || []).map(String)));
        }
        const idx = this.data.events.findIndex((e) => e.id === nextEvent.id);
        if (idx >= 0) this.data.events[idx] = nextEvent;
        else this.data.events.push(nextEvent);
        if (selection) {
          (selection.newClues || []).forEach((entry) => {
            const collection = entry.type === 'foreshadow' ? 'foreshadows' : entry.type === 'revelation' ? 'revelations' : entry.type === 'question' ? 'openQuestions' : '';
            if (!collection || !entry.record) return;
            const rows = this.data[collection] || (this.data[collection] = []);
            if (!rows.some((item) => String(item.id) === String(entry.record.id))) rows.push(clone(entry.record));
          });
          const syncEventIds = (collection, selectedIds) => {
            const selected = new Set((selectedIds || []).map(String));
            for (const item of this.data[collection] || []) {
              item.eventIds = Array.isArray(item.eventIds) ? item.eventIds : [];
              const has = item.eventIds.some((id) => String(id) === String(nextEvent.id));
              const should = selected.has(String(item.id));
              if (should && !has) item.eventIds.push(nextEvent.id);
              if (!should && has) item.eventIds = item.eventIds.filter((id) => String(id) !== String(nextEvent.id));
            }
          };
          syncEventIds('foreshadows', selection.foreshadows);
          syncEventIds('revelations', selection.revelations);
          syncEventIds('openQuestions', selection.questions);
        }
        this.renumberEvents();
        this.rebuildThreads();
      });
    }

    deleteEvent(id) {
      this.touch(() => {
        this.data.events = this.data.events.filter((e) => e.id !== id);
        for (const e of this.data.events) {
          if (e.links && e.links.length) e.links = e.links.filter((l) => l.to !== id);
          if (e.parentId === id) e.parentId = '';
        }
        for (const t of this.data.threads || []) {
          if (Array.isArray(t.eventIds)) t.eventIds = t.eventIds.filter((x) => x !== id);
        }
        const collections = ['characters', 'threads', 'world', 'revelations', 'foreshadows', 'openQuestions', 'chapters'];
        for (const name of collections) {
          for (const item of this.data[name] || []) {
            if (Array.isArray(item.eventIds)) item.eventIds = item.eventIds.filter((x) => x !== id);
            if (Array.isArray(item.relatedEventIds)) item.relatedEventIds = item.relatedEventIds.filter((x) => x !== id);
          }
        }
        this.removeRelationsFor('event', id);
        this.renumberEvents();
        this.rebuildThreads();
      });
    }

    toggleEventThread(eventId, threadId) {
      const ev = this.findEvent(eventId);
      if (!ev) return;
      this.touch(() => {
        ev.threads = ev.threads || [];
        const i = ev.threads.indexOf(threadId);
        if (i >= 0) ev.threads.splice(i, 1);
        else ev.threads.push(threadId);
        this.rebuildThreads();
      });
    }

    moveEventOrder(id, dir) {
      if (!this.data) return;
      const ordered = this.data.events.slice().sort((a, b) => (a.order || 0) - (b.order || 0));
      const idx = ordered.findIndex((e) => e.id === id);
      const j = idx + (dir < 0 ? -1 : 1);
      if (idx < 0 || j < 0 || j >= ordered.length) return;
      const tmp = ordered[idx]; ordered[idx] = ordered[j]; ordered[j] = tmp;
      this.touch(() => {
        ordered.forEach((e, i) => { e.order = i + 1; });
        this.data.events = ordered;
        this.renumberEvents();
        this.rebuildThreads();
      });
    }

    moveEventInThread(threadId, eventId, dir) {
      if (!this.data) return;
      const t = (this.data.threads || []).find((x) => x.id === threadId);
      if (!t) return;
      const arr = (t.eventIds || []).slice();
      const i = arr.indexOf(eventId);
      const j = i + (dir < 0 ? -1 : 1);
      if (i < 0 || j < 0 || j >= arr.length) return;
      const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
      this.touch(() => { t.eventIds = arr; });
    }

    movePhase(id, dir) {
      if (!this.data) return;
      const phase = (this.data.phases || []).find((p) => p.id === id);
      if (!phase) return;
      const siblings = (this.data.phases || []).filter((p) => (p.storyId || '') === (phase.storyId || '')).sort((a, b) => (a.order || 0) - (b.order || 0));
      const i = siblings.findIndex((p) => p.id === id);
      const j = i + (dir < 0 ? -1 : 1);
      if (i < 0 || j < 0 || j >= siblings.length) return;
      const tmpOrder = siblings[i].order;
      const otherOrder = siblings[j].order;
      this.touch(() => {
        // 确保有可区分的顺序值
        const base = siblings.map((p, idx) => (p.order == null ? idx + 1 : p.order));
        if (tmpOrder === otherOrder) {
          siblings.forEach((p, idx) => { p.order = idx + 1; });
        }
        const a = siblings[i], b = siblings[j];
        const ao = a.order, bo = b.order;
        a.order = bo; b.order = ao;
        this.data.phases.sort((x, y) => (x.order || 0) - (y.order || 0));
      });
    }

    moveStory(id, dir) {
      if (!this.data) return;
      const story = (this.data.stories || []).find((s) => s.id === id);
      if (!story) return;
      const siblings = (this.data.stories || []).filter((s) => (s.volumeId || '') === (story.volumeId || '')).sort((a, b) => (a.order || 0) - (b.order || 0));
      const i = siblings.findIndex((s) => s.id === id);
      const j = i + (dir < 0 ? -1 : 1);
      if (i < 0 || j < 0 || j >= siblings.length) return;
      this.touch(() => {
        siblings.forEach((s, idx) => { s.order = idx + 1; });
        const a = siblings[i], b = siblings[j];
        const ao = a.order, bo = b.order;
        a.order = bo; b.order = ao;
        this.data.stories.sort((x, y) => (x.order || 0) - (y.order || 0));
      });
    }

    moveEventInPhase(phaseId, id, dir) {
      if (!this.data) return;
      const list = (this.data.events || []).filter((e) => e.phase === phaseId).sort((a, b) => (a.order || 0) - (b.order || 0));
      const i = list.findIndex((e) => e.id === id);
      const j = i + (dir < 0 ? -1 : 1);
      if (i < 0 || j < 0 || j >= list.length) return;
      const other = list[j];
      this.touch(() => {
        const global = this.data.events.slice().sort((a, b) => (a.order || 0) - (b.order || 0));
        const ia = global.findIndex((e) => e.id === id);
        const ib = global.findIndex((e) => e.id === other.id);
        if (ia < 0 || ib < 0) return;
        const tmp = global[ia]; global[ia] = global[ib]; global[ib] = tmp;
        global.forEach((e, idx) => { e.order = idx + 1; });
        this.data.events = global;
        this.renumberEvents();
        this.rebuildThreads();
      });
    }

    moveThread(id, dir) {
      if (!this.data) return;
      const arr = (this.data.threads || []).slice();
      const i = arr.findIndex((t) => t.id === id);
      const j = i + (dir < 0 ? -1 : 1);
      if (i < 0 || j < 0 || j >= arr.length) return;
      const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
      this.touch(() => { this.data.threads = arr; });
    }

    // ---------- characters ----------
    upsertCharacter(character) {
      this.touch(() => {
        const idx = this.data.characters.findIndex((c) => c.id === character.id);
        if (idx >= 0) this.data.characters[idx] = clone(character);
        else this.data.characters.push(clone(character));
      });
    }

    upsertAbility(ability) {
      this._upsert('abilities', ability, 'id');
    }

    deleteAbility(id) {
      this.touch(() => {
        const removed = (this.data.abilities || []).find((ability) => String(ability.id) === String(id));
        this.data.abilities = (this.data.abilities || []).filter((ability) => String(ability.id) !== String(id));
        (this.data.abilities || []).forEach((ability) => {
          if (String(ability.parentId || '') === String(id)) ability.parentId = '';
        });
        this.removeRelationsFor('ability', id);
        this.data.characterStates = (this.data.characterStates || []).map((state) => {
          if (String(state.abilityId || '') !== String(id)) return state;
          const retained = Object.assign({}, state, {
            abilityId: '',
            abilityName: state.abilityName || (removed && removed.name) || ''
          });
          return retained;
        });
      });
    }

    deleteCharacter(id) {
      this.touch(() => {
        const removedAbilities = (this.data.abilities || []).filter((ability) => String(ability.characterId) === String(id));
        this.data.characters = this.data.characters.filter((c) => c.id !== id);
        this.data.abilities = (this.data.abilities || []).filter((ability) => String(ability.characterId) !== String(id));
        removedAbilities.forEach((ability) => {
          this.removeRelationsFor('ability', ability.id);
          this.data.characterStates = (this.data.characterStates || []).map((state) => {
            if (String(state.abilityId || '') !== String(ability.id)) return state;
            return Object.assign({}, state, {
              abilityId: '',
              abilityName: state.abilityName || ability.name || ''
            });
          });
        });
        for (const e of this.data.events) {
          e.purposes = (e.purposes || []).filter((p) => p.actorId !== id);
          e.participants = (e.participants || []).filter((p) => p.characterId !== id);
          e.observers = (e.observers || []).filter((o) => o.characterId !== id);
        }
        for (const name of ['threads', 'world', 'revelations', 'foreshadows', 'openQuestions']) {
          for (const item of this.data[name] || []) {
            if (Array.isArray(item.characterIds)) item.characterIds = item.characterIds.filter((x) => x !== id);
            if (Array.isArray(item.relatedCharacterIds)) item.relatedCharacterIds = item.relatedCharacterIds.filter((x) => x !== id);
          }
        }
        this.removeRelationsFor('character', id);
        this.data.characterStates = (this.data.characterStates || []).filter((x) => x.characterId !== id);
      });
    }

    // ---------- threads ----------
    upsertThread(thread) {
      this.touch(() => {
        const nextThread = clone(thread);
        if (!Array.isArray(nextThread.storyIds)) nextThread.storyIds = [];
        const idx = this.data.threads.findIndex((t) => t.id === thread.id);
        if (idx >= 0) this.data.threads[idx] = nextThread;
        else this.data.threads.push(nextThread);
        const memberSet = new Set(thread.eventIds || []);
        for (const ev of this.data.events) {
          ev.threads = Array.isArray(ev.threads) ? ev.threads : [];
          const has = ev.threads.includes(thread.id);
          const should = memberSet.has(ev.id);
          if (should && !has) ev.threads.push(thread.id);
          if (!should && has) ev.threads = ev.threads.filter((x) => x !== thread.id);
        }
        this.rebuildThreads();
      });
    }

    deleteThread(id) {
      this.touch(() => {
        this.data.threads = this.data.threads.filter((t) => t.id !== id);
        for (const ev of this.data.events) {
          ev.threads = (ev.threads || []).filter((x) => x !== id);
        }
        this.removeRelationsFor('thread', id);
      });
    }

    // ---------- generic collections ----------
    _upsert(collection, item, key) {
      const k = key || 'id';
      this.touch(() => {
        const idx = this.data[collection].findIndex((x) => x[k] === item[k]);
        if (idx >= 0) this.data[collection][idx] = clone(item);
        else this.data[collection].push(clone(item));
      });
    }

    upsertWorld(item) { this._upsert('world', item, 'id'); }
    addWorldTaxonomyCustom(item) {
      if (!this.data || !item) return { ok: false, error: '作品数据尚未加载' };
      const level = String(item.level || '');
      const title = String(item.title || '').trim();
      if (!['domain', 'group', 'field'].includes(level)) return { ok: false, error: '分类层级无效' };
      if (!title) return { ok: false, error: '请填写名称' };
      if ((level === 'domain' || level === 'group') && title.includes('/')) return { ok: false, error: '领域和小类名称不能包含斜线“/”' };
      if (level === 'field' && /[:：]/.test(title)) return { ok: false, error: '设定项名称不能包含冒号' };

      const next = { level: level, title: title };
      let existing = [];
      const taxonomy = typeof WB.getWorldTaxonomy === 'function' ? WB.getWorldTaxonomy(this.data) : [];
      if (level === 'domain') {
        existing = taxonomy.map((domain) => domain.title);
        next.description = String(item.description || '').trim();
        next.kind = item.kind === 'setting' ? 'setting' : 'world';
        next.icon = String(item.icon || 'world');
      } else {
        next.domainTitle = String(item.domainTitle || '').trim();
        const domain = taxonomy.find((entry) => entry.title === next.domainTitle);
        if (!domain) return { ok: false, error: '请选择有效的上级领域' };
        if (level === 'group') existing = domain.groups.map((group) => group.title);
        else {
          next.groupTitle = String(item.groupTitle || '').trim();
          const group = domain.groups.find((entry) => entry.title === next.groupTitle);
          if (!group) return { ok: false, error: '请选择有效的上级小类' };
          existing = group.fields || [];
        }
      }
      const key = (value) => String(value || '').trim().toLocaleLowerCase();
      if (existing.some((value) => key(value) === key(title))) return { ok: false, error: '这个层级已经有同名项目' };
      this.touch(() => {
        if (!Array.isArray(this.data.worldTaxonomyCustom)) this.data.worldTaxonomyCustom = [];
        this.data.worldTaxonomyCustom.push(next);
      });
      return { ok: true };
    }
    addNarrativeTaxonomyCustom(item) {
      if (!this.data || !item) return { ok: false, error: '作品数据尚未加载' };
      const scope = String(item.scope || '');
      const level = String(item.level || '');
      const title = String(item.title || '').trim();
      if (!['character', 'clue'].includes(scope)) return { ok: false, error: '分类范围无效' };
      if (!['category', 'subcategory'].includes(level)) return { ok: false, error: '分类层级无效' };
      if (!title) return { ok: false, error: '请填写分类名称' };
      const taxonomy = typeof WB.getNarrativeTaxonomy === 'function' ? WB.getNarrativeTaxonomy(scope, this.data) : [];
      const key = (value) => String(value || '').trim().toLocaleLowerCase();
      let next = { scope: scope, level: level, title: title };
      if (level === 'category') {
        if (taxonomy.some((category) => key(category.title) === key(title))) return { ok: false, error: '这个一级分类已经存在' };
      } else {
        next.categoryTitle = String(item.categoryTitle || '').trim();
        const category = taxonomy.find((entry) => entry.title === next.categoryTitle);
        if (!category) return { ok: false, error: '请选择有效的一级分类' };
        if ((category.subcategories || []).some((name) => key(name) === key(title))) return { ok: false, error: '这个二级分类已经存在' };
      }
      this.touch(() => {
        if (!Array.isArray(this.data.narrativeTaxonomyCustom)) this.data.narrativeTaxonomyCustom = [];
        this.data.narrativeTaxonomyCustom.push(next);
      });
      return { ok: true };
    }
    _upsertEventLinkedClue(collection, item, eventField) {
      const next = clone(item);
      next.eventIds = Array.from(new Set((Array.isArray(next.eventIds) ? next.eventIds : []).map(String)));
      this.touch(() => {
        const rows = this.data[collection] || (this.data[collection] = []);
        const idx = rows.findIndex((x) => x.id === next.id);
        if (idx >= 0) rows[idx] = next;
        else rows.push(next);
        const eventIds = new Set(next.eventIds);
        for (const event of this.data.events || []) {
          event[eventField] = Array.isArray(event[eventField]) ? event[eventField] : [];
          const has = event[eventField].some((id) => String(id) === String(next.id));
          const should = eventIds.has(String(event.id));
          if (should && !has) event[eventField].push(next.id);
          if (!should && has) event[eventField] = event[eventField].filter((id) => String(id) !== String(next.id));
        }
      });
    }

    upsertRevelation(item) { this._upsertEventLinkedClue('revelations', item, 'revelations'); }
    upsertForeshadow(item) { this._upsertEventLinkedClue('foreshadows', item, 'foreshadows'); }
    upsertQuestion(item) { this._upsert('openQuestions', item, 'id'); }
    upsertChapter(item) { this._upsert('chapters', item, 'no'); }
    upsertPhase(item) { this._upsert('phases', item, 'id'); }
    upsertVolume(item) { this._upsert('volumes', item, 'id'); }
    deleteVolume(id) {
      this.touch(() => {
        this.data.volumes = (this.data.volumes || []).filter((v) => v.id !== id);
        (this.data.stories || []).forEach((s) => { if (s.volumeId === id) s.volumeId = ''; });
        (this.data.phases || []).forEach((p) => { if (p.volumeId === id) p.volumeId = ''; });
      });
    }
    upsertStory(item) { this._upsert('stories', item, 'id'); }
    deleteStory(id) {
      this.touch(() => {
        this.data.stories = (this.data.stories || []).filter((s) => s.id !== id);
        (this.data.phases || []).forEach((p) => { if (p.storyId === id) p.storyId = ''; });
        (this.data.threads || []).forEach((t) => {
          if (Array.isArray(t.storyIds)) t.storyIds = t.storyIds.filter((x) => x !== id);
        });
      });
    }
    setStoryThreads(storyId, threadIds) {
      if (!this.data) return;
      const set = new Set(threadIds || []);
      this.touch(() => {
        (this.data.threads || []).forEach((t) => {
          t.storyIds = Array.isArray(t.storyIds) ? t.storyIds : [];
          const has = t.storyIds.includes(storyId);
          const should = set.has(t.id);
          if (should && !has) t.storyIds.push(storyId);
          if (!should && has) t.storyIds = t.storyIds.filter((x) => x !== storyId);
        });
      });
    }
    setStoryClues(storyId, clueRefs) {
      if (!this.data) return;
      const selected = new Map((clueRefs || []).filter((item) => item && item.type && item.id).map((item) => [String(item.type) + '::' + String(item.id), { type: String(item.type), id: String(item.id) }]));
      this.touch(() => {
        const relationships = this.data.relationships || (this.data.relationships = []);
        const owned = relationships.filter((item) => item.fromType === 'story' && String(item.fromId) === String(storyId) && item.type === 'story-includes-clue');
        const byRef = new Map(owned.map((item) => [String(item.toType) + '::' + String(item.toId), item]));
        const retained = relationships.filter((item) => !(item.fromType === 'story' && String(item.fromId) === String(storyId) && item.type === 'story-includes-clue'));
        selected.forEach((ref, key) => {
          const existing = byRef.get(key);
          retained.push(existing || {
            id: 'rel-story-' + Date.now().toString(36) + '-' + retained.length.toString(36),
            fromType: 'story', fromId: String(storyId), type: 'story-includes-clue',
            toType: ref.type, toId: ref.id, startChapter: '', endChapter: '',
            status: 'confirmed', secret: false, note: '', updatedAt: nowISO()
          });
        });
        this.data.relationships = retained;
      });
    }
    deletePhase(id) {
      this.touch(() => {
        this.data.phases = (this.data.phases || []).filter((p) => p.id !== id);
        (this.data.events || []).forEach((e) => { if (e.phase === id) e.phase = ''; });
      });
    }
    upsertRelationship(item) { this._upsert('relationships', item, 'id'); }
    upsertCharacterState(item) { this._upsert('characterStates', item, 'id'); }
    upsertHook(item) { this._upsert('hooks', item, 'id'); }

    removeRelationsFor(type, id) {
      if (!this.data) return;
      this.data.relationships = (this.data.relationships || []).filter((r) =>
        !((r.fromType === type && String(r.fromId) === String(id)) ||
          (r.toType === type && String(r.toId) === String(id)))
      );
      if (type === 'event') {
        this.data.characterStates = (this.data.characterStates || []).filter((s) => s.eventId !== id);
      }
      if (type === 'chapter') {
        this.data.characterStates = (this.data.characterStates || []).filter((s) => String(s.chapterNo) !== String(id));
        this.data.relationships = (this.data.relationships || []).map((r) => {
          if (String(r.startChapter) === String(id)) r.startChapter = '';
          if (String(r.endChapter) === String(id)) r.endChapter = '';
          return r;
        });
      }
      if (type === 'hook') this.data.hooks = (this.data.hooks || []).filter((h) => h.id !== id);
    }

    deleteRelationship(id) {
      this.touch(() => { this.data.relationships = (this.data.relationships || []).filter((r) => r.id !== id); });
    }

    deleteCharacterState(id) {
      this.touch(() => { this.data.characterStates = (this.data.characterStates || []).filter((s) => s.id !== id); });
    }

    deleteHook(id) {
      this.touch(() => {
        this.data.hooks = (this.data.hooks || []).filter((h) => h.id !== id);
        this.removeRelationsFor('hook', id);
      });
    }

    deleteWorld(id) {
      this.touch(() => {
        this.data.world = this.data.world.filter((w) => w.id !== id);
        this.removeRelationsFor('world', id);
      });
    }
    deleteRevelation(id) {
      this.touch(() => {
        this.data.revelations = this.data.revelations.filter((r) => r.id !== id);
        for (const e of this.data.events) e.revelations = (e.revelations || []).filter((x) => x !== id);
        this.removeRelationsFor('revelation', id);
      });
    }
    deleteForeshadow(id) {
      this.touch(() => {
        this.data.foreshadows = this.data.foreshadows.filter((f) => f.id !== id);
        for (const e of this.data.events) e.foreshadows = (e.foreshadows || []).filter((x) => x !== id);
        this.removeRelationsFor('foreshadow', id);
      });
    }
    deleteQuestion(id) {
      this.touch(() => {
        this.data.openQuestions = this.data.openQuestions.filter((q) => q.id !== id);
        this.removeRelationsFor('question', id);
      });
    }
    deleteChapter(no) {
      this.touch(() => {
        this.data.chapters = this.data.chapters.filter((c) => c.no !== no);
        this.removeRelationsFor('chapter', no);
      });
    }
    setQuestionStatus(id, status) {
      const q = (this.data.openQuestions || []).find((x) => x.id === id);
      if (!q) return;
      this.touch(() => { q.status = status; });
    }

    // ---------- config ----------
    setConfig(patch) {
      const next = Object.assign({}, this.config, patch || {});
      this.config = {
        owner: String(next.owner || '').trim(),
        repo: String(next.repo || '').trim(),
        branch: String(next.branch || 'main').trim() || 'main',
        dataDir: String(next.dataDir || 'data').trim().replace(/^\/+|\/+$/g, ''),
        token: String(next.token || '').trim()
      };
      writeJSON(LS.cfg, this.config);
      return this.config;
    }

    clearToken() {
      this.setConfig({ token: '' });
      this.remote = null;
    }

    client() {
      return new WB.GitHubClient(this.config);
    }

    dataPath() {
      const dir = String(this.config.dataDir || '').replace(/^\/+|\/+$/g, '');
      return dir ? dir + '/' + DATA_FILE : DATA_FILE;
    }

    syncStatus() {
      const cfg = this.config;
      if (!cfg.token) return { key: 'unconfigured', label: '仅本地', hint: '未配置 GitHub Token', tone: 'muted' };
      if (!this.remote) return { key: 'unknown', label: this.meta.everSynced ? '待检查' : '未检查', hint: '尚未检查远端仓库', tone: 'muted' };
      if (this.remote.error) return { key: 'error', label: '连接异常', hint: this.remote.error, tone: 'red' };
      const remoteSha = this.remote.sha || null;
      const localBase = this.meta.remoteSha || null;
      const remoteChanged = Boolean(localBase && remoteSha && remoteSha !== localBase);
      const remoteNew = Boolean(this.remote.exists && !localBase);
      if (this.meta.dirty) {
        if (remoteChanged || (remoteNew && this.meta.everSynced)) {
          return { key: 'diverged', label: '双向变更', hint: '本地有未推送改动，远端也有更新', tone: 'orange' };
        }
        return { key: 'dirty', label: '本地有改动', hint: '本地改动尚未推送到 GitHub', tone: 'orange' };
      }
      if (!remoteSha) return { key: 'remote-empty', label: '远端无数据', hint: '远端仓库中还没有数据文件', tone: 'orange' };
      if (!localBase) return { key: 'remote-new', label: '远端有数据待拉取', hint: '远端已有数据，本地尚未拉取', tone: 'blue' };
      if (remoteChanged) return { key: 'behind', label: '远端有更新', hint: '远端数据在本地上次同步后有更新', tone: 'blue' };
      return { key: 'synced', label: '已同步', hint: '本地与远端数据一致', tone: 'green' };
    }

    async checkRemote() {
      const client = this.client();
      try {
        const info = await client.testConnection();
        const file = await client.getFile(this.dataPath());
        this.remote = {
          exists: file.exists,
          sha: file.sha || null,
          path: file.path || this.dataPath(),
          checkedAt: nowISO(),
          info: info,
          error: null
        };
        this.meta.remoteCheckedAt = this.remote.checkedAt;
        this.meta.remoteExists = file.exists;
        writeJSON(LS.meta, this.meta);
        return this.remote;
      } catch (err) {
        this.remote = { exists: null, sha: null, checkedAt: nowISO(), info: null, error: err.message || String(err) };
        throw err;
      }
    }

    async pullRemote() {
      const client = this.client();
      const file = await client.getFile(this.dataPath(), { allowNotFound: false });
      let parsed;
      try { parsed = JSON.parse(file.content); } catch (e) { throw new Error('远端数据不是有效的 JSON，已中止拉取'); }
      validateStory(parsed);
      this.data = normalizeCollections(parsed);
      this.source = 'remote';
      this.meta.dirty = false;
      this.meta.remoteSha = file.sha;
      this.meta.lastPulledAt = nowISO();
      this.meta.everSynced = true;
      this.meta.savedAt = nowISO();
      this.remote = { exists: true, sha: file.sha, path: file.path, checkedAt: nowISO(), error: null, info: this.remote ? this.remote.info : null };
      this.persistLocal();
      this.emit();
      return { sha: file.sha, events: parsed.events.length };
    }

    async pushRemote(options) {
      const opts = options || {};
      if (!this.data) throw new Error('当前没有可推送的数据');
      const client = this.client();
      const file = await client.getFile(this.dataPath());
      const remoteSha = file.exists ? file.sha : null;
      const localBase = this.meta.remoteSha || null;
      const conflict = Boolean(remoteSha && remoteSha !== localBase && !opts.force);
      if (conflict) {
        const err = new WB.GitHubError('远端数据在本地上次同步后已有更新。请先拉取远端，或确认后用“强制覆盖远端”推送。', 0, 'remote_changed');
        err.remoteSha = remoteSha;
        err.localBase = localBase;
        throw err;
      }
      const json = JSON.stringify(this.data, null, 2) + '\n';
      const stamp = WB.U.fmtDateTime(nowISO());
      const message = opts.message || ('chore(data): 同步剧情数据 · ' + stamp);
      const res = await client.putFile(this.dataPath(), json, { sha: remoteSha || undefined, message: message });
      this.meta.remoteSha = res.sha;
      this.meta.dirty = false;
      this.meta.everSynced = true;
      this.meta.lastPushedAt = nowISO();
      this.meta.remoteExists = true;
      this.remote = { exists: true, sha: res.sha, path: this.dataPath(), checkedAt: nowISO(), error: null, info: this.remote ? this.remote.info : null };
      writeJSON(LS.meta, this.meta);
      return { sha: res.sha, commitSha: res.commitSha };
    }

    importData(text) {
      let parsed;
      try { parsed = JSON.parse(text); } catch (e) { throw new Error('导入失败：文件不是有效的 JSON'); }
      validateStory(parsed);
      this.data = normalizeCollections(parsed);
      this.source = 'import';
      this.meta.dirty = true;
      this.meta.savedAt = nowISO();
      this.persistLocal();
      this.emit();
      return { events: parsed.events.length, characters: parsed.characters.length };
    }

    resetToSeed() {
      const seed = root.STORY_SEED && Array.isArray(root.STORY_SEED.events) ? root.STORY_SEED : null;
      if (!seed) throw new Error('找不到本地种子数据');
      this.data = normalizeCollections(clone(seed));
      this.source = 'seed';
      this.touch(() => {});
      return true;
    }

    createBlankProject(title) {
      if (this.data) throw new Error('当前已有作品数据，不能用空白作品覆盖。');
      const stamp = new Date().toISOString().slice(0, 10);
      this.data = normalizeCollections({
        meta: {
          title: String(title || '').trim() || '未命名作品',
          subtitle: '叙事关系工作台',
          story: '',
          version: 1,
          updatedAt: stamp,
          statusLine: '',
          vision: ''
        }
      });
      this.source = 'local';
      this.meta.dirty = true;
      this.meta.savedAt = nowISO();
      this.persistLocal();
      this.emit();
      return this.data;
    }

    exportJSON() {
      if (!this.data) return '';
      return JSON.stringify(this.data, null, 2) + '\n';
    }

    storageLabel() {
      return { seed: '种子数据', local: '浏览器本地', remote: 'GitHub 远端', import: '导入文件', empty: '无数据' }[this.source] || this.source;
    }
  }

  WB.Store = new Store();
  WB.StoreClass = Store;
  WB.STORE_KEYS = LS;
  WB.validateStory = validateStory;
})(typeof window !== 'undefined' ? window : globalThis);
