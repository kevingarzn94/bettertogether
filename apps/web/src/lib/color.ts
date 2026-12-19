/** Color de una persona dibujado sobre el panel oscuro: los muy oscuros (tinta) se aclaran para que se vean. */
export function colorEnOscuro(c: string): string {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(c);
  if (!m) return '#ff9aa8';
  const [r, g, b] = m.slice(1).map(h => parseInt(h, 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.12 ? '#f2f0ee' : c;
}
