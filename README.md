# Magnet Mayhem

[Play on GitHub Pages](https://tbenitz.github.io/Magnet-Mayhem/) · [Vehicle lab](https://tbenitz.github.io/Magnet-Mayhem/?lab=0)

Drive a magnetic salvage truck in a seed-generated industrial world. The game runs entirely in the browser. Models, textures, fonts, rendering libraries, collision code and synthesized sound ship with the project. There is no account or server-side save.

![The six in-engine vehicle prototypes, from Scrap Hound through Pulse Runner](assets/concepts.jpg)

## First delivery

1. Start with **Scrap Hound** in **Scrap Collector**. Press **F** to draw the tools, pipes and appliances toward the front coils.
2. Drive straight ahead with **W**. The first scale is 45 m north. The green zone automatically buys the load. Stop with **Space**.
3. Press **U** to buy one level each of magnetic strength and capacity. A heavier vehicle should now be within reach. Turn around, pick up the sedan and use **X** to fire just the selected piece, or take it back to the recycler.
4. Visit the service workshop 55 m west and 34 m south of the starting point. Change paint and emitter mounts in the garage. **M** sets a destination.

**Creative Sandbox** has its own save, free upgrades, a large capacity and free power by default. Use **B** to adjust the simulation, spawn any of the 546 models, change magnetic response, remove objects, pause physics or advance by 0.1 seconds.

## Controls

| Keys | Action |
| --- | --- |
| W A S D, Space, Shift | Drive, brake and boost. Walk, jump and sprint when on foot. |
| Mouse drag, wheel | Aim or rotate. Change shot angle or precision-lift height. |
| F, Q, E, Tab | Toggle field, attract, repel or choose one of ten modes. |
| Click, C, I | Focus on a loose item, cycle cargo or inspect the load. |
| X or right-click, T, Y | Fire one piece, fire all forward or scatter the load. Hold Shift to see the predicted arc. |
| R, G, Z | Drop one item, enter or exit the cab, connect or release the recovery cable. |
| H, N | Recover at the district center or a recycler. Recovery leaves cargo behind. |
| M, U, B, O | Map, garage, sandbox controls and save. |
| V, P, J, K, L | Cycle camera, photo mode, recent replay, slow motion, field visualization. |
| Esc | Pause, restart an event, change settings or return to the title. |

The garage is available remotely in career and creative modes. The overhead rail south of the yard works from either end once **Recovery drive** is installed. Use **Z** under a gantry. On foot, walk up to 42 m away and press **Z** to pull the truck toward you. Return within 6 m to re-enter.

Use the arrow buttons around the vehicle name to change rigs. In **Vehicle lab**, switch between front, rear, side, three-quarter and cockpit views. The field demonstration runs a small instance of the game's physics simulation.

The Controls menu has key remapping and standard gamepad bindings. Touch buttons cover basic driving and field actions. A keyboard and pointing device give access to every tool.

## Events and progression

- **Scrap Collector** and **Industrial Empire** share credits, upgrades, records and map changes. Buy extra scales and processing lines, or hire a second truck in Empire. The helper plans routes through the yard and must actually collect and deliver its own loads.
- **Magnetic Racing** has five checkpoints and a 100 kg finish requirement. **Magnetic Derby** pits three trucks against one another. Collect cyan power-ups, use the shield or hit opposing armor with scrap.
- **Puzzle Expedition**, **Destruction Playground** and **Tower Builder** challenge you to load a pressure pad, remove bolted panels and build a stable stack.
- **Scrap Soccer**, **Magnetic Bowling**, **Scrap Basketball**, **Magnetic Golf**, **Container Stacking** and **Cargo Challenge** use physical objects and scored objectives. A successful event awards 500 credits. Event arenas restart cleanly and do not consume career scrap.

Ten 240 m districts form a single 1,200 × 480 m map. The north row runs from Mountain Railway through Suburban Cleanup, Aircraft Boneyard, Frozen Wasteland and Mega Mine. The south row runs from Scrapyard through Industrial Collapse, Abandoned Metropolis, Harbor Havoc and Desert Salvage. Roads connect adjacent districts without loading screens.

The location button on the title screen lets you copy a seed link or start a different layout. The seed reproduces the initial layout. Edits, discoveries, customization and records stay in IndexedDB for that browser and origin. Clearing site data clears saves.

## What the simulation models

Cannon advances loose rigid bodies at a fixed 60 Hz. A spatial grid selects nearby objects for activation. Magnetic acceleration depends on material susceptibility, mass, angle, alignment, range, field strength and available power. Once close enough, damped spring forces secure each piece in a separate slot. Pieces retain their shapes, masses, launch velocities and external collision response. The vehicle controller accounts for load, asymmetry, rolling resistance, steering, braking and suspension compression.

Magnetic behavior is deliberately fictionalized. The repulsion and impulse devices are arcade technology. Reversing the polarity of an ordinary electromagnet does not make all iron or steel repel it. Copper and aluminum require the fictional induction upgrade. Plain wood, plastic, glass and concrete do not respond directly. Reinforced elements have partial coupling.

The art uses detailed modular vehicles, procedural surface wear, a photographic HDR environment, real-time shadows and a mostly level driving surface. It is a stylized browser game. District scenery and buildings are largely static. Loose scrap and selected bolted parts are the interactive layer. The rigid-body proxies, truck controller, field effects, magnetic rail, recycling animation and armor model are approximations. There is no whole-building fracture, fully simulated drivetrain, freely climbable terrain or fluid simulation. The 546 variants are 42 parametric families with 13 geometric builds each.

## Run and test

Serve the repository root over HTTP. For example, run `python3 -m http.server 8000` and open [localhost](http://localhost:8000/). There is no bundler or package installation. The Pages workflow deploys the static game on pushes to main.

Run `node --test tests/simulation.mjs` with Node 22.15 or newer. Tests cover force response, material eligibility, real collection and release, persistence, delivery, the lift and winch, race and derby AI, hired collection and sports scoring.

WebGL 2 is the default. An optional WebGPU path is in Settings with WebGL fallback. On slower devices, choose Economy. It reduces the render buffer and disables the sun shadow map. Adaptive quality adjusts resolution based on recent frame time. The game uses pooled particle buffers, instanced scrap, spatial filtering, sleeping bodies, distance-based detail and a worker for seeded placement. Hardware-specific frame rates are not guaranteed.

## Credits

- [Bob](https://github.com/Bndrwe/bob) generated the magnet rotor, baler component and cast hardware. The corresponding .pipe files are under models. The game uses local GLB files and packed hardware data. Bob is not needed at runtime.
- [Kloofendal 48d Partly Cloudy, Pure Sky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) from Poly Haven, CC0. The 1K Radiance file is stored in assets/sky.hdr.
- Three.js r180 and cannon-es 0.20.0 are vendored under their MIT licenses. Anton, Barlow and Barlow Condensed are included under the SIL Open Font License. License texts accompany the files.
