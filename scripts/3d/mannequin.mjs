// El «Mannequin» de Universal Animation Library (Quaternius, CC0) con solo 3 animaciones, renombradas.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const [ent, sal] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(ent);
const CLIPS = { Idle_Loop: 'Reposo', Walk_Loop: 'Caminar', Dance_Loop: 'Celebrar' };
for (const a of doc.getRoot().listAnimations()) { if (CLIPS[a.getName()]) a.setName(CLIPS[a.getName()]); else a.dispose(); }
for (const m of doc.getRoot().listMaterials()) { m.setBaseColorFactor(m.getName() === 'M_Joints' ? [0.32, 0.29, 0.33, 1] : [0.94, 0.86, 0.84, 1]); m.setRoughnessFactor(0.62); m.setMetallicFactor(0); }
await io.write(sal, doc);
