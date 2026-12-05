# Taste Passport — Screen Plan (MVP v2)

Source: the "Food Passport · MVP v2 journey" (https://claude.ai/artifact/TYycktJGmDgmMRMowEqtMk), read on 5 Dec 2026. It replaces the v1 plan (git history has it).
Visual style: the dark, premium designs in this folder (`Main.dc.html`, `Consent.dc.html`, `Rewards.dc.html`, `Passport.dc.html`).

## The idea in one line

Join with one tap; the passport is offered after you order. A diner scans the table QR at Tandoor Tales, Table 12, joins as a guest or brings a passport, gathers the table, orders one shared meal, and only then is offered "Save my passport".

## What changed from v1

1. Welcome offers three choices: I have a passport, Join as guest, See the full menu.
2. Loading a passport needs an OTP, and entering it is the consent. Reviewing details after is optional.
3. The host invites the table on WhatsApp; a friend's passport loads by OTP. Guests without a phone are added by the host.
4. Any passport at the table: table picks plus a full-menu tab. No passport: full menu only. Food rules apply either way.
5. Nobody creates a passport before ordering. "Save my passport" appears after the order is sent.
6. Phase 2, not in the MVP: kitchen display, and bill and pay. Scratch cards and the 3-tap taste starter are gone.

## The food rule (applies everywhere)

- A dish that lists one of a diner's allergens, or is outside their diet, is never picked for them and never suggested for them to share.
- A dish nobody at the table can eat cannot be added.
- A mood only re-sorts allowed dishes. Apps never set or change food rules.
- Until the restaurant confirms ingredients, dish screens also warn that unlisted allergens are possible. That warning never relaxes the rule.

## Screens

| # | Stage | Screen | What it does |
|---|---|---|---|
| 1.1 | Arrive | Welcome | Three choices. No app to install. |
| 1.2 | Arrive | Phone number | For passport holders; reused when saving a passport. |
| 1.3 | Arrive | OTP | The code is the consent. Resend in 30s; after two resends, offer "Join as guest". |
| 2.1 | Join | Join as guest | Name and food rules (diet, allergies). Also used by the host to add a guest without a phone. |
| 2.2 | Join | Review your details | Optional, after a passport loads. |
| 3.1 | Gather | Bring the table in | WhatsApp invite, find a friend's passport, add a guest, remove a seat. |
| 4.1 | Choose | Mood | Optional: My regulars, Surprise me, House speciality. |
| 4.2 | Choose | Table picks and full menu | Picks ranked by fit with reasons and ETA, or a mix when no dish suits everyone. Menu tab: search, Veg switch, ADD, −/+. |
| 5.1 | Send | Review the order | Quantities, who shares, allergy alerts, hunger meter, who is done, "Send what's ready". |
| 5.2 | Send | Order sent | |
| 6.1 | Wait | Track and add more | Sent, Cooking, Served per dish. Order more. Late joiners checked against sent dishes. |
| 6.2 | Wait | Save my passport | Fetch taste from Zomato, Swiggy or Email, or use a fallback. |
| 6.3 | Wait | Swipe 8 dishes | Fallback when apps fail or find nothing. |
| 6.4 | Wait | Review and save | Check what was found, then save with number and OTP. |
| 7.1 | Rate | Rate your dishes | Rate, say why, saved to the passport. |
| 7.2 | Rate | Done | "Next visit starts here." |
| 7.3 | — | My passport | Taste graph. |

## Edge cases from the journey

Built: 2 (OTP resend, then guest), 3 (review step), 5 (order without them), 6 (host removes seats), 7 (guest without a phone), **8** (late joiner checked against sent dishes), **9** (mix when no dish suits everyone), 10 (no passport: full menu), 12 (mood never beats food rules), 14 (send what's ready as part 1), 15 (shares never include a blocked diner), 16 (hunger meter), 17 (taking longer than usual), 18 (swipe 8 or tonight's order only), **19** (blocked app dishes left out), 20 (rating can be skipped, save later).

Not built, because this prototype is one phone with no server: 1 (retry the order when the network returns), 4 (one passport per phone is implied, not enforced), 6 (invite link expiry), 11 (sold out mid-choice), 13 (two phones editing at once; the "any change resets who is done" half is built).
