/**
 * Search over the component list. Runs in the page as you type and in the quick pick,
 * so it is plain JavaScript with no dependencies.
 *
 * An item is a tuple: [typeIndex, fullName, lastModifiedByName, lastModifiedMs, namespace, isFolder].
 * Query syntax: words (all must match, anywhere in the name), plus type:<word> and by:<word>.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MSSearch = api;
})(typeof self !== 'undefined' ? self : this, function () {
  const T = 0, N = 1, BY = 2, AT = 3, NS = 4;

  function parse(q) {
    const out = { terms: [], type: [], by: [] };
    for (const raw of String(q || '').trim().split(/\s+/)) {
      if (!raw) continue;
      const m = /^(type|by):(.*)$/i.exec(raw);
      if (m) { if (m[2]) out[m[1].toLowerCase()].push(m[2].toLowerCase()); continue; }
      out.terms.push(raw.toLowerCase());
    }
    return out;
  }

  /** The type indexes a type: word picks: a word of the label starts with it, or the API name contains it. */
  function typesMatching(words, types) {
    if (!words.length) return null;
    const ok = new Set();
    types.forEach((t, i) => {
      const api = t.name.toLowerCase(), lw = t.label.toLowerCase().split(/[\s-]+/);
      if (words.every(w => api.includes(w) || lw.some(x => x.startsWith(w)))) ok.add(i);
    });
    return ok;
  }

  const BOUNDARY = /[._/\-\s$]/;
  /** How well one term matches one name (0 = no match). */
  function scoreTerm(name, lower, term) {
    if (lower === term) return 1000;
    let at = lower.indexOf(term);
    if (at === 0) return 600 - Math.min(lower.length, 200);
    if (at > 0) {
      // better when it starts a part of the name: after . _ / - or where lower case turns upper
      let part = false;
      while (at > 0) {
        const prev = name[at - 1], cur = name[at];
        if (BOUNDARY.test(prev) || (/[a-z0-9]/.test(prev) && /[A-Z]/.test(cur))) { part = true; break; }
        at = lower.indexOf(term, at + 1);
      }
      return (part ? 400 : 200) - Math.min(lower.length, 150) / 2;
    }
    // letters in order, for abbreviations ("oppsvc" finds OpportunityService)
    if (term.length < 3) return 0;
    let j = 0;
    for (let k = 0; k < lower.length && j < term.length; k++) if (lower[k] === term[j]) j++;
    return j === term.length ? 40 - Math.min(lower.length, 39) : 0;
  }

  /**
   * opts: { types, scope (Set of type indexes, or null for every type), facet (type index or null),
   *         days (0 = any time), hideManaged, limit, now }
   * Returns { total, facets: [[typeIndex, count]...], rows, all, browse, empty }.
   */
  function run(items, query, opts) {
    const o = Object.assign({ types: [], scope: null, facet: null, days: 0, hideManaged: false, limit: 300, now: Date.now() }, opts || {});
    const scope = o.scope && o.scope.size ? o.scope : null;
    const p = parse(query);
    const typeOk = typesMatching(p.type, o.types);
    const since = o.days ? o.now - o.days * 86400000 : 0;
    const counts = new Map();
    const hits = [];
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (o.hideManaged && it[NS]) continue;
      if (since && !(it[AT] >= since)) continue;
      if (scope && !scope.has(it[T])) continue;
      if (typeOk && !typeOk.has(it[T])) continue;
      if (p.by.length) { const by = (it[BY] || '').toLowerCase(); if (!p.by.every(b => by.includes(b))) continue; }
      let score = 0;
      if (p.terms.length) {
        const name = it[N], lower = name.toLowerCase();
        let ok = true;
        for (const term of p.terms) { const s = scoreTerm(name, lower, term); if (!s) { ok = false; break; } score += s; }
        if (!ok) continue;
      }
      counts.set(it[T], (counts.get(it[T]) || 0) + 1);
      if (o.facet !== null && o.facet !== undefined && it[T] !== o.facet) continue;
      hits.push({ item: it, score });
    }
    // no words, or only an object prefix like "Opportunity.": A to Z; otherwise best first, then the most recently changed
    const browse = !p.terms.length || p.terms.every(t => t.length > 1 && t.endsWith('.'));
    if (browse) hits.sort((a, b) => a.item[N].localeCompare(b.item[N]) || a.item[T] - b.item[T]);
    else hits.sort((a, b) => b.score - a.score || (b.item[AT] || 0) - (a.item[AT] || 0) || a.item[N].localeCompare(b.item[N]));
    const lab = i => (o.types[i] ? o.types[i].label : '');
    const facets = [...counts.entries()].sort((a, b) => b[1] - a[1] || lab(a[0]).localeCompare(lab(b[0])));
    return { total: hits.length, facets, rows: o.limit ? hits.slice(0, o.limit) : hits, all: hits, browse, empty: !p.terms.length && !p.type.length && !p.by.length && !scope };
  }

  /** What changed in the last `days`, newest first. */
  function recent(items, days, hideManaged, limit, now) {
    const since = (now || Date.now()) - days * 86400000;
    return items.filter(it => it[AT] >= since && !(hideManaged && it[NS])).sort((a, b) => b[AT] - a[AT]).slice(0, limit || 50);
  }

  /** The [start, end) spans of the query's words inside a name, for highlighting. */
  function spans(name, query) {
    const lower = name.toLowerCase(), found = [];
    for (const term of parse(query).terms) {
      const at = lower.indexOf(term);
      if (at >= 0) found.push([at, at + term.length]);
    }
    found.sort((a, b) => a[0] - b[0]);
    const merged = [];
    for (const s of found) { const last = merged[merged.length - 1]; if (last && s[0] <= last[1]) last[1] = Math.max(last[1], s[1]); else merged.push(s.slice()); }
    return merged;
  }

  // short names people type for a type
  const ALIAS = { lwc: 'LightningComponentBundle', aura: 'AuraDefinitionBundle', vf: 'ApexPage', psg: 'PermissionSetGroup', ps: 'PermissionSet',
    cmdt: 'CustomMetadata', mdt: 'CustomMetadata', vr: 'ValidationRule', rt: 'RecordType', cls: 'ApexClass', trg: 'ApexTrigger', fp: 'FlexiPage' };

  /**
   * The types a typed word names: "perm" -> Permission set, Permission set group, Custom permission.
   * counts: Map typeIndex -> components; only types with components; most components first.
   */
  function typesNamed(word, types, counts, max) {
    const w = String(word || '').toLowerCase();
    if (!w || w.includes(':')) return [];
    const out = [];
    types.forEach((t, i) => {
      if (!counts.get(i)) return;
      const words = t.label.toLowerCase().split(/[\s-]+/);
      if (ALIAS[w] === t.name || (w.length >= 3 && words.some(x => x.startsWith(w)))) out.push(i);
    });
    out.sort((a, b) => counts.get(b) - counts.get(a) || types[a].label.localeCompare(types[b].label));
    return out.slice(0, max || 3);
  }

  return { parse, run, recent, spans, typesNamed };
});
