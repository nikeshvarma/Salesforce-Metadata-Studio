/**
 * The Metadata Studio page: search, basket, retrieve. The component list is sent to the page once
 * and searched there as you type, so typing never waits on the extension.
 *
 * The page always opens from the saved list. Refreshes run quietly in the background and replace
 * the list in place (the search, basket and position stay). Only an org with no saved list shows
 * its first read on the page. After a successful retrieve the page closes and the Explorer shows the files.
 */
const vscode = require('vscode');
const crypto = require('crypto');
const retrieve = require('./retrieve');
const project = require('./project');
const { packageXml } = require('./manifest');

const MISS_MIN_AGE_MS = 2 * 60000;

/** The Strip Types setting: type names in order, or null when it's empty (then the page learns from your retrieves). */
function stripTypes() {
  const v = vscode.workspace.getConfiguration('metadataStudio').get('stripTypes', []);
  const list = Array.isArray(v) ? v.map(x => String(x).trim()).filter(Boolean) : [];
  return list.length ? list : null;
}

/** Pinning in the page edits the setting: where it is set (the workspace's, if the project has one), else the user's. */
function saveStripTypes(list) {
  const cfg = vscode.workspace.getConfiguration('metadataStudio');
  const where = cfg.inspect('stripTypes') || {};
  const target = where.workspaceValue !== undefined ? vscode.ConfigurationTarget.Workspace : vscode.ConfigurationTarget.Global;
  const value = Array.isArray(list) && list.length ? list.slice(0, 40) : undefined;
  return cfg.update('stripTypes', value, target);
} // a search that finds nothing checks the org again, at most this often

class Panel {
  /** app: { index, env, basket: [], chooseOrg(), afterClose(file), onBasket() } */
  constructor(context, app) {
    this.context = context;
    this.app = app;
    this.panel = null;
    this.org = null;
    this.streaming = false;
    this.pending = [];
    this.flushTimer = null;
    this.busy = false;
    app.index.onChange(e => this.onIndex(e));
  }

  get open() { return !!this.panel; }

  async show() {
    if (this.panel) { this.panel.reveal(vscode.ViewColumn.Active); return; }
    const media = vscode.Uri.joinPath(this.context.extensionUri, 'media');
    const src = vscode.Uri.joinPath(this.context.extensionUri, 'src');
    this.panel = vscode.window.createWebviewPanel('metadataStudio.page', 'Metadata Studio', vscode.ViewColumn.Active, {
      enableScripts: true, retainContextWhenHidden: true, localResourceRoots: [media, src]
    });
    const images = vscode.Uri.joinPath(this.context.extensionUri, 'images');
    this.panel.iconPath = { light: vscode.Uri.joinPath(images, 'metadata-studio-tab-light.svg'), dark: vscode.Uri.joinPath(images, 'metadata-studio-tab-dark.svg') };
    this.panel.webview.html = this.html(this.panel.webview);
    this.panel.webview.onDidReceiveMessage(m => this.onMessage(m).catch(e => this.post({ type: 'error', text: e.message || String(e) })));
    this.panel.onDidDispose(() => { this.panel = null; this.busy = false; this.streaming = false; });
  }

  close() { if (this.panel) this.panel.dispose(); }

  post(msg) { if (this.panel) this.panel.webview.postMessage(msg); }

  html(webview) {
    const nonce = crypto.randomBytes(16).toString('base64');
    const u = p => webview.asWebviewUri(vscode.Uri.joinPath(this.context.extensionUri, ...p.split('/')));
    const csp = "default-src 'none'; img-src " + webview.cspSource + " data:; style-src " + webview.cspSource + " 'unsafe-inline'; font-src " + webview.cspSource + "; script-src 'nonce-" + nonce + "';";
    return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="' + csp + '">' +
      '<meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="' + u('media/page.css') + '"><title>Metadata Studio</title></head>' +
      '<body><div id="app" class="app"></div>' +
      '<script nonce="' + nonce + '" src="' + u('src/types.js') + '"></script>' +
      '<script nonce="' + nonce + '" src="' + u('src/search.js') + '"></script>' +
      '<script nonce="' + nonce + '" src="' + u('media/page.js') + '"></script></body></html>';
  }

  prefs() {
    return Object.assign({ hideManaged: true, days: 0 }, this.context.globalState.get('metadataStudio.prefs') || {});
  }

  /** Everything the page needs for the current org. */
  async init() {
    const { index } = this.app;
    let org;
    try { org = await index.current(); } catch (e) { this.post({ type: 'fatal', text: e.message }); return; }
    if (!org) { this.post({ type: 'fatal', text: 'The Salesforce CLI has no orgs yet. Log in to one with: sf org login web --alias myorg' }); return; }
    this.org = org;
    const proj = project.find((vscode.workspace.workspaceFolders || []).map(f => f.uri.fsPath));
    const data = index.get(org.username);
    const reading = index.partial(org.username);
    this.streaming = !data;
    this.pending = [];
    const base = {
      type: 'init', org: { username: org.username, label: org.alias || org.username, kind: org.kind },
      basket: this.app.basket, recent: this.context.globalState.get('metadataStudio.recent') || [], prefs: this.prefs(),
      pins: stripTypes(), typeUse: this.context.globalState.get('metadataStudio.typeUse') || {},
      project: proj ? { packageDir: proj.packageDir } : null
    };
    if (data) this.post(Object.assign(base, { types: data.types, items: data.items, readAt: data.readAt, reading: reading ? reading.progress : null, background: true }));
    else this.post(Object.assign(base, { types: reading ? reading.types : [], items: reading ? reading.items.slice() : [], readAt: 0, reading: reading ? reading.progress : { done: 0, total: 0 }, background: false }));
    index.ensure(org, 'silent').catch(() => { /* reported through onIndex */ });
  }

