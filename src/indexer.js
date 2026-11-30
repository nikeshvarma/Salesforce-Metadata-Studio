/**
 * Reads every component in an org into one searchable list.
 *
 *  1. describeMetadata() for the types, plus their child types (CustomField, ValidationRule, ...).
 *  2. listMetadata() for each type, three types per call, several calls at once.
 *     Folder types first list their folders (ReportFolder, ...), then each folder's contents.
 *
 * Each type is tracked as finished or not, so an interrupted read still returns what it got
 * and a later read can keep the saved components of the types it didn't finish.
 * A call that fails as a batch is retried one type at a time; a slow or dropped call is
 * retried once; a type that still fails is skipped. Only a lost login or no network stops the read.
 */
const { MAX_QUERIES } = require('./metadataApi');
const T = require('./types');

// Types listMetadata can't list one by one, or that aren't retrievable components.
const SKIP = new Set(['StandardValueSet', 'CustomLabels', 'Settings', 'Package', 'PackageInstallRequest']);
const FATAL = new Set(['INVALID_SESSION_ID', 'SESSION_EXPIRED', 'ENOTFOUND', 'ECONNREFUSED', 'EAI_AGAIN', 'CERT_HAS_EXPIRED', 'UNABLE_TO_VERIFY_LEAF_SIGNATURE', 'SELF_SIGNED_CERT_IN_CHAIN', 'DEPTH_ZERO_SELF_SIGNED_CERT']);
const RETRY = new Set(['TIMEOUT', 'ECONNRESET', 'ETIMEDOUT', 'EPIPE', 'HTTP_502', 'HTTP_503', 'HTTP_504', 'REQUEST_LIMIT_EXCEEDED', 'SERVER_UNAVAILABLE']);
const isFatal = e => !!e && FATAL.has(e.code);

/** Runs tasks with at most `n` at a time. */
async function pool(tasks, n, stopped) {
  let next = 0;
  const workers = Array.from({ length: Math.min(n, tasks.length) }, async () => {
    while (next < tasks.length) {
      if (stopped && stopped()) return;
      const t = tasks[next++];
      await t();
    }
  });
  await Promise.all(workers);
}

const chunk = (a, n) => { const out = []; for (let i = 0; i < a.length; i += n) out.push(a.slice(i, i + n)); return out; };

/**
 * api: a MetadataApi. opts: { concurrency, onProgress({done,total}), onItems(items, types), cancelled() }.
 * Returns { types: [{name,label}], items: [[ti, fullName, by, atMs, ns, isFolder]], completed: [typeName], skipped, apiVersion }.
 * When interrupted it throws, with the same shape on err.partial.
 */
