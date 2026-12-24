// The menu tree of the site, in reading order. The sidebar, the home page,
// the previous and next links and the placeholder pages are all drawn from
// this file.

const base = import.meta.env.BASE_URL.replace(/\/$/, "");

/** A link to a page of this site, whatever path the site is served from. */
export const url = (path: string) => `${base}${path}`;

export const SITE_NAME = "Cryptography Explained";

/**
 * A `planned` page has no file in `src/pages` yet. `src/pages/[...slug].astro`
 * serves an "under construction" page in its place.
 */
export type Status = "ready" | "planned";

export type Page = {
  /** Starts and ends with a slash, such as `/post-quantum/lms/` */
  path: string;
  title: string;
  /** One sentence on what the page covers */
  summary: string;
  status: Status;
};

/** A heading in the menu with entries under it. It has no page of its own. */
export type Group = {
  title: string;
  items: Entry[];
  /**
   * Set for one subject spread over several pages, such as LMS, and not for a
   * kind of subject, such as block ciphers. The menu shows a topic as an
   * entry, and its pages have its name in their browser titles.
   */
  topic?: boolean;
};

export type Entry = Page | Group;

export type SectionId = "hash-functions" | "symmetric" | "legacy" | "post-quantum";

export type Section = {
  id: SectionId;
  title: string;
  /** The title as it is in the header, where there is less room */
  short: string;
  summary: string;
  items: Entry[];
};

export const isPage = (entry: Entry): entry is Page => "path" in entry;

