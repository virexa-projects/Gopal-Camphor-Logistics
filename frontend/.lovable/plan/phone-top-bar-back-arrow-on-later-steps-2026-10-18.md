# Phone top bar: back arrow on later steps

Phone only. Desktop stays as it is.

## Step 1 (choose outlet), the home screen
- Top bar stays the same: GK logo, the person's name with "Field order" under it, the Expenses button and Sign out.
- The person's name replaces "Gopal Karpooram" so they can see who is signed in.

## Step 2 (add products) and Step 3 (send)
- The top bar turns into a simple page header, the way most phone apps work:
  - A round back arrow on the left. On step 2 it goes back to the outlet. On step 3 it goes back to products.
  - The page title in the middle-left ("Add products" / "Send order"), with the store name under it (for example "DMart · Velachery").
  - No logo, name, Expenses or Sign out here, so nothing pulls attention away from taking the order.
- The "Back to products" / "Back to outlet details" text link inside the page is removed on phone, because the arrow at the top does the same job. Desktop keeps it.
- The "STEP 2 OF 3" line stays, so the person still knows how far along they are.

## Expenses screen (phone)
- Same pattern: back arrow on the left goes to New order, with the title "Expenses". Sign out is not shown here.

## Technical details
- `src/routes/index.tsx`: the mobile `<header>` checks `step`. For "details" it shows the brand row with `currentStaff.name` and `<FieldMobileActions />`. Otherwise it shows an ArrowLeft icon button (`aria-label="Back"`, size-10 tap target) that calls `setStep` to the previous step, plus the title and the store line, both truncated. The inline back buttons get `hidden lg:inline-flex`. Scroll to top when the step changes.
- `src/routes/expenses.tsx`: the mobile header becomes a back `Link` to "/" plus the title. `FieldMobileActions` is no longer used there.
- Check with Playwright at 393px on all three steps and Expenses, then at 1280px to confirm desktop is unchanged.
