export interface CanvasSize {
  device: { width: number; height: number };
  css: { width: number; height: number };
  scaleX: number;
  scaleY: number;
}

export function scaleOf(canvas: HTMLCanvasElement, cssWidth: number, cssHeight: number): Pick<CanvasSize, 'scaleX' | 'scaleY'> {
  return {
    scaleX: cssWidth > 0 ? canvas.width / cssWidth : 1,
    scaleY: cssHeight > 0 ? canvas.height / cssHeight : 1,
  };
}

/**
 * Size the canvas grid from device-pixel-content-box, with a contentRect × devicePixelRatio fallback.
 * Assigning width/height clears the bitmap, so callers requestPaint() after a resize.
 */
export function observeCanvasSize(
  canvas: HTMLCanvasElement,
  onResize: (size: CanvasSize) => void,
  apply = true,
): () => void {
  const publish = (entry: ResizeObserverEntry) => {
    const cssBox = entry.contentBoxSize?.[0];
    const cssWidth = cssBox ? cssBox.inlineSize : entry.contentRect.width;
    const cssHeight = cssBox ? cssBox.blockSize : entry.contentRect.height;
    const deviceBox = entry.devicePixelContentBoxSize?.[0];
    const width = Math.max(1, Math.round(deviceBox ? deviceBox.inlineSize : cssWidth * devicePixelRatio));
    const height = Math.max(1, Math.round(deviceBox ? deviceBox.blockSize : cssHeight * devicePixelRatio));
    if (apply) {
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
    }
    const scale = scaleOf(canvas, cssWidth, cssHeight);
    onResize({
      device: { width: apply ? canvas.width : width, height: apply ? canvas.height : height },
      css: { width: cssWidth, height: cssHeight },
      scaleX: apply ? scale.scaleX : cssWidth > 0 ? width / cssWidth : 1,
      scaleY: apply ? scale.scaleY : cssHeight > 0 ? height / cssHeight : 1,
    });
  };

  const observer = new ResizeObserver((entries) => {
    const entry = entries[0];
    if (entry) publish(entry);
  });

  const supportsDevicePixelContentBox =
    typeof ResizeObserverEntry !== 'undefined' && 'devicePixelContentBoxSize' in ResizeObserverEntry.prototype;
  try {
    observer.observe(canvas, supportsDevicePixelContentBox ? { box: 'device-pixel-content-box' } : undefined);
  } catch {
    observer.observe(canvas);
  }
  return () => observer.disconnect();
}
