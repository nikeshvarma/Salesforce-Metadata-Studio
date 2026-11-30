/** A stand-in for the `vscode` module: enough of the API for the extension, recording what it does. */
const path = require('path');

function make(opts) {
  const o = opts || {};
  const log = { info: [], warn: [], error: [], status: [], progress: [], commands: [], opened: [], clipboard: '', panels: [], quickPicks: [], quickPickShown: [] };
  const answers = { info: [], warn: [], error: [], quickPick: [] }; // queued button choices

  class EventEmitter {
    constructor() { this.listeners = []; this.event = fn => { this.listeners.push(fn); return { dispose: () => { this.listeners = this.listeners.filter(l => l !== fn); } }; }; }
    fire(v) { for (const l of this.listeners.slice()) l(v); }
  }
  const Uri = {
    file: p => ({ fsPath: p, path: p, scheme: 'file', toString: () => 'file://' + p }),
    joinPath: (u, ...parts) => Uri.file(path.join(u.fsPath, ...parts))
  };
  const config = Object.assign({}, o.config || {});            // what get() returns (user, or workspace over user)
  const scopes = { global: Object.assign({}, o.userConfig || {}), workspace: Object.assign({}, o.workspaceConfig || {}) };
  for (const k of Object.keys(scopes.global)) if (config[k] === undefined) config[k] = scopes.global[k];
  for (const k of Object.keys(scopes.workspace)) config[k] = scopes.workspace[k];
  const cfgChanged = new (class { constructor() { this.l = []; this.event = f => { this.l.push(f); return { dispose() {} }; }; } fire(v) { for (const f of this.l) f(v); } })();
  const memento = () => { const m = new Map(); return { get: (k, d) => (m.has(k) ? m.get(k) : d), update: async (k, v) => { m.set(k, v); }, keys: () => [...m.keys()] }; };

  const commands = new Map();
  const ask = (kind, msg, buttons) => {
    log[kind].push(msg);
    const a = answers[kind].shift();
    return Promise.resolve(a && buttons.includes(a) ? a : undefined);
  };

  const vscode = {
    EventEmitter, Uri,
    ViewColumn: { Active: -1, One: 1 },
    ConfigurationTarget: { Global: 1, Workspace: 2, WorkspaceFolder: 3 },
    ProgressLocation: { SourceControl: 1, Window: 10, Notification: 15 },
    TreeItemCollapsibleState: { None: 0, Collapsed: 1, Expanded: 2 },
    ThemeIcon: class { constructor(id) { this.id = id; } },
    TreeItem: class { constructor(label, state) { this.label = label; this.collapsibleState = state; } },
    window: {
      createOutputChannel: () => ({ lines: [], appendLine(l) { this.lines.push(l); log.output = this.lines; }, show() { log.outputShown = true; }, dispose() {} }),
      showInformationMessage: (m, ...b) => ask('info', m, b),
      showWarningMessage: (m, ...b) => ask('warn', m, b),
      showErrorMessage: (m, ...b) => ask('error', m, b),
      setStatusBarMessage: m => { log.status.push(m); return { dispose() {} }; },
      withProgress: async (opt, fn) => {
        const entry = { title: opt.title, location: opt.location, cancellable: !!opt.cancellable, reports: [] };
        log.progress.push(entry);
        const token = { isCancellationRequested: false, onCancellationRequested: f => { entry.cancel = () => { token.isCancellationRequested = true; f(); }; return { dispose() {} }; } };
        return fn({ report: r => entry.reports.push(r) }, token);
      },
      showTextDocument: async uri => { log.opened.push(uri.fsPath); },
      showQuickPick: async (items, opt) => { log.quickPickShown.push({ items, opt }); const f = answers.quickPick.shift(); return typeof f === 'function' ? f(items) : f; },
      createWebviewPanel: (id, title) => {
        const recv = new EventEmitter(), disposed = new EventEmitter();
        const p = {
          id, title, posted: [], disposed: false, revealed: 0,
          webview: {
            html: '', cspSource: 'vscode-resource:', asWebviewUri: u => ({ toString: () => 'vscode-resource:' + u.fsPath }),
            postMessage: m => { p.posted.push(m); return Promise.resolve(true); },
            onDidReceiveMessage: recv.event
          },
          reveal() { p.revealed++; },
          dispose() { if (!p.disposed) { p.disposed = true; disposed.fire(); } },
          onDidDispose: disposed.event,
          send: m => { const ls = recv.listeners.slice(); return Promise.all(ls.map(l => l(m))); }
        };
        log.panels.push(p);
        return p;
      },
      createTreeView: (id, opt) => {
        const vis = new EventEmitter();
        const t = { id, provider: opt.treeDataProvider, visible: !!o.treeVisible, onDidChangeVisibility: vis.event, dispose() {}, setVisible(v) { t.visible = v; vis.fire({ visible: v }); } };
        log.tree = t;
        return t;
      },
      createQuickPick: () => {
        const accept = new EventEmitter(), value = new EventEmitter(), sel = new EventEmitter(), btn = new EventEmitter(), hide = new EventEmitter();
        let selected = [];
        const q = {
          items: [], value: '', title: '', buttons: [], activeItems: [], shown: false, disposed: false,
          get selectedItems() { return selected; },
          set selectedItems(v) { selected = v; sel.fire(v); },
          onDidAccept: accept.event, onDidChangeValue: value.event, onDidChangeSelection: sel.event, onDidTriggerButton: btn.event, onDidHide: hide.event,
          show() { q.shown = true; }, hide() { q.shown = false; hide.fire(); }, dispose() { q.disposed = true; },
          type(v) { q.value = v; value.fire(v); },
          tick(pred) { selected = q.items.filter(i => pred(i) || selected.includes(i)); sel.fire(selected); },
          accept: () => Promise.all(accept.listeners.map(l => l())),
          press: () => Promise.all(btn.listeners.map(l => l(q.buttons[0])))
        };
        log.quickPicks.push(q);
        return q;
      }
    },
    workspace: {
      workspaceFolders: (o.folders || []).map(f => ({ uri: Uri.file(f), name: path.basename(f) })),
      getConfiguration: () => ({
        get: (k, d) => (config[k] !== undefined ? config[k] : d),
        inspect: k => ({ key: 'metadataStudio.' + k, globalValue: scopes.global[k], workspaceValue: scopes.workspace[k] }),
        update: async (k, v, target) => {
          const where = target === 2 ? 'workspace' : 'global';
          log.configWrites = (log.configWrites || []).concat([{ key: k, value: v, target: where }]);
          if (v === undefined) delete scopes[where][k]; else scopes[where][k] = v;
          config[k] = scopes.workspace[k] !== undefined ? scopes.workspace[k] : scopes.global[k];
          cfgChanged.fire({ affectsConfiguration: s => s === 'metadataStudio.' + k || s === 'metadataStudio' });
        }
      }),
      onDidChangeConfiguration: cfgChanged.event
    },
    commands: {
      registerCommand: (id, fn) => { commands.set(id, fn); return { dispose() {} }; },
      executeCommand: async (id, ...args) => { log.commands.push([id].concat(args.map(a => (a && a.fsPath) || a))); if (commands.has(id)) return commands.get(id)(...args); }
    },
    env: { clipboard: { writeText: async t => { log.clipboard = t; } } }
  };
  const context = {
    subscriptions: [],
    extensionUri: Uri.file(path.join(__dirname, '..')),
    globalStorageUri: Uri.file(o.storage || path.join(require('os').tmpdir(), 'ms-test-storage')),
    globalState: memento(), workspaceState: memento()
  };
  return { vscode, context, log, answers, config, commands };
}

/** Makes require('vscode') return this fake, for modules loaded afterwards. */
function install(fake) {
  const Module = require('module');
  const orig = Module._load;
  Module._load = function (req, ...rest) { return req === 'vscode' ? fake.vscode : orig.call(this, req, ...rest); };
  // fresh copies of the extension's modules, so each test gets its own stand-in VS Code
  const root = path.join(__dirname, '..') + path.sep, tests = __dirname + path.sep;
  for (const k of Object.keys(require.cache)) if (k.startsWith(root) && !k.startsWith(tests)) delete require.cache[k];
  return () => { Module._load = orig; };
}

module.exports = { make, install };
