/** The Salesforce DX project to retrieve into: the first workspace folder with sfdx-project.json. */
const fs = require('fs');
const path = require('path');

function read(root) {
  const file = path.join(root, 'sfdx-project.json');
  let json;
  try { json = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return null; }
  const dirs = Array.isArray(json.packageDirectories) ? json.packageDirectories : [];
  const def = dirs.find(d => d && d.default) || dirs[0] || {};
  return { root, packageDir: (def.path || 'force-app').replace(/[\\/]+$/, ''), sourceApiVersion: json.sourceApiVersion || '' };
}

/** folders: workspace folder paths, in order. */
function find(folders) {
  for (const f of folders || []) { const p = read(f); if (p) return p; }
  return null;
}

module.exports = { find };
