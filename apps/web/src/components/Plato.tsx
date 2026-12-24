// Foto del plato con su crédito visible, o un espacio con su ícono si no hay una foto buena.
// Íconos por ingrediente y por categoría para el mercado y la despensa (Tabler, ver scripts/iconos-tabler.mjs).
import type { Categoria, Receta } from '@core/recetas.ts';
import { FOTOS_PLATOS } from '../data/fotos-platos';
import { Icono } from './Icono';
import type { NombreIcono } from './iconos';

const POR_INGREDIENTE: Partial<Record<string, NombreIcono>> = {
  huevo: 'huevo', pechuga: 'pollo', muslo: 'pollo', contramuslo: 'pollo', res: 'carne', cerdo: 'cerdo',
  'res-molida': 'carne', camaron: 'pescado', tofu: 'bowl', ricotta: 'queso', manzana: 'fruta', mani: 'bowl', tilapia: 'pescado', salmon: 'pescado', atun: 'pescado', banano: 'banano', limon: 'limon', aguacate: 'aguacate', fresa: 'fresa',
  platano: 'banano', mozzarella: 'queso', feta: 'queso', 'queso-campesino': 'queso', leche: 'lacteo', yogur: 'lacteo', 'yogur-griego': 'lacteo',
  lechuga: 'ensalada', espinaca: 'hoja', cilantro: 'hoja', albahaca: 'hoja', 'cebolla-larga': 'hoja', pimenton: 'pimenton', champinon: 'champinon',
  arroz: 'grano', quinua: 'grano', avena: 'grano', pasta: 'grano', lenteja: 'grano', 'pan-integral': 'pan', 'pan-pita': 'pan', arepa: 'pan',
  tortilla: 'pan', aceite: 'aceite', 'aceite-oliva': 'aceite', soya: 'aceite', curry: 'sal', hummus: 'bowl',
};
const POR_CATEGORIA: Record<Categoria, NombreIcono> = {
  proteinas: 'carne', huevos: 'huevo', lacteos: 'lacteo', verduras: 'verdura', frutas: 'fruta', granos: 'grano',
  panaderia: 'pan', enlatados: 'lata', despensa: 'sal',
};

export const iconoDeIngrediente = (id: string, categoria: Categoria): NombreIcono => POR_INGREDIENTE[id] ?? POR_CATEGORIA[categoria];

/** Ícono del plato: el de su proteína principal (el primer ingrediente con rol proteína), o un plato. */
export function iconoDePlato(r: Receta): NombreIcono {
  for (const { id } of r.ingredientes) {
    const i = POR_INGREDIENTE[id];
    if (i && ['huevo', 'pollo', 'carne', 'cerdo', 'pescado', 'queso', 'lacteo'].includes(i)) return i;
  }
  return r.ingredientes.some(i => ['garbanzo', 'frijol-negro', 'lenteja', 'tofu'].includes(i.id)) ? 'bowl' : 'comida';
}

const base = import.meta.env.BASE_URL;

export function FotoPlato({ receta, tam = 'normal', credito = true }: { receta: Receta; tam?: 'mini' | 'normal' | 'grande'; credito?: boolean }) {
  const foto = FOTOS_PLATOS[receta.id];
  if (!foto) {
    return (
      <div className={`foto-plato foto-plato--${tam} foto-plato--vacia`} aria-hidden="true">
        <Icono nombre={iconoDePlato(receta)} tam={tam === 'mini' ? 22 : 34} />
      </div>
    );
  }
  return (
    <figure className={`foto-plato foto-plato--${tam}`}>
      <img src={`${base}fotos/platos/${receta.id}.webp`} alt={receta.nombre} loading="lazy" decoding="async" width={800} height={600} />
      {credito && tam !== 'mini' && (
        <figcaption className="foto-plato__credito">
          Foto: <a href={foto.pagina} target="_blank" rel="noopener noreferrer">{foto.autor}</a> · {foto.fuente} ·{' '}
          <a href={foto.licenciaUrl} target="_blank" rel="noopener noreferrer">{foto.licencia}</a>
        </figcaption>
      )}
    </figure>
  );
}
