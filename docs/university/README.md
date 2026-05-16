# University Pitch Bundle

This folder contains everything needed to pitch StudyWithPathShala to a college / university and run a 90-day department pilot end to end.

| Document | Purpose | Audience |
|----------|---------|----------|
| [`UNIVERSITY_PITCH_DECK.md`](./UNIVERSITY_PITCH_DECK.md) | 10-slide pitch copy for the meeting | VC / Principal / Dean / HoD |
| [`COST_CALCULATOR.md`](./COST_CALCULATOR.md) | Transparent per-user infrastructure cost model + pricing logic | Internal sales prep + university CFO |
| [`ENVIRONMENT_IMPACT.md`](./ENVIRONMENT_IMPACT.md) | Conservative paper / CO2 / digital-footprint methodology and pilot reporting template | Sustainability / IQAC / NAAC |
| [`PILOT_PROPOSAL.md`](./PILOT_PROPOSAL.md) | 3-4 page formal 90-day pilot proposal | Sponsor signing the pilot |
| [`SALES_OUTREACH.md`](./SALES_OUTREACH.md) | Cold email / WhatsApp / cold call / meeting / follow-up / objection scripts | Anyone doing outreach |

## How to use

1. Open with [`UNIVERSITY_PITCH_DECK.md`](./UNIVERSITY_PITCH_DECK.md) when preparing the slides for the first meeting.
2. After the meeting, send [`PILOT_PROPOSAL.md`](./PILOT_PROPOSAL.md) along with a 1-page extract from [`ENVIRONMENT_IMPACT.md`](./ENVIRONMENT_IMPACT.md).
3. Use [`COST_CALCULATOR.md`](./COST_CALCULATOR.md) only when finance / CFO conversations come up — not in the first meeting.
4. Use [`SALES_OUTREACH.md`](./SALES_OUTREACH.md) for cold/warm outreach and follow-ups.

## Source-of-truth links inside the codebase

These documents reference real product surfaces, so when the platform changes, double-check:

- University workflow: [`server/src/controllers/universityController.js`](../../server/src/controllers/universityController.js)
- Teacher workflow: [`server/src/controllers/teacherController.js`](../../server/src/controllers/teacherController.js)
- Access control: [`server/src/utils/bookAccess.js`](../../server/src/utils/bookAccess.js)
- Reader / page rendering: [`server/src/services/pdfService.js`](../../server/src/services/pdfService.js), [`server/src/controllers/readerController.js`](../../server/src/controllers/readerController.js)
- AI quotas + service: [`server/src/middleware/aiQuota.js`](../../server/src/middleware/aiQuota.js), [`server/src/services/aiService.js`](../../server/src/services/aiService.js)
- Tunables affecting cost: [`server/.env.example`](../../server/.env.example), [`server/src/utils/constants.js`](../../server/src/utils/constants.js)

## Maintenance

- **Quarterly:** refresh AWS / Atlas / Twilio / Gemini prices in `COST_CALCULATOR.md`.
- **Annually:** refresh paper-emission and Indian-grid factors in `ENVIRONMENT_IMPACT.md`.
- **After every 5 outreach cycles:** refine outreach scripts in `SALES_OUTREACH.md` based on what actually works.
- **After every pilot:** update success metrics and "what we'd change next time" notes in `PILOT_PROPOSAL.md`.
