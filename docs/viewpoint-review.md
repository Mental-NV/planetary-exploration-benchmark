# Same-build viewpoint review

The Aster seed, High preset, fixed simulation time of 35 seconds, and a 960 × 600 WebGL buffer at DPR 1 were used for all 14 views. Browser: Linux Headless Chromium 158, ANGLE/SwiftShader. These are native browser renders with the HUD hidden, assembled into two contact sheets. The QA camera places each view deterministically; it does not simulate traversal between them.

![Viewpoints 1–7](preview-viewpoints-1.jpg)

![Viewpoints 8–14](preview-viewpoints-2.jpg)

All 14 rendered with nonblank readbacks and no reported WebGL or browser errors. The visual notes below are a review, not a fidelity sign-off. Terrain-relative height is the camera height requested by the pose; different terrain elevations mean it is not the same as height relative to sea level.

| View | Pose height | Weather | Sun elevation | Visual review |
|---|---:|---|---:|---|
| Deep space | 50,000 km | Clear | 60.12° | Full globe, starfield and small moon; center-weighted composition. |
| Planetary orbit | 900 km | Partly cloudy | 60.12° | Distinct low-orbit view, with a curved limb and visible terrain/cloud structure. |
| Atmospheric horizon | 38 km | Clear | 57.43° | Atmospheric edge reads clearly; the surface is very soft at this scale. |
| Above clouds | 12.50 km | Partly cloudy | 57.43° | Cloud texture is visible but blurred and low-contrast. |
| Inside clouds | 3.45 km | Partly cloudy | 60.12° | Inside the density layer, but the result still reads as nearly uniform gray fog. |
| Mountain range | 240 m | Clear | 29.02° | Ridge silhouettes are visible; slope shading and near detail still look too flat. |
| Forest | 18 m | Clear | 63.62° | Trees, clearings and ground shading read as forest; repeated forms are obvious. |
| Desert | 20 m | Clear | 42.85° | Distinct dry color and sparse rocks; dune and material detail are limited. |
| Coastline | 120 m | Clear | 33.79° | Waterline and shallow water read; foam is patterned and transitions are conspicuous. |
| Ocean surface | 7 m | Clear | 60.12° | Near-water camera and wave patterns read; repetition is visible. |
| Ground level | 2 m | Clear | 63.62° | Measured 2.000 m above the mesh; grass and trees read at eye height. |
| Sunrise | 420 m | Clear | 2.58° | Low sun and star fade read; modeled near-ground lighting is subdued. |
| Sunset | 420 m | Clear | 2.58° | Low sun in the opposite direction; terrain silhouettes read, with little warm variation. |
| Night | 18 m | Clear | -21.10° | Stars and a faint tree line remain visible; foreground is too dark for comfortable navigation. |

The above-clouds camera was also verified at 13.52 km relative to sea level, safely above the 7.2 km shell top. The inside-clouds camera is at 3.45 km relative to sea level, within the density layer. Both sunrise and sunset use a sun elevation of about 2.58°, looking toward the sun at the same mountain position.

Reproduce with [the gallery harness](../tooling/scenic-gallery.mjs). Its output includes individual 960 × 600 images and a JSON manifest with camera coordinates, weather, lighting, render resolution and context checks. Motion, visual continuity and target-hardware performance remain separate gates.
