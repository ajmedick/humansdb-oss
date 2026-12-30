const developer=/^(?:developers?|software developers?|software engineers?|programmers?|coders?|swe)$/i
const coding=/^(?:javascript|typescript|python|ruby|go|golang|rust|java|kotlin|swift|scala|c|c\+\+|c#|php|dart|elixir|clojure|haskell|lua|objective-c|perl|solidity|zig|f#|groovy|julia|visual basic|r)$/i
const builds=/\b(?:built|developed|implemented|programmed|coded|maintained|shipped)\b.{0,55}\b(?:apis?|sdks?|microservices|web apps?|mobile apps?|software|backends?|frontends?|applications?|codebase|compiler|libraries)\b/i
export function roleEvidence(role,row,jobs=[],recent=[]){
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
