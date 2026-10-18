# Team: two roles, clear status

## What "Invitation draft" means today
It is a placeholder label. It means "this person was saved in the preview but hasn't been invited or signed in yet". It does nothing on its own, so it confuses people. We'll replace it.

## Changes
1. **Only two roles**
   - **Admin**: full access to the admin setup (products, pricing, stores, team) and order entry.
   - **Marketing person**: order entry only (select outlet, add products, send order).
   - Remove "Agency lead" and "Catalog admin".
2. **Permissions follow the role**
   - When you pick a role, its permission boxes are ticked for you (Admin = all, Marketing person = Create orders + View catalog).
   - Boxes can still be adjusted per person if needed.
3. **Simple status instead of "Invitation draft"**
   - **Active** / **Inactive** switch in the side panel and in the table. Inactive = cannot log in (once real login exists).
   - New people start as Active.
4. **Older saved records**: any old role becomes Marketing person (or Admin if it was Administrator); "Invitation draft" becomes Active.

## Technical details
- `workspace-data.tsx`: StaffMember role = "Admin" | "Marketing person"; status = "Active" | "Inactive"; `ROLE_PERMISSIONS` map; `normalizeStaff` migrates old values.
- `team-member-editor.tsx`: two-option role picker (segmented cards), auto-fill permissions on role change, status switch.
- `admin.tsx` Team table: show role + Active/Inactive badge.
- Add tests for role defaults and old-record migration.
