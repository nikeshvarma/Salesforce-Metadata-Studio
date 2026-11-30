# Metadata Studio

[![CI](https://github.com/nikeshvarma/Metadata-Studio/actions/workflows/ci.yml/badge.svg)](https://github.com/nikeshvarma/Metadata-Studio/actions/workflows/ci.yml) [![Release](https://img.shields.io/github/v/release/nikeshvarma/Metadata-Studio)](https://github.com/nikeshvarma/Metadata-Studio/releases/latest) [![Licence: Apache 2.0](https://img.shields.io/badge/licence-Apache%202.0-blue)](https://github.com/nikeshvarma/Metadata-Studio/blob/HEAD/LICENSE)

**Find any component in a Salesforce org as you type, and retrieve it in one click.**

Metadata Studio is a faster alternative to the Org Browser for Visual Studio Code. You don't need to know a component's type, and there's no tree to expand: one search covers every metadata type in the org, and the results retrieve straight into your Salesforce DX project.

![Metadata Studio: a search for "invoice" across every type, grouped by type, with two components selected](https://github.com/nikeshvarma/Metadata-Studio/raw/HEAD/media/readme/search.png)

*The screenshots use a fictional org with made-up components and people.*

## Contents

- [Features](#features)
- [Installation](#installation)
- [Requirements](#requirements)
- [Usage](#usage)
- [Settings](#settings)
- [How it works](#how-it-works)
- [Privacy and security](#privacy-and-security)
- [Known limitations](#known-limitations)
- [Development](#development)
- [Contributing](#contributing)
- [Licence](#licence)

## Features

### Search every type at once

Type any part of a name, such as `invoice`, `Opportunity.` or `InvoiceService`. Every type in the org is searched together, best matches first.

- **Grouped results:** a search that spans several types shows its results in groups. Each group shows its best ten rows, with **Add all** for the whole type and **+N more** for the rest.
- **Narrowing words:** add `type:flow` or `by:alex` to narrow the search.
- **Object names:** an object followed by a dot (`Opportunity.`) lists everything on that object, A to Z.
- **Long names:** names too long for their column are cut in the middle, so their ending stays visible.

### Your types at a glance

The start screen shows the types you work with as cards: how many of each the org has, and how many changed this week. Click a card to search inside that type. **Customize** chooses the cards, and recent searches are one click away, each with an × to remove it.

![The start screen: type cards with counts, recent searches, and what changed this week](https://github.com/nikeshvarma/Metadata-Studio/raw/HEAD/media/readme/start.png)

### Search inside a type

A chosen type sits as a chip in the search bar. With no words, it lists every component of that type, A to Z. With words, it searches inside it. Remove a chip with its ×, or press Backspace in an empty search.

![Searching for "invoice" inside Apex classes, with an Apex class chip in the search bar](https://github.com/nikeshvarma/Metadata-Studio/raw/HEAD/media/readme/scope.png)

### Type a type's name

Typing a type's name offers that type under the search bar:
- `perm` offers Permission set, Permission set group and Custom permission.
- Short names work too: `lwc`, `psg`, `cmdt` and `vr`.

Press Tab to pick the first.

![Typing "perm" offers Permission set, Permission set group and Custom permission](https://github.com/nikeshvarma/Metadata-Studio/raw/HEAD/media/readme/suggest.png)

### Every type in the org

**More types** lists every type the org has, with counts. Filter it by typing, then:
- click a name to search only that type, or
- tick several and press **Show**.

The pin adds a type to the cards or removes it.

![The type picker: every type in the org, with counts, pins and ticks](https://github.com/nikeshvarma/Metadata-Studio/raw/HEAD/media/readme/types.png)

### Tick, review, retrieve

Tick components from any type by clicking a row or pressing Space. A floating bar shows how many are ticked and of which types. **Review** opens them as a sheet, grouped by type, to check or remove any. Then:
- **Retrieve** pulls them all into your project, or
- the copy button copies them as a `package.xml` for a change set, a deployment tool or your own `manifest/` folder.

![Six components ticked, with the Review sheet open above the floating action bar](https://github.com/nikeshvarma/Metadata-Studio/raw/HEAD/media/readme/review.png)

### Filters

The filter menu limits results to what changed today, or in the last 7, 30 or 90 days. **Hide managed packages** leaves out components from installed packages.

![The filter menu, with Changed and Hide managed packages](https://github.com/nikeshvarma/Metadata-Studio/raw/HEAD/media/readme/filters.png)

### When nothing matches

If a search finds nothing, Metadata Studio says so and offers what helps:
- clear the search
- search every type
- open the filters

It also tells you when the filters are hiding matches. And it quietly checks the org again in case the component was just created.

![Nothing found, with a note that the filters hide two matches from a managed package](https://github.com/nikeshvarma/Metadata-Studio/raw/HEAD/media/readme/empty.png)

### Light, dark and high contrast

Every colour comes from your VS Code theme, so the page matches light, dark, high-contrast and custom themes.

![The start screen in a light theme](https://github.com/nikeshvarma/Metadata-Studio/raw/HEAD/media/readme/start-light.png)

### Quick retrieve

`Ctrl+Alt+R` (`Cmd+Alt+R` on a Mac) opens the same search in VS Code's own picker, without the page. Type, tick one or more, and press Enter. The copy button at the top of the picker copies the ticked components as `package.xml`.

## Installation

1. Download `metadata-studio-<version>.vsix` from the [latest release](https://github.com/nikeshvarma/Metadata-Studio/releases/latest).
2. In VS Code, open the Extensions view, choose **…** › **Install from VSIX…**, and pick the file.

Or from a terminal: `code --install-extension metadata-studio-<version>.vsix`

## Requirements

- **VS Code 1.90 or later.**
- **The [Salesforce CLI](https://developer.salesforce.com/tools/salesforcecli) (`sf`), logged in to your orgs.** Metadata Studio uses the CLI's existing logins, so there's nothing extra to sign in to.
- **A Salesforce DX project** (a folder with `sfdx-project.json`) to retrieve into. Copy package.xml works without one.
- **The Modify Metadata Through Metadata API Functions permission (or Modify All Data).** Salesforce requires one of these for listing an org's metadata.

## Usage

Click the **Metadata Studio** icon in the activity bar and the page opens. The org button at the top right switches orgs, and the refresh icon reads the org again.

To retrieve one component, hover over its row and click **Retrieve**, or highlight it and press Enter. After a successful retrieve, the page closes and the Explorer shows the retrieved files. Click the activity bar icon again for the next one.

### Keyboard

| Key | What it does |
| --- | --- |
| `Ctrl+K` | Go to the search bar |
| `↓` | Move from the search bar to the list |
| `Space` | Tick or untick the highlighted component |
| `Enter` | Retrieve the highlighted component |
| `Ctrl+Enter` | Retrieve everything ticked |
| `Tab` | Pick the type offered under the search bar; otherwise the next type pill |
| `Backspace` | In an empty search, remove the last type chip |
| `Ctrl+Shift+C` | Copy what's ticked as package.xml |
| `Esc` | Clear the search; again to clear the type chips |

On a Mac, use `Cmd` instead of `Ctrl`.

### Commands

| Command | What it does |
| --- | --- |
| **Metadata Studio: Search and Retrieve** | Open the page |
| **Metadata Studio: Quick Retrieve…** | Search and retrieve in VS Code's picker (`Ctrl+Alt+R`) |
| **Metadata Studio: Choose Org** | Switch to another org the CLI knows |
| **Metadata Studio: Refresh Component List** | Read the org's components again |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `metadataStudio.stripTypes` | `[]` | The types on the start screen's cards and the type pills, in order, by API name, for example `["ApexClass", "CustomField", "Flow"]`. Empty: the types you retrieve most. Set it in the workspace settings to share it with your team |
| `metadataStudio.closeAfterRetrieve` | `true` | Close the page after a successful retrieve, and show the files in the Explorer |
| `metadataStudio.overwriteLocalChanges` | `true` | Pass `--ignore-conflicts`, so retrieves from source-tracked sandboxes and scratch orgs overwrite local changes |
| `metadataStudio.refreshAfterHours` | `24` | Read the component list again in the background when it's older than this (`0` turns this off) |
| `metadataStudio.parallelRequests` | `6` | How many Metadata API calls to make at once while reading an org |
| `metadataStudio.sfPath` | | Path to `sf`, if it isn't on your PATH |

## How it works

The first time you open an org, Metadata Studio reads its component list from the Metadata API:

- `describeMetadata` returns the org's types, including child types such as fields, validation rules, record types and list views.
- `listMetadata` lists each type, three types per call, with several calls at a time.
- Reports, dashboards, documents and email templates are listed folder by folder, including the unfiled public folders.

You can search as soon as the first types arrive. The list is saved on your machine, and the page always opens from it. It's refreshed quietly in the background when:
- it's older than **Refresh After Hours**,
- you click the refresh icon, or
- a search finds nothing, at most every 2 minutes, so something just created turns up.

A read that's interrupted saves what it got, and the next refresh finishes the rest.

Retrieving runs `sf project retrieve start --manifest` in your project, so files land exactly where the CLI would put them: in source format, in your default package directory.

## Privacy and security

- **Logins:** they come from the Salesforce CLI. The instance URL comes from `sf org display`, and the access token from `sf org auth show-access-token`. The token is kept only in memory, never written to disk or to the log.
- **What's saved:** component names, types, who last changed them and when. Nothing else from the org is stored.
- **What's sent:** the page runs under a strict Content Security Policy, with no remote scripts, styles or images. The extension sends no telemetry.

See [SECURITY.md](https://github.com/nikeshvarma/Metadata-Studio/blob/HEAD/SECURITY.md) to report a vulnerability.

## Known limitations

- **Standard value sets** aren't listed, because `listMetadata` doesn't return them.
- **Standard fields** appear only where the Metadata API lists them.
- **Large retrieves:** Salesforce limits a single retrieve to 10,000 files.
- **Org kind:** the org button says Sandbox, Scratch org or Dev Hub. The CLI doesn't tell production orgs from Developer Edition orgs, so those show no label.

## Development

Metadata Studio is plain JavaScript with no runtime dependencies.

```sh
npm test               # the extension, against stand-ins for VS Code, the sf CLI and the Metadata API
npm run test:page      # the page itself, in Chromium, in light and dark themes
npm run screenshots    # remakes the README's screenshots from the page, with made-up data
npm run package        # builds dist/metadata-studio-<version>.vsix
```

The browser checks and screenshots need Python 3 with Playwright. CI runs the tests, the browser checks and the packaging on every push and pull request. When the version in `package.json` changes on `main` and CI passes, the release is tagged and published automatically with the `.vsix` attached.

## Contributing

Issues and pull requests are welcome; see [CONTRIBUTING.md](https://github.com/nikeshvarma/Metadata-Studio/blob/HEAD/CONTRIBUTING.md). This project follows a [code of conduct](https://github.com/nikeshvarma/Metadata-Studio/blob/HEAD/CODE_OF_CONDUCT.md).

## Licence

Copyright 2026 Nikesh Varma. Licensed under the [Apache License 2.0](https://github.com/nikeshvarma/Metadata-Studio/blob/HEAD/LICENSE); see also [NOTICE](https://github.com/nikeshvarma/Metadata-Studio/blob/HEAD/NOTICE). Icons are from [Lucide](https://lucide.dev) (ISC); see [ThirdPartyNotices.txt](https://github.com/nikeshvarma/Metadata-Studio/blob/HEAD/ThirdPartyNotices.txt).

Salesforce is a trademark of Salesforce, Inc. Metadata Studio isn't affiliated with or endorsed by Salesforce.
