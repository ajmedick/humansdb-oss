# v0.1.0 release checklist

- [x] Create separate private repository with clean history and AGPL-3.0 license
- [x] Add empty environment template, ignore local configuration, and implement standalone config validation
- [x] Document contribution and security expectations
- [ ] Import current source snapshot after removing personal CVs, admin identities, production URLs, and database configuration
- [ ] Integrate environment settings with frontend build and API runtime; test no production fallback
- [ ] Make owner setup, email configuration and monitoring opt-in
- [ ] Test config validation and clean build
- [ ] Validate fresh Supabase migration and all privacy/auth/share/MCP behavior with synthetic accounts
- [ ] Audit secrets, dependencies, licenses, and legal templates
- [ ] Complete setup documentation and review deployment preview
- [ ] Obtain explicit approval before making the repo public

No production repo, live service, or database should be modified during community-edition staging.
