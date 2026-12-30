# humansDB Community Edition

*A human index for the age of AI.*

An independently deployable CV builder and human directory for people and AI agents. The community edition is intended to include the CV editor, public discovery API, MCP server, and database schema.

**Status: private staging. This repository is not yet a runnable release.** Application source must be sanitized and verified before import. No live accounts, CV exports, credentials, or production configuration will be copied.

## Deployment isolation

Every installation must use its own Supabase project and site origin. There are no production defaults. Copy `.env.example` to an ignored local `.env` file, then fill in your own values. The configuration module rejects missing values, invalid URLs and elevated API keys.

The full installation procedure will be added as the application is imported and validated. Do not run migrations against an existing production database.

See [RELEASE-CHECKLIST.md](RELEASE-CHECKLIST.md) for the staging plan and [SECURITY.md](SECURITY.md) for security expectations.

## License

GNU Affero General Public License v3.0 (AGPL-3.0-only). See LICENSE. User data and credentials are not part of the distributed code.
