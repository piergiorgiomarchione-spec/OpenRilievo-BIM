'use strict';
(()=>{
const $=id=>document.getElementById(id);
const classes={door:'Porte',window:'Finestre',french_door:'Porte finestre',radiator:'Radiatori',fancoil:'Ventilconvettori',kitchen:'Cucine'};
const pct=(x,y)=>y?(100*x/y).toFixed(2).replace('.',',')+'%':'—';
const f1=([a,b,c])=>pct(2*a,2*a+b+c);
const label=([a,b,c])=>a+' corretti · '+b+' falsi positivi · '+c+' mancati';
function make(tag,text,cls){
 const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;return el;
}
function metrics(light){
 const tested=visteLab.filter(r=>r[9]&&(light==='totale'||r[7]===light));
 $('metrics').replaceChildren();
 for(const kind of [...Object.keys(classes),'tutte']){
   const total=idx=>tested.reduce((a,r)=>{
     const g=kind==='tutte'?r[9].slice(0,3).reduce((sum,n,i)=>sum+(i!==1?n:0),0):r[10][0].filter(x=>x[0]===kind).length;
     const [,fp,fn]=kind==='tutte'?r[idx]:r[idx][3].find(x=>x[0]===kind)||[kind,0,0];
     return [a[0]+g-fn,a[1]+fp,a[2]+fn];
   },[0,0,0]);
   const cur=total(9),prev=total(11),[a,b,c]=cur;
   const tr=make('tr',''),name=make('th',classes[kind]||'Totale');
   name.scope='row';tr.append(name);
   for(const v of [a,b,c,pct(a,a+b),pct(a,a+c),f1(prev),f1(cur)])tr.append(make('td',v));
   $('metrics').append(tr);
 }
 $('score').textContent=tested.length.toLocaleString('it-IT')+' viste valutate. I conteggi, la precisione e il richiamo si riferiscono alla 1.0.23.';
}
for(const button of document.querySelectorAll('#light button'))button.onclick=()=>{
 for(const b of document.querySelectorAll('#light button'))b.setAttribute('aria-pressed',String(b===button));
 metrics(button.dataset.light);
};
metrics('totale');
let indices=[],page=0,current=0;
const perPage=30;
function shot(el,i){
 el.style.backgroundImage='url("./docs/test-lab/foto23/gruppo-'+Math.floor(i/100)+'.webp")';
 el.style.backgroundPosition=((i%10)*100/9)+'% '+(Math.floor((i%100)/10)*100/9)+'%';
}
function describe(r){return r[4]+(r[5]?' · '+r[5]+'°':'')+(r[6]?' · '+r[6]:'')+' · luce '+r[7]}
function render(){
 const first=page*perPage;
 $('grid').replaceChildren();$('page').value=page;
 $('count').textContent=indices.length?(first+1)+'–'+Math.min(first+perPage,indices.length)+' di '+indices.length.toLocaleString('it-IT'):'Nessuna vista. Prova a cambiare i filtri.';
 $('prev').disabled=!page;$('next').disabled=first+perPage>=indices.length;
 for(const [j,i] of indices.slice(first,first+perPage).entries()){
   const r=visteLab[i],tile=make('button','','tile'),pic=make('span','','shot'),text=make('span',r[1],'caption');
   shot(pic,i);
   text.append(make('small',describe(r)));
   const diff=r[9]&&(r[9][1]+r[9][2]);
   text.append(make('small',r[9]?diff?'Da verificare · '+diff:'Nessuna differenza':r[2]+' · fuori punteggio',diff?'bad':''));
   tile.append(pic,text);tile.onclick=()=>open(first+j);$('grid').append(tile);
 }
}
function filter(){
 const q=$('search').value.toLowerCase().trim(),f=$('filter').value;
 indices=[];
 visteLab.forEach((r,i)=>{
   for(const [id,n] of [['group',2],['type',4],['lit',7]])if($(id).value&&$(id).value!==r[n])return;
   if(q&&!r.slice(0,9).join(' ').toLowerCase().includes(q))return;
   if(f){
     if(!r[9])return;
     const diff=r[9][1]+r[9][2],door=r[9][3].find(x=>x[0]==='door');
     if(f==='ok'&&diff||f==='miss'&&!diff||f==='fp'&&!door?.[1]||f==='lost'&&!door?.[2])return;
     if(f==='doors'&&!r[10].some(a=>a.some(x=>x[0]==='door')))return;
   }
   indices.push(i);
 });
 $('page').replaceChildren();
 for(let i=0;i<Math.ceil(indices.length/perPage);i++)$('page').add(new Option(String(i+1),String(i)));
 $('page').disabled=!indices.length;page=0;render();
}
function draw(){
 const i=indices[current],r=visteLab[i],info=$('info');
 $('name').textContent=r[0];shot($('big'),i);
 $('boxes').replaceChildren();$('toggles').hidden=!r[10];
 $('before').disabled=current===0;$('after').disabled=current+1>=indices.length;
 info.replaceChildren(make('p',r[2]+' · '+r[3]+' dicembre · '+describe(r)+' · '+r[8]));
 if(!r[10]){
   info.append(make('p',r[4]==='Panorama'?'Panorama a 360° per orientarsi. Escluso dal punteggio.':'Vista usata per lo sviluppo. Esclusa dal punteggio.'));return;
 }
 for(const [k,cls] of ['gt','pred'].entries()){
   const summary=[];
   for(const [c,x,y,u,v] of r[10][k]){
     if(!summary.includes(classes[c]))summary.push(classes[c]);
     if(!$(cls).checked)continue;
     const rect=document.createElementNS('http://www.w3.org/2000/svg','rect');
     for(const [key,val] of Object.entries({x,y,width:u-x,height:v-y,class:cls}))rect.setAttribute(key,val);
     $('boxes').append(rect);
   }
   info.append(make('p',(k?'Proposte':'Riferimenti')+' · '+(summary.join(', ')||'Nessun oggetto')));
 }
 info.append(make('p','1.0.22 · '+label(r[11])),make('strong','1.0.23 · '+label(r[9])));
 if(r[9][3].length)info.append(make('p',r[9][3].map(([c,fp,fn])=>classes[c]+' · '+fp+' falsi positivi, '+fn+' mancati').join(' / ')));
}
function open(n){
 current=n;$('gt').checked=$('pred').checked=true;draw();$('detail').showModal();$('detail').scrollTop=0;
}
function change(n){page=n;render();$('count').scrollIntoView({block:'start'});}
$('prev').onclick=()=>change(page-1);$('next').onclick=()=>change(page+1);$('page').onchange=()=>change(+$('page').value);
$('before').onclick=()=>{if(current>0){current--;draw()}};
$('after').onclick=()=>{if(current+1<indices.length){current++;draw()}};
$('detail').onkeydown=e=>{if(e.key==='ArrowLeft')$('before').click();if(e.key==='ArrowRight')$('after').click()};
$('close').onclick=()=>$('detail').close();
$('gt').onchange=$('pred').onchange=draw;
const fields=['group','type','lit','search','filter'];
for(const id of fields)$(id).oninput=filter;
function reset(){for(const id of fields)$(id).value='';filter()}
$('reset').onclick=reset;
$('sample').onclick=()=>{reset();open(5494)};
filter();
})();
