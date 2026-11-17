// Several coins in a single RPC call (up to 100). A mint that is not a pump.fun coin comes back as "none".
//   node examples/many.js [mint ...]
// Uses SOLANA_RPC_URL when set, otherwise the public Solana RPC.
import { readCurves, PUBLIC_RPC } from "../src/index.js";

const mints = process.argv.slice(2);
if (!mints.length) mints.push(
  "DxYWLXgKJpQmfhTG7ikK6oX6oDhxMhN5wCs5BJekpump",
  "G71iRHbh9FYPqVF5zDy3Zb4HRZkJV31Sg2MHpm3tpump",
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",   // USDC: not a pump.fun coin
);

try {
  const curves = await readCurves(mints, { rpcUrl: process.env.SOLANA_RPC_URL || PUBLIC_RPC });
  for (const c of curves) {
    const detail = c.status === "curve" ? `${c.marketCapSol?.toFixed(1) ?? "?"} SOL cap, ${c.progressPct}% sold` : c.status === "migrated" ? "finished its curve" : "no pump.fun curve";
    console.log(`${c.mint.padEnd(44)}  ${c.status.padEnd(8)}  ${detail}`);
  }
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
