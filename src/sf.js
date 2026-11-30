/**
 * The Salesforce CLI (sf), which the user already has and is logged in with.
 * Orgs and their access come from it, and retrieves go through it, so files land
 * exactly where `sf project retrieve start` puts them.
 */
const cp = require('child_process');

const isWin = process.platform === 'win32';
// On Windows sf is a .cmd, which needs a shell; quote what the shell would split.
const quote = a => (/[\s"&|<>^()%!]/.test(a) ? '"' + String(a).replace(/"/g, '""') + '"' : a);

/** The JSON object in the CLI's output (it can print warnings around it). */
function jsonOf(out) {
  const s = String(out || '').trim();
  if (!s) return null;
  try { return JSON.parse(s); } catch (e) { /* look inside */ }
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a >= 0 && b > a) { try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { /* not JSON */ } }
  return null;
}

class SfError extends Error {
  constructor(message, info) { super(message); this.name = (info && info.name) || 'SfError'; Object.assign(this, info || {}); }
}

/** Runs sf with --json. Resolves with the parsed result; rejects with SfError. */
function run(args, opts) {
  const o = opts || {};
  return new Promise((resolve, reject) => {
    const cmd = o.sfPath || 'sf';
    const argv = args.concat(['--json']);
    let child;
    try {
      child = cp.spawn(isWin ? quote(cmd) : cmd, isWin ? argv.map(quote) : argv, {
        cwd: o.cwd || undefined, shell: isWin, windowsHide: true,
        env: Object.assign({}, process.env, { SF_JSON_TO_STDOUT: 'true', FORCE_COLOR: '0', SF_DISABLE_AUTOUPDATE: 'true', SF_SKIP_NEW_VERSION_CHECK: 'true' })
      });
    } catch (e) { reject(notFound(e)); return; }
    let out = '', err = '';
    child.stdout.on('data', d => { out += d; });
    child.stderr.on('data', d => { err += d; });
    if (o.token) o.token.onCancellationRequested(() => { try { child.kill(); } catch (e) { /* gone */ } });
    child.on('error', e => reject(notFound(e)));
    child.on('close', code => {
      if (o.token && o.token.isCancellationRequested) { reject(new SfError('Cancelled', { name: 'Cancelled' })); return; }
      const j = jsonOf(out) || jsonOf(err);
      if (!j) {
        if (isWin && /not recognized as an internal or external command/i.test(err)) { reject(notFound({ code: 'ENOENT' })); return; }
        reject(new SfError((err || out || 'sf exited with code ' + code).trim().split('\n').slice(-3).join(' '), { exitCode: code }));
        return;
      }
      if (j.status && j.status !== 0) {
        reject(new SfError(j.message || j.name || 'sf failed', { name: j.name, data: j.data, result: j.result, exitCode: j.status, warnings: j.warnings }));
        return;
      }
      resolve(j);
    });
  });
}

function notFound(e) {
  if (e && e.code === 'ENOENT') return new SfError('Salesforce CLI (sf) wasn’t found. Install it from developer.salesforce.com/tools/salesforcecli, or set Metadata Studio › Sf Path.', { name: 'SfNotFound' });
  return e instanceof Error ? e : new SfError(String(e));
}

/** Every org the CLI knows, deduplicated. isDefault is the project's (or global) target org. */
async function orgList(opts) {
  const j = await run(['org', 'list'], opts);
  const r = j.result || {};
  const seen = new Map();
  const kinds = [['nonScratchOrgs', 'org'], ['sandboxes', 'sandbox'], ['devHubs', 'devhub'], ['other', 'org'], ['scratchOrgs', 'scratch']];
  for (const [key, kind] of kinds) {
    for (const o of r[key] || []) {
      if (!o || !o.username) continue;
      const prev = seen.get(o.username);
      const entry = prev || { username: o.username, alias: o.alias || '', isDefault: false, kind, status: o.connectedStatus || o.status || '', instanceUrl: o.instanceUrl || '' };
      if (o.isDefaultUsername || o.defaultMarker === '(U)') entry.isDefault = true;
      if (kind === 'sandbox' || o.isSandbox) entry.kind = 'sandbox';
      if (!prev) seen.set(o.username, entry);
    }
  }
  return [...seen.values()].sort((a, b) => (b.isDefault - a.isDefault) || (a.alias || a.username).localeCompare(b.alias || b.username));
}

/** True when a CLI value is a real token, not "[REDACTED] Use 'sf org auth show-access-token' to view". */
const isToken = t => typeof t === 'string' && t.length > 20 && !/redacted|\s/i.test(t);

/**
 * Access token, instance URL and API version for one org.
 * Since CLI 2.136, `sf org display` redacts the access token; it comes from
 * `sf org auth show-access-token --json` instead (forcedotcom/cli#3560). Older CLIs still show it in org display.
 */
async function orgAuth(org, opts) {
  const j = await run(['org', 'display', '--target-org', org], opts);
  const r = j.result || {};
  if (!r.instanceUrl) throw new SfError('The Salesforce CLI has no login for ' + org + '. Log in with: sf org login web --alias ' + org, { name: 'NoAccess' });
  let token = isToken(r.accessToken) ? r.accessToken : '';
  if (!token) {
    const t = await run(['org', 'auth', 'show-access-token', '--target-org', org], opts);
    token = t.result && isToken(t.result.accessToken) ? t.result.accessToken : '';
  }
  if (!token) throw new SfError('The Salesforce CLI didn’t give an access token for ' + org + '. Log in again with: sf org login web --alias ' + org, { name: 'NoAccess' });
  return { accessToken: token, instanceUrl: r.instanceUrl.replace(/\/$/, ''), apiVersion: r.apiVersion || '', username: r.username || org, alias: r.alias || '' };
}

/**
 * A fresh access token. The CLI hands out its saved token as it is, even when it has expired
 * (forcedotcom/cli#3176); a command that calls the org makes the CLI refresh and save it.
 * So: one tiny query, then read the token again.
 */
async function refreshAuth(org, opts) {
  try { await run(['data', 'query', '--query', 'SELECT Id FROM Organization LIMIT 1', '--target-org', org], opts); }
  catch (e) { if (e && e.name === 'SfNotFound') throw e; /* org display below says what's wrong */ }
  return orgAuth(org, opts);
}

/**
 * Retrieves a manifest into the project at cwd.
 * Resolves with { files: [{ fullName, type, state, filePath, error }], missing: [text] }.
 */
async function retrieve(manifestPath, org, opts) {
  const args = ['project', 'retrieve', 'start', '--manifest', manifestPath, '--target-org', org, '--wait', String((opts && opts.waitMinutes) || 33)];
  if (opts && opts.ignoreConflicts) args.push('--ignore-conflicts');
  const j = await run(args, opts);
  return readRetrieve(j);
}

/** What the retrieve wrote, and what the org didn't return. */
function readRetrieve(j) {
  const r = j.result || {};
  const files = (r.files || []).map(f => ({ fullName: f.fullName, type: f.type, state: f.state, filePath: f.filePath, error: f.error || f.problem || '' }));
  const missing = [];
  for (const f of files) if (/fail/i.test(f.state || '')) missing.push((f.type ? f.type + ' ' : '') + f.fullName + (f.error ? ': ' + f.error : ''));
  const msgs = [].concat(r.messages || [], (r.response && r.response.messages) || []);
  for (const m of Array.isArray(msgs) ? msgs : [msgs]) if (m && m.problem) missing.push(m.problem);
  for (const w of j.warnings || []) if (/cannot be found|not found|no such/i.test(String(w))) missing.push(String(w));
  return { files, missing: [...new Set(missing)] };
}

module.exports = { run, orgList, orgAuth, refreshAuth, retrieve, readRetrieve, jsonOf, isToken };
