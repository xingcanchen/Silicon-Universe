import * as T from 'three';
// A black studio with strip boxes. The strips are radiance sources, reflected in the
// metals. No panorama, sampled photograph, external environment or LUT is used.
export function studio(renderer) {
 const set=new T.Scene(),box=new T.BoxGeometry();
 const panels=[
  [[0,12,0],[36,1,32],0xabbdd6,.27],
  [[0,-10,0],[50,1,50],0x414956,.21],
  [[-6,9,1],[6,.15,22],0xeaf4ff,4],
  [[4,10,-6],[12,.14,2.5],0x8ac4ff,5],
  [[-14,2,0],[.1,4,27],0x97bfff,2],
  [[13,4,0],[.1,1.2,20],0xffd0a1,5],
  [[13,1,0],[.1,.26,20],0xffd8bc,4],
  [[5,0,-14],[17,3,.1],0x529bff,4],
  [[6,0,14],[9,1,.1],0x508aff,2.2],
  [[0,5,14],[19,2,.1],0xebfaff,1.7]
 ];
 for(const [xyz,whd,col,intensity] of panels){
  const m=new T.Mesh(box,new T.MeshBasicMaterial({color:new T.Color(col).multiplyScalar(intensity)}));
  m.position.set(...xyz);m.scale.set(...whd);set.add(m)
 }
 const g=new T.PMREMGenerator(renderer);
 const env=g.fromScene(set,.022,.1,60);g.dispose();box.dispose();set.children.forEach(m=>m.material.dispose());
 return env;
}
const vs='varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const blur=`varying vec2 vUv;
uniform sampler2D inputMap;uniform vec2 stepUV;uniform float threshold;
vec3 readColor(vec2 p){vec3 c=texture2D(inputMap,p).rgb;
 float l=dot(c,vec3(.27,.57,.16));return c*mix(1.,smoothstep(.84,2.1,l),threshold);}
void main(){
 vec3 sum=readColor(vUv)*.227027;
 sum+=(readColor(vUv+stepUV*1.384615)+readColor(vUv-stepUV*1.384615))*.316216;
 sum+=(readColor(vUv+stepUV*3.230769)+readColor(vUv-stepUV*3.230769))*.07027;
 gl_FragColor=vec4(sum,1.);
}`;
const final=`varying vec2 vUv;
uniform sampler2D imageMap,depthMap,glowMap;
uniform vec2 resolution;
uniform float nearZ,farZ,distanceZ,aperture,glow,exposure;
void main(){
 vec4 c=texture2D(imageMap,vUv);
 float z=texture2D(depthMap,vUv).x;
 float depth=nearZ*farZ/(farZ-z*(farZ-nearZ));
 float radius=aperture*min(1.,max(0.,abs(1.-distanceZ/max(depth,0.0001))-.105));
 if(radius>.38 && z<.999999){
   vec2 r=radius/resolution;
   vec2 d=vec2(1.,0.);
   for(int k=0;k<8;k++){
     c+=texture2D(imageMap,vUv+d*r*sqrt((float(k)+.5)/8.));
     d=mat2(-.73737,-.67549,.67549,-.73737)*d;
   }
   c*=.1111111;
 }
 vec3 halo=texture2D(glowMap,vUv).rgb*glow;
 float a=clamp(c.a+max(max(halo.r,halo.g),halo.b)*.8,0.,1.);
 vec3 rgb=(c.rgb+halo)/max(a,.0001)*exposure;
 gl_FragColor=vec4(rgb,a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
// Explicit, small post chain: a resolved HDR target, 1/4 sized two-pass glow, depth-aware
// variable aperture and a single display transform. Reuse targets between React updates.
export function optics(renderer,quality) {
 const hdr=quality!=='eco' && renderer.extensions.has('EXT_color_buffer_float');
 if(!hdr)return {resize(){},dispose(){},draw(scene,camera){renderer.render(scene,camera)}};
 const rt=new T.WebGLRenderTarget(8,8,{type:T.HalfFloatType,samples:4,
   depthTexture:new T.DepthTexture(8,8,T.UnsignedIntType)});
 const targets=Array.from({length:2},()=>new T.WebGLRenderTarget(2,2,{type:T.HalfFloatType,depthBuffer:false}));
 const panel=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const params={imageMap:rt.texture,depthMap:rt.depthTexture,glowMap:targets[1].texture,resolution:new T.Vector2(),nearZ:.1,farZ:200,distanceZ:10,aperture:0,glow:.1,exposure:1};
 const uni=Object.fromEntries(Object.entries(params).map(([k,v])=>[k,{value:v}]));
 const filter={inputMap:{value:null},stepUV:{value:new T.Vector2()},threshold:{value:1}};
 const shader=(fragmentShader,uniforms,toneMapped)=>new T.ShaderMaterial({uniforms,vertexShader:vs,fragmentShader,depthTest:false,depthWrite:false,toneMapped});
 const smooth=shader(blur,filter,false),finish=shader(final,uni,true);
 const plane=new T.Mesh(new T.PlaneGeometry(2,2),finish);plane.frustumCulled=false;panel.add(plane);
 return {
  resize(w,h){rt.setSize(w,h);targets.forEach(t=>t.setSize(Math.max(1,w>>2),Math.max(1,h>>2)));uni.resolution.value.set(w,h)},
  dispose(){rt.dispose();targets.forEach(t=>t.dispose());smooth.dispose();finish.dispose();plane.geometry.dispose()},
  draw(scene,camera,settings,focus,fx){
    renderer.setRenderTarget(rt);renderer.render(scene,camera);
    if(settings.bloom&&fx.glow>0){
     plane.material=smooth;
     for(let i=0;i<2;i++){
      filter.inputMap.value=i?targets[0].texture:rt.texture;
      filter.stepUV.value.set(i?0:1/targets[i].width,i?1/targets[i].height:0);
      filter.threshold.value=i?0:1;
      renderer.setRenderTarget(targets[i]);renderer.render(panel,ortho)
     }
    }
    plane.material=finish;
    uni.nearZ.value=camera.near;uni.farZ.value=camera.far;uni.distanceZ.value=fx.focus??focus;
    uni.glow.value=settings.bloom?fx.glow:0;uni.aperture.value=settings.focus?fx.aperture:0;
    uni.exposure.value=fx.exposure;
    renderer.setRenderTarget(null);renderer.render(panel,ortho)
  }
 }
}

