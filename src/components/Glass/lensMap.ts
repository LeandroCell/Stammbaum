const EDGE = 16;

// Draws how far each pixel of a rounded rectangle is bent inwards at its
// edge: red for sideways, green for up and down, 128 for not at all.
export function drawLensMap(width: number, height: number, cornerRadius: number): string | null {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return null;
  const radius = Math.min(cornerRadius, width / 2, height / 2);
  const image = context.createImageData(width, height);

  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const x = column - width / 2 + 0.5;
      const y = row - height / 2 + 0.5;
      const cornerX = Math.abs(x) - width / 2 + radius;
      const cornerY = Math.abs(y) - height / 2 + radius;
      const overX = Math.max(cornerX, 0);
      const overY = Math.max(cornerY, 0);
      const over = Math.hypot(overX, overY);
      const toEdge = radius - over - Math.min(Math.max(cornerX, cornerY), 0);
      const normalX = over > 0 ? overX / over : cornerX > cornerY ? 1 : 0;
      const normalY = over > 0 ? overY / over : cornerX > cornerY ? 0 : 1;
      const bend = toEdge < EDGE ? (1 - Math.max(toEdge, 0) / EDGE) ** 2 * 127 : 0;
      image.data.set(
        [128 - Math.sign(x) * normalX * bend, 128 - Math.sign(y) * normalY * bend, 128, 255],
        (row * width + column) * 4
      );
    }
  }
  context.putImageData(image, 0, 0);
  return canvas.toDataURL();
}
