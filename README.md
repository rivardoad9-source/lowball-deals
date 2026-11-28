# Lowball · Black Friday prices, read and checked

[![make.fun · black-friday-deal-finder-01](https://make.fun/badge/black-friday-deal-finder-01.svg)](https://make.fun/bounty/black-friday-deal-finder-01?utm_source=github&utm_medium=readme&utm_campaign=black-friday-deal-finder-01)
[![rank](https://make.fun/badge/black-friday-deal-finder-01/rivardoad9-source/lowball-deals/rank.svg)](https://make.fun/bounty/black-friday-deal-finder-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=black-friday-deal-finder-01)
[![reward](https://make.fun/badge/black-friday-deal-finder-01/rivardoad9-source/lowball-deals/reward.svg)](https://make.fun/bounty/black-friday-deal-finder-01?utm_source=github&utm_medium=readme&utm_campaign=black-friday-deal-finder-01)

Lowball is a Black Friday and Cyber Monday 2026 deal finder for shoppers. It runs from static files with no build step
and no network request, on a desktop and on a phone. Entered in make.fun's
[Build the best real Black Friday deal finder](https://make.fun/bounty/black-friday-deal-finder-01) bounty.

## What it does

- **Every deal is a real, read price.** Each one carries its product, store, a link to the product at that store, the
  sale price, the usual price (with the name the source gives it: was, list price, MSRP), the discount worked out from
  those two, any code or condition, the page the price was read on and the UTC time it was read.
- **Is it really a deal?** A verdict per deal, from the evidence it carries: *New low* and *At its low* only when the
  source says so; *Check was* for a 50%+ cut against an unvouched list price; *Strong* for 30%+; *Routine* below that.
  A 1-99 score weighs the cut, that evidence and whether the store beats the other stores the source named.
- **Find the best first.** Search (product, brand, store, code), sort (score, % off, $ saved, price, freshest check),
  and filters for minimum discount, verdict, category and store, with live counts. Filters live in the URL, so any
  view can be linked.
- **Act on it.** A deal page with the price box, the store link, the code, the same product at other stores and what
  to check before paying.

## Run it

```
node serve.ts --port 8097                  # then open http://localhost:8097
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # the hand-in: app/, screenshots/, dossier.json
```

## Layout

| Path | Job |
| --- | --- |
| `app/index.html` | the page shell and masthead |
| `app/js/app.js` | entry point: masthead numbers and routing |
| `app/js/query.js` | the hash as state: route and filters |
| `app/js/filters.js` | search, filters, facet counts, sorting, store comparison |
| `app/js/verdict.js` | the verdict rules and the Lowball score |
| `app/js/format.js` | money, percent, UTC check times, escaping |
| `app/js/views/*.js` | the list, deal and method views |
| `app/js/data/deals.js` | the deals, one per line |
| `app/css/site.css`, `app/css/pages.css` | tokens and shared pieces; page layouts |
| `tools/build-data.mjs` | checks the research files and writes `deals.js` (refuses bad rows) |
| `tools/shoot.mjs` | takes the screenshots in headless Edge or Chrome |
| `main.ts` | copies the site and writes the make.fun dossier |

Prices move by the hour on Black Friday: the store's page is always right, and Lowball shows when it last read each one.

License: MIT.
