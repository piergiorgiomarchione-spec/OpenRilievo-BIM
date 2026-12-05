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
        const ds = new DecompressionStream(fmt);
        const writer = ds.writable.getWriter();
        writer.write(raw); writer.close();
        const ab = await new Response(ds.readable).arrayBuffer();
        return new Uint8Array(ab);
      } catch (_) {}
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

  function parsePdfTextAndImagePlacement(contentTxt, mediaBox, cmap) {
    const [mbX0, mbY0, mbX1, mbY1] = mediaBox;
    const pW = Math.max(1, mbX1 - mbX0), pH = Math.max(1, mbY1 - mbY0);
    const texts = [];
    let bestImgBox = null;

    // 1. Detect Image placement matrix (a b c d e f cm ... /Im Do)
    const imgPlaceRe = /(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+cm[\s\S]{0,120}?\/(?:Im|I|X|Img|Obj)\w*\s+Do\b/gi;
    let im;
    while ((im = imgPlaceRe.exec(contentTxt))) {
      const a = parseFloat(im[1]), b = parseFloat(im[2]), c = parseFloat(im[3]), d = parseFloat(im[4]);
      const wPt = Math.hypot(a, b), hPt = Math.hypot(c, d);
      if (wPt > 100 && hPt > 100 && (!bestImgBox || (wPt * hPt > bestImgBox.wPt * bestImgBox.hPt))) {
        bestImgBox = { wPt, hPt, e: parseFloat(im[5]), f: parseFloat(im[6]) };
      }
    }

    // 2. Extract positioned BT ... ET text blocks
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
    return { texts, bestImgBox };
  }

  async function extractImageFromPDF(arrayBuffer) {
    const u8 = new Uint8Array(arrayBuffer);
    if (u8.length > 35 * 1024 * 1024) throw new Error("PDF troppo grande (max 35 MB)");
    const head = String.fromCharCode(u8[0]||0, u8[1]||0, u8[2]||0, u8[3]||0);
    if (head !== "%PDF") throw new Error("Il file selezionato non è un PDF valido");
    const txt = bytesToLatin1(u8);

    // 1. Read exact PDF /MediaBox (points -> meters: 1 pt = 0.0254 / 72 m)
    const mbM = txt.match(/\/MediaBox\s*\[\s*(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s*\]/);
    const mediaBox = mbM ? [parseFloat(mbM[1]), parseFloat(mbM[2]), parseFloat(mbM[3]), parseFloat(mbM[4])] : [0, 0, 595.28, 841.89];
    const PT_TO_M = 0.0254 / 72;
    const pageW_m = +Math.max(0.10, (mediaBox[2] - mediaBox[0]) * PT_TO_M).toFixed(4);
    const pageH_m = +Math.max(0.10, (mediaBox[3] - mediaBox[1]) * PT_TO_M).toFixed(4);

    // 2. Scan ALL streams: separate Image XObjects from Content/CMap streams!
    const candidates = [];
    const contentStreams = [];
    let mergedCMap = new Map();
    let pos = 0;
    while (pos < txt.length) {
      const sIdx = txt.indexOf("stream", pos);
      if (sIdx < 0) break;
      const dictStart = Math.max(0, txt.lastIndexOf("<<", sIdx));
      const dict = txt.slice(dictStart, sIdx);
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

      if (/\/Subtype\s*\/Image\b/.test(dict)) {
        const wM = dict.match(/\/Width\s+(\d+)/), htM = dict.match(/\/Height\s+(\d+)/);
        const W = wM ? parseInt(wM[1], 10) : 0, H = htM ? parseInt(htM[1], 10) : 0;
        if (W < 80 || H < 80 || W * H > 40000000) continue;
        const bpcM = dict.match(/\/BitsPerComponent\s+(\d+)/);
        const bpc = bpcM ? parseInt(bpcM[1], 10) : 8;
        const isDCT = /\/DCTDecode\b/.test(dict);
        const isCCITT = /\/CCITTFaxDecode\b/.test(dict);
        const isRGB = /\/DeviceRGB\b/.test(dict);
        const blackIs1 = /\/BlackIs1\s+true\b/.test(dict);
        const predM = dict.match(/\/Predictor\s+(\d+)/);
        const predictor = predM ? parseInt(predM[1], 10) : 1;
        candidates.push({ W, H, bpc, isDCT, isFlate, isCCITT, isRGB, blackIs1, predictor, slice, pixels: W * H });
      } else if (slice.length > 10 && slice.length < 2500000 && !/\/Subtype\s*\/Type1C\b|\/Length1\b/.test(dict)) {
        contentStreams.push({ isFlate, slice });
      }
    }

    // 3. Inflate PDF text/page streams -> extract ToUnicode CMaps, Scale (1:100/1:200), Height (h=3,05) & DOCFA room labels!
    const decodedChunks = [];
    for (const cs of contentStreams.slice(0, 60)) {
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

    const pdfTexts = [];
    let bestImgBox = null;
    for (const chunk of decodedChunks) {
      const parsed = parsePdfTextAndImagePlacement(chunk, mediaBox, mergedCMap);
      pdfTexts.push(...parsed.texts);
      if (parsed.bestImgBox && (!bestImgBox || parsed.bestImgBox.wPt * parsed.bestImgBox.hPt > bestImgBox.wPt * bestImgBox.hPt)) {
        bestImgBox = parsed.bestImgBox;
      }
    }
    const imgW_m = bestImgBox ? +(bestImgBox.wPt * PT_TO_M).toFixed(4) : null;
    const imgH_m = bestImgBox ? +(bestImgBox.hPt * PT_TO_M).toFixed(4) : null;

    // Group split PDF text tokens on the same horizontal baseline so "h" + "=" + "3,05" or "1" + ":" + "100" reassemble cleanly!
    const lineGroups = [];
    for (const pt of pdfTexts) {
      let g = lineGroups.find(gr => Math.abs(gr.ny - pt.ny) < 0.009);
      if (!g) { g = { ny: pt.ny, items: [] }; lineGroups.push(g); }
      g.items.push(pt);
    }
    const mergedLines = lineGroups.map(g => g.items.sort((a, b) => a.nx - b.nx).map(x => x.text).join(" "));
    const allTextJoined = mergedLines.join(" | ") + " | " + pdfTexts.map(t => t.text).join(" | ") + " | " + txt.slice(0, 60000);
    let scaleDenom = null, heightM = null;
    const scM = allTextJoined.match(/scala\s*(?:di\s*)?1\s*[:/]\s*(50|100|200|500)/i) || allTextJoined.match(/\b1\s*[:/]\s*(50|100|200|500)\b/);
    if (scM) scaleDenom = parseInt(scM[1], 10);
    const hM = allTextJoined.match(/\b(?:h|alt(?:ezza)?(?:\s+interna|\s+utile|\s+media)?)\s*(?:[=:.]|m\.?)\s*(\d[.,]\d{1,2})\s*m?\b/i)
      || allTextJoined.match(/\bh\s*[=:]\s*(\d{3})\s*(?:cm)?\b/i);
    if (hM) {
      let hv = parseFloat(hM[1].replace(",", "."));
      if (hv > 100 && hv < 550) hv = +(hv / 100).toFixed(2);
      if (hv >= 1.9 && hv <= 5.5) heightM = +hv.toFixed(2);
    }

    candidates.sort((a, b) => b.pixels - a.pixels);
    const packMeta = { scaleDenom, heightM, pageW_m, pageH_m, imgW_m, imgH_m, pdfTexts };

    for (const c of candidates) {
      if (c.isDCT) {
        const blob = new Blob([c.slice], { type: "image/jpeg" });
        const url = URL.createObjectURL(blob);
        const img = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; });
        const dataUrl = Security.stripExifToDataUrl(img, 2400);
        URL.revokeObjectURL(url);
        const outImg = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = dataUrl; });
        return { img: outImg, dataUrl, ...packMeta };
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
        return { img: outImg, dataUrl, ...packMeta };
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
          return { img: outImg, dataUrl, ...packMeta };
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
            return { img: outImg, dataUrl, ...packMeta };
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
          if ((num === 50 || num === 100 || num === 200 || num === 500) && avgS >= 0.42 && (!bestScale || avgS > bestScale.score)) {
            bestScale = { val: num, score: avgS };
            break;
          }
        }
      }
    }
    return { heightM: bestHeight ? bestHeight.val : null, scaleDenom: bestScale ? bestScale.val : null };
  }

  // --- AUTOMATIC CADASTRAL VECTORIZER (DOCFA-AWARE: Perimetro Esterno 25-75cm -> Vano Scala -> Balconi -> Aperture Gerarchiche -> Vani) ---
  function vectorizeFromBgPlan(bg, opts = {}) {
    if (!bg || !bg.img) throw new Error("Carica prima una planimetria PDF o JPG!");
    const iw = bg.img.naturalWidth || bg.img.width, ih = bg.img.naturalHeight || bg.img.height;
    let wWorld = iw * bg.mPerPx, hWorld = ih * bg.mPerPx;

    // 1. Source pixel crop box (Manual ROI OR automatic SISTER A4/A3 cartiglio exclusion including right-edge Agenzia Entrate bar!)
    let sx0 = 0, sy0 = 0, sx1 = iw, sy1 = ih;
    if (bg.roi) {
      const rMinX = Math.min(bg.roi.x1, bg.roi.x2), rMaxX = Math.max(bg.roi.x1, bg.roi.x2);
      const rMinY = Math.min(bg.roi.y1, bg.roi.y2), rMaxY = Math.max(bg.roi.y1, bg.roi.y2);
      const bgLeft = bg.x - wWorld / 2, bgTop = bg.y + hWorld / 2;
      sx0 = Utils.clamp(Math.floor((rMinX - bgLeft) / bg.mPerPx), 0, iw - 20);
      sx1 = Utils.clamp(Math.ceil((rMaxX - bgLeft) / bg.mPerPx), sx0 + 20, iw);
      sy0 = Utils.clamp(Math.floor((bgTop - rMaxY) / bg.mPerPx), 0, ih - 20);
      sy1 = Utils.clamp(Math.ceil((bgTop - rMinY) / bg.mPerPx), sy0 + 20, ih);
    } else if (opts.skipCartiglio && (bg.isPdf || Math.max(iw, ih) / Math.min(iw, ih) > 1.22)) {
      // Agenzia Entrate SISTER sheet: top header ~14%, right cartiglio strip ~13%, bottom footer ~9%, left margin ~4%
      sx0 = Math.floor(iw * 0.04); sx1 = Math.ceil(iw * 0.87);
      sy0 = Math.floor(ih * 0.14); sy1 = Math.ceil(ih * 0.90);
    }
    const cropW = Math.max(20, sx1 - sx0), cropH = Math.max(20, sy1 - sy0);
    const scaleDown = Math.min(1, 960 / Math.max(cropW, cropH));
    const W = Math.max(40, Math.round(cropW * scaleDown));
    const H = Math.max(40, Math.round(cropH * scaleDown));

    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H);
    ctx.drawImage(bg.img, sx0, sy0, cropW, cropH, 0, 0, W, H);
    const imgData = ctx.getImageData(0, 0, W, H).data;

    // 2. Grayscale + Hybrid Local Adaptive Threshold (Bradley-Roth integral image) + Despeckle
    //    Handles both clean B&W SISTER PDFs and yellowed/uneven historical paper photos!
    const gray = new Uint8Array(W * H), hist = new Uint32Array(256);
    for (let i = 0; i < W * H; i++) {
      const di = i * 4;
      const g = Math.round(imgData[di]*0.299 + imgData[di+1]*0.587 + imgData[di+2]*0.114);
      gray[i] = g; hist[g]++;
    }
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
    thresh = Utils.clamp(thresh, 115, 212);
    const integ = new Float64Array((W + 1) * (H + 1));
    for (let y = 0; y < H; y++) {
      let rowSum = 0;
      const rOff = (y + 1) * (W + 1), pOff = y * (W + 1);
      for (let x = 0; x < W; x++) {
        rowSum += gray[y * W + x];
        integ[rOff + x + 1] = integ[pOff + x + 1] + rowSum;
      }
    }
    const rad = Math.max(10, Math.round(Math.min(W, H) * 0.028));
    const darkRaw = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) {
      const y0 = Math.max(0, y - rad), y1 = Math.min(H - 1, y + rad);
      for (let x = 0; x < W; x++) {
        const x0 = Math.max(0, x - rad), x1 = Math.min(W - 1, x + rad);
        const area = (x1 - x0 + 1) * (y1 - y0 + 1);
        const sVal = integ[(y1 + 1) * (W + 1) + (x1 + 1)] - integ[y0 * (W + 1) + (x1 + 1)] - integ[(y1 + 1) * (W + 1) + x0] + integ[y0 * (W + 1) + x0];
        const localMean = sVal / area;
        const g = gray[y * W + x];
        darkRaw[y * W + x] = (g < localMean * 0.84 && g < localMean - 14) || (g < thresh * 0.88) ? 1 : 0;
      }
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

    // 2b. SISTER Cartiglio & Sheet-Frame Border Suppressor (erases full-width/height header & cartiglio border lines!)
    if (opts.skipCartiglio !== false && !bg.roi) {
      for (let y = 0; y < H; y++) {
        if (y >= H * 0.22 && y <= H * 0.86) continue;
        let cnt = 0;
        for (let x = 0; x < W; x++) if (dark[y * W + x]) cnt++;
        if (cnt > W * 0.52) {
          for (let yy = Math.max(0, y - 4); yy <= Math.min(H - 1, y + 4); yy++) dark.fill(0, yy * W, (yy + 1) * W);
        }
      }
      for (let x = 0; x < W; x++) {
        if (x >= W * 0.12 && x <= W * 0.82) continue;
        let cnt = 0;
        for (let y = 0; y < H; y++) if (dark[y * W + x]) cnt++;
        if (cnt > H * 0.52) {
          for (let xx = Math.max(0, x - 4); xx <= Math.min(W - 1, x + 4); xx++) {
            for (let y = 0; y < H; y++) dark[y * W + xx] = 0;
          }
        }
      }
    }

    // 2c. SISTER/DOCFA Text & Annotation Anti-Noise Filter (removes isolated letter-sized glyphs & PDF text boxes!)
    {
      const pxPerM = 1 / Math.max(0.001, bg.mPerPx / scaleDown);
      // Mask out known vector PDF text boxes (when not overlapping thick walls)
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
              // Preserve pixels belonging to long structural strokes (>= 16 px continuous run)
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
      // Connected-component glyph noise suppressor (isolated characters/dimension digits <= ~0.42 m)
      const maxGlyphPx = Math.max(12, Math.min(34, Math.round(0.42 * pxPerM)));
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
          if (!overflow && tail < 260) {
            const bw = maxX - minX + 1, bh = maxY - minY + 1;
            const aspect = Math.max(bw, bh) / Math.max(1, Math.min(bw, bh));
            // Delete isolated letter/digit/dot noise (skip elongated thin structural ticks with aspect > 4.5)
            if (bw <= maxGlyphPx && bh <= maxGlyphPx && aspect < 4.5) {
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

      // 4. REAL-THICKNESS DOUBLE-LINE WALL BRIDGING (0.07m .. 0.58m — captures 25..55cm external masonry & 10cm partitions without bridging balcony lines!)
      const doubleOnly = opts.doubleOnly !== false;
      const minWallThickPx = Math.max(2, Math.round(0.07 / mPerPx));
      const maxWallThickPx = Math.max(5, Math.round(0.58 / mPerPx));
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
            let paired = false;
            if (r + 1 < runs.length) {
              const [b0, b1] = runs[r + 1];
              const span = b1 - a0 + 1;
              if (span >= minWallThickPx && span <= maxWallThickPx) {
                for (let k = a0; k <= b1; k++) dstMask[isHoriz ? (k * W + o) : (o * W + k)] = 1;
                paired = true; r += 1;
              }
            }
            const minSolidPx = Math.max(3, Math.round(0.10 / mPerPx));
            if (!paired && (!doubleOnly || thickA >= minSolidPx) && thickA <= maxWallThickPx) {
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
              while (sEnd + 1 < secLen && (sEnd - s) < maxWallThickPx * 1.1) {
                let hits = 0;
                for (let k = p; k < pEnd; k++) if (mask[isHoriz ? ((sEnd + 1) * W + k) : (k * W + (sEnd + 1))]) hits++;
                if (hits >= (pEnd - p) * 0.50) sEnd++;
                else break;
              }
              for (let ss = s; ss <= sEnd; ss++) {
                for (let k = p; k < pEnd; k++) visited[isHoriz ? (ss * W + k) : (k * W + ss)] = 1;
              }
              const thickPx = sEnd - s + 1;
              if (thickPx <= maxWallThickPx * 1.15) {
                rawSegs.push({ p1: p, p2: pEnd, sc: (s + sEnd) / 2, thickPx, isHoriz });
              }
            }
            p = pEnd + 1;
          }
        }
        const tolS = Math.max(2, Math.round(0.11 / mPerPx));
        const tolG = Math.max(3, Math.round(0.09 / mPerPx));
        rawSegs.sort((a, b) => a.sc - b.sc || a.p1 - b.p1);
        const merged = [];
        for (const seg of rawSegs) {
          const hit = merged.find(m => Math.abs(m.sc - seg.sc) <= tolS && seg.p1 <= m.p2 + tolG && seg.p2 >= m.p1 - tolG);
          if (hit) {
            const w1 = hit.p2 - hit.p1, w2 = seg.p2 - seg.p1;
            hit.sc = (hit.sc * w1 + seg.sc * w2) / Math.max(1, w1 + w2);
            hit.p1 = Math.min(hit.p1, seg.p1);
            hit.p2 = Math.max(hit.p2, seg.p2);
            hit.thickPx = Math.max(hit.thickPx, seg.thickPx);
          } else merged.push({ ...seg });
        }
        return merged.filter(s => {
          const lenM = (s.p2 - s.p1) * mPerPx;
          if (lenM < 0.45) return false;
          if (s.sc <= 4 || s.sc >= secLen - 5) return false;
          if (doubleOnly && s.thickPx < 2) return false;
          return true;
        });
      };

      const hSegs = extractBands(hWall, true);
      const vSegs = extractBands(vWall, false);
      if (hSegs.length + vSegs.length < 3) {
        return { error: "Pochi muri rilevati! Usa ✂️ Area Pianta sulla sola pianta o calibra 1:100 / 1:200 / 2Pt." };
      }

      // Secondary auto-scale check (if no stairs detected, check median thick wall width!)
      if (allowAutoRescale && bg.isPdf && !bg.userCalibrated && !bg.scaleDenom && allFlights.length === 0) {
        const thicksM = [...hSegs, ...vSegs].map(s => s.thickPx * mPerPx).filter(v => v >= 0.45).sort((a, b) => a - b);
        const p85 = thicksM[Math.floor(thicksM.length * 0.85)] || 0;
        const allSpanM = Math.max(
          (Math.max(...hSegs.map(s=>s.p2), 1) - Math.min(...hSegs.map(s=>s.p1), 0)) * mPerPx,
          (Math.max(...vSegs.map(s=>s.p2), 1) - Math.min(...vSegs.map(s=>s.p1), 0)) * mPerPx
        );
        if (allSpanM > 22 && p85 > 0.72) {
          return { needHalfScale: true, reason: `spessore muri esterni ${(p85*100).toFixed(0)} cm e ingombro ${allSpanM.toFixed(0)} m → auto-scala 1:100` };
        }
      }

      // 6. STITCH COLLINEAR WALL SEGMENTS & RECORD CANDIDATE OPENING GAPS (0.55m .. 2.85m)
      const stitchWithOpenings = (segs, isHoriz) => {
        const tolS = Math.max(3, Math.round(0.14 / mPerPx));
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
            if (gapM >= 0.55 && gapM <= 2.85) {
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
              cur.p2 = nxt.p2;
              cur.thickPx = Math.max(cur.thickPx, nxt.thickPx);
            } else if (gapM < 0.55) {
              cur.p2 = Math.max(cur.p2, nxt.p2);
              cur.thickPx = Math.max(cur.thickPx, nxt.thickPx);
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
      if (!bg.isPdf) {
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
      return { rawWalls, stairBoxes, rawHLines, rawVLines, mPerPx };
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
    }
    if (resPipe.error) throw new Error(resPipe.error);

    const { rawWalls, stairBoxes, rawHLines, rawVLines } = resPipe;
    const mPerPx = curMPerPx;
    const minPX = Math.min(...rawWalls.map(s => s.isDiag ? Math.min(s.ax, s.bx) : (s.isHoriz ? s.p1 : s.sc)));
    const maxPX = Math.max(...rawWalls.map(s => s.isDiag ? Math.max(s.ax, s.bx) : (s.isHoriz ? s.p2 : s.sc)));
    const minPY = Math.min(...rawWalls.map(s => s.isDiag ? Math.min(s.ay, s.by) : (s.isHoriz ? s.sc : s.p1)));
    const maxPY = Math.max(...rawWalls.map(s => s.isDiag ? Math.max(s.ay, s.by) : (s.isHoriz ? s.sc : s.p2)));

    const r5 = v => +(Math.round(v * 20) / 20).toFixed(2);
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
      const horizMain = sw >= sh;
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

    // Build initial Wall objects with REAL MEASURED THICKNESS
    const wallObjs = [];
    const rawOpenQueue = [];
    for (const rw of rawWalls) {
      const x1 = rw.isDiag ? toWX(rw.ax) : (rw.isHoriz ? toWX(rw.p1) : toWX(rw.sc));
      const y1 = rw.isDiag ? toWY(rw.ay) : (rw.isHoriz ? toWY(rw.sc) : toWY(rw.p2));
      const x2 = rw.isDiag ? toWX(rw.bx) : (rw.isHoriz ? toWX(rw.p2) : toWX(rw.sc));
      const y2 = rw.isDiag ? toWY(rw.by) : (rw.isHoriz ? toWY(rw.sc) : toWY(rw.p1));
      const len = Math.hypot(x2 - x1, y2 - y1);
      if (len < 0.40) continue;
      const measThick = +Utils.clamp(rw.thickPx * mPerPx, 0.08, 0.75).toFixed(2);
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

    // Snap wall endpoints to nearby perpendicular walls / corners (<= 0.38m) so envelope is watertight!
    const snapTol = 0.38;
    for (const w of wallObjs) {
      for (const endIdx of [1, 2]) {
        const ex = endIdx === 1 ? w.x1 : w.x2, ey = endIdx === 1 ? w.y1 : w.y2;
        let best = null;
        for (const o of wallObjs) {
          if (o.id === w.id) continue;
          const pr = Utils.projectPointOnSegment(ex, ey, o.x1, o.y1, o.x2, o.y2);
          if (pr.dist <= snapTol && (!best || pr.dist < best.dist)) best = pr;
        }
        if (best) {
          if (endIdx === 1) { w.x1 = +best.x.toFixed(3); w.y1 = +best.y.toFixed(3); }
          else { w.x2 = +best.x.toFixed(3); w.y2 = +best.y.toFixed(3); }
        }
      }
    }

    // 6b. CONNECTED-COMPONENT MAIN BUILDING FILTER (Eliminates cartiglio walls & floating sheet borders!)
    const nW = wallObjs.length;
    const adj = Array.from({ length: nW }, () => []);
    for (let i = 0; i < nW; i++) {
      const wi = wallObjs[i];
      for (let j = i + 1; j < nW; j++) {
        const wj = wallObjs[j];
        const dMin = Math.min(
          Utils.projectPointOnSegment(wi.x1, wi.y1, wj.x1, wj.y1, wj.x2, wj.y2).dist,
          Utils.projectPointOnSegment(wi.x2, wi.y2, wj.x1, wj.y1, wj.x2, wj.y2).dist,
          Utils.projectPointOnSegment(wj.x1, wj.y1, wi.x1, wi.y1, wi.x2, wi.y2).dist,
          Utils.projectPointOnSegment(wj.x2, wj.y2, wi.x1, wi.y1, wi.x2, wi.y2).dist
        );
        if (dMin <= 0.50) { adj[i].push(j); adj[j].push(i); }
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
    for (const cp of comps) {
      if (cp.cid === comps[0].cid || (cp.cnt >= 3 && cp.totL >= mainL * 0.25)) {
        for (const m of cp.members) keepIdx.add(m);
      }
    }
    const keptWalls = wallObjs.filter((w, idx) => keepIdx.has(idx) && Utils.wallVec(w).len >= 0.40);
    const keptSet = new Set(keptWalls.map(w => w.id));
    wallObjs.length = 0; wallObjs.push(...keptWalls);
    const validOps = rawOpenQueue.filter(o => keptSet.has(o.hostWallId));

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
        } else if (!inStair && area <= 16) {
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

      if (touchesBal && touchesExt && !touchesInt && w._measThick <= 0.24) {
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
    wallObjs.forEach((w, idx) => { w.wallCode = `1.${idx + 1}`; });

    // 8b. AUTOMATIC FACADE-ATTACHED BALCONY DETECTOR (Catches thin 1px / open / scan-broken balconies on exterior facades!)
    const facadeBalconyBoxes = [];
    let autoBalconiesCount = 0;
    (() => {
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
    const finalRooms = wallsOnly ? [] : roomsOut;

    const st = ProjectStore.state;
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
    WebGL3D.setWallLabels(false);
    WebGL3D.setOpeningLabels(false);
    WebGL3D.setRoomLabels(false);
    ProjectStore.bindRoomVerticesToWalls(true);
    ProjectStore.emit("cadastral_vectorize");
    WebGL3D.setFloor2DSheet(true);
    Plan2D.syncBgUi();
    Plan2D.fitView();
    WebGL3D.resetCamera();
    return { walls: wallObjs.length, openings: finalOpenings.length, rooms: finalRooms.length, stairs: stairObjs.length, balconies: autoBalconiesCount, heightM: stH, docfaMatched: docfaWorldTexts.length, autoRescaledMsg };
  }

  // STEP 2: Detect openings (doors, windows, French doors) along EXISTING walls (both auto & manually drawn!)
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
    const gray = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) {
      const di = i * 4;
      gray[i] = Math.round(imgData[di]*0.299 + imgData[di+1]*0.587 + imgData[di+2]*0.114);
    }
    const bgLeft = bg.x - wWorld / 2, bgTop = bg.y + hWorld / 2;
    const radRot = (bg.rotDeg || 0) * Math.PI / 180;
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

    // Build exterior vs interior occupancy grid from existing walls so openings know whether a wall separates two rooms or faces outside!
    const xsW = st.walls.flatMap(w => [w.x1, w.x2]), ysW = st.walls.flatMap(w => [w.y1, w.y2]);
    const gMinX = Math.min(...xsW) - 1.0, gMaxX = Math.max(...xsW) + 1.0;
    const gMinY = Math.min(...ysW) - 1.0, gMaxY = Math.max(...ysW) + 1.0;
    const gCell = 0.15;
    const occW = Math.min(300, Math.max(16, Math.ceil((gMaxX - gMinX) / gCell)));
    const occH = Math.min(300, Math.max(16, Math.ceil((gMaxY - gMinY) / gCell)));
    const occ = new Uint8Array(occW * occH); // 0=interior, 1=wall, 2=exterior
    const toOx = x => Utils.clamp(Math.floor((x - gMinX) / gCell), 0, occW - 1);
    const toOy = y => Utils.clamp(Math.floor((y - gMinY) / gCell), 0, occH - 1);
    for (const w of st.walls) {
      const v = Utils.wallVec(w), cs = -w.innerSide * (w.thickness * 0.5);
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
    for (let x = 0; x < occW; x++) { if (occ[x] === 0) { occ[x] = 2; qExt.push(x, 0); } if (occ[(occH-1)*occW+x] === 0) { occ[(occH-1)*occW+x] = 2; qExt.push(x, occH-1); } }
    for (let y = 0; y < occH; y++) { if (occ[y*occW] === 0) { occ[y*occW] = 2; qExt.push(0, y); } if (occ[y*occW+occW-1] === 0) { occ[y*occW+occW-1] = 2; qExt.push(occW-1, y); } }
    for (let qi = 0; qi < qExt.length; qi += 2) {
      const x = qExt[qi], y = qExt[qi+1];
      for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && nx < occW && ny >= 0 && ny < occH && occ[ny * occW + nx] === 0) { occ[ny * occW + nx] = 2; qExt.push(nx, ny); }
      }
    }
    const isPointExterior = (wx, wy) => occ[toOy(wy) * occW + toOx(wx)] === 2;

    const r5 = v => +(Math.round(v * 20) / 20).toFixed(2);
    const newOpenings = [];
    for (const w of st.walls) {
      if (w.wallType === "parapet") continue;
      const v = Utils.wallVec(w);
      if (v.len < 0.85) continue;
      const stepM = 0.04;
      const nSteps = Math.floor(v.len / stepM);
      if (nSteps < 18) continue;
      const prof = new Float32Array(nSteps + 1);
      const centerShift = -w.innerSide * (w.thickness * 0.5);
      for (let i = 0; i <= nSteps; i++) {
        const d = i * stepM;
        const bx = w.x1 + v.ux * d + v.nx * centerShift;
        const by = w.y1 + v.uy * d + v.ny * centerShift;
        let sumG = 0, cntG = 0;
        for (const offN of [-0.04, 0, 0.04]) {
          const pt = worldToBgPx(bx + v.nx * offN, by + v.ny * offN);
          if (pt.px >= 0 && pt.px < W && pt.py >= 0 && pt.py < H) {
            sumG += gray[pt.py * W + pt.px];
            cntG++;
          }
        }
        prof[i] = cntG ? (sumG / cntG) : 255;
      }
      const sortedG = Array.from(prof).sort((a, b) => a - b);
      const masonryInk = sortedG[Math.floor(sortedG.length * 0.25)];
      const paperBg = sortedG[Math.floor(sortedG.length * 0.85)];
      if (paperBg - masonryInk < 28) continue;
      const openThresh = masonryInk + (paperBg - masonryInk) * 0.56;

      let runStart = null;
      for (let i = 1; i < nSteps; i++) {
        const isOpen = prof[i] > openThresh;
        if (isOpen && runStart === null) runStart = i;
        else if ((!isOpen || i === nSteps - 1) && runStart !== null) {
          const iEnd = isOpen ? i : (i - 1);
          const d0 = runStart * stepM, d1 = iEnd * stepM, wOp = r5(d1 - d0);
          if (wOp >= 0.65 && wOp <= 1.60 && d0 >= 0.15 && (v.len - d1) >= 0.15) {
            const exists = (st.openings || []).some(o => o.hostWallId === w.id && Math.abs(o.distanceFromStart - d0) < 0.45);
            if (!exists) {
              const midA = (d0 + d1) * 0.5;
              const cx = w.x1 + v.ux * midA + v.nx * centerShift;
              const cy = w.y1 + v.uy * midA + v.ny * centerShift;
              const probeD = w.thickness * 0.5 + 0.45;
              const extPos = isPointExterior(cx + v.nx * probeD, cy + v.ny * probeD);
              const extNeg = isPointExterior(cx - v.nx * probeD, cy - v.ny * probeD);
              if (extPos && extNeg) { runStart = null; continue; }
              const facesOutside = (extPos !== extNeg);
              const k = facesOutside ? (wOp >= 1.25 ? "french_door" : "window") : "door";
              const pref = k === "door" ? "P" : (k === "french_door" ? "PF" : "F");
              const cnt = st.openings.filter(o => o.kind === k).length + newOpenings.filter(o => o.kind === k).length + 1;
              newOpenings.push({
                id: Utils.uid("op"), globalId: Utils.ifcGuid(),
                ifcClass: k === "door" ? "IfcDoor" : "IfcWindow",
                kind: k, code: `${pref}${cnt}`, isEntrance: false,
                hostWallId: w.id,
                distanceFromStart: Utils.clamp(r5(d0), 0.05, Math.max(0.05, v.len - wOp - 0.05)),
                width: wOp,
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
    if (newOpenings.length) {
      ProjectStore.snapshot();
      st.openings.push(...newOpenings);
      if (st.layers) {
        st.layers.QUOTE_UNI = false;
        st.layers.QUOTE_OGGETTI = false;
        st.layers.ABACHI_2D = false;
      }
      WebGL3D.setWallLabels(false);
      WebGL3D.setOpeningLabels(false);
      WebGL3D.setRoomLabels(false);
      ProjectStore.emit("cadastral_openings");
    }
    return { openings: newOpenings.length };
  }

  // STEP 3: Detect all enclosed rooms (including L-shaped & angled/oblique wings!) by tracing exact region boundary polygons
  function detectRoomsFromExistingWalls() {
    const st = ProjectStore.state;
    if (!st.walls || st.walls.length < 3) throw new Error("Servono almeno 3 muri per rilevare un vano!");
    const xs = st.walls.flatMap(w => [w.x1, w.x2]), ys = st.walls.flatMap(w => [w.y1, w.y2]);
    const minX = Math.min(...xs) - 1.0, maxX = Math.max(...xs) + 1.0;
    const minY = Math.min(...ys) - 1.0, maxY = Math.max(...ys) + 1.0;
    const cell = 0.12;
    const gw = Math.min(360, Math.max(16, Math.ceil((maxX - minX) / cell)));
    const gh = Math.min(360, Math.max(16, Math.ceil((maxY - minY) / cell)));
    const grid = new Uint8Array(gw * gh);
    const toGx = x => Utils.clamp(Math.floor((x - minX) / cell), 0, gw - 1);
    const toGy = y => Utils.clamp(Math.floor((y - minY) / cell), 0, gh - 1);

    for (const w of st.walls) {
      const v = Utils.wallVec(w);
      const centerShift = -w.innerSide * (w.thickness * 0.5);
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
      while (safety++ < 4000) {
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

    const detectedRooms = [];
    let markId = 3;
    for (let gy = 1; gy < gh - 1; gy++) {
      for (let gx = 1; gx < gw - 1; gx++) {
        if (grid[gy * gw + gx] !== 0) continue;
        const comp = flood(gx, gy, markId++);
        const area = comp.cnt * cell * cell;
        if (area < 0.85 || area > 260) continue;
        const inStair = (st.stairs || []).some(sr => Math.abs(comp.cx - sr.x) <= sr.L * 0.55 && Math.abs(comp.cy - sr.y) <= sr.P * 0.55)
          || stairBoxes.some(sb => comp.cx >= sb.minX && comp.cx <= sb.maxX && comp.cy >= sb.minY && comp.cy <= sb.maxY);
        if (inStair) continue;

        const poly = traceRegionBoundary(comp.mark) || Utils.detectRoomPolygonAt(comp.cx, comp.cy, st.walls);
        if (!poly || poly.length < 3) continue;
        const pm = Utils.polygonMetrics(poly);
        if (pm.area < 0.80) continue;
        const rn = detectedRooms.length + 1;
        detectedRooms.push({
          id: Utils.uid("rm"), globalId: Utils.ifcGuid(), ifcClass: "IfcSpace",
          code: `VANO ${String(rn).padStart(2, "0")}`,
          use: pm.area < 5.5 ? "Bagno / Disimp." : "Locale",
          isExternal: false,
          floorMat: pm.area < 5.5 ? "ceramica" : "parquet",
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

  return { decodeCCITTG4, extractImageFromPDF, scanCadastralMetadataFromImage, vectorizeFromBgPlan, detectOpeningsOnExistingWalls, detectRoomsFromExistingWalls };
})();

/* ============================================================================
   MODULE 15: DXF / DWG IMPORTER (100% OFFLINE — WALLS, OPENINGS, ROOMS & CATALOG OBJECTS)
   ============================================================================ */
