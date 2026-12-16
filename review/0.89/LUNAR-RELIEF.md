# Lunar Relief · 0.89.10

A lunar-only review based on 0.89.9 (4017ce849ed9a6d6218c4070bccc10408fd37393). The larger disc uses a baked orthographic render with raking light on crater walls and restrained blue fill across the terminator. Existing meadow, WebGL shading, comet, scroll and exhibits are unchanged. The glint is skipped with reduced motion.

Asset credits: [NASA Scientific Visualization Studio, CGI Moon Kit](https://science.nasa.gov/svs/cgi-moon-kit/), visualization by Ernie Wright; NASA Lunar Reconnaissance Orbiter LROC WAC albedo and LOLA elevation. Source maps: `lroc_color_2k.jpg` and `ldem_4_uint.tif`. The cool lighting and composition are artistic, not a reconstruction of a specific observation.

## Astral Lunar Relief · 0.89.11

Follow-up to 0.89.10: cool indigo fill, cobalt middle tones and fine blue-white relief now follow the palette of the meadow. The disc retains its established framing and no longer has the bright cross-shaped flash. A subtle foreground wisp links the moon to the star scene; reduced-motion mode remains static.

Version 0.89.11 uses the more detailed LOLA map `ldem_16_uint.tif` (16 pixels per degree). The bake script traces terrain shadows toward the light and writes a locally served 1024 px WebP. The per-frame scene and WebGL shaders remain unchanged.

## Moon in Motion · 0.89.12

A bounded WebGL sphere replaces the painted appearance when motion is enabled. Its projection, elevation slopes, light and terminator respond separately, so the lit ridge changes across craters rather than sliding a flat picture. The opening camera tracks past it using native scroll and pointer input never intercepts other interactions. The antialiased fallback image requires no JavaScript and remains for reduced motion or unsupported graphics. The lunar pass has no change to the meadow renderer and stops drawing beyond the hero or in a hidden tab.
