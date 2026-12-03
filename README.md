# Daycoat product page

Static HTML, CSS and one JS file. No build step. Content comes from `kit/content/product.json` (the kit file, unedited; prices in US cents).

Run locally: `npx serve` or `python3 -m http.server 8000`, then open the printed URL (fetch needs a server).

Fonts are WOFF2 latin subsets of the kit's Bricolage Grotesque and Figtree (same families, SIL OFL), served locally with preload for performance. See `BRIEF.md` for decisions and `ai/PROMPTS.md` for AI use.
