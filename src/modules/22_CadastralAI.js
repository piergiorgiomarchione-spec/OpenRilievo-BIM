const CadastralAI = (() => {
  // --- ITU-T T.6 (CCITT Group 4) Standard Huffman Tables ---
  const W_TERM = [
    ["00110101",0],["000111",1],["0111",2],["1000",3],["1011",4],["1100",5],["1110",6],["1111",7],
    ["10011",8],["10100",9],["00111",10],["01000",11],["001000",12],["000011",13],["110100",14],["110101",15],
    ["101010",16],["101011",17],["0100111",18],["0001100",19],["0001000",20],["0010111",21],["0000011",22],["0000100",23],
    ["0101000",24],["0101011",25],["0010011",26],["0100100",27],["0011000",28],["00000010",29],["00000011",30],["00011010",31],
    ["00011011",32],["00010010",33],["00010011",34],["00010100",35],["00010101",36],["00010110",37],["00010111",38],["00101000",39],
    ["00101001",40],["00101010",41],["00101011",42],["00101100",43],["00101101",44],["00000100",45],["00000101",46],["00001010",47],
    ["00001011",48],["01010010",49],["01010011",50],["01010100",51],["01010101",52],["00100100",53],["00100101",54],["01011000",55],
    ["01011001",56],["01011010",57],["01011011",58],["01001010",59],["01001011",60],["00110010",61],["00110011",62],["00110100",63]
  ];
  const W_MAKE = [
    ["11011",64],["10010",128],["010111",192],["0110111",256],["00110110",320],["00110111",384],["01100100",448],["01100101",512],
    ["01101000",576],["01100111",640],["011001100",704],["011001101",768],["011010010",832],["011010011",896],["011010100",960],["011010101",1024],
    ["011010110",1088],["011010111",1152],["011011000",1216],["011011001",1280],["011011010",1344],["011011011",1408],["010011000",1472],["010011001",1536],
    ["010011010",1600],["011000",1664],["010011011",1728]
  ];
  const B_TERM = [
    ["0000110111",0],["010",1],["11",2],["10",3],["011",4],["0011",5],["0010",6],["00011",7],
    ["000101",8],["000100",9],["0000100",10],["0000101",11],["0000111",12],["00000100",13],["00000111",14],["000011000",15],
    ["0000010111",16],["0000011000",17],["0000001000",18],["00001100111",19],["00001101000",20],["00001101100",21],["00000110111",22],["00000101000",23],
    ["00000010111",24],["00000011000",25],["000011001010",26],["000011001011",27],["000011001100",28],["000011001101",29],["000001101000",30],["000001101001",31],
    ["000001101010",32],["000001101011",33],["000011010010",34],["000011010011",35],["000011010100",36],["000011010101",37],["000011010110",38],["000011010111",39],
    ["000001101100",40],["000001101101",41],["000011011010",42],["000011011011",43],["000001010100",44],["000001010101",45],["000001010110",46],["000001010111",47],
    ["000001100100",48],["000001100101",49],["000001010010",50],["000001010011",51],["000000100100",52],["000000110111",53],["000000111000",54],["000000100111",55],
    ["000000101000",56],["000001011000",57],["000001011001",58],["000000101011",59],["000000101100",60],["000001011010",61],["000001100110",62],["000001100111",63]
  ];
  const B_MAKE = [
    ["0000001111",64],["000011001000",128],["000011001001",192],["000001011011",256],["000000110011",320],["000000110100",384],["000000110101",448],["0000001101100",512],
    ["0000001101101",576],["0000001001010",640],["0000001001011",704],["0000001001100",768],["0000001001101",832],["0000001110010",896],["0000001110011",960],["0000001110100",1024],
    ["0000001110101",1088],["0000001110110",1152],["0000001110111",1216],["0000001010010",1280],["0000001010011",1344],["0000001010100",1408],["0000001010101",1472],["0000001011010",1536],
    ["0000001011011",1600],["0000001100100",1664],["0000001100101",1728]
  ];
  const COMM_MAKE = [
    ["00000001000",1792],["00000001100",1856],["00000001101",1920],["000000010010",1984],["000000010011",2048],["000000010100",2112],
    ["000000010101",2176],["000000010110",2240],["000000010111",2304],["000000011100",2368],["000000011101",2432],["000000011110",2496],["000000011111",2560]
  ];
  const MODE_CODES = [
    ["1", "V0"], ["011", "VR1"], ["010", "VL1"], ["001", "H"], ["0001", "P"],
    ["000011", "VR2"], ["000010", "VL2"], ["0000011", "VR3"], ["0000010", "VL3"],
    ["000000000001", "EOF"]
  ];
  function buildTrie(entries) {
    const root = {};
    for (const [bits, val] of entries) {
      let node = root;
      for (const b of bits) { if (!node[b]) node[b] = {}; node = node[b]; }
      node.v = val;
    }
    return root;
  }
  const TRIE_MODE = buildTrie(MODE_CODES);
  const TRIE_W = buildTrie([...W_TERM.map(([b,v])=>[b,{t:1,v}]), ...W_MAKE.map(([b,v])=>[b,{t:0,v}]), ...COMM_MAKE.map(([b,v])=>[b,{t:0,v}])]);
  const TRIE_B = buildTrie([...B_TERM.map(([b,v])=>[b,{t:1,v}]), ...B_MAKE.map(([b,v])=>[b,{t:0,v}]), ...COMM_MAKE.map(([b,v])=>[b,{t:0,v}])]);

  function decodeCCITTG4(bytes, width, height, blackIs1 = false) {
    let bitPos = 0;
    const totalBits = bytes.length * 8;
    const nextBit = () => {
      if (bitPos >= totalBits) return -1;
      const b = (bytes[bitPos >> 3] >> (7 - (bitPos & 7))) & 1;
      bitPos++;
      return b;
    };
    const readTrie = (trie) => {
      let node = trie;
      while (node && node.v === undefined) {
        const b = nextBit();
        if (b < 0) return null;
        node = node[b];
      }
      return node ? node.v : null;
    };
    const readRun = (isBlack) => {
      const trie = isBlack ? TRIE_B : TRIE_W;
      let total = 0;
      for (let g = 0; g < 64; g++) {
        const res = readTrie(trie);
        if (!res) return -1;
        total += res.v;
        if (res.t) return total;
      }
      return total;
    };
    const out = new Uint8Array(width * height); // 0 = white, 1 = black
    let refLine = new Uint8Array(width);
    for (let y = 0; y < height; y++) {
      const curLine = new Uint8Array(width);
      let a0 = -1, color = 0; // 0 = white, 1 = black
      const findB = (start, targetCol) => {
        let i = Math.max(0, start);
        if (i === 0 && start < 0) {
          if (refLine[0] === targetCol) return 0;
          i = 1;
        } else {
          while (i < width && refLine[i] === (1 - targetCol)) i++;
          if (i < width && refLine[i] === targetCol && (i === 0 || refLine[i-1] !== targetCol)) return i;
        }
        for (; i < width; i++) {
          if (refLine[i] === targetCol && (i === 0 ? true : refLine[i-1] !== targetCol)) return i;
        }
        return width;
      };
      const nextChange = (pos) => {
        if (pos >= width) return width;
        const c0 = refLine[pos];
        let i = pos + 1;
        while (i < width && refLine[i] === c0) i++;
        return i;
      };
      let guard = 0;
      while (a0 < width && guard++ < width * 3) {
        const m = readTrie(TRIE_MODE);
        if (!m || m === "EOF") break;
        const startPos = a0 < 0 ? 0 : a0;
        // Find b1 (first changing element on refLine to the right of a0 with opposite color to a0)
        let b1 = width;
        const opp = 1 - color;
        for (let i = (a0 < 0 ? 0 : a0 + 1); i < width; i++) {
          if (refLine[i] === opp && (i === 0 ? (a0 < 0) : refLine[i-1] !== opp)) { b1 = i; break; }
        }
        const b2 = nextChange(b1);
        if (m === "P") {
          if (color === 1) curLine.fill(1, startPos, Math.min(width, b2));
          a0 = b2;
        } else if (m === "H") {
          const r1 = readRun(color === 1);
          const r2 = readRun(color === 0);
          if (r1 < 0 || r2 < 0) break;
          const p1 = Math.min(width, startPos + r1);
          const p2 = Math.min(width, p1 + r2);
          if (color === 1) curLine.fill(1, startPos, p1);
          else curLine.fill(1, p1, p2);
          a0 = p2;
        } else {
          const off = m === "V0" ? 0 : (m === "VR1" ? 1 : (m === "VL1" ? -1 : (m === "VR2" ? 2 : (m === "VL2" ? -2 : (m === "VR3" ? 3 : -3)))));
          const a1 = Utils.clamp(b1 + off, startPos, width);
          if (color === 1) curLine.fill(1, startPos, a1);
          a0 = a1;
          color = 1 - color;
        }
      }
      if (blackIs1) {
        for (let x = 0; x < width; x++) out[y * width + x] = curLine[x];
      } else {
        // Standard PDF CCITT: white=0 in T.6 corresponds to white pixel (unless BlackIs1 flips polarity)
        for (let x = 0; x < width; x++) out[y * width + x] = curLine[x];
      }
      refLine = curLine;
    }
    return out;
  }

  async function inflateBytes(raw) {
    if (typeof DecompressionStream === "undefined") throw new Error("Browser senza DecompressionStream per PDF Flate");
    for (const fmt of ["deflate", "deflate-raw"]) {
      try {
        const reader=new Blob([raw]).stream().pipeThrough(new DecompressionStream(fmt)).getReader();
        const chunks=[];let total=0;
        for(;;){
          const {value,done}=await reader.read();if(done)break;
          total+=value.byteLength;
          if(total>32*1024*1024){
            await reader.cancel().catch(()=>{});
            throw new RangeError("Flusso PDF oltre 32 MiB");
          }
          chunks.push(value);
        }
        const data=new Uint8Array(total);let at=0;
        for(const chunk of chunks){data.set(chunk,at);at+=chunk.length}
        return data;
      } catch (e) {if(e instanceof RangeError)throw e}
    }
    throw new Error("Decompressione stream PDF Flate fallita");
  }

  function unfilterPngPredictor(raw, width, height, comps, bpc) {
    const bpp = Math.max(1, Math.ceil((comps * bpc) / 8));
    const stride = Math.ceil((width * comps * bpc) / 8);
    if (raw.length < height * (stride + 1)) return raw;
    const out = new Uint8Array(height * stride);
    for (let y = 0; y < height; y++) {
      const f = raw[y * (stride + 1)];
      const rowIn = y * (stride + 1) + 1;
      const rowOut = y * stride;
      for (let x = 0; x < stride; x++) {
        const val = raw[rowIn + x];
        const a = x >= bpp ? out[rowOut + x - bpp] : 0;
        const b = y > 0 ? out[rowOut - stride + x] : 0;
        const c = (x >= bpp && y > 0) ? out[rowOut - stride + x - bpp] : 0;
        let rec = val;
        if (f === 1) rec = (val + a) & 255;
        else if (f === 2) rec = (val + b) & 255;
        else if (f === 3) rec = (val + ((a + b) >> 1)) & 255;
        else if (f === 4) {
          const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
          rec = (val + (pa <= pb && pa <= pc ? a : (pb <= pc ? b : c))) & 255;
        }
        out[rowOut + x] = rec;
      }
    }
    return out;
  }

  function bytesToLatin1(u8) {
    let s = "";
    const step = 32768;
    for (let i = 0; i < u8.length; i += step) {
      s += String.fromCharCode.apply(null, u8.subarray(i, Math.min(u8.length, i + step)));
    }
    return s;
  }

  // --- OFFICIAL AGENZIA DELLE ENTRATE / TERRITORIO (EX DEMANIO) DOCFA 4.00 DICTIONARY ---
  const DOCFA_DICT = [
    // 1. Parti Comuni / Vano Scala (IfcStair + Porta d'Ingresso sul muro di confine!)
    { rx: /\b(vano\s*scal[ae]|scal[ae]\s*comun[ei]|scal[ae]|pianerottol[oi]|ascensor[ei]|montacarich[ei]|andron[ei]|b\.?\s*c\.?\s*n\.?\s*c\.?|parti\s*comuni)\b/i, cat: "STAIR", label: "Vano Scala", mat: "marmo", ext: false },
    // 2. Pertinenze Esterne / Aree Scoperte (Poligoni D/F -> Parapetti H=1.00m + Porte-Finestre!)
    { rx: /\b(balcon[ei]|balc\.?|terrazz[oaie]|loggi[ae]|portic[oi]?|porticat[oi]|pati[oi]|verand[ae]|lastric[oi]\s*solar[ei])\b/i, cat: "BALCONY", label: "Balcone", mat: "cotto", ext: true },
    { rx: /(?:^|\W)(rip\.?|ripost\.?|ripostigli[oi]|dispens[ae]|cantin[ae])(?:\W|$)/i, cat: "INTERIOR", label: "Ripostiglio", mat: "ceramica" },
    { rx: /(?:^|\W)(asc\.?|ascensor[ei]|vano\s*asc)/i, cat: "STAIR", label: "Ascensore", mat: "marmo" },
    { rx: /(?:^|\W)(int\.?\s*\d+|abitazion[ei]\s*int\.?\s*\d*|pianerottol[oi])(?:\W|$)/i, cat: "NEIGHBOR", label: "Altra U.I. / Pianerottolo", mat: "marmo" },
    { rx: /\b(cortil[ei](\s*intern[oi])?|cort[ei](\s*esclusiv[ae])?|giardin[oi]|chiostrin[ae]|cavedi[oi]|pozzo\s*luc[ei]|distacc[oi]|area\s*scopert[ae])\b/i, cat: "EXTERIOR", label: "Cortile / Esterno", mat: "cotto", ext: true },
    // 3. Confini Fuori Unità Immobiliare (da ESCLUDERE dai vani dell'U.I.!)
    { rx: /\b(altr[ae]\s*u\.?\s*i\.?u?\.?|altr[ae]\s*propriet[aà]|abitazion[ei]\s*int\.?\s*\d*|u\.?\s*i\.?\s*u\.?|propriet[aà]\s*\w*|fabbricat[oi]|strad[ae]|via\s+[a-z]|vial[ei]\s+[a-z]|piazz[ae]\s+[a-z]|cors[oi]\s+[a-z]|sub\.?\s*\d+|p\.?\s*lla|particell[ae])\b/i, cat: "NEIGHBOR", label: "Confine Esterno", mat: "altro", ext: true },
    { rx: /^\s*int\.?\s*\d+\s*$/i, cat: "NEIGHBOR", label: "Altra U.I.", mat: "altro", ext: true },
    // 4. Accessori Diretti (Poligono A — Bagni, WC, Ripostigli, Disimpegni, Ingressi)
    { rx: /\b(bagn[oi]|w\.?\s*c\.?|servizi[oi]?|docci[ae])\b/i, cat: "ACCESSORY", label: "Bagno", mat: "ceramica", ext: false },
    { rx: /\b(antibagn[oi])\b/i, cat: "ACCESSORY", label: "Antibagno", mat: "ceramica", ext: false },
    { rx: /\b(ripostigli[oi]|rip\.?|dispens[ae]|cabina\s*armadi[oi]|guardarob[ae]|spogliatoi[oi])\b/i, cat: "ACCESSORY", label: "Ripostiglio", mat: "ceramica", ext: false },
    { rx: /\b(disimpegn[oi]|dis\.?|corridoi[oi]|passaggi[oi])\b/i, cat: "ACCESSORY", label: "Disimpegno", mat: "marmo", ext: false },
    { rx: /\b(ingress[oi]|ingr\.?)\b/i, cat: "ACCESSORY", label: "Ingresso", mat: "marmo", ext: false },
    { rx: /\b(lavanderi[ae]|stireri[ae])\b/i, cat: "ACCESSORY", label: "Lavanderia", mat: "ceramica", ext: false },
    // 5. Vani Principali (Poligono A — Camere, Soggiorni, Cucine, Studi)
    { rx: /\b(soggiorn[oi]|salon[ei]|pranz[oi]|living|sal[ae]|tinell[oi])\b/i, cat: "MAIN", label: "Soggiorno", mat: "parquet", ext: false },
    { rx: /\b(cucin[ae]|angolo\s*cottur[ae]|cottur[ae]|cucinin[oi])\b/i, cat: "MAIN", label: "Cucina", mat: "ceramica", ext: false },
    { rx: /\b(camer[ae](\s*da\s*letto)?|lett[oi]|stanz[ae])\b/i, cat: "MAIN", label: "Camera", mat: "parquet", ext: false },
    { rx: /\b(studi[oi]|uffici[oi]|negozi[oi]|laboratori[oi]|botteg[ae]|ambulatori[oi])\b/i, cat: "MAIN", label: "Studio", mat: "parquet", ext: false },
    // 6. Accessori Indiretti (Poligono B/C)
    { rx: /\b(cantin[ae]|soffitt[ae]|sottotett[oi]|local[ei]\s*tecnic[oi]|central[ei]\s*termic[ae]|box|autorimess[ae]|garag[ei]|magazzin[oi])\b/i, cat: "INDIRECT", label: "Cantina / Loc. Acc.", mat: "ceramica", ext: false }
  ];


  // --- PURE-JS OFFLINE MICRO-OCR FOR RASTER CADASTRAL DOCFA PLANS (0 External Dependencies, CSP-Strict!) ---
  const MICRO_OCR_VOCAB = [
    ["balcone", "BALCONY", "Balcone", "cotto"],
    ["balc", "BALCONY", "Balcone", "cotto"],
    ["terrazzo", "BALCONY", "Terrazzo", "cotto"],
    ["terrazza", "BALCONY", "Terrazza", "cotto"],
    ["loggia", "BALCONY", "Loggia", "cotto"],
    ["portico", "BALCONY", "Portico", "cotto"],
    ["bagno", "INTERIOR", "Bagno", "ceramica"],
    ["antibagno", "INTERIOR", "Antibagno", "ceramica"],
    ["wc", "INTERIOR", "W.C.", "ceramica"],
    ["rip", "INTERIOR", "Ripostiglio", "ceramica"],
    ["ripostiglio", "INTERIOR", "Ripostiglio", "ceramica"],
    ["lavanderia", "INTERIOR", "Lavanderia", "ceramica"],
    ["cucina", "INTERIOR", "Cucina", "ceramica"],
    ["cottura", "INTERIOR", "Angolo Cottura", "ceramica"],
    ["pranzo", "INTERIOR", "Pranzo", "parquet"],
    ["soggiorno", "INTERIOR", "Soggiorno", "parquet"],
    ["salone", "INTERIOR", "Salone", "parquet"],
    ["camera", "INTERIOR", "Camera", "parquet"],
    ["letto", "INTERIOR", "Camera da Letto", "parquet"],
    ["studio", "INTERIOR", "Studio", "parquet"],
    ["ufficio", "INTERIOR", "Ufficio", "parquet"],
    ["archivio", "INTERIOR", "Archivio", "ceramica"],
    ["ingresso", "INTERIOR", "Ingresso", "marmo"],
    ["disimpegno", "INTERIOR", "Disimpegno", "marmo"],
    ["disimp", "INTERIOR", "Disimpegno", "marmo"],
    ["corridoio", "INTERIOR", "Corridoio", "marmo"],
    ["cantina", "INTERIOR", "Cantina", "ceramica"],
    ["garage", "INTERIOR", "Garage", "ceramica"],
    ["box", "INTERIOR", "Box", "ceramica"],
    ["cortile", "EXTERIOR", "Cortile", "cotto"],
    ["giardino", "EXTERIOR", "Giardino", "cotto"],
    ["altra", "NEIGHBOR", "Altra Proprietà", "marmo"],
    ["proprieta", "NEIGHBOR", "Altra Proprietà", "marmo"],
    ["condominio", "NEIGHBOR", "Altra Proprietà", "marmo"],
    ["fabbricato", "NEIGHBOR", "Altra Proprietà", "marmo"],
    ["abitazione", "NEIGHBOR", "Altra U.I.", "marmo"],
    ["scala", "STAIR", "Vano Scala", "marmo"],
    ["ascensore", "STAIR", "Ascensore", "marmo"]
  ];
  let _docfaOcrTemplates = null;
  function getMicroOcrTemplates() {
    if (_docfaOcrTemplates) return _docfaOcrTemplates;
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789=";
    const TW = 10, TH = 14, out = [];
    const c = document.createElement("canvas"); c.width = 32; c.height = 32;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    for (const ch of chars) {
      const normCh = ch.toLowerCase();
      for (const fontSpec of ["400 20px sans-serif", "600 20px sans-serif", "400 20px monospace"]) {
        ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, 32, 32);
        ctx.fillStyle = "#000000"; ctx.font = fontSpec; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(ch, 16, 16);
        const d = ctx.getImageData(0, 0, 32, 32).data;
        let x0 = 32, x1 = 0, y0 = 32, y1 = 0;
        for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
          if (d[(y * 32 + x) * 4] < 170) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        }
        if (x1 < x0 || y1 < y0) continue;
        const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
        const vec = new Float32Array(TW * TH);
        for (let ty = 0; ty < TH; ty++) {
          const sy = Math.min(31, y0 + Math.floor((ty + 0.5) * bh / TH));
          for (let tx = 0; tx < TW; tx++) {
            const sx = Math.min(31, x0 + Math.floor((tx + 0.5) * bw / TW));
            vec[ty * TW + tx] = (255 - d[(sy * 32 + sx) * 4]) / 255;
          }
        }
        const blur = new Float32Array(TW * TH);
        let bNorm = 0;
        for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
          let s = 0, w = 0;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < TW && ny >= 0 && ny < TH) { const k = (dx === 0 && dy === 0) ? 4 : 1; s += vec[ny * TW + nx] * k; w += k; }
          }
          const bv = s / w; blur[y * TW + x] = bv; bNorm += bv * bv;
        }
        if (bNorm > 0.01) {
          const inv = 1 / Math.sqrt(bNorm);
          for (let i = 0; i < blur.length; i++) blur[i] *= inv;
          out.push({ ch: normCh, vec: blur, asp: bw / Math.max(1, bh) });
        }
      }
    }
    _docfaOcrTemplates = out;
    return out;
  }
  function levDist(a, b) {
    const dp = new Int32Array(b.length + 1);
    for (let j = 0; j <= b.length; j++) dp[j] = j;
    for (let i = 1; i <= a.length; i++) {
      let prev = dp[0]; dp[0] = i;
      for (let j = 1; j <= b.length; j++) {
        const tmp = dp[j], cost = a[i - 1] === b[j - 1] ? 0 : 1;
        dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
        prev = tmp;
      }
    }
    return dp[b.length];
  }
  function fuzzyMatchDocfaWord(rawWord) {
    const w = String(rawWord || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    if (w.length < 2) return null;
    if (/^h\d{3}$/.test(w)) {
      const hm = parseInt(w.slice(1), 10) / 100;
      if (hm >= 1.80 && hm <= 4.80) return { cat: "HEIGHT", label: `h=${hm.toFixed(2)}`, heightM: hm, confidence: 0.92, uncertain: false };
    }
    let best = null;
    for (const [kw, cat, label, mat] of MICRO_OCR_VOCAB) {
      if (Math.abs(w.length - kw.length) > Math.max(1, Math.floor(kw.length / 3))) continue;
      const d = levDist(w, kw);
      const maxD = kw.length <= 2 ? 0 : (kw.length <= 5 ? 1 : 2);
      if (d <= maxD) {
        const sc = d / kw.length;
        const conf = +(Math.max(0.35, 1 - sc * 0.9)).toFixed(2);
        if (!best || sc < best.sc) best = { sc, confidence: conf, uncertain: conf < 0.72, cat, label, mat, ext: cat === "BALCONY" };
      }
    }
    return best;
  }
  function runMicroOcrOnDark(darkBuf, W, H, sx0, sy0, scaleDown, iw, ih) {
    let tpls;
    try { tpls = getMicroOcrTemplates(); } catch (_) { return []; }
    if (!tpls || !tpls.length) return [];
    const TW = 10, TH = 14;
    const vis = new Uint8Array(W * H), q = new Int32Array(2048);
    const glyphs = [];
    for (let y = 2; y < H - 2; y++) {
      for (let x = 2; x < W - 2; x++) {
        const i0 = y * W + x;
        if (!darkBuf[i0] || vis[i0]) continue;
        let head = 0, tail = 0, minX = x, maxX = x, minY = y, maxY = y;
        vis[i0] = 1; q[tail++] = i0;
        while (head < tail && tail < q.length - 10) {
          const cur = q[head++], cy = (cur / W) | 0, cx = cur - cy * W;
          if (cx < minX) minX = cx; if (cx > maxX) maxX = cx;
          if (cy < minY) minY = cy; if (cy > maxY) maxY = cy;
          for (let dy = -1; dy <= 1; dy++) {
            const ny = cy + dy; if (ny < 0 || ny >= H) continue;
            for (let dx = -1; dx <= 1; dx++) {
              if (!dx && !dy) continue;
              const nx = cx + dx; if (nx < 0 || nx >= W) continue;
              const ni = ny * W + nx;
              if (darkBuf[ni] && !vis[ni]) { vis[ni] = 1; q[tail++] = ni; }
            }
          }
        }
        const bw = maxX - minX + 1, bh = maxY - minY + 1;
        if (bh >= 6 && bh <= 40 && bw >= 2 && bw <= 36 && tail >= 7 && tail <= 420 && (tail / (bw * bh)) < 0.78) {
          glyphs.push({ minX, maxX, minY, maxY, bw, bh, cx: (minX + maxX) * 0.5, cy: (minY + maxY) * 0.5 });
        }
      }
    }
    if (glyphs.length < 2) return [];
    const decodeGlyph = (g, rotMode = 0) => {
      const vec = new Float32Array(TW * TH);
      for (let ty = 0; ty < TH; ty++) {
        for (let tx = 0; tx < TW; tx++) {
          let sx, sy;
          if (rotMode === 0) {
            sx = Math.min(W - 1, g.minX + Math.floor((tx + 0.5) * g.bw / TW));
            sy = Math.min(H - 1, g.minY + Math.floor((ty + 0.5) * g.bh / TH));
          } else if (rotMode === 1) {
            sx = Math.min(W - 1, g.minX + Math.floor((ty + 0.5) * g.bw / TH));
            sy = Math.max(0, g.maxY - Math.floor((tx + 0.5) * g.bh / TW));
          } else {
            sx = Math.max(0, g.maxX - Math.floor((ty + 0.5) * g.bw / TH));
            sy = Math.min(H - 1, g.minY + Math.floor((tx + 0.5) * g.bh / TW));
          }
          vec[ty * TW + tx] = darkBuf[sy * W + sx] ? 1 : 0;
        }
      }
      const blur = new Float32Array(TW * TH);
      let bNorm = 0;
      for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
        let s = 0, w = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && nx < TW && ny >= 0 && ny < TH) { const k = (dx === 0 && dy === 0) ? 4 : 1; s += vec[ny * TW + nx] * k; w += k; }
        }
        const bv = s / w; blur[y * TW + x] = bv; bNorm += bv * bv;
      }
      if (bNorm < 0.01) return { ch: "?", sc: 0 };
      const inv = 1 / Math.sqrt(bNorm);
      for (let i = 0; i < blur.length; i++) blur[i] *= inv;
      const gAsp = (rotMode !== 0 ? g.bh : g.bw) / Math.max(1, (rotMode !== 0 ? g.bw : g.bh));
      let bestCh = "?", bestSc = -1;
      for (const tp of tpls) {
        if (Math.abs(tp.asp - gAsp) > 0.72) continue;
        let dot = 0;
        for (let i = 0; i < blur.length; i++) dot += blur[i] * tp.vec[i];
        if (dot > bestSc) { bestSc = dot; bestCh = tp.ch; }
      }
      return bestSc >= 0.42 ? { ch: bestCh, sc: bestSc } : { ch: "?", sc: bestSc };
    };

    const results = [];
    const hSorted = glyphs.slice().sort((a, b) => a.minX - b.minX || a.cy - b.cy);
    const hUsed = new Uint8Array(hSorted.length);
    for (let i = 0; i < hSorted.length; i++) {
      if (hUsed[i]) continue;
      const wd = [hSorted[i]]; hUsed[i] = 1;
      let last = hSorted[i];
      for (let j = i + 1; j < hSorted.length; j++) {
        if (hUsed[j]) continue;
        const g = hSorted[j];
        const gapX = g.minX - last.maxX;
        const maxH = Math.max(last.bh, g.bh);
        if (gapX > maxH * 1.15) break;
        if (gapX >= -3 && Math.abs(g.cy - last.cy) <= maxH * 0.65 && Math.abs(g.bh - last.bh) <= maxH * 0.65) {
          wd.push(g); hUsed[j] = 1; last = g;
        }
      }
      if (wd.length < 2 || wd.length > 18) continue;
      const dec = wd.map(g => decodeGlyph(g, 0));
      const str = dec.map(d => d.ch).join("");
      const avgGlyphSc = dec.reduce((s, d) => s + Math.max(0, d.sc), 0) / dec.length;
      const m = fuzzyMatchDocfaWord(str);
      if (m) {
        const cx = (wd[0].minX + wd[wd.length - 1].maxX) * 0.5;
        const cy = wd.reduce((s, g) => s + g.cy, 0) / wd.length;
        const combConf = +(Math.min(1, m.confidence * 0.65 + avgGlyphSc * 0.35)).toFixed(2);
        results.push({
          text: m.label, rawOcr: str, orientation: "horizontal",
          confidence: combConf, uncertain: combConf < 0.72 || m.uncertain,
          nx: (sx0 + cx / scaleDown) / iw,
          ny: (sy0 + cy / scaleDown) / ih,
          docfa: m.cat === "HEIGHT" ? null : m,
          heightM: m.heightM || null
        });
      }
    }
    const vSorted = glyphs.slice().sort((a, b) => a.cx - b.cx || b.maxY - a.maxY);
    const vUsed = new Uint8Array(vSorted.length);
    for (let i = 0; i < vSorted.length; i++) {
      if (vUsed[i]) continue;
      const col = [vSorted[i]]; vUsed[i] = 1;
      let refW = vSorted[i].bw, refCx = vSorted[i].cx;
      for (let j = i + 1; j < vSorted.length; j++) {
        if (vUsed[j]) continue;
        if (Math.abs(vSorted[j].cx - refCx) <= Math.max(refW, vSorted[j].bw) * 0.65) {
          col.push(vSorted[j]); vUsed[j] = 1;
        }
      }
      if (col.length < 3) continue;
      col.sort((a, b) => b.maxY - a.maxY);
      const avgW = col.reduce((s, g) => s + g.bw, 0) / col.length;
      const words = [[col[0]]];
      for (let k = 1; k < col.length; k++) {
        const gap = col[k - 1].minY - col[k].maxY;
        if (gap > avgW * 1.15) words.push([col[k]]);
        else words[words.length - 1].push(col[k]);
      }
      for (const wd of words) {
        if (wd.length < 3 || wd.length > 18) continue;
        const decUp = wd.map(g => decodeGlyph(g, 1));
        const strUp = decUp.map(d => d.ch).join("");
        const mUp = fuzzyMatchDocfaWord(strUp);
        const wdDown = wd.slice().reverse();
        const decDn = wdDown.map(g => decodeGlyph(g, -1));
        const strDn = decDn.map(d => d.ch).join("");
        const mDn = fuzzyMatchDocfaWord(strDn);
        const pick = (mUp && (!mDn || mUp.confidence >= mDn.confidence))
          ? { m: mUp, raw: strUp, orient: "vertical_ccw", sc: decUp.reduce((s, d) => s + Math.max(0, d.sc), 0) / decUp.length }
          : (mDn ? { m: mDn, raw: strDn, orient: "vertical_cw", sc: decDn.reduce((s, d) => s + Math.max(0, d.sc), 0) / decDn.length } : null);
        if (pick && pick.m) {
          const cx = wd.reduce((s, g) => s + g.cx, 0) / wd.length;
          const cy = (wd[0].maxY + wd[wd.length - 1].minY) * 0.5;
          const combConf = +(Math.min(1, pick.m.confidence * 0.65 + pick.sc * 0.35)).toFixed(2);
          results.push({
            text: pick.m.label, rawOcr: pick.raw, orientation: pick.orient,
            confidence: combConf, uncertain: combConf < 0.72 || pick.m.uncertain,
            nx: (sx0 + cx / scaleDown) / iw,
            ny: (sy0 + cy / scaleDown) / ih,
            docfa: pick.m.cat === "HEIGHT" ? null : pick.m,
            heightM: pick.m.heightM || null
          });
        }
      }
    }
    return results;
  }

  function classifyDocfaText(raw) {
    const s = String(raw || "").replace(/\s+/g, " ").trim();
    if (!s || s.length < 2) return null;
    for (const rule of DOCFA_DICT) {
      if (rule.rx.test(s)) return { ...rule, raw: s };
    }
    return null;
  }

  function decodePdfLiteral(str) {
    let out = "";
    for (let i = 0; i < str.length; i++) {
      if (str[i] === "\\" && i + 1 < str.length) {
        const n = str[i + 1];
        if (n === "n") { out += "\n"; i++; }
        else if (n === "r") { out += "\r"; i++; }
        else if (n === "t") { out += "\t"; i++; }
        else if (n >= "0" && n <= "7") {
          const oct = str.slice(i + 1, i + 4).match(/^[0-7]{1,3}/)[0];
          out += String.fromCharCode(parseInt(oct, 8)); i += oct.length;
        } else { out += n; i++; }
      } else out += str[i];
    }
    return out;
  }

  function parseToUnicodeCMap(cmapTxt) {
    const map = new Map();
    const bfCharRe = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g;
    let m;
    while ((m = bfCharRe.exec(cmapTxt))) {
      const code = parseInt(m[1], 16), hex = m[2];
      let ch = "";
      for (let k = 0; k < hex.length; k += 4) ch += String.fromCharCode(parseInt(hex.slice(k, k + 4), 16));
      map.set(code, ch);
    }
    const bfRangeRe = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g;
    while ((m = bfRangeRe.exec(cmapTxt))) {
      const a = parseInt(m[1], 16), b = parseInt(m[2], 16);
      let dst = parseInt(m[3], 16);
      if (b - a < 512) for (let c = a; c <= b; c++) map.set(c, String.fromCharCode(dst++));
    }
    return map;
  }

  function decodePdfHex(hexStr, cmap) {
    const clean = hexStr.replace(/\s+/g, "");
    let out = "";
    if (cmap && cmap.size > 0 && clean.length >= 4 && clean.length % 4 === 0) {
      for (let i = 0; i < clean.length; i += 4) {
        const code = parseInt(clean.slice(i, i + 4), 16);
        out += cmap.has(code) ? cmap.get(code) : (code >= 32 && code < 127 ? String.fromCharCode(code) : "");
      }
      if (out.trim()) return out;
    }
    for (let i = 0; i < clean.length; i += 2) {
      const code = parseInt(clean.slice(i, i + 2), 16);
      if (cmap && cmap.has(code)) out += cmap.get(code);
      else if (code >= 32 && code <= 255) out += String.fromCharCode(code);
    }
    return out;
  }

  const ALLOWED_DOCFA_SCALES = new Set([50, 100, 200]);
  const EXCLUDED_DOCFA_SCALES = new Set([500, 1000, 2000]);

  function extractDocfaScaleStrict(text) {
    const src = String(text || "");
    const found = new Set();
    const reExplicit = /scala\s*(?:di\s*|nom(?:inale)?\.?\s*)?(?:[:=]\s*)?1\s*[:/]\s*(\d+)\b/gi;
    let m;
    while ((m = reExplicit.exec(src))) {
      const den = parseInt(m[1], 10);
      if (Number.isFinite(den) && den >= 10 && den <= 100000) found.add(den);
    }
    const reRatio = /(?:^|[^\d/])1\s*[:/]\s*(\d+)(?![\d/])/g;
    while ((m = reRatio.exec(src))) {
      const den = parseInt(m[1], 10);
      if (Number.isFinite(den) && [20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 4000, 5000, 10000].includes(den)) {
        found.add(den);
      }
    }
    const unique = [...found].sort((a, b) => a - b);
    if (!unique.length) {
      return { scaleDenom: null, status: "missing", detected: [], reason: "Scala non supportata o incerta. Calibra su due punti." };
    }
    if (unique.length > 1) {
      return { scaleDenom: null, status: "conflict", detected: unique, reason: `Scala non supportata o incerta (${unique.map(d => "1:" + d).join(", ")}). Calibra su due punti.` };
    }
    const den = unique[0];
    if (EXCLUDED_DOCFA_SCALES.has(den) || !ALLOWED_DOCFA_SCALES.has(den)) {
      return { scaleDenom: null, status: "excluded", detected: [den], reason: `Scala 1:${den} non supportata o incerta. Calibra su due punti.` };
    }
    return { scaleDenom: den, status: "ok", detected: [den], reason: null };
  }

  function matMul2D(m1, m2) {
    const [a1, b1, c1, d1, e1, f1] = m1;
    const [a2, b2, c2, d2, e2, f2] = m2;
    return [
      a2 * a1 + b2 * c1,
      a2 * b1 + b2 * d1,
      c2 * a1 + d2 * c1,
      c2 * b1 + d2 * d1,
      e2 * a1 + f2 * c1 + e1,
      e2 * b1 + f2 * d1 + f1
    ];
  }

  function parsePdfTextAndImagePlacement(contentTxt, mediaBox, cmap, initCtm = [1, 0, 0, 1, 0, 0]) {
    const [mbX0, mbY0, mbX1, mbY1] = mediaBox;
    const pW = Math.max(1, mbX1 - mbX0), pH = Math.max(1, mbY1 - mbY0);
    const texts = [];
    const placements = [];

    const cleanOps = String(contentTxt || "").replace(/%[^\r\n]*/g, " ");
    const opRe = /(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+cm\b|\bq\b|\bQ\b|\/([^\s\/<>\[\]()%{}]+)\s+Do\b/g;
    const stack = [];
    let ctm = [...initCtm];
    let om;
    while ((om = opRe.exec(cleanOps))) {
      const tok = om[0];
      if (tok === "q") {
        stack.push([...ctm]);
      } else if (tok === "Q") {
        if (stack.length) ctm = stack.pop();
      } else if (om[1] !== undefined) {
        const m = [parseFloat(om[1]), parseFloat(om[2]), parseFloat(om[3]), parseFloat(om[4]), parseFloat(om[5]), parseFloat(om[6])];
        if (m.every(Number.isFinite)) ctm = matMul2D(ctm, m);
      } else if (om[7]) {
        const wPt = Math.hypot(ctm[0], ctm[1]);
        const hPt = Math.hypot(ctm[2], ctm[3]);
        if (Number.isFinite(wPt) && Number.isFinite(hPt) && wPt > 2 && hPt > 2) {
          placements.push({ name: om[7], wPt, hPt, e: ctm[4], f: ctm[5], ctm: [...ctm] });
        }
      }
    }

    let bestImgBox = null;
    for (const pl of placements) {
      if (!bestImgBox || (pl.wPt * pl.hPt > bestImgBox.wPt * bestImgBox.hPt)) bestImgBox = pl;
    }

    const btRe = /\bBT\b([\s\S]*?)\bET\b/g;
    let bt;
    while ((bt = btRe.exec(contentTxt))) {
      const blk = bt[1];
      let tx = mbX0, ty = mbY0;
      const lines = blk.split(/\r?\n/);
      for (const ln of lines) {
        const tm = ln.match(/(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+Tm\b/);
        if (tm) { tx = parseFloat(tm[5]); ty = parseFloat(tm[6]); }
        const td = ln.match(/(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+T[dD]\b/);
        if (td) { tx += parseFloat(td[1]); ty += parseFloat(td[2]); }
        let piece = "";
        const tjArr = ln.match(/\[([\s\S]*?)\]\s*TJ\b/);
        if (tjArr) {
          const inner = tjArr[1];
          const tokRe = /\(([^()\\]*(?:\\.[^()\\]*)*)\)|<([0-9A-Fa-f\s]+)>/g;
          let tk;
          while ((tk = tokRe.exec(inner))) {
            piece += tk[1] !== undefined ? decodePdfLiteral(tk[1]) : decodePdfHex(tk[2], cmap);
          }
        } else {
          const tjLit = ln.match(/\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*(?:Tj|\x27|\x22)/);
          const tjHex = ln.match(/<([0-9A-Fa-f\s]+)>\s*(?:Tj|\x27|\x22)/);
          if (tjLit) piece = decodePdfLiteral(tjLit[1]);
          else if (tjHex) piece = decodePdfHex(tjHex[1], cmap);
        }
        const cleaned = piece.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();
        if (cleaned.length >= 2) {
          const nx = Utils.clamp((tx - mbX0) / pW, 0, 1);
          const ny = Utils.clamp((mbY1 - ty) / pH, 0, 1);
          texts.push({ text: cleaned, nx, ny, docfa: classifyDocfaText(cleaned) });
        }
      }
    }
    return { texts, bestImgBox, placements };
  }

  function parseXObjectMap(dictStr) {
    const map = new Map();
    const xIdx = dictStr.indexOf("/XObject");
    if (xIdx < 0) return map;
    const sub = dictStr.slice(xIdx, xIdx + 4000);
    const open = sub.indexOf("<<");
    const close = open >= 0 ? sub.indexOf(">>", open) : -1;
    const body = (open >= 0 && close > open) ? sub.slice(open + 2, close) : sub;
    const re = /\/([^\s\/<>\[\]()%{}]+)\s+(\d+)\s+\d+\s+R\b/g;
    let m;
    while ((m = re.exec(body))) map.set(m[1], parseInt(m[2], 10));
    return map;
  }

  function dictionaryBeforeStream(text,start,end){
    let depth=0,quote=0,first=-1,last=-1,stop=-1;
    for(let i=start;i<end;i++){
      const c=text[i],next=text[i+1];
      if(quote){
        if(c==='\\')i++;
        else if(c==='(')quote++;
        else if(c===')')quote--;
        continue;
      }
      if(c==='%'){while(i<end&&!/[\n\r]/.test(text[i]))i++;continue}
      if(c==='('){quote=1;continue}
      if(c==='<'&&next==='<'){if(!depth++)first=i;i++;continue}
      if(c==='<'){while(i<end&&text[i]!=='>')i++;continue}
      if(c==='>'&&next==='>'&&depth>0){if(!--depth){last=first;stop=i+2}i++}
    }
    return last<0||depth>0?null:{start:last,dict:text.slice(last,stop)};
  }
  async function extractImageFromPDF(arrayBuffer) {
    const u8 = new Uint8Array(arrayBuffer);
    if (u8.length > 35 * 1024 * 1024) throw new Error("PDF troppo grande (max 35 MB)");
    const head = String.fromCharCode(u8[0]||0, u8[1]||0, u8[2]||0, u8[3]||0);
    if (head !== "%PDF") throw new Error("Il file selezionato non è un PDF valido");
    const txt = bytesToLatin1(u8);

    const cbM = txt.match(/\/CropBox\s*\[\s*(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s*\]/);
    const mbM = txt.match(/\/MediaBox\s*\[\s*(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s*\]/);
    const boxM = cbM || mbM;
    const mediaBox = boxM ? [parseFloat(boxM[1]), parseFloat(boxM[2]), parseFloat(boxM[3]), parseFloat(boxM[4])] : [0, 0, 595.28, 841.89];
    const rotM = txt.match(/\/Rotate\s+(-?\d+)\b/);
    const pageRotate = rotM ? (((parseInt(rotM[1], 10) % 360) + 360) % 360) : 0;
    const pageCount = Math.max(1, (txt.match(/\/Type\s*\/Page\b(?!s)/g) || []).length);
    const PT_TO_M = 0.0254 / 72;
    let rawPageW = Math.abs(mediaBox[2] - mediaBox[0]) * PT_TO_M;
    let rawPageH = Math.abs(mediaBox[3] - mediaBox[1]) * PT_TO_M;
    if (pageRotate === 90 || pageRotate === 270) { const tmp = rawPageW; rawPageW = rawPageH; rawPageH = tmp; }
    const pageW_m = +Math.max(0.05, rawPageW).toFixed(5);
    const pageH_m = +Math.max(0.05, rawPageH).toFixed(5);

    const objNameMap = new Map();
    const objRe = /(\d+)\s+\d+\s+obj\b/g;
    let om0;
    const objOffsets = [];
    while ((om0 = objRe.exec(txt))) objOffsets.push({ num: parseInt(om0[1], 10), idx: om0.index });
    for (let oi = 0; oi < objOffsets.length; oi++) {
      const start = objOffsets[oi].idx;
      const end = Math.min(start + 4500, oi + 1 < objOffsets.length ? objOffsets[oi + 1].idx : txt.length);
      const xmap = parseXObjectMap(txt.slice(start, end));
      xmap.forEach((v, k) => { if (!objNameMap.has(k)) objNameMap.set(k, v); });
    }
    const findObjNumBefore = (bytePos) => {
      let lo = 0, hi = objOffsets.length - 1, ans = null;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (objOffsets[mid].idx <= bytePos) { ans = objOffsets[mid].num; lo = mid + 1; }
        else hi = mid - 1;
      }
      return ans;
    };

    const candidates = [];
    const formObjects = new Map();
    const contentStreams = [];
    let mergedCMap = new Map();
    let pos = 0;
    while (pos < txt.length) {
      const sIdx = txt.indexOf("stream", pos);
      if (sIdx < 0) break;
      const entry=dictionaryBeforeStream(txt,pos,sIdx);
      if(!entry||!/\s/.test(txt[sIdx+6]||"")){pos=sIdx+6;continue}
      const {start:dictStart,dict}=entry;
      const objNum = findObjNumBefore(dictStart);
      let dataStart = sIdx + 6;
      if (u8[dataStart] === 13 && u8[dataStart + 1] === 10) dataStart += 2;
      else if (u8[dataStart] === 10 || u8[dataStart] === 13) dataStart += 1;
      const eIdx = txt.indexOf("endstream", dataStart);
      if (eIdx < 0) break;
      pos = eIdx + 9;
      let dataEnd = eIdx;
      while (dataEnd > dataStart && (u8[dataEnd - 1] === 10 || u8[dataEnd - 1] === 13)) dataEnd--;
      const slice = u8.subarray(dataStart, dataEnd);
      const isFlate = /\/FlateDecode\b/.test(dict);
      const isDCT = /\/DCTDecode\b/.test(dict);
      const isCCITT = /\/CCITTFaxDecode\b/.test(dict);
      if (/\/Subtype\s*\/Image\b/.test(dict)) {
        const wM = dict.match(/\/Width\s+(\d+)/);
        const hM = dict.match(/\/Height\s+(\d+)/);
        const bpcM = dict.match(/\/BitsPerComponent\s+(\d+)/);
        const W = wM ? parseInt(wM[1], 10) : 0, H = hM ? parseInt(hM[1], 10) : 0;
        if (W >= 80 && H >= 80 && W * H <= 36000000) {
          const bpc = bpcM ? parseInt(bpcM[1], 10) : 8;
          const isRGB = /\/DeviceRGB\b/.test(dict);
          const blackIs1 = /\/BlackIs1\s+true\b/.test(dict);
          const predM = dict.match(/\/Predictor\s+(\d+)/);
          const predictor = predM ? parseInt(predM[1], 10) : 1;
          candidates.push({ objNum, W, H, bpc, isDCT, isFlate, isCCITT, isRGB, blackIs1, predictor, slice, pixels: W * H });
        }
      } else if (/\/Subtype\s*\/Form\b/.test(dict) && objNum !== null) {
        const matM = dict.match(/\/Matrix\s*\[\s*(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s*\]/);
        const matrix = matM ? [parseFloat(matM[1]), parseFloat(matM[2]), parseFloat(matM[3]), parseFloat(matM[4]), parseFloat(matM[5]), parseFloat(matM[6])] : [1, 0, 0, 1, 0, 0];
        formObjects.set(objNum, { objNum, matrix, xmap: parseXObjectMap(dict), isFlate, slice });
      } else if (slice.length > 10 && slice.length < 2500000 && !/\/Subtype\s*\/Type1C\b|\/Length1\b/.test(dict)) {
        contentStreams.push({ objNum, isFlate, slice });
      }
    }

    if (!candidates.length) {
      throw new Error("PDF vettoriale puro (nessuna immagine raster incorporata): esporta in DXF dal CAD oppure salva un'immagine della pianta e calibra su due punti.");
    }

    const decodedChunks = [];
    for (const cs of contentStreams.slice(0, 80)) {
      try {
        const raw = cs.isFlate ? await inflateBytes(cs.slice) : cs.slice;
        const s = bytesToLatin1(raw);
        if (s.includes("begincmap") || s.includes("beginbfchar")) {
          const cm = parseToUnicodeCMap(s);
          cm.forEach((v, k) => mergedCMap.set(k, v));
        } else if (s.includes("BT") || s.includes("Do")) {
          decodedChunks.push(s);
        }
      } catch (_) {}
    }

    const decodedForms = new Map();
    for (const [fNum, fo] of formObjects.entries()) {
      try {
        const raw = fo.isFlate ? await inflateBytes(fo.slice) : fo.slice;
        decodedForms.set(fNum, { ...fo, text: bytesToLatin1(raw) });
      } catch (_) {}
    }

    const pdfTexts = [];
    const imagePlacementsByObj = new Map();
    const allImagePlacements = [];

    const recordPlacements = (pls, localXMap, depth = 0) => {
      if (depth > 4) return;
      for (const pl of pls) {
        const targetNum = (localXMap && localXMap.has(pl.name)) ? localXMap.get(pl.name) : objNameMap.get(pl.name);
        if (targetNum !== undefined && decodedForms.has(targetNum)) {
          const fo = decodedForms.get(targetNum);
          const nestedCtm = matMul2D(pl.ctm, fo.matrix);
          const sub = parsePdfTextAndImagePlacement(fo.text, mediaBox, mergedCMap, nestedCtm);
          pdfTexts.push(...sub.texts);
          recordPlacements(sub.placements, fo.xmap, depth + 1);
        } else if (targetNum !== undefined && candidates.some(c => c.objNum === targetNum)) {
          const prev = imagePlacementsByObj.get(targetNum);
          if (!prev || (pl.wPt * pl.hPt > prev.wPt * prev.hPt)) imagePlacementsByObj.set(targetNum, pl);
          allImagePlacements.push({ ...pl, objNum: targetNum });
        } else {
          allImagePlacements.push({ ...pl, objNum: null });
        }
      }
    };

    for (const chunk of decodedChunks) {
      const parsed = parsePdfTextAndImagePlacement(chunk, mediaBox, mergedCMap);
      pdfTexts.push(...parsed.texts);
      recordPlacements(parsed.placements, objNameMap, 0);
    }

    const lineGroups = [];
    for (const pt of pdfTexts) {
      let g = lineGroups.find(gr => Math.abs(gr.ny - pt.ny) < 0.009);
      if (!g) { g = { ny: pt.ny, items: [] }; lineGroups.push(g); }
      g.items.push(pt);
    }
    const mergedLines = lineGroups.map(g => g.items.sort((a, b) => a.nx - b.nx).map(x => x.text).join(" "));
    const allTextJoined = mergedLines.join(" | ") + " | " + pdfTexts.map(t => t.text).join(" | ");
    const scaleInfo = extractDocfaScaleStrict(allTextJoined);
    const scaleDenom = scaleInfo.scaleDenom;

    let heightM = null;
    const hM = allTextJoined.match(/\b(?:h|alt(?:ezza)?(?:\s+interna|\s+utile|\s+media)?)\s*(?:[=:.]|m\.?)\s*(\d[.,]\d{1,2})\s*m?\b/i)
      || allTextJoined.match(/\bh\s*[=:]\s*(\d{3})\s*(?:cm)?\b/i);
    if (hM) {
      let hv = parseFloat(hM[1].replace(",", "."));
      if (hv > 100 && hv < 550) hv = +(hv / 100).toFixed(2);
      if (hv >= 1.9 && hv <= 5.5) heightM = +hv.toFixed(2);
    }

    candidates.sort((a, b) => b.pixels - a.pixels);
    const buildPackMetaFor = (cand) => {
      let matchedPl = (cand.objNum !== null && imagePlacementsByObj.has(cand.objNum)) ? imagePlacementsByObj.get(cand.objNum) : null;
      if (!matchedPl && candidates.length === 1 && allImagePlacements.length === 1) matchedPl = allImagePlacements[0];
      const placementResolved = !!(matchedPl && matchedPl.wPt > 2 && matchedPl.hPt > 2);
      const imgW_m = placementResolved ? +(matchedPl.wPt * PT_TO_M).toFixed(5) : null;
      const imgH_m = placementResolved ? +(matchedPl.hPt * PT_TO_M).toFixed(5) : null;
      return {
        scaleDenom,
        scaleStatus: scaleInfo.status,
        scaleDetected: scaleInfo.detected,
        scaleReason: scaleInfo.reason,
        heightM,
        pageW_m, pageH_m, pageRotate, pageCount,
        imgW_m, imgH_m,
        placementResolved,
        placementName: matchedPl ? matchedPl.name : null,
        pdfTexts
      };
    };

    for (const c of candidates) {
      if (c.isDCT) {
        const blob = new Blob([c.slice], { type: "image/jpeg" });
        const url = URL.createObjectURL(blob);
        const img = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; });
        const dataUrl = Security.stripExifToDataUrl(img, 2400);
        URL.revokeObjectURL(url);
        const outImg = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = dataUrl; });
        return { img: outImg, dataUrl, ...buildPackMetaFor(c) };
      }
      if (c.isCCITT) {
        const mono = decodeCCITTG4(c.slice, c.W, c.H, c.blackIs1);
        const sc = Math.min(1, 2200 / Math.max(c.W, c.H));
        const cw = Math.max(1, Math.round(c.W * sc)), ch = Math.max(1, Math.round(c.H * sc));
        const tmp = document.createElement("canvas"); tmp.width = c.W; tmp.height = c.H;
        const tctx = tmp.getContext("2d"), id = tctx.createImageData(c.W, c.H), dd = id.data;
        let darkCnt = 0;
        for (let i = 0; i < mono.length; i += 17) if (mono[i]) darkCnt++;
        const invert = darkCnt > (mono.length / 17) * 0.65;
        for (let i = 0; i < mono.length; i++) {
          const isBlk = invert ? (mono[i] === 0) : (mono[i] === 1);
          const v = isBlk ? 18 : 255;
          const di = i * 4;
          dd[di] = v; dd[di+1] = v; dd[di+2] = v; dd[di+3] = 255;
        }
        tctx.putImageData(id, 0, 0);
        const outC = document.createElement("canvas"); outC.width = cw; outC.height = ch;
        outC.getContext("2d").drawImage(tmp, 0, 0, cw, ch);
        const dataUrl = outC.toDataURL("image/png");
        const outImg = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = dataUrl; });
        return { img: outImg, dataUrl, ...buildPackMetaFor(c) };
      }
      if (c.isFlate) {
        try {
          let raw = await inflateBytes(c.slice);
          const comps = c.isRGB ? 3 : 1;
          if (c.predictor >= 10) raw = unfilterPngPredictor(raw, c.W, c.H, comps, c.bpc);
          const tmp = document.createElement("canvas"); tmp.width = c.W; tmp.height = c.H;
          const tctx = tmp.getContext("2d"), id = tctx.createImageData(c.W, c.H), dd = id.data;
          if (c.bpc === 1) {
            const stride = Math.ceil(c.W / 8);
            for (let y = 0; y < c.H; y++) {
              for (let x = 0; x < c.W; x++) {
                const bit = (raw[y * stride + (x >> 3)] >> (7 - (x & 7))) & 1;
                const v = bit ? 255 : 20;
                const di = (y * c.W + x) * 4;
                dd[di] = v; dd[di+1] = v; dd[di+2] = v; dd[di+3] = 255;
              }
            }
          } else if (comps === 3) {
            for (let i = 0, j = 0; i < c.W * c.H && j + 2 < raw.length; i++, j += 3) {
              const di = i * 4; dd[di] = raw[j]; dd[di+1] = raw[j+1]; dd[di+2] = raw[j+2]; dd[di+3] = 255;
            }
          } else {
            for (let i = 0; i < c.W * c.H && i < raw.length; i++) {
              const di = i * 4, v = raw[i]; dd[di] = v; dd[di+1] = v; dd[di+2] = v; dd[di+3] = 255;
            }
          }
          tctx.putImageData(id, 0, 0);
          const dataUrl = Security.stripExifToDataUrl(tmp, 2400);
          const outImg = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = dataUrl; });
          return { img: outImg, dataUrl, ...buildPackMetaFor(c) };
        } catch (_) {}
      }
    }

    // Last-resort raw JPEG signature scan inside PDF bytes
    for (let i = 0; i < u8.length - 10; i++) {
      if (u8[i] === 0xFF && u8[i+1] === 0xD8 && u8[i+2] === 0xFF) {
        let j = u8.length - 2;
        while (j > i + 100 && !(u8[j] === 0xFF && u8[j+1] === 0xD9)) j--;
        if (j > i + 1000) {
          const blob = new Blob([u8.subarray(i, j + 2)], { type: "image/jpeg" });
          const url = URL.createObjectURL(blob);
          try {
            const img = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; });
            const dataUrl = Security.stripExifToDataUrl(img, 2400);
            URL.revokeObjectURL(url);
            const outImg = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = dataUrl; });
            return { ...buildPackMetaFor({objNum:null}), img: outImg, dataUrl, placementResolved:false, imgW_m:null, imgH_m:null };
          } catch (_) { URL.revokeObjectURL(url); }
        }
      }
    }
    throw new Error("PDF vettoriale puro senza immagine raster incorporata: fai uno screenshot JPG/PNG della pianta e caricalo qui!");
  }

  // --- OFFLINE MICRO-OCR FOR CADASTRAL HEIGHT (h=3,05 / H=2.85) & SCALE (1:100 / 1:200 / 1:50) ---
  let _ocrTemplates = null;
  function getOcrTemplates() {
    if (_ocrTemplates) return _ocrTemplates;
    const fonts = ["bold 28px sans-serif", "28px sans-serif", "28px monospace", "bold 28px serif"];
    const c = document.createElement("canvas"); c.width = 48; c.height = 48;
    const cx = c.getContext("2d", { willReadFrequently: true });
    const tmp = {};
    for (const ch of "0123456789hH") {
      tmp[ch] = [];
      for (const fnt of fonts) {
        cx.fillStyle = "#ffffff"; cx.fillRect(0, 0, 48, 48);
        cx.fillStyle = "#000000"; cx.font = fnt; cx.textBaseline = "top"; cx.fillText(ch, 8, 8);
        const id = cx.getImageData(0, 0, 48, 48).data;
        let x0 = 48, x1 = -1, y0 = 48, y1 = -1;
        for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
          if (id[(y * 48 + x) * 4] < 160) {
            if (x < x0) x0 = x; if (x > x1) x1 = x;
            if (y < y0) y0 = y; if (y > y1) y1 = y;
          }
        }
        if (x1 <= x0 || y1 <= y0) continue;
        const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
        const vec = new Float32Array(12 * 16);
        let mean = 0;
        for (let py = 0; py < 16; py++) {
          const sy = Math.min(bh - 1, Math.floor((py + 0.5) * bh / 16));
          for (let px = 0; px < 12; px++) {
            const sx = Math.min(bw - 1, Math.floor((px + 0.5) * bw / 12));
            const v = id[((y0 + sy) * 48 + (x0 + sx)) * 4] < 160 ? 1 : 0;
            vec[py * 12 + px] = v; mean += v;
          }
        }
        mean /= 192;
        let norm = 0;
        for (let k = 0; k < 192; k++) { vec[k] -= mean; norm += vec[k] * vec[k]; }
        norm = Math.sqrt(norm);
        if (norm > 1e-4) {
          for (let k = 0; k < 192; k++) vec[k] /= norm;
          tmp[ch].push(vec);
        }
      }
    }
    _ocrTemplates = tmp;
    return tmp;
  }

  function scanCadastralMetadataFromImage(img) {
    if (!img) return { heightM: null, scaleDenom: null };
    const iw = img.naturalWidth || img.width || 0, ih = img.naturalHeight || img.height || 0;
    if (iw < 100 || ih < 100) return { heightM: null, scaleDenom: null };
    const sc = Math.min(1, 1600 / Math.max(iw, ih));
    const W = Math.max(60, Math.round(iw * sc)), H = Math.max(60, Math.round(ih * sc));
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const cx = c.getContext("2d", { willReadFrequently: true });
    cx.fillStyle = "#ffffff"; cx.fillRect(0, 0, W, H);
    cx.drawImage(img, 0, 0, W, H);
    const id = cx.getImageData(0, 0, W, H).data;
    const dark = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) {
      const di = i * 4;
      dark[i] = (id[di] * 0.299 + id[di + 1] * 0.587 + id[di + 2] * 0.114) < 185 ? 1 : 0;
    }

    // Fast flat-typed 8-connected component scan for text-sized blobs
    const vis = new Uint8Array(W * H);
    const qx = new Int32Array(1400), qy = new Int32Array(1400);
    const blobs = [];
    for (let y = 0; y < H; y++) {
      const rowOff = y * W;
      for (let x = 0; x < W; x++) {
        const idx0 = rowOff + x;
        if (!dark[idx0] || vis[idx0]) continue;
        vis[idx0] = 1;
        let head = 0, tail = 0, x0 = x, x1 = x, y0 = y, y1 = y, cnt = 0, tooBig = false;
        qx[tail] = x; qy[tail] = y; tail++;
        while (head < tail) {
          const px = qx[head], py = qy[head]; head++; cnt++;
          if (px < x0) x0 = px; if (px > x1) x1 = px;
          if (py < y0) y0 = py; if (py > y1) y1 = py;
          if ((x1 - x0) > 78 || (y1 - y0) > 78 || tail >= 1350) { tooBig = true; break; }
          for (let dy = -1; dy <= 1; dy++) {
            const ny = py + dy; if (ny < 0 || ny >= H) continue;
            const nRow = ny * W;
            for (let dx = -1; dx <= 1; dx++) {
              const nx = px + dx; if (nx < 0 || nx >= W) continue;
              const ni = nRow + nx;
              if (dark[ni] && !vis[ni]) { vis[ni] = 1; qx[tail] = nx; qy[tail] = ny; tail++; }
            }
          }
        }
        if (tooBig) continue;
        const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
        if (bw <= 65 && bh <= 65) {
          blobs.push({ x0, y0, x1, y1, w: bw, h: bh, cx: (x0 + x1) * 0.5, cy: (y0 + y1) * 0.5, cnt });
        }
      }
    }

    const tmps = getOcrTemplates();
    const patchVec = new Float32Array(192);
    const scoreChar = (b, ch) => {
      const bw = b.w, bh = b.h;
      let mean = 0;
      for (let py = 0; py < 16; py++) {
        const sy = Math.min(bh - 1, Math.floor((py + 0.5) * bh / 16));
        const rOff = (b.y0 + sy) * W;
        for (let px = 0; px < 12; px++) {
          const sx = Math.min(bw - 1, Math.floor((px + 0.5) * bw / 12));
          const v = dark[rOff + b.x0 + sx];
          patchVec[py * 12 + px] = v; mean += v;
        }
      }
      mean /= 192;
      let norm = 0;
      for (let k = 0; k < 192; k++) { patchVec[k] -= mean; norm += patchVec[k] * patchVec[k]; }
      norm = Math.sqrt(norm);
      if (norm < 1e-4) return -1;
      for (let k = 0; k < 192; k++) patchVec[k] /= norm;
      let best = -1;
      for (const tv of tmps[ch]) {
        let dot = 0;
        for (let k = 0; k < 192; k++) dot += patchVec[k] * tv[k];
        if (dot > best) best = dot;
      }
      return best;
    };
    const classifyDigit = (b) => {
      let bestD = "0", bestS = -1;
      for (let d = 0; d <= 9; d++) {
        const ds = String(d), s = scoreChar(b, ds);
        if (s > bestS) { bestS = s; bestD = ds; }
      }
      return { d: bestD, s: bestS };
    };

    // 1. Detect HEIGHT: '=' pairs -> left 'h'/'H' + right 3 digits (e.g. h=3,05 / H=2.85 / h = 3,15)
    let bestHeight = null;
    const eqBars = [];
    for (let i = 0; i < blobs.length; i++) {
      const a = blobs[i];
      if (a.cnt >= 3 && a.w >= 4 && a.w <= 34 && a.h <= 10 && (a.w / Math.max(1, a.h)) >= 1.25) eqBars.push(i);
    }
    for (let u = 0; u < eqBars.length; u++) {
      const i = eqBars[u], a = blobs[i];
      for (let v = u + 1; v < eqBars.length; v++) {
        const j = eqBars[v], b = blobs[j];
        if (Math.abs(a.cx - b.cx) > Math.max(a.w, b.w) * 0.45) continue;
        if (Math.abs(a.w - b.w) > Math.max(a.w, b.w) * 0.45) continue;
        const top = a.cy < b.cy ? a : b, bot = a.cy < b.cy ? b : a;
        const vgap = bot.y0 - top.y1;
        if (vgap < 1 || vgap > Math.max(14, top.w * 1.1)) continue;
        const eq = { x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y0: top.y0, y1: bot.y1, w: Math.max(a.x1, b.x1) - Math.min(a.x0, b.x0) + 1, h: bot.y1 - top.y0 + 1, cy: (top.y0 + bot.y1) * 0.5 };
        // Left neighbor: 'h' or 'H'
        let hBlob = null, bestLD = 1e9;
        for (let k = 0; k < blobs.length; k++) {
          if (k === i || k === j) continue;
          const kb = blobs[k];
          if (kb.cnt < 6 || kb.x1 >= eq.x0 + 3) continue;
          const ld = eq.x0 - kb.x1;
          if (ld > Math.max(28, eq.w * 2.5)) continue;
          if (Math.abs(kb.cy - eq.cy) > Math.max(16, kb.h * 0.65)) continue;
          if (kb.h < Math.max(10, eq.h * 1.15) || kb.h > Math.max(58, eq.h * 5.0) || kb.w < 5 || (kb.w / kb.h) > 1.35) continue;
          if (ld < bestLD) { bestLD = ld; hBlob = kb; }
        }
        if (!hBlob) continue;
        const hScore = Math.max(scoreChar(hBlob, "h"), scoreChar(hBlob, "H"));
        if (hScore < 0.30) continue;
        const charH = hBlob.h;
        // Right neighbors: 3 contiguous digits
        const rCands = [];
        for (let k = 0; k < blobs.length; k++) {
          if (k === i || k === j) continue;
          const kb = blobs[k];
          if (kb.cnt < 5 || kb.x0 <= eq.x1 - 3 || (kb.x0 - eq.x1) > charH * 5.5) continue;
          if (Math.abs(kb.cy - hBlob.cy) > charH * 0.55) continue;
          if (kb.h < charH * 0.55 || kb.h > charH * 1.40 || kb.w < 3 || kb.w > charH * 1.15) continue;
          rCands.push(kb);
        }
        rCands.sort((p, q) => p.x0 - q.x0);
        if (rCands.length < 3) continue;
        if (rCands[0].x0 - eq.x1 > charH * 1.8 || rCands[2].x0 - rCands[0].x1 > charH * 3.5) continue;
        const c0 = classifyDigit(rCands[0]), c1 = classifyDigit(rCands[1]), c2 = classifyDigit(rCands[2]);
        const avgS = (c0.s + c1.s + c2.s) / 3;
        const val = +(parseInt(c0.d, 10) + parseInt(c1.d, 10) * 0.1 + parseInt(c2.d, 10) * 0.01).toFixed(2);
        const totalScore = avgS * 0.7 + hScore * 0.3;
        if (val >= 1.90 && val <= 5.20 && avgS >= 0.38 && (!bestHeight || totalScore > bestHeight.score)) {
          bestHeight = { val, score: totalScore };
        }
      }
    }

    // 2. Detect SCALE in cartiglio (top 34% or right 28%): ':' dot pairs -> left '1' + right 50/100/200/500
    let bestScale = null;
    const dotIdxs = [];
    for (let i = 0; i < blobs.length; i++) {
      const a = blobs[i];
      if (a.y0 >= H * 0.34 && a.x0 <= W * 0.72) continue;
      if (a.w >= 1 && a.w <= 10 && a.h >= 1 && a.h <= 10 && (a.w / a.h) >= 0.3 && (a.w / a.h) <= 3.0) dotIdxs.push(i);
    }
    for (let u = 0; u < dotIdxs.length; u++) {
      const i = dotIdxs[u], a = blobs[i];
      for (let v = u + 1; v < dotIdxs.length; v++) {
        const j = dotIdxs[v], b = blobs[j];
        if (Math.abs(a.cx - b.cx) > 4.5) continue;
        const top = a.cy < b.cy ? a : b, bot = a.cy < b.cy ? b : a;
        const vgap = bot.y0 - top.y1;
        if (vgap < 2 || vgap > 20) continue;
        const co = { x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), h: bot.y1 - top.y0 + 1, cy: (top.y0 + bot.y1) * 0.5 };
        // Left neighbor: digit '1'
        let b1 = null, bestLD = 1e9;
        for (let k = 0; k < blobs.length; k++) {
          if (k === i || k === j) continue;
          const kb = blobs[k];
          if (kb.cnt < 5 || kb.x1 >= co.x0 + 2) continue;
          const ld = co.x0 - kb.x1;
          if (ld > Math.max(32, co.h * 2.8) || Math.abs(kb.cy - co.cy) > Math.max(14, co.h * 0.95)) continue;
          if (kb.h < Math.max(9, co.h * 0.95) || kb.h > 52) continue;
          if (ld < bestLD) { bestLD = ld; b1 = kb; }
        }
        if (!b1) continue;
        const c1 = classifyDigit(b1);
        if (c1.d !== "1" || c1.s < 0.32) continue;
        const cH = b1.h;
        const rCands = [];
        for (let k = 0; k < blobs.length; k++) {
          if (k === i || k === j) continue;
          const kb = blobs[k];
          if (kb.cnt < 5 || kb.x0 <= co.x1 - 2 || (kb.x0 - co.x1) > cH * 5.2) continue;
          if (Math.abs(kb.cy - b1.cy) > cH * 0.55 || kb.h < cH * 0.6 || kb.h > cH * 1.35 || kb.w > cH * 1.15) continue;
          rCands.push(kb);
        }
        rCands.sort((p, q) => p.x0 - q.x0);
        for (const nDig of [3, 2]) {
          if (rCands.length < nDig) continue;
          const sub = rCands.slice(0, nDig);
          if (sub[0].x0 - co.x1 > cH * 2.2 || sub[nDig - 1].x0 - sub[0].x1 > cH * (nDig * 1.4)) continue;
          const res = sub.map(classifyDigit);
          const num = parseInt(res.map(r => r.d).join(""), 10);
          const avgS = res.reduce((s, r) => s + r.s, 0) / nDig;
          if ((num === 50 || num === 100 || num === 200) && avgS >= 0.42 && (!bestScale || avgS > bestScale.score)) {
            bestScale = { val: num, score: avgS };
            break;
          }
        }
      }
    }
    return { heightM: bestHeight ? bestHeight.val : null, scaleDenom: bestScale ? bestScale.val : null };
  }

  // --- AUTOMATIC CADASTRAL VECTORIZER (DOCFA-AWARE: Perimetro Esterno 25-75cm -> Vano Scala -> Balconi -> Aperture Gerarchiche -> Vani) ---
  function checkCadastralScale(walls) {
    return new Promise(resolve=>{
      const dlg=document.createElement("dialog");
      dlg.id="cadScaleReview";
      dlg.style.cssText="margin:auto;background:#fff;color:#152743;border:0;border-radius:16px;padding:18px;width:min(94vw,480px);max-height:92dvh;overflow:auto;box-sizing:border-box";
      dlg.innerHTML=`<strong>Verifica la scala</strong><p>Tocca un muro lungo e misura gli stessi due estremi sul posto.</p>
      <canvas width="800" height="440" style="width:100%;background:#f1f5f9"></canvas>
      <select aria-label="Muro ricostruito" style="width:100%"></select>
      <label>Distanza reale (m)<input style="width:100%" inputmode="decimal" placeholder="es. 4,25"></label>
      <label><input type="checkbox" checked> Griglia catastale di 5 cm</label>
      <p style="font-size:13px">Arrotonda i vertici mantenendo le giunzioni. Le diagonali e le luci nette possono differire. Le quote verticali restano invariate.</p>
      <p role="status"></p><button class="btn sm">Annulla</button> <button class="btn primary">Applica scala</button>`;
      const q=t=>dlg.querySelector(t),cv=q("canvas"),ctx=cv.getContext("2d"),sel=q("select"),dist=q("input"),snap=q("[type=checkbox]"),status=q("[role=status]");
      const len=w=>Math.hypot(w.x2-w.x1,w.y2-w.y1);
      const xs=walls.flatMap(w=>[w.x1,w.x2]),ys=walls.flatMap(w=>[w.y1,w.y2]);
      const x=Math.min(...xs),y=Math.min(...ys),s=Math.min(750/(Math.max(...xs)-x||1),390/(Math.max(...ys)-y||1));
      const segs=walls.map((w,i)=>{
        sel.add(new Option((w.wallCode||i+1)+" · "+len(w).toFixed(2)+" m",i));
        return [25+(w.x1-x)*s,415-(w.y1-y)*s,25+(w.x2-x)*s,415-(w.y2-y)*s];
      });
      const draw=()=>{
        ctx.clearRect(0,0,800,440);
        function line([a,b,c,d],active){
          ctx.strokeStyle=active?"#005fea":"#778596";ctx.lineWidth=active?9:3;
          ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.stroke();
          if(active)for(const [u,v] of [[a,b],[c,d]]){ctx.beginPath();ctx.arc(u,v,10,0,7);ctx.fillStyle="#0043ad";ctx.fill();}
        }
        segs.forEach(t=>line(t,false));line(segs[sel.selectedIndex],true);dist.value="";status.textContent="";
      };
      cv.onclick=e=>{
        const r=cv.getBoundingClientRect(),a=(e.clientX-r.left)*800/r.width,b=(e.clientY-r.top)*440/r.height;
        let best=36,idx=-1;segs.forEach(([u,v,c,d],i)=>{
          const dx=c-u,dy=d-v,t=Math.max(0,Math.min(1,((a-u)*dx+(b-v)*dy)/(dx*dx+dy*dy||1))),h=Math.hypot(a-u-t*dx,b-v-t*dy);
          if(h<best){idx=i;best=h;}
        });if(idx>=0){sel.selectedIndex=idx;draw();}
      };
      sel.onchange=draw;draw();
      const measure=()=>{
        const wall=walls[sel.selectedIndex],n=Number(dist.value.trim().replace(",",".")),k=n/len(wall);
        if(!Number.isFinite(k)||k<.1||k>10||n<.1||n>500){status.textContent="Controlla distanza e scala nominale.";return null;}
        const round=v=>snap.checked?Math.round(v*k*20)/20:v*k;
        const scaled=w=>Math.hypot(round(w.x2-wall.x1)-round(w.x1-wall.x1),round(w.y2-wall.y1)-round(w.y1-wall.y1));
        if(walls.some(w=>scaled(w)<.01)){status.textContent="Un segmento si annulla. Disattiva la griglia o controlla la scala.";return null;}
        status.textContent="Fattore × "+k.toFixed(4)+" · muro dopo la verifica "+scaled(wall).toFixed(3)+" m";
        return {k,round,wall,n,snap:snap.checked};
      };
      dist.oninput=snap.onchange=measure;
      dlg.onclose=()=>{dlg.remove();resolve(null);};
      q("button").onclick=()=>dlg.close();
      q("button:last-child").onclick=()=>{const result=measure();if(result){resolve(result);dlg.close();}};
      document.body.append(dlg);dlg.showModal();
    });
  }
  async function vectorizeFromBgPlan(bg, opts = {}) {
    if (!bg || !bg.img) throw new Error("Carica prima una planimetria PDF o JPG!");
    const iw = bg.img.naturalWidth || bg.img.width, ih = bg.img.naturalHeight || bg.img.height;
    let wWorld = iw * bg.mPerPx, hWorld = ih * bg.mPerPx;

    // 1. Source pixel crop box (Manual ROI OR automatic SISTER A4/A3 cartiglio exclusion ONLY on actual PDFs!)
    let sx0 = 0, sy0 = 0, sx1 = iw, sy1 = ih;
    if (bg.roi) {
      const rMinX = Math.min(bg.roi.x1, bg.roi.x2), rMaxX = Math.max(bg.roi.x1, bg.roi.x2);
      const rMinY = Math.min(bg.roi.y1, bg.roi.y2), rMaxY = Math.max(bg.roi.y1, bg.roi.y2);
      const bgLeft = bg.x - wWorld / 2, bgTop = bg.y + hWorld / 2;
      sx0 = Utils.clamp(Math.floor((rMinX - bgLeft) / bg.mPerPx), 0, iw - 20);
      sx1 = Utils.clamp(Math.ceil((rMaxX - bgLeft) / bg.mPerPx), sx0 + 20, iw);
      sy0 = Utils.clamp(Math.floor((bgTop - rMaxY) / bg.mPerPx), 0, ih - 20);
      sy1 = Utils.clamp(Math.ceil((bgTop - rMinY) / bg.mPerPx), sy0 + 20, ih);
    } else if (opts.skipCartiglio && bg.isPdf) {
      sx0 = Math.floor(iw * 0.04); sx1 = Math.ceil(iw * 0.87);
      sy0 = Math.floor(ih * 0.14); sy1 = Math.ceil(ih * 0.90);
    }
    const cropW = Math.max(20, sx1 - sx0), cropH = Math.max(20, sy1 - sy0);
    const scaleDown = Math.min(1, 960 / Math.max(cropW, cropH));
    const W = Math.max(40, Math.round(cropW * scaleDown));
    const H = Math.max(40, Math.round(cropH * scaleDown));

    // Helper: compute white-balanced + 6x5 p92 illumination-flattened channels on canvas c
    const analyzeCanvasPixels = (cnv) => {
      const iData = cnv.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, W, H).data;
      const lum = new Uint8Array(W * H), lumHist = new Uint32Array(256);
      for (let i = 0; i < W * H; i++) {
        const di = i * 4;
        const lv = Math.round(iData[di] * 0.299 + iData[di + 1] * 0.587 + iData[di + 2] * 0.114);
        lum[i] = lv; lumHist[lv]++;
      }
      // Paper white-balance RGB (median of top 25% brightest pixels -> removes warm/sepia poster cast!)
      const p75Target = Math.floor(W * H * 0.75);
      let accL = 0, p75 = 180;
      for (let v = 0; v < 256; v++) { accL += lumHist[v]; if (accL >= p75Target) { p75 = v; break; } }
      const rH = new Uint32Array(256), gH = new Uint32Array(256), bH = new Uint32Array(256);
      let bCnt = 0;
      for (let i = 0; i < W * H; i += 2) {
        if (lum[i] >= p75) { const di = i * 4; rH[iData[di]]++; gH[iData[di + 1]]++; bH[iData[di + 2]]++; bCnt++; }
      }
      const medOf = (h) => {
        const half = Math.max(1, Math.floor(bCnt * 0.5)); let a = 0;
        for (let v = 0; v < 256; v++) { a += h[v]; if (a >= half) return Math.max(55, v); }
        return 220;
      };
      const bgR = medOf(rH), bgG = medOf(gH), bgB = medOf(bH);
      const sR = 255 / bgR, sG = 255 / bgG, sB = 255 / bgB;

      const gray = new Uint8Array(W * H);
      const chromaW = new Uint8Array(W * H);
      const isColoredInk = new Uint8Array(W * H);
      for (let i = 0; i < W * H; i++) {
        const di = i * 4;
        const rW = Math.min(255, Math.round(iData[di] * sR));
        const gW = Math.min(255, Math.round(iData[di + 1] * sG));
        const bW = Math.min(255, Math.round(iData[di + 2] * sB));
        gray[i] = Math.round(rW * 0.299 + gW * 0.587 + bW * 0.114);
        const mx = rW > gW ? (rW > bW ? rW : bW) : (gW > bW ? gW : bW);
        const mn = rW < gW ? (rW < bW ? rW : bW) : (gW < bW ? gW : bW);
        const ch = mx - mn;
        chromaW[i] = ch;
        const sat = mx > 0 ? ch / mx : 0;
        const isRed = (rW > gW + 30 && rW > bW + 34 && rW > 105 && sat >= 0.24);
        const isGreen = (gW > rW + 18 && gW > bW + 16 && gW > 85 && sat >= 0.18);
        const isBlue = (bW > rW + 28 && bW > gW + 20 && bW > 95 && sat >= 0.24);
        if (isRed || isGreen || isBlue) isColoredInk[i] = 1;
      }

      // Coarse 6x5 92nd-percentile illumination grid (large tiles never get darkened by thick 45px+ masonry walls!)
      const gxN = 6, gyN = 5, tileW = W / gxN, tileH = H / gyN;
      const bgGrid = new Float32Array(gxN * gyN), tileHist = new Uint32Array(256);
      for (let tj = 0; tj < gyN; tj++) {
        const y0 = Math.floor(tj * tileH), y1 = Math.min(H, Math.ceil((tj + 1) * tileH));
        for (let ti = 0; ti < gxN; ti++) {
          const x0 = Math.floor(ti * tileW), x1 = Math.min(W, Math.ceil((ti + 1) * tileW));
          tileHist.fill(0); let cnt = 0;
          for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { tileHist[gray[y * W + x]]++; cnt++; }
          const target = Math.max(1, Math.floor(cnt * 0.92));
          let acc = 0, p92 = 220;
          for (let v = 0; v < 256; v++) { acc += tileHist[v]; if (acc >= target) { p92 = v; break; } }
          bgGrid[tj * gxN + ti] = Math.max(55, p92);
        }
      }
      const normGray = new Uint8Array(W * H), hist = new Uint32Array(256);
      for (let y = 0; y < H; y++) {
        const fy = (y + 0.5) / tileH - 0.5, j0 = Utils.clamp(Math.floor(fy), 0, gyN - 1), j1 = Math.min(gyN - 1, j0 + 1), wy = Utils.clamp(fy - j0, 0, 1);
        for (let x = 0; x < W; x++) {
          const fx = (x + 0.5) / tileW - 0.5, i0 = Utils.clamp(Math.floor(fx), 0, gxN - 1), i1 = Math.min(gxN - 1, i0 + 1), wx = Utils.clamp(fx - i0, 0, 1);
          const bgVal = bgGrid[j0 * gxN + i0] * (1 - wy) * (1 - wx) + bgGrid[j0 * gxN + i1] * (1 - wy) * wx +
                        bgGrid[j1 * gxN + i0] * wy * (1 - wx) + bgGrid[j1 * gxN + i1] * wy * wx;
          const ng = Math.min(255, Math.max(0, Math.round((gray[y * W + x] / bgVal) * 255)));
          normGray[y * W + x] = ng; hist[ng]++;
        }
      }
      return { normGray, hist, chromaW, isColoredInk, bgR, bgG, bgB };
    };

    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H);
    const drawSourceOnCanvas = (extraDeg = 0) => {
      const totDeg = (bg.rotDeg || 0) + extraDeg;
      ctx.save();
      ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H);
      if (Math.abs(totDeg) >= 0.25) {
        ctx.translate(W / 2, H / 2);
        ctx.rotate(-totDeg * Math.PI / 180);
        ctx.drawImage(bg.img, sx0, sy0, cropW, cropH, -W / 2, -H / 2, W, H);
      } else {
        ctx.drawImage(bg.img, sx0, sy0, cropW, cropH, 0, 0, W, H);
      }
      ctx.restore();
    };
    drawSourceOnCanvas(0);
    let pxRes = analyzeCanvasPixels(c);

    // 1b. AUTO-DESKEW (±6°, 0.5° step) on photographed non-PDF plans so handheld tilt (1°-5°) aligns crisp to 0°/90°!
    let autoDeskewDeg = 0;
    if (!bg.isPdf && opts.autoDeskew !== false) {
      const dsSc = Math.min(1, 240 / Math.max(W, H));
      const dW = Math.max(40, Math.round(W * dsSc)), dH = Math.max(40, Math.round(H * dsSc));
      const srcSmall = document.createElement("canvas"); srcSmall.width = dW; srcSmall.height = dH;
      const ssCtx = srcSmall.getContext("2d", { willReadFrequently: true });
      const ssImg = ssCtx.createImageData(dW, dH);
      for (let y = 0; y < dH; y++) {
        const sy = Math.min(H - 1, Math.floor(y / dsSc));
        for (let x = 0; x < dW; x++) {
          const sx = Math.min(W - 1, Math.floor(x / dsSc));
          const isInk = (pxRes.normGray[sy * W + sx] < 168 && !pxRes.isColoredInk[sy * W + sx]) ? 255 : 0;
          const o = (y * dW + x) * 4;
          ssImg.data[o] = isInk; ssImg.data[o + 1] = isInk; ssImg.data[o + 2] = isInk; ssImg.data[o + 3] = 255;
        }
      }
      ssCtx.putImageData(ssImg, 0, 0);
      const rotC = document.createElement("canvas"); rotC.width = dW; rotC.height = dH;
      const rCtx = rotC.getContext("2d", { willReadFrequently: true });
      let bestDeg = 0, bestScore = -1, zeroScore = 0;
      const rowSums = new Float64Array(dH), colSums = new Float64Array(dW);
      for (let deg = -6; deg <= 6; deg += 0.5) {
        rCtx.fillStyle = "#000000"; rCtx.fillRect(0, 0, dW, dH);
        rCtx.save(); rCtx.translate(dW / 2, dH / 2); rCtx.rotate(-deg * Math.PI / 180);
        rCtx.drawImage(srcSmall, -dW / 2, -dH / 2); rCtx.restore();
        const rd = rCtx.getImageData(0, 0, dW, dH).data;
        rowSums.fill(0); colSums.fill(0);
        for (let y = 0; y < dH; y++) {
          for (let x = 0; x < dW; x++) {
            if (rd[(y * dW + x) * 4] > 100) { rowSums[y]++; colSums[x]++; }
          }
        }
        let mR = 0, mC = 0;
        for (let y = 0; y < dH; y++) mR += rowSums[y]; mR /= dH;
        for (let x = 0; x < dW; x++) mC += colSums[x]; mC /= dW;
        let vR = 0, vC = 0;
        for (let y = 0; y < dH; y++) { const d = rowSums[y] - mR; vR += d * d; }
        for (let x = 0; x < dW; x++) { const d = colSums[x] - mC; vC += d * d; }
        const scVal = vR / dH + vC / dW;
        if (deg === 0) zeroScore = scVal;
        if (scVal > bestScore) { bestScore = scVal; bestDeg = deg; }
      }
      if (Math.abs(bestDeg) >= 0.5 && bestScore > zeroScore * 1.03) {
        autoDeskewDeg = bestDeg;
        bg.rotDeg = +(((bg.rotDeg || 0) + autoDeskewDeg)).toFixed(1);
        drawSourceOnCanvas(0);
        pxRes = analyzeCanvasPixels(c);
      }
    }

    const { normGray, hist, chromaW, isColoredInk } = pxRes;

    // 2. Otsu + Adaptive Thin-Gray Wall Preservation (handles solid black walls AND faint gray double-line architectural/fire plans!)
    let sum = 0; for (let t = 0; t < 256; t++) sum += t * hist[t];
    let sumB = 0, wB = 0, maxVar = 0, thresh = 165;
    const total = W * H;
    for (let t = 0; t < 256; t++) {
      wB += hist[t]; if (!wB) continue;
      const wF = total - wB; if (!wF) break;
      sumB += t * hist[t];
      const mB = sumB / wB, mF = (sum - sumB) / wF;
      const v = wB * wF * (mB - mF) * (mB - mF);
      if (v > maxVar) { maxVar = v; thresh = t; }
    }
    thresh = Utils.clamp(thresh, 120, 212);
    // Faint gray thin-line threshold (for pale gray CAD/fire plans like Castello Sforzesco where walls are gray ~175..205 on 255 paper)
    // Detect neutral gray solid wall fill typical of DWG-exported JPG/PNG plans (e.g. RGB ~170..208, >2.0% area)
    const neutHist = new Uint32Array(256);
    for (let i = 0; i < total; i++) {
      if (!isColoredInk[i] && chromaW[i] < 24) neutHist[normGray[i]]++;
    }
    let grayPeakUpper = 0, grayPeakFrac = 0;
    for (let lo = 148; lo <= 204; lo += 4) {
      let accP = 0;
      for (let v = lo; v < lo + 16; v++) accP += neutHist[v];
      const frac = accP / Math.max(1, total);
      if (frac > grayPeakFrac) { grayPeakFrac = frac; grayPeakUpper = lo + 15; }
    }
    const hasGrayCadFill = (!bg.isPdf && grayPeakFrac >= 0.020);
    let darkRatio = 0;
    for (let t = 0; t < Math.min(255, Math.round(thresh * 0.92)); t++) darkRatio += hist[t];
    darkRatio /= Math.max(1, total);
    let effThresh = (darkRatio < 0.035) ? Math.max(thresh * 0.96, 206) : Math.max(thresh * 0.92, 165);
    if (hasGrayCadFill) effThresh = Math.max(effThresh, Math.min(218, grayPeakUpper + 14));

    const darkRaw = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) {
      if (isColoredInk[i]) continue; // Exclude colored fire symbols, green arrows, red/brown titles!
      const ng = normGray[i];
      if (ng < effThresh && (chromaW[i] < 44 || ng < 76)) darkRaw[i] = 1;
    }
    const dark = new Uint8Array(W * H);
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const idx = y * W + x;
        if (!darkRaw[idx]) continue;
        const nb = darkRaw[idx - 1] + darkRaw[idx + 1] + darkRaw[idx - W] + darkRaw[idx + W] +
                   darkRaw[idx - W - 1] + darkRaw[idx - W + 1] + darkRaw[idx + W - 1] + darkRaw[idx + W + 1];
        if (nb >= 2) dark[idx] = 1;
      }
    }

    // 2b. SISTER PDF Thin Sheet-Frame Border Suppressor (ONLY on PDFs and ONLY thin <= 4px border strokes — NEVER erases solid masonry walls!)
    if (opts.skipCartiglio !== false && bg.isPdf && !bg.roi) {
      for (let y = 0; y < H; y++) {
        if (y >= H * 0.18 && y <= H * 0.88) continue;
        let cnt = 0, thickHits = 0;
        for (let x = 0; x < W; x++) {
          if (dark[y * W + x]) {
            cnt++;
            if (y >= 3 && y < H - 3 && dark[(y - 3) * W + x] && dark[(y + 3) * W + x]) thickHits++;
          }
        }
        if (cnt > W * 0.62 && thickHits < cnt * 0.35) {
          for (let yy = Math.max(0, y - 3); yy <= Math.min(H - 1, y + 3); yy++) dark.fill(0, yy * W, (yy + 1) * W);
        }
      }
      for (let x = 0; x < W; x++) {
        if (x >= W * 0.10 && x <= W * 0.85) continue;
        let cnt = 0, thickHits = 0;
        for (let y = 0; y < H; y++) {
          if (dark[y * W + x]) {
            cnt++;
            if (x >= 3 && x < W - 3 && dark[y * W + (x - 3)] && dark[y * W + (x + 3)]) thickHits++;
          }
        }
        if (cnt > H * 0.62 && thickHits < cnt * 0.35) {
          for (let xx = Math.max(0, x - 3); xx <= Math.min(W - 1, x + 3); xx++) {
            for (let y = 0; y < H; y++) dark[y * W + xx] = 0;
          }
        }
      }
    }

    // 2b-OCR. Run Pure-JS Micro-OCR BEFORE glyph removal when PDF/photo has no embedded vector DOCFA text!
    const existingDocfa = (bg.pdfTexts || []).filter(t => t && t.docfa).length;
    if (existingDocfa < 2) {
      const ocrHits = runMicroOcrOnDark(dark, W, H, sx0, sy0, scaleDown, iw, ih);
      if (ocrHits.length) {
        if (!Array.isArray(bg.pdfTexts)) bg.pdfTexts = [];
        for (const oh of ocrHits) {
          if (oh.docfa) bg.pdfTexts.push(oh);
        }
      }
    }

    // 2c. SISTER/DOCFA Text & Annotation Anti-Noise Filter (preserves thick solid masonry piers!)
    {
      const pxPerM = 1 / Math.max(0.001, bg.mPerPx / scaleDown);
      if (Array.isArray(bg.pdfTexts) && bg.pdfTexts.length) {
        for (const t of bg.pdfTexts) {
          if (typeof t.nx !== "number" || typeof t.ny !== "number") continue;
          const px = Math.round((t.nx * iw - sx0) * scaleDown);
          const py = Math.round((t.ny * ih - sy0) * scaleDown);
          const lenChars = Math.max(2, String(t.text || "").length);
          const halfW = Math.min(Math.round(pxPerM * 0.90), Math.round(lenChars * 4.2));
          const halfH = Math.min(Math.round(pxPerM * 0.28), 11);
          for (let yy = Math.max(0, py - halfH); yy <= Math.min(H - 1, py + halfH); yy++) {
            for (let xx = Math.max(0, px - halfW); xx <= Math.min(W - 1, px + halfW); xx++) {
              let hRun = 0, vRun = 0;
              for (let k = -8; k <= 8; k++) {
                if (xx + k >= 0 && xx + k < W && dark[yy * W + (xx + k)]) hRun++;
                if (yy + k >= 0 && yy + k < H && dark[(yy + k) * W + xx]) vRun++;
              }
              if (hRun < 14 && vRun < 14) dark[yy * W + xx] = 0;
            }
          }
        }
      }
      const maxGlyphPx = Math.max(10, Math.min(28, Math.round(0.36 * pxPerM)));
      const visited = new Uint8Array(W * H);
      const q = new Int32Array(Math.min(W * H, 4096));
      for (let y = 1; y < H - 1; y++) {
        for (let x = 1; x < W - 1; x++) {
          const idx0 = y * W + x;
          if (!dark[idx0] || visited[idx0]) continue;
          let head = 0, tail = 0, minX = x, maxX = x, minY = y, maxY = y, overflow = false;
          visited[idx0] = 1; q[tail++] = idx0;
          while (head < tail) {
            const cur = q[head++], cy = (cur / W) | 0, cx = cur - cy * W;
            if (cx < minX) minX = cx; if (cx > maxX) maxX = cx;
            if (cy < minY) minY = cy; if (cy > maxY) maxY = cy;
            if ((maxX - minX) > maxGlyphPx || (maxY - minY) > maxGlyphPx || tail >= q.length - 8) { overflow = true; break; }
            for (let dy = -1; dy <= 1; dy++) {
              const ny = cy + dy; if (ny < 0 || ny >= H) continue;
              for (let dx = -1; dx <= 1; dx++) {
                if (!dx && !dy) continue;
                const nx = cx + dx; if (nx < 0 || nx >= W) continue;
                const nIdx = ny * W + nx;
                if (dark[nIdx] && !visited[nIdx]) { visited[nIdx] = 1; q[tail++] = nIdx; }
              }
            }
          }
          if (!overflow && tail < 220) {
            const bw = maxX - minX + 1, bh = maxY - minY + 1;
            const fillRatio = tail / Math.max(1, bw * bh);
            const aspect = Math.max(bw, bh) / Math.max(1, Math.min(bw, bh));
            if (bw <= maxGlyphPx && bh <= maxGlyphPx && aspect < 4.2 && fillRatio < 0.72) {
              for (let k = 0; k < tail; k++) dark[q[k]] = 0;
            }
          }
        }
      }
    }

    // Helper: extract raw line segments + detect staircases FIRST (before wall pairing!)
    const runPipelineAtScale = (mPerPx, allowAutoRescale) => {
      const minRunPx = Math.max(6, Math.round(0.28 / mPerPx)); // Keeps 28cm+ masonry piers between facade windows!
      const hMask = new Uint8Array(W * H), vMask = new Uint8Array(W * H);
      const maxGapBridge = Math.max(1, Math.round(0.04 / mPerPx));
      const rawHLines = [], rawVLines = [];
      for (let y = 0; y < H; y++) {
        let x = 0;
        while (x < W) {
          if (!dark[y * W + x]) { x++; continue; }
          let xEnd = x, gap = 0;
          while (xEnd < W) {
            if (dark[y * W + xEnd]) { gap = 0; xEnd++; }
            else if (gap < maxGapBridge) { gap++; xEnd++; }
            else { xEnd -= gap; break; }
          }
          if (xEnd - x >= minRunPx) {
            hMask.fill(1, y * W + x, y * W + xEnd);
            rawHLines.push({ p1: x, p2: xEnd, s: y });
          }
          x = Math.max(x + 1, xEnd + 1);
        }
      }
      for (let x = 0; x < W; x++) {
        let y = 0;
        while (y < H) {
          if (!dark[y * W + x]) { y++; continue; }
          let yEnd = y, gap = 0;
          while (yEnd < H) {
            if (dark[yEnd * W + x]) { gap = 0; yEnd++; }
            else if (gap < maxGapBridge) { gap++; yEnd++; }
            else { yEnd -= gap; break; }
          }
          if (yEnd - y >= minRunPx) {
            for (let k = y; k < yEnd; k++) vMask[k * W + x] = 1;
            rawVLines.push({ p1: y, p2: yEnd, s: x });
          }
          y = Math.max(y + 1, yEnd + 1);
        }
      }

      // 3. STAIRCASE (VANO SCALA) DETECTOR DIRECTLY ON RAW LINES (Supports cut lines + 2-ramp U symmetry!)
      const detectStairsOnLines = (lines, isHoriz) => {
        const strokes = [];
        lines.sort((a, b) => a.s - b.s || a.p1 - b.p1);
        for (const ln of lines) {
          const hit = strokes.find(st => Math.abs(st.s - ln.s) <= 2.2 && ln.p1 <= st.p2 + 3 && ln.p2 >= st.p1 - 3);
          if (hit) { hit.p1 = Math.min(hit.p1, ln.p1); hit.p2 = Math.max(hit.p2, ln.p2); hit.s = (hit.s + ln.s) / 2; }
          else strokes.push({ ...ln });
        }
        const minW = allowAutoRescale ? 0.55 : 0.68;
        const maxW = allowAutoRescale ? 4.20 : 1.95;
        const cand = strokes.filter(st => {
          const lenM = (st.p2 - st.p1) * mPerPx;
          return lenM >= minW && lenM <= maxW;
        });
        const used = new Set(), flights = [];
        for (let i = 0; i < cand.length; i++) {
          if (used.has(i)) continue;
          const a = cand[i], lenA = a.p2 - a.p1;
          const grp = [i];
          for (let j = i + 1; j < cand.length; j++) {
            if (used.has(j)) continue;
            const b = cand[j], lenB = b.p2 - b.p1;
            const ov = Math.min(a.p2, b.p2) - Math.max(a.p1, b.p1);
            const sameLen = Math.abs(lenA - lenB) <= Math.max(6, lenA * 0.25);
            const sharedEdge = (Math.abs(a.p1 - b.p1) <= 6 || Math.abs(a.p2 - b.p2) <= 6) && ov >= Math.min(lenA, lenB) * 0.55;
            if ((sameLen && ov >= Math.min(lenA, lenB) * 0.70) || sharedEdge) grp.push(j);
          }
          if (grp.length < 4) continue;
          grp.sort((u, v) => cand[u].s - cand[v].s);
          const minStepPx = Math.max(3, Math.round(0.18 / mPerPx));
          const maxStepPx = Math.max(8, Math.round((allowAutoRescale ? 0.82 : 0.42) / mPerPx));
          let bestRun = [grp[0]], curRun = [grp[0]];
          for (let k = 1; k < grp.length; k++) {
            const gapPx = cand[grp[k]].s - cand[grp[k - 1]].s;
            if (gapPx >= minStepPx && gapPx <= maxStepPx) {
              curRun.push(grp[k]);
              if (curRun.length > bestRun.length) bestRun = curRun.slice();
            } else if (gapPx > maxStepPx) {
              curRun = [grp[k]];
            }
          }
          if (bestRun.length >= 4) {
            const gapsM = [];
            for (let k = 1; k < bestRun.length; k++) gapsM.push((cand[bestRun[k]].s - cand[bestRun[k - 1]].s) * mPerPx);
            gapsM.sort((u, v) => u - v);
            const medPitchM = gapsM[Math.floor(gapsM.length / 2)];
            const okGaps = gapsM.filter(g => Math.abs(g - medPitchM) <= Math.max(0.07, medPitchM * 0.28)).length;
            if (okGaps >= Math.max(2, gapsM.length - 1)) {
              for (const idx of bestRun) used.add(idx);
              const p1 = Math.min(...bestRun.map(idx => cand[idx].p1));
              const p2 = Math.max(...bestRun.map(idx => cand[idx].p2));
              const s1 = cand[bestRun[0]].s, s2 = cand[bestRun[bestRun.length - 1]].s;
              const box = isHoriz
                ? { x1: p1, y1: s1, x2: p2, y2: s2, treadsHoriz: true, count: bestRun.length, pitchM: medPitchM, rampW_m: (p2 - p1) * mPerPx }
                : { x1: s1, y1: p1, x2: s2, y2: p2, treadsHoriz: false, count: bestRun.length, pitchM: medPitchM, rampW_m: (p2 - p1) * mPerPx };
              flights.push(box);
            }
          }
        }
        return { flights, strokes };
      };

      const resSH = detectStairsOnLines(rawHLines, true);
      const resSV = detectStairsOnLines(rawVLines, false);
      const allFlights = [...resSH.flights, ...resSV.flights];

      // AUTO-SCALE SANITY CHECK (Fixes 1:200 vs 1:100 automatically on uncalibrated SISTER PDFs!)
      if (allowAutoRescale && bg.isPdf && !bg.userCalibrated && !bg.scaleDenom && allFlights.length > 0) {
        const medPitch = allFlights.map(f => f.pitchM).sort((a, b) => a - b)[Math.floor(allFlights.length / 2)];
        if (medPitch >= 0.48 && medPitch <= 0.78) {
          return { needHalfScale: true, reason: `pedata scala rilevata ${(medPitch*100).toFixed(0)} cm → auto-scala 1:100` };
        }
      }

      // Filter strictly to physically valid Italian stair flights (pitch 20..40cm, ramp width 68..195cm)
      const validFlights = allFlights.filter(f => f.pitchM >= 0.18 && f.pitchM <= 0.45 && f.rampW_m >= 0.46 && f.rampW_m <= 2.10);
      const stairBoxes = [];
      const flUsed = new Set();
      for (let i = 0; i < validFlights.length; i++) {
        if (flUsed.has(i)) continue;
        const a = validFlights[i];
        let partner = null;
        for (let j = i + 1; j < validFlights.length; j++) {
          if (flUsed.has(j)) continue;
          const b = validFlights[j];
          if (b.treadsHoriz !== a.treadsHoriz) continue;
          const gapPx = a.treadsHoriz ? Math.max(b.x1 - a.x2, a.x1 - b.x2) : Math.max(b.y1 - a.y2, a.y1 - b.y2);
          const ov = a.treadsHoriz ? (Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1)) : (Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1));
          const spanA = a.treadsHoriz ? (a.y2 - a.y1) : (a.x2 - a.x1);
          if (gapPx >= -4 && gapPx * mPerPx <= 0.65 && ov >= spanA * 0.45) { partner = { b, j }; break; }
        }
        flUsed.add(i);
        if (partner) {
          flUsed.add(partner.j);
          const b = partner.b;
          stairBoxes.push({
            x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1),
            x2: Math.max(a.x2, b.x2), y2: Math.max(a.y2, b.y2),
            config: "2_rampe_u", treadsHoriz: a.treadsHoriz, rampW_m: Math.min(a.rampW_m, b.rampW_m)
          });
        } else {
          // Symmetry Mirror Check: if adjacent parallel lane has >= 3 cut treads, expand to full 2_rampe_u!
          const stList = a.treadsHoriz ? resSH.strokes : resSV.strokes;
          const rwPx = a.treadsHoriz ? (a.x2 - a.x1) : (a.y2 - a.y1);
          let expanded = null;
          for (const sideDir of [-1, 1]) {
            if (a.treadsHoriz) {
              const lx0 = sideDir < 0 ? a.x1 - rwPx - 0.30 / mPerPx : a.x2 + 0.02 / mPerPx;
              const lx1 = sideDir < 0 ? a.x1 - 0.02 / mPerPx : a.x2 + rwPx + 0.30 / mPerPx;
              const hits = stList.filter(st => st.s >= a.y1 - 6 && st.s <= a.y2 + 6 && st.p1 >= lx0 - 8 && st.p2 <= lx1 + 8 && (st.p2 - st.p1) >= rwPx * 0.35);
              if (hits.length >= 3) {
                expanded = {
                  x1: Math.min(a.x1, ...hits.map(h => h.p1)), y1: Math.min(a.y1, ...hits.map(h => h.s)),
                  x2: Math.max(a.x2, ...hits.map(h => h.p2)), y2: Math.max(a.y2, ...hits.map(h => h.s)),
                  config: "2_rampe_u", treadsHoriz: true, rampW_m: a.rampW_m
                };
                break;
              }
            } else {
              const ly0 = sideDir < 0 ? a.y1 - rwPx - 0.30 / mPerPx : a.y2 + 0.02 / mPerPx;
              const ly1 = sideDir < 0 ? a.y1 - 0.02 / mPerPx : a.y2 + rwPx + 0.30 / mPerPx;
              const hits = stList.filter(st => st.s >= a.x1 - 6 && st.s <= a.x2 + 6 && st.p1 >= ly0 - 8 && st.p2 <= ly1 + 8 && (st.p2 - st.p1) >= rwPx * 0.35);
              if (hits.length >= 3) {
                expanded = {
                  x1: Math.min(a.x1, ...hits.map(h => h.s)), y1: Math.min(a.y1, ...hits.map(h => h.p1)),
                  x2: Math.max(a.x2, ...hits.map(h => h.s)), y2: Math.max(a.y2, ...hits.map(h => h.p2)),
                  config: "2_rampe_u", treadsHoriz: false, rampW_m: a.rampW_m
                };
                break;
              }
            }
          }
          stairBoxes.push(expanded || { x1: a.x1, y1: a.y1, x2: a.x2, y2: a.y2, config: "1_rampa", treadsHoriz: a.treadsHoriz, rampW_m: a.rampW_m });
        }
      }

      // 3b. AUTOMATIC CADASTRAL ELEVATOR SHAFT DETECTOR (Square/Rect 0.85..2.60 m with crossed X diagonals!)
      const elevBoxes = [];
      if (bg.isPdf) {
        const minEvPx = Math.max(12, Math.round(0.80 / mPerPx));
        const maxEvPx = Math.min(Math.min(W, H) * 0.35, Math.round(2.70 / mPerPx));
        const hCands = rawHLines.filter(l => (l.p2 - l.p1) >= minEvPx && (l.p2 - l.p1) <= maxEvPx);
        for (let i = 0; i < hCands.length; i++) {
          const top = hCands[i];
          const wBox = top.p2 - top.p1;
          for (let j = i + 1; j < hCands.length; j++) {
            const bot = hCands[j];
            const hBox = bot.s - top.s;
            if (hBox < minEvPx || hBox > maxEvPx) continue;
            if (Math.abs(bot.p1 - top.p1) > 8 || Math.abs(bot.p2 - top.p2) > 8) continue;
            const asp = Math.max(wBox, hBox) / Math.max(1, Math.min(wBox, hBox));
            if (asp > 1.75) continue;
            const x0 = Math.round((top.p1 + bot.p1) * 0.5), x1 = Math.round((top.p2 + bot.p2) * 0.5);
            const y0 = Math.round(top.s), y1 = Math.round(bot.s);
            const nSam = 24;
            let hitD1 = 0, hitD2 = 0, midCross = 0;
            for (let k = 3; k <= nSam - 3; k++) {
              const t = k / nSam;
              const px1 = Math.round(x0 + (x1 - x0) * t), py1 = Math.round(y0 + (y1 - y0) * t);
              const px2 = Math.round(x1 - (x1 - x0) * t), py2 = py1;
              let ok1 = false, ok2 = false;
              for (let dy = -2; dy <= 2 && !ok1; dy++) for (let dx = -2; dx <= 2 && !ok1; dx++) {
                const xx = px1 + dx, yy = py1 + dy;
                if (xx >= 0 && xx < W && yy >= 0 && yy < H && dark[yy * W + xx]) ok1 = true;
              }
              for (let dy = -2; dy <= 2 && !ok2; dy++) for (let dx = -2; dx <= 2 && !ok2; dx++) {
                const xx = px2 + dx, yy = py2 + dy;
                if (xx >= 0 && xx < W && yy >= 0 && yy < H && dark[yy * W + xx]) ok2 = true;
              }
              if (ok1) hitD1++;
              if (ok2) hitD2++;
              if (k >= 10 && k <= 14 && ok1 && ok2) midCross++;
            }
            const reqHits = Math.floor((nSam - 5) * 0.68);
            if (hitD1 >= reqHits && hitD2 >= reqHits && midCross >= 2) {
              const cx = (x0 + x1) * 0.5, cy = (y0 + y1) * 0.5;
              const inStair = stairBoxes.some(sb => x0 < sb.x2 + 6 && x1 > sb.x1 - 6 && y0 < sb.y2 + 6 && y1 > sb.y1 - 6);
              if (inStair) continue;
              let lHits = 0, rHits = 0, ySteps = Math.max(1, y1 - y0);
              for (let yy = y0; yy <= y1; yy += 2) {
                let lo = false, ro = false;
                for (let dx = -2; dx <= 2; dx++) {
                  if (x0 + dx >= 0 && x0 + dx < W && dark[yy * W + (x0 + dx)]) lo = true;
                  if (x1 + dx >= 0 && x1 + dx < W && dark[yy * W + (x1 + dx)]) ro = true;
                }
                if (lo) lHits++; if (ro) rHits++;
              }
              if (lHits < (ySteps / 2) * 0.55 || rHits < (ySteps / 2) * 0.55) continue;
              let intTot = 0, intDark = 0;
              for (let yy = y0 + 4; yy <= y1 - 4; yy += 2) {
                const ty = (yy - y0) / Math.max(1, y1 - y0);
                const d1x = x0 + (x1 - x0) * ty, d2x = x1 - (x1 - x0) * ty;
                for (let xx = x0 + 4; xx <= x1 - 4; xx += 2) {
                  if (Math.abs(xx - d1x) <= 4 || Math.abs(xx - d2x) <= 4) continue;
                  intTot++;
                  if (dark[yy * W + xx]) intDark++;
                }
              }
              if (intTot > 0 && (intDark / intTot) > 0.14) continue;
              const dup = elevBoxes.some(eb => Math.hypot((eb.x1 + eb.x2) * 0.5 - cx, (eb.y1 + eb.y2) * 0.5 - cy) < minEvPx * 0.9);
              if (!dup) elevBoxes.push({ x1: x0, y1: y0, x2: x1, y2: y1 });
            }
          }
        }
        for (const eb of elevBoxes) {
          for (let y = Math.max(0, eb.y1 + 2); y <= Math.min(H - 1, eb.y2 - 2); y++) {
            for (let x = Math.max(0, eb.x1 + 2); x <= Math.min(W - 1, eb.x2 - 2); x++) {
              hMask[y * W + x] = 0; vMask[y * W + x] = 0;
            }
          }
        }
      }

      // ERASE ENTIRE STAIRWELL INTERIOR (treads + central divider spine) from BOTH hMask & vMask (perimeter walls stay intact!)
      for (const sb of stairBoxes) {
        const padIn = Math.max(2, Math.round(0.06 / mPerPx));
        const xA = Utils.clamp(Math.floor(sb.x1) + padIn, 0, W - 1);
        const xB = Utils.clamp(Math.ceil(sb.x2) - padIn, 0, W - 1);
        const yA = Utils.clamp(Math.floor(sb.y1) + padIn, 0, H - 1);
        const yB = Utils.clamp(Math.ceil(sb.y2) - padIn, 0, H - 1);
        for (let y = yA; y <= yB; y++) {
          for (let x = xA; x <= xB; x++) {
            hMask[y * W + x] = 0;
            vMask[y * W + x] = 0;
          }
        }
      }

      // 4. HYBRID SOLID-FILL + DOUBLE-LINE WALL EXTRACTION
      //    Supports BOTH solid black filled walls (up to 1.50m / historic masonry!) AND hollow double-line CAD walls (0.07..0.65m)!
      const doubleOnly = opts.doubleOnly !== false;
      const minWallThickPx = Math.max(2, Math.round(0.07 / mPerPx));
      const maxDoubleThickPx = Math.max(6, Math.round(0.65 / mPerPx));
      const maxSolidThickPx = Math.max(maxDoubleThickPx, Math.round(1.50 / mPerPx), Math.round(Math.min(W, H) * 0.085));
      const minSolidPx = hasGrayCadFill ? Math.max(2, Math.round(0.075 / mPerPx)) : Math.max(3, Math.round(0.09 / mPerPx));
      const hWall = new Uint8Array(W * H), vWall = new Uint8Array(W * H);

      const bridgeMask = (srcMask, dstMask, isHoriz) => {
        const outerLen = isHoriz ? W : H, innerLen = isHoriz ? H : W;
        for (let o = 0; o < outerLen; o++) {
          const runs = [];
          let i = 0;
          while (i < innerLen) {
            const idx = isHoriz ? (i * W + o) : (o * W + i);
            if (!srcMask[idx]) { i++; continue; }
            let i2 = i;
            while (i2 < innerLen && srcMask[isHoriz ? (i2 * W + o) : (o * W + i2)]) i2++;
            runs.push([i, i2 - 1]); i = i2;
          }
          for (let r = 0; r < runs.length; r++) {
            const [a0, a1] = runs[r], thickA = a1 - a0 + 1;
            // Priority 1: Solid-filled black wall band (always accepted up to maxSolidThickPx!)
            if (thickA >= minSolidPx && thickA <= maxSolidThickPx) {
              for (let k = a0; k <= a1; k++) dstMask[isHoriz ? (k * W + o) : (o * W + k)] = 1;
              continue;
            }
            // Priority 2: Hollow double-line wall pair (e.g. SISTER cadastral 2 thin parallel lines)
            let paired = false;
            if (r + 1 < runs.length) {
              const [b0, b1] = runs[r + 1];
              const thickB = b1 - b0 + 1;
              const span = b1 - a0 + 1;
              if (thickA <= Math.max(7, minSolidPx + 2) && thickB <= Math.max(7, minSolidPx + 2) && span >= minWallThickPx && span <= maxDoubleThickPx) {
                for (let k = a0; k <= b1; k++) dstMask[isHoriz ? (k * W + o) : (o * W + k)] = 1;
                paired = true; r += 1;
              }
            }
            if (!paired && !doubleOnly && thickA <= maxSolidThickPx) {
              for (let k = a0; k <= a1; k++) dstMask[isHoriz ? (k * W + o) : (o * W + k)] = 1;
            }
          }
        }
      };
      bridgeMask(hMask, hWall, true);
      bridgeMask(vMask, vWall, false);

      // 5. EXTRACT CLEAN HORIZONTAL & VERTICAL WALL BANDS WITH REAL MEASURED THICKNESS
      const extractBands = (mask, isHoriz) => {
        const primLen = isHoriz ? W : H, secLen = isHoriz ? H : W;
        const rawSegs = [];
        const visited = new Uint8Array(W * H);
        for (let s = 0; s < secLen; s++) {
          let p = 0;
          while (p < primLen) {
            const idx = isHoriz ? (s * W + p) : (p * W + s);
            if (!mask[idx] || visited[idx]) { p++; continue; }
            let pEnd = p;
            while (pEnd < primLen && mask[isHoriz ? (s * W + pEnd) : (pEnd * W + s)]) pEnd++;
            if (pEnd - p >= minRunPx) {
              let sEnd = s;
              while (sEnd + 1 < secLen && (sEnd - s) < maxSolidThickPx * 1.15) {
                let hits = 0;
                for (let k = p; k < pEnd; k++) if (mask[isHoriz ? ((sEnd + 1) * W + k) : (k * W + (sEnd + 1))]) hits++;
                if (hits >= (pEnd - p) * 0.48) sEnd++;
                else break;
              }
              for (let ss = s; ss <= sEnd; ss++) {
                for (let k = p; k < pEnd; k++) visited[isHoriz ? (ss * W + k) : (k * W + ss)] = 1;
              }
              const thickPx = sEnd - s + 1;
              if (thickPx <= maxSolidThickPx * 1.20) {
                rawSegs.push({ p1: p, p2: pEnd, sc: (s + sEnd) / 2, thickPx, isHoriz });
              }
            }
            p = pEnd + 1;
          }
        }
        const tolS = Math.max(3, Math.round(0.18 / mPerPx));
        const tolG = Math.max(3, Math.round(0.10 / mPerPx));
        rawSegs.sort((a, b) => a.sc - b.sc || a.p1 - b.p1);
        const merged = [];
        for (const seg of rawSegs) {
          const hit = merged.find(m => Math.abs(m.sc - seg.sc) <= Math.max(tolS, Math.max(m.thickPx, seg.thickPx) * 0.45) && seg.p1 <= m.p2 + tolG && seg.p2 >= m.p1 - tolG);
          if (hit) {
            const w1 = hit.p2 - hit.p1, w2 = seg.p2 - seg.p1;
            hit.sc = (hit.sc * w1 + seg.sc * w2) / Math.max(1, w1 + w2);
            hit.p1 = Math.min(hit.p1, seg.p1);
            hit.p2 = Math.max(hit.p2, seg.p2);
            hit.thickPx = Math.round((hit.thickPx * w1 + seg.thickPx * w2) / Math.max(1, w1 + w2));
          } else merged.push({ ...seg });
        }
        return merged.filter(s => {
          const lenM = (s.p2 - s.p1) * mPerPx;
          if (lenM < 0.25) return false;
          if (s.sc <= 2 || s.sc >= secLen - 3) return false;
          if (doubleOnly && s.thickPx < 2) return false;
          return true;
        });
      };

      const hSegs = extractBands(hWall, true);
      const vSegs = extractBands(vWall, false);
      if (hSegs.length + vSegs.length < 3) {
        return { error: "Pochi muri rilevati! Usa ✂️ Area Pianta sulla sola pianta o calibra 1:100 / 1:200 / 2Pt." };
      }

      // Secondary auto-scale check (uncalibrated PDFs AND DWG-exported JPG/PNG plans!)
      if (allowAutoRescale && !bg.userCalibrated) {
        const allThicksPx = [...hSegs, ...vSegs].filter(s => (s.p2 - s.p1) >= 24).map(s => s.thickPx).sort((a, b) => a - b);
        const p85Px = allThicksPx[Math.floor(allThicksPx.length * 0.85)] || 0;
        const p85M = p85Px * mPerPx;
        if (bg.isPdf && !bg.scaleDenom && allFlights.length === 0) {
          const allSpanM = Math.max(
            (Math.max(...hSegs.map(s=>s.p2), 1) - Math.min(...hSegs.map(s=>s.p1), 0)) * mPerPx,
            (Math.max(...vSegs.map(s=>s.p2), 1) - Math.min(...vSegs.map(s=>s.p1), 0)) * mPerPx
          );
          if (allSpanM > 22 && p85M > 0.72) {
            return { needHalfScale: true, reason: `spessore muri esterni ${(p85M*100).toFixed(0)} cm e ingombro ${allSpanM.toFixed(0)} m → auto-scala 1:100` };
          }
        } else if (!bg.isPdf && !bg.scaleDenom && hasGrayCadFill && p85Px >= 6) {
          if (p85M < 0.24 || p85M > 0.56) {
            const targetMPerPx = +(0.34 / p85Px).toFixed(5);
            const ratio = targetMPerPx / Math.max(1e-5, mPerPx);
            if (ratio >= 0.40 && ratio <= 3.50) {
              return { needScaleFactor: ratio, reason: `auto-scala JPG/DWG da muri esterni (${p85Px}px ≈ 34 cm) — verifica con 📏 Calibra 2Pt` };
            }
          }
        }
      }

      // 6. STITCH COLLINEAR WALL SEGMENTS & RECORD CANDIDATE OPENING GAPS (0.55m .. 2.85m)
      const stitchWithOpenings = (segs, isHoriz) => {
        const tolS = Math.max(4, Math.round(0.24 / mPerPx));
        const groups = [];
        for (const s of segs) {
          let g = groups.find(gr => Math.abs(gr.sc - s.sc) <= tolS);
          if (!g) { g = { sc: s.sc, items: [] }; groups.push(g); }
          g.items.push(s);
          g.sc = g.items.reduce((a, b) => a + b.sc, 0) / g.items.length;
        }
        const wallsOut = [];
        for (const g of groups) {
          g.items.sort((a, b) => a.p1 - b.p1);
          let cur = { p1: g.items[0].p1, p2: g.items[0].p2, sc: g.sc, thickPx: g.items[0].thickPx, isHoriz, openings: [] };
          for (let i = 1; i < g.items.length; i++) {
            const nxt = g.items[i];
            const gapM = (nxt.p1 - cur.p2) * mPerPx;
            if (gapM >= 0.50 && gapM <= 3.40) {
              let darkInGap = 0, totalInGap = 0;
              const bandHalf = Math.max(2, Math.round(cur.thickPx * 0.5));
              for (let p = Math.round(cur.p2 + 2); p < Math.round(nxt.p1 - 2); p++) {
                for (let s = Math.round(cur.sc - bandHalf); s <= Math.round(cur.sc + bandHalf); s++) {
                  if (p >= 0 && s >= 0 && (isHoriz ? (p < W && s < H) : (s < W && p < H))) {
                    totalInGap++;
                    if (dark[isHoriz ? (s * W + p) : (p * W + s)]) darkInGap++;
                  }
                }
              }
              const density = totalInGap ? darkInGap / totalInGap : 0;
              cur.openings.push({ pStart: cur.p2, pEnd: nxt.p1, density });
              const wCur = Math.max(1, cur.p2 - cur.p1), wNxt = Math.max(1, nxt.p2 - nxt.p1);
              cur.thickPx = Math.round((cur.thickPx * wCur + nxt.thickPx * wNxt) / (wCur + wNxt));
              cur.p2 = nxt.p2;
            } else if (gapM < 0.55) {
              const wCur = Math.max(1, cur.p2 - cur.p1), wNxt = Math.max(1, nxt.p2 - nxt.p1);
              cur.thickPx = Math.round((cur.thickPx * wCur + nxt.thickPx * wNxt) / (wCur + wNxt));
              cur.p2 = Math.max(cur.p2, nxt.p2);
            } else {
              wallsOut.push(cur);
              cur = { p1: nxt.p1, p2: nxt.p2, sc: g.sc, thickPx: nxt.thickPx, isHoriz, openings: [] };
            }
          }
          wallsOut.push(cur);
        }
        return wallsOut;
      };

      // Inclined / Diagonal Wall Detector (ONLY for non-PDF plans with genuine oblique walls — never creates false diagonals on orthogonal SISTER PDFs!)
      const diagWalls = [];
      if (!bg.isPdf && opts.detectDiagonals === true) {
      const minDiagPx = Math.max(22, Math.round(1.10 / mPerPx));
      const usedDiag = new Uint8Array(W * H);
      for (let i = 0; i < W * H; i++) if (hMask[i] || vMask[i]) usedDiag[i] = 1;
      const diagAngles = [15, 20, 25, 30, 35, 45, 55, 60, 65, 70, 75, 105, 110, 115, 120, 125, 135, 145, 150, 155, 160, 165];
      const diagGap = Math.max(2, Math.round(0.08 / mPerPx));
      for (const deg of diagAngles) {
        const radA = deg * Math.PI / 180;
        const dx = Math.cos(radA), dy = Math.sin(radA);
        const nx = -dy, ny = dx;
        const maxR = Math.hypot(W, H);
        const stepOff = Math.max(3, Math.round(0.14 / mPerPx));
        for (let off = -maxR; off <= maxR; off += stepOff) {
          const cx = W / 2 + nx * off, cy = H / 2 + ny * off;
          let runStart = null, lastHit = null, gap = 0, hits = 0;
          for (let t = -maxR; t <= maxR; t += 1.5) {
            const px = Math.round(cx + dx * t), py = Math.round(cy + dy * t);
            if (px < 1 || px >= W - 1 || py < 1 || py >= H - 1) continue;
            const ii = py * W + px;
            const isInk = dark[ii] && !usedDiag[ii];
            if (isInk) {
              if (runStart === null) runStart = t;
              lastHit = t; gap = 0; hits++;
            } else if (runStart !== null) {
              gap += 1.5;
              if (gap > diagGap) {
                if (lastHit - runStart >= minDiagPx && hits >= (lastHit - runStart) * 0.35) {
                  const ax = cx + dx * runStart, ay = cy + dy * runStart;
                  const bx = cx + dx * lastHit, by = cy + dy * lastHit;
                  diagWalls.push({ isDiag: true, ax, ay, bx, by, thickPx: Math.max(3, Math.round(0.28 / mPerPx)), openings: [] });
                  for (let u = runStart; u <= lastHit; u += 1) {
                    const ux = Math.round(cx + dx * u), uy = Math.round(cy + dy * u);
                    for (let oy = -3; oy <= 3; oy++) for (let ox = -3; ox <= 3; ox++) {
                      const xx = ux + ox, yy = uy + oy;
                      if (xx >= 0 && xx < W && yy >= 0 && yy < H) usedDiag[yy * W + xx] = 1;
                    }
                  }
                }
                runStart = null; lastHit = null; hits = 0;
              }
            }
          }
        }
      }
      }

      const rawWalls = [...stitchWithOpenings(hSegs, true), ...stitchWithOpenings(vSegs, false), ...diagWalls];
      // Re-measure true cross-section thickness on inner 80% of each orthogonal wall (45th pct rejects T-junction crossings!)
      for (const rw of rawWalls) {
        if (rw.isDiag) continue;
        const span = rw.p2 - rw.p1;
        if (span < 12) continue;
        const wMask = rw.isHoriz ? hWall : vWall;
        const s0 = Math.round(rw.sc);
        const samples = [];
        for (let k = 0; k < 19; k++) {
          const p = Math.round(rw.p1 + span * (0.10 + 0.80 * k / 18));
          let found = -1;
          for (let d = 0; d <= 6 && found < 0; d++) {
            const cands = d === 0 ? [s0] : [s0 - d, s0 + d];
            for (const ss of cands) {
              if (rw.isHoriz ? (p >= 0 && p < W && ss >= 0 && ss < H && wMask[ss * W + p]) : (p >= 0 && p < H && ss >= 0 && ss < W && wMask[p * W + ss])) {
                found = ss; break;
              }
            }
          }
          if (found < 0) continue;
          let lo = found, hi = found;
          if (rw.isHoriz) {
            while (lo > 0 && wMask[(lo - 1) * W + p] && (found - lo) < maxSolidThickPx) lo--;
            while (hi < H - 1 && wMask[(hi + 1) * W + p] && (hi - found) < maxSolidThickPx) hi++;
          } else {
            while (lo > 0 && wMask[p * W + (lo - 1)] && (found - lo) < maxSolidThickPx) lo--;
            while (hi < W - 1 && wMask[p * W + (hi + 1)] && (hi - found) < maxSolidThickPx) hi++;
          }
          const th = hi - lo + 1;
          if (th >= 2 && th <= maxSolidThickPx) samples.push(th);
        }
        if (samples.length >= 3) {
          samples.sort((a, b) => a - b);
          rw.thickPx = samples[Math.floor(samples.length * 0.45)];
        }
      }
      return { rawWalls, stairBoxes, elevBoxes, rawHLines, rawVLines, mPerPx };
    };

    // Execute pipeline (with automatic 1:200 -> 1:100 self-correction when uncalibrated PDF is 2x too large!)
    let curMPerPx = bg.mPerPx / scaleDown;
    let resPipe = runPipelineAtScale(curMPerPx, true);
    let autoRescaledMsg = "";
    if (resPipe.needHalfScale) {
      bg.mPerPx = +(bg.mPerPx * 0.5).toFixed(5);
      bg.scaleDenom = 100;
      wWorld = iw * bg.mPerPx; hWorld = ih * bg.mPerPx;
      curMPerPx = bg.mPerPx / scaleDown;
      autoRescaledMsg = ` (${resPipe.reason})`;
      resPipe = runPipelineAtScale(curMPerPx, false);
    } else if (resPipe.needScaleFactor) {
      bg.mPerPx = +Utils.clamp(bg.mPerPx * resPipe.needScaleFactor, 0.002, 0.08).toFixed(5);
      wWorld = iw * bg.mPerPx; hWorld = ih * bg.mPerPx;
      curMPerPx = bg.mPerPx / scaleDown;
      autoRescaledMsg = ` (${resPipe.reason})`;
      resPipe = runPipelineAtScale(curMPerPx, false);
    }
    if (resPipe.error) throw new Error(resPipe.error);

    const { rawWalls, stairBoxes, elevBoxes = [], rawHLines, rawVLines } = resPipe;
    const mPerPx = curMPerPx;
    const minPX = Math.min(...rawWalls.map(s => s.isDiag ? Math.min(s.ax, s.bx) : (s.isHoriz ? s.p1 : s.sc)));
    const maxPX = Math.max(...rawWalls.map(s => s.isDiag ? Math.max(s.ax, s.bx) : (s.isHoriz ? s.p2 : s.sc)));
    const minPY = Math.min(...rawWalls.map(s => s.isDiag ? Math.min(s.ay, s.by) : (s.isHoriz ? s.sc : s.p1)));
    const maxPY = Math.max(...rawWalls.map(s => s.isDiag ? Math.max(s.ay, s.by) : (s.isHoriz ? s.sc : s.p2)));

    const r5 = v => +Number(v).toFixed(3);
    const toWX = px => r5((px - minPX) * mPerPx);
    const toWY = py => r5((maxPY - py) * mPerPx);
    const planW = Math.max(1, (maxPX - minPX) * mPerPx);
    const planH = Math.max(1, (maxPY - minPY) * mPerPx);
    const stH = bg.heightM || ProjectStore.state.roomHeight || 2.70;

    // Project PDF DOCFA text labels into the same world coordinates!
    const docfaWorldTexts = [];
    for (const t of (bg.pdfTexts || [])) {
      if (!t.docfa) continue;
      const pxOrig = t.nx * iw, pyOrig = t.ny * ih;
      if (pxOrig < sx0 || pxOrig > sx1 || pyOrig < sy0 || pyOrig > sy1) continue;
      const pxCrop = (pxOrig - sx0) * scaleDown, pyCrop = (pyOrig - sy0) * scaleDown;
      docfaWorldTexts.push({ x: toWX(pxCrop), y: toWY(pyCrop), text: t.text, docfa: t.docfa });
    }

    // Build Staircase BIM objects (IfcStair) + world bounding boxes
    const stairObjs = [];
    const stairWorldBoxes = [];
    for (const sb of stairBoxes) {
      const x1 = toWX(sb.x1), x2 = toWX(sb.x2), y1 = toWY(sb.y2), y2 = toWY(sb.y1);
      const sw = Math.max(0.80, Math.abs(x2 - x1)), sh = Math.max(1.20, Math.abs(y2 - y1));
      const horizMain = (typeof sb.treadsHoriz === "boolean") ? !sb.treadsHoriz : (sw >= sh);
      const L = +(horizMain ? sw : sh).toFixed(2), P = +(horizMain ? sh : sw).toFixed(2);
      const cx = +((x1 + x2) / 2).toFixed(2), cy = +((y1 + y2) / 2).toFixed(2);
      stairObjs.push({
        id: Utils.uid("st"), globalId: Utils.ifcGuid(), ifcClass: "IfcStair", kind: "stair",
        config: sb.config || "2_rampe_u", label: "Vano Scala (Rilevato)",
        x: cx, y: cy, z: 0, L, P,
        rampW: +Utils.clamp(sb.rampW_m || 1.05, 0.75, P * 0.5).toFixed(2),
        midLandingL: sb.config === "2_rampe_u" ? 1.05 : 0.0, endLandingL: 1.00,
        H: stH, climbDir: "SX", rotDeg: horizMain ? 0 : 90
      });
      stairWorldBoxes.push({ minX: Math.min(x1, x2) - 0.35, maxX: Math.max(x1, x2) + 0.35, minY: Math.min(y1, y2) - 0.35, maxY: Math.max(y1, y2) + 0.35 });
    }
    const nCurFloors = ProjectStore.getAllFloorsData().length;
    for (const eb of elevBoxes) {
      const x1 = toWX(eb.x1), x2 = toWX(eb.x2), y1 = toWY(eb.y2), y2 = toWY(eb.y1);
      const ew = +Utils.clamp(Math.abs(x2 - x1), 0.90, 2.80).toFixed(2);
      const eh = +Utils.clamp(Math.abs(y2 - y1), 0.90, 2.80).toFixed(2);
      const cx = +((x1 + x2) / 2).toFixed(2), cy = +((y1 + y2) / 2).toFixed(2);
      stairObjs.push({
        id: Utils.uid("el"), globalId: Utils.ifcGuid(), ifcClass: "IfcTransportElement", predefinedType: "ELEVATOR",
        kind: "elevator", config: "elev_dm", label: "Ascensore (Rilevato)",
        x: cx, y: cy, z: 0, L: ew, P: eh, H: stH,
        autoFloors: true, floorsCount: nCurFloors, rotDeg: 0
      });
      stairWorldBoxes.push({ minX: Math.min(x1, x2) - 0.20, maxX: Math.max(x1, x2) + 0.20, minY: Math.min(y1, y2) - 0.20, maxY: Math.max(y1, y2) + 0.20 });
    }

    // Build initial Wall objects with REAL MEASURED THICKNESS
    const wallObjs = [];
    const rawOpenQueue = [];
    for (const rw of rawWalls) {
      const x1 = rw.isDiag ? toWX(rw.ax) : (rw.isHoriz ? toWX(rw.p1) : toWX(rw.sc));
      const y1 = rw.isDiag ? toWY(rw.ay) : (rw.isHoriz ? toWY(rw.sc) : toWY(rw.p2));
      const x2 = rw.isDiag ? toWX(rw.bx) : (rw.isHoriz ? toWX(rw.p2) : toWX(rw.sc));
      const y2 = rw.isDiag ? toWY(rw.by) : (rw.isHoriz ? toWY(rw.sc) : toWY(rw.p1));
      const len = Math.hypot(x2 - x1, y2 - y1);
      if (len < 0.22) continue;
      const measThick = +Utils.clamp(rw.thickPx * mPerPx, 0.08, 1.20).toFixed(2);
      const wId = Utils.uid("w");
      wallObjs.push({
        id: wId, wallCode: `1.${wallObjs.length + 1}`, globalId: Utils.ifcGuid(), ifcClass: "IfcWall",
        x1, y1, x2, y2, thickness: measThick, _measThick: measThick, height: stH,
        wallType: measThick >= 0.24 ? "external" : "partition", thicknessKnown: true,
        stratigraphy: `Muratura ${Math.round(measThick*100)} cm`, innerSide: 1
      });
      for (const op of rw.openings) {
        const wOp = r5(Utils.clamp((op.pEnd - op.pStart) * mPerPx, 0.60, 2.80));
        const dStart = rw.isHoriz ? r5((op.pStart - rw.p1) * mPerPx) : r5((rw.p2 - op.pEnd) * mPerPx);
        rawOpenQueue.push({ hostWallId: wId, distanceFromStart: Utils.clamp(dStart, 0.05, Math.max(0.05, len - wOp - 0.05)), width: wOp, density: op.density });
      }
    }

    // Remove isolated short noise fragments (< 0.70m and not touching any other wall within 0.45m)
    const keptWallIds = new Set();
    for (const w of wallObjs) {
      const wLen = Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
      if (wLen >= 0.70) { keptWallIds.add(w.id); continue; }
      let connected = false;
      for (const o of wallObjs) {
        if (o.id === w.id) continue;
        if (Utils.projectPointOnSegment(w.x1, w.y1, o.x1, o.y1, o.x2, o.y2).dist < 0.45 ||
            Utils.projectPointOnSegment(w.x2, w.y2, o.x1, o.y1, o.x2, o.y2).dist < 0.45) { connected = true; break; }
      }
      if (connected) keptWallIds.add(w.id);
    }
    if (keptWallIds.size < wallObjs.length) {
      for (let i = wallObjs.length - 1; i >= 0; i--) {
        if (!keptWallIds.has(wallObjs[i].id)) wallObjs.splice(i, 1);
      }
      wallObjs.forEach((w, idx) => { w.wallCode = `1.${idx + 1}`; });
    }

    // STRICT ORTHOGONAL INTERSECTION SNAP (Extends/trims H walls only along X and V walls only along Y -> ZERO tilted walls!)
    const snapTol = 0.42;
    for (const w of wallObjs) {
      const wv = Utils.wallVec(w);
      const isH = Math.abs(wv.uy) < 0.06, isV = Math.abs(wv.ux) < 0.06;
      for (const endIdx of [1, 2]) {
        const ex = endIdx === 1 ? w.x1 : w.x2, ey = endIdx === 1 ? w.y1 : w.y2;
        let best = null;
        for (const o of wallObjs) {
          if (o.id === w.id) continue;
          const ov = Utils.wallVec(o);
          const dot = Math.abs(wv.ux * ov.ux + wv.uy * ov.uy);
          if (isH) {
            // Horizontal wall snaps strictly to a perpendicular vertical wall's X coordinate!
            if (dot > 0.25) continue;
            const oMinY = Math.min(o.y1, o.y2) - snapTol, oMaxY = Math.max(o.y1, o.y2) + snapTol;
            if (ey < oMinY || ey > oMaxY) continue;
            const targetX = (o.x1 + o.x2) * 0.5;
            const d = Math.abs(ex - targetX);
            if (d <= snapTol && (!best || d < best.dist)) best = { x: targetX, y: ey, dist: d };
          } else if (isV) {
            // Vertical wall snaps strictly to a perpendicular horizontal wall's Y coordinate!
            if (dot > 0.25) continue;
            const oMinX = Math.min(o.x1, o.x2) - snapTol, oMaxX = Math.max(o.x1, o.x2) + snapTol;
            if (ex < oMinX || ex > oMaxX) continue;
            const targetY = (o.y1 + o.y2) * 0.5;
            const d = Math.abs(ey - targetY);
            if (d <= snapTol && (!best || d < best.dist)) best = { x: ex, y: targetY, dist: d };
          } else {
            const pr = Utils.projectPointOnSegment(ex, ey, o.x1, o.y1, o.x2, o.y2);
            if (pr.dist <= snapTol && (!best || pr.dist < best.dist)) best = pr;
          }
        }
        if (best) {
          if (endIdx === 1) { w.x1 = +best.x.toFixed(3); w.y1 = +best.y.toFixed(3); }
          else { w.x2 = +best.x.toFixed(3); w.y2 = +best.y.toFixed(3); }
        }
      }
    }

    // 6b. CONNECTED-COMPONENT + PIER-PRESERVING BUILDING FILTER
    //     Eliminates distant cartiglio borders while ALWAYS preserving masonry piers separated by wide doors/windows!
    const nW = wallObjs.length;
    const adj = Array.from({ length: nW }, () => []);
    for (let i = 0; i < nW; i++) {
      const wi = wallObjs[i], vi = Utils.wallVec(wi);
      for (let j = i + 1; j < nW; j++) {
        const wj = wallObjs[j], vj = Utils.wallVec(wj);
        const dMin = Math.min(
          Utils.projectPointOnSegment(wi.x1, wi.y1, wj.x1, wj.y1, wj.x2, wj.y2).dist,
          Utils.projectPointOnSegment(wi.x2, wi.y2, wj.x1, wj.y1, wj.x2, wj.y2).dist,
          Utils.projectPointOnSegment(wj.x1, wj.y1, wi.x1, wi.y1, wi.x2, wi.y2).dist,
          Utils.projectPointOnSegment(wj.x2, wj.y2, wi.x1, wi.y1, wi.x2, wi.y2).dist
        );
        // Collinear walls separated by a wide doorway/window gap (up to 3.40m) belong to the SAME building component!
        const collinear = Math.abs(vi.ux * vj.ux + vi.uy * vj.uy) > 0.96 &&
                          Math.abs((wj.x1 - wi.x1) * vi.nx + (wj.y1 - wi.y1) * vi.ny) <= Math.max(0.35, Math.max(wi._measThick || 0.3, wj._measThick || 0.3));
        if (dMin <= 0.65 || (collinear && dMin <= 3.40)) { adj[i].push(j); adj[j].push(i); }
      }
    }
    const compId = new Int32Array(nW).fill(-1);
    const comps = [];
    for (let i = 0; i < nW; i++) {
      if (compId[i] >= 0) continue;
      const cid = comps.length, q = [i], members = [];
      compId[i] = cid;
      while (q.length) {
        const u = q.pop(); members.push(u);
        for (const nb of adj[u]) { if (compId[nb] < 0) { compId[nb] = cid; q.push(nb); } }
      }
      const totL = members.reduce((s, m) => s + Utils.wallVec(wallObjs[m]).len, 0);
      comps.push({ cid, members, totL, cnt: members.length });
    }
    comps.sort((a, b) => b.totL - a.totL);
    const mainL = comps[0] ? comps[0].totL : 0;
    const keepIdx = new Set();
    let mMinX = 1e9, mMaxX = -1e9, mMinY = 1e9, mMaxY = -1e9;
    if (comps[0]) {
      for (const m of comps[0].members) {
        keepIdx.add(m);
        const w = wallObjs[m];
        mMinX = Math.min(mMinX, w.x1, w.x2); mMaxX = Math.max(mMaxX, w.x1, w.x2);
        mMinY = Math.min(mMinY, w.y1, w.y2); mMaxY = Math.max(mMaxY, w.y1, w.y2);
      }
    }
    for (const cp of comps) {
      if (cp.cid === comps[0].cid) continue;
      const insideMainBbox = cp.members.some(m => {
        const w = wallObjs[m], mx = (w.x1 + w.x2) * 0.5, my = (w.y1 + w.y2) * 0.5;
        return mx >= mMinX - 1.5 && mx <= mMaxX + 1.5 && my >= mMinY - 1.5 && my <= mMaxY + 1.5 && (w._measThick >= 0.22 || Utils.wallVec(w).len >= 0.90);
      });
      if ((cp.cnt >= 3 && cp.totL >= mainL * 0.20) || insideMainBbox) {
        for (const m of cp.members) keepIdx.add(m);
      }
    }
    const keptWalls = wallObjs.filter((w, idx) => keepIdx.has(idx) && Utils.wallVec(w).len >= 0.22);
    const keptSet = new Set(keptWalls.map(w => w.id));
    wallObjs.length = 0; wallObjs.push(...keptWalls);
    const validOps = rawOpenQueue.filter(o => keptSet.has(o.hostWallId));
    // PERMANENT RULE: Never allow two parallel side-by-side walls (gap < 0.45m)!
    Utils.deduplicateParallelWalls(wallObjs, validOps, [], 0.45, { isCenterline: true });

    // 7. TRUE EXTERIOR / STAIRWELL / INTERIOR FLOOD-FILL (On centerline walls before inner-face shift!)
    const oxW = wallObjs.length ? Math.min(...wallObjs.map(w => Math.min(w.x1, w.x2))) : 0;
    const oyW = wallObjs.length ? Math.min(...wallObjs.map(w => Math.min(w.y1, w.y2))) : 0;
    const spanW = wallObjs.length ? Math.max(1, Math.max(...wallObjs.map(w => Math.max(w.x1, w.x2))) - oxW) : planW;
    const spanH = wallObjs.length ? Math.max(1, Math.max(...wallObjs.map(w => Math.max(w.y1, w.y2))) - oyW) : planH;
    const cell = Math.max(0.10, Math.max(spanW, spanH) / 240);
    const padG = 4;
    const gw = Math.min(280, Math.max(12, Math.ceil(spanW / cell) + padG * 2));
    const gh = Math.min(280, Math.max(12, Math.ceil(spanH / cell) + padG * 2));
    const grid = new Uint8Array(gw * gh); // 1=wall, 2=EXTERIOR, >=3=region
    const wxToG = wx => Utils.clamp(Math.round((wx - oxW) / cell) + padG, 0, gw - 1);
    const wyToG = wy => Utils.clamp(Math.round((wy - oyW) / cell) + padG, 0, gh - 1);

    for (const w of wallObjs) {
      const steps = Math.max(2, Math.ceil(Utils.wallVec(w).len / (cell * 0.45)));
      const radG = Math.max(1, Math.round((w._measThick * 0.45) / cell));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const gx = wxToG(w.x1 + (w.x2 - w.x1) * t), gy = wyToG(w.y1 + (w.y2 - w.y1) * t);
        for (let oy = -radG; oy <= radG; oy++) for (let ox = -radG; ox <= radG; ox++) {
          const nx = gx + ox, ny = gy + oy;
          if (nx >= 0 && nx < gw && ny >= 0 && ny < gh) grid[ny * gw + nx] = 1;
        }
      }
    }
    const flood = (sx, sy, mark) => {
      const q = [sx, sy]; grid[sy * gw + sx] = mark;
      let cnt = 0, minGx = sx, maxGx = sx, minGy = sy, maxGy = sy;
      for (let qi = 0; qi < q.length; qi += 2) {
        const x = q[qi], y = q[qi + 1]; cnt++;
        if (x < minGx) minGx = x; if (x > maxGx) maxGx = x;
        if (y < minGy) minGy = y; if (y > maxGy) maxGy = y;
        for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && nx < gw && ny >= 0 && ny < gh && grid[ny * gw + nx] === 0) {
            grid[ny * gw + nx] = mark; q.push(nx, ny);
          }
        }
      }
      return { mark, cnt, minGx, maxGx, minGy, maxGy };
    };
    for (let x = 0; x < gw; x++) { if (grid[x] === 0) flood(x, 0, 2); if (grid[(gh-1)*gw + x] === 0) flood(x, gh-1, 2); }
    for (let y = 0; y < gh; y++) { if (grid[y*gw] === 0) flood(0, y, 2); if (grid[y*gw + gw-1] === 0) flood(gw-1, y, 2); }

    const regions = new Map();
    let rMark = 3;
    for (let gy = padG; gy < gh - padG; gy++) {
      for (let gx = padG; gx < gw - padG; gx++) {
        if (grid[gy * gw + gx] !== 0) continue;
        const comp = flood(gx, gy, rMark++);
        const area = comp.cnt * cell * cell;
        if (area < 0.8 || area > 220) continue;
        const x0 = +(oxW + (comp.minGx - padG) * cell).toFixed(2), x1 = +(oxW + (comp.maxGx - padG + 1) * cell).toFixed(2);
        const y0 = +(oyW + (comp.minGy - padG) * cell).toFixed(2), y1 = +(oyW + (comp.maxGy - padG + 1) * cell).toFixed(2);
        const rcx = (x0 + x1) / 2, rcy = (y0 + y1) / 2;

        const inStair = stairWorldBoxes.some(sb => rcx >= sb.minX && rcx <= sb.maxX && rcy >= sb.minY && rcy <= sb.maxY);
        const hitTexts = docfaWorldTexts.filter(dt => {
          const gtx = wxToG(dt.x), gty = wyToG(dt.y);
          return grid[gty * gw + gtx] === comp.mark || (dt.x >= x0 - 0.15 && dt.x <= x1 + 0.15 && dt.y >= y0 - 0.15 && dt.y <= y1 + 0.15);
        });
        let kind = inStair ? "STAIR" : "INTERIOR";
        let use = area < 5.8 ? "Bagno / Disimp." : "Locale";
        let mat = area < 5.8 ? "ceramica" : "parquet";
        if (hitTexts.length) {
          const d = hitTexts[0].docfa;
          if (d.cat === "STAIR") { kind = "STAIR"; use = d.label; mat = d.mat; }
          else if (d.cat === "BALCONY") { kind = "BALCONY"; use = d.label; mat = d.mat; }
          else if (d.cat === "EXTERIOR" || d.cat === "NEIGHBOR") { kind = "EXTERIOR"; use = d.label; mat = d.mat; }
          else { kind = "INTERIOR"; use = d.label; mat = d.mat; }
        } else if (bg.isPdf && !inStair && area <= 16) {
          // TRUE BALCONY CHECK: thin walls (<= 0.22m) count ONLY if they separate THIS region (comp.mark) from TRUE EXTERIOR (grid === 2)!
          // Internal partitions have internal rooms on both sides and NEVER count as balcony parapets!
          const shortSide = Math.min(x1 - x0, y1 - y0), longSide = Math.max(x1 - x0, y1 - y0);
          const borderWalls = wallObjs.filter(w => {
            const wMinX = Math.min(w.x1, w.x2), wMaxX = Math.max(w.x1, w.x2);
            const wMinY = Math.min(w.y1, w.y2), wMaxY = Math.max(w.y1, w.y2);
            return wMaxX >= x0 - 0.50 && wMinX <= x1 + 0.50 && wMaxY >= y0 - 0.50 && wMinY <= y1 + 0.50;
          });
          const probeRawGrid = (px, py, nx, ny, sign, halfTh) => {
            for (let step = 1; step <= 10; step++) {
              const d = halfTh + step * 0.14;
              const m = grid[wyToG(py + ny * sign * d) * gw + wxToG(px + nx * sign * d)];
              if (m !== 1) return m;
            }
            return 2;
          };
          let thinTrueExt = 0, thickAdj = 0;
          for (const bw of borderWalls) {
            const bv = Utils.wallVec(bw), bmx = (bw.x1 + bw.x2) / 2, bmy = (bw.y1 + bw.y2) / 2;
            const mP = probeRawGrid(bmx, bmy, bv.nx, bv.ny, 1, bw._measThick * 0.5);
            const mN = probeRawGrid(bmx, bmy, bv.nx, bv.ny, -1, bw._measThick * 0.5);
            if (bw._measThick <= 0.22 && ((mP === comp.mark && mN === 2) || (mN === comp.mark && mP === 2))) thinTrueExt++;
            if (bw._measThick >= 0.25) thickAdj++;
          }
          if (thinTrueExt >= 2 && thickAdj >= 1 && shortSide <= 2.30 && (longSide / Math.max(0.3, shortSide)) >= 1.4 && area <= 14) {
            kind = "BALCONY"; use = "Balcone"; mat = "cotto";
          }
        }
        regions.set(comp.mark, {
          mark: comp.mark, kind, use, mat, area,
          poly: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]
        });
      }
    }

    // FIXED sampleSideKind: steps outward skipping wall cells (m===1) so internal spine walls NEVER default to EXTERIOR!
    const sampleSideKind = (px, py, nx, ny, sign, halfTh) => {
      for (let step = 1; step <= 14; step++) {
        const probe = halfTh + step * 0.14;
        const sx = px + nx * sign * probe, sy = py + ny * sign * probe;
        const gx = wxToG(sx), gy = wyToG(sy);
        const m = grid[gy * gw + gx];
        if (m === 1) continue;
        if (m === 2) return "EXTERIOR";
        if (stairWorldBoxes.some(sb => sx >= sb.minX && sx <= sb.maxX && sy >= sb.minY && sy <= sb.maxY)) return "STAIR";
        if (m >= 3 && regions.has(m)) return regions.get(m).kind;
      }
      return "EXTERIOR";
    };

    // 8. CLASSIFY EVERY WALL STARTING FROM THE PERIMETER + SHIFT CENTERLINE -> INNER FACE (0.00 m overlay offset!)
    const wallCenterMap = new Map();
    for (const w of wallObjs) {
      wallCenterMap.set(w.id, { x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2 });
      const v = Utils.wallVec(w), mx = (w.x1 + w.x2) / 2, my = (w.y1 + w.y2) / 2;
      const halfTh = w._measThick * 0.5;
      const kPos = sampleSideKind(mx, my, v.nx, v.ny, 1, halfTh);
      const kNeg = sampleSideKind(mx, my, v.nx, v.ny, -1, halfTh);

      const touchesInt = (kPos === "INTERIOR" || kNeg === "INTERIOR");
      const touchesExt = (kPos === "EXTERIOR" || kNeg === "EXTERIOR");
      const touchesBal = (kPos === "BALCONY" || kNeg === "BALCONY");
      const touchesStair = (kPos === "STAIR" || kNeg === "STAIR");

      if (bg.isPdf && touchesBal && touchesExt && !touchesInt && w._measThick <= 0.24) {
        w.wallType = "parapet";
        w.ifcClass = "IfcRailing";
        w.railingType = "muratura";
        w.thickness = 0.12;
        w.height = 1.00;
        w.innerSide = kPos === "BALCONY" ? 1 : -1;
        w.stratigraphy = "Parapetto balcone (H=1,00 m)";
      } else if (touchesInt && (touchesExt || touchesBal || touchesStair)) {
        w.wallType = "external";
        w.ifcClass = "IfcWall";
        const realTh = +Utils.clamp(Math.round(w._measThick * 20) / 20, 0.25, 0.75).toFixed(2);
        w.thickness = realTh;
        w.height = stH;
        w.innerSide = kPos === "INTERIOR" ? 1 : -1;
        w.stratigraphy = touchesStair
          ? `Muro confine vano scala (${Math.round(realTh*100)} cm)`
          : `Muratura esterna perimetrale (${Math.round(realTh*100)} cm)`;
      } else if (kPos === "INTERIOR" && kNeg === "INTERIOR") {
        w.wallType = "partition";
        w.ifcClass = "IfcWall";
        const isSpine = w._measThick >= 0.25;
        const realTh = isSpine
          ? +Utils.clamp(Math.round(w._measThick * 20) / 20, 0.25, 0.65).toFixed(2)
          : +Utils.clamp(Math.round(w._measThick * 50) / 50, 0.08, 0.22).toFixed(2);
        w.thickness = realTh;
        w.height = stH;
        w.innerSide = 1;
        w.stratigraphy = isSpine
          ? `Muro portante interno (${Math.round(realTh*100)} cm)`
          : `Tramezzo interno (${Math.round(realTh*100)} cm)`;
      } else {
        w.wallType = w._measThick >= 0.24 ? "external" : "partition";
        w.thickness = w.wallType === "external"
          ? +Utils.clamp(Math.round(w._measThick * 20) / 20, 0.25, 0.75).toFixed(2)
          : +Utils.clamp(Math.round(w._measThick * 50) / 50, 0.10, 0.22).toFixed(2);
        w.height = stH;
        w.innerSide = (kPos === "INTERIOR" || kPos === "STAIR" || kPos === "BALCONY") ? 1 : -1;
      }
      delete w._measThick;
    }
    // Compute building centroid so exterior walls with open doorway gaps orient inward consistently
    let bSumX = 0, bSumY = 0;
    for (const w of wallObjs) { const wc = wallCenterMap.get(w.id) || w; bSumX += (wc.x1 + wc.x2) * 0.5; bSumY += (wc.y1 + wc.y2) * 0.5; }
    const bCx = bSumX / Math.max(1, wallObjs.length), bCy = bSumY / Math.max(1, wallObjs.length);

    // Remove thin isolated exterior boundary lines (like balcony edge lines) that do NOT touch any interior room
    for (let i = wallObjs.length - 1; i >= 0; i--) {
      const w = wallObjs[i], wc = wallCenterMap.get(w.id) || w, v = Utils.wallVec(wc);
      const mx = (wc.x1 + wc.x2) * 0.5, my = (wc.y1 + wc.y2) * 0.5;
      const kP = sampleSideKind(mx, my, v.nx, v.ny, 1, w.thickness * 0.5);
      const kN = sampleSideKind(mx, my, v.nx, v.ny, -1, w.thickness * 0.5);
      if (w.wallType === "parapet" && kP === "EXTERIOR" && kN === "EXTERIOR") {
        wallObjs.splice(i, 1);
      } else if (kP === "EXTERIOR" && kN === "EXTERIOR") {
        w.innerSide = ((bCx - mx) * v.nx + (bCy - my) * v.ny) >= 0 ? 1 : -1;
      }
    }
    // Enforce identical innerSide & shared centerline coordinate on collinear wall segments (e.g. 1.20 & 1.21, 1.18 & 1.19)
    for (let i = 0; i < wallObjs.length; i++) {
      const wi = wallObjs[i], wci = wallCenterMap.get(wi.id) || wi, vi = Utils.wallVec(wci);
      for (let j = i + 1; j < wallObjs.length; j++) {
        const wj = wallObjs[j], wcj = wallCenterMap.get(wj.id) || wj, vj = Utils.wallVec(wcj);
        if (Math.abs(vi.ux * vj.ux + vi.uy * vj.uy) < 0.99) continue;
        const dLine = Math.abs((wcj.x1 - wci.x1) * vi.nx + (wcj.y1 - wci.y1) * vi.ny);
        if (dLine <= 0.24) {
          const sameDir = (vi.ux * vj.ux + vi.uy * vj.uy) > 0;
          wj.innerSide = sameDir ? wi.innerSide : -wi.innerSide;
          const off1 = (wcj.x1 - wci.x1) * vi.nx + (wcj.y1 - wci.y1) * vi.ny;
          const off2 = (wcj.x2 - wci.x1) * vi.nx + (wcj.y2 - wci.y1) * vi.ny;
          wcj.x1 = +(wcj.x1 - vi.nx * off1).toFixed(3); wcj.y1 = +(wcj.y1 - vi.ny * off1).toFixed(3);
          wcj.x2 = +(wcj.x2 - vi.nx * off2).toFixed(3); wcj.y2 = +(wcj.y2 - vi.ny * off2).toFixed(3);
        }
      }
    }
    // Shift from PDF centerline to inner face so rendered wall (which extrudes -innerSide*thickness) sits DEAD-CENTER on the PDF!
    for (const w of wallObjs) {
      const wc = wallCenterMap.get(w.id) || w, v = Utils.wallVec(wc);
      const shift = w.thickness * 0.5 * w.innerSide;
      w.x1 = +(wc.x1 + v.nx * shift).toFixed(3);
      w.y1 = +(wc.y1 + v.ny * shift).toFixed(3);
      w.x2 = +(wc.x2 + v.nx * shift).toFixed(3);
      w.y2 = +(wc.y2 + v.ny * shift).toFixed(3);
    }
    Utils.deduplicateParallelWalls(wallObjs, validOps, [], 0.45, { isCenterline: false });
    Utils.trimWallIntersectionsFlush(wallObjs, 0.55);
    Utils.splitIntersectingWalls(wallObjs, validOps, [], 0.14);
    const neighborTexts = docfaWorldTexts.filter(dt => dt.docfa && dt.docfa.cat === "NEIGHBOR");
    if (neighborTexts.length) {
      for (const w of wallObjs) {
        if (w.wallType !== "external") continue;
        const v = Utils.wallVec(w);
        const outNx = -v.nx * w.innerSide, outNy = -v.ny * w.innerSide;
        const nearNeighbor = neighborTexts.some(nt => {
          const pr = Utils.projectPointOnSegment(nt.x, nt.y, w.x1, w.y1, w.x2, w.y2);
          if (pr.dist > 3.60) return false;
          const sideDot = (nt.x - pr.x) * outNx + (nt.y - pr.y) * outNy;
          return sideDot > 0.15;
        });
        if (nearNeighbor) {
          w.wallType = "boundary";
          w.thickness = 0.15;
          w.thicknessKnown = false;
          w.stratigraphy = "Muro di confine (altra proprietà — spessore ignoto)";
        }
      }
    }
    wallObjs.forEach((w, idx) => { w.wallCode = `1.${idx + 1}`; });

    // 8b. AUTOMATIC FACADE-ATTACHED BALCONY DETECTOR (Catches thin 1px / open / scan-broken balconies on exterior facades!)
    const facadeBalconyBoxes = [];
    let autoBalconiesCount = 0;
    if (bg.isPdf) (() => {
      const mergeRawStrokes = (lines) => {
        const sorted = lines.slice().sort((a, b) => a.s - b.s || a.p1 - b.p1);
        const out = [], gapPx = Math.max(4, Math.round(0.45 / mPerPx));
        for (const ln of sorted) {
          const hit = out.find(m => Math.abs(m.s - ln.s) <= 3.2 && ln.p1 <= m.p2 + gapPx && ln.p2 >= m.p1 - gapPx);
          if (hit) { hit.p1 = Math.min(hit.p1, ln.p1); hit.p2 = Math.max(hit.p2, ln.p2); hit.s = (hit.s + ln.s) * 0.5; }
          else out.push({ p1: ln.p1, p2: ln.p2, s: ln.s });
        }
        return out;
      };
      const hWorld = mergeRawStrokes(rawHLines).map(s => ({ a: Math.min(toWX(s.p1), toWX(s.p2)), b: Math.max(toWX(s.p1), toWX(s.p2)), c: toWY(s.s) }));
      const vWorld = mergeRawStrokes(rawVLines).map(s => ({ a: Math.min(toWY(s.p1), toWY(s.p2)), b: Math.max(toWY(s.p1), toWY(s.p2)), c: toWX(s.s) }));
      const existingBalcBoxes = [];
      for (const reg of regions.values()) {
        if (reg.kind !== "BALCONY") continue;
        const xs = reg.poly.map(p => p.x), ys = reg.poly.map(p => p.y);
        existingBalcBoxes.push({ x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) });
      }
      const origWallsSnapshot = wallObjs.slice();
      const hasReturnStroke = (isHorizFacade, coordPerp, span0, span1, depth) => {
        const lo = Math.min(span0, span1), hi = Math.max(span0, span1);
        const list = isHorizFacade ? vWorld : hWorld;
        for (const st of list) {
          if (Math.abs(st.c - coordPerp) <= 0.36) {
            const cov = Math.min(st.b, hi + 0.18) - Math.max(st.a, lo - 0.36);
            if (cov >= depth * 0.50) return true;
          }
        }
        // Also accept an existing perpendicular wing wall acting as side boundary of a recessed/corner balcony
        for (const ow of origWallsSnapshot) {
          const ov = Utils.wallVec(ow);
          const owIsPerp = isHorizFacade ? (Math.abs(ov.uy) > 0.85) : (Math.abs(ov.ux) > 0.85);
          if (!owIsPerp) continue;
          const oCoord = isHorizFacade ? (ow.x1 + ow.x2) * 0.5 : (ow.y1 + ow.y2) * 0.5;
          if (Math.abs(oCoord - coordPerp) <= 0.42) {
            const oLo = isHorizFacade ? Math.min(ow.y1, ow.y2) : Math.min(ow.x1, ow.x2);
            const oHi = isHorizFacade ? Math.max(ow.y1, ow.y2) : Math.max(ow.x1, ow.x2);
            if (Math.min(oHi, hi + 0.18) - Math.max(oLo, lo - 0.36) >= depth * 0.50) return true;
          }
        }
        return false;
      };
      const hasWallOnEdge = (x1, y1, x2, y2) => {
        const mx = (x1 + x2) * 0.5, my = (y1 + y2) * 0.5;
        return wallObjs.some(ow => Utils.projectPointOnSegment(mx, my, ow.x1, ow.y1, ow.x2, ow.y2).dist < 0.32);
      };

      for (const w of origWallsSnapshot) {
        if (w.wallType !== "external") continue;
        const wc = wallCenterMap.get(w.id) || w;
        const v = Utils.wallVec(wc);
        const isH = Math.abs(v.ux) > 0.90, isV = Math.abs(v.uy) > 0.90;
        if (!isH && !isV) continue;
        const mx = (wc.x1 + wc.x2) * 0.5, my = (wc.y1 + wc.y2) * 0.5;
        const kPos = sampleSideKind(mx, my, v.nx, v.ny, 1, w.thickness * 0.5);
        const kNeg = sampleSideKind(mx, my, v.nx, v.ny, -1, w.thickness * 0.5);
        const outSign = (kPos === "EXTERIOR" && kNeg === "INTERIOR") ? 1 : ((kNeg === "EXTERIOR" && kPos === "INTERIOR") ? -1 : 0);
        if (!outSign) continue;
        const outNx = v.nx * outSign, outNy = v.ny * outSign;
        const facCoord = (isH ? my : mx) + (isH ? outNy : outNx) * (w.thickness * 0.5);
        const facDir = isH ? Math.sign(outNy) : Math.sign(outNx);
        const wLo = isH ? Math.min(wc.x1, wc.x2) : Math.min(wc.y1, wc.y2);
        const wHi = isH ? Math.max(wc.x1, wc.x2) : Math.max(wc.y1, wc.y2);
        const parallelList = isH ? hWorld : vWorld;

        for (const cand of parallelList) {
          const depth = (cand.c - facCoord) * facDir;
          if (depth < 0.55 || depth > 2.60) continue;
          const span = cand.b - cand.a;
          if (span < 1.10 || span > 12.0) continue;
          const ov = Math.min(cand.b, wHi) - Math.max(cand.a, wLo);
          if (ov < 0.90) continue;
          // Center of candidate balcony MUST sit in EXTERIOR (grid===2) and NOT overlap any existing room/balcony/stairwell!
          const bx0 = isH ? cand.a : Math.min(facCoord, cand.c);
          const bx1 = isH ? cand.b : Math.max(facCoord, cand.c);
          const by0 = isH ? Math.min(facCoord, cand.c) : cand.a;
          const by1 = isH ? Math.max(facCoord, cand.c) : cand.b;
          const bcx = (bx0 + bx1) * 0.5, bcy = (by0 + by1) * 0.5;
          if (grid[wyToG(bcy) * gw + wxToG(bcx)] !== 2) continue;
          if (stairWorldBoxes.some(sb => bcx >= sb.minX && bcx <= sb.maxX && bcy >= sb.minY && bcy <= sb.maxY)) continue;
          if (existingBalcBoxes.some(eb => bcx >= eb.x0 - 0.25 && bcx <= eb.x1 + 0.25 && bcy >= eb.y0 - 0.25 && bcy <= eb.y1 + 0.25)) continue;
          if (facadeBalconyBoxes.some(fb => bcx >= fb.x0 - 0.25 && bcx <= fb.x1 + 0.25 && bcy >= fb.y0 - 0.25 && bcy <= fb.y1 + 0.25)) continue;
          // Require side return strokes (or wing wall) on BOTH ends so floating dimension lines are 100% rejected!
          if (!hasReturnStroke(isH, cand.a, facCoord, cand.c, depth) || !hasReturnStroke(isH, cand.b, facCoord, cand.c, depth)) continue;

          const box = { x0: +bx0.toFixed(2), x1: +bx1.toFixed(2), y0: +by0.toFixed(2), y1: +by1.toFixed(2), area: +((bx1 - bx0) * (by1 - by0)).toFixed(2) };
          facadeBalconyBoxes.push(box);
          autoBalconiesCount++;

          // Add missing perimeter parapets (H=1.00 m, IfcRailing) around the detected balcony!
          const addParapet = (px1, py1, px2, py2) => {
            if (Math.hypot(px2 - px1, py2 - py1) < 0.35 || hasWallOnEdge(px1, py1, px2, py2)) return;
            const pv = Utils.wallVec({ x1: px1, y1: py1, x2: px2, y2: py2 });
            const pmx = (px1 + px2) * 0.5, pmy = (py1 + py2) * 0.5;
            const inSide = ((bcx - pmx) * pv.nx + (bcy - pmy) * pv.ny) >= 0 ? 1 : -1;
            wallObjs.push({
              id: Utils.uid("w"), wallCode: `1.${wallObjs.length + 1}`, globalId: Utils.ifcGuid(),
              ifcClass: "IfcRailing", x1: +px1.toFixed(3), y1: +py1.toFixed(3), x2: +px2.toFixed(3), y2: +py2.toFixed(3),
              thickness: 0.12, height: 1.00, wallType: "parapet", railingType: "muratura",
              thicknessKnown: true, stratigraphy: "Parapetto balcone rilevato (H=1,00 m)", innerSide: inSide
            });
          };
          if (isH) {
            addParapet(cand.a, facCoord, cand.a, cand.c);
            addParapet(cand.a, cand.c, cand.b, cand.c);
            addParapet(cand.b, cand.c, cand.b, facCoord);
          } else {
            addParapet(facCoord, cand.a, cand.c, cand.a);
            addParapet(cand.c, cand.a, cand.c, cand.b);
            addParapet(cand.c, cand.b, facCoord, cand.b);
          }
          // Register balcony region for Tab. 1 & Planimetria external m²
          const bMark = rMark++;
          regions.set(bMark, {
            mark: bMark, kind: "BALCONY", use: "Balcone", mat: "cotto", area: box.area,
            poly: [{ x: box.x0, y: box.y0 }, { x: box.x1, y: box.y0 }, { x: box.x1, y: box.y1 }, { x: box.x0, y: box.y1 }]
          });
          break;
        }
      }
    })();

    // 9. HIERARCHICAL ARCHITECTURAL CLASSIFICATION OF OPENINGS (Probing from ORIGINAL centerline!)
    const openObjs = [];
    for (const ro of validOps) {
      const w = wallObjs.find(x => x.id === ro.hostWallId);
      if (!w || w.wallType === "parapet") continue;
      const wc = wallCenterMap.get(w.id) || w;
      const v = Utils.wallVec(wc), midA = ro.distanceFromStart + ro.width / 2;
      const ox = wc.x1 + v.ux * midA, oy = wc.y1 + v.uy * midA;
      let sA = sampleSideKind(ox, oy, v.nx, v.ny, 1, w.thickness * 0.5);
      let sB = sampleSideKind(ox, oy, v.nx, v.ny, -1, w.thickness * 0.5);
      // Upgrade EXTERIOR probe to BALCONY if it opens directly onto a newly detected facade balcony!
      const inFacadeBalc = (sign) => {
        const d = w.thickness * 0.5 + 0.45;
        const px = ox + v.nx * sign * d, py = oy + v.ny * sign * d;
        return facadeBalconyBoxes.some(fb => px >= fb.x0 - 0.15 && px <= fb.x1 + 0.15 && py >= fb.y0 - 0.15 && py <= fb.y1 + 0.15);
      };
      if (sA === "EXTERIOR" && inFacadeBalc(1)) sA = "BALCONY";
      if (sB === "EXTERIOR" && inFacadeBalc(-1)) sB = "BALCONY";
      if (sA === "STAIR" && sB === "STAIR") continue; // Never place fake door inside stairwell!

      // REGOLA ARCHITETTONICA PERMANENTE:
      // 1) All'interno di casa (INTERIOR <-> INTERIOR): SEMPRE Porte (door) — MAI Porte-Finestre (PF) o Finestre!
      // 2) Porte-Finestre (PF / french_door): ESCLUSIVAMENTE tra vano interno (INTERIOR) e balcone/terrazzo/esterno!
      // 3) Finestre (F / window): su muri perimetrali esterni (INTERIOR <-> EXTERIOR).
      // 4) Porta d'Ingresso (P0): su confine tra vano scala comune (STAIR) e vano interno (INTERIOR).
      let k = "door", isEntrance = false;
      if ((sA === "STAIR" && sB === "INTERIOR") || (sB === "STAIR" && sA === "INTERIOR")) {
        k = "door"; isEntrance = true;
      } else if ((sA === "INTERIOR" && sB === "BALCONY") || (sB === "INTERIOR" && sA === "BALCONY")) {
        k = "french_door";
      } else if (sA === "INTERIOR" && sB === "INTERIOR") {
        k = "door"; // Regola fissa: all'interno dell'abitazione SEMPRE porte!
      } else if ((sA === "EXTERIOR" && sB === "INTERIOR") || (sB === "EXTERIOR" && sA === "INTERIOR")) {
        k = (ro.width >= 1.65 && ro.density < 0.12) ? "french_door" : "window";
      } else if (sA === "STAIR" || sB === "STAIR") {
        k = "window"; // Finestra vano scala verso esterno
      } else {
        k = "door";
      }
      const pref = isEntrance ? "P0" : (k === "door" ? "P" : (k === "french_door" ? "PF" : (k === "aperture" ? "A" : "F")));
      const cnt = openObjs.filter(o => o.kind === k).length + 1;
      openObjs.push({
        id: Utils.uid("op"), globalId: Utils.ifcGuid(),
        ifcClass: k === "door" ? "IfcDoor" : "IfcWindow",
        kind: k, code: isEntrance ? "P0" : `${pref}${cnt}`, isEntrance,
        hostWallId: w.id,
        distanceFromStart: Utils.clamp(ro.distanceFromStart, 0.05, Math.max(0.05, v.len - ro.width - 0.05)),
        width: ro.width,
        height: k === "window" ? 1.40 : (k === "french_door" || k === "aperture" ? 2.20 : 2.10),
        zElevation: k === "window" ? 1.00 : 0.0,
        side: 1, doorType: "battente", swingDir: "SX", swingSense: "spingere",
        leaves: ro.width >= 1.15 ? 2 : 1, archStyle: "rect"
      });
    }

    // 10. BUILD CLEAN ROOM POLYGONS (INTERIOR + BALCONIES ONLY — excluding Stairwells & Neighboring U.I.!)
    const roomsOut = [];
    for (const reg of regions.values()) {
      if (reg.kind === "EXTERIOR" || reg.kind === "STAIR") continue;
      const rn = roomsOut.length + 1;
      roomsOut.push({
        id: Utils.uid("rm"), globalId: Utils.ifcGuid(), ifcClass: "IfcSpace",
        code: `VANO ${String(rn).padStart(2, "0")}`,
        use: reg.use,
        isExternal: reg.kind === "BALCONY",
        floorMat: reg.mat,
        height: stH,
        poly: reg.poly
      });
    }

    const wallsOnly = !!opts.wallsOnly;
    const finalOpenings = wallsOnly ? [] : openObjs;
    const finalRooms = roomsOut;

    const st = ProjectStore.state;
    if(bg.isPdf && opts.wallsOnly && wallObjs.length){
      const review=await checkCadastralScale(wallObjs);
      if(!review)return null;
      const {k,round,wall,n,snap}=review;
      const ax=wall.x1,ay=wall.y1;
      const X=v=>ax*k+round(v-ax),Y=v=>ay*k+round(v-ay);
      for(const w of wallObjs){
        w.x1=X(w.x1);w.x2=X(w.x2);w.y1=Y(w.y1);w.y2=Y(w.y2);
        delete w._measThick;
        if(w.wallType==="parapet"){w.thickness=.12}
        else {
          w.thickness*=k;
          if(w.wallType!=="boundary")w.wallType=w.thickness>=.24?"external":"partition";
          w.stratigraphy="Muratura "+Math.round(w.thickness*100)+" cm";
        }
        w.cadastralScale={factor:k,measured:n,reference:wall.wallCode,grid:snap?.05:0};
      }
      const seen=new Set();
      for(const r of finalRooms)for(const pt of r.poly)if(!seen.has(pt)){seen.add(pt);pt.x=X(pt.x);pt.y=Y(pt.y);}
      for(const t of stairObjs)for(const key of ["x","y","L","P","rampW","midLandingL","endLandingL"])if(Number.isFinite(t[key]))t[key]*=k;
      for(const box of stairWorldBoxes)for(const key in box)box[key]*=k;
      bg.mPerPx*=k;wWorld*=k;hWorld*=k;bg.userCalibrated=true;
    }
    ProjectStore.snapshot();
    if (opts.replaceAll !== false) {
      st.isDemo = false;
      st.name = `Rilievo da ${bg.fileName || "Catasto"}`;
      st.roomHeight = stH;
      st.walls = wallObjs;
      st.openings = finalOpenings;
      st.rooms = finalRooms;
      st.stairs = stairObjs;
      st.columns = []; st.electrical = []; st.furniture = [];
    } else {
      st.isDemo = false;
      st.walls.push(...wallObjs);
      st.openings.push(...finalOpenings);
      st.rooms.push(...finalRooms);
      st.stairs.push(...stairObjs);
    }
    if (st.layers) {
      st.layers.QUOTE_UNI = false;
      st.layers.QUOTE_OGGETTI = false;
      st.layers.ABACHI_2D = false;
    }
    const bAb = document.getElementById("btnAbaco2D");
    if (bAb) bAb.classList.remove("active");

    const bgOffX = (sx0 + minPX / scaleDown) * bg.mPerPx;
    const bgOffY = (sy0 + maxPY / scaleDown) * bg.mPerPx;
    bg.x = +(wWorld / 2 - bgOffX).toFixed(3);
    bg.y = +(bgOffY - hWorld / 2).toFixed(3);
    bg.opacity = 0.42;
    bg._lastStairBoxes = stairWorldBoxes;
    ProjectStore.dxfUnderlay = null;
    let symRes = { total: 0, counts: {} };
    if (opts.detectSymbols === true) {
      try { symRes = detectSymbolsOnBgPlan(bg, { noSnapshot: true, silentEmit: true }); } catch (_) {}
    }
    if (typeof WebGL3D !== "undefined") {
      if (WebGL3D.setWallLabels) WebGL3D.setWallLabels(true);
      if (WebGL3D.setOpeningLabels) WebGL3D.setOpeningLabels(false);
      if (WebGL3D.setRoomLabels) WebGL3D.setRoomLabels(true);
    }
    ProjectStore.bindRoomVerticesToWalls(true);
    ProjectStore.emit("cadastral_vectorize");
    if (typeof WebGL3D !== "undefined" && WebGL3D.setFloor2DSheet) WebGL3D.setFloor2DSheet(true);
    Plan2D.syncBgUi();
    Plan2D.fitView();
    if (typeof WebGL3D !== "undefined" && WebGL3D.resetCamera) WebGL3D.resetCamera();
    return { walls: wallObjs.length, openings: finalOpenings.length, rooms: finalRooms.length, stairs: stairObjs.length, symbols: symRes.total, symbolCounts: symRes.counts, balconies: autoBalconiesCount, heightM: stH, docfaMatched: docfaWorldTexts.length, autoDeskewDeg, autoRescaledMsg };
  }

  // STEP 2: Detect openings (doors, windows, French doors) along EXISTING walls
  //         - White-balanced 6x5 p92 illumination normalization + colored fire-symbol exclusion
  //         - 9-point cross-wall 30th-percentile probe (catches splayed windows & doors even under 1-px glazing lines!)
  //         - Works even on unclosed building envelopes (never drops all openings when extPos && extNeg!)
  function detectOpeningsOnExistingWalls(bg, opts = {}) {
    if (!bg || !bg.img) throw new Error("Carica prima una planimetria!");
    const st = ProjectStore.state;
    if (!st.walls || !st.walls.length) throw new Error("Crea o disegna prima i muri!");
    const iw = bg.img.naturalWidth || bg.img.width, ih = bg.img.naturalHeight || bg.img.height;
    const wWorld = iw * bg.mPerPx, hWorld = ih * bg.mPerPx;
    const scaleDown = Math.min(1, 1100 / Math.max(iw, ih));
    const W = Math.max(40, Math.round(iw * scaleDown)), H = Math.max(40, Math.round(ih * scaleDown));
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H);
    ctx.drawImage(bg.img, 0, 0, W, H);
    const imgData = ctx.getImageData(0, 0, W, H).data;

    const lum = new Uint8Array(W * H), lHist = new Uint32Array(256);
    for (let i = 0; i < W * H; i++) {
      const di = i * 4;
      const lv = Math.round(imgData[di] * 0.299 + imgData[di + 1] * 0.587 + imgData[di + 2] * 0.114);
      lum[i] = lv; lHist[lv]++;
    }
    let accL = 0, p75 = 180;
    const p75Target = Math.floor(W * H * 0.75);
    for (let v = 0; v < 256; v++) { accL += lHist[v]; if (accL >= p75Target) { p75 = v; break; } }
    const rH = new Uint32Array(256), gH = new Uint32Array(256), bH = new Uint32Array(256);
    let bCnt = 0;
    for (let i = 0; i < W * H; i += 2) {
      if (lum[i] >= p75) { const di = i * 4; rH[imgData[di]]++; gH[imgData[di + 1]]++; bH[imgData[di + 2]]++; bCnt++; }
    }
    const medOf = (h) => {
      const half = Math.max(1, Math.floor(bCnt * 0.5)); let a = 0;
      for (let v = 0; v < 256; v++) { a += h[v]; if (a >= half) return Math.max(55, v); }
      return 220;
    };
    const sR = 255 / medOf(rH), sG = 255 / medOf(gH), sB = 255 / medOf(bH);
    const gray = new Uint8Array(W * H), isCol = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) {
      const di = i * 4;
      const rW = Math.min(255, Math.round(imgData[di] * sR));
      const gW = Math.min(255, Math.round(imgData[di + 1] * sG));
      const bW = Math.min(255, Math.round(imgData[di + 2] * sB));
      gray[i] = Math.round(rW * 0.299 + gW * 0.587 + bW * 0.114);
      const mx = rW > gW ? (rW > bW ? rW : bW) : (gW > bW ? gW : bW);
      const mn = rW < gW ? (rW < bW ? rW : bW) : (gW < bW ? gW : bW);
      const sat = mx > 0 ? (mx - mn) / mx : 0;
      if ((rW > gW + 30 && rW > bW + 34 && sat >= 0.24) || (gW > rW + 18 && gW > bW + 16 && sat >= 0.18) || (bW > rW + 28 && bW > gW + 20 && sat >= 0.24)) isCol[i] = 1;
    }

    const gxN = 6, gyN = 5, tileW = W / gxN, tileH = H / gyN;
    const bgGrid = new Float32Array(gxN * gyN), tileHist = new Uint32Array(256);
    for (let tj = 0; tj < gyN; tj++) {
      const y0 = Math.floor(tj * tileH), y1 = Math.min(H, Math.ceil((tj + 1) * tileH));
      for (let ti = 0; ti < gxN; ti++) {
        const x0 = Math.floor(ti * tileW), x1 = Math.min(W, Math.ceil((ti + 1) * tileW));
        tileHist.fill(0); let cnt = 0;
        for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { tileHist[gray[y * W + x]]++; cnt++; }
        const target = Math.max(1, Math.floor(cnt * 0.92));
        let acc = 0, p92 = 220;
        for (let v = 0; v < 256; v++) { acc += tileHist[v]; if (acc >= target) { p92 = v; break; } }
        bgGrid[tj * gxN + ti] = Math.max(55, p92);
      }
    }
    const normGray = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) {
      const fy = (y + 0.5) / tileH - 0.5, j0 = Utils.clamp(Math.floor(fy), 0, gyN - 1), j1 = Math.min(gyN - 1, j0 + 1), wy = Utils.clamp(fy - j0, 0, 1);
      for (let x = 0; x < W; x++) {
        const fx = (x + 0.5) / tileW - 0.5, i0 = Utils.clamp(Math.floor(fx), 0, gxN - 1), i1 = Math.min(gxN - 1, i0 + 1), wx = Utils.clamp(fx - i0, 0, 1);
        const bgVal = bgGrid[j0 * gxN + i0] * (1 - wy) * (1 - wx) + bgGrid[j0 * gxN + i1] * (1 - wy) * wx + bgGrid[j1 * gxN + i0] * wy * (1 - wx) + bgGrid[j1 * gxN + i1] * wy * wx;
        normGray[y * W + x] = isCol[y * W + x] ? 255 : Math.min(255, Math.max(0, Math.round((gray[y * W + x] / bgVal) * 255)));
      }
    }
    const bgLeft = bg.x - wWorld / 2, bgTop = bg.y + hWorld / 2;
    const radRot = -(bg.rotDeg || 0) * Math.PI / 180;
    const cosR = Math.cos(radRot), sinR = Math.sin(radRot);
    const worldToBgPx = (wx, wy) => {
      const dx = wx - bg.x, dy = wy - bg.y;
      const ux = dx * cosR - dy * sinR + bg.x;
      const uy = dx * sinR + dy * cosR + bg.y;
      return {
        px: Math.round(((ux - bgLeft) / bg.mPerPx) * scaleDown),
        py: Math.round(((bgTop - uy) / bg.mPerPx) * scaleDown)
      };
    };

    const xsW = st.walls.flatMap(w => [w.x1, w.x2]), ysW = st.walls.flatMap(w => [w.y1, w.y2]);
    const bMinX = Math.min(...xsW), bMaxX = Math.max(...xsW), bMinY = Math.min(...ysW), bMaxY = Math.max(...ysW);
    const gMinX = bMinX - 1.0, gMaxX = bMaxX + 1.0, gMinY = bMinY - 1.0, gMaxY = bMaxY + 1.0;
    const gCell = 0.15;
    const occW = Math.min(300, Math.max(16, Math.ceil((gMaxX - gMinX) / gCell)));
    const occH = Math.min(300, Math.max(16, Math.ceil((gMaxY - gMinY) / gCell)));
    const occ = new Uint8Array(occW * occH);
    const toOx = x => Utils.clamp(Math.floor((x - gMinX) / gCell), 0, occW - 1);
    const toOy = y => Utils.clamp(Math.floor((y - gMinY) / gCell), 0, occH - 1);
    for (const w of st.walls) {
      const v = Utils.wallVec(w), cs = Utils.getWallOffsets(w).dMid;
      const stp = Math.max(2, Math.ceil(v.len / (gCell * 0.45)));
      const rg = Math.max(1, Math.round((w.thickness * 0.55) / gCell));
      for (let s = 0; s <= stp; s++) {
        const t = s / stp;
        const gx = toOx(w.x1 + (w.x2 - w.x1) * t + v.nx * cs), gy = toOy(w.y1 + (w.y2 - w.y1) * t + v.ny * cs);
        for (let oy = -rg; oy <= rg; oy++) for (let ox = -rg; ox <= rg; ox++) {
          const nx = gx + ox, ny = gy + oy;
          if (nx >= 0 && nx < occW && ny >= 0 && ny < occH) occ[ny * occW + nx] = 1;
        }
      }
    }
    const qExt = [];
    for (let x = 0; x < occW; x++) { if (occ[x] === 0) { occ[x] = 2; qExt.push(x, 0); } if (occ[(occH - 1) * occW + x] === 0) { occ[(occH - 1) * occW + x] = 2; qExt.push(x, occH - 1); } }
    for (let y = 0; y < occH; y++) { if (occ[y * occW] === 0) { occ[y * occW] = 2; qExt.push(0, y); } if (occ[y * occW + occW - 1] === 0) { occ[y * occW + occW - 1] = 2; qExt.push(occW - 1, y); } }
    for (let qi = 0; qi < qExt.length; qi += 2) {
      const x = qExt[qi], y = qExt[qi + 1];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && nx < occW && ny >= 0 && ny < occH && occ[ny * occW + nx] === 0) { occ[ny * occW + nx] = 2; qExt.push(nx, ny); }
      }
    }
    const isPointExterior = (wx, wy) => occ[toOy(wy) * occW + toOx(wx)] === 2;

    const r5 = v => +Number(v).toFixed(3);
    const pxM = bg.mPerPx / scaleDown;
    const minOpM = (bg.isPdf || bg.userCalibrated) ? 0.58 : 0.48;
    const stairBoxes = (bg && Array.isArray(bg._lastStairBoxes)) ? bg._lastStairBoxes : [];
    const inStairOrElev = (wx, wy) =>
      (st.stairs || []).some(sr => Math.abs(wx - sr.x) <= sr.L * 0.58 && Math.abs(wy - sr.y) <= sr.P * 0.58) ||
      stairBoxes.some(sb => wx >= sb.minX && wx <= sb.maxX && wy >= sb.minY && wy <= sb.maxY);

    const newOpenings = [];
    for (const w of st.walls) {
      if (w.wallType === "parapet") continue;
      const v = Utils.wallVec(w);
      if (v.len < 0.85) continue;
      const stepM = Math.max(0.02, Math.min(0.04, pxM * 1.5));
      const nSteps = Math.floor(v.len / stepM);
      if (nSteps < 16) continue;
      const solidProf = new Float32Array(nSteps + 1);
      const borderProf = new Float32Array(nSteps + 1);
      const centerShift = Utils.getWallOffsets(w).dMid;
      const halfSpan = Math.max(0.08, w.thickness * 0.54);
      const probes = [];
      for (let k = 0; k < 9; k++) probes.push(-halfSpan + (2 * halfSpan * k) / 8);

      for (let i = 0; i <= nSteps; i++) {
        const d = i * stepM;
        const bx = w.x1 + v.ux * d + v.nx * centerShift;
        const by = w.y1 + v.uy * d + v.ny * centerShift;
        const vals = [];
        let edgeMinA = 255, edgeMinB = 255;
        for (let k = 0; k < probes.length; k++) {
          const pt = worldToBgPx(bx + v.nx * probes[k], by + v.ny * probes[k]);
          const gv = (pt.px >= 0 && pt.px < W && pt.py >= 0 && pt.py < H) ? normGray[pt.py * W + pt.px] : 255;
          vals.push(gv);
          if (k <= 2) edgeMinA = Math.min(edgeMinA, gv);
          if (k >= 6) edgeMinB = Math.min(edgeMinB, gv);
        }
        vals.sort((a, b) => a - b);
        solidProf[i] = vals.length >= 3 ? vals[2] : 255;
        borderProf[i] = Math.max(edgeMinA, edgeMinB);
      }

      const sortedSolid = Array.from(solidProf).sort((a, b) => a - b);
      const isHollowWall = sortedSolid[Math.floor(sortedSolid.length * 0.45)] > 175;
      const prof = isHollowWall ? borderProf : solidProf;
      const sortedG = Array.from(prof).sort((a, b) => a - b);
      const masonryInk = sortedG[Math.floor(sortedG.length * 0.25)];
      const paperBg = sortedG[Math.floor(sortedG.length * 0.92)];
      if (paperBg - masonryInk < 35) continue;
      const openThresh = masonryInk + (paperBg - masonryInk) * (isHollowWall ? 0.56 : 0.50);

      const wMidX = (w.x1 + w.x2) * 0.5 + v.nx * centerShift;
      const wMidY = (w.y1 + w.y2) * 0.5 + v.ny * centerShift;
      const onOuterBbox = (Math.abs(v.uy) < 0.25 && (Math.abs(wMidY - bMinY) < 0.85 || Math.abs(wMidY - bMaxY) < 0.85)) ||
                          (Math.abs(v.ux) < 0.25 && (Math.abs(wMidX - bMinX) < 0.85 || Math.abs(wMidX - bMaxX) < 0.85));

      let runStart = null;
      for (let i = 1; i < nSteps; i++) {
        const isOpen = prof[i] > openThresh;
        if (isOpen && runStart === null) runStart = i;
        else if ((!isOpen || i === nSteps - 1) && runStart !== null) {
          const iEnd = isOpen ? i : (i - 1);
          const d0 = runStart * stepM, d1 = iEnd * stepM, rawW = d1 - d0;
          if (rawW >= minOpM && rawW <= 3.10 && d0 >= 0.14 && (v.len - d1) >= 0.14) {
            const wOp = r5(Utils.clamp(rawW, minOpM, 3.10));
            const distStart = Utils.clamp(r5(d0), 0.08, Math.max(0.08, v.len - wOp - 0.08));
            const midA = (d0 + d1) * 0.5;
            const cx = w.x1 + v.ux * midA + v.nx * centerShift;
            const cy = w.y1 + v.uy * midA + v.ny * centerShift;
            if (inStairOrElev(cx, cy)) { runStart = null; continue; }
            const exists = (st.openings || []).some(o => o.hostWallId === w.id && Math.abs(o.distanceFromStart - distStart) < Math.max(0.30, wOp * 0.65));
            const candObj = { hostWallId: w.id, distanceFromStart: distStart, width: wOp };
            const tClash = Utils.hasOpeningTWallClash(candObj, w, st.walls);
            if (!exists && !tClash) {
              const probeD = w.thickness * 0.5 + 0.45;
              const extPos = isPointExterior(cx + v.nx * probeD, cy + v.ny * probeD);
              const extNeg = isPointExterior(cx - v.nx * probeD, cy - v.ny * probeD);
              const facesOutside = (extPos !== extNeg) ? true : ((extPos && extNeg) ? (onOuterBbox && w.wallType === "external") : false);
              const facesBalcony = (() => {
                for (const sgn of [1, -1]) {
                  const pxB = cx + v.nx * sgn * (w.thickness * 0.5 + 0.55), pyB = cy + v.ny * sgn * (w.thickness * 0.5 + 0.55);
                  if ((st.rooms || []).some(rm => Utils.isRoomExternal(rm) && rm.poly && Utils.pointInPoly(pxB, pyB, rm.poly))) return true;
                  if (st.walls.some(pw => pw.wallType === "parapet" && Utils.projectPointOnSegment(pxB, pyB, pw.x1, pw.y1, pw.x2, pw.y2).dist < 1.35)) return true;
                  if (bg && Array.isArray(bg.pdfTexts) && bg.pdfTexts.some(t => {
                    if (!t.docfa || t.docfa.cat !== "BALCONY") return false;
                    const wxT = bgLeft + t.nx * wWorld, wyT = bgTop - t.ny * hWorld;
                    return Math.hypot(wxT - pxB, wyT - pyB) < 1.55;
                  })) return true;
                }
                return false;
              })();
              const k = facesBalcony ? "french_door" : (facesOutside ? "window" : "door");
              const pref = k === "french_door" ? "PF" : (k === "door" ? "P" : "F");
              const cnt = st.openings.filter(o => o.kind === k).length + newOpenings.filter(o => o.kind === k).length + 1;
              newOpenings.push({
                id: Utils.uid("op"), globalId: Utils.ifcGuid(),
                ifcClass: k === "door" ? "IfcDoor" : "IfcWindow",
                kind: k, code: `${pref}${cnt}`, isEntrance: false,
                hostWallId: w.id, distanceFromStart: distStart, width: wOp,
                height: k === "window" ? 1.40 : (k === "french_door" ? 2.20 : 2.10),
                zElevation: k === "window" ? 1.00 : 0.0,
                side: 1, doorType: "battente", swingDir: "SX", swingSense: "spingere",
                leaves: wOp >= 1.15 ? 2 : 1, archStyle: "rect"
              });
            }
          }
          runStart = null;
        }
      }
    }

    // 90% CADASTRAL RULE: Pick at most ONE entrance arrow strictly on the EXTERIOR / STAIRWELL LANDING side -> SINGLE Portone P0!
    if (bg.isPdf && !st.openings.some(o => o.isEntrance)) {
      const darkArr = new Uint8Array(W * H);
      for (let i = 0; i < W * H; i++) if (normGray[i] < 165) darkArr[i] = 1;
      const visA = new Uint8Array(W * H), qA = new Int32Array(2048);
      const minAPx = Math.max(10, Math.round(0.28 / pxM)), maxAPx = Math.min(68, Math.round(1.10 / pxM));
      const invRot = (bg.rotDeg || 0) * Math.PI / 180, cIR = Math.cos(invRot), sIR = Math.sin(invRot);
      const bgPxToWorld = (px, py) => {
        const ux = bgLeft + (px / scaleDown) * bg.mPerPx, uy = bgTop - (py / scaleDown) * bg.mPerPx;
        const dx = ux - bg.x, dy = uy - bg.y;
        return { x: bg.x + dx * cIR - dy * sIR, y: bg.y + dx * sIR + dy * cIR };
      };
      let bestCand = null;
      for (let y = 2; y < H - 2; y++) {
        for (let x = 2; x < W - 2; x++) {
          const i0 = y * W + x;
          if (!darkArr[i0] || visA[i0]) continue;
          let head = 0, tail = 0, minX = x, maxX = x, minY = y, maxY = y;
          visA[i0] = 1; qA[tail++] = i0;
          while (head < tail && tail < qA.length - 10) {
            const cur = qA[head++], cy = (cur / W) | 0, cx = cur - cy * W;
            if (cx < minX) minX = cx; if (cx > maxX) maxX = cx;
            if (cy < minY) minY = cy; if (cy > maxY) maxY = cy;
            for (let dy = -1; dy <= 1; dy++) {
              const ny = cy + dy; if (ny < 0 || ny >= H) continue;
              for (let dx = -1; dx <= 1; dx++) {
                if (!dx && !dy) continue;
                const nx = cx + dx; if (nx < 0 || nx >= W) continue;
                const ni = ny * W + nx;
                if (darkArr[ni] && !visA[ni]) { visA[ni] = 1; qA[tail++] = ni; }
              }
            }
          }
          const bw = maxX - minX + 1, bh = maxY - minY + 1;
          if (bw < minAPx || bh < minAPx || bw > maxAPx || bh > maxAPx || tail > 380) continue;
          const fill = tail / (bw * bh);
          if (fill < 0.08 || fill > 0.28) continue;
          const asp = Math.max(bw, bh) / Math.max(1, Math.min(bw, bh));
          if (asp > 1.85) continue;
          let topCnt = 0, botCnt = 0, leftCnt = 0, rightCnt = 0;
          const mX = (minX + maxX) * 0.5, mY = (minY + maxY) * 0.5;
          for (let k = 0; k < tail; k++) {
            const py = (qA[k] / W) | 0, px = qA[k] - py * W;
            if (px <= minX + bw * 0.25) leftCnt++;
            if (px >= maxX - bw * 0.25) rightCnt++;
            if (py <= minY + bh * 0.25) topCnt++;
            if (py >= maxY - bh * 0.25) botCnt++;
          }
          const asymX = Math.abs(leftCnt - rightCnt) / Math.max(1, leftCnt + rightCnt);
          const asymY = Math.abs(topCnt - botCnt) / Math.max(1, topCnt + botCnt);
          const asym = Math.max(asymX, asymY);
          if (asym < 0.34) continue;
          const wp = bgPxToWorld(mX, mY);
          if (!isPointExterior(wp.x, wp.y)) continue;
          const nearBalc = st.walls.some(pw => pw.wallType === "parapet" && Utils.projectPointOnSegment(wp.x, wp.y, pw.x1, pw.y1, pw.x2, pw.y2).dist < 1.80);
          if (nearBalc) continue;
          let bestW = null, bestPr = null;
          for (const w of st.walls) {
            if (w.wallType === "parapet") continue;
            const v = Utils.wallVec(w), cs = Utils.getWallOffsets(w).dMid;
            const pr = Utils.projectPointOnSegment(wp.x, wp.y, w.x1 + v.nx * cs, w.y1 + v.ny * cs, w.x2 + v.nx * cs, w.y2 + v.ny * cs);
            if (pr.dist <= 1.05 && pr.t > 0.08 && pr.t < 0.92 && (!bestPr || pr.dist < bestPr.dist)) { bestW = w; bestPr = pr; }
          }
          if (!bestW) continue;
          const nearStair = (st.stairs || []).some(sr => Math.hypot(wp.x - sr.x, wp.y - sr.y) < 4.5) ||
                            stairBoxes.some(sb => wp.x >= sb.minX - 3.0 && wp.x <= sb.maxX + 3.0 && wp.y >= sb.minY - 3.5 && wp.y <= sb.maxY + 3.5);
          if ((st.stairs && st.stairs.length > 0) && !nearStair) continue;
          const score = asym * 2.0 + (nearStair ? 3.0 : 0) - bestPr.dist;
          if (!bestCand || score > bestCand.score) bestCand = { score, w: bestW, pr: bestPr };
        }
      }
      if (bestCand) {
        const { w: bestW, pr: bestPr } = bestCand;
        const bv = Utils.wallVec(bestW);
        const dEnt = Utils.clamp(r5(bestPr.t * bv.len - 0.45), 0.08, Math.max(0.08, bv.len - 0.98));
        const allOps = [...(st.openings || []), ...newOpenings];
        const nearOp = allOps.find(o => o.hostWallId === bestW.id && Math.abs((o.distanceFromStart + o.width * 0.5) - bestPr.t * bv.len) < 0.85);
        if (nearOp) {
          nearOp.kind = "door"; nearOp.ifcClass = "IfcDoor"; nearOp.isEntrance = true; nearOp.code = "P0"; nearOp.zElevation = 0.0; nearOp.height = 2.10;
        } else {
          newOpenings.push({
            id: Utils.uid("op"), globalId: Utils.ifcGuid(), ifcClass: "IfcDoor",
            kind: "door", code: "P0", isEntrance: true, hostWallId: bestW.id,
            distanceFromStart: dEnt, width: 0.90, height: 2.10, zElevation: 0.0,
            side: 1, doorType: "battente", swingDir: "SX", swingSense: "spingere", leaves: 1, archStyle: "rect"
          });
        }
      }
    }

    if (newOpenings.length) {
      ProjectStore.snapshot();
      st.openings.push(...newOpenings);
      if (st.layers) {
        st.layers.QUOTE_UNI = false;
        st.layers.QUOTE_OGGETTI = false;
        st.layers.ABACHI_2D = false;
      }
      if (typeof WebGL3D !== "undefined") {
        if (WebGL3D.setWallLabels) WebGL3D.setWallLabels(true);
        if (WebGL3D.setOpeningLabels) WebGL3D.setOpeningLabels(false);
        if (WebGL3D.setRoomLabels) WebGL3D.setRoomLabels(true);
      }
      ProjectStore.emit("cadastral_openings");
    }
    return { openings: newOpenings.length };
  }

  // STEP 2b: WHITE-BALANCED FIRE-SAFETY & TECHNICAL SYMBOL DETECTOR
  //          - White-balances warm/sepia paper before RGB separation (0 false reds on museum/cadastral posters!)
  //          - Filters horizontal colored text words ("Sala XVII") before icon matching
  //          - Uses exact wall centerline + wall.innerSide sign so symbols ALWAYS sit on the real wall face (2D & 3D)!
  function detectSymbolsOnBgPlan(bg, opts = {}) {
    if (!bg || !bg.img) throw new Error("Carica prima una planimetria!");
    const st = ProjectStore.state;
    const iw = bg.img.naturalWidth || bg.img.width, ih = bg.img.naturalHeight || bg.img.height;
    const wWorld = iw * bg.mPerPx, hWorld = ih * bg.mPerPx;
    const scaleDown = Math.min(1, 1000 / Math.max(iw, ih));
    const W = Math.max(40, Math.round(iw * scaleDown)), H = Math.max(40, Math.round(ih * scaleDown));
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H);
    ctx.drawImage(bg.img, 0, 0, W, H);
    const data = ctx.getImageData(0, 0, W, H).data;

    // 1. Automatic Paper White-Balance (median RGB of top 25% brightest pixels)
    const lum = new Uint8Array(W * H), lHist = new Uint32Array(256);
    for (let i = 0; i < W * H; i++) {
      const di = i * 4;
      const lv = Math.round(data[di] * 0.299 + data[di + 1] * 0.587 + data[di + 2] * 0.114);
      lum[i] = lv; lHist[lv]++;
    }
    let accL = 0, p75 = 180;
    const p75Target = Math.floor(W * H * 0.75);
    for (let v = 0; v < 256; v++) { accL += lHist[v]; if (accL >= p75Target) { p75 = v; break; } }
    const rH = new Uint32Array(256), gH = new Uint32Array(256), bH = new Uint32Array(256);
    let bCnt = 0;
    for (let i = 0; i < W * H; i += 2) {
      if (lum[i] >= p75) { const di = i * 4; rH[data[di]]++; gH[data[di + 1]]++; bH[data[di + 2]]++; bCnt++; }
    }
    const medOf = (h) => {
      const half = Math.max(1, Math.floor(bCnt * 0.5)); let a = 0;
      for (let v = 0; v < 256; v++) { a += h[v]; if (a >= half) return Math.max(55, v); }
      return 220;
    };
    const sR = 255 / medOf(rH), sG = 255 / medOf(gH), sB = 255 / medOf(bH);

    // 2. White-balanced ISO 7010 pure color masks (rejects warm beige/terracotta/brown!)
    const redMask = new Uint8Array(W * H);
    const greenMask = new Uint8Array(W * H);
    const blueMask = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) {
      const di = i * 4;
      const rW = Math.min(255, Math.round(data[di] * sR));
      const gW = Math.min(255, Math.round(data[di + 1] * sG));
      const bW = Math.min(255, Math.round(data[di + 2] * sB));
      const mx = rW > gW ? (rW > bW ? rW : bW) : (gW > bW ? gW : bW);
      const mn = rW < gW ? (rW < bW ? rW : bW) : (gW < bW ? gW : bW);
      if (mx < 90) continue;
      const sat = (mx - mn) / mx;
      if (rW > gW + 34 && rW > bW + 38 && rW > 110 && sat >= 0.26 && (rW - gW) >= 0.55 * (rW - bW)) redMask[i] = 1;
      else if (gW > rW + 22 && gW > bW + 20 && gW > 95 && sat >= 0.22) greenMask[i] = 1;
      else if (bW > rW + 34 && bW > gW + 24 && bW > 105 && sat >= 0.28) blueMask[i] = 1;
    }

    const bgLeft = bg.x - wWorld / 2, bgTop = bg.y + hWorld / 2;
    const radRot = (bg.rotDeg || 0) * Math.PI / 180;
    const cosR = Math.cos(radRot), sinR = Math.sin(radRot);
    const pxToWorld = (px, py) => {
      // Matches Plan2D ctx.rotate(-bg.rotDeg) in screen coords (where +Y is down, so world +Y rotates by +bg.rotDeg!)
      const ux = bgLeft + (px / scaleDown) * bg.mPerPx;
      const uy = bgTop - (py / scaleDown) * bg.mPerPx;
      const dx = ux - bg.x, dy = uy - bg.y;
      return { x: +(bg.x + dx * cosR - dy * sinR).toFixed(3), y: +(bg.y + dx * sinR + dy * cosR).toFixed(3) };
    };

    // Extract ALL blobs first, reject horizontal word-text lines BEFORE applying filled-icon criteria!
    const extractColorSymbols = (mask, minPx, maxPx, minFill, maxAspect) => {
      const vis = new Uint8Array(W * H), allBlobs = [];
      const q = new Int32Array(Math.min(W * H, 16384));
      for (let y = 2; y < H - 2; y++) {
        for (let x = 2; x < W - 2; x++) {
          const i0 = y * W + x;
          if (!mask[i0] || vis[i0]) continue;
          let head = 0, tail = 0, minX = x, maxX = x, minY = y, maxY = y, sx = 0, sy = 0;
          vis[i0] = 1; q[tail++] = i0;
          while (head < tail && tail < q.length - 12) {
            const cur = q[head++], cy = (cur / W) | 0, cx = cur - cy * W;
            sx += cx; sy += cy;
            if (cx < minX) minX = cx; if (cx > maxX) maxX = cx;
            if (cy < minY) minY = cy; if (cy > maxY) maxY = cy;
            for (let dy = -1; dy <= 1; dy++) {
              const ny = cy + dy; if (ny < 0 || ny >= H) continue;
              for (let dx = -1; dx <= 1; dx++) {
                if (!dx && !dy) continue;
                const nx = cx + dx; if (nx < 0 || nx >= W) continue;
                const ni = ny * W + nx;
                if (mask[ni] && !vis[ni]) { vis[ni] = 1; q[tail++] = ni; }
              }
            }
          }
          const bw = maxX - minX + 1, bh = maxY - minY + 1;
          if (tail < 12 || tail > maxPx || bw < 4 || bh < 4 || bw > W * 0.14 || bh > H * 0.14) continue;
          allBlobs.push({ cx: sx / tail, cy: sy / tail, bw, bh, areaPx: tail, fill: tail / Math.max(1, bw * bh), aspect: Math.max(bw, bh) / Math.max(1, Math.min(bw, bh)) });
        }
      }
      // Reject glyphs belonging to horizontal text words (e.g. "Sala XVII", "Maestri di stile", legend lines)
      const symbols = [];
      for (let i = 0; i < allBlobs.length; i++) {
        const b = allBlobs[i];
        if (b.areaPx < minPx || b.bw < 8 || b.bh < 8 || b.aspect > maxAspect || b.fill < minFill) continue;
        let textPeers = 0;
        for (let j = 0; j < allBlobs.length; j++) {
          if (i === j) continue;
          const o = allBlobs[j];
          const maxH = Math.max(b.bh, o.bh), maxW = Math.max(b.bw, o.bw);
          if (Math.abs(o.cy - b.cy) <= maxH * 0.65 && Math.abs(o.cx - b.cx) <= maxW * 4.5 && Math.abs(o.bh - b.bh) <= maxH * 0.45) {
            textPeers++;
          }
        }
        if (textPeers >= 2) continue;
        symbols.push(b);
      }
      return symbols;
    };

    const redBlobs = extractColorSymbols(redMask, 30, 5500, 0.44, 1.85);
    const greenBlobs = extractColorSymbols(greenMask, 32, 5500, 0.42, 2.35);
    const blueBlobs = extractColorSymbols(blueMask, 32, 4500, 0.42, 2.00);

    // Restrict to building bounds (+0.85m margin) so external legends are ignored
    let wMinX = -1e9, wMaxX = 1e9, wMinY = -1e9, wMaxY = 1e9;
    if (st.walls && st.walls.length >= 2) {
      const xs = st.walls.flatMap(w => [w.x1, w.x2]), ys = st.walls.flatMap(w => [w.y1, w.y2]);
      wMinX = Math.min(...xs) - 0.85; wMaxX = Math.max(...xs) + 0.85;
      wMinY = Math.min(...ys) - 0.85; wMaxY = Math.max(...ys) + 0.85;
    }

    // EXACT WALL-CENTERLINE & innerSide SIGN SNAP (Fixes symbols appearing on the wrong/outer wall face!)
    const snapToNearestWall = (wx, wy, maxDist = 1.40) => {
      let best = null;
      for (const w of (st.walls || [])) {
        const v = Utils.wallVec(w);
        const halfTh = (w.thickness || 0.20) * 0.5;
        const cShiftX = v.nx * Utils.getWallOffsets(w).dMid;
        const cShiftY = v.ny * Utils.getWallOffsets(w).dMid;
        const prC = Utils.projectPointOnSegment(wx, wy, w.x1 + cShiftX, w.y1 + cShiftY, w.x2 + cShiftX, w.y2 + cShiftY);
        const faceDist = Math.max(0, prC.dist - halfTh);
        if (faceDist <= maxDist && (!best || faceDist < best.dist)) {
          const signedFromCenter = (wx - prC.x) * v.nx + (wy - prC.y) * v.ny;
          const side = (signedFromCenter * w.innerSide) >= 0 ? 1 : -1;
          best = { wall: w, dist: faceDist, along: +(prC.t * v.len).toFixed(2), side };
        }
      }
      return best;
    };

    const added = [];
    const counts = { ext: 0, hyd: 0, btn: 0, exit: 0, ps: 0, panel: 0 };
    const isDup = (wx, wy, kind) => [...(st.electrical || []), ...added].some(e => {
      const hw = e.hostWallId ? ProjectStore.getHostedWorld(e) : { x: e.x || 0, y: e.y || 0 };
      const off = (e.hostWallId && hw.wall) ? Utils.getWallMountedOffset(hw.wall, e.side, 0.08) : 0;
      const ex = hw.x + hw.nx * off, ey = hw.y + hw.ny * off;
      return e.kind === kind && Math.hypot(ex - wx, ey - wy) < 0.45;
    });

    const medRedArea = redBlobs.length ? redBlobs.map(b => b.areaPx).sort((a, b) => a - b)[Math.floor(redBlobs.length / 2)] : 120;
    for (const b of redBlobs) {
      const wp = pxToWorld(b.cx, b.cy);
      if (wp.x < wMinX || wp.x > wMaxX || wp.y < wMinY || wp.y > wMaxY) continue;
      const snap = snapToNearestWall(wp.x, wp.y, 1.40);
      if (st.walls && st.walls.length >= 2 && !snap) continue;
      let spec;
      if (b.areaPx >= medRedArea * 1.65 && Math.max(b.bw, b.bh) >= 16) {
        spec = { family: "fire_hydrant", variant: "idrante_45", kind: "idrante_45", label: "Idrante UNI 45 (Rilevato)", ifcClass: "IfcFireSuppressionTerminal", predefinedType: "FIREHYDRANT", L: 0.55, H: 0.65, z: 1.10, radius: 20, key: "hyd" };
      } else if (b.areaPx <= medRedArea * 0.48 && b.areaPx < 90) {
        spec = { family: "fire_alarm", variant: "pulsante_em", kind: "pulsante_em", label: "Pulsante Allarme (Rilevato)", ifcClass: "IfcAlarm", predefinedType: "BREAKGLASSBUTTON", L: 0.14, H: 0.14, z: 1.25, key: "btn" };
      } else {
        spec = { family: "fire_ext", variant: "ext_polv", kind: "ext_polv", label: "Estintore Polvere 6 kg (Rilevato)", ifcClass: "IfcFireSuppressionTerminal", predefinedType: "USERDEFINED", extType: "Polvere", kg: 6, L: 0.22, H: 0.58, z: 0.90, radius: 15, key: "ext" };
      }
      if (isDup(wp.x, wp.y, spec.kind)) continue;
      added.push({
        id: Utils.uid("el"), globalId: Utils.ifcGuid(),
        ifcClass: spec.ifcClass, predefinedType: spec.predefinedType,
        family: spec.family, variant: spec.variant, kind: spec.kind,
        layer: "SICUREZZA_ANTINCENDIO", label: spec.label,
        L: spec.L, H: spec.H, radius: spec.radius, extType: spec.extType, kg: spec.kg,
        hostWallId: snap ? snap.wall.id : null,
        distanceFromStart: snap ? snap.along : 0.5,
        x: wp.x, y: wp.y, zElevation: spec.z, side: snap ? snap.side : 1
      });
      counts[spec.key]++;
    }

    for (const b of greenBlobs) {
      const wp = pxToWorld(b.cx, b.cy);
      if (wp.x < wMinX || wp.x > wMaxX || wp.y < wMinY || wp.y > wMaxY) continue;
      const snap = snapToNearestWall(wp.x, wp.y, 1.40);
      if (st.walls && st.walls.length >= 2 && !snap) continue;
      const isExit = b.aspect >= 1.22 || (st.openings || []).some(o => {
        const hw = ProjectStore.getHostedWorld(o);
        return Math.hypot(hw.x - wp.x, hw.y - wp.y) < 1.10;
      });
      const spec = isExit
        ? { family: "fire_sign", variant: "luce_em", kind: "luce_em", label: "Uscita Emergenza (Rilevata)", ifcClass: "IfcLightFixture", predefinedType: "SECURITYLIGHTING", L: 0.32, H: 0.14, z: 2.30, key: "exit" }
        : { family: "fire_sign", variant: "cassetta_ps", kind: "cassetta_ps", label: "Pronto Soccorso (Rilevato)", ifcClass: "IfcFurnishingElement", predefinedType: "USERDEFINED", L: 0.36, H: 0.28, z: 1.50, key: "ps" };
      if (isDup(wp.x, wp.y, spec.kind)) continue;
      added.push({
        id: Utils.uid("el"), globalId: Utils.ifcGuid(),
        ifcClass: spec.ifcClass, predefinedType: spec.predefinedType,
        family: spec.family, variant: spec.variant, kind: spec.kind,
        layer: "SICUREZZA_ANTINCENDIO", label: spec.label,
        L: spec.L, H: spec.H,
        hostWallId: snap ? snap.wall.id : null,
        distanceFromStart: snap ? snap.along : 0.5,
        x: wp.x, y: wp.y, zElevation: spec.z, side: snap ? snap.side : 1
      });
      counts[spec.key]++;
    }

    for (const b of blueBlobs) {
      const wp = pxToWorld(b.cx, b.cy);
      if (wp.x < wMinX || wp.x > wMaxX || wp.y < wMinY || wp.y > wMaxY) continue;
      const snap = snapToNearestWall(wp.x, wp.y, 1.20);
      if (!snap || isDup(wp.x, wp.y, "panel")) continue;
      added.push({
        id: Utils.uid("el"), globalId: Utils.ifcGuid(),
        ifcClass: "IfcElectricDistributionBoard", predefinedType: "DISTRIBUTIONBOARD",
        family: "panel", variant: "q_6", kind: "panel",
        layer: "IMPIANTI_FM", label: "Quadro Elettrico (Rilevato)",
        modules: 6, L: 0.22, H: 0.16,
        hostWallId: snap.wall.id, distanceFromStart: snap.along,
        x: wp.x, y: wp.y, zElevation: 1.50, side: snap.side
      });
      counts.panel++;
    }

    if (added.length) {
      if (!opts.noSnapshot) ProjectStore.snapshot();
      st.electrical.push(...added);
      if (st.layers) st.layers.SICUREZZA_ANTINCENDIO = true;
      if (!opts.silentEmit) ProjectStore.emit("cadastral_symbols");
    }
    return { total: added.length, counts };
  }

  // STEP 3: Detect all enclosed rooms (including L-shaped & angled/oblique wings!) by tracing exact region boundary polygons
  function detectRoomsFromExistingWalls() {
    const st = ProjectStore.state;
    if (!st.walls || st.walls.length < 3) throw new Error("Servono almeno 3 muri per rilevare un vano!");
    const xs = st.walls.flatMap(w => [w.x1, w.x2]), ys = st.walls.flatMap(w => [w.y1, w.y2]);
    const minX = Math.min(...xs) - 1.0, maxX = Math.max(...xs) + 1.0;
    const minY = Math.min(...ys) - 1.0, maxY = Math.max(...ys) + 1.0;
    const spanX = Math.max(1.0, maxX - minX), spanY = Math.max(1.0, maxY - minY);
    const maxSpan = Math.max(spanX, spanY);
    const cell = maxSpan <= 120 ? 0.10 : +Math.max(0.10, Math.ceil((maxSpan / 1200) * 100) / 100).toFixed(3);
    const gw = Math.max(16, Math.ceil(spanX / cell) + 2);
    const gh = Math.max(16, Math.ceil(spanY / cell) + 2);
    if (gw * gh > 4000000) throw new Error(`Estensione planimetria troppo grande (${spanX.toFixed(1)}×${spanY.toFixed(1)} m) per rilevamento griglia senza perdita: verifica la scala!`);
    const grid = new Uint32Array(gw * gh);
    const toGx = x => {
      const idx = Math.floor((x - minX) / cell);
      if (idx < 0 || idx >= gw) throw new Error("Coordinate muro fuori griglia di rilevamento: rilevamento parziale bloccato");
      return idx;
    };
    const toGy = y => {
      const idx = Math.floor((y - minY) / cell);
      if (idx < 0 || idx >= gh) throw new Error("Coordinate muro fuori griglia di rilevamento: rilevamento parziale bloccato");
      return idx;
    };

    for (const w of st.walls) {
      const v = Utils.wallVec(w);
      const centerShift = Utils.getWallOffsets(w).dMid;
      const steps = Math.max(2, Math.ceil(v.len / (cell * 0.45)));
      const radG = Math.max(1, Math.round((w.thickness * 0.50) / cell));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const wx = w.x1 + (w.x2 - w.x1) * t + v.nx * centerShift;
        const wy = w.y1 + (w.y2 - w.y1) * t + v.ny * centerShift;
        const gx = toGx(wx), gy = toGy(wy);
        for (let oy = -radG; oy <= radG; oy++) for (let ox = -radG; ox <= radG; ox++) {
          const nx = gx + ox, ny = gy + oy;
          if (nx >= 0 && nx < gw && ny >= 0 && ny < gh) grid[ny * gw + nx] = 1;
        }
      }
    }
    const flood = (sx, sy, mark) => {
      const q = [sx, sy]; grid[sy * gw + sx] = mark;
      let cnt = 0, sumX = 0, sumY = 0;
      for (let qi = 0; qi < q.length; qi += 2) {
        const x = q[qi], y = q[qi + 1]; cnt++; sumX += x; sumY += y;
        for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && nx < gw && ny >= 0 && ny < gh && grid[ny * gw + nx] === 0) {
            grid[ny * gw + nx] = mark; q.push(nx, ny);
          }
        }
      }
      return { mark, cnt, cx: minX + (sumX / cnt + 0.5) * cell, cy: minY + (sumY / cnt + 0.5) * cell };
    };
    for (let x = 0; x < gw; x++) { if (grid[x] === 0) flood(x, 0, 2); if (grid[(gh-1)*gw + x] === 0) flood(x, gh-1, 2); }
    for (let y = 0; y < gh; y++) { if (grid[y*gw] === 0) flood(0, y, 2); if (grid[y*gw + gw-1] === 0) flood(gw-1, y, 2); }

    const traceRegionBoundary = (markId) => {
      const edges = new Map();
      const addEdge = (x0, y0, x1, y1) => {
        const k = `${x0},${y0}`;
        if (!edges.has(k)) edges.set(k, []);
        edges.get(k).push([x1, y1]);
      };
      for (let gy = 1; gy < gh - 1; gy++) {
        for (let gx = 1; gx < gw - 1; gx++) {
          if (grid[gy * gw + gx] !== markId) continue;
          if (grid[(gy - 1) * gw + gx] !== markId) addEdge(gx, gy, gx + 1, gy);
          if (grid[gy * gw + (gx + 1)] !== markId) addEdge(gx + 1, gy, gx + 1, gy + 1);
          if (grid[(gy + 1) * gw + gx] !== markId) addEdge(gx + 1, gy + 1, gx, gy + 1);
          if (grid[gy * gw + (gx - 1)] !== markId) addEdge(gx, gy + 1, gx, gy);
        }
      }
      if (!edges.size) return null;
      const startKey = edges.keys().next().value;
      const [sx, sy] = startKey.split(",").map(Number);
      const rawPts = [{ x: sx, y: sy }];
      let cx = sx, cy = sy, safety = 0;
      const maxTraceSteps = Math.max(40000, gw * gh);
      while (safety++ < maxTraceSteps) {
        const list = edges.get(`${cx},${cy}`);
        if (!list || !list.length) break;
        const [nx, ny] = list.pop();
        if (nx === sx && ny === sy) break;
        rawPts.push({ x: nx, y: ny });
        cx = nx; cy = ny;
      }
      if (rawPts.length < 4) return null;
      const worldPts = rawPts.map(p => ({ x: minX + p.x * cell, y: minY + p.y * cell }));
      const dp = (pts, eps) => {
        if (pts.length <= 2) return pts;
        let maxD = 0, idx = 0;
        const a = pts[0], b = pts[pts.length - 1];
        for (let i = 1; i < pts.length - 1; i++) {
          const d = Utils.projectPointOnSegment(pts[i].x, pts[i].y, a.x, a.y, b.x, b.y).dist;
          if (d > maxD) { maxD = d; idx = i; }
        }
        if (maxD > eps) {
          const left = dp(pts.slice(0, idx + 1), eps);
          const right = dp(pts.slice(idx), eps);
          return [...left.slice(0, -1), ...right];
        }
        return [a, b];
      };
      let simp = dp([...worldPts, worldPts[0]], 0.24).slice(0, -1);
      simp = simp.map(pt => {
        let bx = pt.x, by = pt.y, bestD = 0.26;
        for (const w of st.walls) {
          for (const ep of [{ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }]) {
            const d = Math.hypot(pt.x - ep.x, pt.y - ep.y);
            if (d < bestD) { bestD = d; bx = ep.x; by = ep.y; }
          }
        }
        return { x: +bx.toFixed(3), y: +by.toFixed(3) };
      });
      const clean = [];
      for (const p of simp) {
        if (!clean.length || Math.hypot(p.x - clean[clean.length - 1].x, p.y - clean[clean.length - 1].y) > 0.08) clean.push(p);
      }
      if (clean.length > 1 && Math.hypot(clean[0].x - clean[clean.length - 1].x, clean[0].y - clean[clean.length - 1].y) <= 0.08) clean.pop();
      return clean.length >= 3 ? clean : null;
    };

    const bg = (typeof Plan2D !== "undefined") ? Plan2D.bgPlan : null;
    const stairBoxes = (bg && Array.isArray(bg._lastStairBoxes)) ? bg._lastStairBoxes : [];

    if (bg && bg.img && (!Array.isArray(bg.pdfTexts) || !bg.pdfTexts.some(t => t && t.docfa))) {
      try {
        const iwO = bg.img.naturalWidth || bg.img.width, ihO = bg.img.naturalHeight || bg.img.height;
        const scO = Math.min(1, 1000 / Math.max(iwO, ihO));
        const wO = Math.max(40, Math.round(iwO * scO)), hO = Math.max(40, Math.round(ihO * scO));
        const cO = document.createElement("canvas"); cO.width = wO; cO.height = hO;
        const xO = cO.getContext("2d", { willReadFrequently: true });
        xO.fillStyle = "#ffffff"; xO.fillRect(0, 0, wO, hO); xO.drawImage(bg.img, 0, 0, wO, hO);
        const dO = xO.getImageData(0, 0, wO, hO).data;
        const dkO = new Uint8Array(wO * hO);
        for (let i = 0; i < wO * hO; i++) {
          const di = i * 4;
          if ((dO[di] * 0.299 + dO[di + 1] * 0.587 + dO[di + 2] * 0.114) < 175) dkO[i] = 1;
        }
        const hitsO = runMicroOcrOnDark(dkO, wO, hO, 0, 0, scO, iwO, ihO);
        if (hitsO.length) {
          bg.pdfTexts = hitsO.filter(h => h.docfa);
          bg._cadastralReviewQueue = hitsO.filter(h => h.uncertain).map(h => ({ rawOcr: h.rawOcr, matched: h.text, confidence: h.confidence, orientation: h.orientation }));
        }
      } catch (_) {}
    }
    const detectedRooms = [];
    let markId = 3;
    for (let gy = 1; gy < gh - 1; gy++) {
      for (let gx = 1; gx < gw - 1; gx++) {
        if (grid[gy * gw + gx] !== 0) continue;
        const comp = flood(gx, gy, markId++);
        const area = comp.cnt * cell * cell;
        if (area < 0.85 || area > 100000) continue;
        const inStair = (st.stairs || []).some(sr => Math.abs(comp.cx - sr.x) <= sr.L * 0.55 && Math.abs(comp.cy - sr.y) <= sr.P * 0.55)
          || stairBoxes.some(sb => comp.cx >= sb.minX && comp.cx <= sb.maxX && comp.cy >= sb.minY && comp.cy <= sb.maxY);
        if (inStair) continue;

        const poly = traceRegionBoundary(comp.mark) || Utils.detectRoomPolygonAt(comp.cx, comp.cy, st.walls);
        if (!poly || poly.length < 3) continue;
        const pm = Utils.polygonMetrics(poly);
        if (pm.area < 0.80) continue;
        let rUse = pm.area < 5.5 ? "Bagno / Disimp." : "Locale";
        let rMat = pm.area < 5.5 ? "ceramica" : "parquet";
        let rExt = false;
        let skipRoom = false;
        if (bg && bg.img && Array.isArray(bg.pdfTexts) && bg.pdfTexts.length) {
          const iwB = bg.img.naturalWidth || bg.img.width || 1, ihB = bg.img.naturalHeight || bg.img.height || 1;
          const wWB = iwB * bg.mPerPx, hWB = ihB * bg.mPerPx;
          const bL = bg.x - wWB / 2, bT = bg.y + hWB / 2;
          const rR = (bg.rotDeg || 0) * Math.PI / 180, cR = Math.cos(rR), sR = Math.sin(rR);
          const xsP = poly.map(p => p.x), ysP = poly.map(p => p.y);
          const pMinX = Math.min(...xsP) - 0.15, pMaxX = Math.max(...xsP) + 0.15;
          const pMinY = Math.min(...ysP) - 0.15, pMaxY = Math.max(...ysP) + 0.15;
          for (const t of bg.pdfTexts) {
            if (!t.docfa) continue;
            const ux = bL + t.nx * wWB, uy = bT - t.ny * hWB;
            const dx = ux - bg.x, dy = uy - bg.y;
            const wxT = bg.x + dx * cR - dy * sR, wyT = bg.y + dx * sR + dy * cR;
            if (Utils.pointInPoly(wxT, wyT, poly)) {
              const d = t.docfa;
              if (d.cat === "STAIR" || d.cat === "EXTERIOR" || d.cat === "NEIGHBOR") { skipRoom = true; break; }
              if (d.cat === "BALCONY") { rExt = true; rUse = d.label; rMat = "cotto"; break; }
              rUse = d.label; rMat = d.mat || rMat; break;
            }
          }
        }
        if (skipRoom) continue;
        if (!rExt) {
          const parTouches = st.walls.filter(w => w.wallType === "parapet" && poly.some((a, idx) => {
            const b = poly[(idx + 1) % poly.length], mx = (a.x + b.x) * 0.5, my = (a.y + b.y) * 0.5;
            return Utils.projectPointOnSegment(mx, my, w.x1, w.y1, w.x2, w.y2).dist < 0.28;
          })).length;
          if (parTouches >= 1) { rExt = true; rUse = "Balcone"; rMat = "cotto"; }
        }
        const rn = detectedRooms.length + 1;
        detectedRooms.push({
          id: Utils.uid("rm"), globalId: Utils.ifcGuid(), ifcClass: "IfcSpace",
          code: `VANO ${String(rn).padStart(2, "0")}`,
          use: rUse,
          isExternal: rExt,
          floorMat: rMat,
          height: st.roomHeight,
          poly
        });
      }
    }
    if (!detectedRooms.length) throw new Error("Nessun perimetro chiuso trovato: verifica che i muri siano collegati (🔗 Collega).");
    ProjectStore.snapshot();
    st.rooms = detectedRooms;
    ProjectStore.bindRoomVerticesToWalls(true);
    ProjectStore.emit("cadastral_rooms");
    const totalArea = detectedRooms.reduce((s, r) => s + Utils.computeRoomNetArea(r, st.walls, st.columns).netArea, 0);
    return { rooms: detectedRooms.length, totalArea };
  }

  return { checkCadastralScale, decodeCCITTG4, extractDocfaScaleStrict, parsePdfTextAndImagePlacement, extractImageFromPDF, scanCadastralMetadataFromImage, vectorizeFromBgPlan, detectOpeningsOnExistingWalls, detectSymbolsOnBgPlan, detectRoomsFromExistingWalls, runMicroOcrOnDark, fuzzyMatchDocfaWord };
})();

/* ============================================================================
   MODULE 15: DXF / DWG IMPORTER (100% OFFLINE — WALLS, OPENINGS, ROOMS & CATALOG OBJECTS)
   ============================================================================ */
