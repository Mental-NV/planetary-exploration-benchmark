# Daylight visibility of the starfield

From the ground and at 12 km, daylight now suppresses background stars and galactic haze. The suppression eases with local solar elevation and altitude rather than toggling at the terrain handoff. The separate solar disc, halo, Moon and scattering equations are unchanged. It is an exposure approximation, not an atmosphere recalibration.

[Before and after](preview-daylight-stars.jpg) shows seven matching High preset Aster cameras in software Chromium. Night ground, night at 12 km, and deep space were pixel-identical. The 55 km and dusk views show intermediate visibility. These are fixed-pose checks, not a temporal or hardware performance measurement.

Run `PLANET_EVIDENCE=/tmp/aster-daylight-views node tooling/daylight-views.mjs` with the same revision's server to capture these views.
