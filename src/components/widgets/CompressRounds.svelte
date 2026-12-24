<script lang="ts">
  // The compression function of SHA-256 one round at a time, on two inputs at
  // once. The grids are the words of input B, with the bits that differ from
  // input A marked.
  import { toHex, utf8 } from "../../lib/bytes.ts";
  import { add, bit, blockBytes, pad, roundCount, rounds, schedule, SHA_256, toBytes } from "../../lib/sha2.ts";

  const F = SHA_256;
  const ROUNDS = roundCount(F);
  // The rounds, and then the addition of the state that came in
  const LAST = ROUNDS + 1;
  const LETTERS = ["a", "b", "c", "d", "e", "f", "g", "h"];

  let a = $state("bat");
  let b = $state("cat");
  let at = $state(0);

  const blockOf = (text: string) => pad(utf8(text), F).subarray(0, blockBytes(F));
  /** The working words after every round, and last the state that goes out */
  function run(text: string) {
    const steps = rounds(F.iv, blockOf(text), F);
    return [...steps, add(F.iv, steps[ROUNDS], F)];
  }

  const runA = $derived(run(a));
  const runB = $derived(run(b));
  const wordsA = $derived(schedule(blockOf(a), F));
  const wordsB = $derived(schedule(blockOf(b), F));
  const hashOf = (steps: bigint[][]) => toHex(toBytes(steps[LAST], F));

  /** The bits of `mine`, each with whether it differs from the same bit of `other` */
  const compare = (mine: bigint[], other: bigint[]) =>
    mine.flatMap((word, i) =>
      Array.from({ length: F.word }, (_, k) => {
        const on = bit(word, k, F);
        return { word: i, k, on, differs: on !== bit(other[i], k, F) };
      }),
    );

  const working = $derived(compare(runB[at], runA[at]));
  const made = $derived(compare(wordsB, wordsA));
  const differing = $derived(working.filter((cell) => cell.differs).length);
  const differingMade = $derived(made.filter((cell) => cell.differs).length);
  // The word of the block that the round just done has used
  const used = $derived(at >= 1 && at <= ROUNDS ? at - 1 : -1);

  // The working words: eight rows of 32 bits
  const BIT = 12.5;
  const LEFT = 30;
  const TOP = 26;
  const ROW = 15;
  // The 64 words made from the block: two columns of 32 rows
  const SMALL = 6;
  const LINE = 7;
  const MADE = TOP + 8 * ROW + 38;
  const column = (word: number) => LEFT + Math.floor(word / 32) * (32 * SMALL + 18);
  const line = (word: number) => MADE + (word % 32) * LINE;
  const HEIGHT = MADE + 32 * LINE + 4;
</script>

