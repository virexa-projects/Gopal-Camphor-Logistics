# Profile menu, account details and order history

Today orders are not saved anywhere — tapping "Send order in WhatsApp" only opens WhatsApp. To show a history, each sent order will be saved first.

## 1. Save every sent order

- When the marketing person taps "Send order in WhatsApp", the order is saved: order number (e.g. GK-0001), date and time, who took it, store and outlet, price list, items with quantity and price, coupon and discount, GST, total, remark.
- Saved in this browser only, like the rest of the preview.

## 2. Profile icon and menu (top-left)

- Phone: on the first step, the logo in the top-left becomes a round profile icon with the person's initials. Tapping it opens a menu sliding in from the left:
  - Name, role and phone at the top
  - Account details
  - Order history
  - Expenses
  - Sign out
- The separate Expenses pill and Sign out button in the top bar are removed (now inside the menu).
- Desktop: the same items are added to the left sidebar ("Order history", and the user card opens Account details).

## 3. Account details page

- Read-only: name, phone, email, role, agency, Active status, and the list of permissions they have.
- Note: "To change these details or your password, contact your admin."

## 4. Order history page (separate page)

- List of the person's orders, newest first, grouped by day: order number, store and outlet, item count, total, time.
- Search: order number, store, outlet, product name, remark.
- Filters: date range (Today / Last 7 days / This month / custom From–To), store, city.
- Count and total of what is shown, "Clear filters".
- Same pinned search + Filters button on phone (bottom pop-up), one row on desktop — same look as Expenses.
- Tapping an order opens its full details (side panel on desktop, bottom pop-up on phone) with "Send again in WhatsApp".

## 5. Edit / delete only when admin allows

- Uses the existing "Edit orders" permission in Admin → Team (Admin has it, Marketing person does not by default).
- With permission: in the order details, change quantities, remove items, edit the remark (totals recalculate; prices stay as they were when ordered), or delete the order with confirmation.
- Without permission: details are view-only, no edit/delete buttons.

## Technical details

- New `orders` array in workspace state with `addOrder/updateOrder/deleteOrder`; order lines store unit price + GST snapshot.
- New routes: `/account`, `/orders`. Pure `filterOrders` helper in `src/lib/orders.ts` with tests (date range, store, search by product, order numbering).
- Shared `ProfileMenu` component used by order, expenses, orders and account pages.
- Preview-only: not secure, not shared across phones until a real backend exists.  
  
in the top nav, left top , will the copany ogo will come