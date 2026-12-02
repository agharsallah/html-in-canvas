export function el<T extends keyof HTMLElementTagNameMap>(
  tag: T,
  attrs?: Record<string, string | undefined>,
  ...children: Array<Node | string | undefined>
): HTMLElementTagNameMap[T] {
  const node = document.createElement(tag);
  if (attrs) {
    for (const [key, value] of Object.entries(attrs)) {
      if (value !== undefined) node.setAttribute(key, value);
    }
  }
  for (const child of children) {
    if (child !== undefined) node.append(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}
