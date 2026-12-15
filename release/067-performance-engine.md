# 0.67 Performance Engine

- Maintain 0.66 default mobile render scale 1.85 (allow promotion, no performance-triggered reduction), original meshes, flowers, materials, texture sizes and bloom configuration at corresponding quality tier.
- Continuous camera motion uses every available animation frame rather than a fixed 31 ms gate.
- Reuse camera trigonometry and rotation matrices, skip petal shading where its contribution is zero, use dynamic instance buffers. Preserve exact material formulae.
- Warm one original exhibit texture at a time during idle callbacks after the opening shot, with original lazy fallback where unavailable.
- Instrument CPU submission, actual frame cadence, culling scans and instance uploads. Optional GPU timer via ?profile=1 on supported browsers, no synchronous wait for results.
- Baseline 0.66 / candidate Retina captures and minimum 1.84 mobile scale assertion. Headless measurements are not physical iPhone FPS. Confirm actual frame pacing on hardware before claiming 60 FPS.
