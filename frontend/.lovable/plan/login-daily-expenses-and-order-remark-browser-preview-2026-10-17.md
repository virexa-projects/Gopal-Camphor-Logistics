# Login, daily expenses and order remark (browser preview)

## What the marketing person gets
1. **Login screen** (`/login`): phone number + password (show/hide), checked against the Team list. Only **Active** people can sign in. Clear error for a wrong number/password or an inactive account. After login they land on New order; their name and a Sign out button show in the sidebar (desktop) and top bar (phone). Opening the order or expenses screen without login sends them to the login screen.
2. **Expenses** (`/expenses`, new item in the sidebar and phone top bar):
   - "Add expense" opens a bottom popup on phone, side panel on desktop.
   - Fields: type (Petrol, Tea / food, Other — big tap chips), amount (₹), date (defaults to today), remark (optional; required when type is Other), optional bill photo.
   - List grouped by day with a daily total at the top of each day; edit or delete their own entries.
3. **Order remark**: an optional "Remark for sales team" box on the Send step (e.g. "Deliver before Monday"). Included in the WhatsApp message only when filled.

## What admin gets
- New **Expenses** page under Field team (view only): table of date, person, type, amount, remark, bill photo; filters for person, type and date range; total of the filtered rows; 12 per page like other tables.
- The logged-in person is recorded on each order's WhatsApp message ("Taken by").

## Honest limits
- Preview login only: passwords live in this browser, not secure, not shared across phones. Real login needs the secured backend later.
- The admin page is not locked by login in this version (unchanged); say the word to gate it to Admin role.

## Technical details
- `workspace-data.tsx`: add `expenses: Expense[]` (id, staffId, type, amount, date, remark?, photo?, createdAt) with add/update/delete, persisted in the workspace JSON; `currentStaffId` session in localStorage, read in `useEffect`.
- `src/lib/preview-auth.ts`: `authenticateStaff(staff, phone, password)` (normalised phone, Active only) — tested.
- `src/lib/expenses.ts`: `groupExpensesByDay`, `expenseTotal`, `validateExpense` (Other needs remark, amount > 0) — tested.
- Routes: `login.tsx`, `expenses.tsx`; order screen redirects to `/login` client-side when no session. Admin `Expenses` section in `admin.tsx`.
- Remark state in `index.tsx`, appended to the WhatsApp text.
- Verify with Playwright at 393 and 1280 widths: login, add expense, admin view, remark in message.
