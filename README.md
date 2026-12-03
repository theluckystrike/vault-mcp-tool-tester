# Vault MCP Tool Tester

Vault MCP Tool Tester turns Obsidian Bases `.base` files and plain Markdown check-ins into an async daily standup and blocker board. Distributed teams log Yesterday, Today, and Blockers inside their shared vault without paying for chat bots or sitting through 30-minute status calls.

<img src="docs/vault-mcp-tool-tester.gif" alt="Vault MCP Tool Tester walkthrough">

Synchronous standup meetings break deep focus across time zones, and chat-channel check-ins vanish into scrollback by afternoon. Vault MCP Tool Tester keeps every update searchable inside plain Markdown notes while rolling active blockers and member check-in streaks into one crisp dashboard.

## Features

### Async standup board and active blocker badges

<img src="docs/standup-blocker-board.png" alt="Async standup board with blocker severity badges">

Open the standup board from the ribbon icon or command palette, or embed a live `vault-mcp-tool-tester` code block in your sprint homepage. The parser reads `.base` YAML snippets containing `file.inFolder`, `file.hasTag`, `team ==`, and `member ==` filters so engineering, design, and product squads can each view their own feed.

Every standup note splits cleanly into `## Yesterday`, `## Today`, and `## Blockers` bullets, with automatic fallback to matching YAML frontmatter fields if a teammate prefers compact properties. Non-blocking entries such as `None`, `N/A`, or `No blockers` are ignored automatically. Real blockers surface with Blocked or Critical blocker badges sorted above clear updates so leads spot stalled work immediately.

### Daily check-in templates and weekend-aware streak metrics

<img src="docs/standup-streak-metrics.png" alt="Member streak metrics and one-click standup templates">

Consistency makes async standups work. Run `Create today standup note from template` from the command palette or toolbar to generate a dated Markdown note prefilled with YAML frontmatter (`type: standup`, `member`, `team`, `date`, `blocker_severity`) plus clean `## Yesterday`, `## Today`, and `## Blockers` headings.

Vault MCP Tool Tester tracks both current and longest check-in streaks per teammate. Unlike naive daily counters that break every Monday morning, the streak engine accounts for standard weekend gaps between Friday and Monday. You see each member's active streak, personal best, active blocker count, and team-wide average streak right inside the board.

### Pro weekly digest Markdown and blocker CSV export

<img src="docs/standup-pro-digest.png" alt="Pro weekly digest Markdown and blocker CSV export">

The free MIT core handles up to 5 team members and 30 standup entries, covering async boards, blocker badges, daily templates, streak metrics, embedded `.base` views, and clipboard Markdown summaries with no account required. NoteMods Pro raises the limit to 150 team members and 2,000 entries for larger engineering organizations and multi-quarter archives.

Pro also writes two weekly reporting artifacts straight into your vault. The weekly team digest Markdown briefing compiles open blockers by severity, prints a member streak leaderboard, and lists recent daily focus bullets ready to paste into stakeholder updates. Alongside it, an RFC-4180 standup and blocker CSV exports every check-in row for sprint retrospectives and spreadsheet trend tracking.

## Install

Install from Obsidian Community Plugins once listed, or install immediately with BRAT.

1. Install the BRAT community plugin in Obsidian if it isn't installed yet.
2. Open BRAT settings and click Add Beta plugin.
3. Enter `theluckystrike/vault-mcp-tool-tester` and confirm.
4. Turn on Vault MCP Tool Tester inside Obsidian Settings under Community plugins.

To install manually, download `main.js`, `manifest.json`, and `styles.css` from the latest GitHub release and copy them into `<vault>/.obsidian/plugins/vault-mcp-tool-tester/`. Reload Obsidian and enable the plugin.

## Usage

Run `Create today standup note from template` from the command palette, or create a standup note manually using this structure.

```markdown
---
type: standup
member: Elena
team: Platform
date: 2026-12-03
blocker_severity: high
---

## Yesterday

- Merged cache invalidation patch

## Today

- Benchmark worker pool throughput

## Blockers

- Waiting on staging Redis credentials
```

Run `Open team standup board` to review active blockers and member streaks, copy a Markdown summary to your clipboard, preview the Pro blocker CSV, or export the weekly digest into your vault.

To pin a squad dashboard inside your sprint hub note, add a `vault-mcp-tool-tester` code block with a `.base` YAML snippet.

