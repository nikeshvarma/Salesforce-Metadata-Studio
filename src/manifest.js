/** package.xml from a list of components. Types and members sorted, as Salesforce writes them. */
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

/** components: [{ type, fullName }]. A folder uses its contents' type (a report folder is listed under Report). */
function packageXml(components, apiVersion) {
  const byType = new Map();
  for (const c of components) {
    if (!byType.has(c.type)) byType.set(c.type, new Set());
    byType.get(c.type).add(c.fullName);
  }
  const lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<Package xmlns="http://soap.sforce.com/2006/04/metadata">'];
  for (const type of [...byType.keys()].sort()) {
    lines.push('    <types>');
    for (const m of [...byType.get(type)].sort((a, b) => a.localeCompare(b))) lines.push('        <members>' + esc(m) + '</members>');
    lines.push('        <name>' + esc(type) + '</name>');
    lines.push('    </types>');
  }
  lines.push('    <version>' + esc(apiVersion) + '</version>', '</Package>', '');
  return lines.join('\n');
}

module.exports = { packageXml };
