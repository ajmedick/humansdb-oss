// Standalone deployment settings. No production defaults.
export function loadConfig(env=process.env){
 function origin(value,name){
  let u
  try{u=new URL(value)}catch{throw Error(name+' must be an absolute URL')}
  const local=['localhost','127.0.0.1','[::1]'].includes(u.hostname)
  if((u.protocol!=='https:'&&!(local&&u.protocol==='http:'))||u.username||u.password||u.pathname!=='/'||u.search||u.hash)
   throw Error(name+' must be an HTTPS origin (HTTP only on loopback)')
  return u.origin
 }
 const url=origin(env.SUPABASE_URL,'SUPABASE_URL')
 const siteOrigin=origin(env.SITE_ORIGIN,'SITE_ORIGIN')
 const key=env.SUPABASE_PUBLISHABLE_KEY||''
 if(!/^sb_publishable_[A-Za-z0-9_-]{16,}$/.test(key))
  throw Error('SUPABASE_PUBLISHABLE_KEY must be a publishable key, never a secret or service-role key')
 const supportEmail=env.SUPPORT_EMAIL||''
 if(!/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(supportEmail))
  throw Error('SUPPORT_EMAIL must be the instance operator contact address')
 return Object.freeze({url,origin:siteOrigin,key,supportEmail})
}
export function browserConfig(c){
 return 'const projectURL='+JSON.stringify(c.url)+',publicKey='+JSON.stringify(c.key)+';\n'
}
