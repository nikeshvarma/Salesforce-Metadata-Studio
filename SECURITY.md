# Security

## Supported versions

Only the latest release receives fixes.

## Reporting a vulnerability

Please report it privately through GitHub: on the repository's **Security** tab, choose **Report a vulnerability**. Don't open a public issue. You'll get a reply within a few days, and a fix will be released as soon as it's ready.

## How Metadata Studio handles your org's data

- **Logins:** Metadata Studio uses the Salesforce CLI's existing logins and doesn't store credentials of its own. The access token is read with `sf org auth show-access-token` and kept only in memory, never written to disk or to the output log.
- **What's saved:** the component list it saves for each org, in VS Code's extension storage, holds names, types, who last changed them and when. Nothing else from the org is stored.
- **What's sent:** the page runs under a strict Content Security Policy, with no remote scripts, styles or images. The extension sends no telemetry.
