// Small helpers for byte strings, shared by the diagrams.

export function concat(...parts: Uint8Array[]) {
  const out = new Uint8Array(parts.reduce((n, part) => n + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

export const u16 = (n: number) => Uint8Array.of(n >> 8, n & 0xff);
export const u32 = (n: number) => Uint8Array.of(n >>> 24, (n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff);
export const utf8 = (text: string) => new TextEncoder().encode(text);
export const toHex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
export const fromHex = (hex: string) =>
  Uint8Array.from(hex.match(/../g) ?? [], (pair) => Number.parseInt(pair, 16));
export const equal = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((byte, i) => byte === b[i]);

/** The bits of a byte string, highest bit of each byte first */
export const bits = (bytes: Uint8Array) =>
  Array.from(bytes).flatMap((byte) => Array.from({ length: 8 }, (_, k) => (byte >> (7 - k)) & 1));

/** The first and last hex digits of a value, for labels too small to hold it all. */
export function short(bytes: Uint8Array, digits = 4) {
  const hex = toHex(bytes);
  return hex.length <= 2 * digits ? hex : `${hex.slice(0, digits)}…${hex.slice(-digits)}`;
}
