# Positional 3D Audio Samples (Optional Drop-In)

Drop licensed CC0 audio samples (`.ogg`, `.mp3`, or `.wav`) here and set `"enabled": true` in `../ASSET_MANIFEST.json` under `optionalDropInSlots.audioSamples`.
The positional Web Audio engine routes every sample through a 3D `PannerNode` synced to the camera listener and gracefully falls back to built-in procedural Web Audio synthesis for any missing file.
