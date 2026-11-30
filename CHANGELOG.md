# Changelog

## 1.2.5

- **The repository's new address, everywhere:** `github.com/nikeshvarma/Salesforce-Metadata-Studio`.
  - It's in the README's CI, release and licence badges, and its link to the latest release.
  - It's in `package.json`'s repository, issues and homepage links. Those also give the extension's Source, Issues and Learn links, and the screenshots' addresses inside the `.vsix`.
  - A test now checks that every GitHub link in the README goes to the repository `package.json` names.

## 1.2.4

- **CI and release workflows on current GitHub Actions.**
  - `actions/checkout` goes to v7 and `actions/setup-python` to v7. Their old versions ran on Node 20, which GitHub has removed from its runners for actions.
  - `actions/setup-node` and `actions/upload-artifact` are on v7 too.
  - The extension itself is unchanged.

## 1.2.3

- **Fixed: the README's screenshots didn't show on GitHub in a private repository.** They were linked by their full GitHub address, which GitHub fetches anonymously, so a private repository answers 404. The README now uses relative paths, which GitHub shows whether the repository is public or private. The pack script turns them into full addresses inside the `.vsix`, so they show on the extension's page in VS Code once the repository is public.
- **Dependabot is quieter.** It now opens one pull request a month for all the workflows' actions, instead of one per action per week. CONTRIBUTING explains these pull requests: they never change the extension's version, so they never release anything.

## 1.2.2

- **A README with screenshots.** It's reorganised like a professional project's: a hero image, then a section for each feature with its own screenshot, followed by installation, requirements, usage (keys and commands), settings, how it works, privacy and security, known limitations, development, contributing and the licence.
- **Screenshots from the real page, with made-up data.** `npm run screenshots` (`tools/screenshots.py`) remakes them from the page itself, using a fictional org with generic component and people names. They're linked by their full GitHub address, so they show on GitHub and on the extension's page in VS Code. They stay out of the `.vsix`.
- **New checks:** a test confirms that every screenshot the README shows exists, that every screenshot is shown, that each has alt text, and that the Contents links work. A real name left in the browser checks' sample data has been replaced.

## 1.2.1

- **The icon has transparent corners.** It had black corners outside its rounded square, which showed against any background that isn't black. They're now cut away along the square's own curve, with smooth edges.
- **Rows have one way to tick.** The + button repeated what the checkbox does, so it's gone. Click a row or its checkbox (or press Space) to tick it; hovering shows only **Retrieve**.

## 1.2.0

- **Requires VS Code 1.90 or later** (was 1.85). VS Code 1.90 is the first release that runs extensions on Node 20, and Node 18 is no longer supported.
- **CI tests on Node 20 and 22**; Node 18 is dropped.

## 1.0.10

