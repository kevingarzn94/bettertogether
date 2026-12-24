// Biblioteca de ejercicios de Movimiento (CP-04c). Técnica general para personas sanas; no es rehabilitación ni consejo clínico.
// Cada id tiene su movimiento 3D en apps/web/src/lab3d/movimientos.ts. Fuentes y reglas: docs/rutinas.md.

export type Musculo = 'cuadriceps' | 'isquios' | 'gluteos' | 'gemelos' | 'abdomen' | 'oblicuos' | 'lumbar' | 'dorsales' | 'espalda-alta' | 'pecho' | 'hombros' | 'biceps' | 'triceps' | 'antebrazos';
export const MUSCULOS: Record<Musculo, string> = {
  cuadriceps: 'Muslo (adelante)', isquios: 'Muslo (atrás)', gluteos: 'Glúteos', gemelos: 'Pantorrilla', abdomen: 'Abdomen', oblicuos: 'Costados del abdomen', lumbar: 'Espalda baja',
  dorsales: 'Espalda (a los lados)', 'espalda-alta': 'Espalda alta', pecho: 'Pecho', hombros: 'Hombros', biceps: 'Bíceps', triceps: 'Tríceps', antebrazos: 'Antebrazos y agarre',
};

export type Lugar = 'gimnasio' | 'calle' | 'casa';
export const LUGARES: { id: Lugar; nombre: string; detalle: string }[] = [
  { id: 'gimnasio', nombre: 'Gimnasio', detalle: 'Mancuernas, barra, poleas y máquinas' },
  { id: 'calle', nombre: 'Parque o calle', detalle: 'Barras del parque, una banca y tu cuerpo' },
  { id: 'casa', nombre: 'Casa', detalle: 'Piso, una silla firme y una mochila' },
];

/** Zonas que una persona puede pedir cuidar: solo sirven para QUITAR ejercicios que las cargan, nunca para prescribir. */
export type Zona = 'espalda-baja' | 'rodillas' | 'hombros' | 'munecas' | 'cuello' | 'cadera' | 'impacto';
export const ZONAS: { id: Zona; nombre: string }[] = [
  { id: 'espalda-baja', nombre: 'Espalda baja' }, { id: 'rodillas', nombre: 'Rodillas' }, { id: 'hombros', nombre: 'Hombros' }, { id: 'munecas', nombre: 'Muñecas o codos' },
  { id: 'cuello', nombre: 'Cuello' }, { id: 'cadera', nombre: 'Cadera' }, { id: 'impacto', nombre: 'Saltos e impacto' },
];

/** Qué hace el cuerpo: con esto la rutina reparte el trabajo y propone cambios equivalentes. */
export type Patron = 'rodilla' | 'cadera' | 'empuje-h' | 'empuje-v' | 'halar-h' | 'halar-v' | 'biceps' | 'triceps' | 'hombro' | 'abdomen' | 'pantorrilla' | 'cardio' | 'calentar' | 'estirar';
export const PATRONES: Record<Patron, string> = {
  rodilla: 'Pierna (adelante)', cadera: 'Pierna (atrás) y glúteo', 'empuje-h': 'Pecho', 'empuje-v': 'Hombro, empujar', 'halar-h': 'Espalda, remar', 'halar-v': 'Espalda, colgarse y halar',
  biceps: 'Bíceps', triceps: 'Tríceps', hombro: 'Hombro', abdomen: 'Abdomen', pantorrilla: 'Pantorrilla', cardio: 'Cardio', calentar: 'Calentar', estirar: 'Estirar',
};

export type Logro = 'sentadillas' | 'flexiones' | 'plancha' | 'trote' | 'barra' | 'dominada';
/** Lo que la persona ya logra hoy: decide desde qué variante arranca cada movimiento. */
export const LOGROS: { id: Logro; nombre: string }[] = [
  { id: 'sentadillas', nombre: '15 sentadillas seguidas sin ayuda' }, { id: 'flexiones', nombre: '8 flexiones en el piso' }, { id: 'plancha', nombre: '30 segundos de plancha' },
  { id: 'trote', nombre: 'Trotar 10 minutos sin parar' }, { id: 'barra', nombre: 'Entreno con barra y conozco la técnica' }, { id: 'dominada', nombre: '1 dominada completa' },
];

export interface Ejercicio {
  id: string;
  nombre: string;
  patron: Patron;
  principales: Musculo[];
  ayudan: Musculo[];
  lugares: Lugar[];
  /** Qué hace falta, en palabras. null = nada. */
  equipo: string | null;
  /** Desde qué experiencia se propone solo. 1 = para empezar. */
  nivel: 1 | 2 | 3;
  /** Logro que debe tener marcado para que la rutina lo proponga. */
  requiere?: Logro;
  carga: Zona[];
  /** Por tiempo (segundos) en vez de repeticiones. */
  porTiempo?: boolean;
  porLado?: boolean;
  /** Se le puede poner peso (para anotar y proponer subir). */
  conPeso?: boolean;
  pasos: string[];
  errores: string[];
}

