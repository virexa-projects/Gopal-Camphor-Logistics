import { spawn } from "node:child_process";
import { networkInterfaces } from "node:os";

// Rule 9: Human-readable developer comments.
// Read port from command line arguments (defaults to 5174).
const port = process.argv[2] || "5174";

/**
 * Finds the local network IPv4 address (e.g. 192.168.x.x)
 * so users can test immediately on mobile via the same Wi-Fi network
 * without depending on external Cloudflare DNS propagation.
 */
function getLocalIp() {
  const nets = networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === "IPv4" && !net.internal) {
        return net.address;
      }
    }
  }
  return "localhost";
}

const localIp = getLocalIp();

console.log(`\n🚀 Starting Cloudflare Tunnel for http://localhost:${port} ...\n`);

// Rule 9: On Windows, use 'cmd.exe /c npx' instead of 'shell: true' to prevent Node DEP0190 warnings.
// Use '--protocol http2' because Cloudflare's default QUIC protocol (UDP) frequently drops
// packets on Indian ISPs (bom11/maa05 edges), causing 'context canceled' socket errors.
const isWin = process.platform === "win32";
const binary = isWin ? "cmd.exe" : "npx";
const args = isWin
  ? ["/c", "npx", "cloudflared", "tunnel", "--protocol", "http2", "--url", `http://localhost:${port}`]
  : ["cloudflared", "tunnel", "--protocol", "http2", "--url", `http://localhost:${port}`];

const p = spawn(binary, args, {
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
    console.log("\n" + "=".repeat(76));
    console.log("  📱 MOBILE FULLSTACK TESTING URLS READY!");
    console.log("=".repeat(76));
    console.log("\n  [OPTION 1] SAME WI-FI NETWORK (Instant & 0% DNS Lag):");
    console.log(`  👉 Home:      http://${localIp}:${port}`);
    console.log(`  👉 Send Step: http://${localIp}:${port}/?step=send&storeId=6ad59f62c59cdcb052ffb8cb`);
    console.log(`  👉 Admin:     http://${localIp}:${port}/admin/orders`);
    console.log("\n  [OPTION 2] PUBLIC CLOUDFLARE TUNNEL (Mobile Data / Remote):");
    console.log(`  👉 Home:      ${url}`);
    console.log(`  👉 Send Step: ${url}/?step=send&storeId=6ad59f62c59cdcb052ffb8cb`);
    console.log(`  👉 Admin:     ${url}/admin/orders`);
    console.log("\n  ⚠️  Notice: Newly generated trycloudflare.com subdomains take 10-25s");
    console.log("      to propagate DNS globally. If you see DNS_PROBE_FINISHED_NXDOMAIN,");
    console.log("      wait 15 seconds and refresh, or use Option 1 (Wi-Fi) above!");
    console.log("=".repeat(76) + "\n");
  }
}

p.stdout.on("data", scanOutput);
p.stderr.on("data", scanOutput);

p.on("exit", (code) => {
  process.exit(code || 0);
});
