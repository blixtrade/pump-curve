// Print a coin's curve every time it moves, for a while. watchCurve stops by itself once the coin migrates.
//   node examples/watch.js <mint> [seconds=30]
// Uses SOLANA_RPC_URL when set, otherwise the public Solana RPC (polls every 5 s here to stay polite).
import { watchCurve, PUBLIC_RPC } from "../src/index.js";

const mint = process.argv[2] || "G71iRHbh9FYPqVF5zDy3Zb4HRZkJV31Sg2MHpm3tpump";
const seconds = Number(process.argv[3]) || 30;

const stop = watchCurve(mint, (now, before) => {
  const time = new Date().toISOString().slice(11, 19);
  if (now.status === "none") { console.log(`${time}  ${mint} has no pump.fun curve`); stop(); clearTimeout(timer); return; }
  if (now.status === "migrated") { console.log(`${time}  migrated${before ? "" : " already"}: the curve is finished`); clearTimeout(timer); return; }
  const move = before?.marketCapSol != null && now.marketCapSol != null ? ` (${now.marketCapSol >= before.marketCapSol ? "+" : ""}${(now.marketCapSol - before.marketCapSol).toFixed(2)})` : "";
  console.log(`${time}  ${now.marketCapSol?.toFixed(2) ?? "?"} SOL cap${move} · ${now.progressPct}% sold`);
}, { rpcUrl: process.env.SOLANA_RPC_URL || PUBLIC_RPC, intervalMs: 5000, onError: (e) => console.error(`read failed: ${e.message}`) });

const timer = setTimeout(() => { stop(); console.log(`stopped after ${seconds} s`); }, seconds * 1000);
