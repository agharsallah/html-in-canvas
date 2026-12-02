export function specimenMatrix(width: number, height: number, elementWidth: number, elementHeight: number, time: number, motion: boolean): DOMMatrix {
  const scale = Math.min(1, (width - 48) / elementWidth, (height - 52) / elementHeight);
  const perspective = new DOMMatrix();
  perspective.m34 = -1 / 1000;
  const yaw = motion ? -12 + Math.sin(time * 0.55) * 5 : -8;
  const roll = motion ? 7 + Math.sin(time * 0.35) * 2 : 4;
  return new DOMMatrix().translate(width / 2, height / 2)
    .multiply(perspective).rotate(-5, yaw, roll).scale(scale)
    .translate(-elementWidth / 2, -elementHeight / 2);
}
export function project(matrix: DOMMatrix, x: number, y: number): { x: number; y: number } {
  const p = matrix.transformPoint(new DOMPoint(x, y));
  return { x: p.x / p.w, y: p.y / p.w };
}
export function flatMatrix(x: number, y: number, scale = 1): DOMMatrix {
  return new DOMMatrix().translate(x, y).scale(scale);
}