  onIndex(e) {
    if (!this.panel) return;
    if (e.kind === 'org') { this.init(); return; }
    if (!this.org || e.username !== this.org.username) return;
    if (e.kind === 'items') {
      if (!this.streaming) return; // a background refresh: the page keeps its list until the new one is complete
      for (const it of e.items) this.pending.push(it);
      this.pendingTypes = e.types;
      if (!this.flushTimer) this.flushTimer = setTimeout(() => this.flush(), 250);
    } else if (e.kind === 'progress') {
      this.post({ type: 'progress', progress: e.progress, background: !this.streaming });
    } else if (e.kind === 'done') {
      this.flush();
      this.firstReadCut = this.streaming && !!e.partial; // a first read that stopped part way says so
      this.streaming = false;
      if (e.data) this.post({ type: 'replace', types: e.data.types, items: e.data.items, readAt: e.data.readAt });
      this.post({ type: 'progress', progress: null });
    } else if (e.kind === 'error') {
      this.post({ type: 'progress', progress: null });
      // with a complete saved list the page still works: a failed refresh goes to the log only
      const say = this.streaming || this.firstReadCut || !this.app.index.get(e.username);
      this.firstReadCut = false;
      this.streaming = false;
      if (say) this.post({ type: 'error', text: e.error && e.error.name === 'Cancelled' ? 'Reading the org was stopped.' : (e.error && e.error.message) || String(e.error) });
    }
  }

  flush() {
    clearTimeout(this.flushTimer);
    this.flushTimer = null;
    if (!this.pending.length) return;
    this.post({ type: 'items', types: this.pendingTypes, items: this.pending });
    this.pending = [];
  }

  async onMessage(m) {
    const { index, env } = this.app;
    switch (m.type) {
      case 'ready': return this.init();
      case 'basket': this.app.basket = m.items || []; return this.app.onBasket && this.app.onBasket();
      case 'prefs': return this.context.globalState.update('metadataStudio.prefs', m.prefs);
      case 'pins': return saveStripTypes(m.pins);
      case 'openSettings': return vscode.commands.executeCommand('workbench.action.openSettings', 'metadataStudio.stripTypes');
      case 'recent': return this.context.globalState.update('metadataStudio.recent', (m.recent || []).slice(0, 8));
      case 'chooseOrg': return this.app.chooseOrg();
      case 'refresh': {
        if (!this.org) { await this.init(); return; }
        const had = !!index.get(this.org.username);
        if (m.reason === 'miss') {
          // a search found nothing: check the org for new components, quietly and not too often
          if (had && index.quietRefresh(this.org, MISS_MIN_AGE_MS)) this.post({ type: 'progress', progress: { done: 0, total: 0 }, background: true, miss: true });
          return;
        }
        if (!had) { this.streaming = true; this.pending = []; }
        index.read(this.org, 'silent').catch(() => { /* reported through onIndex */ });
        this.post({ type: 'progress', progress: { done: 0, total: 0 }, background: had });
        return;
      }
      case 'copy': {
        const comps = m.items || [];
        if (!comps.length) return;
        const version = await retrieve.versionFor(index, this.org.username);
        await vscode.env.clipboard.writeText(packageXml(comps, version));
        this.post({ type: 'copied', count: comps.length });
        return;
      }
      case 'retrieve': {
        if (this.busy || !this.org) return;
        const comps = m.items || [];
        if (!comps.length) return;
        this.busy = true;
        this.post({ type: 'busy', on: true });
        const org = this.org;
        const res = await retrieve.run(comps, org, index, env);
        this.busy = false;
        this.post({ type: 'busy', on: false });
        if (!res.ok) return;
        if (this.app.noteUse) await this.app.noteUse(comps);
        // drop what was retrieved from the basket (a single-row retrieve leaves the rest)
        const done = new Set(comps.map(c => c.type + '\u0000' + c.fullName));
        this.app.basket = this.app.basket.filter(b => !done.has(b.type + '\u0000' + b.fullName));
        if (this.app.onBasket) this.app.onBasket();
        const opened = retrieve.report(res, org, comps.length, env);
        if (vscode.workspace.getConfiguration('metadataStudio').get('closeAfterRetrieve', true)) {
          this.close();
          await this.app.afterClose(opened[0]);
        } else this.post({ type: 'basketSet', basket: this.app.basket });
        return;
      }
      default: return;
    }
  }
}

module.exports = { Panel, stripTypes };
