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

## Sign-up journey (`/signup`)

Phone number on the landing page, then OTP, then connect Zomato, Swiggy and Gmail, then the passport. The taste passport is a property graph modelled the Neo4j way (`src/lib/graph.ts`): `(:Person)-[:ORDERED]->(:Dish)-[:OF_CUISINE]->(:Cuisine)`, `(:Dish)-[:SERVED_AT]->(:Restaurant)`, `(:Person)-[:LIKES]->(:Cuisine)` and `(:Person)-[:HAS_HABIT]->(:Habit)`. It is built in the browser from mock orders in `src/data/orders.ts`; there is no Neo4j database. The passport screen shows the same graph as Cypher `MERGE` statements. A Gmail receipt for an order already read from an app is counted once.
