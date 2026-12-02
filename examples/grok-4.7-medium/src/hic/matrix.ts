/** Maps an element's border box (CSS px, y down) onto a canvas CSS-px placement. */
export function placedMatrix(
  originX: number,
  originY: number,
  rotationDeg: number,
  elementWidth: number,
  elementHeight: number,
): DOMMatrix {
  const matrix = new DOMMatrix();
  matrix.translateSelf(originX + elementWidth / 2, originY + elementHeight / 2);
  matrix.rotateSelf(0, 0, rotationDeg);
  matrix.translateSelf(-elementWidth / 2, -elementHeight / 2);
  return matrix;
}

export function centeredOrigin(
  canvasCss: { width: number; height: number },
  element: { width: number; height: number },
): { x: number; y: number } {
  return {
    x: (canvasCss.width - element.width) / 2,
    y: (canvasCss.height - element.height) / 2,
  };
}
