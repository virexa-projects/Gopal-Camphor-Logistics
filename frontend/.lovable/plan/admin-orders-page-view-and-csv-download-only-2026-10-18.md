# Admin Orders page (view and CSV download only)

## What the admin gets
- New **Orders** item in the Admin side nav (next to Expenses).
- **Table of all orders** from every marketing person, same style as the other admin tables: Order no., Date, Staff, Store and address, City, Items, Order total. Count and total on top, 12 rows per page.
- **Search and filters** in one row: search (order no., store, staff, remark), Staff, City, Store, Date (Today / Last 7 days / This month / Custom range), Clear.
- **Download CSV (all)** button at the top right. It downloads every order that matches the current filters, one row per product line, with order details repeated so the file works in Excel.
- **View an order**: clicking a row opens a side panel showing outlet, staff, products with qty, price and GST, coupon, totals and remark, with a **Download CSV** button for that one order.
- No status changes, edit or delete. View and download only.

## Note
Orders are still saved only in the browser where they were sent, so admin will see orders sent from the same device until a shared backend is set up.

## Technical details
- New `src/components/admin-orders.tsx`, rendered when `section === "Orders"` in `src/routes/admin.tsx`; add "Orders" to `AdminSection` and the nav.
- Reuse the existing `filterOrders` helper in `src/lib/orders.ts`, adding a staff filter. Add `ordersToCsv(orders)` with proper CSV escaping. Browser Blob download.
- Tests: CSV has one row per line item, escapes commas and quotes, and the staff filter works.
