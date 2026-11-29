// Load-tests the static production build served by `vite preview`. Run: npm run build && npm run test:load
import autocannon from "autocannon";
import { spawn } from "node:child_process";
const srv = spawn("npx", ["vite", "preview", "--port", "4173", "--strictPort"], { stdio: "ignore" });
await new Promise(r => setTimeout(r, 3500));
const targets = ["/", "/events", "/events/some-slug", "/admin", "/images/branding/society-logo.webp"];
for (const path of targets) {
  const r = await autocannon({ url: `http://localhost:4173${path}`, connections: 200, duration: 8 });
  console.log(`${path.padEnd(38)} req/s=${Math.round(r.requests.average)}  p50=${r.latency.p50}ms  p99=${r.latency.p99}ms  non2xx=${r.non2xx}  errors=${r.errors}  timeouts=${r.timeouts}`);
}
srv.kill();
