/* Metadata Studio page. The whole component list lives here and is searched as you type. */
(function () {
  const vscode = acquireVsCodeApi();
  const S = window.MSSearch, TY = window.MSTypes;
  const T = 0, N = 1, BY = 2, AT = 3, NS = 4, FOLD = 5;
  const LIMIT = 300, ADD_ALL_MAX = 10000, GROUP_ROWS = 10; // each group shows its best ten, so every group is near the top

  // Lucide icons, outline (ISC licence, see ThirdPartyNotices.txt)
  const sv = p => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  const I = {
    search: sv('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>'),
    check: sv('<path d="M20 6 9 17l-5-5"/>'),
    x: sv('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'),
    plus: sv('<path d="M5 12h14"/><path d="M12 5v14"/>'),
    download: sv('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>'),
    refresh: sv('<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>'),
    copy: sv('<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>'),
    chevD: sv('<path d="m6 9 6 6 6-6"/>'),
    warn: sv('<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>'),
    field: sv('<rect width="20" height="12" x="2" y="6" rx="2"/><path d="M12 12h.01"/><path d="M17 12h.01"/><path d="M7 12h.01"/>'),
    braces: sv('<path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5c0 1.1.9 2 2 2h1"/><path d="M16 21h1a2 2 0 0 0 2-2v-5c0-1.1.9-2 2-2a2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1"/>'),
    flow: sv('<rect width="8" height="8" x="3" y="3" rx="2"/><path d="M7 11v4a2 2 0 0 0 2 2h4"/><rect width="8" height="8" x="13" y="13" rx="2"/>'),
    rule: sv('<path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>'),
    layout: sv('<rect width="18" height="7" x="3" y="3" rx="1"/><rect width="9" height="7" x="3" y="14" rx="1"/><rect width="5" height="7" x="16" y="14" rx="1"/>'),
    tag: sv('<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r="1"/>'),
    chart: sv('<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>'),
    gauge: sv('<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>'),
    mail: sv('<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>'),
    box: sv('<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>'),
    shield: sv('<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>'),
    user: sv('<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>'),
    panels: sv('<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/>'),
    zap: sv('<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>'),
    list: sv('<path d="M3 12h.01"/><path d="M3 18h.01"/><path d="M3 6h.01"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M8 6h13"/>'),
    archive: sv('<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>'),
    code: sv('<path d="m18 16 4-4-4-4"/><path d="m6 8-4 4 4 4"/><path d="m14.5 4-5 16"/>'),
    browser: sv('<rect width="20" height="16" x="2" y="4" rx="2"/><path d="M2 9h20"/>'),
    text: sv('<path d="M17 6.1H3"/><path d="M21 12.1H3"/><path d="M15.1 18H3"/>'),
    db: sv('<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5V19A9 3 0 0 0 21 19V5"/><path d="M3 12A9 3 0 0 0 21 12"/>'),
    link: sv('<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>'),
    app: sv('<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>'),
    key: sv('<path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4"/><path d="m21 2-9.6 9.6"/><circle cx="7.5" cy="15.5" r="5.5"/>'),
    file: sv('<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>'),
    folder: sv('<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>')
  };
  // type -> [icon, colour]
  const GLYPH = {
    CustomField: ['field', 'blue'], CustomObject: ['box', 'blue'], ApexClass: ['braces', 'purple'], ApexTrigger: ['zap', 'purple'],
    Flow: ['flow', 'green'], FlowDefinition: ['flow', 'green'], ValidationRule: ['rule', 'yellow'], Layout: ['layout', 'blue'],
    FlexiPage: ['panels', 'blue'], RecordType: ['tag', 'red'], Report: ['chart', 'green'], ReportType: ['chart', 'green'], Dashboard: ['gauge', 'green'],
    EmailTemplate: ['mail', 'purple'], PermissionSet: ['shield', 'red'], PermissionSetGroup: ['shield', 'red'], Profile: ['user', 'red'],
    CustomPermission: ['key', 'red'], LightningComponentBundle: ['code', 'yellow'], AuraDefinitionBundle: ['code', 'yellow'],
    ApexPage: ['browser', 'purple'], ApexComponent: ['browser', 'purple'], StaticResource: ['archive', 'orange'], ListView: ['list', 'blue'],
    CustomLabel: ['text', 'orange'], CustomMetadata: ['db', 'orange'], GlobalValueSet: ['list', 'orange'], WebLink: ['link', 'blue'],
    QuickAction: ['zap', 'blue'], CustomTab: ['browser', 'blue'], CustomApplication: ['app', 'blue'], NamedCredential: ['key', 'orange'],
    Document: ['file', 'orange'], CompactLayout: ['layout', 'blue'], FieldSet: ['field', 'blue'], BusinessProcess: ['flow', 'green'],
    WorkflowRule: ['flow', 'green'], ApprovalProcess: ['flow', 'green'], SharingCriteriaRule: ['shield', 'red'], SharingOwnerRule: ['shield', 'red']
  };

  I.brand = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9.8" cy="9.8" r="6.85"/><path d="m14.85 14.85 6.05 6.05"/><path d="M6.75 7.25h6.1M6.75 9.8h4.8M6.75 12.35h5.55"/></svg>';
  I.history = sv('<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>');
  I.chevU = sv('<path d="m18 15-6-6-6 6"/>');
  I.chevR = sv('<path d="m9 18 6-6-6-6"/>');
  I.pin = sv('<path d="M12 17v5"/><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/>');
  I.filter = sv('<path d="M10 5H3"/><path d="M12 19H3"/><path d="M14 3v4"/><path d="M16 17v4"/><path d="M21 12h-9"/><path d="M21 19h-5"/><path d="M21 5h-7"/><path d="M8 10v4"/><path d="M8 12H3"/>');

  const st = {
    org: null, types: [], items: [], readAt: 0, reading: null, background: false, miss: false, basket: new Map(), recent: [],
    prefs: { hideManaged: true, days: 0 }, project: null, q: '', facet: null, focus: 0, rows: [], busy: false,
    error: '', fatal: '', copied: 0, now: Date.now(), popOpen: false, missAsked: '',
    scope: new Set(), pins: null, typeUse: {}, orgCounts: new Map(), countsKey: '', sugg: [], picker: null,
    groups: null, collapsed: new Set(), review: false, weekCounts: new Map()
  };
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');
  const KEY_K = isMac ? '⌘K' : 'Ctrl K', KEY_ENTER = isMac ? '⌘↵' : 'Ctrl ↵';
  const KIND = { sandbox: 'Sandbox', scratch: 'Scratch org', devhub: 'Dev Hub' };
  // the strip's types when you haven't pinned any and haven't retrieved enough to learn from
  const DEFAULT_PINS = ['ApexClass', 'CustomField', 'LightningComponentBundle', 'Flow', 'PermissionSet', 'Layout', 'ApexTrigger', 'CustomObject', 'FlexiPage'];
  const PIN_COUNT = 6;

  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const keyOf = it => st.types[it[T]].name + '\u0000' + it[N] + '\u0000' + (it[FOLD] ? 1 : 0);
  const keyOfComp = c => c.type + '\u0000' + c.fullName + '\u0000' + (c.folder ? 1 : 0);
  const comp = it => ({ type: st.types[it[T]].name, fullName: it[N], folder: it[FOLD] ? 1 : 0 });
  const fmt = n => n.toLocaleString();
  /** "apex class" -> "apex classes", "custom field" -> "custom fields", "query policy" -> "query policies" */
  const plural = w => (/(s|x|z|ch|sh)$/.test(w) ? w + 'es' : /[^aeiou]y$/.test(w) ? w.slice(0, -1) + 'ies' : w + 's');
  const orgLabel = () => (st.org ? st.org.label : 'the org');

  function glyph(typeName, isFolder) {
    const g = isFolder ? ['folder', (GLYPH[typeName] || [0, 'blue'])[1]] : (GLYPH[typeName] || ['file', null]);
    return '<span class="g"' + (g[1] ? ' style="--tc:var(--c-' + g[1] + ')"' : '') + '>' + I[g[0]] + '</span>';
  }
  function when(it) {
    if (!it[AT]) return it[BY] ? avatar(it[BY]) + '<span class="who" title="' + esc(it[BY]) + '">' + esc(it[BY].split(/\s+/)[0]) + '</span>' : '';
    const d = Math.floor((st.now - it[AT]) / 86400000), dt = new Date(it[AT]);
    let w;
    if (d <= 0) w = 'today';
    else if (d === 1) w = 'yesterday';
    else if (d < 30) w = d + ' days ago';
    else if (dt.getFullYear() === new Date(st.now).getFullYear()) w = dt.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    else w = dt.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
    return '<span class="t">' + esc(w) + '</span>' + (it[BY] ? avatar(it[BY]) + '<span class="who" title="' + esc(it[BY]) + '">' + esc(it[BY].split(/\s+/)[0]) + '</span>' : '');
  }
  const AV = ['blue', 'green', 'purple', 'red', 'yellow', 'orange'];
  function avatar(name) {
    let h = 0;
    for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const ini = name.split(/[\s._-]+/).filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase() || '?';
    return '<span class="av" style="--ac:var(--c-' + AV[h % AV.length] + ')" aria-hidden="true">' + esc(ini) + '</span>';
  }
  function ago(ms) {
    const m = Math.round((Date.now() - ms) / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return m + ' min ago';
    const h = Math.round(m / 60);
    return h < 24 ? h + ' h ago' : Math.round(h / 24) + ' days ago';
  }

  /** A name too long for its column keeps its start and its end: Invoice__c.Invoice_Tax…Number__c */
  const midCut = (s, max) => (!max || s.length <= max ? s : s.slice(0, Math.ceil((max - 1) * 0.55)) + '…' + s.slice(s.length - Math.floor((max - 1) * 0.45)));
  /** The name with the object part quieter, and the query's words marked. max: cut in the middle to this many characters. */
  function nameHtml(full, q, max) {
    const name = midCut(full, max);
    const ks = [name.indexOf('.'), name.indexOf('/')].filter(x => x > 0);
    const cut = ks.length ? Math.min(...ks) + 1 : 0;
    let out = '', pos = 0;
    const emit = (a, b, marked) => {
      const parts = a < cut && b > cut ? [[a, cut], [cut, b]] : [[a, b]];
      for (const [x, y] of parts) {
        let t = esc(name.slice(x, y));
        if (marked) t = '<mark>' + t + '</mark>';
        out += x < cut ? '<span class="obj">' + t + '</span>' : t;
      }
    };
    for (const [a, b] of q ? S.spans(name, q) : []) { if (a > pos) emit(pos, a, false); emit(a, b, true); pos = b; }
    if (pos < name.length) emit(pos, name.length, false);
    return out;
  }

  /** Names wider than their cell are cut in the middle, measured against the actual width. */
  let charW = 0;
  function fitNames() {
    const cells = listEl.querySelectorAll('.r .nm');
    if (!cells.length) return;
    if (!charW) {
      const probe = document.createElement('span');
      probe.className = 'mono';
      probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre';
      probe.textContent = 'M'.repeat(40);
      listEl.appendChild(probe);
      charW = probe.getBoundingClientRect().width / 40;
      probe.remove();
    }
    if (!charW) return;
    for (const el of cells) {
      if (el.scrollWidth <= el.clientWidth + 1) continue;
      const max = Math.max(8, Math.floor(el.clientWidth / charW) - 1);
      el.innerHTML = nameHtml(el.title, el.dataset.hq ? st.q : '', max);
    }
  }

  /** Placeholder rows while there is nothing to show yet, so the page looks like it's loading, not broken. */
  function skeleton(caption) {
    const w = [62, 48, 70, 41, 56, 66, 38, 52, 60, 45];
    return (caption ? '<div class="sec">' + esc(caption) + '</div>' : '') +
      '<div class="card sk" aria-hidden="true">' + w.map((x, i) => '<div class="skr"><i class="b1"></i><i class="b2"></i><i style="width:' + x + '%"></i><i class="b4"></i><i class="b5"></i></div>').join('') + '</div>';
  }

  /* ---------- frame ---------- */
  const app = document.getElementById('app');
  app.innerHTML =
    '<div class="top"><div class="search"><span class="brand">' + I.brand + '</span><div class="toks" id="toks"></div><input id="q" type="text" spellcheck="false" autocomplete="off" aria-label="Search components">' +
    '<span class="kbd" title="Focus the search">' + KEY_K + '</span><button class="ib" id="filters" title="Filters" aria-haspopup="true">' + I.filter + '<span class="fdot" hidden></span></button></div>' +
    '<div class="orgp" id="orgp" hidden><button class="orgb" id="org"><span class="live"></span><span class="lbl"></span><span class="env" hidden></span>' + I.chevD + '</button>' +
    '<span class="osep"></span><button class="ib" id="refresh">' + I.refresh + '</button></div></div>' +
    '<div class="pline" id="pline" hidden><i></i></div><div id="status"></div>' +
    '<div class="sugg" id="sugg" hidden></div>' +
    '<div class="frow" id="frow" hidden><div class="facets" id="facets"></div><button class="moret" id="moret" title="Every type in the org">' + I.plus + 'More types</button><button class="addall" id="addall"></button></div>' +
    '<div class="body" id="body"><div class="rlist" id="list" tabindex="0" role="listbox" aria-label="Components"></div></div>' +
    '<div class="drawer" id="drawer" hidden aria-label="Ticked components"></div><div class="selbar" id="selbar" hidden></div>' +
    '<div class="pop" id="pop" hidden role="menu"></div><div class="pop tpick" id="tpick" hidden></div>';
  const $ = id => document.getElementById(id);
  const qEl = $('q'), listEl = $('list');
  qEl.placeholder = 'Search';
  listEl.innerHTML = skeleton(''); // until the extension sends the org and its list

  /* ---------- searching ---------- */
  let res = null;
  function compute() {
    st.now = Date.now();
    countTypes();
    const opts = { types: st.types, scope: st.scope, facet: st.facet, days: st.prefs.days, hideManaged: st.prefs.hideManaged, limit: LIMIT, now: st.now };
    res = S.run(st.items, st.q, opts);
    if (st.facet !== null && !res.facets.some(f => f[0] === st.facet)) { st.facet = null; opts.facet = null; res = S.run(st.items, st.q, opts); }
    st.start = res.empty && st.facet === null && !st.prefs.days && !st.scope.size;
    st.rows = st.start ? S.recent(st.items, 7, st.prefs.hideManaged, 60, st.now) : res.rows.map(r => r.item);
    // a search across several types comes in groups, best group first (A to Z by type when browsing)
    st.groups = null;
    if (!st.start && st.facet === null && res.facets.length > 1) {
      const by = new Map();
      for (const h of res.all) {
        const t = h.item[T];
        if (!by.has(t)) by.set(t, []);
        const g = by.get(t);
        if (g.length < GROUP_ROWS) g.push(h.item);
      }
      const order = [...by.keys()];
      if (res.browse) order.sort((a, b) => st.types[a].label.localeCompare(st.types[b].label));
      const total = new Map(res.facets);
      st.groups = order.map(ti => ({ ti, total: total.get(ti) || by.get(ti).length, rows: by.get(ti), open: !st.collapsed.has(st.types[ti].name) }));
      st.rows = [];
      for (const g of st.groups) { g.start = st.rows.length; if (g.open) for (const it of g.rows) st.rows.push(it); }
    }
    if (st.focus >= st.rows.length) st.focus = Math.max(0, st.rows.length - 1);
  }

  /** Components per type across the org (with the filters), for the strip, the picker and suggestions. */
  function countTypes() {
    const key = st.items.length + '|' + st.types.length + '|' + st.readAt + '|' + st.prefs.hideManaged + '|' + st.prefs.days;
    if (key === st.countsKey) return;
    st.countsKey = key;
    const since = st.prefs.days ? st.now - st.prefs.days * 86400000 : 0, week = st.now - 7 * 86400000, m = new Map(), wk = new Map();
    for (const it of st.items) {
      if (st.prefs.hideManaged && it[NS]) continue;
      if (it[AT] >= week) wk.set(it[T], (wk.get(it[T]) || 0) + 1);
      if (since && !(it[AT] >= since)) continue;
      m.set(it[T], (m.get(it[T]) || 0) + 1);
    }
    st.orgCounts = m;
    st.weekCounts = wk;
  }
  const typeIndexOf = name => st.types.findIndex(t => t.name === name);
  /** A Strip Types entry to a type's API name: by API name or by the name the page shows, any case. */
  function resolveType(entry) {
    const e = String(entry).trim().toLowerCase();
    const t = st.types.find(x => x.name.toLowerCase() === e) || st.types.find(x => x.label.toLowerCase() === e);
    return t ? t.name : null;
  }
  /** The strip's types: the Strip Types setting; or the types you retrieve most, then common ones. */
  function pinnedNames() {
    if (st.pins && st.pins.length) { const out = []; for (const p of st.pins) { const n = resolveType(p); if (n && !out.includes(n)) out.push(n); } return out; }
    const used = Object.entries(st.typeUse || {}).sort((a, b) => b[1] - a[1]).map(e => e[0]);
    const out = [];
    for (const n of used.concat(DEFAULT_PINS)) {
      if (out.length >= PIN_COUNT) break;
      const i = typeIndexOf(n);
      if (i >= 0 && st.orgCounts.get(i) && !out.includes(n)) out.push(n);
    }
    return out;
  }
  const pinned = () => pinnedNames().map(typeIndexOf).filter(i => i >= 0 && st.orgCounts.get(i));
  function setScope(list) {
    st.scope = new Set(list);
    st.facet = null; st.focus = 0;
    drawTokens(); drawResults();
    qEl.focus();
  }

  /* ---------- drawing ---------- */
  function drawTokens() {
    $('toks').innerHTML = [...st.scope].map(ti => '<span class="tok" title="' + esc(st.types[ti].name) + '">' + glyph(st.types[ti].name) + esc(st.types[ti].label) +
      '<button class="tx" data-untok="' + ti + '" title="Remove">' + I.x + '</button></span>').join('');
    qEl.placeholder = st.scope.size ? 'Search in ' + (st.scope.size === 1 ? st.types[[...st.scope][0]].label.toLowerCase() : st.scope.size + ' types') : (st.org ? 'Search ' + st.org.label : 'Search');
  }

  function drawSugg() {
    const el = $('sugg');
    const terms = S.parse(st.q).terms;
    st.sugg = terms.length && !/\s$/.test(st.q) ? S.typesNamed(terms[terms.length - 1], st.types, st.orgCounts, 3).filter(ti => !st.scope.has(ti)) : [];
    el.hidden = !st.sugg.length;
    if (!st.sugg.length) return;
    el.innerHTML = '<span>Only in</span>' + st.sugg.map((ti, i) => '<button class="schip' + (i === 0 ? ' on' : '') + '" data-sugg="' + ti + '">' + glyph(st.types[ti].name) + esc(st.types[ti].label) +
      ' <span class="n">' + fmt(st.orgCounts.get(ti) || 0) + '</span></button>').join('') + '<span class="spacer"></span><kbd>Tab</kbd>';
  }
  function pickSugg(ti) {
    // the word named the type, so it leaves the search
    const words = st.q.trim().split(/\s+/);
    words.pop();
    qEl.value = st.q = words.join(' ') + (words.length ? ' ' : '');
    setScope([...st.scope, ti]);
  }

  function drawPicker() {
    const el = $('tpick'), pk = st.picker;
    el.hidden = !pk;
    if (!pk) return;
    const f = pk.filter.trim().toLowerCase();
    const pins = new Set(pinnedNames());
    const all = [...st.orgCounts.keys()].filter(ti => !f || st.types[ti].label.toLowerCase().includes(f) || st.types[ti].name.toLowerCase().includes(f))
      .sort((a, b) => st.types[a].label.localeCompare(st.types[b].label));
    const pinnedRows = all.filter(ti => pins.has(st.types[ti].name)), rest = all.filter(ti => !pins.has(st.types[ti].name));
    pk.order = pinnedRows.concat(rest);
    if (pk.hl >= pk.order.length) pk.hl = Math.max(0, pk.order.length - 1);
    const row = ti => {
      const on = pk.ticks.has(ti), pin = pins.has(st.types[ti].name), i = pk.order.indexOf(ti);
      return '<div class="ti' + (i === pk.hl ? ' hl' : '') + '" data-only="' + ti + '" title="Show only ' + esc(st.types[ti].label.toLowerCase()) + '">' +
        '<button class="cbx' + (on ? ' on' : '') + '" data-tick="' + ti + '" title="' + (on ? 'Untick' : 'Tick, to show several types') + '">' + (on ? I.check : '') + '</button>' +
        glyph(st.types[ti].name) + '<span class="tl">' + esc(st.types[ti].label) + '</span><span class="n">' + fmt(st.orgCounts.get(ti)) + '</span>' +
        '<button class="pin' + (pin ? ' on' : '') + '" data-pin="' + esc(st.types[ti].name) + '" title="' + (pin ? 'Take off the strip' : 'Pin to the strip') + '">' + I.pin + '</button></div>';
    };
    const list = (pinnedRows.length ? '<div class="ph phx">On the strip<button class="setl" data-a="settings" title="Edit Metadata Studio › Strip Types">Settings</button></div>' + pinnedRows.map(row).join('') : '') +
      (rest.length ? '<div class="ph">' + (f ? 'Matching types' : 'All types') + '</div>' + rest.map(row).join('') : '') +
      (!all.length ? '<div class="tempty">No type matches “' + esc(pk.filter) + '”</div>' : '');
    if (!el.firstChild) {
      el.innerHTML = '<div class="tsearch">' + I.search + '<input id="tpq" type="text" spellcheck="false" autocomplete="off" aria-label="Filter types"></div><div class="tlist" id="tlist"></div>' +
        '<div class="tfoot" id="tfoot"></div>';
      $('tpq').addEventListener('input', () => { st.picker.filter = $('tpq').value; st.picker.hl = 0; drawPicker(); });
      $('tpq').addEventListener('keydown', pickerKeys);
    }
    $('tpq').placeholder = 'Filter ' + fmt(st.orgCounts.size) + ' types';
    $('tlist').innerHTML = list;
    const hl = $('tlist').querySelector('.ti.hl');
    if (hl && hl.scrollIntoView) hl.scrollIntoView({ block: 'nearest' });
    const n = pk.ticks.size;
    $('tfoot').innerHTML = '<span>' + (n ? n + ' ticked' : 'Click a type, or tick several') + '</span>' + (n ? '<button class="clr" data-a="tclear">Clear</button>' : '') +
      '<button class="done" data-a="tshow"' + (n ? '' : ' disabled') + '>Show</button>';
    const anchor = pk.anchor && document.body.contains(pk.anchor) && pk.anchor.offsetParent ? pk.anchor : $('moret');
    const b = anchor.getBoundingClientRect(), w = el.offsetWidth || 340;
    el.style.top = Math.min(b.bottom + 6, Math.max(8, window.innerHeight - el.offsetHeight - 8)) + 'px';
    el.style.right = 'auto';
    el.style.left = Math.max(8, Math.min(b.right - w, window.innerWidth - w - 8)) + 'px';
  }
  function openPicker(anchor) {
    closePop();
    st.picker = { filter: '', hl: 0, ticks: new Set(st.scope), order: [], anchor: anchor || $('moret') };
    $('tpick').innerHTML = '';
    drawPicker();
    $('tpq').focus();
  }
  function closePicker(focusSearch) { if (!st.picker) return; st.picker = null; drawPicker(); if (focusSearch) qEl.focus(); }
  function pickerKeys(e) {
    const pk = st.picker;
    if (!pk) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); pk.hl = Math.min(pk.order.length - 1, pk.hl + 1); drawPicker(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); pk.hl = Math.max(0, pk.hl - 1); drawPicker(); }
    else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || e.shiftKey)) { e.preventDefault(); const ti = pk.order[pk.hl]; if (ti !== undefined) { if (pk.ticks.has(ti)) pk.ticks.delete(ti); else pk.ticks.add(ti); drawPicker(); } }
    else if (e.key === 'Enter') { e.preventDefault(); const list = pk.ticks.size ? [...pk.ticks] : (pk.order[pk.hl] !== undefined ? [pk.order[pk.hl]] : []); closePicker(); if (list.length) setScope(list); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePicker(true); }
  }

  function drawTop() {
    $('orgp').hidden = !st.org;
    $('org').querySelector('.lbl').textContent = st.org ? st.org.label : '';
    const env = $('org').querySelector('.env'), kind = st.org && KIND[st.org.kind];
    env.hidden = !kind;
    env.textContent = kind || '';
    $('org').title = st.org ? st.org.username : 'Choose an org';
    const r = $('refresh');
    r.classList.toggle('spin', !!st.reading);
    r.title = st.reading ? 'Reading ' + orgLabel() + '…' : 'Refresh' + (st.readAt ? ' (list from ' + ago(st.readAt) + ')' : '');
    $('filters').querySelector('.fdot').hidden = !st.prefs.days && st.prefs.hideManaged;
    // the thin line only for an org's first read; a refresh just turns the icon
    const first = !!st.reading && !st.background;
    $('pline').hidden = !first;
    if (first) $('pline').firstChild.style.width = (st.reading.total ? Math.max(4, Math.round(st.reading.done / st.reading.total * 100)) : 4) + '%';
    $('status').innerHTML = st.error ? '<div class="errline">' + I.warn + '<span>' + esc(st.error) + '</span>' +
      (st.reading ? '' : '<button class="retry" data-a="retry">Try again</button>') + '<button class="x" data-a="dismiss" title="Dismiss">' + I.x + '</button></div>' : '';
  }

  function drawFacets() {
    const row = $('frow');
    row.hidden = !st.items.length || !res;
    if (row.hidden) return;
    const el = $('facets');
    if (st.start) { row.hidden = true; return; } // the start screen shows the types as cards instead
    const allN = res.facets.reduce((a, f) => a + f[1], 0);
    if (!allN) { el.innerHTML = ''; $('addall').hidden = true; return; } // nothing to filter; More types stays
    el.innerHTML = '<button class="facet' + (st.facet === null ? ' on' : '') + '" data-facet="">All <span class="n">' + fmt(allN) + '</span></button>' +
      res.facets.map(([ti, n]) => '<button class="facet' + (st.facet === ti ? ' on' : '') + '" data-facet="' + ti + '">' + glyph(st.types[ti].name) + esc(st.types[ti].label) + ' <span class="n">' + fmt(n) + '</span></button>').join('');
    el.firstChild.classList.add('all');
    const fade = () => el.classList.toggle('more', el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
    el.onscroll = fade;
    fade();
    const on = el.querySelector('.facet.on');
    if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const add = $('addall');
    add.hidden = res.total < 2;
    add.textContent = 'Add all ' + fmt(Math.min(res.total, ADD_ALL_MAX));
  }

  function rowHtml(it, i, grouped) {
    const inB = st.basket.has(keyOf(it)), hq = !(st.start || (res && res.browse));
    // inside a group the type is in the group's heading, so the name gets the type column's room
    const kind = esc(TY.labelFor(st.types[it[T]].name, it[FOLD])) + (it[NS] ? ' (' + esc(it[NS]) + ')' : '');
    return '<div class="r' + (grouped ? ' g2' : '') + (inB ? ' sel' : '') + (i === st.focus ? ' focus' : '') + '" data-i="' + i + '" role="option" aria-selected="' + inB + '">' +
      '<span class="cbx' + (inB ? ' on' : '') + '">' + (inB ? I.check : '') + '</span>' + glyph(st.types[it[T]].name, it[FOLD]) +
      '<span class="nm mono" title="' + esc(it[N]) + '"' + (hq ? ' data-hq="1"' : '') + '>' + nameHtml(it[N], hq ? st.q : '') + '</span>' +
      (grouped ? '' : '<span class="tname">' + kind + '</span>') + '<span class="when">' + (grouped && it[NS] ? '<span class="nsx">' + esc(it[NS]) + '</span>' : '') + when(it) + '</span>' +
      '<span class="hov">' +
      '<button class="hb solid" data-a="one" data-i="' + i + '" title="Retrieve"' + (st.busy ? ' disabled' : '') + '>' + I.download + '</button></span></div>';
  }

  /** Nothing to show: say why, and offer what helps (clear the search, the filters, every type). */
  function emptyState() {
    if (st.reading && st.miss) {
      return '<div class="empty"><div class="orb">' + I.brand + '<span class="ring"></span></div><h3>Not found yet</h3>' +
        '<p>Checking ' + esc(orgLabel()) + ' for components created since the list was read. If it turns up, it appears here.</p></div>';
    }
    const q = st.q.trim();
    const all = S.run(st.items, st.q, { types: st.types, scope: st.scope, hideManaged: false, days: 0, limit: 1, now: st.now }).total;
    const hint = all ? '<button class="hint" data-a="openfilters">' + I.filter + '<span>The filters hide <b>' + fmt(all) + (all === 1 ? ' match' : ' matches') + '</b>: ' +
      (st.prefs.hideManaged && st.prefs.days ? 'managed packages and older changes' : st.prefs.hideManaged ? 'managed packages are hidden' : 'only recent changes are shown') + '</span></button>' : '';
    const acts = (q ? '<button class="btn" data-a="clearq">' + I.x + 'Clear search</button>' : '') +
      (st.scope.size ? '<button class="btn" data-a="unscope">' + I.search + 'Search every type</button>' : '') +
      '<button class="btn" data-a="openfilters">' + I.filter + 'Filters</button>';
    return '<div class="empty"><div class="orb">' + I.brand + '</div><h3>' + (q ? 'Nothing called “' + esc(q) + '”' : 'Nothing of ' + (st.scope.size === 1 ? 'this type' : 'these types')) + '</h3>' +
      '<p>' + (q ? 'No component in ' + esc(orgLabel()) + ' matches that' + (st.scope.size ? ' in the chosen types' : '') + '.' : 'Nothing matches the current filters.') + '</p>' +
      '<div class="acts">' + acts + '</div>' + hint + '</div>';
  }

  function tileHtml(ti) {
    const t = st.types[ti], wk = st.weekCounts.get(ti) || 0;
    return '<button class="tile" data-scope="' + ti + '" title="Search only ' + esc(t.label.toLowerCase()) + '"><span class="tr">' + glyph(t.name) + '<span class="tl">' + esc(t.label) + '</span></span>' +
      '<span class="tc">' + fmt(st.orgCounts.get(ti) || 0) + '</span><span class="tw">' + (wk ? '<b>' + fmt(wk) + '</b> changed this week' : 'nothing changed this week') + '</span></button>';
  }

  function drawList() {
    let h = '';
    if (!st.items.length) {
      h = st.reading ? skeleton('Reading ' + orgLabel() + ' for the first time') : st.error ? '' : '<div class="empty"><div class="orb">' + I.brand + '</div><h3>No components yet</h3><p>Press refresh to read the org.</p></div>';
    } else if (st.start) {
      const tiles = pinned(), more = Math.max(0, st.orgCounts.size - tiles.length);
      h += '<div class="sec">Your types<button class="seclink" data-a="settings" title="Edit Metadata Studio › Strip Types">Customize</button></div><div class="tiles">' +
        tiles.map(tileHtml).join('') + '<button class="tile add" data-a="moretypes" title="Every type in the org">' + I.plus + '<span>' + (more ? fmt(more) + ' more types' : 'All types') + '</span></button></div>';
      if (st.recent.length) h += '<div class="sec">Recent searches<button class="seclink" data-a="forgetAll" title="Clear search history">Clear</button></div><div class="rq">' +
        st.recent.map(r => '<span class="rqc"><button class="rqq" data-a="recent" data-q="' + esc(r) + '">' + I.history + esc(r) + '</button><button class="rqx" data-a="forget" data-q="' + esc(r) + '" title="Remove from history" aria-label="Remove ' + esc(r) + ' from history">' + I.x + '</button></span>').join('') + '</div>';
      if (st.rows.length) h += '<div class="sec">Changed this week</div><div class="card">' + st.rows.map((it, i) => rowHtml(it, i)).join('') + '</div>';
    } else if (!st.rows.length) {
      h = emptyState();
    } else if (st.groups) {
      h += '<div class="card">';
      for (const g of st.groups) {
        const t = st.types[g.ti];
        h += '<div class="grp" role="presentation"><button class="chev" data-collapse="' + esc(t.name) + '" title="' + (g.open ? 'Fold' : 'Unfold') + '" aria-expanded="' + g.open + '">' + (g.open ? I.chevD : I.chevR) + '</button>' +
          glyph(t.name) + '<b>' + esc(t.label) + '</b><span class="n">' + fmt(g.total) + '</span><span class="spacer"></span>' +
          (g.total > 1 ? '<button class="ga" data-gadd="' + g.ti + '">Add all ' + fmt(Math.min(g.total, ADD_ALL_MAX)) + '</button>' : '') + '</div>';
        if (!g.open) continue;
        h += g.rows.map((it, k) => rowHtml(it, g.start + k, true)).join('');
        if (g.total > g.rows.length) { const k = g.total - g.rows.length; h += '<button class="gmore" data-gmore="' + g.ti + '">+' + fmt(k) + ' more ' + esc(k === 1 ? t.label.toLowerCase() : plural(t.label.toLowerCase())) + '</button>'; }
      }
      h += '</div>';
    } else {
      h = '<div class="card">' + st.rows.map((it, i) => rowHtml(it, i)).join('') + '</div>';
      if (res.total > st.rows.length) h += '<div class="more">+' + fmt(res.total - st.rows.length) + ' more, keep typing to narrow</div>';
    }
    listEl.innerHTML = h;
    fitNames();
  }

  function drawBasket() {
    const items = [...st.basket.values()];
    const n = items.length, bar = $('selbar'), dr = $('drawer');
    bar.hidden = !n;
    if (!n) { st.review = false; dr.hidden = true; bar.innerHTML = ''; dr.innerHTML = ''; return; }
    const byType = new Map();
    for (const c of items) { const k = c.type + (c.folder ? '/' : ''); if (!byType.has(k)) byType.set(k, []); byType.get(k).push(c); }
    const kinds = [...byType.entries()].sort((a, b) => b[1].length - a[1].length);
    const copied = Date.now() - st.copied < 1600;
    const said = kinds.slice(0, 2).map(([, cs]) => { const l = TY.labelFor(cs[0].type, cs[0].folder).toLowerCase(); return fmt(cs.length) + ' ' + (cs.length === 1 ? l : plural(l)); });
    const summary = said.join(', ') + (kinds.length > 2 ? ', ' + (kinds.length - 2) + ' more ' + (kinds.length - 2 === 1 ? 'type' : 'types') : '');
    bar.innerHTML = '<span class="count">' + fmt(n) + '</span><span class="what"><b>selected</b><span title="' + esc(summary) + '">' + esc(summary.charAt(0).toUpperCase() + summary.slice(1)) + '</span></span>' +
      '<button class="rev' + (st.review ? ' on' : '') + '" data-a="review" aria-expanded="' + st.review + '">' + (st.review ? I.chevD : I.chevU) + 'Review</button><span class="spacer"></span>' +
      (st.project ? '' : '<span class="bnote">No SFDX project open</span>') +
      '<button class="clr" data-a="clear">Clear</button>' +
      '<button class="bbtn sec icon" data-a="copy" title="Copy package.xml">' + (copied ? I.check : I.copy) + '</button>' +
      '<button class="bbtn pri" data-a="retrieve"' + (st.busy || !st.project ? ' disabled' : '') + (st.project ? '' : ' title="Open a Salesforce DX project to retrieve into"') + '>' +
        (st.busy ? '<span class="spin">' + I.refresh + '</span>Retrieving' : I.download + 'Retrieve ' + fmt(n) + '<span class="k">' + KEY_ENTER + '</span>') + '</button>';
    dr.hidden = !st.review;
    if (!st.review) { dr.innerHTML = ''; return; }
    const groupsHtml = [...byType.entries()].sort((a, b) => TY.labelFor(a[1][0].type, a[1][0].folder).localeCompare(TY.labelFor(b[1][0].type, b[1][0].folder))).map(([, cs]) =>
      '<div class="dgrp"><div class="dg">' + glyph(cs[0].type, cs[0].folder) + esc(TY.labelFor(cs[0].type, cs[0].folder)) + '<span class="n">' + fmt(cs.length) + '</span></div>' +
      cs.map(c => '<div class="di"><span class="nm mono" title="' + esc(c.fullName) + '">' + esc(c.fullName) + '</span><button class="rm" data-a="rm" data-k="' + encodeURIComponent(keyOfComp(c)) + '" title="Remove">' + I.x + '</button></div>').join('') + '</div>').join('');
    dr.innerHTML = '<div class="dhd">' + fmt(n) + ' selected<span class="spacer"></span><button class="ib" data-a="review" title="Close (Esc)">' + I.x + '</button></div><div class="dcols">' + groupsHtml + '</div>';
  }

  function drawPop() {
    const p = $('pop');
    p.hidden = !st.popOpen;
    if (!st.popOpen) return;
    const opt = (v, l) => '<button class="pi" role="menuitemradio" aria-checked="' + (st.prefs.days === v) + '" data-days="' + v + '"><span class="ck">' + (st.prefs.days === v ? I.check : '') + '</span>' + l + '</button>';
    p.innerHTML = '<div class="ph">Changed</div>' + opt(0, 'Any time') + opt(1, 'Today') + opt(7, 'Last 7 days') + opt(30, 'Last 30 days') + opt(90, 'Last 90 days') +
      '<div class="psep"></div><button class="pi" role="menuitemcheckbox" aria-checked="' + st.prefs.hideManaged + '" data-a="managed"><span class="ck">' + (st.prefs.hideManaged ? I.check : '') + '</span>Hide managed packages</button>';
    const b = $('filters').getBoundingClientRect();
    p.style.top = (b.bottom + 4) + 'px';
    p.style.right = Math.max(8, window.innerWidth - b.right) + 'px';
  }

  function drawAll() {
    app.classList.toggle('busy', st.busy);
    if (st.fatal) { $('status').innerHTML = ''; $('frow').hidden = true; $('selbar').hidden = true; $('drawer').hidden = true; listEl.innerHTML = '<div class="empty">' + esc(st.fatal) + '</div>'; return; }
    compute(); drawTop(); drawTokens(); drawSugg(); drawFacets(); drawList(); drawBasket();
  }
  function drawResults() { compute(); drawSugg(); drawFacets(); drawList(); askIfMissing(); }

  /* ---------- a search that finds nothing checks the org for new components ---------- */
  let missTimer = null;
  function askIfMissing() {
    clearTimeout(missTimer);
    const q = st.q.trim();
    if (!q || st.rows.length || st.reading || !st.items.length || st.missAsked === q || S.parse(q).terms.length === 0) return;
    missTimer = setTimeout(() => { st.missAsked = q; vscode.postMessage({ type: 'refresh', reason: 'miss' }); }, 900);
  }

  /* ---------- actions ---------- */
  const syncBasket = () => vscode.postMessage({ type: 'basket', items: [...st.basket.values()] });
  function remember() {
    const q = st.q.trim();
    if (!q) return;
    st.recent = [q].concat(st.recent.filter(r => r !== q)).slice(0, 6);
    vscode.postMessage({ type: 'recent', recent: st.recent });
  }
  function basketChanged() { syncBasket(); drawList(); drawBasket(); }
  function toggle(i) {
    const it = st.rows[i];
    if (!it) return;
    const k = keyOf(it);
    if (st.basket.has(k)) st.basket.delete(k); else { st.basket.set(k, comp(it)); remember(); }
    st.focus = i;
    basketChanged();
  }
  function retrieve(list) {
    if (st.busy || !list.length) return;
    remember();
    vscode.postMessage({ type: 'retrieve', items: list.map(c => ({ type: c.type, fullName: c.fullName })) });
  }
  function moveFocus(d) {
    if (!st.rows.length) return;
    st.focus = Math.max(0, Math.min(st.rows.length - 1, st.focus + d));
    listEl.querySelectorAll('.r').forEach(r => r.classList.toggle('focus', Number(r.dataset.i) === st.focus));
    const el = listEl.querySelector('.r.focus');
    if (el) el.scrollIntoView({ block: 'nearest' });
  }
  function cycleFacet(d) {
    if (!res || st.start) return;
    const order = [null].concat(res.facets.map(f => f[0]));
    st.facet = order[(order.indexOf(st.facet) + d + order.length) % order.length];
    st.focus = 0;
    drawResults();
  }
  const savePrefs = () => vscode.postMessage({ type: 'prefs', prefs: st.prefs });
  const closePop = () => { if (st.popOpen) { st.popOpen = false; drawPop(); } };

  qEl.addEventListener('input', () => { st.q = qEl.value; st.focus = 0; drawResults(); });
  qEl.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (st.rows.length) listEl.focus(); }
    else if (e.key === 'Enter' && !(e.ctrlKey || e.metaKey)) { e.preventDefault(); const it = st.rows[st.focus]; if (it) retrieve([comp(it)]); }
    else if (e.key === 'Escape') {
      if (st.popOpen) closePop();
      else if (qEl.value) { qEl.value = st.q = ''; st.facet = null; drawResults(); }
      else if (st.scope.size) setScope([]);
    }
    else if (e.key === 'Tab' && !e.shiftKey && st.sugg.length) { e.preventDefault(); pickSugg(st.sugg[0]); }
    else if (e.key === 'Tab' && !st.start && res && res.facets.length) { e.preventDefault(); cycleFacet(e.shiftKey ? -1 : 1); }
    else if (e.key === 'Backspace' && !qEl.value && st.scope.size) { e.preventDefault(); setScope([...st.scope].slice(0, -1)); }
  });
  listEl.addEventListener('keydown', e => {
    const k = e.key;
    if (k === 'ArrowDown') { e.preventDefault(); moveFocus(1); }
    else if (k === 'ArrowUp') { e.preventDefault(); if (st.focus === 0) qEl.focus(); else moveFocus(-1); }
    else if (k === 'PageDown') { e.preventDefault(); moveFocus(15); }
    else if (k === 'PageUp') { e.preventDefault(); moveFocus(-15); }
    else if (k === 'Home') { e.preventDefault(); moveFocus(-1e9); }
    else if (k === 'End') { e.preventDefault(); moveFocus(1e9); }
    else if (k === ' ') { e.preventDefault(); toggle(st.focus); }
    else if (k === 'Enter' && !(e.ctrlKey || e.metaKey)) { e.preventDefault(); const it = st.rows[st.focus]; if (it) retrieve([comp(it)]); }
    else if (k === 'Escape') { e.preventDefault(); qEl.focus(); }
    else if (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) qEl.focus(); // the key types into the search
  });
  document.addEventListener('keydown', e => {
    // Ctrl+Enter retrieves what's ticked from anywhere on the page, not only the search box or the list
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !st.picker) { e.preventDefault(); retrieve([...st.basket.values()]); }
    else if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'C' || e.key === 'c')) { e.preventDefault(); if (st.basket.size) vscode.postMessage({ type: 'copy', items: [...st.basket.values()] }); }
    else if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'f')) { e.preventDefault(); qEl.focus(); qEl.select(); }
    else if (e.key === 'Escape') { closePop(); closePicker(true); if (st.review) { st.review = false; drawBasket(); } }
  });

  document.addEventListener('click', e => {
    if (st.popOpen && !e.target.closest('#pop, #filters')) closePop();
    if (st.picker && !e.target.closest('#tpick, #moret, [data-a="moretypes"]')) closePicker();
    if (st.review && !e.target.closest('#drawer, #selbar')) {
      st.review = false; drawBasket();
      if (e.target.closest('#list')) return; // the click that closes Review doesn't also tick or untick a row
    }
    const a = e.target.closest('[data-a],[data-facet],[data-days],[data-scope],[data-untok],[data-sugg],[data-tick],[data-pin],[data-only],[data-collapse],[data-gadd],[data-gmore],.r,#filters,#refresh,#org,#addall,#moret');
    if (!a) return;
    if (a.dataset.collapse !== undefined) {
      const n = a.dataset.collapse;
      if (st.collapsed.has(n)) st.collapsed.delete(n); else st.collapsed.add(n);
      compute(); drawList();
      return;
    }
    if (a.dataset.gadd !== undefined) {
      const ti = Number(a.dataset.gadd);
      let added = 0;
      for (const h of res.all) if (h.item[T] === ti && added < ADD_ALL_MAX) { st.basket.set(keyOf(h.item), comp(h.item)); added++; }
      remember(); basketChanged();
      return;
    }
    if (a.dataset.gmore !== undefined) { st.facet = Number(a.dataset.gmore); st.focus = 0; drawResults(); listEl.scrollTop = 0; return; }
    if (a.id === 'moret') { if (st.picker) closePicker(true); else openPicker(a); return; }
    if (a.dataset.scope !== undefined) { setScope([Number(a.dataset.scope)]); return; }
    if (a.dataset.untok !== undefined) { st.scope.delete(Number(a.dataset.untok)); setScope([...st.scope]); return; }
    if (a.dataset.sugg !== undefined) { pickSugg(Number(a.dataset.sugg)); return; }
    if (a.dataset.tick !== undefined) { const ti = Number(a.dataset.tick); if (st.picker.ticks.has(ti)) st.picker.ticks.delete(ti); else st.picker.ticks.add(ti); drawPicker(); $('tpq').focus(); return; }
    if (a.dataset.pin !== undefined) {
      // start from the setting as written, so entries for types this org doesn't have are kept
      const n = a.dataset.pin, names = st.pins && st.pins.length ? st.pins.slice() : pinnedNames();
      const at = names.findIndex(x => resolveType(x) === n);
      if (at >= 0) names.splice(at, 1); else names.push(n);
      st.pins = names;
      vscode.postMessage({ type: 'pins', pins: names });
      drawPicker(); drawFacets(); drawList(); $('tpq').focus();
      return;
    }
    if (a.dataset.only !== undefined) { const ti = Number(a.dataset.only); closePicker(); setScope([ti]); return; }
    if (a.dataset.a === 'tshow') { const list = [...st.picker.ticks]; closePicker(); setScope(list); return; }
    if (a.dataset.a === 'settings') { closePicker(); vscode.postMessage({ type: 'openSettings' }); return; }
    if (a.dataset.a === 'tclear') { st.picker.ticks.clear(); drawPicker(); $('tpq').focus(); return; }
    if (a.id === 'filters') { st.popOpen = !st.popOpen; drawPop(); return; }
    if (a.id === 'refresh') { if (!st.reading) { st.error = ''; vscode.postMessage({ type: 'refresh' }); } return; }
    if (a.id === 'org') { vscode.postMessage({ type: 'chooseOrg' }); return; }
    if (a.id === 'addall') {
      for (const h of res.all.slice(0, ADD_ALL_MAX)) st.basket.set(keyOf(h.item), comp(h.item));
      remember(); basketChanged(); return;
    }
    if (a.dataset.days !== undefined) { st.prefs.days = Number(a.dataset.days); savePrefs(); st.focus = 0; drawTop(); drawPop(); drawResults(); return; }
    if (a.dataset.facet !== undefined) { st.facet = a.dataset.facet === '' ? null : Number(a.dataset.facet); st.focus = 0; drawResults(); return; }
    const act = a.dataset.a;
    if (act === 'one') { e.stopPropagation(); const it = st.rows[Number(a.dataset.i)]; if (it) retrieve([comp(it)]); return; }
    if (act === 'forget') { st.recent = st.recent.filter(r => r !== a.dataset.q); vscode.postMessage({ type: 'recent', recent: st.recent }); drawList(); qEl.focus(); return; }
    if (act === 'forgetAll') { st.recent = []; vscode.postMessage({ type: 'recent', recent: [] }); drawList(); qEl.focus(); return; }
    if (act === 'recent') { qEl.value = st.q = a.dataset.q; st.focus = 0; drawResults(); qEl.focus(); return; }
    if (act === 'managed') { st.prefs.hideManaged = !st.prefs.hideManaged; savePrefs(); drawTop(); drawPop(); drawResults(); return; }
    if (act === 'clear') { st.basket.clear(); st.review = false; basketChanged(); return; }
    if (act === 'review') { st.review = !st.review; drawBasket(); return; }
    if (act === 'moretypes') { if (st.picker) closePicker(true); else openPicker(a); return; }
    if (act === 'clearq') { qEl.value = st.q = ''; st.facet = null; drawResults(); qEl.focus(); return; }
    if (act === 'unscope') { setScope([]); return; }
    if (act === 'openfilters') { st.popOpen = true; drawPop(); return; }
    // keys hold a NUL, which HTML turns into U+FFFD inside an attribute, so they travel encoded
    if (act === 'rm') { st.basket.delete(decodeURIComponent(a.dataset.k)); basketChanged(); return; }
    if (act === 'retrieve') { retrieve([...st.basket.values()]); return; }
    if (act === 'copy') { vscode.postMessage({ type: 'copy', items: [...st.basket.values()] }); return; }
    if (act === 'dismiss') { st.error = ''; drawTop(); drawList(); return; }
    if (act === 'retry') { st.error = ''; st.reading = { done: 0, total: 0 }; st.background = false; drawTop(); drawList(); vscode.postMessage({ type: 'refresh' }); return; }
    if (a.classList.contains('r')) toggle(Number(a.dataset.i));
  });
  listEl.addEventListener('focus', () => { if (!listEl.querySelector('.r.focus')) moveFocus(0); });
  let refit = null;
  window.addEventListener('resize', () => {
    if (st.popOpen) drawPop();
    if (st.picker) drawPicker();
    clearTimeout(refit);
    refit = setTimeout(() => { if (st.items.length) drawList(); }, 120);
  });

  /* ---------- messages from the extension ---------- */
  let ageTimer = null;
  window.addEventListener('message', ev => {
    const m = ev.data || {};
    switch (m.type) {
      case 'init':
        st.fatal = ''; st.error = ''; st.miss = false; st.missAsked = '';
        st.org = m.org; st.types = m.types || []; st.items = m.items || []; st.readAt = m.readAt || 0;
        st.reading = m.reading || null; st.background = !!m.background;
        st.basket = new Map((m.basket || []).map(c => [keyOfComp(c), c]));
        st.recent = m.recent || []; st.prefs = Object.assign({ hideManaged: true, days: 0 }, m.prefs || {}); st.project = m.project;
        st.facet = null; st.focus = 0; st.scope = new Set(); st.countsKey = ''; st.picker = null;
        st.pins = Array.isArray(m.pins) ? m.pins : null; st.typeUse = m.typeUse || {};
        drawAll(); qEl.focus();
        clearInterval(ageTimer); ageTimer = setInterval(drawTop, 60000);
        break;
      case 'items': // the first read of an org, as it arrives
        st.types = m.types || st.types;
        for (const it of m.items) st.items.push(it);
        drawResults(); drawTop();
        break;
      case 'replace': { // a finished read: the new list, in place
        const scroll = listEl.scrollTop;
        const scopeNames = [...st.scope].map(ti => st.types[ti] && st.types[ti].name);
        const facetName = st.facet !== null && st.types[st.facet] ? st.types[st.facet].name : null;
        st.types = m.types; st.items = m.items; st.readAt = m.readAt;
        st.scope = new Set(scopeNames.map(typeIndexOf).filter(i => i >= 0));
        st.facet = facetName ? (typeIndexOf(facetName) >= 0 ? typeIndexOf(facetName) : null) : null;
        drawTokens();
        compute(); drawTop(); drawFacets(); drawList(); drawBasket();
        listEl.scrollTop = scroll;
        break;
      }
      case 'progress': {
        const was = !!st.reading;
        st.reading = m.progress; st.background = !!m.background;
        if (m.progress && m.miss) st.miss = true;
        if (!m.progress) st.miss = false;
        drawTop();
        if (was !== !!st.reading) drawList();
        break;
      }
      case 'pins': st.pins = Array.isArray(m.pins) ? m.pins : null; drawFacets(); drawList(); if (st.picker) drawPicker(); break; // the start screen's cards are part of the list
      case 'busy': st.busy = !!m.on; app.classList.toggle('busy', st.busy); drawBasket(); drawList(); break;
      case 'basketSet': st.basket = new Map((m.basket || []).map(c => [keyOfComp(c), c])); drawList(); drawBasket(); break;
      case 'copied': st.copied = Date.now(); drawBasket(); setTimeout(drawBasket, 1700); break;
      case 'error': st.error = m.text || 'Something went wrong'; drawTop(); drawList(); break;
      case 'fatal': st.fatal = m.text; drawAll(); break;
      default: break;
    }
  });

  vscode.postMessage({ type: 'ready' });
})();
