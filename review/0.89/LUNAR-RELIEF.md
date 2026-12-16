# Lunar Relief · 0.89.10

A lunar-only review based on 0.89.9 (4017ce849ed9a6d6218c4070bccc10408fd37393). The larger disc uses a baked orthographic render with raking light on crater walls and restrained blue fill across the terminator. Existing meadow, WebGL shading, comet, scroll and exhibits are unchanged. The glint is skipped with reduced motion.

Asset credits: [NASA Scientific Visualization Studio, CGI Moon Kit](https://science.nasa.gov/svs/cgi-moon-kit/), visualization by Ernie Wright; NASA Lunar Reconnaissance Orbiter LROC WAC albedo and LOLA elevation. Source maps: `lroc_color_2k.jpg` and `ldem_4_uint.tif`. The cool lighting and composition are artistic, not a reconstruction of a specific observation.

## Astral Lunar Relief · 0.89.11

Follow-up to 0.89.10: cool indigo fill, cobalt middle tones and fine blue-white relief now follow the palette of the meadow. The disc retains its established framing and no longer has the bright cross-shaped flash. A subtle foreground wisp links the moon to the star scene; reduced-motion mode remains static.

Version 0.89.11 uses the more detailed LOLA map `ldem_16_uint.tif` (16 pixels per degree). The bake script traces terrain shadows toward the light and writes a locally served 1024 px WebP. The per-frame scene and WebGL shaders remain unchanged.

## Moon in Motion · 0.89.12

A bounded WebGL sphere replaces the painted appearance when motion is enabled. Its projection, elevation slopes, light and terminator respond separately, so the lit ridge changes across craters rather than sliding a flat picture. The opening camera tracks past it using native scroll and pointer input never intercepts other interactions. The antialiased fallback image requires no JavaScript and remains for reduced motion or unsupported graphics. The lunar pass has no change to the meadow renderer and stops drawing beyond the hero or in a hidden tab.

## Lunar Atlas · 0.89.13

Replaces the interim analytic projection with an indexed, depth-tested sphere: the 192 × 96 grid uses actual LOLA elevations at its vertices (36,864 triangles, including the pole caps), with a separate texture for fine slopes and surface reflectance. Rendering uses native WebGL without a second 3D framework. The low camera flyby changes the visible longitude and the moon's position independently of its light. Hero scroll accelerates the flyby; the crater light and dusk side stay anchored to the relief, without particle flares. The same image still covers reduced motion, no WebGL, load errors and lost context.

## Crater Light · 0.89.14

The 384 × 164 indexed grid doubles the longitude resolution and has 125,952 triangles before stripping pole degeneracies. Displaced hollow basins and rims use LOLA elevations; the 2048 × 1024 slope map uses mipmaps so details hold without texture shimmer. Broad and ridge-only highlights are evaluated on the rotating terrain. Display-clock rendering replaces the fixed ~30 Hz gate, and time-based damping smooths both scroll and pointer motion independently of frame rate. Geometry measurements are taken on resize, not every frame.

## Lunar Terminator · 0.89.15

Art reset: the frontal saturated blue orb is replaced with an obliquely lit silver-blue landscape. Two orthographic views are ray-traced offline against the displaced LOLA height shell. Rays trace real terrain occlusion, so massif ridges catch light while crater floors fall into shade. A restrained foreground veil connects it to the existing sky.

The front-page WebGL orb module, working buffers and its independent frame loop are no longer loaded. The old files remain in review history for reproducibility. The flyby uses the existing hero scroll signal for transforms and two close baked viewpoints; it is not a runtime 3D sphere. The second view is not fetched for reduced-motion users. The lunar layer is hidden and the veil animation is stopped beyond the hero. The meadow geometry and quality settings are unchanged.

## Midnight Light · 0.89.16

Color and light only. The camera, apparent size, height shell, shadow casting and timing match 0.89.15. Frost-blue direct light is restrained; cooler cobalt midtones and indigo fill are matched to the sky and flower highlights. A quieter halo keeps the moon from becoming a white spotlight or an oversaturated blue orb. Both camera poses are baked in the same color grade. No additional runtime resources or rendering pass.

## Atmosphere Depth · 0.89.17

A depth and movement pass, not a lunar recolor. A filament extracted from the site's own galaxy panorama forms the atmospheric foreground and visibly crosses the lower lunar limb, without blurring the actual crater texture. Stars, panorama, Moon and the foreground now take small depth-weighted offsets from the existing meadow camera. No separate moon flight or animation loop. The atmospheric pass stops after the hero and behind the case modal; it is static with reduced motion.

## Frost Rim · 0.89.18

Keeps the owner's original composition A from 0.89.17: same anchor, scale, camera path and foreground haze. A cold rim is restricted to the sun-facing edge and strong crater ridges; blue midtones and the shadowed hemisphere remain intact. The small surrounding lift is masked to transparent before reaching its bounding box; it no longer leaves a straight edge in the sky. The full bright face is a study only, not a loaded asset. Both main camera views are rendered offline, preserving the single meadow WebGL context.
