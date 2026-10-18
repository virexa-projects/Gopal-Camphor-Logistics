# Price many regions for one product, in one panel

## The problem
Today every new state, district or agency price means: close the panel, click "Add price", pick the product again, and fill everything in again. For a product sold in 5 states, that's 5 round trips. Wrong UX.

## The fix: one panel per product, with all of its prices
Clicking any row (or "Add price") opens **Prices · Camphor tablets**: every price for that product listed as editable rows in one side panel.

```text
Prices · Camphor tablets (1 jar)                         [x]
-----------------------------------------------------------
State         District        Agency          Price   GST
[Tamil Nadu]  [All districts] [All agencies]  [180]   [0%]  [copy] [trash]
[Tamil Nadu]  [Coimbatore]    [All agencies]  [170]   [0%]  [copy] [trash]
[Kerala]      [All districts] [All agencies]  [   ]   [0%]  [copy] [trash]   <- new row
-----------------------------------------------------------
[+ Add another price]
                                       [Cancel]  [Save 3 prices]
```

- **+ Add another price** adds a blank row right below. It copies the last row's state and GST, so you usually only change one field.
- **Copy** on a row duplicates it, e.g. to give the same price to another district.
- **Trash** removes a row. Nothing is saved until you press Save.
- **One Save** stores every change together. The button shows how many prices will be saved.
- If two rows have the same state, district and agency, both rows are highlighted and Save is blocked until you fix it. A row with an empty price is also highlighted.
- On a phone, each row becomes a small stacked card (state and district on one line, agency, then price and GST).

## Where it opens
- **Pricing page**: clicking a row opens that product's panel. "Add price" asks you to pick a product first, then shows its panel.
- **Product editor → Prices**: "Manage prices" opens the same panel. The same panel is used everywhere.

## Pricing table
- Unchanged. It still shows one line per price, with the same filters.

## Technical details
- New `product-prices-panel.tsx`: local draft rows `{ key, id?, state, district, agency, amount, gstRate }`; diff on save → `addPrice` / `updatePrice` / `deletePrice`.
- Pure helper `validatePriceRows(rows)` returns duplicate and empty row keys; unit tests for duplicate detection (case-insensitive), empty price, and the save diff.
- Replaces the single-price `PriceEditor` usage on the Pricing page and in `ProductPriceList`. The price resolution logic is unchanged.
