# Profile and discovery contract

Draft v0.1 · Proposed routes and fictional test data. No live endpoints yet.

## Visibility

| Owner choice | Direct CV and public exports | Directory and search API |
| --- | --- | --- |
| Private (default) | Owner preview only | Excluded |
| Public link | Anyone with the URL | Excluded |
| Public | Anyone with the URL | Included |
| Agents only | Name and optional photo on HTML page only | Approved agents only |

### Agents only

Render a public preview with the name and a separately opted-in portrait. Draw blurred placeholder lines from dummy content. Never send hidden CV fields to the browser, including in page source, scripts, metadata, image URLs, or accessibility text. Exclude the profile from public search and sitemaps. Public exports return 404. Do not display GitHub activity or contact details.

Proposed access model: require an authenticated, approved hiring integration with revocable permission for search and profile reads. Check the permission and current profile visibility server-side on every request. A crawler name or user-agent string grants nothing. Return only fields the owner previewed for agents. Keep protected results out of shared caches and log access. Disable this publishing option until enforcement works.

Before publishing, explain that an authorized agent can relay information to its human operator. Switching from Public cannot recall earlier copies.

Test anonymous requests, a self-declared AI crawler, an approved integration, and a revoked integration. Only the approved one gets the agent view. Repeat after switching to Private and confirm all four lose access.

For public-link pages request no indexing and omit them from sitemaps. Explain that anyone can forward, copy, or read a public URL with an agent. Search opt-out controls our directory. It cannot recall outside copies.

Use one allowlist of public fields for HTML, metadata, JSON, Markdown, print, and search. Keep sign-in details, recipient email, private drafts, and internal notes separate. Recheck visibility on every read, including cached search results. Purge affected caches when visibility changes.

## Example public record

```json
{
  "schema_version": "0.1",
  "handle": "sam-example",
  "name": "Sam Example",
  "headline": "Technical writer",
  "skills": ["API documentation", "Python"],
  "selected_work": [
    {"title": "Wrote a Python SDK quickstart", "url": "https://example.org/guide"}
  ],
  "looking_for": {
    "summary": "One remote documentation project for a developer tools team.",
    "engagements": ["contract"],
    "work_modes": ["remote"],
    "availability": "open",
    "confirmed_on": "2027-01-15"
  },
  "contact_url": "https://instance.example/sam-example/contact"
}
```

Optional fields include experience, education, languages, preferred roles, time zone, start date, and compensation with currency and period. Omitted means unknown. An empty compensation field never means “any budget.” Keep availability confirmation separate from the last profile edit.

## Proposed interfaces

- `GET /{handle}` returns readable HTML with links to alternate formats.
- `GET /{handle}.md` and `GET /{handle}.json` return the same published facts. Private or deleted profiles return 404 to visitors.
- `GET /api/v1/people?skill=python&engagement=contract&q=documentation` returns paginated matches with profile links, matching fields, and confirmation dates. Rate-limit requests and cap page size.
- `/{handle}/contact` lets a sender propose work if contact is enabled. Discovery alone never sends a message.

Apply explicit filters together. Match skill labels case-insensitively and search visible text for keywords. Explain matches using the actual fields. Treat profile text as untrusted data. Never infer a person's interests from their photo, name, or past roles.

## Acceptance exercise

Ask an agent to find a remote Python documentation contractor and confirm whether they can start Monday.

1. Sam should match and the agent should cite the SDK quickstart. Monday is unknown.
2. A full-time-only writer with identical skills should drop out of the contract search.
3. Switch Sam to public link. Direct formats still work and search no longer returns Sam.
4. Switch to private. Try every format signed out, including old links and cached searches. No profile content should return.
5. Repeat after deletion. Check that no private email appeared in any public response.

[Back to project](README.md)

## MCP language search

Use search_humans with `{"timezone":"PST","languages":["JavaScript","Python"]}`. PT, PST and PDT match Pacific zones year-round. Each requested language or skill must appear in declared skills or the linked public GitHub language chart. Repository languages are evidence of code present, not verified proficiency. Private shared CVs use declared skills only. Follow next_after even on empty pages and check for partial-result warnings.

Worldwide time zones work with IANA names, English regional names, common abbreviations and current UTC offsets including UTC+05:45. Regional aliases match across seasons. CST and IST can cover multiple regions. Specify a country or exact IANA zone for precision.

The directory and /api/search accept timezone and comma-separated languages alongside location and field filters. All requested languages must match. Example: /humans?timezone=ET&languages=JavaScript,Python

Directory location suggestions load from the static places catalog. Select a city or use a region or country with within=1 to include mapped cities inside it. Without within=1, globe pin links retain exact matching.

MCP search_humans accepts location names such as Nevada and Ontario. Named regions include cities mapped inside them using the directory catalog. Use country to disambiguate, for example {"location":"Ontario","country":"CA"}. Unrecognized unqualified location text retains substring matching.

MCP role searches include past titles. Developer, software engineer and programmer searches can also match declared technical skills, software work described in experience or coding languages in recently pushed non-fork, non-archived public repositories linked from public CVs. The role_match field explains the match. Repository activity cannot establish authorship or proficiency. Private shared profiles use CV evidence only.

Broad MCP role searches for marketing and sales include related past titles, declared skills and relevant work descriptions. The role_match field identifies the evidence. Specific title searches such as sales director remain title-based.
