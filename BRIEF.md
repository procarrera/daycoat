# Brief

**Name:** Pedro Carrera
**Time spent:** 1 h 45 min, including deploy and this write-up.
**Live URL:** https://procarrera.github.io/daycoat/
**Repository:** https://github.com/procarrera/daycoat

## Stack

Plain HTML, CSS and one small JS file, served statically from GitHub Pages. The brief allows a Shopify theme, a framework or plain HTML, and asks for no back end, cart or checkout. This page is one product, one fetch of `product.json`, and three interactive pieces (size picker, promo code, buy button), so a framework would add build time and kilobytes without changing anything the customer feels. No build step also means the reviewer reads exactly what ships. Fonts are self-hosted WOFF2 with `preload`, so nothing third-party sits on the critical path.

In production on Shopify this ports straight to a theme section: the variant cards become a loop over `product.variants` (with `variant.available` and `compare_at_price`, which the kit data already mirrors), the promo code maps to a discount code at checkout, the buy button posts to `/cart/add.js`, and the support block becomes section blocks the merchant edits. I kept it static here because the brief has no store to connect to, and on purpose: the two hours went into the selling strategy (which objections stop this customer, in what order to answer them, how to make the price feel small, how to keep a sold-out size and an expired code from killing the sale) rather than into tooling. Porting this markup to Liquid or a framework is mechanical work; the conversion thinking is the part that does not port by itself.

## The idea

Make sunscreen look as short as it is: the page proves "four swipes, dry in a minute, about $0.53/day" so a person who only wears it at the beach will try it on a Tuesday.

## Design decisions

1. **Sell the routine, product-first, with proof instead of fear.** A dark blue band (blue-12) with a single-line, gender-neutral portrait: the kit stick makes four swipes, each leaves a white layer, a timer counts the 60-second dry (sped up, and labelled as such), the layer fades to clear, and the timer turns into the sun at "7:03. Out the door." The three objections beside it (slow step, white film, price) light up in sync with the moment that answers them. A cartoon character and a "sunburnt friend" beat were tried and dropped: too childish for this customer, and fear plus red would break the brief. Subscription was tempting, but the kit has no subscription offer, so recurrence is sold with facts: about 30 days a stick, cost per day. The demo has a pause button (WCAG 2.2.2), stops off screen, and shows the end state under reduced motion.
2. **Objections answered in order, before the price.** A dark strip right before the buy box counters the three reasons this customer does not buy: white film, a slow step, and price. Each one is a fact from the kit, not a claim we cannot back.
3. **A buy box that cannot dead-end.** Twin pack is preselected (it is the anchor with the was-price and the cheapest per day). Refill stays visible but disabled, with a one-click route to the Weekender set, which includes a refill. Promo codes are normalised (trim, upper case); the expired code gets a neutral yellow notice because it is not the customer's mistake, and only an unknown code uses red. Total, per-day cost and the button label recalculate on every change.

## Signature detail

**Cost per day, everywhere a price appears.** Every variant shows "$0.53/day" next to its price (written in dollars, not "53¢", because "$0.53" reads as a smaller number). It turns "$32 for two sticks" into small change, and shows that the Twin pack is the best value without a lecture. With a promo code, the per-day figure under the total updates too.

## Rejected alternative

A long-scroll "education" page (UV index, SPF explained, skin-cancer facts). It is correct and generic, and it uses fear, which the brief says this customer ignores. A 60-second animated "film clearing" demo was also cut back to the rotating seal, to keep motion ambient and off the buying path.

## How it was made

Planned the CRO approach before the clock (problems, solution per section, edge cases to test). Built with an AI coding assistant as a pair: it drafted the HTML/CSS/JS from that plan; I reviewed, adjusted copy and tested. Prompts: [`ai/PROMPTS.md`](ai/PROMPTS.md). Tested at 320, 390 and 1280 px in a headless browser (no horizontal scroll), keyboard tab order, and every promo case.

