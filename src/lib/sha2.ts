// SHA-2 (FIPS 180-4), written to be read alongside the diagrams: the
// compression function one round at a time, and a message one block at a time.
//
// One implementation covers all six functions, because they are one design at
// two word sizes. Words are bigints so that 32 and 64 bits share the code.
//
// It exists to draw pictures with real values. For anything else, use
// `@noble/hashes`, which `npm test` checks this against.

import { concat } from "./bytes.ts";

/** One of the six functions of the family */
export type Sha2 = {
  name: string;
  /** Bits in a word. Everything else about the size of the function follows from it. */
  word: 32 | 64;
  /** Bytes of hash, which is the start of the final state */
  output: number;
  /** The eight words that the state starts as */
  iv: bigint[];
};

/** Bytes in a block: sixteen words */
export const blockBytes = (f: Sha2) => f.word * 2;
/** Rounds in one run of the compression function */
export const roundCount = (f: Sha2) => (f.word === 32 ? 64 : 80);
/** Bytes at the end of the padding that hold the length of the message */
export const lengthBytes = (f: Sha2) => f.word / 4;

const mask = (word: number) => (1n << BigInt(word)) - 1n;

// The constants

/** The whole part of the `k`th root of `n`, by Newton's method */
function root(n: bigint, k: bigint): bigint {
  let x = 1n << BigInt(Math.ceil(n.toString(2).length / Number(k)));
  for (;;) {
    const next = ((k - 1n) * x + n / x ** (k - 1n)) / k;
    if (next >= x) return x;
    x = next;
  }
}

const PRIMES: bigint[] = [];
for (let n = 2n; PRIMES.length < 80; n++) if (PRIMES.every((p) => n % p !== 0n)) PRIMES.push(n);

/** The first 64 bits after the point of the `k`th root of `n` */
const fraction = (n: bigint, k: bigint) => root(n << (64n * k), k) & mask(64);

/**
 * The constant added in each round: the start of the fractional part of the
 * cube root of a prime, one prime for each round. The 32-bit functions use
 * the first 32 bits of the same numbers.
 */
export const K64 = PRIMES.map((p) => fraction(p, 3n));
export const K32 = K64.slice(0, 64).map((k) => k >> 32n);

export const constants = (f: Sha2) => (f.word === 32 ? K32 : K64);

// The starting states come from square roots of primes: the first eight for
// the two full-length functions, the next eight for their shortened ones.
const ROOTS_1 = PRIMES.slice(0, 8).map((p) => fraction(p, 2n));
const ROOTS_2 = PRIMES.slice(8, 16).map((p) => fraction(p, 2n));

export const SHA_256: Sha2 = { name: "SHA-256", word: 32, output: 32, iv: ROOTS_1.map((r) => r >> 32n) };
export const SHA_224: Sha2 = { name: "SHA-224", word: 32, output: 28, iv: ROOTS_2.map((r) => r & mask(32)) };
export const SHA_512: Sha2 = { name: "SHA-512", word: 64, output: 64, iv: ROOTS_1 };
export const SHA_384: Sha2 = { name: "SHA-384", word: 64, output: 48, iv: ROOTS_2 };

// Words

const rotate = (x: bigint, by: number, word: number) =>
  ((x >> BigInt(by)) | (x << BigInt(word - by))) & mask(word);

/** How far each of the four mixing functions rotates. The last of a small sigma is a shift. */
const TURNS = {
  32: { big0: [2, 13, 22], big1: [6, 11, 25], small0: [7, 18, 3], small1: [17, 19, 10] },
  64: { big0: [28, 34, 39], big1: [14, 18, 41], small0: [1, 8, 7], small1: [19, 61, 6] },
};

const big = (x: bigint, [a, b, c]: number[], word: number) => rotate(x, a, word) ^ rotate(x, b, word) ^ rotate(x, c, word);
const small = (x: bigint, [a, b, c]: number[], word: number) => rotate(x, a, word) ^ rotate(x, b, word) ^ (x >> BigInt(c));

/** Each bit of `x` chooses the bit of `y` or of `z` */
export const choose = (x: bigint, y: bigint, z: bigint) => (x & y) ^ (~x & z);
/** Each bit is whichever value two or more of the three have */
export const majority = (x: bigint, y: bigint, z: bigint) => (x & y) ^ (x & z) ^ (y & z);

/** Bytes as words, highest byte of each word first */
export function toWords(bytes: Uint8Array, f: Sha2): bigint[] {
  const size = f.word / 8;
  return Array.from({ length: bytes.length / size }, (_, i) =>
    bytes.subarray(i * size, (i + 1) * size).reduce((word, byte) => (word << 8n) | BigInt(byte), 0n),
  );
}

export function toBytes(words: bigint[], f: Sha2): Uint8Array {
  const size = f.word / 8;
  const out = new Uint8Array(words.length * size);
  words.forEach((word, i) => {
    for (let k = 0; k < size; k++) out[i * size + k] = Number((word >> BigInt(8 * (size - 1 - k))) & 0xffn);
  });
  return out;
}

/** Bit `k` of `word`, counted from the highest, as a diagram draws it */
export const bit = (word: bigint, k: number, f: Sha2) => Number((word >> BigInt(f.word - 1 - k)) & 1n);

// The compression function

/**
 * One word for each round. The first sixteen are the block, and each one
 * after is made from four of the sixteen before it.
 */
