/**
 * Quick retrieve: VS Code's own picker over the component list. Type, tick one or more,
 * press Enter. The copy button copies the ticked ones as package.xml instead.
 */
const vscode = require('vscode');
const S = require('./search');
const T = require('./types');
const retrieve = require('./retrieve');
const { packageXml } = require('./manifest');

const ICONS = {
  ApexClass: 'symbol-class', ApexTrigger: 'zap', CustomField: 'symbol-field', CustomObject: 'symbol-structure', Flow: 'type-hierarchy-sub',
  ValidationRule: 'checklist', Layout: 'layout', FlexiPage: 'layout-panel', RecordType: 'tag', Report: 'graph', Dashboard: 'dashboard',
  EmailTemplate: 'mail', PermissionSet: 'shield', PermissionSetGroup: 'shield', Profile: 'person', LightningComponentBundle: 'code',
  AuraDefinitionBundle: 'code', ApexPage: 'browser', StaticResource: 'archive', ListView: 'list-flat', CustomLabel: 'symbol-string',
  CustomMetadata: 'database', QuickAction: 'run', CustomTab: 'window', CustomApplication: 'window', WebLink: 'link'
};

function ago(ms, now) {
  if (!ms) return '';
  const d = Math.floor((now - ms) / 86400000);
  if (d <= 0) return 'today';
  if (d === 1) return 'yesterday';
  if (d < 30) return d + ' days ago';
  return new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** app: { index, env } */
async function show(app) {
  const { index, env } = app;
  let org;
  try { org = await index.current(); } catch (e) { vscode.window.showErrorMessage(e.message); return; }
  if (!org) { vscode.window.showErrorMessage('The Salesforce CLI has no orgs yet. Log in to one with: sf org login web --alias myorg'); return; }
  const label = org.alias || org.username;
  let data;
  try { data = await index.ensure(org, 'notify'); } catch (e) { if (e.name !== 'Cancelled') vscode.window.showErrorMessage('Couldn’t read ' + label + ': ' + e.message); return; }

  const qp = vscode.window.createQuickPick();
  qp.title = 'Retrieve from ' + label;
  qp.placeholder = 'Type a component name, or type:flow, by:name. Tick several, then Enter.';
  qp.canSelectMany = true;
  qp.matchOnDescription = false;
  qp.buttons = [{ iconPath: new vscode.ThemeIcon('copy'), tooltip: 'Copy the ticked components as package.xml' }];
  const now = Date.now();
  const picked = new Map(); // key -> component
  const key = it => it[0] + '\u0000' + it[1] + '\u0000' + it[5];
  const toItem = it => {
    const t = data.types[it[0]];
    return {
      label: '$(' + (ICONS[t.name] || 'file') + ') ' + it[1],
      description: T.labelFor(t.name, it[5]) + (it[3] ? '   ' + (it[2] ? it[2] + ', ' : '') + ago(it[3], now) : ''),
      alwaysShow: true,
      key: key(it),
      comp: { type: t.name, fullName: it[1] }
    };
  };
  let updating = false;
  const update = () => {
    const res = S.run(data.items, qp.value, { types: data.types, limit: 200, now, hideManaged: !!(app.prefs && app.prefs().hideManaged) });
    const rows = qp.value.trim() ? res.rows.map(r => r.item) : S.recent(data.items, 7, true, 50, now);
    // ticked items stay in the list, at the top, while you search for more
    const ticked = [...picked.values()];
    const items = ticked.map(p => p.item).concat(rows.filter(it => !picked.has(key(it))).map(toItem));
    updating = true;
    qp.items = items;
    qp.selectedItems = items.filter(i => picked.has(i.key));
    updating = false;
    qp.title = 'Retrieve from ' + label + (picked.size ? ' (' + picked.size + ' ticked)' : '');
  };
  qp.onDidChangeValue(update);
  qp.onDidChangeSelection(sel => {
    if (updating) return;
    const shown = new Set(qp.items.map(i => i.key));
    const now2 = new Set(sel.map(i => i.key));
    for (const i of qp.items) if (!now2.has(i.key) && shown.has(i.key)) picked.delete(i.key);
    for (const i of sel) picked.set(i.key, { item: i, comp: i.comp });
    qp.title = 'Retrieve from ' + label + (picked.size ? ' (' + picked.size + ' ticked)' : '');
  });
  qp.onDidTriggerButton(async () => {
    const comps = [...picked.values()].map(p => p.comp);
    if (!comps.length) { vscode.window.setStatusBarMessage('Tick the components to copy first', 3000); return; }
    await vscode.env.clipboard.writeText(packageXml(comps, await retrieve.versionFor(index, org.username)));
    vscode.window.setStatusBarMessage('$(check) Copied package.xml with ' + retrieve.plural(comps.length, 'component'), 4000);
    qp.hide();
  });
  qp.onDidAccept(async () => {
    let comps = [...picked.values()].map(p => p.comp);
    if (!comps.length && qp.activeItems[0]) comps = [qp.activeItems[0].comp];
    if (!comps.length) return;
    qp.hide();
    const res = await retrieve.run(comps, org, index, env);
    if (res.ok) {
      if (app.noteUse) await app.noteUse(comps);
      const opened = retrieve.report(res, org, comps.length, env);
      if (opened[0]) vscode.commands.executeCommand('revealInExplorer', vscode.Uri.file(opened[0])).then(undefined, () => {});
    }
  });
  qp.onDidHide(() => qp.dispose());
  update();
  qp.show();
}

module.exports = { show };
