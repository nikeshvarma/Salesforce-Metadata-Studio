/**
 * Metadata Studio: find any component in a Salesforce org and retrieve it, fast.
 */
const vscode = require('vscode');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { OrgIndex } = require('./src/orgIndex');
const { Panel } = require('./src/panel');
const quick = require('./src/quick');

function activate(context) {
  const out = vscode.window.createOutputChannel('Metadata Studio');
  context.subscriptions.push(out);
  const stamp = () => new Date().toLocaleTimeString();
  const cfg = () => vscode.workspace.getConfiguration('metadataStudio');

  const env = {
    // where sf runs: the project folder, so its target org and sfdx-project.json apply
    cwd() {
      const folders = (vscode.workspace.workspaceFolders || []).map(f => f.uri.fsPath);
      return folders.find(f => fs.existsSync(path.join(f, 'sfdx-project.json'))) || folders[0] || os.homedir();
    },
    sfPath: () => cfg().get('sfPath') || 'sf',
    log: text => out.appendLine('[' + stamp() + '] ' + text),
    show: () => out.show(true)
  };

  const index = new OrgIndex(context, env);
  const app = {
    index, env, basket: [],
    prefs: () => Object.assign({ hideManaged: true, days: 0 }, context.globalState.get('metadataStudio.prefs') || {}),
    chooseOrg: () => chooseOrg(),
    onBasket: () => {},
    // which types you retrieve, so the type strip can lead with them (one count per type per retrieve)
    noteUse: comps => {
      const use = Object.assign({}, context.globalState.get('metadataStudio.typeUse') || {});
      for (const t of new Set((comps || []).map(c => c.type))) use[t] = (use[t] || 0) + 1;
      return context.globalState.update('metadataStudio.typeUse', use);
    },
    // after a retrieve closed the page: show the Explorer, with the first retrieved file revealed
    afterClose: async file => {
      try {
        if (file) await vscode.commands.executeCommand('revealInExplorer', vscode.Uri.file(file));
        else await vscode.commands.executeCommand('workbench.view.explorer');
      } catch (e) { /* the Explorer may be hidden by the user */ }
    }
  };
  const panel = new Panel(context, app);

  // the strip follows the setting, also when it's edited in Settings while the page is open
  context.subscriptions.push(vscode.workspace.onDidChangeConfiguration(e => {
    if (e.affectsConfiguration('metadataStudio.stripTypes')) panel.post({ type: 'pins', pins: require('./src/panel').stripTypes() });
  }));
  // 1.0.5 kept pins in its own storage; they move into the setting once
  const oldPins = context.globalState.get('metadataStudio.pins');
  if (Array.isArray(oldPins) && oldPins.length) {
    const where = cfg().inspect('stripTypes') || {};
    const done = () => context.globalState.update('metadataStudio.pins', undefined);
    if (where.globalValue === undefined && where.workspaceValue === undefined) cfg().update('stripTypes', oldPins, vscode.ConfigurationTarget.Global).then(done, e => env.log('Couldn’t move the pinned types into the setting: ' + e.message));
    else done();
  }
  app.panel = panel;
  // The activity bar icon is a launcher. VS Code needs a view behind it, so there is an empty one:
  // a click opens the page and hands the sidebar back to the Explorer, so the next click works again.
  const tree = vscode.window.createTreeView('metadataStudio.home', { treeDataProvider: { getChildren: () => [], getTreeItem: x => x } });
  context.subscriptions.push(tree);
  const launch = async () => {
    await panel.show();
    try { await vscode.commands.executeCommand('workbench.view.explorer'); } catch (e) { /* no Explorer */ }
  };
  context.subscriptions.push(tree.onDidChangeVisibility(e => { if (e.visible) launch(); }));
  if (tree.visible) launch();

  async function chooseOrg() {
    let orgs;
    try {
      orgs = await vscode.window.withProgress({ location: vscode.ProgressLocation.Window, title: 'Metadata Studio: reading your orgs' }, () => index.orgs(true));
    } catch (e) { vscode.window.showErrorMessage(e.message); return; }
    if (!orgs.length) { vscode.window.showErrorMessage('The Salesforce CLI has no orgs yet. Log in to one with: sf org login web --alias myorg'); return; }
    const current = await index.current().catch(() => null);
    const kind = { sandbox: 'Sandbox', scratch: 'Scratch org', devhub: 'Dev Hub', org: '' };
    const pick = await vscode.window.showQuickPick(orgs.map(o => ({
      label: (current && current.username === o.username ? '$(check) ' : '$(cloud) ') + (o.alias || o.username),
      description: [o.alias ? o.username : '', kind[o.kind] || '', o.isDefault ? 'project default' : ''].filter(Boolean).join('   '),
      detail: index.get(o.username) ? undefined : 'Not read yet: its components are read when you pick it',
      org: o
    })), { title: 'Search and retrieve from which org?', matchOnDescription: true });
    if (!pick) return;
    await index.setCurrent(pick.org.username);
    if (!panel.open) panel.show();
  }

  context.subscriptions.push(
    vscode.commands.registerCommand('metadataStudio.open', () => panel.show()),
    vscode.commands.registerCommand('metadataStudio.quickRetrieve', () => quick.show(app)),
    vscode.commands.registerCommand('metadataStudio.chooseOrg', () => chooseOrg()),
    vscode.commands.registerCommand('metadataStudio.refresh', async () => {
      try {
        const org = await index.current();
        if (!org) { vscode.window.showErrorMessage('Choose an org first.'); return; }
        await index.read(org, panel.open ? 'silent' : 'status'); // the page shows its own progress
      } catch (e) { if (e.name !== 'Cancelled') vscode.window.showErrorMessage('Couldn’t read the org: ' + e.message); }
    })
  );
  return { app, panel, index };
}

function deactivate() {}

module.exports = { activate, deactivate };
