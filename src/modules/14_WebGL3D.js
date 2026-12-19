const WebGL3D = (() => {
  const canvas = document.getElementById("canvas3D"), gl = canvas.getContext("webgl", { antialias: true, alpha: false, preserveDrawingBuffer: true });
  let orbit = { yaw: 0.58, pitch: 0.62, dist: 10.6, tx: 4.4, ty: 1.0, tz: -2.8 };
  let showWallBases = true, sphereOpacity = 0.0, showPhotoMesh = false, showWallLabels = true, showOpeningLabels = false, showRoomLabels = true, thermalMode3D = false, showFloor2DSheet = false, showAllFloors3D = false;
  let bgTheme3D = "light", parHold3D = null; // bgTheme3D: "light" (Bianco default) | "dark" (Nero)
  let pickables = [], projMat = Utils.Mat4.identity(), viewMat = Utils.Mat4.identity(), rotStartDeg = 0;
  let drag3D = null, stretchGuide3D = null, draw3DMode = false, draw3DStart = null;

  let progLit = null, progTex = null, contextListenersBound = false;
  function compile(t,s) { const sh=gl.createShader(t); gl.shaderSource(sh,s); gl.compileShader(sh); return sh; }
  function prog(vs,fs) { const p=gl.createProgram(); gl.attachShader(p,compile(gl.VERTEX_SHADER,vs)); gl.attachShader(p,compile(gl.FRAGMENT_SHADER,fs)); gl.linkProgram(p); return p; }
  // Optional WebGL 1 shading. Contact term in plan space shared by all
  // floor textures. Regenerate only for a new footprint, never on orbit.
  let studio=false, studioMask=null, maskKey='', maskUV=[0,0,1];
  function releaseMask(){
    if(studioMask && gl && !gl.isContextLost())gl.deleteTexture(studioMask);
    maskKey='';studioMask=null;
  }
  function updateMask(st,walls,x,y,maxX,maxY) {
    if(!studio || thermalMode3D || !walls.length){releaseMask();return}
    const objects=ProjectStore.isLayerOn('ARREDI')?st.furniture.filter(f=>f.L>0&&f.P>0&&f.kind!=='rug'):[];
    const key=JSON.stringify([[x,y,maxX,maxY],walls.map(w=>[w.x1,w.y1,w.x2,w.y2,w.thickness,w.referenceLine,w.innerSide]),objects.map(o=>[o.x,o.y,o.L,o.P,o.rotDeg])]);
    if(studioMask&&key===maskKey)return;
    const N=512, span=Math.max(2,maxX-x,maxY-y)+2, scale=N/span;
    x-=1;y-=1;
    const cv=document.createElement('canvas');cv.width=cv.height=N;
    const ctx=cv.getContext('2d',{alpha:false});
    if(!ctx){releaseMask();return}
    ctx.fillStyle='#fff';ctx.fillRect(0,0,N,N);
    ctx.scale(scale,scale);ctx.translate(-x,-y);
    ctx.lineCap='butt';
    for(const w of walls){
      const o=Utils.getWallOffsets(w),v=Utils.wallVec(w);
      ctx.beginPath();ctx.moveTo(w.x1+o.dMid*v.nx,w.y1+o.dMid*v.ny);
      ctx.lineTo(w.x2+o.dMid*v.nx,w.y2+o.dMid*v.ny);
      ctx.strokeStyle='#20262b';ctx.lineWidth=Math.max(.035,w.thickness-.02);
      ctx.shadowOffsetX=scale*.085;ctx.shadowOffsetY=scale*.04;
      ctx.shadowColor='rgba(0,0,0,.70)';ctx.shadowBlur=scale*.39;ctx.stroke();
      ctx.shadowBlur=scale*.085;ctx.shadowOffsetX=ctx.shadowOffsetY=0;ctx.stroke();
    }
    for(const f of objects){
      ctx.save();ctx.translate(f.x,f.y);ctx.rotate((f.rotDeg||0)*Math.PI/180);
      ctx.fillStyle='#2121219e';ctx.shadowBlur=scale*.18;
      ctx.shadowColor='rgba(0,0,0,.85)';ctx.shadowOffsetX=scale*.10;ctx.shadowOffsetY=scale*.055;
      ctx.fillRect(-f.L*.448,-f.P*.448,f.L*.896,f.P*.896);ctx.restore();
    }
    const pixels=ctx.getImageData(0,0,N,N).data, gray=new Uint8Array(N*N);
    for(let i=0;i<gray.length;i++)gray[i]=pixels[i*4];
    if(!studioMask)studioMask=gl.createTexture();
    if(!studioMask)return;
    const flip=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,studioMask);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,N,N,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,gray);
    for(const t of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,t,gl.LINEAR);
    for(const t of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,t,gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,flip);
    gl.activeTexture(gl.TEXTURE0);
    maskUV=[x,y,1/span];maskKey=key;
  }
  function setStudio(on) {
    studio=!!on;
    const b=document.getElementById('btnStudio3D');
    if(b){b.setAttribute('aria-pressed',String(studio));b.classList.toggle('active',studio)}
    if(!studio)releaseMask();
    rebuildScene();render();return studio;
  }

  function initShaders() {
    if (!gl || (gl.isContextLost && gl.isContextLost())) return;
    progLit = prog(`attribute vec3 aPos; attribute vec3 aNorm; attribute vec4 aCol; uniform mat4 uMVP; varying vec3 vNorm; varying vec4 vCol; varying vec3 vPos; void main(){ gl_Position=uMVP*vec4(aPos,1.0); vNorm=aNorm; vCol=aCol; vPos=aPos; }`,
      `precision mediump float; varying vec3 vNorm; varying vec4 vCol; varying vec3 vPos; uniform vec3 uEye; uniform float uFlat; uniform float uStudio;
       void main(){
         vec3 N=normalize(vNorm);
         if (uFlat > 0.5) {
           float shade = 0.86 + 0.14 * max(dot(N, normalize(vec3(0.35, 0.90, 0.25))), 0.0);
           gl_FragColor = vec4(vCol.rgb * shade, vCol.a);
           return;
         }
         if (uStudio>0.5) {
           // Opaque dielectrics. GGX / Smith-Schlick approximation, F0=4%.
           vec3 V=normalize(uEye-vPos);
           if(dot(N,V)<0.0)N=-N;
           vec3 L=normalize(vec3(-.48,.84,.40));
           vec3 B=normalize(vec3(.8,.37,-.70));
           vec3 H=normalize(V+L);
           float nl=max(dot(N,L),0.0), nv=max(dot(N,V),.01);
           float nh=max(dot(N,H),0.0), hv=max(dot(H,V),0.0);
           float r = mix(.66,.38,step(.76,min(vCol.r,min(vCol.g,vCol.b)))*max(N.y,0.0));
           float a=r*r, a2=a*a, den=nh*nh*(a2-1.0)+1.0, k=(r+1.0)*(r+1.0)*.125;
           float D=a2/(3.14159*den*den+.0001);
           float F=.04+.96*pow(max(1.0-hv,0.0),5.0);
           float G=nl/(nl*(1.0-k)+k)*nv/(nv*(1.0-k)+k);
           float spec=min(.28,D*G*F/(4.0*nv+.001));
           float up=smoothstep(.0,2.95,vPos.y);
           vec3 sky=mix(vec3(.29,.26,.23),vec3(.69,.78,.9),N.y*.5+.5);
           float occ=.62+.24*smoothstep(-.015,.40,vPos.y)+.14*up;
           vec3 base=pow(max(vCol.rgb,vec3(.0)),vec3(2.2));
           vec3 light=sky*(.78+up*.18)+vec3(1.,.90,.75)*nl*.68+vec3(.59,.76,1.)*max(dot(N,B),0.)*.29;
           vec3 c=base*light*(1.-F)*occ+vec3(1.,.95,.86)*spec;
           gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(.45455)),vCol.a);return;
         }

         vec3 sun1=normalize(vec3(0.50,0.88,0.42)), sun2=normalize(vec3(-0.45,0.55,-0.60));
         float d1=max(dot(N,sun1),0.0), d2=max(dot(N,sun2),0.0)*0.30;
         float ao = clamp(0.68 + vPos.y * 0.25, 0.68, 1.0);
         vec3 hemi=mix(vec3(0.48,0.45,0.42),vec3(0.96,0.98,1.0),N.y*0.5+0.5);
         vec3 H=normalize(sun1+normalize(uEye-vPos));
         float sp=pow(max(dot(N,H),0.0),36.0)*0.18;
         vec3 col=vCol.rgb*ao*(hemi*0.55 + vec3(1.0,0.97,0.92)*(d1*0.52 + d2)) + vec3(sp);
         gl_FragColor=vec4(col,vCol.a);
       }`);
    progTex = prog(`attribute vec3 aPos; attribute vec2 aUV; uniform mat4 uMVP; varying vec2 vUV; varying vec2 vFloor; void main(){ gl_Position=uMVP*vec4(aPos,1.0); vUV=aUV; vFloor=vec2(aPos.x,-aPos.z); }`,
      `precision mediump float; uniform sampler2D uTex; uniform float uAlpha; varying vec2 vUV; varying vec2 vFloor; uniform sampler2D uMask; uniform vec3 uMap;
       void main(){
         vec4 c=texture2D(uTex,vUV);
         if(uMap.z>0.0){
           vec2 pt=(vFloor-uMap.xy)*uMap.z;
           float light=texture2D(uMask,pt).r;
           float beam=1.0-smoothstep(0.0,.62,abs(pt.x*.58+pt.y*.72-.41));
           vec3 grain=mix(vec3(dot(c.rgb,vec3(.21,.72,.07))),c.rgb,1.16);
           c.rgb=(grain-.55)*1.12+.55;
           c.rgb*=mix(vec3(.84,.9,.98),vec3(1.09,1.035,.97),beam)*(.37+.63*light);
         }
         gl_FragColor=vec4(c.rgb,c.a*uAlpha); }`);
  }
  initShaders();

  let tex360 = null, texFloor2D = null, floor2DBuf = null, floor2DCount = 0, floorTexMap = {}, floorMeshes = [], sphereBuf = null, sphereCount = 0;
  let photoMeshBuf = null, photoMeshCount = 0, sceneBuf = null, sceneCount = 0, transBuf = null, transCount = 0, lineBuf = null, lineCount = 0, axisBuf = null, axisCount = 0;

  function initGL() {
    if (!gl || (gl.isContextLost && gl.isContextLost())) return;
    if (!contextListenersBound && canvas) {
      contextListenersBound = true;
      canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); }, false);
      canvas.addEventListener("webglcontextrestored", () => {
        studioMask=null;maskKey='';floorMeshes = []; floorTexMap = {}; sceneBuf = null; transBuf = null; lineBuf = null; axisBuf = null; sphereBuf = null; floor2DBuf = null; photoMeshBuf = null;
        initShaders(); initGL(); resize();
      }, false);
    }
    if (!progLit || !progTex) initShaders();
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    tex360 = gl.createTexture(); update360Texture();
    texFloor2D = gl.createTexture();
    for (const [k, m] of Object.entries(Textures.materials)) {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, m.canvas);
      floorTexMap[k] = t;
    }
    // Build permanent non-editable 3D Origin XYZ Axes (X=Red, Y=Green, Z=Blue) at (0,0,0)
    const axL = 1.15, axVerts = [
      // X axis (Red -> +x)
      0,0.025,0, 0,1,0, 0.95,0.22,0.22,1,  axL,0.025,0, 0,1,0, 0.95,0.22,0.22,1,
      // Y axis (Green -> -z in GL = +Y in plan)
      0,0.025,0, 0,1,0, 0.14,0.82,0.38,1,  0,0.025,-axL, 0,1,0, 0.14,0.82,0.38,1,
      // Z axis (Blue -> +y in GL = +Z vertical)
      0,0.025,0, 0,1,0, 0.23,0.52,0.96,1,  0,axL,0, 0,1,0, 0.23,0.52,0.96,1
    ];
    axisBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, axisBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(axVerts), gl.STATIC_DRAW); axisCount = axVerts.length / 10;
    buildSphere360(); rebuildScene();
  }
  function update360Texture() { if (!gl || !tex360) return; gl.bindTexture(gl.TEXTURE_2D, tex360); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,CV360.canvas); }
  function buildSphere360() {
    if (!gl) return; const verts=[], latN=18, lonN=32, R=15, cam=ProjectStore.state.station360;
    for(let i=0;i<latN;i++) for(let j=0;j<lonN;j++) { const th1=i/latN*Math.PI,th2=(i+1)/latN*Math.PI,ph1=j/lonN*Math.PI*2,ph2=(j+1)/lonN*Math.PI*2; const pt=(th,ph,u,v)=>[cam.x+R*Math.sin(th)*Math.cos(ph),cam.z+R*Math.cos(th),-cam.y-R*Math.sin(th)*Math.sin(ph),u,v]; const p1=pt(th1,ph1,j/lonN,i/latN),p2=pt(th2,ph1,j/lonN,(i+1)/latN),p3=pt(th2,ph2,(j+1)/lonN,(i+1)/latN),p4=pt(th1,ph2,(j+1)/lonN,i/latN); verts.push(...p1,...p2,...p3,...p1,...p3,...p4); }
    if (sphereBuf) gl.deleteBuffer(sphereBuf);
    sphereBuf=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,sphereBuf); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW); sphereCount=verts.length/5;
  }
  // NON-SELECTABLE, NON-EDITABLE 2D FLOORPLAN PAPER SHEET ON THE GROUND IN 3D (Foglio di carta 2D a terra)
  function rebuildFloor2DSheet() {
    if (!gl || !texFloor2D) return;
    if (floor2DBuf) { gl.deleteBuffer(floor2DBuf); floor2DBuf = null; }
    floor2DCount = 0;
    if (!showFloor2DSheet) return;
    const st = ProjectStore.state, ul = ProjectStore.dxfUnderlay;
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    if (ul && ul.segs && ul.segs.length) {
      for (const s of ul.segs) { minX=Math.min(minX,s[0],s[2]); maxX=Math.max(maxX,s[0],s[2]); minY=Math.min(minY,s[1],s[3]); maxY=Math.max(maxY,s[1],s[3]); }
    }
    for (const w of st.walls) { minX=Math.min(minX,w.x1,w.x2); maxX=Math.max(maxX,w.x1,w.x2); minY=Math.min(minY,w.y1,w.y2); maxY=Math.max(maxY,w.y1,w.y2); }
    for (const rm of (st.rooms || [])) for (const p of (rm.poly || [])) { minX=Math.min(minX,p.x); maxX=Math.max(maxX,p.x); minY=Math.min(minY,p.y); maxY=Math.max(maxY,p.y); }
    if (minX > 1e8) return;
    const pad = Math.max(0.9, Math.max(maxX - minX, maxY - minY) * 0.045);
    minX -= pad; maxX += pad; minY -= pad; maxY += pad;
    const spanX = Math.max(1, maxX - minX), spanY = Math.max(1, maxY - minY);

    // High-resolution offscreen architectural paper sheet (2048px longest side)
    const maxTex = 2048;
    const cW = spanX >= spanY ? maxTex : Math.max(512, Math.round(maxTex * (spanX / spanY)));
    const cH = spanY > spanX ? maxTex : Math.max(512, Math.round(maxTex * (spanY / spanX)));
    const sc = Math.min(cW / spanX, cH / spanY);
    const toPx = (wx, wy) => ({ x: (wx - minX) * sc, y: (maxY - wy) * sc });

    const c = document.createElement("canvas"); c.width = cW; c.height = cH;
    const ctx = c.getContext("2d");
    // Crisp matte architectural paper sheet background + subtle drawing frame
    ctx.fillStyle = "#fafbfc"; ctx.fillRect(0, 0, cW, cH);
    ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = Math.max(2, cW * 0.002);
    ctx.strokeRect(4, 4, cW - 8, cH - 8);

    // Light technical grid on paper
    const gStep = Math.max(1, Math.pow(2, Math.floor(Math.log2(Math.max(spanX, spanY) / 28))));
    ctx.strokeStyle = "rgba(148, 163, 184, 0.22)"; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = Math.ceil(minX / gStep) * gStep; gx <= maxX; gx += gStep) {
      const p1 = toPx(gx, minY), p2 = toPx(gx, maxY); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y);
    }
    for (let gy = Math.ceil(minY / gStep) * gStep; gy <= maxY; gy += gStep) {
      const p1 = toPx(minX, gy), p2 = toPx(maxX, gy); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y);
    }
    ctx.stroke();

    // 1. If imported from DXF, draw the EXACT original 2D CAD lines, arcs & labels on the paper sheet!
    if (ul && ul.segs && ul.segs.length) {
      ctx.strokeStyle = "#334155"; ctx.lineWidth = Math.max(1.2, sc * 0.025);
      ctx.beginPath();
      for (const s of ul.segs) {
        const a = toPx(s[0], s[1]), b = toPx(s[2], s[3]);
        ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      }
      ctx.stroke();
      if (ul.arcs && ul.arcs.length) {
        ctx.strokeStyle = "#d97706"; ctx.lineWidth = Math.max(1.2, sc * 0.028);
        for (const ar of ul.arcs) {
          const p = toPx(ar[0], ar[1]);
          ctx.beginPath(); ctx.arc(p.x, p.y, ar[2] * sc, -ar[4] * Math.PI / 180, -ar[3] * Math.PI / 180, false); ctx.stroke();
        }
      }
      if (ul.texts && ul.texts.length) {
        ctx.fillStyle = "#1e293b";
        const fSz = Math.max(11, Math.min(26, Math.round(sc * 0.30)));
        ctx.font = `700 ${fSz}px ui-monospace, monospace`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        for (const tx of ul.texts) {
          const p = toPx(tx[0], tx[1]);
          ctx.fillText(tx[2], p.x, p.y);
        }
      }
    } else {
      // 2. If a Cadastral PDF/JPG underlay is loaded, draw it on the 3D ground paper sheet first!
      const bp = (typeof Plan2D !== "undefined") ? Plan2D.bgPlan : null;
      if (bp && bp.img && bp.visible) {
        const bwPx = (bp.img.naturalWidth || bp.img.width) * bp.mPerPx * sc;
        const bhPx = (bp.img.naturalHeight || bp.img.height) * bp.mPerPx * sc;
        const pBg = toPx(bp.x, bp.y);
        ctx.save(); ctx.globalAlpha = Math.max(0.78, Utils.clamp(bp.opacity, 0.25, 1.0));
        ctx.translate(pBg.x, pBg.y); ctx.rotate(-(bp.rotDeg || 0) * Math.PI / 180);
        ctx.drawImage(bp.img, -bwPx / 2, -bhPx / 2, bwPx, bhPx);
        ctx.restore();
      }
      // Draw crisp 2D architectural plan (walls, openings, door swings, furniture, room labels) on the paper sheet!
      ctx.strokeStyle = "#0f172a"; ctx.fillStyle = "rgba(51,65,85,0.22)"; ctx.lineWidth = Math.max(1.5, sc * 0.035);
      for (const w of st.walls) {
        const m = Utils.computeWallMiter(w, st.walls);
        const p1 = toPx(m.in1.x, m.in1.y), p2 = toPx(m.in2.x, m.in2.y), e2 = toPx(m.ext2.x, m.ext2.y), e1 = toPx(m.ext1.x, m.ext1.y);
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(e2.x, e2.y); ctx.lineTo(e1.x, e1.y); ctx.closePath();
        ctx.fill(); ctx.stroke();
      }
      for (const op of st.openings) {
        const w = ProjectStore.getWallById(op.hostWallId); if (!w) continue;
        const v = Utils.wallVec(w), d0 = op.distanceFromStart, d1 = d0 + op.width;
        const p0 = toPx(w.x1 + v.ux * d0, w.y1 + v.uy * d0), p1 = toPx(w.x1 + v.ux * d1, w.y1 + v.uy * d1);
        ctx.strokeStyle = op.kind === "door" ? "#b45309" : "#0284c7"; ctx.lineWidth = Math.max(1.8, sc * 0.04);
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
        if (op.kind === "door" && !["scorrevole","basculante"].includes(op.doorType)) {
          const hStart = op.swingDir === "SX", oSign = (op.swingSense === "spingere" ? 1 : -1) * w.innerSide;
          const hx = hStart ? w.x1 + v.ux * d0 : w.x1 + v.ux * d1, hy = hStart ? w.y1 + v.uy * d0 : w.y1 + v.uy * d1;
          const sh = toPx(hx, hy), sl = toPx(hx + v.nx * oSign * op.width, hy + v.ny * oSign * op.width);
          ctx.beginPath(); ctx.moveTo(sh.x, sh.y); ctx.lineTo(sl.x, sl.y); ctx.stroke();
          const cPt = hStart ? p1 : p0, aC = Math.atan2(cPt.y - sh.y, cPt.x - sh.x), aO = Math.atan2(sl.y - sh.y, sl.x - sh.x);
          let diff = aO - aC; while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
          ctx.save(); ctx.setLineDash([6, 4]); ctx.lineWidth = Math.max(1.2, sc * 0.02);
          ctx.beginPath(); ctx.arc(sh.x, sh.y, op.width * sc, aC, aO, diff < 0); ctx.stroke(); ctx.restore();
        }
      }
      for (const f of (st.furniture || [])) {
        const p = toPx(f.x, f.y);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(-(f.rotDeg || 0) * Math.PI / 180);
        ctx.strokeStyle = "#16a34a"; ctx.fillStyle = "rgba(34,197,94,0.12)"; ctx.lineWidth = Math.max(1.2, sc * 0.022);
        ctx.fillRect(-f.L * sc / 2, -f.P * sc / 2, f.L * sc, f.P * sc);
        ctx.strokeRect(-f.L * sc / 2, -f.P * sc / 2, f.L * sc, f.P * sc);
        ctx.restore();
      }
      for (const rm of (st.rooms || [])) {
        if (!rm.poly || rm.poly.length < 3) continue;
        const m = Utils.computeRoomNetArea(rm, st.walls, st.columns);
        const p = toPx(m.cx, m.cy);
        ctx.fillStyle = "#0f172a"; ctx.font = `800 ${Math.max(14, Math.min(28, Math.round(sc * 0.24)))}px sans-serif`;
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(`${rm.code} — ${rm.use} (${m.netArea.toFixed(1)} m²)`, p.x, p.y);
      }
    }

    gl.bindTexture(gl.TEXTURE_2D, texFloor2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);

    // Flat horizontal paper quad on ground (y = 0.008m — strictly non-pickable & non-editable!)
    const y0 = 0.008;
    const verts = [
      minX, y0, -minY, 0, 1,
      maxX, y0, -minY, 1, 1,
      maxX, y0, -maxY, 1, 0,
      minX, y0, -minY, 0, 1,
      maxX, y0, -maxY, 1, 0,
      minX, y0, -maxY, 0, 0
    ];
    floor2DBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, floor2DBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    floor2DCount = 6;
  }

  function buildPhotogrammetricMesh() {
    if (!gl) return; const st=ProjectStore.state, cam=st.station360, verts=[];
    const uv=(wx,wy,wz)=>{const dx=wx-cam.x,dy=wy-cam.y,dz=wz-cam.z,d=Math.hypot(dx,dy,dz)||1;return[((Math.atan2(dy,dx)/(Math.PI*2))+1.5)%1,0.5-Math.asin(Utils.clamp(dz/d,-1,1))/Math.PI];};
    const tri=(a,b,c)=>verts.push(a[0],a[2],-a[1],...uv(...a),b[0],b[2],-b[1],...uv(...b),c[0],c[2],-c[1],...uv(...c));
    for(const w of st.walls){const v=Utils.wallVec(w),off=0.012*w.innerSide; for(let i=0;i<8;i++) for(let k=0;k<5;k++){const t0=i/8,t1=(i+1)/8,z0=k/5*w.height,z1=(k+1)/5*w.height; const p00=[w.x1+v.dx*t0+v.nx*off,w.y1+v.dy*t0+v.ny*off,z0],p10=[w.x1+v.dx*t1+v.nx*off,w.y1+v.dy*t1+v.ny*off,z0],p11=[w.x1+v.dx*t1+v.nx*off,w.y1+v.dy*t1+v.ny*off,z1],p01=[w.x1+v.dx*t0+v.nx*off,w.y1+v.dy*t0+v.ny*off,z1]; tri(p00,p10,p11);tri(p00,p11,p01);}}
    if (photoMeshBuf) gl.deleteBuffer(photoMeshBuf);
        photoMeshBuf=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,photoMeshBuf); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW); photoMeshCount=verts.length/5;
  }
  function pushQuadPrism(arr,p1,p2,p3,p4,z0,z1,rgba) {
    const toGL=(p,z)=>[p.x,z,-p.y], quad=(a,b,c,d)=>{ const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2]; let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx; const l=Math.hypot(nx,ny,nz)||1; nx/=l;ny/=l;nz/=l; for(const pt of [a,b,c,a,c,d]) arr.push(pt[0],pt[1],pt[2],nx,ny,nz,...rgba); };
    const b1=toGL(p1,z0),b2=toGL(p2,z0),b3=toGL(p3,z0),b4=toGL(p4,z0),t1=toGL(p1,z1),t2=toGL(p2,z1),t3=toGL(p3,z1),t4=toGL(p4,z1);
    quad(t1,t2,t3,t4); quad(b4,b3,b2,b1); quad(b1,b2,t2,t1); quad(b2,b3,t3,t2); quad(b3,b4,t4,t3); quad(b4,b1,t1,t4);
  }
  function pushBox(arr,cx,cy,cz,sx,sy,sz,yaw,rgba) {
    const hx=sx/2,hy=sy/2,hz=sz/2,c=Math.cos(yaw),s=Math.sin(yaw);
    const xf=(lx,ly,lz)=>[cx+lx*c-ly*s,cz+lz,-(cy+lx*s+ly*c)], nf=(nx,ny,nz)=>[nx*c-ny*s,nz,-(nx*s+ny*c)];
    for(const f of [{n:[0,0,1],p:[[-hx,-hy,hz],[hx,-hy,hz],[hx,hy,hz],[-hx,hy,hz]]},{n:[0,0,-1],p:[[-hx,hy,-hz],[hx,hy,-hz],[hx,-hy,-hz],[-hx,-hy,-hz]]},{n:[0,-1,0],p:[[-hx,-hy,-hz],[hx,-hy,-hz],[hx,-hy,hz],[-hx,-hy,hz]]},{n:[0,1,0],p:[[hx,hy,-hz],[-hx,hy,-hz],[-hx,hy,hz],[hx,hy,hz]]},{n:[1,0,0],p:[[hx,-hy,-hz],[hx,hy,-hz],[hx,hy,hz],[hx,-hy,hz]]},{n:[-1,0,0],p:[[-hx,hy,-hz],[-hx,-hy,-hz],[-hx,-hy,hz],[-hx,hy,hz]]}]){const n=nf(...f.n),v=f.p.map(pt=>xf(...pt));for(const p of [v[0],v[1],v[2],v[0],v[2],v[3]])arr.push(p[0],p[1],p[2],n[0],n[1],n[2],...rgba);}
  }
  function pushCyl(arr,cx,cy,z0,z1,rad,segs,rgba) {
    for(let i=0;i<segs;i++){const a0=i/segs*Math.PI*2,a1=(i+1)/segs*Math.PI*2,x0=cx+Math.cos(a0)*rad,y0=cy+Math.sin(a0)*rad,x1=cx+Math.cos(a1)*rad,y1=cy+Math.sin(a1)*rad,nx=Math.cos((a0+a1)/2),ny=Math.sin((a0+a1)/2),b0=[x0,z0,-y0],b1=[x1,z0,-y1],t1=[x1,z1,-y1],t0=[x0,z1,-y0]; for(const p of [b0,b1,t1,b0,t1,t0])arr.push(p[0],p[1],p[2],nx,0,-ny,...rgba); arr.push(cx,z1,-cy,0,1,0,...rgba,...t0,0,1,0,...rgba,...t1,0,1,0,...rgba);}
  }
  // Draw 3D Selection Gizmo Box around any selected object so user can touch & drag anywhere inside it!
  function pushGizmoBox(lines, cx, cy, cz, hx, hy, hz, yaw) {
    const col = [0.14, 0.85, 1.0, 1.0];
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const pt = (lx, ly, lz) => [cx + lx*c - lz*s, cy + ly, cz - (lx*s + lz*c)];
    const p = [
      pt(-hx,-hy,-hz), pt(hx,-hy,-hz), pt(hx,-hy,hz), pt(-hx,-hy,hz),
      pt(-hx, hy,-hz), pt(hx, hy,-hz), pt(hx, hy,hz), pt(-hx, hy,hz)
    ];
    const edges = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
    for (const [a,b] of edges) lines.push(...p[a],0,1,0,...col, ...p[b],0,1,0,...col);
  }

  function screenRay(sx, sy) {
    const r=canvas.getBoundingClientRect(), nx=(sx/r.width)*2-1, ny=1-(sy/r.height)*2, invVP=Utils.Mat4.invert(Utils.Mat4.multiply(projMat,viewMat));
    const unp=(x,y,z)=>{const w=invVP[3]*x+invVP[7]*y+invVP[11]*z+invVP[15];return[(invVP[0]*x+invVP[4]*y+invVP[8]*z+invVP[12])/w,(invVP[1]*x+invVP[5]*y+invVP[9]*z+invVP[13])/w,(invVP[2]*x+invVP[6]*y+invVP[10]*z+invVP[14])/w];};
    const pN=unp(nx,ny,-1), pF=unp(nx,ny,1), rd=[pF[0]-pN[0],pF[1]-pN[1],pF[2]-pN[2]], rl=Math.hypot(...rd)||1; rd[0]/=rl; rd[1]/=rl; rd[2]/=rl;
    return { pN, rd };
  }
  function hitPickables(sx, sy) {
    const { pN, rd } = screenRay(sx, sy);
    let best = null;
    for (const pk of pickables) {
      const t = Utils.rayOBB(pN,rd,pk.cx,pk.cy,pk.cz,pk.hx,pk.hy,pk.hz,pk.yaw);
      if (t !== null) { const sc = t - (3 - pk.priority) * 0.15; if (!best || sc < best.sc) best = { pk, sc }; }
    }
    return best ? best.pk : null;
  }
  function getSelectedScreenPos() {
    const sel=ProjectStore.selected, pk=sel&&pickables.find(p=>p.type===sel.type&&p.id===sel.id&&(sel.vIdx===undefined||p.vIdx===sel.vIdx)); if(!pk)return null;
    const mvp=Utils.Mat4.multiply(projMat,viewMat), x=pk.cx, y=pk.cy+pk.hy*0.7, z=pk.cz;
    const w=mvp[3]*x+mvp[7]*y+mvp[11]*z+mvp[15]; if(w<=0.05)return null;
    const r=canvas.getBoundingClientRect(); return { x:((mvp[0]*x+mvp[4]*y+mvp[8]*z+mvp[12])/w*0.5+0.5)*r.width, y:(0.5-(mvp[1]*x+mvp[5]*y+mvp[9]*z+mvp[13])/w*0.5)*r.height };
  }

  function rebuildScene() {
    if (!gl || (gl.isContextLost && gl.isContextLost())) return;
    const st=ProjectStore.state, sel=ProjectStore.selected, tris=[], transTris=[], lines=[]; pickables=[];
    const hiCol=[0.14,0.72,0.98,1], wallCol=[0.95,0.95,0.94,1];

    let minX=0,maxX=5,minY=0,maxY=4;
    if(st.walls.length){minX=1e9;maxX=-1e9;minY=1e9;maxY=-1e9;for(const w of st.walls){minX=Math.min(minX,w.x1,w.x2);maxX=Math.max(maxX,w.x1,w.x2);minY=Math.min(minY,w.y1,w.y2);maxY=Math.max(maxY,w.y1,w.y2);}}
    for (const fm of floorMeshes) if (fm.buf) gl.deleteBuffer(fm.buf);
    floorMeshes = [];
    const rms = (st.rooms && st.rooms.length) ? st.rooms.filter(r => r.poly && r.poly.length >= 3) : [];
    const slabCol = [0.82, 0.84, 0.87, 1];
    for (const rm of rms.flatMap(VillaTools.tiles)) {
      const freq=rm.floorMat==="cotto"?1/1.8:rm.floorMat==="parquet"?1/2.16:1/1.8;
      const fPoly = rm.poly, fm = Utils.polygonMetrics(fPoly), fVerts = [];
      const isExtRm = Utils.isRoomExternal(rm);
      if(rm.ceilingType&&rm.hcs>0&&rm.hcs<rm.height&&document.getElementById("cs12")?.getAttribute("aria-pressed")==="true"){
        Desktop12.ceiling(tris,fPoly,rm.hcs,rm.ceilingType==="tile");
      }
      const flatSlabTop = isExtRm ? [0.76, 0.79, 0.83, 1.0] : [0.89, 0.91, 0.93, 1.0];
      for (let i = 0; i < fPoly.length; i++) {
        const a = fPoly[i], b = fPoly[(i+1)%fPoly.length];
        fVerts.push(fm.cx, 0.004, -fm.cy, fm.cx*freq, fm.cy*freq, a.x, 0.004, -a.y, a.x*freq, a.y*freq, b.x, 0.004, -b.y, b.x*freq, b.y*freq);
        if (thermalMode3D) {
          tris.push(fm.cx, 0.002, -fm.cy, 0,1,0,...flatSlabTop, a.x, 0.002, -a.y, 0,1,0,...flatSlabTop, b.x, 0.002, -b.y, 0,1,0,...flatSlabTop);
        }
        tris.push(fm.cx,-0.08,-fm.cy,0,-1,0,...slabCol, b.x,-0.08,-b.y,0,-1,0,...slabCol, a.x,-0.08,-a.y,0,-1,0,...slabCol);
        const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, nx = dy/l, ny = -dx/l;
        const p1=[a.x,-0.08,-a.y], p2=[b.x,-0.08,-b.y], p3=[b.x,0.002,-b.y], p4=[a.x,0.002,-a.y];
        for (const pt of [p1,p2,p3,p1,p3,p4]) tris.push(pt[0],pt[1],pt[2],nx,0,-ny,...slabCol);
      }
      const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(fVerts), gl.STATIC_DRAW);
      floorMeshes.push({ buf, count: fVerts.length / 5, mat: Textures.resolveKey(rm.floorMat || "parquet") });
    }

    // Red Editable Floor Polyline & Vertex Handles in 3D!
    if (ProjectStore.isLayerOn("VANI_LOCALI")) {
      for (const rm of (st.rooms || [])) {
        if (!rm.poly || rm.poly.length < 3) continue;
        const rCol = [0.95, 0.22, 0.22, 1.0];
        for (let i = 0; i < rm.poly.length; i++) {
          const a = rm.poly[i], b = rm.poly[(i+1)%rm.poly.length];
          lines.push(a.x, 0.02, -a.y, 0,1,0,...rCol, b.x, 0.02, -b.y, 0,1,0,...rCol);
        }
      }
    }

    // Walls (in IFC Spaziale mode: high transparency into transTris + crisp wireframe so net IfcSpace volumes are crystal clear!)
    const visWalls = st.walls.filter(w=>ProjectStore.isLayerOn(w.wallType==="partition"?"MURI_INTERNI_TRAMEZZI":"MURI_ESTERNI"));
    updateMask(st,visWalls,minX,minY,maxX,maxY);
    for (const w of visWalls) {
      const isSel=(sel&&(sel.type==="wall"||sel.type==="wall_endpoint")&&sel.id===w.id)||ProjectStore.selectedWallIds.has(w.id), m=Utils.computeWallMiter(w,visWalls), v=m.v;
      const isPar = w.wallType === "parapet";
      const col=isSel?hiCol:(thermalMode3D
        ? (isPar ? [0.50,0.56,0.64,0.16] : (w.wallType==="partition" ? [0.64,0.68,0.74,0.11] : [0.46,0.52,0.60,0.16]))
        : (isPar?(w.railingType==="vetro"?[0.62,0.85,0.98,0.42]:(w.railingType==="ringhiera"?[0.24,0.28,0.34,0.85]:[0.86,0.87,0.89,1])):((w.wallType==="boundary"||!w.thicknessKnown)?[0.88,0.52,0.48,0.88]:wallCol)));
      const wallTarget = thermalMode3D ? transTris : tris;
      const ops=st.openings.filter(o=>o.hostWallId===w.id).sort((a,b)=>a.distanceFromStart-b.distanceFromStart);
      const wOff = m.off || Utils.getWallOffsets(w);
      const addSeg=(d0,d1,z0,z1)=>{ if(d1-d0<=0.01||z1-z0<=0.01)return; const i1=d0<0.005?m.in1:{x:w.x1+v.ux*d0+v.nx*wOff.dIn,y:w.y1+v.uy*d0+v.ny*wOff.dIn},i2=d1>v.len-0.005?m.in2:{x:w.x1+v.ux*d1+v.nx*wOff.dIn,y:w.y1+v.uy*d1+v.ny*wOff.dIn},e1=d0<0.005?m.ext1:{x:i1.x+m.ox,y:i1.y+m.oy},e2=d1>v.len-0.005?m.ext2:{x:i2.x+m.ox,y:i2.y+m.oy}; const first=wallTarget.length;
        pushQuadPrism(wallTarget,i1,i2,e2,e1,z0,z1,col);
        if(studio&&col===wallCol&&z1>=w.height-.001){
          for(let j=first;j<first+60;j+=10){
            wallTarget[j+4]=1;wallTarget[j+6]=.16;wallTarget[j+7]=.225;wallTarget[j+8]=.27;
          }
        } };
      if(VillaTools.demo()&&isPar&&w.railingType==="ringhiera"){
        const colBar=isSel?hiCol:[.16,.22,.28,1],p=(d,z,L,D,H)=>pushBox(wallTarget,w.x1+v.ux*d+v.nx*wOff.dMid,w.y1+v.uy*d+v.ny*wOff.dMid,z,L,D,H,v.angle,colBar)
        p(v.len/2,w.height-.025,v.len,.055,.05);p(v.len/2,.095,v.len,.035,.035)
        let n=Math.ceil(v.len/.115)
        for(let i=0;i<=n;i++)p(v.len*i/n,w.height/2,.024,.024,w.height)
      } else {
      let cur=0; for(const op of ops){addSeg(cur,op.distanceFromStart,0,w.height);if(op.zElevation>0.01)addSeg(op.distanceFromStart,op.distanceFromStart+op.width,0,op.zElevation);if(op.zElevation+op.height<w.height-0.01)addSeg(op.distanceFromStart,op.distanceFromStart+op.width,op.zElevation+op.height,w.height);cur=op.distanceFromStart+op.width;} addSeg(cur,v.len,0,w.height);
      }
      const offN = wOff.dMid;
      pickables.push({type:"wall",id:w.id,priority:3,cx:(w.x1+w.x2)/2+v.nx*offN,cy:w.height/2,cz:-((w.y1+w.y2)/2+v.ny*offN),hx:v.len/2,hy:w.height/2,hz:w.thickness/2,yaw:v.angle});
      const bCol=isSel?[0.1,0.8,1,1]:(thermalMode3D?[0.34,0.40,0.48,0.68]:[0.22,0.74,0.97,0.8]), zB=0.016, ln=(a,b,z,c)=>lines.push(a.x,z,-a.y,0,1,0,...c,b.x,z,-b.y,0,1,0,...c);
      ln(m.in1,m.in2,zB,bCol); ln(m.ext1,m.ext2,zB,bCol);
      if (thermalMode3D) {
        const wWire = isSel ? [0.1,0.8,1,1] : (w.wallType==="partition" ? [0.46,0.52,0.60,0.55] : [0.30,0.36,0.44,0.75]);
        ln(m.in1, m.in2, w.height, wWire); ln(m.ext1, m.ext2, w.height, wWire);
        ln(m.in1, m.ext1, zB, wWire); ln(m.in2, m.ext2, zB, wWire);
        ln(m.in1, m.ext1, w.height, wWire); ln(m.in2, m.ext2, w.height, wWire);
        for (const pt of [m.in1, m.in2, m.ext1, m.ext2]) lines.push(pt.x, zB, -pt.y, 0,1,0,...wWire, pt.x, w.height, -pt.y, 0,1,0,...wWire);
      } else {
        // A selected wall already has a cyan fill. Keep the cap clear.
        const showCorners = isSel || (showWallLabels && visWalls.length <= 24);
        if (showCorners) {
          for (const [eIdx, ex, ey] of [[1, w.x1, w.y1], [2, w.x2, w.y2]]) {
            const already = pickables.some(p => p.type === "wall_endpoint" && Math.hypot(p.cx - ex, -p.cz - ey) < 0.08);
            const isAct = sel && sel.type === "wall_endpoint" && sel.id === w.id && sel.endIdx === eIdx;
            if (!already || isAct) {
              pushBox(tris, ex, ey, w.height + 0.05, isAct ? 0.18 : 0.13, isAct ? 0.18 : 0.13, 0.10, 0, isAct ? [1,1,1,1] : (isSel ? [0.14,0.88,1,1] : [0.95,0.28,0.28,0.95]));
              pickables.push({ type: "wall_endpoint", id: w.id, endIdx: eIdx, priority: -2, cx: ex, cy: w.height + 0.05, cz: -ey, hx: 0.22, hy: 0.18, hz: 0.22, yaw: 0 });
            }
          }
        }
      }
    }

    // Columns
    if (ProjectStore.isLayerOn("COLONNE_PILASTRI")) {
      for (const c of (st.columns||[])) {
        const isSel=sel&&sel.type==="column"&&sel.id===c.id, col=isSel?hiCol:(thermalMode3D?[0.42,0.46,0.52,1]:[0.88,0.89,0.91,1]);
        if (c.kind==="column_round") pushCyl(tris,c.x,c.y,0,c.H,c.L/2,16,col); else pushBox(tris,c.x,c.y,c.H/2,c.L,c.P,c.H,(c.rotDeg||0)*Math.PI/180,col);
        pickables.push({type:"column",id:c.id,priority:1,cx:c.x,cy:c.H/2,cz:-c.y,hx:c.L/2,hy:c.H/2,hz:c.P/2,yaw:(c.rotDeg||0)*Math.PI/180});
      }
      for (const sr of VillaTools.visibleSteps(st)) {
        const isSel = !sr.lower && sel && sel.type === "stair" && sel.id === sr.id;
        const yaw = (sr.rotDeg || 0) * Math.PI / 180, c = Math.cos(yaw), s = Math.sin(yaw);
        const flipY = sr.climbDir === "DX" ? -1 : 1;
        const sb = (lx, ly, lz, sx, sy, sz, col) => {
          const fly = ly * flipY;
          pushBox(tris, sr.x + lx*c - fly*s, sr.y + lx*s + fly*c, lz-(sr.lower?sr.H:0), sx, sy, sz, yaw, isSel ? hiCol : col);
        };
        if (sr.kind === "elevator") {
          const flCount = (sr.autoFloors !== false) ? ProjectStore.getAllFloorsData().length : (sr.floorsCount || 1);
          const flH = (sr.H || st.roomHeight) + 0.30;
          const totH = Math.max(sr.H || st.roomHeight, flCount * flH);
          const frameCol = [0.22, 0.28, 0.36, 1], cabCol = [0.76, 0.80, 0.86, 1], doorCol = [0.58, 0.64, 0.72, 1], glassCol = [0.46, 0.76, 0.92, 0.28];
          const pSz = 0.08;
          for (const [sx, sy] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
            sb(sx * (sr.L/2 - pSz/2), sy * (sr.P/2 - pSz/2), totH/2, pSz, pSz, totH, frameCol);
          }
          sb(0, 0, 0.05, sr.L - 0.14, sr.P - 0.14, 0.10, cabCol);
          sb(0, 0, Math.min(2.20, sr.H || 2.70), sr.L - 0.14, sr.P - 0.14, 0.08, cabCol);
          sb(0, sr.P/2 - 0.06, Math.min(1.10, (sr.H || 2.70) * 0.45), sr.L - 0.18, 0.05, Math.min(2.10, (sr.H || 2.70) - 0.15), cabCol);
          for (let fli = 0; fli < flCount; fli++) {
            const zBase = fli * flH;
            sb(0, -sr.P/2 + 0.04, zBase + 1.05, Math.min(0.95, sr.L * 0.68), 0.06, 2.10, doorCol);
            sb(0, 0, zBase + flH - 0.04, sr.L, sr.P, 0.08, frameCol);
          }
          // Translucent shaft enclosure
          pushBox(tris, sr.x, sr.y, totH / 2, sr.L - 0.04, sr.P - 0.04, totH, yaw, isSel ? hiCol : glassCol);
          continue;
        }
        const H = sr.H || st.roomHeight, rw = Utils.clamp(sr.rampW || 1.05, 0.70, sr.P);
        const midL = Math.max(0, sr.midLandingL || 0), endL = Math.max(0, sr.endLandingL || 0);
        const stepCol = [0.84, 0.86, 0.89, 1], landCol = [0.76, 0.79, 0.83, 1];
        const nTot = VillaTools.stairs(sr).n;
        const rise=H/nTot,landing=(x,y,L,P,h)=>sb(x,y,h-.085,L,P,.17,landCol)
        const flight=(x,y,dx,dy,run,width,base,count)=>{
          const step=run/(count-1)
          for(let i=0;i<count;i++){
            const z=(base+i+1)*rise,px=x+i*step*dx,py=y+i*step*dy
            sb(px+dx*.012,py+dy*.012,z-rise/2,dx?.024:width,dy?.024:width,rise,stepCol)
            if(i<count-1)sb(px+dx*step/2,py+dy*step/2,z-.0275,dx?step:width,dy?step:width,.055,stepCol)
          }
        }
        let x=-sr.L/2,y=-sr.P/2
        if(sr.config==='1_rampa'){
          const run=Math.max(.2,sr.L-endL-midL)
          if(midL>.05){
            flight(x,0,1,0,run/2,sr.P,0,nTot/2);landing(x+run/2+midL/2,0,midL,sr.P,H/2)
            flight(x+run/2+midL,0,1,0,run/2,sr.P,nTot/2,nTot/2)
          }else flight(x,0,1,0,run,sr.P,0,nTot)
          if(endL>.05)landing(-x-endL/2,0,endL,sr.P,H)
        }else{
          const u=sr.config==='2_rampe_u',wide=Math.min(rw,sr.P*.49),ml=Math.max(midL,wide),len=Math.max(.2,sr.L-ml)
          flight(x,y+wide/2,1,0,len,wide,0,nTot/2)
          landing(-x-ml/2,u?0:y+wide/2,ml,u?sr.P:wide,H/2)
          if(u){
            flight(-x-ml,-y-wide/2,-1,0,Math.max(.2,len-endL),wide,nTot/2,nTot/2)
            if(endL>.05)landing(x+endL/2,-y-wide/2,endL,wide,H)
          }else{
            flight(-x-wide/2,y+wide,0,1,Math.max(.2,sr.P-wide-endL),wide,nTot/2,nTot/2)
            if(endL>.05)landing(-x-wide/2,-y-endL/2,wide,endL,H)
          }
        }
        if(!sr.lower)pickables.push({ type: "stair", id: sr.id, priority: 1, cx: sr.x, cy: H / 2, cz: -sr.y, hx: sr.L / 2, hy: H / 2, hz: sr.P / 2, yaw });
      }
    }

    // Openings (clamped safely inside stretched wall length in 3D!)
    for (const op of st.openings) {
      const lyr=op.kind==="door"?"INFISSI_PORTE":(op.kind==="aperture"?"INFISSI_APERTURE":"INFISSI_FINESTRE"); if(!ProjectStore.isLayerOn(lyr))continue;
      const w=ProjectStore.getWallById(op.hostWallId); if(!w)continue;
      const isSel=sel&&sel.type==="opening"&&sel.id===op.id, v=Utils.wallVec(w), wOffO=Utils.getWallOffsets(w), offN=wOffO.dMid;
      const effW = Math.min(op.width, Math.max(0.25, v.len - 0.04));
      const d0 = Utils.clamp(op.distanceFromStart, 0.02, Math.max(0.02, v.len - effW - 0.02)), d1 = d0 + effW;
      const cx=w.x1+v.ux*(d0+effW/2)+v.nx*offN, cy=w.y1+v.uy*(d0+effW/2)+v.ny*offN, cz=op.zElevation+op.height/2;
      if (typeof OpeningReview !== "undefined" && OpeningReview.active) {
        const stInfo = OpeningReview.styleOf(op);
        const boxH = OpeningReview.view(op)._revState === "none" ? w.height : OpeningReview.view(op).height;
        const boxZ = OpeningReview.view(op)._revState === "none" ? (w.height / 2) : (OpeningReview.view(op).zElevation + OpeningReview.view(op).height / 2);
        const boxD = Math.max(w.thickness + 0.14, 0.34);
        pushBox(transTris, cx, cy, boxZ, effW, boxD, boxH, v.angle, stInfo.glCol);
        const p0x = w.x1 + v.ux * d0, p0y = w.y1 + v.uy * d0, p1x = w.x1 + v.ux * d1, p1y = w.y1 + v.uy * d1;
        const z0 = boxZ - boxH / 2, z1 = boxZ + boxH / 2, ec = stInfo.glEdge;
        lines.push(p0x,z0,-p0y,0,1,0,...ec, p1x,z0,-p1y,0,1,0,...ec);
        lines.push(p1x,z0,-p1y,0,1,0,...ec, p1x,z1,-p1y,0,1,0,...ec);
        lines.push(p1x,z1,-p1y,0,1,0,...ec, p0x,z1,-p0y,0,1,0,...ec);
        lines.push(p0x,z1,-p0y,0,1,0,...ec, p0x,z0,-p0y,0,1,0,...ec);
      } else if (thermalMode3D) {
        // IFC Space-Boundary Planar Elements: Doors = solid warm Orange, Windows/PF = solid Sky-Blue/Cyan, Apertures = Yellow frame!
        const p0x = w.x1 + v.ux * d0, p0y = w.y1 + v.uy * d0, p1x = w.x1 + v.ux * d1, p1y = w.y1 + v.uy * d1;
        const z0 = op.zElevation, z1 = op.zElevation + op.height;
        const oEdge = op.kind === "door" ? [0.76,0.36,0.06,1] : (op.kind === "aperture" ? [0.85,0.72,0.08,1] : [0.04,0.42,0.78,1]);
        lines.push(p0x,z0,-p0y,0,1,0,...oEdge, p1x,z0,-p1y,0,1,0,...oEdge);
        lines.push(p1x,z0,-p1y,0,1,0,...oEdge, p1x,z1,-p1y,0,1,0,...oEdge);
        lines.push(p1x,z1,-p1y,0,1,0,...oEdge, p0x,z1,-p0y,0,1,0,...oEdge);
        lines.push(p0x,z1,-p0y,0,1,0,...oEdge, p0x,z0,-p0y,0,1,0,...oEdge);
        if (op.kind === "door") {
          const dFrame = isSel ? hiCol : [0.80, 0.40, 0.08, 1.0];
          const dPanel = isSel ? hiCol : op.doorType==="basculante"?[.36,.44,.49,1]: [0.95, 0.56, 0.16, 1.0];
          const ft = 0.045, hw = effW/2 - ft/2;
          pushBox(tris, cx - v.ux*hw, cy - v.uy*hw, cz, ft, 0.08, op.height, v.angle, dFrame);
          pushBox(tris, cx + v.ux*hw, cy + v.uy*hw, cz, ft, 0.08, op.height, v.angle, dFrame);
          pushBox(tris, cx, cy, z1 - ft/2, effW, 0.08, ft, v.angle, dFrame);
          if(op.doorType==="basculante") for(let k=1;k<10;k++)pushBox(tris,cx,cy,z0+op.height*k/10,effW-.09,.06,.018,v.angle,[.18,.23,.26,1]);
          pushBox(tris, cx, cy, cz - ft/2, Math.max(0.1, effW - ft*2), 0.05, Math.max(0.1, op.height - ft), v.angle, dPanel);
        } else if (op.kind !== "aperture") {
          const wFrame = isSel ? hiCol : [0.06, 0.44, 0.78, 1.0];
          const wPanel = isSel ? hiCol : [0.16, 0.72, 0.96, 0.92];
          const ft = 0.045, hw = effW/2 - ft/2;
          pushBox(tris, cx - v.ux*hw, cy - v.uy*hw, cz, ft, 0.08, op.height, v.angle, wFrame);
          pushBox(tris, cx + v.ux*hw, cy + v.uy*hw, cz, ft, 0.08, op.height, v.angle, wFrame);
          pushBox(tris, cx, cy, z1 - ft/2, effW, 0.08, ft, v.angle, wFrame);
          pushBox(tris, cx, cy, z0 + ft/2, effW, 0.08, ft, v.angle, wFrame);
          pushBox(tris, cx, cy, cz, Math.max(0.1, effW - ft*2), 0.04, Math.max(0.1, op.height - ft*2), v.angle, wPanel);
        } else {
          pushBox(transTris, cx, cy, cz, effW, 0.03, op.height, v.angle, [0.96, 0.85, 0.22, 0.28]);
        }
      } else if (op.kind !== "aperture") {
        const fCol=isSel?hiCol:[0.94,0.94,0.95,1], ft=0.045, hw=op.width/2-ft/2;
        pushBox(tris,cx-v.ux*hw,cy-v.uy*hw,cz,ft,w.thickness+0.02,op.height,v.angle,fCol);
        pushBox(tris,cx+v.ux*hw,cy+v.uy*hw,cz,ft,w.thickness+0.02,op.height,v.angle,fCol);
        pushBox(tris,cx,cy,op.zElevation+op.height-ft/2,op.width,w.thickness+0.02,ft,v.angle,fCol);
        if (op.kind==="door") {
          if (op.doorType === "scorrevole") {
            pushBox(tris, cx + v.ux*(op.width*0.22), cy + v.uy*(op.width*0.22), cz, op.width-ft*1.6, 0.045, op.height-ft, v.angle, isSel?hiCol:[0.92,0.91,0.89,1]);
          } else {
            const hStart=op.swingDir==="SX", oSign=(op.swingSense==="spingere"?1:-1)*w.innerSide;
            const hx=hStart?w.x1+v.ux*d0:w.x1+v.ux*d1, hy=hStart?w.y1+v.uy*d0:w.y1+v.uy*d1;
            const leafYaw=v.angle+(hStart?1:-1)*oSign*(38*Math.PI/180), dir=hStart?1:-1;
            pushBox(tris, hx+Math.cos(leafYaw)*dir*(op.width/2), hy+Math.sin(leafYaw)*dir*(op.width/2), cz, op.width-ft*1.8, 0.042, op.height-ft, leafYaw, isSel?hiCol:[0.92,0.91,0.89,1]);
          }
        } else {
          pushBox(tris,cx,cy,op.zElevation+0.025,op.width+0.04,w.thickness+0.05,0.05,v.angle,fCol);
          for(let k=1;k<op.leaves;k++){
            const along=op.width*(k/op.leaves-0.5);
            pushBox(tris,cx+v.ux*along,cy+v.uy*along,cz,0.08,0.05,op.height-0.08,v.angle,fCol);
          }
          pushBox(tris,cx,cy,cz,op.width-0.10,0.02,op.height-0.08,v.angle,isSel?[0.2,0.8,1,0.55]:[0.65,0.85,0.98,0.38]);
          if (op.openMode === "vasistas") {
            const inX = v.nx * w.innerSide, inY = v.ny * w.innerSide;
            pushBox(tris, cx + inX*0.10, cy + inY*0.10, op.zElevation + op.height - 0.12, op.width-0.12, 0.04, 0.04, v.angle, fCol);
          }
          if (op.hasShutterBox) {
            const inX = v.nx * w.innerSide, inY = v.ny * w.innerSide;
            const boxZ = op.zElevation + op.height + 0.13;
            if (op.shutterBoxType === "filo_muro") {
              pushBox(tris, cx + inX*(w.thickness*0.5 - 0.01), cy + inY*(w.thickness*0.5 - 0.01), boxZ, op.width + 0.08, 0.04, 0.24, v.angle, isSel?hiCol:[0.89,0.90,0.92,1]);
            } else {
              pushBox(tris, cx + inX*(w.thickness*0.5 + 0.08), cy + inY*(w.thickness*0.5 + 0.08), boxZ, op.width + 0.12, 0.18, 0.26, v.angle, isSel?hiCol:[0.93,0.92,0.90,1]);
            }
            const slH = op.height * 0.28;
            pushBox(tris, cx - inX*(w.thickness*0.5 - 0.03), cy - inY*(w.thickness*0.5 - 0.03), op.zElevation + op.height - slH/2, op.width - 0.04, 0.025, slH, v.angle, [0.58,0.60,0.62,1]);
          }
        }
      }
      if (op.kind === "door" && op.isEntrance) {
        const inX = v.nx * w.innerSide, inY = v.ny * w.innerSide;
        const wOff = Utils.getWallOffsets(w);
        const outFace = Math.abs(wOff.dOut);
        const midX = w.x1 + v.ux * (d0 + effW / 2), midY = w.y1 + v.uy * (d0 + effW / 2);
        // True 3D arrow (rectangular shaft + crisp triangular arrowhead pointing into the entrance door!)
        const tipX = midX - inX * (outFace + 0.06), tipY = midY - inY * (outFace + 0.06);
        const headL = 0.28, headHW = 0.20, shaftL = 0.28, shaftHW = 0.075, z0 = 0.008, z1 = 0.036;
        const arrCol = [0.72, 0.06, 0.06, 1];
        const baseX = tipX - inX * headL, baseY = tipY - inY * headL;
        const shCenterX = baseX - inX * (shaftL * 0.5), shCenterY = baseY - inY * (shaftL * 0.5);
        const arrowYaw = Math.atan2(inY, inX);
        pushBox(tris, shCenterX, shCenterY, (z0 + z1) * 0.5, shaftL, shaftHW * 2, z1 - z0, arrowYaw, arrCol);
        const pTip = { x: tipX, y: tipY };
        const pL = { x: baseX + v.ux * headHW, y: baseY + v.uy * headHW };
        const pR = { x: baseX - v.ux * headHW, y: baseY - v.uy * headHW };
        // Top & bottom triangle faces of arrowhead
        tris.push(pTip.x, z1, -pTip.y, 0,1,0,...arrCol, pL.x, z1, -pL.y, 0,1,0,...arrCol, pR.x, z1, -pR.y, 0,1,0,...arrCol);
        tris.push(pTip.x, z0, -pTip.y, 0,-1,0,...arrCol, pR.x, z0, -pR.y, 0,-1,0,...arrCol, pL.x, z0, -pL.y, 0,-1,0,...arrCol);
        // 3 extruded vertical side quads of triangular arrowhead
        for (const [a, b] of [[pTip, pL], [pL, pR], [pR, pTip]]) {
          const ex = b.x - a.x, ey = b.y - a.y, el = Math.hypot(ex, ey) || 1, enx = ey / el, eny = -ex / el;
          const q1 = [a.x, z0, -a.y], q2 = [b.x, z0, -b.y], q3 = [b.x, z1, -b.y], q4 = [a.x, z1, -a.y];
          for (const pt of [q1, q2, q3, q1, q3, q4]) tris.push(pt[0], pt[1], pt[2], enx, 0, -eny, ...arrCol);
        }
      }
      pickables.push({type:"opening",id:op.id,priority:1,cx,cy:cz,cz:-cy,hx:op.width/2,hy:op.height/2,hz:Math.max(0.14,w.thickness/2),yaw:v.angle});
    }

    // MEP / Impianti 3D (hidden in Thermal/IFC Volumes mode to keep thermal envelope clean!)
    for (const el of (thermalMode3D ? [] : st.electrical)) {
      const lyr=el.layer||"IMPIANTI_LUCE"; if(!ProjectStore.isLayerOn(lyr))continue;
      const isSel=sel&&sel.type==="electrical"&&sel.id===el.id, p=ProjectStore.getHostedWorld(el);
      const off=el.hostWallId?Utils.getWallMountedOffset(p.wall, el.side, /^caldaia/.test(el.kind)?.16:.06):0, ex=p.x+p.nx*off, ey=p.y+p.ny*off;
      const L=el.L||0.14, H=el.H||0.10;
      if (el.kind==="ceiling_light") {
        // Pendant rod + shade at ceiling
        pushCyl(tris,ex,ey,st.roomHeight-0.18,st.roomHeight,0.015,8,[0.25,0.28,0.32,1]);
        pushCyl(tris,ex,ey,st.roomHeight-0.24,st.roomHeight-0.17,0.18,14,isSel?hiCol:(ProjectStore.renderStyle==="render"?[1,0.97,0.82,1]:[.75,.75,.75,1]));
      } else if (el.kind==="radiator") {
        const mat = el.mat || "Alluminio";
        const rCol = el.inVoid ? [0.98,0.15,0.15,1] : (isSel ? hiCol : (mat==="Ghisa" ? [0.80,0.78,0.74,1] : (mat==="Acciaio" ? [0.64,0.69,0.74,1] : [0.94,0.95,0.97,1])));
        if (mat === "Termoarredo") {
          const nT = Math.max(5, Math.min(14, Math.round(L / 0.065)));
          for (const zc of [el.zElevation - H*0.44, el.zElevation, el.zElevation + H*0.44]) {
            pushBox(tris, ex, ey, zc, L, 0.045, 0.032, p.angle, rCol);
          }
          for (let i = 0; i < nT; i++) {
            const u = -L*0.45 + (nT > 1 ? i * (L*0.90 / (nT - 1)) : 0);
            pushCyl(tris, ex + p.ux*u, ey + p.uy*u, el.zElevation - H*0.48, el.zElevation + H*0.48, 0.015, 8, rCol);
          }
        } else {
          const n = el.elements || 8;
          const dep = mat === "Ghisa" ? 0.16 : (mat === "Acciaio" ? 0.08 : 0.10);
          for (let i = 0; i < n; i++) {
            const u = -L/2 + (i + 0.5) * (L/n);
            pushBox(tris, ex + p.ux*u, ey + p.uy*u, el.zElevation, (L/n) * (mat === "Ghisa" ? 0.80 : 0.72), dep, H, p.angle, rCol);
          }
          if (mat === "Ghisa") {
            pushBox(tris, ex, ey, el.zElevation + H*0.38, L*0.96, dep*0.7, 0.04, p.angle, rCol);
            pushBox(tris, ex, ey, el.zElevation - H*0.38, L*0.96, dep*0.7, 0.04, p.angle, rCol);
          }
        }
      } else if (el.kind==="ac_split" || el.kind==="fancoil") {
        const bodyC = el.inVoid ? [0.98,0.15,0.15,1] : (isSel ? hiCol : [0.95,0.96,0.98,1]);
        pushBox(tris, ex, ey, el.zElevation, L, 0.20, H, p.angle, bodyC);
        const dirOut = (el.side || 1) >= 0 ? (p.wall ? p.wall.innerSide : 1) : -(p.wall ? p.wall.innerSide : 1);
        const outX = p.nx * dirOut, outY = p.ny * dirOut;
        pushBox(tris, ex + outX*0.10, ey + outY*0.10, el.zElevation - H*0.25, L*0.86, 0.03, 0.04, p.angle, [0.18,0.22,0.28,1]);
        const hMode = el.hvacMode || "both";
        const drawAirArrow = (uOff, colA) => {
          const zA = el.zElevation - (el.kind === "ac_split" ? H*0.28 : -H*0.22);
          const ax0 = ex + p.ux * uOff + outX * 0.24, ay0 = ey + p.uy * uOff + outY * 0.24;
          const aYaw = Math.atan2(outY, outX);
          pushBox(tris, ax0, ay0, zA, 0.22, 0.045, 0.045, aYaw, colA);
          pushBox(tris, ax0 + outX * 0.14, ay0 + outY * 0.14, zA, 0.11, 0.11, 0.055, aYaw + Math.PI / 4, colA);
        };
        if (hMode === "cool") drawAirArrow(0, [0.06, 0.56, 0.96, 1]);
        else if (hMode === "heat") drawAirArrow(0, [0.92, 0.18, 0.18, 1]);
        else {
          drawAirArrow(-0.14, [0.06, 0.56, 0.96, 1]);
          drawAirArrow( 0.14, [0.92, 0.18, 0.18, 1]);
        }
      } else if (el.kind==="scaldabagno_el" || el.kind==="scaldaacqua_pdc") {
        const z0 = Math.max(0.05, el.zElevation - H/2);
        pushCyl(tris, ex, ey, z0, z0 + H, L/2, 14, el.inVoid?[0.98,0.15,0.15,1]:(isSel?hiCol:(el.kind==="scaldaacqua_pdc"?[0.86,0.92,0.96,1]:[0.96,0.97,0.98,1])));
      } else if (el.kind==="caldaia" || el.kind==="caldaia_int" || el.kind==="caldaia_est") {
        pushBox(tris,ex,ey,el.zElevation,L,0.30,H,p.angle,el.inVoid?[0.98,0.15,0.15,1]:(isSel?hiCol:[0.94,0.95,0.96,1]));
        const flueCol = [0.78, 0.80, 0.84, 1], topZ = el.zElevation + H/2;
        if (el.flueCeiling) {
          pushCyl(tris, ex, ey, topZ, st.roomHeight, 0.045, 10, flueCol);
        } else {
          // Curved flue exiting into wall
          pushCyl(tris, ex, ey, topZ, topZ + 0.16, 0.042, 10, flueCol);
          const dirW = (el.side || 1) >= 0 ? -1 : 1;
          const fx = ex + p.nx * dirW * 0.12 * (p.wall ? p.wall.innerSide : 1), fy = ey + p.ny * dirW * 0.12 * (p.wall ? p.wall.innerSide : 1);
          pushBox(tris, fx, fy, topZ + 0.14, 0.085, 0.24, 0.085, p.angle, flueCol);
        }
      } else if (el.kind==="panel") {
        pushBox(tris,ex,ey,el.zElevation,L,0.06,H,p.angle,el.inVoid?[0.98,0.15,0.15,1]:(isSel?hiCol:[0.86,0.88,0.91,1]));
      } else if (el.kind==="gas") {
        pushCyl(tris, ex, ey, el.zElevation-0.05, el.zElevation+0.05, 0.045, 10, isSel?hiCol:[0.98,0.82,0.08,1]);
        pushBox(tris, ex, ey, el.zElevation, 0.16, 0.06, 0.04, p.angle, isSel?hiCol:[0.98,0.82,0.08,1]);
      } else if (el.kind==="ext_polv" || el.kind==="ext_co2") {
        pushCyl(tris,ex,ey,el.zElevation-H/2,el.zElevation+H/2-0.08,0.085,12,el.inVoid?[1,0.1,0.1,1]:(isSel?hiCol:[0.86,0.12,0.12,1]));
        pushCyl(tris,ex,ey,el.zElevation+H/2-0.08,el.zElevation+H/2,0.03,8,[0.15,0.15,0.15,1]);
      } else if (el.kind==="idrante_45") {
        pushBox(tris,ex,ey,el.zElevation,L,0.18,H,p.angle,el.inVoid?[1,0.1,0.1,1]:(isSel?hiCol:[0.86,0.12,0.12,1]));
        pushBox(tris,ex+p.nx*0.095*(p.wall?p.wall.innerSide:1),ey+p.ny*0.095*(p.wall?p.wall.innerSide:1),el.zElevation,L*0.72,0.02,H*0.72,p.angle,[0.96,0.96,0.98,0.72]);
      } else if (el.kind==="naspo") {
        pushBox(tris,ex,ey,el.zElevation,L,0.16,H,p.angle,el.inVoid?[1,0.1,0.1,1]:(isSel?hiCol:[0.78,0.12,0.12,1]));
        pushCyl(tris,ex,ey,el.zElevation-0.08,el.zElevation+0.08,L*0.38,14,[0.96,0.96,0.96,1]);
      } else if (el.kind==="pulsante_em") {
        pushBox(tris,ex,ey,el.zElevation,0.13,0.05,0.13,p.angle,isSel?hiCol:[0.90,0.12,0.12,1]);
        pushBox(tris,ex,ey,el.zElevation,0.07,0.06,0.07,p.angle,[0.98,0.98,0.98,1]);
      } else if (el.kind==="sirena") {
        pushBox(tris,ex,ey,el.zElevation,0.22,0.09,0.14,p.angle,isSel?hiCol:[0.92,0.35,0.08,1]);
        pushCyl(tris,ex,ey,el.zElevation-0.05,el.zElevation+0.09,0.05,10,[0.98,0.75,0.10,1]);
      } else if (el.kind==="ril_gas") {
        pushBox(tris,ex,ey,el.zElevation,0.14,0.06,0.12,p.angle,isSel?hiCol:[0.98,0.82,0.10,1]);
      } else if (el.kind==="luce_em" || el.kind==="cassetta_ps") {
        pushBox(tris,ex,ey,el.zElevation,L,0.10,H,p.angle,el.inVoid?[1,0.1,0.1,1]:(isSel?hiCol:[0.12,0.68,0.32,1]));
      } else if (el.kind==="wall_sconce" || el.kind==="wall_sconce_ext") {
        const isExtL = el.kind === "wall_sconce_ext";
        pushBox(tris, ex, ey, el.zElevation, 0.10, 0.05, 0.18, p.angle, isSel ? hiCol : (isExtL ? [0.18,0.22,0.28,1] : [0.85,0.86,0.88,1]));
        const outDir = (el.side || 1) < 0 ? -1 : 1;
        const gx = ex + p.nx * outDir * 0.05 * (p.wall ? p.wall.innerSide : 1), gy = ey + p.ny * outDir * 0.05 * (p.wall ? p.wall.innerSide : 1);
        pushBox(tris, gx, gy, el.zElevation, 0.11, 0.08, 0.16, p.angle, isSel ? hiCol : (ProjectStore.renderStyle==="render"?[1.0,0.96,0.72,0.95]:[.8,.8,.8,1]));
      } else if (el.kind==="ril_fumo") {
        pushCyl(tris,ex,ey,st.roomHeight-0.05,st.roomHeight,0.075,12,isSel?hiCol:[0.96,0.96,0.96,1]);
        pushCyl(tris,ex,ey,st.roomHeight-0.065,st.roomHeight-0.05,0.025,8,[0.90,0.15,0.15,1]);
      } else if (el.kind==="sprinkler") {
        pushCyl(tris,ex,ey,st.roomHeight-0.06,st.roomHeight,0.025,8,isSel?hiCol:[0.78,0.82,0.86,1]);
        pushCyl(tris,ex,ey,st.roomHeight-0.09,st.roomHeight-0.07,0.055,10,[0.15,0.58,0.90,1]);
      } else {
        pushBox(tris,ex,ey,el.zElevation,0.14,0.04,0.10,p.angle,el.inVoid?[0.98,0.15,0.15,1]:(isSel?hiCol:[0.95,0.96,0.98,1]));
      }
      pickables.push({type:"electrical",id:el.id,priority:0,cx:ex,cy:el.zElevation,cz:-ey,hx:Math.max(0.14,L/2),hy:Math.max(0.12,H/2),hz:0.16,yaw:p.angle});
    }

    // Photorealistic High-Detail Multi-Part Furniture & Sanitary Fixtures (hidden in Thermal/IFC Volumes mode!)
    if (!thermalMode3D && ProjectStore.isLayerOn("ARREDI")) {
      for (const f of st.furniture) {
        const isSel=sel&&sel.type==="furniture"&&sel.id===f.id, yaw=f.rotDeg*Math.PI/180, c=Math.cos(yaw), s=Math.sin(yaw);
        const preserveMatOnSel = (f.kind === "kitchen" || f.kind === "wardrobe");
        const lb=(lx,ly,lz,sx,sy,sz,col)=>pushBox(tris,f.x+lx*c-ly*s,f.y+lx*s+ly*c,lz,sx,sy,sz,yaw,(isSel && !preserveMatOnSel)?hiCol:col);
        const lc=(lx,ly,z0,z1,rad,segs,col)=>pushCyl(tris,f.x+lx*c-ly*s,f.y+lx*s+ly*c,z0,z1,rad,segs,(isSel && !preserveMatOnSel)?hiCol:col);
        const wood=[0.66,0.48,0.31,1], woodD=[0.46,0.32,0.20,1], dark=[0.18,0.21,0.26,1], chrome=[0.78,0.82,0.86,1];
        const fab=[0.88,0.89,0.91,1], fab2=[0.94,0.95,0.96,1], cer=[0.97,0.98,0.99,1], cerIn=[0.86,0.89,0.92,1];

        if (f.kind==="rug") {
          lb(0,0,0.008,f.L,f.P,0.014,[0.93,0.91,0.87,1]);
        } else if (f.kind==="sofa") {
          const mP=(f.variant==="isola"||f.variant==="pouf")?f.P*0.58:f.P, yOff=(f.P-mP)/2;
          // 4 wooden feet + base frame
          for (const sx of [-1,1]) for (const sy of [-1,1]) lb(sx*(f.L/2-0.08), yOff+sy*(mP/2-0.08), 0.04, 0.06, 0.06, 0.08, woodD);
          lb(0, yOff, 0.16, f.L*0.96, mP*0.96, 0.16, fab);
          // Individual seat cushions
          const nS = f.variant==="1p"?1:(f.variant==="2p"?2:3), cw = (f.L*0.78)/nS;
          for (let i=0;i<nS;i++) lb(-f.L*0.39 + (i+0.5)*cw, yOff-mP*0.04, 0.30, cw-0.03, mP*0.74, 0.14, fab2);
          // Backrest & armrests
          lb(0, yOff+mP*0.38, f.H*0.58, f.L*0.96, mP*0.22, f.H*0.64, fab);
          lb(-f.L*0.44, yOff, f.H*0.44, f.L*0.12, mP, f.H*0.46, fab);
          lb( f.L*0.44, yOff, f.H*0.44, f.L*0.12, mP, f.H*0.46, fab);
          // Decorative throw pillows
          lb(-f.L*0.30, yOff+mP*0.22, 0.50, 0.30, 0.12, 0.28, [0.52,0.68,0.75,1]);
          lb( f.L*0.30, yOff+mP*0.22, 0.50, 0.30, 0.12, 0.28, [0.38,0.52,0.68,1]);
          if (f.variant==="isola") lb((f.mirrorX ? -1 : 1) * f.L*0.30, -f.P*0.18, 0.22, f.L*0.36, f.P*0.60, 0.28, fab2);
          if (f.variant==="pouf")  lb(0, -f.P*0.34, 0.20, f.L*0.40, f.P*0.30, 0.32, fab2);
        } else if (f.kind==="bed") {
          // Bed frame + 4 legs + headboard + mattress + duvet + 2 pillows
          for (const sx of [-1,1]) for (const sy of [-1,1]) lb(sx*(f.L/2-0.05), sy*(f.P/2-0.05), 0.07, 0.07, 0.07, 0.14, woodD);
          lb(0, 0, 0.20, f.L, f.P, 0.14, wood);
          lb(0, +f.P*0.47, 0.58, f.L+0.06, 0.08, 0.96, woodD);
          lb(0, -0.02, 0.36, f.L*0.94, f.P*0.92, 0.20, [0.96,0.96,0.95,1]);
          // Folded duvet / blanket on lower 65% of bed
          lb(0, -f.P*0.16, 0.41, f.L*0.96, f.P*0.62, 0.14, [0.80,0.85,0.90,1]);
          if (f.variant==="single" || f.variant==="bunk") {
            lb(0, +f.P*0.31, 0.50, f.L*0.68, 0.38, 0.13, [0.99,0.99,0.99,1]);
            if (f.variant==="bunk") {
              lb(0, 0, 1.32, f.L, f.P, 0.22, [0.95,0.95,0.94,1]);
              for (const sx of [-1,1]) for (const sy of [-1,1]) lb(sx*(f.L/2-0.04), sy*(f.P/2-0.04), 0.85, 0.06, 0.06, 1.70, woodD);
            }
          } else {
            lb(-f.L*0.23, +f.P*0.31, 0.50, f.L*0.38, 0.38, 0.13, [0.99,0.99,0.99,1]);
            lb( f.L*0.23, +f.P*0.31, 0.50, f.L*0.38, 0.38, 0.13, [0.99,0.99,0.99,1]);
          }
        } else if (f.kind==="wardrobe") {
          // Carcass + base plinth + 60cm doors + vertical metallic handles
          lb(0, 0, 0.04, f.L, f.P*0.96, 0.08, woodD);
          lb(0, 0, f.H/2+0.02, f.L, f.P*0.94, f.H-0.04, [0.93,0.94,0.95,1]);
          const mods = Math.max(1, Math.round(f.L / 0.60)), mw = f.L / mods;
          for (let i = 0; i < mods; i++) {
            const mx = -f.L/2 + (i + 0.5) * mw;
            lb(mx, -f.P/2 + 0.015, f.H/2+0.02, mw - 0.018, 0.025, f.H - 0.08, [0.97,0.97,0.98,1]);
            const hx = mx + ((i % 2 === 0) ? mw*0.38 : -mw*0.38);
            lb(hx, -f.P/2 - 0.01, 1.05, 0.018, 0.028, 0.28, chrome);
          }
        } else if (f.kind==="table") {
          const isRound = f.variant==="round_110"||f.variant==="coffee_80";
          const isOval = f.variant==="oval_180";
          if (isRound) {
            lc(0, 0, f.H-0.045, f.H, f.L/2, 22, [0.56,0.66,0.61,1]);
            lc(0, 0, 0.03, f.H-0.045, f.L*0.07, 12, dark);
            lc(0, 0, 0, 0.03, f.L*0.28, 16, dark);
          } else if (isOval) {
            // Smooth oval tabletop (central slab + 2 rounded end caps) + 2 pedestal legs
            const capR = f.P / 2, midL = Math.max(0.10, f.L - f.P);
            lb(0, 0, f.H-0.025, midL, f.P, 0.05, wood);
            lc(-midL/2, 0, f.H-0.05, f.H, capR, 18, wood);
            lc( midL/2, 0, f.H-0.05, f.H, capR, 18, wood);
            lc(-midL*0.42, 0, 0, f.H-0.05, 0.07, 10, dark);
            lc( midL*0.42, 0, 0, f.H-0.05, 0.07, 10, dark);
          } else {
            lb(0, 0, f.H-0.025, f.L, f.P, 0.05, wood);
            lb(0, 0, f.H-0.075, f.L-0.12, f.P-0.12, 0.05, woodD);
            for (const sx of [-1,1]) for (const sy of [-1,1]) lb(sx*(f.L/2-0.06), sy*(f.P/2-0.06), (f.H-0.05)/2, 0.055, 0.055, f.H-0.05, dark);
          }
          const nCh = f.hasChairs ? Utils.clamp(f.chairCount !== undefined ? f.chairCount : (isRound ? 3 : 4), 0, 4) : 0;
          const setting3D = [];
          if (nCh > 0) {
            if (isRound) {
              const radC = f.L / 2 + 0.26, radS = Math.max(f.L * 0.22, f.L / 2 - 0.19);
              for (let ci = 0; ci < nCh; ci++) {
                const a = (ci * Math.PI * 2) / nCh;
                const cx = Math.cos(a) * radC, cy = Math.sin(a) * radC;
                const wcx = f.x + cx*c - cy*s, wcy = f.y + cx*s + cy*c, chYaw = yaw + a - Math.PI/2;
                pushBox(tris, wcx, wcy, 0.44, 0.42, 0.42, 0.045, chYaw, isSel?hiCol:fab2);
                const cc = Math.cos(chYaw), ss = Math.sin(chYaw);
                for (const sx of [-0.16, 0.16]) for (const sy of [-0.16, 0.16]) pushBox(tris, wcx+sx*cc-sy*ss, wcy+sx*ss+sy*cc, 0.21, 0.032, 0.032, 0.42, chYaw, isSel?hiCol:dark);
                pushBox(tris, wcx - 0.19*ss, wcy + 0.19*cc, 0.68, 0.40, 0.035, 0.44, chYaw, isSel?hiCol:wood);
                setting3D.push({ wx: f.x + (Math.cos(a)*radS)*c - (Math.sin(a)*radS)*s, wy: f.y + (Math.cos(a)*radS)*s + (Math.sin(a)*radS)*c, ang: chYaw });
              }
            } else if (f.variant === "sq_90") {
              const sqPos = [[0, f.P/2+0.26, 0], [0, -f.P/2-0.26, Math.PI], [f.L/2+0.26, 0, -Math.PI/2], [-f.L/2-0.26, 0, Math.PI/2]].slice(0, nCh);
              const sqSet = [[0, f.P*0.26, 0], [0, -f.P*0.26, Math.PI], [f.L*0.26, 0, -Math.PI/2], [-f.L*0.26, 0, Math.PI/2]].slice(0, nCh);
              sqPos.forEach(([cx, cy, da], idx) => {
                const wcx = f.x + cx*c - cy*s, wcy = f.y + cx*s + cy*c, chYaw = yaw + da;
                pushBox(tris, wcx, wcy, 0.44, 0.42, 0.42, 0.045, chYaw, isSel?hiCol:fab2);
                const cc = Math.cos(chYaw), ss = Math.sin(chYaw);
                for (const sx of [-0.16, 0.16]) for (const sy of [-0.16, 0.16]) pushBox(tris, wcx+sx*cc-sy*ss, wcy+sx*ss+sy*cc, 0.21, 0.032, 0.032, 0.42, chYaw, isSel?hiCol:dark);
                pushBox(tris, wcx - 0.19*ss, wcy + 0.19*cc, 0.68, 0.40, 0.035, 0.44, chYaw, isSel?hiCol:wood);
                const [sx, sy] = sqSet[idx];
                setting3D.push({ wx: f.x + sx*c - sy*s, wy: f.y + sx*s + sy*c, ang: chYaw });
              });
            } else {
              const cPos = [[-f.L*0.24, f.P/2+0.26, 0], [f.L*0.24, f.P/2+0.26, 0], [-f.L*0.24, -f.P/2-0.26, 1], [f.L*0.24, -f.P/2-0.26, 1]].slice(0, nCh);
              for (const [cx, cy, dir] of cPos) {
                lb(cx, cy, 0.44, 0.42, 0.42, 0.045, fab2);
                for (const sx of [-0.17, 0.17]) for (const sy of [-0.17, 0.17]) lb(cx+sx, cy+sy, 0.21, 0.032, 0.032, 0.42, dark);
                if (dir === 0) lb(cx, cy+0.19, 0.68, 0.40, 0.035, 0.44, wood);
                else lb(cx, cy-0.19, 0.68, 0.40, 0.035, 0.44, wood);
                const sy = dir === 0 ? f.P*0.28 : -f.P*0.28;
                setting3D.push({ wx: f.x + cx*c - sy*s, wy: f.y + cx*s + sy*c, ang: yaw + (dir === 0 ? 0 : Math.PI) });
              }
            }
          }
          // 3D TABLEWARE ACCESSORIES (plates, cutlery, glasses at every seat + centerpiece bottle!)
          if (f.tableware) {
            // Centerpiece bottle
            lc(0, 0, f.H, f.H + 0.19, 0.044, 12, [0.09, 0.36, 0.17, 0.96]);
            lc(0, 0, f.H + 0.19, f.H + 0.28, 0.017, 10, [0.10, 0.40, 0.19, 0.96]);
            lc(0, 0, f.H + 0.28, f.H + 0.30, 0.016, 8, [0.76, 0.56, 0.32, 1]);
            for (const stg of setting3D) {
              const cc = Math.cos(stg.ang), ss = Math.sin(stg.ang);
              const spt = (lx, ly) => [stg.wx + lx*cc - ly*ss, stg.wy + lx*ss + ly*cc];
              pushCyl(tris, stg.wx, stg.wy, f.H, f.H + 0.014, 0.115, 14, cer);
              pushCyl(tris, stg.wx, stg.wy, f.H + 0.013, f.H + 0.017, 0.075, 12, cerIn);
              const [fx, fy] = spt(-0.145, 0), [kx, ky] = spt(0.145, 0), [gx, gy] = spt(0.11, -0.12);
              pushBox(tris, fx, fy, f.H + 0.008, 0.014, 0.16, 0.008, stg.ang, chrome);
              pushBox(tris, kx, ky, f.H + 0.008, 0.016, 0.17, 0.008, stg.ang, chrome);
              pushCyl(tris, gx, gy, f.H, f.H + 0.095, 0.032, 10, [0.72, 0.90, 0.99, 0.58]);
            }
          }
        } else if (f.kind==="chair_sq") {
          for (const sx of [-1,1]) for (const sy of [-1,1]) lb(sx*(f.L/2-0.04), sy*(f.P/2-0.04), 0.22, 0.035, 0.035, 0.44, dark);
          lb(0, 0, 0.45, f.L*0.92, f.P*0.92, 0.05, wood);
          lb(0, +f.P*0.42, 0.68, f.L*0.90, 0.04, 0.40, wood);
        } else if (f.kind==="desk") {
          for (const sx of [-1, 1]) for (const sy of [-1, 1]) lb(sx*(f.L/2 - 0.05), sy*(f.P/2 - 0.05), (f.H - 0.03)/2, 0.04, 0.04, f.H - 0.03, dark);
          lb(0, 0, f.H - 0.02, f.L, f.P, 0.04, wood);
          lb(f.L*0.33, 0, (f.H - 0.04)/2, f.L*0.30, f.P*0.88, f.H - 0.08, woodD);
          if (f.hasChair !== false) {
            const cyC = -f.P*0.56;
            lc(0, cyC, 0.0, 0.04, 0.24, 10, dark);
            lc(0, cyC, 0.04, 0.44, 0.03, 8, chrome);
            lb(0, cyC, 0.46, 0.44, 0.42, 0.055, [0.18, 0.22, 0.28, 1]);
            lb(0, cyC - 0.19, 0.72, 0.42, 0.05, 0.46, [0.15, 0.19, 0.25, 1]);
          }
          if (f.hasNotebook !== false) {
            const nx = -f.L*0.08, ny = 0.02;
            lb(nx, ny, f.H + 0.01, 0.34, 0.23, 0.016, [0.78, 0.82, 0.88, 1]);
            lb(nx, ny + 0.11, f.H + 0.12, 0.34, 0.014, 0.22, [0.10, 0.14, 0.22, 1]);
            lb(nx, ny + 0.102, f.H + 0.12, 0.31, 0.008, 0.19, [0.22, 0.56, 0.86, 1]);
          }
        } else if (f.kind==="tv_unit") {
          lb(0, 0, f.H*0.22, f.L, f.P, f.H*0.36, wood);
          lb(0, -f.P*0.48, f.H*0.22, f.L*0.92, 0.02, f.H*0.28, woodD);
          lb(0, 0, f.H*0.44, f.L*0.28, f.P*0.35, 0.04, dark);
          lb(0, 0, f.H*0.74, f.L*0.82, 0.045, f.H*0.52, [0.06,0.08,0.12,1]);
        } else if (f.kind==="wc") {
          const wt = f.wcType || "cassetta", baseZ = wt === "sospeso" ? 0.14 : 0.0;
          // Ceramic pedestal + contoured bowl + seat ring + lid + optional cistern
          lc(0, -f.P*0.12, baseZ, 0.36, f.L*0.36, 14, cer);
          lc(0, -f.P*0.12, 0.36, 0.41, f.L*0.44, 16, cer);
          lc(0, -f.P*0.12, 0.405, 0.425, f.L*0.33, 14, cerIn);
          lb(0, +f.P*0.14, baseZ + (0.40-baseZ)/2, f.L*0.82, f.P*0.46, 0.40-baseZ, cer);
          if (wt === "cassetta") {
            lb(0, +f.P*0.35, 0.56, f.L*0.92, f.P*0.24, 0.44, cer);
            lc(0, +f.P*0.35, 0.78, 0.80, 0.035, 10, chrome);
          }
        } else if (f.kind==="bidet") {
          const baseZ = f.bidetType === "sospeso" ? 0.14 : 0.0;
          lc(0, -f.P*0.10, baseZ, 0.37, f.L*0.38, 14, cer);
          lb(0, +f.P*0.14, baseZ + (0.40-baseZ)/2, f.L*0.82, f.P*0.46, 0.40-baseZ, cer);
          lc(0, -f.P*0.10, 0.365, 0.39, f.L*0.28, 12, cerIn);
          // Chrome mixer faucet
          lc(0, +f.P*0.30, 0.39, 0.49, 0.022, 8, chrome);
          lb(0, +f.P*0.22, 0.47, 0.03, 0.10, 0.025, chrome);
        } else if (f.kind==="sink") {
          if (f.sinkShape === "round") {
            lc(0, 0, f.H-0.16, f.H, f.L/2, 18, cer);
            lc(0, -0.02, f.H-0.02, f.H+0.005, f.L*0.36, 14, cerIn);
          } else {
            lb(0, 0, f.H-0.08, f.L, f.P, 0.16, cer);
            lb(0, -0.03, f.H-0.005, f.L*0.78, f.P*0.64, 0.02, cerIn);
          }
          // Chrome faucet + wall mirror above sink
          lc(0, +f.P*0.34, f.H, f.H+0.14, 0.02, 8, chrome);
          lb(0, +f.P*0.24, f.H+0.12, 0.028, 0.12, 0.024, chrome);
          lb(0, +f.P*0.46, f.H+0.68, f.L*0.92, 0.025, 0.78, [0.74,0.88,0.96,0.85]);
          if (f.sinkPedestal === "colonna") lc(0, +f.P*0.10, 0, f.H-0.15, 0.095, 12, cer);
          else if (f.sinkPedestal === "semicolonna") lc(0, +f.P*0.10, f.H-0.44, f.H-0.15, 0.095, 12, cer);
        }else if(f.kind==="bath"){
          lb(0,0,.06,f.L,f.P,.12,cer);
          for(const d of [-1,1]){lb(d*(f.L-.07)/2,0,f.H/2,.07,f.P,f.H,cer);lb(0,d*(f.P-.07)/2,f.H/2,f.L,.07,f.H,cer)}
          lc(f.L*.35,0,.12,.13,.04,10,chrome);
        } else if (f.kind==="shower") {
          const glass = [0.68,0.88,0.99,0.34];
          const sides = Utils.getShowerWallSides(f, st.walls);
          lb(0, 0, 0.04, f.L, f.P, 0.08, [0.95,0.96,0.97,1]);
          lc(0, 0, 0.075, 0.085, 0.045, 10, chrome);
          // Anchor shower column & showerhead STRICTLY on a touching wall (NEVER on glass!)
          if (sides.right) {
            lc(+f.L*0.42, 0, 0.85, 2.02, 0.018, 8, chrome);
            lc(+f.L*0.24, 0, 1.98, 2.02, 0.11, 12, chrome);
          } else if (sides.left) {
            lc(-f.L*0.42, 0, 0.85, 2.02, 0.018, 8, chrome);
            lc(-f.L*0.24, 0, 1.98, 2.02, 0.11, 12, chrome);
          } else if (sides.bottom) {
            lc(0, +f.P*0.42, 0.85, 2.02, 0.018, 8, chrome);
            lc(0, +f.P*0.24, 1.98, 2.02, 0.11, 12, chrome);
          } else if (sides.top) {
            lc(0, -f.P*0.42, 0.85, 2.02, 0.018, 8, chrome);
            lc(0, -f.P*0.24, 1.98, 2.02, 0.11, 12, chrome);
          } else {
            lc(0, -f.P*0.42, 0.85, 2.02, 0.018, 8, chrome);
            lc(0, -f.P*0.24, 1.98, 2.02, 0.11, 12, chrome);
          }
          if (f.hasCabin) {
            const gH = Math.max(1.85, f.H - 0.08);
            if (!sides.top)    { lb(0, -f.P/2 + 0.015, 0.08 + gH/2, f.L, 0.022, gH, glass); lb(0, -f.P/2 + 0.015, 0.08 + gH, f.L, 0.032, 0.03, chrome); }
            if (!sides.bottom) { lb(0,  f.P/2 - 0.015, 0.08 + gH/2, f.L, 0.022, gH, glass); lb(0,  f.P/2 - 0.015, 0.08 + gH, f.L, 0.032, 0.03, chrome); }
            if (!sides.left)   { lb(-f.L/2 + 0.015, 0, 0.08 + gH/2, 0.022, f.P, gH, glass); lb(-f.L/2 + 0.015, 0, 0.08 + gH, 0.032, f.P, 0.03, chrome); }
            if (!sides.right)  { lb( f.L/2 - 0.015, 0, 0.08 + gH/2, 0.022, f.P, gH, glass); lb( f.L/2 - 0.015, 0, 0.08 + gH, 0.032, f.P, 0.03, chrome); }
          }
        } else if (f.kind==="plant") {
          lc(0, 0, 0, f.H*0.28, f.L*0.30, 14, [0.66,0.38,0.24,1]);
          lc(0, 0, f.H*0.26, f.H*0.62, 0.035, 8, woodD);
          lc(0, 0, f.H*0.52, f.H*0.86, f.L*0.44, 12, [0.16,0.52,0.28,1]);
          lc(0, 0, f.H*0.76, f.H*1.00, f.L*0.30, 10, [0.22,0.62,0.34,1]);
        } else if (f.kind==="kitchen") {
          lb(0, 0, 0.05, f.L, f.P*0.92, 0.10, dark);
          const mods = ProjectStore.getKitchenModules(f);
          const actK = typeof f.activeModIdx === "number" ? f.activeModIdx : -1;
          mods.forEach((mod, mi) => {
            const mx = mod.xCenter, mL = mod.width;
            const isTall = mod.type === "fridge" || mod.type === "oven";
            const isActM = isSel && mi === actK;
            if (isTall) {
              const colH = 2.10;
              const bodyCol = isActM ? [0.72, 0.89, 0.98, 1] : (mod.type === "fridge" ? [0.82, 0.86, 0.90, 1] : [0.93, 0.92, 0.90, 1]);
              lb(mx, 0, 0.10 + (colH - 0.10)/2, Math.max(0.06, mL - 0.012), f.P*0.96, colH - 0.10, bodyCol);
              if (mod.type === "fridge") {
                // Split fridge/freezer doors + vertical chrome handles
                lb(mx, -f.P*0.49, 0.85, mL * 0.92, 0.016, 0.012, dark);
                lb(mx + mL*0.36, -f.P*0.50, 1.38, 0.022, 0.03, 0.48, chrome);
                lb(mx + mL*0.36, -f.P*0.50, 0.52, 0.022, 0.03, 0.34, chrome);
              } else {
                // Tall oven column: recessed dark glass oven window + control panel at eye height
                lb(mx, -f.P*0.495, 1.18, mL * 0.84, 0.02, 0.56, [0.10, 0.12, 0.16, 1]);
                lb(mx, -f.P*0.505, 1.40, mL * 0.72, 0.02, 0.024, chrome);
                lb(mx, -f.P*0.495, 1.66, mL * 0.84, 0.02, 0.32, [0.14, 0.16, 0.20, 1]);
              }
            } else {
              lb(mx, 0, f.H - 0.025, mL + 0.008, f.P + 0.02, 0.05, isActM ? [0.55,0.84,0.98,1] : [0.85,0.84,0.82,1]);
              lb(mx, 0, 0.10 + (f.H - 0.15)/2, Math.max(0.06, mL - 0.012), f.P*0.94, f.H - 0.15, isActM ? [0.76,0.91,0.98,1] : (mod.type === "dishwasher" ? [0.88,0.90,0.92,1] : [0.95,0.95,0.94,1]));
              if (Array.isArray(f.wallCabinets) && f.wallCabinets[mi]) {
                const cabY = f.P * 0.5 - 0.175;
                lb(mx, cabY, 1.83, Math.max(0.06, mL - 0.012), 0.35, 0.70, isActM ? [0.74,0.90,0.98,1] : [0.95,0.94,0.92,1]);
                lb(mx, cabY - 0.18, 1.54, mL * 0.42, 0.018, 0.018, chrome);
              }
              lb(mx, -f.P*0.48, f.H - 0.16, mL * 0.45, 0.02, 0.022, chrome);
              if (mod.type === "sink") {
                lb(mx, 0, f.H + 0.005, mL * 0.72, f.P * 0.68, 0.02, chrome);
              } else if (mod.type === "hob") {
                lb(mx, 0, f.H + 0.006, mL * 0.76, f.P * 0.72, 0.02, [0.10,0.12,0.15,1]);
              } else if (mod.type === "dishwasher") {
                lb(mx, -f.P*0.49, f.H - 0.10, mL * 0.86, 0.018, 0.06, [0.22,0.26,0.32,1]);
              }
            }
          });
        } else {
          lb(0, 0, f.H/2, f.L, f.P, f.H, [0.92,0.92,0.91,1]);
        }
        pickables.push({type:"furniture",id:f.id,priority:f.kind==="rug"?2:1,cx:f.x,cy:f.H/2,cz:-f.y,hx:f.L/2,hy:Math.max(0.08,f.H/2),hz:f.P/2,yaw});
      }
    }

    // 3D Wall Creation Start Marker & Translucent 3D Ghost Wall Preview (Chiudi Vano / +Muro 3D)!
    if (draw3DStart) {
      pushBox(tris, draw3DStart.x, draw3DStart.y, 1.35, 0.16, 0.16, 2.70, 0, [0.14, 0.90, 0.55, 0.72]);
    }
    if (ProjectStore.wallPreview) {
      const wp = ProjectStore.wallPreview;
      const pm = Utils.computeWallMiter(wp, [...visWalls, { ...wp, id: "__preview__" }]);
      const pv = pm.v;
      pushQuadPrism(tris, pm.in1, pm.in2, pm.ext2, pm.ext1, 0, wp.height || st.roomHeight, [0.14, 0.85, 0.55, 0.45]);
      const gCol = [0.14, 0.96, 0.60, 1.0];
      const lnG = (a, b, z) => lines.push(a.x, z, -a.y, 0, 1, 0, ...gCol, b.x, z, -b.y, 0, 1, 0, ...gCol);
      const zh = wp.height || st.roomHeight;
      lnG(pm.in1, pm.in2, zh + 0.02); lnG(pm.ext1, pm.ext2, zh + 0.02);
      lnG(pm.in1, pm.ext1, zh + 0.02); lnG(pm.in2, pm.ext2, zh + 0.02);
      lnG(pm.in1, pm.in2, 0.02); lnG(pm.ext1, pm.ext2, 0.02);
      lines.push(pm.in1.x, 0.02, -pm.in1.y, 0,1,0,...gCol, pm.in1.x, zh+0.02, -pm.in1.y, 0,1,0,...gCol);
      lines.push(pm.in2.x, 0.02, -pm.in2.y, 0,1,0,...gCol, pm.in2.x, zh+0.02, -pm.in2.y, 0,1,0,...gCol);
    }

    // 3D Parallel Stretch Dashed Guide Lines (a terra + in testa al muro!)
    if (stretchGuide3D) {
      const sg = stretchGuide3D, gCol = [0.14, 0.98, 0.62, 1.0];
      const pushDashed3D = (ax, ay, az, bx, by, bz) => {
        const dx = bx - ax, dy = by - ay, dz = bz - az, tot = Math.hypot(dx, dy, dz);
        if (tot < 0.02) return;
        const dash = 0.14, gap = 0.09, step = dash + gap;
        for (let t = 0; t < tot; t += step) {
          const t0 = t / tot, t1 = Math.min(1, (t + dash) / tot);
          lines.push(ax + dx*t0, az + dz*t0, -(ay + dy*t0), 0,1,0,...gCol, ax + dx*t1, az + dz*t1, -(ay + dy*t1), 0,1,0,...gCol);
        }
      };
      const extBack = -1.6, extFwd = 2.8;
      const pA_x = sg.x0 + sg.ux * extBack, pA_y = sg.y0 + sg.uy * extBack;
      const pB_x = sg.x1 + sg.ux * extFwd,  pB_y = sg.y1 + sg.uy * extFwd;
      // 1) Dashed guide at FLOOR (a terra)
      pushDashed3D(pA_x, pA_y, 0.035, pB_x, pB_y, 0.035);
      // 2) Dashed guide at WALL TOP (in testa al muro)
      pushDashed3D(pA_x, pA_y, sg.wallH + 0.04, pB_x, pB_y, sg.wallH + 0.04);
      // 3) Vertical dashed connector at target corner
      pushDashed3D(sg.x1, sg.y1, 0.035, sg.x1, sg.y1, sg.wallH + 0.04);
    }

    // IFC SPAZIALE: NET HEATED VOLUMES (IfcSpace — Superficie Interna Netta × H Netta, come da normativa UNI/TS 11300)!
    // Placed BEFORE transparent walls in transTris (so walls draw on top with low alpha without hiding the volumes!)
    if (thermalMode3D) {
      const zonePalette = [
        [0.16, 0.68, 0.88], // Azzurro / Ciano
        [0.68, 0.38, 0.82], // Viola
        [0.20, 0.76, 0.52], // Verde Smeraldo
        [0.92, 0.70, 0.20], // Ocra / Oro
        [0.88, 0.42, 0.50]  // Corallo
      ];
      const spTris = [];
      let heatedIdx = 0;
      for (const rm of (st.rooms || [])) {
        if (!rm.poly || rm.poly.length < 3) continue;
        const isExt = Utils.isRoomExternal(rm);
        const hSp = rm.height || st.roomHeight;
        const fm = Utils.polygonMetrics(rm.poly);
        if (isExt) {
          // External unheated space (balcone/terrazzo): flat floor outline only, NOT in heated volume
          const extEdge = [0.46, 0.54, 0.64, 0.85];
          for (let i = 0; i < rm.poly.length; i++) {
            const a = rm.poly[i], b = rm.poly[(i + 1) % rm.poly.length];
            lines.push(a.x, 0.025, -a.y, 0,1,0,...extEdge, b.x, 0.025, -b.y, 0,1,0,...extEdge);
          }
          continue;
        }
        const rgb = zonePalette[(heatedIdx++) % zonePalette.length];
        const flCol = [rgb[0], rgb[1], rgb[2], 0.42];
        const sdCol = [rgb[0], rgb[1], rgb[2], 0.24];
        const tpCol = [rgb[0], rgb[1], rgb[2], 0.22];
        const eCol  = [rgb[0]*0.72, rgb[1]*0.72, rgb[2]*0.72, 0.95];
        // Slight inward inset (1.2 cm) from inner wall face to avoid z-fighting while matching exact net internal area
        const insetPts = rm.poly.map(pt => {
          const dx = fm.cx - pt.x, dy = fm.cy - pt.y, l = Math.hypot(dx, dy) || 1;
          return { x: pt.x + (dx / l) * 0.012, y: pt.y + (dy / l) * 0.012 };
        });
        const z0 = 0.016, z1 = Math.max(0.5, hSp - 0.016);
        for (let i = 0; i < insetPts.length; i++) {
          const a = insetPts[i], b = insetPts[(i + 1) % insetPts.length];
          // 1) Net internal floor plane
          spTris.push(fm.cx, z0, -fm.cy, 0,1,0,...flCol, a.x, z0, -a.y, 0,1,0,...flCol, b.x, z0, -b.y, 0,1,0,...flCol);
          // 2) Vertical inner space-boundary surface (Confine di Spazio)
          const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, nx = -dy/l, ny = dx/l;
          const p1 = [a.x, z0, -a.y], p2 = [b.x, z0, -b.y], p3 = [b.x, z1, -b.y], p4 = [a.x, z1, -a.y];
          for (const pt of [p1,p2,p3,p1,p3,p4]) spTris.push(pt[0], pt[1], pt[2], nx, 0, -ny, ...sdCol);
          // 3) Net internal ceiling cap
          spTris.push(fm.cx, z1, -fm.cy, 0,1,0,...tpCol, a.x, z1, -a.y, 0,1,0,...tpCol, b.x, z1, -b.y, 0,1,0,...tpCol);
          // 4) Crisp wireframe edges of the heated net volume prism
          lines.push(a.x, z0, -a.y, 0,1,0,...eCol, b.x, z0, -b.y, 0,1,0,...eCol);
          lines.push(a.x, z1, -a.y, 0,1,0,...eCol, b.x, z1, -b.y, 0,1,0,...eCol);
          lines.push(a.x, z0, -a.y, 0,1,0,...eCol, a.x, z1, -a.y, 0,1,0,...eCol);
        }
      }
      // Put IfcSpace volumes BEFORE transparent walls in transTris
      transTris.unshift(...spTris);
    }

    // PRIORITÀ 4: MULTI-STOREY 3D STACKED CONTEXT (renders all non-active storeys at their exact Z elevation!)
    const allFloors = ProjectStore.getAllFloorsData ? ProjectStore.getAllFloorsData() : [];
    if (showAllFloors3D && allFloors.length > 1) {
      const actFl = allFloors.find(f => f.id === st.activeFloorId) || allFloors[0];
      const actElev = actFl ? (actFl.elevation || 0) : 0;
      for (const fl of allFloors) {
        if (fl.id === st.activeFloorId) continue;
        const dz = (fl.elevation || 0) - actElev;
        const flWalls = fl.walls || [];
        const flRooms = fl.rooms || [];
        const ghostWallCol = [0.76, 0.80, 0.86, 0.42];
        const ghostSlabCol = [0.68, 0.72, 0.78, 0.35];
        for (const rm of flRooms.flatMap(VillaTools.tiles)) {
          if (!rm.poly || rm.poly.length < 3) continue;
          const fm = Utils.polygonMetrics(rm.poly);
          for (let i = 0; i < rm.poly.length; i++) {
            const a = rm.poly[i], b = rm.poly[(i + 1) % rm.poly.length];
            transTris.push(fm.cx, dz, -fm.cy, 0,1,0,...ghostSlabCol, a.x, dz, -a.y, 0,1,0,...ghostSlabCol, b.x, dz, -b.y, 0,1,0,...ghostSlabCol);
          }
        }
        for (const w of flWalls) {
          const m = Utils.computeWallMiter(w, flWalls);
          const wh = w.height || fl.height || 2.70;
          pushQuadPrism(transTris, m.in1, m.in2, m.ext2, m.ext1, dz, dz + wh, ghostWallCol);
          const eCol = [0.30, 0.65, 0.88, 0.85];
          lines.push(m.in1.x, dz + wh, -m.in1.y, 0,1,0,...eCol, m.in2.x, dz + wh, -m.in2.y, 0,1,0,...eCol);
          lines.push(m.in1.x, dz, -m.in1.y, 0,1,0,...eCol, m.in2.x, dz, -m.in2.y, 0,1,0,...eCol);
        }
      }
    }

    // Draw 3D Selection Gizmo Box around selected item!
    if (sel) {
      const spk = pickables.find(p => p.type === sel.type && p.id === sel.id && (sel.vIdx === undefined || p.vIdx === sel.vIdx));
      if (spk) pushGizmoBox(lines, spk.cx, spk.cy, spk.cz, spk.hx + 0.04, spk.hy + 0.04, spk.hz + 0.04, spk.yaw);
    }

    if (sceneBuf) { gl.deleteBuffer(sceneBuf); sceneBuf = null; }
    if (transBuf) { gl.deleteBuffer(transBuf); transBuf = null; }
    if (lineBuf) { gl.deleteBuffer(lineBuf); lineBuf = null; }
    sceneBuf=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,sceneBuf); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(tris),gl.STATIC_DRAW); sceneCount=tris.length/10;
    transBuf=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,transBuf); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(transTris),gl.STATIC_DRAW); transCount=transTris.length/10;
    lineBuf=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,lineBuf); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(lines),gl.STATIC_DRAW); lineCount=lines.length/10;
    if (showFloor2DSheet) rebuildFloor2DSheet();
    if (showPhotoMesh) buildPhotogrammetricMesh(); render();
  }

  function resize() { if(!gl)return; const dpr=window.devicePixelRatio||1, r=canvas.getBoundingClientRect(); if(!r.width||!r.height)return; canvas.width=Math.round(r.width*dpr); canvas.height=Math.round(r.height*dpr); gl.viewport(0,0,canvas.width,canvas.height); render(); }
  function render() {
    if (!gl || (gl.isContextLost && gl.isContextLost()) || !progLit || !canvas.width || !canvas.height) return;
    const isR = ProjectStore.renderStyle === "render";
    if (bgTheme3D === "light") gl.clearColor(1.0, 1.0, 1.0, 1);
    else if (thermalMode3D) gl.clearColor(0.93, 0.945, 0.965, 1);
    else gl.clearColor(0.035, 0.048, 0.072, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    projMat = Utils.Mat4.perspective(46*Math.PI/180, canvas.width/canvas.height, 0.08, 450);
    const eye = [orbit.tx+orbit.dist*Math.cos(orbit.pitch)*Math.sin(orbit.yaw), orbit.ty+orbit.dist*Math.sin(orbit.pitch), orbit.tz+orbit.dist*Math.cos(orbit.pitch)*Math.cos(orbit.yaw)];
    viewMat = Utils.Mat4.lookAt(eye, [orbit.tx, orbit.ty, orbit.tz], [0,1,0]);
    const mvp = Utils.Mat4.multiply(projMat, viewMat);

    // ZERO textures in IFC Spaziale mode! Floor textures OR 2D Paper Sheet on ground drawn in standard 3D view
    if (!thermalMode3D) {
      if (showFloor2DSheet && floor2DBuf && floor2DCount > 0 && texFloor2D) {
        drawTex(floor2DBuf, floor2DCount, mvp, 0.94, texFloor2D);
      } else {
        for (const fm of floorMeshes) {
          const fTex = floorTexMap[fm.mat] || floorTexMap.parquet;
          if (fTex) drawTex(fm.buf, fm.count, mvp, 1.0, fTex, true);
        }
      }
    }

    gl.useProgram(progLit);
    gl.uniformMatrix4fv(gl.getUniformLocation(progLit,"uMVP"),false,mvp);
    gl.uniform3fv(gl.getUniformLocation(progLit,"uEye"),new Float32Array(eye));
    gl.uniform1f(gl.getUniformLocation(progLit,"uStudio"),studio?1:0);
    gl.uniform1f(gl.getUniformLocation(progLit,"uFlat"), thermalMode3D ? 1.0 : 0.0);
    const aPos=gl.getAttribLocation(progLit,"aPos"), aNorm=gl.getAttribLocation(progLit,"aNorm"), aCol=gl.getAttribLocation(progLit,"aCol");
    const drawLitBuf = (buf, cnt, mode) => {
      if (!buf || cnt <= 0) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      if (aPos >= 0) { gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos,3,gl.FLOAT,false,40,0); }
      if (aNorm >= 0) { gl.enableVertexAttribArray(aNorm); gl.vertexAttribPointer(aNorm,3,gl.FLOAT,false,40,12); }
      if (aCol >= 0) { gl.enableVertexAttribArray(aCol); gl.vertexAttribPointer(aCol,4,gl.FLOAT,false,40,24); }
      gl.drawArrays(mode, 0, cnt);
      if (aPos >= 0) gl.disableVertexAttribArray(aPos);
      if (aNorm >= 0) gl.disableVertexAttribArray(aNorm);
      if (aCol >= 0) gl.disableVertexAttribArray(aCol);
    };

    // Pass 1: Opaque planar elements (slabs, flat doors, flat windows, columns)
    drawLitBuf(sceneBuf, sceneCount, gl.TRIANGLES);

    // Pass 2: Translucent heated IfcSpace volumes + high-transparency walls (depthMask=false so volumes are 100% visible through all walls!)
    if (transBuf && transCount > 0) {
      gl.depthMask(false);
      drawLitBuf(transBuf, transCount, gl.TRIANGLES);
      gl.depthMask(true);
    }

    // Pass 3: Crisp architectural wireframe lines (walls, IfcSpace boundaries, openings) & Origin XYZ axes
    if ((showWallBases || thermalMode3D) && lineCount > 0) drawLitBuf(lineBuf, lineCount, gl.LINES);
    if (axisBuf && axisCount > 0) drawLitBuf(axisBuf, axisCount, gl.LINES);
    if (!thermalMode3D && showPhotoMesh && photoMeshBuf && photoMeshCount > 0) drawTex(photoMeshBuf, photoMeshCount, mvp, 0.92, tex360);
    if (!thermalMode3D && sphereOpacity > 0.01 && sphereBuf) { gl.depthMask(false); drawTex(sphereBuf, sphereCount, mvp, sphereOpacity, tex360); gl.depthMask(true); }
    render3DOverlayPills(mvp);
  }

  function projectToScreen3D(wx, wy, wz, mvp) {
    const x = wx, y = wz, z = -wy;
    const w = mvp[3]*x + mvp[7]*y + mvp[11]*z + mvp[15];
    if (w <= 0.1) return null;
    const r = canvas.getBoundingClientRect();
    return { x: ((mvp[0]*x+mvp[4]*y+mvp[8]*z+mvp[12])/w*0.5+0.5)*r.width, y: (0.5-(mvp[1]*x+mvp[5]*y+mvp[9]*z+mvp[13])/w*0.5)*r.height };
  }

  function render3DOverlayPills(mvp) {
    const box = document.getElementById("overlay3DLabels");
    if (!box) return;
    const st = ProjectStore.state, sel = ProjectStore.selected;
    let htmlPills = "";
    const svgLines = [];

    const addArrowLine = (p1, p2, color, sw = 1.8, dash = "") => {
      if (!p1 || !p2) return;
      const dx = p2.x - p1.x, dy = p2.y - p1.y, l = Math.hypot(dx, dy);
      if (l < 8) return;
      const ux = dx / l, uy = dy / l, ah = 6.5, aw = 3.2;
      const head = (x, y, dirX, dirY) => {
        const bx = x - dirX * ah, by = y - dirY * ah;
        const px = -dirY * aw, py = dirX * aw;
        return `<polygon points="${x.toFixed(1)},${y.toFixed(1)} ${(bx+px).toFixed(1)},${(by+py).toFixed(1)} ${(bx-px).toFixed(1)},${(by-py).toFixed(1)}" fill="${color}"/>`;
      };
      svgLines.push(`<line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" stroke="${color}" stroke-width="${sw}" ${dash ? `stroke-dasharray="${dash}"` : ""}/>`);
      svgLines.push(head(p2.x, p2.y, ux, uy));
      svgLines.push(head(p1.x, p1.y, -ux, -uy));
    };

    const wallTags=[], reserved=[];
    for (const w of (showWallLabels ? st.walls : [])) {
      if (!ProjectStore.isLayerOn(w.wallType==="external"?"MURI_ESTERNI":"MURI_INTERNI_TRAMEZZI")) continue;
      const v=Utils.wallVec(w),off=Utils.getWallOffsets(w).dIn;
      const cs=Utils.getWallClearSpan(w,st.walls);
      const z=Math.max(.01,w.height-.20);
      const pos=t=>projectToScreen3D(w.x1+v.ux*t+v.nx*off,w.y1+v.uy*t+v.ny*off,z,mvp);
      const pStart=pos(cs.startTrim),pEnd=pos(v.len-cs.endTrim),pMid=pos(cs.startTrim+cs.clearLen/2);
      if(!pStart||!pEnd||!pMid)continue;
      const active=sel?.type==='wall' && sel.id===w.id;
      const span=Math.hypot(pStart.x-pEnd.x,pStart.y-pEnd.y);
      if(span<29&&!active)continue;
      svgLines.push('<g data-inner-wall="'+Security.escAttr(w.id)+'" data-elevation="'+z.toFixed(3)+'" data-offset="'+off+'" data-length="'+cs.clearLen.toFixed(3)+'">');
      addArrowLine(pStart,pEnd,active?'#063e51':'#ffffffae',active?4:2.9);
      addArrowLine(pStart,pEnd,active?'#ffcd59':'#0e4256',active?2.2:1.35);
      svgLines.push('</g>');
      wallTags.push({w,pStart,pEnd,pMid,active,len:cs.clearLen,span});
    }

    // 2. OPENINGS vs ROOMS 3D TOGGLE (Stacked 3-line room badges + RAI dot + Thermal exposures, all XSS-escaped!):
    if (showRoomLabels || thermalMode3D) {
      const shown=[];
      for (const rm of (st.rooms || [])) {
        if (!rm.poly || rm.poly.length < 3) continue;
        const m = Utils.computeRoomNetArea(rm, st.walls, st.columns);
        const rai = Utils.computeRoomRAI(rm, st.walls, st.openings, st.rooms, Schedules.getRaiRatio(), Schedules.getGlassFactor());
        const dotCol = rai.status==="pending" ? "#f59e0b" : rai.status === "ok" ? "#22c55e" : (rai.status === "ko" ? "#ef4444" : "#94a3b8");
        const spot=VillaTools.tag(rm,m),spR = projectToScreen3D(spot.x, spot.y, thermalMode3D ? (rm.height || st.roomHeight) * 0.55 : 0.45, mvp);
        if (spR) {
          if(shown.some(p=>Math.abs(p.x-spR.x)<120&&Math.abs(p.y-spR.y)<56))continue
          shown.push(spR);reserved.push({...spR,w:Math.max(108,String(rm.use||"").length*6.6+21),h:54})
          const volLine = thermalMode3D && !Utils.isRoomExternal(rm) ? ` • ${(m.netArea*(rm.height||st.roomHeight)).toFixed(1)}m³` : "";
          htmlPills += `<div class="dim3d-pill room-3d" style="left:${spR.x.toFixed(1)}px;top:${spR.y.toFixed(1)}px;"><span class="r-code">${Security.escHtml(rm.code)}</span><span class="r-use">${Security.escHtml(rm.use)}</span><span class="r-sub"><span style="width:6px;height:6px;border-radius:50%;background:${dotCol};display:inline-block;"></span>${m.netArea.toFixed(2).replace(".", ",")} m²${volLine}</span></div>`;
        }
      }
    }
    if (thermalMode3D) {
      for (const w of st.walls) {
        if (w.wallType !== "external") continue;
        const v = Utils.wallVec(w), outNx = -v.nx * w.innerSide, outNy = -v.ny * w.innerSide;
        const exp = Utils.cardinalFromNormal(outNx, outNy, st.northDeg || 0);
        const spE = projectToScreen3D((w.x1+w.x2)/2 + outNx*0.35, (w.y1+w.y2)/2 + outNy*0.35, w.height * 0.60, mvp);
        if (spE) htmlPills += `<span class="dim3d-pill exp-tag" style="left:${spE.x.toFixed(1)}px;top:${spE.y.toFixed(1)}px;">🧭 ${exp.code} (${exp.azimutDeg}°)</span>`;
      }
    }
    const _revOn = (typeof OpeningReview !== "undefined" && OpeningReview.active);
    if (_revOn) {
      for (const op of st.openings) {
        const w = ProjectStore.getWallById(op.hostWallId); if (!w) continue;
        const v = Utils.wallVec(w), midA = op.distanceFromStart + op.width / 2;
        const sp = projectToScreen3D(w.x1 + v.ux * midA, w.y1 + v.uy * midA, (OpeningReview.view(op)._revState === "none" ? w.height * 0.5 : OpeningReview.view(op).zElevation + OpeningReview.view(op).height * 0.55), mvp);
        if (!sp) continue;
        const stInfo = OpeningReview.styleOf(op);
        reserved.push({...sp,w:94,h:42});htmlPills += `<button class="dim3d-pill rev-pill" style="left:${sp.x.toFixed(1)}px;top:${sp.y.toFixed(1)}px;background:${stInfo.badgeBg};border-color:${stInfo.stroke2D};color:#fff;" onclick="OpeningReview.cycleOpening('${Security.escAttr(op.id)}')">${Security.escHtml(stInfo.short)} ${op.width.toFixed(2)}m</button>`;
      }
    }
    for (const op of (!_revOn && showOpeningLabels ? st.openings : [])) {
      const lyr = op.kind==="door"?"INFISSI_PORTE":(op.kind==="aperture"?"INFISSI_APERTURE":"INFISSI_FINESTRE");
      if (!ProjectStore.isLayerOn(lyr)) continue;
      const w = ProjectStore.getWallById(op.hostWallId);
      const p = ProjectStore.getHostedWorld(op);
      const isOpSel = sel && sel.type === "opening" && sel.id === op.id;
      const sp = projectToScreen3D(p.x, p.y, op.zElevation + op.height * 0.55, mvp);
      if (sp) {
        const style = isOpSel ? "border-color:#38bdf8;background:rgba(3,105,161,0.92);color:#fff;" : "opacity:0.88;border-color:#94a3b8;";
        reserved.push({...sp,w:94,h:42});htmlPills += `<button class="dim3d-pill op-tag" style="left:${sp.x.toFixed(1)}px;top:${sp.y.toFixed(1)}px;${style}" onclick="UI.editOpeningDimsInline('${Security.safeId(op.id)}')"><span class="op-code">${Security.escHtml(op.code)}</span><span class="op-dim">${Utils.fmtDim(op.width,st.unit)}×${Utils.fmtDim(op.height,st.unit)}</span></button>`;
      }
      if (isOpSel && w) {
        const v = Utils.wallVec(w), offIn = 0.06 * w.innerSide;
        const effW = Math.min(op.width, Math.max(0.25, v.len - 0.04));
        const dL = Utils.clamp(op.distanceFromStart, 0.02, Math.max(0.02, v.len - effW - 0.02));
        const dR = Math.max(0, v.len - (dL + effW));
        const zMid = Utils.clamp(op.zElevation + op.height * 0.45, 0.45, w.height - 0.55);

        // Left distance (SX) from wall corner 1 to opening left jamb
        if (dL > 0.03) {
          const sxA = projectToScreen3D(w.x1 + v.nx*offIn, w.y1 + v.ny*offIn, zMid, mvp);
          const sxB = projectToScreen3D(w.x1 + v.ux*dL + v.nx*offIn, w.y1 + v.uy*dL + v.ny*offIn, zMid, mvp);
          const sxM = projectToScreen3D(w.x1 + v.ux*(dL/2) + v.nx*offIn, w.y1 + v.uy*(dL/2) + v.ny*offIn, zMid, mvp);
          addArrowLine(sxA, sxB, "#facc15", 2.0);
          if (sxM) htmlPills += `<span class="dim3d-pill op-dist" style="left:${sxM.x.toFixed(1)}px;top:${sxM.y.toFixed(1)}px;">SX ${Utils.fmtDim(dL, st.unit)}</span>`;
        }
        // Right distance (DX) from opening right jamb to wall corner 2
        if (dR > 0.03) {
          const dxStart = dL + op.width;
          const dxA = projectToScreen3D(w.x1 + v.ux*dxStart + v.nx*offIn, w.y1 + v.uy*dxStart + v.ny*offIn, zMid, mvp);
          const dxB = projectToScreen3D(w.x2 + v.nx*offIn, w.y2 + v.ny*offIn, zMid, mvp);
          const dxM = projectToScreen3D(w.x1 + v.ux*(dxStart + dR/2) + v.nx*offIn, w.y1 + v.uy*(dxStart + dR/2) + v.ny*offIn, zMid, mvp);
          addArrowLine(dxA, dxB, "#facc15", 2.0);
          if (dxM) htmlPills += `<span class="dim3d-pill op-dist" style="left:${dxM.x.toFixed(1)}px;top:${dxM.y.toFixed(1)}px;">DX ${Utils.fmtDim(dR, st.unit)}</span>`;
        }
        // Height from floor (H pav. / Hp) vertical arrow!
        const hpX = p.x + v.nx * offIn, hpY = p.y + v.ny * offIn;
        if (op.zElevation > 0.03) {
          const fBot = projectToScreen3D(hpX, hpY, 0.01, mvp);
          const fTop = projectToScreen3D(hpX, hpY, op.zElevation, mvp);
          const fMid = projectToScreen3D(hpX, hpY, op.zElevation / 2, mvp);
          addArrowLine(fBot, fTop, "#34d399", 2.0);
          if (fMid) htmlPills += `<span class="dim3d-pill op-hp" style="left:${fMid.x.toFixed(1)}px;top:${fMid.y.toFixed(1)}px;">H pav ${Utils.fmtDim(op.zElevation, st.unit)}</span>`;
        }
      }
    }

    // 3. Selected Furniture / Column: omit height for Rug and Tables; single Ø for Round, single L for Square!
    if (sel && (sel.type === "furniture" || sel.type === "column")) {
      const obj = ProjectStore.getSelectedObj();
      if (obj) {
        const sp = projectToScreen3D(obj.x, obj.y, obj.H + 0.14, mvp);
        if (sp) {
          let dimTxt = `(${Utils.fmtDim(obj.L,st.unit)}×${Utils.fmtDim(obj.P,st.unit)}×${Utils.fmtDim(obj.H,st.unit)} ${st.unit})`;
          if (obj.kind === "rug") dimTxt = `(${Utils.fmtDim(obj.L,st.unit)}×${Utils.fmtDim(obj.P,st.unit)} ${st.unit})`;
          else if (obj.kind === "table") {
            if (obj.variant === "round_110" || obj.variant === "coffee_80") dimTxt = `(Ø ${Utils.fmtDim(obj.L,st.unit)} ${st.unit})`;
            else if (obj.variant === "sq_90") dimTxt = `(${Utils.fmtDim(obj.L,st.unit)}×${Utils.fmtDim(obj.L,st.unit)} ${st.unit})`;
            else dimTxt = `(${Utils.fmtDim(obj.L,st.unit)}×${Utils.fmtDim(obj.P,st.unit)} ${st.unit})`;
          }
          reserved.push({...sp,w:94,h:42});htmlPills += `<button class="dim3d-pill op-tag obj-dim" style="left:${sp.x.toFixed(1)}px;top:${sp.y.toFixed(1)}px;" onclick="UI.editObjDimsInline()"><span class="op-code">${Security.escHtml(obj.label)}</span><span class="op-dim">${Security.escHtml(dimTxt)}</span></button>`;
        }
        const dists3D = Utils.computeObjectWallDistances(obj, st.walls);
        const zDim = Math.min(Math.max(0.35, (obj.H || 0.8) * 0.45), 1.35);
        for (const ds of dists3D) {
          const pA = projectToScreen3D(ds.x1, ds.y1, zDim, mvp);
          const pB = projectToScreen3D(ds.x2, ds.y2, zDim, mvp);
          const pM = projectToScreen3D((ds.x1+ds.x2)/2, (ds.y1+ds.y2)/2, zDim, mvp);
          addArrowLine(pA, pB, "#facc15", 1.8);
          if (pM) htmlPills += `<span class="dim3d-pill op-dist" style="left:${pM.x.toFixed(1)}px;top:${pM.y.toFixed(1)}px;">${ds.key} ${Utils.fmtDim(ds.dist, st.unit)}</span>`;
        }
      }
    }
    // 4. Selected Electrical / MEP: 2-line label; Caldaia/Scaldabagno/PdC show ONLY kW & Liters (no H=...)!
    if (sel && sel.type === "electrical") {
      const obj = ProjectStore.getSelectedObj();
      if (obj) {
        const p = ProjectStore.getHostedWorld(obj);
        const sp = projectToScreen3D(p.x, p.y, obj.zElevation + 0.22, mvp);
        if (sp) {
          const isBoiler = (obj.kind === "caldaia" || obj.kind === "caldaia_int" || obj.kind === "caldaia_est");
          const isWaterH = (obj.kind === "scaldabagno_el" || obj.kind === "scaldaacqua_pdc");
          let mainTitle = obj.label, sub = `(H=${Utils.fmtDim(obj.zElevation,st.unit)} ${st.unit})`;
          if (isBoiler) { mainTitle = "Caldaia"; sub = obj.kw ? `${obj.kw} kW` : ""; }
          else if (isWaterH) sub = `(${obj.liters || 80} L • ${obj.kw || "1.5"} kW)`;
          reserved.push({...sp,w:94,h:42});htmlPills += `<button class="dim3d-pill op-tag obj-dim" style="left:${sp.x.toFixed(1)}px;top:${sp.y.toFixed(1)}px;border-color:#facc15;color:#fef08a;" onclick="ProjectStore.inspectorOpen=true"><span class="op-code">${Security.escHtml(mainTitle)}</span>${sub ? `<span class="op-dim">${Security.escHtml(sub)}</span>` : ""}</button>`;
        }
        if (p.wall) {
          const wv = Utils.wallVec(p.wall), offIn = 0.08 * (p.wall.innerSide || 1);
          const dL = Math.max(0, obj.distanceFromStart || 0), dR = Math.max(0, wv.len - dL);
          const zEl = Utils.clamp(obj.zElevation || 1.0, 0.25, p.wall.height - 0.20);
          if (dL > 0.06) {
            const sxA = projectToScreen3D(p.wall.x1 + wv.nx*offIn, p.wall.y1 + wv.ny*offIn, zEl, mvp);
            const sxB = projectToScreen3D(p.x + wv.nx*offIn, p.y + wv.ny*offIn, zEl, mvp);
            const sxM = projectToScreen3D(p.wall.x1 + wv.ux*(dL/2) + wv.nx*offIn, p.wall.y1 + wv.uy*(dL/2) + wv.ny*offIn, zEl, mvp);
            addArrowLine(sxA, sxB, "#facc15", 1.7);
            if (sxM) htmlPills += `<span class="dim3d-pill op-dist" style="left:${sxM.x.toFixed(1)}px;top:${sxM.y.toFixed(1)}px;">SX ${Utils.fmtDim(dL, st.unit)}</span>`;
          }
          if (dR > 0.06) {
            const dxA = projectToScreen3D(p.x + wv.nx*offIn, p.y + wv.ny*offIn, zEl, mvp);
            const dxB = projectToScreen3D(p.wall.x2 + wv.nx*offIn, p.wall.y2 + wv.ny*offIn, zEl, mvp);
            const dxM = projectToScreen3D(p.wall.x1 + wv.ux*(dL + dR/2) + wv.nx*offIn, p.wall.y1 + wv.uy*(dL + dR/2) + wv.ny*offIn, zEl, mvp);
            addArrowLine(dxA, dxB, "#facc15", 1.7);
            if (dxM) htmlPills += `<span class="dim3d-pill op-dist" style="left:${dxM.x.toFixed(1)}px;top:${dxM.y.toFixed(1)}px;">DX ${Utils.fmtDim(dR, st.unit)}</span>`;
          }
        }
      }
    }
    // Floating 3D Stretch Displacement Pill
    if (stretchGuide3D) {
      const sg = stretchGuide3D, delta = Math.hypot(sg.x1 - sg.x0, sg.y1 - sg.y0);
      const spS = projectToScreen3D(sg.x1, sg.y1, sg.wallH + 0.24, mvp);
      if (spS) htmlPills += `<span class="dim3d-pill" style="left:${spS.x.toFixed(1)}px;top:${spS.y.toFixed(1)}px;background:rgba(6,78,59,0.94);border-color:#4ade80;color:#bbf7d0;">⇄ ${sg.parallel ? "Parallelo" : "Libero"} Δ ${Utils.fmtDim(delta, st.unit)} ${st.unit}</span>`;
    }
    // Floating 3D Ghost Wall Preview Length Pill
    if (ProjectStore.wallPreview) {
      const wp = ProjectStore.wallPreview, wv = Utils.wallVec(wp);
      const spW = projectToScreen3D((wp.x1+wp.x2)/2, (wp.y1+wp.y2)/2, (wp.height || st.roomHeight) + 0.12, mvp);
      if (spW) htmlPills += `<span class="dim3d-pill" style="left:${spW.x.toFixed(1)}px;top:${spW.y.toFixed(1)}px;background:rgba(6,78,59,0.92);border-color:#4ade80;color:#bbf7d0;">🔗 Anteprima: ${Utils.fmtDim(wv.len, st.unit)} ${st.unit}</span>`;
    }
    // Non-editable 3D Origin Axis Labels (X=Red, Y=Green, Z=Blue)
    const pO = projectToScreen3D(0, 0, 0.03, mvp);
    const pX = projectToScreen3D(1.24, 0, 0.03, mvp);
    const pY = projectToScreen3D(0, 1.24, 0.03, mvp);
    const pZ = projectToScreen3D(0, 0, 1.24, mvp);
    const oCol = (bgTheme3D === "light" || thermalMode3D) ? "#0f172a" : "#cbd5e1";
    if (pO) htmlPills += `<span class="axis3d-lbl" style="left:${pO.x.toFixed(1)}px;top:${(pO.y+10).toFixed(1)}px;color:${oCol};">0,0,0</span>`;
    if (pX) htmlPills += `<span class="axis3d-lbl" style="left:${pX.x.toFixed(1)}px;top:${pX.y.toFixed(1)}px;color:#ef4444;">X</span>`;
    if (pY) htmlPills += `<span class="axis3d-lbl" style="left:${pY.x.toFixed(1)}px;top:${pY.y.toFixed(1)}px;color:#22c55e;">Y</span>`;
    if (pZ) htmlPills += `<span class="axis3d-lbl" style="left:${pZ.x.toFixed(1)}px;top:${pZ.y.toFixed(1)}px;color:#3b82f6;">Z</span>`;
    // Each number and its length stay inside one button. Try several positions
    // along the projected wall before suppressing a label in a dense view.
    if(wallTags.length) {
      const area=box.getBoundingClientRect();
      const taken=[];
      const reserve=(x,y,w,h)=>taken.push({x,y,w,h});
      for(const node of document.querySelectorAll('#bar3DControls,#miniMenu,#pane-view3d .left-dock,#btnPassa2D,#badge3D,#prBar,#floatingUndoRedo,#prMenu,#prTask')) {
        const q=node.getBoundingClientRect();
        if(q.width && q.height)reserve(q.x-area.x+q.width/2,q.y-area.y+q.height/2,q.width,q.height);
      }
      for(const p of reserved)reserve(p.x,p.y,p.w,p.h);
      const free=(x,y,width,height)=>x>=width/2+3 && x<=area.width-width/2-3 &&
        y>=height/2+3 && y<=area.height-height/2-3 &&
        !taken.some(a=>Math.abs(a.x-x)<(a.w+width)/2+4 && Math.abs(a.y-y)<(a.h+height)/2+4);
      wallTags.sort((a,b)=>Number(b.active)-Number(a.active)||b.span-a.span);
      for(const tag of wallTags){
        const {w,pStart,pEnd,pMid,active,len}=tag;
        const code=String(w.wallCode||''), label=String(Utils.fmtDim(len,st.unit)).replace('.',',')+' '+st.unit;
        const width=Math.ceil((code.length+label.length)*7.5)+29, height=27;
        const dx=pEnd.x-pStart.x,dy=pEnd.y-pStart.y;
        let pos=null;
        const offsets=active?[0,-31,31,-62,62,-93,93]:[0,-31,31];
        for(const h of offsets){
          for(const k of [0,-.17,.17,-.31,.31]){
            const x=pMid.x+k*dx,y=pMid.y+k*dy+h;
            if(free(x,y,width,height)){pos={x,y,h};break}
          }
          if(pos)break;
        }
        if(!pos)continue;
        const {x,y,h}=pos;
        reserve(x,y,width,height);
        if(h)svgLines.push('<line x1="'+x+'" x2="'+x+'" y1="'+(y-h)+'" y2="'+y+'" stroke="#0e4256" stroke-width="1"/>');
        htmlPills+='<button type="button" class="dim3d-pill wall-red wallMeasure'+(active?' selectedMeasure':'')+
          '" data-wall="'+Security.escAttr(w.id)+'" style="left:'+x.toFixed(1)+'px;top:'+y.toFixed(1)+
          'px" aria-label="'+Security.escAttr('Parete '+code+', lunghezza '+label+'. Modifica lunghezza')+
          '" onclick="UI.editWallLengthInline(\''+Security.safeId(w.id)+'\')">'+
          (code?'<span class="dim3d-wall-id">'+Security.escHtml(code)+'</span>':'')+
          '<span class="wallMeasureValue">'+Security.escHtml(label)+'</span></button>';
      }
    }

    box.innerHTML = `<svg id="svg3DDims">${svgLines.join("")}</svg>` + htmlPills;
  }
  function drawTex(buf,cnt,mvp,alpha,tex,floor=false) {
    if (!progTex || !buf || cnt <= 0 || !tex) return;
    gl.useProgram(progTex); gl.uniformMatrix4fv(gl.getUniformLocation(progTex,"uMVP"),false,mvp); gl.uniform1f(gl.getUniformLocation(progTex,"uAlpha"),alpha);
    const mask=floor&&studio&&studioMask&&!thermalMode3D;
    if(mask){gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,studioMask)}
    gl.uniform3fv(gl.getUniformLocation(progTex,"uMap"),mask?maskUV:[0,0,0]);
    gl.uniform1i(gl.getUniformLocation(progTex,"uMask"),mask?1:0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,tex); gl.uniform1i(gl.getUniformLocation(progTex,"uTex"),0); gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    const aP=gl.getAttribLocation(progTex,"aPos"), aU=gl.getAttribLocation(progTex,"aUV");
    if (aP >= 0) { gl.enableVertexAttribArray(aP); gl.vertexAttribPointer(aP,3,gl.FLOAT,false,20,0); }
    if (aU >= 0) { gl.enableVertexAttribArray(aU); gl.vertexAttribPointer(aU,2,gl.FLOAT,false,20,12); }
    gl.drawArrays(gl.TRIANGLES, 0, cnt);
    if (aP >= 0) gl.disableVertexAttribArray(aP);
    if (aU >= 0) gl.disableVertexAttribArray(aU);
  }

  // DIRECT 3D OBJECT DRAGGING: Touch & drag on a selected 3D object moves it directly in 3D space (floor plane for furniture, wall plane for MEP)!
  new PointerController(canvas, {
    canRotateSelected: () => !!ProjectStore.getRotatableSelected(),
    onTwoFingerRotateStart() { const r=ProjectStore.getRotatableSelected(); if(r){ProjectStore.snapshot();rotStartDeg=r.getDeg();} },
    onTwoFingerRotate(d) { const r=ProjectStore.getRotatableSelected(); if(!r)return; const res=Utils.applyMagneticAngle(rotStartDeg+d,ProjectStore.angleSnapStep); r.setDeg(res.deg); Utils.showRotBadge(res.deg,res.snapped); ProjectStore.emit("rot3d"); },
    onWheelRotate: d => ProjectStore.rotateSelectedBy(d),
    resumeSingleAfterPinch: true,
    onTwoFingerStart() { ProjectStore.endCornerDrag(); ProjectStore.endWallDrag(); drag3D = null; stretchGuide3D = null; },
    onZoom(f){ orbit.dist=Utils.clamp(orbit.dist/f,1.2,160); render(); UI.positionMiniMenu(); },
    onWheelPan(dx, dy) {
      const rect = canvas.getBoundingClientRect();
      const sp = orbit.dist * (2 * Math.tan(23 * Math.PI / 180)) / Math.max(240, rect.height || 600);
      const sinY = Math.sin(orbit.yaw), cosY = Math.cos(orbit.yaw);
      const depthBoost = Math.min(2.2, 1 / Math.max(0.42, Math.sin(orbit.pitch)));
      orbit.tx += (-dx * cosY - dy * sinY * depthBoost) * sp;
      orbit.tz += ( dx * sinY - dy * cosY * depthBoost) * sp;
      render(); UI.positionMiniMenu();
    },
    onPinch(f,dx,dy){
      orbit.dist = Utils.clamp(orbit.dist / f, 1.2, 160);
      const rect = canvas.getBoundingClientRect();
      const sp = orbit.dist * (2 * Math.tan(23 * Math.PI / 180)) / Math.max(240, rect.height || 600);
      const sinY = Math.sin(orbit.yaw), cosY = Math.cos(orbit.yaw);
      const depthBoost = Math.min(2.2, 1 / Math.max(0.42, Math.sin(orbit.pitch)));
      orbit.tx += (-dx * cosY - dy * sinY * depthBoost) * sp;
      orbit.tz += ( dx * sinY - dy * cosY * depthBoost) * sp;
      render(); UI.positionMiniMenu();
    },
    onSingleDown(pt) {
      clearTimeout(parHold3D);
      const sel = ProjectStore.selected;
      const hit = hitPickables(pt.x, pt.y);
      if (hit && hit.type === "wall") {
        const hw3 = ProjectStore.getWallById(hit.id);
        if (hw3 && hw3.wallType === "parapet") {
          parHold3D = setTimeout(() => {
            drag3D = null;
            ProjectStore.setSelected({ type: "wall", id: hw3.id }, false);
            if (navigator.vibrate) try { navigator.vibrate(22); } catch (_) {}
            UI.openParapetMenu(hw3.id, pt.x, pt.y);
          }, 340);
        }
      }
      if (hit && !((hit.type === "wall" || hit.type === "wall_endpoint") && ProjectStore.wallsLocked) && ((sel && hit.type === sel.type && hit.id === sel.id) || hit.type === "wall_endpoint")) {
        const { pN, rd } = screenRay(pt.x, pt.y);
        const g = Utils.rayPlaneY(pN, rd, hit.cy);
        if (g) {
          const isCorner = (hit.type === "wall_endpoint" || hit.type === "room_vertex");
          if (hit.type === "wall_endpoint") ProjectStore.setSelected({ type: "wall_endpoint", id: hit.id, endIdx: hit.endIdx }, false);
          else if (hit.type === "room_vertex") ProjectStore.setSelected({ type: "room_vertex", id: hit.id, vIdx: hit.vIdx }, false);
          ProjectStore.snapshot();
          const startX = hit.cx, startY = -hit.cz;
          let axes = [{ ux: 1, uy: 0 }, { ux: 0, uy: 1 }];
          let wallH = ProjectStore.state.roomHeight;
          if (isCorner) {
            ProjectStore.beginCornerDrag(startX, startY);
            for (const w of ProjectStore.state.walls) {
              if (Math.hypot(w.x1 - startX, w.y1 - startY) < 0.08 || Math.hypot(w.x2 - startX, w.y2 - startY) < 0.08) {
                const v = Utils.wallVec(w);
                axes.push({ ux: v.ux, uy: v.uy });
                wallH = w.height || wallH;
              }
            }
          }
          drag3D = { lastX: g[0], lastY: -g[2], startX, startY, grabOffX: g[0] - startX, grabOffY: -g[2] - startY, planeY: hit.cy, isCorner, axes, wallH };
          return;
        }
      }
      drag3D = null;
    },
    onSingleMove(pt, dx, dy, e) {
      if (Math.hypot(dx, dy) > 2) clearTimeout(parHold3D);
      if (drag3D) {
        const { pN, rd } = screenRay(pt.x, pt.y);
        const g = Utils.rayPlaneY(pN, rd, drag3D.planeY);
        if (g) {
          const wx = g[0], wy = -g[2];drag3D.edited=true;
          if (drag3D.isCorner) {
            const rawX = wx - drag3D.grabOffX, rawY = wy - drag3D.grabOffY;
            const ddx = rawX - drag3D.startX, ddy = rawY - drag3D.startY;
            const rawDist = Math.hypot(ddx, ddy);
            let tx = rawX, ty = rawY, bestAxis = null, bestDot = 0, isPar = false;
            if (rawDist > 0.025) {
              const rux = ddx / rawDist, ruy = ddy / rawDist;
              for (const ax of drag3D.axes) {
                const dot = Math.abs(rux * ax.ux + ruy * ax.uy);
                if (dot > bestDot) { bestDot = dot; bestAxis = ax; }
              }
              // Strongly prefer parallel path along connected wall or cardinal X/Y (within ~38° cone: cos(38°)=0.788)!
              if (bestAxis && bestDot >= 0.78) {
                const proj = ddx * bestAxis.ux + ddy * bestAxis.uy;
                const qProj = SnapEngine.enabled ? Math.round(proj * 20) / 20 : proj;
                tx = +(drag3D.startX + bestAxis.ux * qProj).toFixed(3);
                ty = +(drag3D.startY + bestAxis.uy * qProj).toFixed(3);
                isPar = true;
                const sign = qProj >= 0 ? 1 : -1;
                stretchGuide3D = { x0: drag3D.startX, y0: drag3D.startY, x1: tx, y1: ty, ux: bestAxis.ux * sign, uy: bestAxis.uy * sign, wallH: drag3D.wallH, parallel: true };
              } else {
                tx = SnapEngine.enabled ? Math.round(rawX * 20) / 20 : rawX;
                ty = SnapEngine.enabled ? Math.round(rawY * 20) / 20 : rawY;
                stretchGuide3D = { x0: drag3D.startX, y0: drag3D.startY, x1: tx, y1: ty, ux: rux, uy: ruy, wallH: drag3D.wallH, parallel: false };
              }
            }
            ProjectStore.moveCornerTo(tx, ty);
          } else {
            ProjectStore.moveSelectedDelta(wx - drag3D.lastX, wy - drag3D.lastY);
          }
          drag3D.lastX = wx; drag3D.lastY = wy;
        }
        return;
      }
      if (e && (e.buttons===2||e.buttons===4||e.shiftKey)) {
        const rect = canvas.getBoundingClientRect();
        const sp = orbit.dist * (2 * Math.tan(23 * Math.PI / 180)) / Math.max(240, rect.height || 600);
        const sinY = Math.sin(orbit.yaw), cosY = Math.cos(orbit.yaw);
        const depthBoost = Math.min(2.2, 1 / Math.max(0.42, Math.sin(orbit.pitch)));
        orbit.tx += (-dx * cosY - dy * sinY * depthBoost) * sp;
        orbit.tz += ( dx * sinY - dy * cosY * depthBoost) * sp;
      } else { orbit.yaw-=dx*0.007; orbit.pitch=Utils.clamp(orbit.pitch+dy*0.007,0.05,1.48); }
      render(); UI.positionMiniMenu();
    },
    onSingleUp() { clearTimeout(parHold3D);
      const edit=drag3D?.edited&&['wall','wall_endpoint'].includes(ProjectStore.selected?.type)?ProjectStore.selected.id:null;
      ProjectStore.endCornerDrag();ProjectStore.endWallDrag();drag3D=null;
      if(edit) ProjectStore.finishLocalJunctions(edit);
       if (stretchGuide3D) { stretchGuide3D = null; rebuildScene(); } },
    onTap(pt) {
      if (draw3DMode) {
        const st = ProjectStore.state;
        const hit = hitPickables(pt.x, pt.y);
        let picked = null;
        if (hit && (hit.type === "wall_endpoint" || hit.type === "room_vertex")) {
          picked = { x: +hit.cx.toFixed(3), y: +(-hit.cz).toFixed(3) };
        } else {
          const { pN, rd } = screenRay(pt.x, pt.y);
          const g = Utils.rayPlaneY(pN, rd, 0.02);
          if (g) {
            const raw = { x: g[0], y: -g[2] };
            const sn = SnapEngine.findSnap(raw, draw3DStart, st.walls, 0.35, null, true);
            picked = { x: sn.x, y: sn.y };
          }
        }
        if (!picked) return;
        if (!draw3DStart) {
          draw3DStart = picked;
          rebuildScene();
          Utils.toast("🧱 1° spigolo fissato in 3D! Ora tocca il 2° spigolo per vedere l'anteprima del muro.", 2800);
        } else {
          if (Math.hypot(picked.x - draw3DStart.x, picked.y - draw3DStart.y) < 0.15) return Utils.toast("Tocca un secondo punto distinto!");
          ProjectStore.setWallPreview({
            x1: draw3DStart.x, y1: draw3DStart.y, x2: picked.x, y2: picked.y,
            wallType: "external", thickness: 0.30, height: st.roomHeight, innerSide: 1
          });
          draw3DStart = null; draw3DMode = false;
          const b3 = document.getElementById("btnDrawWall3D"); if (b3) b3.classList.remove("active");
          rebuildScene();
          Utils.toast("👁️ Anteprima 3D pronta! Verifica il lato (⇄) e premi ✓ Crea.");
        }
        return;
      }
      const hit = hitPickables(pt.x, pt.y);
      if (typeof OpeningReview !== "undefined" && OpeningReview.active && hit && hit.type === "opening") {
        OpeningReview.cycleOpening(hit.id);
        return;
      }
      if (ProjectStore.multiWallMode) {
        if (hit && (hit.type === "wall" || hit.type === "wall_endpoint")) {
          ProjectStore.toggleWallInMulti(hit.id);
          const n = ProjectStore.selectedWallIds.size;
          if (n === 2) Utils.toast("🧱 2 muri selezionati! Tocca 🔗 Unisci Vertici per unirli.", 2400);
        }
        return;
      }
      ProjectStore.setSelected(hit ? { type: hit.type, id: hit.id, vIdx: hit.vIdx, endIdx: hit.endIdx } : null, false);
    },
    onDoubleTap(pt) {
      const hit = hitPickables(pt.x, pt.y);
      if (hit) ProjectStore.setSelected({ type: hit.type, id: hit.id, vIdx: hit.vIdx, endIdx: hit.endIdx }, true); else this.onZoom(1.6);
    }
  });

  canvas.addEventListener("pointermove", e => {
    if (draw3DMode) { canvas.style.cursor = "crosshair"; return; }
    if (e.buttons !== 0) { canvas.style.cursor = (drag3D && drag3D.mode === "move_obj") ? "move" : "grabbing"; return; }
    const rect = canvas.getBoundingClientRect();
    const hit = hitPickables(e.clientX - rect.left, e.clientY - rect.top);
    canvas.style.cursor = hit ? "pointer" : "default";
  });
  canvas.addEventListener("pointerup", () => { canvas.style.cursor = draw3DMode ? "crosshair" : "default"; });
  return { canvas, initGL, resize, render, rebuildScene, update360Texture, getSelectedScreenPos,
    toggleDrawWall3D() {
      draw3DMode = !draw3DMode; draw3DStart = null;
      if (!draw3DMode) ProjectStore.setWallPreview(null);
      const b = document.getElementById("btnDrawWall3D"); if (b) b.classList.toggle("active", draw3DMode);
      const bs = document.getElementById("btnSelect3D"); if (bs) bs.classList.toggle("active", !draw3DMode && !ProjectStore.multiWallMode);
      canvas.style.cursor = draw3DMode ? "crosshair" : "default";
      if (draw3DMode && ProjectStore.multiWallMode) ProjectStore.toggleMultiWallMode(false);
      rebuildScene();
      if (draw3DMode) Utils.toast("🧱 Modalità +Muro 3D: tocca 2 spigoli (o nodi rossi) per previsualizzare il muro!", 3200);
      return draw3DMode;
    },
    setSelectMode3D() {
      draw3DMode = false; draw3DStart = null;
      ProjectStore.setWallPreview(null);
      if (ProjectStore.multiWallMode) ProjectStore.toggleMultiWallMode(false);
      const b = document.getElementById("btnDrawWall3D"); if (b) b.classList.remove("active");
      const bs = document.getElementById("btnSelect3D"); if (bs) bs.classList.add("active");
      const bj = document.getElementById("btnJoinWalls3D"); if (bj) bj.classList.remove("active");
      canvas.style.cursor = "default";
      rebuildScene();
      Utils.toast("🖱️ Seleziona 3D attivo: tocca un muro o oggetto (o 🔗 Unisci per selezionare 2 muri)");
    }, setSphereOpacity(v){sphereOpacity=v;render();}, toggleWallBases(){showWallBases=!showWallBases;render();return showWallBases;}, togglePhotoMesh(){showPhotoMesh=!showPhotoMesh;if(showPhotoMesh){buildPhotogrammetricMesh();Utils.toast("Mesh attiva!");}render();return showPhotoMesh;}, toggleOpeningLabels(){showOpeningLabels=!showOpeningLabels;render();return showOpeningLabels;}, setOpeningLabels(v){showOpeningLabels=!!v;const b=document.getElementById('btnToggle3DLabels');if(b)b.classList.toggle('active',showOpeningLabels);render();return showOpeningLabels;},
    setRoomLabels(on){showRoomLabels=!!on;document.getElementById('btn3DRoomLabels')?.classList.toggle('active',!!on);render()},
    toggleRoomLabels(){showRoomLabels=!showRoomLabels;render();return showRoomLabels;},
    setStudio,
    setWallLabels(on){ showWallLabels=!!on; const b=document.getElementById("btn3DWallLabels"); if(b) b.classList.toggle("active", showWallLabels); render(); return showWallLabels; },
    toggleWallLabels(){ return WebGL3D.setWallLabels(!showWallLabels); },
    zoomBy(f){orbit.dist=Utils.clamp(orbit.dist/f,1.2,160);render()},
    followStorey(dz){orbit.ty+=dz;rebuildScene();UI.positionMiniMenu()},
    get showFloor2DSheet() { return showFloor2DSheet; }, get showAllFloors3D() { return showAllFloors3D; }, set showAllFloors3D(v) { showAllFloors3D = !!v; rebuildScene(); },
    has2DSource() { return !!((typeof Plan2D !== "undefined" && Plan2D.bgPlan && Plan2D.bgPlan.img) || ProjectStore.dxfUnderlay); },
    syncFloor2DBtn() { const b = document.getElementById("btnFloor2D3D"); if (!b) return; const ok = WebGL3D.has2DSource(); b.disabled = !ok; if (!ok && showFloor2DSheet) { showFloor2DSheet = false; b.classList.remove("active"); } },
    setFloor2DSheet(on) { if (on && !WebGL3D.has2DSource()) { Utils.toast("ℹ️ Carica prima una planimetria catastale (PDF/JPG) o un file DXF per attivare 2D Terra"); return false; } showFloor2DSheet = !!on; const b = document.getElementById("btnFloor2D3D"); if (b) b.classList.toggle("active", showFloor2DSheet); rebuildFloor2DSheet(); render(); return showFloor2DSheet; },
    toggleFloor2DSheet() { return WebGL3D.setFloor2DSheet(!showFloor2DSheet); },
    get bgTheme3D() { return bgTheme3D; },
    setBgTheme3D(mode) {
      bgTheme3D = (mode === "light") ? "light" : "dark";
      const b = document.getElementById("btnBg3D");
      if (b) { b.textContent = bgTheme3D === "light" ? "⬜ Sfondo" : "⬛ Sfondo"; b.classList.toggle("light-on", bgTheme3D === "light"); }
      render();
      return bgTheme3D;
    },
    toggleBg3D() { return WebGL3D.setBgTheme3D(bgTheme3D === "light" ? "dark" : "light"); },
    get thermalMode3D() { return thermalMode3D; },
    setThermalMode(on) { thermalMode3D = !!on; const b = document.getElementById("btnThermal3D"); if (b) b.classList.toggle("active", thermalMode3D); const b2 = document.getElementById("btnIfcSpatial3D"); if (b2) b2.classList.toggle("active", thermalMode3D); const lg = document.getElementById("ifcLegend3D"); if (lg) { lg.classList.toggle("open", thermalMode3D); lg.style.display = thermalMode3D ? "flex" : "none"; } rebuildScene(); return thermalMode3D; }, resetCamera(){
      const st=ProjectStore.state;
      if(st.walls.length){
        let minX=1e9,maxX=-1e9,minY=1e9,maxY=-1e9;
        for(const w of st.walls){minX=Math.min(minX,w.x1,w.x2);maxX=Math.max(maxX,w.x1,w.x2);minY=Math.min(minY,w.y1,w.y2);maxY=Math.max(maxY,w.y1,w.y2);}
        const floors=showAllFloors3D?ProjectStore.getAllFloorsData():[];
        let center=1,extra=0;
        if(floors.length>1){
          const z0=Math.min(...floors.map(f=>f.elevation||0)), z1=Math.max(...floors.map(f=>(f.elevation||0)+(f.height||2.7)));
          const active=floors.find(f=>f.id===st.activeFloorId);
          center=(z0+z1)/2-(active?.elevation||0);extra=(z1-z0)*.62;
          for(const fl of floors)for(const w of fl.walls||[]){
            minX=Math.min(minX,w.x1,w.x2);maxX=Math.max(maxX,w.x1,w.x2);
            minY=Math.min(minY,w.y1,w.y2);maxY=Math.max(maxY,w.y1,w.y2);
          }
        }
        const span=Math.max(3, Math.hypot(maxX-minX, maxY-minY))+extra;
        orbit={yaw:canvas.clientWidth<600?.12:.35,pitch:canvas.clientWidth<600?1.13:1.04,dist:Utils.clamp(span*Math.max(1.18,(canvas.clientWidth<600?1.44:1.19)*canvas.clientHeight/Math.max(1,canvas.clientWidth)),4.5,140),tx:(minX+maxX)/2,ty:center,tz:-(minY+maxY)/2};
      } else { orbit={yaw:0.58,pitch:0.62,dist:8.0,tx:2.5,ty:1.0,tz:-2.0}; }
      render(); UI.positionMiniMenu();
    } };
})();

/* ============================================================================
   MODULE 8: SCHEDULES & EXPORTERS
   ============================================================================ */
