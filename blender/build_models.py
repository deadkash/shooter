# Модели игры из исходников в model/ — в лёгкие GLB для браузера:
#
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P blender/build_models.py -- model public/models
#
# enemy.glb — боец с Mixamo (Ch15) и все его анимации клипами. Текстуры 4096
#   сжаты до 1024 JPEG; остались цвет, нормали и свечение (блеск и
#   отражение three.js из FBX всё равно не берёт, а весят они больше всего).
#   Клипы: idle aim walk run strafeL strafeR fire hit deathFront deathBack deathHead;
#   с пистолетом — pIdle pWalk pRun pStrafeA pStrafeB pFire.
# guns.glb — четыре ствола из пака Quaternius (CC0), в настоящую длину,
#   дулом к −Z (в игре вперёд). У каждого в extras: muzzle — дуло, sight —
#   верх мушки (через неё целимся), в координатах самой модели.
#
# Blender — Z вверх, glTF — Y вверх: (x, y, z) → (x, z, −y).

import bpy
import os
import sys
import math
from mathutils import Vector, Matrix

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
SRC = args[0] if len(args) > 0 else 'model'
OUT = args[1] if len(args) > 1 else 'public/models'
TEX = 1024

CLIPS = {
    'Rifle Idle': 'idle', 'Rifle Aiming Idle': 'aim', 'Walk With Rifle': 'walk', 'Rifle Run': 'run',
    'Strafe Left': 'strafeL', 'Strafe Right': 'strafeR', 'Firing Rifle': 'fire', 'Hit Reaction': 'hit',
    'Death From The Front': 'deathFront', 'Death From The Back': 'deathBack', 'Death From Front Headshot': 'deathHead',
    # С пистолетом (одна рука): стойка, ходьба, бег, шаги вбок.
    'Pistol Idle': 'pIdle', 'Pistol Walk': 'pWalk', 'Pistol Run': 'pRun',
    'Pistol Strafe': 'pStrafeA', 'Pistol Strafe mirror': 'pStrafeB', 'Pistol Shooting': 'pFire'
}
# Ствол: файл → имя в игре и длина, м.
GUNS = {
    'Pistol_1': ('pistol', 0.21),
    'Shotgun_1': ('shotgun', 1.0),
    'AssaultRifle_2': ('rifle', 0.88),
    'AssaultRifle2_1': ('enemy_rifle', 0.84),
    'Revolver_1': ('revolver', 0.3),
    'SubmachineGun_2': ('smg', 0.6),
    'Shotgun_SawedOff': ('sawedoff', 0.62),
    'Bullpup_1': ('bullpup', 0.72),
    'SniperRifle_1': ('sniper', 1.15),
}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def imported(fn):
    before = set(bpy.data.objects)
    fn()
    return [o for o in bpy.data.objects if o not in before]


