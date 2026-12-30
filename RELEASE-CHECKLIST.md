# v0.1.0 release checklist

- [x] Separate private repository with clean history and AGPL-3.0 license.
- [x] Import sanitized source snapshot; exclude real example profile, personal identifiers, production URLs, private data, and built artifacts.
- [x] Require instance-owned configuration, with no production fallback; reject elevated API keys.
- [x] Generalize owner, notification and monitoring configuration; disable automatic cron schedules.
- [x] Add initial setup instructions, contribution and security policies.
- [x] Build with synthetic configuration; verify missing configuration fails.
- [x] Run five offline application test suites using synthetic data.
- [ ] Run MCP loopback transport integration test (local sandbox blocks listening).
- [ ] Apply all migrations to a fresh isolated Supabase project and run database tests.
- [ ] Exercise sign-in, publication, privacy transitions, deletion, team access and revoke flows with test accounts.
- [ ] Dependency advisories/license review, comprehensive secrets scan and independent security review.
- [ ] Validate deployed preview and adapt legal templates.
- [ ] Obtain explicit approval before making the repo public.

No production repository, live service or database should be modified during community-edition staging.
