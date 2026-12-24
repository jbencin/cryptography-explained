// SHA-3 (FIPS 202), written to be read alongside the diagrams: the Keccak
// permutation one step at a time, and the sponge one stage at a time.
//
// It exists to draw pictures with real values. For anything else, use
// `@noble/hashes`, which `npm test` checks this against.

/** The 1,600-bit state as 25 lanes of 64 bits. Lane `(x, y)` is at index `x + 5 * y`. */
export type State = bigint[];

export const STATE_BYTES = 200;
export const ROUNDS = 24;

const MASK = (1n << 64n) - 1n;
const rotate = (lane: bigint, by: number) =>
  by === 0 ? lane : ((lane << BigInt(by)) | (lane >> BigInt(64 - by))) & MASK;

// The permutation

/**
 * How far rho rotates each lane. The standard gives them by a walk over the
 * lanes that starts at `(1, 0)`: the lane reached at step `t` is rotated by
 * the triangular number `(t + 1)(t + 2) / 2`. Lane `(0, 0)` is never reached.
 */
export const OFFSETS: number[] = (() => {
  const offsets = new Array<number>(25).fill(0);
  let [x, y] = [1, 0];
  for (let t = 0; t < 24; t++) {
    offsets[x + 5 * y] = (((t + 1) * (t + 2)) / 2) % 64;
    [x, y] = [y, (2 * x + 3 * y) % 5];
  }
  return offsets;
})();

/** What iota XORs into lane `(0, 0)` in each round */
export const ROUND_CONSTANTS = [
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an, 0x8000000080008000n,
  0x000000000000808bn, 0x0000000080000001n, 0x8000000080008081n, 0x8000000000008009n,
  0x000000000000008an, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
  0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n,
  0x8000000000008002n, 0x8000000000000080n, 0x000000000000800an, 0x800000008000000an,
  0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
];

/** XOR into every bit the parities of two columns beside it. */
export function theta(a: State): State {
  const parity = [0, 1, 2, 3, 4].map((x) => a[x] ^ a[x + 5] ^ a[x + 10] ^ a[x + 15] ^ a[x + 20]);
  const mix = [0, 1, 2, 3, 4].map((x) => parity[(x + 4) % 5] ^ rotate(parity[(x + 1) % 5], 1));
  return a.map((lane, i) => lane ^ mix[i % 5]);
}

/** Rotate each lane by its own fixed amount. */
export const rho = (a: State): State => a.map((lane, i) => rotate(lane, OFFSETS[i]));

/** Move the lanes around: lane `(x, y)` goes to `(y, 2x + 3y)`. */
export function pi(a: State): State {
  const out = new Array<bigint>(25);
  for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) out[y + 5 * ((2 * x + 3 * y) % 5)] = a[x + 5 * y];
  return out;
}

/** Along each row, XOR into a bit the AND of the next bit, inverted, and the one after. The only step that is not linear. */
export const chi = (a: State): State =>
  a.map((lane, i) => {
    const row = i - (i % 5);
    return lane ^ (~a[row + ((i + 1) % 5)] & MASK & a[row + ((i + 2) % 5)]);
  });

/** XOR the round's constant into lane `(0, 0)`. */
export const iota = (a: State, round: number): State => a.map((lane, i) => (i === 0 ? lane ^ ROUND_CONSTANTS[round] : lane));

/** The five steps of a round, in order, with their Greek letters */
export const STEPS = [
  { name: "theta", letter: "θ", apply: theta },
  { name: "rho", letter: "ρ", apply: rho },
  { name: "pi", letter: "π", apply: pi },
  { name: "chi", letter: "χ", apply: chi },
  { name: "iota", letter: "ι", apply: iota },
] as const;

/**
 * The state after each of the 120 steps of the permutation. Entry 0 is the
 * state given, and entry `5 * r + s + 1` is the state after step `s` of
 * round `r`.
 */
export function steps(a: State): State[] {
  const out = [a];
  for (let round = 0; round < ROUNDS; round++) {
    for (const step of STEPS) out.push(step.apply(out[out.length - 1], round));
  }
  return out;
}

/** The whole permutation, which the standard calls KECCAK-p[1600, 24] */
export function permute(a: State): State {
  for (let round = 0; round < ROUNDS; round++) a = iota(chi(pi(rho(theta(a)))), round);
  return a;
}

// The state as bytes. Each lane is 8 bytes, lowest first.

export function toState(bytes: Uint8Array): State {
  return Array.from({ length: 25 }, (_, i) => {
    let lane = 0n;
    for (let k = 7; k >= 0; k--) lane = (lane << 8n) | BigInt(bytes[8 * i + k]);
    return lane;
  });
}