<figure class="widget">
  <div class="widget-title">
    <strong>Two inputs, one round at a time</strong>
    <span>SHA-256, one block</span>
  </div>
  <div class="controls">
    <label class="field grow" for="compress-a">
      Input A
      <input id="compress-a" type="text" bind:value={a} maxlength="40" autocomplete="off" spellcheck="false" />
    </label>
    <label class="field grow" for="compress-b">
      Input B
      <input id="compress-b" type="text" bind:value={b} maxlength="40" autocomplete="off" spellcheck="false" />
    </label>
  </div>
  <div class="controls">
    <label class="field grow" for="compress-at">
      Steps done: {at} of {LAST}
      <input id="compress-at" type="range" min="0" max={LAST} bind:value={at} />
    </label>
    <div class="segmented">
      <button id="compress-back" disabled={at === 0} onclick={() => (at -= 1)}>Back</button>
      <button id="compress-next" class="primary" disabled={at === LAST} onclick={() => (at += 1)}>Next round</button>
      <button id="compress-end" disabled={at === LAST} onclick={() => (at = LAST)}>Go to the end</button>
    </div>
  </div>
  <div class="body">
    <div class="diagram">
      <svg
        viewBox="0 0 440 {HEIGHT}"
        role="img"
        aria-label="The eight working words of 32 bits, and the 64 words made from the block. {differing} bits of the working words differ between the two inputs."
      >
        <text class="heading" x={LEFT} y="15">{at === LAST ? "The state that goes out" : "The eight working words"}</text>
        {#each LETTERS as letter, i}
          <text class="axis mono" class:fresh={at >= 1 && at <= ROUNDS && (i === 0 || i === 4)} x="14" y={TOP + i * ROW + 10} text-anchor="middle">
            {letter}
          </text>
        {/each}
        {#if at === LAST}
          <rect class="hash" x={LEFT - 4} y={TOP - 4} width={32 * BIT + 6} height={8 * ROW + 4} rx="4" />
        {/if}
        {#each working as cell}
          <rect
            class="bit"
            class:on={cell.on === 1}
            class:differs={cell.differs}
            x={LEFT + cell.k * BIT}
            y={TOP + cell.word * ROW}
            width={BIT - 1.5}
            height={ROW - 4}
            rx="1.5"
          />
        {/each}

        <text class="heading" x={LEFT} y={MADE - 12}>The 64 words made from the block</text>
        {#each [0, 8, 16, 24, 32, 40, 48, 56] as word}
          <text class="axis tiny" x={column(word) - 4} y={line(word) + 6} text-anchor="end">{word}</text>
        {/each}
        {#each made as cell}
          <rect
            class="bit small"
            class:on={cell.on === 1}
            class:differs={cell.differs}
            class:spent={cell.word < used}
            x={column(cell.word) + cell.k * SMALL}
            y={line(cell.word)}
            width={SMALL - 1}
            height={LINE - 1.5}
          />
        {/each}
        {#if used >= 0}
          <rect class="frame" x={column(used) - 2} y={line(used) - 1.5} width={32 * SMALL + 3} height={LINE + 1.5} rx="2" />
        {/if}
      </svg>
    </div>
    <div class="side">
      <p class="where" aria-live="polite">
        {#if at === 0}
          Before round 1
        {:else if at === LAST}
          After the last addition
        {:else}
          After round {at} of {ROUNDS}
        {/if}
      </p>
      <p class="what">
        {#if at === 0}
          The working words start as a copy of the state. For the first block that is the fixed starting state, so both
          inputs have the same eight words. The inputs differ only in the words made from the block, below.
        {:else if at === LAST}
          The state that came in is added to the working words, word by word. The result is the new state. Each of
          these messages is one block, so it is also the hash.
        {:else}
          Round {at} mixed word {at - 1} from below, and a constant, into the new <b>a</b> and the new <b>e</b>. The
          other six words are the ones that were one row up before the round.
          {#if at <= 4}
            A difference that is in a or e now will be in b or f after the next round, and so on down.
          {:else if at > 16}
            Word 16 and each word after it is made from four earlier ones, which is how a change in one word of the
            block comes back round after round.
          {/if}
        {/if}
      </p>
      <div class="readout" class:role-public={at === LAST}>
        <span>Bits of the working words that differ</span>
        <b class="big">{differing} of 256</b>
      </div>
      <div class="readout">
        <span>Bits of the 64 words that differ</span>
        <b class="big">{differingMade.toLocaleString("en-US")} of 2,048</b>
      </div>
      <p class="key">
        <span class="chip on">A bit that is 1</span>
        <span class="chip differs">Differs from input A</span>
      </p>
    </div>
  </div>
  <div class="readouts">
    <div class="readout">
      <span>SHA-256 of input A</span>
      <output for="compress-a">{hashOf(runA)}</output>
    </div>
    <div class="readout">
      <span>SHA-256 of input B</span>
      <output for="compress-b">{hashOf(runB)}</output>
    </div>
  </div>
  <figcaption>
    The words of input B, one row each, with the highest bit on the left. Words 0 to 15 of the lower grid are the block
    as it is: the input, its padding, and its length at the end of word 15.
  </figcaption>
</figure>

<style>
  .body {
    display: grid;
    grid-template-columns: minmax(0, 27rem) minmax(0, 1fr);
    align-items: start;
    gap: 1.2rem 1.5rem;
  }

  .side {
    display: flex;
    flex-direction: column;
    gap: 0.8rem;
  }

  .where {
    font-family: var(--font-display);
    font-size: 1.1rem;
    font-weight: 650;
  }

  .what {
    font-size: 0.95rem;
    line-height: 1.5;
    /* Room for the longest of them, so the readouts below do not jump */
    min-height: 10.5em;
  }

  .heading {
    font-size: 12px;
    font-weight: 600;
  }

  .axis {
    fill: var(--muted);
    font-size: 12px;
  }

  .axis.fresh {
    fill: var(--accent);
    font-weight: 700;
  }

  .axis.tiny {
    font-size: 7.5px;
  }

  .bit {
    fill: var(--sunken);
    /* Hundreds of these change at once when the slider moves */
    transition: none;
  }

  .bit.on {
    fill: var(--calc);
  }

  .bit.differs {
    fill: var(--sig-soft);
    stroke: var(--sig);
    stroke-width: 1.5;
  }

  .bit.small.differs {
    stroke-width: 1;
  }

  .bit.on.differs {
    fill: var(--sig);
  }

  .bit.spent {
    opacity: 0.4;
  }

  .frame {
    fill: none;
    stroke: var(--ink);
    stroke-width: 1.5;
  }

  .hash {
    fill: none;
    stroke: var(--public);
    stroke-width: 2.5;
  }

  .key {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem 1.1rem;
  }

  .chip.on::before {
    background: var(--calc);
    border-color: var(--calc);
  }

  .chip.differs {
    --role: var(--sig);
    --role-soft: var(--sig);
  }

  @media (max-width: 52rem) {
    .body {
      grid-template-columns: minmax(0, 1fr);
    }

    .what {
      min-height: 0;
    }
  }
</style>
