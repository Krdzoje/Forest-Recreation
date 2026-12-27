# Mixamo Humanoid Animations (Optional Drop-In)

Drop GLB animations exported from Mixamo (converted from FBX via Blender) here and set `"enabled": true` in `../ASSET_MANIFEST.json` under `optionalDropInSlots.mixamoAnimations`:

- `player_idle.glb`
- `player_walk.glb`
- `player_run.glb`
- `player_jump.glb`
- `player_chop.glb`

The game's `AnimationMixer` automatically checks Mixamo bone names (`mixamorigHips`, `mixamorigSpine`, `mixamorigLeftUpLeg`, etc.) and smoothly falls back to the built-in procedural skeleton animation whenever files are not present.
