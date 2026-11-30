/** A small XML reader for Metadata API SOAP responses: elements, text and entities. */
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = s => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) =>
  e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : (ENT[e] !== undefined ? ENT[e] : m));

/** Returns the root node { name, children, text }. Namespace prefixes are dropped from element names. */
function parse(xml) {
  const root = { name: '#root', children: [], text: '' };
  const stack = [root];
  const re = /<(\/?)([A-Za-z_][\w.:-]*)([^>]*?)(\/?)>|<!\[CDATA\[([\s\S]*?)\]\]>|<\?[\s\S]*?\?>|<!--[\s\S]*?-->|([^<]+)/g;
  let m;
  while ((m = re.exec(xml))) {
    const top = stack[stack.length - 1];
    if (m[6] !== undefined) { top.text += decode(m[6]); continue; }
    if (m[5] !== undefined) { top.text += m[5]; continue; }
    if (!m[2]) continue;
    const name = m[2].includes(':') ? m[2].split(':').pop() : m[2];
    if (m[1]) { if (stack.length > 1) stack.pop(); continue; }
    const node = { name, children: [], text: '' };
    top.children.push(node);
    if (!m[4]) stack.push(node);
  }
  return root;
}

const kids = (n, name) => (n ? n.children.filter(c => c.name === name) : []);
const kid = (n, name) => (n ? n.children.find(c => c.name === name) : undefined);
/** The first descendant with this name, depth first. */
function find(n, name) {
  if (!n) return undefined;
  for (const c of n.children) { if (c.name === name) return c; const f = find(c, name); if (f) return f; }
  return undefined;
}
const text = (n, name) => { const c = kid(n, name); return c ? c.text.trim() : ''; };

module.exports = { parse, kids, find, text };
