// Shared physical leaf for rendering and navigation. Absent state = legacy open hole.
export function doorLeaf(plan, openingId, angleDeg) {
 const o=plan.openings?.find(o=>o.id===openingId&&o.type==='door'),w=plan.walls?.find(w=>w.id===o?.wallId);
 if(!o||!w||!Number.isFinite(angleDeg)||angleDeg<0||angleDeg>90)return null;
 const length=Math.hypot(w.x2-w.x1,w.z2-w.z1);if(!length)return null;
 const end=o.hingeSide==='end',dir=end?-1:1,ux=(w.x2-w.x1)/length,uz=(w.z2-w.z1)/length;
 const t=o.position+(end?o.width:0),a={x:w.x1+ux*t,z:w.z1+uz*t};
 const angle=angleDeg*Math.PI/180*(o.swingSide??1)*dir,c=Math.cos(angle),s=Math.sin(angle);
 const vx=dir*(ux*c-uz*s),vz=dir*(ux*s+uz*c),width=o.width-.01;
 const b={x:a.x+vx*width,z:a.z+vz*width};
 return {openingId,a,b,width,height:o.height-.01,bottom:(o.sillHeight||0)+.005,thickness:.04,rotation:-Math.atan2(vz,vx),centre:[(a.x+b.x)/2,(o.sillHeight||0)+o.height/2,(a.z+b.z)/2]};
}
export function leafBlocksPoint(leaf,x,z,radius=.18) {
 if(!leaf)return false;
 const dx=leaf.b.x-leaf.a.x,dz=leaf.b.z-leaf.a.z,l2=dx*dx+dz*dz;
 const t=Math.max(0,Math.min(1,((x-leaf.a.x)*dx+(z-leaf.a.z)*dz)/l2));
 return Math.hypot(x-leaf.a.x-t*dx,z-leaf.a.z-t*dz)<radius+leaf.thickness/2;
}
export function doorLeaves(plan) {return (plan.climate?.doors||[]).map(d=>doorLeaf(plan,d.openingId,d.angleDeg)).filter(Boolean);}
