const Envelope=(()=>{
const dark=false, sourceData={"p":[[1135,1138,1146,1151,1655,1667,1671,1667,1657,1153,1143,1135],[2268.9,2275.5,2291.2,2300.9,3309.1,3331.8,3340.5,3331.8,3311.9,2305.5,2286.3,2269.6],[996.8,1008.1,1035.6,1076.5,1555.8,1646.5,1657.5,1704.8,1615.1,1130.4,1077.8,1006.9],[2254.2,2262.2,2281.2,2293.1,3298.1,3325.7,3336.3,3325.7,3301.6,2298.7,2275.3,2255],[619.8,653.7,734.5,873.3,1285.2,1590.4,1620.7,1807.8,1500.7,1068.7,900.1,657.7],[2133.8,2153,2199,2228.1,3207,3275.1,3301.6,3275.1,3215.6,2241.7,2184.6,2135.8],[544.4,582.9,674.2,832.6,1231.1,1579.2,1613.4,1828.4,1477.9,1056.3,864.5,587.8],[2124,2144.1,2192.3,2222.8,3199.5,3271,3298.7,3271,3208.6,2237,2177.2,2126.1],[469,512,614,792,1177,1568,1606,1849,1455,1044,829,518],[650.2,743.7,1013.8,1222.5,1787.8,2392.3,2667.3,2392.3,1856.6,1331.6,921.7,659.5],[469,512,614,792,1177,1568,1606,1849,1455,1044,829,518],[644.5,737.8,1008.1,1217.2,1780.3,2387,2663.3,2387,1849.3,1326.7,916,653.8]],"temp":[[20,20,20,20,26,26,26,26,26,20,20,20],[19.5,19.6,19.7,19.7,25.7,25.9,25.9,25.9,25.8,19.8,19.6,19.5],[19.4,19.5,19.6,19.7,25.7,25.8,25.9,25.8,25.7,19.7,19.6,19.4],[18.5,18.7,19,19.2,25.2,25.6,25.7,25.6,25.3,19.3,18.9,18.6],[18.5,18.6,19,19.2,25.2,25.5,25.7,25.5,25.2,19.3,18.9,18.5],[0.9,2.7,7.2,9.9,15.7,20.4,22.2,20.4,16.3,11.2,5.8,1.1],[0.7,2.6,7.1,9.9,15.7,20.3,22.1,20.3,16.3,11.2,5.7,0.9],[0.6,2.5,7,9.8,15.6,20.3,22.1,20.3,16.2,11.1,5.6,0.8]],"ur":[73,69.5,61,65.1,66.1,65.6,60.2,77.3,78.6,78.7,90.6,79.5]},css="*{box-sizing:border-box}main{height:100%;overflow:auto;overscroll-behavior:contain;color:#142e45;font:14px/1.38 \"Segoe UI\",Roboto,Arial,sans-serif;font-variant-numeric:tabular-nums}header,.row,.align,.stats,nav,.key{display:flex;align-items:center;justify-content:space-between;gap:6px}header{position:sticky;z-index:5;top:0;background:#fff;padding:12px 15px 9px;border-bottom:1px solid #dfe7ed}small{font-size:10px;font-weight:800;letter-spacing:1px;color:#0a7367}h2{font-size:20px;margin:0}h3{margin:10px 0;font-size:16px}em{font-size:13px;font-weight:500;color:#44617a}section{padding:10px clamp(10px,3vw,16px) 25px}button,input,select{font:inherit;border:1px solid #d0dde6;border-radius:9px;color:#183852;padding:9px 10px;background:white;min-width:0}button,select,summary{cursor:pointer;font-size:13px;font-weight:650}button:hover,select:hover{border-color:#4085a3}button:focus-visible,select:focus-visible{outline:2px solid #2781ad}.row>*{flex:1}.row select:first-child{flex:1.55}.stats{margin:10px 0;gap:2px;padding:8px 0;border-radius:10px;background:#edf5f7}.stats span{flex:1;text-align:center;font-size:11px;color:#40586b}.stats b{font-size:18px;display:block;color:#112f4b}.stats span+span{border-left:1px solid #c9dde4}.stats span:first-child b{color:#00685b}nav{background:#e8eef3;padding:3px;border-radius:10px;gap:0}nav button{flex:auto;font-size:clamp(11px,3vw,13px);padding:9px 3px;border:0;background:transparent}nav .active,.primary{background:#103955;color:white}.primary{background:#046859}svg{display:block;width:100%;max-height:42vh;margin:4px auto}.touch{cursor:pointer}.align,.key{font-size:12px;color:#42617a;margin:5px 0 10px}.key{justify-content:center;gap:15px}.key b{color:#005bb2}.key strong{color:#ab3e16}.small{background:#e7f2f7;border:0;padding:7px 10px;font-size:12px}.layer,.heads{width:100%;display:grid;grid-template-columns:1fr 54px 40px;align-items:center;text-align:right;font-size:13px}.layer{border:none;border-top:1px solid #e3ebee;border-radius:0;padding:7px 0;font-weight:550}.layer:hover{background:#f0f8fa}.heads{font-size:11px;color:#47627a;padding-bottom:4px}.layer :first-child,.heads :first-child{text-align:left;overflow-wrap:anywhere}.layer b{font-size:12px;font-weight:500;color:#435b6d}i{display:inline-block;width:10px;height:10px;margin-right:6px;border-radius:2px}.eq,.note{background:#f0f5f8;padding:10px 12px;border-radius:9px;font-size:13px;line-height:1.55;margin-bottom:10px}.note{background:#fff5e0;color:#754407}table{border-collapse:collapse;width:100%;font-size:12px}td,th{text-align:right;border-bottom:1px solid #e4ecf1;padding:4px 2px}.chosen{background:#ebf9f4}th:first-child,td:first-child{text-align:left}details,p{font-size:13px;margin:12px 0}summary,a{color:#005f82}form input{width:100%;padding:8px 4px}form label{display:block;margin:10px 0}form .primary{margin-top:20px;width:100%}form table{table-layout:fixed}form th:first-child{width:32px}form td input{appearance:textfield;font-size:13px}input::-webkit-inner-spin-button{appearance:none}\nselect{min-height:40px;padding:4px 5px}input{min-height:38px}\n";
const refURL='https://comune.rossana.cn.it/cgi-bin/agc/122212959_Tav%20B3%20-%20Relazione%20specialistica%20L10%20e%20simulazione%20APE.pdf', skURL='https://www.stiferite.com/pdf/Schede_Tecniche/Scheda_tecnica_STIFERITE_CLASS_SK.pdf'
const F=(x,k=1)=>Number(x).toFixed(k).replace('.',','),G=x=>String(+x.toFixed(2)).replace('.',','),M='Gennaio Febbraio Marzo Aprile Maggio Giugno Luglio Agosto Settembre Ottobre Novembre Dicembre'.split(' ')
const defaults=[
 ['Intonaco interno','Intonaco interno di calce e gesso',2,.7,11,1400,'#cec7b6'],
 ['Mattone semipieno','Mattone semipieno',12,.5,5,1800,'#e88d60'],
 ['Intonaco cementizio','Intonaco di cemento e sabbia',2,1,6,1800,'#a5b1b8'],
 ['Isolante PIR Class SK','Stiferite Class SK',12,.025,1,35,'#f3c55c'],
 ['Intonaco plastico esterno','Intonaco plastico per cappotto',1,.3,30,1300,'#afc2bb']
].map(([name,label,s,l,mu,rho,c],i)=>({name,label,s,l,mu,rho,c,i}))
const make=k=>defaults.slice(0,k===2?3:5).map((w,i)=>({...w,mu:k===1&&i===3?63:w.mu}))
let layers=make(0),mode=0,month=0,expand=true
const labels=['Progetto 2017','Scheda 2025','Senza cappotto','Ipotesi libera']
const msum=(ls,fn)=>ls.reduce((a,w)=>a+fn(w),0)
const rt=ls=>.17+msum(ls,w=>w.s*.01/w.l),thick=ls=>msum(ls,w=>w.s)
const sat=t=>610.5*Math.exp(t>=0?17.269*t/(237.3+t):21.875*t/(265.5+t))
function calc(ls=layers,m=month,tabulated=false,weather=climate){
 let T=sourceData.temp, P=sourceData.p, [ti,ri,te,re]=weather[m],pi=sat(ti)*ri/100,pe=sat(te)*re/100
 let R=rt(ls), d=msum(ls,w=>w.s*.01*w.mu),a=0,r=.13,sd=0,joints=[]
 for(let i=0;i<=ls.length;i++){
  if(i){let w=ls[i-1];a+=w.s;r+=w.s*.01/w.l;sd+=w.s*.01*w.mu}
  let t=ti-(ti-te)*r/R,p=pi+(pe-pi)*sd/d,ps=sat(t)
  if(tabulated){t=T[i+1][m];p=P[2*i][m];ps=P[2*i+1][m]}
  joints.push({a,sd,t,p,ps,gap:ps-p})
 }
 return {ti,te,R,u:1/R,tot:thick(ls),d,joints,mass:msum(ls,w=>w.rho*w.s*.01),min:Math.min(...joints.slice(1,-1).map(j=>j.gap))}
}
// Glaser monthly screening. Pressure is linear in equivalent air thickness.
// Wet interfaces enforce saturation until the stored mass has evaporated.
function flux(js,wet){
 const n=js.length-1,knots=[0],slope=(a,b)=>{
   if(Math.abs(a.sd-b.sd)<1e-12)throw new RangeError("Spessore equivalente di diffusione nullo");
   return (a.ps-b.ps)/(a.sd-b.sd)
 }
 const points=js.map((j,i)=>({...j,ps:!i||i===n?j.p:j.ps}))
 let fixed=0
 for(let i=1;i<=n;i++){
  while(knots.length>fixed+1&&slope(points[knots.at(-2)],points[knots.at(-1)])>=slope(points[knots.at(-1)],points[i]))knots.pop()
  knots.push(i)
  if(wet[i]>1e-8)fixed=knots.length-1
 }
 const rate=js.map(()=>0),pv=js.map(j=>j.p)
 for(let k=1;k<knots.length;k++){
  const l=knots[k-1],r=knots[k],s=slope(points[l],points[r])
  if(l)rate[l]+=s*2e-7
  if(r!==n)rate[r]-=s*2e-7
  for(let i=l;i<=r;i++)pv[i]=points[l].ps+(js[i].sd-js[l].sd)*s
 }
 return {rate,pv}
}
function balance(ls=layers,weather=climate){
 const profiles=M.map((_,m)=>calc(ls,m,false,weather))
 const risk=profiles.map(z=>z.min<0)
 const start=Math.max(0,risk.findIndex((v,i)=>v&&!risk[(i+11)%12]))
 const mass=Array(ls.length+1).fill(0),months=[]
 let peak=0,deposit=0,evap=0
 for(let k=0;k<12;k++){
  const m=(start+k)%12,js=profiles[m].joints
  let seconds=86400*[31,28,31,30,31,30,31,31,30,31,30,31][m],gain=0,loss=0,pv,steps=0
  while(seconds>.00001){
   if(++steps>80)throw Error('Controllare i dati igrometrici')
   const res=flux(js,mass);pv=res.pv
   let dt=seconds
   res.rate.forEach((v,i)=>{if(v<0&&mass[i]>1e-8)dt=Math.min(dt,-mass[i]/v)})
   res.rate.forEach((v,i)=>{
    const dm=Math.max(-mass[i],v*dt)
    if(dm>0)gain+=dm;else loss-=dm
    mass[i]+=dm;if(mass[i]<1e-8)mass[i]=0
   })
   peak=Math.max(peak,msum(mass,x=>x));seconds-=dt
  }
  deposit+=gain;evap+=loss
  months.push({m,gain,loss,stock:msum(mass,x=>x),pv,by:mass.slice()})
 }
 return {months,peak,deposit,evap,residue:months.at(-1).stock,continuous:risk.every(Boolean)}
}
const ink=()=>dark?'#e7f2f7':'#162e43',faint=()=>dark?'#99b6c1':'#4c6574',accent=()=>dark?'#57e5c4':'#005cbd'
const txt=(x,y,t,sz=11,c=ink(),al='middle',wt=700,extra='')=>'<text x="'+x+'" y="'+y+'" font-size="'+sz+'" fill="'+c+'" font-weight="'+wt+'" text-anchor="'+al+'" '+extra+'>'+t+'</text>'
const path=(d,c,w=1,f='none',more='')=>'<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" fill="'+f+'" '+more+'/>'
const rect=(x,y,w,h,c,r=0,more='')=>'<rect x="'+x+'" y="'+y+'" width="'+Math.max(w,0)+'" height="'+h+'" rx="'+r+'" fill="'+c+'" '+more+'/>'
const circle=(x,y,r,f,s='none',w=1)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+w+'"/>'
const line=(x,y,a,b,c,w=1,more='')=>path('M'+x+' '+y+' L'+a+' '+b,c,w,'none',more)
const wrap=(h,body,title)=>'<svg class="art" viewBox="0 0 360 '+h+'" role="img" aria-label="'+title+'" xmlns="http://www.w3.org/2000/svg">'+body+'</svg>'
const pat=(id,w,h,d)=>'<pattern id="'+id+'" patternUnits="userSpaceOnUse" width="'+w+'" height="'+h+'">'+d+'</pattern>'
function fills(){
 let seed=110,rand=()=>{seed=(16807*seed)%2147483647;return seed/2147483647}
 let speck=(col,n,r)=>{let b='';for(let j=0;j<n;j++)b+=circle((rand()*48).toFixed(1),(rand()*48).toFixed(1),(rand()*r+.12).toFixed(1),col);return b}
 let b='<defs>'
 b+=pat('dust',48,48,speck('#45312655',92,.6)+speck('#ffffff98',42,.55))
 b+=pat('sand',48,48,speck('#774c2e69',113,.53)+speck('#fffbeac0',50,.7))
 b+=pat('p0',12,12,rect(0,0,12,12,'#e1dbcb')+path('M0 12L12 0M-6 6L6 -6M6 18L18 6','#968e79',.75))
 b+=pat('p2',17,23,rect(0,0,17,23,'#c7cdd0')+path('M4 3l4 2-3 3z M9 15l4-3 2 5z M0 18l3 2','#6e7c84',.72))
 b+=pat('p4',6,6,rect(0,0,6,6,'#a4b9b8')+path('M0 0L6 6M6 0L0 6','#547979',.65))
 let b1=rect(0,0,48,57,'#ecd9bb')+rect(.6,.4,46.6,52.5,'#df8053',1,'stroke="#9e462e" stroke-width=".9"')
 for(let x=0;x<3;x++)for(let y=0;y<4;y++)b1+=rect(x*14+4,y*12+3.8,11.3,9.5,'#fff0d6',1,'stroke="#a64930" stroke-width=".8"')
 b+=pat('p1',48,57,b1)
 b+=pat('p3',32,32,rect(0,0,32,32,'#ffe19b')+path('M0 0l32 32M-16 0l32 32M16 0l32 32M0 32L32 0M0 16L16 0M16 32L32 16','#c98e2a',.72)+circle(16,16,1.3,'#c28921')+circle(0,0,1.4,'#c28921'))
 b+=pat('paper',12,12,rect(0,0,12,12,'#fafaf7')+circle(1,1,.62,'#d4dfe2'))
 b+=pat('grid',22,22,path('M0 0V22H22','#46647655',.7))
 b+=pat('clay',106,43,rect(0,0,106,43,'#e7d4be')+rect(0,0,103,40,'#d97348',1)+path('M1 0V40M103 0H0','#ffb18a',1)+path('M103 0V40H0','#9e4a31',1.3))
 b+=pat('clayEnd',92,43,rect(0,0,92,43,'#d2b798')+rect(0,0,92,40,'#af5035')+path('M0 0h92 M0 4h92','#dd8255',1))
 b+='<linearGradient id="depth"><stop stop-color="#081b31" stop-opacity=".36"/><stop offset=".42" stop-color="#281e17" stop-opacity=".07"/><stop offset="1" stop-color="white" stop-opacity=".07"/></linearGradient><linearGradient id="plaster" x2="1" y2="1"><stop stop-color="#fffae8"/><stop offset="1" stop-color="#c5beaf"/></linearGradient><linearGradient id="pvfill" x2="0" y2="1"><stop stop-color="'+accent()+'" stop-opacity=".20"/><stop offset="1" stop-color="'+accent()+'" stop-opacity=".03"/></linearGradient>'
 return b+'</defs>'
}
function dim(x1,x2,y,t,c=ink(),boxcol=dark?'#122938':'#fafaf7'){
 const w=t.length*7+19
 return path('M'+x1+' '+(y-6)+'v12m-4 -2l8 -8M'+x1+' '+y+'H'+x2+'M'+x2+' '+(y-6)+'v12m-4 -2l8 -8',c,.95)+rect((x1+x2-w)/2,y-9,w,18,boxcol,2)+txt((x1+x2)/2,y+4.4,t,13,c)
}
function iso(z){
 let k=layers.length,g=expand?Math.min(32,146/(k-1)):0,depth=expand?51:62,full=331-depth,pointX=14+depth,top=74,h=147,run=(full-(k-1)*g)/z.tot
 let b=fills()+rect(0,0,360,330,'white',10)
 const bot=top+h+42
 b+=txt(13,17,'INT.',10,'#526b81','start',700,'letter-spacing="1"')+txt(347,17,'EST.',10,'#526b81','end',700,'letter-spacing="1"')
 let ends=[],previous=-24
 for(let i=0;i<k;i++){
  const w=layers[i],x=pointX+z.joints[i].a*run+g*i,d=w.s*run
  const type=/matton|lateriz|forat/i.test(w.name)?1:/isol|pir|lana|sughero/i.test(w.name)?3:/plastico/i.test(w.name)?4:/cement/i.test(w.name)?2:0;
  const side=['#958d7f','#b65b39','#75838c','#ce9226','#829897'][type],face=['url(#plaster)','url(#clay)','#b9bec3','#f5c659','#bfd2d3'][type],cap=['#f5f1de','#f79967','#dce2e5','#ffe696','#e0efed'][type]
  const bottom=top+h, trans=(a,b,c,dd,tx,ty)=>'<g transform="matrix('+[a,b,c,dd,tx,ty].join(' ')+')">'
  let el='<g class="touch" data-do="edit'+i+'">'+trans(1,0,0,1,x-depth,top+42)
  el+=rect(0,0,d,h,type===1?'url(#clayEnd)':side)+rect(0,0,d,h,'url(#dust)')
  if(type===3)el+=rect(1,0,d-2,h,'url(#sand)')+path('M1 0V147M'+(d-1)+' 0V147','#ffe9b3',1.8)
  el+=rect(0,0,d,h,'none',0,'stroke="#101c29" stroke-width=".55"')+'</g>'
  el+=trans(1,0,-depth/106.25,42/106.25,x,top)+rect(0,0,d,106.25,cap)+rect(0,0,d,106.25,'url(#dust)')
  if(type===1){
   let nc=Math.max(1,Math.round(d/11))
   for(let a=0;a<nc;a++)for(let q=0;q<7;q++){
    let dx=(d-4)/nc,ww=Math.max(.5,dx-2),xx=3+a*dx,yy=3.5+q*14.6
    el+=rect(xx,yy,ww,11.4,'#6a2c20',1)+path('M'+xx+' '+(yy+11.4)+'h'+ww+'v-3.8h-'+(ww*.76)+'Z','none',0,'#a7432a')
   }
  }
  el+=rect(0,0,d,106.25,'none',0,'stroke="#353e47" stroke-width=".8"')+'</g>'
  el+=trans(1,-42/depth,0,1,x+d-depth,top+42)+rect(0,0,depth,h,face)
  if(type===1){
   for(let j=0;j<4;j++)el+=rect(j%2?54:15,j*43,2.4,Math.min(h-j*43,40),'#f8d7af')
  }
  el+=rect(0,0,depth,h,type===3?'url(#sand)':'url(#dust)')+rect(0,0,depth,h,'url(#depth)')+rect(0,0,depth,h,'none',0,'stroke="#0c1e28" stroke-width=".62"')+'</g></g>'
  const center=x+d/2,leader=Math.min(324-(k-i-1)*56,Math.max(previous+56,center-depth*.36));previous=leader
  ends.push([center,leader,w.s])
  b+=el
 }
 if(curve==="off"&&k<=6) ends.forEach(([x,l,s],i)=>{
  let p=x-depth*0.36
  b+=path('M'+p+' 89V69L'+l+' 55V44','#55768c',1)+circle(p,89,2.8,'#14354a','#d7feff',1)
  b+='<g data-do="edit'+i+'" class="touch">'+rect(l-25,24,50,21,'#18394a',5,'stroke="#4a6f7a" stroke-width=".7"')+txt(l,38.2,G(s)+' cm',11,'#ddfff9')+'</g>'
 })
 if(curve!=='off')b+=overlay(z,run)
 let lastX=pointX+full-depth
 b+=line(14,bot+3,14,297,faint(),.8)+line(lastX,bot+3,lastX,297,faint(),.8)+dim(14,lastX,292,'Totale '+F(z.tot)+' cm',accent(),'#fff')
 b+=txt(346,287,expand?'Esploso':'Sezione',10.5,'#234961','end')+txt(346,301,expand?'fuori scala':'contigua',9.4,'#475e70','end',400)
 return wrap(309,b,'Assonometria '+(expand?'esplosa':'compatta')+' con spessori in centimetri')
}
let host,root,pane,wall,climate,curve,tabName,annual,origin,dirty
const $=q=>root.querySelector(q),esc=v=>String(v??'').replace(/[<>"&']/g,c=>'&#'+c.charCodeAt(0)+';')
const climates=()=>M.map((_,m)=>[sourceData.temp[0][m],65,sourceData.temp[7][m],sourceData.ur[m]])
const btn=(a,t,c='')=>'<button type="button" class="'+c+'" data-action="'+a+'">'+t+'</button>'
function overlay(z,run){
 const T=curve==='T',js=z.joints,all=js.map(j=>j.t),max=T?Math.max(...all)+1:Math.max(...js.flatMap(j=>[j.ps,j.p]))*1.08,min=T?Math.min(...all)-1:0
 let b=rect(14,116,269,147,'#fff',0,'opacity=".68"'),at=i=>14+js[i].a*run,y=v=>252-(v-min)/((max-min)||1)*125
 for(let i=0;i<4;i++){const t=min+(max-min)*i/3;b+=line(14,y(t),284,y(t),'#7194a6',.55,'stroke-dasharray="3 4"')+txt(291,y(t)+3,F(t,T?1:0),10,'#173455','start')}
 function trace(k,col,dash=false){
  const d=js.map((p,i)=>(i?'L':'M')+at(i)+' '+y(p[k])).join('')
  return path(d,'white',4,'none')+path(d,col,2.4,'none',dash?'stroke-dasharray="5 3"':'')+js.map((p,i)=>circle(at(i),y(p[k]),2.8,col,'white',1)).join('')
 }
 b+=T?trace('t','#c83c0c'):trace('ps','#ab3e16',true)+trace('p','#005bb2')
 if(js.length<=7)js.forEach((j,i)=>{
  let x=25+i*310/(js.length-1)
  b+=path('M'+x+' 48V55L'+at(i)+' 109V'+y(T?j.t:j.p),'#42617e',.78,'none','stroke-dasharray="2 2"')
  b+=rect(x-22,26,44,21,T?'#99370a':'#0b508e',5)+txt(x,40,T?F(j.t)+'°':F(j.p,0),11,'#fff')
 })
 b+=txt(180,17,T?'Temperatura · °C':'Pressione di vapore · Pa',11,T?'#a2380c':'#104f85')
 return b
}
function open(id){
 wall=ProjectStore.getWallById(id)
 if(!wall||wall.wallType!=='external')return
 host=document.createElement('dialog');host.id='wallDemo';host.setAttribute('aria-label','Analisi della parete')
 document.body.append(host);host.append(document.createElement('div'));host.firstChild.style.height='100%';root=host.firstChild.attachShadow({mode:'open'})
 root.innerHTML='<style>'+css+'</style><main></main>';pane=$('main')
 month=0;curve='off';tabName='wall';dirty=false;expand=false
 origin=wall.layerSource||'Strati del rilievo';climate=wall.thermalClimate?wall.thermalClimate.map(row=>row.slice()):climates()
 if(wall.layers?.length&&wall.layers.every(l=>l.lambda>0&&l.thickness>0)){
  mode=3;layers=wall.layers.map((l,i)=>({name:l.name,s:100*l.thickness,l:l.lambda,mu:l.mu||10,rho:l.density||1000,c:defaults[i%5].c}))
  if(wall.layers.some(l=>!l.mu||!l.density))origin='Strati rilevati · μ o ρ mancanti ipotizzati (10 e 1.000)'
 }else {mode=0;layers=make(0);origin=labels[0]}
 host.oncancel=e=>{e.preventDefault();close()}
 host.onkeydown=e=>e.stopPropagation()
 host.addEventListener('close',()=>host.remove(),{once:true})
 pane.onclick=e=>{
  const b=e.target.closest('[data-action],[data-do]')
  if(b)action(b.dataset.action||b.dataset.do)
 }
 pane.onchange=async e=>{
  const el=e.target
  if(el.id==='preset'){
   if(dirty&&!await confirmLayers('Sostituire gli strati in prova con il preset?')){el.value=mode;return}
   mode=+el.value;layers=make(mode);origin=labels[mode];dirty=true;tabName='wall';render()
  }
  if(el.id==='month'){month=+el.value;render()}
 }
 render();host.showModal()
}
function confirmLayers(message){
 return new Promise(resolve=>{
  const dlg=document.createElement('dialog'),text=document.createElement('p');
  dlg.id='confirmLayers24';text.textContent=message;dlg.append(text);
  for(const [name,value] of [['Annulla','no'],['Conferma','yes']]){
   const b=document.createElement('button');b.textContent=name;b.dataset.choice=value;b.className='btn'+(value==='yes'?' primary':'');
   b.addEventListener('click',()=>dlg.close(value));dlg.append(b)
  }
  dlg.addEventListener('close',()=>{dlg.remove();resolve(dlg.returnValue==='yes')},{once:true});
  document.body.append(dlg);dlg.showModal()
 })
}
async function close(){if(!dirty||await confirmLayers('Chiudere senza applicare le modifiche alla parete?'))host.close()}
const series=(z,raw=false)=>'<table><thead><tr><th>cm</th><th>°C</th><th>pᵥ Pa</th><th>pₛₐₜ Pa</th>'+(raw?'':'<th>p* Pa</th>')+'</tr></thead><tbody>'+z.joints.map((v,i)=>'<tr><td>'+G(v.a)+'</td><td>'+F(v.t)+'</td><td>'+F(v.p,0)+'</td><td>'+F(v.ps,0)+'</td>'+(raw?'':'<td>'+F(annual.months.find(a=>a.m===month).pv[i],0)+'</td>')+'</tr>').join('')+'</tbody></table>'
const monthly=()=>'<h3>Condensa interstiziale · g/m²</h3><div class="stats">'+[['Deposito',annual.deposit],['Evaporata',annual.evap],['Residuo',annual.residue]].map(([k,v])=>'<span>'+k+'<b>'+F(v,2)+'</b></span>').join('')+'</div><p class="note">Picco '+F(annual.peak,2)+' g/m² · '+(annual.residue>.0001?'Residuo a fine ciclo. Approfondire.':annual.peak>.0001?'Rievaporazione nel ciclo.':'Nessun deposito alle interfacce considerate.')+'</p><table><tr><th>Mese</th><th>Deposito</th><th>Evap.</th><th>Residuo</th></tr>'+annual.months.map(r=>'<tr class="'+(r.m===month?'chosen':'')+'"><td>'+btn('mo'+r.m,M[r.m].slice(0,3),'small')+'</td><td>'+F(r.gain,2)+'</td><td>'+F(r.loss,2)+'</td><td>'+F(r.stock,2)+'</td></tr>').join('')+'</table><p>Avvio a secco dal primo mese critico dopo un periodo asciutto, altrimenti gennaio. Il residuo passa al mese seguente. Ciclo di 365 giorni, δₐ = 2 × 10⁻¹⁰ kg/(m·s·Pa). Controllo preliminare mensile delle interfacce, esclusi capillarità, ponti termici e fenomeni dinamici.</p>'+btn('csv','Esporta bilancio CSV','primary')
function render(){
 let z;
 try{annual=balance();z=calc();if(!Number.isFinite(z.tot))throw Error('strati')}
 catch{pane.innerHTML='<header><h2>Controlla gli strati e i valori climatici</h2>'+btn('close','Chiudi')+'</header>';return}
 const gap=Math.abs(z.tot-100*wall.thickness)>.05,src=JSON.stringify(climate)===JSON.stringify(climates())?'Rossana · B3':'Dati manuali'
 const tab=tabName==='wall'
 pane.innerHTML='<header><div><small>OPENRILIEVO &nbsp; / &nbsp; EXPERT</small><h2>Parete '+esc(wall.wallCode)+' <em>'+G(wall.thickness*100)+' cm</em></h2></div>'+btn('close','Chiudi')+'</header>'+
 '<section><div class="row"><select aria-label="Stratigrafia" id="preset">'+['Rossana · ME_01b','Variante · PIR μ 63','Senza cappotto','Personalizzata'].map((l,i)=>'<option value="'+i+'" '+(i===mode?'selected ':'')+(i===3?'disabled':'')+'>'+l+'</option>').join('')+'</select><select id="month" aria-label="Mese">'+M.map((s,i)=>'<option value="'+i+'" '+(i===month?'selected':'')+'>'+s+'</option>').join('')+'</select></div>'+
 '<div class="stats"><span>U · W/(m²K)<b>'+F(z.u,3)+'</b></span><span>Totale · cm<b>'+G(z.tot)+'</b></span><span>Massa · kg/m²<b>'+F(z.mass)+'</b></span></div>'+
 '<nav>'+[['off','Strati'],['T','Temperatura'],['p','Glaser'],['year','Bilancio']].map(([k,s])=>btn(k,s,((tab&&curve===k)||(!tab&&k==='year'))?'active':'')).join('')+'</nav>'+
 (tab?iso(z)+(curve==='off'?'<div class="align">'+btn('expand',expand?'Affianca strati':'Esplodi strati','small')+'<span>Interno → Esterno</span></div>':curve==='p'?'<div class="key"><b>━━ pᵥ libera</b> <strong>┄┄ pₛₐₜ</strong> · Pa</div>':'')+
 '<div class="layers"><div class="heads"><span>Materiale</span><span>λ</span><span>cm</span></div>'+layers.map((l,i)=>btn('edit'+i,'<span><i style="background:'+l.c+'"></i>'+esc(l.name)+'</span><b>('+F(l.l,3)+')</b><span>'+G(l.s)+'</span>','layer')).join('')+'</div>'+
 '<div class="align">'+(layers.length<12?btn('add','+ Strato','small'):'')+'<span>λ in W/(m·K)</span></div><div class="eq">U = 1 / (0,13 + Σ sᵢ/λᵢ + 0,04)<br>R = '+F(z.R,3)+' m²K/W &nbsp; · &nbsp; s in metri</div>'+
 (curve==='off'?'':series(z)+'<p>p* indica la pressione a fine mese con accumulo e rievaporazione. Il grafico mostra il profilo libero lungo lo spessore fisico.</p>') : monthly())+
 '<div class="align">'+btn('weather',src+' · Clima','small')+'<span>'+F(z.ti)+'° / '+G(climate[month][1])+'% → '+F(z.te)+'° / '+G(climate[month][3])+'%</span></div>'+
 '<p class="note">'+esc(origin)+'. '+(gap?'Spessore diverso dal rilievo. La geometria resta invariata. ':'')+'Studio preliminare, senza attestazione di conformità.</p>'+
 '<details><summary>Fonti, ipotesi e profilo originale</summary><p>Scuola A. Albonico, Rossana (CN), tav. B3, maggio 2017, all. 1, parete sud ME_01b. I cinque strati sommano 29 cm. Il progetto indica μ = 1 per il PIR. La variante usa solo μ = 63 dalla scheda 2025 (±2). Nessuna attribuzione retroattiva al prodotto posato.</p><a target="_blank" rel="noopener" href="'+refURL+'">Relazione B3</a> · <a target="_blank" rel="noopener" href="'+skURL+'">Scheda Class SK</a><p>Clima iniziale dalla tabella superficiale con UR interna 65%. Il Comune impostato nel rilievo non fornisce le dodici medie mensili. Sostituiscile prima di usare i risultati su altri edifici.</p><b>B3 · '+M[month]+' · valori pubblicati</b>'+series(calc(make(0),month,true),true)+'<p>Riferimento indipendente dal ricalcolo e dai tuoi strati. Dati di progetto, non misure in opera.</p></details>'+
 '<div class="row">'+btn('json','Salva studio')+btn('apply','Applica alla parete','primary')+'</div></section>'
 if(typeof UI!=="undefined"&&UI.isPaMode?.())pane.querySelectorAll("a[href^='https:']").forEach(el=>el.replaceWith(el.textContent+" (link disattivato in modalità PA)"))
}

function download(name,data,type){
 const link=document.createElement('a'),url=URL.createObjectURL(new Blob([data],{type}));link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
}
async function action(a){
 if(a==='close')return close()
 const n=parseInt(a.slice(4),10)
 if(a==='off'||a==='p'||a==='T'){tabName='wall';curve=a;expand=false}
 if(a==='year')tabName='year'
 if(a==='expand')expand=!expand
 if(a.startsWith('mo')){month=+a.slice(2);tabName='wall';curve='p';expand=false}
 if(a==='csv')return download('Bilancio_annuale.csv','\ufeffMese;Ti C;URi %;Te C;URe %;Deposito g/m2;Evaporazione g/m2;Residuo g/m2;'+layers.slice(1).map((_,i)=>'Interfaccia '+(i+1)+' g/m2').join(';')+'\r\n'+annual.months.map(r=>[M[r.m],...[...climate[r.m],r.gain,r.loss,r.stock,...r.by.slice(1,-1)].map(v=>F(v,5))].join(';')).join('\r\n'),'text/csv')
 const data=layers.map(l=>({name:l.name,thickness:l.s/100,lambda:l.l,mu:l.mu,density:l.rho}))
 if(a==='json')return download('Studio_parete.json',JSON.stringify({wall:wall.wallCode,origin,layers:data,climate,units:'m, W/mK, kg/m³, Ti URi Te URe (°C, %), g/m²',annual},null,2),'application/json')
 if(a==='apply'){
  if(ProjectStore.getWallById(wall.id)!==wall)return close()
  if(!await confirmLayers('Applicare gli strati e il clima di prova a '+wall.wallCode+'? Il rilievo resta di '+G(wall.thickness*100)+' cm. Il calcolo userà '+G(thick(layers))+' cm.'+(wall.uDeclared?' La U dichiarata sarà sostituita dal calcolo.':'')))return
  ProjectStore.snapshot()
  wall.layers=data;wall.stratigraphy='Multistrato · '+G(thick(layers))+' cm';wall.layerSource=origin;wall.thermalClimate=climate;delete wall.uDeclared
  ProjectStore.emit('p');host.close();Utils.toast('Strati applicati. Esporta da gbXML.');return
 }
 const input=(v,min,max)=>'<input type="number" step="any" min="'+min+'" max="'+max+'" required value="'+v+'">'
 if(a==='weather'||a.startsWith('edit')||a==='add'){
  const w=a==='weather',l=layers[n]||{name:'Strato',s:1,l:.5,mu:10,rho:1200,c:'#a0c4c6'}
  pane.innerHTML='<header><h2>'+(w?'Clima mensile':'Materiale')+'</h2>'+btn('back','Indietro')+'</header><section><form>'+(w?'<p>Temperature in °C, umidità relativa in %. Da gennaio a dicembre.</p><table><tr><th></th><th>T int.</th><th>UR %</th><th>T est.</th><th>UR %</th></tr>'+climate.map((row,m)=>'<tr><td>'+M[m].slice(0,3)+'</td>'+row.map((v,k)=>'<td>'+input(v,k%2?0:-65,k%2?100:75)+'</td>').join('')+'</tr>').join('')+'</table>':'<label>Nome<input required maxlength="64" value="'+esc(l.name)+'"></label>'+[['Spessore · cm',l.s,.1,150],['λ · W/(m·K)',l.l,.01,5],['μ · resistenza al vapore',l.mu,1,1e6],['ρ · kg/m³',l.rho,1,1e4]].map(([t,...v])=>'<label>'+t+input(...v)+'</label>').join('')+(layers[n]?'<div class="row">'+(n>0?btn('prev','← Int.'):'')+(n<layers.length-1?btn('next','Est. →'):'')+(layers.length>1?btn('del','Elimina'):'')+'</div>':''))+'<button class="primary">Aggiorna studio</button></form></section>'
  const alter=()=>{mode=3;origin='Strati personalizzati';dirty=true;render()}
  for(const what of ['prev','next','del']){
   const b=$('[data-action="'+what+'"]')
   if(b)b.onclick=e=>{e.stopPropagation();layers.splice(n,1);if(what!=='del')layers.splice(n+(what==='prev'?-1:1),0,l);alter()}
  }
  $('form').onsubmit=e=>{
   e.preventDefault();const inputs=[...pane.querySelectorAll('input')].map(el=>el.type==='number'?el.value.trim().replace(',','.'):el.value);
   if(inputs.slice(w?0:1).some(v=>!v||!Number.isFinite(Number(v))))return Utils.toast('Controlla i valori numerici')
   if(w){climate=climate.map((_,j)=>inputs.slice(j*4,j*4+4).map(Number));dirty=true;render()}
   else{const [s,t,mu,rho]=inputs.slice(1).map(Number);layers[layers[n]?n:layers.length]={...l,name:inputs[0].trim()||'Strato',s,l:t,mu,rho};alter()}
  }
  pane.scrollTop=0;return
 }
 render()
 if(a!=='expand')pane.scrollTop=0
}
return {open,balance,flux,climates,make}


})();
