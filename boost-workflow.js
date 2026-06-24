export const meta = {
  name: 'neon-nights-max-boost',
  description: 'Boost NEON NIGHTS to maximum quality across all systems',
  phases: [
    { title: 'Visual', detail: 'Post-processing, sky, effects' },
    { title: 'Content', detail: 'Buildings, vehicles, NPCs, police, weapons' },
    { title: 'Audio', detail: 'Engine, ambient, impact sounds' },
    { title: 'UI', detail: 'HUD, minimap, screens' },
    { title: 'Integration', detail: 'Wire-up, compile, launch' },
  ],
};

const ROOT = '/teamspace/studios/this_studio/game';

phase('Visual');

const p1 = agent('Create ' + ROOT + '/src/rendering/PostProcessing.ts. A post-processing pipeline with EffectComposer, UnrealBloomPass (strength 0.6, radius 0.4, threshold 0.1), and a custom VignettePass (ShaderMaterial that darkens corners). Methods: setBloom(intensity), setDamage(intensity), render(), resize(w,h), dispose(). Import from three/examples/jsm/postprocessing/. Use the Write tool to create the file.', {label: 'Post-processing'});

const p2 = agent('Create ' + ROOT + '/src/rendering/Atmosphere.ts. A dynamic sky system: 2000 stars (THREE.Points, spread on sphere radius 500), moon (SphereGeometry 5, emissive), city glow on horizon. Methods: update(timeOfDay, dt) that fades stars based on time (visible when <6 or >20). Star texture is a canvas-generated circle gradient. Use the Write tool.', {label: 'Atmosphere'});

const p3 = agent('Create ' + ROOT + '/src/rendering/VehicleEffects.ts. Visual effects for vehicles: 1) Exhaust smoke - particles that spawn behind vehicle proportional to RPM. 2) Tire marks - flat dark boxes on ground when braking hard (fade after 3s). 3) Speed particles - wind streaks at edges of screen when over 50 speed. Export class VehicleEffects with constructor(scene), update(dt, vehiclePos, vehicleQuat, speed, rpm, braking), clear(). Use the Write tool.', {label: 'Vehicle effects'});

await Promise.all([p1, p2, p3]);
log('Visual phase complete');

phase('Content');

const b1 = agent('OVERWRITE ' + ROOT + '/src/world/Buildings.ts. Much more detailed buildings. Add neon signs on building faces: emissive colored boxes using random bright colors (pink 0xff00ff, cyan 0x00ffff, yellow 0xffff00, red 0xff0000, green 0x00ff00). Add window grid patterns. More varied architecture. Use the Write tool.', {label: 'Neon buildings'});

const b2 = agent('OVERWRITE ' + ROOT + '/src/ai/PoliceAI.ts. Enhanced police AI with 4 states: PATROL, INVESTIGATE, PURSUIT, ROADBLOCK. Use velocity prediction for intercept. Roadblocks at 3+ stars. Line of sight timer 10s. Star decay at 12s per star. Spawn max wantedLevel*2+2 police vehicles. Import from Vehicle, CityGenerator, Pathfinding. Use the Write tool.', {label: 'Police AI'});

const b3 = agent('OVERWRITE ' + ROOT + '/src/ai/PedestrianAI.ts. Enhanced pedestrian behavior. 80+ NPCs. States: IDLE (stand 3-8s), WALKING (follow sidewalks, turn at intersections), TALKING (pairs within 3 units), PHONE (10% chance, 4-10s), FLEEING (sprint at speed 6 from gunshots within 100m). Import from NPC entity. Use the Write tool.', {label: 'Pedestrian AI'});

const b4 = agent('OVERWRITE ' + ROOT + '/src/systems/AudioEngine.ts. Full procedural audio: engine (2 oscillators, filter 400-2000Hz), tire screech (bandpass noise 2000Hz), siren (alternating 800/1000Hz square/saw), gunshot (noise burst 0.1s lowpass), collision (sine 80Hz), horn (square 400Hz), mission jingle (ascending C-E-G-C). EventBus integration. Use the Write tool.', {label: 'Audio engine'});

const b5 = agent('OVERWRITE ' + ROOT + '/src/ui/HUD.ts. Enhanced HUD: health bar with color gradient (green over 60%, yellow 30-60%, red below 30%), money display top-right, wanted stars top-center with flash animation when active, weapon display bottom-right, mission text top-left, speed display bottom-center when driving, damage vignette flash on edges. HTML+CSS transitions. Import EventBus/Events. Use the Write tool.', {label: 'HUD boost'});

await Promise.all([b1, b2, b3, b4, b5]);
log('Content phase complete');

phase('Integration');

const i1 = agent('Run: cd ' + ROOT + ' && npx tsc --noEmit 2>&1. Report ALL TypeScript errors found. Be thorough - list every error with file and line number.', {label: 'TypeScript check'});

await i1;

const i2 = agent('Review the TypeScript errors from the previous step. Fix each one using the Edit tool on the relevant files. Common issues: property not existing on Vehicle (use .configData.acceleration etc), parentNode vs parent, dispose on material arrays. Fix ALL errors, then run npx tsc --noEmit 2>&1 to confirm zero errors. Then run: npx vite --host 0.0.0.0 --port 5173 & sleep 3 && curl -s http://localhost:5173/ | head -5. Report success.', {label: 'Fix and launch'});

await i2;
log('All phases complete! Game should be running on localhost:5173');
