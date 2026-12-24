<script lang="ts">
  // One message through all six functions of the family.
  import { toHex, utf8 } from "../../lib/bytes.ts";
  import { hash, SHA_224, SHA_256, SHA_384, SHA_512, SHA_512_224, SHA_512_256 } from "../../lib/sha2.ts";

  const FUNCTIONS = [SHA_224, SHA_256, SHA_384, SHA_512, SHA_512_224, SHA_512_256];

  let message = $state("Pay Alice 10 dollars");

  const bytes = $derived(utf8(message));
  const rows = $derived(
    FUNCTIONS.map((f) => ({
      f,
      start: f.iv[0].toString(16).padStart(f.word / 4, "0"),
      kept: `${f.output * 8} of ${f.word * 8}`,
      output: toHex(hash(bytes, f)),
    })),
  );
</script>

<figure class="widget">
  <div class="widget-title">
    <strong>One message, six functions</strong>
    <span>Two designs, each with its shorter forms</span>
  </div>
  <div class="controls">
    <label class="field grow" for="family-message">
      Message
      <input id="family-message" type="text" bind:value={message} maxlength="400" autocomplete="off" spellcheck="false" />
    </label>
  </div>
  <div class="table-scroll">
    <table>
      <thead>
        <tr>
          <th>Function</th>
          <th>Words</th>
          <th>First word of its starting state</th>
          <th>Bits of the last state it gives out</th>
          <th>Hash</th>
        </tr>
      </thead>
      <tbody>
        {#each rows as row (row.f.name)}
          <tr>
            <td><b>{row.f.name}</b></td>
            <td>{row.f.word} bits</td>
            <td class="mono">{row.start}</td>
            <td>{row.kept}</td>
            <td class="hex"><output for="family-message">{row.output}</output></td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  <figcaption>
    No hash here is the start of another. SHA-224 runs the same steps as SHA-256, but from a different starting state,
    so the two have nothing in common from the first round on.
  </figcaption>
</figure>

<style>
  table {
    min-width: 50rem;
  }

  td {
    vertical-align: baseline;
  }

  td:first-child,
  td:nth-child(2) {
    white-space: nowrap;
  }

  /* All of each hash stays in view, so that the six can be compared */
  td.hex {
    min-width: 18rem;
    white-space: normal;
  }
</style>
