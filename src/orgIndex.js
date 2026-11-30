/**
 * The component list of each org: kept on disk per org, read again on request
 * (or when older than the refresh setting), and shared by the page and the quick pick.
 */
const vscode = require('vscode');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const sf = require('./sf');
const { MetadataApi } = require('./metadataApi');
const indexer = require('./indexer');

const FORMAT = 1;

/** Errors in words that say what to do. */
function explain(e, label) {
  if (!e || e.name === 'Cancelled') return e;
  let text = null;
  if (e.code === 'SESSION_EXPIRED' || e.code === 'INVALID_SESSION_ID') text = 'Salesforce didn’t accept the login for ' + label + ', even after the Salesforce CLI refreshed it. Log in again with: sf org login web --alias ' + label;
  else if (e.name === 'NoAuthInfoFound' || e.name === 'NamedOrgNotFoundError' || e.name === 'NoAccess') text = 'The Salesforce CLI has no login for ' + label + '. Log in with: sf org login web --alias ' + label;
  else if (e.code === 'ENOTFOUND' || e.code === 'ECONNREFUSED' || e.code === 'ECONNRESET') text = 'Couldn’t reach ' + label + ' (' + e.code + '). Check your network or VPN, then try again.';
  if (!text) return e;
  const out = new Error(text);
  out.name = e.name; out.code = e.code; out.saved = e.saved; out.partial = e.partial;
  return out;
}

class OrgIndex {
  constructor(context, env) {
    this.context = context;
    this.env = env; // { cwd(), sfPath(), log(text) }
    this.dir = context.globalStorageUri.fsPath;
    this.memory = new Map();   // username -> data
    this.reading = new Map();  // username -> { promise, progress, items, types }
    this.auth = new Map();     // username -> auth
    this.orgsCache = null;
    this._changed = new vscode.EventEmitter();
    this.onChange = this._changed.event; // { username, kind: 'progress' | 'items' | 'done' | 'error' | 'org', ... }
  }

  sfOpts() { return { cwd: this.env.cwd(), sfPath: this.env.sfPath() }; }

  /**
   * The CLI's orgs. `sf org list` takes seconds, so the last answer is remembered and used at once,
   * and checked again in the background; force waits for a fresh answer.
   */
  async orgs(force) {
    if (this.orgsCache && !force) return this.orgsCache;
    const saved = this.context.globalState.get('metadataStudio.orgs');
    const listOrgs = () => sf.orgList(this.sfOpts()).then(list => {
      this.orgsCache = list;
      this.context.globalState.update('metadataStudio.orgs', list);
      return list;
    });
    if (!force && Array.isArray(saved) && saved.length) {
      this.orgsCache = saved;
      if (!this.orgsChecking) this.orgsChecking = listOrgs().catch(e => this.env.log('Couldn’t list orgs: ' + e.message)).finally(() => { this.orgsChecking = null; });
      return saved;
    }
    return listOrgs();
  }

  /** The org in use: the one picked here, else the project's target org, else the first. */
  async current() {
    const picked = this.context.workspaceState.get('metadataStudio.org');
    const orgs = await this.orgs();
    const hit = picked && orgs.find(o => o.username === picked || o.alias === picked);
    if (hit) return hit;
    return orgs.find(o => o.isDefault) || orgs[0] || null;
  }

  async setCurrent(username) {
    await this.context.workspaceState.update('metadataStudio.org', username);
    this._changed.fire({ username, kind: 'org' });
  }

  file(username) {
    return path.join(this.dir, 'index-' + crypto.createHash('sha1').update(username).digest('hex').slice(0, 16) + '.json');
  }

  /** The saved list for an org, or null. */
  get(username) {
    if (this.memory.has(username)) return this.memory.get(username);
    try {
      const d = JSON.parse(fs.readFileSync(this.file(username), 'utf8'));
      if (d.format !== FORMAT || !Array.isArray(d.items)) return null;
      this.memory.set(username, d);
      return d;
    } catch (e) { return null; }
  }

  isStale(data) {
    const hours = Number(vscode.workspace.getConfiguration('metadataStudio').get('refreshAfterHours', 24));
    return !data || !!data.incomplete || (hours > 0 && Date.now() - data.readAt > hours * 3600000);
  }

  /** While a read is running: what has arrived so far. */
  partial(username) {
    const r = this.reading.get(username);
    return r ? { types: r.types, items: r.items, progress: r.progress } : null;
  }

  /** fresh: read the token from the CLI again; renew: make the CLI refresh it first (after Salesforce rejected it). */
  async authFor(username, fresh, renew) {
    if (!fresh && !renew && this.auth.has(username)) return this.auth.get(username);
    const a = renew ? await sf.refreshAuth(username, this.sfOpts()) : await sf.orgAuth(username, this.sfOpts());
    this.auth.set(username, a);
    return a;
  }