async function build(api, opts) {
  const o = Object.assign({ concurrency: 6, onProgress() {}, onItems() {}, cancelled: () => false }, opts || {});
  const described = await api.describe();

  const typeNames = new Set();
  const folderOf = {}; // member type -> folder types
  for (const d of described) {
    if (d.inFolder || T.FOLDERS[d.xmlName]) folderOf[d.xmlName] = T.FOLDERS[d.xmlName] || [d.xmlName + 'Folder'];
    else typeNames.add(d.xmlName);
    for (const c of d.childXmlNames) typeNames.add(c);
  }
  for (const s of SKIP) typeNames.delete(s);

  const types = [];
  const typeIndex = new Map();
  const ti = name => {
    if (!typeIndex.has(name)) { typeIndex.set(name, types.length); types.push({ name, label: T.label(name) }); }
    return typeIndex.get(name);
  };
  const seen = new Set();
  const all = [];
  const skipped = [];
  const completed = new Set();
  const folderFailed = new Set(); // member types with a folder or folder content that couldn't be listed
  let done = 0, total = 0;
  const progress = () => o.onProgress({ done, total });
  let fatal = null;
  const stopped = () => !!fatal || o.cancelled();
  const guard = fn => async () => { try { await fn(); } catch (e) { if (!fatal) fatal = e; } };

  const add = (fps, asType, isFolder) => {
    const fresh = [];
    for (const fp of fps) {
      if (!fp.fullName || fp.manageableState === 'deleted') continue;
      const type = asType || fp.type;
      if (!type) continue;
      const key = type + '\u0000' + fp.fullName + (isFolder ? '/' : '');
      if (seen.has(key)) continue;
      seen.add(key);
      const at = Date.parse(fp.lastModifiedDate);
      const item = [ti(type), fp.fullName, fp.lastModifiedByName || '', at > 0 ? at : 0, fp.namespacePrefix || '', isFolder ? 1 : 0];
      all.push(item);
      fresh.push(item);
    }
    if (fresh.length) o.onItems(fresh, types);
  };

  /** One listMetadata call; a slow or dropped call gets one more try. */
  const list = async queries => {
    try { return await api.list(queries); } catch (e) {
      if (e && RETRY.has(e.code) && !stopped()) return api.list(queries);
      throw e;
    }
  };

  /** Up to three queries in one call; if that fails, each alone, so one bad type doesn't hide the others. */
  const listBatch = async (queries, asType, isFolder) => {
    try {
      add(await list(queries), asType, isFolder);
      if (!asType) for (const q of queries) completed.add(q.type);
    } catch (e) {
      if (isFatal(e)) throw e;
      for (const q of queries) {
        if (stopped()) break;
        try {
          add(await list([q]), asType, isFolder);
          if (!asType) completed.add(q.type);
        } catch (e2) {
          if (isFatal(e2)) throw e2;
          skipped.push(q.folder ? q.type + ' in ' + q.folder : q.type);
          if (asType) folderFailed.add(asType);
        }
      }
    }
    done += queries.length;
    progress();
  };

  // Phase 1: plain types in threes; folder types one at a time (so each folder's member type is known).
  const plain = chunk([...typeNames].sort().map(type => ({ type })), MAX_QUERIES);
  const folderLists = [];
  for (const [member, folderTypes] of Object.entries(folderOf)) for (const ft of folderTypes) folderLists.push({ member, ft });
  total = typeNames.size + folderLists.length;
  progress();

  const folders = []; // { member, folder }
  const tasks = plain.map(qs => guard(() => listBatch(qs)));
  for (const f of folderLists) {
    tasks.push(guard(async () => {
      try {
        const fps = await list([{ type: f.ft }]);
        // a folder is retrieved under its contents' type (Report folder -> Report)
        add(fps, f.member, true);
        for (const fp of fps) if (fp.fullName) folders.push({ member: f.member, folder: fp.fullName });
      } catch (e) {
        if (isFatal(e)) throw e;
        // INVALID_TYPE: the org has no such folder type (Lightning email templates off, say); anything else is a gap
        if (!/INVALID_TYPE/.test(e && (e.code + ' ' + e.message))) folderFailed.add(f.member);
      }
      done += 1;
      progress();
    }));
  }
  await pool(tasks, o.concurrency, stopped);

  // Phase 2: what's in each folder (and the built-in unfiled folders).
  if (!stopped()) {
    for (const [member, names] of Object.entries(T.BUILT_IN_FOLDERS)) if (folderOf[member]) for (const folder of names) folders.push({ member, folder });
    const byMember = {};
    for (const f of folders) (byMember[f.member] = byMember[f.member] || []).push({ type: f.member, folder: f.folder });
    const folderTasks = [];
    for (const [member, qs] of Object.entries(byMember)) for (const c of chunk(qs, MAX_QUERIES)) folderTasks.push(guard(() => listBatch(c, member)));
    total += folders.length;
    progress();
    await pool(folderTasks, o.concurrency, stopped);
    if (!stopped()) for (const member of Object.keys(folderOf)) if (!folderFailed.has(member)) completed.add(member);
  }

  const result = { types, items: all, completed: [...completed], skipped, apiVersion: api.version };
  if (fatal || o.cancelled()) {
    const err = fatal || Object.assign(new Error('Cancelled'), { name: 'Cancelled' });
    err.partial = result;
    throw err;
  }
  return result;
}

/**
 * The list to keep after a read: everything this read found, plus the saved components
 * of the types it didn't finish (so an interrupted or partly failed read never loses any).
 */
function merge(prev, fresh) {
  if (!prev) return { types: fresh.types, items: fresh.items };
  const done = new Set(fresh.completed);
  const types = fresh.types.slice();
  const index = new Map(types.map((t, i) => [t.name, i]));
  const items = fresh.items.slice();
  const seen = new Set(items.map(it => types[it[0]].name + '\u0000' + it[1] + '\u0000' + it[5]));
  for (const it of prev.items) {
    const t = prev.types[it[0]];
    if (!t || done.has(t.name)) continue;
    if (!index.has(t.name)) { index.set(t.name, types.length); types.push({ name: t.name, label: t.label }); }
    const key = t.name + '\u0000' + it[1] + '\u0000' + it[5];
    if (seen.has(key)) continue;
    seen.add(key);
    items.push([index.get(t.name), it[1], it[2], it[3], it[4], it[5]]);
  }
  return { types, items };
}

module.exports = { build, merge };
