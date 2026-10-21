# Agent & Engineering Rules

These rules apply universally to both **Frontend** and **Backend** across this repository. Every agent and contributor must strictly follow these instructions:

1. **Always Code Split & Reduce**:
   - Split code into modular, lightweight chunks.
   - Keep bundle sizes, dependency weight, and file complexity as small as possible.

2. **Strict 600-Line File Limit**:
   - Each file must have a maximum of 600 lines.
   - No single file should exceed 600 lines. Extract subcomponents, custom hooks, and helpers into dedicated files when approaching this threshold.

3. **Reusable Components Only**:
   - Always build and reuse modular components. Avoid duplicate markup, duplicate layouts, or copy-pasted UI blocks.

4. **Design System & CSS Theme Colors Only**:
   - Use only colors and tokens defined in the design system / CSS theme (`styles.css` / theme variables).
   - Never introduce ad-hoc arbitrary hex/RGB colors without asking the user for explicit permission first.

5. **No Git Disturbance**:
   - Never stage, unstage, reset, or alter Git status (`git add`, `git reset`, etc.) automatically.
   - Never commit (`git commit`) or push (`git push`) without explicit user instruction.

6. **Check All Responsive Viewports**:
   - Verify every UI screen and component across all standard breakpoints: `xs` (<640px), `sm` (640px), `md` (768px), `lg` (1024px), and `xl` (1280px).

7. **TanStack Query & Zustand (No Direct Axios)**:
   - Use **TanStack Query** for all server-state, API requests, caching, and mutations.
   - Use **Zustand** for global client-side state management.
   - Do not make direct, unmanaged `axios` calls inside components.

8. **Hardened Backend API Security**:
   - Ensure backend APIs are strongly protected against unauthorized third-party access: authentication (JWT/session), authorization, input validation, rate limiting, and CORS restrictions.

9. **Human-Readable Developer Comments**:
   - Write clear, meaningful comments that explain business logic, non-obvious architecture, and edge cases so human developers can easily understand and maintain the code.

10. **High-Performance GET APIs (1M+ Records Scalability)**:
    - GET APIs must remain blazingly fast even with 1M+ database records by using mandatory database indexing, indexed/cursor pagination, field projection, and efficient query plans.

11. **Applies to Both Backend and Frontend**:
    - All rules above are strictly enforced across the entire stack (Frontend and Backend).
