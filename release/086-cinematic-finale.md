# 0.86 Cinematic Finale candidate

Reduce redundant WebGL uniform submissions within each flower draw loop, reset the state cache every frame, and unroll the fixed nine-float instance copy without changing values or order. No shader, asset, resolution or geometry changes. Existing CPU/GPU telemetry remains available. CI and fixed-frame comparison required before publication; no measured speedup or iPhone FPS claim.
