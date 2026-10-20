import { spawn } from "node:child_process";

console.log("\n🚀 Starting Cloudflare Tunnel for http://localhost:5173 ...\n");

const p = spawn("npx", ["cloudflared", "tunnel", "--url", "http://localhost:5173"], {
  shell: true,
  stdio: ["inherit", "pipe", "pipe"],
});

let urlFound = false;

function scanOutput(data) {
  const text = data.toString();
  process.stdout.write(text);

  const match = text.match(/https:\/\/[a-zA-Z0-9-]+\.trycloudflare\.com/);
  if (match && !urlFound) {
    urlFound = true;
    const url = match[0];
    console.log("\n" + "=".repeat(72));
    console.log("  📱 MOBILE FULLSTACK TESTING URL READY!");
    console.log(`\n  👉 Home:      ${url}`);
    console.log(`  👉 Send Step: ${url}/?step=send&storeId=6ad59f62c59cdcb052ffb8cb`);
    console.log(`  👉 Admin:     ${url}/admin/orders`);
    console.log("\n  Open this link in your Mobile browser (Chrome / Safari / WhatsApp)");
    console.log("=".repeat(72) + "\n");
  }
}

p.stdout.on("data", scanOutput);
p.stderr.on("data", scanOutput);

p.on("exit", (code) => {
  process.exit(code || 0);
});
