# Repository Guidelines

## Project Structure

`app/` contains the Vite, React and TypeScript Taste Passport prototype. The app follows the MVP v2 journey (Arrive, Join, Gather, Choose, Send, Wait, Rate). Mock restaurant, menu and passport data live in `app/src/data/`; ranking and analytics live in `app/src/lib/`; shared components live in `app/src/components/`. The root-level `*.dc.html` files and `canvas.json` are design references, not runnable application screens. Read `Screen Plan.md` for the product flow and rules.

## Development and Verification

From `app/`, run `npm install`, then `npm run dev` and visit `/t/demo/12`. Use `/screens` to review all screens and state previews. Run `npm test` for Vitest ranking checks and `npm run build` for TypeScript and production build verification. Test the mobile flow at 360–430 px, including keyboard navigation, allergy clashes and unconfirmed ingredients.

## Style and Naming

Use React and TypeScript with plain CSS; shared design tokens are in `app/src/tokens.css`. Match the existing dark visual system and use semantic controls, visible focus styles, accessible labels and reduced-motion support. Keep data mocked in `src/data/`, and put reusable logic and UI in `src/lib/` and `src/components/` respectively. Name components in PascalCase and functions in camelCase.

## Testing Guidelines

Add Vitest tests for meaningful ranking and safety changes in `src/lib/`. A dish that breaks a diner's food rules (a listed allergen or their diet) must never be picked for or shared with that diner, in any mood and including when ingredients are unconfirmed. Check the complete QR-to-order flow manually when changing navigation or state.

## Commits and Pull Requests

No Git history is available in this checkout to establish a commit convention. Use concise, descriptive commit subjects. Pull requests should describe the change and verification, link relevant issues where available, and include screenshots for visual changes.
