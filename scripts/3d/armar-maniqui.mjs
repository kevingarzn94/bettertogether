// Uso (desde la raíz, con los zips de Quaternius descomprimidos en private/3d-fuentes/, fuera de Git):
//   npx -p @gltf-transform/core@4 -p @gltf-transform/extensions@4 -p @gltf-transform/functions@4 -p meshoptimizer \
//     node scripts/3d/armar-maniqui.mjs Female apps/web/public/3d/maniqui-f.glb   (y Male → maniqui-m.glb)
// Maniquí del laboratorio: cuerpo de Universal Base Characters (CC0) + 3 animaciones de Universal Animation Library (CC0),
// mismo esqueleto (65 huesos, mismos nombres y jerarquía). Sin redirigir: se copian las rotaciones de cada hueso y la
// traslación solo de root y pelvis (las demás traslaciones traen el largo de hueso del maniquí de la librería).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { prune, dedup, weld, quantize, resample, meshopt, simplify } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import fs from 'node:fs'; import path from 'node:path';
const [, , sexo = 'Female', salida] = process.argv;
await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const F = new URL('../../private/3d-fuentes/', import.meta.url).pathname;
const f = `ubc/Universal Base Characters[Standard]/Base Characters/Godot - UE/Superhero_${sexo}_FullBody.gltf`;
const json = JSON.parse(fs.readFileSync(F + f, 'utf8')); delete json.images; delete json.textures; delete json.samplers;
for (const m of json.materials ?? []) { m.pbrMetallicRoughness = {}; delete m.normalTexture; delete m.occlusionTexture; delete m.emissiveTexture; m.extensions = {}; }
const resources = {}; for (const b of json.buffers) resources[b.uri] = new Uint8Array(fs.readFileSync(path.join(path.dirname(F + f), b.uri)));
const doc = await io.readJSON({ json, resources });
const root = doc.getRoot();
// Solo el cuerpo: sin ojos ni cejas (maniquí neutro).
for (const n of root.listNodes()) { const m = n.getMesh(); if (m && !/Superhero|Retopology/.test(m.getName())) { n.setMesh(null); } }
const cuerpo = root.listMeshes().find(m => /Superhero|Retopology/.test(m.getName()));
cuerpo.setName('Maniqui');
const mat = doc.createMaterial('Maniqui').setBaseColorFactor([0.94, 0.86, 0.84, 1]).setRoughnessFactor(0.62).setMetallicFactor(0);
cuerpo.listPrimitives().forEach(p => p.setMaterial(mat));
// Animaciones: copiar de la librería por nombre de hueso.
const lib = await io.read(F + 'ual/Universal Animation Library[Standard]/Unreal-Godot/UAL1_Standard.glb');
const huesos = new Map(root.listSkins()[0].listJoints().map(j => [j.getName(), j]));
const QUIERO = { Idle_Loop: 'Reposo', Walk_Loop: 'Caminar', Dance_Loop: 'Celebrar' };
const buf = root.listBuffers()[0];
for (const a of lib.getRoot().listAnimations()) {
  const nombre = QUIERO[a.getName()]; if (!nombre) continue;
  const nueva = doc.createAnimation(nombre);
  for (const c of a.listChannels()) {
    const hueso = c.getTargetNode().getName(), ruta = c.getTargetPath();
    if (ruta === 'scale') continue;
    if (ruta === 'translation' && !['root', 'pelvis'].includes(hueso)) continue;
    const s = c.getSampler();
    const copia = acc => doc.createAccessor().setType(acc.getType()).setArray(acc.getArray().slice()).setBuffer(buf);
    const ns = doc.createAnimationSampler().setInput(copia(s.getInput())).setOutput(copia(s.getOutput())).setInterpolation(s.getInterpolation());
    nueva.addSampler(ns).addChannel(doc.createAnimationChannel().setTargetNode(huesos.get(hueso)).setTargetPath(ruta).setSampler(ns));
  }
}
const antes = cuerpo.listPrimitives().reduce((s, p) => s + p.getIndices().getCount() / 3, 0);
await doc.transform(prune(), dedup(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.5, error: 0.0008 }), resample(), prune(),
  quantize(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
const despues = cuerpo.listPrimitives().reduce((s, p) => s + p.getIndices().getCount() / 3, 0);
await io.write(salida, doc);
console.log(sexo, `· triángulos ${Math.round(antes)} → ${Math.round(despues)} · animaciones ${root.listAnimations().map(a => a.getName()).join(', ')} · ${(fs.statSync(salida).size / 1024).toFixed(0)} KB`);
