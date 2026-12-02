export function plantArt(kind = 0, className = ''): string {
  const leaves = [
    [165, 284, -50, 1.1], [271, 244, 38, 1.2], [185, 196, -43, 0.9],
    [291, 150, 38, 1.05], [225, 111, -30, 0.85], [263, 59, 12, 0.65],
  ];
  const shape = kind === 2
    ? '<path d="M0 48C-80 5-66-45-40-53L0-30 40-53C68-44 80 7 0 48Z"/>'
    : '<path d="M0 56C-53 40-66-4-42-44C-15-71 17-61 38-36C68 1 51 44 0 56Z"/><path d="M0 54V-46M0 7L-31-15M0 24L31-1M0-17L-16-35" fill="none" stroke="#b9ce8c" stroke-width="1.5"/>';
  const foliage = kind === 1
    ? leaves.map(([x, y, r, s]) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0 48V-5" fill="none" stroke="#24523b" stroke-width="3"/><g fill="#ed7055"><ellipse cx="-19" cy="-16" rx="27" ry="35" transform="rotate(-30)"/><ellipse cx="19" cy="-16" rx="27" ry="35" transform="rotate(30)"/><ellipse cy="-35" rx="25" ry="30"/></g><circle cy="-14" r="12" fill="#233c2e"/><circle cy="-14" r="4" fill="#eec65b"/></g>`).join('')
    : leaves.map(([x, y, r, s], i) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})" fill="${kind === 2 ? (i % 2 ? '#b9c55b' : '#dae48e') : (i % 2 ? '#367052' : '#24523b')}">${shape}</g>`).join('');
  return `<svg class="${className}" viewBox="0 0 440 460" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><ellipse cx="235" cy="431" rx="93" ry="10" fill="#233c2e" opacity=".09"/><path d="M237 366C227 254 274 168 262 55M235 315L170 281M243 252L284 238M242 224L180 190M254 174L294 147M256 129L225 106" stroke="#24523b" stroke-width="4" fill="none"/>${foliage}<path d="M186 350H283L267 421Q236 438 204 421Z" fill="${kind === 1 ? '#304ee8' : '#ed7055'}"/><path d="M191 359H278M202 412Q236 425 269 412" stroke="#233c2e" stroke-width="1.2" fill="none" opacity=".3"/><ellipse cx="235" cy="350" rx="49" ry="8" fill="#be5541"/><path d="M237 365V343" stroke="#24523b" stroke-width="4"/></svg>`;
}
export const sunArt = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="21" fill="none" stroke="currentColor" stroke-width="2"/><g stroke="currentColor" stroke-width="2">${Array.from({ length: 12 }, (_, i) => `<path d="M50 10V21" transform="rotate(${i * 30} 50 50)"/>`).join('')}</g></svg>`;
export const arrow = '<span aria-hidden="true">↗</span>';
