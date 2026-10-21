# Frontend & Universal Agent Rules

All development must strictly adhere to the universal project guidelines:

1. **Always Code Split & Reduce**: Split code into modular chunks, keep bundles small and eliminate dead code.
2. **600 Lines Max Limit**: Every file must be under 600 lines. Split into sub-components, custom hooks, or utilities when nearing this limit.
3. **Reusable Components Only**: Always build and consume reusable components instead of duplicating code.
4. **Theme & CSS Colors Only**: Use colors defined in the CSS design system / theme. Ask user permission before introducing any new/custom color.
5. **No Git Disturbance**: Do not stage, unstage, commit, or push to git without explicit user request.
6. **Responsive Check**: Always check xs, sm, md, lg, and xl responsive breakpoints.
7. **TanStack Query & Zustand**: Use TanStack Query for server state/fetching and Zustand for global client state. Never use direct axios calls in components.
8. **Secure Backend APIs**: Ensure backend APIs are properly authenticated, authorized, validated, and restricted from unauthorized third-party access.
9. **Human-Readable Comments**: Add clear comments explaining complex logic, edge cases, and the "why" for human developers.
10. **High-Performance GET APIs (1M+ Records)**: Indexing, pagination, and projection are required so queries scale smoothly to 1M+ records.
11. **Applies to Both Backend & Frontend**: These rules govern all frontend and backend code in this repository.

---

## Workspace Specific Conventions
- Keep the catalog and administration as a browser-only prototype with clearly labeled example data; external order delivery and staff permissions require real client configuration and a secured backend.
- Keep field order entry at `/` and its focused catalog/staff configuration at `/admin`, sharing the same preview workspace state so both screens reflect each other's edits.
- Derive store names and outlet address choices from the existing directory rather than duplicate records; isolate city/name filtering in a tested helper to keep field selection consistent with admin edits.
- Field selection uses a shared accessible searchable bottom-dialog control; city and agency options derive only from editable outlet and price records so deleted masters cannot remain selectable. Use a reusable master editor with delete confirmation for browser-preview catalog maintenance.
- Keep order-step state shared across responsive layouts; desktop uses a collapsible navigation sidebar and sticky outlet/cart column while smaller screens keep the single-column flow, avoiding duplicated order logic. Keep desktop navigation in a focused presentational component so layout changes do not alter ordering behavior.
- Keep product gallery interaction in a browser-safe presentational component; resolve optional gallery photos with a primary-image fallback so older preview records stay usable.
- Prices resolve most-specific-first (district+agency → district → state+agency → state) via resolveProductPrice; never guess another agency's/state's price, show "Price not set" instead. One per-product ProductPricesPanel (editable rows, save once via diffPriceRows) serves the Pricing page and the product editor.
