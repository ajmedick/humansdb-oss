/** Deployment configuration has no defaults or production fallback. */
export function loadConfig(env=process.env){
 function url(value,name){
  let u
  try{u=new URL(value)}catch{throw Error(name+' must be an absolute URL')}
  const local=['localhost','127.0.0.1','[::1]'].includes(u.hostname)
  if((u.protocol!=='https:'&&!(local&&u.protocol==='http:'))||u.username||u.password||u.pathname!=='/'||u.search||u.hash)
   throw Error(name+' must be an HTTPS origin (HTTP is allowed only on loopback)')
  if(!/^[a-z0-9.:[\]-]+$/i.test(u.host))throw Error(name+' contains invalid characters')
  return u.origin
 }
 const base=url(env.SUPABASE_URL,'SUPABASE_URL')
 const origin=url(env.SITE_ORIGIN,'SITE_ORIGIN')
 const key=env.SUPABASE_PUBLISHABLE_KEY||''
 if(!/^sb_publishable_[A-Za-z0-9_-]{16,}$/.test(key))
  throw Error('SUPABASE_PUBLISHABLE_KEY must be a Supabase publishable key, never a secret or service-role key')
 const supportEmail=env.SUPPORT_EMAIL||''
 if(!/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(supportEmail))
  throw Error('SUPPORT_EMAIL must be the instance operator contact address')
 return Object.freeze({url:base,origin,key,supportEmail})
}
export const config=loadConfig()
export function browserConfig(c){
 return 'const projectURL='+JSON.stringify(c.url)+',publicKey='+JSON.stringify(c.key)+';\n'
}
