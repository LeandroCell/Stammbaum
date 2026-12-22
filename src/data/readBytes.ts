// ponytail: FileReader instead of the newer Blob.arrayBuffer() — both work in
// every real browser, but this project's test environment (jsdom) doesn't
// implement Blob.arrayBuffer() yet, and FileReader is the one that's testable
// there too.
export function readBytes(file: Blob): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error ?? new Error("Datei konnte nicht gelesen werden."));
    reader.readAsArrayBuffer(file);
  });
}
