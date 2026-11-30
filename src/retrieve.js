/**
 * Retrieve a set of components into the project: a package.xml in a temp folder,
 * then `sf project retrieve start --manifest`. Progress is VS Code's notification.
 */
const vscode = require('vscode');
const fs = require('fs');
const os = require('os');
const path = require('path');
const sf = require('./sf');
const project = require('./project');
const { packageXml } = require('./manifest');

const plural = (n, one, many) => n + ' ' + (n === 1 ? one : (many || one + 's'));

function workspaceFolders() {
  return (vscode.workspace.workspaceFolders || []).map(f => f.uri.fsPath);
}

/** The API version for a manifest: the project's, else the org's. */
async function versionFor(index, username) {
  const p = project.find(workspaceFolders());
  return (p && p.sourceApiVersion) || (await index.apiVersion(username));
}

/**
 * components: [{ type, fullName }]. Returns { ok, files, missing } and never throws.
 * env: { sfPath(), log(text) }.
 */
async function run(components, org, index, env, opts) {
  const proj = project.find(workspaceFolders());
  const label = org.alias || org.username;
  if (!proj) {
    vscode.window.showErrorMessage('Open a Salesforce DX project (a folder with sfdx-project.json) to retrieve into. Copy package.xml works without one.');
    return { ok: false };
  }
  const cfg = vscode.workspace.getConfiguration('metadataStudio');
  const ignoreConflicts = opts && opts.ignoreConflicts !== undefined ? opts.ignoreConflicts : cfg.get('overwriteLocalChanges', true);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'metadata-studio-'));
  const manifest = path.join(dir, 'package.xml');
  const n = components.length;
  try {
    fs.writeFileSync(manifest, packageXml(components, proj.sourceApiVersion || (await index.apiVersion(org.username))));
    const result = await vscode.window.withProgress({
      location: vscode.ProgressLocation.Notification,
      title: 'Metadata Studio: retrieving ' + plural(n, 'component') + ' from ' + label,
      cancellable: true
    }, (p, token) => sf.retrieve(manifest, org.username, { cwd: proj.root, sfPath: env.sfPath(), ignoreConflicts, token }));
    const written = result.files.filter(f => !/fail/i.test(f.state || ''));
    env.log('Retrieved from ' + label + ': ' + written.length + ' files' + (result.missing.length ? '; not returned: ' + result.missing.join('; ') : ''));
    if (!written.length) {
      vscode.window.showErrorMessage('Nothing was retrieved from ' + label + '. ' + (result.missing[0] || 'The org returned no files for these components.'), 'Show details')
        .then(c => { if (c) env.show(); });
      return { ok: false, files: [], missing: result.missing };
    }
    return { ok: true, files: written, missing: result.missing, root: proj.root };
  } catch (e) {
    if (e && e.name === 'Cancelled') return { ok: false, cancelled: true };
    env.log('Retrieve from ' + label + ' failed: ' + (e && e.message));
    if (e && /conflict/i.test(e.name + ' ' + e.message) && !ignoreConflicts) {
      const c = await vscode.window.showWarningMessage('Your local files have changes that conflict with ' + label + '.', 'Overwrite and retrieve');
      if (c) return run(components, org, index, env, { ignoreConflicts: true });
      return { ok: false };
    }
    vscode.window.showErrorMessage('Retrieve from ' + label + ' failed: ' + ((e && e.message) || e), 'Show details').then(c => { if (c) env.show(); });
    return { ok: false };
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* temp */ }
  }
}

/** The files worth opening: source files first (not -meta.xml when the source exists). */
function filesToOpen(files, root, max) {
  const paths = [...new Set(files.map(f => f.filePath).filter(Boolean))].map(p => (path.isAbsolute(p) ? p : path.join(root, p)));
  const set = new Set(paths);
  const main = paths.filter(p => !(p.endsWith('-meta.xml') && set.has(p.slice(0, -'-meta.xml'.length))));
  return main.slice(0, max || 10);
}

/** The bottom-right message after a retrieve, with Open files; and a warning for anything not returned. */
function report(res, org, n, env) {
  const label = org.alias || org.username;
  const fileCount = new Set(res.files.map(f => f.filePath)).size;
  const open = filesToOpen(res.files, res.root, 10);
  vscode.window.showInformationMessage('Retrieved ' + plural(n - Math.min(res.missing.length, n), 'component') + ' from ' + label + ' (' + plural(fileCount, 'file') + ').', 'Open files').then(async c => {
    if (!c) return;
    for (const f of open) { try { await vscode.window.showTextDocument(vscode.Uri.file(f), { preview: false, preserveFocus: true }); } catch (e) { /* binary or gone */ } }
  });
  if (res.missing.length) {
    vscode.window.showWarningMessage(plural(res.missing.length, 'component wasn’t', 'components weren’t') + ' returned by ' + label + ': ' + res.missing.slice(0, 3).join('; ') + (res.missing.length > 3 ? '; …' : ''), 'Show details')
      .then(c => { if (c) env.show(); });
  }
  return open;
}

module.exports = { run, report, versionFor, plural };
