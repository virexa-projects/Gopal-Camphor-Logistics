<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep the catalog and administration as a browser-only prototype with clearly labeled example data; external order delivery and staff permissions require real client configuration and a secured backend.
- Keep field order entry at `/` and its focused catalog/staff configuration at `/admin`, sharing the same preview workspace state so both screens reflect each other's edits.
- Derive store names and outlet address choices from the existing directory rather than duplicate records; isolate city/name filtering in a tested helper to keep field selection consistent with admin edits.
- Field selection uses a shared accessible searchable bottom-dialog control; city and agency options derive only from editable outlet and price records so deleted masters cannot remain selectable. Use a reusable master editor with delete confirmation for browser-preview catalog maintenance.
- Keep order-step state shared across responsive layouts; desktop uses a collapsible navigation sidebar and sticky outlet/cart column while smaller screens keep the single-column flow, avoiding duplicated order logic. Keep desktop navigation in a focused presentational component so layout changes do not alter ordering behavior.
- Keep product gallery interaction in a browser-safe presentational component; resolve optional gallery photos with a primary-image fallback so older preview records stay usable.
- Prices resolve most-specific-first (district+agency → district → state+agency → state) via resolveProductPrice; never guess another agency's/state's price, show "Price not set" instead. One per-product ProductPricesPanel (editable rows, save once via diffPriceRows) serves the Pricing page and the product editor.
