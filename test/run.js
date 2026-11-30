/* Metadata Studio tests: node test/run.js */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const tmp = name => fs.mkdtempSync(path.join(os.tmpdir(), 'ms-' + name + '-'));

// Put the stand-in sf first on PATH. Git and zip tools can drop its executable bit, so a copy in a
// temporary folder is made executable, which leaves the checkout itself unchanged.
const fakeBin = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-fake-sf-'));
for (const f of ['sf', 'sf.cmd']) fs.copyFileSync(path.join(__dirname, 'bin', f), path.join(fakeBin, f));
fs.chmodSync(path.join(fakeBin, 'sf'), 0o755);
process.env.PATH = fakeBin + path.delimiter + process.env.PATH;

/* ---------------- search ---------------- */
const S = require('../src/search');
const TY = require('../src/types');
const types = ['CustomField', 'ApexClass', 'Flow', 'Layout', 'Report', 'ValidationRule', 'FieldSet'].map(n => ({ name: n, label: TY.label(n) }));
const day = 86400000, now = Date.parse('2026-11-13T12:00:00Z');
const items = [
  [0, 'Opportunity.Renewal_Type__c', 'Priya Shah', now - 2 * day, '', 0],
  [0, 'Opportunity.Renewal_Date__c', 'Priya Shah', now - 2 * day, '', 0],
  [0, 'Contract.Renewal_Term_Months__c', 'Arjun Mehta', now - 5 * day, '', 0],
  [0, 'Opportunity.Is_Renewal__c', 'You', now - 21 * day, '', 0],
  [1, 'RenewalOpportunityService', 'You', now - 1 * day, '', 0],
  [1, 'OpportunityService', 'You', now - 40 * day, '', 0],
  [1, 'pkg__RenewalHelper', 'Installer', now - 400 * day, 'pkg', 0],
  [2, 'Opportunity_Renewal_Reminder', 'Priya Shah', now - 5 * day, '', 0],
  [3, 'Opportunity-Renewal Layout', 'Priya Shah', now - 2 * day, '', 0],
  [4, 'Sales_Reports', 'You', now - 100 * day, '', 1],
  [4, 'Sales_Reports/Renewals_Due', 'Integration User', now - 7 * day, '', 0],
  [5, 'Opportunity.Renewal_Date_Required', 'Priya Shah', now - 2 * day, '', 0],
  [6, 'Opportunity.Renewal_Fields', 'You', now - 90 * day, '', 0]
];

test('search: every word must match; best match first', () => {
  const r = S.run(items, 'renewal type', { types, now });
  assert.deepStrictEqual(r.rows.map(x => x.item[1]), ['Opportunity.Renewal_Type__c']);
  const r2 = S.run(items, 'renewal', { types, now });
  assert.strictEqual(r2.total, 11);
  assert.strictEqual(r2.rows[0].item[1], 'RenewalOpportunityService', 'a name that starts with the word ranks first');
});
test('search: a word at the start of a part beats one in the middle', () => {
  const its = [[1, 'XRenewalish', '', 0, '', 0], [1, 'Account.Renewal__c', '', 0, '', 0]];
  assert.strictEqual(S.run(its, 'renewal', { types, now }).rows[0].item[1], 'Account.Renewal__c');
});
test('search: letters in order find abbreviations, but not for one or two letters', () => {
  assert.deepStrictEqual(S.run(items, 'oppsvc', { types, now }).rows.map(r => r.item[1]).sort(), ['OpportunityService', 'RenewalOpportunityService']);
  assert.strictEqual(S.run(items, 'qz', { types, now }).total, 0);
});
test('search: type: and by: narrow; type:field matches labels by word start', () => {
  const r = S.run(items, 'type:field renewal', { types, now });
  assert.ok(r.rows.every(x => [0, 6].includes(x.item[0])), 'Custom field and Field set');
  assert.strictEqual(r.total, 5);
  assert.deepStrictEqual(S.run(items, 'by:arjun', { types, now }).rows.map(x => x.item[1]), ['Contract.Renewal_Term_Months__c']);
  assert.strictEqual(S.run(items, 'type:apex by:you', { types, now }).total, 2);
});
test('search: facets count every type; a facet filters rows but not the counts', () => {
  const r = S.run(items, 'renewal', { types, now, facet: 0 });
  assert.strictEqual(r.total, 4);
  assert.deepStrictEqual(r.facets[0], [0, 4]);
  assert.ok(r.facets.some(f => f[0] === 1));
});
test('search: hide managed, changed in N days, A-to-Z when no words', () => {
  assert.ok(!S.run(items, 'renewal', { types, now, hideManaged: true }).rows.some(r => r.item[4]));
  assert.strictEqual(S.run(items, 'renewal', { types, now, days: 3 }).total, 5);
  const az = S.run(items, '', { types, now, facet: 0 });
  assert.ok(az.browse && az.empty);
  assert.deepStrictEqual(az.rows.map(r => r.item[1]), ['Contract.Renewal_Term_Months__c', 'Opportunity.Is_Renewal__c', 'Opportunity.Renewal_Date__c', 'Opportunity.Renewal_Type__c']);
});
test('search: a scope of types: only those, A to Z without words, best first with them', () => {
  const all = S.run(items, '', { types, now, scope: new Set([1]) });
  assert.ok(!all.empty && all.browse, 'a scope alone is not the start screen');
  assert.deepStrictEqual(all.rows.map(r => r.item[1]), ['OpportunityService', 'pkg__RenewalHelper', 'RenewalOpportunityService']);
  const two = S.run(items, 'renewal', { types, now, scope: new Set([1, 2]) });
  assert.deepStrictEqual(two.rows.map(r => r.item[1]).sort(), ['Opportunity_Renewal_Reminder', 'RenewalOpportunityService', 'pkg__RenewalHelper'].sort());
  assert.deepStrictEqual(two.facets.map(f => f[0]).sort(), [1, 2], 'the strip shows only the scoped types');
  assert.strictEqual(S.run(items, 'renewal', { types, now, scope: new Set() }).total, 11, 'an empty scope is every type');
});
test('search: the types a typed word names, most components first; short names work', () => {
  const ts = ['PermissionSet', 'PermissionSetGroup', 'CustomPermission', 'LightningComponentBundle', 'ApexClass', 'Flow'].map(n => ({ name: n, label: TY.label(n) }));
  const counts = new Map([[0, 97], [1, 31], [2, 12], [3, 88], [4, 412]]);
  assert.deepStrictEqual(S.typesNamed('perm', ts, counts).map(i => ts[i].label), ['Permission set', 'Permission set group', 'Custom permission']);
  assert.deepStrictEqual(S.typesNamed('lwc', ts, counts).map(i => ts[i].name), ['LightningComponentBundle']);
  assert.deepStrictEqual(S.typesNamed('psg', ts, counts).map(i => ts[i].name), ['PermissionSetGroup']);
  assert.deepStrictEqual(S.typesNamed('pe', ts, counts), [], 'two letters are too few, unless a short name');
  assert.deepStrictEqual(S.typesNamed('flow', ts, counts), [], 'a type with no components is not offered');
  assert.deepStrictEqual(S.typesNamed('type:flow', ts, counts), []);
  assert.deepStrictEqual(S.typesNamed('renewal', ts, counts), []);
});
test('search: an object prefix lists that object A to Z', () => {
  const r = S.run(items, 'Opportunity.', { types, now, facet: 0 });
  assert.ok(r.browse);
  assert.deepStrictEqual(r.rows.map(x => x.item[1]), ['Opportunity.Is_Renewal__c', 'Opportunity.Renewal_Date__c', 'Opportunity.Renewal_Type__c']);
});
test('search: recent changes newest first; highlight spans merge', () => {
  assert.deepStrictEqual(S.recent(items, 3, true, 3, now).map(i => i[1]), ['RenewalOpportunityService', 'Opportunity.Renewal_Type__c', 'Opportunity.Renewal_Date__c']);
  assert.deepStrictEqual(S.spans('Opportunity.Renewal_Type__c', 'renewal ren type'), [[12, 19], [20, 24]]);
});
test('search: 50,000 components stay fast', () => {
  const big = [];
  for (let i = 0; i < 50000; i++) big.push([i % 7, 'Object' + (i % 300) + '.Field_' + i + '__c', 'User ' + (i % 20), now - (i % 400) * day, i % 9 ? '' : 'ns', 0]);
  const t0 = Date.now();
  for (const q of ['f', 'fi', 'fie', 'field_1', 'object12 field', 'type:field by:user 3']) S.run(big, q, { types, now });
  const ms = (Date.now() - t0) / 6;
  assert.ok(ms < 80, 'one search took ' + ms + ' ms');
});

