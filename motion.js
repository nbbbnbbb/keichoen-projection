'use strict';
// Pure normalized motion shared by the renderer and the geometry checks.
function clamp01(v){return Math.max(0,Math.min(1,v))}
function smooth(v){v=clamp01(v);return v*v*(3-2*v)}
function wordPose(n,cfg,W,H,projection){
 const p=n.progress,lo=Math.min(cfg.depthMin,cfg.depthMax),hi=Math.max(cfg.depthMin,cfg.depthMax);
 let u=n.depthBase;
 if(cfg.motion==='fall-depth')u=n.direction>0?p:1-p;
 if(cfg.motion==='floor-rise')u=1-p;
 if(cfg.motion==='floor-fall')u=p;
 const z=lo+(hi-lo)*u,scale=1/(1+cfg.depth*(z-.5)*1.35);
 const floor=cfg.motion.startsWith('floor-');
 const x=W/2+n.x*W*.48*(floor||cfg.motion==='fall-depth'?scale:1);
 const top=projection?0:85,bottom=projection?H:H-145;
 const y=floor?H*.5+n.y*H*.48*scale:top-260+p*(bottom-top+520);
 const distance=Math.max(0,Math.abs(z-cfg.focus)-cfg.dof/2);
 const blur=cfg.blur*smooth(distance/.45);
 return {x,y,z,scale,blur,opacity:smooth(p/.1)*smooth((1-p)/.13)*(1-z*.24)};
}
function edgeFade(b,W,H,top,bottom){
 const fx=smooth((b.x+b.w)/Math.max(45,Math.min(b.w,160)))*smooth((W-b.x)/Math.max(45,Math.min(b.w,160)));
 const fy=smooth((b.y+b.h-top)/Math.max(55,Math.min(b.h,180)))*smooth((bottom-b.y)/Math.max(55,Math.min(b.h,180)));
 return fx*fy;
}
if(typeof module!=='undefined')module.exports={wordPose,edgeFade};
