const dbClient=window.supabase.createClient(projectURL,publicKey,{
 auth:{flowType:'pkce',detectSessionInUrl:false}
})
