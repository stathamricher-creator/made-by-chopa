# 0.68 Instance Engine

GPU transform feedback computes existing coherent wind, response, wake and twist once per visible mesh instance, then supplies identical terms as instanced attributes. Original geometry, positions, textures, materials, resolution and postprocessing remain. Sprites and unsupported drivers use the original vertex calculation. No synchronous readback of per-plant data. Diagnostic ?instanceMotion=0 disables the new path for comparison; ?profile=1 enables supported timer queries. Actual device 60 FPS remains a target, not a measured result.
