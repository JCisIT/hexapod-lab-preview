/*
 * Hexapod.info Team Edit Studio (window.HexapodEditor)
 * Zero-dependency browser editor for progress.json with auto-draft persistence,
 * UTF-8 safe GitHub REST API v3 publishing (PR or direct), JSON export, and web edit links.
 */
(function (root) {
  'use strict';

  var DRAFT_KEY = 'hexapod_progress_draft_v1';
  var SESSION_PAT_KEY = 'hexapod_gh_pat_session_v1';
  var PERSIST_PAT_KEY = 'hexapod_gh_pat_persist_v1';
  var PERSIST_OPTIN_KEY = 'hexapod_gh_pat_remember_v1';
  var STYLE_ID = 'hexapod-editor-style';
  var ROOT_ID = 'hx-editor-root';

  var PART_STATUS_PRESETS = ['Proposed', 'Ordered', 'Delivered', 'Verified'];
  var AUTHORS = ['Taedyn', 'JC', 'Kasper'];
  var ACCESS_FIELDS = [
    {
      key: 'githubUsernameConfirmed',
      label: 'GitHub username confirmed (LegionsEnd)'
    },
    {
      key: 'collaboratorInvited',
      label: 'Collaborator invite & repo access set (LegionsEnd / JCisIT)'
    },
    {
      key: 'studentPackApplied',
      label: 'GitHub Student Developer Pack applied (@oregonstate.edu)'
    },
    {
      key: 'branchProtectionSet',
      label: 'Branch protection seatbelt enabled on main'
    },
    {
      key: 'customDomainDns',
      label: 'Custom domain DNS ready for hexapod.info (do not commit CNAME before DNS)'
    },
    {
      key: 'driveFoldersCreated',
      label: 'Google Drive Hexapod.info folders created & shared'
    }
  ];

  var callbacks = {
    getState: null,
    onStateChange: null,
    getRepoConfig: null
  };

  var ui = {
    initialized: false,
    isOpen: false,
    activeTab: 'build',
    workingState: null,
    dirty: false,
    confirmDiscard: false,
    publishing: false,
    publishStatus: null,
    toastDismissed: false,
    lastFocus: null,
    rootEl: null,
    drawerEl: null,
    bodyEl: null,
    draftBadgeEl: null,
    liveSummaryEl: null,
    toastEl: null
  };

  function pad2(n) {
    return (n < 10 ? '0' : '') + n;
  }

  function todayIso() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function timestampSlug() {
    var d = new Date();
    return (
      d.getFullYear() +
      pad2(d.getMonth() + 1) +
      pad2(d.getDate()) +
      '-' +
      pad2(d.getHours()) +
      pad2(d.getMinutes()) +
      pad2(d.getSeconds())
    );
  }

  function deepClone(obj) {
    if (obj === undefined || obj === null) return obj;
    return JSON.parse(JSON.stringify(obj));
  }

  function isPlainObject(val) {
    return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
  }

  function isValidProgressShape(obj) {
    if (!isPlainObject(obj)) return false;
    return (
      Array.isArray(obj.milestones) ||
      Array.isArray(obj.log) ||
      Array.isArray(obj.parts) ||
      typeof obj.activeStep === 'string'
    );
  }

  function storageGet(store, key) {
    try {
      return store ? store.getItem(key) : null;
    } catch (_err) {
      return null;
    }
  }

  function storageSet(store, key, val) {
    try {
      if (store) store.setItem(key, val);
      return true;
    } catch (_err) {
      return false;
    }
  }

  function storageRemove(store, key) {
    try {
      if (store) store.removeItem(key);
      return true;
    } catch (_err) {
      return false;
    }
  }

  function getLocalStorage() {
    try {
      return root.localStorage || null;
    } catch (_err) {
      return null;
    }
  }

  function getSessionStorage() {
    try {
      return root.sessionStorage || null;
    } catch (_err) {
      return null;
    }
  }

  function readDraftFromStorage() {
    var raw = storageGet(getLocalStorage(), DRAFT_KEY);
    if (!raw) return null;
    try {
      var parsed = JSON.parse(raw);
      return isValidProgressShape(parsed) ? parsed : null;
    } catch (_err) {
      return null;
    }
  }

  function hasDraft() {
    return Boolean(readDraftFromStorage());
  }

  function utf8ToBase64(str) {
    var bytes = new TextEncoder().encode(String(str));
    var bin = '';
    var chunkSize = 0x8000;
    for (var i = 0; i < bytes.length; i += chunkSize) {
      var chunk = bytes.subarray(i, i + chunkSize);
      bin += String.fromCharCode.apply(null, chunk);
    }
    return btoa(bin);
  }

  function base64ToUtf8(b64) {
    var clean = String(b64 || '').replace(/\s+/g, '');
    var bin = atob(clean);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i += 1) {
      bytes[i] = bin.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }

  function defaultFallbackState() {
    return {
      updated: todayIso(),
      activeStep: 'Pick AR-6S or HEX-6P & verify GitHub handle',
      milestones: [
        { phase: 0, title: 'Choose the build', status: 'doing', percent: 0, note: '' },
        { phase: 1, title: 'First motion', status: 'todo', percent: 0, note: '' },
        { phase: 2, title: 'Coordinated motion', status: 'todo', percent: 0, note: '' },
        { phase: 3, title: 'Vision demo', status: 'todo', percent: 0, note: '' }
      ],
      log: [],
      parts: []
    };
  }

  function getLiveStateClone() {
    var live = null;
    if (typeof callbacks.getState === 'function') {
      try {
        live = callbacks.getState();
      } catch (_err) {
        live = null;
      }
    }
    if (!isValidProgressShape(live)) {
      live = defaultFallbackState();
    }
    return deepClone(live);
  }

  function getRepoDefaults() {
    var cfg = null;
    if (typeof callbacks.getRepoConfig === 'function') {
      try {
        cfg = callbacks.getRepoConfig();
      } catch (_err) {
        cfg = null;
      }
    }
    cfg = isPlainObject(cfg) ? cfg : {};
    return {
      owner: String(cfg.owner || 'JCisIT').trim() || 'JCisIT',
      repo: String(cfg.repo || 'hexapod-lab-preview').trim() || 'hexapod-lab-preview',
      branch: String(cfg.branch || 'main').trim() || 'main',
      path: String(cfg.path || 'progress.json').replace(/^\/+/, '') || 'progress.json'
    };
  }

  function ensureWorkingState() {
    if (ui.workingState && isValidProgressShape(ui.workingState)) {
      return ui.workingState;
    }
    var saved = readDraftFromStorage();
    if (saved) {
      ui.workingState = deepClone(saved);
      ui.dirty = true;
    } else {
      ui.workingState = getLiveStateClone();
      ui.dirty = false;
    }
    return ui.workingState;
  }

  function formatPrettyJson(obj) {
    return JSON.stringify(obj, null, 2) + '\n';
  }

  function commitDraftChange(options) {
    var opts = options || {};
    var state = ensureWorkingState();
    if (!opts.preserveDate) {
      state.updated = todayIso();
    }
    storageSet(getLocalStorage(), DRAFT_KEY, JSON.stringify(state));
    ui.dirty = true;
    ui.confirmDiscard = false;
    if (typeof callbacks.onStateChange === 'function') {
      callbacks.onStateChange(deepClone(state), 'Local draft');
    }
    updateHeaderIndicators();
    renderToast();
  }

  function discardLocalDraft() {
    storageRemove(getLocalStorage(), DRAFT_KEY);
    ui.workingState = getLiveStateClone();
    ui.dirty = false;
    ui.confirmDiscard = false;
    ui.publishStatus = null;
    if (typeof callbacks.onStateChange === 'function') {
      callbacks.onStateChange(deepClone(ui.workingState), 'Live data');
    }
    renderAll();
  }

  function resetToLive() {
    var applyLive = function (liveObj, label) {
      storageRemove(getLocalStorage(), DRAFT_KEY);
      ui.workingState = deepClone(liveObj);
      ui.dirty = false;
      ui.confirmDiscard = false;
      ui.publishStatus = {
        tone: 'info',
        title: 'Reset to live data',
        message: 'Loaded latest ' + label + ' and cleared any local draft.'
      };
      if (typeof callbacks.onStateChange === 'function') {
        callbacks.onStateChange(deepClone(ui.workingState), label);
      }
      renderAll();
    };

    if (typeof root.fetch === 'function' && /^https?:$/.test(root.location && root.location.protocol || '')) {
      var repoCfg = getRepoDefaults();
      var pathUrl = './' + repoCfg.path;
      root.fetch(pathUrl, { cache: 'no-store' })
        .then(function (res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.json();
        })
        .then(function (json) {
          if (!isValidProgressShape(json)) throw new Error('Invalid progress shape');
          applyLive(json, repoCfg.path);
        })
        .catch(function () {
          applyLive(getLiveStateClone(), 'Live state');
        });
    } else {
      applyLive(getLiveStateClone(), 'Live state');
    }
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === null || v === undefined) return;
        if (k === 'className') {
          node.className = v;
        } else if (k === 'textContent') {
          node.textContent = v;
        } else if (k === 'value') {
          node.value = v;
        } else if (k === 'checked') {
          node.checked = Boolean(v);
        } else if (k === 'disabled') {
          node.disabled = Boolean(v);
        } else if (k.indexOf('on') === 0 && typeof v === 'function') {
          node.addEventListener(k.slice(2).toLowerCase(), v);
        } else {
          node.setAttribute(k, String(v));
        }
      });
    }
    if (children !== undefined && children !== null) {
      var list = Array.isArray(children) ? children : [children];
      list.forEach(function (child) {
        if (child === null || child === undefined || child === false) return;
        if (typeof child === 'string' || typeof child === 'number') {
          node.appendChild(document.createTextNode(String(child)));
        } else {
          node.appendChild(child);
        }
      });
    }
    return node;
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    var css = [
      ':root{--hx-bg:#0b0f14;--hx-card:#121923;--hx-edge:#29374a;--hx-info:#52dbfa;--hx-success:#5de6ac;--hx-warning:#ffb44c;--hx-bad:#ff897b}',
      '#hx-editor-root{font:14px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#eef5ff;--bg:#0b0f14;--card:#121923;--edge:#29374a;--info:#52dbfa;--success:#5de6ac;--warning:#ffb44c;--bad:#ff897b}',
      '#hx-editor-root *,#hx-editor-root *::before,#hx-editor-root *::after{box-sizing:border-box}',
      '#hx-editor-root .hx-ed-backdrop{position:fixed;inset:0;z-index:9990;background:rgba(6,9,13,.76);backdrop-filter:blur(4px);display:none;justify-content:flex-end}',
      '#hx-editor-root .hx-ed-backdrop.open{display:flex}',
      '#hx-editor-root .hx-ed-drawer{width:min(720px,100vw);height:100vh;background:var(--bg);border-left:1px solid var(--edge);display:flex;flex-direction:column;box-shadow:-18px 0 48px rgba(0,0,0,.55);color:#eef5ff}',
      '#hx-editor-root .hx-ed-header{padding:16px 20px;border-bottom:1px solid var(--edge);background:var(--card);display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap}',
      '#hx-editor-root .hx-ed-titlewrap{display:flex;flex-direction:column;gap:4px}',
      '#hx-editor-root .hx-ed-eyebrow{font:600 11px/1.2 ui-monospace,SFMono-Regular,Consolas,monospace;letter-spacing:.12em;text-transform:uppercase;color:var(--info)}',
      '#hx-editor-root .hx-ed-title{margin:0;font-size:19px;font-weight:700;letter-spacing:-.02em;color:#eef5ff}',
      '#hx-editor-root .hx-ed-badges{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:2px}',
      '#hx-editor-root .hx-ed-pill{display:inline-flex;align-items:center;gap:6px;padding:2px 9px;border-radius:999px;font:600 11px/1.5 ui-monospace,SFMono-Regular,Consolas,monospace;border:1px solid var(--edge);background:#0d141d;color:#a1b0c3}',
      '#hx-editor-root .hx-ed-pill.draft{border-color:rgba(255,180,76,.5);color:var(--warning);background:rgba(255,180,76,.09)}',
      '#hx-editor-root .hx-ed-pill.live{border-color:rgba(93,230,172,.45);color:var(--success);background:rgba(93,230,172,.08)}',
      '#hx-editor-root .hx-ed-pill.info{border-color:rgba(82,219,250,.45);color:var(--info);background:rgba(82,219,250,.08)}',
      '#hx-editor-root .hx-ed-pill.bad{border-color:rgba(255,137,123,.5);color:var(--bad);background:rgba(255,137,123,.1)}',
      '#hx-editor-root .hx-ed-head-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
      '#hx-editor-root .hx-ed-tabs{display:flex;gap:4px;padding:10px 20px 0;background:#0d131b;border-bottom:1px solid var(--edge);overflow-x:auto}',
      '#hx-editor-root .hx-ed-tab{background:transparent;border:1px solid transparent;border-bottom:none;border-radius:8px 8px 0 0;color:#a1b0c3;padding:8px 13px;font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap}',
      '#hx-editor-root .hx-ed-tab:hover{color:#eef5ff;background:rgba(255,255,255,.04)}',
      '#hx-editor-root .hx-ed-tab[aria-selected="true"]{background:var(--bg);color:var(--info);border-color:var(--edge)}',
      '#hx-editor-root .hx-ed-body{flex:1;overflow-y:auto;padding:18px 20px 28px;display:flex;flex-direction:column;gap:16px}',
      '#hx-editor-root .hx-ed-card{background:var(--card);border:1px solid var(--edge);border-radius:10px;padding:15px;display:flex;flex-direction:column;gap:12px}',
      '#hx-editor-root .hx-ed-card h3{margin:0;font-size:15px;font-weight:700;color:#eef5ff}',
      '#hx-editor-root .hx-ed-sub{margin:0;font-size:12px;color:#a1b0c3}',
      '#hx-editor-root .hx-ed-grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}',
      '#hx-editor-root .hx-ed-grid3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}',
      '#hx-editor-root .hx-ed-field{display:flex;flex-direction:column;gap:5px;min-width:0}',
      '#hx-editor-root .hx-ed-label{font:600 11px/1.3 ui-monospace,SFMono-Regular,Consolas,monospace;text-transform:uppercase;letter-spacing:.08em;color:#a1b0c3}',
      '#hx-editor-root input[type="text"],#hx-editor-root input[type="password"],#hx-editor-root input[type="date"],#hx-editor-root input[type="number"],#hx-editor-root select,#hx-editor-root textarea{width:100%;background:#0b0f14;color:#eef5ff;border:1px solid var(--edge);border-radius:6px;padding:8px 10px;font:13px/1.4 system-ui,-apple-system,sans-serif}',
      '#hx-editor-root textarea{resize:vertical;min-height:58px}',
      '#hx-editor-root input:focus,#hx-editor-root select:focus,#hx-editor-root textarea:focus,#hx-editor-root button:focus-visible{outline:2px solid var(--info);outline-offset:2px}',
      '#hx-editor-root .hx-ed-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;background:transparent;color:#eef5ff;border:1px solid var(--edge);border-radius:6px;padding:7px 12px;font-size:13px;font-weight:600;cursor:pointer;text-decoration:none}',
      '#hx-editor-root .hx-ed-btn:hover:not(:disabled){border-color:var(--info);background:rgba(82,219,250,.08)}',
      '#hx-editor-root .hx-ed-btn:disabled{opacity:.5;cursor:not-allowed}',
      '#hx-editor-root .hx-ed-btn.primary{background:var(--info);color:#061017;border-color:var(--info)}',
      '#hx-editor-root .hx-ed-btn.primary:hover:not(:disabled){background:#76e5ff;border-color:#76e5ff}',
      '#hx-editor-root .hx-ed-btn.warn{border-color:rgba(255,180,76,.5);color:var(--warning)}',
      '#hx-editor-root .hx-ed-btn.warn:hover:not(:disabled){background:rgba(255,180,76,.1)}',
      '#hx-editor-root .hx-ed-btn.danger{border-color:rgba(255,137,123,.45);color:var(--bad)}',
      '#hx-editor-root .hx-ed-btn.danger:hover:not(:disabled){background:rgba(255,137,123,.1)}',
      '#hx-editor-root .hx-ed-btn.sm{padding:4px 9px;font-size:12px}',
      '#hx-editor-root .hx-ed-seg{display:flex;gap:8px;flex-wrap:wrap}',
      '#hx-editor-root .hx-ed-choice{flex:1;min-width:130px;text-align:left;padding:10px 12px;border:1px solid var(--edge);border-radius:8px;background:#0b0f14;color:#cbd7e6;cursor:pointer;display:flex;flex-direction:column;gap:2px}',
      '#hx-editor-root .hx-ed-choice strong{font-size:13px;color:#eef5ff}',
      '#hx-editor-root .hx-ed-choice span{font-size:11px;color:#a1b0c3}',
      '#hx-editor-root .hx-ed-choice[aria-pressed="true"]{border-color:var(--info);background:rgba(82,219,250,.1)}',
      '#hx-editor-root .hx-ed-choice[aria-pressed="true"] strong{color:var(--info)}',
      '#hx-editor-root .hx-ed-item{background:#0d141d;border:1px solid var(--edge);border-radius:8px;padding:12px;display:flex;flex-direction:column;gap:9px}',
      '#hx-editor-root .hx-ed-row{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}',
      '#hx-editor-root .hx-ed-slider-row{display:flex;align-items:center;gap:10px}',
      '#hx-editor-root .hx-ed-slider-row input[type="range"]{flex:1;accent-color:var(--info);cursor:pointer}',
      '#hx-editor-root .hx-ed-pct{min-width:44px;text-align:right;font:700 13px/1 ui-monospace,SFMono-Regular,Consolas,monospace;color:var(--info)}',
      '#hx-editor-root .hx-ed-check{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;background:#0d141d;border:1px solid var(--edge);border-radius:8px;cursor:pointer}',
      '#hx-editor-root .hx-ed-check-main{display:flex;align-items:center;gap:10px;font-size:13px;color:#eef5ff}',
      '#hx-editor-root .hx-ed-check input[type="checkbox"]{width:16px;height:16px;accent-color:var(--success);flex-shrink:0}',
      '#hx-editor-root .hx-ed-banner{padding:10px 12px;border-radius:8px;border:1px solid var(--edge);background:#0d141d;font-size:13px;display:flex;flex-direction:column;gap:6px}',
      '#hx-editor-root .hx-ed-banner.warn{border-color:rgba(255,180,76,.5);background:rgba(255,180,76,.08);color:#f9deb0}',
      '#hx-editor-root .hx-ed-banner.ok{border-color:rgba(93,230,172,.5);background:rgba(93,230,172,.08);color:#c4fae2}',
      '#hx-editor-root .hx-ed-banner.bad{border-color:rgba(255,137,123,.5);background:rgba(255,137,123,.09);color:#ffd5cf}',
      '#hx-editor-root .hx-ed-banner.info{border-color:rgba(82,219,250,.45);background:rgba(82,219,250,.08);color:#cdefff}',
      '#hx-editor-root .hx-ed-banner a{color:var(--info);font-weight:600;text-decoration:underline;word-break:break-all}',
      '#hx-editor-root .hx-ed-pre{margin:0;padding:12px;border-radius:8px;background:#080c10;border:1px solid var(--edge);font:12px/1.45 ui-monospace,SFMono-Regular,Consolas,monospace;color:#bfe6f7;max-height:220px;overflow:auto;white-space:pre}',
      '#hx-editor-root .hx-ed-toast{position:fixed;right:18px;bottom:18px;z-index:9980;max-width:min(420px,calc(100vw - 36px));background:var(--card);border:1px solid rgba(255,180,76,.6);border-left:4px solid var(--warning);border-radius:10px;padding:12px 14px;box-shadow:0 12px 32px rgba(0,0,0,.5);display:none;flex-direction:column;gap:8px}',
      '#hx-editor-root .hx-ed-toast.show{display:flex}',
      '@media(max-width:640px){#hx-editor-root .hx-ed-grid2,#hx-editor-root .hx-ed-grid3{grid-template-columns:1fr}#hx-editor-root .hx-ed-header,#hx-editor-root .hx-ed-body{padding:14px}}'
    ].join('\n');

    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = css;
    (document.head || document.documentElement).appendChild(style);
  }

  function injectRootDom() {
    var existing = document.getElementById(ROOT_ID);
    if (existing) {
      ui.rootEl = existing;
      return;
    }

    var rootEl = el('div', { id: ROOT_ID });

    var toastEl = el('aside', {
      className: 'hx-ed-toast',
      role: 'status',
      'aria-live': 'polite'
    });

    var backdropEl = el('div', {
      className: 'hx-ed-backdrop',
      onClick: function (ev) {
        if (ev.target === backdropEl) close();
      }
    });

    var drawerEl = el('section', {
      className: 'hx-ed-drawer',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'hx-editor-heading',
      tabIndex: '-1'
    });

    var titleWrap = el('div', { className: 'hx-ed-titlewrap' }, [
      el('div', { className: 'hx-ed-eyebrow', textContent: 'HEXAPOD.INFO // TEAM EDIT STUDIO' }),
      el('h2', { id: 'hx-editor-heading', className: 'hx-ed-title', textContent: 'Edit progress.json' }),
      el('div', { className: 'hx-ed-badges' }, [
        (ui.draftBadgeEl = el('span', { className: 'hx-ed-pill live', textContent: 'Synced with live' })),
        (ui.liveSummaryEl = el('span', { className: 'hx-ed-pill info', textContent: 'Updated —' }))
      ])
    ]);

    var headActions = el('div', { className: 'hx-ed-head-actions' });
    var closeBtn = el('button', {
      type: 'button',
      className: 'hx-ed-btn sm',
      'aria-label': 'Close Team Edit Studio',
      textContent: 'Close ×',
      onClick: close
    });
    headActions.appendChild(closeBtn);

    var headerEl = el('div', { className: 'hx-ed-header' }, [titleWrap, headActions]);

    var tabsEl = el('div', { className: 'hx-ed-tabs', role: 'tablist', 'aria-label': 'Editor sections' });
    var tabDefs = [
      { id: 'build', label: 'Build & Milestones' },
      { id: 'log', label: 'Build Log & Parts' },
      { id: 'access', label: 'Access Checklist' },
      { id: 'publish', label: 'Publish & Export' }
    ];
    tabDefs.forEach(function (t) {
      var tabBtn = el('button', {
        type: 'button',
        className: 'hx-ed-tab',
        role: 'tab',
        'data-tab': t.id,
        'aria-selected': String(ui.activeTab === t.id),
        textContent: t.label,
        onClick: function () {
          ui.activeTab = t.id;
          renderTabs();
          renderBody();
        }
      });
      tabsEl.appendChild(tabBtn);
    });

    var bodyEl = el('div', { className: 'hx-ed-body' });

    drawerEl.appendChild(headerEl);
    drawerEl.appendChild(tabsEl);
    drawerEl.appendChild(bodyEl);
    backdropEl.appendChild(drawerEl);

    rootEl.appendChild(toastEl);
    rootEl.appendChild(backdropEl);
    (document.body || document.documentElement).appendChild(rootEl);

    ui.rootEl = rootEl;
    ui.toastEl = toastEl;
    ui.backdropEl = backdropEl;
    ui.drawerEl = drawerEl;
    ui.tabsEl = tabsEl;
    ui.bodyEl = bodyEl;

    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && ui.isOpen) {
        close();
      }
    });
  }

  function updateHeaderIndicators() {
    if (!ui.draftBadgeEl || !ui.liveSummaryEl) return;
    var state = ensureWorkingState();
    var draftActive = hasDraft();
    ui.draftBadgeEl.className = 'hx-ed-pill ' + (draftActive ? 'draft' : 'live');
    ui.draftBadgeEl.textContent = draftActive ? 'Local draft active' : 'Synced with live';
    ui.liveSummaryEl.textContent = 'Updated ' + (state.updated || '—');
  }

  function renderTabs() {
    if (!ui.tabsEl) return;
    var buttons = ui.tabsEl.querySelectorAll('[data-tab]');
    for (var i = 0; i < buttons.length; i += 1) {
      var btn = buttons[i];
      btn.setAttribute('aria-selected', String(btn.getAttribute('data-tab') === ui.activeTab));
    }
  }

  function renderToast() {
    if (!ui.toastEl) return;
    if (!hasDraft() || ui.isOpen || ui.toastDismissed) {
      ui.toastEl.className = 'hx-ed-toast';
      ui.toastEl.replaceChildren();
      return;
    }

    ui.toastEl.className = 'hx-ed-toast show';
    ui.toastEl.replaceChildren(
      el('div', { className: 'hx-ed-row' }, [
        el('strong', { style: 'color:var(--warning);font-size:13px', textContent: 'Local draft active' }),
        el('button', {
          type: 'button',
          className: 'hx-ed-btn sm',
          textContent: 'Hide',
          onClick: function () {
            ui.toastDismissed = true;
            renderToast();
          }
        })
      ]),
      el('div', {
        className: 'hx-ed-sub',
        textContent: 'Saved progress.json edits are waiting in this browser.'
      }),
      el('div', { className: 'hx-ed-row' }, [
        el('button', {
          type: 'button',
          className: 'hx-ed-btn primary sm',
          textContent: 'Resume Editing',
          onClick: open
        }),
        el('button', {
          type: 'button',
          className: 'hx-ed-btn sm',
          textContent: 'Preview on Page',
          onClick: function () {
            var draft = readDraftFromStorage();
            if (draft) {
              ui.workingState = deepClone(draft);
              if (typeof callbacks.onStateChange === 'function') {
                callbacks.onStateChange(deepClone(ui.workingState), 'Local draft');
              }
            }
          }
        }),
        el('button', {
          type: 'button',
          className: 'hx-ed-btn danger sm',
          textContent: 'Discard',
          onClick: discardLocalDraft
        })
      ])
    );
  }

  function renderDraftActionBar(container) {
    var draftActive = hasDraft();
    var bar = el('div', { className: 'hx-ed-banner ' + (draftActive ? 'warn' : 'info') });
    bar.appendChild(
      el('div', {
        textContent: draftActive
          ? 'Local draft active in this browser (hexapod_progress_draft_v1). Edits update the page preview live until you publish or discard.'
          : 'Editing live snapshot. Any change saves automatically to local draft in this browser.'
      })
    );

    var btnRow = el('div', { className: 'hx-ed-row', style: 'justify-content:flex-start' });
    if (draftActive) {
      btnRow.appendChild(
        el('button', {
          type: 'button',
          className: 'hx-ed-btn sm',
          textContent: 'Preview Draft on Page',
          onClick: function () {
            if (typeof callbacks.onStateChange === 'function') {
              callbacks.onStateChange(deepClone(ensureWorkingState()), 'Local draft');
            }
          }
        })
      );

      if (!ui.confirmDiscard) {
        btnRow.appendChild(
          el('button', {
            type: 'button',
            className: 'hx-ed-btn danger sm',
            textContent: 'Discard Local Draft',
            onClick: function () {
              ui.confirmDiscard = true;
              renderBody();
            }
          })
        );
      } else {
        btnRow.appendChild(
          el('button', {
            type: 'button',
            className: 'hx-ed-btn danger sm',
            textContent: 'Confirm Discard Draft',
            onClick: discardLocalDraft
          })
        );
        btnRow.appendChild(
          el('button', {
            type: 'button',
            className: 'hx-ed-btn sm',
            textContent: 'Cancel',
            onClick: function () {
              ui.confirmDiscard = false;
              renderBody();
            }
          })
        );
      }
    }

    btnRow.appendChild(
      el('button', {
        type: 'button',
        className: 'hx-ed-btn warn sm',
        textContent: 'Reset to Live',
        onClick: resetToLive
      })
    );

    bar.appendChild(btnRow);
    container.appendChild(bar);
  }

  function renderBuildTab(container) {
    var state = ensureWorkingState();

    var choiceCard = el('div', { className: 'hx-ed-card' });
    choiceCard.appendChild(el('h3', { textContent: 'Build & Cost Tier Choice' }));
    choiceCard.appendChild(
      el('p', {
        className: 'hx-ed-sub',
        textContent: 'Record the agreed build path, BOM tier, and current headline.'
      })
    );

    var buildOptions = [
      { id: 'ar6s', name: 'AR-6S · Serial Arm', sub: 'Recommended first · 6 servos · 350 mm / 100 g' },
      { id: 'hex6p', name: 'HEX-6P · Stewart Platform', sub: '6-DOF rotary platform · ball balancing' }
    ];
    var buildWrap = el('div', { className: 'hx-ed-field' }, [
      el('span', { className: 'hx-ed-label', textContent: 'selectedBuild' })
    ]);
    var buildSeg = el('div', { className: 'hx-ed-seg' });
    buildOptions.forEach(function (opt) {
      var btn = el('button', {
        type: 'button',
        className: 'hx-ed-choice',
        'aria-pressed': String(state.selectedBuild === opt.id),
        onClick: function () {
          state.selectedBuild = opt.id;
          commitDraftChange();
          renderBody();
        }
      }, [
        el('strong', { textContent: opt.name }),
        el('span', { textContent: opt.sub })
      ]);
      buildSeg.appendChild(btn);
    });
    buildWrap.appendChild(buildSeg);
    choiceCard.appendChild(buildWrap);

    var tierOptions = [
      { id: 'low', name: 'Low Tier', sub: 'Budget / core parts' },
      { id: 'medium', name: 'Medium Tier', sub: 'Balanced / DS3225 shoulder' },
      { id: 'high', name: 'High Tier', sub: 'Upgraded servos & spares' }
    ];
    var tierWrap = el('div', { className: 'hx-ed-field' }, [
      el('span', { className: 'hx-ed-label', textContent: 'selectedTier' })
    ]);
    var tierSeg = el('div', { className: 'hx-ed-seg' });
    tierOptions.forEach(function (opt) {
      var btn = el('button', {
        type: 'button',
        className: 'hx-ed-choice',
        'aria-pressed': String(state.selectedTier === opt.id),
        onClick: function () {
          state.selectedTier = opt.id;
          commitDraftChange();
          renderBody();
        }
      }, [
        el('strong', { textContent: opt.name }),
        el('span', { textContent: opt.sub })
      ]);
      tierSeg.appendChild(btn);
    });
    tierWrap.appendChild(tierSeg);
    choiceCard.appendChild(tierWrap);

    var stepRow = el('div', { className: 'hx-ed-grid2' }, [
      el('label', { className: 'hx-ed-field' }, [
        el('span', { className: 'hx-ed-label', textContent: 'activeStep Headline' }),
        el('input', {
          type: 'text',
          value: state.activeStep || '',
          placeholder: 'What is the immediate bench step?',
          onInput: function (ev) {
            state.activeStep = ev.target.value;
            commitDraftChange();
          }
        })
      ]),
      el('label', { className: 'hx-ed-field' }, [
        el('span', { className: 'hx-ed-label', textContent: 'updated (YYYY-MM-DD)' }),
        el('input', {
          type: 'date',
          value: state.updated || todayIso(),
          onChange: function (ev) {
            state.updated = ev.target.value || todayIso();
            commitDraftChange({ preserveDate: true });
          }
        })
      ])
    ]);
    choiceCard.appendChild(stepRow);
    container.appendChild(choiceCard);

    var msCard = el('div', { className: 'hx-ed-card' });
    msCard.appendChild(el('h3', { textContent: 'Milestones' }));
    msCard.appendChild(
      el('p', {
        className: 'hx-ed-sub',
        textContent: 'Update status, percent complete, and one-sentence observed bench note for each phase.'
      })
    );

    if (!Array.isArray(state.milestones)) {
      state.milestones = [];
    }

    if (state.milestones.length === 0) {
      msCard.appendChild(el('p', { className: 'hx-ed-sub', textContent: 'No milestones defined in state.' }));
    }

    state.milestones.forEach(function (m, idx) {
      var item = el('div', { className: 'hx-ed-item' });
      var phaseLabel = m.phase !== undefined && m.phase !== null ? 'PHASE 0' + m.phase : 'PHASE ' + idx;
      var header = el('div', { className: 'hx-ed-row' }, [
        el('strong', { style: 'font-size:14px;color:#eef5ff', textContent: phaseLabel + ' · ' + (m.title || 'Milestone') }),
        el('span', {
          className: 'hx-ed-pill ' + (m.status === 'done' ? 'live' : m.status === 'doing' ? 'info' : ''),
          textContent: String(m.status || 'todo').toUpperCase()
        })
      ]);
      item.appendChild(header);

      var controls = el('div', { className: 'hx-ed-grid2' });
      var statusSelect = el('select', {
        value: m.status || 'todo',
        onChange: function (ev) {
          m.status = ev.target.value;
          commitDraftChange();
          renderBody();
        }
      }, [
        el('option', { value: 'todo', textContent: 'todo' }),
        el('option', { value: 'doing', textContent: 'doing' }),
        el('option', { value: 'done', textContent: 'done' })
      ]);
      statusSelect.value = m.status || 'todo';

      controls.appendChild(
        el('label', { className: 'hx-ed-field' }, [
          el('span', { className: 'hx-ed-label', textContent: 'Status' }),
          statusSelect
        ])
      );

      var pctVal = Math.max(0, Math.min(100, Math.round(Number(m.percent) || 0)));
      var pctReadout = el('span', { className: 'hx-ed-pct', textContent: pctVal + '%' });
      var slider = el('input', {
        type: 'range',
        min: '0',
        max: '100',
        step: '1',
        value: String(pctVal),
        'aria-label': (m.title || phaseLabel) + ' percent',
        onInput: function (ev) {
          var next = Math.max(0, Math.min(100, Math.round(Number(ev.target.value) || 0)));
          m.percent = next;
          pctReadout.textContent = next + '%';
          commitDraftChange();
        }
      });

      controls.appendChild(
        el('label', { className: 'hx-ed-field' }, [
          el('span', { className: 'hx-ed-label', textContent: 'Percent (0–100)' }),
          el('div', { className: 'hx-ed-slider-row' }, [slider, pctReadout])
        ])
      );
      item.appendChild(controls);

      item.appendChild(
        el('label', { className: 'hx-ed-field' }, [
          el('span', { className: 'hx-ed-label', textContent: 'Note' }),
          el('textarea', {
            rows: '2',
            value: m.note || '',
            placeholder: 'Measured bench note...',
            onInput: function (ev) {
              m.note = ev.target.value;
              commitDraftChange();
            }
          })
        ])
      );

      msCard.appendChild(item);
    });

    container.appendChild(msCard);
  }

  function renderLogAndPartsTab(container) {
    var state = ensureWorkingState();
    if (!Array.isArray(state.log)) state.log = [];
    if (!Array.isArray(state.parts)) state.parts = [];

    var logCard = el('div', { className: 'hx-ed-card' });
    logCard.appendChild(el('h3', { textContent: 'Build Log & Kasper Notes' }));
    logCard.appendChild(
      el('p', {
        className: 'hx-ed-sub',
        textContent: 'Append dated bench results, calibration notes, or Kasper test observations.'
      })
    );

    var newDateInput = el('input', { type: 'date', value: todayIso() });
    var newAuthorSelect = el('select', {}, AUTHORS.map(function (a) {
      return el('option', { value: a, textContent: a });
    }));
    newAuthorSelect.value = 'Taedyn';
    var newTextInput = el('textarea', {
      rows: '2',
      placeholder: 'e.g. DS3225 shoulder centered at 90 deg, soft limits 35..145 deg verified unloaded.'
    });

    var addLogBox = el('div', { className: 'hx-ed-item' }, [
      el('div', { className: 'hx-ed-grid2' }, [
        el('label', { className: 'hx-ed-field' }, [
          el('span', { className: 'hx-ed-label', textContent: 'Date' }),
          newDateInput
        ]),
        el('label', { className: 'hx-ed-field' }, [
          el('span', { className: 'hx-ed-label', textContent: 'Author' }),
          newAuthorSelect
        ])
      ]),
      el('label', { className: 'hx-ed-field' }, [
        el('span', { className: 'hx-ed-label', textContent: 'Entry Text' }),
        newTextInput
      ]),
      el('div', { className: 'hx-ed-row' }, [
        el('button', {
          type: 'button',
          className: 'hx-ed-btn primary sm',
          textContent: '+ Append Log Entry',
          onClick: function () {
            var txt = String(newTextInput.value || '').trim();
            if (!txt) {
              newTextInput.focus();
              return;
            }
            state.log.push({
              date: newDateInput.value || todayIso(),
              author: newAuthorSelect.value || 'Taedyn',
              text: txt
            });
            newTextInput.value = '';
            commitDraftChange();
            renderBody();
          }
        })
      ])
    ]);
    logCard.appendChild(addLogBox);

    if (state.log.length === 0) {
      logCard.appendChild(el('p', { className: 'hx-ed-sub', textContent: 'No log entries yet.' }));
    } else {
      state.log.forEach(function (entry, idx) {
        var authorSelect = el('select', {}, [
          el('option', { value: '', textContent: 'Unspecified' })
        ].concat(
          AUTHORS.map(function (a) {
            return el('option', { value: a, textContent: a });
          })
        ));
        if (entry.author && AUTHORS.indexOf(entry.author) === -1) {
          authorSelect.appendChild(el('option', { value: entry.author, textContent: entry.author }));
        }
        authorSelect.value = entry.author || '';
        authorSelect.addEventListener('change', function (ev) {
          if (ev.target.value) {
            entry.author = ev.target.value;
          } else {
            delete entry.author;
          }
          commitDraftChange();
        });

        var entryRow = el('div', { className: 'hx-ed-item' }, [
          el('div', { className: 'hx-ed-row' }, [
            el('span', { className: 'hx-ed-label', textContent: 'Entry #' + (idx + 1) }),
            el('button', {
              type: 'button',
              className: 'hx-ed-btn danger sm',
              textContent: 'Remove',
              onClick: function () {
                state.log.splice(idx, 1);
                commitDraftChange();
                renderBody();
              }
            })
          ]),
          el('div', { className: 'hx-ed-grid2' }, [
            el('label', { className: 'hx-ed-field' }, [
              el('span', { className: 'hx-ed-label', textContent: 'Date' }),
              el('input', {
                type: 'date',
                value: entry.date || todayIso(),
                onChange: function (ev) {
                  entry.date = ev.target.value || todayIso();
                  commitDraftChange();
                }
              })
            ]),
            el('label', { className: 'hx-ed-field' }, [
              el('span', { className: 'hx-ed-label', textContent: 'Author' }),
              authorSelect
            ])
          ]),
          el('label', { className: 'hx-ed-field' }, [
            el('span', { className: 'hx-ed-label', textContent: 'Text' }),
            el('textarea', {
              rows: '2',
              value: entry.text || '',
              onInput: function (ev) {
                entry.text = ev.target.value;
                commitDraftChange();
              }
            })
          ])
        ]);
        logCard.appendChild(entryRow);
      });
    }
    container.appendChild(logCard);

    var partsCard = el('div', { className: 'hx-ed-card' });
    partsCard.appendChild(el('h3', { textContent: 'Parts Tracker' }));
    partsCard.appendChild(
      el('p', {
        className: 'hx-ed-sub',
        textContent: 'Track hardware delivery and bench verification (Proposed, Ordered, Delivered, Verified, or custom).'
      })
    );

    state.parts.forEach(function (part, idx) {
      var isPreset = PART_STATUS_PRESETS.indexOf(part.status) !== -1;
      var statusSelect = el('select', {}, PART_STATUS_PRESETS.map(function (st) {
        return el('option', { value: st, textContent: st });
      }).concat([el('option', { value: '__custom__', textContent: 'Custom status...' })]));
      statusSelect.value = isPreset ? part.status : '__custom__';

      var customInput = el('input', {
        type: 'text',
        value: isPreset ? '' : (part.status || ''),
        placeholder: 'Custom status (e.g. Verify before use)',
        style: isPreset ? 'display:none' : ''
      });

      statusSelect.addEventListener('change', function (ev) {
        if (ev.target.value === '__custom__') {
          customInput.style.display = '';
          part.status = customInput.value || 'Verify before use';
          customInput.value = part.status;
          customInput.focus();
        } else {
          customInput.style.display = 'none';
          part.status = ev.target.value;
        }
        commitDraftChange();
      });

      customInput.addEventListener('input', function (ev) {
        part.status = ev.target.value;
        commitDraftChange();
      });

      var partRow = el('div', { className: 'hx-ed-item' }, [
        el('div', { className: 'hx-ed-grid2' }, [
          el('label', { className: 'hx-ed-field' }, [
            el('span', { className: 'hx-ed-label', textContent: 'Part / Subsystem' }),
            el('input', {
              type: 'text',
              value: part.name || '',
              onInput: function (ev) {
                part.name = ev.target.value;
                commitDraftChange();
              }
            })
          ]),
          el('div', { className: 'hx-ed-field' }, [
            el('span', { className: 'hx-ed-label', textContent: 'Status' }),
            statusSelect,
            customInput
          ])
        ]),
        el('div', { className: 'hx-ed-row', style: 'justify-content:flex-end' }, [
          el('button', {
            type: 'button',
            className: 'hx-ed-btn danger sm',
            textContent: 'Remove Row',
            onClick: function () {
              state.parts.splice(idx, 1);
              commitDraftChange();
              renderBody();
            }
          })
        ])
      ]);
      partsCard.appendChild(partRow);
    });

    var newPartName = el('input', { type: 'text', placeholder: 'e.g. DS3225 25kg shoulder servo + metal horn' });
    var newPartSelect = el('select', {}, PART_STATUS_PRESETS.map(function (st) {
      return el('option', { value: st, textContent: st });
    }).concat([el('option', { value: '__custom__', textContent: 'Custom status...' })]));
    var newPartCustom = el('input', {
      type: 'text',
      placeholder: 'Custom status...',
      style: 'display:none'
    });
    newPartSelect.addEventListener('change', function (ev) {
      newPartCustom.style.display = ev.target.value === '__custom__' ? '' : 'none';
    });

    var addPartBox = el('div', { className: 'hx-ed-item' }, [
      el('span', { className: 'hx-ed-label', textContent: 'Add New Part Row' }),
      el('div', { className: 'hx-ed-grid2' }, [
        el('label', { className: 'hx-ed-field' }, [
          el('span', { className: 'hx-ed-label', textContent: 'Name' }),
          newPartName
        ]),
        el('div', { className: 'hx-ed-field' }, [
          el('span', { className: 'hx-ed-label', textContent: 'Status' }),
          newPartSelect,
          newPartCustom
        ])
      ]),
      el('div', { className: 'hx-ed-row' }, [
        el('button', {
          type: 'button',
          className: 'hx-ed-btn primary sm',
          textContent: '+ Add Part',
          onClick: function () {
            var name = String(newPartName.value || '').trim();
            if (!name) {
              newPartName.focus();
              return;
            }
            var st = newPartSelect.value === '__custom__'
              ? (String(newPartCustom.value || '').trim() || 'Proposed')
              : newPartSelect.value;
            state.parts.push({ name: name, status: st });
            newPartName.value = '';
            newPartCustom.value = '';
            commitDraftChange();
            renderBody();
          }
        })
      ])
    ]);
    partsCard.appendChild(addPartBox);
    container.appendChild(partsCard);
  }

  function renderAccessTab(container) {
    var state = ensureWorkingState();
    var checklist = isPlainObject(state.accessChecklist) ? state.accessChecklist : {};
    var doneCount = ACCESS_FIELDS.filter(function (f) {
      return Boolean(checklist[f.key]);
    }).length;

    var card = el('div', { className: 'hx-ed-card' });
    card.appendChild(
      el('div', { className: 'hx-ed-row' }, [
        el('h3', { textContent: 'Access & Handoff Checklist' }),
        el('span', {
          className: 'hx-ed-pill ' + (doneCount === ACCESS_FIELDS.length ? 'live' : 'draft'),
          textContent: doneCount + ' / ' + ACCESS_FIELDS.length + ' confirmed'
        })
      ])
    );
    card.appendChild(
      el('p', {
        className: 'hx-ed-sub',
        textContent: 'Track staged setup milestones across GitHub, OSU Student Pack, branch protection, DNS, and Google Drive.'
      })
    );

    ACCESS_FIELDS.forEach(function (item) {
      var checked = Boolean(checklist[item.key]);
      var checkbox = el('input', {
        type: 'checkbox',
        checked: checked,
        onChange: function (ev) {
          if (!isPlainObject(state.accessChecklist)) {
            state.accessChecklist = {};
          }
          state.accessChecklist[item.key] = Boolean(ev.target.checked);
          commitDraftChange();
          renderBody();
        }
      });

      var row = el('label', { className: 'hx-ed-check' }, [
        el('span', { className: 'hx-ed-check-main' }, [
          checkbox,
          el('span', { textContent: item.label })
        ]),
        el('span', {
          className: 'hx-ed-pill ' + (checked ? 'live' : 'draft'),
          textContent: checked ? 'Done' : 'Pending'
        })
      ]);
      card.appendChild(row);
    });

    container.appendChild(card);
  }

  function loadStoredTokenState() {
    var sStore = getSessionStorage();
    var lStore = getLocalStorage();
    var remember = storageGet(lStore, PERSIST_OPTIN_KEY) === '1';
    var sessionPat = storageGet(sStore, SESSION_PAT_KEY) || '';
    var persistPat = remember ? (storageGet(lStore, PERSIST_PAT_KEY) || '') : '';
    return {
      token: sessionPat || persistPat || '',
      remember: remember
    };
  }

  function saveStoredToken(token, remember) {
    var sStore = getSessionStorage();
    var lStore = getLocalStorage();
    var clean = String(token || '').trim();

    if (clean) {
      storageSet(sStore, SESSION_PAT_KEY, clean);
    } else {
      storageRemove(sStore, SESSION_PAT_KEY);
    }

    if (remember) {
      storageSet(lStore, PERSIST_OPTIN_KEY, '1');
      if (clean) {
        storageSet(lStore, PERSIST_PAT_KEY, clean);
      } else {
        storageRemove(lStore, PERSIST_PAT_KEY);
      }
    } else {
      storageRemove(lStore, PERSIST_OPTIN_KEY);
      storageRemove(lStore, PERSIST_PAT_KEY);
    }
  }

  function clearStoredToken() {
    storageRemove(getSessionStorage(), SESSION_PAT_KEY);
    storageRemove(getLocalStorage(), PERSIST_PAT_KEY);
    storageRemove(getLocalStorage(), PERSIST_OPTIN_KEY);
  }

  function formatGitHubError(status, payload) {
    var apiMessage = payload && payload.message ? String(payload.message) : '';
    var hint = '';
    if (status === 401) {
      hint = '401 Unauthorized — Token is invalid, expired, or revoked. Generate a fresh fine-grained PAT and retry.';
    } else if (status === 403) {
      hint = '403 Forbidden — Token lacks required fine-grained repository permissions (needs Contents: Read & write, plus Pull requests: Read & write for PR mode) or hit a rate limit.';
    } else if (status === 404) {
      hint = '404 Not Found — Verify owner, repo, branch, and file path, or ensure your fine-grained PAT grants access to this repository.';
    } else if (status === 409) {
      hint = '409 Conflict — File changed on GitHub since your snapshot loaded. Use PR mode or click "Reset to Live" and retry.';
    } else if (status === 422) {
      hint = '422 Unprocessable Entity — GitHub rejected the branch or PR (no diff vs base branch, branch already exists, or invalid target branch).';
    } else {
      hint = 'GitHub API error (' + status + ').';
    }
    return apiMessage ? hint + ' Details: ' + apiMessage : hint;
  }

  function encodePathSegments(path) {
    return String(path || '')
      .replace(/^\/+/, '')
      .split('/')
      .filter(Boolean)
      .map(encodeURIComponent)
      .join('/');
  }

  function githubRequest(method, url, token, bodyObj) {
    var headers = {
      'Accept': 'application/vnd.github+json',
      'Authorization': 'Bearer ' + token,
      'X-GitHub-Api-Version': '2022-11-28'
    };
    var fetchOpts = {
      method: method,
      headers: headers
    };
    if (bodyObj !== undefined) {
      headers['Content-Type'] = 'application/json';
      fetchOpts.body = JSON.stringify(bodyObj);
    }

    return root.fetch(url, fetchOpts).then(function (res) {
      return res.text().then(function (txt) {
        var parsed = null;
        try {
          parsed = txt ? JSON.parse(txt) : null;
        } catch (_err) {
          parsed = null;
        }
        if (!res.ok) {
          var err = new Error(formatGitHubError(res.status, parsed));
          err.status = res.status;
          err.payload = parsed;
          throw err;
        }
        return parsed;
      });
    });
  }

  function buildPrBody(state) {
    var lines = [
      'Updated via Hexapod.info Team Edit Studio.',
      '',
      '- **Updated:** `' + (state.updated || todayIso()) + '`',
      '- **Build / Tier:** `' + (state.selectedBuild || 'unset') + '` / `' + (state.selectedTier || 'unset') + '`',
      '- **Active Step:** ' + (state.activeStep || '(none)')
    ];
    if (Array.isArray(state.milestones) && state.milestones.length) {
      lines.push('', '### Milestones');
      state.milestones.forEach(function (m) {
        lines.push('- Phase ' + m.phase + ' (' + m.title + '): `' + m.status + '` (' + m.percent + '%) — ' + (m.note || ''));
      });
    }
    if (Array.isArray(state.log) && state.log.length) {
      var latest = state.log[state.log.length - 1];
      lines.push('', '### Latest Log Entry', '- `' + latest.date + '`' + (latest.author ? ' (' + latest.author + ')' : '') + ': ' + latest.text);
    }
    return lines.join('\n');
  }

  function publishToGitHub(params) {
    var owner = String(params.owner || '').trim();
    var repo = String(params.repo || '').trim();
    var branch = String(params.branch || '').trim();
    var path = String(params.path || 'progress.json').replace(/^\/+/, '').trim();
    var mode = params.mode === 'direct' ? 'direct' : 'pr';
    var message = String(params.message || '').trim() || 'Update progress.json via Team Edit Studio';
    var token = String(params.token || '').trim();

    if (!owner || !repo || !branch || !path) {
      ui.publishStatus = {
        tone: 'bad',
        title: 'Missing repository settings',
        message: 'Fill in owner, repo, branch, and file path before publishing.'
      };
      renderBody();
      return;
    }

    if (!token) {
      ui.publishStatus = {
        tone: 'bad',
        title: 'Token required for GitHub API publish',
        message: 'Paste a fine-grained GitHub PAT above, or use Download / Copy JSON or Edit on GitHub Web UI below.'
      };
      renderBody();
      return;
    }

    var state = ensureWorkingState();
    var prettyJson = formatPrettyJson(state);
    var encodedContent = utf8ToBase64(prettyJson);
    var apiBase = 'https://api.github.com/repos/' + encodeURIComponent(owner) + '/' + encodeURIComponent(repo);
    var encodedPath = encodePathSegments(path);
    var encodedBranchPath = encodePathSegments(branch);

    ui.publishing = true;
    ui.publishStatus = {
      tone: 'info',
      title: mode === 'pr' ? 'Opening Pull Request...' : 'Committing directly...',
      message: 'Contacting GitHub REST API v3 for ' + owner + '/' + repo + ' (' + branch + ').'
    };
    renderBody();

    var runFlow;
    if (mode === 'direct') {
      var directContentsUrl = apiBase + '/contents/' + encodedPath + '?ref=' + encodeURIComponent(branch);
      runFlow = githubRequest('GET', directContentsUrl, token)
        .then(function (fileData) {
          return githubRequest('PUT', apiBase + '/contents/' + encodedPath, token, {
            message: message,
            content: encodedContent,
            branch: branch,
            sha: fileData.sha
          });
        })
        .then(function (putRes) {
          var commitUrl = (putRes && putRes.commit && putRes.commit.html_url) ||
            'https://github.com/' + encodeURIComponent(owner) + '/' + encodeURIComponent(repo) + '/blob/' + encodedBranchPath + '/' + encodedPath;
          ui.publishing = false;
          ui.publishStatus = {
            tone: 'ok',
            title: 'Committed to ' + branch,
            message: 'Updated ' + path + ' directly on ' + owner + '/' + repo + '.',
            url: commitUrl,
            urlLabel: 'View commit on GitHub ↗'
          };
          renderBody();
        });
    } else {
      var newBranch = 'progress-' + timestampSlug();
      runFlow = githubRequest('GET', apiBase + '/git/ref/heads/' + encodedBranchPath, token)
        .then(function (refRes) {
          var baseSha = refRes && refRes.object && refRes.object.sha;
          if (!baseSha) throw new Error('Base branch SHA missing from GitHub response.');
          return githubRequest('POST', apiBase + '/git/refs', token, {
            ref: 'refs/heads/' + newBranch,
            sha: baseSha
          });
        })
        .then(function () {
          return githubRequest('GET', apiBase + '/contents/' + encodedPath + '?ref=' + encodeURIComponent(newBranch), token)
            .catch(function (err) {
              if (err && err.status === 404) return { sha: undefined };
              throw err;
            });
        })
        .then(function (fileData) {
          var putPayload = {
            message: message,
            content: encodedContent,
            branch: newBranch
          };
          if (fileData && fileData.sha) {
            putPayload.sha = fileData.sha;
          }
          return githubRequest('PUT', apiBase + '/contents/' + encodedPath, token, putPayload);
        })
        .then(function () {
          return githubRequest('POST', apiBase + '/pulls', token, {
            title: message,
            head: newBranch,
            base: branch,
            body: buildPrBody(state)
          });
        })
        .then(function (prRes) {
          ui.publishing = false;
          ui.publishStatus = {
            tone: 'ok',
            title: 'Pull Request #' + (prRes && prRes.number ? prRes.number : '') + ' opened',
            message: 'Branch ' + newBranch + ' targets ' + branch + ' on ' + owner + '/' + repo + '.',
            url: prRes && prRes.html_url,
            urlLabel: 'Review & merge Pull Request ↗'
          };
          renderBody();
        });
    }

    runFlow.catch(function (err) {
      ui.publishing = false;
      ui.publishStatus = {
        tone: 'bad',
        title: 'Publish failed',
        message: (err && err.message) || 'Network or GitHub API error.'
      };
      renderBody();
    });
  }

  function renderPublishTab(container) {
    var state = ensureWorkingState();
    var defaults = getRepoDefaults();
    var prettyJson = formatPrettyJson(state);
    var tokenState = loadStoredTokenState();

    var ownerInput = el('input', { type: 'text', value: defaults.owner });
    var repoInput = el('input', { type: 'text', value: defaults.repo });
    var branchInput = el('input', { type: 'text', value: defaults.branch });
    var pathInput = el('input', { type: 'text', value: defaults.path });

    var modeSelect = el('select', {}, [
      el('option', { value: 'pr', textContent: 'Open Pull Request (Recommended)' }),
      el('option', { value: 'direct', textContent: 'Direct Commit to branch' })
    ]);
    modeSelect.value = 'pr';

    var messageInput = el('input', {
      type: 'text',
      value: 'Update progress.json: ' + (state.activeStep || 'milestone sync').slice(0, 52)
    });

    var patInput = el('input', {
      type: 'password',
      autocomplete: 'off',
      value: tokenState.token,
      placeholder: 'github_pat_... (fine-grained: Contents + Pull requests R/W)'
    });

    var rememberCheckbox = el('input', {
      type: 'checkbox',
      checked: tokenState.remember
    });

    var syncTokenStorage = function () {
      saveStoredToken(patInput.value, rememberCheckbox.checked);
    };
    patInput.addEventListener('input', syncTokenStorage);
    rememberCheckbox.addEventListener('change', syncTokenStorage);

    var editWebLink = el('a', {
      className: 'hx-ed-btn sm',
      target: '_blank',
      rel: 'noopener noreferrer',
      textContent: 'Edit progress.json on GitHub.com ↗'
    });
    var devWebLink = el('a', {
      className: 'hx-ed-btn sm',
      target: '_blank',
      rel: 'noopener noreferrer',
      textContent: 'Open github.dev Web IDE ↗'
    });

    function refreshWebLinks() {
      var o = encodeURIComponent(String(ownerInput.value || defaults.owner).trim());
      var r = encodeURIComponent(String(repoInput.value || defaults.repo).trim());
      var b = encodePathSegments(String(branchInput.value || defaults.branch).trim());
      var p = encodePathSegments(String(pathInput.value || defaults.path).trim());
      editWebLink.href = 'https://github.com/' + o + '/' + r + '/edit/' + b + '/' + p;
      devWebLink.href = 'https://github.dev/' + o + '/' + r;
    }
    [ownerInput, repoInput, branchInput, pathInput].forEach(function (inp) {
      inp.addEventListener('input', refreshWebLinks);
    });
    refreshWebLinks();

    var apiCard = el('div', { className: 'hx-ed-card' });
    apiCard.appendChild(
      el('div', { className: 'hx-ed-row' }, [
        el('h3', { textContent: '1. Publish via GitHub API (Token Optional)' }),
        el('span', { className: 'hx-ed-pill info', textContent: 'REST API v3' })
      ])
    );
    apiCard.appendChild(
      el('p', {
        className: 'hx-ed-sub',
        textContent: 'Use a repo-scoped fine-grained PAT (Contents: Read & write + Pull requests: Read & write). Stored only in sessionStorage unless you opt in below.'
      })
    );

    apiCard.appendChild(
      el('div', { className: 'hx-ed-grid2' }, [
        el('label', { className: 'hx-ed-field' }, [
          el('span', { className: 'hx-ed-label', textContent: 'Owner' }),
          ownerInput
        ]),
        el('label', { className: 'hx-ed-field' }, [
          el('span', { className: 'hx-ed-label', textContent: 'Repository' }),
          repoInput
        ]),
        el('label', { className: 'hx-ed-field' }, [
          el('span', { className: 'hx-ed-label', textContent: 'Branch' }),
          branchInput
        ]),
        el('label', { className: 'hx-ed-field' }, [
          el('span', { className: 'hx-ed-label', textContent: 'File Path' }),
          pathInput
        ])
      ])
    );

    apiCard.appendChild(
      el('div', { className: 'hx-ed-grid2' }, [
        el('label', { className: 'hx-ed-field' }, [
          el('span', { className: 'hx-ed-label', textContent: 'Publish Mode' }),
          modeSelect
        ]),
        el('label', { className: 'hx-ed-field' }, [
          el('span', { className: 'hx-ed-label', textContent: 'Commit / PR Title' }),
          messageInput
        ])
      ])
    );

    apiCard.appendChild(
      el('label', { className: 'hx-ed-field' }, [
        el('span', { className: 'hx-ed-label', textContent: 'Fine-Grained Personal Access Token (PAT)' }),
        patInput
      ])
    );

    apiCard.appendChild(
      el('div', { className: 'hx-ed-row' }, [
        el('label', { style: 'display:flex;align-items:center;gap:8px;font-size:12px;color:#a1b0c3;cursor:pointer' }, [
          rememberCheckbox,
          el('span', { textContent: 'Remember PAT in localStorage on this device' })
        ]),
        el('button', {
          type: 'button',
          className: 'hx-ed-btn danger sm',
          textContent: 'Clear Token',
          onClick: function () {
            clearStoredToken();
            patInput.value = '';
            rememberCheckbox.checked = false;
            ui.publishStatus = {
              tone: 'info',
              title: 'Token cleared',
              message: 'Removed PAT from sessionStorage and localStorage.'
            };
            renderBody();
          }
        })
      ])
    );

    apiCard.appendChild(
      el('div', { className: 'hx-ed-row' }, [
        el('button', {
          type: 'button',
          className: 'hx-ed-btn primary',
          disabled: ui.publishing,
          textContent: ui.publishing ? 'Publishing...' : 'Publish to GitHub',
          onClick: function () {
            publishToGitHub({
              owner: ownerInput.value,
              repo: repoInput.value,
              branch: branchInput.value,
              path: pathInput.value,
              mode: modeSelect.value,
              message: messageInput.value,
              token: patInput.value
            });
          }
        })
      ])
    );

    if (ui.publishStatus) {
      var banner = el('div', { className: 'hx-ed-banner ' + ui.publishStatus.tone }, [
        el('strong', { textContent: ui.publishStatus.title }),
        el('span', { textContent: ui.publishStatus.message })
      ]);
      if (ui.publishStatus.url) {
        banner.appendChild(
          el('a', {
            href: ui.publishStatus.url,
            target: '_blank',
            rel: 'noopener noreferrer',
            textContent: ui.publishStatus.urlLabel || ui.publishStatus.url
          })
        );
      }
      apiCard.appendChild(banner);
    }

    container.appendChild(apiCard);

    var copyFeedback = el('span', { className: 'hx-ed-sub', textContent: '' });
    var exportCard = el('div', { className: 'hx-ed-card' });
    exportCard.appendChild(
      el('div', { className: 'hx-ed-row' }, [
        el('h3', { textContent: '2. Download / Copy JSON' }),
        el('span', { className: 'hx-ed-pill live', textContent: prettyJson.length + ' chars' })
      ])
    );
    exportCard.appendChild(
      el('p', {
        className: 'hx-ed-sub',
        textContent: 'Copy formatted JSON or download progress.json to commit manually or paste on GitHub.'
      })
    );
    exportCard.appendChild(
      el('div', { className: 'hx-ed-row', style: 'justify-content:flex-start' }, [
        el('button', {
          type: 'button',
          className: 'hx-ed-btn sm',
          textContent: 'Copy JSON',
          onClick: function () {
            var finishCopy = function (ok) {
              copyFeedback.textContent = ok ? 'Copied formatted progress.json to clipboard.' : 'Copy blocked — select from preview below.';
            };
            if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
              navigator.clipboard.writeText(prettyJson).then(
                function () { finishCopy(true); },
                function () { finishCopy(false); }
              );
            } else {
              try {
                var ta = document.createElement('textarea');
                ta.value = prettyJson;
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.select();
                var copied = document.execCommand('copy');
                document.body.removeChild(ta);
                finishCopy(copied);
              } catch (_err) {
                finishCopy(false);
              }
            }
          }
        }),
        el('button', {
          type: 'button',
          className: 'hx-ed-btn sm',
          textContent: 'Download progress.json',
          onClick: function () {
            var blob = new Blob([prettyJson], { type: 'application/json;charset=utf-8' });
            var blobUrl = URL.createObjectURL(blob);
            var a = document.createElement('a');
            a.href = blobUrl;
            a.download = 'progress.json';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(function () { URL.revokeObjectURL(blobUrl); }, 1000);
            copyFeedback.textContent = 'Downloaded progress.json.';
          }
        }),
        copyFeedback
      ])
    );
    exportCard.appendChild(el('pre', { className: 'hx-ed-pre', textContent: prettyJson }));
    container.appendChild(exportCard);

    var webCard = el('div', { className: 'hx-ed-card' });
    webCard.appendChild(el('h3', { textContent: '3. Edit on GitHub Web UI (No Token Needed)' }));
    webCard.appendChild(
      el('p', {
        className: 'hx-ed-sub',
        textContent: 'Copy JSON above, then open progress.json directly in GitHub or the github.dev browser editor.'
      })
    );
    webCard.appendChild(
      el('div', { className: 'hx-ed-row', style: 'justify-content:flex-start' }, [
        editWebLink,
        devWebLink
      ])
    );
    container.appendChild(webCard);
  }

  function renderBody() {
    if (!ui.bodyEl) return;
    ui.bodyEl.replaceChildren();
    renderDraftActionBar(ui.bodyEl);

    if (ui.activeTab === 'build') {
      renderBuildTab(ui.bodyEl);
    } else if (ui.activeTab === 'log') {
      renderLogAndPartsTab(ui.bodyEl);
    } else if (ui.activeTab === 'access') {
      renderAccessTab(ui.bodyEl);
    } else {
      renderPublishTab(ui.bodyEl);
    }
  }

  function renderAll() {
    updateHeaderIndicators();
    renderTabs();
    renderBody();
    renderToast();
  }

  function ensureBootstrapped() {
    if (!ui.initialized) {
      init({});
    }
  }

  function init(options) {
    var opts = options || {};
    callbacks.getState = typeof opts.getState === 'function' ? opts.getState : callbacks.getState;
    callbacks.onStateChange = typeof opts.onStateChange === 'function' ? opts.onStateChange : callbacks.onStateChange;
    callbacks.getRepoConfig = typeof opts.getRepoConfig === 'function' ? opts.getRepoConfig : callbacks.getRepoConfig;

    injectStyles();
    injectRootDom();

    var savedDraft = readDraftFromStorage();
    if (savedDraft) {
      ui.workingState = deepClone(savedDraft);
      ui.dirty = true;
      ui.toastDismissed = false;
    } else {
      ui.workingState = getLiveStateClone();
      ui.dirty = false;
    }

    ui.initialized = true;
    renderAll();
  }

  function open() {
    ensureBootstrapped();
    ui.lastFocus = document.activeElement;
    if (!hasDraft()) {
      ui.workingState = getLiveStateClone();
      ui.dirty = false;
    } else {
      ui.workingState = deepClone(readDraftFromStorage());
      ui.dirty = true;
    }
    ui.isOpen = true;
    ui.confirmDiscard = false;
    if (ui.backdropEl) {
      ui.backdropEl.className = 'hx-ed-backdrop open';
    }
    renderAll();
    if (ui.drawerEl && typeof ui.drawerEl.focus === 'function') {
      ui.drawerEl.focus();
    }
  }

  function close() {
    ui.isOpen = false;
    if (ui.backdropEl) {
      ui.backdropEl.className = 'hx-ed-backdrop';
    }
    renderToast();
    if (ui.lastFocus && typeof ui.lastFocus.focus === 'function') {
      ui.lastFocus.focus();
    }
  }

  root.HexapodEditor = {
    init: init,
    open: open,
    close: close,
    hasDraft: hasDraft
  };
})(typeof window !== 'undefined' ? window : globalThis);