export function toBytes(a: State): Uint8Array {
  const bytes = new Uint8Array(STATE_BYTES);
  a.forEach((lane, i) => {
    for (let k = 0; k < 8; k++) bytes[8 * i + k] = Number((lane >> BigInt(8 * k)) & 0xffn);
  });
  return bytes;
}

/** Bit `z` of lane `i`, as 0 or 1 */
export const bit = (a: State, i: number, z: number) => Number((a[i] >> BigInt(z)) & 1n);

// The sponge

/** One of the functions built on the permutation */
export type Sponge = {
  name: string;
  /** Bytes of the state that the message never touches and the output never shows */
  capacity: number;
  /**
   * The byte that goes after the message: the bits that say which family of
   * function this is, then the first bit of the padding
   */
  suffix: number;
  /** Bytes of output. For SHAKE, which can give any number, the usual one */
  output: number;
};

const sha3 = (bits: number): Sponge => ({ name: `SHA3-${bits}`, capacity: bits / 4, suffix: 0x06, output: bits / 8 });

export const SHA3_224 = sha3(224);
export const SHA3_256 = sha3(256);
export const SHA3_384 = sha3(384);
export const SHA3_512 = sha3(512);
export const SHAKE128: Sponge = { name: "SHAKE128", capacity: 32, suffix: 0x1f, output: 32 };
export const SHAKE256: Sponge = { name: "SHAKE256", capacity: 64, suffix: 0x1f, output: 64 };
/** Keccak as it was before the standard, with no bits between the message and the padding */
export const KECCAK_256: Sponge = { name: "Keccak-256", capacity: 64, suffix: 0x01, output: 32 };

/** Bytes of the state that a block of the message is XORed into, and that output is read from */
export const rate = (sponge: Sponge) => STATE_BYTES - sponge.capacity;

/**
 * The message with its padding, as whole blocks: the suffix byte, zeros, and
 * a last byte with its top bit set. If only one byte is needed, it is both.
 */
export function pad(message: Uint8Array, sponge: Sponge): Uint8Array {
  const r = rate(sponge);
  const padded = new Uint8Array((Math.floor(message.length / r) + 1) * r);
  padded.set(message);
  padded[message.length] ^= sponge.suffix;
  padded[padded.length - 1] ^= 0x80;
  return padded;
}

/** The state once the first block of `message` has been XORed into 1,600 zero bits */
export function firstBlock(message: Uint8Array, sponge: Sponge): State {
  const state = new Uint8Array(STATE_BYTES);
  state.set(pad(message, sponge).subarray(0, rate(sponge)));
  return toState(state);
}

/** A point in the hashing of one message, with the state as it is then */
export type Stage =
  | { kind: "start"; state: Uint8Array }
  /** Block `block` has been XORed into the rate */
  | { kind: "absorb"; block: number; state: Uint8Array }
  /** The permutation has run, after block `block` */
  | { kind: "permute"; block: number; state: Uint8Array }
  /** The output has been read from the rate */
  | { kind: "squeeze"; state: Uint8Array; output: Uint8Array };

/**
 * Every stage of hashing `message`, for a function whose output fits in the
 * rate, as it does for all four SHA-3 functions.
 */
export function stages(message: Uint8Array, sponge: Sponge): { blocks: Uint8Array[]; stages: Stage[] } {
  const r = rate(sponge);
  const padded = pad(message, sponge);
  const blocks = Array.from({ length: padded.length / r }, (_, i) => padded.subarray(i * r, (i + 1) * r));
  let state: Uint8Array = new Uint8Array(STATE_BYTES);
  const out: Stage[] = [{ kind: "start", state }];
  blocks.forEach((block, i) => {
    state = state.map((byte, k) => byte ^ (block[k] ?? 0));
    out.push({ kind: "absorb", block: i, state });
    state = toBytes(permute(toState(state)));
    out.push({ kind: "permute", block: i, state });
  });
  out.push({ kind: "squeeze", state, output: state.subarray(0, sponge.output) });
  return { blocks, stages: out };
}

/** The hash of `message`: `length` bytes of it, which only SHAKE lets differ from the usual. */
export function hash(message: Uint8Array, sponge: Sponge, length = sponge.output): Uint8Array {
  const r = rate(sponge);
  const padded = pad(message, sponge);
  let state: Uint8Array = new Uint8Array(STATE_BYTES);
  for (let at = 0; at < padded.length; at += r) {
    state = state.map((byte, k) => byte ^ (k < r ? padded[at + k] : 0));
    state = toBytes(permute(toState(state)));
  }
  // Read the rate, and run the permutation again for as long as more is wanted
  const out = new Uint8Array(length);
  for (let at = 0; at < length; at += r) {
    if (at > 0) state = toBytes(permute(toState(state)));
    out.set(state.subarray(0, Math.min(r, length - at)), at);
  }
  return out;
}