const G: Lugar[] = ['gimnasio'], TODOS: Lugar[] = ['gimnasio', 'calle', 'casa'], SIN_GYM: Lugar[] = ['calle', 'casa'], BARRA: Lugar[] = ['gimnasio', 'calle'], CASA_GYM: Lugar[] = ['gimnasio', 'casa'];

export const EJERCICIOS: Ejercicio[] = [
  // ── Pierna, adelante ──
  { id: 'sentadilla-banco', nombre: 'Sentadilla a la banca', patron: 'rodilla', principales: ['cuadriceps', 'gluteos'], ayudan: ['isquios', 'abdomen'], lugares: TODOS, equipo: 'Una banca o silla firme', nivel: 1, carga: ['rodillas'],
    pasos: ['Párate delante de la banca, pies al ancho de los hombros.', 'Lleva la cadera atrás y baja hasta rozar el asiento, sin dejarte caer.', 'Empuja el piso con todo el pie y sube.'], errores: ['Dejarse caer en la banca.', 'Que las rodillas se junten al subir.', 'Levantar los talones.'] },
  { id: 'sentadilla', nombre: 'Sentadilla', patron: 'rodilla', principales: ['cuadriceps', 'gluteos'], ayudan: ['isquios', 'abdomen'], lugares: TODOS, equipo: null, nivel: 1, requiere: 'sentadillas', carga: ['rodillas'],
    pasos: ['Pies al ancho de los hombros, puntas un poco afuera.', 'Baja llevando la cadera atrás y abajo, pecho arriba.', 'Baja hasta donde controles sin dolor y sube empujando el piso.'], errores: ['Redondear la espalda al bajar.', 'Que las rodillas se vayan hacia adentro.', 'Bajar rápido y rebotar.'] },
  { id: 'sentadilla-copa', nombre: 'Sentadilla con mancuerna al pecho', patron: 'rodilla', principales: ['cuadriceps', 'gluteos'], ayudan: ['abdomen', 'isquios'], lugares: G, equipo: 'Una mancuerna', nivel: 1, conPeso: true, carga: ['rodillas'],
    pasos: ['Sostén la mancuerna vertical contra el pecho.', 'Baja con el tronco firme, codos por dentro de las rodillas.', 'Sube empujando el piso con todo el pie.'], errores: ['Separar la mancuerna del pecho.', 'Echarse hacia adelante.', 'Levantar los talones.'] },
  { id: 'sentadilla-barra', nombre: 'Sentadilla con barra', patron: 'rodilla', principales: ['cuadriceps', 'gluteos'], ayudan: ['isquios', 'lumbar', 'abdomen'], lugares: G, equipo: 'Barra y soporte con topes de seguridad', nivel: 2, requiere: 'barra', conPeso: true, carga: ['rodillas', 'espalda-baja', 'hombros', 'cuello'],
    pasos: ['Barra sobre la parte alta de la espalda, no sobre el cuello.', 'Toma aire, aprieta el abdomen y baja con control.', 'Sube con la barra siempre sobre la mitad del pie.'], errores: ['Poner más peso del que controlas.', 'Que la cadera suba antes que el pecho.', 'Entrenar sin topes de seguridad.'] },
  { id: 'prensa', nombre: 'Prensa de piernas', patron: 'rodilla', principales: ['cuadriceps', 'gluteos'], ayudan: ['isquios'], lugares: G, equipo: 'Máquina de prensa', nivel: 1, conPeso: true, carga: ['rodillas'],
    pasos: ['Espalda y cadera bien apoyadas, pies al ancho de los hombros.', 'Baja la placa hasta donde la cadera no se despegue.', 'Empuja sin estirar del todo las rodillas.'], errores: ['Despegar la cadera del asiento.', 'Bloquear las rodillas de golpe.', 'Bajar demasiado rápido.'] },
  { id: 'zancada-atras', nombre: 'Zancada hacia atrás', patron: 'rodilla', principales: ['cuadriceps', 'gluteos'], ayudan: ['isquios', 'gemelos'], lugares: TODOS, equipo: null, nivel: 1, requiere: 'sentadillas', porLado: true, carga: ['rodillas', 'cadera'],
    pasos: ['De pie, da un paso largo hacia atrás.', 'Baja la rodilla de atrás hacia el piso, tronco alto.', 'Empuja con el pie de adelante para volver.'], errores: ['Dar un paso muy corto.', 'Golpear la rodilla contra el piso.', 'Perder el equilibrio por ir rápido.'] },
  { id: 'subida-cajon', nombre: 'Subida al cajón', patron: 'rodilla', principales: ['cuadriceps', 'gluteos'], ayudan: ['isquios', 'gemelos'], lugares: TODOS, equipo: 'Un cajón, escalón o banca firme', nivel: 1, porLado: true, carga: ['rodillas'],
    pasos: ['Apoya todo el pie sobre el cajón.', 'Sube empujando con esa pierna, sin impulsarte con la de abajo.', 'Baja despacio y con control.'], errores: ['Usar un apoyo que se mueve.', 'Impulsarse con el pie de abajo.', 'Dejarse caer al bajar.'] },
  // ── Pierna, atrás y glúteo ──
  { id: 'puente-gluteo', nombre: 'Puente de glúteo', patron: 'cadera', principales: ['gluteos'], ayudan: ['isquios', 'abdomen'], lugares: TODOS, equipo: null, nivel: 1, carga: [],
    pasos: ['Boca arriba, rodillas dobladas y pies cerca de la cadera.', 'Aprieta los glúteos y sube la cadera hasta alinear el tronco.', 'Sostén un segundo y baja despacio.'], errores: ['Arquear la espalda para subir más.', 'Empujar con la punta de los pies.', 'Bajar de golpe.'] },
  { id: 'peso-muerto-rumano', nombre: 'Peso muerto rumano', patron: 'cadera', principales: ['isquios', 'gluteos'], ayudan: ['lumbar', 'espalda-alta', 'antebrazos'], lugares: G, equipo: 'Dos mancuernas', nivel: 1, conPeso: true, carga: ['espalda-baja'],
    pasos: ['Mancuernas frente a los muslos, rodillas apenas dobladas.', 'Lleva la cadera atrás y baja las mancuernas pegadas a las piernas.', 'Cuando sientas estirar atrás, vuelve empujando la cadera al frente.'], errores: ['Redondear la espalda.', 'Convertirlo en sentadilla.', 'Alejar las mancuernas del cuerpo.'] },
  { id: 'peso-muerto', nombre: 'Peso muerto con barra', patron: 'cadera', principales: ['gluteos', 'isquios'], ayudan: ['lumbar', 'cuadriceps', 'espalda-alta', 'antebrazos'], lugares: G, equipo: 'Barra y discos', nivel: 2, requiere: 'barra', conPeso: true, carga: ['espalda-baja', 'cadera'],
    pasos: ['Barra sobre la mitad del pie, espalda larga y abdomen firme.', 'Empuja el piso y sube la barra pegada a las piernas.', 'Baja llevando la cadera atrás, con el mismo control.'], errores: ['Halar con la espalda redondeada.', 'Tirones para arrancar la barra.', 'Echarse hacia atrás arriba.'] },
  { id: 'empuje-cadera', nombre: 'Empuje de cadera con barra', patron: 'cadera', principales: ['gluteos'], ayudan: ['isquios', 'cuadriceps'], lugares: G, equipo: 'Banca, barra y protector', nivel: 2, conPeso: true, carga: ['cadera'],
    pasos: ['Espalda alta en la banca y barra con protector sobre la cadera.', 'Empuja con los talones hasta que el tronco quede horizontal.', 'Aprieta los glúteos un segundo y baja con control.'], errores: ['Arquear la espalda baja arriba.', 'Pies muy lejos o muy cerca.', 'Mirar al techo doblando el cuello.'] },
  { id: 'peso-muerto-una-pierna', nombre: 'Peso muerto a una pierna', patron: 'cadera', principales: ['isquios', 'gluteos'], ayudan: ['lumbar', 'gemelos'], lugares: TODOS, equipo: null, nivel: 2, requiere: 'sentadillas', porLado: true, carga: ['espalda-baja', 'cadera'],
    pasos: ['De pie en una pierna, rodilla suave.', 'Inclina el tronco mientras la otra pierna va atrás, como una balanza.', 'Vuelve apretando el glúteo de la pierna de apoyo.'], errores: ['Abrir la cadera hacia un lado.', 'Redondear la espalda.', 'Ir rápido y perder el equilibrio.'] },
  { id: 'elevacion-talones', nombre: 'Elevación de talones', patron: 'pantorrilla', principales: ['gemelos'], ayudan: [], lugares: TODOS, equipo: null, nivel: 1, carga: [],
    pasos: ['De pie, cerca de una pared por si necesitas apoyo.', 'Sube los talones todo lo que puedas.', 'Sostén un segundo y baja despacio.'], errores: ['Rebotar.', 'Doblar las rodillas.', 'Irse hacia los dedos pequeños.'] },
  // ── Pecho ──
  { id: 'flexion-inclinada', nombre: 'Flexión con manos en la banca', patron: 'empuje-h', principales: ['pecho', 'triceps'], ayudan: ['hombros', 'abdomen'], lugares: TODOS, equipo: 'Una banca o mesa firme', nivel: 1, carga: ['hombros', 'munecas'],
    pasos: ['Manos en la banca, un poco más abiertas que los hombros.', 'Cuerpo recto de la cabeza a los talones.', 'Baja el pecho hacia la banca y empuja.'], errores: ['Hundir la cadera.', 'Abrir los codos en cruz.', 'Bajar solo la cabeza.'] },
  { id: 'flexion', nombre: 'Flexión de brazos', patron: 'empuje-h', principales: ['pecho', 'triceps'], ayudan: ['hombros', 'abdomen'], lugares: TODOS, equipo: null, nivel: 1, requiere: 'flexiones', carga: ['hombros', 'munecas'],
    pasos: ['Manos bajo los hombros, cuerpo recto y abdomen firme.', 'Baja el pecho casi hasta el piso, codos a unos 45 grados.', 'Empuja el piso hasta estirar los brazos.'], errores: ['Hundir o levantar la cadera.', 'Abrir los codos en cruz.', 'Hacer medias repeticiones.'] },
  { id: 'press-mancuernas', nombre: 'Press de pecho con mancuernas', patron: 'empuje-h', principales: ['pecho', 'triceps'], ayudan: ['hombros'], lugares: G, equipo: 'Banca y dos mancuernas', nivel: 1, conPeso: true, carga: ['hombros', 'munecas'],
    pasos: ['Acostado, pies firmes en el piso, mancuernas a los lados del pecho.', 'Empuja hacia arriba hasta casi estirar los brazos.', 'Baja despacio, con los codos por debajo de los hombros.'], errores: ['Chocar las mancuernas arriba.', 'Bajar sin control.', 'Doblar las muñecas hacia atrás.'] },
  { id: 'press-banca', nombre: 'Press de banca con barra', patron: 'empuje-h', principales: ['pecho', 'triceps'], ayudan: ['hombros'], lugares: G, equipo: 'Banca, barra y alguien que asista', nivel: 2, requiere: 'barra', conPeso: true, carga: ['hombros', 'munecas'],
    pasos: ['Ojos debajo de la barra, pies firmes y hombros atrás.', 'Baja la barra a la mitad del pecho.', 'Empuja hasta estirar los brazos.'], errores: ['Entrenar pesado sin alguien que asista.', 'Rebotar la barra en el pecho.', 'Levantar la cadera.'] },
  // ── Hombro ──
  { id: 'press-hombro', nombre: 'Press de hombro con mancuernas', patron: 'empuje-v', principales: ['hombros', 'triceps'], ayudan: ['espalda-alta', 'abdomen'], lugares: G, equipo: 'Dos mancuernas', nivel: 1, conPeso: true, carga: ['hombros', 'cuello', 'espalda-baja'],
    pasos: ['Mancuernas a la altura de los hombros, abdomen firme.', 'Empuja hacia arriba sin arquear la espalda.', 'Baja despacio hasta la altura de las orejas.'], errores: ['Arquear la espalda baja.', 'Subir los hombros a las orejas.', 'Usar las piernas para impulsar.'] },
  { id: 'flexion-pica', nombre: 'Flexión en pica', patron: 'empuje-v', principales: ['hombros', 'triceps'], ayudan: ['pecho', 'espalda-alta'], lugares: SIN_GYM, equipo: null, nivel: 2, requiere: 'flexiones', carga: ['hombros', 'munecas', 'cuello'],
    pasos: ['Manos y pies en el piso, cadera arriba como una V invertida.', 'Dobla los codos y acerca la cabeza al piso.', 'Empuja hasta volver a la V.'], errores: ['Apoyar el peso en la cabeza.', 'Bajar la cadera.', 'Abrir los codos.'] },
  { id: 'elevacion-lateral', nombre: 'Elevación lateral', patron: 'hombro', principales: ['hombros'], ayudan: ['espalda-alta'], lugares: G, equipo: 'Dos mancuernas livianas', nivel: 1, conPeso: true, carga: ['hombros', 'cuello'],
    pasos: ['Mancuernas a los lados, codos apenas doblados.', 'Sube los brazos hasta la altura de los hombros.', 'Baja despacio, sin dejar caer.'], errores: ['Balancear el cuerpo.', 'Subir por encima de los hombros.', 'Escoger mucho peso.'] },
  // ── Espalda ──
  { id: 'remo-polea', nombre: 'Remo sentado en polea', patron: 'halar-h', principales: ['espalda-alta', 'dorsales'], ayudan: ['biceps', 'antebrazos'], lugares: G, equipo: 'Polea baja', nivel: 1, conPeso: true, carga: [],
    pasos: ['Sentado, espalda larga y rodillas apenas dobladas.', 'Lleva la barra hacia el ombligo juntando los omoplatos.', 'Vuelve despacio, sin redondear la espalda.'], errores: ['Mecerse para halar.', 'Encoger los hombros.', 'Soltar rápido de regreso.'] },
  { id: 'remo-mancuernas', nombre: 'Remo inclinado con mancuernas', patron: 'halar-h', principales: ['espalda-alta', 'dorsales'], ayudan: ['biceps', 'lumbar', 'antebrazos'], lugares: G, equipo: 'Dos mancuernas', nivel: 1, conPeso: true, carga: ['espalda-baja'],
    pasos: ['Inclina el tronco desde la cadera, espalda larga.', 'Lleva los codos hacia atrás, pegados al cuerpo.', 'Baja despacio hasta estirar los brazos.'], errores: ['Redondear la espalda.', 'Levantar el tronco en cada repetición.', 'Halar con el cuello.'] },
  { id: 'remo-mochila', nombre: 'Remo con mochila', patron: 'halar-h', principales: ['espalda-alta', 'dorsales'], ayudan: ['biceps', 'lumbar', 'antebrazos'], lugares: SIN_GYM, equipo: 'Una mochila con libros o botellas', nivel: 1, conPeso: true, carga: ['espalda-baja'],
    pasos: ['Toma la mochila por las correas e inclina el tronco desde la cadera.', 'Llévala hacia el ombligo juntando los omoplatos.', 'Baja despacio, con la espalda larga.'], errores: ['Redondear la espalda.', 'Llenarla de más.', 'Usar impulso.'] },
  { id: 'remo-invertido', nombre: 'Remo invertido en barra baja', patron: 'halar-h', principales: ['espalda-alta', 'dorsales'], ayudan: ['biceps', 'abdomen', 'antebrazos'], lugares: BARRA, equipo: 'Una barra firme a la altura de la cintura', nivel: 1, carga: ['hombros'],
    pasos: ['Cuélgate debajo de la barra, talones en el piso y cuerpo recto.', 'Lleva el pecho a la barra juntando los omoplatos.', 'Baja despacio. Más vertical es más fácil.'], errores: ['Dejar caer la cadera.', 'Halar solo con los brazos.', 'Usar una barra que se mueve.'] },
  { id: 'jalon-pecho', nombre: 'Jalón al pecho', patron: 'halar-v', principales: ['dorsales'], ayudan: ['biceps', 'espalda-alta', 'antebrazos'], lugares: G, equipo: 'Polea alta', nivel: 1, conPeso: true, carga: ['hombros'],
    pasos: ['Sentado, toma la barra un poco más ancha que los hombros.', 'Baja la barra hacia la parte alta del pecho, codos abajo.', 'Sube despacio hasta estirar los brazos.'], errores: ['Llevar la barra detrás de la nuca.', 'Echarse muy atrás.', 'Soltar de golpe.'] },
  { id: 'colgarse', nombre: 'Colgarse y activar la espalda', patron: 'halar-v', principales: ['dorsales', 'antebrazos'], ayudan: ['espalda-alta', 'hombros'], lugares: BARRA, equipo: 'Una barra alta', nivel: 1, porTiempo: true, carga: ['hombros', 'munecas'],
    pasos: ['Cuélgate con los brazos estirados y agarre firme.', 'Baja los hombros lejos de las orejas, sin doblar los codos.', 'Sostén, suelta un poco y repite.'], errores: ['Doblar los codos.', 'Balancearse.', 'Soltarse de golpe: baja con apoyo.'] },
  { id: 'dominada-negativa', nombre: 'Dominada, solo la bajada', patron: 'halar-v', principales: ['dorsales', 'biceps'], ayudan: ['espalda-alta', 'antebrazos', 'abdomen'], lugares: BARRA, equipo: 'Barra alta y un cajón para subir', nivel: 2, carga: ['hombros', 'munecas'],
    pasos: ['Súbete con ayuda del cajón hasta tener el mentón sobre la barra.', 'Baja lo más despacio que puedas, unos 5 segundos.', 'Apoya los pies, sube otra vez con el cajón y repite.'], errores: ['Dejarse caer al final.', 'Encoger los hombros.', 'Seguir cuando ya no controlas la bajada.'] },
  { id: 'dominada', nombre: 'Dominada', patron: 'halar-v', principales: ['dorsales', 'biceps'], ayudan: ['espalda-alta', 'antebrazos', 'abdomen'], lugares: BARRA, equipo: 'Una barra alta', nivel: 2, requiere: 'dominada', carga: ['hombros', 'munecas'],
    pasos: ['Cuelga con los brazos estirados y el abdomen firme.', 'Lleva los codos hacia abajo hasta pasar el mentón de la barra.', 'Baja con control hasta estirar los brazos.'], errores: ['Balancearse para subir.', 'Hacer medias repeticiones.', 'Encoger los hombros.'] },
  // ── Brazos ──
  { id: 'curl', nombre: 'Curl de bíceps', patron: 'biceps', principales: ['biceps'], ayudan: ['antebrazos'], lugares: G, equipo: 'Dos mancuernas', nivel: 1, conPeso: true, carga: ['munecas'],
    pasos: ['De pie, codos pegados al cuerpo.', 'Sube las mancuernas girando las palmas hacia arriba.', 'Baja despacio hasta estirar los brazos.'], errores: ['Balancear la espalda.', 'Adelantar los codos.', 'Bajar de golpe.'] },
  { id: 'extension-polea', nombre: 'Extensión de tríceps en polea', patron: 'triceps', principales: ['triceps'], ayudan: ['antebrazos'], lugares: G, equipo: 'Polea alta', nivel: 1, conPeso: true, carga: ['munecas'],
    pasos: ['Codos pegados al cuerpo, tronco apenas inclinado.', 'Empuja la barra hacia abajo hasta estirar los brazos.', 'Sube despacio sin mover los codos.'], errores: ['Separar los codos.', 'Empujar con el cuerpo.', 'Subir muy rápido.'] },
  { id: 'extension-cabeza', nombre: 'Extensión de tríceps sobre la cabeza', patron: 'triceps', principales: ['triceps'], ayudan: ['hombros', 'abdomen'], lugares: G, equipo: 'Una mancuerna', nivel: 1, conPeso: true, carga: ['hombros', 'munecas', 'cuello'],
    pasos: ['Sostén la mancuerna con las dos manos sobre la cabeza.', 'Dobla los codos y bájala detrás de la cabeza.', 'Estira los brazos sin arquear la espalda.'], errores: ['Abrir mucho los codos.', 'Arquear la espalda baja.', 'Golpear el cuello al bajar.'] },
  { id: 'fondos-banco', nombre: 'Fondos en la banca', patron: 'triceps', principales: ['triceps'], ayudan: ['pecho', 'hombros'], lugares: TODOS, equipo: 'Una banca firme', nivel: 2, carga: ['hombros', 'munecas'],
    pasos: ['Manos en el borde de la banca, cadera cerca.', 'Baja doblando los codos hacia atrás, poco recorrido.', 'Empuja hasta estirar los brazos.'], errores: ['Bajar demasiado y forzar el hombro.', 'Alejar la cadera de la banca.', 'Abrir los codos.'] },
  // ── Abdomen ──
  { id: 'bicho-muerto', nombre: 'Bicho muerto', patron: 'abdomen', principales: ['abdomen'], ayudan: ['oblicuos', 'cuadriceps'], lugares: TODOS, equipo: null, nivel: 1, porLado: true, carga: [],
    pasos: ['Boca arriba, brazos al techo y rodillas a 90 grados.', 'Estira un brazo atrás y la pierna contraria, espalda pegada al piso.', 'Vuelve y cambia de lado.'], errores: ['Despegar la espalda baja del piso.', 'Aguantar la respiración.', 'Ir muy rápido.'] },
  { id: 'perro-pajaro', nombre: 'Perro y pájaro', patron: 'abdomen', principales: ['lumbar', 'gluteos'], ayudan: ['abdomen', 'hombros'], lugares: TODOS, equipo: null, nivel: 1, porLado: true, carga: ['munecas'],
    pasos: ['En cuatro apoyos, manos bajo los hombros.', 'Estira un brazo y la pierna contraria hasta alinearlos.', 'Sostén un segundo y cambia de lado.'], errores: ['Girar la cadera.', 'Subir la pierna más que la espalda.', 'Dejar caer la cabeza.'] },
  { id: 'plancha', nombre: 'Plancha', patron: 'abdomen', principales: ['abdomen'], ayudan: ['oblicuos', 'hombros', 'gluteos'], lugares: TODOS, equipo: null, nivel: 1, porTiempo: true, carga: ['hombros'],
    pasos: ['Antebrazos en el piso, codos bajo los hombros.', 'Cuerpo recto, aprieta abdomen y glúteos.', 'Respira normal mientras sostienes.'], errores: ['Hundir la espalda baja.', 'Levantar la cadera.', 'Aguantar la respiración.'] },
  { id: 'plancha-lateral', nombre: 'Plancha lateral', patron: 'abdomen', principales: ['oblicuos'], ayudan: ['abdomen', 'gluteos', 'hombros'], lugares: TODOS, equipo: null, nivel: 2, requiere: 'plancha', porTiempo: true, porLado: true, carga: ['hombros'],
    pasos: ['De lado, codo bajo el hombro y pies juntos.', 'Sube la cadera hasta alinear el cuerpo.', 'Sostén respirando y cambia de lado.'], errores: ['Dejar caer la cadera.', 'Girar el pecho al piso.', 'Hundir el hombro.'] },
  { id: 'abdominal', nombre: 'Abdominal corto', patron: 'abdomen', principales: ['abdomen'], ayudan: ['oblicuos'], lugares: CASA_GYM, equipo: null, nivel: 1, carga: ['cuello', 'espalda-baja'],
    pasos: ['Boca arriba, rodillas dobladas y manos junto a la cabeza.', 'Despega los omoplatos llevando las costillas a la cadera.', 'Baja despacio.'], errores: ['Halar la cabeza con las manos.', 'Subir con impulso.', 'Pegar el mentón al pecho.'] },
  // ── Cardio ──
  { id: 'caminar', nombre: 'Caminar a buen paso', patron: 'cardio', principales: ['gemelos', 'gluteos'], ayudan: ['cuadriceps', 'isquios'], lugares: TODOS, equipo: null, nivel: 1, porTiempo: true, carga: [],
    pasos: ['Paso ágil: puedes hablar, pero no cantar.', 'Brazos sueltos, mirada al frente.', 'Sube el ritmo poco a poco.'], errores: ['Arrancar muy rápido.', 'Mirar el celular al caminar.', 'Zapatos sin apoyo.'] },
  { id: 'trotar', nombre: 'Trote suave', patron: 'cardio', principales: ['cuadriceps', 'gemelos'], ayudan: ['isquios', 'gluteos'], lugares: BARRA, equipo: null, nivel: 1, requiere: 'trote', porTiempo: true, carga: ['impacto', 'rodillas'],
    pasos: ['Pasos cortos y suaves.', 'Tronco apenas inclinado, hombros sueltos.', 'Si te falta el aire, alterna con caminar.'], errores: ['Zancadas muy largas.', 'Apretar puños y hombros.', 'Subir el ritmo demasiado pronto.'] },
  { id: 'bicicleta', nombre: 'Bicicleta', patron: 'cardio', principales: ['cuadriceps', 'gluteos'], ayudan: ['isquios', 'gemelos'], lugares: BARRA, equipo: 'Bicicleta (fija o en la calle, con casco)', nivel: 1, porTiempo: true, carga: [],
    pasos: ['Ajusta el sillín: abajo, la rodilla queda apenas doblada.', 'Pedalea redondo y constante.', 'Sube la resistencia solo si mantienes el ritmo.'], errores: ['Sillín muy bajo.', 'Encorvar la espalda.', 'Demasiada resistencia al inicio.'] },
  { id: 'subir-escaleras', nombre: 'Subir y bajar un escalón', patron: 'cardio', principales: ['cuadriceps', 'gluteos'], ayudan: ['gemelos', 'isquios'], lugares: TODOS, equipo: 'Un escalón firme', nivel: 1, porTiempo: true, carga: ['rodillas'],
    pasos: ['Sube un pie, luego el otro, apoyando toda la planta.', 'Baja en el mismo orden, con control.', 'Cambia de pierna cada minuto.'], errores: ['Pisar solo con la punta.', 'Usar un escalón inestable.', 'Bajar mirando hacia otro lado.'] },
  { id: 'saltar-lazo', nombre: 'Saltar lazo', patron: 'cardio', principales: ['gemelos'], ayudan: ['cuadriceps', 'hombros', 'antebrazos'], lugares: TODOS, equipo: 'Un lazo', nivel: 2, requiere: 'trote', porTiempo: true, carga: ['impacto', 'rodillas'],
    pasos: ['Codos cerca del cuerpo; el giro sale de las muñecas.', 'Saltos bajitos, cayendo suave.', 'Alterna 30 segundos de salto y 30 de descanso.'], errores: ['Saltar muy alto.', 'Caer con las piernas rígidas.', 'Girar con todo el brazo.'] },
  // ── Calentar y estirar ──
  { id: 'marcha', nombre: 'Marcha con rodillas arriba', patron: 'calentar', principales: ['cuadriceps'], ayudan: ['abdomen', 'gemelos'], lugares: TODOS, equipo: null, nivel: 1, porTiempo: true, carga: [],
    pasos: ['Marcha en el sitio subiendo las rodillas.', 'Acompaña con los brazos.', 'Empieza suave y ve subiendo el ritmo.'], errores: ['Echarse hacia atrás.', 'Pisar fuerte.', 'Empezar a toda velocidad.'] },
  { id: 'circulos-brazos', nombre: 'Círculos de brazos', patron: 'calentar', principales: ['hombros'], ayudan: ['espalda-alta'], lugares: TODOS, equipo: null, nivel: 1, porTiempo: true, carga: ['hombros'],
    pasos: ['Brazos estirados, círculos amplios y lentos.', 'La mitad del tiempo en un sentido y la mitad en el otro.', 'Hazlos más pequeños si algo molesta.'], errores: ['Ir muy rápido.', 'Encoger los hombros.', 'Arquear la espalda.'] },
  { id: 'gato-vaca', nombre: 'Gato y vaca', patron: 'calentar', principales: ['lumbar', 'abdomen'], ayudan: ['espalda-alta'], lugares: TODOS, equipo: null, nivel: 1, porTiempo: true, carga: ['munecas'],
    pasos: ['En cuatro apoyos, manos bajo los hombros.', 'Redondea la espalda soltando el aire.', 'Luego baja el ombligo y mira al frente tomando aire.'], errores: ['Forzar el rango.', 'Ir rápido.', 'Doblar los codos.'] },
  { id: 'estirar-isquios', nombre: 'Estirar atrás del muslo', patron: 'estirar', principales: ['isquios'], ayudan: ['gemelos'], lugares: TODOS, equipo: null, nivel: 1, porTiempo: true, porLado: true, carga: [],
    pasos: ['Un talón adelante, pierna estirada.', 'Inclínate desde la cadera con la espalda larga.', 'Quédate donde estira suave, sin dolor.'], errores: ['Redondear la espalda.', 'Rebotar.', 'Aguantar la respiración.'] },
  { id: 'estirar-cuadriceps', nombre: 'Estirar adelante del muslo', patron: 'estirar', principales: ['cuadriceps'], ayudan: [], lugares: TODOS, equipo: null, nivel: 1, porTiempo: true, porLado: true, carga: ['rodillas'],
    pasos: ['De pie, cerca de una pared por si necesitas apoyo.', 'Toma el pie por detrás, rodillas juntas.', 'Aprieta el glúteo y respira.'], errores: ['Arquear la espalda.', 'Separar mucho la rodilla.', 'Halar con fuerza.'] },
  { id: 'nino', nombre: 'Postura del niño', patron: 'estirar', principales: ['dorsales', 'lumbar'], ayudan: ['hombros'], lugares: TODOS, equipo: null, nivel: 1, porTiempo: true, carga: ['rodillas'],
    pasos: ['De rodillas, lleva la cadera hacia los talones.', 'Estira los brazos al frente y suelta la cabeza.', 'Respira lento.'], errores: ['Forzar la cadera hacia abajo.', 'Tensar el cuello.', 'Aguantar el aire.'] },
];