/* ---------------- types, manifest, xml ---------------- */
test('types: readable labels', () => {
  assert.strictEqual(TY.label('ApexClass'), 'Apex class');
  assert.strictEqual(TY.label('LightningComponentBundle'), 'Lightning web component');
  assert.strictEqual(TY.label('CMSConnectSource'), 'CMS connect source');
  assert.strictEqual(TY.label('SomeNewType'), 'Some new type');
  assert.strictEqual(TY.labelFor('Report', 1), 'Report folder');
});
test('manifest: sorted types and members, escaped, folder under its contents type', () => {
  const { packageXml } = require('../src/manifest');
  const x = packageXml([{ type: 'Report', fullName: 'Sales_Reports' }, { type: 'ApexClass', fullName: 'B' }, { type: 'ApexClass', fullName: 'A' }, { type: 'Layout', fullName: 'Account-A & B Layout' }, { type: 'ApexClass', fullName: 'A' }], '66.0');
  assert.strictEqual(x, ['<?xml version="1.0" encoding="UTF-8"?>', '<Package xmlns="http://soap.sforce.com/2006/04/metadata">',
    '    <types>', '        <members>A</members>', '        <members>B</members>', '        <name>ApexClass</name>', '    </types>',
    '    <types>', '        <members>Account-A &amp; B Layout</members>', '        <name>Layout</name>', '    </types>',
    '    <types>', '        <members>Sales_Reports</members>', '        <name>Report</name>', '    </types>',
    '    <version>66.0</version>', '</Package>', ''].join('\n'));
});
test('xml: namespaces dropped, entities decoded, self-closing tags', () => {
  const X = require('../src/xml');
  const d = X.parse('<?xml version="1.0"?><s:Env xmlns:s="x"><s:Body><r><a>1 &amp; 2 &#x41;&#66;</a><b/><c xsi:nil="true"/></r></s:Body></s:Env>');
  const r = X.find(d, 'r');
  assert.strictEqual(X.text(r, 'a'), '1 & 2 AB');
  assert.deepStrictEqual(r.children.map(c => c.name), ['a', 'b', 'c']);
});

/* ---------------- Metadata API + indexer against the stand-in server ---------------- */
const soap = require('./soapServer');
const { MetadataApi, ApiError } = require('../src/metadataApi');
const indexer = require('../src/indexer');

test('indexer: a dropped connection is retried, not fatal', async () => {
  const srv = await soap.start({ dropOnce: ['Flow', 'ReportFolder'] });
  try {
    const api = new MetadataApi({ accessToken: 't', instanceUrl: srv.url, apiVersion: '66.0' });
    const r = await indexer.build(api, { concurrency: 3 });
    assert.ok(r.items.some(i => i[1] === 'Opportunity_Renewal_Reminder'), 'Flow listed after the retry');
    assert.ok(r.items.some(i => i[1] === 'Sales_Reports/Renewals_Due_This_Quarter'), 'reports listed after the folder retry');
    assert.ok(r.completed.includes('Flow') && r.completed.includes('Report'));
  } finally { await srv.close(); }
});
test('indexer: an interrupted read returns what it got; merge keeps saved components of unfinished types', async () => {
  const srv = await soap.start({ dieAfter: 2 });
  try {
    const api = new MetadataApi({ accessToken: 't', instanceUrl: srv.url, apiVersion: '66.0' });
    let err;
    try { await indexer.build(api, { concurrency: 1 }); } catch (e) { err = e; }
    assert.ok(err && err.code === 'SESSION_EXPIRED' && err.partial, 'thrown with the partial result: ' + (err && err.code));
    assert.ok(err.partial.items.length > 0 && err.partial.completed.length > 0);
    assert.ok(!err.partial.completed.includes('Report'), 'folder types not finished');
    const prev = { types: [{ name: 'Report', label: 'Report' }, { name: 'ApexClass', label: 'Apex class' }],
      items: [[0, 'Old/Report_Kept', 'x', 1, '', 0], [1, 'DeletedClass', 'x', 1, '', 0]] };
    const merged = indexer.merge(prev, err.partial);
    const names = merged.items.map(i => merged.types[i[0]].name + ':' + i[1]);
    assert.ok(names.includes('Report:Old/Report_Kept'), 'an unfinished type keeps its saved components');
    if (err.partial.completed.includes('ApexClass')) assert.ok(!names.includes('ApexClass:DeletedClass'), 'a finished type is replaced (deleted ones go)');
  } finally { await srv.close(); }
});

