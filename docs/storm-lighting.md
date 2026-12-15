# Storm interior lighting

The shell, density, sample count, terrain clipping and transmittance remain the same. High and Ultra use a small wind-advected, sunward light field inside deeper clouds. The contribution fades with sample distance to avoid distant grain and fades at the cloud's vertical margins. Low and Medium do not take that lighting path. This is an approximation, not a multiple-scattering simulation.

[Before and after](preview-storm-light.jpg) shows matching High preset, seed Aster, paused Storm poses in Chromium (software WebGL, 640 × 400). In the central 60% of the images, display-luma standard deviation on the 0–255 scale rose from 2.32 to 4.72, 2.06 to 2.96, and 1.26 to 4.72 for three viewpoints inside the cloud. Their center alpha stayed 248, 247, and 251 out of 255. At the above-bank view, the largest RGB channel change was one code; at the ground Storm view it was two. The six sampled Clear and Partly Cloudy controls were unchanged. Those are image measurements of selected frames, not native hardware performance or a claim of cloud motion quality.

Run `PLANET_QUALITY=high PLANET_EVIDENCE=/tmp/aster-storm-views node tooling/cloud-structure.mjs` while the development server is up to capture the same presets and camera positions.
