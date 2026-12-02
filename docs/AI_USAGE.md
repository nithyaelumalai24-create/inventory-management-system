# AI tools and prompts used

## Tool
Claude (Anthropic), model ID `claude-sonnet-5-5`, working as a coding agent.

## Prompt
The full assignment PRD ("Inventory Management System PRD") was pasted as the prompt, and pasted again the next morning while the work was in progress. No other instructions were given.

*Add any prompts you use after this point.*

## What the AI did
Designed the data model and business rules, wrote the server, front end, sample data generator, tests and documentation, and ran the checks listed under "Verification status" in the README.

## What to verify and understand yourself
| Question | Where to look |
| --- | --- |
| Why store millimetres instead of metres? | `server/lib/inventory.js` |
| How is over-cutting prevented? | `planCut` |
| What if two people cut the same roll together? | `updateRoll` in `server/services/stock.js` |
| What do transactions add, and when are they off? | `server/db.js` |
| How are roll IDs kept unique? | `receiveStock`, `Counter` model |
| How are totals and value calculated? | `server/services/queries.js` |
| How is query injection blocked? | `text()` in `server/lib/http.js`, `escapeRegex` |
| How do the website pages get SEO tags? | `client/build.mjs` |

## Keeping token use low
Give the assistant one complete requirement document, ask for changes to specific files, and paste exact error messages instead of whole files.