export const sections: Section[] = [
  {
    id: "hash-functions",
    title: "Hash functions",
    short: "Hash functions",
    summary: "One-way functions that give any piece of data a short fingerprint. Most of what follows is built on them.",
    items: [
      {
        path: "/hash-functions/what-is-a-hash-function/",
        title: "What is a hash function?",
        summary: "A one-way function that turns any input into a short fingerprint of a fixed size.",
        status: "ready",
      },
      {
        title: "SHA-2 family",
        topic: true,
        items: [
          {
            path: "/hash-functions/sha-2/",
            title: "One block at a time",
            summary: "How SHA-256 pads a message, cuts it into blocks, and works each block into 256 bits of state.",
            status: "ready",
          },
          {
            path: "/hash-functions/sha-2/compression/",
            title: "Inside the compression function",
            summary: "The 64 rounds that mix one block into the state of SHA-256, and the last step that makes them one-way.",
            status: "ready",
          },
          {
            path: "/hash-functions/sha-2/variants/",
            title: "SHA-512, shorter hashes and length extension",
            summary: "The six functions of the family, how they differ, and the weakness that the two best known of them share.",
            status: "ready",
          },
        ],
      },
      {
        title: "SHA-3 family",
        topic: true,
        items: [
          {
            path: "/hash-functions/sha-3/",
            title: "The sponge",
            summary: "How SHA-3 soaks up a message of any length and squeezes out a hash, and the four sizes it comes in.",
            status: "ready",
          },
          {
            path: "/hash-functions/sha-3/permutation/",
            title: "Inside the permutation",
            summary: "The five steps that scramble the 1,600 bits of SHA-3's state, and why it repeats them 24 times.",
            status: "ready",
          },
          {
            path: "/hash-functions/sha-3/variants/",
            title: "SHAKE, Keccak and other variants",
            summary: "The functions built on the same sponge: SHAKE, with output of any length, the original Keccak, and the keyed ones.",
            status: "ready",
          },
        ],
      },
    ],
  },
  {
    id: "symmetric",
    title: "Symmetric ciphers",
    short: "Symmetric ciphers",
    summary: "Encryption where both sides hold the same secret key. With 256-bit keys it stays secure against a quantum computer.",
    items: [
      {
        title: "Block ciphers",
        items: [
          {
            path: "/symmetric/aes/",
            title: "AES",
            summary: "The standard block cipher, and how it scrambles 16 bytes at a time under a secret key.",
            status: "planned",
          },
          {
            path: "/symmetric/other-block-ciphers/",
            title: "Other block ciphers",
            summary: "SM4, Camellia and others in regional use, and the ciphers that have been retired.",
            status: "planned",
          },
        ],
      },
      {
        title: "Stream ciphers",
        items: [
          {
            path: "/symmetric/block-to-stream/",
            title: "From block cipher to stream cipher",
            summary: "How counter mode turns a block cipher into a keystream that encrypts a message of any length.",
            status: "planned",
          },
          {
            path: "/symmetric/chacha20/",
            title: "ChaCha20",
            summary: "A cipher designed as a stream cipher from the start, and the usual alternative to AES.",
            status: "planned",
          },
        ],
      },
      {
        path: "/symmetric/authenticated-encryption/",
        title: "Authenticated encryption",
        summary: "AES-GCM and ChaCha20-Poly1305: encryption that also detects tampering, which is how both ciphers are used in practice.",
        status: "planned",
      },
    ],
  },
  {
    id: "legacy",
    title: "Asymmetric cryptography (legacy)",
    short: "Legacy",
    summary: "RSA and elliptic curves, which a large quantum computer would break. Covered briefly, to show what is being replaced.",
    items: [
      {
        path: "/legacy/rsa-and-ecdsa/",
        title: "RSA and ECDSA",
        summary: "What RSA and elliptic-curve signatures rest on, and why they are no longer considered safe.",
        status: "planned",
      },
    ],
  },
  {
    id: "post-quantum",
    title: "Asymmetric cryptography (post-quantum)",
    short: "Post-quantum",
    summary: "Public-key schemes designed to stay secure against a quantum computer. The main subject of this site.",
    items: [
      {
        path: "/post-quantum/what-is-asymmetric-cryptography/",
        title: "What is asymmetric cryptography?",
        summary: "Public and private keys, by analogy, and their two main uses: key exchange and digital signatures.",
        status: "planned",
      },
      {
        title: "Hash-based",
        items: [
          {
            title: "LMS",
            topic: true,
            items: [
              {
                path: "/post-quantum/lms/",
                title: "Signing with a hash function",
                summary: "Why hashes are a safer base than elliptic curves, and how a chain of them signs one digit.",
                status: "ready",
              },
              {
                path: "/post-quantum/lms/one-time-signatures/",
                title: "One-time signatures",
                summary: "51 chains sign a whole message, and why they can do it only once.",
                status: "ready",
              },
              {
                path: "/post-quantum/lms/merkle-tree/",
                title: "Many signatures from one key",
                summary: "A Merkle tree turns 32 one-time keys into a single 48-byte public key.",
                status: "ready",
              },
            ],
          },
          {
            path: "/post-quantum/xmss/",
            title: "XMSS",
            summary: "A close relative of LMS: the same one-time signatures under a Merkle tree, with different trade-offs.",
            status: "planned",
          },
          {
            path: "/post-quantum/slh-dsa/",
            title: "SLH-DSA",
            summary: "Hash-based signatures with no state for the signer to keep track of. Standardized as FIPS 205, and once called SPHINCS+.",
            status: "planned",
          },
        ],
      },
      {
        title: "Lattice-based",
        items: [
          {
            path: "/post-quantum/ml-kem/",
            title: "ML-KEM",
            summary: "Key exchange built on lattices. Standardized as FIPS 203, once called Kyber, and already in use in TLS.",
            status: "planned",
          },
          {
            path: "/post-quantum/ml-dsa/",
            title: "ML-DSA",
            summary: "The general-purpose lattice signature. Standardized as FIPS 204, and once called Dilithium.",
            status: "planned",
          },
          {
            path: "/post-quantum/falcon/",
            title: "Falcon",
            summary: "Lattice signatures much smaller than those of ML-DSA, and harder to implement. NIST's name for it is FN-DSA.",
            status: "planned",
          },
        ],
      },
    ],
  },
];

/** A page with where it sits in the tree */
export type Located = {
  page: Page;
  section: Section;
  /** The titles of the groups the page is under, outermost first */
  groups: string[];
  /** The title of the topic the page is part of, if it is part of one */
  topic?: string;
};

const locate = (section: Section, items: Entry[], groups: string[], topic?: string): Located[] =>
  items.flatMap((item) =>
    isPage(item)
      ? [{ page: item, section, groups, topic }]
      : locate(section, item.items, [...groups, item.title], item.topic ? item.title : topic),
  );

/** Every page of the site, in reading order */
export const pages: Located[] = sections.flatMap((section) => locate(section, section.items, []));

/** The first page of a section, which is where a link to the section goes */
export const firstPage = (section: Section): Page => pages.find((p) => p.section === section)!.page;
