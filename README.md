# Tamil Nadu Data Watch

An independent, politically neutral, bilingual (Tamil and English) site for Tamil Nadu's public records: government orders, Gazette notifications, Acts, tenders and awards, each with its original source. Not a government website.

**Website:** https://tamil-nadu-data-watch.tndatawatch.workers.dev (public beta)

## Start
Node.js 22 or later. Nothing to install, no keys needed.

```bash
npm run dev      # http://localhost:8899 with sample data
npm test
```

- Contributing, architecture, data sources, limits and rules: [COLLABORATION.md](COLLABORATION.md)
- Tasks: [issues labelled `ready`](https://github.com/jalenraj-svg/tamil-nadu-data-watch/issues?q=is%3Aissue+is%3Aopen+label%3Aready)
- Hosting: [CLOUDFLARE.md](CLOUDFLARE.md) · Design notes: [HANDOVER.md](HANDOVER.md) · Automation: [automation/README.md](automation/README.md)

## Good to know
- Records come from official lists. Tenders come from the independent [Reclaim Chennai](https://api.reclaimchennai.city/docs/) archive of the TN eProcurement portal.
- Coverage is incomplete and growing; the Coverage page shows what is missing. Departments do not publish every order online.
- A sanction, an estimate, an award and actual spending are different things and are never mixed.
- Found a mistake? Use the Corrections page of the site. Reports are private.
