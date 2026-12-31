# Fotos de perto do rosto de um modelo: blender -b --python blender/rosto_ver.py -- modelo.glb saida
import math, sys
import bpy
from mathutils import Vector

arq, saida = sys.argv[sys.argv.index("--") + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=arq)
cena = bpy.context.scene
malhas = [o for o in cena.objects if o.type == "MESH"]
pts = [o.matrix_world @ v.co for o in malhas for v in o.data.vertices]
zmin, zmax = min(p.z for p in pts), max(p.z for p in pts)
alt = zmax - zmin
topo = [p for p in pts if p.z > zmax - alt * 0.13]
cx = sum(p.x for p in topo) / len(topo)
cy = sum(p.y for p in topo) / len(topo)
print("MEDIDAS", len(malhas), sum(len(o.data.polygons) for o in malhas), "altura", round(alt, 3), "cabeca", round(cx, 3), round(cy, 3), "min", [round(min(p[i] for p in pts), 3) for i in range(3)], "max", [round(max(p[i] for p in pts), 3) for i in range(3)])
cena.render.engine = "BLENDER_WORKBENCH"
cena.display.shading.light = "FLAT"
cena.display.shading.color_type = "TEXTURE"
cena.view_settings.view_transform = "Standard"
cena.render.resolution_x = cena.render.resolution_y = 700
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c"))
cam.data.type = "ORTHO"
cam.data.ortho_scale = alt * 0.2
cena.collection.objects.link(cam)
cena.camera = cam
alvo = Vector((cx, cy, zmax - alt * 0.085))
for nome, ang, luz in (("frente", 0, "FLAT"), ("lado", 90, "FLAT"), ("forma", 25, "STUDIO")):
    a = math.radians(ang)
    cam.location = alvo + Vector((math.sin(a), -math.cos(a), 0)) * alt * 2
    cam.rotation_euler = (math.radians(90), 0, a)
    cena.display.shading.light = luz
    cena.display.shading.color_type = "SINGLE" if luz == "STUDIO" else "TEXTURE"
    cena.render.filepath = f"{saida}-{nome}.png"
    bpy.ops.render.render(write_still=True)
