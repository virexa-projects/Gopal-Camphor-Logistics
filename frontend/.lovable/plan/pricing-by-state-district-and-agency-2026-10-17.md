# Pricing by state, district and agency

## Where pricing lives (recommendation)
Both places, each with a clear job:

1. **Pricing page (main place)**: one table for all products. This is where the price team works day to day.
2. **Inside the product editor (quick view)**: a "Prices" section listing only that product's prices, with "Add price". When you are already editing a product, you don't have to jump to another page.

Both show the same price records, so a change made in one place appears in the other.

## Pricing page layout
```text
[Search product]  [State v]  [District v]  [Agency v]      [+ Add price]
-----------------------------------------------------------------------
Product        | State      | District    | Agency          | Price | GST | (edit)
Camphor 50g    | Tamil Nadu | Coimbatore  | Coimbatore agcy | 275   | 18% |
Camphor 50g    | Tamil Nadu | All         | All agencies    | 290   | 18% |
-----------------------------------------------------------------------
Page 1 of 5 · showing 12 of 54
```
- Filters at the top, 12 rows per page, the same pattern as the Stores page.
- "Add price" and "edit" open the side panel: product, state, district (or "All districts"), agency (or "All agencies"), price, GST.
- The side panel warns you if the same product, state, district and agency combination already exists, so you don't end up with duplicate prices.

## Which price the marketing person gets
The most specific match wins, in this order:
1. State + district + agency
2. State + district, all agencies
3. State, all districts + agency
4. State, all districts, all agencies

If nothing matches, the product shows "Price not set" and cannot be added to the cart. A missing price is never guessed.

## District comes from the store
- Stores get a **District** field (in the side panel, the Stores table and the filter).
- On order entry, district is taken automatically from the chosen store address. The marketing person doesn't pick it.

## Technical details
- `Store.district` and `RegionalPrice.district` (`"All districts"` default); `normalize` older records.
- `resolveProductPrice(prices, productId, state, district, agency)` with the 4-level priority; tests for each level, the no-match case, and duplicate detection.
- New `price-editor.tsx` side panel, reused on the Pricing page and in `product-editor.tsx`.
- Stores editor gains district; `index.tsx` passes `outlet.district`.
