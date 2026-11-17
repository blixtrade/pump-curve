// One pump.fun coin's bonding curve: price, market cap, progress, migrated or not. One RPC call.
//   node examples/basic.js [mint]
// Uses SOLANA_RPC_URL when set, otherwise the public Solana RPC (which serves this call).
import { readCurve, PUBLIC_RPC } from "../src/index.js";

const mint = process.argv[2] || "DxYWLXgKJpQmfhTG7ikK6oX6oDhxMhN5wCs5BJekpump";
const rpcUrl = process.env.SOLANA_RPC_URL || PUBLIC_RPC;

try {
  const c = await readCurve(mint, { rpcUrl });
  console.log(`${c.mint}  status: ${c.status}  curve account: ${c.curve}  slot: ${c.slot}`);
  if (c.status === "curve" && c.priceSol != null) {
    console.log(`price ${c.priceSol.toExponential(3)} SOL · market cap ${c.marketCapSol.toFixed(2)} SOL · ${c.progressPct}% sold · migrates at ${c.migrationMarketCapSol.toFixed(0)} SOL`);
  } else if (c.status === "curve") {
    console.log(`on its curve, priced in another token (${c.quoteMint}) · ${c.progressPct}% sold`);
  }
  if (c.exists) console.log(`creator ${c.creator ?? "(not stored on this account)"}`);
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