export function schedule(block: Uint8Array, f: Sha2): bigint[] {
  const turns = TURNS[f.word];
  const w = toWords(block, f);
  for (let t = 16; t < roundCount(f); t++) {
    w.push((small(w[t - 2], turns.small1, f.word) + w[t - 7] + small(w[t - 15], turns.small0, f.word) + w[t - 16]) & mask(f.word));
  }
  return w;
}

/** One round, on the eight working words `a` to `h`: two of them are made new, and the rest move along one place. */
export function round(v: bigint[], k: bigint, w: bigint, f: Sha2): bigint[] {
  const turns = TURNS[f.word];
  const [a, b, c, d, e, g1, g2, h] = v;
  const t1 = h + big(e, turns.big1, f.word) + choose(e, g1, g2) + k + w;
  const t2 = big(a, turns.big0, f.word) + majority(a, b, c);
  return [(t1 + t2) & mask(f.word), a, b, c, (d + t1) & mask(f.word), e, g1, g2];
}

/**
 * The working words through one block: entry 0 is the state that came in,
 * and entry `t` is after round `t`. The state has not yet been added back.
 */
export function rounds(state: bigint[], block: Uint8Array, f: Sha2): bigint[][] {
  const w = schedule(block, f);
  const k = constants(f);
  const out = [state];
  for (let t = 0; t < roundCount(f); t++) out.push(round(out[t], k[t], w[t], f));
  return out;
}

/** Add two states, word by word */
export const add = (a: bigint[], b: bigint[], f: Sha2) => a.map((word, i) => (word + b[i]) & mask(f.word));

/** The state after one more block: the rounds, and then the state that came in is added back. */
export const compress = (state: bigint[], block: Uint8Array, f: Sha2) =>
  add(state, rounds(state, block, f)[roundCount(f)], f);

// Hashing a message

/**
 * What goes after a message of `length` bytes: a byte with its top bit set,
 * zeros to the end of the block, and the length of the message in bits.
 */
export function padding(length: number, f: Sha2): Uint8Array {
  const block = blockBytes(f);
  const zeros = (2 * block - ((length + 1 + lengthBytes(f)) % block)) % block;
  const out = new Uint8Array(1 + zeros + lengthBytes(f));
  out[0] = 0x80;
  let bits = BigInt(length) * 8n;
  for (let k = out.length - 1; bits > 0n; k--, bits >>= 8n) out[k] = Number(bits & 0xffn);
  return out;
}

/** The message with its padding, as whole blocks */
export const pad = (message: Uint8Array, f: Sha2) => concat(message, padding(message.length, f));

function split(padded: Uint8Array, f: Sha2): Uint8Array[] {
  const block = blockBytes(f);
  return Array.from({ length: padded.length / block }, (_, i) => padded.subarray(i * block, (i + 1) * block));
}

/** A point in the hashing of one message, with the state as it is then */
export type Stage =
  | { kind: "start"; state: bigint[] }
  /** Block `block` has been through the compression function */
  | { kind: "compress"; block: number; state: bigint[] }
  /** The hash has been read from the state */
  | { kind: "output"; state: bigint[]; output: Uint8Array };

/** The hash that a final state gives: all of it, or its start */
export const output = (state: bigint[], f: Sha2) => toBytes(state, f).subarray(0, f.output);

/** Every stage of hashing `message` */
export function stages(message: Uint8Array, f: Sha2): { blocks: Uint8Array[]; stages: Stage[] } {
  const blocks = split(pad(message, f), f);
  let state = f.iv;
  const out: Stage[] = [{ kind: "start", state }];
  blocks.forEach((block, i) => {
    state = compress(state, block, f);
    out.push({ kind: "compress", block: i, state });
  });
  out.push({ kind: "output", state, output: output(state, f) });
  return { blocks, stages: out };
}

export const hash = (message: Uint8Array, f: Sha2) =>
  output(split(pad(message, f), f).reduce((state, block) => compress(state, block, f), f.iv), f);

// SHA-512/224 and SHA-512/256 are SHA-512 with a shorter output and a
// starting state of their own, which the standard makes with SHA-512 itself:
// hash the name of the function, from a starting state with every byte
// XORed with a5.
function shortened(name: string, bytes: number): Sha2 {
  const maker = { ...SHA_512, iv: SHA_512.iv.map((word) => word ^ 0xa5a5a5a5a5a5a5a5n) };
  return { name, word: 64, output: bytes, iv: toWords(hash(new TextEncoder().encode(name), maker), SHA_512) };
}

export const SHA_512_224 = shortened("SHA-512/224", 28);
export const SHA_512_256 = shortened("SHA-512/256", 32);

// Length extension

/**
 * Carry on from a hash, without the message it is the hash of. `length` is
 * how many bytes that message had. The result is the hash of the message,
 * then `glue`, then `extra`, where `glue` is the padding that the message was
 * hashed with.
 *
 * It needs the whole final state, so it works for SHA-256 and SHA-512 and
 * for none of the shortened functions.
 */
export function extend(digest: Uint8Array, length: number, extra: Uint8Array, f: Sha2) {
  if (f.output !== f.word) throw new Error(`${f.name} does not give out its whole state`);
  const glue = padding(length, f);
  // The blocks of `extra`, padded as the end of a message that has all three parts
  const tail = concat(extra, padding(length + glue.length + extra.length, f));
  const state = split(tail, f).reduce((state, block) => compress(state, block, f), toWords(digest, f));
  return { glue, digest: output(state, f) };
}
