// One shared worker handles one-time texture preparation, never live animation.
self.onmessage = (event: MessageEvent<{ id: number; bitmap: ImageBitmap; angles: number[]; x: number; y: number }>) => {
  const { id, bitmap, angles, x, y } = event.data;
  try {
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext("2d")!;
    // Add normalized premultiplied samples: opaque metal stays opaque wherever
    // all samples overlap, without live SVG filters or PNG encoding/readback.
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 1 / angles.length;
    for (const angle of angles) {
      ctx.setTransform(1, 0, 0, 1, x, y);
      ctx.rotate(angle * Math.PI / 180);
      ctx.translate(-x, -y);
      ctx.drawImage(bitmap, 0, 0);
    }
    const result = canvas.transferToImageBitmap();
    self.postMessage({ id, bitmap: result }, { transfer: [result] });
  } catch {
    self.postMessage({ id, error: true });
  } finally {
    bitmap.close();
  }
};
