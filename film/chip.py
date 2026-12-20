"""Cycles in-camera macro dolly over the same placed cells and wires as Chapter 7."""
import bpy,math,json,sys,random
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parents[1]
cfg=json.loads((root/'build/layout.json').read_text('utf8'))
dest=root/'build/dolly'; dest.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.device='GPU'
prefs=bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type='OPTIX'
prefs.get_devices()
for d in prefs.devices:
 d.use=d.type=='OPTIX'
 print(d.name,d.type,d.use,flush=True)
assert any(d.use for d in prefs.devices)
scene.cycles.samples=72
scene.cycles.use_adaptive_sampling=True
scene.cycles.adaptive_threshold=.035
scene.cycles.adaptive_min_samples=16
scene.cycles.use_denoising=True
scene.cycles.denoiser='OPTIX'
scene.cycles.max_bounces=5
scene.cycles.glossy_bounces=4
scene.cycles.diffuse_bounces=2
scene.render.use_persistent_data=True
scene.render.resolution_x=1920;scene.render.resolution_y=1080
scene.render.resolution_percentage=100
scene.render.fps=60
scene.render.image_settings.file_format='PNG'
scene.render.image_settings.color_mode='RGB'
scene.render.image_settings.compression=12
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.view_settings.exposure=-.62
world=bpy.data.worlds.new('Studio')
world.use_nodes=True
world.node_tree.nodes.get('Background').inputs[0].default_value=(.045,.06,.10,1)
scene.world=world
def material(name,rgb,metal=.88,rough=.27,brush=False):
 m=bpy.data.materials.new(name);m.use_nodes=True
 n=m.node_tree.nodes;link=m.node_tree.links.new
 shader=n.get('Principled BSDF');s=shader.inputs
 s['Base Color'].default_value=(*rgb,1);s['Metallic'].default_value=metal;s['Roughness'].default_value=rough
 if brush:
  tex=n.new('ShaderNodeTexCoord');scale=n.new('ShaderNodeVectorMath');scale.operation='MULTIPLY'
  scale.inputs[1].default_value=(.4,95.,8.)
  noise=n.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=2.4;noise.inputs['Detail'].default_value=1.8
  link(tex.outputs['Object'],scale.inputs[0]);link(scale.outputs[0],noise.inputs[0])
  bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.115;bump.inputs['Distance'].default_value=.004
  link(noise.outputs[0],bump.inputs['Height']);link(bump.outputs[0],s['Normal'])
  for socket in s:
   if socket.name in ['Anisotropic','Anisotropic IOR Level']:socket.default_value=.26
 return m
metal=material('Rhodium',(.58,.66,.78),.98,.23,True)
copper=material('Damascene',(.93,.42,.162),.975,.246,True)
gold=material('Plated pads',(.96,.64,.235),.94,.255)
sapphire=material('Nitride',(.047,.12,.27),.56,.28)
navy=material('Trench',(.005,.016,.037),.62,.33)
slate=material('Poly',(.118,.158,.238),.75,.326,True)
graphite=material('Silicon',(.028,.049,.083),.83,.28,True)
groups={}
def cube(layer,m,x,y,z,u,v,h):
 vs,fs=groups.setdefault((layer,m),([],[]));i=len(vs);x-=48;y=40-y
 for k in [-1,1]:
  for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)]:vs.append((x+u*a/2,y+v*b/2,z+k*h/2))
 for face in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:fs.append(tuple(i+j for j in face))
cube(0,navy,48,40,-.86,104,88,1.58);cube(0,graphite,48,40,-.11,96,80,.22)
for b in cfg['blocks']:
 x,y,w,d=b['cx'],b['cz'],b['w'],b['d']
 cube(0,navy,x,y,.017,w,d,.036)
 for e in [-1,1]:
  cube(0,copper,x+e*(w/2+.14),y,.09,.049,d+.29,.09)
  cube(0,copper,x,y+e*(d/2+.14),.09,w+.3,.049,.09)
 if b['type']=='std':continue
 for i in range(4):
  for j in range(4):
   a=x+(i-1.5)*w/4;c=y+(j-1.5)*d/4
   cube(0,slate,a,c,.16,w*.243,d*.242,.265)
   for k in range(16):
    cube(0,sapphire if k%4 else metal,a+(k-7.5)*w*.0143,c,.309,w*.0102,d*.22,.041)
