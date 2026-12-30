import {PGlite} from '@electric-sql/pglite'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const db=new PGlite()
const exec=s=>db.exec(s)
const a='00000000-0000-4000-8000-000000000001',b=a.slice(0,-1)+'2'
await exec(`create role anon; create role authenticated; create schema auth; grant usage on schema auth to authenticated;
create table auth.users(id uuid primary key); insert into auth.users values ('${a}'), ('${b}');
create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;`)
await exec(readFileSync(new URL('../migrations/202612290001_private_cv.sql',import.meta.url),'utf8'))
await exec(`set role authenticated; set test.uid='${a}'; insert into cv_drafts(document) values ('{}'); insert into cv_handles(handle) values ('test-one');`)
for(const h of ['settings','Alex','bad/name'])await assert.rejects(exec(`update cv_handles set handle='${h}'`),{code:'23514'})
for(const [k,n] of Object.entries({jobs:4,projects:3,education:4}))await assert.rejects(exec(`update cv_drafts set document='${JSON.stringify({[k]:Array(n).fill({})})}'`),{code:'23514'})
await exec("update cv_drafts set document='{\"bio\":\"one\"}'")
assert.equal(Number((await db.query('select revision from cv_drafts')).rows[0].revision),2)
await exec(`set test.uid='${b}'; update cv_drafts set document='{}'; delete from cv_handles;`)
for(const t of ['cv_drafts','cv_handles'])assert.equal((await db.query('select * from '+t)).rows.length,0)
await assert.rejects(exec("insert into cv_handles(handle) values ('test-one')"),{code:'23505'})
await exec("set role anon")
await assert.rejects(exec('select * from cv_drafts'),{code:'42501'})
await exec('reset role')
assert.equal((await db.query('select document from cv_drafts')).rows[0].document.bio,'one')
await exec(`delete from auth.users where id='${a}'`)
for(const t of ['cv_drafts','cv_handles'])assert.equal((await db.query('select * from '+t)).rows.length,0)
await db.close()
console.log('PASS')