test('metadata api: describe, list, a fault, and an expired session refreshed once', async () => {
  const srv = await soap.start({ expireOnce: true });
  try {
    let reauths = 0;
    const api = new MetadataApi({ accessToken: 'old', instanceUrl: srv.url, apiVersion: '66.0' }, async () => { reauths++; return { accessToken: 'new', instanceUrl: srv.url, apiVersion: '66.0' }; });
    const d = await api.describe();
    assert.strictEqual(reauths, 1, 'the expired session was refreshed through the CLI once');
    assert.strictEqual(srv.calls.find(c => c.op === 'describe').url, '/services/Soap/m/66.0');
    assert.strictEqual(srv.calls.find(c => c.op === 'describe').token, 'new');
    assert.deepStrictEqual(d.find(t => t.xmlName === 'CustomObject').childXmlNames, ['CustomField', 'ValidationRule', 'RecordType']);
    assert.strictEqual(d.find(t => t.xmlName === 'Report').inFolder, true);
    const l = await api.list([{ type: 'Layout' }, { type: 'Report', folder: 'Sales_Reports' }]);
    assert.deepStrictEqual(l.map(x => x.fullName), ['Opportunity-Renewal Layout', 'Account-Account %28Marketing%29 Layout', 'Sales_Reports/Renewals_Due_This_Quarter']);
    await assert.rejects(api.list([{ type: 'BrokenType' }]), e => e instanceof ApiError && e.code === 'INVALID_TYPE');
    await assert.rejects(api.list([{ type: 'A' }, { type: 'B' }, { type: 'C' }, { type: 'D' }]), /at most 3/);
  } finally { await srv.close(); }
});

test('indexer: every type and child type, folders and their contents, broken type skipped', async () => {
  const srv = await soap.start();
  try {
    const api = new MetadataApi({ accessToken: 't', instanceUrl: srv.url, apiVersion: '66.0' });
    const progress = [], streamed = [];
    const r = await indexer.build(api, { onProgress: p => progress.push(p), onItems: its => streamed.push(...its), concurrency: 3 });
    const names = r.items.map(i => r.types[i[0]].name + ':' + i[1] + (i[5] ? '/' : ''));
    for (const want of ['ApexClass:RenewalOpportunityService', 'CustomField:Opportunity.Renewal_Type__c', 'ValidationRule:Opportunity.Renewal_Date_Required', 'RecordType:Opportunity.Renewal',
      'Report:Sales_Reports/', 'Report:Sales_Reports/Renewals_Due_This_Quarter', 'Report:unfiled$public/My_Scratch_Report', 'EmailTemplate:Sales_Templates/', 'EmailTemplate:Sales_Templates/Renewal_Reminder', 'Layout:Account-Account %28Marketing%29 Layout'])
      assert.ok(names.includes(want), 'missing ' + want);
    assert.ok(!names.some(n => n.startsWith('StandardValueSet')), 'StandardValueSet is not listed');
    assert.deepStrictEqual(r.skipped, ['BrokenType'], 'only the broken type is skipped; the two listed with it were retried alone');
    assert.strictEqual(streamed.length, r.items.length, 'every component was streamed as it arrived');
    assert.ok(srv.calls.filter(c => c.op === 'list').every(c => c.queries.length <= 3));
    const last = progress[progress.length - 1];
    assert.strictEqual(last.done, last.total, 'progress ends complete');
    const managed = r.items.find(i => i[1] === 'pkg__Helper');
    assert.strictEqual(managed[4], 'pkg');
    assert.strictEqual(r.items.find(i => i[1] === 'RenewalOpportunityService')[3], Date.parse('2026-11-12T09:00:00.000Z'));
  } finally { await srv.close(); }
});

/* ---------------- the CLI ---------------- */
const sf = require('../src/sf');
test('sf: JSON found around warnings; org list deduplicated, default first', async () => {
  assert.deepStrictEqual(sf.jsonOf('Warning: x\n{"status":0,"result":1}\n'), { status: 0, result: 1 });
  const orgs = await sf.orgList({ cwd: os.tmpdir() });
  assert.deepStrictEqual(orgs.map(o => [o.alias, o.isDefault, o.kind]), [['dev1', true, 'sandbox'], ['uat', false, 'sandbox']]);
});
test('sf: CLI 2.136+ redacts the token in org display, so it comes from org auth show-access-token', async () => {
  process.env.FAKE_SF_INSTANCE = 'https://x.my.salesforce.com/';
  process.env.FAKE_SF_MODE = '';
  const log = path.join(tmp('log'), 'calls.jsonl');
  process.env.FAKE_SF_LOG = log;
  const a = await sf.orgAuth('dev1', {});
  assert.ok(a.accessToken.startsWith('TOKEN-dev1') && !/REDACTED/.test(a.accessToken));
  assert.ok(a.instanceUrl === 'https://x.my.salesforce.com' && a.apiVersion === '66.0');
  const calls = fs.readFileSync(log, 'utf8').trim().split('\n').map(l => JSON.parse(l).args.slice(0, 3).join(' '));
  assert.deepStrictEqual(calls, ['org display --target-org', 'org auth show-access-token']);
  // an older CLI shows the token in org display: no second call
  process.env.FAKE_SF_MODE = 'legacy';
  fs.writeFileSync(log, '');
  assert.ok((await sf.orgAuth('dev1', {})).accessToken.startsWith('TOKEN-dev1'));
  assert.strictEqual(fs.readFileSync(log, 'utf8').trim().split('\n').length, 1);
  process.env.FAKE_SF_MODE = '';
  assert.ok(!sf.isToken("[REDACTED] Use 'sf org auth show-access-token' to view") && sf.isToken('00D5g000004xxxx!AQ0AQ.abcdefghijklmnop'));
});
test('sf: errors carry the CLI message', async () => {
  process.env.FAKE_SF_INSTANCE = 'https://x.my.salesforce.com/';
  await assert.rejects(sf.orgAuth('expired', {}), e => e.name === 'NoAuthInfoFound' && /No authorization/.test(e.message));
  await assert.rejects(sf.run(['org', 'list'], { sfPath: 'definitely-not-sf-xyz' }), e => e.name === 'SfNotFound');
});
test('sf: retrieve reads written and failed files', () => {
  const r = sf.readRetrieve({ result: { files: [{ fullName: 'A', type: 'ApexClass', state: 'Created', filePath: '/p/A.cls' }, { fullName: 'Missing', type: 'Report', state: 'Failed', error: 'Entity cannot be found' }] }, warnings: ['Entity of type Flow named X cannot be found'] });
  assert.strictEqual(r.files.length, 2);
  assert.deepStrictEqual(r.missing, ['Report Missing: Entity cannot be found', 'Entity of type Flow named X cannot be found']);
});

/* ---------------- the extension, end to end ---------------- */
const fake = require('./fakeVscode');

