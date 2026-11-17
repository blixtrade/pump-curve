// pump-curve: read a pump.fun coin's bonding curve straight from Solana. Price, market cap, how far along the curve
// it is, and whether it has migrated, from one RPC call and no API key. No dependencies. Node 20+.
//
// A small, open piece of what powers Blix (https://blixvip.com), the Solana memecoin terminal.
import { b58encode, pubkey, findProgramAddress } from "./solana.js";

export const PUMP_PROGRAM = "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P";
export const PUBLIC_RPC = "https://api.mainnet-beta.solana.com";
const SYSTEM = "11111111111111111111111111111111";
// A standard pump.fun curve starts with 1,073,000,000 virtual tokens; what has been sold is that less what is left.
const START_VIRTUAL_TOKENS = 1_073_000_000;

/** The address of a coin's bonding-curve account. Pure: no network. */
export function curveAddress(mint) {
  return findProgramAddress([Buffer.from("bonding-curve"), pubkey(mint)], PUMP_PROGRAM)[0];
}

/**
 * Decode a bonding-curve account's data.
 * Layout: 8-byte tag, then u64 virtual tokens, u64 virtual SOL, u64 real tokens, u64 real SOL, u64 total supply,
 * a "complete" byte, and on newer accounts the creator's address.
 */
export function decodeCurve(data) {
  const b = Buffer.isBuffer(data) ? data : Buffer.from(data, "base64");
  if (b.length < 49) throw new Error("too short to be a pump.fun bonding curve");
  const u64 = (at) => b.readBigUInt64LE(at);
  const virtualTokens = Number(u64(8)) / 1e6, virtualSol = Number(u64(16)) / 1e9, realTokens = Number(u64(24)) / 1e6, realSol = Number(u64(32)) / 1e9, totalSupply = Number(u64(40)) / 1e6;
  const complete = b[48] !== 0;
  const creator = b.length >= 81 ? b58encode(b.subarray(49, 81)) : null;
  // Some newer curves are priced in a token other than SOL; their reserves are then in that token's units.
  const quote = b.length >= 115 ? b58encode(b.subarray(83, 115)) : SYSTEM;
  const quoteMint = quote === SYSTEM ? null : quote;
  const priced = !complete && !quoteMint && virtualTokens > 0 && virtualSol > 0;
  const priceSol = priced ? virtualSol / virtualTokens : null;
  const sold = Math.max(0, START_VIRTUAL_TOKENS - virtualTokens);
  // Where the curve ends: the virtual tokens left once every real token is sold, at the same constant product.
  const endTokens = virtualTokens - realTokens;
  const migrationMarketCapSol = priced && endTokens > 0 ? ((virtualSol * virtualTokens) / (endTokens * endTokens)) * (totalSupply || 1e9) : null;
  return {
    complete, creator, quoteMint,
    virtualTokens, virtualSol, realTokens, realSol, totalSupply,
    priceSol,
    marketCapSol: priced ? priceSol * (totalSupply || 1e9) : null,
    // 0-100: the share of the curve's tokens already bought. 100 once it has completed.
    progressPct: complete ? 100 : sold + realTokens > 0 ? Math.min(100, +((sold / (sold + realTokens)) * 100).toFixed(2)) : null,
    migrationMarketCapSol,
  };
}

async function rpc(rpcUrl, method, params, { fetch: fetchFn = globalThis.fetch, timeoutMs = 10_000 } = {}) {
  let res;
  try { res = await fetchFn(rpcUrl, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(timeoutMs) }); }
  catch (e) { throw new Error(e?.name === "TimeoutError" ? "the RPC did not answer in time" : "the RPC could not be reached"); }
  if (res.status === 429) throw new Error("the RPC is rate limiting this address (429): wait, or set your own RPC URL");
  if (!res.ok) throw new Error(`the RPC answered ${res.status}`);
  const j = await res.json();
  if (j.error) throw new Error(j.error.message || "RPC error");
  return j.result;
}

/**
 * Read up to 100 coins' curves in one RPC call.
 * @returns {Promise<Array<object>>} one entry per mint, in order: { mint, curve, exists, ...decodeCurve(), slot, status, blix }.
 *   status: "curve" (still on its bonding curve), "migrated" (completed: it trades on a pool now) or "none"
 *   (no pump.fun curve at that address: not a pump.fun coin, or the address is wrong).
 */
export async function readCurves(mints, { rpcUrl = PUBLIC_RPC, commitment = "confirmed", ...net } = {}) {
  if (!Array.isArray(mints) || !mints.length) return [];
  if (mints.length > 100) throw new Error("at most 100 coins per call");
  const curves = mints.map(curveAddress);
  const r = await rpc(rpcUrl, "getMultipleAccounts", [curves, { encoding: "base64", commitment }], net);
  return mints.map((mint, i) => {
    const a = r?.value?.[i];
    const base = { mint, curve: curves[i], slot: r?.context?.slot ?? null, blix: `https://blixvip.com/#/coin/${mint}` };
    if (!a || a.owner !== PUMP_PROGRAM) return { ...base, exists: false, status: "none" };
    const d = decodeCurve(a.data[0]);
    return { ...base, exists: true, status: d.complete ? "migrated" : "curve", ...d };
  });
}
/** One coin's curve. */
export const readCurve = async (mint, options) => (await readCurves([mint], options))[0];

/** SOL's price in dollars from CoinGecko's free endpoint, or null if it cannot be had. For turning SOL figures into dollars. */
export async function solUsd({ fetch: fetchFn = globalThis.fetch, timeoutMs = 6000 } = {}) {
  try {
    const r = await fetchFn("https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd", { signal: AbortSignal.timeout(timeoutMs) });
    const usd = (await r.json())?.solana?.usd;
    return usd > 0 ? usd : null;
  } catch { return null; }
}

/**
 * Poll a coin's curve and call back when it moves.
 * @param {string} mint
 * @param {(now: object, before: object|null) => void} onChange  Called on the first read and whenever the reserves or status change.
 * @param {object} [options]  intervalMs (default 2000), onError, plus readCurves' options. Stops by itself once the coin has migrated.
 * @returns {() => void} stop
 */
export function watchCurve(mint, onChange, { intervalMs = 2000, onError = null, ...options } = {}) {
  let before = null, stopped = false, timer = null;
  const turn = async () => {
    if (stopped) return;
    try {
      const now = await readCurve(mint, options);
      if (stopped) return;
      if (!before || now.status !== before.status || now.virtualSol !== before.virtualSol || now.virtualTokens !== before.virtualTokens) { const was = before; before = now; onChange(now, was); }
      if (now.status === "migrated") { stopped = true; return; }
    } catch (e) { try { onError?.(e); } catch {} }
    if (!stopped) { timer = setTimeout(turn, intervalMs); }
  };
  turn();
  return () => { stopped = true; clearTimeout(timer); };
}

export { isOnCurve, findProgramAddress, b58decode, b58encode } from "./solana.js";
