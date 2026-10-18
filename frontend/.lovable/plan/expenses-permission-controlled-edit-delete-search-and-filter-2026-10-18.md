# Expenses: permission-controlled edit/delete, search and filters

## 1. Edit / delete only with permission
- Add a new permission "Edit expenses" to the Team permission checkboxes.
- Admin role gets it automatically; Marketing person does not (admin can still tick it for a specific person in Team).
- On the Expenses screen, the pencil and delete buttons show only when the signed-in person has this permission. Without it, entries are read-only after saving (they can still add new ones).
- Existing team members are updated: Admins gain the permission, Marketing persons do not.

## 2. Search and filters on the Expenses list
- Search box: matches remark, type and amount.
- Category filter: All / Petrol / Tea / food / Other.
- Date range: From and To dates, plus quick chips (Today, This week, This month).
- A "Clear filters" link and a line showing "X expenses · ₹total" for what is shown.
- Day groups and daily totals follow the filters; empty result shows "No expenses match these filters".

## 3. Phone and desktop
- Desktop: search, category and date range in one row above the list; the add form stays on the right.
- Phone: search full width; a "Filters" button opens a bottom pop-up with category and date range; active filter count shown on the button. No sideways scrolling at 320–393 widths.

## 4. Leftover from last request
- Remove the duplicate divider above Subtotal on the Send step so only the line under the products remains.

## Technical details
- `STAFF_PERMISSIONS` + `ROLE_PERMISSIONS` in workspace-data.tsx; migrate in `normalizeStaff`.
- Pure helper `filterExpenses(list, {query, type, from, to})` in src/lib/expenses.ts with tests (type filter, inclusive date range, search on remark); a test that Marketing person defaults lack "Edit expenses".
- Preview-only: permission checks run in the browser and are not secure until a real backend exists.
- Verify with Playwright at 393 and 1280.
