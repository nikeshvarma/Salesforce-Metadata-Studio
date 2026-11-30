/* Builds the .vsix from this folder: node tools/pack.js [outDir] (default: dist). Needs the zip command. */
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const root = path.join(__dirname, '..');
const out = path.resolve(process.argv[2] || path.join(root, 'dist'));
fs.mkdirSync(out, { recursive: true });
const p = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const ship = ['package.json', 'extension.js', 'README.md', 'CHANGELOG.md', 'ThirdPartyNotices.txt', 'src', 'media/page.css', 'media/page.js', 'images/metadata-studio.png', 'images/metadata-studio-activity.svg', 'images/metadata-studio-tab-light.svg', 'images/metadata-studio-tab-dark.svg'];
const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-pack-'));
const ext = path.join(stage, 'extension');
for (const f of ship) {
  const from = path.join(root, f), to = path.join(ext, f);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  if (fs.statSync(from).isDirectory()) fs.cpSync(from, to, { recursive: true, filter: s => !s.endsWith('.new') });
  else fs.copyFileSync(from, to);
}
// LICENSE and NOTICE have no extension, which a .vsix's content types can't express; they ship as .txt
// the README's relative links become full GitHub addresses, so its images show on the extension's page in VS Code
fs.writeFileSync(path.join(ext, 'README.md'), require('./readme-links').absoluteReadme(fs.readFileSync(path.join(root, 'README.md'), 'utf8'), p));
fs.copyFileSync(path.join(root, 'LICENSE'), path.join(ext, 'LICENSE.txt'));
fs.copyFileSync(path.join(root, 'NOTICE'), path.join(ext, 'NOTICE.txt'));
// the repository links the Marketplace shows (Source, Issues, Learn), from package.json
const links = p => {
  const repo = p.repository && (p.repository.url || p.repository);
  if (!repo) return '';
  const web = String(repo).replace(/^git\+/, '').replace(/\.git$/, '');
  const prop = (id, v) => '\n      <Property Id="Microsoft.VisualStudio.Services.Links.' + id + '" Value="' + esc(v) + '" />';
  return prop('Source', web) + prop('Getstarted', web) + prop('GitHub', web) +
    (p.bugs && p.bugs.url ? prop('Support', p.bugs.url) : '') + (p.homepage ? prop('Learn', p.homepage) : '');
};
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
fs.writeFileSync(path.join(stage, 'extension.vsixmanifest'), `<?xml version="1.0" encoding="utf-8"?>
<PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011" xmlns:d="http://schemas.microsoft.com/developer/vsx-schema-design/2011">
  <Metadata>
    <Identity Language="en-US" Id="${esc(p.name)}" Version="${esc(p.version)}" Publisher="${esc(p.publisher)}" />
    <DisplayName>${esc(p.displayName)}</DisplayName>
    <Description xml:space="preserve">${esc(p.description)}</Description>
    <Tags>${esc(p.keywords.join(','))}</Tags>
    <Categories>${esc(p.categories.join(','))}</Categories>
    <GalleryFlags>Public</GalleryFlags>
    <Properties>
      <Property Id="Microsoft.VisualStudio.Code.Engine" Value="${esc(p.engines.vscode)}" />
      <Property Id="Microsoft.VisualStudio.Code.ExtensionDependencies" Value="" />
      <Property Id="Microsoft.VisualStudio.Code.ExtensionPack" Value="" />
      <Property Id="Microsoft.VisualStudio.Code.ExtensionKind" Value="workspace" />
      <Property Id="Microsoft.VisualStudio.Code.LocalizedLanguages" Value="" />
      <Property Id="Microsoft.VisualStudio.Services.GitHubFlavoredMarkdown" Value="true" />
      <Property Id="Microsoft.VisualStudio.Services.Content.Pricing" Value="Free"/>
      <Property Id="Microsoft.VisualStudio.Services.Branding.Color" Value="${esc(p.galleryBanner.color)}" />
      <Property Id="Microsoft.VisualStudio.Services.Branding.Theme" Value="${esc(p.galleryBanner.theme)}" />${links(p)}
    </Properties>
    <License>extension/LICENSE.txt</License>
    <Icon>extension/${esc(p.icon)}</Icon>
  </Metadata>
  <Installation><InstallationTarget Id="Microsoft.VisualStudio.Code"/></Installation>
  <Dependencies/>
  <Assets>
    <Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" Addressable="true" />
    <Asset Type="Microsoft.VisualStudio.Services.Content.Details" Path="extension/README.md" Addressable="true" />
    <Asset Type="Microsoft.VisualStudio.Services.Content.Changelog" Path="extension/CHANGELOG.md" Addressable="true" />
    <Asset Type="Microsoft.VisualStudio.Services.Content.License" Path="extension/LICENSE.txt" Addressable="true" />
    <Asset Type="Microsoft.VisualStudio.Services.Icons.Default" Path="extension/${esc(p.icon)}" Addressable="true" />
  </Assets>
</PackageManifest>
`);
const types = { '.js': 'application/javascript', '.json': 'application/json', '.md': 'text/markdown', '.png': 'image/png', '.svg': 'image/svg+xml', '.css': 'text/css', '.txt': 'text/plain', '.vsixmanifest': 'text/xml' };
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const exts = [...new Set(walk(ext).map(f => path.extname(f).toLowerCase()).concat(['.vsixmanifest']))].sort();
const unknown = exts.filter(e => !types[e]);
if (unknown.length) throw new Error('no content type for ' + unknown.join(', '));
fs.writeFileSync(path.join(stage, '[Content_Types].xml'), '<?xml version="1.0" encoding="utf-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
  exts.map(e => '<Default Extension="' + e + '" ContentType="' + types[e] + '" />').join('') + '</Types>\n');
const count = walk(ext).length;
const vsix = path.join(out, p.name + '-' + p.version + '.vsix');
fs.rmSync(vsix, { force: true });
cp.execFileSync('zip', ['-qrX', vsix, '[Content_Types].xml', 'extension.vsixmanifest', 'extension'], { cwd: stage });
fs.rmSync(stage, { recursive: true, force: true });
console.log(vsix + ' (' + count + ' files)');
