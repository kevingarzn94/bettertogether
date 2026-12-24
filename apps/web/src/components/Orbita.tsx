import { useEffect, useRef, useState } from 'react';
import { reducirMovimiento } from '../lib/motion';

/**
 * Dos anillos de partículas que se cruzan y giran en sentidos opuestos: «juntos».
 * Three.js se carga aparte y solo aquí. Se pausa fuera de pantalla o con la pestaña oculta;
 * con movimiento reducido dibuja un solo cuadro. Si no hay WebGL, queda el degradado de fondo.
 */
export function Orbita({ intensidad = 1, juntar = false }: { intensidad?: number; juntar?: boolean }) {
  const lienzo = useRef<HTMLDivElement>(null);
  // «juntar» acerca los dos anillos (al pasar por el botón principal o al completar el día).
  const juntos = useRef(juntar);
  juntos.current = juntar;
  const [lista, setLista] = useState(false);

  useEffect(() => {
    const contenedor = lienzo.current;
    if (!contenedor) return;
    let detener = () => {};
    let cancelado = false;

    import('three').then(THREE => {
      if (cancelado || !contenedor) return;
      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
      } catch {
        return;
      }
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      contenedor.appendChild(renderer.domElement);

      const escena = new THREE.Scene();
      const camara = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
      camara.position.set(0, 0, 7.2);

      const anillo = (color: string, cantidad: number, R: number, r: number) => {
        const pos = new Float32Array(cantidad * 3);
        for (let i = 0; i < cantidad; i++) {
          const u = Math.random() * Math.PI * 2;
          const v = Math.random() * Math.PI * 2;
          const rr = r * Math.sqrt(Math.random());
          pos[i * 3] = (R + rr * Math.cos(v)) * Math.cos(u);
          pos[i * 3 + 1] = (R + rr * Math.cos(v)) * Math.sin(u);
          pos[i * 3 + 2] = rr * Math.sin(v);
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        const mat = new THREE.PointsMaterial({
          color, size: 0.028, sizeAttenuation: true, transparent: true, opacity: 0.9,
          depthWrite: false, blending: THREE.AdditiveBlending,
        });
        return new THREE.Points(geo, mat);
      };

      const grupo = new THREE.Group();
      const uno = anillo('#ffffff', 2600, 1.55, 0.22);
      const dos = anillo('#ff9aa8', 2600, 1.55, 0.22);
      uno.position.x = -0.62;
      dos.position.x = 0.62;
      uno.rotation.set(0.35, 0.55, 0);
      dos.rotation.set(-0.35, -0.55, 0);
      grupo.add(uno, dos);

      const polvo = anillo('#a6a6a6', 600, 3.6, 1.6);
      (polvo.material as InstanceType<typeof THREE.PointsMaterial>).opacity = 0.35;
      grupo.add(polvo);
      escena.add(grupo);

      const puntero = { x: 0, y: 0 };
      const mover = (e: PointerEvent) => {
        const r = contenedor.getBoundingClientRect();
        puntero.x = ((e.clientX - r.left) / r.width - 0.5) * 2;
        puntero.y = ((e.clientY - r.top) / r.height - 0.5) * 2;
      };
      window.addEventListener('pointermove', mover, { passive: true });

      const ajustar = () => {
        const { width, height } = contenedor.getBoundingClientRect();
        if (!width || !height) return;
        renderer.setSize(width, height, false);
        camara.aspect = width / height;
        // Los dos anillos caben completos en su espacio, sea alto o ancho: nunca se cortan ni invaden el texto.
        const t = Math.tan((42 / 2) * (Math.PI / 180));
        camara.position.z = Math.max(2.15 / t, 2.75 / (t * camara.aspect));
        camara.updateProjectionMatrix();
      };
      const ro = new ResizeObserver(ajustar);
      ro.observe(contenedor);
      ajustar();

      const quieto = reducirMovimiento();
      let visible = true;
      let id = 0;
      const reloj = new THREE.Clock();
      const cuadro = () => {
        const t = reloj.getElapsedTime() * intensidad;
        uno.rotation.z = t * 0.18;
        dos.rotation.z = -t * 0.18;
        polvo.rotation.z = t * 0.02;
        grupo.rotation.y += (puntero.x * 0.25 - grupo.rotation.y) * 0.04;
        grupo.rotation.x += (puntero.y * 0.18 - grupo.rotation.x) * 0.04;
        const separacion = juntos.current ? 0.32 : 0.62;
        uno.position.x += (-separacion - uno.position.x) * 0.05;
        dos.position.x += (separacion - dos.position.x) * 0.05;
        const respiro = (juntos.current ? 1.05 : 1) + Math.sin(t * 0.8) * 0.02;
        grupo.scale.x += (respiro - grupo.scale.x) * 0.08;
        grupo.scale.y = grupo.scale.z = grupo.scale.x;
        renderer.render(escena, camara);
      };
      const bucle = () => { cuadro(); if (visible && !document.hidden) id = requestAnimationFrame(bucle); };
      const reanudar = () => { cancelAnimationFrame(id); if (!quieto && visible && !document.hidden) id = requestAnimationFrame(bucle); };

      const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; reanudar(); });
      io.observe(contenedor);
      document.addEventListener('visibilitychange', reanudar);

      if (quieto) cuadro(); else id = requestAnimationFrame(bucle);
      setLista(true);

      detener = () => {
        cancelAnimationFrame(id);
        io.disconnect();
        ro.disconnect();
        window.removeEventListener('pointermove', mover);
        document.removeEventListener('visibilitychange', reanudar);
        escena.traverse(o => {
          const p = o as InstanceType<typeof THREE.Points>;
          if (p.geometry) p.geometry.dispose();
          if (p.material) (p.material as InstanceType<typeof THREE.Material>).dispose();
        });
        renderer.dispose();
        renderer.domElement.remove();
      };
    }).catch(() => { /* sin 3D: queda el fondo */ });

    return () => { cancelado = true; detener(); };
  }, [intensidad]);

  return <div ref={lienzo} className={`orbita${lista ? ' is-lista' : ''}`} aria-hidden="true" />;
}
