# Near-plane clipping on coarse terrain

At the tour's 94-second offshore keyframe the camera is 6.99 m above sea level, several kilometres from the mesh origin. The old renderer showed a stepped foreground band. A temporary waterline-color diagnostic showed the band was the boundary of the **drawn near mesh**, not simply a color discontinuity in the water shader. The analytic ocean remained visible beneath the missing mesh.

The old vertex shader used nonlinear logarithmic depth for clipping as well as the depth test. A triangle with both positive and negative camera-space z is clipped along straight edges in clip space, not along the nonlinear depth function. For example, on an edge from −400 m to +700 m, the old clip-space far-plane test cuts the edge at about +127 m, even though the surface should already be visible in front of the camera.

The ground and vegetation now use a linear clip-space near plane at 1 cm. The fragment shader writes logarithmic depth from reciprocal clip w after clipping. The terrain's blend prepass and color pass use the same depth expression. Cloud occlusion still reads the same logarithmic convention; the separate sun-aligned shadow map is unchanged.

[Before and after at the same tour camera](preview-ocean-clipping.jpg) (Low preset, wave phase not locked). The [offshore regression](../tooling/tour-water-smoke.mjs) renders the same camera with and without near geometry, checks local mesh coverage in 25 foreground samples and checks an unobstructed sky control. This tests a particular failed shot, not all coastlines or continuous motion. Writing fragment depth can change the renderer's ability to reject hidden fragments early. Software-rendered timing is diagnostic only; native performance remains open.
