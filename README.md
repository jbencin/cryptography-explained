# Cryptography Explained

A static site that explains how cryptography works, with interactive diagrams
and an emphasis on post-quantum algorithms. It has four parts: hash functions,
symmetric ciphers, the asymmetric schemes that quantum computers break, and
the post-quantum schemes that replace them.

The site is being written. The section on hash functions (what one is, SHA-2
and SHA-3) and the pages on LMS are done, and the rest are placeholders so
far.

## Commands

Requires Node.js 22.23.4 or later.

```sh
npm install
npm run dev      # serve the site locally, with live reload
npm run build    # write the static site to dist/
npm run preview  # serve dist/
npm run check    # type-check the pages and diagrams
npm test         # check the SHA-2, SHA-3 and LMS code against published test values
```

`dist/` is plain HTML, CSS and JavaScript, and any static host can serve it.
If the site is served from a subpath, set `SITE_BASE` when building:

```sh
SITE_BASE=/pq-explainer/ npm run build
```

## Layout

| Path | Holds |
|---|---|
| `src/data/nav.ts` | The menu tree: every part, group and page, in reading order |
| `src/layouts/Base.astro` | The frame of every page: fonts, header and footer |
| `src/layouts/Page.astro` | The frame of every page but the home page: the menu beside the text, and the previous and next links |
| `src/pages/index.astro` | The home page |
| `src/pages/[...slug].astro` | The "under construction" page of every page not written yet |
| `src/components` | Parts of pages that need no JavaScript |
| `src/components/widgets` | The interactive diagrams, as Svelte components |
| `src/lib/sha2.ts` | All six SHA-2 functions, with the state after every round and every block, and a length extension |
| `src/lib/keccak.ts` | SHA-3, SHAKE and the original Keccak, with the state after every step, which the diagrams draw from |
| `src/lib/lms.ts` | LMS and LM-OTS signing and verification, which the diagrams draw from |
| `src/lib/forge.ts` | How much work a forgery takes after a one-time key signs more than once |
| `src/lib/demo.ts` | The key that the diagrams draw |
| `src/styles/global.css` | Colors, type and the shared look of the diagrams |

## Writing a page

Every page is listed in `src/data/nav.ts`. A page there with the status
`planned` has no file of its own, and `src/pages/[...slug].astro` serves a
placeholder at its path. To write the page at `/post-quantum/xmss/`:

1. Add `src/pages/post-quantum/xmss.astro`, with its text inside
   `<Page path="/post-quantum/xmss/">`.
2. Set the page's status to `ready` in `src/data/nav.ts`.

To add a page that is not in the menu yet, add it to `src/data/nav.ts` first.
The menu, the home page and the previous and next links all follow from that
file.

## How it is built

- [Astro](https://astro.build) renders every page to HTML at build time.
  Pages ship no JavaScript except for their diagrams and the button that
  opens the menu on a narrow screen.
- The diagrams are [Svelte](https://svelte.dev) components. Astro renders
  them at build time too, so a page is complete before its scripts load.
- The diagrams show real values. `src/lib/lms.ts` signs and verifies with
  one-time keys of width 4, and `npm test` checks it against the signature in
  appendix A.4 of RFC 9858. `src/lib/keccak.ts` is SHA-3 as FIPS 202 defines
  it, and `src/lib/sha2.ts` is SHA-2 as FIPS 180-4 defines it. Both are
  written to keep the state after every step, and `npm test` checks them
  against hashes that NIST publishes and against `@noble/hashes`.
- Four colors mean the same thing in every diagram of a signature scheme:
  secret, in the signature, computable by anyone, and public key. They are
  defined once, in `src/styles/global.css`.

The signer here exists to draw diagrams. It is not hardened, and should not
sign anything that matters.