- **Licensed under the Apache License 2.0** (was MIT). A `NOTICE` file carries the copyright and the icon credits, and ships in the `.vsix` as `NOTICE.txt`.
- **Repository details:** `package.json` now has the repository, issues and homepage links, and the Marketplace page will show Source, Issues and Learn links. The README has CI, release and licence badges, and links that work on GitHub and in VS Code.
- **CI on GitHub Actions:** on every push and pull request, CI runs the tests on Node 18, 20 and 22, plus the browser checks. It then builds the `.vsix` and runs the tests again from inside it.
- **Automatic releases:** when the version in `package.json` changes on `main` and CI passes, the commit is tagged `v<version>` and a GitHub release is published with the `.vsix` and that version's CHANGELOG notes.
- **Contributor files:** `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, issue and pull request templates, Dependabot for the workflows' actions, `.gitignore`, `.gitattributes` and `.editorconfig`.
- **Dead code removed:**
  - 16 exports nothing used.
  - A class toggle with no style left behind.
  - The unused 128 px icon, which shipped in every `.vsix`.
  - A local helper named `fetch` that shadowed the global, renamed `listOrgs`.

## 1.0.9

**A new look.** Everything works as before; it's laid out and drawn afresh. Every colour comes from the VS Code theme, mixed, so the page suits light, dark, high-contrast and custom themes. In high-contrast themes, the theme's contrast borders outline what's selected.

- **Search bar:** raised and rounded, with the Metadata Studio mark, type chips inside it, and the `Ctrl+K` hint.
- **Org pill:** the org has its own pill with a live dot and the kind of org (Sandbox, Scratch org, Dev Hub), plus refresh.
- **Start screen:** your types are cards showing the org's count and how many changed this week. Click one to search inside it, use the last card for every type, and **Customize** to edit the Strip Types setting.
- **Recent searches:** pills with a history icon and ×.
- **Results:**
  - Type filters are pills.
  - Results sit in a card, with rounded rows and a soft highlight on the match.
  - People get a colour avatar with their initials and their first name; the full name is in the tooltip.
  - Group headings float over the list while you scroll.
- **Selection:** a floating bar with a count badge and a summary (for example, "2 Apex classes, 1 custom field"), **Review**, Clear, Copy and **Retrieve** with its shortcut. **Review** opens as a sheet above it, with a close button.
- **Nothing found:** a clear empty state with **Clear search**, **Search every type** (when you're searching inside types) and **Filters**. It also tells you when the filters are hiding matches, for example a managed package. While the org is being checked for something new, the ring turns.
- **Placeholder rows** while loading match the new list.
- **Fixed:** after an edit to the Strip Types setting, the start screen's types now update straight away.

## 1.0.8

- **New icons.** The extension, activity bar and editor tab icons are now the Metadata Studio magnifier.
- **Search history can be removed.** Each recent search has an × to remove it, and **Clear** next to **Recent** removes them all. Removed searches stay removed.

## 1.0.7

- **The list gets the full width.** The basket column is gone, and names get about 260 px more.
  - A bar along the bottom appears once something is ticked. It shows how many are ticked and of which types, with **Review**, **Clear**, **Copy package.xml** and **Retrieve**.
  - **Review** opens the ticked components above the bar, grouped by type, to check them or remove any. It closes on Esc or a click on the list; that click doesn't also tick or untick a row.
- **Results grouped by type.** When a search spans several types, results come in groups, best group first (A to Z by type when you're browsing without words).
  - Each group shows its best ten rows, so every group is near the top. **+N more** shows the rest of that type.
  - The group header stays at the top while you scroll its group, and has **Add all** for the whole type. The arrow folds a group.
  - Inside a group the type column isn't needed, so the name gets that room too.
- **Rows that read at a glance:**
  - Ticked rows are tinted.
  - A name too long for its column is cut in the middle so its end stays visible (`Invoice__c.Invoice_Tax…Compliance__c`). The page measures the column, and the cut follows when the window is resized. The full name is in the tooltip.
  - The time comes first, then the person.
- **Fixed: removing a single component from the basket didn't work** (since 1.0.3). The key on the × button lost a character on the way.
- **Ctrl+Enter now retrieves from anywhere on the page**, not only from the search box or the list.

## 1.0.6

- **New setting: Strip Types (`metadataStudio.stripTypes`).** These are the types the strip shows, in order. Enter API names (`ApexClass`, `CustomField`, `LightningComponentBundle`, ...) or the names the page shows, in any case. Types the org doesn't have are skipped but kept in the list.
  - Pinning in **More types** edits this setting. It edits the workspace value when the project sets one, so a team can share a strip in `.vscode/settings.json`.
  - Changes made in Settings show on an open page straight away.
  - **More types** has a **Settings** link to the setting.
  - Pins saved by 1.0.5 move into the setting once.

## 1.0.5

- **Pick a type before you type.** The type strip is on the start screen, with org-wide counts. It leads with the types you retrieve most, learned from your retrieves, then common ones. Click a type to search only in it; with no words, it lists that type A to Z.
- **More types** (at the end of the strip) lists every type in the org with counts:
  - Filter it by typing.
  - Click a name for just that type, or tick several and press **Show**.
  - Pin types to the strip, or take them off.
  - Keys: arrows to move, Enter to show, Shift+Enter to tick, Esc to close.
- **Type chips in the search line** show what you're searching in. Remove one with its × or Backspace, or all of them with Esc. A refresh in the background keeps them.
- **Typing a type's name offers it.** `perm` offers Permission set, Permission set group and Custom permission, and short names such as `lwc`, `psg`, `cmdt` and `vr` work too. Tab picks the first, and the word becomes the chip.

## 1.0.4

- **No sidebar section.** The activity bar icon now just opens the page and hands the sidebar back to the Explorer. Everything the section offered is already on the page (org, refresh) or a shortcut away (Quick retrieve, `Ctrl+Alt+R`). The **Open On Sidebar Click** setting is gone, since opening the page is all the icon does.
- **No blank page while loading.** Placeholder rows show from the moment the page opens, and also during an org's first read.
- **The page opens faster.** Your org list is remembered, so the page no longer waits for `sf org list`, which can take several seconds. The list is checked again in the background.

## 1.0.3

- **The page opens from the saved list, every time.** Refreshes run quietly in the background and replace the list in place, keeping your search, basket and scroll position. Only an org that has never been read shows a read on the page.
- **Fixed: a large org could be read again on every open.** One slow call or dropped connection used to throw away the whole read, so nothing was saved. Now a slow or dropped call is retried once, and a type that still fails keeps its saved components. An interrupted read saves what it got, and the next refresh finishes the rest.
- **A search that finds nothing checks the org again.** This catches something created a minute ago. It happens quietly, at most every 2 minutes, and the result appears when the check finishes.
- **A cleaner page:**
  - The key-hint bar, the results caption, the list's age, the basket's instructions and the project note are gone.
  - **Changed** and **Hide managed packages** live in one filter menu.
  - Row actions are icons.
  - The basket appears only when it has something in it.
  - Background activity shows only as the refresh icon turning; a thin line under the search box appears for an org's first read.
- **Fewer messages:** reads started from the page show nothing outside it, a failed background refresh goes to the log only, and Copy package.xml confirms on its button.

## 1.0.2

- **Fixed: INVALID_SESSION_ID on every org with Salesforce CLI 2.136 or later.** Since 2.136, `sf org display` hides the access token and shows `[REDACTED]` in its place. Metadata Studio was sending that text as the session. It now takes the token from `sf org auth show-access-token`, the command Salesforce introduced for this. Older CLIs, which still show the token in `org display`, keep working as before.
- The 1.0.1 note blamed an expired token. That wasn't the cause for CLI 2.136 and later, although the automatic refresh added in 1.0.1 still helps when a token really has expired.

## 1.0.1

- **Fixed: INVALID_SESSION_ID when reading an org.** The Salesforce CLI hands out its saved access token even when it has expired, and only refreshes it when a command actually calls the org. When Salesforce now rejects the login, Metadata Studio has the CLI refresh it with a tiny query, takes the new token, and carries on. This happens once, however many calls were running at the time.
- **Fixed: the page kept saying "Reading the org." after a read had failed.** It now says the org couldn't be read and offers **Try again**.
- **Clearer messages:**
  - If a login can't be refreshed, the message gives the exact `sf org login web` command to run.
  - If the org can't be reached, the message says to check the network or VPN.
- **A failed read now stops straight away** instead of finishing its remaining calls.

## 1.0.0

First release.

- **Search:** one search across every metadata type in the org, best matches first, with `type:` and `by:` filters, a type strip, a Changed filter and Hide managed. An object prefix (`Opportunity.`) lists that object's components A to Z.
- **Start screen:** before you type, the page shows what changed in the org in the last 7 days, and your recent searches.
- **Retrieve:** any row retrieves in one click, or with Enter. The basket retrieves many at once, or copies them as package.xml. After a successful retrieve the page closes and the Explorer shows the retrieved files.
- **Sidebar:** the activity bar icon opens the page with one click. The sidebar also has Quick retrieve, the org and Refresh.
- **Quick retrieve:** the same search in VS Code's own picker, without the page.
- **Reading an org:** components are read from the Metadata API with your Salesforce CLI login, folders and child types included. You can search while the read is still running. The list is saved per org and refreshed in the background once a day.
