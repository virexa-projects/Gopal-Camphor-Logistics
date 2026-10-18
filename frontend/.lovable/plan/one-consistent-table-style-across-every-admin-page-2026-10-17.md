# One consistent table style across every admin page

Right now the six admin tables (Products, Pricing, Offers, Stores, Team, Expenses) don't match. Their padding, borders, row height, filter bars, counts, totals and page buttons all differ a little. This plan makes all of them look and work the same.

## What every table will share
1. **Toolbar row above the table:** search on the left and filters on the right, all the same height. On phones it stacks.
2. **Summary line:** the count on the left (e.g. "12 of 40 prices"). On the right, the total where there is one, such as the Expenses total. It always uses the same position, size and boldness.
3. **Table box:** the same rounded border, header colour, header text size, row height, spacing and divider lines. Rows highlight lightly when hovered or opened.
4. **Numbers:** amounts, prices and GST are right-aligned in the same bold style, so totals and money read the same on every page.
5. **Actions column:** edit, delete and show/hide icons have the same size, spacing and position (far right).
6. **Empty state:** the same icon, title and one-line hint, inside the table.
7. **Pagination footer:** "Page 1 of 3" with Previous and Next buttons, the same on every page. 12 rows per page everywhere.
8. **Phone:** the table scrolls sideways inside its box. The page itself never scrolls sideways.

## Pages updated
Products, Pricing, Offers, Stores, Team and Expenses. The data and editing panels stay the same; only how the tables look and line up changes.

## Technical details
- New `src/components/admin-table.tsx` with shared building blocks: `TableToolbar`, `TableSummary` (count + optional total), `TableShell`, `TableHeader`, `TableRow`, `TableEmpty` and `TablePager`. Each table passes its own column layout.
- Replace the hand-built header and row markup in `admin.tsx` and `admin-expenses.tsx` with these pieces.
- Verify with Playwright: screenshot each section at 1280px and 393px wide, and check nothing scrolls sideways.
