# Engineering & Agent Guidelines

These rules apply universally to both **Frontend** and **Backend** across this repository. Every agent, developer, and automated tool must strictly adhere to these 11 core principles:

## 1. Code Splitting & Reduction
- Always code-split dynamically and break modules into lightweight, focused chunks.
- Keep bundle size, memory footprint, and cyclomatic complexity minimal.
- Avoid large monolithic bundles; extract utilities, hooks, and helpers into separate files.

## 2. File Length Limit (Max 600 Lines)
- **Maximum 600 lines per file**: No single file should ever exceed 600 lines of code.
- If a file approaches ~500–600 lines, immediately refactor and decompose it into sub-components, custom hooks, controllers, or service utilities.

## 3. Reusable Components Only
- Always create and consume modular, reusable components.
- Do not duplicate UI logic, layouts, tables, dialogs, form controls, or cards across multiple places.
- Keep shared UI components inside reusable UI component libraries (e.g., `components/ui/` or `components/shared/`).

## 4. Strict Design System & Theme Colors
- Always use predefined CSS variables, theme tokens, and Tailwind utility classes defined in the design system (`styles.css` / theme config).
- **Zero ad-hoc / arbitrary colors**: Never introduce arbitrary hex codes (e.g. `#1a2b3c`), RGB values, or unapproved colors.
- If an extra or custom color is needed, **ask the user for explicit permission first**.

## 5. Git Staging, Commit & Push Non-Interference
- **Do not disturb Git staging or unstaged files**: Never run `git add`, `git reset`, `git checkout`, or stash modifications unless the user explicitly requests it.
- **Do not commit or push**: Never run `git commit` or `git push` automatically. Always leave version control actions to the user or ask for explicit confirmation.

## 6. Comprehensive Responsive Design Across All Breakpoints
- Every screen, modal, table, and component must be responsive and tested across all standard viewport tiers:
  - `xs` (< 640px)
  - `sm` (≥ 640px)
  - `md` (≥ 768px)
  - `lg` (≥ 1024px)
  - `xl` (≥ 1280px)
- Ensure touch-friendly UI for mobile field agents and full-featured desktop dashboards for admins.

## 7. TanStack Query & Zustand (No Direct Axios)
- **Frontend Network & Server State**: Always use **TanStack Query** (`@tanstack/react-query`) for fetching, caching, invalidation, and server mutations.
- **Client State**: Use **Zustand** for client-side and global app state management.
- **No Direct Axios**: Do not make standalone `axios` calls directly inside components. All API requests must be orchestrated via TanStack Query hooks and structured API client functions.

## 8. Hardened Backend API Security
- Backend APIs must be robustly secured to prevent unauthorized third-party access:
  - Enforce strict authentication (JWT / session) and role-based access control (RBAC).
  - Implement request validation (e.g., Zod / schema validation), sanitized inputs to prevent injection attacks.
  - Implement rate limiting, CORS policies, secure headers, and sensitive route protection.
  - Never expose private keys, credentials, or unprotected database queries to public routes.

## 9. Human-Readable Developer Comments
- Code must have clean, human-understandable documentation and comments.
- Focus comments on the **"why"**, business logic rationale, architectural decisions, and edge-case handling rather than restating obvious syntax.
- Write maintainable, self-documenting code with meaningful names.

## 10. High-Performance GET APIs (1M+ Record Scalability)
- GET endpoints must always be optimized for high throughput and sub-second response times:
  - Mandatory database indexing on query filters, foreign keys, and sorting fields.
  - Strict pagination (cursor-based or efficient indexed offset pagination) with reasonable `limit` caps — never fetch unbounded datasets.
  - Use field projection (select only required columns), efficient joins, and caching where appropriate so querying 1,000,000+ records remains lightning fast.

## 11. Universal Application (Frontend & Backend)
- All the above rules apply strictly to **both Frontend and Backend** development in this repository.
