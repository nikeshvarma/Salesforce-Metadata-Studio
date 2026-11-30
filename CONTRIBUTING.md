# Contributing to Metadata Studio

Thanks for helping. Issues and pull requests are welcome.

## Before you start

- For anything larger than a small fix, open an issue first so we can agree on the approach.
- Metadata Studio has **no runtime dependencies**. It talks to Salesforce through the Salesforce CLI and the Metadata API over Node's own `https`. Please keep it that way.
- Never put real org names, usernames, client names or tokens in code, tests, screenshots or issues. Use made-up ones, as the tests do.

## Set up

You need Node 20 or later. For the browser checks you also need Python 3 with Playwright:

```sh
python -m pip install playwright==1.63.0
python -m playwright install chromium
```

## Check your change

```sh
npm test               # the extension, against stand-ins for VS Code, the sf CLI and the Metadata API
npm run test:page      # the page itself, in Chromium, in light and dark themes
npm run package        # builds dist/metadata-studio-<version>.vsix
```

All three run in CI on every pull request. A fix should come with a test that fails without it.

## Screenshots

The README's screenshots are made from the real page by `npm run screenshots`, with a fictional org and made-up components and people (see `tools/screenshots.py`). When a change alters how the page looks, remake them and commit the new images. Keep the sample data generic: no real org, company, client or person names.

## Releasing

1. Bump `version` in `package.json` (one patch version per change).
2. Add a `## <version>` section at the top of `CHANGELOG.md`. CI fails if it's missing.
3. Merge to `main`. When CI passes, the **Release** workflow tags `v<version>` and publishes a GitHub release with the `.vsix` and the CHANGELOG notes.

## Dependabot

Once a month, Dependabot opens one pull request that updates the GitHub Actions the workflows use. CI runs on it like any other pull request. Merge it when it passes; it doesn't change the extension's version, so it never triggers a release. To turn it off, delete `.github/dependabot.yml`.

## Licence

By contributing, you agree that your contributions are licensed under the [Apache License 2.0](LICENSE), as section 5 of the licence describes.
