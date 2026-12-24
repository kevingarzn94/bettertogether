import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { ejercicio } from '@core/ejercicios.ts';
import type { SexoEcuacion } from '@core/energia.ts';
import { cargarModelo } from '../lab3d/modelos';
import { crearCuerpo, type Cuerpo } from '../lab3d/cuerpo';
import { crearImplementos } from '../lab3d/implementos';
import { encuadrar } from '../lab3d/camara';
import { avanceDe, movimiento, poseDe, type Movimiento } from '../lab3d/movimientos';
import { crearMotor, estudio, hayWebGL, luces, type Motor } from '../lab3d/motor';
import { reducirMovimiento } from '../lib/motion';
import { Icono } from './Icono';

export interface CuerpoDe { sexo: SexoEcuacion; estaturaCm: number; pesoKg: number }

interface Escena { motor: Motor; cuerpo: Cuerpo; controles: OrbitControls; mov: Movimiento; imp: ReturnType<typeof crearImplementos> }

/**
 * El ejercicio en 3D: se gira con el dedo, se pausa, se ve lento y se recorre a mano. Una sola escena por visor:
 * al cambiar de ejercicio se cambia el movimiento, no el contexto WebGL (los celulares permiten pocos).
 */
export default function Visor3D({ id, cuerpo: medidas }: { id: string; cuerpo: CuerpoDe }) {
  const lienzo = useRef<HTMLDivElement>(null);
  const escena = useRef<Escena | null>(null);
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'sin-3d'>(() => (hayWebGL() ? 'cargando' : 'sin-3d'));
  const [pausa, setPausa] = useState(reducirMovimiento);
  const [lento, setLento] = useState(false);
  const [punto, setPunto] = useState(0);
  const v = useRef({ pausa, lento, punto, t: 0, avance: 0 });
  Object.assign(v.current, { pausa, lento, punto });
  const nombre = ejercicio(id)?.nombre ?? id;
  const archivo = medidas.sexo === 'male' ? 'humano-m.glb' : 'humano-f.glb';

  const poner = (e: Escena, nuevo: string) => {
    const mov = movimiento(nuevo), ej = ejercicio(nuevo);
    if (!mov) return;
    e.cuerpo.grupo.remove(e.imp.grupo);
    soltar(e.imp.grupo);
    e.mov = mov;
    e.imp = crearImplementos(mov.equipo ?? [], e.cuerpo.esqueleto);
    e.cuerpo.grupo.add(e.imp.grupo);
    e.cuerpo.resaltar(ej?.principales ?? [], ej?.ayudan ?? []);
    v.current.t = 0;
    enfocar(e);
    e.motor.pedirCuadro();
  };

  useEffect(() => {
    const caja = lienzo.current;
    if (!caja || !hayWebGL()) { setEstado('sin-3d'); return; }
    let vivo = true, motor: Motor | null = null, controles: OrbitControls | null = null;
    setEstado('cargando');
    cargarModelo(archivo).then(gltf => {
      if (!vivo) return;
      motor = crearMotor(caja, 'ejercicio', dt => {
        const e = escena.current;
        if (!e) return;
        const x = v.current;
        if (!x.pausa) x.t += dt * (x.lento ? 0.4 : 1);
        x.avance = x.pausa ? x.punto : avanceDe(e.mov, x.t);
        e.cuerpo.esqueleto.aplicar(poseDe(e.mov, x.avance));
        e.imp.seguir(x.avance);
        e.controles.update();
      }, {
        fov: 30, alFallar: () => vivo && setEstado('sin-3d'),
        alAjustar: () => { const e = escena.current; if (e) enfocar(e, THREE.MathUtils.radToDeg(e.controles.getAzimuthalAngle())); },
      });
      luces(motor.escena, { alcance: 2 });
      const frente = new THREE.DirectionalLight(0xffffff, 1.1);
      estudio(motor.escena);
      motor.camara.add(frente); motor.escena.add(motor.camara);
      const cuerpo = crearCuerpo(gltf, medidas.sexo !== 'male');
      cuerpo.grupo.scale.setScalar(1 / cuerpo.esqueleto.k);
      motor.escena.add(cuerpo.grupo);
      controles = new OrbitControls(motor.camara, motor.renderer.domElement);
      controles.enableZoom = false; controles.enablePan = false; controles.enableDamping = !motor.estatico;
      // Arrastrar de lado gira; hacia arriba o abajo sigue moviendo la página.
      motor.renderer.domElement.style.touchAction = 'pan-y';
      const m = motor;
      controles.addEventListener('change', () => m.pedirCuadro());
      const e: Escena = { motor, cuerpo, controles, mov: movimiento('sentadilla')!, imp: crearImplementos([], cuerpo.esqueleto) };
      escena.current = e;
      cuerpo.forma(medidas.estaturaCm || 165, medidas.pesoKg || 62);
      poner(e, idActual.current);
      setEstado('listo');
    }).catch(() => { if (vivo) setEstado('sin-3d'); });
    return () => { vivo = false; escena.current = null; controles?.dispose(); motor?.detener(); };
  }, [archivo]);

  const idActual = useRef(id);
  useEffect(() => { idActual.current = id; setPunto(0); v.current.punto = 0; if (escena.current) poner(escena.current, id); }, [id]);
  useEffect(() => { escena.current?.cuerpo.forma(medidas.estaturaCm || 165, medidas.pesoKg || 62); escena.current?.motor.pedirCuadro(); }, [medidas.estaturaCm, medidas.pesoKg]);
  useEffect(() => { escena.current?.motor.pedirCuadro(); }, [punto, pausa]);

  const girar = () => { const e = escena.current; if (!e) return; enfocar(e, THREE.MathUtils.radToDeg(e.controles.getAzimuthalAngle()) + 90); e.motor.pedirCuadro(); };

  if (estado === 'sin-3d') {
    return <div className="visor visor--sin"><Icono nombre="cubo" tam={28} /><p>Este dispositivo no pudo mostrar el modelo 3D. Los pasos de {nombre.toLowerCase()} están escritos aquí mismo.</p></div>;
  }
  return (
    <figure className="visor">
      <div ref={lienzo} className="visor__lienzo" role="img" aria-label={`Modelo 3D: ${nombre}. Los pasos están escritos en esta pantalla.`} />
      {estado === 'cargando' && <p className="visor__cargando" role="status">Cargando el modelo…</p>}
      <figcaption className="visor__controles">
        <button type="button" className="visor__boton" onClick={() => { setPunto(v.current.avance); setPausa(!pausa); }} aria-label={pausa ? 'Reproducir' : 'Pausar'}><Icono nombre={pausa ? 'seguir' : 'pausa'} tam={20} /></button>
        {pausa
          ? <input type="range" className="visor__recorrido" min={0} max={1} step={0.01} value={punto} onChange={e => setPunto(Number(e.target.value))} aria-label="Recorrer el movimiento" />
          : <button type="button" className="visor__boton visor__boton--texto" aria-pressed={lento} onClick={() => setLento(!lento)}>Lento</button>}
        <button type="button" className="visor__boton visor__boton--girar" onClick={girar} aria-label="Girar el modelo"><Icono nombre="girar" tam={20} /></button>
      </figcaption>
    </figure>
  );
}

function enfocar(e: Escena, giro?: number) {
  const c = e.controles;
  const centro = encuadrar(e.motor.camara, e.mov, giro);
  c.target.copy(centro);
  // Solo gira alrededor, a la altura que ya encuadra el movimiento.
  const polar = new THREE.Spherical().setFromVector3(e.motor.camara.position.clone().sub(centro)).phi;
  c.minPolarAngle = c.maxPolarAngle = polar;
  c.update();
}
function soltar(g: THREE.Object3D) {
  g.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); (Array.isArray(m.material) ? m.material : m.material ? [m.material] : []).forEach(x => x.dispose()); });
}
