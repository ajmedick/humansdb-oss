const developer=/^(?:developers?|software developers?|software engineers?|programmers?|coders?|swe)$/i
const coding=/^(?:javascript|typescript|python|ruby|go|golang|rust|java|kotlin|swift|scala|c|c\+\+|c#|php|dart|elixir|clojure|haskell|lua|objective-c|perl|solidity|zig|f#|groovy|julia|visual basic|r)$/i
const builds=/\b(?:built|developed|implemented|programmed|coded|maintained|shipped)\b.{0,55}\b(?:apis?|sdks?|microservices|web apps?|mobile apps?|software|backends?|frontends?|applications?|codebase|compiler|libraries)\b/i
const commercial=[
 {
  query:/^(?:marketing|marketers?|marketing (?:professionals?|specialists?|roles?|people))$/i,
  title:/\b(?:marketing|marketers?|cmo|seo specialist|paid media manager|demand gen(?:eration)?|brand manager|growth lead)\b/i,
  skill:/^(?:(?:b2b|b2c|saas|digital|growth|brand|performance|content|product|email|affiliate|influencer|lifecycle|social media|account[ -]based|inbound|outbound|field|event) )?marketing(?: strategy| automation| campaigns| analytics| operations)?$|^(?:seo|sem|ppc|search engine optimi[sz]ation|paid (?:search|media|social|advertising)|google ads|meta ads|demand gen(?:eration)?|brand strategy|content strategy|conversion rate optimi[sz]ation|social media management|copywriting)$/i,
  work:/\b(?:launched|managed|ran|led|created|optimized|scaled|built|grew|increased|drove)\b.{0,45}?\b(?:(?:email|advertising|marketing|social media|brand|paid|ad|seo|acquisition) campaigns?|organic (?:search |website )?traffic|paid (?:media|social|search)|google ads|meta ads|brand awareness|marketing qualified leads|MQLs|demand generation)\b/i
 },
 {
  query:/^(?:sales|salespeople|salespersons?|sales (?:reps?|representatives?|professionals?|roles?|specialists?|people)|sellers?)$/i,
  title:/\b(?:sales|salesperson|account executives?|business development|sdr|bdr|chief revenue officer)\b/i,
  skill:/^(?:(?:b2b|b2c|enterprise|software|saas|consultative|solution|inside|outside|outbound|inbound|technical|channel|direct|full[ -]cycle) )?(?:sales|selling)(?: strategy| development| management| enablement| operations| prospecting| forecasting)?$|^(?:prospecting|cold calling|cold outreach|business development|sales pipeline management|deal closing|closing deals|account executive|sdr|bdr|sales qualification|lead qualification|outbound prospecting)$/i,
  work:/\b(?:(?:closed|won|negotiated)\b.{0,40}?\b(?:deals?|sales|new business|ARR|contracts with customers)|(?:exceeded|hit|met|beat|surpassed|achieved)\b.{0,35}?\b(?:sales targets?|quota)|(?:built|grew|generated|managed|owned)\b.{0,35}?\b(?:sales pipeline|qualified pipeline|outbound sales)|(?:prospected|cold[ -]called)\b.{0,30}?\b(?:accounts|leads|clients|prospects))\b/i
 }
]
function commercialEvidence(rule,row,jobs){
 const title=s=>typeof s==='string'&&rule.title.test(s)&&!/\b(?:recruiter|recruiting|hiring for)\b/i.test(s)
 if(title(row.role))return {source:'headline',value:row.role}
 const past=jobs.find(job=>title(job?.title))
 if(past)return {source:'experience_title',value:past.title}
 const skills=(row.skills||[]).filter(s=>rule.skill.test(s.trim()))
 if(skills.length)return {source:'declared_skills',value:skills}
 for(const job of jobs){
  const match=typeof job?.result==='string'&&job.result.match(rule.work)
  if(match)return {source:'experience_description',value:match[0]}
 }
}
export function roleEvidence(role,row,jobs=[],recent=[]){
 const rule=commercial.find(r=>r.query.test(role))
 if(rule)return commercialEvidence(rule,row,Array.isArray(jobs)?jobs:[])
 const dev=developer.test(role)
 const title=s=>typeof s==='string'&&(dev?
  /\b(?:developers?|programmers?|software engineers?|swe|(?:front[ -]?end|back[ -]?end|full[ -]?stack|mobile|ios|android|web) engineers?)\b/i.test(s)&&
  !/\b(?:business|real estate|property|sales|partnerships?) developers?\b|\bdeveloper (?:relations|advocate|marketing|recruiter)|\brecruiter\b/i.test(s)
  :s.toLowerCase().includes(role.toLowerCase()))
 if(title(row.role))return {source:'headline',value:row.role}
 for(const job of Array.isArray(jobs)?jobs:[]){
  if(title(job?.title))return {source:'experience_title',value:job.title}
  if(dev&&typeof job?.result==='string'&&builds.test(job.result))return {source:'experience_description',value:job.result.match(builds)[0]}
 }
 if(!dev)return
 const skills=(row.skills||[]).filter(s=>coding.test(s)||/^(?:(?:software|web|mobile|front[ -]?end|back[ -]?end|full[ -]?stack) (?:development|engineering)|programming|react(?:\.js)?|node\.js|django|rails)$/i.test(s))
 if(skills.length)return {source:'declared_skills',value:skills}
 const languages=recent.filter(s=>coding.test(s))
 if(languages.length)return {source:'github',value:languages,notice:'Possible match from recently updated linked public repositories. Authorship, proficiency and job title are unverified.'}
}
export const isDeveloper=role=>developer.test(role)