  async apiVersion(username) {
    const d = this.get(username);
    if (d && d.apiVersion) return d.apiVersion;
    return (await this.authFor(username)).apiVersion;
  }

  /**
   * Reads the org's components. One read per org at a time; asking again joins it.
   * mode: 'silent' (nothing shown outside the page), 'status' (status bar) or 'notify' (a notification).
   * Whatever was read is saved even if the read is interrupted, merged with the saved list.
   */
  read(org, mode) {
    const username = org.username;
    if (this.reading.has(username)) return this.reading.get(username).promise;
    const label = org.alias || org.username;
    const state = { types: [], items: [], progress: { done: 0, total: 0 } };
    const run = async (report, token) => {
      const started = Date.now();
      const prev = this.get(username);
      const auth = await this.authFor(username, true);
      const api = new MetadataApi(auth, () => {
        this.env.log('Salesforce rejected the saved login for ' + label + '; asking the CLI to refresh it');
        return this.authFor(username, true, true);
      });
      let last = 0;
      let fresh, failure = null;
      try {
        fresh = await indexer.build(api, {
          concurrency: Number(vscode.workspace.getConfiguration('metadataStudio').get('parallelRequests', 6)) || 6,
          cancelled: () => token.isCancellationRequested,
          onProgress: p => {
            state.progress = p;
            const pct = p.total ? Math.floor(p.done / p.total * 100) : 0;
            report({ message: p.done + ' of ' + p.total, increment: pct - last });
            last = pct;
            this._changed.fire({ username, kind: 'progress', progress: p });
          },
          onItems: (items, types) => {
            state.types = types;
            for (const it of items) state.items.push(it);
            this._changed.fire({ username, kind: 'items', items, types });
          }
        });
      } catch (e) {
        if (!e || !e.partial) throw e;
        failure = e;
        fresh = e.partial;
      }
      const merged = indexer.merge(prev, fresh);
      let saved = prev;
      if (merged.items.length) {
        saved = {
          format: FORMAT, username, label, apiVersion: fresh.apiVersion,
          // an interrupted read keeps the old date and is finished next time
          readAt: failure && prev ? prev.readAt : Date.now(), incomplete: !!failure,
          tookMs: Date.now() - started, types: merged.types, items: merged.items, skipped: fresh.skipped
        };
        fs.mkdirSync(this.dir, { recursive: true });
        fs.writeFileSync(this.file(username), JSON.stringify(saved));
        this.memory.set(username, saved);
      }
      if (fresh.skipped.length) this.env.log('Read ' + label + ': not listed, kept from the saved list: ' + fresh.skipped.join(', '));
      this.env.log('Read ' + label + ': ' + merged.items.length + ' components in ' + merged.types.length + ' types, ' + Math.round((Date.now() - started) / 1000) + ' s' + (failure ? ' (interrupted: ' + failure.message + ')' : ''));
      if (failure) { failure.saved = saved; throw failure; }
      return saved;
    };
    const progressOpts = {
      location: mode === 'notify' ? vscode.ProgressLocation.Notification : vscode.ProgressLocation.Window,
      title: 'Reading ' + label, cancellable: mode === 'notify'
    };
    const silentToken = { isCancellationRequested: false, onCancellationRequested: () => ({ dispose() {} }) };
    const started = mode === 'silent' ? run(() => {}, silentToken) : vscode.window.withProgress(progressOpts, (progress, token) => run(m => progress.report(m), token));
    const promise = started.catch(e => { throw explain(e, label); }).then(saved => {
      this.reading.delete(username);
      this._changed.fire({ username, kind: 'done', data: saved });
      return saved;
    }, err => {
      this.reading.delete(username);
      if (err && err.saved) this._changed.fire({ username, kind: 'done', data: err.saved, partial: true });
      this._changed.fire({ username, kind: 'error', error: err });
      throw err;
    });
    state.promise = promise;
    this.reading.set(username, state);
    return promise;
  }

  /** The saved list now if there is one (refreshed quietly when stale); otherwise read it. */
  async ensure(org, mode) {
    const d = this.get(org.username);
    if (d) {
      if (this.isStale(d)) this.quietRefresh(org);
      return d;
    }
    return this.read(org, mode || 'silent');
  }

  /** A background refresh, unless one is running or the list is younger than minAgeMs. */
  quietRefresh(org, minAgeMs) {
    const d = this.get(org.username);
    if (this.reading.has(org.username)) return false;
    if (minAgeMs && d && Date.now() - d.readAt < minAgeMs) return false;
    this.read(org, 'silent').catch(e => this.env.log('Background refresh of ' + (org.alias || org.username) + ' failed: ' + e.message));
    return true;
  }
}

module.exports = { OrgIndex };