def build_enemy():
    reset()
    objs = imported(lambda: bpy.ops.import_scene.fbx(filepath=os.path.join(SRC, 'Ch15_nonPBR.fbx')))
    arm = next(o for o in objs if o.type == 'ARMATURE')
    arm.name = 'enemy'
    # Поза из файла персонажа (Т-поза) — не клип.
    if arm.animation_data:
        arm.animation_data.action = None
    for a in list(bpy.data.actions):
        bpy.data.actions.remove(a)

    # Материалы: только цвет, нормали и свечение; блеск — ровный.
    for m in bpy.data.materials:
        if not m.node_tree:
            continue
        bsdf = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if not bsdf:
            continue
        keep = {'Base Color', 'Normal', 'Emission Color'}
        for inp in bsdf.inputs:
            if inp.name not in keep:
                for l in list(inp.links):
                    m.node_tree.links.remove(l)
        bsdf.inputs['Roughness'].default_value = 0.7
        bsdf.inputs['Metallic'].default_value = 0.0
        for n in list(m.node_tree.nodes):
            if n.type == 'TEX_IMAGE' and not any(l.to_node for o in n.outputs for l in o.links):
                m.node_tree.nodes.remove(n)
    for im in bpy.data.images:
        if im.users and im.size[0] > TEX:
            im.scale(TEX, TEX)

    # Анимации: каждая из своего файла — дорожкой NLA на нашем скелете.
    arm.animation_data_create()
    for f, clip in CLIPS.items():
        path = os.path.join(SRC, f + '.fbx')
        if not os.path.exists(path):
            print('нет анимации', f)
            continue
        acts = set(bpy.data.actions)
        new = imported(lambda: bpy.ops.import_scene.fbx(filepath=path))
        act = next(a for a in bpy.data.actions if a not in acts)
        act.name = clip
        act.use_fake_user = True
        for o in new:
            bpy.data.objects.remove(o, do_unlink=True)
        track = arm.animation_data.nla_tracks.new()
        track.name = clip
        strip = track.strips.new(clip, int(act.frame_range[0]), act)
        if hasattr(strip, 'action_slot') and len(getattr(act, 'slots', [])):
            strip.action_slot = act.slots[0]
        track.mute = True
        print('клип', clip, act.frame_range[:])

    os.makedirs(OUT, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(OUT, 'enemy.glb'), export_format='GLB',
        export_animation_mode='NLA_TRACKS', export_image_format='JPEG', export_jpeg_quality=82,
        export_skins=True, export_yup=True, export_apply=False
    )


def build_guns():
    reset()
    for f, (name, length) in GUNS.items():
        objs = imported(lambda: bpy.ops.import_scene.fbx(filepath=os.path.join(SRC, 'guns', f + '.fbx')))
        mesh = next(o for o in objs if o.type == 'MESH')
        for o in objs:
            if o is not mesh:
                bpy.data.objects.remove(o, do_unlink=True)
        mesh.parent = None
        bpy.context.view_layer.update()
        # Запечь всё в вершины, повернуть дулом к +Y (в glTF −Z), привести к длине.
        mw = mesh.matrix_world.copy()
        mesh.data.transform(mw)
        mesh.matrix_world = Matrix.Identity(4)
        xs = [v.co.x for v in mesh.data.vertices]
        ys = [v.co.y for v in mesh.data.vertices]
        # Длинная ось — вдоль ствола; дуло — там, где тоньше по высоте.
        along_x = (max(xs) - min(xs)) >= (max(ys) - min(ys))
        rot = Matrix.Rotation(math.pi / 2, 4, 'Z') if along_x else Matrix.Identity(4)
        mesh.data.transform(rot)
        vs = [v.co for v in mesh.data.vertices]
        lo, hi = Vector([min(v[i] for v in vs) for i in range(3)]), Vector([max(v[i] for v in vs) for i in range(3)])
        # Дуло — тот конец по Y, у которого меньше высота сечения.
        L = hi.y - lo.y
        h_front = [v.z for v in vs if v.y > hi.y - L * 0.08]
        h_back = [v.z for v in vs if v.y < lo.y + L * 0.08]
        if max(h_front) - min(h_front) > max(h_back) - min(h_back):
            mesh.data.transform(Matrix.Rotation(math.pi, 4, 'Z'))
        vs = [v.co for v in mesh.data.vertices]
        lo, hi = Vector([min(v[i] for v in vs) for i in range(3)]), Vector([max(v[i] for v in vs) for i in range(3)])
        k = length / (hi.y - lo.y)
        c = (lo + hi) / 2
        mesh.data.transform(Matrix.Scale(k, 4) @ Matrix.Translation(-c))
        vs = [v.co for v in mesh.data.vertices]
        hi_y = max(v.y for v in vs)
        L = length
        front = [v for v in vs if v.y > hi_y - L * 0.03]
        mz = sum(v.z for v in front) / len(front)
        sight = max((v for v in vs if v.y > hi_y - L * 0.25), key=lambda v: v.z)
        to_gl = lambda v: [round(v.x, 4), round(v.z, 4), round(-v.y, 4)]
        mesh['muzzle'] = to_gl(Vector((0, hi_y, mz)))
        mesh['sight'] = to_gl(Vector((0, sight.y, sight.z)))
        mesh.name = name
        mesh.data.name = name
        print('ствол', name, 'muzzle', mesh['muzzle'], 'sight', mesh['sight'])
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(OUT, 'guns.glb'), export_format='GLB',
        export_extras=True, export_yup=True, export_animations=False
    )


