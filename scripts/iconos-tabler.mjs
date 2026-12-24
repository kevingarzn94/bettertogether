// npm run iconos:tabler → apps/web/src/components/iconos.ts
// Una sola familia de íconos en toda la app: Tabler Icons (MIT, https://tabler.io/icons), versión «outline».
// Solo se copian los trazos de los íconos que la app usa; para agregar uno, súmalo a ICONOS y vuelve a correr el script.
import { readFileSync, writeFileSync } from 'node:fs';

/** nombre en la app → nombre en Tabler */
const ICONOS = {
  // Menú y cuenta
  inicio: 'smart-home', comida: 'tools-kitchen-2', mercado: 'shopping-cart', movimiento: 'run', progreso: 'chart-line',
  perfil: 'user', entrar: 'login-2', salir: 'logout-2', invitar: 'user-plus',
  // Acciones
  mas: 'plus', flecha: 'arrow-right', atras: 'arrow-left', check: 'check', cerrar: 'x', editar: 'pencil',
  ojo: 'eye', ojoCerrado: 'eye-off', info: 'info-circle', alerta: 'alert-triangle', camara: 'camera', foto: 'photo', cargando: 'loader-2',
  cubo: 'cube', circulo: 'circle', trofeo: 'trophy',
  // Datos del cuerpo y metas
  estatura: 'ruler-measure', peso: 'scale', meta: 'target-arrow', actividad: 'activity', energia: 'flame', proteina: 'meat', premio: 'gift',
  // Hábitos
  agua: 'droplet', sueno: 'moon', pasos: 'walk', estirar: 'stretching', fuerza: 'barbell', corazon: 'heart',
  // Comida e ingredientes (CP-04b)
  carne: 'meat', pollo: 'meat', cerdo: 'pig', pescado: 'fish', huevo: 'egg', verdura: 'carrot', ensalada: 'salad', fruta: 'apple', banano: 'banana',
  limon: 'lemon', aguacate: 'avocado', lacteo: 'milk', queso: 'cheese', grano: 'grain', pan: 'bread', sopa: 'soup', sal: 'salt',
  pimenton: 'pepper', champinon: 'mushroom', aceite: 'bottle', hoja: 'leaf', fresa: 'cherry', lata: 'package', bowl: 'bowl-chopsticks',
  // Ciclo, cocina y despensa (CP-04b)
  calendario: 'calendar-event', cocinar: 'chef-hat', reloj: 'clock', varita: 'wand', deshacer: 'arrow-back-up', despensa: 'fridge',
  canasta: 'basket', bandera: 'flag', listo: 'circle-check', pendiente: 'circle-dashed', lista: 'list-check',
  // Movimiento (CP-04c)
  pausa: 'player-pause', seguir: 'player-play', girar: 'rotate-clockwise', cambiar: 'refresh', parar: 'hand-stop', casa: 'home', calle: 'trees', ajustes: 'adjustments-horizontal', menos: 'minus',
};

const fuera = Object.entries(ICONOS).map(([nombre, tabler]) => {
  const svg = readFileSync(new URL(`../node_modules/@tabler/icons/icons/outline/${tabler}.svg`, import.meta.url), 'utf8');
  const trazos = [...svg.matchAll(/<path ([^>]*)\/>/g)]
    .map(m => m[1])
    .filter(a => !a.includes('stroke="none"'))
    .map(a => a.match(/d="([^"]+)"/)[1]);
  if (!trazos.length || /<(circle|rect|line|polyline|ellipse)/.test(svg)) throw new Error(`${tabler}: forma no soportada`);
  return `  ${nombre}: ${JSON.stringify(trazos.join(' '))}, // ${tabler}`;
});

writeFileSync(new URL('../apps/web/src/components/iconos.ts', import.meta.url),
`// Generado por scripts/iconos-tabler.mjs a partir de Tabler Icons (MIT, © Paweł Kuna). No editar a mano.
export const ICONOS = {
${fuera.join('\n')}
} as const;

export type NombreIcono = keyof typeof ICONOS;
`);
console.log(`${fuera.length} íconos`);
