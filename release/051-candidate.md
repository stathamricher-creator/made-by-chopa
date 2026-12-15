
## 0.51 — Interactive service installations (isolated candidate)
- Forked from 0.50 candidate 13b68af; the 0.50 validation and stable root are not changed. Preserves the same flower field, two grounded service boards, camera, textures and draw workload. Two accessible actions use the board's projected coordinates and the existing shared animation loop. The native page keeps the five original disclosures if motion or WebGL is unavailable.
- The two actions open the appropriate three/two services in a dialog and link to the contact section without submitting data. The live case links from PR #1 are included in this branch.
- Numeric anchor tests cover the full 24-second camera cycle across desktop, portrait and landscape. Local Chromium/WebGL2 (software GPU), 390px touch emulation and 1440px keyboard tested both dialogs, focus return, contact CTA and reduced-motion fallback. No physical iPhone, Safari or public release claim.
