# v0.2.0 release checklist

- [x] Separate private repository with clean history and AGPL-3.0 license.
- [x] Import sanitized source snapshot; exclude real example profile, personal identifiers, production URLs, private data, and built artifacts.
- [x] Require instance-owned configuration, with no production fallback; reject elevated API keys.
- [x] Generalize owner, notification and monitoring configuration; disable automatic cron schedules.
- [x] Add initial setup instructions, contribution and security policies.
- [x] Build with synthetic configuration; verify missing configuration fails.
- [x] Run offline application tests and worldwide time zone checks using synthetic data.
- [x] Run the MCP loopback transport integration test.
- [ ] Apply all migrations to a fresh isolated Supabase project and run database tests.
- [ ] Exercise sign-in, publication, privacy transitions, deletion, team access and revoke flows with test accounts.
- [ ] Dependency advisories/license review, comprehensive secrets scan and independent security review.
- [ ] Validate deployed preview and adapt legal templates.
- [x] Confirm the repository is public and the release targets Community Edition only.

No production repository, live service or database should be modified during community-edition staging.
