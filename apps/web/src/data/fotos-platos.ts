// Fotos de los platos (apps/web/public/fotos/platos/<id>.webp). Solo con licencia que permite usarlas en una web pública,
// verificadas una por una (que muestren ESE plato). Fuente, autor y licencia de cada una: docs/creditos-fotos.md.
// Un plato sin foto muestra su ícono: nunca una foto que no corresponda.
export interface CreditoFoto { autor: string; fuente: 'Unsplash' | 'Wikimedia Commons'; pagina: string; licencia: string; licenciaUrl: string }

export const FOTOS_PLATOS: Record<string, CreditoFoto> = {};