function project() {
  const root = tmp('proj');
  fs.writeFileSync(path.join(root, 'sfdx-project.json'), JSON.stringify({ packageDirectories: [{ path: 'force-app', default: true }], sourceApiVersion: '65.0' }));
  return root;
}
async function boot(opts) {
  const srv = await soap.start(Object.assign({ accept: t => !/REDACTED/.test(t) }, opts && opts.server, opts && opts.server && opts.server.accept ? { accept: t => !/REDACTED/.test(t) && opts.server.accept(t) } : {}));
  process.env.FAKE_SF_INSTANCE = srv.url;
  process.env.FAKE_SF_LOG = path.join(tmp('log'), 'calls.jsonl');
  process.env.FAKE_SF_MODE = (opts && opts.mode) || '';
  process.env.FAKE_SF_STATE = path.join(tmp('state'), 'refreshed');
  const root = opts && opts.noProject ? tmp('noproj') : project();
  const f = fake.make({ folders: [root], storage: tmp('store'), treeVisible: !!(opts && opts.treeVisible), config: (opts && opts.config) || {},
    userConfig: opts && opts.userConfig, workspaceConfig: opts && opts.workspaceConfig });
  if (opts && opts.oldPins) await f.context.globalState.update('metadataStudio.pins', opts.oldPins);
  const restore = fake.install(f);
  const ext = require('../extension');
  const api = ext.activate(f.context);
  const calls = () => fs.existsSync(process.env.FAKE_SF_LOG) ? fs.readFileSync(process.env.FAKE_SF_LOG, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)) : [];
  return { f, api, root, srv, calls, done: async () => { restore(); await srv.close(); } };
}
const waitFor = async (fn, ms) => { const t0 = Date.now(); while (Date.now() - t0 < (ms || 5000)) { const v = fn(); if (v) return v; await new Promise(r => setTimeout(r, 20)); } throw new Error('timed out waiting'); };
const lastOf = (p, type) => p.posted.filter(m => m.type === type).pop();

test('activity bar icon: one click opens the page and gives the sidebar back to the Explorer', async () => {
  const b = await boot();
  try {
    assert.strictEqual(b.f.log.panels.length, 0);
    b.f.log.tree.setVisible(true);
    await waitFor(() => b.f.log.commands.some(c => c[0] === 'workbench.view.explorer'));
    assert.strictEqual(b.f.log.panels.length, 1, 'the page opened on the first click');
    assert.deepStrictEqual(await b.f.log.tree.provider.getChildren(), [], 'the sidebar view has nothing in it');
    b.f.log.tree.setVisible(false);
    b.f.log.tree.setVisible(true);
    await new Promise(r => setTimeout(r, 20));
    assert.strictEqual(b.f.log.panels.length, 1, 'shown again, not opened twice');
    assert.ok(b.f.log.panels[0].revealed >= 1);
    const pkg = require('../package.json');
    assert.ok(!pkg.contributes.menus, 'no sidebar toolbar');
    assert.ok(!pkg.contributes.configuration.properties['metadataStudio.openOnSidebarClick']);
  } finally { await b.done(); }
});
test('orgs: a remembered org list opens the page without waiting for sf org list', async () => {
  const b = await boot();
  try {
    await b.f.context.globalState.update('metadataStudio.orgs', [{ username: 'you@acme.com.dev1', alias: 'dev1', isDefault: true, kind: 'sandbox' }]);
    fs.writeFileSync(process.env.FAKE_SF_LOG, '');
    await b.f.commands.get('metadataStudio.open')();
    const p = b.f.log.panels[0];
    const t0 = Date.now();
    await p.send({ type: 'ready' });
    assert.ok(Date.now() - t0 < 150, 'init did not wait for the CLI');
    assert.strictEqual(lastOf(p, 'init').org.label, 'dev1');
    await waitFor(() => b.calls().some(c => c.args[1] === 'list'), 5000);
  } finally { await b.done(); }
});
test('activity bar icon: when its view is showing at start-up, the page opens', async () => {
  const b = await boot({ treeVisible: true });
  try { assert.strictEqual(b.f.log.panels.length, 1); } finally { await b.done(); }
});
test('page: first read streams components, then saves them; reopening uses the saved list', async () => {
  const b = await boot();
  try {
    await b.f.commands.get('metadataStudio.open')();
    const p = b.f.log.panels[0];
    assert.ok(/Content-Security-Policy/.test(p.webview.html) && /nonce-/.test(p.webview.html) && /src\/search\.js/.test(p.webview.html));
    await p.send({ type: 'ready' });
    const init = lastOf(p, 'init');
    assert.strictEqual(init.org.label, 'dev1');
    assert.deepStrictEqual(init.project, { packageDir: 'force-app' });
    assert.strictEqual(init.readAt, 0);
    const replaced = await waitFor(() => lastOf(p, 'replace'));
    assert.ok(replaced.items.length >= 15);
    assert.ok(p.posted.some(m => m.type === 'items'), 'components were sent while the read was running');
    assert.ok(!b.f.log.progress.some(x => /Reading/.test(x.title)), 'a read started from the page shows nothing outside it');
    // close and reopen: the saved list comes straight away
    p.dispose();
    await b.f.commands.get('metadataStudio.open')();
    const p2 = b.f.log.panels[1];
    await p2.send({ type: 'ready' });
    const init2 = lastOf(p2, 'init');
    assert.ok(init2.readAt > 0 && init2.items.length === replaced.items.length);
    assert.strictEqual(b.calls().filter(c => c.args[1] === 'display').length, 1, 'one org display: the list was not read again');
  } finally { await b.done(); }
});

test('retrieve from the page: sf with a manifest in the project, page closes, Explorer shows the file', async () => {
  const b = await boot();
  try {
    await b.f.commands.get('metadataStudio.open')();
    const p = b.f.log.panels[0];
    await p.send({ type: 'ready' });
    await waitFor(() => lastOf(p, 'replace'));
    const basket = [{ type: 'ApexClass', fullName: 'RenewalOpportunityService' }, { type: 'CustomField', fullName: 'Opportunity.Renewal_Type__c' }, { type: 'Report', fullName: 'Sales_Reports/Missing_Report' }];
    await p.send({ type: 'basket', items: basket });
    await p.send({ type: 'retrieve', items: basket });
    const call = b.calls().find(c => c.args[0] === 'project');
    assert.deepStrictEqual(call.args.slice(0, 4), ['project', 'retrieve', 'start', '--manifest']);
    assert.ok(call.args.includes('--ignore-conflicts') && call.args.includes('--json'));
    assert.strictEqual(call.args[call.args.indexOf('--target-org') + 1], 'you@acme.com.dev1');
    assert.strictEqual(fs.realpathSync(call.cwd), fs.realpathSync(b.root), 'sf runs in the project folder');
    assert.ok(fs.existsSync(path.join(b.root, 'force-app/main/default/classes/RenewalOpportunityService.cls')));
    assert.ok(p.disposed, 'the page closed after the retrieve');
    const reveal = b.f.log.commands.find(c => c[0] === 'revealInExplorer');
    assert.ok(reveal && reveal[1].endsWith('RenewalOpportunityService.cls'), 'the Explorer shows the first retrieved source file');
    assert.ok(b.f.log.progress.some(x => x.title === 'Metadata Studio: retrieving 3 components from dev1'));
    assert.ok(b.f.log.info.some(m => m === 'Retrieved 2 components from dev1 (3 files).'), b.f.log.info.join(' | '));
    assert.ok(b.f.log.warn.some(m => /1 component wasn’t returned by dev1: Report Sales_Reports\/Missing_Report/.test(m)));
    assert.deepStrictEqual(b.api.app.basket, [], 'retrieved components leave the basket');
    // the next click on the activity bar icon opens a fresh page
    b.f.log.tree.setVisible(true);
    assert.strictEqual(b.f.log.panels.length, 2);
  } finally { await b.done(); }
});

