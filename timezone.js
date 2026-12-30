// Keep the IANA zone for matching, and compute the visible offset at display time.
function zoneLabel(timeZone,date=new Date()){
 if(!timeZone)return ''
 const name=style=>new Intl.DateTimeFormat('en-US',{timeZone,timeZoneName:style})
  .formatToParts(date).find(p=>p.type==='timeZoneName').value
 const short=name('short')
 const offset=name('shortOffset').replace(/^GMT/,'UTC').replace('-', '−')
 return short.startsWith('GMT')||short===offset?offset:short+' / '+offset
}
