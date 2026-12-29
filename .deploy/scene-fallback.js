// v2.6: independent Canvas2D scene renderer. Keeps the world visible if iOS WebGL
// silently loses its drawing surface. It reads the same world/player state as the game.
(function(){
  const scene=document.createElement('canvas');
  scene.id='sceneFallback';
  Object.assign(scene.style,{position:'fixed',inset:'0',width:'100%',height:'100%',zIndex:'2',pointerEvents:'none'});
  const shade=$('shade');
  if(shade&&shade.parentNode)shade.parentNode.insertBefore(scene,shade.nextSibling);else document.body.insertBefore(scene,document.body.firstChild);
  $('game').style.zIndex='0';
  if(shade)shade.style.zIndex='1';
  ['hud','quest','mapPanel','worldInfo','controls','hint'].forEach(id=>{const e=$(id);if(e)e.style.zIndex='5';});
  const ctx=scene.getContext('2d',{alpha:true});
  let W=0,H=0,D=1,lastFrame=0,failed=false;
  const TAU=Math.PI*2;
  function resize(){
    D=Math.min(window.devicePixelRatio||1,1.5);
    W=Math.max(1,Math.floor(innerWidth*D));H=Math.max(1,Math.floor(innerHeight*D));
    if(scene.width!==W||scene.height!==H){scene.width=W;scene.height=H;ctx.setTransform(D,0,0,D,0,0);W=innerWidth;H=innerHeight;}
  }
  function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
  function rgba(c,f=1,a=1){return 'rgba('+Math.round(clamp(c[0]*255*f,0,255))+','+Math.round(clamp(c[1]*255*f,0,255))+','+Math.round(clamp(c[2]*255*f,0,255))+','+a+')';}
  function project(x,y,z){
    const dx=x-player.x,dz=z-player.z,yaw=camYaw||0;
    const side=dx*Math.cos(yaw)-dz*Math.sin(yaw);
    const depth=-dx*Math.sin(yaw)-dz*Math.cos(yaw);
    const k=clamp(1/(1+depth*.010),.48,1.45);
    return {x:W*.5+side*17*k,y:H*.565-depth*8.5*k-y*22*k,k,depth};
  }
  function poly(points,fill,stroke='rgba(62,39,22,.28)',lw=1){
    if(points.some(p=>!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)))return;
    ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);for(let i=1;i<points.length;i++)ctx.lineTo(points[i].x,points[i].y);ctx.closePath();
    ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.stroke();}
  }
  function ellipse(x,y,rx,ry,fill,stroke=null){
    if(!Number.isFinite(x+y+rx+ry)||rx<.1||ry<.1)return;
    ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke();}
  }
  function drawCube(x,y,z,w,h,d,color){
    const hw=w/2,hd=d/2;
    const q=[
      project(x-hw,y,z-hd),project(x+hw,y,z-hd),project(x+hw,y,z+hd),project(x-hw,y,z+hd),
      project(x-hw,y+h,z-hd),project(x+hw,y+h,z-hd),project(x+hw,y+h,z+hd),project(x-hw,y+h,z+hd)
    ];
    const faces=[[0,1,5,4,.72],[1,2,6,5,.58],[2,3,7,6,.66],[3,0,4,7,.78]];
    faces.sort((a,b)=>a.reduce((s,i)=>s+q[i].y,0)-b.reduce((s,i)=>s+q[i].y,0));
    for(const f of faces)poly([q[f[0]],q[f[1]],q[f[2]],q[f[3]]],rgba(color,f[4]));
    poly([q[4],q[5],q[6],q[7]],rgba(color,1.12),'rgba(255,232,190,.24)',.7);
    const sh=project(x,.015,z);ellipse(sh.x,sh.y,w*7*sh.k,d*3.5*sh.k,'rgba(38,24,12,.13)');
  }
  function drawSphere(o){
    const x=o.model[12],y=o.model[13],z=o.model[14];
    const sx=Math.hypot(o.model[0],o.model[1],o.model[2]),sy=Math.hypot(o.model[4],o.model[5],o.model[6]),sz=Math.hypot(o.model[8],o.model[9],o.model[10]);
    const p=project(x,y,z),rx=Math.max(2,sx*8.7*p.k),ry=Math.max(2,Math.max(sy,sz)*8.2*p.k);
    const g=ctx.createRadialGradient(p.x-rx*.28,p.y-ry*.35,1,p.x,p.y,Math.max(rx,ry));
    g.addColorStop(0,rgba(o.color,1.38));g.addColorStop(1,rgba(o.color,.67));
    ellipse(p.x,p.y,rx,ry,g,'rgba(62,39,22,.22)');
  }
  function drawCylinder(o){
    const x=o.model[12],y=o.model[13],z=o.model[14];
    const sx=Math.hypot(o.model[0],o.model[1],o.model[2]),sy=Math.hypot(o.model[4],o.model[5],o.model[6]),sz=Math.hypot(o.model[8],o.model[9],o.model[10]);
    const b=project(x,y-sy*.5,z),a=project(x,y+sy*.5,z),rx=Math.max(2,Math.max(sx,sz)*7*a.k);
    ctx.fillStyle=rgba(o.color,.73);ctx.fillRect(a.x-rx,a.y,rx*2,b.y-a.y);
    ellipse(a.x,a.y,rx,Math.max(2,rx*.35),rgba(o.color,1.25));
    ellipse(b.x,b.y,rx,Math.max(2,rx*.34),rgba(o.color,.66));
  }
  function drawBackground(){
    const g=ctx.createLinearGradient(0,0,0,H);
    g.addColorStop(0,'#d6a568');g.addColorStop(.33,'#e5bd82');g.addColorStop(.68,'#c9955e');g.addColorStop(1,'#9e7148');
    ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    const horizon=H*.25;
    for(let layer=0;layer<3;layer++){
      ctx.beginPath();ctx.moveTo(0,horizon+layer*14);
      for(let x=0;x<=W+20;x+=20){const yy=horizon+layer*17+Math.sin(x*.009+layer*2.4)*13+Math.sin(x*.021+layer)*5;ctx.lineTo(x,yy);}
      ctx.lineTo(W,H*.60);ctx.lineTo(0,H*.60);ctx.closePath();
      ctx.fillStyle=['#d4a56d','#c9965f','#b98450'][layer];ctx.globalAlpha=.22;ctx.fill();ctx.globalAlpha=1;
    }
    const sunX=W*.76,sunY=H*.20,sunR=Math.min(W,H)*.075;
    const glow=ctx.createRadialGradient(sunX,sunY,2,sunX,sunY,sunR*2.1);
    glow.addColorStop(0,'rgba(255,231,169,.55)');glow.addColorStop(1,'rgba(255,231,169,0)');
    ctx.fillStyle=glow;ctx.fillRect(sunX-sunR*2,sunY-sunR*2,sunR*4,sunR*4);
    ellipse(sunX,sunY,sunR*.56,sunR*.56,'rgba(255,225,154,.8)');
  }
  function drawPerson(person,isPlayer=false){
    const x=person.x,z=person.z,y=person.y||0,yaw=person.yaw||Math.PI;
    const phase=isPlayer?(player.gaitPhase||0):(person.gaitPhase||person.phase||0);
    const moving=isPlayer?(player.gaitBlend||0):(person.walkAmount||0);
    const carried=isPlayer&&player.stones>0;
    const world=(lx,ly,lz)=>{
      const wx=x+Math.cos(yaw)*lx+Math.sin(yaw)*lz;
      const wz=z-Math.sin(yaw)*lx+Math.cos(yaw)*lz;
      return project(wx,y+ly,wz);
    };
    const foot=world(0,0,0),sc=foot.k,bodyW=14*sc,bodyH=35*sc;
    ellipse(foot.x,foot.y+2*sc,bodyW*1.1,bodyW*.42,'rgba(38,23,12,.28)');
    const gait=phase*2.4;
    const line=(a,b,color,width)=>{
      ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle=color;ctx.lineWidth=Math.max(1,width*sc);ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke();
      ellipse(b.x,b.y,Math.max(1,width*.48*sc),Math.max(1,width*.48*sc),color);
    };
    const skin=isPlayer?'#99613f':'#8d5738',cloth=isPlayer?'#28626a':'#d9c59e',trim=isPlayer?'#d6ae66':'#9a754a';
    for(const side of [-1,1]){
      const sw=Math.sin(gait+(side<0?0:Math.PI))*(carried?.13:.25)*moving;
      const hip=world(side*.11,.62,0),knee=world(side*.13,.34,sw*.55),ankle=world(side*.14,.08,sw);
      line(hip,knee,skin,4.1);line(knee,ankle,skin,3.4);
      const toe=world(side*.14,.055,sw-.13);
      line(ankle,toe,'#4b3020',3.5);
    }
    const shoulderL=world(-.26,1.25,0),shoulderR=world(.26,1.25,0);
    const hipMid=world(0,.64,0),chest=world(0,1.00,0);
    line(shoulderL,shoulderR,cloth,8);
    line(shoulderL,chest,cloth,10);line(shoulderR,chest,cloth,10);
    line(chest,hipMid,cloth,12);
    const waist=world(0,.66,0);line(hipMid,waist,trim,5);
    for(const side of [-1,1]){
      const shoulder=side<0?shoulderL:shoulderR;
      let wrist,elbow;
      if(carried){wrist=world(side*.29,.82,-.58);elbow=world(side*.34,1.04,-.30);}
      else{const sway=Math.sin(gait+(side<0?Math.PI:0))*.22*moving;wrist=world(side*.34,.73,sway);elbow=world(side*.36,1.02,sway*.58);}
      line(shoulder,elbow,skin,4.5);line(elbow,wrist,skin,3.6);
      line(wrist,world((side<0?-.05:.05)+side*.32,.70,(carried?-.66:0)),skin,2.5);
    }
    if(carried){
      const rock=world(0,1.14,-.62),rr=19*sc;
      const gr=ctx.createLinearGradient(rock.x-rr,rock.y-rr,rock.x+rr,rock.y+rr);
      gr.addColorStop(0,'#c9b69a');gr.addColorStop(.5,'#8d806f');gr.addColorStop(1,'#51483f');
      poly([{x:rock.x-rr,y:rock.y-rr*.55},{x:rock.x+rr*.64,y:rock.y-rr*.68},{x:rock.x+rr,y:rock.y+rr*.28},{x:rock.x-rr*.52,y:rock.y+rr*.6}],gr,'rgba(42,32,25,.45)',1);
      line(world(-.24,.86,-.5),world(-.30,.96,-.64),skin,3.2);
      line(world(.24,.86,-.5),world(.30,.96,-.64),skin,3.2);
    }
    const head=world(0,1.62,0),hr=9.5*sc;
    ellipse(head.x,head.y,hr,hr*1.17,skin,'rgba(44,27,16,.35)');
    ellipse(head.x,head.y-hr*.95,hr*1.10,hr*.54,trim);
    poly([{x:head.x-hr*1.4,y:head.y-hr*.65},{x:head.x+hr*1.4,y:head.y-hr*.65},{x:head.x+hr*1.12,y:head.y-hr*1.25},{x:head.x-hr*1.12,y:head.y-hr*1.25}],clothLight(),'rgba(42,25,15,.24)',.5);
  }
  function clothLight(){return '#e4cfaa';}
  function drawScene(){
    resize();ctx.clearRect(0,0,W,H);drawBackground();
    const objects=[];
    for(const o of staticObjs){
      const m=o.model,x=m[12],y=m[13],z=m[14];
      const sx=Math.hypot(m[0],m[1],m[2]),sy=Math.hypot(m[4],m[5],m[6]),sz=Math.hypot(m[8],m[9],m[10]);
      if(sx>90||sz>90||Math.abs(x)>115||Math.abs(z)>115)continue;
      const p=project(x,y,z);if(p.y<-180||p.y>H+180||p.x<-240||p.x>W+240)continue;
      objects.push({o,x,y,z,sx,sy,sz,depth:p.depth});
    }
    objects.sort((a,b)=>b.depth-a.depth);
    for(const a of objects){
      const {o,x,y,z,sx,sy,sz}=a;
      if(o.mesh==='cube')drawCube(x,y-sy/2,z,sx,sy,sz,o.color);
      else if(o.mesh==='sphere')drawSphere(o);
      else drawCylinder(o);
    }
    for(const b of buildBlocks)drawCube(b.x,b.y-.48,b.z,b.scale,.96,b.scale,[.78,.67,.53]);
    const actors=workers.map(w=>({v:w,isPlayer:false}));actors.push({v:boss,isPlayer:false},{v:player,isPlayer:true});
    actors.sort((a,b)=>project(b.v.x,0,b.v.z).depth-project(a.v.x,0,a.v.z).depth);
    for(const a of actors)drawPerson(a.v,a.isPlayer);
    // Warm atmospheric dust and a discreet horizon haze keep the scene from feeling flat.
    const haze=ctx.createLinearGradient(0,H*.25,0,H*.48);haze.addColorStop(0,'rgba(236,195,132,0)');haze.addColorStop(1,'rgba(239,203,149,.16)');
    ctx.fillStyle=haze;ctx.fillRect(0,H*.22,W,H*.28);
    if(weather==='storm'){
      ctx.fillStyle='rgba(124,91,57,.18)';ctx.fillRect(0,0,W,H);
      ctx.strokeStyle='rgba(250,222,173,.50)';ctx.lineWidth=1.3;
      const t=performance.now()*.001;for(let i=0;i<34;i++){const x=(i*83+t*95)%W,y=(i*59+t*31)%H;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-17,y+5);ctx.stroke();}
    }
    // Always refresh the small map through the same renderer tick.
    try{safeUpdateMiniMap();}catch(_){}
  }
  function tick(t){
    try{if(t-lastFrame>24){lastFrame=t;drawScene();}}
    catch(e){if(!failed){failed=true;console.error('2D scene fallback error',e);}}
    requestAnimationFrame(tick);
  }
  window.addEventListener('resize',resize,{passive:true});
  resize();requestAnimationFrame(tick);
  window.__PYRAMID_SCENE_FALLBACK__={active:true,draw:drawScene};
})();