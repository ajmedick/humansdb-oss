import {PGlite} from '@electric-sql/pglite'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const db=new PGlite()
const exec=s=>db.exec(s)
const a='00000000-0000-4000-8000-000000000001',b=a.slice(0,-1)+'2'
await exec(`create role anon; create role authenticated; create schema auth; grant usage on schema auth to authenticated;
create table auth.users(id uuid primary key); insert into auth.users values ('${a}'), ('${b}');
create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;`)
for(const f of ['202612290001_private_cv','202612300001_publish_cv']) await exec(readFileSync(new URL('../migrations/'+f+'.sql',import.meta.url),'utf8'))
const visible=async()=> (await db.query('select * from cv_profiles')).rows
await exec(`set role authenticated;set test.uid='${a}'; select cv_change(null,'SAM','claim');`)
assert.deepEqual(await visible(),[])
await assert.rejects(exec("select cv_change('sam','renamed','publish','{\"person\":\"Sam\",\"private\":true}')"))
await exec(`select cv_change('sam','sam','publish','{"person":"Sam"}');select cv_change('sam','sam','publish','{"person":"Sam Two"}');set test.uid='${b}'`)
await assert.rejects(exec("select cv_change(null,'SAM','claim')"),{code:'23505'})
await assert.rejects(exec("select cv_change('sam','sam','unpublish')"))
await exec("delete from cv_profiles;update cv_profiles set profile='{\"person\":\"Other\"}';set role anon")
assert.deepEqual(await visible(),[{handle:'sam',profile:{person:'Sam Two'}}])
await assert.rejects(exec("select cv_change(null,'xyz','claim')"))
await exec(`set role authenticated;set test.uid='${a}';select cv_change('sam','newname','claim')`)
assert.equal((await visible())[0].handle,'newname')
await exec("select cv_change('newname','newname','unpublish');set role anon")
assert.deepEqual(await visible(),[])
await db.close()
console.log('publication tests passed')
