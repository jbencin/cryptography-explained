<script lang="ts">
  // One message through three functions that share a permutation, a rate and
  // a capacity, and differ only in the bits they put after the message.
  import { toHex, utf8 } from "../../lib/bytes.ts";
  import { hash, KECCAK_256, pad, rate, SHA3_256, SHAKE256 } from "../../lib/keccak.ts";
  import type { Sponge } from "../../lib/keccak.ts";

  let message = $state("Pay Alice 10 dollars");
  let length = $state(32);

  const bytes = $derived(utf8(message));

  /** What follows the message in its last block: the suffix byte, the zeros and the last byte */
  function padding(sponge: Sponge) {
    const added = pad(bytes, sponge).length - bytes.length;
    const first = toHex(Uint8Array.of(added === 1 ? sponge.suffix | 0x80 : sponge.suffix));
    return { first, zeros: Math.max(added - 2, 0), last: added > 1 };
  }

  const rows = $derived([
    { sponge: SHA3_256, bits: "01", length: 32, fixed: true },
    { sponge: SHAKE256, bits: "1111", length, fixed: false },
    { sponge: KECCAK_256, bits: "none", length: 32, fixed: true },
  ].map((row) => ({ ...row, padding: padding(row.sponge), output: toHex(hash(bytes, row.sponge, row.length)) })));
</script>

<figure class="widget">
  <div class="widget-title">
    <strong>One sponge, three functions</strong>
    <span>All three: {rate(SHA3_256)} bytes of rate, {SHA3_256.capacity} of capacity</span>
  </div>
  <div class="controls">
    <label class="field grow" for="variants-message">
      Message
      <input id="variants-message" type="text" bind:value={message} maxlength="400" autocomplete="off" spellcheck="false" />
    </label>
    <label class="field" for="variants-length">
      Bytes of output from SHAKE256: {length}
      <input id="variants-length" type="range" min="8" max="96" step="8" bind:value={length} />
    </label>
  </div>
  <div class="table-scroll">
    <table>
      <thead>
        <tr><th>Function</th><th>Bits after the message</th><th>What follows the message, as bytes</th><th>Output</th></tr>
      </thead>
      <tbody>
        {#each rows as row (row.sponge.name)}
          <tr>
            <td><b>{row.sponge.name}</b></td>
            <td class="mono">{row.bits}</td>
            <td class="mono padding">
              <b>{row.padding.first}</b>{#if row.padding.zeros}{" "}<span>00 × {row.padding.zeros}</span>{/if}{#if row.padding.last}{" "}80{/if}
            </td>
            <td class="hex">
              <output for="variants-message">{row.output.slice(0, 64)}<span>{row.output.slice(64)}</span></output>
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  <figcaption>
    The three differ in the first byte after the message and in nothing else, and that is enough to make their outputs
    unrelated. {#if length > 32}
      The first 32 bytes from SHAKE256 are the same as they were: asking for more output adds to the end.
    {:else if length < 32}
      A shorter output from SHAKE256 is the start of a longer one.
    {:else}
      Move the slider to ask SHAKE256 for more output, or less.
    {/if}
  </figcaption>
</figure>

<style>
  table {
    min-width: 46rem;
  }

  td {
    vertical-align: baseline;
  }

  td:first-child {
    white-space: nowrap;
  }

  .padding {
    white-space: nowrap;
  }

  .padding b {
    color: var(--accent);
  }

  .padding span,
  output span {
    color: var(--muted);
  }

  /* All of each output stays in view, so that the three can be compared */
  td.hex {
    min-width: 18rem;
    white-space: normal;
  }
</style>
