export type Macro = 'proteina' | 'carbohidrato' | 'grasa' | 'fibra';

const NOMBRE: Record<Macro, string> = { proteina: 'Proteína', carbohidrato: 'Carbohidratos', grasa: 'Grasas', fibra: 'Fibra' };
const g = (n: number) => `${Math.round(n).toLocaleString('es-CO')} g`;

/** Barra de un macronutriente: lo que lleva frente a su meta, con «faltan X g» en texto.
 *  «aprox» marca cifras estimadas (el carbohidrato sale de la energía que queda tras proteína y grasa). */
export function BarraMacro({ macro, lleva, meta, aprox }: { macro: Macro; lleva: number; meta: number; aprox?: boolean }) {
  const faltan = Math.max(0, Math.round(meta - lleva));
  const p = meta > 0 ? Math.min(1, Math.max(0, lleva / meta)) : 0;
  const texto = faltan > 0 ? <>faltan <strong>{g(faltan)}</strong></> : <strong>meta cumplida</strong>;
  return (
    <div className={`macro macro--${macro}`}>
      <span className="macro__nombre">{NOMBRE[macro]}{aprox && <small> aprox.</small>}</span>
      <span className="macro__pista" role="meter" aria-valuemin={0} aria-valuemax={Math.round(meta)} aria-valuenow={Math.round(Math.min(lleva, meta))}
        aria-label={`${NOMBRE[macro]}${aprox ? ' aproximado' : ''}: ${g(lleva)} de ${g(meta)}`}>
        <span className="macro__valor" style={{ transform: `scaleX(${p})` }} />
      </span>
      <span className="macro__faltan">{texto}</span>
    </div>
  );
}
