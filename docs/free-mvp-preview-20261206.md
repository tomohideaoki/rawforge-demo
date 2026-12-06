# Global Parents free MVP preview — 2026-12-06

Status: limited no-payment public-preview candidate after passing current smoke tests and owner review. Not yet merged or deployed.

## Candidate scope
- Seven school-contact template categories.
- Editable English output and copy.
- Japanese free text can be copied into a manually generated ChatGPT prompt.
- Three selectable tone variants for that manual prompt.
- No automatic school email sending.
- In-page AI translation, account registration, subscription and payments remain disabled.
- The page does not call an AI API or Worker.

## Known limitations accepted for this preview
- Japanese free text is not translated inside Global Parents.
- Details entered into the separate notes field are not automatically inserted into the English template.
- The Japanese text under the English is a template guide, not an independently generated back-translation. Editing the English marks that Japanese text as stale.
- Users must review names, dates, times and school-specific requirements before sending.
- Some templates contain polite follow-up wording; users should remove anything that does not reflect their intent.

## Test scope
The current page has one classic script plus one module script. Older UI tests assumed a single script and looked for translation controls that no longer exist. Those historical files remain preserved; the workflow runs the current app smoke tests and existing free-MVP release checks only. The smoke tests use synthetic text, a fake DOM and a fake clipboard. They do not call AI, a Worker or an external service.

## Conditions before public preview
- Current smoke tests pass in GitHub Actions.
- Existing privacy notice is reviewed for the actual audience and jurisdictions.
- Free product limitations are visible to users.
- No price or AI feature is presented as currently purchasable or available.
- Public deployment is a separate release step.

## Not included
AI provider connection, Worker deployment, Cloudflare changes, payment setup, account system, email sending, GPT migration or Plugin installation.
