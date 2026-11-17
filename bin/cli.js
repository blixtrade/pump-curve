#!/usr/bin/env node
// pump-curve <mint> [more mints] [--watch] [--json] [--rpc <url>]
import { readCurves, watchCurve, solUsd, PUBLIC_RPC } from "../src/index.js";

const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); if (i < 0) return false; args.splice(i, 1); return true; };
const value = (name) => { const i = args.indexOf(name); if (i < 0) return null; const v = args[i + 1]; args.splice(i, 2); return v; };
const json = flag("--json"), watch = flag("--watch"), help = flag("-h") || flag("--help");
const rpcUrl = value("--rpc") || process.env.SOLANA_RPC_URL || PUBLIC_RPC;
const mints = args;
if (help || !mints.length) {
  console.log(`pump-curve: a pump.fun coin's bonding curve, read from Solana

  pump-curve <mint> [more mints]     price, market cap, progress, migrated or not
  pump-curve <mint> --watch          print each change until it migrates
  pump-curve <mint> --json           the raw reading

  --rpc <url> or SOLANA_RPC_URL      your RPC (default: the public one, rate limited)

  Made by Blix, the Solana memecoin terminal: https://blixvip.com   Discord: https://discord.gg/grokbot`);
  process.exit(help ? 0 : 1);
}
const money = (n) => (n == null ? "—" : n >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `$${(n / 1e3).toFixed(1)}K` : `$${n.toFixed(0)}`);
const sol = (n, d = 2) => (n == null ? "—" : `${n.toFixed(d)} SOL`);
function line(c, usd) {
  if (c.status === "none") return `${c.mint}  no pump.fun curve (not a pump.fun coin, or not this address)`;
  if (c.status === "migrated") return `${c.mint}  migrated: it trades on a pool now, the curve is finished`;
  if (c.quoteMint) return `${c.mint}  on its curve, priced in another token (${c.quoteMint.slice(0, 6)}…): ${c.progressPct}% sold`;
  return `${c.mint}  ${sol(c.marketCapSol)} cap${usd ? ` (${money(c.marketCapSol * usd)})` : ""} · ${c.progressPct}% of the curve sold · migrates at ${sol(c.migrationMarketCapSol, 0)}${usd ? ` (${money(c.migrationMarketCapSol * usd)})` : ""}`;
}
try {
  const usd = json ? null : await solUsd();
  if (watch) {
    console.error(`watching ${mints[0]} (Ctrl+C to stop) · full chart and holders: https://blixvip.com/#/coin/${mints[0]}`);
    watchCurve(mints[0], (c) => console.log(json ? JSON.stringify(c) : `${new Date().toISOString().slice(11, 19)}  ${line(c, usd)}`), { rpcUrl, onError: (e) => console.error(e.message) });
  } else {
    const curves = await readCurves(mints, { rpcUrl });
    if (json) console.log(JSON.stringify(curves.length === 1 ? curves[0] : curves, null, 2));
    else { for (const c of curves) console.log(line(c, usd)); console.log(`\nLive chart, holders and known wallets: ${curves[0].blix}`); }
  }
} catch (e) { console.error(e.message); process.exit(1); }
