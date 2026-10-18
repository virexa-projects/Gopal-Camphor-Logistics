# Desktop Expenses page redesign (mobile unchanged)

## What changes on desktop
1. **Header row**: page title on the left, a primary **"+ Add expense"** button on the right. The always-visible right-side form is removed; the list uses the full width.
2. **Add / Edit pop-up**: clicking "Add expense" (or the pencil on a row, for people allowed to edit) opens a centered dialog with the same fields — Type, Amount, Date, Remark, Bill photo — and Cancel / Save buttons pinned at the bottom.
3. **Summary**: replace the 4 big cards with one compact strip: Today · This month · Petrol (month) · Tea / food (month) · Other (month), separated by dividers, smaller and quieter.
4. **Search + filters in one toolbar row** (same style as admin tables): search box, Category dropdown (All / Petrol / Tea / food / Other), Date dropdown (Today / Last 7 days / This month / Custom range with From–To), and a "Clear" link when filters are active. Sticky on scroll.
5. **Proper table** instead of cards: columns Date · Type (icon + label) · Remark · Bill (photo thumbnail/icon) · Amount (right-aligned) · Actions (pencil/trash, only when permitted). Header with result count and filtered total, 12 rows per page with pagination, matching the other tables. Empty state with an "Add expense" button.

## Mobile
No change: cards, bottom filter sheet, fixed bottom "Add expense" bar and bottom-sheet form stay as they are.

## Technical details
- `src/routes/expenses.tsx`: drop the `lg:grid` two-column layout and `<aside>` form; render a desktop-only (`hidden lg:block`) table + toolbar; mobile list kept under `lg:hidden`.
- Reuse the existing add/edit Radix dialog; switch its content class on `lg:` to a centered `max-w-lg` dialog (same pattern as the searchable picker).
- Reuse existing `filterExpenses` and permission checks; no logic changes. Existing tests stay green.
