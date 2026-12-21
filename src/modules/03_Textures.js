const Textures = (() => {
  function makeCanvas(drawFn) {
    const c = document.createElement("canvas"); c.width = 512; c.height = 512;
    drawFn(c.getContext("2d"), 512); return c;
  }
  const ceramicaCanvas = ()=>makeCanvas((ctx, S) => {
    ctx.fillStyle = "#cfd6de"; ctx.fillRect(0,0,S,S);
    const n = 3, s = S/n, tones = ["#eee9df","#e0ded6","#f2f1e9","#e4e3da"];
    for (let r=0;r<n;r++) for (let c=0;c<n;c++) {
      const x = c*s, y = r*s;
      ctx.fillStyle = tones[(r*3 + c*5) % tones.length];
      ctx.fillRect(x+2, y+2, s-4, s-4);
      const grad = ctx.createLinearGradient(x, y, x+s, y+s);
      grad.addColorStop(0, "rgba(255,255,255,0.22)");
      grad.addColorStop(1, "rgba(100,116,139,0.10)");
      ctx.fillStyle = grad; ctx.fillRect(x+2, y+2, s-4, s-4);
      ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x+2.5, y+s-2.5); ctx.lineTo(x+2.5, y+2.5); ctx.lineTo(x+s-2.5, y+2.5); ctx.stroke();
      ctx.strokeStyle = "rgba(100,116,139,0.32)";
      ctx.beginPath(); ctx.moveTo(x+s-2.5, y+2.5); ctx.lineTo(x+s-2.5, y+s-2.5); ctx.lineTo(x+2.5, y+s-2.5); ctx.stroke();
    }
  });
  const materials = {
    parquet: {
      label: "Parquet",
      make: ()=>makeCanvas((ctx, S) => {
        ctx.fillStyle = "#a98762"; ctx.fillRect(0,0,S,S);
        const rows = 12, rh = S/rows, tones = ["#d4bc9c","#caa983","#c4a079","#d8c3a5","#be9a73","#cfb594"];
        for (let r=0;r<rows;r++) {
          let x = -((r*173)%220), idx = r*5;
          while (x < S) {
            const w = 180 + ((idx*67)%110);
            const base = tones[idx%tones.length];
            ctx.fillStyle = base; ctx.fillRect(x+0.5, r*rh+0.5, w-1, rh-1);
            ctx.strokeStyle = "rgba(102,70,38,0.11)"; ctx.lineWidth = 0.85;
            for (let k=3; k<rh-2; k+=4.5) {
              const wave = Math.sin((idx+k)*0.45)*2.2;
              ctx.beginPath(); ctx.moveTo(x+2, r*rh+k);
              ctx.bezierCurveTo(x+w*0.33, r*rh+k+wave, x+w*0.66, r*rh+k-wave, x+w-2, r*rh+k);
              ctx.stroke();
            }
            ctx.strokeStyle = "rgba(255,248,236,0.22)"; ctx.lineWidth = 0.8;
            ctx.beginPath(); ctx.moveTo(x+1, r*rh+1.2); ctx.lineTo(x+w-1, r*rh+1.2); ctx.stroke();
            ctx.strokeStyle = "rgba(74,50,28,0.34)"; ctx.lineWidth = 1;
            ctx.strokeRect(x+0.5, r*rh+0.5, w-1, rh-1);
            x += w; idx++;
          }
        }
      })
    },
    ceramica: { label: "Ceramica", make: ceramicaCanvas },
    marmo: {
      label: "Marmo",
      make: ()=>makeCanvas((ctx, S) => {
        ctx.fillStyle = "#f2f0ec"; ctx.fillRect(0,0,S,S);
        const slabs = 2, sz = S/slabs;
        for (let r=0;r<slabs;r++) for (let c=0;c<slabs;c++) {
          const x=c*sz, y=r*sz;
          const g = ctx.createLinearGradient(x, y, x+sz, y+sz);
          g.addColorStop(0, "#f7f6f3"); g.addColorStop(1, "#eae7e1");
          ctx.fillStyle = g; ctx.fillRect(x+1, y+1, sz-2, sz-2);
          ctx.save(); ctx.beginPath(); ctx.rect(x+1, y+1, sz-2, sz-2); ctx.clip();
          for (let v=0; v<6; v++) {
            const sy = y + ((v*47 + r*83 + c*37) % sz);
            ctx.strokeStyle = v%2 ? "rgba(130,126,120,0.16)" : "rgba(155,148,138,0.11)";
            ctx.lineWidth = v%2 ? 1.8 : 3.2;
            ctx.beginPath(); ctx.moveTo(x-10, sy);
            ctx.bezierCurveTo(x+sz*0.3, sy+18, x+sz*0.7, sy-22, x+sz+10, sy+8);
            ctx.stroke();
          }
          ctx.restore();
          ctx.strokeStyle = "rgba(160,156,150,0.38)"; ctx.lineWidth = 1;
          ctx.strokeRect(x+0.5, y+0.5, sz-1, sz-1);
        }
      })
    },
    cotto: {
      label: "Cotto / Esterno",
      make: ()=>makeCanvas((ctx, S) => {
        ctx.fillStyle = "#8f6a54"; ctx.fillRect(0,0,S,S);
        const n = 6, s = S/n, tones = ["#c27d57","#af6546","#d58f6e","#bb7452","#cd8258"];
        for (let r=0;r<n;r++) for (let c=0;c<n;c++) {
          const x=c*s, y=r*s;
          ctx.fillStyle = tones[(r*3+c*2)%tones.length];
          ctx.fillRect(x+2.5, y+2.5, s-5, s-5);
          for(let k=1;k<=140;k++){
            ctx.fillStyle=k%2?"#74291319":"#fff7dd24";
            ctx.fillRect(x+4+(k*37+r*9)%(s-9),y+4+(k*k*7+c*11)%(s-9),1.6,1.3);
          }
          ctx.fillStyle = "rgba(255,245,235,0.10)"; ctx.fillRect(x+3, y+3, s-6, 4);
          ctx.strokeStyle = "rgba(75,45,28,0.36)"; ctx.lineWidth = 1.4;
          ctx.strokeRect(x+2.5, y+2.5, s-5, s-5);
        }
      })
    },
    altro: {
      label: "Altro",
      make: ()=>makeCanvas((ctx, S) => {
        ctx.fillStyle = "#e5e7eb"; ctx.fillRect(0,0,S,S);
        for (let i=0;i<24;i++) {
          ctx.fillStyle = i%2 ? "rgba(255,255,255,0.22)" : "rgba(148,163,184,0.10)";
          ctx.beginPath(); ctx.ellipse((i*89)%S, (i*137)%S, 68, 28, (i*0.6), 0, Math.PI*2); ctx.fill();
        }
        ctx.strokeStyle = "rgba(148,163,184,0.18)"; ctx.lineWidth = 1;
        ctx.strokeRect(0.5, 0.5, S-1, S-1);
      })
    }
  };
  for(const mat of Object.values(materials)){
    let buffer;
    Object.defineProperty(mat,"canvas",{get(){return buffer||(buffer=mat.make())}});
  }
  function resolveKey(k) { return k === "gres" ? "ceramica" : (materials[k] ? k : "parquet"); }
  function getMaterial(k) { return materials[resolveKey(k)]; }
  return { materials, resolveKey, getMaterial };
})();

/* ============================================================================
   MODULE 2: HIERARCHICAL BIM CATALOG (Variants & IFC4X3 Classes)
   ============================================================================ */