const porId = new Map(EJERCICIOS.map(e => [e.id, e]));
export const ejercicio = (id: string): Ejercicio | null => porId.get(id) ?? null;

/** Metas de habilidad: opcionales, cada persona las activa. La etapa la marca la persona cuando la domina. */
export type HabilidadId = 'dominada' | 'flexion';
export const HABILIDADES: { id: HabilidadId; nombre: string; patron: Patron; etapas: { ejercicio: string; nombre: string; meta: string }[] }[] = [
  { id: 'dominada', nombre: 'Mi primera dominada', patron: 'halar-v', etapas: [
    { ejercicio: 'colgarse', nombre: 'Colgarse con agarre firme', meta: '3 veces de 30 segundos' },
    { ejercicio: 'remo-invertido', nombre: 'Remo invertido', meta: '3 series de 10' },
    { ejercicio: 'dominada-negativa', nombre: 'Bajada lenta', meta: '3 series de 5, bajando en 5 segundos' },
    { ejercicio: 'dominada', nombre: 'Primera dominada', meta: '1 completa, sin balanceo' }] },
  { id: 'flexion', nombre: 'Mis primeras 10 flexiones', patron: 'empuje-h', etapas: [
    { ejercicio: 'plancha', nombre: 'Plancha firme', meta: '3 veces de 30 segundos' },
    { ejercicio: 'flexion-inclinada', nombre: 'Flexión con manos en la banca', meta: '3 series de 12' },
    { ejercicio: 'flexion', nombre: '10 flexiones en el piso', meta: '10 seguidas, cuerpo recto' }] },
];
