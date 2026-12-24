// Galería de desarrollo: todos los movimientos en varias fases, para revisarlos a ojo. No entra en la compilación.
// npm start → /bettertogether/dev/ejercicios.html?ids=sentadilla,flexion&sexo=m&giro=90
import * as THREE from 'three';
import { cargarModelo } from '../src/lab3d/modelos';
import { crearCuerpo } from '../src/lab3d/cuerpo';
import { crearImplementos } from '../src/lab3d/implementos';
import { estudio, luces } from '../src/lab3d/motor';
import { MOVIMIENTOS, poseDe, type Movimiento } from '../src/lab3d/movimientos';
import { encuadrar } from '../src/lab3d/camara';
import { ejercicio } from '@core/ejercicios.ts';
const q = new URLSearchParams(location.search);
const ids = q.get('ids')?.split(',') ?? Object.keys(MOVIMIENTOS);
const L = Number(q.get('l') ?? 230), fases = (q.get('fases') ?? '0,0.5,1').split(',').map(Number);
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(L, L); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.setClearColor(0x211d26);
const cuerpo = crearCuerpo(await cargarModelo(q.get('sexo') === 'm' ? 'humano-m.glb' : 'humano-f.glb'), q.get('sexo') !== 'm');
cuerpo.forma(165, Number(q.get('kg') ?? 62));
if (q.get('mus') && q.get('mus') !== 'auto') cuerpo.resaltar(q.get('mus')!.split(',') as never, []);
const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
for (const id of ids) {
  const m = (MOVIMIENTOS as Record<string, Movimiento>)[id];
  if (q.get('mus') === 'auto') { const e = ejercicio(id); cuerpo.resaltar(e?.principales ?? [], e?.ayudan ?? []); }
  const s = new THREE.Scene(); luces(s, { alcance: 2 }); estudio(s); const frente = new THREE.DirectionalLight(0xffffff, 1.1); s.add(frente); s.add(cuerpo.grupo);
  cuerpo.grupo.scale.setScalar(1 / cuerpo.esqueleto.k);
  const imp = crearImplementos(m.equipo ?? [], cuerpo.esqueleto); cuerpo.grupo.add(imp.grupo);
  const d = document.createElement('div'); d.innerHTML = `<b>${id}</b><br>`;
  for (const f of fases) {
    cuerpo.esqueleto.aplicar(poseDe(m, f)); imp.seguir(f);
    encuadrar(cam, m, q.get('giro') ? Number(q.get('giro')) : undefined);
    frente.position.copy(cam.position); r.render(s, cam);
    const i = new Image(L, L); i.src = r.domElement.toDataURL('image/jpeg', 0.85); d.append(i);
  }
  cuerpo.grupo.remove(imp.grupo); document.getElementById('g')!.append(d);
}
document.title = 'listo';
