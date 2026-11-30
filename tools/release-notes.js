/*
 * Prints the CHANGELOG section for a version: node tools/release-notes.js [version] (default: package.json's).
 * Exits with an error when the section is missing or empty, so a release can't go out undocumented.
 */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');

function notesFor(changelog, version) {
  const lines = changelog.split(/\r?\n/);
  const start = lines.findIndex(l => l.trim() === '## ' + version);
  if (start < 0) return null;
  let end = lines.findIndex((l, i) => i > start && /^## /.test(l));
  if (end < 0) end = lines.length;
  const body = lines.slice(start + 1, end).join('\n').trim();
  return body || null;
}

if (require.main === module) {
  const version = process.argv[2] || JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
  const notes = notesFor(fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8'), version);
  if (!notes) { console.error('CHANGELOG.md has no "## ' + version + '" section with notes.'); process.exit(1); }
  process.stdout.write(notes + '\n');
}

module.exports = { notesFor };
