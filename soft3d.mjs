/** Software display path for the same Three scene, using clipped, shaded 3D faces. */
export function createSoftRenderer(T){
 const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d',{alpha:false}),matCache=new WeakMap();
 const pv=new T.Matrix4(),mv=new T.Matrix4(),m=new T.Matrix4(),tmp=new T.Matrix4(),light=new T.Vector3(-.32,.82,.39).normalize();
 let cssW=1,cssH=1,scale=1,frames=0;
 const a=[[-.5,-.5,-.5],[.5,-.5,-.5],[.5,.5,-.5],[-.5,.5,-.5],[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]];
 const sides=[[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[0,1,5,4],[3,7,6,2]];
 const roundVerts=[];const roundSides=[];
 for(let i=0;i<8;i++){const A=i*Math.PI/4;roundVerts.push([Math.cos(A)*.5,-.5,Math.sin(A)*.5],[Math.cos(A)*.5,.5,Math.sin(A)*.5]);}
 for(let i=0;i<8;i++){const j=i*2,next=((i+1)%8)*2;roundSides.push([j,j+1,next+1,next]);}
 roundSides.push([14,12,10,8,6,4,2,0],[1,3,5,7,9,11,13,15]);
 function info(g){
  if(g.type==='BoxGeometry'){return {v:a,f:sides,size:[g.parameters.width,g.parameters.height,g.parameters.depth]};}
  if(g.type==='CylinderGeometry'){const r=Math.max(g.parameters.radiusTop,g.parameters.radiusBottom)*2;return {v:roundVerts,f:roundSides,size:[r,g.parameters.height,r]};}
  if(g.type==='PlaneGeometry')return {v:[[-.5,-.5,0],[.5,-.5,0],[.5,.5,0],[-.5,.5,0]],f:[[0,1,2,3]],size:[g.parameters.width,g.parameters.height,1],double:true};
  if(g.type==='TorusGeometry')return {ring:true,r:g.parameters.radius};
  const r=g.parameters.radius||.15;
  return {v:[[r,0,0],[0,0,r],[-r,0,0],[0,0,-r],[0,r,0],[0,-r,0]],f:[[4,1,0],[4,2,1],[4,3,2],[4,0,3],[5,0,1],[5,1,2],[5,2,3],[5,3,0]],size:[1,1,1]};
 }
 const geoInfo=new WeakMap();
 function color(mat){
  if(mat.map)return '#304a44';
  const hex=mat.color?.getHex()??0x34484b, cached=matCache.get(mat);
  if(cached?.hex===hex)return cached.rgb;
  const rgb=[hex>>16,(hex>>8)&255,hex&255];matCache.set(mat,{hex,rgb});return rgb;
 }
 function perspective(q,w,h,p){
  return [w*(.5+q[0]*p[0]/(-2*q[2])),h*(.5-q[1]*p[5]/(-2*q[2]))];
 }
 function cam(x,y,z,e){return [e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],e[2]*x+e[6]*y+e[10]*z+e[14]];}
 function trim(q){
  const out=[],near=-.075;for(let i=0;i<q.length;i++){const v=q[i],j=q[(i+1)%q.length],p=v[2]<=near,r=j[2]<=near;if(p)out.push(v);if(p!==r){const t=(near-v[2])/(j[2]-v[2]);out.push([v[0]+(j[0]-v[0])*t,v[1]+(j[1]-v[1])*t,near]);}}return out;
 }
 function path(q){ctx.beginPath();ctx.moveTo(...q[0]);for(let i=1;i<q.length;i++)ctx.lineTo(...q[i]);ctx.closePath();}
 const lines=[];
 return {domElement:canvas,setClearColor(){},setPixelRatio(x){scale=Math.min(x,.82);},setSize(w,h){cssW=w;cssH=h;canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);},
 render(scene,camera){
  // Roughly 30 fps on high-refresh screens, regardless of software resolution.
  if(frames++%2)return;
  scene.updateMatrixWorld();camera.updateMatrixWorld();
  const view=camera.matrixWorldInverse, ve=view.elements,pe=camera.projectionMatrix.elements,w=canvas.width,h=canvas.height;
  const ahead=cam(0,0,-160,ve);const horizon=clampH(ahead[2]<-.2?perspective(ahead,w,h,pe)[1]:(camera.rotation.x>0?h*.84:h*.46),h);
  const sky=ctx.createLinearGradient(0,0,0,Math.max(1,horizon));sky.addColorStop(0,'#1c2038');sky.addColorStop(1,'#a45b6c');ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
  const ground=ctx.createLinearGradient(0,Math.min(h-1,horizon),0,h);ground.addColorStop(0,'#473c47');ground.addColorStop(1,'#273b3c');ctx.fillStyle=ground;ctx.fillRect(0,horizon,w,h-horizon);
  ctx.strokeStyle='#c2baa318';ctx.lineWidth=1;
  for(let i=-48;i<=48;i+=4){for(const [v,j] of [[cam(i,.005,-48,ve),cam(i,.005,48,ve)],[cam(-48,.005,i,ve),cam(48,.005,i,ve)]]){
   if(v[2]>=-.2&&j[2]>=-.2)continue;
   if(v[2]>=-.2||j[2]>=-.2){const edge=(v[2]>j[2]?v:j),other=edge===v?j:v,t=(-.2-edge[2])/(other[2]-edge[2]);for(let z=0;z<3;z++)edge[z]+=(other[z]-edge[z])*t;}
   ctx.beginPath();ctx.moveTo(...perspective(v,w,h,pe));ctx.lineTo(...perspective(j,w,h,pe));ctx.stroke();
  }}
  lines.length=0;
  const renderMesh=(o, mx)=>{
   const g=o.geometry,mat=o.material;if(!g||!mat||mat.isShaderMaterial||Array.isArray(mat))return;
   const d=geoInfo.get(g)||info(g);geoInfo.set(g,d);
   mv.multiplyMatrices(view,mx);
   const v=mv.elements,z=-v[14];
   if(z<-4||z>145||Math.abs(v[12])>Math.max(13,z*1.52)+8)return;
   if(d.ring){if(z<.2)return;const q=perspective([v[12],v[13],-z],w,h,pe);lines.push([z+1,q,'ring',mat.color?.getStyle()||'#9fdbcd',Math.min(w*.8,d.r*w*pe[0]/(z*2))]);return;}
   const points=d.v.map(p=>cam(p[0]*d.size[0],p[1]*d.size[1],p[2]*d.size[2],v));
   const b=color(mat),from=mx.elements,frontBias=mat.isMeshBasicMaterial?1:.8;
   for(const f of d.f){
    const l=points[f[0]],n=points[f[1]],r=points[f[2]],ux=n[0]-l[0],uy=n[1]-l[1],uz=n[2]-l[2],vx=r[0]-l[0],vy=r[1]-l[1],vz=r[2]-l[2];
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
    if(!d.double&&nx*l[0]+ny*l[1]+nz*l[2]>0)continue;
    const clipped=trim(f.map(i=>points[i]));if(clipped.length<3)continue;
    const q=clipped.map(l=>perspective(l,w,h,pe));if(q.every(v=>v[0]<0)||q.every(v=>v[0]>w)||q.every(v=>v[1]<0)||q.every(v=>v[1]>h))continue;
    if(typeof b==='string'){lines.push([z,q,b,mat.map?.image||null]);continue;}
    const N=Math.hypot(nx,ny,nz)||1,factor=mat.isMeshBasicMaterial?1:frontBias+Math.min(.33,Math.max(-.35,(nx*light.x+ny*light.y+nz*light.z)/N*.42));
    const haze=Math.min(.59,Math.max(0,(z-25)/146));
    const rgb=b.map((x,j)=>Math.min(255,Math.round(x*factor*(1-haze)+[127,75,107][j]*haze)));
    const depth=-clipped.reduce((p,x)=>p+x[2],0)/clipped.length;
    lines.push([depth,q,'rgb('+rgb.join(',')+')',null]);
   }
  };
  scene.traverseVisible(o=>{if(o.isInstancedMesh){for(let i=0;i<o.count;i++){o.getMatrixAt(i,tmp);m.multiplyMatrices(o.matrixWorld,tmp);renderMesh(o,m);}}else if(o.isMesh)renderMesh(o,o.matrixWorld);});
  lines.sort((a,b)=>b[0]-a[0]);
  for(const [,q,paint,extra,r] of lines){
   if(paint==='ring'){ctx.strokeStyle=extra;ctx.globalAlpha=.6;ctx.beginPath();ctx.ellipse(q[0],q[1],r,r*.28,0,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;continue;}
   ctx.fillStyle=paint;path(q);ctx.fill();
   if(extra&&q.length===4){
    const lx=Math.min(...q.map(p=>p[0])),ly=Math.min(...q.map(p=>p[1])),ww=Math.max(...q.map(p=>p[0]))-lx,hh=Math.max(...q.map(p=>p[1]))-ly;
    if(ww>11&&hh>4&&ww<w*3&&hh<h*3){ctx.save();ctx.clip();ctx.drawImage(extra,lx,ly,ww,hh);ctx.restore();}
   }
  }
 }};
}
function clampH(x,h){return Math.max(0,Math.min(h-1,x));}