# fps_<ствол>.glb — ствол с руками от первого лица и его анимациями (паки
#   DJMaesen, CC BY 4.0; исходники — model/fps-*/source/*.fbx и textures/).
#   Анимация в каждом файле одна на всё время (30 к/с), на клипы её режет
#   игра (assets.js). Текстуры FBX не подхватывает — подключаем по именам
#   файлов: цвет, нормали, металличность; руки — файлы arm*.
FPS = {'rifle': 'fps-ak', 'pistol': 'fps-pistol', 'smg': 'fps-smg', 'shotgun': 'fps-shotgun',
       'sawedoff': 'fps-sawedoff', 'sniper': 'fps-sniper', 'knife': 'fps-knife', 'revolver': 'fps-revolver',
       'bullpup': 'fps-bullpup'}                       # на месте буллпапа — SMG9


def build_fps(gid, folder):
    srcdir = os.path.join(SRC, folder, 'source')
    tex = os.path.join(SRC, folder, 'textures')
    if not os.path.isdir(srcdir):
        print('нет', srcdir)
        return
    src = os.path.join(srcdir, next(f for f in os.listdir(srcdir) if f.lower().endswith('.fbx')))
    reset()
    bpy.ops.import_scene.fbx(filepath=src)
    files = sorted(os.listdir(tex))

    def pick(arm, *kinds):
        for f in files:
            low = f.lower()
            if low.startswith('arm') == arm and any(k in low for k in kinds):
                return os.path.join(tex, f)
    end = 1
    for a in bpy.data.actions:
        end = max(end, int(a.frame_range[1]))
    for m in bpy.data.materials:
        if not m.use_nodes:
            continue
        names = [n.image.name.lower() for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image]
        if not names or any('lens' in n or 'scope' in n for n in names):
            continue                                     # линза, сетка прицела — как есть
        arm = any(n.startswith('arm') for n in names)
        nt = m.node_tree
        bsdf = next((x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED'), None)
        if not bsdf:
            continue
        for x in list(nt.nodes):
            if x.type in ('TEX_IMAGE', 'NORMAL_MAP'):
                nt.nodes.remove(x)
        c, n, mt = pick(arm, 'color'), pick(arm, 'normal'), pick(arm, 'metal')
        if c:
            ic = nt.nodes.new('ShaderNodeTexImage'); ic.image = bpy.data.images.load(c)
            nt.links.new(ic.outputs['Color'], bsdf.inputs['Base Color'])
        if n:
            inn = nt.nodes.new('ShaderNodeTexImage'); inn.image = bpy.data.images.load(n)
            inn.image.colorspace_settings.name = 'Non-Color'
            nm = nt.nodes.new('ShaderNodeNormalMap')
            nt.links.new(inn.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
        if mt:
            im = nt.nodes.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(mt)
            im.image.colorspace_settings.name = 'Non-Color'
            nt.links.new(im.outputs['Color'], bsdf.inputs['Metallic'])
        bsdf.inputs['Roughness'].default_value = 0.5
    for im in bpy.data.images:
        if im.size[0] > TEX:
            im.scale(TEX, TEX)
    sc = bpy.context.scene
    sc.frame_start = 1; sc.frame_end = end
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(OUT, 'fps_' + gid + '.glb'), export_format='GLB', export_animation_mode='SCENE',
        export_image_format='JPEG', export_jpeg_quality=85, export_yup=True, export_skins=True, export_force_sampling=True
    )
    print('fps', gid, 'кадров', end)


def build_all_fps():
    for gid, folder in FPS.items():
        build_fps(gid, folder)


if '--fps' in sys.argv:
    build_all_fps()
else:
    if '--guns' not in sys.argv:
        build_enemy()
    build_guns()
    build_all_fps()
