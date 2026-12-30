# humansDB Community Edition

*A human index for the age of AI.*

Create a CV people can read and AI agents can discover. Publish explicitly, keep draft edits separate, and choose what information to share. This standalone edition uses your own database and deployment. No live humansDB accounts, profile data or service configuration is included.

**Status:** public, v0.1.0 early development. Not yet ready for production use.

## Find people by the work they do

A person whose headline says “Builder” can still show up in a developer search. The directory gives people a way to browse public CVs, and the Model Context Protocol (MCP) server lets AI assistants search profiles and explain why someone matched.

- **Public directory** (`/humans`) — Combine keywords, field of work, location, time zone and programming languages. Copy the URL to share a filtered search.
- **World map** (`/world`) — Select a pin to see the public profiles behind it, or choose Sales, Marketing or Engineering to browse that field.
- **Mobile CVs** — On narrow screens, the contact button sits below the profile details, aligned with the name. Desktop CVs keep the button on the right.
- **AI search** (`/mcp`) — Search by role, skills, work preferences and geography. Open `/MCP` on your installation for connection instructions.

## Try a search

On your own installation, open the directory and choose **Nevada, United States**, enter **PST** and add **JavaScript, Python**. The search includes mapped cities such as Las Vegas and Reno. Both languages must match. You can run the same filters through the public API.

```text
GET /api/search?place=region-US-NV&within=1&timezone=PST&languages=JavaScript,Python
```

For an AI assistant, call `search_humans` with the following arguments to add a developer role requirement.

```json
{
  "role": "developer",
  "location": "Nevada",
  "country": "US",
  "timezone": "PST",
  "languages": ["JavaScript", "Python"]
}
```

### How matches work

| Filter | Behavior |
| --- | --- |
| Location | Directory region and country selections include mapped cities within them. A map pin selects only profiles assigned to that pin. In MCP, use `location` for a place name and `country` for a two-letter country code. |
| Time zone | Use an IANA name such as `America/Los_Angeles`, an English regional name, a common abbreviation or an offset such as `UTC+05:45`. Regional aliases work across seasons. Offsets use the time of the search. Use an exact zone when abbreviations such as CST or IST are ambiguous. |
| Languages | Each language can match a declared skill or code in a linked public GitHub repository. Private CVs shared with approved teams use declared skills only for language matching. |
| MCP role | Specific titles match current or past titles. Broad searches for `developer`, `marketing` and `sales` also check related skills and descriptions of past work. Developer searches can also match languages in recently updated public repositories. |

For example, a marketing search can match SEO skills, and a sales search can match experience closing deals. The `role_match` field explains which evidence matched. A repository language is a clue about a project. It does not verify who wrote the code or how proficient they are.

MCP results are alphabetical. Pass `next_after` back as `after` until the cursor is null, even if a filtered page is empty. Check for warnings when GitHub data is unavailable. Use `get_cv` to read a match, `get_opportunities` to check work preferences and `get_github_evidence` to inspect a public profile’s linked work. See [the discovery guide](discovery.md) for more examples.

## Build with AI. Contribute to open source.

AI coding agents make it easier for anyone to help build the next generation of open-source software. Whether you are an experienced engineer or just starting out, you are welcome to contribute using Codex, Claude Code, Cursor, or whichever coding agent you prefer.

Start here:

1. Fork this repository, clone your fork, and work in a feature branch.
2. Ask your coding agent to read [AGENTS.md](AGENTS.md) before writing code. It covers the architecture, development workflow, privacy rules, security boundaries and test commands.
3. Pick a bug, improve the documentation, or build a feature. Use your own isolated development environment and fictional test profiles.
4. Review your agent's changes, run the applicable tests, and open a focused pull request describing what changed and how you verified it.

Read [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md) for additional guidance. AI-assisted contributions are welcome; contributors remain responsible for the code they submit.

Build for humans. Build in the open.

## Setup

Requirements: Node.js 22+, npm, your own Supabase project and a Vercel-compatible serverless deployment. Use a newly created development project, never an existing production database. Set all environment values in both the build and server runtime.

1. Copy `.env.example` to `.env` (gitignored). Fill in `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SITE_ORIGIN` and `SUPPORT_EMAIL` with your own values. Only publishable keys are permitted, never secret or service-role keys. There is no fallback.
2. In your own Supabase development project, enable the required extensions (pg_cron, http in extensions, pgcrypto in extensions and Supabase Vault). Review and apply the SQL files under `supabase/migrations` in filename order, each in a transaction. Do not apply these to an existing installation. Full fresh-instance validation is pending.
3. Set the Supabase Auth site URL and allowed redirect URL to your own site origin and `/auth.html`. Configure your own email delivery. Optional sign-in templates are in `supabase/templates/`.
4. Install and build:

   ```sh
   npm ci --ignore-scripts
   npm run build:local
   ```

