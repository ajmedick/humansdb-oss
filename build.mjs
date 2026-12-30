import {mkdirSync,copyFileSync,writeFileSync,readFileSync} from 'node:fs'
import {config, browserConfig} from './lib/config.mjs'
import {locationCatalog,directoryCatalog} from './lib/locations.mjs'
mkdirSync('dist',{recursive:true})
writeFileSync('dist/places.json',JSON.stringify(directoryCatalog()))
writeFileSync('dist/locations.json',JSON.stringify(locationCatalog()))
for(const name of ['favicon.svg','favicon.ico','apple-touch-icon.png','teams.js','admin.html','admin.js','privacy.html','terms.html','legal.css','support.html','humans.html','humans.js','world.html','mcp-guide.html','robots.txt','llms.txt','editor.html','editor.js','location-autocomplete.js','boot.js','cloud.js','client.js','publish.js','publish.css','signin.html','signin.js','auth.html','profile.html','profile-ui.js','timezone.js','github.js','cv.css'])copyFileSync(name,'dist/'+name)
copyFileSync('index.html','dist/index.html')
writeFileSync('dist/config.js',browserConfig(config))
for (const name of ['index.html','admin.html','privacy.html','terms.html','support.html','humans.html','world.html','mcp-guide.html','robots.txt','llms.txt']) {
 const path='dist/'+name
 writeFileSync(path,readFileSync(path,'utf8').replaceAll('https://instance.example',config.origin).replaceAll('instance.example',new URL(config.origin).host).replaceAll('support@example.invalid',config.supportEmail))
}

copyFileSync('node_modules/@supabase/supabase-js/dist/umd/supabase.js','dist/supabase.js')
for(const name of ['mcp-guide.html','admin.html','editor.html','auth.html','signin.html']){
 const path='dist/'+name
 writeFileSync(path,readFileSync(path,'utf8').replace('node_modules/@supabase/supabase-js/dist/umd/supabase.js','supabase.js'))
}

import {homeCard,worldCard} from './lib/home-card.mjs'
writeFileSync('dist/humansdb-og.png',Buffer.from(await homeCard()))
writeFileSync('dist/mcp-og.png',Buffer.from(await homeCard(true)))

import {build} from 'esbuild'
await build({entryPoints:['lib/globe.mjs'],bundle:true,minify:true,outfile:'dist/world.js'})
writeFileSync('dist/world-og.png',Buffer.from(await worldCard()))
writeFileSync('dist/humans-og.png',Buffer.from(await homeCard('humans')))
writeFileSync('dist/support-og.png',Buffer.from(await homeCard('support')))
for(const page of ['privacy','terms'])writeFileSync('dist/'+page+'-og.png',Buffer.from(await homeCard(page)))
