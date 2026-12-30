import assert from 'node:assert/strict'
import {zoneMatcher} from '../lib/time-zone.mjs'
for(const zone of Intl.supportedValuesOf('timeZone')){
 assert(zoneMatcher(zone.toLowerCase())(zone),zone)
 const offset=new Intl.DateTimeFormat('en-US',{timeZone:zone,timeZoneName:'shortOffset'}).formatToParts().find(p=>p.type==='timeZoneName').value
 assert(zoneMatcher(offset)(zone),zone)
}
for(const [name,zone] of Object.entries({
 'Eastern Time':'America/Toronto',EDT:'America/New_York',MST:'America/Phoenix',PDT:'America/Vancouver',
 'PST/PDT':'America/Los_Angeles',CET:'Europe/Berlin',CEST:'Europe/Paris',BST:'Europe/London',
 IST:'Asia/Kolkata',JST:'Asia/Tokyo',CST:'Asia/Shanghai',EAT:'Africa/Nairobi',SAST:'Africa/Johannesburg',
 'UTC+5:45':'Asia/Kathmandu','GMT+0530':'Asia/Calcutta','UTC+14':'Pacific/Kiritimati',
 AEST:'Australia/Sydney',NZDT:'Pacific/Auckland',BRT:'America/Sao_Paulo','US/Eastern':'America/New_York'
}))assert(zoneMatcher(name)(zone),name)
assert(zoneMatcher('CST')('America/Chicago'))
assert(!zoneMatcher('EST')('America/Los_Angeles'))
assert(!zoneMatcher('ET')(null))
assert(!zoneMatcher('PT')('bad/zone'))
assert(zoneMatcher('UTC−08:00',new Date('2026-01-01'))('America/Los_Angeles'))
assert(!zoneMatcher('UTC-8',new Date('2026-07-01'))('America/Los_Angeles'))
console.log('Worldwide zone checks passed',Intl.supportedValuesOf('timeZone').length)
