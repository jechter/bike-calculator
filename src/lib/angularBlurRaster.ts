let worker: Worker | undefined;
let sequence = 0;
const pending = new Map<number, { resolve: (bitmap: ImageBitmap) => void; reject: () => void }>();

function backgroundBlur(bitmap: ImageBitmap, angles: number[], x: number, y: number) {
  if (!worker) {
    worker = new Worker(new URL("./angularBlur.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (event: MessageEvent<{ id: number; bitmap?: ImageBitmap }>) => {
      const request = pending.get(event.data.id);
      pending.delete(event.data.id);
      if (request && event.data.bitmap) request.resolve(event.data.bitmap);
      else { event.data.bitmap?.close(); request?.reject(); }
    };
    worker.onerror = () => {
      worker?.terminate(); worker = undefined;
      for (const request of pending.values()) request.reject();
      pending.clear();
    };
  }
  const target = worker;
  return new Promise<ImageBitmap>((resolve, reject) => {
    const id = sequence++;
    pending.set(id, { resolve, reject: () => reject(new Error("Blur worker unavailable")) });
    try { target.postMessage({ id, bitmap, angles, x, y }, [bitmap]); }
    catch (error) { pending.delete(id); bitmap.close(); reject(error); }
  });
}

/** Rasterize vectors just once on the main thread; composite bitmap samples in
 * a worker. No SVG multi-copy paint or image encoding during a gear change. */
export async function blurCanvas(source: HTMLCanvasElement, angles: number[], x: number, y: number) {
  const canvas = document.createElement("canvas");
  canvas.width = source.width; canvas.height = source.height;
  if (typeof Worker !== "undefined" && typeof OffscreenCanvas !== "undefined" && typeof createImageBitmap !== "undefined") {
    let input: ImageBitmap | undefined;
    try {
      input = await createImageBitmap(source);
      const result = await backgroundBlur(input, angles, x, y);
      const context = canvas.getContext("bitmaprenderer");
      if (context) context.transferFromImageBitmap(result);
      else { canvas.getContext("2d")!.drawImage(result, 0, 0); result.close(); }
      return canvas;
    } catch {
      input?.close();
      // Unsupported worker/CSP: still avoid a long task by yielding in batches.
    }
  }
  const context = canvas.getContext("2d");
  if (!context) return source;
  context.globalCompositeOperation = "lighter";
  context.globalAlpha = 1 / angles.length;
  for (let i = 0; i < angles.length; i++) {
    context.setTransform(1, 0, 0, 1, x, y);
    context.rotate(angles[i] * Math.PI / 180);
    context.translate(-x, -y);
    context.drawImage(source, 0, 0);
    if (i % 4 === 3) await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
  }
  return canvas;
}