for cell in cfg['cells']:
 x,y,w=cell['x'],cell['z'],cell['w']
 cube(0,sapphire if cell['flip'] else graphite,x,y,.097,w-.067,.916,.126)
 for k in [-1,1]:
  cube(0,copper,x,y+.411*k,.21,w-.067,.066,.095)
  cube(0,slate if k==1 else sapphire,x,y+.191*k,.193,w-.225,.235,.07)
  cube(0,metal,x+k*(w*.5-.19),y+.177*k,.288,.118,.12,.147)
 for j in range(w):
  cube(0,metal,x+(j-(w-1)*.5)*.63,y,.288,.098,.638,.121)
for net in cfg['nets']:
 for s in net['segs']:
  layer=s['m'];x,y,x2,y2=s['x'],s['z'],s['ex'],s['ez']
  cube(layer,[None,copper,metal,gold,copper][layer],(x+x2)/2,(y+y2)/2,.346+.207*layer,abs(x-x2)+.064,abs(y-y2)+.064,.066)
 for v in net['vias']:
  a,b=sorted([v['from'],v['to']])
  for k in range(a+1,b+1):cube(k,gold,v['x'],v['z'],.346+.207*(k-.5),.074,.074,.209)
objs=[]
for (layer,m),(vs,fs) in groups.items():
 mesh=bpy.data.meshes.new(m.name);mesh.from_pydata(vs,[],fs);mesh.update()
 o=bpy.data.objects.new('M%d: '%layer+m.name,mesh);scene.collection.objects.link(o);o.data.materials.append(m)
 bev=o.modifiers.new('Milled edges','BEVEL');bev.width=.009 if layer else .014;bev.segments=3;bev.harden_normals=True
 objs.append((layer,o))
def aim(obj,target):
 obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()
def strip(position,power,rgb,w,h):
 light=bpy.data.lights.new('Strip','AREA');light.shape='RECTANGLE';light.size=w;light.size_y=h;light.color=rgb;light.energy=power
 obj=bpy.data.objects.new('Softbox',light);scene.collection.objects.link(obj);obj.location=position;aim(obj,(0,0,0));return obj
main=strip((-15,18,17),17400,(.95,.97,1),29,2.9)
strip((15,-14,21),5700,(.91,.96,1),27,9)
strip((22,14,5),8800,(.51,.7,1),11,3)
strip((-25,-6,8),6400,(1,.62,.33),24,2)
cam=bpy.data.cameras.new('78 mm');o=bpy.data.objects.new('Macro',cam);scene.collection.objects.link(o);scene.camera=o
cam.lens=78;cam.dof.use_dof=True;cam.dof.aperture_fstop=.67;cam.dof.aperture_blades=9;cam.clip_end=400
scene.render.filepath=str(dest/'chip_')
scene.frame_start=1;scene.frame_end=540
def ease(x):
 x=max(0,min(x,1));return x*x*(3-2*x)
def place(n):
 u=1-(n-1)/539
 theta=.59+u*.55
 r=51-32*ease(u)+1.45*math.cos(math.pi*u)
 target=Vector((2.2+10.7*u,-1.45-7.8*u,.51+.22*ease(u)))
 o.location=target+Vector((math.sin(theta)*r,-math.cos(theta)*r,(.69-.34*u)*r))
 cam.dof.focus_distance=(o.location-target).length
 aim(o,target)
 for k,a in objs:
  if k:a.location.z=k*2.47*(1.0-ease((u-.14)/.82))
 main.location.x=-30+25*u;aim(main,target)
def render(n):
 out=dest/('chip_%04d.png'%n)
 if out.exists():return
 place(n);scene.render.filepath=str(out)
 bpy.ops.render.render(write_still=True)
 print('Completed shot',n,flush=True)
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
for n in (range(1,541) if 'all' in args else [int(i) for i in args] or [1,270,540]):render(n)

