// Fake endpoints only. Never inherit production configuration in tests.
process.env.SUPABASE_URL='https://test-project.supabase.co'
process.env.SUPABASE_PUBLISHABLE_KEY='sb_publishable_test_fixture_only'
process.env.SITE_ORIGIN='https://instance.example'
process.env.SUPPORT_EMAIL='support@example.invalid'
