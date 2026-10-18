# Order-value offers (coupons)

## The idea

Admin creates offers like "Order above ₹60,000 → 5% off". When the marketing person's cart crosses that amount, the order screen shows the offer, and they can apply it before sending. The applied offer and discount go into the WhatsApp message.

## Admin: new "Offers" page

Sidebar, under Catalog: Products, Pricing, **Offers**.

```text
Offers                                           [+ Add offer]
[Search code]  [Status v]
---------------------------------------------------------------
Code       | Minimum order | Discount     | Valid till  | Status
BULK60     | ₹60,000       | 5% (max ₹5k) | 31 Dec 2026 | Active
FESTIVE    | ₹1,00,000     | ₹3,000 flat  | —           | Inactive
```

Add / edit open in the right side panel (same as products and team):

- **Coupon code** (e.g. BULK60, auto-uppercase, must be unique)
- **Short title** shown to staff (e.g. "Bulk order discount")
- **Minimum order value** (₹, before GST)
- **Discount type**: Percent or Flat amount; percent has an optional **maximum discount**
- **Valid from / till** (optional)
- **Applies to agencies**: All agencies or chosen ones
- **Active / Inactive** switch, delete with confirmation

## Marketing person: order flow

1. **While adding products** — the bottom cart bar (and desktop cart column) shows a progress nudge when an offer is close:
  "Add ₹8,500 more to unlock 5% off (BULK60)" with a thin progress bar. This is the goal-gradient effect: a visible target encourages larger orders.
2. **When unlocked** — the nudge turns green: "BULK60 unlocked · Save ₹3,100".
3. **Send step** — an "Offers" card above the total:
  - Eligible offers listed with an **Apply** button (best saving shown first, marked "Best value").
  - Locked offers shown greyed with "Add ₹X more".
  - A "Have a code?" field to type a code manually.
  - Only one offer per order. Applied offer shows with **Remove**.
4. **Totals** — Subtotal → Discount (BULK60) −₹3,100 → GST → Total. Discount applies before GST.
5. If items are removed and the cart drops below the minimum, the offer is removed automatically with a short note: "BULK60 removed — order is below ₹60,000."
6. WhatsApp message includes the code, title and discount amount.

## Rules

- Offer only counts if Active, within its dates, and for the order's agency.
- Discount never exceeds the subtotal or the maximum discount.
- Example data clearly labeled; all stored in this browser only, like the rest of the preview.

## Technical details

- `Coupon` type + `coupons` in workspace state with add/update/delete; older saved workspaces default to `[]`.
- Pure helper `src/lib/coupons.ts`: `isCouponEligible`, `couponDiscount`, `bestCoupon`, `amountToUnlock`; unit tests for threshold (₹59,999 vs ₹60,000), percent cap, flat amount, dates, agency, inactive.
- New `coupon-editor.tsx` side panel; Offers section in `admin.tsx` (table, search, status filter, 12 per page).
- `index.tsx`: applied coupon state, auto-removal on ineligibility, nudge in cart bar/column, Offers card on send step, discount in totals and WhatsApp text.  
  
it only need tos show,  when the ordr os above the avlaue they set, for this rnag e, tehy will set to show this coupo, for another range , they will set to shw that coupon 
- &nbsp;