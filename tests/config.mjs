import assert from 'node:assert/strict'
import {loadConfig,browserConfig} from '../lib/config.mjs'
const fake={SUPABASE_URL:'https://test-project.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fake_example_only',SITE_ORIGIN:'https://instance.example',SUPPORT_EMAIL:'support@example.invalid'}
assert.throws(()=>loadConfig({}),/SUPABASE_URL/)
assert.throws(()=>loadConfig({...fake,SUPABASE_PUBLISHABLE_KEY:'sb_secret_fake_example_only'}),/never a secret/)
assert.throws(()=>loadConfig({...fake,SITE_ORIGIN:'https://instance.example/path'}),/origin/)
assert.throws(()=>loadConfig({...fake,SUPABASE_URL:'http://remote.example'}),/HTTPS/)
assert.throws(()=>loadConfig({...fake,SUPPORT_EMAIL:''}),/SUPPORT_EMAIL/)
assert.equal(loadConfig(fake).url,fake.SUPABASE_URL)
assert(!browserConfig(loadConfig(fake)).includes(fake.SUPPORT_EMAIL))
console.log('Configuration isolation checks passed')
