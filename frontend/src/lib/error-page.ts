export function renderErrorPage(): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>This page didn't load</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      :root {
        --err-bg: oklch(0.99 0.004 80);
        --err-fg: oklch(0.2 0.015 55);
        --err-muted: oklch(0.5 0.015 55);
        --err-border: oklch(0.91 0.01 75);
        --err-surface: oklch(1 0 0);
        --err-primary: oklch(0.62 0.16 42);
        --err-primary-fg: oklch(0.99 0.004 80);
      }
      @media (prefers-color-scheme: dark) {
        :root {
          --err-bg: oklch(0.15 0.012 45);
          --err-fg: oklch(0.95 0.008 75);
          --err-muted: oklch(0.7 0.015 65);
          --err-border: oklch(0.27 0.015 45);
          --err-surface: oklch(0.2 0.014 45);
          --err-primary: oklch(0.68 0.16 42);
          --err-primary-fg: oklch(0.15 0.012 45);
        }
      }
      body { font: 15px/1.5 system-ui, -apple-system, sans-serif; background: var(--err-bg); color: var(--err-fg); display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 1.5rem; }
      .card { max-width: 28rem; width: 100%; text-align: center; padding: 2rem; }
      h1 { font-size: 1.25rem; margin: 0 0 0.5rem; }
      p { color: var(--err-muted); margin: 0 0 1.5rem; }
      .actions { display: flex; gap: 0.5rem; justify-content: center; flex-wrap: wrap; }
      a, button { padding: 0.5rem 1rem; border-radius: 0.375rem; font: inherit; cursor: pointer; text-decoration: none; border: 1px solid transparent; }
      .primary { background: var(--err-primary); color: var(--err-primary-fg); }
      .secondary { background: var(--err-surface); color: var(--err-fg); border-color: var(--err-border); }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>This page didn't load</h1>
      <p>Something went wrong on our end. You can try refreshing or head back home.</p>
      <div class="actions">
        <button class="primary" onclick="location.reload()">Try again</button>
        <a class="secondary" href="/">Go home</a>
      </div>
    </div>
  </body>
</html>`;
}
