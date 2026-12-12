/** Original procedural art. No downloaded textures or models. */
export function buildWorld(T, scene){
  const world = new T.Group(); scene.add(world);
  const c = n=>new T.Color(n);
  scene.fog ||= new T.FogExp2(0x160f22,.012);
  scene.background ||= c(0x191124);
  const ambient = new T.HemisphereLight(0xff9dd7,0x26373e,1.65);
  const moon = new T.DirectionalLight(0xffc7ba,2.1); moon.position.set(-11,27,-25);
  const fill = new T.DirectionalLight(0x70eaff,1.35); fill.position.set(6,7,24);
  world.add(ambient,moon,fill);
  let seed=37915;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const paint=(color,metalness=.38,roughness=.62)=>new T.MeshStandardMaterial({color,metalness,roughness});
  const signal=color=>new T.MeshBasicMaterial({color});
  const steel=paint(0x334650), black=paint(0x252835), blue=paint(0x315860), rust=paint(0x814636), gold=paint(0xc28841), white=paint(0xa6abad), oil=paint(0x473e49);
  const teal=signal(0x66ffe4), orange=signal(0xff7846), rose=signal(0xe93f83), cream=signal(0xffd898), violet=signal(0x9b90ec);
  const unit=new T.BoxGeometry(1,1,1), tmp=new T.Object3D();
  const batches=new Map(), colliders=[];
  function box(mat,x,y,z,w,h,d,ry=0,rz=0){
    tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(0,ry,rz);tmp.updateMatrix();
    if(!batches.has(mat))batches.set(mat,[]);
    batches.get(mat).push(tmp.matrix.clone());
  }
  function solid(mat,x,y,z,w,h,d,group=world){
    const m=new T.Mesh(unit,mat);m.position.set(x,y,z);m.scale.set(w,h,d);group.add(m);return m;
  }
  function light(color,power,x,y,z,reach){
    const l=new T.PointLight(color,power,reach,2);l.position.set(x,y,z);world.add(l);
  }
  // Economical world-space ground: repaired panels, rust, pooled water and blurred light.
  const ground=new T.Mesh(new T.PlaneGeometry(320,320),new T.ShaderMaterial({
    uniforms:{mist:{value:c(0x21132b)}},
    vertexShader:`varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
    fragmentShader:`varying vec3 wp;uniform vec3 mist;
      float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
      void main(){
       vec2 p=wp.xz;vec3 col=mix(vec3(.067,.079,.087),vec3(.18,.087,.067),smoothstep(.42,.84,n(p*.4)));
       col+=n(p*3.)*.023;
       vec2 tile=fract((p+vec2(0.,3.))/vec2(5.,6.));
       float seam=1.-smoothstep(.005,.025,min(tile.x,tile.y));col*=1.-seam*.36;
       float wet=smoothstep(.57,.74,n(p*vec2(.6,.34)));
       vec3 sky=vec3(.16,.105,.24)+vec3(.02,.24,.21)*exp(-length((p-vec2(-7.,-9.))*vec2(.33,.11)))+vec3(.36,.1,.036)*exp(-length((p-vec2(7.,-11.))*vec2(.31,.1)));
       col=mix(col,sky,wet*.57);col+=vec3(.10,.059,.03)*exp(-length((p-vec2(0.,-13.))*vec2(.10,.22)));
       float fog=1.-exp(-.000145*pow(distance(cameraPosition,wp),2.));gl_FragColor=vec4(mix(col,mist,fog),1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
      }`
  }));ground.rotation.x=-Math.PI*.5;world.add(ground);
  // Silhouette and violet industrial twilight, with an original luminous disc.
  const sky=new T.Mesh(new T.SphereGeometry(151,24,12),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 dir;void main(){vec3 v=normalize(dir);float h=max(0.,v.y);
      vec3 col=mix(vec3(.34,.115,.22),vec3(.046,.039,.096),pow(h,.42));
      float m=length(v-normalize(vec3(-.25,.25,-1.)));col+=vec3(.38,.09,.16)*exp(-m*12.);
      col+=vec3(1.,.35,.20)*(1.-smoothstep(.060,.064,m));gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }));sky.renderOrder=-10;world.add(sky);
  // Twin flanking walls stay out of the playable central path.
  for(const s of [-1,1]){
    for(let i=0;i<13;i++){
      const z=-46+i*7.4;
      box(i%3===0?rust:steel,s*49,2.1,z,.9,4.2,7.3);
      box(black,s*48.5,4.05,z,.24,.62,7.35);
      box(blue,s*48.47,2,z-3.5,.28,4.1,.35);
      if(i%2===0)box(i%4===0?teal:orange,s*48.34,3.8,z,.12,.08,4.3);
    }
    for(let i=0;i<12;i++){
      const z=-43.7+i*8.1, x=s*(33+rand()*12);
      if(i%2){
        const h=2+rand()*1.5;
        box(i%3===0?rust:blue,x,h*.5,z,4.9,h,7.8);
        for(let q=-3;q<=3;q++)box(steel,x-s*2.52,h*.5,z+q, .18,h*.78,.15);
        box(black,x,h+.13,z,5.08,.24,7.95);
        colliders.push({x,z,w:5.2,d:8});
      }else{
        for(let q=0;q<15;q++){
          const a=rand()*Math.PI*2,r=2.3*rand(),w=.4+rand()*1.35;
          box([rust,steel,black,blue,oil,gold][q%6],x+Math.cos(a)*r,.27+(1-r/2.5)*rand()*1.7,z+Math.sin(a)*r*1.35,w,.18+rand()*.63,.42+rand(),a,rand()*.66-.33);
        }
        colliders.push({x,z,w:4,d:5});
      }
    }
  }
  for(let i=-12;i<=12;i++){
    const x=i*7.1, z=-56-rand()*18,h=7+rand()*34,w=3+rand()*4;
    box(i%2?black:oil,x,h*.5,z,w,h,4+rand()*8);
    box(steel,x,h+.28,z,w*.76,.65,4.3);
    if(i%3===0)box(rose,x,h+1.15,z,.17,1.8,.17);
    for(let j=2;j<h-1;j+=2.2){
      if(rand()<.38)box(j%5<2?cream:violet,x+(rand()-.5)*w*.55,j,z+6.05,w*.44,.09,.08);
    }
  }
  function mast(x,z,m){
    box(steel,x,5.4,z,.22,10.8,.24);box(black,x,1,z,.42,2,.41);
    box(black,x,10.8,z,1.65,.42,.55);box(m,x,10.79,z+.32,1.33,.16,.06);
  }
  for(const z of [-32,-8,17,40]){mast(-23,z,teal);mast(23,z,cream);}
  for(const s of [-1,1]){
    for(let i=0;i<9;i++){
      const z=5+i*4.8;
      box(black,s*4.1,.012,z,.48,.024,3.2);
      box(gold,s*4.1,.029,z,.26,.014,2.65);
    }
    for(const z of [-.9,-4.8,-18.5]){
      box(black,s*5.65,.42,z,.58,.84,.59);
      box(z===-18.5?rose:orange,s*5.65,.86,z,.4,.14,.4);
    }
  }
  // A monumental fictional recycling hall, with traversable opening.
  const Z=-13;
  for(const s of [-1,1]){
    box(black,s*4.35,.25,Z,2.4,.5,9.3);
    box(steel,s*4.25,4.15,Z,1.52,8.3,1.55);
    box(blue,s*4.25,4.12,Z+.82,1.12,8.03,.15);
    box(black,s*4.25,1.15,Z+.91,1.08,1.37,.12);
    box(s<0?teal:rose,s*4.25,4.84,Z+.94,.12,3.9,.05);
    box(black,s*4.25,4.6,Z-4.1,1.35,8.4,1.3);
    box(steel,s*4.31,7.98,Z-1.6,1.31,1.0,6.3);
    box(gold,s*3.51,7.75,Z-.3,.2,.29,5.7);
    box(s<0?teal:rose,s*5.0,8.39,Z-1.6,.18,.1,5.42);
    colliders.push({x:s*4.32,z:Z-.3,w:1.75,d:9.55});
  }
  box(black,0,8.39,Z+.38,10.7,1.5,2.31);
  box(steel,0,8.42,Z+1.62,9.94,1.08,.23);
  box(teal,0,8.98,Z+1.79,9.4,.05,.06);
  box(orange,0,7.79,Z+1.61,8.82,.13,.09);
  for(let i=0;i<13;i++)box(i%2?black:gold,-3.3+i*.55,7.79,Z+1.665,.26,.12,.022,0,-.37);
  box(black,0,.065,Z,6.35,.13,5.64);
  box(steel,0,.153,Z,5.6,.05,4.99);
  for(let i=0;i<9;i++)box(oil,-2.36+i*.59,.186,Z,.031,.011,4.51);
  for(const s of [-1,1]){
    box(orange,s*2.78,.177,Z,.06,.025,4.87);
    box(teal,s*3.38,.024,Z+4.4,.16,.04,2.6);
  }
  const lamp=solid(orange,4.25,7.07,Z+1.0,.38,.28,.2);
  const ram=new T.Group();ram.position.set(0,5.5,Z);world.add(ram);
  solid(steel,0,1.02,0,2.43,2.45,2.1,ram);
  solid(black,0,-.12,0,5.5,.96,4.72,ram);
  solid(rust,0,-.68,0,5.26,.19,4.48,ram);
  solid(orange,0,-.28,2.375,4.73,.11,.08,ram);
  solid(teal,0,-.26,-2.375,4.73,.08,.08,ram);
  light(0xff575a,70,6.0,5.8,-10,28);light(0x49ffdb,60,-6,5.8,-11,28);
  // Original factory name painted on a board. Browser optional for geometry tests.
  if(typeof document!=='undefined'){
    const canvas=document.createElement('canvas');canvas.width=768;canvas.height=120;
    const g=canvas.getContext('2d');
    if(g){
      g.fillStyle='#19282e';g.fillRect(0,0,768,120);
      g.fillStyle='#63ffee';g.font='800 52px monospace';g.fillText('У Т И Л Ь // 07',35,66);
      g.fillStyle='#e3a58a';g.font='18px monospace';g.fillText('ПРИЁМНЫЙ УЗЕЛ / НОЧНАЯ СМЕНА',37,99);
      const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
      const sign=new T.Mesh(new T.PlaneGeometry(6.7,1.05),new T.MeshBasicMaterial({map:tex}));sign.position.set(0,8.43,Z+1.79);world.add(sign);
    }
  }
  for(const [mat,matrices] of batches){
    const mesh=new T.InstancedMesh(unit,mat,matrices.length);
    for(let i=0;i<matrices.length;i++)mesh.setMatrixAt(i,matrices[i]);
    mesh.instanceMatrix.needsUpdate=true; mesh.computeBoundingSphere();world.add(mesh);
  }
  let elapsed=0;
  return {ram,colliders,update(dt=0,time){
    elapsed=Number.isFinite(time)?time:elapsed+Math.max(0,dt||0);
    // The game owns ram movement during narrative/interaction.
    lamp.visible=Math.sin(elapsed*3.6)>-.84;
  }};
}
