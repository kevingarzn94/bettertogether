// Comprime un maniquí ya armado: limpia extras, simplifica, cuantiza y meshopt. Uso: node comprimir.mjs entrada.glb salida.glb [ratio]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { prune, dedup, weld, simplify, resample, quantize, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const [ent, sal, ratio = '0.45'] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(ent);
const r = doc.getRoot();
// Cortes de la ropa como proporción del alto de la malla (la cuantización cambia las unidades locales).
for (const n of r.listNodes()) {
  const e = n.getExtras();
  if (!('corte' in e) || !n.getMesh()) { n.setExtras({}); continue; }
  const pos = n.getMesh().listPrimitives()[0].getAttribute('POSITION');
  const min = pos.getMin([])[1], max = pos.getMax([])[1];
  n.setExtras({ corte: +((e.corte - min) / (max - min)).toFixed(4), cuello: +((e.cuello - min) / (max - min)).toFixed(4) });
  console.log('cortes', n.getExtras());
}
for (const m of r.listMeshes()) m.setExtras({ targetNames: m.getExtras().targetNames });
const antes = r.listMeshes()[0].listPrimitives().reduce((a, p) => a + p.getIndices().getCount() / 3, 0);
await doc.transform(prune(), dedup(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: +ratio, error: 0.0008 }), resample(), prune(),
  quantize({ quantizePosition: 14, quantizeNormal: 10 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
const despues = r.listMeshes()[0].listPrimitives().reduce((a, p) => a + p.getIndices().getCount() / 3, 0);
await io.write(sal, doc);
console.log(sal, 'triángulos', antes, '→', despues, 'morphs', r.listMeshes()[0].listPrimitives()[0].listTargets().length);