test('type strip: retrieves teach it which types you use; pinning writes the Strip Types setting', async () => {
  const b = await boot();
  try {
    await b.f.commands.get('metadataStudio.open')();
    const p = b.f.log.panels[0];
    await p.send({ type: 'ready' });
    await waitFor(() => lastOf(p, 'replace'));
    assert.deepStrictEqual(lastOf(p, 'init').typeUse, {});
    assert.strictEqual(lastOf(p, 'init').pins, null);
    await p.send({ type: 'retrieve', items: [{ type: 'Flow', fullName: 'Opportunity_Renewal_Reminder' }, { type: 'CustomField', fullName: 'Opportunity.Renewal_Type__c' }, { type: 'CustomField', fullName: 'Opportunity.Renewal_Date__c' }] });
    assert.deepStrictEqual(b.f.context.globalState.get('metadataStudio.typeUse'), { Flow: 1, CustomField: 1 }, 'one count per type per retrieve');
    await b.f.commands.get('metadataStudio.open')();
    const p2 = b.f.log.panels[1];
    await p2.send({ type: 'pins', pins: ['ApexClass', 'Flow'] });
    assert.deepStrictEqual(b.f.log.configWrites.pop(), { key: 'stripTypes', value: ['ApexClass', 'Flow'], target: 'global' }, 'into the user settings');
    assert.deepStrictEqual(lastOf(p2, 'pins'), { type: 'pins', pins: ['ApexClass', 'Flow'] }, 'the page hears the setting change');
    await p2.send({ type: 'ready' });
    assert.deepStrictEqual(lastOf(p2, 'init').pins, ['ApexClass', 'Flow']);
    await p2.send({ type: 'pins', pins: [] });
    assert.deepStrictEqual(b.f.log.configWrites.pop(), { key: 'stripTypes', value: undefined, target: 'global' }, 'unpinning everything removes the setting');
    assert.deepStrictEqual(lastOf(p2, 'pins'), { type: 'pins', pins: null }, 'and the strip goes back to learning');
    assert.deepStrictEqual(lastOf(p2, 'init').typeUse, { Flow: 1, CustomField: 1 });
  } finally { await b.done(); }
});

test('Strip Types: a workspace value is used and edited there; an edit in Settings reaches the open page', async () => {
  const b = await boot({ userConfig: { stripTypes: ['Flow'] }, workspaceConfig: { stripTypes: ['ApexClass', ' Custom field ', ''] } });
  try {
    await b.f.commands.get('metadataStudio.open')();
    const p = b.f.log.panels[0];
    await p.send({ type: 'ready' });
    assert.deepStrictEqual(lastOf(p, 'init').pins, ['ApexClass', 'Custom field'], 'the workspace list, trimmed; labels are allowed');
    await p.send({ type: 'pins', pins: ['ApexClass', 'Custom field', 'Layout'] });
    assert.deepStrictEqual(b.f.log.configWrites.pop(), { key: 'stripTypes', value: ['ApexClass', 'Custom field', 'Layout'], target: 'workspace' }, 'edited where it is set');
    await p.send({ type: 'openSettings' });
    assert.deepStrictEqual(b.f.log.commands.pop(), ['workbench.action.openSettings', 'metadataStudio.stripTypes']);
  } finally { await b.done(); }
});
test('Strip Types: pins from 1.0.5 move into the setting once', async () => {
  const b = await boot({ oldPins: ['ApexClass', 'Flow'] });
  try {
    await new Promise(r => setTimeout(r, 20));
    assert.deepStrictEqual(b.f.log.configWrites, [{ key: 'stripTypes', value: ['ApexClass', 'Flow'], target: 'global' }]);
    assert.strictEqual(b.f.context.globalState.get('metadataStudio.pins'), undefined);
  } finally { await b.done(); }
  const c = await boot({ oldPins: ['Flow'], userConfig: { stripTypes: ['Layout'] } });
  try {
    await new Promise(r => setTimeout(r, 20));
    assert.ok(!c.f.log.configWrites, 'a setting you already have wins');
    assert.strictEqual(c.f.context.globalState.get('metadataStudio.pins'), undefined);
  } finally { await c.done(); }
});

