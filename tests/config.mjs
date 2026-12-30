import assert from 'node:assert/strict'
import {loadConfig,browserConfig,config} from '../lib/config.mjs'
assert.throws(()=>loadConfig({}),/SUPABASE_URL/)
const good={SUPABASE_URL:'https://self-hosted.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fake_example_only',SITE_ORIGIN:'https://my-cv.example',SUPPORT_EMAIL:'ops@example.invalid'}
assert.throws(()=>loadConfig({...good,SUPABASE_PUBLISHABLE_KEY:'sb_secret_unsafe_example'}),/never a secret/)
assert.throws(()=>loadConfig({...good,SITE_ORIGIN:'https://my-cv.example/path'}),/origin/)
assert.throws(()=>loadConfig({...good,SUPABASE_URL:'http://remote.example'}),/HTTPS/)
assert.throws(()=>loadConfig({...good,SUPPORT_EMAIL:''}),/SUPPORT_EMAIL/)
assert.equal(loadConfig(good).url,good.SUPABASE_URL)
assert(!browserConfig(config).includes('SUPPORT_EMAIL'))
console.log('Configuration isolation checks passed')
