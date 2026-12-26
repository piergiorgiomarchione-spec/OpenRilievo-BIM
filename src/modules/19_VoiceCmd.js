const VoiceCmd = (() => {
  let recog = null, listening = false, cloudVoiceAllowed = false, pendingOffline = null;
  const SpeechRec = (typeof window !== "undefined") ? (window.SpeechRecognition || window.webkitSpeechRecognition || null) : null;

  const IT_SMALL = {
    "zero": 0, "uno": 1, "un": 1, "una": 1, "due": 2, "tre": 3, "quattro": 4, "cinque": 5,
    "sei": 6, "sette": 7, "otto": 8, "nove": 9, "dieci": 10, "undici": 11, "dodici": 12,
    "tredici": 13, "quattordici": 14, "quindici": 15, "sedici": 16, "diciassette": 17,
    "diciotto": 18, "diciannove": 19
  };
  const IT_TENS = {
    "venti": 20, "trenta": 30, "quaranta": 40, "cinquanta": 50,
    "sessanta": 60, "settanta": 70, "ottanta": 80, "novanta": 90
  };
  const IT_UNITS = { ...IT_SMALL, ...IT_TENS, "cento": 100, "mille": 1000 };

  function parseItalianNumberWord(word) {
    if (!word) return NaN;
    let w = String(word).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (!/^[a-z]+$/.test(w)) return NaN;
    if (w === "un" || w === "una") return NaN;
    if (Object.prototype.hasOwnProperty.call(IT_SMALL, w)) return IT_SMALL[w];
    if (Object.prototype.hasOwnProperty.call(IT_TENS, w)) return IT_TENS[w];
    if (w === "cento") return 100;
    if (w === "mille") return 1000;
    let total = 0, rest = w.replace(/cent(?=ott)/, "cento");
    const mMil = rest.match(/^(.*)mila(.*)$/);
    if (mMil) {
      const pre = mMil[1] ? parseItalianNumberWord(mMil[1]) : 1;
      if (!Number.isFinite(pre) || pre < 1) return NaN;
      total += pre * 1000;
      rest = mMil[2];
      if (!rest) return total;
    } else if (rest.startsWith("mille")) {
      total += 1000;
      rest = rest.slice(5);
      if (!rest) return total;
    }
    const mCen = rest.match(/^(.*)cento(.*)$/);
    if (mCen) {
      const pre = mCen[1] ? (mCen[1] === "un" ? 1 : parseItalianNumberWord(mCen[1])) : 1;
      if (!Number.isFinite(pre) || pre < 1 || pre > 9) return NaN;
      total += pre * 100;
      rest = mCen[2];
      if (!rest) return total;
    }
    if (Object.prototype.hasOwnProperty.call(IT_SMALL, rest) && rest !== "un" && rest !== "una") return total + IT_SMALL[rest];
    if (Object.prototype.hasOwnProperty.call(IT_TENS, rest)) return total + IT_TENS[rest];
    for (const [tk, tv] of Object.entries(IT_TENS)) {
      const stem = tk.slice(0, -1);
      if (rest.startsWith(tk)) {
        const u = rest.slice(tk.length);
        if (Object.prototype.hasOwnProperty.call(IT_SMALL, u) && IT_SMALL[u] >= 1 && IT_SMALL[u] <= 9) return total + tv + IT_SMALL[u];
      } else if (rest.startsWith(stem)) {
        const u = rest.slice(stem.length);
        if (u === "uno" || u === "otto") return total + tv + IT_SMALL[u];
      }
    }
    return NaN;
  }

  function parseSpokenNumberToken(tok) {
    if (tok === undefined || tok === null) return NaN;
    const t = String(tok).trim().toLowerCase();
    const wv = parseItalianNumberWord(t);
    if (Number.isFinite(wv)) return wv;
    return /^[+-]?\d+(?:[.,]\d+)?$/.test(t) ? Number(t.replace(",", ".")) : NaN;
  }

  // Conservative normalization of the short technical vocabulary. Do not edit
  // unknown words or infer missing measurements from acoustically similar words.
  function normalizeSpokenItalian(raw) {
    let s = String(raw || "").toLowerCase().trim().replace(/[’'`]/g,"'");
    // Only exact domain terms and explicit colloquial constructions. No fuzzy
    // rewriting of arbitrary speech, numbers, wall references or unsupported objects.
    s=s.replace(/^per favore[, ]+|^(?:mi puoi|potresti|puoi|vorrei(?: che tu)?|per cortesia)\s+/, "")
       .replace(/^(?:mi\s+)?(?:realizza|costruisci|rileva|disegni|creami|disegnami|tracciami|traccia)\b/, "disegna")
       .replace(/^(?:mi\s+)?(?:posiziona|colloca|installa|inseriscimi|aggiungimi|metti)\b/, "inserisci")
       .replace(/\bparede\b/g,"parete")
       .replace(/\b(?:porta[ -]+finestra|porta balcone|porta del balcone)\b/g,"portafinestra")
       .replace(/\b(?:parete|muro) (?:divisori[oa]|di divisione)\b|\btramezzatura\b/g,"tramezzo")
       .replace(/\b(?:muratura|parete|muro) (?:perimetrale|di facciata)\b/g,"parete esterna")
       .replace(/\b(?:parete|muro)\s+(?:identificativ[oa]|codice|n[.°º])\s*/g,"parete numero ")
       .replace(/\b(?:vano|stanza|locale)\s+(?:numero|n[.°º])\s*/g,"vano ")
       .replace(/\b(?:camera da letto|camera matrimoniale|camera singola)\b/g,"camera")
       .replace(/\b(?:servizio igienico|locale bagno)\b/g,"bagno")
       .replace(/\b(?:porta a scrigno|porta a scomparsa)\b/g,"porta scorrevole")
       .replace(/\b(?:portoncino blindato|portoncino d'ingresso|portoncino di ingresso|porta d'ingresso)\b/g,"porta ingresso")
       .replace(/\b(?:infisso a vasistas|finestra a ribalta|finestra a vasistas)\b/g,"finestra vasistas")
       .replace(/\b(?:finestra a battente|finestra ad anta)\b/g,"finestra battente")
       .replace(/\b(?:doppia anta|doppio battente)\b/g,"due ante")
       .replace(/\b(?:anta singola|battente singolo)\b/g,"una anta")
       .replace(/\b(?:quota (?:del )?davanzale|altezza (?:del )?davanzale|quota (?:del )?parapetto|altezza (?:del )?parapetto|distanza da terra|distanza dal pavimento)\b/g,"parapetto")
       .replace(/\b(?:presa|prese) (?:di corrente|elettric[ae])\b/g, m=>m.startsWith("prese")?"prese":"presa")
       .replace(/\b(?:ventilconvettore|ventilconvettori|fan coil|fan-coil)\b/g,"fancoil")
       .replace(/\bkilowatt\b|\bchilowatt\b/g,"kw")
       .replace(/\bb\.?\s*t\.?\s*u\.?\b/g,"btu")
       .replace(/\b(?:centralino elettrico|quadro di distribuzione|quadro elettrico|q\.?\s*e\.?)\b/g,"quadro")
       .replace(/\b(?:lampada a parete|lampada da parete|luce a parete)\b/g,"punto luce")
       .replace(/\b(?:plafoniera|plafoniere) (?:a|al) soffitto\b/g,"luce soffitto")
       .replace(/\b(?:wc|w\s*\.\s*c\.?|vater|vaso sanitario)\b/g,"wc");
    // Recognizers sometimes separate Italian compound cardinals: due cento
    // dieci, cento quaranta, trenta due. Only combine legal number forms.
    s=s.replace(/\bcent(?=ott)/g, "cento");
    // Thousand groups for equipment ratings ("dodici mila BTU") are legal,
    // but no implicit addition of arbitrary adjacent numeric words.
    s=s.replace(/\b([a-zàèéìòù]+)\s+mila\b/g,(whole,a)=>{const n=parseItalianNumberWord(a);return Number.isInteger(n)&&n>=1&&n<=99?String(n*1000):whole;});
    s=s.replace(/\bcento\s+e\s+(?=[a-zàèéìòù]+\b)/g,(m,offset,full)=>Number.isFinite(parseItalianNumberWord(full.slice(offset+m.length).match(/^[a-zàèéìòù]+/)?.[0]))?"cento ":m);
    const cardinalWords = [...Object.keys(IT_SMALL), ...Object.keys(IT_TENS)].filter(w=>!['un','una'].includes(w)).join('|');
    const token = '(?:'+cardinalWords+')';
    s = s.replace(new RegExp('\\b(?:'+token+'\\s+)?cento(?:\\s+'+token+')?(?:\\s+'+token+')?\\b','g'), phrase=>{
      const a=phrase.split(/\s+/), at=a.indexOf('cento');
      if(at>1 || at===1 && !(IT_SMALL[a[0]]>=1&&IT_SMALL[a[0]]<=9))return phrase;
      let out=(at===1?IT_SMALL[a[0]]:1)*100;
      const tail=a.slice(at+1);
      if(tail.length===1 && Object.hasOwn(IT_UNITS,tail[0]))out+=IT_UNITS[tail[0]];
      else if(tail.length===2 && Object.hasOwn(IT_TENS,tail[0])&&IT_SMALL[tail[1]]>=1&&IT_SMALL[tail[1]]<=9)out+=IT_TENS[tail[0]]+IT_SMALL[tail[1]];
      else if(tail.length)return phrase;
      return String(out);
    });
    s = s.replace(new RegExp('\\b('+Object.keys(IT_TENS).join('|')+')\\s+('+Object.keys(IT_SMALL).filter(w=>IT_SMALL[w]>=1&&IT_SMALL[w]<=9&&!['un','una'].includes(w)).join('|')+')\\b','g'),(_,a,b)=>String(IT_TENS[a]+IT_SMALL[b]));
    s = s.replace(/\b(?:un|una)\s+(metr[io]|cm|centimetr[io]|battent[ei]|ant[ae])\b/g, "1 $1");
    s = s.replace(/\buna\s+(ant[ae])\b/g, "1 $1");
    s = s.replace(/[a-zàèéìòù]+/g, (tok) => {
      const v = parseItalianNumberWord(tok);
      return Number.isFinite(v) ? String(v) : tok;
    });
    // Digit-by-digit decimals ("quattro virgola tre due") are not two dimensions.
    s=s.replace(/(\d+)\s*(virgola|punto|[.,])\s*((?:\d\s+)+\d)(?!\d|\s*[.,])/g,(_,a,sep,b)=>a+(sep==='virgola'||sep===','?',':'.')+b.replace(/\s+/g,''));
    s = s.replace(/\bvirgola\b/g, ",");
    s = s.replace(/(\d)\s+punto\s+(?=\d)/g,"$1.");
    s = s.replace(/(\d)\s*,\s*(\d)/g, "$1,$2");
    s = s.replace(/(\d)\s*\.\s*(\d)/g, "$1.$2");
    s = s.replace(/(\d+)\s*(?:metr[io]|m)?\s+e\s+mezz[oa]\b/g, (_, a) => `${a}.50 m`);
    s = s.replace(/\b(\d+)\s*(?:metr[io]|m)\s*(?:e\s*)?(\d{1,2})\s*(?:cm|centimetr[io])\b/g, (_, a, b) => `${a}.${b.padStart(2, "0")} m`);
    s = s.replace(/\b(\d+)\s*(?:metr[io]|m)\s+e\s+(\d{1,2})\b(?!\s*(?:cm|centimetr[io]|metr[io]|m)\b)/g, (_, a, b) => `${a}.${b.padStart(2, "0")} m`);
    // Retain meaningful labels; only strip conversational wrappers.
    s=s.replace(/^(?:per favore|perfavore|vorrei(?: che tu)?|puoi)\s+/, '').replace(/\s+(?:per favore|perfavore)$/,'');
    s=s.replace(/\b(?:attigu[oa]|confinante)\b/g,"adiacente")
       .replace(/^(?:(?:imposta|modifica|cambia)\s+)?lunghezza\s+(?:della\s+|del\s+)?(?:parete|muro)\s+(?:numero\s+)?(\d+[.,]\d+[a-z]?)\s*(?:a|di)?\s*/,"parete $1 lunghezza ")
       .replace(/\b(?:larghezza netta|luce netta)\b/g,"larghezza")
       .replace(/^(?:(?:imposta|modifica|cambia)\s+)?(larghezza|altezza)\s+(?:(?:della|del)\s+)?(?:porta\s+|finestra\s+)?(pf|p|f|a)\s*(\d+)\s*(?:a|di)?\s*/,"$2$3 $1 ")
       .replace(/\b(?:moltiplicato per|per)\b/g, "x").replace(/[×*∗]/g, "x").replace(/\s+/g," ").trim().replace(/[.!?]$/,"");
    // Two named orthogonal dimensions of a room are equivalent to a pair.
    // The label grammar preserves the values exactly, never estimates one from the other.
    if(/^(?:crea|disegna|aggiungi|nuov[ao])\s+(?:(?:un[ao]?|il|la)\s+)?(?:stanza|vano|locale|camera|soggiorno|bagno|cucina|corridoio|garage|autorimessa)\b/.test(s)){
      const val="(\\d+(?:[.,]\\d+)?\\s*(?:centimetr[io]|cm|metr[io]|m)?)";
      s=s.replace(new RegExp("\\b(?:larghezza|largo|larga|lunghezza|lungo|lunga)\\s*(?:di\\s*)?"+val+"\\s*(?:,?\\s*e\\s+)?(?:profondit[àa]|profond[oa]|larghezza|largo|larga)\\s*(?:di\\s*)?"+val+"\\b"),"$1 x $2");
    }
    return s;
  }

  // English commands: deterministic, offline, anchored grammar. Unrecognized phrases
  // never fall through to commands that would create default dimensions.
  const EN_SMALL = {zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19};
  const EN_TENS = {twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90};
  const EN_NUM = [...Object.keys(EN_SMALL), ...Object.keys(EN_TENS), "hundred", "thousand", "point"];
  function englishCardinal(tokens) {
    let total=0, part=0, stage="start";
    for (const word of tokens) {
      if(word==="and") { if(stage!=="hundred"&&stage!=="thousand")return null; continue; }
      if(Object.hasOwn(EN_SMALL,word)) {
        const n=EN_SMALL[word];
        if(stage==="unit"||stage==="tens"&&n>9)return null;
        part+=n; stage="unit";
      } else if(Object.hasOwn(EN_TENS,word)) {
        if(stage==="unit"||stage==="tens")return null;
        part+=EN_TENS[word];stage="tens";
      } else if(word==="hundred") {
        if(stage!=="unit"||part<1||part>9)return null;
        part*=100;stage="hundred";
      } else if(word==="thousand") {
        if(part<1||total||stage==="thousand")return null;
        total=part*1000;part=0;stage="thousand";
      } else return null;
    }
    return total+part;
  }
  function normalizeEnglishNumbers(text) {
    let s=String(text||"").toLowerCase().trim().replace(/[’‘]/g,"'");
    if(/\b(?:feet|foot|ft|inch(?:es)?|yards?|mm|millimet(?:er|re)s?)\b|\d\s*['"]|\d\s*,\s*\d/.test(s)) return null;
    // Homophones only in unambiguous numeric slots; never convert prose.
    s=s.replace(/\bfor(?=\s+(?:by|times|x)\b)/g,'four')
       .replace(/\b(by|times|x)\s+(?:to|too)(?=\s+(?:met(?:er|re)s?|centimet(?:er|re)s?|m|cm|on|height|high)\b|\s*$)/g,'$1 two')
       .replace(/\bpoint\s+(?:to|too)(?=\s|$)/g,'point two');
    s=s.replace(/([a-z])-(?=[a-z])/g,"$1 ")
       .replace(/\b(?:a|an)\s+(?=(?:met(?:er|re)s?|centimet(?:er|re)s?)\b)/g,"one ")
       .replace(/\bhalf\s+(?:a\s+)?met(?:er|re)\b/g,"0.5 m")
       .replace(/\bmet(?:er|re)s?\b/g,"m").replace(/\bcentimet(?:er|re)s?\b/g,"cm");
    // Wall identifiers are integer pairs, not lengths. "Wall one point
    // twelve" means 1.12; "wall 1 point two" is also accepted exactly.
    const wallPart="(?:\\d+|(?:"+[...Object.keys(EN_SMALL),...Object.keys(EN_TENS),"hundred","and"].join("|")+")(?:\\s+(?:"+[...Object.keys(EN_SMALL),...Object.keys(EN_TENS),"hundred","and"].join("|")+"))*)";
    const wallInt=x=>/^\d+$/.test(x)?+x:englishCardinal(x.split(/\s+/));
    s=s.replace(new RegExp("\\bwall(?:\\s+(?:number|code))?\\s+("+wallPart+")\\s+point\\s+("+wallPart+")(?:\\s+letter\\s+([a-z])\\b)?","g"),(all,a,b,letter)=>{const x=wallInt(a),y=wallInt(b);return Number.isInteger(x)&&Number.isInteger(y)?"wall "+x+"."+y+(letter||""):all;});
    // A numeric token on one side of the spoken decimal separator is legal.
    const digit=Object.keys(EN_SMALL).filter(k=>EN_SMALL[k]<=9).join("|");
    s=s.replace(new RegExp("(\\d+)\\s+point\\s+((?:[0-9]|"+digit+")(?:\\s+(?:[0-9]|"+digit+"))*)\\b","g"),(_,a,b)=>a+"."+b.split(/\s+/).map(x=>Object.hasOwn(EN_SMALL,x)?EN_SMALL[x]:x).join(""));
    s=s.replace(new RegExp("\\b("+Object.keys(EN_SMALL).join("|")+")\\s+point\\s+([0-9]+)\\b","g"),(_,a,b)=>EN_SMALL[a]+"."+b);
    const words=EN_NUM.join("|");
    // Handle a spoken mixed fraction before cardinal tokenization.
    s=s.replace(new RegExp(`\\b(${Object.keys(EN_SMALL).join("|")}|\\d+)\\s+and\\s+(?:a|one)\\s+half\\b`,"g"),(_,n)=>`${Object.hasOwn(EN_SMALL,n)?EN_SMALL[n]:n}.5`);
    let bad=false;
    const group=new RegExp(`\\b(?:${words})(?:\\s+(?:(?:${words})|and(?=\\s+(?:${words})\\b)))*\\b`,"g");
    s=s.replace(group, phrase => {
      const a=phrase.split(/\s+/),point=a.indexOf("point");
      const whole=englishCardinal(point>=0?a.slice(0,point):a);
      if(whole===null||point===0||point>=0&&(point===a.length-1||a.slice(point+1).some(w=>!Object.hasOwn(EN_SMALL,w)||EN_SMALL[w]>9))){bad=true;return phrase;}
      return String(whole)+(point>=0?"."+a.slice(point+1).map(w=>EN_SMALL[w]).join(""):"");
    });
    if(bad)return null;
    s=s.replace(/(\d)\s+point\s+(?=\d)/g,"$1.").replace(/(\d)\s*\.\s*(\d)/g,"$1.$2");
    s=s.replace(/\b(\d+)\s*m\s*(?:and\s*)?(\d{1,2})\s*cm\b/g,(_,a,b)=>a+"."+b.padStart(2,"0")+" m");
    return s.replace(/\b(?:by|times)\b|[×*∗]/g,"x").replace(/\s+/g," ").trim().replace(/[.!?]$/g,"");
  }
  function normalizeSpokenEnglish(raw) {
    const text=String(raw||"").toLowerCase().trim();
    if(/^(?:do\s+not|don['’]?t|never|avoid|without)\b|\b(?:do\s+not|don['’]?t|never)\s+(?:add|create|draw|delete|change|set|insert)\b/.test(text)) return "non modificare";
    const n=normalizeEnglishNumbers(text); if(!n)return null;
    const s=n.replace(/^(?:please\s+)/,"").replace(/\s+please$/,"")
      .replace(/^(?:lay out|survey|sketch|construct)\s+/,"draw ")
      .replace(/^(?:place|position|install)\s+/,"add ")
      .replace(/\b(?:partition wall|dividing wall)\b/g,"internal wall")
      .replace(/\b(?:perimeter wall|outside wall)\b/g,"external wall")
      .replace(/\b(?:glazed door|patio door|balcony door)\b/g,"french door")
      .replace(/\b(?:pocket door)\b/g,"sliding door")
      .replace(/\b(?:power socket|wall socket|electrical socket)(s?)\b/g,"socket$1")
      .replace(/\b(?:consumer unit|distribution board|switchboard)\b/g,"electrical panel")
      .replace(/\b(?:light switch)(es)?\b/g,"switch$1")
      .replace(/\b(?:wash hand basin|hand basin)\b/g,"washbasin")
      .replace(/\bwater closet\b/g,"toilet")
      .replace(/\bwall\s+(?:number|code)\s+/g,"wall ").replace(/(\bwall\s+\d+\.\d+)\s+letter\s+([a-z])\b/g,"$1$2");
    const mval="(\\d+(?:\\.\\d+)?\\s*(?:cm|m)?)", code="(\\d+\\.\\d+[a-z]?)";
    const match = pattern => s.match(new RegExp("^"+pattern+"$"));
    const create="(?:create|draw|make|add|insert|attach)\\s+(?:(?:a|an|the)\\s+)?";
    const wallRef="(?:on|in|to|along)\\s+(?:the\\s+)?wall\\s+"+code;
    const uses={room:"",bedroom:"camera",bathroom:"bagno","living room":"soggiorno",kitchen:"cucina",garage:"garage",corridor:"corridoio",study:"studio"};
    let m;
    // Common room constructions; optional number and height. Both dimensions required.
    m=match(create+"(living room|room|bedroom|bathroom|kitchen|garage|corridor|study)(?:\\s+(?:number\\s+)?(\\d+))?\\s+"+mval+"\\s*x\\s*"+mval+"(?:\\s+(?:height|high|ceiling height)\\s*(?:of|to)?\\s*"+mval+")?(?:\\s+(?:adjacent\\s+to|next\\s+to|on)\\s+(?:the\\s+)?wall\\s+"+code+")?");
    if(m)return `${/^(?:add|attach|insert)\b/.test(s)?"aggiungi":"crea"} stanza ${m[2]||""} ${m[3]} x ${m[4]} ${m[5]?"altezza "+m[5]:""} ${uses[m[1]]} ${m[6]?"su parete "+m[6]:""}`;
    m=match(create+"room\\s+(?:adjacent\\s+to|next\\s+to|on)\\s+(?:the\\s+)?wall\\s+"+code);
    if(m)return `aggiungi vano su parete ${m[1]}`;
    if(/^(?:add|attach|insert)\s+(?:(?:a|an|the)\s+)?(?:new\s+)?(?:adjacent\s+)?room$/.test(s)) return "aggiungi vano";
    m=match("(?:add|attach|insert)\\s+(?:(?:a|an|the)\\s+)?(?:adjacent\\s+)?room\\s+(?:on|to|along|next to)\\s+(?:the\\s+)?selected wall");
    if(m)return "aggiungi vano su parete selezionata";
    m=match("(?:add|attach|insert)\\s+(?:(?:a|an|the)\\s+)?(?:adjacent\\s+)?room\\s+(?:depth\\s+)?"+mval+"\\s*(?:deep)?\\s+(?:on|next to|adjacent to)\\s+(?:the\\s+)?wall\\s+"+code);
    if(m)return "aggiungi vano profondità "+m[1]+" su parete "+m[2];
    m=match(create+"(living room|room|bedroom|bathroom|kitchen|garage|corridor|study)\\s+(?:width|length)\\s*"+mval+"\\s+(?:and\\s+)?(?:depth|width)\\s*"+mval);
    if(m)return "crea stanza "+m[2]+" x "+m[3]+" "+uses[m[1]];
    const directions={north:"nord",south:"sud",east:"est",west:"ovest",left:"sinistra",right:"destra"};
    m=match(create+"(?:(interior|internal|partition|exterior|external)\\s+)?wall\\s+(?:of\\s+)?"+mval+"(?:\\s+(north|south|east|west|left|right))?");
    if(m)return `disegna ${/interior|internal|partition/.test(m[1]||"")?"tramezzo":"parete"} ${m[2]} ${directions[m[3]]||""}`;
    m=match("(?:set|change)\\s+(?:the\\s+)?wall\\s+"+code+"\\s+(?:length\\s+)?(?:to\\s+)?"+mval);
    if(m)return `parete ${m[1]} lunghezza ${m[2]}`;
    m=match("(?:set|change)\\s+(?:the\\s+)?(?:thickness\\s+(?:of\\s+)?wall|wall)\\s+"+code+"\\s+(?:thickness\\s+)?(?:to\\s+)?"+mval);
    if(m&&/thickness/.test(s))return `spessore parete ${m[1]} ${m[2]}`;
    m=match("(?:set|change)\\s+(?:(?:the\\s+)?(?:room|ceiling|floor|apartment)\\s+)?height\\s+(?:to\\s+)?"+mval);
    if(m)return `altezza appartamento ${m[1]}`;
    m=match("(?:set|change)\\s+(?:the\\s+)?room\\s+(\\d+)\\s+height\\s+(?:to\\s+)?"+mval);
    if(m)return `altezza stanza ${m[1]} ${m[2]}`;
    m=match("(?:set|change)\\s+(?:the\\s+)?(width|height)\\s+of\\s+(?:window|door|opening)\\s+(pf|p|f|a)\\s*(\\d+)\\s+(?:to\\s+)?"+mval);
    if(m)return m[2]+m[3]+" "+(m[1]==="width"?"larghezza":"altezza")+" "+m[4];
    // English commands require explicit opening dimensions and wall code.
    const openings={"front door":"porta ingresso","entrance door":"porta ingresso","sliding door":"porta scorrevole","french door":"portafinestra",door:"porta",window:"finestra","fixed window":"finestra fissa",opening:"varco"};
    m=match("(?:(?:add|create|insert|draw)\\s+(?:(?:a|an|the)\\s+)?)?(front door|entrance door|sliding door|french door|fixed window|door|window|opening)\\s+"+mval+"\\s*x\\s*"+mval+"\\s+"+wallRef+"(?:\\s+(?:sill height|sill|from floor|above floor)\\s+"+mval+")?");
    if(m)return `aggiungi ${openings[m[1]]} ${m[2]} x ${m[3]} su parete ${m[4]} ${m[5]?"parapetto "+m[5]:""}`;
    m=match(create+"(front door|entrance door|sliding door|french door|fixed window|door|window|opening)\\s+(?:width|wide)\\s*"+mval+"\\s+(?:and\\s+)?(?:height|high)\\s*"+mval+"\\s+"+wallRef+"(?:\\s+(?:sill height|sill)\\s+"+mval+")?");
    if(m)return "aggiungi "+openings[m[1]]+" "+m[2]+" x "+m[3]+" su parete "+m[4]+(m[5]?" parapetto "+m[5]:"");
    m=match(create+"(front door|entrance door|sliding door|french door|fixed window|door|window|opening)\\s+"+mval+"\\s*x\\s*"+mval+"\\s+"+wallRef+"\\s+"+mval+"\\s+from\\s+(?:the\\s+)?(?:left|start)");
    if(m)return "aggiungi "+openings[m[1]]+" "+m[2]+" x "+m[3]+" su parete "+m[4]+" distanza sx "+m[5];
    const furniture={sofa:"divano",couch:"divano",armchair:"poltrona",bed:"letto",desk:"scrivania",table:"tavolo",wardrobe:"armadio",rug:"tappeto",plant:"pianta",shower:"doccia",toilet:"wc",bidet:"bidet",sink:"lavabo",washbasin:"lavabo","tv unit":"mobile tv"};
    m=match(create+"(sofa|couch|armchair|bed|desk|table|wardrobe|rug|plant|shower|toilet|bidet|sink|washbasin|tv unit)");
    if(m)return `inserisci ${furniture[m[1]]}`;
    m=match(create+"(single|double|bunk) bed");if(m)return `inserisci letto ${{single:"singolo",double:"doppio",bunk:"castello"}[m[1]]}`;
    m=match(create+"(\\d+)\\s*(?:seater|seat)\\s+(?:sofa|couch)");if(m&&Number(m[1])>=1&&Number(m[1])<=3)return `inserisci divano ${m[1]} posti`;
    m=match(create+"(sofa|couch|armchair|bed|desk|table|wardrobe|rug|plant|shower|toilet|bidet|sink|washbasin|tv unit)\\s+in\\s+(?:the\\s+)?room\\s+(\\d+)");
    if(m)return "inserisci "+furniture[m[1]]+" in vano "+m[2];
    m=match(create+"(?:a\\s+)?(\\d+)\\s+(?:ceiling lights?|lights? on (?:the )?ceiling)(?:\\s+(?:spaced|spacing)\\s+"+mval+")?");
    if(m&&+m[1]>=1&&+m[1]<=12)return `aggiungi ${m[1]} luci soffitto ${m[2]?"distanti "+m[2]:""}`;
    const mep={"fan coil":"fancoil","fan coils":"fancoil",boiler:"caldaia",hydrant:"idrante",switch:"interruttore",switches:"interruttori",socket:"presa",sockets:"prese",outlet:"presa",outlets:"prese","power outlet":"presa","power outlets":"prese",radiator:"termosifone",radiators:"termosifoni","wall light":"punto luce","wall lights":"punto luce","fire extinguisher":"estintore","electrical panel":"quadro","air conditioner":"clima","emergency light":"luce emergenza"};
    m=match(create+"(?:(\\d+)\\s+)?(power outlets?|wall lights?|fire extinguisher|electrical panel|air conditioner|emergency light|fan coils?|boiler|hydrant|switch(?:es)?|sockets?|outlets?|radiators?)\\s+"+wallRef);
    if(m&&(!m[1]||+m[1]>=1&&+m[1]<=8))return `aggiungi ${m[1]||1} ${mep[m[2]]} su parete ${m[3]}`;
    m=match(create+"(radiator)\\s+(?:with\\s+)?(\\d+)\\s+(?:sections|elements)\\s+"+wallRef);
    if(m&&+m[2]>=2&&+m[2]<=30)return "aggiungi termosifone "+m[2]+" elementi su parete "+m[3];
    m=match(create+"(electrical panel)\\s+(?:with\\s+)?(\\d+)\\s+modules\\s+"+wallRef);
    if(m&&+m[2]>=3&&+m[2]<=48)return "aggiungi quadro "+m[2]+" moduli su parete "+m[3];
    m=match(create+"(air conditioner|fan coil)\\s+(\\d+(?:\\.\\d+)?)\\s+(kw|btu)\\s+"+wallRef);
    if(m)return "aggiungi "+mep[m[1]]+" "+m[2]+" "+m[3]+" su parete "+m[4];
    // Existing parser handles singular wall-light command consistently.
    m=match("(?:set|change)\\s+(?:the\\s+)?(?:flooring|floor material)\\s+(?:to\\s+)?(parquet|wood|ceramic|tile|marble|terracotta)(?:\\s+in\\s+room\\s+(\\d+))?");
    if(m)return `pavimento in ${{parquet:"parquet",wood:"legno",ceramic:"ceramica",tile:"ceramica",marble:"marmo",terracotta:"cotto"}[m[1]]} ${m[2]?"vano "+m[2]:""}`;
    m=match("(?:rename|name)\\s+room\\s+(\\d+)\\s+(?:to|as)\\s+(living room|bedroom|bathroom|kitchen|garage|corridor|study)");
    if(m)return `rinomina vano ${m[1]} ${uses[m[2]]}`;
    m=match("(?:open|show|switch to|go to)\\s+(?:the\\s+)?(2d|3d|schedules)(?:\\s+view)?");if(m)return `passa al ${{"2d":"2d","3d":"3d",schedules:"abachi"}[m[1]]}`;
    m=match("(?:export|download)\\s+(ifc|dxf|gbxml|thermal ifc|pdf)");if(m)return `esporta ${m[1]==="thermal ifc"?"ifc termico":m[1]}`;
    m=match("(?:set|orient|rotate)\\s+north\\s+(?:to\\s+)?(\\d+(?:\\.\\d+)?)(?:\\s+degrees?)?");if(m)return `imposta nord ${m[1]}`;
    m=match("(?:add|create)\\s+(?:a\\s+)?(?:new\\s+)?floor");if(m)return "aggiungi piano";
    m=match("(?:go to|switch to)\\s+(?:the\\s+)?(?:floor\\s+(\\d+)|ground floor)");if(m)return `vai al piano ${m[1]||"terra"}`;
    m=match("(?:catalog|catalogue)\\s+(\\d{1,3})");if(m)return `catalogo ${m[1]}`;
    const actions={undo:"annulla",redo:"ripeti",save:"salva","save project":"salva progetto","fit view":"centra","center view":"centra","centre view":"centra","close room":"chiudi vano"};
    return actions[s]||null;
  }

  function toMeters(valStr, forceCmThreshold = 25, explicitUnit = "") {
    const n = parseSpokenNumberToken(valStr);
    if (!Number.isFinite(n)) return 0;
    if (explicitUnit === "cm") return +(n / 100).toFixed(3);
    if (explicitUnit === "m") return +n.toFixed(3);
    return n >= forceCmThreshold ? +(n / 100).toFixed(3) : +n.toFixed(3);
  }

  // Extract the pair before interpreting an optional room number.
  function dimensionPair(s, threshold) {
    const m = s.match(/(?<![\d.,])(\d+(?:[.,]\d+)?)\s*(centimetr[io]|cm|metr[io]|m)?\s*x\s*(\d+(?:[.,]\d+)?)\s*(centimetr[io]|cm|metr[io]|m)?\b(?![\d.,])/);
    if (!m) return null;
    const unit = u => u ? (u.startsWith("c") ? "cm" : "m") : "";
    const a = unit(m[2]), b = unit(m[4]);
    return { text: m[0], width: toMeters(m[1], threshold, a || b), height: toMeters(m[3], threshold, b || a) };
  }

  function showCommand(input, text) {
    if (!input) return;
    input.value = text;
    if (typeof input.setSelectionRange === "function") input.setSelectionRange(text.length, text.length);
    input.scrollLeft = input.scrollWidth;
  }

  function parseStrictMeasure(segment, forceCmThreshold = 25) {
    const seg = String(segment || "").trim();
    if(/(?:^|\s)-\s*\d/.test(seg))return {ok:false,reason:"negative_dimension",raw:seg};
    if(/\d\s*(?:mm|millimetr[io]|piedi|pollic[ie]|ft|inches?)\b/i.test(seg))return {ok:false,reason:"unsupported_unit",raw:seg};
    if (/\d\s*[,\.]{2,}\s*\d|\d+[,\.]\d+[,\.]\d+/.test(seg)) {
      return { ok: false, reason: "malformed_separator", raw: seg };
    }
    if (/\b\d+\s*(?:metr[io]|m)\s*(?:e\s*)?\d{3,}\s*(?:cm|centimetr[io])?\b/.test(seg)) {
      return { ok: false, reason: "mixed_cm_overflow", raw: seg };
    }
    const matches = [...seg.matchAll(/(\d+(?:[,\.]\d+)?)\s*(cm|centimetr[io]|metr[io]|m)?\b/g)];
    if (!matches.length) return { ok: true, found: false, value: null };
    if (matches.length > 1) {
      return { ok: false, reason: "unresolved_numeric_tokens", tokens: matches.map(m => m[0].trim()), raw: seg };
    }
    const m = matches[0];
    const unitRaw = m[2] || "";
    const unit = unitRaw.startsWith("c") ? "cm" : (unitRaw ? "m" : "");
    const afterIdx = m.index + m[0].length;
    if (/^[,\.]/.test(seg.slice(afterIdx).trim()) || (m.index > 0 && /[,\.]$/.test(seg.slice(0, m.index).trim()))) {
      return { ok: false, reason: "dangling_separator", raw: seg };
    }
    const residue = (seg.slice(0, m.index) + " " + seg.slice(afterIdx)).trim();
    if (/\b(mezz[oa]|virgola|punto|cm|centimetr[io]|metr[io])\b/.test(residue)) {
      return { ok: false, reason: "unresolved_unit_or_word", residue, raw: seg };
    }
    const val = toMeters(m[1], forceCmThreshold, unit);
    if (!Number.isFinite(val) || val <= 0) return { ok: false, reason: "non_positive", raw: seg };
    return { ok: true, found: true, value: val, unit, matchedText: m[0].trim() };
  }

  function rejectUnresolvedPreview(rawTxt, detail) {
    const input = (typeof document !== "undefined") ? document.getElementById("cmdInput") : null;
    showCommand(input, rawTxt);
    Utils.toast(`⚠️ Misura incompleta o ambigua («${rawTxt}»): nessuna modifica applicata. Correggi l'anteprima e premi ▶`, 4200);
    return { ok: false, reason: "unresolved_measure", detail, preview: rawTxt };
  }

  function isNegatedCommand(s) {
    return /^(?:non\s+|mai\s+|evita\s+di\s+|senza\s+|annulla\s+modifica\b)/.test(s) ||
           /\bnon\s+(?:modificare|cambiare|disegnare|creare|aggiungere|inserire|eliminare|cancellare|ruotare|spostare|impostare)\b/.test(s);
  }

  function findWallByCode(txt, allowDefault = true) {
    const st = ProjectStore.state;
    const named=Array.from(txt.matchAll(/\b(?:parete|parede|muro|su|sulla|sul)\s+(?:numero\s+)?(\d+)(?:\s*[.,]\s*|\s+)(\d+)([a-z]+|\s+(?:lettera\s+)?[a-z]\b(?!\s*\d+(?![\d.,]*\s*x)))?\b/gi));
    if(named.length>1)return {wall:null,missingCode:"multipla",ambiguous:true,explicit:true};
    const m=named[0];
    if (m) {
      const suffix=(m[3]||"").trim().replace(/^lettera\s+/i,"").toLowerCase();
      const target = m[1]+"."+m[2]+suffix;
      const hits = (st.walls || []).filter(w => String(w.wallCode || "").trim().toLowerCase() === target);
      if (hits.length === 1) return { wall: hits[0], missingCode: null, ambiguous: false, explicit: true };
      if (hits.length > 1) return { wall: null, missingCode: `Parete ${target} ambigua (${hits.length} corrispondenze)`, ambiguous: true, explicit: true };
      return { wall: null, missingCode: target, ambiguous: false, explicit: true };
    }
    const mSingle = txt.match(/(?:parete|muro)\s+(\d+)\b(?!\s*(?:cm|centimetr[io]|metr[io]|m|x)\b)/i);
    if (mSingle && !/(disegna|crea|aggiungi|traccia)\s+(?:un\s+|una\s+|il\s+|la\s+)?(?:muro|parete)/.test(txt)) {
      const code = mSingle[1];
      const hits = (st.walls || []).filter(w => String(w.wallCode || "") === code);
      if (hits.length === 1) return { wall: hits[0], missingCode: null, ambiguous: false, explicit: true };
      return { wall: null, missingCode: code, ambiguous: hits.length > 1, explicit: true };
    }
    const sel = ProjectStore.selected;
    if (sel && (sel.type === "wall" || sel.type === "wall_endpoint")) return { wall: ProjectStore.getWallById(sel.id), missingCode: null, ambiguous: false, explicit: false };
    return { wall: allowDefault ? (st.walls[0] || null) : null, missingCode: null, ambiguous: false, explicit: false };
  }

  function findRoomByQuery(s, allowFallback = true) {
    const st = ProjectStore.state;
    const rooms = st.rooms || [];
    const mNum = s.match(/(?:vano|stanza|locale)\s+0*(\d+)\b/);
    if (mNum) {
      const n = parseInt(mNum[1], 10);
      const pad = `VANO ${String(n).padStart(2, "0")}`;
      const matches = rooms.filter(r => {
        const c = String(r.code || "").trim().toUpperCase();
        if (c === pad || c === `VANO ${n}`) return true;
        const mc = c.match(/^VANO\s*0*(\d+)$/);
        return !!(mc && parseInt(mc[1], 10) === n);
      });
      if (matches.length === 1) return { room: matches[0], explicit: true, ambiguous: false, missingLabel: null };
      if (matches.length > 1) return { room: null, explicit: true, ambiguous: true, missingLabel: `Più vani con codice ${pad} presenti: specifica univocamente` };
      return { room: null, explicit: true, ambiguous: false, missingLabel: `Vano ${String(n).padStart(2, "0")} non presente sul piano attivo` };
    }
    const useKeys = ["soggiorno", "cucina", "bagno", "camera", "studio", "disimpegno", "corridoio", "balcone", "ingresso", "ripostiglio", "terrazzo"];
    for (const uk of useKeys) {
      if (new RegExp(`\\b${uk}\\b`).test(s)) {
        const matches = rooms.filter(r => String(r.use || "").toLowerCase().includes(uk));
        if (matches.length === 1) return { room: matches[0], explicit: true, ambiguous: false, missingLabel: null };
        if (matches.length > 1) return { room: null, explicit: true, ambiguous: true, missingLabel: `Più vani "${uk}" presenti: indica il numero (es. Vano 1)` };
        return { room: null, explicit: true, ambiguous: false, missingLabel: `Vano "${uk}" non trovato` };
      }
    }
    if (!allowFallback) return { room: null, explicit: false, ambiguous: false, missingLabel: null };
    const sel = ProjectStore.selected;
    if (sel && sel.type === "room") return { room: rooms.find(r => r.id === sel.id) || null, explicit: false, ambiguous: false, missingLabel: null };
    return { room: rooms[rooms.length - 1] || null, explicit: false, ambiguous: false, missingLabel: null };
  }

  function findOpeningByCode(s) {
    const st = ProjectStore.state;
    const m = s.match(/\b(pf|p|f|a)\s*0*(\d+)\b/i);
    if (!m) return { opening: null, explicit: false, missingCode: null, ambiguous: false };
    const code = `${m[1].toUpperCase()}${m[2]}`;
    const hits = (st.openings || []).filter(o => String(o.code || "").toUpperCase() === code);
    if (hits.length === 1) return { opening: hits[0], explicit: true, missingCode: null, ambiguous: false };
    if (hits.length > 1) return { opening: null, explicit: true, missingCode: `Apertura ${code} ambigua (${hits.length} corrispondenze)`, ambiguous: true };
    return { opening: null, explicit: true, missingCode: code, ambiguous: false };
  }

  function getActiveRoomCenter(explicitRoom=null) {
    if(explicitRoom){const m=Utils.polygonMetrics(explicitRoom.poly);return {cx:m.cx,cy:m.cy,rm:explicitRoom};}
    const st = ProjectStore.state;
    const sel = ProjectStore.selected;
    if (sel && sel.type === "room") {
      const sRm = (st.rooms || []).find(r => r.id === sel.id);
      if (sRm) { const m = Utils.polygonMetrics(sRm.poly); return { cx: m.cx, cy: m.cy, rm: sRm }; }
    }
    if (st.rooms && st.rooms.length) {
      const rm = st.rooms[st.rooms.length - 1];
      const m = Utils.polygonMetrics(rm.poly);
      return { cx: m.cx, cy: m.cy, rm };
    }
    return { cx: st.station360.x, cy: st.station360.y, rm: null };
  }

  function run(rawText, opts = {}) {
    const input = (typeof document !== "undefined") ? document.getElementById("cmdInput") : null;
    const txt = (rawText !== undefined ? rawText : (input ? input.value : "")).trim();
    if (!txt) return { ok: false, reason: "empty" };
    showCommand(input, txt);
    const english = typeof AppLocale !== "undefined" && AppLocale.isEnglish();
    // Italian shortcuts in the existing UI stay usable. Other English commands
    // must pass the anchored grammar, rather than a loose Italian keyword match.
    const itShortcut=/^(?:(?:disegna|crea|aggiungi|inserisci|imposta|passa|vai|apri|chiudi|pavimento|salva|cancella|annulla|ripeti|comune|proprietà|altezza|muro|stanza|vano|finestra|porta|termosifone|divano|catalogo)\b)/i.test(txt);
    const canonical=english?normalizeSpokenEnglish(txt):null;
    if(english && /\bdocfa\b/i.test(txt)){Utils.toast("DOCFA export is available only in the Italian edition.");return {ok:false,reason:"docfa_disabled"};}
    if(english && !canonical && !itShortcut){Utils.toast("Command not recognized. Use e.g. Create room 4 by 3 metres, Add window 140x160 on wall 1.1. No changes were made.",4000);return {ok:false,reason:"unrecognized"};}
    const s = normalizeSpokenItalian(canonical||txt);
    const openingCommand=/^(?:(?:crea|disegna|aggiungi|inserisci)\s+)?(?:(?:un[ao]?|il|la)\s+)?(?:porta(?:finestra)?|finestra|apertura|varco|basculante)\b/.test(s);
    // Guard chained commands before any mutation (including metadata and
    // counterceilings), not only before room/opening operations.
    if (/\b(?:e\s+poi|e\s+dopo|poi|quindi|;|e)\s+(?:aggiungi|crea|disegna|cancella|elimina|inserisci|imposta|modifica|sposta|ruota)\b/.test(s)) return rejectUnresolvedPreview(txt,"multiple_commands");
    if (isNegatedCommand(s)) {
      Utils.toast("ℹ️ Comando negato rilevato: nessuna modifica applicata al rilievo.", 2600);
      return { ok:false, reason:"negated" };
    }
    const structuralCreate=/^(?:disegna|crea|aggiungi|nuov[ao])\s+(?:(?:un[ao]?|il|la)\s+)?(?:stanza|vano|camera|bagno|soggiorno|locale|garage|autorimessa|corridoio|cucina)\b/.test(s)&&!!dimensionPair(s,50);
    if((openingCommand||structuralCreate)&&/\d(?:[.,]\d+)?\s*(?:cm|m|metri|centimetri)?\s*x\s*\d+(?:[.,]\d+)?\s*(?:cm|m|metri|centimetri)?\s*x\b/.test(s))return rejectUnresolvedPreview(txt,"extra_dimension");
    if((openingCommand||structuralCreate||/^(?:disegna|crea|traccia)\s+.*\b(?:parete|muro|tramezzo)\b/.test(s)||/^(?:spessore|altezza|lunghezza)\b/.test(s))&&/(?:^|\s|x)-\s*\d/.test(s))return rejectUnresolvedPreview(txt,"negative_dimension");
    // Unsupported units must never be treated as bare metres. In particular,
    // Whisper may mis-hear "metri" as "mm"; retain the raw preview for correction.
    if(/\d\s*(?:mm|millimetr[io]|piedi|pollic[ie]|ft|inches?)\b/.test(s)&&/\b(?:stanza|vano|camera|parete|muro|tramezzo|porta|portafinestra|finestra|varco|apertura|altezza|lunghezza|spessore)\b/.test(s))return rejectUnresolvedPreview(txt,"unsupported_unit");
    const isDimCommand = /^(?:(?:disegna|crea|aggiungi|inserisci|traccia|metti|nuov[ao])\s+)?(?:un[ao]?\s+|il\s+|la\s+)?(?:stanza|vano|camera|bagno|soggiorno|cucina|locale|garage|autorimessa|corridoio|porta(?:finestra)?|finestra|apertura|varco|basculante)\b/.test(s);
    if(isDimCommand){
      const pair=dimensionPair(s,50);
      if(/\d\s*[,\.]{2,}\s*\d|\d+[,\.]\d+[,\.]\d+/.test(s) || /\b(?:o|oppure)\s+\d/.test(s) || (/\d\s*(?:cm|m|centimetri|metri)?\s*x\s*|\bx\s*\d/.test(s) && !pair)) return rejectUnresolvedPreview(txt,"dimension_pair");
      if(/\b(?:e\s+poi|e\s+dopo|poi)\s+(?:aggiungi|crea|disegna|cancella|elimina|inserisci)\b/.test(s))return rejectUnresolvedPreview(txt,"multiple_commands");
    }
    const owner=txt.match(/^(?:(?:imposta|inserisci|registra)\s+)?propriet(?:à|a[’']?)\s*:?\s+(.+)$/i);
    if(owner){
      const name=owner[1].trim().replace(/[.,]$/,"").trim();
      if(!name||name.length>180){Utils.toast("Controlla il nominativo (massimo 180 caratteri)");return {ok:false,reason:"owner_invalid"}}
      ProjectStore.snapshot();
      const state=ProjectStore.state;
      state.practice={...state.practice,owner:name};
      ProjectStore.emit("practice");Utils.toast("Proprietà salvata nei dati progetto");
      return {ok:true,intent:"owner"};
    }
    if(/contro\s*soffitto/i.test(txt)&&ProjectStore.furnitureMode)return {ok:false,reason:"furniture_mode"};
    if(/contro\s*soffitto/i.test(txt))return Desktop12.voice(s,findRoomByQuery);
    const st = ProjectStore.state;

    if (isNegatedCommand(s)) {
      Utils.toast("ℹ️ Comando negato rilevato: nessuna modifica applicata al rilievo.", 2600);
      return { ok: false, reason: "negated" };
    }

    if(typeof ProjectStore.setFurnitureMode==="function"&&/^(?:modalit[àa] arredi|blocca struttura|modalit[àa] rilievo|sblocca struttura)$/.test(s)){
      ProjectStore.setFurnitureMode(/arredi|^blocca/.test(s));return {ok:true,intent:"edit_mode",furniture:!!ProjectStore.furnitureMode};
    }
    const furnitureIntent=/^(?:inserisci|aggiungi|crea|metti)\s+(?:(?:un[ao]?|il|la|lo|1)\s+)?(?:divano|poltrona|letto|tavolo|scrivania|mobile tv|tappeto|pianta|doccia|wc|water|bidet|lavabo|cucina|armadio)\b/.test(s)&&!structuralCreate;
    const mepIntent=/^(?:(?:inserisci|aggiungi|crea|metti)\s+)?(?:(?:un[ao]?|il|la|lo|\d+)\s+)?(?:interruttor[ei]|placch?[ae]|pres[ae]|termosifon[ei]|radiator[ei]|termoarred[oi]|quadr[oi]|caldai[ae]|clima|condizionator[ei]|split|fancoil|estintor[ei]|idrant[ei]|pulsant[ei]|luce|luci|applique|punt[oi]\s+luce|lampad[ae]|plafonier[ae])\b/.test(s);
    if(ProjectStore.furnitureMode){
      const modifiesStructure=/\b(?:mur[oi]|paret[ei]|tramezz[oi]|stanza|vano|camera|soggiorno|bagno|locale|autorimessa|lunghezza|spessore|altezza|apertura|varco|porta(?:finestra)?|finestra|basculante|cassonetto)\b/.test(s)||/^(?:(?:modifica|ridimensiona|imposta|cambia|elimina|cancella)\s+)?(?:pf|f|p|a)\s*\d+\b/.test(s);
      const ref=ProjectStore.selected;
      const structureSelected=ProjectStore.isStructureSelection?ProjectStore.isStructureSelection(ref):["wall","wall_endpoint","opening","room"].includes(ref?.type);
      const selectedAction=/^(?:cancella|elimina|rimuovi|ruota|gira|specchia|ribalta|inverti)\b/.test(s)&&structureSelected;
      const destructiveStructure=/\b(?:nuovo rilievo|cancella tutto|azzera|chiudi vano|chiudi perimetro|ricostruisci muro)\b/.test(s);
      if((!furnitureIntent&&!mepIntent&&modifiesStructure&&!/^(?:passa|vai|apri|mostra|salva|esporta|scarica|stampa|centra)\b/.test(s))||selectedAction||destructiveStructure||/^filo\b/.test(s)){
        Utils.toast("Modalità Arredi: struttura bloccata. Passa a modalità rilievo.");return {ok:false,reason:"furniture_mode"};
      }
    }
    if(ProjectStore.wallsLocked&&!furnitureIntent&&!mepIntent&&/\b(mur[oi]|tramezz[oi]|pareti|stanza|vano|camera|soggiorno|locale|autorimessa|lunghezza|spessore|altezza appartamento)\b/.test(s)&&!/\b(porta|finestra|presa|luce|pulsante|termosifone|interruttore|seleziona)\b/.test(s)){
      Utils.toast("Muri bloccati. Sblocca prima di modificare la geometria.");return {ok:false,reason:"walls_locked"};
    }
    const catalog=s.match(/^(?:inserisci )?catalogo (\d{1,3})[.!]?$/);
    if(catalog){
      let n=Number(catalog[1]);
      for(const [key,families] of Object.entries(BIM_CATALOG)){
        for(const [i,f] of families.entries()){
          for(const [j,item] of f.variants.entries()){
            if(item.id==="bath170" ? Number(catalog[1])!==88 : --n!==0)continue;
            if(ProjectStore.furnitureMode&&["infissi","strutture"].includes(key)){Utils.toast("Modalità Arredi: oggetto strutturale bloccato.");return {ok:false,reason:"furniture_mode"};}
            if((key==="infissi"||((key==="impianti"||key==="antincendio")&&!item.ceiling))&&!st.walls.length){
              Utils.toast("Disegna e seleziona prima la parete.");return {ok:false,reason:"no_wall"};
            }
            if(key==="infissi"){
              const w=findWallByCode("").wall;
              if(!w||item.width>Utils.wallVec(w).len-.1||(item.height+(item.zElevation||0)>w.height)){
                Utils.toast("Controlla le dimensioni della parete.");return {ok:false,reason:"span"};
              }
            }
            UI.insertCatalogVariant(key,i,j);return {ok:true,intent:"catalog",variant:item.id};
          }
        }
      }
      Utils.toast("Numero di catalogo non disponibile.");return {ok:false,reason:"catalog"};
    }
    if (/^(annulla|undo|indietro)\b/.test(s)) { ProjectStore.undo(); return { ok: true, intent: "undo" }; }
    if (/^(ripeti|redo)\b/.test(s)) { ProjectStore.redo(); return { ok: true, intent: "redo" }; }
    if (/(passa|vai|apri|vista).*(3d|studio)/.test(s)) { const b = document.querySelector('[data-tab="view3d"]'); if (b) b.click(); Utils.toast("Vista 3D Studio"); return { ok: true, intent: "tab_3d" }; }
    if (/(passa|vai|apri|vista).*(2d|plan)/.test(s)) { const b = document.querySelector('[data-tab="plan2d"]'); if (b) b.click(); Utils.toast("Vista Plan 2D"); return { ok: true, intent: "tab_2d" }; }
    if (/(passa|vai|apri|vista).*(abach|tabell)/.test(s)) { const b = document.querySelector('[data-tab="schedules"]'); if (b) b.click(); Utils.toast("Vista Abachi"); return { ok: true, intent: "tab_sched" }; }
    if (/(nuovo rilievo|cancella tutto|azzera)/.test(s)) { ProjectStore.clearAllForNewSurvey(); return { ok: true, intent: "new" }; }
    if (/(centra|inquadra)/.test(s)) { if (typeof Plan2D !== "undefined" && Plan2D.fitView) Plan2D.fitView(); return { ok: true, intent: "fit" }; }
    if (/(chiudi\s+(?:vano|stanza|muro|perimetro)|ricostruisci\s+muro)/.test(s)) { ProjectStore.previewCloseRoom(); return { ok: true, intent: "close_room" }; }
    if (/(calcola\s+casa|calcola\s+pittura|misura\s+casa|controllo\s+e\s+gestione)/.test(s)) { if (typeof UI !== "undefined" && UI.openMisuraCasa) UI.openMisuraCasa(); return { ok: true, intent: "misura_casa" }; }
    if (/(controlla\s+sopralluogo|prima\s+di\s+lasciare)/.test(s)) { if (typeof ControlManage !== "undefined" && ControlManage.openSiteChecklist) ControlManage.openSiteChecklist(); return { ok: true, intent: "site_check" }; }
    if (/^(salva|salva rilievo|salva progetto)\b/.test(s)) { ProjectStore.saveNow(true); return { ok: true, intent: "save" }; }
    if (/(esporta|scarica).*(ifc\s*termic|termic)/.test(s)) { Exporters.downloadIFC4Thermal(); return { ok: true, intent: "exp_ifc4t" }; }
    if (/(esporta|scarica).*ifc/.test(s)) { Exporters.downloadIFC4X3(); return { ok: true, intent: "exp_ifc4x3" }; }
    if (/(esporta|scarica).*dxf/.test(s)) { Exporters.downloadDXF(); return { ok: true, intent: "exp_dxf" }; }
    if (/(esporta|scarica).*gbxml/.test(s)) { Exporters.downloadGbXML(); return { ok: true, intent: "exp_gbxml" }; }
    if (/(stampa|esporta).*(pdf|tavola)/.test(s)) { Exporters.printPDFSheet(); return { ok: true, intent: "print_pdf" }; }

    if (/(apri|mostra).*foto\s+parete/.test(s)) {
      const wRes = findWallByCode(s);
      if (wRes.missingCode) { Utils.toast(`⚠️ Parete ${wRes.missingCode} non trovata!`); return { ok: false, reason: "wall_missing" }; }
      if (!wRes.wall) { Utils.toast("⚠️ Seleziona o indica una parete (es. Apri foto parete 1.2)"); return { ok: false, reason: "wall_missing" }; }
      if (typeof WallPhoto !== "undefined") WallPhoto.open(wRes.wall.id);
      return { ok: true, intent: "wall_photo" };
    }

    if (/^(ruota|gira)\b/.test(s) && !/\bnord\b/.test(s)) {
      const mDeg = s.match(/(-?\d+)/);
      const deg = mDeg ? parseInt(mDeg[1], 10) : 90;
      ProjectStore.rotateSelectedBy(deg);
      return { ok: true, intent: "rotate" };
    }
    if (/^(specchia|ribalta|inverti)\b/.test(s)) {
      ProjectStore.mirrorSelected();
      return { ok: true, intent: "mirror" };
    }
    if (/^(elimina|cancella|rimuovi)\b/.test(s)) {
      const wRes = findWallByCode(s, false);
      if (wRes.explicit && !wRes.wall) { Utils.toast("Parete non trovata: nessuna eliminazione."); return {ok:false,reason:"wall_missing"}; }
      // Only a named opening or the explicitly selected object is deleted.
      const opRef=findOpeningByCode(s);
      if(opRef.explicit){if(!opRef.opening){Utils.toast("Apertura non trovata.");return {ok:false,reason:"opening_missing"};}
        ProjectStore.setSelected({type:"opening",id:opRef.opening.id},false);ProjectStore.deleteSelected();return {ok:true,intent:"delete_opening"};}
      if (wRes.explicit && wRes.wall) {
        ProjectStore.setSelected({ type: "wall", id: wRes.wall.id }, false);
        ProjectStore.deleteSelected();
        return { ok: true, intent: "delete_wall" };
      }
      if (ProjectStore.selected && /^(?:elimina|cancella|rimuovi)(?:\s+(?:elemento|selezion[ea]|oggetto selezionato|elemento selezionato|selezionato))?$/.test(s)) { ProjectStore.deleteSelected(); return { ok: true, intent: "delete_sel" }; }
      Utils.toast("⚠️ Seleziona un elemento o indica una parete (es. Cancella parete 1.2)");
      return { ok: false, reason: "nothing_selected" };
    }

    if (/(imposta|cambia|seleziona)?\s*(comune|citta|città|localita|località)\s+([a-zàèéìòù'\s]{2,})/.test(s)) {
      const mC = s.match(/(?:comune|citta|città|localita|località)\s+(?:di\s+)?([a-zàèéìòù'\s]{2,})/);
      const direct=txt.match(/^(?:(?:imposta|cambia|seleziona)\s+)?comune\s+(?:di\s+)?(.+)$/i);
      const q = direct ? direct[1].trim().replace(/[.,]$/,"").replace(/[()]/g,"") : mC ? mC[1].trim() : "";
      const choices = SiteClimate.matchedComuni(q);
      if (choices.length > 1) {
        Utils.toast("Comune omonimo. Specifica anche la provincia (" + choices.map(c=>c[1]).join(", ") + ").", 4500);
        return {ok:false, reason:"ambiguous_site"};
      }
      const hit = SiteClimate.findComune ? SiteClimate.findComune(q) : null;
      if (!hit) { Utils.toast(`⚠️ Comune "${q}" non trovato nei ${SiteClimate.COMUNI_COUNT || 7894} Comuni italiani offline.`); return { ok: false, reason: "site_missing" }; }
      ProjectStore.snapshot();
      st.site = {
        indirizzo:st.practice?.address||st.site?.indirizzo||"", comune: hit[0], prov: hit[1], cap: hit[13].length===1?hit[2]:"", belfiore: hit[3] || "",
        lat: hit[4], lon: hit[5], alt: hit[6], zona: hit[7], gg: hit[8], tEst: hit[9]
      };
      ProjectStore.emit("voice_site");
      Utils.toast(`📍 Comune impostato: ${hit[0]} (${hit[1]}) • CAP ${st.site.cap} • Zona ${hit[7]} • ${hit[8]??"N/D"} GG • T est. ${hit[9]??"N/D"}`, 2800);
      return { ok: true, intent: "site" };
    }

    const isWallDrawIntent = /(disegna|crea|aggiungi|traccia)\s+(?:un\s+|una\s+|il\s+|la\s+)?(muro|parete|tramezzo)/.test(s);
    if (!isWallDrawIntent && /(?:(?:imposta|ruota|metti|orienta|porta)\s+(?:il\s+)?nord\b|^nord\s+(?:a\s+)?(?:\d|est|ovest|sud|alto|basso|destra|sinistra))/.test(s)) {
      let deg = null;
      const mD = s.match(/(\d+(?:[\.,]\d+)?)\s*(?:grad[io]?|°)?/);
      if (mD) deg = ((parseFloat(mD[1].replace(",", ".")) % 360) + 360) % 360;
      else if (/\b(destra|est)\b/.test(s)) deg = 90;
      else if (/\b(basso|giu|giù|sud)\b/.test(s)) deg = 180;
      else if (/\b(sinistra|ovest)\b/.test(s)) deg = 270;
      else if (/\b(alto|su)\b/.test(s)) deg = 0;
      if (deg !== null) {
        ProjectStore.snapshot();
        st.northDeg = Math.round(deg);
        st.northConfirmed = true;
        ProjectStore.emit("voice_north");
        Utils.toast(`🧭 Nord impostato a ${st.northDeg}° (confermato)`);
        return { ok: true, intent: "north", deg: st.northDeg };
      }
    }
    if (/(aggiungi|crea|nuovo)\s+piano(\s+superiore)?/.test(s)) {
      ProjectStore.addFloor();
      return { ok: true, intent: "add_floor" };
    }
    if (/(vai|passa|sposta).*\bpiano\b/.test(s)) {
      const fls = ProjectStore.getAllFloorsData();
      const n=s.match(/\bpiano\s+([+-]?\d+)\b/);
      const idx=/\b(terra|pt)\b/.test(s)?0:n?Number(n[1]):null;
      const code=s.split(/\bpiano\s+/).at(-1).trim().toUpperCase();
      const ordered=fls.slice().sort((a,b)=>a.elevation-b.elevation);
      const ground=ordered.findIndex(f=>Math.abs(f.elevation)<.001);
      const target=fls.find(f=>f.code?.toUpperCase()===code)||
        (idx===null?null:fls.find(f=>f.code?.toUpperCase()===(idx===0?'PT':'P'+idx))||ordered[Math.max(0,ground)+idx]);
      if(target){ProjectStore.switchFloor(target.id);return {ok:true,intent:'switch_floor'}}
      return {ok:false,reason:'floor_not_found'};
    }

    if (/^(?:imposta\s+)?filo\s+(interno|int|asse|centrale|esterno|est)\b/.test(s)) {
      const ref = /asse|central/.test(s) ? "center" : (/estern|\best\b/.test(s) ? "outer" : "inner");
      const lbl = { inner: "Filo Interno", center: "Asse Centrale", outer: "Filo Esterno" }[ref];
      const wRes = findWallByCode(s, false);
      if (wRes.wall) {
        ProjectStore.snapshot();
        ProjectStore.setWallReferenceLine(wRes.wall.id, ref, true);
        ProjectStore.emit("voice_refline");
        Utils.toast(`📏 ${lbl} applicato a parete ${wRes.wall.wallCode || ""}`);
      } else {
        const pill = document.querySelector(`#wpRefPills [data-wref="${ref}"]`);
        if (pill) pill.click();
        Utils.toast(`📏 ${lbl} impostato per i prossimi muri`);
      }
      return { ok: true, intent: "refline" };
    }

    if (/(?:imposta\s+|cambia\s+|porta\s+)?(?:l['’])?altezza\b/.test(s) && !/(porta|finestra|apertura|stanza\s+\d+\s+\d+x|disegna|crea)/.test(s)) {
      const isGlobal = /(appartamento|tutto|piano|soffitto|generale|default)/.test(s);
      const isRoomSpecific = !isGlobal && /(vano|stanza|locale|bagno|soggiorno|cucina|camera|studio|disimpegno|corridoio)/.test(s);
      const sCleanH = s.replace(/(?:vano|stanza|locale)\s+0*\d+\b/g, " ");
      const pmH = parseStrictMeasure(sCleanH, 10);
      if (!pmH.ok) return rejectUnresolvedPreview(txt, pmH.reason);
      if (pmH.found) {
        if(pmH.value<1.8||pmH.value>6)return rejectUnresolvedPreview(txt,"height_range");
        const H = pmH.value;
        if (isRoomSpecific) {
          const rRes = findRoomByQuery(s, false);
          if (!rRes.room) {
            Utils.toast(`⚠️ ${rRes.missingLabel || "Vano non trovato"}: nessuna modifica applicata!`, 3200);
            return { ok: false, reason: rRes.ambiguous ? "room_ambiguous" : "room_missing" };
          }
          ProjectStore.setApartmentHeight(H, rRes.room.id);
          rRes.room.heightOverride = true;
          rRes.room.heightOrigin = "voice_text";
          rRes.room.heightVerified = "measured";
          return { ok: true, intent: "room_height", H, roomId: rRes.room.id, changedRooms: 1 };
        }
        const forceAll = /(ovunque|tutti\s+i\s+vani|forza)/.test(s);
        const oldH = st.roomHeight;
        const overridden = (st.rooms || []).filter(r => r.heightOverride && !forceAll).map(r => ({ id: r.id, h: r.height }));
        const targetCount = Math.max(0, (st.rooms || []).length - overridden.length);
        const applyGlobalHeight = () => {
          ProjectStore.setApartmentHeight(H, null);
          let kept = 0;
          for (const ov of overridden) {
            const r = (st.rooms || []).find(x => x.id === ov.id);
            if (r) { r.height = ov.h; kept++; }
          }
          const changedCnt = Math.max(0, (st.rooms || []).length - kept);
          for (const r of (st.rooms || [])) {
            if (!r.heightOverride || forceAll) { r.heightOrigin = "voice_text"; r.heightVerified = "measured"; }
          }
          st.roomHeightOrigin = "voice_text";
          st.roomHeightVerified = "measured";
          if (kept) ProjectStore.emit("voice_height_preserve");
          Utils.toast(`↕ Altezza appartamento ${oldH.toFixed(2)} → ${H.toFixed(2)} m (${changedCnt} locali interessati${kept ? ", " + kept + " eccezioni locali preservate" : ""}) • ↶ Annulla`, 3400);
          return { ok: true, intent: "apt_height", H, changedRooms: changedCnt, totalRooms: (st.rooms || []).length, keptOverrides: kept };
        };
        if ((opts.fromVoice || opts.confirmGlobal) && !opts.confirmed && typeof UI !== "undefined" && typeof UI.askConfirm === "function") {
          const msg = `Modificare l'altezza globale da ${oldH.toFixed(2)} m a ${H.toFixed(2)} m? Locali interessati: ${targetCount} su ${(st.rooms || []).length}${overridden.length ? ` (${overridden.length} eccezioni locali preservate)` : ""}.`;
          UI.askConfirm("↕ Conferma modifica globale", msg, "Applica").then(yes => {
            if (yes) applyGlobalHeight();
            else Utils.toast("ℹ️ Modifica globale annullata: rilievo invariato.", 2400);
          });
          return { ok: false, pendingConfirm: true, intent: "apt_height_confirm", H, affectedRooms: targetCount, totalRooms: (st.rooms || []).length };
        }
        return applyGlobalHeight();
      }
    }

    // «Crea porta parete …» non è un ordine di ridimensionamento.
    const addOpeningIntent=/\b(?:porta(?:[\s-]*finestra)?|finestra|apertura|varco|basculante)\b/.test(s) &&
      !/^(?:cambia|modifica|allunga|accorcia|porta)\s+(?:la\s+)?(?:parete|muro)\b.*\s(?:a|lunghezza|lunga)\s+\d/.test(s);
    if (!addOpeningIntent && /(cambia|modifica|allunga|accorcia|porta)\s+(?:la\s+)?(?:parete|muro)\s+\d+[\.,]\d+|(?:parete|muro)\s+\d+[\.,]\d+\s+(?:lunga|lunghezza|a)\s+\d/.test(s)) {
      const wRes = findWallByCode(s, false);
      if (wRes.missingCode) { Utils.toast(`⚠️ Parete ${wRes.missingCode} non trovata!`); return { ok: false, reason: "wall_missing" }; }
      if (wRes.wall) {
        const rest = s.replace(/(?:parete|muro)\s+(?:numero\s+)?\d+[\.,]\d+(?:[a-z]|\s+lettera\s+[a-z])?\b/, " ");
        const pmL = parseStrictMeasure(rest, 25);
        if (!pmL.ok) return rejectUnresolvedPreview(txt, pmL.reason);
        if (pmL.found) {
          if(pmL.value<.25||pmL.value>60)return rejectUnresolvedPreview(txt,"wall_length_range");
          const newLen = pmL.value;
          if (!ProjectStore.setWallLengthTopology(wRes.wall.id, newLen)) return {ok:false,reason:"wall_constraints"};
          wRes.wall.dimSource = "observed";
          wRes.wall.verifiedState = "measured";
          ProjectStore.emit("voice_wall_len");
          Utils.toast(`📏 Parete ${wRes.wall.wallCode} ridimensionata a ${newLen.toFixed(2)} m`);
          return { ok: true, intent: "wall_resize", len: newLen };
        }
      }
    }

    if (/spessore\s+(?:(?:della|del)\s+)?(?:parete|muro)|(?:parete|muro)\s+(?:numero\s+)?\d+[\.,]\d+[a-z]?\s+(?:tramezzo|intern[oa]|estern[oa]|confine|spessore)/.test(s)) {
      const wRes = findWallByCode(s);
      if (wRes.missingCode) { Utils.toast(`⚠️ Parete ${wRes.missingCode} non trovata!`); return { ok: false, reason: "wall_missing" }; }
      if (wRes.wall) {
        const w = wRes.wall;
        const rest = s.replace(/(?:parete|muro)\s+(?:numero\s+)?\d+[\.,]\d+(?:[a-z]|\s+lettera\s+[a-z])?\b/, " ");
        const pmT=parseStrictMeasure(rest,2);
        if(!pmT.ok)return rejectUnresolvedPreview(txt,pmT.reason);
        const t=pmT.found?pmT.value:null;
        if(t!==null&&(!Number.isFinite(t)||t<.05||t>1.2))return rejectUnresolvedPreview(txt,"thickness_range");
        const type=/tramezzo|intern[oa]/.test(s)?"partition":/confine/.test(s)?"boundary":/estern[oa]/.test(s)?"external":null;
        if(!pmT.found&&!type)return rejectUnresolvedPreview(txt,"thickness_required");
        ProjectStore.snapshot();
        if(type)ProjectStore.applyWallPreset(w,type,true);
        // Same three presets/measurement path as the graphical wall selector.
        // A type alone must not relabel an assumed thickness as observed.
        if(t!==null)ProjectStore.editWallThickness(w,t,false);
        ProjectStore.syncRoomsFromWalls();
        ProjectStore.emit("voice_wall_thick");
        Utils.toast(`🧱 Parete ${w.wallCode}: spessore ${Math.round(w.thickness * 100)} cm (${w.wallType})`);
        return { ok: true, intent: "wall_thick" };
      }
    }

    if (/(rinomina|chiama)\s+(?:vano|stanza)\s+0*\d+\s+([a-zàèéìòù\s]+)|^vano\s+0*\d+\s+(soggiorno|cucina|bagno|camera|studio|disimpegno|corridoio|balcone|ingresso|ripostiglio|terrazzo)\b/.test(s)) {
      const rRes = findRoomByQuery(s, false);
      const mUse = s.match(/(?:rinomina|chiama)\s+(?:vano|stanza)\s+0*\d+\s+([a-zàèéìòù\s]{2,28})/) || s.match(/^vano\s+0*\d+\s+([a-zàèéìòù\s]{2,28})/);
      if (!rRes.room) { Utils.toast(`⚠️ ${rRes.missingLabel || "Vano non trovato"}`); return { ok: false, reason: "room_missing" }; }
      if (mUse) {
        const rawU = mUse[1].trim();
        const niceU = rawU[0].toUpperCase() + rawU.slice(1);
        ProjectStore.snapshot();
        if(typeof Workshop!=='undefined')Workshop.changeUse(rRes.room,niceU);
        else rRes.room.use = niceU;
        rRes.room.isExternal = /balcon|terraz|loggi|estern/.test(rawU);
        ProjectStore.emit("voice_room_rename");
        Utils.toast(`🏷️ ${rRes.room.code} rinominato in "${rRes.room.use}"`);
        return { ok: true, intent: "room_rename" };
      }
    }
    if (/\b(paviment[oi]|pavimentazione|pavimenta)\b/.test(s)) {
      const rRes = findRoomByQuery(s, true);
      const mat = /ceram|gres|piastrell/.test(s) ? "ceramica" : (/marm/.test(s) ? "marmo" : (/\bcotto\b|terracotta/.test(s) ? "cotto" : (/parquet|legno/.test(s) ? "parquet" : null)));
      if (rRes.explicit && !rRes.room) { Utils.toast(`⚠️ ${rRes.missingLabel || "Vano non trovato"}`); return { ok: false, reason: "room_missing" }; }
      if(mat && !rRes.explicit && ProjectStore.state.rooms.length>1 && ProjectStore.selected?.type!=="room"){
        Utils.toast("Indica il vano, ad esempio: pavimento in cotto vano 2");return {ok:false,reason:"room_ambiguous"};
      }
      if (rRes.room && mat) {
        ProjectStore.snapshot();
        rRes.room.floorMat = mat; rRes.room.floorManual = true;
        ProjectStore.emit("voice_room_mat");
        Utils.toast(`🎨 Pavimento ${rRes.room.code} impostato su ${Textures.getMaterial(mat).label}`);
        return { ok: true, intent: "room_mat" };
      }
    }

    const opRes = findOpeningByCode(s);
    if (opRes.explicit && /(cassonett|vetro|legno|pvc|allumini|filo\s*muro|sporgent|fisso|scorrev|larg|alt|dimension|^modifica\b|^ridimensiona\b)/.test(s) && !/(aggiungi|inserisci|crea|disegna)/.test(s)) {
      if (!opRes.opening) {
        Utils.toast(`⚠️ Apertura ${opRes.missingCode} non trovata sul piano attivo: nessuna modifica applicata!`, 3200);
        return { ok: false, reason: opRes.ambiguous ? "opening_ambiguous" : "opening_missing" };
      }
      const op = opRes.opening;
      const resizePair=dimensionPair(s,15),
        resizeW=s.match(/(?:larg[oa]|larghezza)\s*(?:a|di)?\s*(\d+(?:[.,]\d+)?)\s*(cm|m)?/),
        resizeH=s.match(/(?:alt[oa]|altezza)\s*(?:a|di)?\s*(\d+(?:[.,]\d+)?)\s*(cm|m)?/);
      if(resizePair||resizeW||resizeH){
        if(resizePair&&(resizeW||resizeH)||/\b(?:o|oppure)\s+\d/.test(s))return rejectUnresolvedPreview(txt,"conflicting_dimensions");
        let residue=s.replace(/\b(?:pf|p|f|a)\s*0*\d+\b/i," ");
        for(const m of [resizePair?.text,resizeW?.[0],resizeH?.[0]])if(m)residue=residue.replace(m," ");
        if(/\d/.test(residue)||/(?:^|\s|x)-\s*\d/.test(s))return rejectUnresolvedPreview(txt,"unresolved_numeric_tokens");
        const width=resizePair?resizePair.width:resizeW?toMeters(resizeW[1],15,resizeW[2]||""):op.width;
        const height=resizePair?resizePair.height:resizeH?toMeters(resizeH[1],15,resizeH[2]||""):op.height;
        const w=ProjectStore.getWallById(op.hostWallId);if(!w)return {ok:false,reason:"wall_missing"};
        if(width<.4||height<.4||op.distanceFromStart+width>Utils.wallVec(w).len-.05+1e-6||(op.zElevation||0)+height>w.height+1e-6)return rejectUnresolvedPreview(txt,"opening_outside_wall");
        if(st.openings.some(other=>other.id!==op.id&&other.hostWallId===w.id&&Math.min(op.distanceFromStart+width,other.distanceFromStart+other.width)>Math.max(op.distanceFromStart,other.distanceFromStart)+1e-6&&Math.min((op.zElevation||0)+height,(other.zElevation||0)+other.height)>Math.max(op.zElevation||0,other.zElevation||0)+1e-6))return rejectUnresolvedPreview(txt,"opening_overlap");
        ProjectStore.snapshot();op.width=width;op.height=height;delete op.checkedOpening;
        const measured=new Set(op.measuredDimensions|| (op.verifiedState==="measured"?["width","height"]:[]));
        if(!opts.fromVoice){if(resizePair||resizeW)measured.add("width");if(resizePair||resizeH)measured.add("height");}
        else {if(resizePair||resizeW)measured.delete("width");if(resizePair||resizeH)measured.delete("height");}
        op.measuredDimensions=[...measured];op.verifiedState=measured.has("width")&&measured.has("height")?"measured":"to_verify";
        ProjectStore.emit("voice_opening_resize");return {ok:true,intent:"opening_resize",width,height};
      }
      if(/\b(?:larghezza|altezza|dimensioni)\b/.test(s))return rejectUnresolvedPreview(txt,"opening_dimensions_required");
      ProjectStore.snapshot();
      if (/cassonett/.test(s)) {
        op.hasShutterBox = !/rimuovi|togli|senza/.test(s);
        if (/filo\s*muro|incass/.test(s)) op.shutterBoxType = "filo_muro";
        else if (/sporg/.test(s)) op.shutterBoxType = "sporgente";
      }
      if (/legno/.test(s)) op.frameMat = "legno";
      else if (/allumini/.test(s)) op.frameMat = "alluminio";
      else if (/pvc/.test(s)) op.frameMat = "pvc";
      if (/tripl/.test(s)) op.glassType = "triplo";
      else if (/singol/.test(s)) op.glassType = "singolo";
      else if (/doppi/.test(s)) op.glassType = "doppio";
      if (/fisso/.test(s)) { op.isFixed = true; op.openMode = "fisso"; }
      else if (/scorrev/.test(s)) { op.isFixed = false; op.openMode = "scorrevole"; }
      if(op.verifiedState!=="measured")op.verifiedState="to_verify";
      const uw = Utils.estimateOpeningUw(op);
      ProjectStore.emit("voice_win_spec");
      Utils.toast(`🪟 ${op.code}: ${uw.note} (Uw≈${uw.uw.toFixed(2)} W/m²K)`, 2800);
      return { ok: true, intent: "win_spec" };
    }

    if (!structuralCreate && /^(?:inserisci|aggiungi|metti|crea)\s+(?:un['’]?\s+|una\s+|il\s+|la\s+|lo\s+|1\s+)?(divano|poltrona|letto|tavolo|scrivania|mobile\s*tv|tappeto|pianta|doccia|wc|water|bidet|lavabo|cucina|armadio)\b/.test(s)) {
      const explicitRoom=/\b(?:nel|nella|in)\s+(?:vano|stanza|locale)\s+\d+\b/.exec(s);
      const targetRoom=explicitRoom?findRoomByQuery(explicitRoom[0],false):null;
      if(targetRoom&&!targetRoom.room)return {ok:false,reason:targetRoom.ambiguous?"room_ambiguous":"room_missing"};
      const { cx, cy } = getActiveRoomCenter(targetRoom?.room);
      const host=findWallByCode(s,false);
      if(host.explicit&&!host.wall)return {ok:false,reason:"wall_missing"};
      if(host.explicit&&!/\b(?:cucina|armadio)\b/.test(s))return rejectUnresolvedPreview(txt,"furniture_wall_unsupported");
      const furnitureQty=s.match(/^(?:inserisci|aggiungi|metti|crea)\s+(\d+)\s+/);
      if(furnitureQty&&+furnitureQty[1]!==1)return rejectUnresolvedPreview(txt,"furniture_count");
      const furnitureResidue=s.replace(/\b(?:nel|nella|in)\s+(?:vano|stanza|locale)\s+\d+\b/g," ").replace(/^(?:inserisci|aggiungi|metti|crea)\s+1\s+/," ").replace(/\b(?:parete|muro)\s+(?:numero\s+)?\d+[.,]\d+[a-z]?\b/g," ").replace(/\b(?:1|2|3)\s+posti\b/g," ").replace(/\b[1-8]\s+ante\b/g," ");
      if(/\d/.test(furnitureResidue)&&!/\bcucina\b/.test(s))return rejectUnresolvedPreview(txt,"furniture_dimensions_unsupported");
      let fu = null;
      if (/\bcucina\b/.test(s)) {
        const w = host.wall;
        const pmLen=parseStrictMeasure(furnitureResidue,25);
        if(!pmLen.ok)return rejectUnresolvedPreview(txt,pmLen.reason);
        const L=pmLen.found?pmLen.value:2.40;
        if(L<1.20||L>6)return rejectUnresolvedPreview(txt,"kitchen_length_range");
        let fx = cx, fy = cy, rotDeg = 0;
        if (w) {
          const wv = Utils.wallVec(w), off = Utils.getWallOffsets(w);
          const midX = (w.x1 + w.x2) / 2, midY = (w.y1 + w.y2) / 2;
          const distIn = off.dIn + off.sIn * 0.31;
          fx = +(midX + wv.nx * distIn).toFixed(3); fy = +(midY + wv.ny * distIn).toFixed(3);
          let deg = ((Math.atan2(-wv.ny * off.sIn, -wv.nx * off.sIn) * 180 / Math.PI) - 90 + 360) % 360;
          rotDeg = Math.round(deg / 90) * 90 % 360;
        }
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "kitchen_fam", variant: "kitchen_poly_60", kind: "kitchen", label: `Cucina ${L.toFixed(2)}m`, modStep: 0.60, x: fx, y: fy, z: 0, L, P: 0.60, H: 0.90, rotDeg, origin: "voice_text" };
        ProjectStore.refreshKitchenLabel(fu);
      } else if (/\barmadio\b/.test(s)) {
        const w = host.wall;
        const mAnt = s.match(/(\d+)\s*ant/);
        const nAnt = mAnt ? Utils.clamp(parseInt(mAnt[1], 10), 1, 8) : 4;
        const L = +(nAnt * 0.60).toFixed(2);
        let fx = cx, fy = cy, rotDeg = 0;
        if (w) {
          const wv = Utils.wallVec(w), off = Utils.getWallOffsets(w);
          const midX = (w.x1 + w.x2) / 2, midY = (w.y1 + w.y2) / 2;
          const distIn = off.dIn + off.sIn * 0.31;
          fx = +(midX + wv.nx * distIn).toFixed(3); fy = +(midY + wv.ny * distIn).toFixed(3);
          let deg = ((Math.atan2(-wv.ny * off.sIn, -wv.nx * off.sIn) * 180 / Math.PI) - 90 + 360) % 360;
          rotDeg = Math.round(deg / 90) * 90 % 360;
        }
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "wardrobe", variant: nAnt <= 1 ? "1a" : (nAnt === 2 ? "2a" : "4a"), kind: "wardrobe", label: `Armadio ${nAnt} Ante (${L.toFixed(2)}m)`, doors: nAnt, doorWidths: Array.from({ length: nAnt }, () => 0.60), doorType: /scorrev/.test(s) ? "scorrevole" : "battente", x: fx, y: fy, z: 0, L, P: 0.60, H: 2.40, rotDeg, origin: "voice_text" };
      } else if (/divano|poltrona/.test(s)) {
        const vId = /poltrona|1\s*post/.test(s) ? "1p" : (/penisol|angol|isol/.test(s) ? "isola" : (/2\s*post/.test(s) ? "2p" : "3p"));
        const fam = BIM_CATALOG.arredi.find(x => x.family === "sofa");
        const v = fam.variants.find(x => x.id === vId) || fam.variants[1];
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "sofa", variant: v.id, kind: "sofa", label: `Divano ${v.label}`, x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: v.L, P: v.P, H: v.H, rotDeg: 0, origin: "voice_text" };
      } else if (/\bletto\b/.test(s)) {
        const vId = /singol/.test(s) ? "single" : (/castell/.test(s) ? "bunk" : "double");
        const fam = BIM_CATALOG.arredi.find(x => x.family === "bed");
        const v = fam.variants.find(x => x.id === vId) || fam.variants[1];
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "bed", variant: v.id, kind: "bed", label: `Letto ${v.label}`, x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: v.L, P: v.P, H: v.H, rotDeg: 0, origin: "voice_text" };
      } else if (/\btavolo\b/.test(s)) {
        const vId = /tond|circ/.test(s) ? "round_110" : (/quad/.test(s) ? "sq_90" : (/oval/.test(s) ? "oval_180" : "rect_160"));
        const fam = BIM_CATALOG.arredi.find(x => x.family === "table");
        const v = fam.variants.find(x => x.id === vId) || fam.variants[3];
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "table", variant: v.id, kind: "table", label: `Tavolo ${v.label}`, hasChairs: true, chairCount: v.chairCount || 4, x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: v.L, P: v.P, H: v.H, rotDeg: 0, origin: "voice_text" };
      } else if (/scrivania/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "desk", variant: "desk_140", kind: "desk", label: "Scrivania 140×70", hasChair: true, hasNotebook: true, x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 1.40, P: 0.70, H: 0.75, rotDeg: 0, origin: "voice_text" };
      } else if (/mobile\s*tv/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "other_fu", variant: "tv_unit", kind: "tv_unit", label: "Mobile TV", x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 1.60, P: 0.45, H: 1.25, rotDeg: 0, origin: "voice_text" };
      } else if (/tappeto/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "other_fu", variant: "rug", kind: "rug", label: "Tappeto", x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 2.40, P: 1.60, H: 0.02, rotDeg: 0, origin: "voice_text" };
      } else if (/pianta/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "other_fu", variant: "plant", kind: "plant", label: "Pianta", x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 0.48, P: 0.48, H: 1.38, rotDeg: 0, origin: "voice_text" };
      } else if (/doccia/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcSanitaryTerminal", predefinedType: "SHOWER", family: "shower", variant: "shower_box", kind: "shower", label: "Doccia Cabina Box", hasCabin: true, x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 0.90, P: 0.90, H: 2.05, rotDeg: 0, origin: "voice_text" };
      } else if (/\b(wc|water)\b/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcSanitaryTerminal", predefinedType: "TOILETPAN", family: "wc", variant: "wc_filo", kind: "wc", label: "W.C. Filo muro", wcType: "filo_muro", x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 0.37, P: 0.54, H: 0.42, rotDeg: 0, origin: "voice_text" };
      } else if (/bidet/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcSanitaryTerminal", predefinedType: "BIDET", family: "bidet", variant: "bidet_filo", kind: "bidet", label: "Bidet Filo muro", bidetType: "filo_muro", x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 0.37, P: 0.54, H: 0.42, rotDeg: 0, origin: "voice_text" };
      } else if (/lavabo/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcSanitaryTerminal", predefinedType: "WASHHANDBASIN", family: "sink", variant: "sink_rect", kind: "sink", label: "Lavabo Rettang.", sinkShape: "rect", sinkPedestal: "semicolonna", x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 0.65, P: 0.48, H: 0.85, rotDeg: 0, origin: "voice_text" };
      }
      if (fu) {
        ProjectStore.snapshot();
        st.furniture.push(fu);
        ProjectStore.setSelected({ type: "furniture", id: fu.id }, false);
        ProjectStore.emit("voice_furniture");
        Utils.toast(`🛋️ ${fu.label} inserito! • ↶ Annulla`);
        return { ok: true, intent: "furniture", kind: fu.kind };
      }
    }

    if (isWallDrawIntent && !/(porta|finestra|apertura|interruttor|pres|termosifon|quadr|caldai|clima|split|fancoil|estintor|luce)/.test(s)) {
      const thickMatch=[...s.matchAll(/\bspessore\s*(?:di\s*)?(\d+(?:[.,]\d+)?)\s*(cm|centimetr[io]|metr[io]|m)?\b/g)];
      if(thickMatch.length>1)return rejectUnresolvedPreview(txt,"conflicting_thickness");
      const mt=thickMatch[0];
      if(/\bspessore\b/.test(s)&&!mt)return rejectUnresolvedPreview(txt,"thickness_required");
      const thick=mt?toMeters(mt[1],2,mt[2]?.startsWith("c")?"cm":mt[2]?"m":""):null;
      if(thick!==null&&(thick<.05||thick>1.2))return rejectUnresolvedPreview(txt,"thickness_range");
      const pmWall = parseStrictMeasure(mt?s.replace(mt[0]," "):s, 25);
      if (!pmWall.ok) return rejectUnresolvedPreview(txt, pmWall.reason);
      if(!pmWall.found)return rejectUnresolvedPreview(txt,"wall_length_required");
      if(pmWall.value<.10||pmWall.value>100)return rejectUnresolvedPreview(txt,"wall_length_range");
      const mLen = pmWall.found;
      const len = pmWall.value;
      const isInt = /tramezzo|intern/.test(s);
      let dx = 1, dy = 0, dirLbl = "Est";
      if (/\b(sud|giu|giù|basso)\b/.test(s)) { dx = 0; dy = -1; dirLbl = "Sud"; }
      else if (/\b(nord|su|alto)\b/.test(s)) { dx = 0; dy = 1; dirLbl = "Nord"; }
      else if (/\b(ovest|sinistra|sx)\b/.test(s)) { dx = -1; dy = 0; dirLbl = "Ovest"; }
      else if (/\b(est|destra|dx)\b/.test(s)) { dx = 1; dy = 0; dirLbl = "Est"; }
      ProjectStore.snapshot();
      if (st.isDemo) {
        st.isDemo = false; st.name = "Rilievo Vocale";
        st.walls = []; st.columns = []; st.rooms = []; st.openings = []; st.electrical = []; st.furniture = [];
      }
      let sx = 0, sy = 0;
      if (st.walls.length) { const lw = st.walls[st.walls.length - 1]; sx = lw.x2; sy = lw.y2; }
      const ex = +(sx + dx * len).toFixed(3), ey = +(sy + dy * len).toFixed(3);
      const pref = Math.max(1, (st.rooms || []).length || 1);
      let idx = 1; while (st.walls.some(o => o.wallCode === `${pref}.${idx}`)) idx++;
      const nw = {
        id: Utils.uid("w"), wallCode: `${pref}.${idx}`, globalId: Utils.ifcGuid(), ifcClass: "IfcWall",
        x1: sx, y1: sy, x2: ex, y2: ey,
        thickness: thick!==null?thick:isInt?0.10:0.30, height: st.roomHeight,
        wallType: isInt ? "partition" : "external", thicknessKnown: true,
        thicknessSource: thick!==null?"observed":"assumed", dimSource: mLen ? "observed" : "assumed",
        origin: "voice_text", verifiedState: mLen ? "measured" : "default",
        stratigraphy: (isInt?"Tramezzo ":"Muratura ")+Math.round((thick!==null?thick:isInt?.10:.30)*100)+" cm (vocale, stratigrafia non rilevata)",
        innerSide: 1, referenceLine: "inner"
      };
      st.walls.push(nw);
      ProjectStore.setSelected({ type: "wall", id: nw.id }, false);
      ProjectStore.emit("voice_wall");
      if (typeof Plan2D !== "undefined" && Plan2D.fitView) Plan2D.fitView();
      Utils.toast(`✅ ${isInt ? "Tramezzo" : "Parete"} ${nw.wallCode} (${len.toFixed(2)} m → ${dirLbl}) creata! • ↶ Annulla`, 2800);
      return { ok: true, intent: "draw_wall", len, dir: dirLbl, dx, dy, wallId: nw.id };
    }

    if (/(disegna|crea|aggiungi|nuov[ao])\s+(?:un['’]?\s+|una\s+|il\s+|la\s+)?(stanza|vano|camera|bagno|soggiorno|cucina|locale|garage|autorimessa|corridoio)\b/.test(s)) {
      const mDim = dimensionPair(s, 50);
      if(mDim && [mDim.width,mDim.height].some(x=>x<.3||x>100)){
        Utils.toast("Dimensioni del vano fuori intervallo. Specifica entrambe le unità.");
        return {ok:false,reason:"room_range"};
      }
      const sNoDim = mDim ? s.replace(mDim.text, " ") : s;
      const mRoomNum = (mDim?s.slice(0,s.indexOf(mDim.text)):sNoDim).match(/(?:stanza|vano|locale)\s+0*(\d+)\b/);
      const rNum = mRoomNum ? parseInt(mRoomNum[1], 10) : (st.isDemo ? 1 : ProjectStore.nextRoomNumber());
      let L = mDim ? Utils.clamp(mDim.width, 0.30, 100) : 4.00;
      let P = mDim ? Utils.clamp(mDim.height, 0.30, 100) : 3.50;
      const mH = sNoDim.match(/(?:alt[oa]|altezza|\bh)\s*=?\s*(?:di\s*)?(\d+(?:[.,]\d+)?)\s*(cm|centimetr[io]|metr[io]|m)?/);
      const depthLabel=sNoDim.match(/profond(?:o|a|ità|ita)\s*(?:di\s*)?(\d+(?:[.,]\d+)?)\s*(cm|centimetr[io]|metr[io]|m)?/);
      let roomResidue=sNoDim.replace(/\b(?:parete|muro|su|sulla|sul)\s+(?:numero\s+)?\d+[.,]\d+(?:[a-z]|\s+lettera\s+[a-z])?\b/g," ");
      for(const field of [mRoomNum?.[0],mH?.[0],depthLabel?.[0]])if(field)roomResidue=roomResidue.replace(field," ");
      if(/\d/.test(roomResidue))return rejectUnresolvedPreview(txt,"unresolved_numeric_tokens");
      const H = mH ? toMeters(mH[1], 10, (mH[2] && mH[2].startsWith("c")) ? "cm" : (mH[2] ? "m" : "")) : st.roomHeight;
      if(mH&&(H<1.8||H>6))return rejectUnresolvedPreview(txt,"height_range");
      const useMatch = s.match(/\b(soggiorno|camera|bagno|cucina|disimpegno|studio|balcone|ingresso|garage|autorimessa|corridoio)\b/);
      const use = useMatch ? (useMatch[1][0].toUpperCase() + useMatch[1].slice(1)) : `Stanza ${rNum}`;

      const explicitlyAdjacent = /(adiacente|accanto|attaccato|(?:su|sulla|sul|alla|al|a)\s+(?:parete|muro))/.test(s);
      // "Aggiungi vano" extends a current survey. It must not silently draw
      // an isolated rectangle with a second parallel wall.
      const isAdj = explicitlyAdjacent || (!st.isDemo && st.walls.length>0 && /^aggiungi\s/.test(s)) || !!opts.confirmed&&!!opts.id;
      // A standalone room needs two dimensions. Never silently substitute defaults
      // for an incomplete transcript; adjacent rooms can still ask for depth.
      if(!isAdj&&!mDim)return rejectUnresolvedPreview(txt,"dimension_pair");
      const adjRes = isAdj ? findWallByCode(s,false) : {wall:null,missingCode:null};
      if (isAdj && opts.confirmed && opts.id) {
        adjRes.wall=ProjectStore.getWallById(opts.id);
        adjRes.missingCode=null;
      }
      const reject=(reason,message)=>{Utils.toast(message,4500);return {ok:false,reason,message}};
      if (adjRes.missingCode) {
        const avail=st.walls.map(w=>w.wallCode).filter(Boolean).join(", ")||"nessuna";
        return reject("wall_missing",`Parete ${adjRes.missingCode} non trovata! Pareti disponibili: ${avail}`);
      }
      if (isAdj) {
        if(st.isDemo||!st.walls.length)return reject("wall_required","Indica la parete di una pratica attiva.");
        const w=adjRes.wall;
        const depth=s.match(/profond(?:o|a|ità|ita)\s*(?:di\s*)?(\d+(?:[.,]\d+)?)\s*(cm|centimetr[io]|metr[io]|m)?/);
        if(depth&&mDim)return rejectUnresolvedPreview(txt,"conflicting_depth");
        if(depth)P=toMeters(depth[1],50,depth[2]?.startsWith("c")?"cm":depth[2]?"m":"");
        if(depth&&(P<.3||P>100))return rejectUnresolvedPreview(txt,"depth_range");
        // By default the selected wall determines width, whatever the first
        // typed/spoken dimension was. The partial-span controls are explicit.
        L=w?+Utils.wallVec(w).len.toFixed(3):null;
        if(!opts.confirmed&&typeof SurveyFlow!=="undefined"&&(rawText===undefined||opts.fromVoice)){
          SurveyFlow.adjacent(w,L,mDim||depth?P:null,txt,{use,code:`VANO ${String(rNum).padStart(2,"0")}`});
          return {ok:false,reason:"preview"};
        }
        if(!w)return reject("wall_required","Seleziona o indica la parete a cui aggiungere il vano.");
        if(!mDim&&!depth&&!opts.confirmed)return reject("depth_required","Quanto è profondo il nuovo vano?");
        if(opts.confirmed){L=opts.span;P=opts.depth;}
        const res=ProjectStore.addAdjacentRoom(w.id,{
          span:L,depth:P,offset:opts.confirmed?opts.offset:0,sideSign:opts.confirmed?opts.sideSign:1,
          rNum,code:`VANO ${String(rNum).padStart(2,"0")}`,use,
          mat:/bagno|cucina|garage|autorimessa|corridoio/.test(use.toLowerCase())?"ceramica":"parquet",H
        });
        if(!res.ok)return reject(res.reason,res.message);
        L=res.span;P=res.depth;
        res.room.origin="voice_text";
        // An explicitly measured depth (also the reviewed modal value) and
        // the existing host width determine this room; do not mark defaults as measurements.
        res.room.verifiedState=mDim||depth||opts.confirmed?"measured":"default";
        res.room.heightVerified=mH?"measured":"default";
        ProjectStore.emit("voice_room");
        if(typeof Plan2D!=="undefined"&&Plan2D.fitView)Plan2D.fitView();
        Utils.toast(`✅ Vano ${rNum} (${use} ${L.toFixed(2)}×${P.toFixed(2)} m, ${(L*P).toFixed(2)} m²) · muro condiviso`,2800);
        return {ok:true,intent:"draw_room",L,P,H,sharedCount:res.sharedCount,hostWallId:w.id};
      }
      let ox=0;
      if(!st.isDemo&&st.walls.length)ox=Math.max(...st.walls.map(w=>Math.max(w.x1,w.x2)))+.60;
      const roomPoly=[{x:ox,y:0},{x:ox+L,y:0},{x:ox+L,y:P},{x:ox,y:P}];
      ProjectStore.snapshot();
      if(st.isDemo){
        st.isDemo=false;st.name="Rilievo Vocale";
        st.walls=[];st.columns=[];st.rooms=[];st.openings=[];st.electrical=[];st.furniture=[];
      }
      const resR=ProjectStore.addRoomWithSharedWalls(roomPoly,{
        rNum,code:`VANO ${String(rNum).padStart(2,"0")}`,use,
        mat:/bagno|cucina|garage|autorimessa|corridoio/.test(use.toLowerCase())?"ceramica":"parquet",H
      });
      if (resR && resR.room) {
        resR.room.origin = "voice_text";
        resR.room.verifiedState = mDim ? "measured" : "default";
        resR.room.heightVerified = mH ? "measured" : "default";
      }
      ProjectStore.emit("voice_room");
      if (typeof Plan2D !== "undefined" && Plan2D.fitView) Plan2D.fitView();
      const shTxt = resR && resR.sharedCount ? " (muro condiviso)" : "";
      Utils.toast(`✅ Vano ${rNum} (${use} ${L.toFixed(2)}×${P.toFixed(2)} m, ${(L*P).toFixed(2)} m²)${shTxt}!`, 2800);
      return { ok: true, intent: "draw_room", L, P, H };
    }

    if (openingCommand) {
      const wRes = findWallByCode(s,false);
      const explicitHint=/\b(?:parete|parede|muro|su|sulla|sul)\b|\d+[.,]\d+[a-z]+\b/.test(s) || /\d+[.,]\d+\s*[.!?]?$/.test(s) && !/(?:alta|altezza|larga|larghezza|parapetto|da terra|da pavimento)\s*\d+[.,]\d+\s*[.!?]?$/.test(s) && !dimensionPair(s,15);
      if (wRes.missingCode || (!wRes.explicit && explicitHint) || /\d+[.,]\d+[a-z]*\s*(?:o|oppure|e)\s*\d+[.,]\d+/.test(s)) {
        const avail=st.walls.map(w=>w.wallCode).filter(Boolean).join(", ");
        Utils.toast("Controlla il codice della parete. Disponibili sul piano "+(avail||"—"),4200);
        return {ok:false, reason:wRes.ambiguous?"wall_ambiguous":"wall_missing"};
      }
      const w=wRes.wall || (st.walls.length===1 ? st.walls[0] : null);
      if(!w){
        Utils.toast("Seleziona un muro o indica la parete nel comando, ad esempio «crea porta su parete 1.2a».",4100);
        return {ok:false,reason:"wall_required"};
      }
      const isPF = /porta[\s-]*finestra/.test(s);
      const isWin = !isPF && /finestra/.test(s);
      const isAp = /apertura|varco/.test(s);
      const kind = isPF ? "french_door" : (isWin ? "window" : (isAp ? "aperture" : "door"));
      const isEntrance = kind === "door" && /ingresso|blindata|entrata/.test(s);
      const isSlide = /scorrevole/.test(s);
      const isVas = /vasistas|ribalta/.test(s);
      const isFixed = /fiss[oa]/.test(s);

      const tilt=kind==="door"&&/basculante/.test(s);
      let width = tilt?2.40:kind === "door" ? (isEntrance ? 0.90 : 0.80) : (kind === "window" ? 1.20 : 1.20);
      let height = tilt?2.20:kind === "door" ? 2.10 : (kind === "window" ? 1.40 : 2.20);
      const mDim = dimensionPair(s, 15);
      const mW = s.match(/(?:larg[oa]|larghezza|\bl)\s*=?\s*(?:di\s*)?(\d+(?:[.,]\d+)?)\s*(cm|centimetr[io]|metr[io]|m)?/);
      const mH = s.match(/(?:alt[oa]|altezza|\bh)\s*=?\s*(?:di\s*)?(\d+(?:[.,]\d+)?)\s*(cm|centimetr[io]|metr[io]|m)?/);
      const offsetMatches=[...s.matchAll(/\b(?:distanza\s+(?:sx|sinistra|dx|destra)|da\s+(?:sx|sinistra|dx|destra)|dall['’]inizio)\s*(?:di\s*)?=?\s*(\d+(?:[.,]\d+)?)\s*(cm|centimetr[io]|metr[io]|m)?\b/g)];
      const suffixOffset=[...s.matchAll(/\b(\d+(?:[.,]\d+)?)\s*(cm|centimetr[io]|metr[io]|m)\s+(?:dall['’]inizio|dal bordo sinistro|da sinistra|dal bordo destro|da destra)\b/g)];
      if(offsetMatches.length+suffixOffset.length>1)return rejectUnresolvedPreview(txt,"conflicting_offset");
      const offs=offsetMatches[0]||suffixOffset[0];
      const unit=u=>u?.startsWith("c")?"cm":u?"m":"";
      const mHp=s.match(/(?:parapetto|hp|da terra|da pavimento)\s*=?\s*(?:di\s*)?(\d+(?:[.,]\d+)?)\s*(cm|centimetr[io]|metr[io]|m)?/);
      if(kind!=="window"&&mHp)return rejectUnresolvedPreview(txt,"sill_on_door");
      let dimensionText=s.replace(/\b(?:su|sulla|sul|al|alla|a)\s+(?:parete\s+|muro\s+)?(?:numero\s+)?\d+(?:[.,]\d+|\s+\d+)(?:[a-z]|\s+lettera\s+[a-z])?\b/g,' ').replace(/\b(?:parete|muro)\s+(?:numero\s+)?\d+(?:[.,]\d+|\s+\d+)?(?:[a-z]|\s+lettera\s+[a-z])?\b/g,' ').replace(/\b\d+\s*(?:ante|anta|battenti|battente)\b/g,' ');
      if(offs)dimensionText=dimensionText.replace(offs[0]," ");
      if(mHp)dimensionText=dimensionText.replace(mHp[0]," ");
      if(mDim&&(mW||mH)||!mDim&&!!mW!==!!mH)return rejectUnresolvedPreview(txt,"opening_dimensions_required");
      if(mDim)dimensionText=dimensionText.replace(mDim.text," ");
      if(mW)dimensionText=dimensionText.replace(mW[0]," ");
      if(mH)dimensionText=dimensionText.replace(mH[0]," ");
      if(/\d/.test(dimensionText))return rejectUnresolvedPreview(txt,"unresolved_numeric_tokens");
      const explicitDim = !!(mDim || mW && mH);
      if (mDim) { width = mDim.width; height = mDim.height; }
      if (mW) width = toMeters(mW[1], 15, unit(mW[2]));
      if (mH) height = toMeters(mH[1], 15, unit(mH[2]));
      const singleLeaf=/\b(?:1|una|un)\s*(?:ant|battent)/.test(s);
      if(!mDim&&!mW && (kind==='window'||kind==='french_door') && (singleLeaf||isVas)) width=kind==='window' ? .80 : .90;
      if(!mDim&&!mH && isVas&&kind==='window') height=.70;
      const mLeaves = s.match(/(\d+)\s*(?:battent|ant)/);
      const leaves = tilt?1:mLeaves ? parseInt(mLeaves[1], 10) : (width >= 1.15 ? 2 : 1);
      if (leaves < 1 || leaves > 6) { Utils.toast("Indica da 1 a 6 ante."); return {ok:false, reason:"leaves_range"}; }
      const zElev = kind === "window" ? (mHp ? toMeters(mHp[1], 15, unit(mHp[2])) : (isVas ? 1.60 : 1.00)) : 0;

      {
        const wallH = w.height || st.roomHeight, wallL = Utils.wallVec(w).len;
        if (width < 0.40 || height < 0.40 || width > wallL - 0.10 + 1e-6 || (kind!=="window" && zElev + height > wallH - .05 + 1e-6)) {
          Utils.toast("⚠️ Apertura " + width + " × " + height + " m con parapetto " + zElev +
            " m incompatibile con la parete " + wallL.toFixed(2) + " × " + wallH.toFixed(2) + " m. Correggi le misure.", 5800);
          return { ok: false, reason: kind==="window"?"window_outside_wall":kind+"_outside_wall", width, height, zElev };
        }
      }

      const wallLen=Utils.wallVec(w).len;
      const position=offs?toMeters(offs[1],15,unit(offs[2])):null;
      const fromRight=offs&&/\b(?:dx|destr[oa])\b/.test(offs[0]);
      const pos=position===null?Math.max(.05,+((wallLen-width)/2).toFixed(2)):fromRight?+(wallLen-width-position).toFixed(3):position;
      if(pos<.05-1e-6||pos+width>wallLen-.05+1e-6)return rejectUnresolvedPreview(txt,"opening_offset_outside_wall");
      if(st.openings.some(o=>o.hostWallId===w.id &&
        Math.min(pos+width,Number(o.distanceFromStart)+Number(o.width))-Math.max(pos,Number(o.distanceFromStart))>.0001 &&
        Math.min(zElev+height,Number(o.zElevation||0)+Number(o.height||st.roomHeight))-Math.max(zElev,Number(o.zElevation||0))>.0001)){
        Utils.toast("Il centro della parete "+w.wallCode+" è già occupato. Posiziona l’apertura in un tratto libero in pianta.",4500);
        return {ok:false,reason:"opening_overlap"};
      }
      ProjectStore.snapshot();
      const pref = kind === "door" ? "P" : (kind === "french_door" ? "PF" : (kind === "aperture" ? "A" : "F"));
      const cnt = st.openings.filter(o => o.kind === kind).length + 1;
      const dist = pos;
      const op = {
        id: Utils.uid("op"), globalId: Utils.ifcGuid(),
        ifcClass: kind === "door" ? "IfcDoor" : "IfcWindow",
        kind, code: isEntrance ? "P0" : `${pref}${cnt}`, isEntrance,
        hostWallId: w.id, distanceFromStart: dist, width, height, zElevation: zElev,
        side: 1, doorType: tilt?"basculante":isSlide ? "scorrevole" : "battente",
        openMode: tilt?"basculante":isFixed ? "fisso" : (isSlide ? "scorrevole" : (isVas ? "vasistas" : "battente")),
        isFixed, leaves, swingDir: /destra|dx/.test(s) ? "DX" : "SX", swingSense: "spingere",
        hasShutterBox: /cassonett/.test(s),
        origin: "voice_text", measuredDimensions: explicitDim&&!opts.fromVoice?["width","height"]:[], verifiedState: explicitDim ? (opts.fromVoice?"to_verify":"measured") : "default"
      };
      st.openings.push(op);
      ProjectStore.setSelected({ type: "opening", id: op.id }, false);
      ProjectStore.emit("voice_opening");
      if(kind==="window" && zElev+height>(w.height||st.roomHeight)+1e-6) Utils.toast(op.code+" • Altezza oltre la parete. Verifica parapetto e quota.",4800); else Utils.toast(`✅ ${op.code} (${Math.round(width*100)}×${Math.round(height*100)} cm) aggiunta su parete ${w.wallCode}!`, 2600);
      return { ok: true, intent: "opening", code: op.code };
    }

    if (/^(?:(?:aggiungi|inserisci|crea)\s+)?(?:(?:un[ao]?|il|la|\d+)\s+)?(?:punt[oi]\s+luce|luc[ei]|lampad[ae]|plafonier[ae])\b/.test(s) && /soffitt/.test(s)) {
      const mCnt = s.match(/(?:aggiungi|inserisci|metti)?\s*(\d+)\s+(?:punt|luc|lamp|plafon)/);
      const count = mCnt ? parseInt(mCnt[1], 10) : 1;
      if(count<1||count>12)return rejectUnresolvedPreview(txt,"light_count_range");
      const mDist = s.match(/(?:distanti|distanza|spaziati)\s*(?:di\s*)?(\d+(?:[\.,]\d+)?)\s*(cm|m)?/);
      const spacing = mDist ? toMeters(mDist[1], 10, mDist[2] || "cm") : 1.00;
      const { cx, cy } = getActiveRoomCenter();

      ProjectStore.snapshot();
      const startX = cx - ((count - 1) * spacing) / 2;
      for (let i = 0; i < count; i++) {
        st.electrical.push({
          id: Utils.uid("el"), globalId: Utils.ifcGuid(), ifcClass: "IfcLightFixture", predefinedType: "POINTSOURCE",
          family: "elec_base", variant: "ceiling_light", kind: "ceiling_light",
          layer: "IMPIANTI_LUCE", label: count > 1 ? `Luce Soffitto ${i + 1}` : "Luce Soffitto",
          hostWallId: null, x: +(startX + i * spacing).toFixed(3), y: +cy.toFixed(3), zElevation: st.roomHeight,
          origin: "voice_text", verifiedState: "measured"
        });
      }
      ProjectStore.emit("voice_lights");
      Utils.toast(`💡 Aggiunti ${count} punti luce a soffitto (passo ${Math.round(spacing*100)} cm)!`, 2600);
      return { ok: true, intent: "ceiling_lights", count };
    }

    if (/^(?:(?:aggiungi|inserisci|crea|metti)\s+)?(?:(?:un[ao]?|il|la|lo|\d+)\s+)?(?:interruttor[ei]|placch?[ae]|pres[ae]|termosifon[ei]|radiator[ei]|termoarred[oi]|quadr[oi]|caldai[ae]|clima|condizionator[ei]|split|fancoil|estintor[ei]|idrant[ei]|pulsant[ei]|luce\s+(?:di\s+)?emergenza|applique|punt[oi]\s+luce)\b/.test(s)) {
      const wRes = findWallByCode(s,false);
      if (wRes.missingCode) {
        const avail = st.walls.map(w => w.wallCode).filter(Boolean).join(", ") || "nessuna";
        Utils.toast(`⚠️ Parete ${wRes.missingCode} non trovata! Pareti disponibili: ${avail}`, 3600);
        return { ok: false, reason: "wall_missing" };
      }
      const w = wRes.wall || (st.walls.length===1?st.walls[0]:null);
      if (!w) { Utils.toast("Indica o seleziona la parete per l'impianto."); return { ok:false, reason:"wall_required" }; }
      const mCnt = s.match(/^(?:(?:aggiungi|inserisci|crea|metti)\s+)?(\d+)\s+/);
      const count = mCnt ? parseInt(mCnt[1], 10) : 1;
      if(count<1||count>8)return rejectUnresolvedPreview(txt,"mep_count_range");
      const len = Utils.wallVec(w).len;
      const step = len / (count + 1);

      let tpl = { ifcClass: "IfcSwitchingDevice", family: "elec_base", variant: "switch", kind: "switch", layer: "IMPIANTI_LUCE", label: "Interruttore", z: 1.10, L: 0.12, H: 0.08 };
      if(/pulsant|luce\s+(?:di\s+)?emerg/.test(s)){
        const key=/pulsant/.test(s)?'pulsante_em':'luce_em';
        const fam=BIM_CATALOG.antincendio.find(a=>a.variants.some(v=>v.id===key));
        const v=fam.variants.find(x=>x.id===key);
        tpl={ifcClass:v.ifcClass||fam.ifcClass,predefinedType:v.predefinedType,kind:key,family:fam.family,variant:key,layer:fam.layer,L:v.L,H:v.H,P:.06,label:v.label,z:v.defaultZ};
      } else if (/pres/.test(s)) {
        const bt = /505/.test(s) ? "505" : (/504/.test(s) ? "504" : (/circ/.test(s) ? "Circolare" : "503"));
        tpl = { ifcClass: "IfcOutlet", predefinedType: "POWEROUTLET", family: "outlets", variant: "outlet_" + bt.toLowerCase(), kind: "outlet", boxType: bt, layer: "IMPIANTI_FM", label: `Presa ${bt}`, z: 0.30, L: 0.12, H: 0.08 };
      } else if (/termosifon|radiator|termoarred/.test(s)) {
        const mEl = s.match(/(\d+)\s*element/);
        const els = mEl ? parseInt(mEl[1], 10) : 8;
        if(els<2||els>30)return rejectUnresolvedPreview(txt,"radiator_elements_range");
        const mat = /ghis/.test(s) ? "Ghisa" : (/termoarred/.test(s) ? "Termoarredo" : "Alluminio");
        tpl = { ifcClass: "IfcSpaceHeater", predefinedType: "RADIATOR", family: "radiator", variant: mat.toLowerCase(), kind: "radiator", mat, elements: els, layer: "IMPIANTI_IDRAULICI", label: mat === "Termoarredo" ? "termoarr." : `term.${mat.slice(0,5).toLowerCase()}.`, z: mat === "Termoarredo" ? 1.25 : 0.50, L: mat === "Termoarredo" ? 0.50 : +(els * 0.10).toFixed(2), H: mat === "Termoarredo" ? 1.20 : 0.60 };
      } else if (/quadr/.test(s)) {
        const mM = s.match(/(\d+)\s*modul/);
        const mods = mM ? parseInt(mM[1], 10) : 9;
        if(mods<3||mods>48)return rejectUnresolvedPreview(txt,"panel_modules_range");
        tpl = { ifcClass: "IfcDistributionBoard", predefinedType: "DISTRIBUTIONBOARD", family: "panel", variant: "q_9", kind: "panel", modules: mods, layer: "IMPIANTI_FM", label: `Quadro ${mods}M`, z: 1.50, L: 0.28, H: 0.18 };
      } else if (/caldai/.test(s)) {
        const power=s.match(/(\d+(?:[.,]\d+)?)\s*kw\b/);
        if(power&&(+power[1].replace(",",".")<=0||+power[1].replace(",",".")>1000))return rejectUnresolvedPreview(txt,"boiler_power_range");
        tpl = { ifcClass: "IfcBoiler", predefinedType: "WATER", family: "boiler", variant: "caldaia", kind: "caldaia", install: /estern/.test(s) ? "Esterna" : "Interna", kw: power?String(+power[1].replace(",",".")):"24", powerSource:power?"measured":"default", layer: "IMPIANTI_GAS", label: "Caldaia", z: 1.65, L: 0.44, H: 0.74 };
      } else if (/clima|condizionator|split|fancoil/.test(s)) {
        const isFc = /fancoil/.test(s);
        const mBtu = s.match(/(\d{4,5})\s*btu/);
        const mKw = s.match(/(\d+(?:[\.,]\d+)?)\s*kw/);
        if(mBtu&&mKw)return rejectUnresolvedPreview(txt,"power_units_conflict");
        if(mBtu&&+mBtu[1]<=0||mKw&&+mKw[1].replace(",",".")<=0)return rejectUnresolvedPreview(txt,"power_range");
        const btu = mBtu ? parseInt(mBtu[1], 10) : (mKw ? Math.round(parseFloat(mKw[1].replace(",", ".")) * 3412) : null);
        const kwC = mKw ? +parseFloat(mKw[1].replace(",", ".")).toFixed(2) : (btu ? +(btu / 3412).toFixed(2) : null);
        const hvacMode = /solo\s*fredd|raffresc/.test(s) ? "cool" : (/solo\s*cald|riscald/.test(s) ? "heat" : "both");
        tpl = {
          ifcClass: "IfcUnitaryEquipment", predefinedType: isFc ? "FANCOIL" : "SPLITSYSTEM",
          family: "hvac", variant: isFc ? "fancoil" : "ac_split", kind: isFc ? "fancoil" : "ac_split",
          layer: "IMPIANTI_IDRAULICI",
          label: isFc ? (btu ? `Fancoil ${Math.round(btu/1000)}k BTU` : "Fancoil") : (btu ? `Split ${Math.round(btu/1000)}k BTU` : "Clima Split"),
          btu: btu || undefined, hvacMode, kwCool: kwC || undefined, kwHeat: (hvacMode !== "cool" && kwC) ? kwC : undefined, kw: kwC ? String(kwC) : "",
          z: isFc ? 0.35 : 2.30, L: isFc ? 0.90 : 0.85, H: isFc ? 0.55 : 0.28,
          powerSource: (mBtu || mKw) ? "measured" : "missing"
        };
      } else if (/estintor/.test(s)) {
        tpl = { ifcClass: "IfcFireSuppressionTerminal", predefinedType: "USERDEFINED", family: "fire_ext", variant: "ext_polv", kind: "ext_polv", extType: "Polvere", kg: 6, radius: 15, layer: "SICUREZZA_ANTINCENDIO", label: "Estintore Polvere 6 kg", z: 0.90, L: 0.22, H: 0.58 };
      } else if (/idrant/.test(s)) {
        tpl = { ifcClass: "IfcFireSuppressionTerminal", predefinedType: "FIREHYDRANT", family: "fire_hydrant", variant: "idrante_45", kind: "idrante_45", radius: 20, layer: "SICUREZZA_ANTINCENDIO", label: "Idrante UNI 45", z: 1.10, L: 0.55, H: 0.65 };
      } else if (/applique|punto\s+luce/.test(s)) {
        tpl = { ifcClass: "IfcLightFixture", predefinedType: "POINTSOURCE", family: "elec_base", variant: "wall_sconce", kind: "wall_sconce", layer: "IMPIANTI_LUCE", label: "Punto Luce Parete", z: 2.10, L: 0.14, H: 0.20 };
      }

      const unit=u=>u?.startsWith("c")?"cm":u?"m":"";
      const mPos=s.match(/\b(?:distanza\s+(?:sx|sinistra|dx|destra)|da\s+(?:sx|sinistra|dx|destra))\s*(?:di\s*)?(\d+(?:[.,]\d+)?)\s*(cm|centimetr[io]|metr[io]|m)?\b/);
      const mZ=s.match(/\b(?:quota|altezza|parapetto)\s*(?:di\s*)?(\d+(?:[.,]\d+)?)\s*(cm|centimetr[io]|metr[io]|m)?\b/);
      let remains=s.replace(/\b(?:parete|muro)\s+(?:numero\s+)?\d+[.,]\d+(?:[a-z]|\s+lettera\s+[a-z])?\b/g," ");
      if(mCnt)remains=remains.replace(mCnt[0]," ");
      if(mPos)remains=remains.replace(mPos[0]," ");
      if(mZ)remains=remains.replace(mZ[0]," ");
      if(tpl.kind==="radiator")remains=remains.replace(/\b\d+\s*element[oi]\b/g," ");
      if(tpl.kind==="panel")remains=remains.replace(/\b\d+\s*modul[oi]\b/g," ");
      if(tpl.kind==="outlet")remains=remains.replace(/\b50[345]\b/g," ");
      if(["fancoil","ac_split","caldaia"].includes(tpl.kind))remains=remains.replace(/\b\d+(?:[.,]\d+)?\s*(?:kw|btu)\b/g," ");
      if(/\d/.test(remains)||mPos&&count!==1)return rejectUnresolvedPreview(txt,"unresolved_mep_quantity");
      const d=mPos?toMeters(mPos[1],15,unit(mPos[2])):null;
      const position=d===null?null:/\b(?:dx|destra)\b/.test(mPos[0])?+(len-d).toFixed(3):d;
      const height=mZ?toMeters(mZ[1],15,unit(mZ[2])):tpl.z;
      const half=(tpl.L||.14)/2, halfH=(tpl.H||.10)/2;
      if(position!==null&&(position<half+.04||position>len-half-.04)||mZ&&(height<Math.max(.15,halfH)||height>Math.min(w.height-.12,w.height-halfH)))return rejectUnresolvedPreview(txt,"mep_outside_wall");
      if(step<2*half+.04&&count>1)return rejectUnresolvedPreview(txt,"mep_spacing");
      ProjectStore.snapshot();
      for (let i = 0; i < count; i++) {
        const dPos = position===null?+Utils.clamp(step * (i + 1), 0.20, Math.max(0.20, len - 0.20)).toFixed(2):position;
        st.electrical.push({
          id: Utils.uid("el"), globalId: Utils.ifcGuid(), ...tpl,
          hostWallId: w.id, distanceFromStart: dPos, zElevation: height, side: 1,
          origin: "voice_text", verifiedState: "measured"
        });
      }
      ProjectStore.emit("voice_mep");
      Utils.toast(`✅ Aggiunt${count > 1 ? "i " + count : "o"} ${tpl.label} su parete ${w.wallCode}!`, 2600);
      return { ok: true, intent: "mep", count, kind: tpl.kind };
    }

    Utils.toast("❓ Comando non riconosciuto. Prova: 'Disegna una parete di 4 metri', 'Altezza appartamento 3 metri', 'Disegna stanza 1 4x3' o 'Inserisci un divano'", 3400);
    return { ok: false, reason: "unrecognized" };
  }

  let _micSilenceTimer = null;
  function _setMicVisual(on) {
    ["btnMicToggle", "btnFloatMic", "bbMic"].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.classList.toggle("listening", !!on);
    });
  }

  function recognitionSignature(text) {
    const en=typeof AppLocale!=="undefined"&&AppLocale.isEnglish();
    const canonical=en?normalizeSpokenEnglish(text):null;
    return normalizeSpokenItalian(canonical||text).replace(/[.!?]$/,'').replace(/\s+/g,' ').trim();
  }

  function createSpeechSession(sr, opts = {}) {
    const ci = opts.inputEl || ((typeof document !== "undefined") ? document.getElementById("cmdInput") : null);
    let lastInterim = "", committed = false, abortedOrErrored = false, gotAnyEvent = false, lastFinalText = "", lastShown="", edited=false;
    let lastResults = [], startTime=0;
    const clearWatch = () => { if (_micSilenceTimer) { clearTimeout(_micSilenceTimer); _micSilenceTimer = null; } };
    const focusPreview = () => { if (ci && typeof ci.focus === "function") ci.focus(); };
    const previewOnly = (text, why) => {
      committed=true;lastFinalText=text;clearWatch();
      if(!edited)showCommand(ci,text);
      Utils.toast(why,4500);focusPreview();
    };
    const cancelSession = (reason, toastMsg) => {
      abortedOrErrored = true; committed = true; clearWatch(); listening = false;
      _setMicVisual(false); if (toastMsg) Utils.toast(toastMsg, 3800); focusPreview(); return reason;
    };
    const armWatch = (delay) => {
      clearWatch(); _micSilenceTimer = setTimeout(()=>{
        if(!listening||committed)return;
        abortedOrErrored=true;committed=true;listening=false;
        try{if(typeof sr.abort==="function")sr.abort();else if(typeof sr.stop==="function")sr.stop();}catch(_){}
        _setMicVisual(false);Utils.toast("🎤 Tempo di dettatura terminato: controlla il testo e premi ▶. Nessuna modifica applicata.",4200);focusPreview();
      },delay);
    };
    sr.onstart = () => {
      listening=true;committed=false;abortedOrErrored=false;lastInterim="";gotAnyEvent=false;lastFinalText="";lastShown=ci?.value||"";edited=false;lastResults=[];startTime=Date.now();
      _setMicVisual(true);Utils.toast("🎤 In ascolto. I risultati incerti restano da confermare con ▶.",3000);
      armWatch(opts.timeoutMs || 10000);
    };
    sr.onspeechstart=()=>{gotAnyEvent=true;armWatch(opts.maxSpeechMs||25000);};
    sr.onresult = e => {
      if(abortedOrErrored||committed)return;
      if(ci && ci.value!==lastShown && lastShown!=="")edited=true;
      gotAnyEvent=true;armWatch(Math.max(1000,(opts.maxSpeechMs||25000)-(Date.now()-startTime)));
      const results=e?.results||[], from=Number.isInteger(e?.resultIndex)?e.resultIndex:0;
      // Web Speech results are cumulative. Preserve preceding final chunks even
      // when resultIndex points at a later result; never execute half a command.
      for(let i=from;i<results.length;i++)lastResults[i]=results[i];
      if(results.length<lastResults.length)lastResults.length=results.length;
      const best=lastResults.filter(Boolean), pieces=best.map(r=>String(r?.[0]?.transcript||"").trim()).filter(Boolean);
      const text=pieces.join(" ").trim();
      if(text){lastInterim=text;if(!edited){showCommand(ci,text);lastShown=text;}}
      if(!text||!best.length||best.length!==lastResults.length||best.some(r=>!r.isFinal))return;
      const signature=recognitionSignature(text);
      const alternatives=best.flatMap(r=>Array.from(r).slice(1).map(a=>({a,r}))).filter(({a})=>a?.transcript);
      const uncertain=best.some(r=>{const c=Number(r?.[0]?.confidence);return Number.isFinite(c)&&c>0&&c<0.7;});
      const conflict=alternatives.some(({a,r})=>{
        const candidate=recognitionSignature(String(a.transcript));
        const chosen=recognitionSignature(String(r[0].transcript));
        const confidence=Number(a.confidence),top=Number(r[0].confidence);
        if(!candidate||candidate===chosen)return false;
        // Conflicting numbers, actions or wall references need manual review;
        // very weak alternatives are not a reason to interrupt good dictation.
        if(Number.isFinite(confidence)&&confidence>0&&Number.isFinite(top)&&top-confidence>0.20)return false;
        return true;
      });
      const destructive=/\b(?:cancella|elimina|azzera|nuovo rilievo|delete|reset|clear all)\b/.test(signature);
      if(edited||uncertain||conflict||destructive){previewOnly(text,edited?"🎤 Hai modificato il testo: premi ▶ per eseguire il tuo comando.":"🎤 Verifica il comando riconosciuto (quote o azione dubbie), poi premi ▶. Nessuna modifica applicata.");return;}
      committed=true;lastFinalText=text;clearWatch();
      run(text,{fromVoice:true,confirmGlobal:opts.confirmGlobal!==false});
    };
    sr.onnomatch=()=>cancelSession("nomatch","🎤 Comando non riconosciuto: controlla il testo. Nessuna modifica applicata.");
    sr.onerror = e => {
      if(committed&&!abortedOrErrored)return;
      const err=e?.error?String(e.error):"errore";
      const msg=err==="not-allowed"||err==="service-not-allowed"?"🎤 Permesso negato. Usa testo o Whisper offline.":err==="aborted"?"🎤 Dettatura interrotta. Il testo provvisorio non è stato eseguito.":`🎤 Voce interrotta (${err}): controlla o scrivi il comando.`;
      cancelSession(err,msg);
    };
    sr.onend = () => {
      clearWatch();listening=false;_setMicVisual(false);
      if(!committed&&!abortedOrErrored&&lastInterim)Utils.toast("ℹ️ Trascrizione provvisoria: controlla e premi ▶.",3200);
    };
    return {getState:()=>({listening,committed,abortedOrErrored,lastInterim,lastFinalText})};
  }

  // The optional offline companion is deliberately a separate page: the core
  // HTML keeps its strict no-network CSP and no model/runtime dependency.
  function openOfflineVoice() {
    toggleBar(true,false);
    if(listening&&recog){try{recog.abort();}catch(_){}}
    const token=Array.from(crypto.getRandomValues(new Uint32Array(4)),x=>x.toString(16)).join('-');
    const lang=typeof AppLocale!=="undefined"&&AppLocale.isEnglish()?"en":"it";
    let url,pop;try{url=new URL('voice-offline.html',location.href);url.hash='token='+encodeURIComponent(token)+'&lang='+lang;pop=window.open(url.href,'_blank');}catch(_){pop=null;}
    if(!pop){Utils.toast("Apri voice-offline.html accanto all'app, poi incolla la trascrizione nella barra.",4500);return;}
    pendingOffline={win:pop,token,origin:url.origin,localFile:url.protocol==='file:'};
    if(typeof UI!=="undefined")UI.closeModals();
  }
  if(typeof window!=="undefined"&&window.addEventListener)window.addEventListener('message',e=>{
    const p=pendingOffline,d=e.data;
    if(!p||e.source!==p.win||!(p.localFile?(e.origin==='null'||e.origin==='file://'):e.origin===p.origin)||!d||d.type!=='or-whisper-transcript'||d.token!==p.token||typeof d.text!=="string")return;
    const text=d.text.trim();if(!text||text.length>500)return;
    pendingOffline=null;toggleBar(true);showCommand(document.getElementById('cmdInput'),text);
    Utils.toast("🎤 Whisper offline: controlla testo e quote, poi premi ▶. Nessuna modifica automatica.",4500);
  });

  function toggleMic() {
    toggleBar(true,false);
    const pa=typeof UI !== "undefined" && UI.isPaMode && UI.isPaMode();
    if(pa){
      const m=document.getElementById("modalVoiceConsent");if(m){m.classList.add("open");const cloud=document.getElementById("btnEnableCloudVoice");if(cloud){cloud.hidden=true;cloud.style.display="none";}}
      Utils.toast("🏛️ Modalità PA: solo testo o Whisper offline. Nessun servizio cloud.",3500);return;
    }
    const cloud=document.getElementById("btnEnableCloudVoice");if(cloud){cloud.hidden=false;cloud.style.display="";}
    if (!cloudVoiceAllowed) {
      const m = document.getElementById("modalVoiceConsent");
      if (m) m.classList.add("open");
      return;
    }
    const ci = document.getElementById("cmdInput");
    if (!SpeechRec) {
      Utils.toast("ℹ️ Dettatura browser non supportata su questo dispositivo: scrivi qui o usa il 🎤 della tastiera.", 3600);
      if (ci && typeof ci.focus === "function") ci.focus();
      return;
    }
    if (listening && recog) {
      try { if (typeof recog.abort === "function") recog.abort(); else recog.stop(); } catch (_) {}
      return;
    }
    try {
      recog = new SpeechRec();
      recog.lang = typeof AppLocale!=="undefined"?AppLocale.speechLang():"it-IT";
      recog.continuous = false;
      recog.interimResults = true;
      recog.maxAlternatives = 3;
      createSpeechSession(recog, { inputEl: ci, confirmGlobal: true });
      showCommand(ci, "");
      recog.start();
    } catch (_) {
      Utils.toast("ℹ️ Avvio microfono non disponibile: digita il comando qui sotto.", 3400);
      if (ci && typeof ci.focus === "function") ci.focus();
    }
  }

  function toggleBar(forceOpen, focus=true) {
    const bar = document.getElementById("cmdBar"), chips = document.getElementById("cmdChips"), topBtn = document.getElementById("btnVoiceBar");
    const open = forceOpen !== undefined ? forceOpen : !(bar && bar.classList.contains("open"));
    if (bar) bar.classList.toggle("open", open);
    if (chips) chips.classList.toggle("open", open);
    if (topBtn) topBtn.classList.toggle("active", open);
    if (typeof Plan2D !== "undefined" && Plan2D.render) Plan2D.render();
    if(open&&typeof SurveyFlow!=="undefined")SurveyFlow.chips();
    if (open && focus) { const ci = document.getElementById("cmdInput"); if (ci && typeof ci.focus === "function") ci.focus(); }
  }

  return {
    run, normalizeSpokenItalian, normalizeSpokenEnglish, normalizeEnglishNumbers, parseStrictMeasure, isNegatedCommand,
    findRoomByQuery, findWallByCode, findOpeningByCode, createSpeechSession,
    toggleMic, toggleBar, openOfflineVoice, recognitionSignature,
    disableCloudVoice() { cloudVoiceAllowed = false; if (listening && recog) { try { recog.abort(); } catch (_) {} } },
    enableCloudVoice() {
      if (typeof UI !== "undefined" && UI.isPaMode && UI.isPaMode()) {
        Utils.toast("🏛️ Modalità PA attiva: impossibile abilitare voce cloud.", 3400);
        if (typeof UI !== "undefined") UI.closeModals();
        return;
      }
      cloudVoiceAllowed = true;
      if (typeof UI !== "undefined") UI.closeModals();
      toggleMic();
    }
  };
})();
