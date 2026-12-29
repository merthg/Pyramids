// Locomotion compatibility layer for Pyramid Builders 2.3.x
// Replaces the old static-limb model with articulated gait and two-arm block carrying.
function drawLimb(parent,px,py,pz,length,width,depth,angle,color){
 const pivot=mul(parent,trans(px,py,pz));
 const bent=mul(pivot,rotX(angle));
 const mid=mul(bent,trans(0,-length*.5,0));
 draw(meshes.cyl,mul(mid,scale(width,length,depth)),color);
 return {y:py-Math.cos(angle)*length,z:pz-Math.sin(angle)*length};
}
function drawHumanoid(x,y,z,yaw,isPlayer,phase=0,isSheltering=false,motion=0,carryCount=0,carryCap=14){
 const cloth=isPlayer?[.16,.34,.39]:[.72,.61,.43],skin=[.57,.34,.21],gold=[.83,.62,.26];
 const t=performance.now()*.001,move=Math.max(0,Math.min(1,motion));
 const gait=phase,walking=move>.035,carrying=isPlayer&&carryCount>0,load=carrying?Math.min(1,carryCount/Math.max(1,carryCap)):0;
 const bob=walking?(Math.abs(Math.sin(gait*2))*.045*move):Math.sin(t*1.35+(isPlayer?0:phase))*.012;
 const lean=walking?(carrying?.10:.035)*move:0;
 const base=mul(mul(trans(x,y+bob,z),rotY(yaw)),rotX(-lean));
 const part=(mesh,px,py,pz,sx,sy,sz,c,ry=0,rx=0)=>draw(mesh,mul(base,compose(px,py,pz,sx,sy,sz,ry,rx)),c);
 part(meshes.cube,0,.94,0,.54,.76,.35,cloth);
 part(meshes.cube,0,.60,.015,.62,.28,.42,isPlayer?[.13,.28,.32]:[.62,.49,.34]);
 part(meshes.cube,0,.55,-.19,.30,.55,.045,isPlayer?[.23,.45,.45]:[.85,.76,.60]);
 part(meshes.cube,0,.54,-.22,.35,.085,.07,[.38,.23,.12]);
 part(meshes.cube,-.22,1.20,-.015,.12,.36,.40,isPlayer?[.28,.44,.43]:[.83,.72,.54],-.08);
 part(meshes.cube,.22,1.20,-.015,.12,.36,.40,isPlayer?[.28,.44,.43]:[.83,.72,.54],.08);
 part(meshes.cyl,0,1.43,0,.15,.24,.15,skin);
 part(meshes.sphere,0,1.62,0,.30,.35,.29,skin);
 part(meshes.sphere,0,1.81,.015,.31,.16,.31,isPlayer?[.10,.12,.13]:[.16,.12,.08]);
 part(meshes.cube,0,1.76,-.012,.62,.085,.48,gold);
 part(meshes.sphere,-.102,1.65,-.257,.045,.050,.028,[.09,.065,.045]);
 part(meshes.sphere,.102,1.65,-.257,.045,.050,.028,[.09,.065,.045]);
 part(meshes.cube,0,1.52,-.275,.105,.035,.03,[.31,.13,.09]);
 part(meshes.cube,.19,.86,-.205,.115,.40,.035,isPlayer?[.73,.53,.27]:[.42,.29,.17],-.35);
 part(meshes.cube,-.29,.66,-.06,.17,.18,.18,[.40,.27,.15]);
 const amp=(carrying?.39:.60)*move;
 const legL=walking?Math.sin(gait)*amp:0,legR=walking?Math.sin(gait+Math.PI)*amp:0;
 const liftL=walking?Math.max(0,Math.cos(gait))*.105*move:0;
 const liftR=walking?Math.max(0,Math.cos(gait+Math.PI))*.105*move:0;
 const leg=(side,a,lift)=>{
   const hipX=side*.16,upper=.34,lower=.31;
   const knee=drawLimb(base,hipX,.55,0,upper,.115,.12,a,skin);
   const kneeBend=walking?Math.max(0,Math.cos(gait+(side<0?0:Math.PI)))*.42*move:0;
   drawLimb(base,hipX,knee.y+.01,knee.z,lower,.092,.10,a-kneeBend,skin);
   const footZ=knee.z-Math.sin(a-kneeBend)*lower-.08;
   const footY=.095+lift;
   part(meshes.cube,hipX,footY,footZ,.25,.095,.36,[.24,.16,.10],0,walking?-a*.24:0);
   part(meshes.cube,hipX,footY+.035,footZ-.12,.22,.045,.18,[.59,.40,.22]);
 };
 leg(-1,legL,liftL);leg(1,legR,liftR);
 if(carrying){
   for(const side of [-1,1]){
     drawLimb(base,side*.36,1.29,0,.40,.115,.12,.92,skin);
     drawLimb(base,side*.40,1.03,-.24,.34,.095,.10,1.17,skin);
     part(meshes.sphere,side*.29,.82,-.53,.115,.12,.12,skin);
   }
   const rock=.76+load*.20;
   part(meshes.sphere,0,1.20,-.56,rock,.40+load*.06,.53,[.48,.43,.36],.12,.06);
   part(meshes.sphere,-.22,1.43,-.51,.23,.17,.22,[.57,.51,.43],-.2);
   part(meshes.sphere,.24,1.36,-.46,.22,.16,.21,[.40,.36,.31],.24);
 }else{
   const armL=walking?-legL*.82:0,armR=walking?-legR*.82:0;
   for(const side of [-1,1]){
     const a=side<0?armL:armR;
     const elbow=drawLimb(base,side*.36,1.28,0,.39,.105,.11,a,skin);
     drawLimb(base,side*.36,elbow.y,elbow.z,.33,.085,.09,a*.62+.10,skin);
     part(meshes.sphere,side*.36,elbow.y-.30,elbow.z-.04,.105,.11,.105,skin);
   }
 }
 if(isSheltering){
   for(const side of [-1,1]){
     drawLimb(base,side*.34,1.25,0,.38,.105,.11,side*.18+.92,skin);
     drawLimb(base,side*.40,1.00,-.27,.32,.09,.09,1.55,skin);
   }
 }
}
let __walkFixLast={x:player.x,z:player.z,t:performance.now()},__walkFixPhase=0;
const __walkFixArt=drawHumanoid;
drawHumanoid=function(x,y,z,yaw,isPlayer,phase=0,isSheltering=false){
 const now=performance.now();let motion=0,gait=phase;
 if(isPlayer){
   const dt=Math.max(.001,(now-__walkFixLast.t)/1000),dist=Math.hypot(x-__walkFixLast.x,z-__walkFixLast.z);
   motion=Math.max(0,Math.min(1,(dist/dt)/3.8));
   if(dist>.0005)__walkFixPhase+=dist*(Math.PI*2/1.15);
   gait=__walkFixPhase;__walkFixLast={x,z,t:now};
 }else{
   motion=Math.min(1,Math.abs(Math.sin(phase*.65))*.8+(weather==='storm'&&!isSheltering?.2:0));
   gait=phase*5.4;
 }
 return __walkFixArt(x,y,z,yaw,isPlayer,gait,isSheltering,motion,isPlayer?player.stones:0,12+player.strength*2);
};
