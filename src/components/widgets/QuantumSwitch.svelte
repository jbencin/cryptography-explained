<script lang="ts">
  // The four parts of the site, and what becomes of each when the attacker
  // has a large quantum computer. Only one of the four breaks.
  import type { SectionId } from "../../data/nav.ts";

  /** Where each part's title links to */
  let { hrefs }: { hrefs: Record<SectionId, string> } = $props();

  type Verdict = { broken: boolean; label: string; text: string };
  type Family = { id: SectionId; title: string; examples: string; classical: Verdict; quantum: Verdict };

  // `text` is HTML, for the exponents. Every string is written here, and
  // none comes from a reader.
  const families: Family[] = [
    {
      id: "hash-functions",
      title: "Hash functions",
      examples: "SHA-256, SHA3-256",
      classical: {
        broken: false,
        label: "Holds",
        text: "Finding an input with a given SHA-256 hash takes about 2<sup>256</sup> guesses.",
      },
      quantum: {
        broken: false,
        label: "Holds, at half the bits",
        text: "Grover's search finds one in about 2<sup>128</sup> steps, not 2<sup>256</sup>. That is still far out of reach.",
      },
    },
    {
      id: "symmetric",
      title: "Symmetric ciphers",
      examples: "AES-256, ChaCha20",
      classical: {
        broken: false,
        label: "Holds",
        text: "Finding a 256-bit key takes about 2<sup>256</sup> guesses.",
      },
      quantum: {
        broken: false,
        label: "Holds, at half the bits",
        text: "Grover's search finds the key in about 2<sup>128</sup> steps, which is why 256-bit keys are the ones to use.",
      },
    },
    {
      id: "legacy",
      title: "Legacy asymmetric",
      examples: "RSA, ECDSA",
      classical: {
        broken: false,
        label: "Holds",
        text: "The best published attack on a 256-bit elliptic curve takes about 2<sup>128</sup> steps.",
      },
      quantum: {
        broken: true,
        label: "Broken",
        text: "Shor's algorithm works out the private key from the public key.",
      },
    },
    {
      id: "post-quantum",
      title: "Post-quantum asymmetric",
      examples: "ML-KEM, ML-DSA, SLH-DSA, LMS",
      classical: {
        broken: false,
        label: "Holds",
        text: "No known attack comes near the standardized sizes.",
      },
      quantum: {
        broken: false,
        label: "Holds",
        text: "Built on problems that Shor's algorithm does not solve, at sizes chosen with the known quantum speedups counted.",
      },
    },
  ];

  let quantum = $state(true);
</script>

<figure class="widget">
  <div class="widget-title">
    <strong>What a quantum computer breaks</strong>
    <span>Choose what the attacker has</span>
  </div>
  <div class="segmented" role="group" aria-label="What the attacker has">
    <button type="button" aria-pressed={!quantum} onclick={() => (quantum = false)}>Today's computers</button>
    <button type="button" aria-pressed={quantum} onclick={() => (quantum = true)}>A large quantum computer</button>
  </div>
  <ul>
    {#each families as family (family.id)}
      {@const verdict = quantum ? family.quantum : family.classical}
      <li class={verdict.broken ? "role-bad" : "role-public"} class:broken={verdict.broken}>
        <svg viewBox="0 0 20 20" width="26" height="26" aria-hidden="true">
          <path class="shackle" d="M7 9.5V6.5a3 3 0 0 1 6 0v3" />
          <rect x="4" y="9.5" width="12" height="8" rx="2" />
        </svg>
        <div class="name">
          <a href={hrefs[family.id]}>{family.title}</a>
          <span class="mono">{family.examples}</span>
        </div>
        <span class="verdict">{verdict.label}</span>
        <p>{@html verdict.text}</p>
      </li>
    {/each}
  </ul>
  <figcaption>
    No quantum computer large enough for Shor's algorithm is known to exist. What is encrypted today can be recorded
    and decrypted once one does, so the replacements are being put in place now.
  </figcaption>
</figure>

<style>
  ul {
    list-style: none;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  li {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.25rem 0.75rem;
    margin: 0;
    padding: 0.65rem 0.8rem;
    border: 1px solid var(--rule);
    border-left: 3px solid var(--role);
    border-radius: 8px;
    background: var(--bg);
  }

  li.broken {
    background: var(--role-soft);
    border-color: var(--role);
  }

  .name {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .name a {
    font-family: var(--font-display);
    font-weight: 650;
    color: var(--ink);
    text-decoration: none;
  }

  .name a:hover {
    color: var(--accent);
    text-decoration: underline;
  }

  .name span {
    font-size: 0.78rem;
    color: var(--muted);
  }

  .verdict {
    padding: 0.15rem 0.6rem;
    border-radius: 999px;
    background: var(--role-soft);
    font-size: 0.82rem;
    font-weight: 600;
    color: var(--role);
    text-align: center;
  }

  li.broken .verdict {
    background: var(--role);
    color: var(--surface);
  }

  p {
    grid-column: 2 / -1;
    font-size: 0.92rem;
    line-height: 1.45;
  }

  /* Exponents that do not push their line down */
  p :global(sup) {
    font-size: 0.72em;
    line-height: 0;
  }

  /* The padlock: its shackle swings open on its right leg when the scheme breaks */
  svg {
    flex: none;
  }

  rect {
    fill: var(--role);
  }

  .shackle {
    fill: none;
    stroke: var(--role);
    stroke-width: 1.8;
    stroke-linecap: round;
    transform-box: view-box;
    transform-origin: 13px 9.5px;
  }

  li.broken .shackle {
    transform: rotate(38deg);
  }

  @media (prefers-reduced-motion: no-preference) {
    li,
    .verdict {
      transition:
        background-color 0.2s,
        border-color 0.2s,
        color 0.2s;
    }

    .shackle {
      transition:
        transform 0.25s,
        stroke 0.2s;
    }
  }

  @media (max-width: 30rem) {
    /* The verdict goes under the name, where there is room for it */
    li {
      grid-template-columns: auto minmax(0, 1fr);
    }

    .verdict {
      grid-column: 2;
      justify-self: start;
    }
  }
</style>