```vault-mcp-tool-tester
views:
  - name: "Platform Async Standup"
    filters:
      and:
        - file.inFolder("Standups/Platform")
        - file.hasTag("standup")
        - team == "Platform"
```

## Settings

Open Settings and select Vault MCP Tool Tester to configure defaults for your team.

- Scope folder specifies an optional vault directory such as `Standups` used for scanning and new daily notes.
- Scope tag filters standup notes by a single tag (without the leading hash) such as `standup`.
- Default team sets the team name prefilled in generated standup templates (default `Core`).
- Default member sets your name prefilled when creating a new daily standup note.
- Export folder chooses where Pro writes weekly digest Markdown reports and blocker CSV files (default `Standup-Digests`).

## FAQ

### Does Vault MCP Tool Tester require a cloud server or Slack bot

No. Every check-in lives as a plain Markdown note inside your vault. Teams sync notes however they prefer (Obsidian Sync, Git, or shared folders) and the plugin aggregates everything locally with zero third-party bots.

### How does the streak counter handle weekends

A Friday check-in followed by a Monday check-in keeps your consecutive streak alive. Streaks only reset when more than three calendar days pass without a logged standup entry.

### What counts as an active blocker

Any bullet under `## Blockers` (or in the `blockers` frontmatter property) counts as an active blocker unless it matches common clear phrases such as `None`, `N/A`, `No blockers`, or `Nothing`. Setting `blocker_severity` to `high` or `critical` elevates the badge to Critical blocker.

## NoteMods Pro

The free MIT core handles async standup boards, Yesterday/Today/Blocker templates, blocker badges, streak metrics, embedded `.base` views, and clipboard Markdown summaries for up to 5 members and 30 entries with no account required. NoteMods Pro raises the limit to 150 members and 2,000 entries and writes weekly team digest Markdown reports and RFC-4180 blocker CSV files into your vault.

NoteMods Pro costs $29 once (Tier 2, next $49, final $79) or $9 a month, and one sponsorship activates Pro across every NoteMods plugin.

- [Sponsor $29 once on GitHub Sponsors](https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690565) for lifetime Tier 2 Pro access.
- [Sponsor $9 a month on GitHub Sponsors](https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690564) for monthly Pro access.

## Payment, account and network

The core features are free. Pro features need a GitHub Sponsors sponsorship of theluckystrike: $9 a month or more, or $29 once. A total payment of $29 meets the payment requirement for Pro without further payment. Sign-in and the checks below still apply. Your notes stay readable and editable with or without Pro.

[One payment turns on Pro in every NoteMods plugin](https://notemods.com/pro/).

GitHub handles the payment. Sponsor at https://notemods.com/pro/go?p=vault-mcp-tool-tester&s=readme. You need no account for the free features. Pro needs the GitHub account that sponsors.

Until you select "Sign in with GitHub" in the settings, Vault MCP Tool Tester makes no network requests. Sign in uses the GitHub device flow. Vault MCP Tool Tester sends its public client ID and the scope `read:user` to `https://github.com/login/device/code` and shows you a code. While you enter the code at https://github.com/login/device, it asks `https://github.com/login/oauth/access_token` every few seconds to check the sign-in status. The scope permits profile reads only. GitHub needs this access to show the sponsorship tier. It grants no repository scope and no write access.

After sign in, Vault MCP Tool Tester sends one query to `https://api.github.com/graphql`. It checks if the signed-in account sponsors theluckystrike. It asks for the tier and the total payment to theluckystrike. The plugin reuses a successful check for 7 days. Failed checks can retry after 6 hours. Select Refresh to request an earlier check. It sends no note content, file names or other vault data, and it has no telemetry.

After a successful check, Pro can work offline for up to 14 days. Sign out or a negative sponsorship answer turns Pro off. The plugin stores the GitHub token through the secret storage API of Obsidian. It does not put the token in its saved settings or its local sponsorship data. The local storage of this device keeps your GitHub login, the tier and the time of the last check. Sign out clears the token. You can also revoke the access in your GitHub settings, under Applications.

## Support

Report bugs or request standup features on the [Vault MCP Tool Tester GitHub repository](https://github.com/theluckystrike/vault-mcp-tool-tester/issues). You can also browse the [NoteMods documentation](https://notemods.com/docs/vault-mcp-tool-tester/) and free browser utilities at [notemods.com/tools](https://notemods.com/tools/) and starter vault templates at [notemods.com/starter-vault](https://notemods.com/starter-vault/).