Time split, roughly: most of it on strategy and iteration (objection mapping, hero storytelling, price framing, several design directions tried and dropped), then build and states, then testing at 320px, keyboard and every promo case, then deploy and this write-up.

## Open questions

- Copy is in English, in the brand voice.
- The brief describes the customer as "they", with no gender or age, so the cartoon character is drawn gender-neutral (short hair, no gendered cues).
- About 30 days per 20 g stick for every variant; Twin and Weekender count as 60 days.
- TUESDAY10 applies to the already-discounted Twin price, not the was-price.
- A failed code replaces a working one (the total never shows a stale discount).
- Refill gets no "notify me": with no back end, a fake sign-up would be a broken promise.
- The support answers keep the kit's order: it already opens with the biggest objection (white film). The long ingredients answer is capped at a 65ch measure so it reads well and never widens the page.
- Under the $30 free-shipping line, the buy box says how far away it is and shows the $4 flat rate, so the Twin pack ($32) reads as the one that ships free.

## Performance

| | Mobile | Desktop |
|---------------------|--------|---------|
| Performance score | 100 | 100 |
| LCP | see report | see report |
| CLS | see report | see report |
| TBT | see report | see report |
| Accessibility score | 100 | 100 |

Best Practices 100 and SEO 100 on both.

Report links:
- Mobile: https://pagespeed.web.dev/analysis/https-procarrera-github-io-daycoat/h0vdxtonb5gsmp54jdxr4q?form_factor=mobile
- Desktop: https://pagespeed.web.dev/analysis/https-procarrera-github-io-daycoat/h0vdxtonb5gsmp54jdxr4q?form_factor=desktop

What was the largest problem?
Keeping an animated hero from costing performance. The hero is an inline SVG (width and height set, nothing lazy), the animation only changes SVG attributes and transforms, it pauses off screen, and it stops under reduced motion.

What did you fix during the build?
Horizontal overflow at 320px from the background sun shape and the size cards (now clipped, and a 2x2 grid on phones); a button nested inside a disabled radio label that made the refill's "Weekender" link unclickable; a hidden discount row that still showed because a display rule beat the hidden attribute.

What did you leave, and why?
Open Props ships as the full 29 KB file instead of only the categories used; the score is already 100, so I spent the time on the page instead.

## Custom values

- `--maxw: 72rem`: page measure; no Open Props token at this width.
- Hero `h1` size `clamp(2.5rem, 11vw, 5.25rem)`: larger than `--font-size-fluid-3` so the headline is the first-screen anchor; floors at 2.5rem so "Out the door." fits 320px.
- Display letter-spacing `-0.02em` / `-0.035em`: sits between `--font-letterspacing-0` (-.05em) and `-1` (.025em); Bricolage at large sizes needs tightening, not loosening.
- Seal: 60 s rotation (`animation: spin 60s`): the duration is the message (one turn = one minute to dry). SVG text sizes inside the seal are in viewBox units.
- Sun drift 40 s, stick sway 7 s: ambient loops, far longer than any duration token by design.
- Swipe stroke 14 (SVG units) and dash length 120: geometry of the drawing, not a UI token.
- Logo width 128px.
- Highlighter gradient stops (55% / 92%): draws a marker band under the text.

## Unfinished

- **Cart drawer.** Left out on purpose: the brief says "no server, no cart, no checkout. A confirmation on the page is enough." Add to bag shows an in-page confirmation (variant, discount, total) and moves focus to it. With more time I would turn that into a slide-in drawer with quantity and a "keep shopping" action.
- **Quantity selector.** One unit per order for now; the Twin pack and Weekender cover "more than one".
- **Back-in-stock for the refill.** It points to the Weekender, which includes a refill. A "notify me" needs a back end, so I did not fake one.
- **Automated tests.** Coupon, variant and 320px checks were run by hand and with a headless browser script, not as a committed test suite.