test('icons: every icon package.json names exists, and the pack script ships it', () => {
  const pkg = require('../package.json');
  const paths = [pkg.icon, ...pkg.contributes.viewsContainers.activitybar.map(v => v.icon), ...pkg.contributes.views.metadataStudio.map(v => v.icon)];
  // the pack script is in the source, not in the .vsix; run from a .vsix, only the files are checked
  const packFile = path.join(__dirname, '..', 'tools', 'pack.js');
  const pack = fs.existsSync(packFile) ? fs.readFileSync(packFile, 'utf8') : null;
  for (const p of paths) {
    assert.ok(fs.existsSync(path.join(__dirname, '..', p)), 'missing ' + p);
    if (pack) assert.ok(pack.includes("'" + p + "'"), 'not packed: ' + p);
  }
  const panel = fs.readFileSync(path.join(__dirname, '..', 'src', 'panel.js'), 'utf8');
  for (const f of ['metadata-studio-tab-light.svg', 'metadata-studio-tab-dark.svg']) {
    assert.ok(panel.includes(f) && fs.existsSync(path.join(__dirname, '..', 'images', f)) && (!pack || pack.includes(f)), 'tab icon ' + f);
  }
});
test('README: relative links in the repository, full addresses in the .vsix; every screenshot exists and is shown', () => {
  const root = path.join(__dirname, '..');
  const pkg = require('../package.json');
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  // the repository's address, from package.json (git URL without .git), as the pack script works it out
  const BASE = String(pkg.repository.url || pkg.repository).replace(/^git\+/, '').replace(/\.git$/, '');
  // every GitHub link in the README is to this repository, the one package.json names
  for (const [, u] of readme.matchAll(/https:\/\/(?:github\.com|img\.shields\.io\/github\/v\/release)\/nikeshvarma\/([\w.-]+)/g)) assert.strictEqual(u, BASE.split('/').pop(), 'README links to another repository: ' + u);
  assert.strictEqual(pkg.bugs.url, BASE + '/issues');
  assert.strictEqual(pkg.homepage, BASE + '#readme');
  const imgs = md => [...md.matchAll(/!\[([^\]]*)\]\(([^)]+)\)/g)].filter(m => !/badge|shields\.io/.test(m[2]));
  const relative = md => [...md.matchAll(/\]\(([^)]+)\)/g)].map(m => m[1]).filter(h => !/^(https?:|#)/.test(h));
  const shotsDir = path.join(root, 'media', 'readme');
  if (!fs.existsSync(shotsDir)) {
    // run from a .vsix: this README was rewritten by the pack script, so VS Code can follow every link
    assert.deepStrictEqual(relative(readme), [], 'no relative links in the packed README');
    for (const [, , url] of imgs(readme)) assert.ok(url.startsWith(BASE + '/raw/HEAD/media/readme/'), url);
    return;
  }
  // in the repository: relative, so GitHub shows the images even in a private repository
  const images = imgs(readme);
  assert.ok(images.length >= 8, 'a screenshot for each feature');
  for (const [, alt, url] of images) {
    assert.ok(url.startsWith('media/readme/'), 'relative image path: ' + url);
    assert.ok(fs.existsSync(path.join(root, url)), 'missing ' + url);
    assert.ok(alt.trim().length > 15, 'alt text for ' + url);
  }
  const shown = new Set(images.map(m => path.basename(m[2])));
  for (const f of fs.readdirSync(shotsDir).filter(f => f.endsWith('.png'))) assert.ok(shown.has(f), 'not shown in the README: ' + f);
  for (const h of relative(readme)) assert.ok(fs.existsSync(path.join(root, h)), 'link to a missing file: ' + h);
  const anchors = new Set([...readme.matchAll(/^#{2,3} (.+)$/gm)].map(m => m[1].toLowerCase().replace(/[^a-z0-9 -]/g, '').replace(/ /g, '-')));
  for (const [, a] of readme.matchAll(/\]\(#([^)]+)\)/g)) assert.ok(anchors.has(a), 'contents link to a missing heading: #' + a);
  // and the copy the pack script puts in the .vsix has full addresses only
  const { absoluteReadme } = require('../tools/readme-links');
  const packed = absoluteReadme(readme, pkg);
  assert.deepStrictEqual(relative(packed), []);
  for (const [, , url] of imgs(packed)) assert.ok(url.startsWith(BASE + '/raw/HEAD/media/readme/'), url);
  assert.ok(packed.includes('](' + BASE + '/blob/HEAD/LICENSE)'), 'files link to their GitHub page');
  assert.ok(packed.includes('](#features)'), 'anchors stay as they are');
  assert.strictEqual(absoluteReadme('![a](./x.png) [b](https://e.com) [c](#d)', pkg), '![a](' + BASE + '/raw/HEAD/x.png) [b](https://e.com) [c](#d)');
});
test('release: the CHANGELOG has notes for this version, and the notes script refuses a version without', () => {
  const root = path.join(__dirname, '..');
  const pkg = require('../package.json');
  const changelog = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8');
  const first = /^## (\S+)/m.exec(changelog);
  assert.strictEqual(first && first[1], pkg.version, 'the newest CHANGELOG entry is ' + (first && first[1]) + ', package.json says ' + pkg.version);
  const notesFile = path.join(root, 'tools', 'release-notes.js');
  if (!fs.existsSync(notesFile)) return; // run from a .vsix: the tools aren't shipped
  const { notesFor } = require(notesFile);
  assert.ok(notesFor(changelog, pkg.version).length > 20);
  assert.strictEqual(notesFor(changelog, '0.0.0-none'), null);
  assert.strictEqual(notesFor('## 1.0.0\n\n## 0.9.0\n- x', '1.0.0'), null, 'an empty section counts as missing');
  assert.strictEqual(notesFor('# C\n\n## 1.0.0\n\n- a\n- b\n\n## 0.9.0\n- x', '1.0.0'), '- a\n- b', 'only that version, up to the next one');
});
test('Node versions: CI tests the Node that the oldest supported VS Code runs, and nothing older', () => {
  const root = path.join(__dirname, '..');
  const pkg = require('../package.json');
  // VS Code 1.90 is the first release on Node 20 (Electron 29); 1.86 to 1.89 run Node 18
  const minor = Number(/\^1\.(\d+)\./.exec(pkg.engines.vscode)[1]);
  assert.ok(minor >= 90, 'engines.vscode ' + pkg.engines.vscode + ' would allow a VS Code that runs Node 18');
  const ci = path.join(root, '.github', 'workflows', 'ci.yml');
  if (!fs.existsSync(ci)) return; // run from a .vsix: the workflows aren't shipped
  const matrix = /node:\s*\[([^\]]*)\]/.exec(fs.readFileSync(ci, 'utf8'))[1].split(',').map(n => Number(n.trim()));
  assert.deepStrictEqual(matrix, [20, 22]);
  assert.ok(fs.readFileSync(path.join(root, 'CONTRIBUTING.md'), 'utf8').includes('Node 20 or later'));
});
test('licence: Apache 2.0, unchanged; package.json and NOTICE agree, and both ship', () => {
  const root = path.join(__dirname, '..');
  const pkg = require('../package.json');
  assert.strictEqual(pkg.license, 'Apache-2.0');
  // a .vsix ships them as LICENSE.txt and NOTICE.txt
  const lic = ['LICENSE', 'LICENSE.txt'].map(f => path.join(root, f)).find(f => fs.existsSync(f));
  const notice = ['NOTICE', 'NOTICE.txt'].map(f => path.join(root, f)).find(f => fs.existsSync(f));
  assert.ok(lic && notice, 'LICENSE and NOTICE are present');
  const sha = require('crypto').createHash('sha256').update(fs.readFileSync(lic)).digest('hex');
  assert.strictEqual(sha, 'cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30', 'the official Apache 2.0 text, byte for byte');
  assert.ok(/Copyright \d{4} Nikesh Varma/.test(fs.readFileSync(notice, 'utf8')));
  const pack = path.join(root, 'tools', 'pack.js');
  if (fs.existsSync(pack)) { const s = fs.readFileSync(pack, 'utf8'); assert.ok(s.includes("'LICENSE.txt'") && s.includes("'NOTICE.txt'")); }
});
test('search history: removing one or clearing all is saved', async () => {
  const b = await boot();
  try {
    await b.f.commands.get('metadataStudio.open')();
    const p = b.f.log.panels[0];
    await p.send({ type: 'recent', recent: ['renewal', 'leadconvert'] });
    await p.send({ type: 'ready' });
    assert.deepStrictEqual(lastOf(p, 'init').recent, ['renewal', 'leadconvert']);
    await p.send({ type: 'recent', recent: ['leadconvert'] });
    await p.send({ type: 'recent', recent: [] });
    await p.send({ type: 'ready' });
    assert.deepStrictEqual(lastOf(p, 'init').recent, [], 'cleared history stays cleared');
  } finally { await b.done(); }
});

test('retrieve: one row leaves the rest of the basket; package.xml uses the project API version', async () => {
  const b = await boot();
  try {
    await b.f.commands.get('metadataStudio.open')();
    const p = b.f.log.panels[0];
    await p.send({ type: 'ready' });
    await waitFor(() => lastOf(p, 'replace'));
    await p.send({ type: 'basket', items: [{ type: 'Flow', fullName: 'Opportunity_Renewal_Reminder' }, { type: 'ApexClass', fullName: 'RenewalOpportunityServiceTest' }] });
    await p.send({ type: 'copy', items: b.api.app.basket });
    assert.ok(/<members>Opportunity_Renewal_Reminder<\/members>\s*<name>Flow<\/name>/.test(b.f.log.clipboard));
    assert.ok(b.f.log.clipboard.includes('<version>65.0</version>'), 'sourceApiVersion from sfdx-project.json');
    assert.deepStrictEqual(lastOf(p, 'copied'), { type: 'copied', count: 2 });
    await p.send({ type: 'retrieve', items: [{ type: 'Flow', fullName: 'Opportunity_Renewal_Reminder' }] });
    assert.deepStrictEqual(b.api.app.basket.map(c => c.fullName), ['RenewalOpportunityServiceTest']);
  } finally { await b.done(); }
});

test('retrieve: with closing turned off the page stays; a failure keeps the page and basket', async () => {
  const b = await boot({ config: { closeAfterRetrieve: false } });
  try {
    await b.f.commands.get('metadataStudio.open')();
    const p = b.f.log.panels[0];
    await p.send({ type: 'ready' });
    await waitFor(() => lastOf(p, 'replace'));
    await p.send({ type: 'retrieve', items: [{ type: 'Layout', fullName: 'Opportunity-Renewal Layout' }] });
    assert.ok(!p.disposed);
    assert.ok(lastOf(p, 'basketSet'));
  } finally { await b.done(); }
  const c = await boot({ mode: 'fail' });
  try {
    await c.f.commands.get('metadataStudio.open')();
    const p = c.f.log.panels[0];
    await p.send({ type: 'ready' });
    await waitFor(() => lastOf(p, 'replace'));
    await p.send({ type: 'basket', items: [{ type: 'ApexClass', fullName: 'X' }] });
    await p.send({ type: 'retrieve', items: [{ type: 'ApexClass', fullName: 'X' }] });
    assert.ok(!p.disposed, 'the page stays open after a failure');
    assert.ok(c.f.log.error.some(m => /Retrieve from dev1 failed: INVALID_CROSS_REFERENCE_KEY/.test(m)));
    assert.strictEqual(c.api.app.basket.length, 1);
    assert.deepStrictEqual(p.posted.filter(m => m.type === 'busy').map(m => m.on), [true, false]);
  } finally { await c.done(); }
});

test('retrieve: conflicts offer to overwrite when the setting is off', async () => {
  const b = await boot({ mode: 'conflict', config: { overwriteLocalChanges: false } });
  try {
    b.f.answers.warn.push('Overwrite and retrieve');
    await b.f.commands.get('metadataStudio.open')();
    const p = b.f.log.panels[0];
    await p.send({ type: 'ready' });
    await waitFor(() => lastOf(p, 'replace'));
    await p.send({ type: 'retrieve', items: [{ type: 'ApexClass', fullName: 'RenewalOpportunityService' }] });
    const runs = b.calls().filter(c => c.args[0] === 'project');
    assert.deepStrictEqual(runs.map(r => r.args.includes('--ignore-conflicts')), [false, true]);
    assert.ok(p.disposed);
  } finally { await b.done(); }
});

test('retrieve: no SFDX project says so; copy still works', async () => {
  const b = await boot({ noProject: true });
  try {
    await b.f.commands.get('metadataStudio.open')();
    const p = b.f.log.panels[0];
    await p.send({ type: 'ready' });
    assert.strictEqual(lastOf(p, 'init').project, null);
    await waitFor(() => lastOf(p, 'replace'));
    await p.send({ type: 'retrieve', items: [{ type: 'ApexClass', fullName: 'A' }] });
    assert.ok(b.f.log.error.some(m => /Open a Salesforce DX project/.test(m)));
    assert.ok(!b.calls().some(c => c.args[0] === 'project'));
    await p.send({ type: 'copy', items: [{ type: 'ApexClass', fullName: 'A' }] });
    assert.ok(b.f.log.clipboard.includes('<version>66.0</version>'), 'the org’s API version without a project');
  } finally { await b.done(); }
});

test('org: choosing another org re-reads the page for it; no orgs is explained', async () => {
  const b = await boot();
  try {
    await b.f.commands.get('metadataStudio.open')();
    const p = b.f.log.panels[0];
    await p.send({ type: 'ready' });
    await waitFor(() => lastOf(p, 'replace'));
    b.f.answers.quickPick.push(items => items.find(i => i.org.alias === 'uat'));
    await p.send({ type: 'chooseOrg' });
    const shown = b.f.log.quickPickShown.pop();
    assert.ok(shown.items[0].label.startsWith('$(check) dev1'));
    const init = await waitFor(() => p.posted.filter(m => m.type === 'init').find(m => m.org.label === 'uat'));
    assert.strictEqual(init.readAt, 0, 'uat has no saved list yet');
  } finally { await b.done(); }
  const c = await boot({ mode: 'noorgs' });
  try {
    await c.f.commands.get('metadataStudio.open')();
    const p = c.f.log.panels[0];
    await p.send({ type: 'ready' });
    assert.ok(/no orgs yet/.test(lastOf(p, 'fatal').text));
  } finally { await c.done(); }
});

test('expired CLI token: refreshed once through the CLI for all parallel calls, then the read completes', async () => {
  const b = await boot({ mode: 'stale', server: { accept: t => !t.startsWith('STALE-') } });
  try {
    await b.f.commands.get('metadataStudio.open')();
    const p = b.f.log.panels[0];
    await p.send({ type: 'ready' });
    const replaced = await waitFor(() => lastOf(p, 'replace'), 10000);
    assert.ok(replaced.items.length >= 15, 'the whole org was read after the refresh');
    const queries = b.calls().filter(c => c.args[0] === 'data' && c.args[1] === 'query');
    assert.strictEqual(queries.length, 1, 'one refresh, however many calls were rejected at once');
    assert.deepStrictEqual(queries[0].args.slice(0, 4), ['data', 'query', '--query', 'SELECT Id FROM Organization LIMIT 1']);
    assert.ok(b.srv.calls.filter(c => c.op === 'rejected').length >= 1);
    assert.ok(b.f.log.output.some(l => /rejected the saved login for dev1; asking the CLI to refresh it/.test(l)));
    assert.ok(!p.posted.some(m => m.type === 'error'));
  } finally { await b.done(); }
});

test('login that can’t be refreshed: one clear message saying how to log in, and the read stops', async () => {
  const b = await boot({ mode: 'dead', server: { accept: t => !t.startsWith('STALE-') } });
  try {
    await b.f.commands.get('metadataStudio.open')();
    const p = b.f.log.panels[0];
    await p.send({ type: 'ready' });
    const err = await waitFor(() => p.posted.filter(m => m.type === 'error').pop(), 10000);
    assert.ok(err.text.includes('Salesforce didn’t accept the login for dev1, even after the Salesforce CLI refreshed it. Log in again with: sf org login web --alias dev1'), err.text);
    assert.ok(!/INVALID_SESSION_ID/.test(err.text));
    const rejected = b.srv.calls.filter(c => c.op === 'rejected').length;
    await new Promise(r => setTimeout(r, 200));
    assert.strictEqual(b.srv.calls.filter(c => c.op === 'rejected').length, rejected, 'no calls keep going after the read stopped');
    assert.ok(rejected <= 12, 'the read stopped early: ' + rejected + ' rejected calls');
    assert.deepStrictEqual(p.posted.filter(m => m.type === 'progress').pop(), { type: 'progress', progress: null });
    // after logging in again, Try again (the page sends refresh) reads the org
    process.env.FAKE_SF_MODE = '';
    await p.send({ type: 'refresh' });
    const replaced = await waitFor(() => lastOf(p, 'replace'), 10000);
    assert.ok(replaced.items.length >= 15);
    assert.ok(p.posted.some(m => m.type === 'items'), 'components stream in again on the retried first read');
  } finally { await b.done(); }
});

test('cache: an interrupted first read is saved, opened from disk next time, and finished quietly', async () => {
  const b = await boot({ mode: 'dead', server: { dieAfter: 3 } });
  try {
    await b.f.commands.get('metadataStudio.open')();
    const p = b.f.log.panels[0];
    await p.send({ type: 'ready' });
    await waitFor(() => p.posted.some(m => m.type === 'error'), 10000);
    const saved = lastOf(p, 'replace');
    assert.ok(saved && saved.items.length > 0, 'what was read was saved and shown');
    const data = b.api.index.get('you@acme.com.dev1');
    assert.ok(data.incomplete, 'marked unfinished');
    // a fresh VS Code session: the page opens from disk at once, and the rest is read in the background
    b.api.index.memory.clear();
    process.env.FAKE_SF_MODE = '';
    b.srv.calls.length = 0;
    const p2 = await (async () => { p.dispose(); await b.f.commands.get('metadataStudio.open')(); return b.f.log.panels[1]; })();
    await b.srv.close();
    const srv2 = await soap.start();
    process.env.FAKE_SF_INSTANCE = srv2.url;
    b.api.index.auth.clear();
    await p2.send({ type: 'ready' });
    const init = lastOf(p2, 'init');
    assert.ok(init.items.length === data.items.length && init.background, 'opened from the saved list');
    const done = await waitFor(() => lastOf(p2, 'replace'), 10000);
    assert.ok(done.items.length > data.items.length, 'the background read filled in the rest');
    assert.ok(!p2.posted.some(m => m.type === 'items'), 'a background refresh does not stream into the page');
    assert.ok(!p2.posted.some(m => m.type === 'error'));
    assert.ok(!b.api.index.get('you@acme.com.dev1').incomplete);
    await srv2.close();
  } finally { await b.done().catch(() => {}); }
});

test('cache: a fresh saved list is not read again; a search miss refreshes quietly, at most every 2 minutes', async () => {
  const b = await boot();
  try {
    await b.f.commands.get('metadataStudio.open')();
    const p = b.f.log.panels[0];
    await p.send({ type: 'ready' });
    await waitFor(() => lastOf(p, 'replace'));
    const describes = () => b.srv.calls.filter(c => c.op === 'describe').length;
    assert.strictEqual(describes(), 1);
    p.dispose();
    await b.f.commands.get('metadataStudio.open')();
    const p2 = b.f.log.panels[1];
    await p2.send({ type: 'ready' });
    await new Promise(r => setTimeout(r, 150));
    assert.strictEqual(describes(), 1, 'reopening does not read the org');
    await p2.send({ type: 'refresh', reason: 'miss' });
    await new Promise(r => setTimeout(r, 150));
    assert.strictEqual(describes(), 1, 'a list read moments ago is not read again for a miss');
    // two minutes later
    const d = b.api.index.get('you@acme.com.dev1');
    d.readAt -= 3 * 60000;
    await p2.send({ type: 'refresh', reason: 'miss' });
    assert.deepStrictEqual(lastOf(p2, 'progress'), { type: 'progress', progress: { done: 0, total: 0 }, background: true, miss: true });
    await waitFor(() => p2.posted.filter(m => m.type === 'replace').length >= 1);
    assert.strictEqual(describes(), 2, 'the miss checked the org once');
    await p2.send({ type: 'refresh', reason: 'miss' });
    await new Promise(r => setTimeout(r, 150));
    assert.strictEqual(describes(), 2, 'and not again straight after');
    // a background refresh that fails leaves the page alone
    process.env.FAKE_SF_MODE = 'dead';
    b.api.index.auth.clear();
    const before = p2.posted.length;
    await b.srv.close();
    await p2.send({ type: 'refresh' });
    await waitFor(() => p2.posted.slice(before).some(m => m.type === 'progress' && m.progress === null), 10000);
    assert.ok(!p2.posted.slice(before).some(m => m.type === 'error'), 'no error on the page while it has a list');
  } finally { await b.done().catch(() => {}); }
});

test('quick retrieve: search, tick several, Enter retrieves; the copy button copies', async () => {
  const b = await boot();
  try {
    await b.f.commands.get('metadataStudio.quickRetrieve')();
    const q = b.f.log.quickPicks[0];
    assert.ok(q.shown && q.canSelectMany && q.title === 'Retrieve from dev1');
    q.type('renewal type');
    assert.strictEqual(q.items[0].comp.fullName, 'Opportunity.Renewal_Type__c');
    assert.ok(q.items.every(i => i.alwaysShow));
    q.tick(i => i.comp.fullName === 'Opportunity.Renewal_Type__c');
    q.type('opportunity_renewal');
    assert.strictEqual(q.items[0].comp.fullName, 'Opportunity.Renewal_Type__c', 'the ticked one stays at the top while searching on');
    q.tick(i => i.comp.fullName === 'Opportunity_Renewal_Reminder');
    assert.strictEqual(q.title, 'Retrieve from dev1 (2 ticked)');
    await q.press();
    assert.ok(/<name>CustomField<\/name>/.test(b.f.log.clipboard) && /<name>Flow<\/name>/.test(b.f.log.clipboard));
    await b.f.commands.get('metadataStudio.quickRetrieve')();
    const q2 = b.f.log.quickPicks[1];
    q2.type('RenewalOpportunityService');
    q2.activeItems = [q2.items[0]];
    await q2.accept();
    const run = b.calls().filter(c => c.args[0] === 'project').pop();
    assert.ok(run, 'Enter with nothing ticked retrieves the highlighted one');
    assert.ok(b.f.log.commands.some(c => c[0] === 'revealInExplorer' && c[1].endsWith('RenewalOpportunityService.cls')));
  } finally { await b.done(); }
});

/* ---------------- run ---------------- */
(async () => {
  let failed = 0;
  for (const t of tests) {
    try { await t.fn(); console.log('  ok   ' + t.name); }
    catch (e) { failed++; console.log('  FAIL ' + t.name + '\n       ' + (e && e.stack || e).toString().split('\n').slice(0, 4).join('\n       ')); }
  }
  console.log('\n' + (tests.length - failed) + ' of ' + tests.length + ' passed');
  process.exit(failed ? 1 : 0);
})();
