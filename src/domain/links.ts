// Other schemes, above all "javascript:", could run code on click.
export function isWebLink(url: string): boolean {
  return /^https?:\/\/[^\s]/i.test(url);
}

// An uploaded file, kept outside the tree (docs/decisions/0003).
export function isFileLink(url: string): boolean {
  return /^\/api\/files\/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(url);
}

export function isFileOrWebLink(url: string): boolean {
  return isFileLink(url) || isWebLink(url);
}