5. Deploy with the included Vercel configuration, using the environment values from step 1 (not a committed .env file). Only serve generated `dist/` and serverless `api/` routes; never serve the source root as static files. Static UI preview can serve dist/ on loopback; dynamic APIs require a compatible serverless development environment.

The build exits with an error if configuration is missing or invalid. The browser receives only the explicit publishable key, never an elevated key. Server API calls use the same environment settings.

## Owner setup and optional email/monitoring

No administrator is bootstrapped automatically. Once your operator has a verified account, use the database SQL editor as database owner to add the verified account UUID to `cv_private.admins`. Check the account identity before inserting it. Never grant this role through an anonymous client.

Outbound email and monitoring are **off by default**. No automatic cron schedules are created by migrations. Configure them only after reviewing deployment settings and privacy obligations:

- Insert a single `cv_mail.settings` row with `site_origin`, `sender_email`, optional `notification_email`, and explicit `mail_enabled` / `monitoring_enabled` values. These must be your own HTTPS site and verified sender address. Keep the table inaccessible to clients.
- If using Resend, set your own API credential in Supabase Vault under the name `humansdb_publish_resend` (not in the repository). The functions do not send mail without explicit configuration.
- Schedule `cv_mail.deliver()`, `cv_mail.deliver_deletions()`, `cv_mail.deliver_signups()` and/or `cv_private.check_services()` using pg_cron only for features you enable. Use the database owner to schedule the jobs. Review retention and delivery policies before enabling them; do not enable mail without scheduling its cleanup jobs.

## Privacy and API behavior

Private publishing exposes a limited header (name, role, photo, location, time zone and update date) to anyone with access to the header API; private mode is not complete anonymity. Full public snapshots are visible and may be cached by third parties. Approved hiring teams can read private CVs only after explicit sharing consent. Never use real profiles for tests.

Public search: `GET /api/search`. Public CVs have HTML, Markdown and JSON endpoints. The stateless read-only MCP endpoint is `/mcp` (Streamable HTTP); private team access requires an approved credential. See `llms.txt` and `/MCP` for details. Docs rendered by the build use your configured origin.

Review and adapt the privacy and terms templates for your own service before making it accessible. Do not assume these templates satisfy local legal obligations.

## GitHub proof of work

The read-only MCP tool `get_github_evidence` takes a public CV handle. Call it on relevant results rather than fetching external data for every search match. Anonymous public `get_cv` reads also include evidence when a usable GitHub link is present; team CV reads never trigger external lookups. It reads only the GitHub profile or repository URL explicitly published on that CV; no private or unpublished CV, contact information, credentials or other CV fields are sent to GitHub. Linked repositories return project metadata only. Linked individual accounts return available public repository counts, up to ten non-fork repositories sampled from the twenty most recently pushed owned repositories, their primary language labels, and indexed public default-branch authored commit and merged PR counts over the last 365 days (UTC date). Source URLs and retrieval time are included. GitHub API limits or incomplete results can leave counts null; partial and unavailable results are labelled. Ownership and authorship are not verified, and these metrics are not a skill assessment or ranking. The short-lived bounded cache holds only public GitHub metadata.

Run `node --import ./tests/setup.mjs tests/github-evidence.mjs` for the mocked in-memory MCP integration tests.

## Location privacy

The CV editor offers optional city and region suggestions using a static catalog derived from [GeoNames](https://www.geonames.org/) via all-the-cities ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Filtering happens locally; there are no external geocoding requests and selecting a suggestion is never required. The world map uses approximate city, named region (currently Canada, US, Australia, UK and France) or country markers. An unrecognized location falls back to the selected country; profiles with no country are not mapped. Broad markers never infer an individual city. Clicking a marker filters the public directory to the profiles assigned to that marker.

## Development and tests

```sh
npm test
node tests/time-zone.mjs
```

Tests use fake configuration and mocked network requests. The MCP test binds a local loopback port. For database tests, install separate test dependencies and run the isolated database suites:

```sh
npm ci --prefix supabase/tests --ignore-scripts
node supabase/tests/private.mjs
node supabase/tests/publish.mjs
```

Additional SQL tests under `supabase/tests` require an isolated Supabase development database with migrations applied. Never run them on production. Test the full schema, account deletion, admin authorization, privacy transitions, team sharing/revocation, and outgoing mail disabled by default before release.

## License

GNU Affero General Public License v3.0 (AGPL-3.0-only). See LICENSE. The license applies to project source, not user profile data or credentials.
