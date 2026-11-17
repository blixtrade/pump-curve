// Type declarations for pump-curve. Hand-written; they describe src/index.js.

/** The pump.fun program: `6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P`. */
export declare const PUMP_PROGRAM: "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P";
/** The public Solana mainnet RPC, the default `rpcUrl`. It serves `getMultipleAccounts`. */
export declare const PUBLIC_RPC: "https://api.mainnet-beta.solana.com";

/** A decoded bonding-curve account. Token amounts are in whole tokens (6 decimals applied), SOL amounts in SOL. */
export interface CurveData {
  /** True once the curve has finished (the coin migrated to a pool). */
  complete: boolean;
  /** The wallet that launched the coin; `null` on older accounts that do not store it. */
  creator: string | null;
  /** The quote token's mint when the curve is priced in something other than SOL, else `null`. */
  quoteMint: string | null;
  virtualTokens: number;
  virtualSol: number;
  realTokens: number;
  realSol: number;
  totalSupply: number;
  /** Price of one token in SOL; `null` when complete, quoted in another token, or the reserves are empty. */
  priceSol: number | null;
  /** `priceSol` times total supply (1e9 when the account says 0); `null` when `priceSol` is. */
  marketCapSol: number | null;
  /** 0–100, two decimals: share of the curve's tokens already bought. 100 when complete; `null` if it cannot be worked out. */
  progressPct: number | null;
  /** The market cap at which the curve completes; `null` when not priced. */
  migrationMarketCapSol: number | null;
}

interface CurveBase {
  mint: string;
  /** The bonding-curve account address (derived from the mint). */
  curve: string;
  /** Context slot of the RPC answer, or `null`. */
  slot: number | null;
  /** The coin's page on Blix. */
  blix: string;
}

/** No pump.fun curve at the derived address: not a pump.fun coin, or the wrong mint. */
export interface NoCurve extends CurveBase {
  exists: false;
  status: "none";
}

/** A coin with a bonding-curve account owned by the pump.fun program. */
export interface FoundCurve extends CurveBase, CurveData {
  exists: true;
  /** `"curve"` while trading on the curve, `"migrated"` once complete. */
  status: "curve" | "migrated";
}

export type CurveReading = NoCurve | FoundCurve;

export interface ReadOptions {
  /** JSON-RPC HTTP endpoint. Default: `PUBLIC_RPC`. */
  rpcUrl?: string;
  /** Default `"confirmed"`. */
  commitment?: "processed" | "confirmed" | "finalized";
  /** A fetch to use instead of the global one (tests, proxies). */
  fetch?: typeof globalThis.fetch;
  /** Request timeout in milliseconds. Default 10000. */
  timeoutMs?: number;
}

export interface WatchOptions extends ReadOptions {
  /** Time between reads in milliseconds. Default 2000. */
  intervalMs?: number;
  /** Called with each failed read. Without it, failures are skipped silently and polling continues. */
  onError?: ((error: Error) => void) | null;
}

/** The address of a coin's bonding-curve account. Pure. Throws on an invalid address. */
export declare function curveAddress(mint: string): string;

/** Decode a bonding-curve account's data (raw bytes, or the base64 string the RPC returns). Throws if shorter than 49 bytes. */
export declare function decodeCurve(data: Uint8Array | string): CurveData;

/** Read up to 100 coins' curves in one `getMultipleAccounts` call. Results are in the order given. An empty or non-array input resolves to `[]`. */
export declare function readCurves(mints: string[], options?: ReadOptions): Promise<CurveReading[]>;

/** One coin's curve. */
export declare function readCurve(mint: string, options?: ReadOptions): Promise<CurveReading>;

/** SOL's price in US dollars from CoinGecko's free endpoint, or `null` when it cannot be had. Never rejects. */
export declare function solUsd(options?: { fetch?: typeof globalThis.fetch; timeoutMs?: number }): Promise<number | null>;

/**
 * Poll a coin's curve and call back on the first read and whenever the status or virtual reserves change.
 * Stops by itself once the coin has migrated. Returns a function that stops it.
 */
export declare function watchCurve(
  mint: string,
  onChange: (now: CurveReading, before: CurveReading | null) => void,
  options?: WatchOptions,
): () => void;

/** Whether 32 bytes are a point on the ed25519 curve. False for any other length. */
export declare function isOnCurve(bytes: Uint8Array): boolean;
/** The program-derived address for these seeds, as `[address, bump]`. Throws if no bump works. */
export declare function findProgramAddress(seeds: Uint8Array[], programId: string | Uint8Array): [string, number];
/** Base58 to bytes (a Node `Buffer`). Throws `not a base58 address` on a bad character. */
export declare function b58decode(text: string): Uint8Array;
/** Bytes to base58. */
export declare function b58encode(bytes: Uint8Array): string;
