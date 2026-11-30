/*
 * The README in the repository uses relative links, which GitHub shows even in a private repository.
 * The extension's page in VS Code can only follow full addresses, so the copy packed into the .vsix
 * points images at the repository's raw files and other files at their GitHub pages, as vsce does.
 */
function webUrl(pkg) {
  const repo = pkg.repository && (pkg.repository.url || pkg.repository);
  if (!repo) throw new Error('package.json needs a repository URL to package the README');
  return String(repo).replace(/^git\+/, '').replace(/\.git$/, '').replace(/\/$/, '');
}

/** Relative links to full GitHub addresses; full addresses and #anchors stay as they are. */
function absoluteReadme(markdown, pkg) {
  const base = webUrl(pkg);
  // every link target, including a link around an image ([![badge](...)](LICENSE)):
  // image files go to the raw file, anything else to its page on GitHub
  return markdown.replace(/\]\(([^)\s]+)\)/g, (all, href) => {
    if (/^(https?:|mailto:|#)/i.test(href)) return all;
    const p = href.replace(/^\.\//, '');
    return '](' + base + (/\.(png|jpe?g|gif|svg|webp)$/i.test(p) ? '/raw/HEAD/' : '/blob/HEAD/') + p + ')';
  });
}

module.exports = { absoluteReadme, webUrl };
