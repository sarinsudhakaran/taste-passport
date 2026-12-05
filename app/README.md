# Taste Passport prototype

Run `npm install`, then `npm run dev` and open the URL Vite prints with `/t/demo/12`. Visit `/screens` to jump to any screen. Run `npm test` for the food-rule and table-pick tests and `npm run build` for a production build.

The flow follows the MVP v2 journey in `../Screen Plan.md`: Arrive, Join, Gather, Choose, Send, Wait and add more, Rate.

## What is simulated

- One phone plays the whole table. Friends found under "Find a friend's passport" join at a tap; their OTP is not asked for.
- Any 10-digit number loads Aarav's demo passport, and any six digits pass as the OTP. No messages are sent.
- "Invite on WhatsApp" opens a real WhatsApp share, but the link is not tied to tonight.
- Fetching from Zomato and Swiggy returns mock dishes from `src/data/mock.ts`; Email finds nothing, to show the fallback.
- Staff mark dishes "Served" in the real product; here the diner taps "It's here". `DEMO_SPEED` in `src/config.ts` runs the kitchen clock 60 times faster.
- The table is kept in this browser's local storage. Use `/t/demo/12?ingredients=unconfirmed` to see the unconfirmed-ingredients warning.
