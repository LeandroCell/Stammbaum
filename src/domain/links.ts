import type { Person } from "../data/types.js";

// Everything in a person that becomes a link or image source.
export function linksOf({ photos = [], sources = [], documents = [] }: Person): string[] {
  return [...photos, ...sources, ...documents].flatMap(({ url }) => (url ? [url] : []));
}

// Other schemes, above all "javascript:", could run code on click. Embedded
// files are only images and PDFs; phase 4 moves those out of the tree.
export function isWebLink(url: string): boolean {
  return /^https?:\/\/[^\s]/i.test(url) || /^data:(image\/[a-z+.-]+|application\/pdf)[;,]/i.test(url);
}
