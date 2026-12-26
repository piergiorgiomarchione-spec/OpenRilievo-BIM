const WebGL3D = (() => {
  const canvas=document.getElementById("canvas3D");
  const opts={antialias:true,alpha:false,depth:true,preserveDrawingBuffer: true};
  const gl2=canvas.getContext("webgl2",opts),isGL2=!!gl2,gl=gl2||canvas.getContext("webgl",opts);
  const slotsByProgram=new WeakMap();
  function uniformSlot(context,program,key){
    let slots=slotsByProgram.get(program);
    if(!slots)slotsByProgram.set(program,slots=new Map());
    if(!slots.has(key))slots.set(key,context.getUniformLocation(program,key));
    return slots.get(key);
  }
const WebGL3D_IntegrationContract = {
  // Mapping 10-float (vecchio motore / Desktop12.ceiling) -> 12-float (nuovo WebGL2 Engine)
  upgradeLegacyTris10To12(tris10, matId = 0, pickId = 0, targetArray = [], start = 0, end = tris10.length, dz = 0) {
    for (let i = start; i + 9 < end; i += 10) {
      targetArray.push(
        tris10[i], tris10[i+1]+dz, tris10[i+2],       // x, y_up, z (= -planY)
        tris10[i+3], tris10[i+4], tris10[i+5],     // nx, ny, nz
        tris10[i+6], tris10[i+7], tris10[i+8], tris10[i+9], // r, g, b, a
        matId, pickId
      );
    }
    return targetArray;
  },

  // Mapping materiali OpenRilievo (rm.floorMat) -> matId procedurale GLSL
  floorMatToShaderId(floorMat) {
    switch (String(floorMat || "").toLowerCase()) {
      case "parquet":  return [1, [0.76, 0.60, 0.42, 1]];
      case "ceramica": return [2, [0.85, 0.89, 0.91, 1]];
      case "marmo": return [9, [0.88, 0.87, 0.84, 1]];
      case "cotto":    return [3, [0.74, 0.56, 0.46, 1]];
      default:         return [0, [0.86, 0.87, 0.88, 1]];
    }
  },

  // Lettura orientamento Nord da ProjectStore.state (compatibile con modalNorthAlert / SiteClimate)
  getNorthDeg(state) {
    const v = Number(state?.northDeg ?? state?.site?.northDeg ?? 0);
    return Number.isFinite(v) ? ((v % 360) + 360) % 360 : 0;
  },

};
const M4 = {
  create: () => new Float32Array(16),
  identity(out = new Float32Array(16)) {
    out.fill(0); out[0] = out[5] = out[10] = out[15] = 1; return out;
  },
  multiply(out, a, b) {
    const a00=a[0],a01=a[1],a02=a[2],a03=a[3],a10=a[4],a11=a[5],a12=a[6],a13=a[7],
          a20=a[8],a21=a[9],a22=a[10],a23=a[11],a30=a[12],a31=a[13],a32=a[14],a33=a[15];
    for (let i = 0; i < 4; i++) {
      const b0=b[i*4],b1=b[i*4+1],b2=b[i*4+2],b3=b[i*4+3];
      out[i*4]   = b0*a00 + b1*a10 + b2*a20 + b3*a30;
      out[i*4+1] = b0*a01 + b1*a11 + b2*a21 + b3*a31;
      out[i*4+2] = b0*a02 + b1*a12 + b2*a22 + b3*a32;
      out[i*4+3] = b0*a03 + b1*a13 + b2*a23 + b3*a33;
    }
    return out;
  },
  perspective(out, fovy, aspect, near, far) {
    const f = 1.0 / Math.tan(fovy * 0.5), nf = 1 / (near - far);
    out.fill(0);
    out[0] = f / aspect; out[5] = f;
    out[10] = (far + near) * nf; out[11] = -1;
    out[14] = 2 * far * near * nf;
    return out;
  },
  ortho(out, l, r, b, t, n, f) {
    const lr = 1 / (l - r), bt = 1 / (b - t), nf = 1 / (n - f);
    out.fill(0);
    out[0] = -2 * lr; out[5] = -2 * bt; out[10] = 2 * nf;
    out[12] = (l + r) * lr; out[13] = (t + b) * bt; out[14] = (f + n) * nf; out[15] = 1;
    return out;
  },
  lookAt(out, eye, center, up) {
    let zx = eye[0]-center[0], zy = eye[1]-center[1], zz = eye[2]-center[2];
    let len = Math.hypot(zx, zy, zz) || 1; zx/=len; zy/=len; zz/=len;
    let xx = up[1]*zz - up[2]*zy, xy = up[2]*zx - up[0]*zz, xz = up[0]*zy - up[1]*zx;
    len = Math.hypot(xx, xy, xz);
    if (len < 1e-6) { xx=1; xy=0; xz=0; } else { xx/=len; xy/=len; xz/=len; }
    const yx = zy*xz - zz*xy, yy = zz*xx - zx*xz, yz = zx*xy - zy*xx;
    out[0]=xx; out[1]=yx; out[2]=zx; out[3]=0;
    out[4]=xy; out[5]=yy; out[6]=zy; out[7]=0;
    out[8]=xz; out[9]=yz; out[10]=zz; out[11]=0;
    out[12]=-(xx*eye[0]+xy*eye[1]+xz*eye[2]);
    out[13]=-(yx*eye[0]+yy*eye[1]+yz*eye[2]);
    out[14]=-(zx*eye[0]+zy*eye[1]+zz*eye[2]);
    out[15]=1;
    return out;
  },
  project(m, x, y, z, w, h) {
    const cx = m[0]*x + m[4]*y + m[8]*z + m[12];
    const cy = m[1]*x + m[5]*y + m[9]*z + m[13];
    const cz = m[2]*x + m[6]*y + m[10]*z + m[14];
    const cw = m[3]*x + m[7]*y + m[11]*z + m[15];
    if (cw <= 0.05) return null;
    const ndcX = cx / cw, ndcY = cy / cw, ndcZ = cz / cw;
    if (ndcZ < -1 || ndcZ > 1) return null;
    return { x: (ndcX * 0.5 + 0.5) * w, y: (1.0 - (ndcY * 0.5 + 0.5)) * h, z: ndcZ };
  }
};

/* ============================================================================
   2. WEBGL2 ARCHITECTURAL SHADERS (GLSL 300 es)
   Vertex layout (12 floats = 48 bytes):
     loc 0: vec3 aPos (x, y_up, z = -planY)
     loc 1: vec3 aNor
     loc 2: vec4 aCol (r, g, b, a)
     loc 3: vec2 aMeta (x = materialId, y = pickId)
   Material IDs:
     0 = Plaster / Wall matte
     1 = Parquet wood planks (world-space procedural)
     2 = Ceramic tiles (world-space procedural)
     3 = Cotto / Balcony stone
     4 = Wood furniture / Door leaf
     5 = Metal / Frames / Sanitary glossy
     6 = Glass Fresnel (separate transparent pass)
     7 = Plaster Cut / North Accent / Matte fabric
   ============================================================================ */
const SHADERS = {
  shadowVS: `#version 300 es
    precision highp float;
    layout(location=0) in vec3 aPos;
    layout(location=1) in vec3 aNor;
    layout(location=3) in vec2 aMeta;
    uniform mat4 uLightVP;
    uniform float uClipZ;
    out float vWorldY;
    void main() {
      vec3 pos=aPos;
      if(aMeta.x==11.)pos.y=(uClipZ>aNor.x&&uClipZ<aPos.y)?uClipZ-.0002:1.e7;
      vWorldY=pos.y;
      gl_Position = uLightVP * vec4(pos, 1.0);
    }`,
  shadowFS: `#version 300 es
    precision highp float;
    in float vWorldY;
    uniform float uClipZ;
    void main() {
      if (vWorldY > uClipZ) discard;
    }`,

  gbufVS: `#version 300 es
    precision highp float;
    layout(location=0) in vec3 aPos;
    layout(location=1) in vec3 aNor;
    layout(location=3) in vec2 aMeta;
    uniform float uClipZ;
    uniform mat4 uView;
    uniform mat4 uProj;
    out vec3 vViewPos;
    out vec3 vViewNor;
    out float vWorldY;
    void main() {
      vec3 pos=aPos;
      if(aMeta.x==11.)pos.y=(uClipZ>aNor.x&&uClipZ<aPos.y)?uClipZ-.0002:1.e7;
      vWorldY=pos.y;
      vec4 vp = uView * vec4(pos, 1.0);
      vViewPos = vp.xyz;
      vViewNor = mat3(uView) * (aMeta.x==11.?vec3(0.,1.,0.):aNor);
      gl_Position = uProj * vp;
    }`,
  gbufFS: `#version 300 es
    precision highp float;
    in vec3 vViewPos;
    in vec3 vViewNor;
    in float vWorldY;
    uniform float uClipZ;
    out vec4 fragColor;
    void main() {
      if (vWorldY > uClipZ) discard;
      vec3 n = normalize(vViewNor);
      if (!gl_FrontFacing) n = -n;
      // Pack view normal (octahedral/simple) in RGB and linear depth (-viewZ) in A
      fragColor = vec4(n * 0.5 + 0.5, -vViewPos.z);
    }`,

  quadVS: `#version 300 es
    precision highp float;
    out vec2 vUV;
    void main() {
      vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
      vUV = p;
      gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
    }`,

  ssaoFS: `#version 300 es
    precision highp float;
    in vec2 vUV;
    uniform sampler2D uGBuf;
    uniform mat4 uProj;
    uniform vec2 uInvProjScale;
    uniform vec2 uResolution;
    uniform vec3 uSamples[16];
    out vec4 fragColor;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    vec3 reconstructViewPos(vec2 uv, float linDepth) {
      vec2 ndc = uv * 2.0 - 1.0;
      return vec3(ndc * uInvProjScale * linDepth, -linDepth);
    }

    void main() {
      vec4 g = texture(uGBuf, vUV);
      float depth = g.a;
      if (depth <= 0.001) { fragColor = vec4(1.0); return; }
      vec3 pos = reconstructViewPos(vUV, depth);
      vec3 nor = normalize(g.rgb * 2.0 - 1.0);

      float ang = hash12(gl_FragCoord.xy) * 6.2831853;
      vec3 randVec = vec3(cos(ang), sin(ang), 0.0);
      vec3 tangent = normalize(randVec - nor * dot(randVec, nor));
      vec3 bitangent = cross(nor, tangent);
      mat3 TBN = mat3(tangent, bitangent, nor);

      float radius = 0.42;
      float bias = 0.025;
      float occ = 0.0;
      for (int i = 0; i < 16; i++) {
        vec3 sPos = pos + (TBN * uSamples[i]) * radius;
        vec4 off = uProj * vec4(sPos, 1.0);
        vec2 sUV = (off.xy / off.w) * 0.5 + 0.5;
        if (sUV.x < 0.0 || sUV.x > 1.0 || sUV.y < 0.0 || sUV.y > 1.0) continue;
        float sDepth = texture(uGBuf, sUV).a;
        if (sDepth <= 0.001) continue;
        float rangeCheck = smoothstep(0.0, 1.0, radius / max(abs(depth - sDepth), 0.0001));
        occ += (sDepth <= (-sPos.z - bias) ? 1.0 : 0.0) * rangeCheck;
      }
      float ao = 1.0 - (occ / 16.0);
      ao = pow(clamp(ao, 0.0, 1.0), 1.45);
      fragColor = vec4(ao, ao, ao, 1.0);
    }`,

  blurFS: `#version 300 es
    precision highp float;
    in vec2 vUV;
    uniform sampler2D uTex;
    uniform sampler2D uGBuf;
    uniform vec2 uDir;
    out vec4 fragColor;
    void main() {
      float centerD = texture(uGBuf, vUV).a;
      if (centerD <= 0.001) { fragColor = vec4(1.0); return; }
      float sum = 0.0, wsum = 0.0;
      const float w[5] = float[5](0.227027, 0.1945946, 0.1216216, 0.054054, 0.016216);
      for (int i = -4; i <= 4; i++) {
        vec2 uv = vUV + uDir * float(i);
        float d = texture(uGBuf, uv).a;
        float depthWeight = exp(-abs(d - centerD) * 4.5);
        float weight = w[abs(i)] * depthWeight;
        sum += texture(uTex, uv).r * weight;
        wsum += weight;
      }
      float v = wsum > 0.0001 ? sum / wsum : 1.0;
      fragColor = vec4(v, v, v, 1.0);
    }`,

  mainVS: `#version 300 es
    precision highp float;
    layout(location=0) in vec3 aPos;
    layout(location=1) in vec3 aNor;
    layout(location=2) in vec4 aCol;
    layout(location=3) in vec2 aMeta;
    uniform mat4 uVP;
    uniform float uClipZ;
    uniform mat4 uLightVP;
    out vec3 vWorldPos;
    out vec3 vNor;
    out vec4 vCol;
    out vec2 vMeta;
    out vec4 vLightPos;
    void main() {
      vec3 pos=aPos;
      if(aMeta.x==11. && uClipZ>aNor.x && uClipZ<aPos.y)pos.y=uClipZ-.0002;
      else if(aMeta.x==11.)pos.y=1.e7;
      vWorldPos = pos;
      vNor = aNor;
      vCol = aCol;
      vMeta = aMeta;
      vLightPos = uLightVP * vec4(aPos, 1.0);
      gl_Position = uVP * vec4(pos, 1.0);
    }`,

  mainFS: `#version 300 es
    precision highp float;
    in vec3 vWorldPos;
    in vec3 vNor;
    in vec4 vCol;
    in vec2 vMeta;
    in vec4 vLightPos;

    uniform vec3 uCamPos;
    uniform vec3 uSunDir;
    uniform vec3 uSunColor;
    uniform vec3 uSkyColor;
    uniform vec3 uGroundColor;
    uniform float uClipZ;
    uniform int uRenderMode; // 0=Render, 1=Clay, 2=Technical
    uniform int uUseSSAO;
    uniform int uUseShadow;
    uniform float uSelectedId;
    uniform vec2 uViewport;
    uniform sampler2D uShadowMap;
    uniform sampler2D uSSAOTex;

    out vec4 fragColor;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    // Rovere. Rumore continuo orientato secondo l'asse del singolo pezzo.
    float oakNoise(vec2 uv) {
      vec2 i=floor(uv), f=fract(uv);
      f=f*f*(3.-2.*f);
      return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),
                 mix(hash21(i+vec2(0.,1.)),hash21(i+vec2(1.)),f.x),f.y)-.5;
    }
    float oakVeins(vec2 uv, float footprint) {
      float bend=oakNoise(uv*vec2(4.5,1.3));
      float u=uv.x+.069*bend+.003*oakNoise(uv*vec2(19.,3.));
      vec2 q=vec2(u,uv.y);
      float broad=oakNoise(q*vec2(17.,1.75));
      float fibres=oakNoise(q*vec2(95.,3.4))*(1.-smoothstep(.004,.019,footprint));
      float pores=oakNoise(q*vec2(370.,21.))*(1.-smoothstep(.0012,.006,footprint));
      float rings=sin(144.*u+4.4*broad+4.*bend+1.2*uv.y);
      float arch=pow(max(0.,rings),5.)*(1.-smoothstep(.002,.011,footprint));
      return .048*broad+.034*fibres+.043*pores+.029*bend-.027*arch;
    }

    float calcShadow(vec4 lp, vec3 N, vec3 L) {
      if (uUseShadow == 0) return 1.0;
      vec3 proj = lp.xyz / lp.w * 0.5 + 0.5;
      if (proj.z > 0.999 || proj.x < 0.0 || proj.x > 1.0 || proj.y < 0.0 || proj.y > 1.0) return 1.0;
      float ndotl = max(dot(N, L), 0.0);
      float bias = max(0.0018 * (1.0 - ndotl), 0.00055);
      vec2 texel = vec2(1.0 / 2048.0);
      float lit = 0.0;
      for (int x = -2; x <= 2; x++) {
        for (int y = -2; y <= 2; y++) {
          float pcfDepth = texture(uShadowMap, proj.xy + vec2(x, y) * texel * 1.15).r;
          lit += (proj.z - bias <= pcfDepth) ? 1.0 : 0.0;
        }
      }
      return lit / 25.0;
    }

    vec3 acesToneMap(vec3 x) {
      const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
      return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
    }

    void main() {
      if (vWorldPos.y > uClipZ) discard;
      vec3 N = normalize(vNor);
      if (!gl_FrontFacing) N = -N;
      vec3 V = normalize(uCamPos - vWorldPos);
      vec3 L = normalize(uSunDir);
      vec3 H = normalize(L + V);

      int matId = int(vMeta.x + 0.5);
      bool isMeasured=matId>=20;
      if(isMeasured)matId-=20;
      if (matId==11) {
        vec2 uv=vNor.yz;
        vec2 px=min(uv,1.0-uv)/max(fwidth(uv),vec2(.00001));
        float rim=1.0-smoothstep(1.45,2.4,min(px.x,px.y));
        fragColor=vec4(mix(vCol.rgb,vec3(.99,.10,.135),rim),1.0);return;
      }
      if (uRenderMode==3 || matId==8 || matId==13) {fragColor = vCol;return;}
      vec3 baseCol = vCol.rgb;
      float roughness = 0.78;
      float metallic = 0.0;

      // Procedural world-space architectural materials (Render mode)
      if (uRenderMode == 0) {
        if (matId == 0) {
          // Subtle matte plaster grain
          float gr = (hash21(floor(vWorldPos.xz * 28.0 + vWorldPos.y * 28.0)) - 0.5) * 0.025;
          baseCol += gr;
          roughness = 0.88;
        } else if (matId == 1) {
          vec2 uv=vWorldPos.xz;
          vec2 px=max(fwidth(uv),vec2(.0001));
          float row=floor(uv.y/.174);
          float stepX=1.08+.48*hash21(vec2(row,4.7));
          float u=uv.x+stepX*hash21(vec2(9.4,row));
          vec2 board=vec2(floor(u/stepX),row);
          float seed=hash21(board+vec2(3.2,1.8));
          vec2 f=fract(vec2(u/stepX,uv.y/.174));
          vec2 edge=min(f,1.-f)*vec2(stepX,.174);
          vec2 seam=(1.-smoothstep(vec2(0.),px+.0013,edge))*min(vec2(1.),vec2(.0016)/px);
          float grain=oakVeins(vec2(uv.y+seed*9.,uv.x+seed*17.),px.y);
          vec3 tone=mix(vec3(.586,.439,.315),vec3(.746,.614,.469),seed*.8+.1);
          baseCol=(tone+grain*vec3(1.,.94,.76))*(1.-.24*max(seam.x,seam.y));
          roughness=.54+.08*seed;
        } else if (matId == 2) {
          // Ceramic tiles 40x40cm with grout
          vec2 t = fract(vWorldPos.xz / 0.40);
          float grout = smoothstep(0.012, 0.028, t.x) * smoothstep(0.012, 0.028, t.y) *
                        smoothstep(0.012, 0.028, 1.0 - t.x) * smoothstep(0.012, 0.028, 1.0 - t.y);
          float tileVar = (hash21(floor(vWorldPos.xz / 0.40)) - 0.5) * 0.03;
          baseCol = mix(baseCol * 0.72, baseCol + tileVar, grout);
          roughness = mix(0.85, 0.28, grout);
        } else if (matId == 3) {
          // Balcony outdoor cotto / stone pavers 30x30cm
          vec2 t = fract(vWorldPos.xz / 0.30);
          float grout = smoothstep(0.018, 0.038, t.x) * smoothstep(0.018, 0.038, t.y);
          float tv = (hash21(floor(vWorldPos.xz / 0.30)) - 0.5) * 0.055;
          baseCol = mix(baseCol * 0.65, baseCol + tv, grout);
          roughness = 0.76;
        } else if (matId == 9) {
          vec2 uv=vWorldPos.xz;
          float vein=sin(uv.x*6.2 + uv.y*2.7 + sin(uv.y*5.0+uv.x)*.55 + .12*sin(uv.x*18.0+uv.y*13.0));
          baseCol-=vec3(.17)*smoothstep(.85,1.,vein);
          roughness=.24;
        } else if (matId == 10 || matId == 12) {
          vec2 axis=vec2(-N.z,N.x);
          float u=dot(vWorldPos.xz,axis);
          vec2 q=abs(N.y)>.8?vWorldPos.xz:vec2(u,vWorldPos.y);
          if(matId==12)q=q.yx+vec2(1.47,3.8);
          float grain=oakVeins(q,fwidth(q.x));
          baseCol+=vec3(1.,.93,.84)*grain*.86;
          roughness=.58;
        } else if(matId==14){
          vec2 uv=vec2(vWorldPos.x+.68*vWorldPos.z,vWorldPos.y+.83*vWorldPos.z);
          float detail=1.-smoothstep(.001,.006,length(fwidth(uv)));
          float weave=sin(uv.x*1280.)*sin(uv.y*1230.);
          baseCol*=1.+.105*(oakNoise(uv*86.)-.5)+detail*(.060*weave+.18*(oakNoise(uv*305.)-.5));
          roughness=.98;
        } else if (matId == 4) {
          // Wood furniture / doors
          float grain = sin(vWorldPos.x * 24.0 + vWorldPos.y * 14.0 + vWorldPos.z * 24.0) * 0.02;
          baseCol += grain;
          roughness = 0.52;
        } else if (matId == 5) {
          // Metal / frames / glossy ceramic sanitary
          roughness = 0.22;
          metallic = 0.25;
        }
      } else if (uRenderMode == 1) {
        // Architectural Studio Clay (Plastico Bianco)
        baseCol = (matId == 7) ? vCol.rgb : vec3(0.92, 0.915, 0.90);
        roughness = 0.86;
        metallic = 0.0;
      } else {
        // Technical BIM mode
        baseCol = mix(vec3(0.78, 0.85, 0.91), vCol.rgb, 0.40);
        if(matId==0)baseCol=abs(N.y)>.94?vec3(.32,.43,.54):vec3(.66,.76,.84);
        if(matId>=1 && matId<=3)baseCol=vec3(.86,.91,.94);
        roughness = 0.90;
      }

      // Highlight section-cut rim cleanly
      if (abs(vWorldPos.y - uClipZ) < 0.012 && abs(vNor.y)<.2) {
        fragColor=vec4(.93,.045,.09,1.);return;
      }

      // Convert baseCol to linear
      vec3 albedo = pow(max(baseCol, vec3(0.0)), vec3(2.2));

      // SSAO lookup
      float ao = 1.0;
      if (uUseSSAO == 1) {
        vec2 screenUV = gl_FragCoord.xy / uViewport;
        ao = texture(uSSAOTex, screenUV).r;
      }

      // Hemisphere IBL + Directional Sun + Blinn-GGX Specular
      float ndotl = max(dot(N, L), 0.0);
      float shadow = calcShadow(vLightPos, N, L);
      float hemi = N.y * 0.5 + 0.5;
      vec3 ambient = mix(uGroundColor, uSkyColor, hemi) * 0.68 * ao;

      // Secondary cool fill light opposite sun for architectural legibility
      vec3 Lfill = normalize(vec3(-L.x, 0.55, -L.z));
      float fill = max(dot(N, Lfill), 0.0) * 0.20 * ao;

      // Specular (simplified GGX-like PBR)
      float ndoth = max(dot(N, H), 0.0);
      float specExp = mix(140.0, 10.0, roughness * roughness);
      float specNorm = (specExp + 8.0) / 25.1327;
      vec3 F0 = mix(vec3(0.04), albedo, metallic);
      float fres = pow(1.0 - max(dot(H, V), 0.0), 5.0);
      vec3 F = F0 + (1.0 - F0) * fres;
      vec3 spec = F * pow(ndoth, specExp) * specNorm * 0.16 * (1.0 - roughness * 0.7);

      vec3 diffuse = albedo * (1.0 - metallic);
      vec3 color = diffuse * (ambient + uSunColor * (ndotl * shadow * 1.15) + uSkyColor * fill)
                 + spec * uSunColor * ndotl * shadow;

      // Selection rim highlight
      if (uSelectedId > 0.5 && abs(vMeta.y - uSelectedId) < 0.5) {
        float rim = pow(1.0 - max(dot(N, V), 0.0), 2.2);
        color = mix(color, vec3(0.05, 0.65, 1.0), (matId==10||matId==12) ? .018+rim*.18 : .22+rim*.35);
      }

      if(isMeasured)color=mix(color,vec3(.012,.43,.33),.68);
      // ACES Filmic + sRGB gamma
      color = acesToneMap(color);
      color = pow(color, vec3(1.0 / 2.2));
      fragColor = vec4(color, vCol.a);
    }`,

  glassFS: `#version 300 es
    precision highp float;
    in vec3 vWorldPos;
    in vec3 vNor;
    in vec4 vCol;
    in vec2 vMeta;
    uniform vec3 uCamPos;
    uniform vec3 uSunDir;
    uniform vec3 uSkyColor;
    uniform float uClipZ;
    uniform float uSelectedId;
    out vec4 fragColor;
    void main() {
      if (vWorldPos.y > uClipZ) discard;
      vec3 N = normalize(vNor);
      if (!gl_FrontFacing) N = -N;
      vec3 V = normalize(uCamPos - vWorldPos);
      vec3 L = normalize(uSunDir);
      vec3 H = normalize(L + V);
      float ndotv = max(dot(N, V), 0.0);
      if (abs(vMeta.x-6.0)>.5) {fragColor = vCol;return;}
      float fresnel = 0.12 + 0.75 * pow(1.0 - ndotv, 3.2);
      float spec = pow(max(dot(N, H), 0.0), 96.0) * 1.15;
      vec3 col = mix(vCol.rgb * 0.75, uSkyColor * 1.15, fresnel) + vec3(spec);
      if (uSelectedId > 0.5 && abs(vMeta.y - uSelectedId) < 0.5) {
        col = mix(col, vec3(0.1, 0.75, 1.0), 0.35);
      }
      fragColor = vec4(clamp(col, 0.0, 1.0), clamp(0.24 + fresnel * 0.48, 0.22, 0.78));
    }`,

  lineVS: `#version 300 es
    precision highp float;
    layout(location=0) in vec3 aPos;
    layout(location=1) in vec4 aCol;
    uniform mat4 uVP;
    out vec4 vCol;
    out float vWorldY;
    void main() {
      vCol = aCol;
      vWorldY = aPos.y;
      vec4 p = uVP * vec4(aPos, 1.0);
      p.z -= 0.00045 * p.w; // slight bias against z-fighting
      gl_Position = p;
    }`,
  lineFS: `#version 300 es
    precision highp float;
    in vec4 vCol;
    in float vWorldY;
    uniform float uClipZ;
    out vec4 fragColor;
    void main() {
      if (vWorldY > uClipZ + 0.004) discard;
      fragColor = vCol;
    }`,

  pickVS: `#version 300 es
    precision highp float;
    layout(location=0) in vec3 aPos;
    layout(location=1) in vec3 aNor;
    layout(location=3) in vec2 aMeta;
    uniform mat4 uVP;
    uniform float uClipZ;
    out float vPickId;
    out float vWorldY;
    void main() {
      vec3 pos=aPos;
      if(aMeta.x==11. && uClipZ>aNor.x && uClipZ<aPos.y)pos.y=uClipZ-.0002;
      else if(aMeta.x==11.)pos.y=1.e7;
      vPickId = aMeta.y;
      vWorldY = pos.y;
      gl_Position = uVP * vec4(pos, 1.0);
    }`,
  pickFS: `#version 300 es
    precision highp float;
    in float vPickId;
    in float vWorldY;
    uniform float uClipZ;
    out vec4 fragColor;
    void main() {
      if (vWorldY > uClipZ) discard;
      if(vPickId < .5) discard;
      int id = int(vPickId + 0.5);
      float r = float(id & 255) / 255.0;
      float g = float((id >> 8) & 255) / 255.0;
      float b = float((id >> 16) & 255) / 255.0;
      fragColor = vec4(r, g, b, 1.0);
    }`
};
class ArchitecturalWebGL2Engine {
  constructor(canvas) {
    this.canvas=canvas;
    this.gl=gl;
    if (!this.gl) throw new Error("WebGL2 non supportato dal browser.");
    this.extFloat = this.gl.getExtension("EXT_color_buffer_float");

    this.state = {
      renderMode: 0, hour: 10.5, northDeg: 0, clipZ: 3.20,
      useSSAO: true, useShadow: true, showEdges: true,
      darkBg: false, selectedId: 0
    };
    this.lightVP = M4.create();

    this.initPrograms();
    this.initSSAOKernel();
    this.initShadowResources();
    this.initScreenFBOs(1, 1);
    this.initBuffers();
  }
  compile(type, src) {
    const gl = this.gl, sh = gl.createShader(type);
    gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(sh));
    }
    return sh;
  }

  link(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    gl.attachShader(p, this.compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, this.compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    gl.getAttachedShaders(p).forEach(sh=>gl.deleteShader(sh));
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(p));
    }
    return p;
  }

  initPrograms() {
    this.progShadow = this.link(SHADERS.shadowVS, SHADERS.shadowFS);
    this.progGBuf   = this.link(SHADERS.gbufVS,   SHADERS.gbufFS);
    this.progSSAO   = this.link(SHADERS.quadVS,   SHADERS.ssaoFS);
    this.progBlur   = this.link(SHADERS.quadVS,   SHADERS.blurFS);
    this.progMain   = this.link(SHADERS.mainVS,   SHADERS.mainFS);
    this.progGlass  = this.link(SHADERS.mainVS,   SHADERS.glassFS);
    this.progLines  = this.link(SHADERS.lineVS,   SHADERS.lineFS);
    this.progPick   = this.link(SHADERS.pickVS,   SHADERS.pickFS);
    this.emptyVao   = this.gl.createVertexArray();
  }

  initSSAOKernel() {
    const k = [];
    let seed = 42;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    for (let i = 0; i < 16; i++) {
      let x = rand() * 2 - 1, y = rand() * 2 - 1, z = rand() * 0.85 + 0.15;
      const len = Math.hypot(x, y, z) || 1;
      let sc = i / 16; sc = 0.15 + 0.85 * sc * sc;
      k.push((x/len)*sc, (y/len)*sc, (z/len)*sc);
    }
    this.ssaoSamples = new Float32Array(k);
  }

  initShadowResources() {
    const gl = this.gl;
    this.shadowSize = 2048;
    this.shadowTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, this.shadowSize, this.shadowSize, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    this.shadowFBO = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFBO);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
    gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    this.checkTarget();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  checkTarget(){
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)
      throw Error("Framebuffer 3D incompleto");
  }
  mkColorTex(w, h, internalFmt, fmt, type, filter) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, internalFmt, w, h, 0, fmt, type, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  initScreenFBOs(w, h) {
    const gl = this.gl;
    this.fboW = Math.max(1, w); this.fboH = Math.max(1, h);
    const halfW = Math.max(1, Math.floor(this.fboW * 0.65));
    const halfH = Math.max(1, Math.floor(this.fboH * 0.65));
    this.ssaoW = halfW; this.ssaoH = halfH;

    // Clean previous
    ["gbufFBO","ssaoFBO","blurHFBO","blurVFBO","pickFBO"].forEach(k => { if (this[k]) gl.deleteFramebuffer(this[k]); });
    ["gbufTex","ssaoTex","blurHTex","blurVTex","pickTex"].forEach(k => { if (this[k]) gl.deleteTexture(this[k]); });
    ["gbufDepth","pickDepth"].forEach(k => { if (this[k]) gl.deleteRenderbuffer(this[k]); });

    // G-Buffer (Half-float if supported, else RGBA8 fallback)
    const gInternal = this.extFloat ? gl.RGBA16F : gl.RGBA8;
    const gType = this.extFloat ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
    this.gbufTex = this.mkColorTex(halfW, halfH, gInternal, gl.RGBA, gType, gl.NEAREST);
    this.gbufDepth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.gbufDepth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, halfW, halfH);
    this.gbufFBO = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.gbufFBO);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.gbufTex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.gbufDepth);this.checkTarget();

    // SSAO + Separable Bilateral Blur FBOs
    const mkPass = () => {
      const tex = this.mkColorTex(halfW, halfH, gl.R8, gl.RED, gl.UNSIGNED_BYTE, gl.LINEAR);
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      this.checkTarget();return [fbo, tex];
    };
    [this.ssaoFBO, this.ssaoTex] = mkPass();
    [this.blurHFBO, this.blurHTex] = mkPass();
    [this.blurVFBO, this.blurVTex] = mkPass();

    // Pick FBO
    this.pickTex = this.mkColorTex(this.fboW, this.fboH, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST);
    this.pickDepth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.pickDepth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, this.fboW, this.fboH);
    this.pickFBO = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.pickFBO);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.pickTex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.pickDepth);this.checkTarget();

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  initBuffers() {
    const gl = this.gl;
    const mkMeshVAO = () => {
      const vao = gl.createVertexArray(), vbo = gl.createBuffer();
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      const stride = 12 * 4;
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, stride, 24);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, stride, 40);
      gl.bindVertexArray(null);
      return { vao, vbo, count: 0 };
    };
    this.meshOpaque = mkMeshVAO();
    this.meshGlass  = mkMeshVAO();

    const lVao = gl.createVertexArray(), lVbo = gl.createBuffer();
    gl.bindVertexArray(lVao); gl.bindBuffer(gl.ARRAY_BUFFER, lVbo);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 7 * 4, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 7 * 4, 12);
    gl.bindVertexArray(null);
    this.meshLines = { vao: lVao, vbo: lVbo, count: 0 };
  }


  upload(g) {
    this.pickMap = g.pickMap; this.fixedLines=g.lines.length/7;
    append(g.lines,g.edges);
    this.bounds = g.bounds;
    this.shadowKey = null;
    const upload = (slot, data, floatsPerVtx) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, slot.vbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      slot.count = data.length / floatsPerVtx;
    };
    upload(this.meshOpaque, g.opaque, 12);
    upload(this.meshGlass,  g.glass,  12);
    upload(this.meshLines,  g.lines,  7);
  }
  getSunVector() {
    // Solar altitude & azimuth synced with North orientation
    const h = this.state.hour;
    const t = (h - 6.0) / 12.0; // 0 at sunrise, 0.5 at solar noon, 1 at sunset
    const alt = Math.max(0.18, Math.sin(Math.max(0.05, Math.min(0.95, t)) * Math.PI) * 1.15);
    // Azimuth from East -> South -> West, rotated by northDeg
    const azGeo = Math.PI * 0.5 + t * Math.PI + (this.state.northDeg * Math.PI) / 180;
    const sx = Math.sin(azGeo) * Math.cos(alt);
    const sy = Math.sin(alt);
    const sz = -Math.cos(azGeo) * Math.cos(alt);
    return [sx, sy, sz];
  }


  render(vp,view,projection,eye) {
    const gl=this.gl, W=canvas.width, H=canvas.height, st=this.state;
    if(this.fboW!==W||this.fboH!==H) this.initScreenFBOs(W,H);
    this.vp=vp;this.view=view;this.proj=projection;
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    const sunDir=this.getSunVector(), {center,radius:r}=this.bounds;
    const lightEye=center.map((v,i)=>v+sunDir[i]*r*2);
    M4.multiply(this.lightVP,M4.ortho(M4.create(),-r,r,-r,r,.1,4*r),M4.lookAt(M4.create(),lightEye,center,[0,1,0]));
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.disable(gl.CULL_FACE);

    // PASS 1: Shadow Map
    const key=[st.hour,st.northDeg,st.clipZ].join("/");
    if (st.useShadow && key!==this.shadowKey) {
      this.shadowKey=key;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFBO);
      gl.viewport(0, 0, this.shadowSize, this.shadowSize);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(2.0, 4.0);
      gl.useProgram(this.progShadow);
      gl.uniformMatrix4fv(uniformSlot(gl,this.progShadow, "uLightVP"), false, this.lightVP);
      gl.uniform1f(uniformSlot(gl,this.progShadow, "uClipZ"), st.clipZ);
      gl.bindVertexArray(this.meshOpaque.vao);
      gl.drawArrays(gl.TRIANGLES, 0, this.meshOpaque.count);
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }

    // PASS 2, 3, 4: G-Buffer + SSAO + Bilateral Blur
    if (st.useSSAO && this.extFloat) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.gbufFBO);
      gl.viewport(0, 0, this.ssaoW, this.ssaoH);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(this.progGBuf);
      gl.uniformMatrix4fv(uniformSlot(gl,this.progGBuf, "uView"), false, this.view);
      gl.uniformMatrix4fv(uniformSlot(gl,this.progGBuf, "uProj"), false, this.proj);
      gl.uniform1f(uniformSlot(gl,this.progGBuf, "uClipZ"), st.clipZ);
      gl.bindVertexArray(this.meshOpaque.vao);
      gl.drawArrays(gl.TRIANGLES, 0, this.meshOpaque.count);

      // SSAO
      gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.ssaoFBO);
      gl.useProgram(this.progSSAO);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.gbufTex);
      gl.uniform1i(uniformSlot(gl,this.progSSAO, "uGBuf"), 0);
      gl.uniformMatrix4fv(uniformSlot(gl,this.progSSAO, "uProj"), false, this.proj);
      gl.uniform2f(uniformSlot(gl,this.progSSAO, "uInvProjScale"), 1.0 / this.proj[0], 1.0 / this.proj[5]);
      gl.uniform2f(uniformSlot(gl,this.progSSAO, "uResolution"), this.ssaoW, this.ssaoH);
      gl.uniform3fv(uniformSlot(gl,this.progSSAO, "uSamples"), this.ssaoSamples);
      gl.bindVertexArray(this.emptyVao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // Blur H
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.blurHFBO);
      gl.useProgram(this.progBlur);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.ssaoTex);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.gbufTex);
      gl.uniform1i(uniformSlot(gl,this.progBlur, "uTex"), 0);
      gl.uniform1i(uniformSlot(gl,this.progBlur, "uGBuf"), 1);
      gl.uniform2f(uniformSlot(gl,this.progBlur, "uDir"), 1.0 / this.ssaoW, 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // Blur V
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.blurVFBO);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.blurHTex);
      gl.uniform2f(uniformSlot(gl,this.progBlur, "uDir"), 0.0, 1.0 / this.ssaoH);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST);
    }

    // PASS 5: Main Architectural Render
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    if(st.renderMode===3)gl.clearColor(.93,.945,.965,1);
    else if (st.darkBg) gl.clearColor(0.08, 0.11, 0.16, 1.0);
    else           gl.clearColor(1, 1, 1, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const warmFactor = Math.max(0, 1.0 - sunDir[1] * 1.35);
    const sunCol = studio ? [.74,.74,.74] : [1.0, 0.96 - warmFactor * 0.16, 0.90 - warmFactor * 0.30];
    const skyCol = studio ? [0.98,0.98,1.0] : st.darkBg ? [0.55, 0.70, 0.90] : [0.78, 0.88, 1.0];
    const grdCol = st.darkBg ? [0.22, 0.24, 0.28] : [0.62, 0.58, 0.54];

    gl.useProgram(this.progMain);
    gl.uniformMatrix4fv(uniformSlot(gl,this.progMain, "uVP"), false, this.vp);
    gl.uniformMatrix4fv(uniformSlot(gl,this.progMain, "uLightVP"), false, this.lightVP);
    gl.uniform3fv(uniformSlot(gl,this.progMain, "uCamPos"), eye);
    gl.uniform3fv(uniformSlot(gl,this.progMain, "uSunDir"), sunDir);
    gl.uniform3fv(uniformSlot(gl,this.progMain, "uSunColor"), sunCol);
    gl.uniform3fv(uniformSlot(gl,this.progMain, "uSkyColor"), skyCol);
    gl.uniform3fv(uniformSlot(gl,this.progMain, "uGroundColor"), grdCol);
    gl.uniform1f(uniformSlot(gl,this.progMain, "uClipZ"), st.clipZ);
    gl.uniform1i(uniformSlot(gl,this.progMain, "uRenderMode"), st.renderMode);
    gl.uniform1i(uniformSlot(gl,this.progMain, "uUseSSAO"), (st.useSSAO && this.extFloat) ? 1 : 0);
    gl.uniform1i(uniformSlot(gl,this.progMain, "uUseShadow"), st.useShadow ? 1 : 0);
    gl.uniform1f(uniformSlot(gl,this.progMain, "uSelectedId"), st.selectedId);
    gl.uniform2f(uniformSlot(gl,this.progMain, "uViewport"), W, H);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.uniform1i(uniformSlot(gl,this.progMain, "uShadowMap"), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.blurVTex);
    gl.uniform1i(uniformSlot(gl,this.progMain, "uSSAOTex"), 1);

    gl.bindVertexArray(this.meshOpaque.vao);
    gl.drawArrays(gl.TRIANGLES, 0, this.meshOpaque.count);

    // Architectural Lines & CAD Sheet
    if (this.meshLines.count) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(this.progLines);
      gl.uniformMatrix4fv(uniformSlot(gl,this.progLines, "uVP"), false, this.vp);
      gl.uniform1f(uniformSlot(gl,this.progLines, "uClipZ"), st.clipZ);
      gl.bindVertexArray(this.meshLines.vao);
      gl.drawArrays(gl.LINES, 0, st.showEdges ? this.meshLines.count : this.fixedLines);
      gl.disable(gl.BLEND);
    }

    // Transparent Fresnel Glass Pass
    if (this.meshGlass.count > 0) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.useProgram(this.progGlass);
      gl.uniformMatrix4fv(uniformSlot(gl,this.progGlass, "uVP"), false, this.vp);
      gl.uniform3fv(uniformSlot(gl,this.progGlass, "uCamPos"), eye);
      gl.uniform3fv(uniformSlot(gl,this.progGlass, "uSunDir"), sunDir);
      gl.uniform3fv(uniformSlot(gl,this.progGlass, "uSkyColor"), skyCol);
      gl.uniform1f(uniformSlot(gl,this.progGlass, "uClipZ"), st.clipZ);
      gl.uniform1f(uniformSlot(gl,this.progGlass, "uSelectedId"), st.selectedId);
      gl.bindVertexArray(this.meshGlass.vao);
      gl.drawArrays(gl.TRIANGLES, 0, this.meshGlass.count);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }


    gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE0);
    gl.enable(gl.BLEND);
  }
  // PASS 6: GPU ID-Buffer Picking
  pickAt(clientX, clientY) {
    const gl = this.gl, rect = this.canvas.getBoundingClientRect();
    const dpr = this.canvas.width / Math.max(1, rect.width);
    const px = Math.floor((clientX - rect.left) * dpr);
    const py = this.canvas.height - 1 - Math.floor((clientY - rect.top) * this.canvas.height/Math.max(1,rect.height));
    if (px < 0 || py < 0 || px >= this.canvas.width || py >= this.canvas.height) return 0;

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.pickFBO);
    gl.disable(gl.DITHER); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.SCISSOR_TEST);gl.scissor(px,py,1,1);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.progPick);
    gl.uniformMatrix4fv(uniformSlot(gl,this.progPick, "uVP"), false, this.vp);
    gl.uniform1f(uniformSlot(gl,this.progPick, "uClipZ"), this.state.clipZ);

    gl.bindVertexArray(this.meshOpaque.vao);
    gl.drawArrays(gl.TRIANGLES, 0, this.meshOpaque.count);
    gl.bindVertexArray(this.meshGlass.vao);
    gl.drawArrays(gl.TRIANGLES, 0, this.meshGlass.count);

    const out = new Uint8Array(4);
    gl.readPixels(px, py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, out);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindVertexArray(null); gl.disable(gl.SCISSOR_TEST); gl.enable(gl.DITHER); gl.enable(gl.BLEND);
    return out[0] + (out[1] << 8) + (out[2] << 16);
  }

}
  // Geometry is built once per model change. Camera, light and cut move independently.
  const el3 = id=>document.getElementById(id);
  const {upgradeLegacyTris10To12,floorMatToShaderId,getNorthDeg}=WebGL3D_IntegrationContract;
  const prefs={mode:0,hour:10.5,cut:null,ao:true,shadow:true,gap:0};
  let engine=null, initialized=false, layout3=null, lastIndex=null;
  function append(out,a){for(let i=0;i<a.length;i++)out.push(a[i])}
  function storeys(){
    const st=ProjectStore.state, fs=ProjectStore.getAllFloorsData();
    const list=showAllFloors3D?fs:fs.filter(f=>f.id===st.activeFloorId);
    let zBase=0;
    const levels=list.map((f,i)=>{
      const h=Number(f.height)||2.7;
      const base=Number.isFinite(f.elevation)?f.elevation:zBase;
      zBase=base+h;
      return {f,base,height:(f.walls||[]).reduce((a,w)=>Math.max(a,+w.height||0),h)};
    }).sort((a,b)=>a.base-b.base);
    const index=Math.max(0,levels.findIndex(l=>l.f.id===st.activeFloorId));
    const gap=engine?prefs.gap:0;
    const bottom=levels[0].base;
    levels.forEach((v,i)=>{v.z=v.base-bottom+i*gap});
    const origin=levels[index].z;
    const height=Math.ceil(Math.max(...levels.map(l=>l.z+l.height))*100)/100;
    return {levels,origin,index,height};
  }
  function markGeometry(g,active,dz,tris,transTris) {
    // Each run carries the same picking ID in all render passes, including ceilings.
    let a=0,b=0,id=0,mat=0;
    function flush(src,from,transparent){
      for(let j=from;j<src.length;j+=30){
        const alpha=src[j+9];
        const glass=!transparent && !thermalMode3D && alpha<.65 && src[j+8]>src[j+6];
        const out=transparent||glass||alpha<.9?g.glass:g.opaque;
        upgradeLegacyTris10To12(src,glass?6:mat,id,out,j,j+30,dz);
      }
    }
    function mark(type,obj,m=0,endIdx){
      flush(tris,a,false);flush(transTris,b,true);a=tris.length;b=transTris.length;
      id=0;mat=m;
      if(type&&active&&obj?.id!=null){
        id=g.pickMap.push({type,id:obj.id,endIdx})-1;
        const s=ProjectStore.selected;
        if(type!=='room'&&s&&s.id===obj.id&&s.type===type&&s.endIdx===endIdx)g.selected=id;
      }
      return id;
    }
    mark.material=m=>{flush(tris,a,false);flush(transTris,b,true);a=tris.length;b=transTris.length;mat=m};
    return mark;
  }
  function buildEngineScene(st){
    layout3=storeys();
    if(showAllFloors3D&&lastIndex!=null)orbit.ty+=(lastIndex-layout3.index)*prefs.gap;
    lastIndex=showAllFloors3D?layout3.index:null;
    const {levels,index,origin,height}=layout3;
    const g={pickMap:[null],selected:0,opaque:[],glass:[],lines:[],edges:[],x0:Infinity,x1:-Infinity,y0:Infinity,y1:-Infinity};
    pickables=[];
    for(const [i,l] of levels.entries()){
      const f=l.f,active=i===index;
      const level=active?st:{...st,...f,activeFloorId:f.id,roomHeight:f.height,
        openings:f.openings||[],walls:f.walls||[],rooms:f.rooms||[],electrical:f.electrical||[],furniture:f.furniture||[]};
      // With the stack closed, keep the active storey editable through the ghost floors.
      if(!active && !prefs.gap){
        const dz=l.z-origin, ghost=[];
        for(const w of level.walls){
          if(!ProjectStore.isLayerOn(w.wallType==="partition"?"MURI_INTERNI_TRAMEZZI":"MURI_ESTERNI"))continue;
          const m=Utils.computeWallMiter(w,level.walls), top=dz+(w.height||f.height||2.7);
          pushQuadPrism(ghost,m.in1,m.in2,m.ext2,m.ext1,dz,top,[.61,.71,.81,.19]);
          for(const y of [dz,top])g.edges.push(m.in1.x,y,-m.in1.y,.27,.54,.74,.66,m.in2.x,y,-m.in2.y,.27,.54,.74,.66);
        }
        for(const rm of level.rooms.filter(r=>r.poly?.length>=3).flatMap(VillaTools.tiles)){
          const m=Utils.polygonMetrics(rm.poly);
          for(let j=0;j<rm.poly.length;j++){
            const a=rm.poly[j],b=rm.poly[(j+1)%rm.poly.length];
            for(const q of [{x:m.cx,y:m.cy},a,b])ghost.push(q.x,dz,-q.y,0,1,0,.71,.78,.85,.23);
          }
        }
        upgradeLegacyTris10To12(ghost,0,0,g.glass);
      }else buildLevel(level,active,l.z-origin,g);
    }
    if(!Number.isFinite(g.x0))Object.assign(g,{x0:0,x1:5,y0:0,y1:4});
    const north=getNorthDeg(st);

    if(showFloor2DSheet&&!thermalMode3D){
      for(const s of ProjectStore.dxfUnderlay?.segs||[]){
        if(s.length>=4&&[s[0],s[1],s[2],s[3]].every(Number.isFinite))
          g.lines.push(s[0],.014,-s[1],.13,.31,.43,1,s[2],.014,-s[3],.13,.31,.43,1);
      }
    }
    g.bounds={center:[(g.x0+g.x1)/2,height/2-origin,-(g.y0+g.y1)/2],
      radius:Math.max(3,Math.hypot(g.x1-g.x0,g.y1-g.y0,height)*.54+1)};
    // Keep axes and wall guides together, so a clean view hides both.
    for(const [x,y,z,r,b,c] of [[1.15,.025,0,.92,.19,.21],[0,.025,-1.15,.12,.76,.35],[0,1.15,0,.17,.48,.96]])
      g.edges.push(0,.025,0,r,b,c,1,x,y,z,r,b,c,1);
    engine.upload(g);
    engine.state.northDeg=north;
    engine.state.selectedId=g.selected;
    el3('cut3').max=height;
    if(prefs.cut>=height)prefs.cut=null;
    el3('gap3').disabled=levels.length<2;
    el3('gap3Help').hidden=levels.length>1;
    if(showFloor2DSheet)rebuildFloor2DSheet();
    if(showPhotoMesh)buildPhotogrammetricMesh();
  }
  function updateHUD(mvp){
    const n=engine.state.northDeg;
    el3('needle3').style.transform='rotate('+(n+orbit.yaw*180/Math.PI)+'deg)';
    el3('deg3').textContent='N '+Number(n.toFixed(1))+'°';
    el3('cut3').value=prefs.cut??layout3.height;
    el3('cutValue3').textContent=prefs.cut===null?'Intero · '+layout3.height.toFixed(2)+' m':prefs.cut.toFixed(2)+' m';
    el3('gapValue3').textContent=prefs.gap.toFixed(2)+' m';
    el3('hourValue3').textContent=String(Math.floor(prefs.hour)).padStart(2,'0')+':'+String(Math.round(prefs.hour*60)%60).padStart(2,'0');
    el3('mode3').value=prefs.mode;
    el3('hour3').value=prefs.hour;el3('gap3').value=prefs.gap;
    el3('ao3').checked=!!engine.extFloat&&prefs.ao;
    el3('sun3').checked=prefs.shadow;
    el3('dark3').checked=bgTheme3D==='dark';
    el3('edges3').checked=showWallBases;
  }
  function drawEngine(mvp,eye){
    if(getNorthDeg(ProjectStore.state)!==engine.state.northDeg)buildEngineScene(ProjectStore.state);
    Object.assign(engine.state,{renderMode:thermalMode3D?3:prefs.mode,
      clipZ:prefs.cut===null?1e6:prefs.cut-layout3.origin, hour:prefs.hour,
      useShadow:prefs.shadow&&!thermalMode3D, useSSAO:prefs.ao&&!thermalMode3D,
      darkBg:bgTheme3D==='dark',showEdges:showWallBases||thermalMode3D||OpeningReview.active});
    engine.render(mvp,viewMat,projMat,eye);
    if(!thermalMode3D){
      if(showFloor2DSheet&&engine.state.clipZ>=.008)drawTex(floor2DBuf,floor2DCount,mvp,.94,texFloor2D);
      if(showPhotoMesh)drawTex(photoMeshBuf,photoMeshCount,mvp,.92,tex360);
      if(sphereOpacity>.01&&sphereBuf){gl.depthMask(false);drawTex(sphereBuf,sphereCount,mvp,sphereOpacity,tex360);gl.depthMask(true)}
    }
    updateHUD(mvp);
    render3DOverlayPills(mvp);
  }
  function fallback3(err){
    engine=null;
    if(err)console.warn("Vista base 3D",err);
    if(gl&&isGL2){
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindVertexArray(null);gl.activeTexture(gl.TEXTURE0);
      gl.enable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.disable(gl.SCISSOR_TEST);gl.depthMask(true);
    }
    for(const id of ['viewOptions3','compassHud','panel3'])el3(id).hidden=true;
    const msg=el3('fallback3');msg.hidden=false;
    msg.textContent=gl?'Vista 3D base · effetti WebGL2 non disponibili':'Vista 3D non disponibile. Attiva l’accelerazione grafica nel browser. La pianta 2D resta disponibile.';
  }
  function startEngine(){
    if(!isGL2){fallback3();return}
    try{
      engine=new ArchitecturalWebGL2Engine(canvas);
      el3('fallback3').hidden=true;
      el3('viewOptions3').hidden=el3('compassHud').hidden=false;
      el3('ao3').disabled=!engine.extFloat;
      el3('aoNote3').hidden=!!engine.extFloat;
    } catch(err){fallback3(err)}
  }
  const controls3={
    setRenderMode(m){prefs.mode=Utils.clamp(Math.round(+m||0),0,2);render()},
    setSunHour(h){prefs.hour=Math.round(Utils.clamp(+h||0,6.5,18.5)*4)/4;render()},
    setClipZ(z){prefs.cut=z==null||!Number.isFinite(+z)||+z>=layout3?.height?null:Math.max(0,+z);render()},
    setDarkBackground(b){return WebGL3D.setBgTheme3D(b?'dark':'light')},
    setSSAO(b){prefs.ao=!!b;render()},
    setShadows(b){prefs.shadow=!!b;render()},
    setFloorExplosion(v){
      const old=prefs.gap;prefs.gap=Utils.clamp(+v||0,0,5);
      if(showAllFloors3D&&engine){
        const d=prefs.gap-old;
        if(!old&&prefs.gap>0)orbit.pitch=Math.min(.57,orbit.pitch);
        orbit.ty+=d*((layout3.levels.length-1)/2-layout3.index);
        rebuildScene();
      }
    }
  };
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
  let studio=true, studioMask=null, maskKey='', maskUV=[0,0,1];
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
    if(initialized)return;
    if(!gl){fallback3();return}
    if (!gl || (gl.isContextLost && gl.isContextLost())) return;
    if (!contextListenersBound && canvas) {
      contextListenersBound = true;
      canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); }, false);
      canvas.addEventListener("webglcontextrestored", () => {
        studioMask=null;maskKey='';floorMeshes = []; floorTexMap = {}; sceneBuf = null; transBuf = null; lineBuf = null; axisBuf = null; sphereBuf = null; floor2DBuf = null; photoMeshBuf = null;
        initialized=false;engine=null;initShaders(); initGL(); resize();
      }, false);
    }
    if (!progLit || !progTex) initShaders();
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    initialized=true;startEngine();
    tex360 = gl.createTexture(); update360Texture();
    texFloor2D = gl.createTexture();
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
  let sheetKey=null;
  function getFloorTexture(k){
      if(floorTexMap[k])return floorTexMap[k];
      const m=Textures.getMaterial(k);
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, m.canvas);
      return floorTexMap[k]=t;
    }
  function rebuildFloor2DSheet() {
    if (!gl || !texFloor2D) return;
    const state=ProjectStore.state;
    const key=JSON.stringify([state.activeFloorId,state.unit,state.walls,state.openings,state.rooms,state.columns,state.furniture,state.stairs,ProjectStore.dxfUnderlay?.segs]);
    if(floor2DBuf&&floor2DCount&&key===sheetKey&&showFloor2DSheet)return;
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
        const p0 = toPx(Utils.getWallFaces(w).in1.x + v.ux * d0, Utils.getWallFaces(w).in1.y + v.uy * d0), p1 = toPx(Utils.getWallFaces(w).in1.x + v.ux * d1, Utils.getWallFaces(w).in1.y + v.uy * d1);
        ctx.strokeStyle = op.kind === "door" ? "#b45309" : "#0284c7"; ctx.lineWidth = Math.max(1.8, sc * 0.04);
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
        if (op.kind === "door" && !["scorrevole","basculante"].includes(op.doorType)) {
          const hStart = op.swingDir === "SX", oSign = (op.swingSense === "spingere" ? 1 : -1) * w.innerSide;
          const hx = hStart ? Utils.getWallFaces(w).in1.x + v.ux * d0 : Utils.getWallFaces(w).in1.x + v.ux * d1, hy = hStart ? Utils.getWallFaces(w).in1.y + v.uy * d0 : Utils.getWallFaces(w).in1.y + v.uy * d1;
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
    floor2DCount = 6;sheetKey=key;
  }

  function buildPhotogrammetricMesh() {
    if (!gl) return; const st=ProjectStore.state, cam=st.station360, verts=[];
    const uv=(wx,wy,wz)=>{const dx=wx-cam.x,dy=wy-cam.y,dz=wz-cam.z,d=Math.hypot(dx,dy,dz)||1;return[((Math.atan2(dy,dx)/(Math.PI*2))+1.5)%1,0.5-Math.asin(Utils.clamp(dz/d,-1,1))/Math.PI];};
    const tri=(a,b,c)=>verts.push(a[0],a[2],-a[1],...uv(...a),b[0],b[2],-b[1],...uv(...b),c[0],c[2],-c[1],...uv(...c));
    for(const w of st.walls){const v=Utils.wallVec(w),off=Utils.getWallMountedOffset(w,1,.012); for(let i=0;i<8;i++) for(let k=0;k<5;k++){const t0=i/8,t1=(i+1)/8,z0=k/5*w.height,z1=(k+1)/5*w.height; const p00=[w.x1+v.dx*t0+v.nx*off,w.y1+v.dy*t0+v.ny*off,z0],p10=[w.x1+v.dx*t1+v.nx*off,w.y1+v.dy*t1+v.ny*off,z0],p11=[w.x1+v.dx*t1+v.nx*off,w.y1+v.dy*t1+v.ny*off,z1],p01=[w.x1+v.dx*t0+v.nx*off,w.y1+v.dy*t0+v.ny*off,z1]; tri(p00,p10,p11);tri(p00,p11,p01);}}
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
    const col = [0.04, 0.66, .90, 1.0];
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const pt = (lx, ly, lz) => [cx + lx*c - lz*s, cy + ly, cz - (lx*s + lz*c)];
    const p = [
      pt(-hx,-hy,-hz), pt(hx,-hy,-hz), pt(hx,-hy,hz), pt(-hx,-hy,hz),
      pt(-hx, hy,-hz), pt(hx, hy,-hz), pt(hx, hy,hz), pt(-hx, hy,hz)
    ];
    const edges = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
    for (const [a,b] of edges) lines.push(...p[a],0,1,0,...col, ...p[b],0,1,0,...col);
  }

  function insertOnFace7(pt){
    const hit=hitPickables(pt.x,pt.y);
    const w=hit?.type==="wall"&&ProjectStore.getWallById(hit.id);
    if(!w||w.wallType==="parapet")return Utils.toast("Tocca una parte libera di una parete del piano attivo.");
    const z=Math.min(w.height,engine?.state.clipZ??Infinity);
    if(!(z>0))return Utils.toast("Alza il piano di taglio per vedere la parete.");
    const {pN,rd}=screenRay(pt.x,pt.y),v=Utils.wallVec(w),off=Utils.getWallOffsets(w);
    const cx=(w.x1+w.x2)/2+v.nx*off.dMid,cy=(w.y1+w.y2)/2+v.ny*off.dMid;
    // L'asse Y in pianta corrisponde a -Z nel modello.
    const d=Utils.rayOBB(pN,rd,cx,z/2,-cy,v.len/2,z/2,off.th/2,-v.angle);
    if(!Number.isFinite(d))return Utils.toast("Tocca la faccia del muro lontano dallo spigolo.");
    const along=(pN[0]+rd[0]*d-w.x1)*v.ux+(-pN[2]-rd[2]*d-w.y1)*v.uy;
    SurveyToolbar.place3(w,Utils.clamp(along/v.len,0,1));
  }
  function screenRay(sx, sy) {
    const r=canvas.getBoundingClientRect(), nx=(sx/r.width)*2-1, ny=1-(sy/r.height)*2, invVP=Utils.Mat4.invert(Utils.Mat4.multiply(projMat,viewMat));
    const unp=(x,y,z)=>{const w=invVP[3]*x+invVP[7]*y+invVP[11]*z+invVP[15];return[(invVP[0]*x+invVP[4]*y+invVP[8]*z+invVP[12])/w,(invVP[1]*x+invVP[5]*y+invVP[9]*z+invVP[13])/w,(invVP[2]*x+invVP[6]*y+invVP[10]*z+invVP[14])/w];};
    const pN=unp(nx,ny,-1), pF=unp(nx,ny,1), rd=[pF[0]-pN[0],pF[1]-pN[1],pF[2]-pN[2]], rl=Math.hypot(...rd)||1; rd[0]/=rl; rd[1]/=rl; rd[2]/=rl;
    return { pN, rd };
  }
  function hitPickables(sx, sy) {
    if(engine&&engine.pickMap&&engine.fboW===canvas.width&&engine.fboH===canvas.height&&!gl.isContextLost()){
      const r=canvas.getBoundingClientRect();
      const id=engine.pickAt(sx+r.left,sy+r.top);
      const hit=engine.pickMap[id];
      if(!hit||ProjectStore.furnitureMode&&ProjectStore.isStructureSelection(hit))return null;
      return pickables.find(p=>p.type===hit.type&&p.id===hit.id&&p.endIdx===hit.endIdx)||hit;
    }
    const { pN, rd } = screenRay(sx, sy);
    let best = null;
    for (const pk of pickables) {
      if(ProjectStore.furnitureMode&&ProjectStore.isStructureSelection(pk))continue;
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


  function rebuildScene(){
    syncMeasures(ProjectStore.state);
    if(!gl||!initialized||gl.isContextLost())return;
    if(engine){
      try{buildEngineScene(ProjectStore.state);render();return}
      catch(e){fallback3(e)}
    }
    pickables=[];
    buildLevel(ProjectStore.state,true,0,null);
  }
  function buildLevel(st,active,dz,g,objects=active?pickables:[]){
    const sel=active?ProjectStore.selected:null, tris=[], transTris=[], lines=[];

    const mark=g?markGeometry(g,active,dz,tris,transTris):()=>0;
    const hiCol=[0.14,0.72,0.98,1], wallCol=[0.90,0.885,0.855,1];

    let minX=0,maxX=5,minY=0,maxY=4;
    if(st.walls.length){minX=1e9;maxX=-1e9;minY=1e9;maxY=-1e9;for(const w of st.walls){minX=Math.min(minX,w.x1,w.x2);maxX=Math.max(maxX,w.x1,w.x2);minY=Math.min(minY,w.y1,w.y2);maxY=Math.max(maxY,w.y1,w.y2);}}
    if(g){
      g.x0=Math.min(minX,g.x0);g.x1=Math.max(maxX,g.x1);g.y0=Math.min(minY,g.y0);g.y1=Math.max(maxY,g.y1);
    }
    for (const fm of floorMeshes) if (fm.buf) gl.deleteBuffer(fm.buf);
    floorMeshes = [];
    const rms = (st.rooms && st.rooms.length) ? st.rooms.filter(r => r.poly && r.poly.length >= 3) : [];
    const slabCol = [0.82, 0.84, 0.87, 1];
    for (const rm of rms.flatMap(VillaTools.tiles)) {
      const roomID=mark("room",rm);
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
        if(!g&&active&&measured.has(rm.id)&&!thermalMode3D){
          for(const pt of [fm,a,b])transTris.push(pt.x??pt.cx,.012,-(pt.y??pt.cy),0,1,0,.03,.67,.54,.42);
        }
        if (thermalMode3D) {
          tris.push(fm.cx, 0.002, -fm.cy, 0,1,0,...flatSlabTop, a.x, 0.002, -a.y, 0,1,0,...flatSlabTop, b.x, 0.002, -b.y, 0,1,0,...flatSlabTop);
        }
        tris.push(fm.cx,-0.08,-fm.cy,0,-1,0,...slabCol, b.x,-0.08,-b.y,0,-1,0,...slabCol, a.x,-0.08,-a.y,0,-1,0,...slabCol);
        const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, nx = dy/l, ny = -dx/l;
        const p1=[a.x,-0.08,-a.y], p2=[b.x,-0.08,-b.y], p3=[b.x,0.002,-b.y], p4=[a.x,0.002,-a.y];
        for (const pt of [p1,p2,p3,p1,p3,p4]) tris.push(pt[0],pt[1],pt[2],nx,0,-ny,...slabCol);
      }
      if(g){
        if(!thermalMode3D){
          const [mat,col]=floorMatToShaderId(Textures.resolveKey(rm.floorMat||"parquet"));
          for(let j=0;j<fVerts.length;j+=5)
            g.opaque.push(fVerts[j],fVerts[j+1]+dz,fVerts[j+2],0,1,0,...col,mat+(active&&measured.has(rm.id)?20:0),roomID);
        }
        continue;
      }
      const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(fVerts), gl.STATIC_DRAW);
      floorMeshes.push({ buf, count: fVerts.length / 5, mat: Textures.resolveKey(rm.floorMat || "parquet") });
    }

    // Walls (in IFC Spaziale mode: high transparency into transTris + crisp wireframe so net IfcSpace volumes are crystal clear!)
    const visWalls = st.walls.filter(w=>ProjectStore.isLayerOn(w.wallType==="partition"?"MURI_INTERNI_TRAMEZZI":"MURI_ESTERNI"));
    if(!g)updateMask(st,visWalls,minX,minY,maxX,maxY);
    for (const w of visWalls) {
        const wallID=mark("wall",w);
      const isSel=(sel&&(sel.type==="wall"||sel.type==="wall_endpoint")&&sel.id===w.id)||(active&&ProjectStore.selectedWallIds.has(w.id)), m=Utils.computeWallMiter(w,visWalls), v=m.v;
      const isPar = w.wallType === "parapet";
      const col=isSel?hiCol:(thermalMode3D
        ? (isPar ? [0.50,0.56,0.64,0.16] : (w.wallType==="partition" ? [0.64,0.68,0.74,0.11] : [0.46,0.52,0.60,0.16]))
        : (isPar?(w.railingType==="vetro"?[0.62,0.85,0.98,0.42]:(w.railingType==="ringhiera"?[0.24,0.28,0.34,0.85]:[0.86,0.87,0.89,1])):wallCol));
      const wallTarget = thermalMode3D ? transTris : tris;
      const ops=st.openings.filter(o=>o.hostWallId===w.id).sort((a,b)=>a.distanceFromStart-b.distanceFromStart);
      const wOff = m.off || Utils.getWallOffsets(w);
      const addSeg=(d0,d1,z0,z1)=>{ if(d1-d0<=0.01||z1-z0<=0.01)return; const i1=d0<0.005?m.in1:{x:w.x1+v.ux*d0+v.nx*wOff.dIn,y:w.y1+v.uy*d0+v.ny*wOff.dIn},i2=d1>v.len-0.005?m.in2:{x:w.x1+v.ux*d1+v.nx*wOff.dIn,y:w.y1+v.uy*d1+v.ny*wOff.dIn},e1=d0<0.005?m.ext1:{x:i1.x+m.ox,y:i1.y+m.oy},e2=d1>v.len-0.005?m.ext2:{x:i2.x+m.ox,y:i2.y+m.oy}; const first=wallTarget.length;
        pushQuadPrism(wallTarget,i1,i2,e2,e1,z0,z1,col);
        // Cap a cut through this solid interval only, keeping openings clear.
        if(g&&!thermalMode3D&&!isPar){
          for(const [pt,u,t] of [[i1,0,0],[i2,1,0],[e2,1,1],[i1,0,0],[e2,1,1],[e1,0,1]])
            g.opaque.push(pt.x,z1+dz,-pt.y,z0+dz,u,t,.105,.15,.19,1,11,wallID);
        }
        if(!isPar&&!thermalMode3D&&z1>=w.height-.001){
          // Il primo quad è la sommità, distinto dai davanzali.
          for(let j=first;j<first+60;j+=10){
            wallTarget[j+6]=isSel ? .04:.195;wallTarget[j+7]=isSel ? .31:.24;wallTarget[j+8]=isSel ? .40:.285;
          }
          if(g){
            const cap=wallTarget.splice(first,60);
            upgradeLegacyTris10To12(cap,13,wallID,g.opaque,0,60,dz);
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
      objects.push({type:"wall",id:w.id,priority:3,cx:(w.x1+w.x2)/2+v.nx*offN,cy:w.height/2,cz:-((w.y1+w.y2)/2+v.ny*offN),hx:v.len/2,hy:w.height/2,hz:w.thickness/2,yaw:v.angle});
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
        const showCorners = active && (isSel || draw3DMode);
        if (showCorners) {
          for (const [eIdx, ex, ey] of [[1, w.x1, w.y1], [2, w.x2, w.y2]]) {
            const already = objects.some(p => p.type === "wall_endpoint" && Math.hypot(p.cx - ex, -p.cz - ey) < 0.08);
            const isAct = sel && sel.type === "wall_endpoint" && sel.id === w.id && sel.endIdx === eIdx;
            if (!already || isAct) {
        mark("wall_endpoint",w,7,eIdx);
              pushBox(tris, ex, ey, w.height + 0.05, isAct ? 0.18 : 0.13, isAct ? 0.18 : 0.13, 0.10, 0, isAct ? [1,1,1,1] : (isSel ? [0.14,0.88,1,1] : [0.06,0.50,0.55,1]));
              objects.push({ type: "wall_endpoint", id: w.id, endIdx: eIdx, priority: -2, cx: ex, cy: w.height + 0.05, cz: -ey, hx: 0.22, hy: 0.18, hz: 0.22, yaw: 0 });
            }
          }
        }
      }
    }

    // Columns
    if (ProjectStore.isLayerOn("COLONNE_PILASTRI")) {
      for (const c of (st.columns||[])) {
        mark("column",c);
        const isSel=sel&&sel.type==="column"&&sel.id===c.id, col=isSel?hiCol:(thermalMode3D?[0.42,0.46,0.52,1]:[0.88,0.89,0.91,1]);
        if (c.kind==="column_round") pushCyl(tris,c.x,c.y,0,c.H,c.L/2,16,col); else pushBox(tris,c.x,c.y,c.H/2,c.L,c.P,c.H,(c.rotDeg||0)*Math.PI/180,col);
        objects.push({type:"column",id:c.id,priority:1,cx:c.x,cy:c.H/2,cz:-c.y,hx:c.L/2,hy:c.H/2,hz:c.P/2,yaw:(c.rotDeg||0)*Math.PI/180});
      }
      for (const sr of VillaTools.visibleSteps(st)) {
        if(g&&showAllFloors3D&&sr.lower)continue; mark(sr.lower?null:"stair",sr);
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
          const stops=Utils.liftStops(sr,g&&layout3?layout3.levels:[],st.activeFloorId,flCount,flH,g?prefs.gap:0);
          const bottom=stops[0],totH=stops[stops.length-1]+flH-bottom,midShaft=bottom+totH/2;
          const frameCol = [0.22, 0.28, 0.36, 1], cabCol = [0.76, 0.80, 0.86, 1], doorCol = [0.58, 0.64, 0.72, 1], glassCol = [0.46, 0.76, 0.92, 0.28];
          const pSz = 0.08;
          for (const [sx, sy] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
            sb(sx * (sr.L/2 - pSz/2), sy * (sr.P/2 - pSz/2), midShaft, pSz, pSz, totH, frameCol);
          }
          sb(0, 0, 0.05, sr.L - 0.14, sr.P - 0.14, 0.10, cabCol);
          sb(0, 0, Math.min(2.20, sr.H || 2.70), sr.L - 0.14, sr.P - 0.14, 0.08, cabCol);
          sb(0, sr.P/2 - 0.06, Math.min(1.10, (sr.H || 2.70) * 0.45), sr.L - 0.18, 0.05, Math.min(2.10, (sr.H || 2.70) - 0.15), cabCol);
          for (const zBase of stops) {
            const dw=Math.min(1.05,sr.L*.69),y=-sr.P/2-.025,dh=Math.min(2.1,flH-.2);
            const face=(x,d,z,w,t,h,col)=>sb(x,y-d,zBase+z,w,t,h,col);
            face(0,0,dh/2,dw+.14,.06,dh+.08,[.12,.16,.22,1]);
            for(const sign of [-1,1]){
              face(sign*dw/4,.04,dh/2,dw/2-.013,.025,dh,sign<0?[.58,.65,.71,1]:[.67,.73,.77,1]);
              face(sign*(dw/2+.033),.05,dh/2,.057,.046,dh,[.32,.39,.45,1])
            }
            face(0,.063,dh/2,.017,.013,dh,[.085,.11,.14,1]);
            face(0,.05,dh+.04,dw+.14,.05,.08,[.28,.33,.41,1]);
            face(0,.085,dh+.04,.19,.023,.067,[.03,.12,.17,1]);
            face(0,.102,dh+.04,.023,.012,.046,[.1,1,.6,1]);
            face(dw/2+.108,.018,1.05,.065,.045,.19,[.13,.19,.22,1]);
            face(dw/2+.108,.048,1.07,.04,.021,.04,[1,.76,.2,1]);
            sb(0, 0, zBase + flH - 0.04, sr.L, sr.P, 0.08, frameCol);
          }
          // Translucent shaft enclosure
          pushBox(tris, sr.x, sr.y, midShaft, sr.L - 0.04, sr.P - 0.04, totH, yaw, glassCol);
          if(!sr.lower)objects.push({type:"stair",id:sr.id,priority:1,cx:sr.x,cy:midShaft,cz:-sr.y,hx:sr.L/2,hy:totH/2,hz:sr.P/2,yaw});
          continue;
        }
        const H = sr.H || st.roomHeight, rw = Utils.clamp(sr.rampW || 1.05, 0.70, sr.P);
        const midL = Math.max(0, sr.midLandingL || 0), endL = Math.max(0, sr.endLandingL || 0);
        const stepCol = [.71,.73,.75,1], landCol = [.62,.65,.68,1];
        const nTot = VillaTools.stairs(sr).n;
        const rise=H/nTot,landing=(x,y,L,P,h)=>sb(x,y,h-.125,L,P,.25,landCol)
        const flight=(x,y,dx,dy,run,width,base,count)=>{
          const step=run/(count-1),slope=rise/step,drop=.25*Math.hypot(1,slope);
          const ax=dx*c-dy*flipY*s,ay=dx*s+dy*flipY*c;
          for(let i=0;i<count-1;i++){
            const z=(base+i+1)*rise,px=x+(i+.5)*step*dx,py=y+(i+.5)*step*dy;
            // Estradosso a gradini. Intradosso continuo a 25 cm misurati lungo la normale.
            const block=[];
            pushBox(block,sr.x+px*c-py*flipY*s,sr.y+px*s+py*flipY*c,z-drop/2-(sr.lower?sr.H:0),dx?step:width,dy?step:width,drop,yaw,isSel?hiCol:stepCol);
            const cx=sr.x+px*c-py*flipY*s,cy=sr.y+px*s+py*flipY*c;
            for(let k=0;k<block.length;k+=10){
              if(block[k+1]<z-(sr.lower?sr.H:0)-drop/2)block[k+1]+=slope*((block[k]-cx)*ax+(-block[k+2]-cy)*ay)-rise/2;
              if(block[k+4]<-.5){const mag=Math.hypot(1,slope);block[k+3]=ax*slope/mag;block[k+4]=-1/mag;block[k+5]=-ay*slope/mag}
            }
            tris.push(...block);
            sb(x+dx*(i*step+.019),y+dy*(i*step+.019),z+.001,dx?.038:width,dy?.038:width,.003,[.34,.40,.45,1])
          }
          sb(x+dx*(run-.012),y+dy*(run-.012),(base+count-.5)*rise,dx?.024:width,dy?.024:width,rise,stepCol)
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
          const u=sr.config==='2_rampe_u',wide=Math.min(rw,u?sr.P*.5:sr.P),ml=Math.max(midL,wide),len=Math.max(.2,sr.L-ml)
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
        if(!sr.lower)objects.push({ type: "stair", id: sr.id, priority: 1, cx: sr.x, cy: H / 2, cz: -sr.y, hx: sr.L / 2, hy: H / 2, hz: sr.P / 2, yaw });
      }
    }

    // Openings (clamped safely inside stretched wall length in 3D!)
    for (const op of st.openings) {
        mark("opening",op,op.kind==="door"&&op.doorType!=="basculante"?10:5);
      const lyr=op.kind==="door"?"INFISSI_PORTE":(op.kind==="aperture"?"INFISSI_APERTURE":"INFISSI_FINESTRE"); if(!ProjectStore.isLayerOn(lyr))continue;
      const w=st.walls.find(w=>w.id===op.hostWallId); if(!w)continue;
      const isSel=sel&&sel.type==="opening"&&sel.id===op.id, v=Utils.wallVec(w), wOffO=Utils.getWallOffsets(w), offN=wOffO.dMid;
      const effW = Math.min(op.width, Math.max(0.25, v.len - 0.04));
      const d0 = Utils.clamp(op.distanceFromStart, 0.02, Math.max(0.02, v.len - effW - 0.02)), d1 = d0 + effW;
      const cx=w.x1+v.ux*(d0+effW/2)+v.nx*offN, cy=w.y1+v.uy*(d0+effW/2)+v.ny*offN, cz=op.zElevation+op.height/2;
      if (active && typeof OpeningReview !== "undefined" && OpeningReview.active) {
        const stInfo = OpeningReview.styleOf(op);
        const boxH = OpeningReview.view(op)._revState === "none" ? w.height : OpeningReview.view(op).height;
        const boxZ = OpeningReview.view(op)._revState === "none" ? (w.height / 2) : (OpeningReview.view(op).zElevation + OpeningReview.view(op).height / 2);
        const boxD = Math.max(w.thickness + 0.14, 0.34);
        pushBox(transTris, cx, cy, boxZ, effW, boxD, boxH, v.angle, stInfo.glCol);
        const p0x = Utils.getWallFaces(w).in1.x + v.ux * d0, p0y = Utils.getWallFaces(w).in1.y + v.uy * d0, p1x = Utils.getWallFaces(w).in1.x + v.ux * d1, p1y = Utils.getWallFaces(w).in1.y + v.uy * d1;
        const z0 = boxZ - boxH / 2, z1 = boxZ + boxH / 2, ec = stInfo.glEdge;
        lines.push(p0x,z0,-p0y,0,1,0,...ec, p1x,z0,-p1y,0,1,0,...ec);
        lines.push(p1x,z0,-p1y,0,1,0,...ec, p1x,z1,-p1y,0,1,0,...ec);
        lines.push(p1x,z1,-p1y,0,1,0,...ec, p0x,z1,-p0y,0,1,0,...ec);
        lines.push(p0x,z1,-p0y,0,1,0,...ec, p0x,z0,-p0y,0,1,0,...ec);
      } else if (thermalMode3D) {
        // IFC Space-Boundary Planar Elements: Doors = solid warm Orange, Windows/PF = solid Sky-Blue/Cyan, Apertures = Yellow frame!
        const p0x = Utils.getWallFaces(w).in1.x + v.ux * d0, p0y = Utils.getWallFaces(w).in1.y + v.uy * d0, p1x = Utils.getWallFaces(w).in1.x + v.ux * d1, p1y = Utils.getWallFaces(w).in1.y + v.uy * d1;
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
        const oak=op.kind==="door"&&op.doorType!=="basculante";
        const leaf=oak?[.671,.519,.388,1]:isSel?hiCol:[.48,.54,.60,1];
        const fCol=oak?[.596,.449,.321,1]:op.doorType==="basculante"?[.643,.706,.748,1]:isSel?hiCol:[0.94,0.94,0.95,1], ft=0.045, hw=op.width/2-ft/2;
        pushBox(tris,cx-v.ux*hw,cy-v.uy*hw,cz,ft,w.thickness+0.02,op.height,v.angle,fCol);
        pushBox(tris,cx+v.ux*hw,cy+v.uy*hw,cz,ft,w.thickness+0.02,op.height,v.angle,fCol);
        if(oak||op.doorType==="basculante"){
          for(const side of [-1,1])for(const end of [-1,1]){
            const out=side*(w.thickness/2+.011),along=end*(op.width/2+.008);
            pushBox(tris,cx+v.ux*along+v.nx*out,cy+v.uy*along+v.ny*out,cz,.062,.016,op.height,v.angle,fCol);
          }
          mark.material?.(oak?12:5);
          for(const side of [-1,1]){
            const out=side*(w.thickness/2+.011);
            pushBox(tris,cx+v.nx*out,cy+v.ny*out,op.zElevation+op.height+.025,op.width+.078,.016,.05,v.angle,fCol);
          }
        }
        pushBox(tris,cx,cy,op.zElevation+op.height-ft/2,op.width,w.thickness+0.02,ft,v.angle,fCol);
        if(oak)mark.material?.(10);
        if (op.kind==="door") {
          if(op.doorType==="basculante"){
            const z=op.zElevation,h=op.height-ft;
            pushBox(tris,cx,cy,z+h/2,effW-2*ft,.05,h,v.angle,[.375,.443,.502,1]);
            for(let i=1;i<13;i++)pushBox(tris,cx,cy,z+h*i/13,effW-2*ft,.058,.013,v.angle,[.193,.238,.29,1]);
            for(let side of [-1,1]){
              const part=(x,d,w,t,h,col)=>pushBox(tris,cx+x*v.ux+side*d*v.nx,cy+x*v.uy+side*d*v.ny,z+op.height*.41,w,t,h,v.angle,col);
              part(0,.034,.261,.017,.089,[.13,.16,.19,1]);
              for(let i of [-1,1])part(i*.088,.059,.022,.04,.031,fCol);
              part(0,.087,.213,.019,.028,fCol);
            }
          }else if (op.doorType === "scorrevole") {
            pushBox(tris, cx + v.ux*(op.width*0.22), cy + v.uy*(op.width*0.22), cz, op.width-ft*1.6, 0.045, op.height-ft, v.angle, leaf);
          } else {
            const hStart=op.swingDir==="SX", oSign=(op.swingSense==="spingere"?1:-1)*w.innerSide;
            const hx=hStart?Utils.getWallFaces(w).in1.x+v.ux*d0:Utils.getWallFaces(w).in1.x+v.ux*d1, hy=hStart?Utils.getWallFaces(w).in1.y+v.uy*d0:Utils.getWallFaces(w).in1.y+v.uy*d1;
            const leafYaw=v.angle+(hStart?1:-1)*oSign*(38*Math.PI/180), dir=hStart?1:-1;
            const lx=Math.cos(leafYaw)*dir,ly=Math.sin(leafYaw)*dir;
            const bottom=op.zElevation+.008,top=op.zElevation+op.height-ft-.004;
            pushBox(tris,hx+lx*op.width/2,hy+ly*op.width/2,(bottom+top)/2,op.width-ft*1.8,.042,top-bottom,leafYaw,leaf);
            if(op.width>.35&&op.height>1.3){
              mark.material?.(5);
              const metal=[.28,.29,.30,1],silver=[.59,.60,.59,1];
              for(const side of [-1,1]){
                const handle=(l,out,ww,dd,hh,col)=>pushBox(tris,hx+lx*(op.width-.108-l)-ly*side*out,hy+ly*(op.width-.108-l)+lx*side*out,op.zElevation+1.04,ww,dd,hh,leafYaw,col);
                handle(0,.026,.052,.011,.061,metal);
                handle(0,.049,.021,.044,.022,silver);
                handle(.048,.074,.121,.018,.019,metal);
                handle(.048,.074,.120,.016,.020,silver);
              }
              mark.material?.(10);
            }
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
        const outFace = wOff.th;
        const midX = Utils.getWallFaces(w).in1.x + v.ux * (d0 + effW / 2), midY = Utils.getWallFaces(w).in1.y + v.uy * (d0 + effW / 2);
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
      objects.push({type:"opening",id:op.id,priority:1,cx,cy:cz,cz:-cy,hx:op.width/2,hy:op.height/2,hz:Math.max(0.14,w.thickness/2),yaw:v.angle});
    }

    // MEP / Impianti 3D (hidden in Thermal/IFC Volumes mode to keep thermal envelope clean!)
    for (const el of (thermalMode3D ? [] : st.electrical)) {
        mark("electrical",el,5);
      const lyr=el.layer||"IMPIANTI_LUCE"; if(!ProjectStore.isLayerOn(lyr))continue;
      const isSel=sel&&sel.type==="electrical"&&sel.id===el.id, p=ProjectStore.getHostedWorld(el,st.walls);
      const off=el.hostWallId?Utils.getWallMountedOffset(p.wall, el.side, /^caldaia/.test(el.kind)?.16:.06):0, ex=p.x+p.nx*off, ey=p.y+p.ny*off;
      const L=el.L||0.14, H=el.H||0.10;
      if (el.kind==="ceiling_light") {
        // Pendant rod + shade at ceiling
        pushCyl(tris,ex,ey,st.roomHeight-0.18,st.roomHeight,0.015,8,[0.25,0.28,0.32,1]);
        pushCyl(tris,ex,ey,st.roomHeight-0.24,st.roomHeight-0.17,0.18,14,isSel?hiCol:(ProjectStore.renderStyle==="render"?[1,0.97,0.82,1]:[.75,.75,.75,1]));
      } else if (el.kind==="radiator") {
        const mat = el.mat || "Alluminio";
        const rCol = el.inVoid ? [0.98,0.15,0.15,1] : (isSel ? hiCol : (mat==="Ghisa" ? [.91,.824,.55,1] : (mat==="Acciaio" ? [0.64,0.69,0.74,1] : [0.94,0.95,0.97,1])));
        if(mat==="Acciaio"){
          pushBox(tris,ex,ey,el.zElevation,L,.081,H,p.angle,rCol);
          for(let k=1;k<16;k++)pushBox(tris,ex+p.ux*L*(k/16-.5),ey+p.uy*L*(k/16-.5),el.zElevation,.009,.087,H*.90,p.angle,rCol);
        }else if (mat === "Termoarredo") {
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
        const dirOut = (el.side<0?-1:1)*(p.wall?.innerSide||1);
        const outX = p.nx * dirOut, outY = p.ny * dirOut;
        pushBox(tris, ex + outX*0.10, ey + outY*0.10, el.zElevation - H*0.25, L*0.86, 0.03, 0.04, p.angle, [0.18,0.22,0.28,1]);
        const hMode = el.hvacMode || "both";
        const drawAirArrow = (uOff, colA) => {
          const zA = el.zElevation - (el.kind === "ac_split" ? H*0.28 : -H*0.22);
          mark.material?.(13);
          const A=(dist,w)=>({x:ex+outX*dist-outY*(w+uOff),y:ey+outY*dist+outX*(w+uOff)});
          const piece=(a,b,c,d)=>pushQuadPrism(tris,a,b,c,d,zA-.032,zA+.032,colA);
          piece(A(.10,-.032),A(.48,-.032),A(.48,.032),A(.10,.032));
          piece(A(.48,-.117),A(.69,-.005),A(.69,.005),A(.48,.117));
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
        pushCyl(tris,ex,ey,el.zElevation-H/2,el.zElevation+H/2-0.08,L/2,16,el.inVoid?[1,0.1,0.1,1]:(isSel?hiCol:[0.86,0.12,0.12,1]));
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
        if(["switch","outlet"].includes(el.kind)){
          const side=el.side===-1?-1:1;
          pushBox(tris,ex,ey,el.zElevation,L,.034,H,p.angle,isSel?hiCol:[.12,.18,.23,1]);
          const button=(u,z,sx,sz,c)=>pushBox(tris,ex+p.nx*.021*side+p.ux*u,ey+p.ny*.021*side+p.uy*u,el.zElevation+z,sx,.013,sz,p.angle,c);
          button(0,0,L*.78,H*.76,[.89,.9,.87,1]);
          if(el.kind==="outlet"){for(const u of [-.022,0,.022])button(u,0,.009,.012,[.03,.05,.07,1])}
          else button(0,-.013,.036,.006,[.02,.37,.55,1]);
        }else pushBox(tris,ex,ey,el.zElevation,0.14,0.04,0.10,p.angle,el.inVoid?[0.98,0.15,0.15,1]:(isSel?hiCol:[0.95,0.96,0.98,1]));
      }
      objects.push({type:"electrical",id:el.id,priority:0,cx:ex,cy:el.zElevation,cz:-ey,hx:Math.max(0.14,L/2),hy:Math.max(0.12,H/2),hz:0.16,yaw:p.angle});
    }

    // Photorealistic High-Detail Multi-Part Furniture & Sanitary Fixtures (hidden in Thermal/IFC Volumes mode!)
    if (!thermalMode3D && ProjectStore.isLayerOn("ARREDI")) {
      for (const f of st.furniture) {
        mark("furniture",f,["wardrobe","kitchen"].includes(f.kind)?4:7);
        const isSel=sel&&sel.type==="furniture"&&sel.id===f.id, yaw=f.rotDeg*Math.PI/180, c=Math.cos(yaw), s=Math.sin(yaw);
        const preserveMatOnSel = true;
        const lb=(lx,ly,lz,sx,sy,sz,col)=>pushBox(tris,f.x+lx*c-ly*s,f.y+lx*s+ly*c,lz,sx,sy,sz,yaw,(isSel && !preserveMatOnSel)?hiCol:col);
        const lc=(lx,ly,z0,z1,rad,segs,col)=>pushCyl(tris,f.x+lx*c-ly*s,f.y+lx*s+ly*c,z0,z1,rad,segs,(isSel && !preserveMatOnSel)?hiCol:col);
        const wood=[0.66,0.48,0.31,1], woodD=[0.46,0.32,0.20,1], dark=[0.18,0.21,0.26,1], chrome=[0.78,0.82,0.86,1];
        const fab=[0.88,0.89,0.91,1], fab2=[0.94,0.95,0.96,1], cer=[0.97,0.98,0.99,1], cerIn=[0.86,0.89,0.92,1];

        // R11. Superellissoidi con normali analitiche e curvatura locale dello schienale.
        const steel=[.31,.36,.39,1], brass=[.62,.66,.68,1], timber=[.63,.465,.33,1];
        function soft(x,y,z,w,d,h,col,e=.36,ang=0,bend=0,tilt=0,steps=20,flat=false){
          const ca=Math.cos(yaw+ang),sa=Math.sin(yaw+ang),X=f.x+x*c-y*s,Y=f.y+x*s+y*c;
          const pow=(a,b)=>Math.sign(a)*Math.pow(Math.abs(a)<1e-10?0:Math.abs(a),b);
          function point(i,j){
            const u=2*Math.PI*i/steps,v=Math.PI*(j/10-.5),A=Math.cos(u)*Math.cos(v),B=Math.sin(u)*Math.cos(v),C=Math.sin(v);
            const lat=flat?.17:e,k=flat&&Math.abs(Math.cos(v))>1e-8?Math.pow(Math.abs(Math.cos(v)),lat-e):1;
            const l=k*pow(A,e)*w/2,t=pow(C,lat)*h/2,b=k*pow(B,e)*d/2-bend*l*l+tilt*t;
            let ny=pow(B,2-e)/d/k,nx=pow(A,2-e)/w/k+2*bend*l*ny,nz=pow(C,2-lat)/h-tilt*ny;
            const r=Math.hypot(nx,ny,nz)||1;
            return [X+l*ca-b*sa,z+t,-Y-l*sa-b*ca,(nx*ca-ny*sa)/r,nz/r,-(nx*sa+ny*ca)/r,...col];
          }
          let row=Array.from({length:steps+1},(_,i)=>point(i,0));
          for(let j=1;j<=10;j++){
            const next=row.map((_,i)=>point(i,j));
            for(let i=0;i<steps;i++){
              if(j>1)tris.push(...row[i],...row[i+1],...next[i+1]);
              if(j<10)tris.push(...row[i],...next[i+1],...next[i]);
            }
            row=next;
          }
        }
        function diningChair(x,y,a,office=false){
          const C=Math.cos(a),S=Math.sin(a),pos=(u,v)=>[x+u*C-v*S,y+u*S+v*C];
          mark.material?.(5);
          for(let i of [-1,1])for(let j of [-1,1])lc(...pos(i*.164,j*.164),0,j>0?.642:.455,.014,9,steel);
          mark.material?.(14);
          soft(x,y,.455,.448,.437,.071,office?[.21,.26,.29,1]:[.30,.42,.42,1],.38,a);
          soft(...pos(0,.202),.743,.46,.066,.329,office?[.24,.29,.32,1]:[.34,.455,.45,1],.43,a,1.12,.148);
          mark.material?.(7);
        }
        if (f.kind==="rug") {
          lb(0,0,0.008,f.L,f.P,0.014,[0.93,0.91,0.87,1]);
        } else if (f.kind==="sofa") {
          const L=f.L,H=f.H,P=f.P,p=L<1.3,ext=['isola','pouf'].includes(f.variant),D=ext?P*.56:P,Y=(P-D)/2;
          const fabric=p?[.63,.303,.205,1]:f.variant==="2p"?[.21,.39,.395,1]:f.variant==="isola"?[.36,.42,.32,1]:[.25,.335,.445,1];
          const lighter=fabric.map((v,i)=>i===3?1:v*1.1);
          const feet=(x,y,w,d)=>{mark.material?.(5);for(let i of [-1,1])for(let j of [-1,1])lc(x+w*i*.405,y+d*j*.394,0,H*.16,.024,10,steel);mark.material?.(14)};
          feet(0,Y,L,D);
          soft(0,Y,H*.22,L*.98,D*.97,H*.22,fabric,.27);
          soft(0,Y+D*.38,.59*H,.981*L,.216*D,.73*H,fabric,.33);
          const arm=Math.min(.155,L*.145),n=p?1:f.variant==="2p"?2:3,W=(L-2*arm)/n;
          for(let i of [-1,1])soft(i*(L-arm)/2,Y-D*.024,H*.456,arm,.95*D,H*.56,fabric,.4);
          for(let j=0;j<n;j++){
            const X=(j+.5-n/2)*W;
            soft(X,Y-.126*D,.402*H,W*.988,.747*D,H*.227,lighter,.37);
            soft(X,Y+.227*D,.731*H,W*.993,.254*D,.538*H,lighter,.4,0,.033,.15);
          }
          if(!p)for(const i of [-1,1])soft(i*(L*.5-arm-.205),Y-.025*D,H*.667,.35,.174,.322,i>0?[.77,.55,.291,1]:[.72,.657,.532,1],.61,i*.26,0,.26);
          if(ext){
            const island=f.variant==='isola',x=island?(f.mirrorX?-1:1)*.295*L:0,y=-P*(island?.28:.32),w=.399*L,d=P*(island?.438:.35);
            feet(x,y,w,d);soft(x,y,.22*H,w,d,H*.22,fabric,.3);soft(x,y,.402*H,w,d,H*.227,lighter,.38)
          }
        } else if (f.kind==="bed") {
          const W=f.L,D=f.P,bunk=f.variant==="bunk",pair=f.variant!=="single"&&!bunk;
          const linen=[.94,.915,.852,1],marine=[.24,.435,.46,1],clay=[.69,.363,.24,1];
          for(const dx of [-1,1])for(const dy of [-1,1])lb(dx*(W/2-.046),dy*(D/2-.046),bunk?.88:.085,.062,.062,bunk?1.76:.17,steel);
          if(!bunk)soft(0,D*.466,.592,W,.107,.95,[.40,.32,.27,1],.21);
          if(bunk){
            for(const z of [1.50,1.66])lb(0,D*.477,z,W,.05,.068,timber);
            for(const u of [.05,.36])lb(W*.51,-D*.5+u,.817,.032,.035,1.62,steel);
            for(let j=1;j<=6;j++)lb(W*.51,-D*.5+.205,j*.235,.057,.31,.033,timber)
          }
          for(const base of bunk?[0,.95]:[0]){
            mark.material?.(7);lb(0,0,base+.194,W,D,.125,timber);
            mark.material?.(14);
            soft(0,-D*.013,base+.352,W*.97,D*.91,.213,linen,.22);
            const quilt=pair?marine:base?marine:clay;
            soft(0,-D*.165,base+.473,W*1.014,D*.671,.102,quilt,.24);
            soft(0,D*.124,base+.527,W*.999,D*.095,.074,linen,.36);
            soft(0,-D*.328,base+.528,W*1.025,D*.169,.061,pair?clay:marine,.26);
            for(const d of pair?[-1,1]:[0]){
              const x=d*W*.234;
              soft(x,D*.301,base+.546,W*(pair?.435:.777),D*.207,.19,linen,.58,-d*.044,.045,.36,28)
            }
          }
          for(const d of [-1,1])if(f.nightstands==="both"||f.nightstands===(d<0?"sx":"dx")){
            const x=d*(W/2+.24),y=D/2-.23;
            mark.material?.(7);lb(x,y,.27,.42,.4,.406,timber);
            lb(x,y,.473,.428,.408,.028,woodD);
            for(const z of [.174,.369]){lb(x,y-.2,z,.396,.012,.183,wood);lb(x,y-.217,z,.115,.016,.013,brass)}
            lc(x,y,.49,.517,.077,18,steel);lc(x,y,.511,.718,.011,12,brass);
            lc(x,y,.656,.806,.096,24,[.99,.85,.61,1])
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
          const L=f.L,D=f.P,H=f.H;
          soft(0,0,H-.025,L,D,.05,timber,isRound||isOval?1:.155,0,0,0,48,true);
          mark.material?.(5);
          if(isRound){
            lc(0,0,.018,H-.041,.051,24,steel);
            lc(0,0,0,.022,L*.28,42,steel);
          }else{
            for(let i of [-1,1])for(let j of [-1,1])lc(i*L*(isOval?.32:.418),j*D*(isOval?.295:.398),0,H-.025,.022,12,steel);
          }
          mark.material?.(7);
          const nCh = f.hasChairs ? Utils.clamp(f.chairCount !== undefined ? f.chairCount : (isRound ? 3 : 4), 0, 4) : 0;
          const setting3D = [];
          if (nCh > 0) {
            if (isRound) {
              const radC = f.L / 2 + 0.26, radS = Math.max(f.L * 0.22, f.L / 2 - 0.19);
              for (let ci = 0; ci < nCh; ci++) {
                const a = (ci * Math.PI * 2) / nCh;
                const cx = Math.cos(a) * radC, cy = Math.sin(a) * radC;
                const chYaw=yaw+a-Math.PI/2;diningChair(cx,cy,a-Math.PI/2);
                setting3D.push({ wx: f.x + (Math.cos(a)*radS)*c - (Math.sin(a)*radS)*s, wy: f.y + (Math.cos(a)*radS)*s + (Math.sin(a)*radS)*c, ang: chYaw });
              }
            } else if (f.variant === "sq_90") {
              const sqPos = [[0, f.P/2+0.26, 0], [0, -f.P/2-0.26, Math.PI], [f.L/2+0.26, 0, -Math.PI/2], [-f.L/2-0.26, 0, Math.PI/2]].slice(0, nCh);
              const sqSet = [[0, f.P*0.26, 0], [0, -f.P*0.26, Math.PI], [f.L*0.26, 0, -Math.PI/2], [-f.L*0.26, 0, Math.PI/2]].slice(0, nCh);
              sqPos.forEach(([cx, cy, da], idx) => {
                const chYaw=yaw+da;diningChair(cx,cy,da);
                const [sx, sy] = sqSet[idx];
                setting3D.push({ wx: f.x + sx*c - sy*s, wy: f.y + sx*s + sy*c, ang: chYaw });
              });
            } else {
              const cPos = [[-f.L*0.24, f.P/2+0.26, 0], [f.L*0.24, f.P/2+0.26, 0], [-f.L*0.24, -f.P/2-0.26, 1], [f.L*0.24, -f.P/2-0.26, 1]].slice(0, nCh);
              for (const [cx, cy, dir] of cPos) {
                diningChair(cx,cy,dir===0?0:Math.PI);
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
          diningChair(0,0,0);
        } else if (f.kind==="desk") {
          const corner=f.variant==="desk_corner",dep=corner?f.P*.5:f.P,off=(f.P-dep)/2;
          lb(0,off,f.H-.022,f.L,dep,.044,timber);
          if(corner)lb(f.L*.31,-dep/2,f.H-.022,.38*f.L,dep,.044,timber);
          mark.material?.(5);
          for(const i of [-1,1])for(const j of [-1,1])lc(i*(f.L/2-.066),off+j*(dep/2-.064),0,f.H-.035,.023,12,steel);
          if(corner)for(let i of [.16,.46])lc(i*f.L,-f.P*.45,0,f.H-.034,.023,12,steel);
          if(f.hasChair!==false)diningChair(corner?-.175*f.L:0,off-dep*.66,Math.PI,true);
          if (f.hasNotebook !== false) {
            const nx = -f.L*(corner?.175:.08), ny = off;
            lb(nx, ny, f.H + 0.01, 0.34, 0.23, 0.016, [0.78, 0.82, 0.88, 1]);
            lb(nx, ny + 0.11, f.H + 0.12, 0.34, 0.014, 0.22, [0.10, 0.14, 0.22, 1]);
            lb(nx, ny + 0.102, f.H + 0.12, 0.31, 0.008, 0.19, [0.22, 0.56, 0.86, 1]);
          }
        } else if (f.kind==="cabinet_low") {
          lb(0,0,f.H*.50,f.L*.98,f.P*.97,f.H*.94,woodD);
          lb(0,0,f.H*.985,f.L,f.P,f.H*.03,wood);
          for(let i=0;i<3;i++)lb(0,-f.P*.48,f.H*(.205+i*.30),f.L*.955,f.P*.04,f.H*.282,wood);
        } else if (f.kind==="tv_unit") {
          lb(0, 0, f.H*0.22, f.L, f.P, f.H*0.36, wood);
          lb(0, -f.P*0.48, f.H*0.22, f.L*0.92, 0.02, f.H*0.28, woodD);
          const screenW=46*.0254*16/Math.hypot(16,9),screenH=screenW*9/16,top=f.H*.4;
          lb(0,0,top+.011,.39,.22,.022,dark);
          lb(0,0,top+.069,.086,.055,.098,steel);
          lb(0,0,top+.111+screenH/2,screenW+.018,.034,screenH+.018,[.04,.05,.06,1]);
          lb(0,-.018,top+.111+screenH/2,screenW,.004,screenH,[.087,.133,.182,1]);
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
            soft(0,0,f.H-.08,f.L,f.P,.16,cer,.47,0,0,0,32);
            soft(0,-f.P*.053,f.H-.003,f.L*.801,f.P*.64,.024,cerIn,.57,0,0,0,32);
            lc(0,0,f.H+.007,f.H+.012,.018,12,chrome);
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
          mark.material?.(7);
          const R=Math.min(f.L,f.P),H=f.H;
          const world=([x,y,z])=>[f.x+x*c-y*s,z,-(f.y+x*s+y*c)];
          function face(a,b,d,col,both=false){
            const A=world(a),B=world(b),D=world(d),sub=v=>v.map((q,i)=>q-A[i]),[u,v,w]=sub(B),[i,j,k]=sub(D);
            let n=[v*k-w*j,w*i-u*k,u*j-v*i],r=Math.hypot(...n)||1;n=n.map(t=>t/r);
            for(let t of [A,B,D])tris.push(...t,...n,...col);
            if(both)for(let t of [D,B,A])tris.push(...t,...n.map(k=>-k),...col)
          }
          const terra=[.687,.416,.29,1],rim=[.773,.53,.399,1];
          for(let j=0;j<32;j++){
            const p=(a,r,h)=>[R*r*Math.cos(a*Math.PI/16),R*r*Math.sin(a*Math.PI/16),H*h];
            let a=p(j,.168,0),b=p(j+1,.168,0),d=p(j+1,.241,.234),e=p(j,.241,.234);
            face(a,b,d,terra);face(a,d,e,terra)
          }
          lc(0,0,H*.22,H*.245,.25*R,32,rim);lc(0,0,H*.244,H*.248,.222*R,32,[.152,.107,.081,1]);
          for(let j=0;j<23;j++){
            const a=j*2.39996,T=j/22,U=Math.cos(a),V=Math.sin(a),spread=(.48-.285*T)*R,top=(.46+.534*T)*H;
            const col=[[.073,.311,.169,1],[.134,.413,.218,1],[.265,.465,.20,1],[.097,.344,.225,1]][j%4];
            const node=(t,side)=>{
              const blade=Math.max(0,(t-.39)/.61),e=Math.sin(blade*Math.PI),w=side*R*(.005*(1-t)+.094*Math.pow(Math.max(0,e),.78));
              const r=R*.065+spread*(.88*t*t+.06*t)-.05*R*t;
              return [U*r-V*w,V*r+U*w,H*.244+(top-H*.244)*t-H*(.22-.19*T)*blade**3-Math.abs(w)*.36]
            };
            for(let t=0;t<12;t++)for(let side of [-1,1]){
              const p=node(t/12,0),q=node(t/12,side),r=node((t+1)/12,side),b=node((t+1)/12,0);
              const tone=side>0?col:col.map((v,i)=>i===3?1:v*.775);
              face(p,q,r,tone,true);face(p,r,b,tone,true)
            }
          }
        } else if (f.kind==="kitchen") {
          lb(0, 0, 0.05, f.L, f.P*0.92, 0.10, dark);
          mark.material?.(7);
          const mods = ProjectStore.getKitchenModules(f);
          const filler=(Number(f.kitchenFiller)||0)/2;
          if(filler>.0001)for(const d of [-1,1]){
            const mx=d*(f.L/2-filler/2);
            lb(mx,0,f.H-.025,filler,f.P+.02,.05,[.85,.84,.82,1]);
            lb(mx,0,.10+(f.H-.15)/2,filler,f.P*.94,f.H-.15,[.88,.89,.9,1]);
          }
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
              if(mod.type==="hob"){
                mark.material?.(5);
                lb(mx,f.P*.065,f.H+.718,mL*.952,.487,.068,brass);
                lb(mx,f.P*.065,f.H+.679,mL*.86,.396,.012,steel);
                lb(mx,f.P*.279,f.H+1.012,.309,.226,.527,brass);
                lb(mx,f.P*.065-.246,f.H+.708,mL*.917,.012,.027,dark);
                for(const d of [-1,1])lb(mx+d*mL*.29,0,f.H+.668,.075,.05,.01,[1,.91,.7,1]);
                mark.material?.(7);
              }else if (Array.isArray(f.wallCabinets) && f.wallCabinets[mi]) {
                const cabY = f.P * 0.5 - 0.175;
                lb(mx, cabY, 1.83, Math.max(0.06, mL - 0.012), 0.35, 0.70, isActM ? [0.74,0.90,0.98,1] : [0.95,0.94,0.92,1]);
                lb(mx, cabY - 0.18, 1.54, mL * 0.42, 0.018, 0.018, chrome);
              }
              lb(mx, -f.P*0.48, f.H - 0.16, mL * 0.45, 0.02, 0.022, chrome);
              if (mod.type === "sink") {
                lb(mx,0,f.H+.007,mL*.72,f.P*.68,.02,chrome);lb(mx,0,f.H+.018,mL*.643,f.P*.584,.01,steel);
                lc(mx,f.P*.397,f.H,f.H+.253,.018,12,brass);lb(mx,f.P*.25,f.H+.241,.027,.207,.026,brass);
              } else if (mod.type === "hob") {
                lb(mx,0,f.H+.006,mL*.76,f.P*.72,.02,[.10,.12,.15,1]);
                for(let i of [-1,1])for(let t of [-1,1]){
                  lc(mx+i*.175,t*.1,f.H+.016,f.H+.019,t>0?.089:.074,24,brass);
                  lc(mx+i*.175,t*.1,f.H+.019,f.H+.022,t>0?.083:.068,24,dark)
                }
              } else if (mod.type === "dishwasher") {
                lb(mx, -f.P*0.49, f.H - 0.10, mL * 0.86, 0.018, 0.06, [0.22,0.26,0.32,1]);
              }
            }
          });
        } else {
          lb(0, 0, f.H/2, f.L, f.P, f.H, [0.92,0.92,0.91,1]);
        }
        objects.push({type:"furniture",id:f.id,priority:f.kind==="rug"?2:1,cx:f.x,cy:f.H/2,cz:-f.y,hx:f.L/2,hy:Math.max(0.08,f.H/2),hz:f.P/2,yaw});
      }
    }

    // 3D Wall Creation Start Marker & Translucent 3D Ghost Wall Preview (Chiudi Vano / +Muro 3D)!
    mark(null);
    if (active && draw3DStart) {
      pushBox(tris, draw3DStart.x, draw3DStart.y, 1.35, 0.16, 0.16, 2.70, 0, [0.14, 0.90, 0.55, 0.72]);
    }
    if (active && ProjectStore.wallPreview) {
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
    if (active && stretchGuide3D) {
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
      const extBack = 0, extFwd = 2;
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
        const {edge:insetPts,triangles}=Utils.thermalFootprint(rm.poly);
        const z0 = 0.016, z1 = Math.max(0.5, hSp - 0.016);
        for(const tri of triangles)for(const p of tri){
          spTris.push(p.x,z0,-p.y,0,1,0,...flCol);
        }
        for(const tri of triangles)for(const p of tri){
          spTris.push(p.x,z1,-p.y,0,1,0,...tpCol);
        }
        for (let i = 0; i < insetPts.length; i++) {
          const a = insetPts[i], b = insetPts[(i + 1) % insetPts.length];
          // 2) Vertical inner space-boundary surface (Confine di Spazio)
          const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, nx = -dy/l, ny = dx/l;
          const p1 = [a.x, z0, -a.y], p2 = [b.x, z0, -b.y], p3 = [b.x, z1, -b.y], p4 = [a.x, z1, -a.y];
          for (const pt of [p1,p2,p3,p1,p3,p4]) spTris.push(pt[0], pt[1], pt[2], nx, 0, -ny, ...sdCol);
          // 4) Crisp wireframe edges of the heated net volume prism
          lines.push(a.x, z0, -a.y, 0,1,0,...eCol, b.x, z0, -b.y, 0,1,0,...eCol);
          lines.push(a.x, z1, -a.y, 0,1,0,...eCol, b.x, z1, -b.y, 0,1,0,...eCol);
          lines.push(a.x, z0, -a.y, 0,1,0,...eCol, a.x, z1, -a.y, 0,1,0,...eCol);
        }
      }
      // Put IfcSpace volumes BEFORE transparent walls in transTris
      if(g)append(transTris,spTris);else for(let i=spTris.length;i>0;i-=30000)transTris.unshift(...spTris.slice(Math.max(0,i-30000),i));
    }


    if(!g){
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


    }
    // Draw 3D Selection Gizmo Box around selected item!
    if (sel) {
      const spk = objects.find(p => p.type === sel.type && p.id === sel.id && (sel.vIdx === undefined || p.vIdx === sel.vIdx));
      if (spk) {const gap=spk.type==="furniture"&&st.furniture.some(o=>o.id===spk.id&&o.kind==="sofa")?.001:.04;
      pushGizmoBox(lines,spk.cx,spk.cy,spk.cz,spk.hx+gap,spk.hy+gap,spk.hz+gap,spk.yaw);}
    }


    if(g){
      mark(null);
      for(let j=0;j<lines.length;j+=10)g.edges.push(lines[j],lines[j+1]+dz,lines[j+2],lines[j+6],lines[j+7],lines[j+8],lines[j+9]);
      return;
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


  function resize(){
    if(!gl)return;
    const dpr=Math.min(window.devicePixelRatio||1,2), r=canvas.getBoundingClientRect();
    if(!r.width||!r.height)return;
    const w=Math.round(r.width*dpr),h=Math.round(r.height*dpr);
    if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h}
    gl.viewport(0,0,w,h);render();
  }
  function render() {
    if (!gl || (gl.isContextLost && gl.isContextLost()) || !progLit || !canvas.width || !canvas.height) return;
    if(!canvas.clientWidth||!canvas.clientHeight)return;
    if (bgTheme3D === "light") gl.clearColor(1.0, 1.0, 1.0, 1);
    else if (thermalMode3D) gl.clearColor(0.93, 0.945, 0.965, 1);
    else gl.clearColor(0.035, 0.048, 0.072, 1);
    if(!engine)gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    projMat = Utils.Mat4.perspective(46*Math.PI/180, canvas.width/canvas.height, 0.08, 450);
    const eye = [orbit.tx+orbit.dist*Math.cos(orbit.pitch)*Math.sin(orbit.yaw), orbit.ty+orbit.dist*Math.sin(orbit.pitch), orbit.tz+orbit.dist*Math.cos(orbit.pitch)*Math.cos(orbit.yaw)];
    viewMat = Utils.Mat4.lookAt(eye, [orbit.tx, orbit.ty, orbit.tz], [0,1,0]);
    const mvp = Utils.Mat4.multiply(projMat, viewMat);

    if(engine&&engine.pickMap){
      try{drawEngine(mvp,eye);return}catch(e){fallback3(e);rebuildScene();return}
    }
    // ZERO textures in IFC Spaziale mode! Floor textures OR 2D Paper Sheet on ground drawn in standard 3D view
    if (!thermalMode3D) {
      if (showFloor2DSheet && floor2DBuf && floor2DCount > 0 && texFloor2D) {
        drawTex(floor2DBuf, floor2DCount, mvp, 0.94, texFloor2D);
      } else {
        for (const fm of floorMeshes) {
          const fTex = getFloorTexture(Textures.resolveKey(fm.mat));
          if (fTex) drawTex(fm.buf, fm.count, mvp, 1.0, fTex, true);
        }
      }
    }

    gl.useProgram(progLit);
    gl.uniformMatrix4fv(uniformSlot(gl,progLit,"uMVP"),false,mvp);
    gl.uniform3fv(uniformSlot(gl,progLit,"uEye"),new Float32Array(eye));
    gl.uniform1f(uniformSlot(gl,progLit,"uStudio"),studio?1:0);
    gl.uniform1f(uniformSlot(gl,progLit,"uFlat"), thermalMode3D ? 1.0 : 0.0);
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
    if(engine&&wz>engine.state.clipZ+.005)return null;
    const x = wx, y = wz, z = -wy;
    const w = mvp[3]*x + mvp[7]*y + mvp[11]*z + mvp[15];
    if (w <= 0.1) return null;
    const r = overlayBounds||canvas.getBoundingClientRect();
    return { x: ((mvp[0]*x+mvp[4]*y+mvp[8]*z+mvp[12])/w*0.5+0.5)*r.width, y: (0.5-(mvp[1]*x+mvp[5]*y+mvp[9]*z+mvp[13])/w*0.5)*r.height };
  }

  // Visual selection is scoped to the current project/floor. No changes to the BIM data.
  const measured=new Set();
  let measuredState=null, measuredFloor=null;
  function syncMeasures(st){
    if(measuredState!==st||measuredFloor!==st.activeFloorId){
      measured.clear();measuredState=st;measuredFloor=st.activeFloorId;
    }
    for(const id of measured)if(!st.rooms.some(r=>r.id===id))measured.delete(id);
  }
  function toggleMeasure(id){
    syncMeasures(ProjectStore.state);
    if(measured.has(id))measured.delete(id);else measured.add(id);
    showWallLabels=false;
    const b=el3('btn3DWallLabels');
    b.classList.remove('active');b.setAttribute('aria-pressed','false');
    const last=Array.from(measured).pop();
    ProjectStore.setSelected(last==null?null:{type:'room',id:last},false);
    render();
  }
  function tapRoom(pt,hit){
    if(OpeningReview.active||ProjectStore.multiWallMode||draw3DMode||thermalMode3D)return false;
    const rect=canvas.getBoundingClientRect();
    for(const node of el3('overlay3DLabels').querySelectorAll('[data-room-tap]')){
      const q=node.getBoundingClientRect(),x=pt.x+rect.x,y=pt.y+rect.y;
      if(x>=q.left&&x<=q.right&&y>=q.top&&y<=q.bottom){
        toggleMeasure(node.dataset.roomTap);return true;
      }
    }
    if(hit?.type==='room'){Workshop.floor(hit.id);return true}
    if(!engine&&!hit){
      const {pN,rd}=screenRay(pt.x,pt.y),p=Utils.rayPlaneY(pN,rd,.004);
      const r=p&&ProjectStore.state.rooms.find(r=>r.poly&&Utils.pointInPoly(p[0],-p[2],r.poly));
      if(r){Workshop.floor(r.id);return true}
    }
    return false;
  }
  let overlayBounds=null;
  function render3DOverlayPills(mvp){
    try{overlayBounds=canvas.getBoundingClientRect();return composeOverlay(mvp)}finally{overlayBounds=null}
  }
  function composeOverlay(mvp) {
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

    syncMeasures(st);
    const wallTags=[],reserved=[],cards=[],movingCut=engine?engine.state.clipZ:Infinity;
    const review=OpeningReview.active;
    const focusOp=!review&&sel?.type==="opening"?st.openings.find(o=>o.id===sel.id):null;
    const rooms=(st.rooms||[]).filter(r=>r.poly?.length>=3);
    const picked=Array.from(measured,id=>rooms.find(r=>r.id===id)).filter(Boolean);
    const visible=w=>ProjectStore.isLayerOn(w.wallType==='partition'?'MURI_INTERNI_TRAMEZZI':'MURI_ESTERNI');
    function dimension(a,b,z,len,w,room,off){
      if(focusOp?.hostWallId===w?.id&&focusOp)return;
      const pos=p=>projectToScreen3D(p.x,p.y,z,mvp);
      const pStart=pos(a),pEnd=pos(b),pMid=pos({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
      if(!pStart||!pEnd||!pMid)return;
      const span=Math.hypot(pEnd.x-pStart.x,pEnd.y-pStart.y);
      if(span<8)return;
      svgLines.push('<g '+(room?'data-room-edge="'+Security.escAttr(room.id)+'"':'data-inner-wall="'+Security.escAttr(w.id)+'"')+' data-elevation="'+z.toFixed(3)+'" data-offset="'+off+'" data-length="'+len.toFixed(3)+'">');
      addArrowLine(pStart,pEnd,'#ffffff',4.2,'7 4');
      addArrowLine(pStart,pEnd,'#d5182c',2,'7 4');
      svgLines.push('</g>');
      wallTags.push({w,pStart,pEnd,pMid,len,room,span});
    }
    function card(w,lo,hi,sign,off){
      if(focusOp?.hostWallId===w.id)return;
      if(!w.wallCode||!visible(w))return;
      const vec=Utils.wallVec(w),face=t=>projectToScreen3D(w.x1+vec.ux*t+vec.nx*off,w.y1+vec.uy*t+vec.ny*off,Math.min(w.height,movingCut),mvp);
      for(const t of [lo,hi]){
        const a=face(t),b=projectToScreen3D(w.x1+vec.ux*t+vec.nx*off,w.y1+vec.uy*t+vec.ny*off,.03,mvp);
        if(a&&b)svgLines.push('<line x1="'+a.x+'" y1="'+a.y+'" x2="'+b.x+'" y2="'+b.y+'" stroke="#303945" stroke-width="1.25" stroke-dasharray="4 4"/>')
      }
      const v=Utils.wallVec(w),t=Utils.wallCardPosition(w,st.openings,lo,hi);
      if(t==null)return;
      const z=Math.min(w.height,movingCut)*.48;
      const p=k=>projectToScreen3D(w.x1+v.ux*k+v.nx*(off+sign*.30),w.y1+v.uy*k+v.ny*(off+sign*.30),z,mvp);
      const a=p(t-.1),b=p(t+.1),mid=p(t);
      if(a&&b&&mid)cards.push({w,pStart:a,pEnd:b,pMid:mid,t});
    }
    if(!review&&!thermalMode3D&&movingCut>=0){
      if(picked.length){
        for(const r of picked){
          for(const e of Utils.roomDimensions(r,st.walls)){
            const w=e.matches[0]?.w,top=Math.min(w?.height||r.height||st.roomHeight,movingCut);
            dimension(e.a,e.b,Math.max(0,top-.20),e.len,Utils.editableEdge(e,st.walls),r,0);
            for(const {w} of e.matches){
              const v=Utils.wallVec(w),off=Utils.getWallOffsets(w);
              const along=p=>(p.x-w.x1)*v.ux+(p.y-w.y1)*v.uy;
              const a=along(e.a),b=along(e.b),sign=Math.sign(e.nx*v.nx+e.ny*v.ny);
              card(w,Math.max(0,Math.min(a,b)),Math.min(v.len,Math.max(a,b)),sign,off.sIn===sign?off.dIn:off.dOut);
            }
          }
        }
      }else if(showWallLabels){
        for(const w of st.walls){
          if(!visible(w))continue;
          const v=Utils.wallVec(w),off=Utils.getWallOffsets(w),cs=Utils.getWallClearSpan(w,st.walls);
          const pos=t=>({x:w.x1+v.ux*t+v.nx*off.dIn,y:w.y1+v.uy*t+v.ny*off.dIn});
          dimension(pos(cs.startTrim),pos(v.len-cs.endTrim),Math.max(0,Math.min(w.height,movingCut)-.20),cs.clearLen,w,null,off.dIn);
          if(sel?.id===w.id)card(w,cs.startTrim,v.len-cs.endTrim,off.sIn,off.dIn);
        }
      }
    }
    if(ProjectStore.contact){
      const {a,b}=ProjectStore.contact,p=projectToScreen3D(a.x,a.y,.045,mvp),q=projectToScreen3D(b.x,b.y,.045,mvp);
      if(p&&q)svgLines.push('<line x1="'+p.x+'" y1="'+p.y+'" x2="'+q.x+'" y2="'+q.y+'" stroke="#00b989" stroke-width="4"/>')
    }
    const bounds=box.getBoundingClientRect();
    const strip=el3('roomStats3');
    const summaries=[];
    const num=n=>n.toFixed(2).replace('.',',');
    if(!review&&!thermalMode3D&&movingCut>=0){
      for(const rm of picked){
        const m=Utils.computeRoomNetArea(rm,st.walls,st.columns);
        const h=Utils.getRoomEffectiveHeight(rm,st.roomHeight).hm;
        const vol=Utils.isRoomExternal(rm)?'esterno':num(m.netArea*h)+' m³';
        const dims=Utils.roomDimensions(rm,st.walls).map(e=>String(Utils.fmtDim(e.len,st.unit)).replace('.',','));
        const title=Security.escHtml([rm.code,rm.use].filter(Boolean).join(' · '));
        summaries.push('<div data-mat="'+Security.escAttr(rm.id)+'"><b>'+title+'</b><span>'+num(m.netArea)+' m² · '+vol+'</span><small>'+Security.escHtml(dims.join(' · ')+' '+st.unit)+'</small><button type="button" aria-label="Deseleziona '+Security.escAttr(rm.code||'vano')+'">×</button></div>');
      }
    }
    const content=summaries.join('');
    if(strip._content!==content){
      strip._content=content;strip.innerHTML=content;strip.hidden=!content;
      strip.scrollLeft=strip.scrollWidth;
    }
    if(content){
      const bar=el3('bar3DControls').getBoundingClientRect();
      strip.style.top=Math.round(bar.bottom-bounds.top+6)+'px';
    }
    for(const node of document.querySelectorAll('#roomStats3,#bar3DControls,#miniMenu,#pane-view3d .left-dock,#badge3D,#prBar,#floatingUndoRedo,#prMenu,#prTask,#compassHud')){
      const q=node.getBoundingClientRect();
      if(q.width&&q.height)reserved.push({x:q.x-bounds.x+q.width/2,y:q.y-bounds.y+q.height/2,w:q.width,h:q.height});
    }
    if(focusOp&&!thermalMode3D&&movingCut>=0){
      const o=focusOp,w=ProjectStore.getWallById(o.hostWallId);
      const lyr=o.kind==="door"?"INFISSI_PORTE":o.kind==="aperture"?"INFISSI_APERTURE":"INFISSI_FINESTRE";
      if(w&&visible(w)&&ProjectStore.isLayerOn(lyr)){
        const v=Utils.wallVec(w),off=Utils.getWallOffsets(w),cs=Utils.getWallClearSpan(w,st.walls);
        const mid7=(o.zElevation||0)+o.height/2;
        const z=Math.max(0,Math.min(mid7,movingCut-.055));
        svgLines.push('<g data-opening-height="'+z.toFixed(3)+'">');
        const at=t=>projectToScreen3D(w.x1+v.ux*t+v.nx*off.dIn,w.y1+v.uy*t+v.ny*off.dIn,z,mvp);
        const p=[cs.startTrim,o.distanceFromStart,o.distanceFromStart+o.width,v.len-cs.endTrim].map(at);
        const marks=["A","B"];
        for(let i=0;i<3;i++){
          const a=p[i],b=p[i+1];
          if(!a||!b)continue;
          addArrowLine(a,b,"#fff",5,"6 3");
          addArrowLine(a,b,i===1?"#00847d":"#d5182c",2.25,"6 3");
        }
        svgLines.push('</g>');
        // I riferimenti seguono gli estremi interni anche ruotando la camera.
        const placed=[];
        for(const [j,end] of [0,3].entries()){
          const q=p[end];if(!q)continue;
          let x=Utils.clamp(q.x,13,bounds.width-13),y=Utils.clamp(q.y,13,bounds.height-13);
          if(placed.some(a=>Math.hypot(a.x-x,a.y-y)<25))y+=y+28<bounds.height-12?28:-28;
          placed.push({x,y});reserved.push({x,y,w:26,h:26});
          htmlPills+='<span class="edge6" data-edge="'+marks[j]+'" style="left:'+x.toFixed(1)+'px;top:'+y.toFixed(1)+'px">'+marks[j]+'</span>';
        }
      }
    }
    const fits=(x,y,w,h)=>x>w/2&&x<bounds.width-w/2&&y>h/2&&y<bounds.height-h/2&&
      !reserved.some(a=>Math.abs(a.x-x)<(a.w+w)/2+2&&Math.abs(a.y-y)<(a.h+h)/2+2);
    // Lascia spazio alle quote più esterne prima di collocare le etichette dei vani.
    const fixedLabels=[];
    if(bounds.width<=540&&!picked.length&&showWallLabels&&!review&&!thermalMode3D){
      const ordered=wallTags.slice().sort((a,b)=>a.pMid.y-b.pMid.y);
      for(const list of [ordered,ordered.slice().reverse()]){
        for(const tag of list){
          const {x,y}=tag.pMid;
          if(!fits(x,y,74,74))continue;
          const slot={x,y,w:74,h:74};
          fixedLabels.push(slot);reserved.push(slot);break;
        }
      }
    }
    if(!review&&movingCut>=0&&(picked.length||showRoomLabels||thermalMode3D)){
      const list=thermalMode3D?rooms:[...picked,...rooms.filter(r=>showRoomLabels&&!measured.has(r.id))];
      for(const rm of list){
        const selected=measured.has(rm.id),spot=Utils.roomAnchor(rm);
        const p=projectToScreen3D(spot.x,spot.y,Math.min(movingCut,rm.height||st.roomHeight)*.76,mvp);
        if(!p)continue;
        let {x,y}=p;const code=Security.escHtml(rm.code||'Vano'),name=Security.escHtml(rm.use||'');
        let sub='';
        if(thermalMode3D){
          const m=Utils.computeRoomNetArea(rm,st.walls,st.columns);
          const h=Utils.getRoomEffectiveHeight(rm,st.roomHeight).hm;
          const number=n=>n.toFixed(2).replace('.',',');
          sub='<span class="r-sub">'+number(m.netArea)+' m²'+(Utils.isRoomExternal(rm)?' · est.':' · '+number(m.netArea*h)+' m³')+'</span>';
        }
        let dot7="";
        if(!thermalMode3D){
          const net=Utils.computeRoomNetArea(rm,st.walls,st.columns).netArea;
          const rai=Utils.computeRoomRAI(rm,st.walls,st.openings,st.rooms,Schedules.getRaiRatio(),Schedules.getGlassFactor());
          const label7={ok:"RAI positivo",ko:"RAI sotto soglia",pending:"RAI da verificare"}[rai.status];
          if(label7)dot7='<i role="img" class="rai7 '+rai.status+'" title="'+label7+'" aria-label="'+label7+'"></i>';
          sub='<span class="r-sub">'+num(net)+' m²</span>';
        }
        let w=thermalMode3D?132:Math.min(130,Math.max(75,name.length*6.4+15,code.length*7+15)),h=48;
        const compact=!thermalMode3D&&(picked.length>0||!fits(x,y,w,h));
        let short=compact?code.replace(/^VANO\s+(?=\d)/i,''):code;
        if(compact){
          w=Math.max(63,short.length*6.3+16);h=34;
          if(!fits(x,y,w,h)){
            // Floor is already named in the selector. Retain the local identifier.
            short=short.replace(/^(?:PT|P[0-9]+|S[0-9]+)-(?=[AB]\d+$)/,'');
            w=Math.max(63,short.length*6.3+16);
          }
        }
        // Se due etichette si sovrappongono, sposta la più piccola al posto libero più vicino.
        if(!fits(x,y,w,h)){
          if(x<0||y<0||x>bounds.width||y>bounds.height)continue;
          let best=null,dist=Infinity;
          for(let dy=-100;dy<=100;dy+=5)for(let dx=-100;dx<=100;dx+=5){
            const d=dx*dx+dy*dy;
            if(d<dist&&fits(x+dx,y+dy,w,h)){dist=d;best=[x+dx,y+dy]}
          }
          if(!best)continue;
          if(dist>324)svgLines.push('<line x1="'+x+'" y1="'+y+'" x2="'+best[0]+'" y2="'+best[1]+'" stroke="#21465a" stroke-width="1.25" stroke-dasharray="3 2"/>');
          [x,y]=best;
        }
        reserved.push({x,y,w,h});
        htmlPills+='<div class="dim3d-pill room-3d'+(selected?' measured':'')+'" data-room-tap="'+Security.escAttr(rm.id)+'" style="left:'+x.toFixed(2)+'px;top:'+y.toFixed(2)+'px"><span class="r-code">'+short+'</span>'+(compact?'':'<span class="r-use">'+name+'</span>')+sub+dot7+'</div>';
      }
    }
    if (thermalMode3D) {
      for (const w of st.walls) {
        if (w.wallType !== "external") continue;
        const v = Utils.wallVec(w), outNx = -v.nx * w.innerSide, outNy = -v.ny * w.innerSide;
        const exp = Utils.cardinalFromNormal(outNx, outNy, st.northDeg || 0);
        const spE = projectToScreen3D((w.x1+w.x2)/2 + outNx*0.35 + v.nx*Utils.getWallOffsets(w).dOut, (w.y1+w.y2)/2 + outNy*0.35 + v.ny*Utils.getWallOffsets(w).dOut, w.height * 0.60, mvp);
        if (spE) htmlPills += `<span class="dim3d-pill exp-tag" style="left:${spE.x.toFixed(1)}px;top:${spE.y.toFixed(1)}px;">🧭 ${exp.code} (${exp.azimutDeg}°)</span>`;
      }
    }
    const _revOn = (typeof OpeningReview !== "undefined" && OpeningReview.active);
    let doorActions=null;
    if(!_revOn&&sel?.type==="opening"&&ProjectStore.isLayerOn("INFISSI_PORTE")){
      const op=st.openings.find(o=>o.id===sel.id&&o.kind==="door"&&o.doorType!=="basculante"&&o.doorType!=="scorrevole");
      const w=op&&ProjectStore.getWallById(op.hostWallId);
      if(w){
        const p=ProjectStore.getHostedWorld(op),d=Utils.getWallOffsets(w).dMid;
        const center=projectToScreen3D(p.x+p.nx*d,p.y+p.ny*d,(op.zElevation||0)+op.height*.52,mvp);
        if(center&&center.x>0&&center.x<bounds.width&&center.y>0&&center.y<bounds.height){
          const x=Utils.clamp(center.x,43,bounds.width-43),y=Utils.clamp(center.y+(center.y>85?-36:36),22,bounds.height-22);
          reserved.push({x,y,w:82,h:40});doorActions=op.id;
          for(const [cmd,offset,glyph,label] of [["sense",-20,"↻","Inverti spinta e tiro"],["mirror",20,"⇄","Specchia cerniere sinistra e destra"]]){
            htmlPills+='<button type="button" class="dim3d-pill hingeControl" data-hinge="'+cmd+'" data-host="'+Security.escAttr(op.id)+'" title="'+label+'" aria-label="'+label+'" style="left:'+(x+offset).toFixed(1)+'px;top:'+y.toFixed(1)+'px">'+glyph+'</button>';
          }
        }
      }
    }
    if (_revOn) {
      for (const op of st.openings) {
        const w = ProjectStore.getWallById(op.hostWallId); if (!w) continue;
        const v = Utils.wallVec(w), midA = op.distanceFromStart + op.width / 2;
        const sp = projectToScreen3D(Utils.getWallFaces(w).in1.x + v.ux * midA, Utils.getWallFaces(w).in1.y + v.uy * midA, (OpeningReview.view(op)._revState === "none" ? w.height * 0.5 : OpeningReview.view(op).zElevation + OpeningReview.view(op).height * 0.55), mvp);
        if (!sp) continue;
        const stInfo = OpeningReview.styleOf(op);
        reserved.push({...sp,w:94,h:42});htmlPills += `<button class="dim3d-pill rev-pill" style="left:${sp.x.toFixed(1)}px;top:${sp.y.toFixed(1)}px;background:${stInfo.badgeBg};border-color:${stInfo.stroke2D};color:#fff;" data-review="${Security.escAttr(op.id)}">${Security.escHtml(stInfo.short)} ${op.width.toFixed(2)}m</button>`;
      }
    }
    if(!_revOn&&showOpeningLabels){
      for(const op of st.openings){
        if(op===focusOp)continue;
        const layer=op.kind==="door"?"INFISSI_PORTE":op.kind==="aperture"?"INFISSI_APERTURE":"INFISSI_FINESTRE";
        if(!ProjectStore.isLayerOn(layer))continue;
        const p=ProjectStore.getHostedWorld(op),sp=projectToScreen3D(p.x,p.y,(op.zElevation||0)+op.height*.5,mvp);
        if(!sp||!fits(sp.x,sp.y,96,44))continue;
        reserved.push({...sp,w:96,h:44});
        htmlPills+='<button type="button" class="dim3d-pill op-tag" style="left:'+sp.x+'px;top:'+sp.y+'px" data-opening="'+Security.escAttr(op.id)+'"><span class="op-code">'+Security.escHtml(op.code)+'</span><span class="op-dim">'+Utils.fmtDim(op.width,st.unit)+'×'+Utils.fmtDim(op.height,st.unit)+'</span></button>';
      }
    }

    const k12=sel?.type==="furniture"&&ProjectStore.getSelectedObj();
    if(k12?.kind==="kitchen"&&!thermalMode3D&&ProjectStore.isLayerOn("ARREDI")){
      const rad=(k12.rotDeg||0)*Math.PI/180, c=Math.cos(rad), sn=Math.sin(rad),placed=[];
      const btn=(m,z,isCab)=>{
        const x=m.xCenter, y=-k12.P*.48,pt=projectToScreen3D(k12.x+x*c-y*sn,k12.y+x*sn+y*c,z,mvp);
        if(!pt)return;
        const has=k12.wallCabinets?.[m.index],id="M"+(m.index+1);
        const title=isCab?(has?"Rimuovi pensile ":"Aggiungi pensile "):"Modifica modulo ";
        const bg=isCab?(has?"#b31c36":"#027044"):(k12.activeModIdx===m.index?"#016392":"#132e42");
        for(let n=0;n<12&&placed.some(p=>Math.abs(p.x-pt.x)<35&&Math.abs(p.y-pt.y)<34);n++)pt.y+=isCab?-35:35;
        placed.push(pt);reserved.push({...pt,w:34,h:33});
        htmlPills+='<button type="button" class="dim3d-pill cab12" aria-label="'+title+id+'" title="'+title+id+'" data-host="'+Security.escAttr(k12.id)+'" data-'+(isCab?"cab12":"unit12")+'="'+m.index+'" style="left:'+pt.x.toFixed(1)+'px;top:'+pt.y.toFixed(1)+'px;--cab-bg:'+bg+'">'+(isCab?(has?"−":"+"):id)+'</button>';
      };
      const mods=ProjectStore.getKitchenModules(k12);
      for(const m of mods)if(!["hob","oven","fridge"].includes(m.type))btn(m,1.52,true);
      for(const m of mods)btn(m,.65,false);
    }
    // 3. Selected Furniture / Column: omit height for Rug and Tables; single Ø for Round, single L for Square!
    if (sel && (sel.type === "furniture" || sel.type === "column") && k12?.kind!=="kitchen") {
      const obj = ProjectStore.getSelectedObj();
      if (obj) {
        const sp = projectToScreen3D(obj.x, obj.y, obj.H + 0.14, mvp);
        if (sp) {
          let dimTxt = `(${Utils.fmtDim(obj.L,st.unit)}×${Utils.fmtDim(obj.P,st.unit)}×${Utils.fmtDim(obj.H,st.unit)} ${st.unit})`;
          if(obj.kind==="kitchen")dimTxt="Configura i moduli";
          if(obj.kind==="sofa")dimTxt=["L","P","H"].map(k=>k+" "+Utils.fmtDim(obj[k],st.unit)).join(" · ")+" "+st.unit;
          if (obj.kind === "rug") dimTxt = `(${Utils.fmtDim(obj.L,st.unit)}×${Utils.fmtDim(obj.P,st.unit)} ${st.unit})`;
          else if (obj.kind === "table") {
            if (obj.variant === "round_110" || obj.variant === "coffee_80") dimTxt = `(Ø ${Utils.fmtDim(obj.L,st.unit)} ${st.unit})`;
            else if (obj.variant === "sq_90") dimTxt = `(${Utils.fmtDim(obj.L,st.unit)}×${Utils.fmtDim(obj.L,st.unit)} ${st.unit})`;
            else dimTxt = `(${Utils.fmtDim(obj.L,st.unit)}×${Utils.fmtDim(obj.P,st.unit)} ${st.unit})`;
          }
          reserved.push({...sp,w:94,h:42});htmlPills += `<button class="dim3d-pill op-tag obj-dim" style="left:${sp.x.toFixed(1)}px;top:${sp.y.toFixed(1)}px;" data-object="1"><span class="op-code">${Security.escHtml(obj.label)}</span><span class="op-dim">${Security.escHtml(dimTxt)}</span></button>`;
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
          reserved.push({...sp,w:94,h:42});htmlPills += `<button class="dim3d-pill op-tag obj-dim" style="left:${sp.x.toFixed(1)}px;top:${sp.y.toFixed(1)}px;border-color:#facc15;color:#fef08a;" data-inspect="1"><span class="op-code">${Security.escHtml(mainTitle)}</span>${sub ? `<span class="op-dim">${Security.escHtml(sub)}</span>` : ""}</button>`;
        }
        if (p.wall) {
          const wv = Utils.wallVec(p.wall), offIn = Utils.getWallMountedOffset(p.wall,obj.side,.08);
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
    if(showWallBases||!engine){
    const pO = projectToScreen3D(0, 0, 0.03, mvp);
    const pX = projectToScreen3D(1.24, 0, 0.03, mvp);
    const pY = projectToScreen3D(0, 1.24, 0.03, mvp);
    const pZ = projectToScreen3D(0, 0, 1.24, mvp);
    const oCol = (bgTheme3D === "light" || thermalMode3D) ? "#0f172a" : "#cbd5e1";
    if (pO) htmlPills += `<span class="axis3d-lbl" style="left:${pO.x.toFixed(1)}px;top:${(pO.y+10).toFixed(1)}px;color:${oCol};">0,0,0</span>`;
    if (pX) htmlPills += `<span class="axis3d-lbl" style="left:${pX.x.toFixed(1)}px;top:${pX.y.toFixed(1)}px;color:#ef4444;">X</span>`;
    if (pY) htmlPills += `<span class="axis3d-lbl" style="left:${pY.x.toFixed(1)}px;top:${pY.y.toFixed(1)}px;color:#22c55e;">Y</span>`;
    if (pZ) htmlPills += `<span class="axis3d-lbl" style="left:${pZ.x.toFixed(1)}px;top:${pZ.y.toFixed(1)}px;color:#3b82f6;">Z</span>`;
    }
    for(const slot of fixedLabels)reserved.splice(reserved.indexOf(slot),1);
    // Fixed world anchors. A card never hops between candidate screen positions.
    for(const tag of [...wallTags,...cards]){
      const {w,pStart:a,pEnd:b,pMid:{x,y},len,room}=tag;
      const isCode=tag.t!=null;
      const label=isCode?String(w.wallCode):String(Utils.fmtDim(len,st.unit)).replace('.',',')+' '+st.unit;
      let ang=Math.atan2(b.y-a.y,b.x-a.x);
      if(Math.abs(ang)>Math.PI/2)ang+=ang>0?-Math.PI:Math.PI;
      const width=label.length*6.8+11,height=21,c=Math.abs(Math.cos(ang)),s=Math.abs(Math.sin(ang));
      const bw=width*c+height*s,bh=width*s+height*c;
      if(!fits(x,y,bw,bh))continue;
      reserved.push({x,y,w:bw,h:bh});
      const style='left:'+x.toFixed(2)+'px;top:'+y.toFixed(2)+'px;transform:translate(-50%,-50%) rotate('+ang.toFixed(5)+'rad)';
      if(room){
        if(w)htmlPills+='<button type="button" class="dim3d-pill wallMeasure" data-length-for="'+Security.escAttr(room.id)+'" data-wall="'+Security.escAttr(w.id)+'" title="Modifica lunghezza parete" style="'+style+'"><span class="wallMeasureValue">'+Security.escHtml(label)+'</span></button>';
        else htmlPills+='<span class="dim3d-pill roomLength" data-length-for="'+Security.escAttr(room.id)+'" style="'+style+'">'+Security.escHtml(label)+'</span>';
      }else{
        const title='Modifica lunghezza parete '+(w.wallCode||'');
        htmlPills+='<button type="button" class="dim3d-pill wall-red '+(isCode?'wallCard':'wallMeasure')+'" data-wall="'+Security.escAttr(w.id)+'" '+(isCode?'data-along="'+tag.t.toFixed(3)+'"':'')+' style="'+style+'" title="'+Security.escAttr(title)+'"><span class="'+(isCode?'dim3d-wall-id':'wallMeasureValue')+'">'+Security.escHtml(label)+'</span></button>';
      }
    }
    const html=`<svg id="svg3DDims">${svgLines.join("")}</svg>`+htmlPills;
    if(html!==box._lastHTML){box._lastHTML=html;box.innerHTML=html}
  }
  function drawTex(buf,cnt,mvp,alpha,tex,floor=false) {
    if (!progTex || !buf || cnt <= 0 || !tex) return;
    gl.useProgram(progTex); gl.uniformMatrix4fv(uniformSlot(gl,progTex,"uMVP"),false,mvp); gl.uniform1f(uniformSlot(gl,progTex,"uAlpha"),alpha);
    const mask=floor&&studio&&studioMask&&!thermalMode3D;
    if(mask){gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,studioMask)}
    gl.uniform3fv(uniformSlot(gl,progTex,"uMap"),mask?maskUV:[0,0,0]);
    gl.uniform1i(uniformSlot(gl,progTex,"uMask"),mask?1:0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,tex); gl.uniform1i(uniformSlot(gl,progTex,"uTex"),0); gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    const aP=gl.getAttribLocation(progTex,"aPos"), aU=gl.getAttribLocation(progTex,"aUV");
    if (aP >= 0) { gl.enableVertexAttribArray(aP); gl.vertexAttribPointer(aP,3,gl.FLOAT,false,20,0); }
    if (aU >= 0) { gl.enableVertexAttribArray(aU); gl.vertexAttribPointer(aU,2,gl.FLOAT,false,20,12); }
    gl.drawArrays(gl.TRIANGLES, 0, cnt);
    if (aP >= 0) gl.disableVertexAttribArray(aP);
    if (aU >= 0) gl.disableVertexAttribArray(aU);
  }

  function togglePanel3(open){
    el3('panel3').hidden=!open;
    el3('viewOptions3').setAttribute('aria-expanded',String(open));
  }
  el3('viewOptions3').addEventListener('click',()=>togglePanel3(el3('panel3').hidden));
  el3('close3').addEventListener('click',()=>{togglePanel3(false);el3('viewOptions3').focus()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!el3('panel3').hidden)el3('close3').click()});
  canvas.addEventListener('pointerdown',()=>togglePanel3(false));
  el3('edges3').addEventListener('change',()=>{
    showWallBases=el3('edges3').checked;
    el3('btnWallBases3D').classList.toggle('active',showWallBases);
    render();
  });
  el3('roomStats3').addEventListener('click',e=>{
    const row=e.target.closest('button')?.closest('[data-mat]');
    if(row)toggleMeasure(row.dataset.mat);
  });
  el3('editNorth3').addEventListener('click',()=>{togglePanel3(false);ProjectStore.setSelected({type:"north",id:"north"},true)});
  el3('compassHud').addEventListener('click',()=>{orbit.yaw=-getNorthDeg(ProjectStore.state)*Math.PI/180;render();UI.positionMiniMenu()});
  el3('btnStudio3D').addEventListener('click',()=>setStudio(!studio));
  for(const [id,method] of Object.entries({mode3:'setRenderMode',hour3:'setSunHour',cut3:'setClipZ',gap3:'setFloorExplosion',ao3:'setSSAO',sun3:'setShadows',dark3:'setDarkBackground'})){
    const input=el3(id);
    input.addEventListener('input',()=>controls3[method](input.type==='checkbox'?input.checked:input.value));
  }
  el3('pane-view3d').querySelectorAll('[data-catalog3]').forEach(b=>b.addEventListener('click',()=>UI.openCatalog(b.dataset.catalog3)));
  el3('overlay3DLabels').addEventListener('click',e=>{
    const b=e.target.closest('button.dim3d-pill');
    if(!b)return;
    const d=b.dataset;
    if(d.cab12!=null||d.unit12!=null){
      const o=ProjectStore.getSelectedObj(),idx=Number(d.cab12??d.unit12);
      if(!o||o.kind!=="kitchen"||o.id!==d.host||!ProjectStore.getKitchenModules(o)[idx])return;
      if(d.cab12!=null)ProjectStore.toggleKitchenWallCabinet(o.id,idx);
      else{o.activeModIdx=idx;ProjectStore.setSelected({type:"furniture",id:o.id},true);document.getElementById("inspector").scrollTop=0}
      return;
    }
    if(d.hinge){
      const o=ProjectStore.getSelectedObj();
      if(ProjectStore.selected?.type!=="opening"||o?.id!==d.host||o.kind!=="door")return;
      if(d.hinge==="mirror")ProjectStore.mirrorSelected();
      if(d.hinge==="sense")ProjectStore.rotateSelectedBy(90);
      return;
    }
    if(d.wall)UI.editDimByMeta({kind:'wall_total',wallId:d.wall});
    else if(d.review)OpeningReview.cycleOpening(d.review);
    else if(d.opening)UI.editOpeningDimsInline(d.opening);
    else if(d.object){
      if(ProjectStore.getSelectedObj()?.kind==="kitchen")ProjectStore.inspectorOpen=true;
      else UI.editObjDimsInline()
    }
    else if(d.inspect)ProjectStore.inspectorOpen=true;
  });

  // DIRECT 3D OBJECT DRAGGING: Touch & drag on a selected 3D object moves it directly in 3D space (floor plane for furniture, wall plane for MEP)!
  let firstHit23=null;
  function tapHit23(pt){
    const first=firstHit23;firstHit23=null;
    return first&&first.x===pt.x&&first.y===pt.y?first.hit:hitPickables(pt.x,pt.y);
  }
  new PointerController(canvas, {
    canRotateSelected: () => !!ProjectStore.getRotatableSelected(),
    onTwoFingerRotateStart() { const r=ProjectStore.getRotatableSelected(); if(r){ProjectStore.snapshot();rotStartDeg=r.getDeg();} },
    onTwoFingerRotate(d) { const r=ProjectStore.getRotatableSelected(); if(!r)return; const res=Utils.applyMagneticAngle(rotStartDeg+d,ProjectStore.angleSnapStep); r.setDeg(res.deg); Utils.showRotBadge(res.deg,res.snapped); ProjectStore.emit("rot3d"); },
    onWheelRotate: d => ProjectStore.rotateSelectedBy(d),
    resumeSingleAfterPinch: true,
    onTwoFingerStart() { clearTimeout(parHold3D); firstHit23=null; ProjectStore.endCornerDrag(); ProjectStore.endWallDrag(); drag3D = null; stretchGuide3D = null; },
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
      clearTimeout(parHold3D);firstHit23=null;
      if(pt.button>0){drag3D=null;return}
      if(SurveyToolbar.placing()){drag3D=null;return}
      const sel = ProjectStore.selected;
      const hit = hitPickables(pt.x, pt.y);
      firstHit23={x:pt.x,y:pt.y,hit};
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
      if (hit && Number.isFinite(hit.cy) && !((hit.type === "wall" || hit.type === "wall_endpoint") && ProjectStore.wallsLocked) && ((sel && hit.type === sel.type && hit.id === sel.id) || hit.type === "wall_endpoint")) {
        const { pN, rd } = screenRay(pt.x, pt.y);
        const g = Utils.rayPlaneY(pN, rd, hit.cy);
        if (g) {
          const isCorner = (hit.type === "wall_endpoint" || hit.type === "room_vertex");
          if (hit.type === "wall_endpoint") ProjectStore.setSelected({ type: "wall_endpoint", id: hit.id, endIdx: hit.endIdx }, false);
          else if (hit.type === "room_vertex") ProjectStore.setSelected({ type: "room_vertex", id: hit.id, vIdx: hit.vIdx }, false);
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
          drag3D = { startPx10:{...pt}, lastX: g[0], lastY: -g[2], startX, startY, grabOffX: g[0] - startX, grabOffY: -g[2] - startY, planeY: hit.cy, isCorner, axes, wallH };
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
          if(!drag3D.edited){
            if(Math.hypot(pt.x-drag3D.startPx10.x,pt.y-drag3D.startPx10.y)<=5)return;
            ProjectStore.snapshot();
            if(ProjectStore.selected?.type==='wall'){
              if(ProjectStore.selectedWallIds.size>1)ProjectStore.beginMultiWallDrag(ProjectStore.selectedWallIds);
              else ProjectStore.beginWallDrag(ProjectStore.selected.id);
            }
          }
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
              const locked=drag3D.lock10;
              if(locked&&Math.abs(locked.ux*rux+locked.uy*ruy)>.715){bestAxis=locked;bestDot=1}
              drag3D.lock10=bestDot>=.74?bestAxis:null;
              if (bestAxis && bestDot >= .74) {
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
            const sel10=ProjectStore.selected;
            if(sel10?.type==="wall"){
              const w=ProjectStore.getWallById(sel10.id),v=Utils.wallVec(w),ax=wx-drag3D.grabOffX-drag3D.startX,ay=wy-drag3D.grabOffY-drag3D.startY;
              const multi=ProjectStore.selectedWallIds.size>1;
              const hor=drag3D.horizontal10??=(Math.abs(ax)>=Math.abs(ay));
              const nx=multi?+hor:v.nx,ny=multi?+!hor:v.ny,t=ax*nx+ay*ny;
              stretchGuide3D={x0:drag3D.startX,y0:drag3D.startY,x1:drag3D.startX+t*nx,y1:drag3D.startY+t*ny,ux:nx*Math.sign(t),uy:ny*Math.sign(t),wallH:w.height||drag3D.wallH,parallel:true}
              const step=(wx-drag3D.lastX)*nx+(wy-drag3D.lastY)*ny;
              ProjectStore.moveSelectedDelta(nx*step,ny*step);
            }else ProjectStore.moveSelectedDelta(wx - drag3D.lastX, wy - drag3D.lastY);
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
      } else { orbit.yaw-=dx*0.0037; orbit.pitch=Utils.clamp(orbit.pitch+dy*0.0037,0.05,1.48); }
      render(); UI.positionMiniMenu();
    },
    onSingleUp() { clearTimeout(parHold3D);
      const edit=drag3D?.edited&&['wall','wall_endpoint'].includes(ProjectStore.selected?.type)?ProjectStore.selected.id:null;
      ProjectStore.endCornerDrag();ProjectStore.endWallDrag();drag3D=null;
      if(edit) ProjectStore.finishLocalJunctions(edit);
       if (stretchGuide3D) { stretchGuide3D = null; rebuildScene(); } },
    onTap(pt) {
      if(SurveyToolbar.placing()){insertOnFace7(pt);return}
      if (draw3DMode) {
        if(ProjectStore.furnitureMode)return Utils.toast("Esci dalla modalità Arredi per disegnare muri.");
        const st = ProjectStore.state;
        const hit = tapHit23(pt);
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
      const hit = tapHit23(pt);
      if (typeof OpeningReview !== "undefined" && OpeningReview.active && hit && hit.type === "opening") {
        OpeningReview.cycleOpening(hit.id);
        return;
      }
      if(hit?.type==="wall"){ProjectStore.toggleWallInMulti(hit.id);return}
      if(ProjectStore.multiWallMode&&!hit){ProjectStore.setSelected(null);return}
      if(hit?.type==="electrical"){ProjectStore.setSelected({type:"electrical",id:hit.id},true);return}
      if(tapRoom(pt,hit))return;
      ProjectStore.setSelected(hit ? { type: hit.type, id: hit.id, vIdx: hit.vIdx, endIdx: hit.endIdx } : null, false);
    },
    onDoubleTap(pt) {
      if(SurveyToolbar.placing()){insertOnFace7(pt);return}
      const hit = tapHit23(pt);
      if(hit?.type==="wall"){ProjectStore.toggleWallInMulti(hit.id);return}
      if(hit?.type==="electrical"){ProjectStore.setSelected({type:"electrical",id:hit.id},true);return}
      if(tapRoom(pt,hit))return;
      if (hit) ProjectStore.setSelected({ type: hit.type, id: hit.id, vIdx: hit.vIdx, endIdx: hit.endIdx }, true); else this.onZoom(1.6);
    }
  });

  canvas.addEventListener("pointermove", e => {
    if (draw3DMode) { canvas.style.cursor = "crosshair"; return; }
    if (e.buttons !== 0) { canvas.style.cursor = (drag3D && drag3D.mode === "move_obj") ? "move" : "grabbing"; return; }
    const rect = canvas.getBoundingClientRect();
    if(engine){canvas.style.cursor="grab";return}
    const hit = hitPickables(e.clientX - rect.left, e.clientY - rect.top);
    canvas.style.cursor = hit ? "pointer" : "default";
  });
  canvas.addEventListener("pointerup", () => { canvas.style.cursor = draw3DMode ? "crosshair" : "default"; });
  return { ...controls3, canvas, init:initGL, initGL, resize, render, rebuildScene, update360Texture, getSelectedScreenPos,
    toggleDrawWall3D() {
      draw3DMode = !draw3DMode; draw3DStart = null;
      if (!draw3DMode) ProjectStore.setWallPreview(null);
      const b = document.getElementById("btnDrawWall3D"); if (b) b.classList.toggle("active", draw3DMode);
      const bs = document.getElementById("btnSelect3D"); if (bs) bs.classList.toggle("active", !draw3DMode && !ProjectStore.multiWallMode);
      canvas.style.cursor = draw3DMode ? "crosshair" : "default";
      if (draw3DMode && ProjectStore.multiWallMode) ProjectStore.toggleMultiWallMode(false);
      rebuildScene();
      if (draw3DMode) Utils.toast("🧱 Modalità +Muro 3D: tocca 2 spigoli (o nodi verdi) per previsualizzare il muro!", 3200);
      return draw3DMode;
    },
    setSelectMode3D(silent7=false) {
      draw3DMode = false; draw3DStart = null;
      ProjectStore.setWallPreview(null);
      if (ProjectStore.multiWallMode) ProjectStore.toggleMultiWallMode(false);
      const b = document.getElementById("btnDrawWall3D"); if (b) b.classList.remove("active");
      const bs = document.getElementById("btnSelect3D"); if (bs) bs.classList.add("active");
      const bj = document.getElementById("btnJoinWalls3D"); if (bj) bj.classList.remove("active");
      canvas.style.cursor = "default";
      rebuildScene();
      if(!silent7)Utils.toast("🖱️ Seleziona 3D attivo: tocca un muro o oggetto (o 🔗 Unisci per selezionare 2 muri)");
    }, setSphereOpacity(v){sphereOpacity=v;render();}, toggleWallBases(){showWallBases=!showWallBases;render();return showWallBases;}, togglePhotoMesh(){showPhotoMesh=!showPhotoMesh;if(showPhotoMesh){buildPhotogrammetricMesh();Utils.toast("Mesh attiva!");}render();return showPhotoMesh;}, toggleOpeningLabels(){showOpeningLabels=!showOpeningLabels;render();return showOpeningLabels;}, setOpeningLabels(v){showOpeningLabels=!!v;const b=document.getElementById('btnToggle3DLabels');if(b)b.classList.toggle('active',showOpeningLabels);render();return showOpeningLabels;},
    setRoomLabels(on){showRoomLabels=!!on;document.getElementById('btn3DRoomLabels')?.setAttribute('aria-pressed',String(!!on));document.getElementById('btn3DRoomLabels')?.classList.toggle('active',!!on);render()},
    toggleRoomLabels(){showRoomLabels=!showRoomLabels;render();return showRoomLabels;},
    setStudio,
    setWallLabels(on){ measured.clear(); showWallLabels=!!on;el3('btn3DWallLabels')?.setAttribute('aria-pressed',String(showWallLabels)); const b=document.getElementById("btn3DWallLabels"); if(b) b.classList.toggle("active", showWallLabels); rebuildScene(); return showWallLabels; },
    toggleWallLabels(){ return WebGL3D.setWallLabels(!showWallLabels); },
    zoomBy(f){orbit.dist=Utils.clamp(orbit.dist/f,1.2,160);render()},
    followStorey(dz){orbit.ty+=dz;rebuildScene();UI.positionMiniMenu()},
    get showFloor2DSheet() { return showFloor2DSheet; }, get showAllFloors3D() { return showAllFloors3D; }, set showAllFloors3D(v) { showAllFloors3D = !!v; rebuildScene(); },
    has2DSource() { return !!((typeof Plan2D !== "undefined" && Plan2D.bgPlan && Plan2D.bgPlan.img) || ProjectStore.dxfUnderlay); },
    syncFloor2DBtn() { const b = document.getElementById("btnFloor2D3D"); if (!b) return; const ok = WebGL3D.has2DSource(); b.disabled = !ok; if (!ok && showFloor2DSheet) { showFloor2DSheet = false; b.classList.remove("active"); } },
    setFloor2DSheet(on) { if (on && !WebGL3D.has2DSource()) { Utils.toast("ℹ️ Carica prima una planimetria catastale (PDF/JPG) o un file DXF per attivare 2D Terra"); return false; } showFloor2DSheet = !!on; const b = document.getElementById("btnFloor2D3D"); if (b) b.classList.toggle("active", showFloor2DSheet); rebuildScene(); return showFloor2DSheet; },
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
        if(engine&&floors.length>1){
          const l=storeys();center=l.height/2-l.origin;extra=l.height*.62;
        }
        // Fit all bounding corners in the perspective frustum including wall thickness.
        const yaw=canvas.clientWidth<600?.24:.35;
        const pitch=showAllFloors3D&&engine&&prefs.gap>0?.57:(canvas.clientWidth<600?1.12:1.04);
        const all=floors.length>1?floors.flatMap(f=>f.walls||[]):st.walls;
        let edge=.05,high=st.roomHeight||2.7;
        for(const wall of all){edge=Math.max(edge,wall.thickness||.1);high=Math.max(high,wall.height||0)}
        const hh=floors.length>1?Math.max(high/2,extra/1.24):high/2;
        if(floors.length<=1)center=hh;
        const width=canvas.clientWidth||390,height=canvas.clientHeight||600;
        const ty=Math.tan(23*Math.PI/180),tx=ty*width/height;
        const mx=tx*Math.max(.65,1-2*Math.max(18,width*.065)/width);
        const my=ty*Math.max(.48,1-2*Math.max(72,height*.12)/height);
        const si=Math.sin(yaw),co=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
        let dist=3;
        for(const x of [-1,1].map(k=>k*((maxX-minX)/2+edge)))
          for(const z of [-1,1].map(k=>k*((maxY-minY)/2+edge)))
            for(const y of [-hh-.09,hh+.14]){
              const lateral=co*x-si*z,forward=si*x+co*z;
              dist=Math.max(dist,sp*y+cp*forward+Math.max(Math.abs(lateral)/mx,Math.abs(cp*y-sp*forward)/my));
            }
        orbit={yaw,pitch,dist:Utils.clamp(dist,3,160),tx:(minX+maxX)/2,ty:center,tz:-(minY+maxY)/2};
      } else { orbit={yaw:0.58,pitch:0.62,dist:8.0,tx:2.5,ty:1.0,tz:-2.0}; }
      render(); UI.positionMiniMenu();
    } };
})();

/* ============================================================================
   MODULE 8: SCHEDULES & EXPORTERS
   ============================================================================ */
