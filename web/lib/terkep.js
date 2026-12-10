(function(){
'use strict';
var D = window.HARGITA;
// Melyik lapon fut: terkep.html (természetföldrajz) vagy nepesseg.html (népességföldrajz). A lap a <head>-ben adja meg.
var LAP = window.TERKEP_LAP || {lap:'terkep.html'};
var $ = function(s){ return document.querySelector(s); };
if (LAP.lap==='oktatas.html' && document.querySelector('#bNyomtat')) document.querySelector('#bNyomtat').textContent='🖨 Kétoldalas tanügyi községlap (A4)';
var jelzesIdo;
function jelez(sz, ms){ var j=$('#jelzes'); j.textContent=sz; j.style.display='block'; clearTimeout(jelzesIdo); jelzesIdo=setTimeout(function(){ j.style.display='none'; }, ms||3500); }

if (!window.maplibregl || !D) { document.body.innerHTML='<p style="padding:24px">A térkép nem tudott betöltődni (hiányzik a <code>lib</code> vagy az <code>adat</code> mappa).</p>'; return; }

/* ---------- segédfüggvények ---------- */
function ekezetNelkul(s){ return s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase(); }
function szam(n){ return n.toLocaleString('hu-HU'); }
function bbox(geom){
  var b=[180,90,-180,-90];
  (function jar(c){ if (typeof c[0]==='number'){ if(c[0]<b[0])b[0]=c[0]; if(c[1]<b[1])b[1]=c[1]; if(c[0]>b[2])b[2]=c[0]; if(c[1]>b[3])b[3]=c[1]; } else c.forEach(jar); })(geom.coordinates);
  return [[b[0],b[1]],[b[2],b[3]]];
}
// A világ, kivágva belőle a megadott terület (a maszkhoz)
function maszk(geom){
  var vilag=[[-180,-85],[180,-85],[180,85],[-180,85],[-180,-85]];
  var lyukak = geom.type==='Polygon' ? [geom.coordinates[0]] : geom.coordinates.map(function(p){ return p[0]; });
  return {type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:[vilag].concat(lyukak)}};
}

var kozsegek = D.kozsegek.features;
var kozsegNev = {}; kozsegek.forEach(function(f){ kozsegNev[f.properties.nev_hu]=f; });
var falvak = D.telepulesek.features;
var MEGYE_BB = bbox(D.megye.geometry);

/* ---------- betűk a beágyazott adatból (pendrive-ról is működik) ---------- */
maplibregl.addProtocol('betu',function(params){
  var m=decodeURIComponent(params.url.replace('betu://','')).split('/'), kulcs=m[0].split(',')[0]+'/'+m[1];
  var b64=(window.HARGITA_BETUK||{})[kulcs];
  if(!b64) return Promise.resolve({data:new ArrayBuffer(0)});
  var bin=atob(b64), u=new Uint8Array(bin.length); for(var i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i);
  return Promise.resolve({data:u.buffer});
});

/* ---------- stílus ---------- */
var S2 = function(ev){ return 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-'+ev+'_3857/default/g/{z}/{y}/{x}.jpg'; };
var DEM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
var stilus = {
  version:8,
  glyphs:'betu://{fontstack}/{range}',
  sources:{
    esri:{type:'raster',tiles:['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],tileSize:256,maxzoom:19,attribution:'Légifotó: Esri, Maxar, Earthstar Geographics'},
    otm:{type:'raster',tiles:['https://a.tile.opentopomap.org/{z}/{x}/{y}.png','https://b.tile.opentopomap.org/{z}/{x}/{y}.png','https://c.tile.opentopomap.org/{z}/{x}/{y}.png'],tileSize:256,maxzoom:17,attribution:'© <a href="https://opentopomap.org" target="_blank">OpenTopoMap</a> (CC BY-SA), © <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>'},
    dem:{type:'raster-dem',tiles:[DEM],tileSize:256,maxzoom:15,encoding:'terrarium',attribution:'Domborzat: <a href="https://github.com/tilezen/joerd" target="_blank">Mapzen Joerd</a> (AWS Open Data)'},
    dem3d:{type:'raster-dem',tiles:[DEM],tileSize:256,maxzoom:14,encoding:'terrarium'},
    megye:{type:'geojson',data:D.megye},
    kozsegek:{type:'geojson',data:D.kozsegek,promoteId:'id'},
    belso:{type:'geojson',data:D.belso_hatarok},
    maszk:{type:'geojson',data:maszk(D.megye.geometry)},
    valasztott:{type:'geojson',data:{type:'FeatureCollection',features:[]}},
    meres:{type:'geojson',data:{type:'FeatureCollection',features:[]}},
    meresJelolo:{type:'geojson',data:{type:'FeatureCollection',features:[]}},
    falvak:{type:'geojson',data:D.telepulesek,attribution:'Határok: geoBoundaries (CC BY 4.0) · Nevek: Varga E. Árpád nyomán'}
  },
  layers:[
    {id:'hatter',type:'background',paint:{'background-color':'#e9e4de'}},
    {id:'esri',type:'raster',source:'esri',layout:{visibility:'none'}},
    {id:'otm',type:'raster',source:'otm',layout:{visibility:'none'}},
    {id:'szinek',type:'color-relief',source:'dem',layout:{visibility:'none'},paint:{'color-relief-opacity':1,'color-relief-color':['interpolate',['linear'],['elevation'],
      0,'#5f9e57',300,'#5f9e57',550,'#a9c46c',800,'#e8dc8a',1050,'#d8a35c',1300,'#b4734a',1600,'#8f5b47',1900,'#d9cfc5',2100,'#f4f1ec']}},
    {id:'arnyek',type:'hillshade',source:'dem',layout:{visibility:'none'},paint:{'hillshade-exaggeration':0.55,'hillshade-illumination-anchor':'map','hillshade-shadow-color':'#2b2018','hillshade-highlight-color':'#ffffff','hillshade-accent-color':'#3b3228'}},
    {id:'arnyek3d',type:'hillshade',source:'dem',layout:{visibility:'none'},paint:{'hillshade-method':'combined','hillshade-exaggeration':0.7,'hillshade-illumination-anchor':'map','hillshade-illumination-direction':315,'hillshade-illumination-altitude':35,'hillshade-shadow-color':'#140c04','hillshade-highlight-color':'rgba(255,246,224,0.9)'}},
    {id:'ho-kozseg',type:'fill',source:'kozsegek',layout:{visibility:'none'},paint:{'fill-color':'#fff','fill-opacity':0.78}},
    {id:'maszk',type:'fill',source:'maszk',paint:{'fill-color':'#0d1824','fill-opacity':0.5}},
    {id:'kozseg-kitolt',type:'fill',source:'kozsegek',paint:{'fill-color':'#ffd23f','fill-opacity':['case',['boolean',['feature-state','hover'],false],0.18,0]}},
    {id:'belso-hatar',type:'line',source:'belso',paint:{'line-color':'#ffffff','line-opacity':0.75,'line-width':['interpolate',['linear'],['zoom'],8,0.8,12,1.8],'line-dasharray':[3,2]}},
    {id:'megye-hatar-kont',type:'line',source:'megye',paint:{'line-color':'#0d1824','line-opacity':0.6,'line-width':5}},
    {id:'megye-hatar',type:'line',source:'megye',paint:{'line-color':'#ffffff','line-width':2.2}},
    {id:'valasztott-kont',type:'line',source:'valasztott',paint:{'line-color':'#0d1824','line-opacity':0.7,'line-width':7}},
    {id:'valasztott',type:'line',source:'valasztott',paint:{'line-color':'#ffd23f','line-width':3.5}},
    {id:'meres-vonal-kont',type:'line',source:'meres',filter:['==',['geometry-type'],'LineString'],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#ffffff','line-width':6}},
    {id:'meres-vonal',type:'line',source:'meres',filter:['==',['geometry-type'],'LineString'],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#e4572e','line-width':3,'line-dasharray':[2,1.2]}},
    {id:'meres-pont',type:'circle',source:'meres',filter:['==',['geometry-type'],'Point'],paint:{'circle-radius':6,'circle-color':'#e4572e','circle-stroke-color':'#fff','circle-stroke-width':2.5}},
    {id:'meres-jelolo',type:'circle',source:'meresJelolo',paint:{'circle-radius':8,'circle-color':'#ffffff','circle-stroke-color':'#e4572e','circle-stroke-width':4}},
    {id:'falu-pont',type:'circle',source:'falvak',minzoom:9,paint:{'circle-radius':['interpolate',['linear'],['zoom'],9,2.5,13,5],'circle-color':'#ffffff','circle-stroke-color':'#0d1824','circle-stroke-width':1.2}},
    {id:'nevek-falu',type:'symbol',source:'falvak',minzoom:10.3,filter:['==',['get','ki'],0],
      layout:{'text-field':['get','n'],'text-font':['Noto Sans Regular'],'text-size':['interpolate',['linear'],['zoom'],10,13,14,17],'text-offset':[0,0.9],'text-anchor':'top','text-padding':3},
      paint:{'text-color':'#ffffff','text-halo-color':'#0d1824','text-halo-width':1.6}},
    {id:'nevek-valasztott',type:'symbol',source:'falvak',filter:['==',['get','n'],'—'],
      layout:{'text-field':['get','n'],'text-font':['Noto Sans Regular'],'text-size':14,'text-offset':[0,0.9],'text-anchor':'top','text-padding':2},
      paint:{'text-color':'#ffffff','text-halo-color':'#0d1824','text-halo-width':1.6}},
    {id:'nevek-kiemelt',type:'symbol',source:'falvak',filter:['==',['get','ki'],1],
      layout:{'text-field':['get','n'],'text-font':['Noto Sans Medium'],'text-size':['interpolate',['linear'],['zoom'],8,['match',['get','rang'],2,15,13],12,['match',['get','rang'],2,21,17]],'text-padding':4,'symbol-sort-key':['-',0,['get','p']]},
      paint:{'text-color':'#ffffff','text-halo-color':'#0d1824','text-halo-width':1.8}}
  ]
};

// Évenként külön forrás és réteg (a setTiles csempehiba után összeomlott a rajzolásban)
var EVEK=[2018,2020,2022,2024];
EVEK.slice().reverse().forEach(function(e){
  stilus.sources['s2_'+e]={type:'raster',tiles:[S2(e)],tileSize:256,maxzoom:14,attribution:'<a href="https://s2maps.eu" target="_blank">Sentinel-2 cloudless – https://s2maps.eu</a> by EOX IT Services GmbH (Contains modified Copernicus Sentinel data '+e+')'};
  stilus.layers.splice(1,0,{id:'s2_'+e,type:'raster',source:'s2_'+e,layout:{visibility:e===2024?'visible':'none'},paint:{'raster-fade-duration':150}});
});

var map = new maplibregl.Map({
  container:'map', style:stilus, bounds:MEGYE_BB, fitBoundsOptions:{padding:30},
  maxBounds:[[MEGYE_BB[0][0]-2.2,MEGYE_BB[0][1]-1.4],[MEGYE_BB[1][0]+2.2,MEGYE_BB[1][1]+1.4]],
  minZoom:6.5, maxZoom:18, maxPitch:85, attributionControl:{compact:true}, dragRotate:true, touchPitch:true
});
map.addControl(new maplibregl.NavigationControl({visualizePitch:true}),'top-right');
map.addControl(new maplibregl.FullscreenControl({container:document.getElementById('app')}),'top-right');
map.addControl(new maplibregl.ScaleControl({unit:'metric',maxWidth:140}),'bottom-left');

/* ---------- csempehibák: egyszer szólunk ---------- */
var hibaSzolt={};
map.on('error',function(e){
  var src=e.sourceId||(e.source&&e.source.id);
  if (src && !hibaSzolt[src] && /^(s2_|esri|otm|dem)/.test(src)) { hibaSzolt[src]=1; jelez('Egy térképréteg nem töltődött be (nincs internet, vagy a szolgáltató nem elérhető).',5000); }
});

/* ---------- alaptérkép ---------- */
var allapot={alap:'s2',ev:2024,kozseg:null,d3:false,tema:''};
var SOTET_ALAP={s2:1,esri:1};
function szovegSzin(){
  var sotet = SOTET_ALAP[allapot.alap];
  ['nevek-falu','nevek-valasztott','nevek-kiemelt'].forEach(function(id){
    map.setPaintProperty(id,'text-color',sotet?'#ffffff':'#1d1a17');
    map.setPaintProperty(id,'text-halo-color',sotet?'#0d1824':'rgba(255,255,255,0.92)');
  });
  map.setPaintProperty('belso-hatar','line-color',sotet?'#ffffff':'#4a3b2f');
  map.setPaintProperty('megye-hatar','line-color',sotet?'#ffffff':'#7a2f12');
  map.setPaintProperty('maszk','fill-opacity',sotet?0.5:0.35);
  if (typeof fnSzin==='function') fnSzin();
  if (typeof vedSzin==='function') vedSzin();
}
function alap(a){
  allapot.alap=a;
  document.querySelectorAll('[data-alap]').forEach(function(b){ b.setAttribute('aria-pressed',b.dataset.alap===a); });
  ['esri','otm'].forEach(function(id){ map.setLayoutProperty(id,'visibility',id===a?'visible':'none'); });
  EVEK.forEach(function(e){ map.setLayoutProperty('s2_'+e,'visibility',a==='s2'&&e===allapot.ev?'visible':'none'); });
  map.setLayoutProperty('szinek','visibility',a==='dom'?'visible':'none');
  arnyekFrissit();
  $('#evek').style.display = a==='s2' ? 'flex' : 'none';
  $('#jm').classList.toggle('lat',a==='dom');
  szovegSzin();
  if (typeof plasztFrissit==='function') plasztFrissit();
}
function arnyekFrissit(){
  var be = allapot.alap==='dom' || $('#kArnyek').checked;
  map.setLayoutProperty('arnyek','visibility',be?'visible':'none');
  map.setPaintProperty('arnyek','hillshade-exaggeration', allapot.alap==='dom'?0.6:0.35);
  map.setPaintProperty('arnyek','hillshade-method', allapot.alap==='dom'?'combined':'standard');
}
function ev(e){
  allapot.ev=e;
  document.querySelectorAll('[data-ev]').forEach(function(b){ b.setAttribute('aria-pressed',+b.dataset.ev===e); });
  EVEK.forEach(function(x){ map.setLayoutProperty('s2_'+x,'visibility',x===e?'visible':'none'); });
  jelez('Sentinel-2 felhőmentes mozaik, '+e+'. év',2000);
}

/* ---------- község kiválasztása ---------- */
var falvakKozseg={};
falvak.forEach(function(f){ (falvakKozseg[f.properties.k]=falvakKozseg[f.properties.k]||[]).push(f); });
Object.keys(falvakKozseg).forEach(function(k){ falvakKozseg[k].sort(function(a,b){ return b.properties.rang-a.properties.rang || b.properties.p-a.properties.p; }); });
var GYANUS={'Balánbánya':1,'Tusnádfürdő':1};

function valaszt(nev, repul, faluNev){
  var f = kozsegNev[nev]; if(!f) return;
  allapot.kozseg=nev;
  var p=f.properties;
  map.getSource('valasztott').setData(f);
  if ($('#kMaszk').checked) map.getSource('maszk').setData(maszk(f.geometry));
  map.setFilter('nevek-valasztott',['all',['==',['get','k'],nev],['==',['get','ki'],0]]);
  $('#iNev').textContent=nev;
  $('#iRo').textContent=p.nev_ro.replace(/^Balan$/,'Bălan')+' (románul)';
  $('#iTipus').textContent=p.tipus==='város'?'város':'község';
  $('#iTer').textContent=szam(Math.round(p.terulet_km*10)/10)+' km²';
  $('#iNep').textContent=szam(p.nep)+' fő';
  var figy=$('#iFigy');
  if (GYANUS[nev]) { figy.hidden=false; figy.textContent='A határ forrásadata ennél a városnál gyanúsan kicsi, a valódi közigazgatási terület ennél nagyobb lehet.'; } else figy.hidden=true;
  var fl=falvakKozseg[nev]||[];
  $('#iFalvakCim').textContent=fl.length+' település tartozik hozzá:';
  var cont=$('#iFalvak'); cont.innerHTML='';
  fl.forEach(function(x){
    var b=document.createElement('button'); b.type='button'; b.textContent=x.properties.n;
    b.addEventListener('click',function(){ faluMutat(x); });
    cont.appendChild(b);
  });
  $('#info').classList.add('lat');
  if (typeof hoInfo==='function') hoInfo();
  if (typeof vagInfo==='function') vagInfo();
  if (typeof nepInfo==='function') nepInfo();
  if (typeof iskInfo==='function') iskInfo();
  if (typeof vedInfo==='function') vedInfo();
  if (typeof eloInfo==='function') eloInfo();
  try { history.replaceState(null,'','#'+encodeURIComponent(nev)); } catch(e){}
  if (repul!==false) map.fitBounds(bbox(f.geometry),{padding:panelPadding(),maxZoom:13,pitch:allapot.d3?55:0,duration:1400});
  if (faluNev) { var x=fl.filter(function(z){ return z.properties.n===faluNev; })[0]; if (x) setTimeout(function(){ faluMutat(x); },1500); }
}
function megyeVissza(){
  allapot.kozseg=null;
  map.getSource('valasztott').setData({type:'FeatureCollection',features:[]});
  map.getSource('maszk').setData(maszk(D.megye.geometry));
  map.setFilter('nevek-valasztott',['==',['get','n'],'—']);
  $('#info').classList.remove('lat');
  if (typeof nepInfo==='function') nepInfo();
  if (typeof iskInfo==='function') iskInfo();
  if (typeof vedInfo==='function') vedInfo();
  if (typeof eloInfo==='function') eloInfo();
  try { history.replaceState(null,'',location.pathname+location.search); } catch(e){}
  map.fitBounds(MEGYE_BB,{padding:panelPadding(),pitch:allapot.d3?45:0,duration:1200});
}
function panelPadding(){
  var pn=$('#panel'), mob=getComputedStyle(pn).position==='absolute' && !pn.classList.contains('csukva');
  var pad={top:40,bottom:getComputedStyle(pn).position==='absolute'?84:40,left:40,right:60};
  if (mob) { if (pn.offsetWidth < window.innerWidth*0.9) pad.right=pn.offsetWidth+20; else pad.bottom=Math.min(pn.offsetHeight, window.innerHeight*0.6)+20; }
  return pad;
}
var popup=new maplibregl.Popup({closeButton:true,maxWidth:'320px',offset:10});
function faluPopup(f){
  var p=f.properties, rang={2:'városközpont',1:'községközpont',0:'falu'}[p.rang];
  popup.setLngLat(f.geometry.coordinates).setHTML('<b>'+p.n+'</b><br><span style="opacity:.8">'+p.r+'</span><br>'+rang+(p.rang<2?', '+p.k+(p.rang===0?' községhez tartozik':''):'')+(p.p?'<br>Népesség: <b>'+szam(p.p)+'</b> fő':'')).addTo(map);
}
function faluMutat(f){
  map.flyTo({center:f.geometry.coordinates,zoom:Math.max(map.getZoom(),13.2),duration:1300,pitch:allapot.d3?60:map.getPitch()});
  map.once('moveend',function(){ faluPopup(f); });
}

/* ---------- kereső ---------- */
var tetelek = kozsegek.map(function(f){ return {tip:'k',nev:f.properties.nev_hu,ro:f.properties.nev_ro,s:ekezetNelkul(f.properties.nev_hu+' '+f.properties.nev_ro)}; })
  .concat(falvak.filter(function(f){ return f.properties.n!==f.properties.k; }).map(function(f){ return {tip:'f',nev:f.properties.n,k:f.properties.k,s:ekezetNelkul(f.properties.n+' '+f.properties.r),f:f}; }));
tetelek.sort(function(a,b){ return a.nev.localeCompare(b.nev,'hu'); });
function listaRajz(){
  var q=ekezetNelkul($('#q').value.trim()), ul=$('#lista');
  $('#qTorol').hidden=!q;
  var t=tetelek.filter(function(x){ return q ? x.s.indexOf(q)>=0 : x.tip==='k'; });
  if (q && !t.length) { // népies kiejtés: Árvádfalva → Árvátfalva, Ocfalva ~ Otfalva stb.
    var lagy=function(z){ return z.replace(/d/g,'t').replace(/sz/g,'s').replace(/cs/g,'c'); }, ql=lagy(q);
    t=tetelek.filter(function(x){ return lagy(x.s).indexOf(ql)>=0; });
  }
  if (q) t.sort(function(a,b){ var A=a.s.indexOf(q)===0?0:1, B=b.s.indexOf(q)===0?0:1; return A-B || (a.tip<b.tip?-1:a.tip>b.tip?1:0) || a.nev.localeCompare(b.nev,'hu'); });
  ul.innerHTML='';
  t.slice(0,80).forEach(function(x){
    var li=document.createElement('li'), b=document.createElement('button');
    b.type='button'; b.setAttribute('role','option');
    b.innerHTML='<span></span><small></small>';
    b.firstChild.textContent=x.nev; b.lastChild.textContent= x.tip==='k' ? (kozsegNev[x.nev].properties.tipus==='város'?'város':'község') : x.k+' községben';
    b.addEventListener('click',function(){
      ul.classList.remove('nyitva'); $('#q').value=''; $('#qTorol').hidden=true; $('#q').blur();
      if (x.tip==='k') valaszt(x.nev); else valaszt(x.k,true,x.nev);
      mobilCsuk();
    });
    li.appendChild(b); ul.appendChild(li);
  });
  if (!t.length) ul.innerHTML='<li style="padding:10px 12px;color:var(--mut)">Nincs ilyen nevű település.</li>';
}
$('#q').addEventListener('input',function(){ listaRajz(); $('#lista').classList.add('nyitva'); });
$('#q').addEventListener('focus',function(){ listaRajz(); $('#lista').classList.add('nyitva'); });
$('#q').addEventListener('keydown',function(e){
  if (e.key==='Enter'){ var b=$('#lista button'); if(b) b.click(); }
  if (e.key==='Escape'){ $('#lista').classList.remove('nyitva'); this.blur(); }
});
$('#qTorol').addEventListener('click',function(){ $('#q').value=''; listaRajz(); $('#q').focus(); });
document.addEventListener('click',function(e){ if(!e.target.closest('.kereso') && !e.target.closest('#lista')) $('#lista').classList.remove('nyitva'); });

/* ---------- mobil panel ---------- */
function mobil(){ return getComputedStyle($('#panel')).position==='absolute'; }
function mobilCsuk(){ if (mobil()) { $('#panel').classList.add('csukva'); $('#bPanel').textContent='Menü'; $('#bPanel').setAttribute('aria-expanded','false'); } }
$('#bPanel').addEventListener('click',function(){
  var cs=$('#panel').classList.toggle('csukva');
  this.textContent=cs?'Menü':'Elrejt'; this.setAttribute('aria-expanded',String(!cs));
});
if (mobil() && window.innerHeight<500) mobilCsuk();

/* ---------- vezérlők ---------- */
document.querySelectorAll('[data-alap]').forEach(function(b){ b.addEventListener('click',function(){ alap(b.dataset.alap); }); });
document.querySelectorAll('[data-ev]').forEach(function(b){ b.addEventListener('click',function(){ ev(+b.dataset.ev); }); });
$('#kHatar').addEventListener('change',function(){ map.setLayoutProperty('belso-hatar','visibility',this.checked?'visible':'none'); });
$('#kNev').addEventListener('change',function(){ var v=this.checked?'visible':'none'; ['nevek-falu','nevek-valasztott','nevek-kiemelt','falu-pont'].forEach(function(id){ map.setLayoutProperty(id,'visibility',v); }); });
$('#kArnyek').addEventListener('change',arnyekFrissit);
$('#kMaszk').addEventListener('change',function(){
  map.setLayoutProperty('maszk','visibility',this.checked?'visible':'none');
  if (this.checked) map.getSource('maszk').setData(maszk(allapot.kozseg?kozsegNev[allapot.kozseg].geometry:D.megye.geometry));
});
$('#bMegye').addEventListener('click',megyeVissza);
var HELYEK=[
  {n:'Szent Anna-tó és a Mohos',c:[25.893,46.118],z:13.3,p:68,b:15,t:'Két egymásba nőtt kráter a Csomád hegységben: az egyikben tó, a másikban tőzegláp.'},
  {n:'Madarasi-Hargita (1801 m)',c:[25.70,46.45],z:11.4,p:74,b:95,t:'A Hargita vulkáni gerince, mögötte lent a Csíki-medence.'},
  {n:'Gyilkos-tó',c:[25.79,46.785],z:13.4,p:72,b:60,t:'1837-ben egy hegyomlás gátolta el a patakot: így született a tó.'},
  {n:'Gyergyói-medence',c:[25.57,46.70],z:10.2,p:70,b:10,t:'Körben hegyek: nyugaton a Görgényi-havasok, keleten a Gyergyói-havasok.'},
  {n:'Csíki-medence',c:[25.80,46.20],z:10.4,p:72,b:5,t:'Hosszú, hegyek közé zárt medence: télen itt gyűlik meg a hideg levegő (T03).'},
  {n:'Az egész megye',c:[25.55,46.25],z:8.6,p:62,b:15,t:'Nyugaton a dombvidék, középen a vulkáni Hargita, keleten a medencék és a Keleti-Kárpátok.'}
];
var korAnim=null;
function korStop(){ if(korAnim){ cancelAnimationFrame(korAnim); korAnim=null; $('#bKor').setAttribute('aria-pressed','false'); $('#bKor').textContent='↻ Körrepülés'; setTimeout(idegenRejt,4000); } }
function korStart(){
  korStop(); var elozo=performance.now();
  $('#bKor').setAttribute('aria-pressed','true'); $('#bKor').textContent='■ Körrepülés megállítása';
  if (!fnBe) fnLathato(true);
  idegenUtolso=null; idegenIdo=0;
  (function lep(most){ var dt=Math.min(100,(most||elozo)-elozo); elozo=most||elozo; map.setBearing(map.getBearing()+dt*0.006);
    if ((most||0)-idegenIdo>900){ idegenIdo=most||0; idegen(); }
    korAnim=requestAnimationFrame(lep); })(elozo);
}
['mousedown','touchstart','wheel'].forEach(function(ev){ map.getCanvasContainer().addEventListener(ev,korStop,{passive:true}); });
function iranyNev(f){ return ['észak','északkelet','kelet','délkelet','dél','délnyugat','nyugat','északnyugat'][Math.round(f/45)%8]; }
function tulzFrissit(){
  var t=+$('#tulz').value; $('#tulzErt').textContent='×'+String(t).replace('.',',');
  if (allapot.d3) map.setTerrain({source:'dem3d',exaggeration:t});
  var j=$('#tulzJel'); j.style.display=allapot.d3?'block':'none';
  j.textContent = t===1 ? '3D · valódi magasságok' : '3D · a magasság '+String(t).replace('.',',')+'-szeresére nagyítva';
}
function plasztFrissit(){
  var be = allapot.d3 && $('#kPlaszt').checked && allapot.alap!=='dom';
  map.setLayoutProperty('arnyek3d','visibility',be?'visible':'none');
  map.setPaintProperty('arnyek3d','hillshade-exaggeration', allapot.alap==='otm'?0.45:0.7);
}
HELYEK.forEach(function(h){
  var b=document.createElement('button'); b.type='button'; b.textContent=h.n;
  b.addEventListener('click',function(){
    korStop(); mobilCsuk();
    map.flyTo({center:h.c,zoom:h.z,pitch:h.p,bearing:h.b,duration:3500,essential:true,curve:1.2});
    jelez(h.t,7000);
  });
  $('#helyek').appendChild(b);
});
$('#tulz').addEventListener('input',tulzFrissit);
$('#nap').addEventListener('input',function(){
  var f=+this.value; $('#napErt').textContent=iranyNev(f);
  map.setPaintProperty('arnyek3d','hillshade-illumination-direction',f);
  map.setPaintProperty('arnyek','hillshade-illumination-direction',f);
});
$('#kPlaszt').addEventListener('change',plasztFrissit);
$('#bKor').addEventListener('click',function(){ korAnim?korStop():korStart(); });
$('#b3d').addEventListener('click',function(){
  allapot.d3=!allapot.d3; this.setAttribute('aria-pressed',allapot.d3);
  if (allapot.d3 && !fnBe) fnLathato(true);
  this.textContent = allapot.d3 ? '⛰ 3D bekapcsolva – kikapcsol' : '⛰ 3D domborzat';
  $('#d3Panel').hidden=!allapot.d3;
  if (allapot.d3){
    map.setTerrain({source:'dem3d',exaggeration:+$('#tulz').value});
    map.setSky({'sky-color':'#6fa8dc','horizon-color':'#e4edf5','fog-color':'#e4edf5','sky-horizon-blend':0.6,'horizon-fog-blend':0.7,'fog-ground-blend':0.55,'atmosphere-blend':['interpolate',['linear'],['zoom'],7,1,12,0.4]});
    map.easeTo({pitch:65,bearing:map.getBearing()||-15,zoom:Math.max(map.getZoom(),allapot.kozseg?map.getZoom():8.6),duration:1400});
    jelez('Forgatás: jobb egérgomb vagy két ujj. Döntés: Ctrl + húzás. Próbáld ki a látnivalókat!',6000);
  } else { korStop(); map.setTerrain(null); map.easeTo({pitch:0,bearing:0,duration:900}); }
  tulzFrissit(); plasztFrissit();
});
$('#bForras').addEventListener('click',function(){ $('#forrasok').showModal(); });

/* ---------- térkép-események ---------- */
var hoverId=null;
map.on('mousemove','kozseg-kitolt',function(e){
  if (!e.features.length) return;
  if (hoverId!==null) map.setFeatureState({source:'kozsegek',id:hoverId},{hover:false});
  hoverId=e.features[0].id; map.setFeatureState({source:'kozsegek',id:hoverId},{hover:true});
  map.getCanvas().style.cursor='pointer';
});
map.on('mouseleave','kozseg-kitolt',function(){ if (hoverId!==null) map.setFeatureState({source:'kozsegek',id:hoverId},{hover:false}); hoverId=null; map.getCanvas().style.cursor=''; });
map.on('click',function(e){
  if (meres.aktiv) { meresPont(e.lngLat); return; }
  utPopup.remove(); vedPopup.remove(); eloPopup.remove();
  var pad=8, box=[[e.point.x-pad,e.point.y-pad],[e.point.x+pad,e.point.y+pad]];
  if (utPontKattint(box)) return;
  if (allapot.tema==='nep' && NEP && nepFaluKattint(box)) return;
  if (allapot.tema==='isk' && ISK && iskKattint(box)) return;
  if (allapot.tema==='elo' && ELO && eloKattint(e)) return;
  var f=map.queryRenderedFeatures(box,{layers:['falu-pont','nevek-falu','nevek-valasztott','nevek-kiemelt']});
  if (f.length){ faluPopup({geometry:f[0].geometry,properties:f[0].properties}); return; }
  if (fnBe && map.getLayer('fn-hely')) {
    var g=map.queryRenderedFeatures(box,{layers:['fn-hely','fn-csucs-fo','fn-csucs','fn-to-nev','fn-folyo-nev','fn-folyo']});
    if (g.length){ var fp=fnPopup(g[0]); popup.setLngLat(fp.ll||e.lngLat).setHTML(fp.html).addTo(map); return; }
  }
  if (allapot.tema==='nep' && NEP && nepKattint(box)) return;
  if (allapot.tema==='ut' && UT && utKattint(e)) return;
  if (vedKattint(e)) return;
  if ((allapot.tema==='vag'||allapot.tema==='inv') && RET) { temaKattint(e.lngLat); return; }
  var k=map.queryRenderedFeatures(e.point,{layers:['kozseg-kitolt']});
  if (k.length){ if (k[0].properties.nev_hu!==allapot.kozseg) valaszt(k[0].properties.nev_hu); }
});

/* ---------- mérés és domborzati metszet ---------- */
var meres={aktiv:false,pontok:[],profilAdat:null};
function kmTxt(m){ return m<1000 ? Math.round(m)+' m' : (m/1000).toLocaleString('hu-HU',{maximumFractionDigits:m<10000?2:1})+' km'; }
function meresHossz(){ var d=0; for (var i=1;i<meres.pontok.length;i++) d+=tavolsag(meres.pontok[i-1],meres.pontok[i]); return d; }
function meresRajz(){
  var f=meres.pontok.map(function(p){ return {type:'Feature',properties:{},geometry:{type:'Point',coordinates:[p.lng,p.lat]}}; });
  if (meres.pontok.length>1) f.push({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:meres.pontok.map(function(p){ return [p.lng,p.lat]; })}});
  map.getSource('meres').setData({type:'FeatureCollection',features:f});
  $('#mTav').textContent=kmTxt(meresHossz());
  $('#mTipp').textContent = !meres.aktiv ? 'Kész mérés' : meres.pontok.length===0 ? 'Kattints a kezdőpontra' : meres.pontok.length===1 ? 'Kattints a következő pontra' : 'Újabb pont, vagy Kész';
  $('#mVissza').disabled=!meres.pontok.length||!meres.aktiv; $('#mKesz').hidden=!meres.aktiv;
}
function meresIndit(){
  meres.aktiv=true; meres.pontok=[]; $('#profil').classList.remove('lat'); jeloloTorol();
  $('#bMeres').setAttribute('aria-pressed','true'); $('#bMeres').textContent='📏 Mérés folyamatban – kilépés';
  $('#meresSav').classList.add('lat'); map.getCanvas().style.cursor='crosshair'; map.doubleClickZoom.disable();
  popup.remove(); meresRajz(); mobilCsuk();
}
function meresVege(torol){
  meres.aktiv=false; map.getCanvas().style.cursor=''; setTimeout(function(){ map.doubleClickZoom.enable(); },300);
  $('#bMeres').setAttribute('aria-pressed','false'); $('#bMeres').textContent='📏 Mérés és domborzati metszet';
  if (torol || meres.pontok.length<2) { meres.pontok=[]; $('#meresSav').classList.remove('lat'); $('#profil').classList.remove('lat'); jeloloTorol(); }
  meresRajz();
  if (!torol && meres.pontok.length>=2) profilKeszit();
}
function meresPont(ll){ meres.pontok.push({lng:ll.lng,lat:ll.lat}); meresRajz(); }
$('#bMeres').addEventListener('click',function(){ meres.aktiv ? meresVege(meres.pontok.length<2) : meresIndit(); });
$('#mVissza').addEventListener('click',function(){ meres.pontok.pop(); meresRajz(); });
$('#mTorol').addEventListener('click',function(){ meresVege(true); });
$('#mKesz').addEventListener('click',function(){ if (meres.pontok.length<2){ jelez('Legalább két pont kell.',2500); return; } meresVege(false); });
$('#pBezar').addEventListener('click',function(){ $('#profil').classList.remove('lat'); jeloloTorol(); });
map.on('dblclick',function(e){ if (meres.aktiv && meres.pontok.length>=2){ e.preventDefault(); meres.pontok.pop(); meresVege(false); } });
document.addEventListener('keydown',function(e){
  if (!meres.aktiv || document.activeElement.tagName==='INPUT') return;
  if (e.key==='Escape') meresVege(true);
  if (e.key==='Enter' && meres.pontok.length>=2) meresVege(false);
  if (e.key==='Backspace' || (e.key==='z' && e.ctrlKey)) { meres.pontok.pop(); meresRajz(); }
});
function jeloloTorol(){ map.getSource('meresJelolo').setData({type:'FeatureCollection',features:[]}); }

// Magasság a domborzati csempékből (Mapzen terrarium: R·256 + G + B/256 − 32768 méter)
var csempeTar={};
function csempe(tpl,z,x,y){
  var k=tpl+'|'+z+'/'+x+'/'+y;
  if (!csempeTar[k]) csempeTar[k]=new Promise(function(ok,hiba){
    var im=new Image(); im.crossOrigin='anonymous';
    im.onload=function(){ var c=document.createElement('canvas'); c.width=c.height=256; var g=c.getContext('2d'); g.drawImage(im,0,0); try{ ok(g.getImageData(0,0,256,256).data); }catch(e){ hiba(e); } };
    im.onerror=function(){ delete csempeTar[k]; hiba(new Error('csempe')); };
    im.src=tpl.replace('{z}',z).replace('{x}',x).replace('{y}',y);
  });
  return csempeTar[k];
}
function magassagok(pontok,z){
  var n=Math.pow(2,z);
  return Promise.all(pontok.map(function(p){
    var fx=(p.lng+180)/360*n, la=p.lat*Math.PI/180, fy=(1-Math.log(Math.tan(la)+1/Math.cos(la))/Math.PI)/2*n;
    var x=Math.floor(fx), y=Math.floor(fy), px=Math.min(255,Math.floor((fx-x)*256)), py=Math.min(255,Math.floor((fy-y)*256));
    return csempe(DEM,z,x,y).then(function(d){ var i=(py*256+px)*4; return d[i]*256+d[i+1]+d[i+2]/256-32768; });
  }));
}
function mintavetel(){
  var hossz=meresHossz(), db=Math.max(40,Math.min(400,Math.round(hossz/25))), lepes=hossz/(db-1), ki=[], szakasz=0, szKezd=0;
  var szH=[]; for (var i=1;i<meres.pontok.length;i++) szH.push(tavolsag(meres.pontok[i-1],meres.pontok[i]));
  for (var j=0;j<db;j++){
    var t=Math.min(hossz,j*lepes);
    while (szakasz<szH.length-1 && t>szKezd+szH[szakasz]) { szKezd+=szH[szakasz]; szakasz++; }
    var a=meres.pontok[szakasz], b=meres.pontok[szakasz+1], r=szH[szakasz]?Math.min(1,(t-szKezd)/szH[szakasz]):0;
    ki.push({lng:a.lng+(b.lng-a.lng)*r,lat:a.lat+(b.lat-a.lat)*r,d:t});
  }
  return ki;
}
function profilKeszit(){
  var mp=mintavetel(), hossz=meresHossz(), z=hossz<4000?13:hossz<15000?12:11;
  $('#profil').classList.add('lat'); $('#pStat').textContent='A magasságok betöltése…'; $('#profilRajz').innerHTML='';
  var homId = allapot.tema==='inv' && RET ? tAll.inv : null;
  Promise.all([magassagok(mp,z), homId ? Promise.all(mp.map(function(p){ return homErtek(homId,p); })) : null]).then(function(r){
    mp.forEach(function(p,i){ p.h=Math.round(r[0][i]); p.t=r[1]?r[1][i]:undefined; });
    meres.profilAdat=mp; meres.homId=homId; profilRajz();
  }).catch(function(){ meres.profilAdat=null; $('#pStat').textContent='A domborzati adat nem töltődött be (internet kell hozzá). A távolság: '+kmTxt(hossz)+'.'; });
}
function profilRajz(){
  var mp=meres.profilAdat; if(!mp) return;
  var vanT=mp.some(function(p){ return p.t!==undefined && p.t!==null; });
  var svg=$('#profilRajz'), W=Math.round(svg.clientWidth||800), H=Math.round(svg.clientHeight||180), bal=52, jobb=vanT?50:14, fel=12, al=22;
  var hs=mp.map(function(p){ return p.h; }), min=Math.min.apply(null,hs), max=Math.max.apply(null,hs), L=mp[mp.length-1].d||1;
  var emel=0, ereszk=0, maxMer=0;
  for (var i=1;i<mp.length;i++){ var dh=mp[i].h-mp[i-1].h; if(dh>0) emel+=dh; else ereszk-=dh; var dd=mp[i].d-mp[i-1].d; if(dd>0) maxMer=Math.max(maxMer,Math.abs(dh)/dd); }
  var tart=Math.max(40,max-min), lp=[10,20,25,50,100,200,250,500].filter(function(x){ return tart/x<=5; })[0]||1000;
  var yMin=Math.floor((min-tart*0.05)/lp)*lp, yMax=Math.ceil((max+tart*0.12)/lp)*lp;
  var X=function(d){ return bal+d/L*(W-bal-jobb); }, Y=function(h){ return fel+(yMax-h)/(yMax-yMin)*(H-fel-al); };
  var o='<defs><linearGradient id="pGr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b4734a" stop-opacity=".85"/><stop offset="1" stop-color="#a9c46c" stop-opacity=".55"/></linearGradient></defs>';
  for (var v=yMin; v<=yMax; v+=lp) o+='<line x1="'+bal+'" x2="'+(W-jobb)+'" y1="'+Y(v)+'" y2="'+Y(v)+'" stroke="currentColor" stroke-opacity=".12"/><text x="'+(bal-6)+'" y="'+(Y(v)+4)+'" font-size="11" text-anchor="end" fill="currentColor" opacity=".7">'+v+' m</text>';
  var kmL=[0.1,0.2,0.5,1,2,5,10,20,50].filter(function(x){ return L/1000/x<=8; })[0]||100;
  for (var k=0;k<=L/1000+1e-9;k+=kmL) o+='<text x="'+X(k*1000)+'" y="'+(H-5)+'" font-size="11" text-anchor="'+(k===0?'start':'middle')+'" fill="currentColor" opacity=".7">'+(Math.round(k*10)/10).toLocaleString('hu-HU')+(k===0?'':' km')+'</text>';
  var ut=mp.map(function(p,i){ return (i?'L':'M')+X(p.d).toFixed(1)+' '+Y(p.h).toFixed(1); }).join(' ');
  o+='<path d="'+ut+' L'+X(L)+' '+(H-al)+' L'+X(0)+' '+(H-al)+'Z" fill="url(#pGr)"/><path d="'+ut+'" fill="none" stroke="#5a3a22" stroke-width="2"/>';
  var dd2=0; for (var q=1;q<meres.pontok.length-1;q++){ dd2+=tavolsag(meres.pontok[q-1],meres.pontok[q]); o+='<line x1="'+X(dd2)+'" x2="'+X(dd2)+'" y1="'+fel+'" y2="'+(H-al)+'" stroke="#e4572e" stroke-dasharray="3 3" stroke-opacity=".6"/>'; }
  var tTxt='';
  if (vanT) {
    var ts=mp.filter(function(p){ return p.t!==null && p.t!==undefined; }).map(function(p){ return p.t; }), tMin=Math.min.apply(null,ts), tMax=Math.max.apply(null,ts);
    var tt=Math.max(2,tMax-tMin), tl=[0.5,1,2,5,10].filter(function(x){ return tt/x<=5; })[0]||10, t0=Math.floor((tMin-tt*0.05)/tl)*tl, t1=Math.ceil((tMax+tt*0.1)/tl)*tl;
    var YT=function(t){ return fel+(t1-t)/(t1-t0)*(H-fel-al); };
    for (var tv=t0; tv<=t1+1e-9; tv+=tl) o+='<text x="'+(W-jobb+6)+'" y="'+(YT(tv)+4)+'" font-size="11" fill="#1f6fb5">'+(Math.round(tv*10)/10).toLocaleString('hu-HU')+'°</text>';
    var tUt='', le=false;
    mp.forEach(function(p){ if (p.t===null||p.t===undefined){ le=false; return; } tUt+=(le?'L':'M')+X(p.d).toFixed(1)+' '+YT(p.t).toFixed(1); le=true; });
    o+='<path d="'+tUt+'" fill="none" stroke="#fff" stroke-width="5" stroke-opacity=".8"/><path d="'+tUt+'" fill="none" stroke="#1f6fb5" stroke-width="2.4"/>';
    var dn=INV.filter(function(x){ return x.id===meres.homId; })[0];
    tTxt=' · <span style="color:#1f6fb5">🌡 '+dn.n+': <b style="color:#1f6fb5">'+tMin.toLocaleString('hu-HU')+' … '+tMax.toLocaleString('hu-HU')+' °C</b></span>';
  }
  var iMax=hs.indexOf(max);
  o+='<circle cx="'+X(mp[iMax].d)+'" cy="'+Y(max)+'" r="4" fill="#e4572e"/><text x="'+Math.min(W-jobb-24,Math.max(bal+24,X(mp[iMax].d)))+'" y="'+(Y(max)-7)+'" font-size="12" font-weight="700" text-anchor="middle" fill="currentColor">'+max+' m</text>';
  o+='<g id="pHover" style="display:none"><line id="pHl" y1="'+fel+'" y2="'+(H-al)+'" stroke="currentColor" stroke-opacity=".6"/><circle id="pHc" r="5" fill="#fff" stroke="#e4572e" stroke-width="3"/><rect id="pHr" rx="6" height="22" fill="var(--card)" stroke="var(--line)"/><text id="pHt" font-size="12" font-weight="700" fill="currentColor"></text></g>';
  o+='<rect x="'+bal+'" y="0" width="'+(W-bal-jobb)+'" height="'+H+'" fill="transparent" id="pFogo"/>';
  svg.setAttribute('viewBox','0 0 '+W+' '+H); svg.innerHTML=o;
  // a rajz függőleges túlzása: 1 m magasság hány m vízszintesnek felel meg a rajzon
  var tulz=(L/(W-bal-jobb))/((yMax-yMin)/(H-fel-al));
  $('#pStat').innerHTML='Hossz <b>'+kmTxt(L)+'</b> · legmagasabb <b>'+max+' m</b> · legalacsonyabb <b>'+min+' m</b> · ↗ <b>'+Math.round(emel)+' m</b> ↘ <b>'+Math.round(ereszk)+' m</b> · legmeredekebb kb. <b>'+Math.round(maxMer*100)+'%</b> · a rajz <b>'+(tulz>=10?Math.round(tulz):Math.round(tulz*10)/10).toLocaleString('hu-HU')+'×</b> túlozva'+tTxt;
  var fogo=$('#pFogo');
  function mutat(ev){
    var r=svg.getBoundingClientRect(), cx=(ev.touches?ev.touches[0].clientX:ev.clientX)-r.left, x=cx*W/r.width;
    var d=Math.max(0,Math.min(L,(x-bal)/(W-bal-jobb)*L)), p=mp[Math.round(d/L*(mp.length-1))];
    $('#pHover').style.display='';
    $('#pHl').setAttribute('x1',X(p.d)); $('#pHl').setAttribute('x2',X(p.d)); $('#pHc').setAttribute('cx',X(p.d)); $('#pHc').setAttribute('cy',Y(p.h));
    var t=$('#pHt'); t.textContent=kmTxt(p.d)+' · '+p.h+' m'+(p.t!==undefined?(p.t===null?' · nincs adat':' · '+p.t.toLocaleString('hu-HU')+' °C'):''); var tw=t.getComputedTextLength()+14, tx=Math.min(W-jobb-tw,Math.max(bal,X(p.d)-tw/2));
    $('#pHr').setAttribute('x',tx); $('#pHr').setAttribute('y',fel); $('#pHr').setAttribute('width',tw); t.setAttribute('x',tx+7); t.setAttribute('y',fel+15);
    map.getSource('meresJelolo').setData({type:'Feature',properties:{},geometry:{type:'Point',coordinates:[p.lng,p.lat]}});
    if (ev.cancelable && ev.touches) ev.preventDefault();
  }
  fogo.addEventListener('mousemove',mutat); fogo.addEventListener('touchstart',mutat,{passive:false}); fogo.addEventListener('touchmove',mutat,{passive:false});
  fogo.addEventListener('mouseleave',function(){ $('#pHover').style.display='none'; jeloloTorol(); });
}
window.addEventListener('resize',function(){ if ($('#profil').classList.contains('lat')) profilRajz(); });

/* ---------- nyomtatható községlap ---------- */
var ALAP_NEV={s2:function(){ return 'Sentinel-2 felhőmentes műholdkép, '+allapot.ev; },esri:function(){ return 'légifotó (Esri)'; },dom:function(){ return 'domborzat, magassági színekkel'; },otm:function(){ return 'turistatérkép (OpenTopoMap)'; }};
var ALAP_FORRAS={s2:function(){ return 'Sentinel-2 cloudless – https://s2maps.eu by EOX IT Services GmbH (Contains modified Copernicus Sentinel data '+allapot.ev+')'; },esri:function(){ return 'Légifotó: Esri, Maxar, Earthstar Geographics'; },dom:function(){ return 'Domborzat: Mapzen Joerd terrain tiles (AWS Open Data)'; },otm:function(){ return '© OpenTopoMap (CC BY-SA), © OpenStreetMap-közreműködők'; }};
function tavolsag(a,b){ var R=6371008.8,r=Math.PI/180,dl=(b.lat-a.lat)*r,dn=(b.lng-a.lng)*r,x=Math.sin(dl/2)*Math.sin(dl/2)+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dn/2)*Math.sin(dn/2); return 2*R*Math.asin(Math.sqrt(x)); }
function esc(t){ return String(t).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
function lapKeszit(){
  var nev=allapot.kozseg; if(!nev) return;
  // a tanügyi lapon a térképre a falvak legmagasabb iskolája kerül: ehhez az iskolaadat és a rétegek kellenek
  if(LAP.lap==='oktatas.html' && !map.getLayer('isk-falu')){ $('#lapAll').textContent='Az iskolaadatok betöltése…'; iskBetolt(function(){ iskReteg(); iskFrissit(); lapKeszit(); }); return; }
  var f=kozsegNev[nev], p=f.properties;
  $('#lapKeret').classList.add('nyitva'); $('#lapKeret').setAttribute('aria-hidden','false');
  $('#lapAll').textContent='Készül a térkép…'; $('#bLapNyomtat').disabled=true; $('#bLapPdf').disabled=true;
  $('#lap').innerHTML='<p style="padding:40mm 0;text-align:center;color:#4d6178">A térkép rajzolása… (néhány másodperc)</p>';
  if($('#lap2')){ $('#lap2').hidden=true; $('#lap2').innerHTML=''; }
  if($('#lap3')){ $('#lap3').hidden=true; $('#lap3').innerHTML=''; }
  // a laphoz kellő adatok: népesség (2011, 2021, felekezetek), régi népszámlálások, QR-kód
  var vart=2, terkep=null, adatKesz=false;
  function tovabb(){ if(--vart===0) lapRajz(nev,p,terkep); }
  (function(){ var n=3, kesz=function(){ if(adatKesz) return; if(--n===0){ adatKesz=true; tovabb(); } };
    if (NEP) kesz(); else nepBetolt(kesz);
    scriptBetolt('adat/nepmult.js','HARGITA_NEPMULT',kesz,kesz);
    scriptBetolt('lib/qrcode/qrcode.js','qrcode',kesz,kesz);
    setTimeout(function(){ if(!adatKesz){ adatKesz=true; tovabb(); } },15000);
  })();
  var doboz=document.createElement('div');
  doboz.style.cssText='position:fixed;left:-3000px;top:0;width:760px;height:437px'; // 188 × 108 mm
  document.body.appendChild(doboz);
  var st=map.getStyle(); delete st.terrain; delete st.sky;
  st.layers.forEach(function(l){
    if(l.id==='kozseg-kitolt') l.paint['fill-opacity']=0;
    if(l.id==='maszk'){ l.paint['fill-color']='#ffffff'; l.paint['fill-opacity']=0.5; } // nyomtatásban világos környék: kevesebb tinta
    if(LAP.lap==='oktatas.html' && /^isk-/.test(l.id)){ l.layout=l.layout||{}; l.layout.visibility=/^isk-falu/.test(l.id)?'visible':'none'; if(l.id==='isk-falu-betu') delete l.minzoom; }
    if(LAP.lap==='oktatas.html' && l.id==='nevek-kiemelt'){ l.layout['text-anchor']='top'; l.layout['text-offset']=[0,0.85]; }
  });
  var m2;
  try {
    m2=new maplibregl.Map({container:doboz,style:st,bounds:bbox(f.geometry),fitBoundsOptions:{padding:{top:30,bottom:30,left:30,right:56}},
      interactive:false,attributionControl:false,pixelRatio:2,fadeDuration:0,canvasContextAttributes:{preserveDrawingBuffer:true}});
  } catch(e){ doboz.remove(); $('#lapAll').textContent='A lapot nem sikerült elkészíteni ezen a gépen.'; return; }
  // a futás közben rajzolt ikonok (csillag, csúcs, repülő, sraffozás…) nincsenek a stílusban: átmásoljuk
  m2.on('styleimagemissing',function(e){
    try { var im=map.getImage&&map.getImage(e.id); if(im && !m2.hasImage(e.id)) m2.addImage(e.id,im.data,{pixelRatio:im.pixelRatio,sdf:im.sdf}); } catch(err){}
  });
  var kesz=false;
  function befejez(){
    if(kesz) return; kesz=true;
    var kep=''; try{ kep=m2.getCanvas().toDataURL('image/jpeg',0.9); }catch(e){}
    var c=m2.getCanvasContainer(), w=c.clientWidth, h=c.clientHeight;
    var mpp=tavolsag(m2.unproject([w/2-50,h/2]),m2.unproject([w/2+50,h/2]))/100;
    var cel=mpp*w*0.22, nice=[100,200,250,500,1000,2000,2500,5000,10000,20000], hossz=nice[0];
    nice.forEach(function(x){ if(x<=cel) hossz=x; });
    var pxPerMm=w/188, lepteMm=(hossz/mpp)/pxPerMm;
    var hTxt=function(m){ return m>=1000?(m/1000).toLocaleString('hu-HU')+' km':m+' m'; };
    var meretarany=Math.round(mpp*pxPerMm*1000/1000)*1000;
    m2.remove(); doboz.remove();
    terkep={kep:kep,lepteMm:lepteMm,hossz:hossz,hTxt:hTxt,meretarany:meretarany};
    tovabb();
  }
  m2.on('load',function(){
    // a témák színezése a községek „feature-state”-jében van (népesség, iskolák, hó): ezt is átvisszük
    kozsegek.forEach(function(g){
      var s=map.getFeatureState({source:'kozsegek',id:g.properties.id}); if(!s) return;
      s=Object.assign({},s); delete s.hover; if(Object.keys(s).length) m2.setFeatureState({source:'kozsegek',id:g.properties.id},s);
    });
    m2.once('idle',function(){ setTimeout(befejez,150); });
  });
  setTimeout(befejez,20000); // ha valamelyik csempe nem jön meg, akkor is elkészül
}

// Népesség oszlopdiagramja: az oszlopok a valódi évszámnál állnak, felirat az első, a legnagyobb és az utolsó évnél
function lapNepOszlop(sor){
  var W=300,H=118,x0=16,x1=W-16,top=14,alj=H-16,hosszu=sor.length>3,e0=hosszu?1850:sor[0][0]-8,e1=hosszu?2021:sor[sor.length-1][0]+8;
  var mx=Math.max.apply(null,sor.map(function(s){ return s[1]; }));
  var X=function(ev){ return x0+(ev-e0)/(e1-e0)*(x1-x0); }, Y=function(v){ return alj-v/(mx*1.08)*(alj-top); };
  var iMax=0; sor.forEach(function(s,i){ if(s[1]>sor[iMax][1]) iMax=i; });
  var kiemel=[0,iMax,sor.length-1], fel=[];
  // a legkisebb (ha nem az utolsó) és 1910 is kapjon feliratot, ha elfér
  var iMin=0; sor.forEach(function(s,i){ if(s[1]<sor[iMin][1]) iMin=i; });
  sor.forEach(function(s,i){ if(s[0]===1910) kiemel.push(i); }); kiemel.push(iMin);
  kiemel.forEach(function(i){ if(fel.indexOf(i)<0 && fel.every(function(j){ return Math.abs(X(sor[j][0])-X(sor[i][0]))>=34; })) fel.push(i); });
  var o='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="A népesség alakulása">';
  o+='<line x1="'+x0+'" x2="'+x1+'" y1="'+alj+'" y2="'+alj+'" stroke="#14202c" stroke-width=".8"/>';
  (hosszu?[1900,1950,2000]:[]).forEach(function(ev){ o+='<line x1="'+X(ev)+'" x2="'+X(ev)+'" y1="'+alj+'" y2="'+(alj+3)+'" stroke="#9db0c6"/>'; });
  var cimkek='';
  sor.forEach(function(s,i){
    var k=fel.indexOf(i)>=0, x=X(s[0]), y=Y(s[1]);
    o+='<rect x="'+(x-3.6).toFixed(1)+'" y="'+y.toFixed(1)+'" width="7.2" height="'+(alj-y).toFixed(1)+'" fill="'+(k?'#c0621c':'#8fa6bf')+'"><title>'+s[0]+': '+szam(s[1])+' fő</title></rect>';
    if(k){ // a feliratok a végén, fehér szegéllyel, hogy egy későbbi oszlop ne takarja el őket
      cimkek+='<text x="'+x.toFixed(1)+'" y="'+(y-3).toFixed(1)+'" font-size="9.5" font-weight="700" text-anchor="middle" fill="#14202c" stroke="#fff" stroke-width="2.5" paint-order="stroke">'+szam(s[1])+'</text>';
      cimkek+='<text x="'+x.toFixed(1)+'" y="'+(alj+12)+'" font-size="9.5" font-weight="700" text-anchor="middle" fill="#14202c">'+s[0]+'</text>';
    }
  });
  o+=cimkek;
  return o+'</svg>';
}
var LAP_VALLAS_SZIN={'nem válaszolt':'#e3e3e3','egyéb':'#a0a7ad'};
// Felekezeti kördiagram (2021), mellette a 2011-es és – ha van – az 1910-es arány
function lapFelekezet(k,m){
  var V=k.vallas, ossz=0; Object.keys(V).forEach(function(x){ ossz+=V[x]; }); if(!ossz) return '';
  var tetel=[], egyeb=0;
  Object.keys(V).forEach(function(x){ if(x==='nem válaszolt') return; if(V[x]/ossz<0.02) egyeb+=V[x]; else tetel.push([x,V[x]]); });
  tetel.sort(function(a,b){ return b[1]-a[1]; });
  if(egyeb) tetel.push(['egyéb',egyeb]); if(V['nem válaszolt']) tetel.push(['nem válaszolt',V['nem válaszolt']]);
  var R=48,cx=52,cy=52,a=-Math.PI/2,o='<svg viewBox="0 0 104 104" style="width:22mm;height:22mm;flex:none" role="img" aria-label="Felekezetek 2021-ben">';
  tetel.forEach(function(t){
    var d=t[1]/ossz*Math.PI*2, a2=a+d, szin=NEP_VALLAS[t[0]]||LAP_VALLAS_SZIN[t[0]]||'#a0a7ad';
    if(d>=Math.PI*2-1e-6) o+='<circle cx="'+cx+'" cy="'+cy+'" r="'+R+'" fill="'+szin+'"/>';
    else o+='<path d="M'+cx+' '+cy+'L'+(cx+R*Math.cos(a)).toFixed(2)+' '+(cy+R*Math.sin(a)).toFixed(2)+'A'+R+' '+R+' 0 '+(d>Math.PI?1:0)+' 1 '+(cx+R*Math.cos(a2)).toFixed(2)+' '+(cy+R*Math.sin(a2)).toFixed(2)+'Z" fill="'+szin+'" stroke="#fff" stroke-width="1.2"/>';
    var sz=t[1]/ossz*100;
    if(sz>=7){ var am=a+d/2, r=R*0.62; o+='<text x="'+(cx+r*Math.cos(am)).toFixed(1)+'" y="'+(cy+r*Math.sin(am)+3.5).toFixed(1)+'" font-size="10.5" font-weight="700" text-anchor="middle" fill="#fff" stroke="#0007" stroke-width="2.2" paint-order="stroke">'+Math.round(sz)+'%</text>'; }
    a=a2;
  });
  o+='</svg>';
  var V11=k.vallas11||{}, F10=m&&m.fel1910, kerek=function(x){ return szam(Math.round(x*10)/10); };
  var v10=function(n){ if(!F10) return ''; if(F10[n]!=null) return kerek(F10[n]/F10['össz']*100); if(n==='egyéb'){ var e=F10['össz']; ['ortodox','görögkatolikus','római katolikus','református','unitárius'].forEach(function(x){ e-=F10[x]||0; }); return kerek(e/F10['össz']*100); } return '–'; };
  var lg='<div class="fel"><span></span><span></span><span class="f">'+(F10?'1910':'')+'</span><b>2021</b><span></span><span></span><span class="f">'+(F10?'%':'')+'</span><b>%</b>'+tetel.map(function(t){
    return '<i style="background:'+(NEP_VALLAS[t[0]]||LAP_VALLAS_SZIN[t[0]]||'#a0a7ad')+'"></i><span>'+esc(t[0])+'</span><span class="f">'+(t[0]==='nem válaszolt'||t[0]==='nincs vallása'?(F10?'–':''):v10(t[0]))+'</span><b>'+kerek(t[1]/ossz*100)+'</b>';
  }).join('')+'</div>';
  return '<div style="display:flex;gap:2mm;align-items:flex-start">'+o+'<div style="flex:1">'+lg+'</div></div>';
}
// A jobb hasáb: a bekapcsolt téma jelmagyarázata és a község adatai (a képernyőn látható kártyákból)
var LAP_TEMA={vag:{jm:'#vagJm',sz:'#vagSzoveg',k:'#iVag',p:'#vagPanel',szUtan:1},inv:{sz:'#invSzoveg',p:'#invPanel'},ut:{jm:'#utPanel .utjm',p:'#utPanel'},
  nep:{jm:'#nepJm',sz:'#nepSzoveg',k:'#iNepK',p:'#nepPanel'},isk:{k:'#iIsk',p:'#iskPanel'},ved:{k:'#iVed',p:'#vedPanel'},elo:{jm:'#eloJm',sz:'#eloSzoveg',k:'#iElo',p:'#eloPanel'}};
function lapKlon(sel,maga){
  var el=$(sel); if(!el || el.hidden || !el.innerHTML.trim()) return '';
  var d=document.createElement('div'); d.innerHTML=maga?el.outerHTML:el.innerHTML;
  d.querySelectorAll('[id]').forEach(function(x){ x.removeAttribute('id'); });
  d.querySelectorAll('button').forEach(function(b){ var s=document.createElement('span'); s.className=b.className; s.innerHTML=b.innerHTML; b.replaceWith(s); });
  d.querySelectorAll('a').forEach(function(a){ var s=document.createElement('span'); s.innerHTML=a.innerHTML; a.replaceWith(s); });
  d.querySelectorAll('input,select,canvas').forEach(function(x){ x.remove(); });
  d.querySelectorAll('[style*="max-height"]').forEach(function(x){ x.style.maxHeight='none'; });
  return d;
}
function lapTema(nev,hoBe){
  var t=allapot.tema;
  if(!t) return '<h2>Megfigyelések</h2><div class="kicsi" style="margin-bottom:1mm">Milyen a domborzat? Merre folynak a vizek? Hol vannak az erdők, a szántók, a falvak?</div>'+'<div class="vonalak">'+'<div class="sor"></div>'.repeat(30)+'</div>';
  var gomb=$('#temak button[data-tema="'+t+'"]'), cim=gomb?gomb.textContent:'';
  var o='', belso='';
  if(t==='ho'){
    if(!hoBe) return '<h2>'+esc(cim)+'</h2><p class="kicsi">Ehhez a községhez nincs hóadat.</p>';
    var c=HO_SZIN[hoAll.mit], sk=hoAll.mit==='valt'?c.sk[hoAll.hogy]:c.sk, k=HO.kozseg[nev], d=Math.round((k.b-k.a)*10)/10;
    o='<h2>'+esc(cim)+'<small>Havas napok egy télen ('+(hoAll.mit==='valt'?'változás':hoAll.mit==='a'?'2002–2011':'2016–2025')+')</small></h2>';
    belso='<div class="hojm"><div class="sav" style="background:'+$('#hoSav').style.background+'"></div><div class="sk"><span>'+sk[0]+'</span><span>'+sk[2]+'</span></div></div>'+
      '<div class="szamok"><div>2002–2011<b>'+szam(k.a)+' nap</b></div><div>2016–2025<b>'+szam(k.b)+' nap</b></div><div>változás<b>'+(d>0?'+':'−')+szam(Math.abs(d))+' nap</b></div></div>'+
      '<div class="ho">'+oszlopok(k.sor)+'</div><p>Kék: 2002–2011, narancs: 2016–2025. NASA MODIS, 500 m.</p>';
    return o+'<div class="belso">'+belso+'</div>';
  }
  var T=LAP_TEMA[t]||{}, pan=T.p&&$(T.p), al=[];
  if(pan) pan.querySelectorAll('button[aria-pressed="true"]').forEach(function(b){ if(b.id!=='utLejatszas' && !b.closest('#iskSzint')) al.push(b.textContent.replace(/\s+/g,' ').trim()); });
  o='<h2>'+esc(cim)+(al.length?'<small>'+esc(al.join(' · '))+'</small>':'')+'</h2>';
  var resz=document.createElement('div');
  if(t==='inv'){ var dI=INV.filter(function(x){ return x.id===tAll.inv; })[0], skI=homSkala(dI.id);
    resz.insertAdjacentHTML('beforeend','<div style="font-weight:700">'+(dI.e==='modis'?esc(dI.n)+' (MODIS átlag)':'Felszínhőmérséklet, '+esc(dI.n))+'</div><div class="hojm"><div class="sav" style="background:linear-gradient(90deg,'+INV_PALETTA.join(',')+')"></div><div class="sk"><span>'+skI[0]+' °C</span><span>'+skI[1]+' °C</span></div></div>'); }
  if(t==='ved'){ resz.insertAdjacentHTML('beforeend','<div class="nepkat">'+[['#kVedSci','sci','Natura 2000, élőhelyvédelmi'],['#kVedSpa','spa','Natura 2000, madárvédelmi'],['#kVedHaz','haz','hazai védettség']].filter(function(x){ return $(x[0]).checked; }).map(function(x){ return '<span><span class="vedjm '+x[1]+'"></span>'+x[2]+'</span>'; }).join('')+'</div>'); }
  if(T.jm){ var j=lapKlon(T.jm,true); if(j) while(j.firstChild) resz.appendChild(j.firstChild); }
  if(t==='ut') resz.insertAdjacentHTML('beforeend',utKozsegLap(nev)); // a jelmagyarázat után csak a községet érintő adatok
  // a község adatai előbb, a megyére vonatkozó magyarázó szöveg a végére (ha nem fér ki, az marad le)
  if(T.k){ var kk=lapKlon(T.k);
    if(kk){
      if(t==='isk'){ // a diagramok és a falutáblázat a tanügyi lapra valók; itt csak a lista és az óvodai utánpótlás
        kk.querySelectorAll('h4').forEach(function(h){ if(/^(🏘|🥧|📈|👶|📝|🎓|🎒|🕳)/.test(h.textContent)) h.remove(); });
        kk.querySelectorAll('svg.dg,.dgkordoboz,.dgjm,details,table.iskfalu,table.evftab,.dgsav').forEach(function(x){ x.remove(); });
        kk.querySelectorAll('table.isktab').forEach(function(x){ if(/Román/.test(x.textContent)) x.remove(); }); }
      if(t==='nep') kk.querySelectorAll('h4').forEach(function(h){ if(/Felekezet/.test(h.textContent)){ var n=h.nextSibling; while(n && n.nodeName!=='H4'){ var x=n.nextSibling; n.remove(); n=x; } h.remove(); } }); // a felekezetek a kördiagramon vannak
      while(kk.firstChild) resz.appendChild(kk.firstChild);
    } else resz.insertAdjacentHTML('beforeend','<p class="kicsi">Ehhez a községhez ebben a témában nincs külön adat.</p>');
  }
  if(T.sz){ var s=$(T.sz); if(s && s.textContent.trim()) resz.insertAdjacentHTML('beforeend','<p class="lehagy">'+esc(s.textContent.trim())+'</p>'); }
  return o+'<div class="belso">'+resz.innerHTML+'</div>';
}
// Ha a téma adatai nem férnek el a hasábban: előbb a magyarázó szöveg, aztán a lista vége, végül a hátsó részek maradnak le
function lapTemaIgazit(){
  var b=$('#lap .tema .belso'); if(!b) return;
  var tul=function(){ var u=b.lastElementChild; return u && u.getBoundingClientRect().bottom > b.getBoundingClientRect().bottom-4; };
  if(!tul()) return;
  b.querySelectorAll('.lehagy').forEach(function(x){ if(tul()) x.remove(); });
  var megj=document.createElement('p'); megj.className='kicsi'; megj.style.fontStyle='italic'; megj.textContent='… a többi adat a honlapon (QR-kód).';
  if(!tul()) return;
  b.appendChild(megj);
  var lst=b.querySelector('.lst'), db=0;
  // ha van lista (pl. iskolák), előbb a lista utáni részek maradjanak le, csak aztán a lista vége
  if(lst){ var lf=lst; while(lf.parentElement!==b) lf=lf.parentElement;
    while(tul() && megj.previousElementSibling && megj.previousElementSibling!==lf) megj.previousElementSibling.remove(); }
  if(lst){ while(tul() && lst.children.length>2){ lst.lastElementChild.remove(); db++; } if(db) megj.textContent='… és még '+db+(allapot.tema==='isk'?' intézmény':' tétel')+': a honlapon (QR-kód).'; }
  while(tul() && b.children.length>2) b.children[b.children.length-2].remove();
  // ne maradjon árva címsor a végén
  var e=megj.previousElementSibling; while(e && /^H[2-4]$/.test(e.nodeName)){ var x=e.previousElementSibling; e.remove(); e=x; }
  var cs=lst&&lst.previousElementSibling; if(lst&&lst.isConnected&&!lst.children.length) lst.remove();
}
function lapQR(nev){
  var url='https://szaszfzsolt.github.io/hargita-terkep/'+LAP.lap+'#'+encodeURIComponent(nev);
  if(typeof qrcode!=='function') return '';
  try { var q=qrcode(0,'M'); q.addData(url); q.make();
    return '<div class="qr">'+q.createSvgTag({cellSize:2,margin:0,scalable:true})+'<div class="kicsi">Olvasd be a telefonoddal: a község a térképen, rétegekkel és adatokkal.</div></div>';
  } catch(e){ return ''; }
}
// ----- A népességföldrajzi lap 2. oldala -----
// Mutatók egy községre vagy a megyére (a megye a községek összegéből)
function lapMutatok(d){
  var r=function(x,j){ var t=Math.pow(10,j==null?1:j); return Math.round(x*t)/t; }, m={};
  if(d.n11&&d.n21) m.valt=r((d.n21-d.n11)/d.n11*100);
  if(d.dom22&&d.n21) m.rejt=r((d.dom22-d.n21)/d.dom22*100);
  if(d.lakas) m.ures=r((d.lakas.ossz-d.lakas.lakott)/d.lakas.ossz*100);
  if(d.akt&&d.akt.ossz){ m.fogl=r(d.akt.fogl/d.akt.ossz*100); m.nyfo=r(d.akt.nyugdij/d.akt.fogl,2); }
  if(d.agazat&&d.agazat.fogl) m.mezo=r(d.agazat.mezo/d.agazat.fogl*100);
  if(d.szul&&d.n21) m.mashol=r((d.szul.mas_megye+d.szul.kulfold)/d.n21*100);
  if(d.szh){ var S=d.szh, n=S.sz.length, sz=0, h=0, dd=0; for(var i=n-10;i<n;i++){ sz+=S.sz[i]; h+=S.h[i]; dd+=S.d[i]; } m.szr=r(sz/dd*1000); m.hr=r(h/dd*1000); m.ter=r((sz-h)/dd*1000); m.sz10=sz; m.h10=h; }
  if(d.kor21){ var c=d.kor21, gy=nepOssz(c,0,3), ak=nepOssz(c,3,13), id=nepOssz(c,13,18); m.elt=r((gy+id)/ak*100); m.idx=Math.round(id/gy*100); m.id65=r(id/nepOssz(c,0,18)*100); }
  return m;
}
function lapMegye(){
  var M={n11:NEP.megye.n11,n21:NEP.megye.n21,dom22:NEP.megye.dom22,szh:NEP.megye.szh,kor21:NEP.megye.kor21,kor11:NEP.megye.kor11};
  var ossz=function(kulcs){ var o=null; Object.keys(NEP.kozseg).forEach(function(k){ var x=NEP.kozseg[k][kulcs]; if(!x) return; o=o||{}; Object.keys(x).forEach(function(y){ o[y]=(o[y]||0)+x[y]; }); }); return o; };
  M.lakas=ossz('lakas'); M.agazat=ossz('agazat'); M.akt=ossz('akt'); M.szul=ossz('szul');
  return M;
}
// Idősor-táblázat: a fő csoportok aránya néhány kiemelt évben (a nem nyilatkozók nélkül)
function lapIdoTabla(sorok,cim,evek){
  var reszek=sorok.map(function(r){ var v=r.slice(1,r.length-1), s=nepOssz(v,0,v.length); return {ev:r[0],v:v,s:s}; }).filter(function(x){ return x.s; });
  // legfeljebb 4 oszlop: a valaha legalább 2%-os csoportok közül a legnagyobb arányúak, a többi „más”
  var cs=[]; cim.slice(0,cim.length-1).forEach(function(c,i){ var mx=Math.max.apply(null,reszek.map(function(x){ return x.v[i]/x.s; })); if(mx>=0.02) cs.push([i,mx]); });
  var fo=cs.sort(function(a,b){ return b[1]-a[1]; }).slice(0,4).map(function(x){ return x[0]; }).sort(function(a,b){ return a-b; });
  var valaszt=reszek.filter(function(x){ return evek.indexOf(x.ev)>=0; }); if(!valaszt.length) return '';
  var kerek=function(x){ return szamT(Math.round(x*10)/10); };
  return '<table><thead><tr><th>Év</th>'+fo.map(function(i){ return '<th class="sz">'+esc(cim[i])+'</th>'; }).join('')+'<th class="sz">többi</th></tr></thead><tbody>'+
    valaszt.map(function(x){ var tobbi=x.s; return '<tr><td>'+x.ev+'</td>'+fo.map(function(i){ tobbi-=x.v[i]; return '<td class="sz">'+kerek(x.v[i]/x.s*100)+'%</td>'; }).join('')+'<td class="sz">'+kerek(Math.max(0,tobbi)/x.s*100)+'%</td></tr>'; }).join('')+'</tbody></table>';
}
function lapRajz2(nev,p){
  var el=$('#lap2'); if(!el) return;
  var K=NEP&&NEP.kozseg[nev], MM=window.HARGITA_NEPMULT&&HARGITA_NEPMULT.kozseg[nev];
  el.className='';
  if(LAP.lap!=='nepesseg.html' || !K){ el.hidden=true; el.innerHTML=''; return; }
  var ma=new Date().toLocaleDateString('hu-HU',{year:'numeric',month:'long',day:'numeric'});
  var km=lapMutatok(K), mm=lapMutatok(lapMegye()), m=K.m;
  var o='<div class="fej"><div><h1>'+esc(nev)+' népessége</h1><div class="alc">Nemzetiségek, felekezetek, születések, korszerkezet · '+(p.tipus==='város'?'város':'község')+' · Hargita megye</div></div><div class="datum">2. oldal<br>'+ma+'</div></div>';
  // 1. sor: nemzetiségek és felekezetek idősora
  if(MM){
    o+='<div class="ket"><div><h2>Nemzetiségek 1850–2021 <small>(1850–1910: anyanyelv)</small></h2>'+nepIdoGrafikon(MM.etn,NEP_ETN_SZIN,HARGITA_NEPMULT.etn_cim,null,96)+lapIdoTabla(MM.etn,HARGITA_NEPMULT.etn_cim,[1850,1910,1966,1992,2021])+'</div>'+
       '<div><h2>Felekezetek 1850–2021 <small>(1941 és 1992 között nem kérdezték)</small></h2>'+nepIdoGrafikon(MM.fel,NEP_FEL_SZIN,HARGITA_NEPMULT.fel_cim,null,96)+lapIdoTabla(MM.fel,HARGITA_NEPMULT.fel_cim,[1850,1910,1941,1992,2021])+'</div></div>';
  }
  // 2. sor: születések, halálozások és korfa
  var S=K.szh, n=S?S.sz.length:0;
  o+='<div class="ket"><div><h2>Születések és halálozások '+(S?S.ev0+'–'+(S.ev0+n-1):'')+'</h2>'+(S?nepSzhGrafikon(S)+
      '<div class="szoveg">2016 és 2025 között <b>'+szam(km.sz10)+'</b> gyerek született és <b>'+szam(km.h10)+'</b> ember halt meg. Évente ezer lakosra: '+szamT(km.szr)+'‰ születés, '+szamT(km.hr)+'‰ halálozás, a különbség <b>'+(km.ter>0?'+':'')+szamT(km.ter)+'‰</b> (megye: '+szamT(mm.ter)+'‰).</div>':'<p class="kicsi">Nincs adat.</p>')+'</div>'+
     '<div class="korfa"><h2>Korfa <small>2021 (sávok), 2011 (vonal)</small></h2>'+(K.kor21?nepKorfa(K.kor21,K.kor11):'')+'</div></div>';
  // 3. sor: mutatók a megyéhez mérve, foglalkozás és születési hely
  var sor=function(c,k,mg,e,j){ if(k==null) return ''; return '<tr><td>'+c+'</td><td class="sz"><b>'+(j&&k>0?'+':'')+szamT(k)+e+'</b></td><td class="sz">'+(mg==null?'–':(j&&mg>0?'+':'')+szamT(mg)+e)+'</td></tr>'; };
  o+='<div class="ket"><div><h2>A község a megyéhez mérve</h2><table><thead><tr><th>Mutató</th><th class="sz">'+esc(nev)+'</th><th class="sz">megye</th></tr></thead><tbody>'+
     sor('Népességváltozás 2011–2021',km.valt,mm.valt,'%',1)+sor('Nem itt él, de itt van a lakcíme',km.rejt,mm.rejt,'%')+sor('Üres lakások',km.ures,mm.ures,'%')+
     sor('Foglalkoztatottak a lakosságban',km.fogl,mm.fogl,'%')+sor('Mezőgazdaságban dolgozik',km.mezo,mm.mezo,'%')+sor('Más megyében, külföldön született',km.mashol,mm.mashol,'%')+
     sor('Születések ezer lakosra (2016–25)',km.szr,mm.szr,'‰')+sor('Halálozások ezer lakosra (2016–25)',km.hr,mm.hr,'‰')+
     sor('65 éves vagy idősebb',km.id65,mm.id65,'%')+sor('Eltartottsági ráta',km.elt,mm.elt,'')+sor('Öregedési index',km.idx,mm.idx,'')+sor('Nyugdíjas egy dolgozóra',km.nyfo,mm.nyfo,'')+
     '</tbody></table><div class="kicsi">Eltartottsági ráta: 100 munkaképes korúra (15–64) jutó gyerek (0–14) és idős (65+). Öregedési index: 100 gyerekre jutó 65 éves vagy idősebb.</div></div><div>';
  var kerek=function(x){ return Math.round(x*10)/10; }, sz=function(c,v,szin){ return '<div class="sor"><span>'+c+'</span><i style="width:'+Math.max(1,v)+'%;background:'+szin+'"></i><b>'+szamT(v)+'%</b></div>'; };
  if(K.agazat&&K.agazat.fogl){ var A=K.agazat, f=A.fogl;
    o+='<h2>Miből élnek? <small>('+szam(f)+' foglalkoztatott, 2021)</small></h2>'+sz('Mezőgazdaság, erdészet',kerek(A.mezo/f*100),'#31a354')+sz('Ipar',kerek(A.ipar/f*100),'#2171b5')+sz('Építőipar',kerek(A.epito/f*100),'#6baed6')+
      sz('Kereskedelem, szállítás',kerek(A.kereskedelem/f*100),'#f768a1')+sz('Közigazgatás, oktatás, eü.',kerek(A.kozszolg/f*100),'#ae017e')+sz('Egyéb szolgáltatás',kerek(A.egyeb_szolg/f*100),'#fcc5c0'); }
  if(K.szul){ var Sz=K.szul, nn=K.n21;
    o+='<h2 style="margin-top:2.5mm">Hol születtek a lakosok?</h2>'+sz('Ugyanitt',kerek(Sz.helyben/nn*100),'#9e9ac8')+sz('Máshol a megyében',kerek(Sz.megye/nn*100),'#74a9cf')+sz('Más megyében',kerek(Sz.mas_megye/nn*100),'#0570b0')+sz('Külföldön',kerek(Sz.kulfold/nn*100),'#023858'); }
  o+='</div></div>';
  // 4. kérdések a diákoknak
  var q=['Melyik évben élt a legtöbb ember a községben (1. oldal, népesség-grafikon)? Mi okozhatta a későbbi változást?',
    'Hogyan változott 1910 és 2021 között a legnagyobb nemzetiség és a legnagyobb felekezet aránya? Olvasd le a táblázatokból!',
    'Az utóbbi tíz évben több gyerek született, vagy több ember halt meg? Mi következik ebből a község jövőjére?',
    'Hasonlítsd össze a korfát 2011-ben és 2021-ben! Melyik korcsoport lett kisebb, melyik nagyobb?',
    'Keress két mutatót, amelyben a község eltér a megyei értéktől! Mi lehet az oka?'];
  o+='<div class="kerdes"><h2>Kérdések, feladatok</h2><ol>'+q.map(function(x){ return '<li>'+x+'<div class="v"></div></li>'; }).join('')+'</ol></div>';
  o+='<div class="lab"><span>Források: INS, 2011-es és 2021-es népszámlálás; INS TEMPO (POP107D, POP201D, POP206D: lakcím szerinti népesség, születések, halálozások); 1850–2002: Varga E. Árpád, Erdély etnikai és felekezeti statisztikája. Az arányok a nyilatkozók közül.</span><span style="white-space:nowrap">szaszfzsolt.github.io/hargita-terkep/'+LAP.lap+'</span></div>';
  el.innerHTML=o; el.hidden=false;
  // ha a kérdések nem férnek ki, az utolsók maradnak le
  var k=el.querySelector('.kerdes'), ol=k&&k.querySelector('ol');
  requestAnimationFrame(function(){ while(ol && ol.children.length>2 && ol.lastElementChild.getBoundingClientRect().bottom>k.getBoundingClientRect().bottom) ol.lastElementChild.remove(); });
}
// ----- A tanügyi községlap (oktatas.html): két oldal -----
function lapTerkepKep(tk){
  return '<div class="terkepkep">'+(tk.kep?'<img alt="A község térképe" src="'+tk.kep+'">':'<p style="padding:30mm;text-align:center">A térképkép nem készült el.</p>')+
     '<div class="eszak"><svg width="16" height="22" viewBox="0 0 16 22"><path d="M8 0L15 20L8 15L1 20Z" fill="#14202c"/><path d="M8 0L8 15L1 20Z" fill="#fff" stroke="#14202c" stroke-width=".8"/></svg>É</div>'+
     (tk.hTxt?'<div class="lepte"><div class="szamok"><span>0</span><span>'+tk.hTxt(tk.hossz)+'</span></div><div class="vonal" style="width:'+tk.lepteMm.toFixed(1)+'mm"></div><div style="margin-top:0.5mm">kb. 1 : '+tk.meretarany.toLocaleString('hu-HU')+'</div></div>':'')+'</div>';
}
function lapOktMut(nev){
  // tanügyi mutatók egy községre (nev) vagy a megyére (null)
  var K=iskKozsegK(nev), r={}, O=iskOvodMut(nev), V=iskVizsga(nev), e3=ISK.evek.en.slice(-3), b3=Object.keys(iskVizsga(null).bac).map(Number).sort().slice(-3);
  if(K){ var j=K.evek.length-1, i0=K.evek.indexOf(2015), o=K.szint['Összesen']; r.ossz=o[j]; r.ev=K.evek[j]; if(o[i0]) r.valt=Math.round((o[j]-o[i0])/o[i0]*1000)/10; }
  r.ovValt=O.valt; r.ar=O.ar; r.ut=O.ut; r.szul=O.szul;
  if(V){ var en=function(k){ var x=vkIdoszak(V.en,e3,k); return x.n>=5&&x.v!=null?iskKerek(x.v,k==='p5'?0:2):null; };
    r.en=en('atl'); r.p5=en('p5'); r.ro=en('ro'); r.ma=en('ma'); r.an=en('an');
    if(Object.keys(V.bac).length){ var bb=vkIdoszak(V.bac,b3,'atl'), bp=vkIdoszak(V.bac,b3,'pr'); if(bb.n>=5){ r.bac=iskKerek(bb.v); r.bacPr=iskKerek(bp.v,0); } } }
  var l=ISK.f.filter(function(p){ return (nev?p.k===nev:true) && p.ln; }); if(l.length) r.egys=Math.round(l.reduce(function(s,p){ return s+p.ln; },0)/l.length);
  r.e3=e3[0]+'–'+e3[e3.length-1]; r.b3=b3[0]+'–'+b3[b3.length-1];
  return r;
}
function lapRajzOkt(nev,p,tk){
  tk=tk||{};
  var ma=new Date().toLocaleDateString('hu-HU',{year:'numeric',month:'long',day:'numeric'});
  var FV=iskFalvak(), isk=ISK.f.filter(function(q){ return q.k===nev; }), mk=isk.filter(iskMukodik);
  var pj=mk.filter(function(q){ return q.st==='PJ'; }).length, K=ISK.kozseg&&ISK.kozseg[nev], O=iskOvodMut(nev), U=ISK.utan, Y=U?U.kor_ev:2026, km=lapOktMut(nev);
  var NK=NEP&&NEP.kozseg[nev], nep21=NK?NK.n21:p.nep;
  var o='<div class="fej"><div><h1>'+esc(nev)+'</h1><div class="alc">Óvodák, iskolák, diákok · '+esc(p.nev_ro.replace(/^Balan$/,'Bălan'))+' · '+(p.tipus==='város'?'város':'község')+' · Hargita megye</div></div><div class="datum">Hargita megye oktatási térképe<br>'+ma+'</div></div>';
  o+=lapTerkepKep(tk);
  var lvk={}; (falvakKozseg[nev]||[]).forEach(function(f){ var x=FV.adat[nev+'|'+f.properties.n]; lvk[x?x.lv:'nincs']=1; });
  o+='<div class="jelm"><span><i style="width:9mm;height:0;border-top:2.4pt solid #ffd23f;outline:0.6pt solid #0d1824"></i>a község határa</span>'+
     ISK_FALU_SOR.concat(['nincs']).filter(function(l){ return lvk[l]; }).map(function(l){ return '<span>'+iskBetuJel(l)+esc(ISK_FALU_NEV[l])+'</span>'; }).join('')+
     '<span>A település legmagasabb szintű intézménye · Alaptérkép: '+esc(ALAP_NEV[allapot.alap]())+'</span></div>';
  o+='<div class="adatsor"><span>Népesség (2021): <b>'+szam(nep21)+' fő</b></span>'+
     '<span>Oktatási egységek: <b>'+mk.length+'</b>'+(pj?' ('+pj+' önálló intézmény)':'')+'</span>'+
     (km.ossz!=null?'<span>Gyerek, diák ('+tv2(km.ev)+'): <b>'+szam(km.ossz)+'</b>'+(km.valt!=null?' ('+elojel(km.valt)+'% 2015 óta)':'')+'</span>':'')+
     (O.ovN!=null?'<span>Óvodás: <b>'+szam(O.ovN)+'</b></span>':'')+
     (O.uj?'<span>Új óvodás várható: <b>'+O.uj.map(function(v){ return v==null?'–':szam(v); }).join(' → ')+'</b> ('+tv2(Y)+'–'+tv2(Y+2).slice(-5)+')</span>':'')+'</div>';
  // 1. hasáb: települések; 2. hasáb: kördiagram, településenkénti oszlopdiagram, QR
  o+='<div class="also"><div><h2>Települések és iskoláik</h2>'+iskFaluTabla(nev,true)+
     '<div class="kicsi" style="margin-top:1mm">Egységek: F egyetem · L líceum · P posztliceális · Á általános iskola (I–VIII.) · E elemi iskola (I–IV.) · S speciális · Ó óvoda · B bölcsőde; ×2 = két ilyen egység. Gyerek, diák: beíratottak '+tv2(ISK.lEv)+' (SIIIR), az épület helye szerint; – = nincs külön létszám (az anyaiskolánál szerepel). A szint a '+tv2(ISK.lEv)+'-os tanév tényleges osztályai szerint. A még nem működő új bölcsődék nélkül.</div></div>';
  var fl=(falvakKozseg[nev]||[]).map(function(f){ var x=FV.adat[nev+'|'+f.properties.n]; return [f.properties.n,x?x.ln:0,x?ISK_SZIN[x.lv]:'#ccc']; }).filter(function(x){ return x[1]>0; }).sort(function(a,b){ return b[1]-a[1]; }).slice(0,10);
  o+='<div><h2>Kik tanulnak a községben? <small style="font-weight:400;color:#4d6178;font-size:8pt">'+(K?tv2(K.evek[K.evek.length-1]):'')+'</small></h2>'+(K?iskKorDg(nev):'<p class="kicsi">Nincs adat.</p>')+
     '<div class="kicsi">INS TEMPO (SCL103D), a tanintézmény helye szerint. Felső tagozat: V–VIII. osztály; elemi: előkészítő–IV.</div>';
  if(fl.length>1) o+='<div class="falusz"><h2 style="margin-top:2.5mm">Gyerekek, diákok településenként</h2>'+dgOszlop({cimkek:fl.map(function(x){ return x[0].length>14?x[0].slice(0,13)+'…':x[0]; }),sorok:[{nev:'beíratott',szin:'#4dabf7',szinek:fl.map(function(x){ return x[2]; }),v:fl.map(function(x){ return x[1]; })}],W:260,H:fl.length>3?128:105,ferde:fl.length>3?40:0,ertek:1,bw:22,cim:'Gyerekek, diákok településenként'})+'<div class="kicsi">'+tv2(ISK.lEv)+', SIIIR; az oszlop színe a település legmagasabb szintje.</div></div>';
  o+='<div style="margin-top:auto;flex:none">'+lapQR(nev)+'</div></div></div>';
  o+='<div class="lab" style="margin-top:2mm">Források: '+esc(ALAP_FORRAS[allapot.alap]())+' · Községhatárok: geoBoundaries (CC BY 4.0) · Településnevek: Varga E. Árpád gyűjtése alapján · Oktatási egységek: Hargita Megyei Katasztrófavédelmi Bizottság 19/2021 (tanfelügyelőségi lista), OpenStreetMap, BacPlus · Létszám: Oktatási Minisztérium (SIIIR, data.gov.ro), INS TEMPO<br>Készült a '+esc(LAP.cim)+' oldalon: szaszfzsolt.github.io/hargita-terkep/'+LAP.lap+'#'+esc(nev)+' · A 2. oldalon: létszám 1992-től, óvodai utánpótlás, vizsgaeredmények.</div>';
  var lap=$('#lap'); lap.className='okt'; lap.innerHTML=o;
  // ha a táblázat nem fér ki, az utolsó sorok maradnak le
  requestAnimationFrame(function(){ var t=lap.querySelector('.iskfalu tbody'), c=t&&t.closest('.also>div'), db=0;
    while(t && t.children.length>3 && c.scrollHeight>c.clientHeight+1){ t.lastElementChild.remove(); db++; }
    if(db) t.insertAdjacentHTML('beforeend','<tr><td colspan="4" class="kicsi">… és még '+db+' település: a honlapon (QR-kód).</td></tr>');
    var c2=lap.querySelectorAll('.also>div')[1], fs=c2&&c2.querySelector('.falusz'); if(fs && c2.scrollHeight>c2.clientHeight+1) fs.remove(); });
  lapRajzOkt2(nev,p,km);
  var lapKesz=function(n){ $('#lapAll').textContent=(n===3?'A három':'A két')+' oldal elkészült. Nyomtatáskor: A4, álló, „Háttérgrafika” bekapcsolva.'; $('#bLapNyomtat').disabled=false; $('#bLapPdf').disabled=false; };
  if($('#lap3') && (ISK.bejar||ISK.jovo||ISK.tny)){ $('#lapAll').textContent='A 3. oldal térképe készül…';
    var hiv=function(tk3,h){ try { lapRajzOkt3(nev,p,tk3,h); lapKesz(3); } catch(e){ lapKesz(2); } };
    if(ISK.bejar){
      // előbb üres térképhellyel kimérjük, mekkora térkép fér el a táblázatok és legalább 3 kérdés mellett
      var h=66; try { lapRajzOkt3(nev,p,{kep:''},66,true); h=lapOkt3Magassag(); } catch(e){}
      lapOkt3Terkep(nev,function(tk3){ hiv(tk3,h); },h); }
    else hiv(null); }
  else lapKesz(2);
}
function lapRajzOkt2(nev,p,km){
  var el=$('#lap2'); if(!el) return;
  var ma=new Date().toLocaleDateString('hu-HU',{year:'numeric',month:'long',day:'numeric'});
  var mm=lapOktMut(null), O=iskOvodMut(nev), MO=iskOvodMut(null), U=ISK.utan, Y=U?U.kor_ev:2026, K=ISK.kozseg&&ISK.kozseg[nev];
  var o='<div class="fej"><div><h1>'+esc(nev)+': óvodák, iskolák, vizsgák</h1><div class="alc">Diáklétszám 1992-től, óvodai utánpótlás, képességvizsga és érettségi · '+(p.tipus==='város'?'város':'község')+' · Hargita megye</div></div><div class="datum">2. oldal<br>'+ma+'</div></div>';
  // 1. sor: létszám (vonal) és évjáratok (oszlop)
  o+='<div class="ket"><div><h2>Diáklétszám szintenként'+(K?' <small>'+K.evek[0]+'–'+K.evek[K.evek.length-1]+'</small>':'')+'</h2>'+(K?iskLetszDg(nev,330,132):'<p class="kicsi">Nincs adat.</p>')+
     (function(){ var J=ISK.jovo, x=J&&J.kozseg[nev]; if(!x) return ''; var t=J.evek[J.evek.length-1], e=jovoErtek(x,jovoMut('el'),t), f=jovoErtek(x,jovoMut('fe'),t); return '<div class="szoveg">Előrejelzés '+tv2(t)+'-ra: '+(e[0]?'elemi <b>'+e[0]+' → '+e[1]+'</b> ('+elojel(e[2])+'%)':'')+(e[0]&&f[0]?', ':'')+(f[0]?'felső tagozat <b>'+f[0]+' → '+f[1]+'</b> ('+elojel(f[2])+'%)':'')+' (a születésekből becsülve).</div>'; })()+'<div class="kicsi">INS TEMPO (SCL103D), a tanintézmény helye szerint. 2012-ben az előkészítő osztály az óvodából az elemi iskolába került: ezért a törés.</div></div>';
  o+='<div><h2>Évjáratok és óvodai utánpótlás</h2>'+(iskEvjaratDg(nev,330,128)||'<p class="kicsi">Nincs adat.</p>')+
     (O.uj?'<div class="szoveg">Várható új óvodások: '+[0,1,2].map(function(i){ return tv2(Y+i)+': <b>'+(O.uj[i]==null?'–':szam(O.uj[i]))+'</b>'; }).join(', ')+'. Most '+szam(O.kor35)+' óvodás korú (3–5 éves) gyerek van ide bejelentve, és '+(O.ovN!=null?szam(O.ovN):'–')+' jár óvodába a községben'+(O.ar!=null?' (100 gyerekre '+O.ar+'; megye: '+MO.ar+')':'')+'.</div>':'')+
     '<div class="kicsi">Születések: az anya lakhelye szerint (INS TEMPO POP201D); ma itt lakik: lakcím szerint, '+Y+'. jan. 1. (POP107D). Ha a második oszlop kisebb, elköltöztek; ha nagyobb, beköltöztek.</div></div></div>';
  // 2. sor: képességvizsga és érettségi (vagy a nyolcadikosok száma)
  var V=iskVizsga(nev), en=iskEnDg(nev,330,118), ba=iskBacDg(nev,330,115), M=iskVizsga(null);
  var enTabla='';
  if(V && Object.keys(V.en).length){ var ev=ISK.evek.en.slice(-3);
    enTabla='<table><thead><tr><th>Év</th><th class="sz">Vizsgázó</th><th class="sz">Átlag</th><th class="sz">Román</th><th class="sz">Matek</th><th class="sz">Anyany.</th><th class="sz">≥5</th><th class="sz">Megye</th></tr></thead><tbody>'+
      ev.slice().reverse().map(function(e){ var x=V.en[e]; if(!x) return ''; var f=function(k,j){ var v=vkEv(V.en,e,k); return v==null?'–':szamT(iskKerek(v,j==null?2:j)); };
        return '<tr><td>'+e+'</td><td class="sz">'+x.n+'</td><td class="sz"><b>'+f('atl')+'</b></td><td class="sz">'+f('ro')+'</td><td class="sz">'+f('ma')+'</td><td class="sz">'+f('an')+'</td><td class="sz">'+f('p5',0)+'%</td><td class="sz">'+szamT(iskKerek(vkEv(M.en,e,'atl')))+'</td></tr>'; }).join('')+'</tbody></table>'; }
  o+='<div class="ket"><div><h2>Képességvizsga (VIII. osztály) <small>a község iskolái és a megye</small></h2>'+(en?en+enTabla:'<p class="kicsi">A községben nincs felső tagozat, ezért képességvizsga sincs: a nyolcadikosok máshol vizsgáznak.</p>')+'</div><div>';
  if(ba) o+='<h2>Érettségi <small>a község líceumai és a megye</small></h2><div class="ketbe"><div>'+iskBacDg(nev,200,120)+'</div><div>'+iskBacDg(nev,200,120,'pr')+'</div></div><div class="kicsi">Bal: átlag (a megjelent vizsgázóké), jobb: hány százalékuk tett sikeres érettségit. Nyári vizsgaidőszak.</div>';
  var fd=iskFelvDg(nev,330,ba?100:125), ny=fd||iskNyolcDg(nev,330,ba?95:118);
  if(ny) o+='<h2'+(ba?' style="margin-top:2mm"':'')+'>'+(fd?'Hova mentek tovább a nyolcadikosok? <small>'+ISK.felv.evek[ISK.felv.evek.length-1]+', líceumi felvételi</small>':'Nyolcadikosok a képességvizsgán')+'</h2>'+ny;
  if(!ba && !ny) o+='<h2>Iskolák</h2><p class="kicsi">Vizsgaeredmény ehhez a községhez nincs.</p>';
  o+='</div></div>';
  // 3. sor: a megyéhez mérve és intézményenként
  var sor=function(c,k,m,e,j){ if(k==null) return ''; return '<tr><td>'+c+'</td><td class="sz"><b>'+(j?elojel(k):szamT(k))+e+'</b></td><td class="sz">'+(m==null?'–':(j?elojel(m):szamT(m))+e)+'</td></tr>'; };
  o+='<div class="ket"><div><h2>A község a megyéhez mérve</h2><table><thead><tr><th>Mutató</th><th class="sz">'+esc(nev)+'</th><th class="sz">megye</th></tr></thead><tbody>'+
     sor('Gyerekek, diákok változása 2015 óta',km.valt,mm.valt,'%',1)+sor('Óvodások változása 2015 óta',km.ovValt,mm.ovValt,'%',1)+
     sor('Óvodába jár 100 helyi 3–5 évesből',km.ar,mm.ar,'',0)+sor('Születések 2023–25 (2017–19-hez mérve)',km.szul,mm.szul,'%',1)+
     sor('Új óvodások '+tv2(Y+2)+' ('+tv2(Y)+'-hoz mérve)',km.ut,mm.ut,'%',1)+sor('Átlagos létszám egy egységben (SIIIR)',km.egys,mm.egys,' fő',0)+
     sor('Képességvizsga átlaga ('+km.e3+')',km.en,mm.en,'',0)+sor('… román nyelv és irodalom',km.ro,mm.ro,'',0)+sor('… matematika',km.ma,mm.ma,'',0)+sor('… anyanyelv (magyar)',km.an,mm.an,'',0)+
     sor('Legalább 5-ös átlag ('+km.e3+')',km.p5,mm.p5,'%',0)+sor('Érettségi átlaga ('+km.b3+')',km.bac,mm.bac,'',0)+sor('Sikeres érettségi ('+km.b3+')',km.bacPr,mm.bacPr,'%',0)+
     '</tbody></table><div class="kicsi">A vizsgáknál a több éves átlag a megjelent vizsgázók számával súlyozva (a kis iskolák egy-egy éve sokat ingadozik).</div></div>';
  var eg=iskEgysegDg(nev,330,170,8);
  o+='<div><h2>Létszám intézményenként <small>2015/16 és '+tv2(ISK.lEv)+'</small></h2>'+(eg||'<p class="kicsi">Nincs adat.</p>')+'<div class="kicsi">A legnagyobb egységek, épületenként (SIIIR, Oktatási Minisztérium). Ha nincs '+tv2(ISK.lEv)+'-os oszlop, az egység létszáma azóta az anyaiskolánál szerepel, vagy megszűnt.</div></div></div>';
  var q=['Nézd meg a térképet (1. oldal)! Melyik településen van a község legmagasabb szintű iskolája? Melyik falvakból kell a gyerekeknek máshová bejárniuk?',
    'Melyik évben járt a legtöbb gyerek óvodába, és melyikben a legtöbb diák a felső tagozatra (vonaldiagram)? Mi okozhatta a változást?',
    'Az évjáratoknál hasonlítsd össze, hány gyerek született és hányan laknak ma is a községben! Mit jelent, ha a kék oszlop kisebb a szürkénél?',
    'Hány új óvodás várható '+(Y+2)+' őszén? Mi következhet ebből az óvodai csoportokra?',
    'Jobb vagy gyengébb a község képességvizsga-átlaga a megyeinél? Melyik tantárgyból a legjobb az eredmény?',
    'Keress két mutatót, amelyben a község eltér a megyétől! Mi lehet az oka?'];
  if(ISK.felv) q.splice(4,0,'Melyik líceumba ment tovább a legtöbb nyolcadikos? Milyen messze van a községtől, és hogyan jutnak el oda?');
  o+='<div class="kerdes"><h2>Kérdések, feladatok</h2><ol>'+q.map(function(x){ return '<li>'+x+'<div class="v"></div></li>'; }).join('')+'</ol></div>';
  o+='<div class="lab"><span>Források: INS TEMPO (SCL103D: beíratottak a tanintézmény helye szerint; POP107D: 0–6 évesek lakcím szerint; POP201D: születések); Oktatási Minisztérium, data.gov.ro: SIIIR-létszámok 2015–2025, jelöltenkénti érettségi (2014–2026) és képességvizsga-eredmények (2015–2026, 2017 nélkül), saját összesítés'+(ISK.felv?'; líceumi felvételi: admitere.edu.ro (számítógépes elosztás, név nélkül)':'')+'.</span><span style="white-space:nowrap">szaszfzsolt.github.io/hargita-terkep/'+LAP.lap+'</span></div>';
  el.className='okt'; el.innerHTML=o; el.hidden=false;
  var k=el.querySelector('.kerdes'), ol=k&&k.querySelector('ol');
  requestAnimationFrame(function(){ while(ol && ol.children.length>1 && ol.lastElementChild.getBoundingClientRect().bottom>k.getBoundingClientRect().bottom) ol.lastElementChild.remove();
    if(ol && ol.lastElementChild && ol.lastElementChild.getBoundingClientRect().bottom>k.getBoundingClientRect().bottom+1) k.remove(); });
}
/* ---------- Tanügyi községlap 3. oldala: iskolába járás ma és holnap (bejárás, évfolyamok, előrejelzés, tagozatok, tannyelv) ---------- */
function lapOkt3Terkep(nev,cb,hMm){
  hMm=hMm||66;
  // második térképkép: út a legközelebbi felső tagozatig, a község falvaiból
  var B=ISK.bejar, f=kozsegNev[nev]; if(!B||!f){ cb(null); return; }
  var fc=bejGeo('fe'); fc.features=fc.features.filter(function(g){ return g.properties.k===nev || (g.geometry.type==='LineString' && falvak.some(function(v){ return v.properties.k===nev && v.geometry.coordinates[0]===g.geometry.coordinates[0][0] && v.geometry.coordinates[1]===g.geometry.coordinates[0][1]; })); });
  var bb=bbox(f.geometry); fc.features.forEach(function(g){ (g.geometry.type==='LineString'?g.geometry.coordinates:[g.geometry.coordinates]).forEach(function(c){ bb[0][0]=Math.min(bb[0][0],c[0]); bb[0][1]=Math.min(bb[0][1],c[1]); bb[1][0]=Math.max(bb[1][0],c[0]); bb[1][1]=Math.max(bb[1][1],c[1]); }); });
  // a célt jelző iskolák (felső tagozat) pontjai
  var celok={}; Object.keys(B.telep).forEach(function(k){ var r=B.telep[k].fe; if(k.split('|')[0]===nev && r && r.km) celok[r.i]=1; });
  ISK.f.forEach(function(q){ if(q.k===nev && q.n25 && q.n25.alt>0) celok[q.i]=1; });
  var isk={type:'FeatureCollection',features:Object.keys(celok).map(function(i){ return {type:'Feature',geometry:{type:'Point',coordinates:iskKoord(+i)},properties:{n:ISK.f[i].t}}; })};
  var doboz=document.createElement('div'); doboz.style.cssText='position:fixed;left:-3000px;top:0;width:760px;height:'+Math.round(760*hMm/188)+'px'; // 188 × hMm mm
  document.body.appendChild(doboz);
  var st=map.getStyle(); delete st.terrain; delete st.sky;
  st.sources.iskbejar={type:'geojson',data:fc}; st.sources.lap3isk={type:'geojson',data:isk};
  st.layers.forEach(function(l){
    if(l.id==='kozseg-kitolt') l.paint['fill-opacity']=0;
    if(l.id==='maszk'){ l.paint['fill-color']='#ffffff'; l.paint['fill-opacity']=0.5; }
    if(/^isk-/.test(l.id)){ l.layout=l.layout||{}; l.layout.visibility=/^isk-bejar/.test(l.id)?'visible':'none'; if(l.id==='isk-bejar-szoveg') delete l.minzoom; }
    if(l.id==='nevek-kiemelt'){ l.layout['text-anchor']='top'; l.layout['text-offset']=[0,0.85]; }
  });
  st.layers.push({id:'lap3-isk',type:'circle',source:'lap3isk',paint:{'circle-radius':6,'circle-color':ISK_SZIN.alt,'circle-stroke-color':'#fff','circle-stroke-width':2}});
  var m3; try { m3=new maplibregl.Map({container:doboz,style:st,bounds:bb,fitBoundsOptions:{padding:{top:28,bottom:28,left:28,right:52}},interactive:false,attributionControl:false,pixelRatio:2,fadeDuration:0,canvasContextAttributes:{preserveDrawingBuffer:true}}); }
  catch(e){ doboz.remove(); cb(null); return; }
  m3.on('styleimagemissing',function(e){ try { var im=map.getImage&&map.getImage(e.id); if(im && !m3.hasImage(e.id)) m3.addImage(e.id,im.data,{pixelRatio:im.pixelRatio,sdf:im.sdf}); } catch(err){} });
  var kesz=false;
  function vege(){ if(kesz) return; kesz=true; var kep=''; try{ kep=m3.getCanvas().toDataURL('image/jpeg',0.9); }catch(e){}
    var c=m3.getCanvasContainer(), w=c.clientWidth, h=c.clientHeight, mpp=tavolsag(m3.unproject([w/2-50,h/2]),m3.unproject([w/2+50,h/2]))/100;
    var cel=mpp*w*0.22, nice=[100,200,250,500,1000,2000,2500,5000,10000,20000], hossz=nice[0]; nice.forEach(function(x){ if(x<=cel) hossz=x; });
    var pxPerMm=w/188; m3.remove(); doboz.remove();
    cb({kep:kep,lepteMm:(hossz/mpp)/pxPerMm,hossz:hossz,hTxt:function(m){ return m>=1000?(m/1000).toLocaleString('hu-HU')+' km':m+' m'; },meretarany:Math.round(mpp*pxPerMm*1000/1000)*1000}); }
  m3.on('load',function(){ m3.once('idle',function(){ setTimeout(vege,150); }); });
  setTimeout(vege,20000);
}
function lapOkt3Bejar(nev){
  var B=ISK.bejar; if(!B) return '';
  var fl=(falvakKozseg[nev]||[]).slice().sort(function(a,b){ return (b.properties.p||0)-(a.properties.p||0); });
  var cella=function(r){ if(!r) return '<td class="sz">–</td>'; if(!r.km) return '<td class="sz" style="color:#2b8a3e">helyben</td>';
    var K=BEJ_KAT[bejKat(r.km)]; return '<td class="sz"><b style="color:'+K[2]+'">●</b> '+szamT(r.km)+' km<br><span class="kicsi">'+esc(ISK.f[r.i].t)+(r.min?', ~'+r.min+' p':'')+'</span></td>'; };
  return '<table class="bejtab"><thead><tr><th>Település</th><th class="sz">Elemi</th><th class="sz">Felső tagozat</th><th class="sz">Líceum</th></tr></thead><tbody>'+
    fl.map(function(f){ var x=B.telep[nev+'|'+f.properties.n]; if(!x) return ''; return '<tr><td>'+esc(f.properties.n)+'</td>'+cella(x.el)+cella(x.fe)+cella(x.li)+'</tr>'; }).join('')+'</tbody></table>';
}
function lapOkt3Evf(nev){
  var l=iskEvfFalvak().filter(function(x){ return x.k===nev; }).sort(function(a,b){ return b.n-a.n; }); if(!l.length) return '';
  return '<table class="evftab"><thead><tr><th style="text-align:left!important">Település</th>'+EVF_ROV.map(function(r){ return '<th>'+(r==='0.'?'0':r.replace('.',''))+'</th>'; }).join('')+'</tr></thead><tbody>'+
    l.map(function(x){ var cel=x.felso?9:5; return '<tr><td style="text-align:left!important">'+esc(x.t)+'</td>'+x.e.map(function(v,i){ return '<td class="'+(i<cel&&!v?'evf0':'')+(x.szim[i]?' evfsz':'')+'">'+(i<cel||v?v:'·')+'</td>'; }).join('')+'</tr>'; }).join('')+'</tbody></table>';
}
// iskolák, ahol a helyi születésekből számolt előrejelzés nem érvényes (a diákok máshonnan jönnek)
var JOVO_NEM={'Felsőboldogfalva|Székelylengyelfalva':'A székelylengyelfalvi Waldorf-iskola diákjai Székelyudvarhely egész környékéről jönnek, ezért itt a helyi születésekből számolt becslés nem érvényes.'};
function lapOkt3Jovo(nev){
  var J=ISK.jovo, x=J&&J.kozseg[nev]; if(!x) return '';
  var t=J.evek[J.evek.length-1];
  var o=dgOszlop({cimkek:EVF_ROV.map(function(r){ return r==='0.'?'0':r.replace('.',''); }),sorok:[{nev:tv2(J.alap),szin:'#adb5bd',v:x.e},{nev:tv2(t),szin:'#4dabf7',v:jovoKerek(x.p[t])}],W:330,H:82,ertek:Math.max.apply(null,x.e)<100,cim:''})+
    '<div class="dgjm"><span><i style="background:#adb5bd"></i>'+tv2(J.alap)+' (SIIIR)</span><span><i style="background:#4dabf7"></i>'+tv2(t)+' (becslés)</span></div>';
  var tl=jovoTelep().filter(function(y){ return y.k===nev; });
  if(tl.length) o+='<table><thead><tr><th>Iskola helye</th><th class="sz">Elemi most → '+tv2(t)+'</th><th class="sz">Felső most → '+tv2(t)+'</th></tr></thead><tbody>'+tl.map(function(y){ var a=jovoErtek(y,jovoMut('el'),t), b=jovoErtek(y,jovoMut('fe'),t);
    var nem=JOVO_NEM[nev+'|'+y.t]; if(nem) return '<tr><td>'+esc(y.t)+' *</td><td class="sz">'+(a[0]?a[0]+' → *':'–')+'</td><td class="sz">'+(b[0]?b[0]+' → *':'–')+'</td></tr>';
    var el=a[0]?a[0]+' → <b style="color:'+VESZ_KAT[veszKat(a[1])][3]+'">'+a[1]+'</b>':'–'; return '<tr><td>'+esc(y.t)+'</td><td class="sz">'+el+'</td><td class="sz">'+(b[0]?b[0]+' → <b>'+b[1]+'</b>':'–')+'</td></tr>'; }).join('')+'</tbody></table>'+
    tl.filter(function(y){ return JOVO_NEM[nev+'|'+y.t]; }).map(function(y){ return '<div class="kicsi">* '+esc(JOVO_NEM[nev+'|'+y.t])+'</div>'; }).join('')+
    '<div class="kicsi">Elemi szám színe: <b style="color:'+VESZ_KAT[0][3]+'">10 alatt</b> (egy összevont osztály), <b style="color:'+VESZ_KAT[1][3]+'">10–19</b>, <b style="color:#b08900">20–49</b>, <b style="color:'+VESZ_KAT[3][3]+'">50+</b>. Becslés a születésekből és a mai arányokból; bezárást, átirányítást nem lát előre.</div>';
  return o;
}
function lapOkt3Tag(nev){
  var T=ISK.tag; if(!T) return '';
  // nyomtatásban a helyismereti megjegyzésnek csak az első mondata (a teljes szöveg a honlapon)
  var elso=function(m){ if(!m) return ''; var re=/[a-záéíóöőúüű)]\. (?=[A-ZÁÉÍÓÖŐÚÜŰ])/g, x; while((x=re.exec(m))) if(x.index>=60) return m.slice(0,x.index+2)+' (Bővebben a honlapon.)'; return m; };
  var l=Object.keys(T.telep).filter(function(k){ return k.split('|')[0]===nev; }).map(function(k){ return [k.split('|')[1],tagEsemeny(T.telep[k]),elso(TAG_MEGJ[k])]; }).filter(function(x){ return x[1].length; });
  if(!l.length) return '<p class="szoveg">2016/17 óta a község egyik településén sem szűnt meg és nem indult új elemi vagy felső tagozat (SIIIR).</p>';
  return l.map(function(x){ return '<div class="szoveg"><b>'+esc(x[0])+':</b> '+x[1].map(tagEsSzoveg).join('; ')+(x[2]?'<div class="kicsi" style="font-size:7.3pt;color:#14202c">'+esc(x[2])+'</div>':'')+'</div>'; }).join('');
}
function lapOkt3Tny(nev){
  var T=ISK.tny, x=T&&T.kozseg[nev]; if(!x || !Object.keys(x.d).length) return '';
  var u=T.evek[T.evek.length-1], e0=T.evek[0], N=tnyNep(x.nemz), A=tnyNep(x.any);
  var o='<table><thead><tr><th>Szint</th><th class="sz">'+tv2(e0)+' magyar / román</th><th class="sz">'+tv2(u)+' magyar / román</th></tr></thead><tbody>'+
    TNY_SZ.slice(1,5).map(function(s){ var a=tnyKoz(nev,e0,s[2]), b=tnyKoz(nev,u,s[2]); if((!a||!a.n)&&(!b||!b.n)) return ''; var f=function(v){ return v&&v.n?v.h+' / '+v.r:'–'; }; return '<tr><td>'+s[1]+'</td><td class="sz">'+f(a)+'</td><td class="sz"><b>'+f(b)+'</b></td></tr>'; }).join('')+'</tbody></table>';
  var ia=tnyKoz(nev,u,[0,1,2]);
  if(N&&A) o+='<div class="szoveg">Lakosság (2021): '+tnyPct(N.hu)+' magyar, '+tnyPct(N.ro)+' román'+(N.roma>=1?', '+tnyPct(N.roma)+' roma':'')+' nemzetiségű; '+tnyPct(A.hu)+' magyar anyanyelvű.'+(ia&&ia.n?' Óvodától VIII. osztályig <b>'+tnyPct(ia.a)+'</b> tanul magyarul.':'')+'</div>';
  return o;
}
// a 3. oldal térképének magassága (mm): 66 mm-ről legfeljebb 40 mm-ig csökken, amíg minden táblázatsor és legalább 3 kérdés kifér
function lapOkt3Magassag(){
  var el=$('#lap3'), kk=el&&el.querySelector('.terkepkep'); if(!kk) return 66;
  var lab=el.querySelector('.lab'), k=el.querySelector('.kerdes'), alja=el.getBoundingClientRect().bottom-parseFloat(getComputedStyle(el).paddingBottom);
  var jo=function(){ var a=el.getBoundingClientRect().bottom-parseFloat(getComputedStyle(el).paddingBottom); if(lab.getBoundingClientRect().bottom>a+1) return false;
    if(!k) return true; var li=k.querySelectorAll('li'), kb=k.getBoundingClientRect().bottom, db=0; [].forEach.call(li,function(x){ if(x.getBoundingClientRect().bottom<=kb+1) db++; });
    return db>=Math.min(3,li.length); };
  for(var h=66; h>=40; h-=2){ kk.style.height=h+'mm'; if(jo()) return h; }
  return 40;
}
function lapOkt3Elrendez(el){
  var h=el.querySelectorAll('.ket>div'); if(h.length<2) return;
  var bal=h[0], jobb=h[1], sz=[].slice.call(jobb.querySelectorAll('.szak')).slice(1);
  sz.forEach(function(x){ jobb.removeChild(x); });
  var mag=function(c){ return [].reduce.call(c.children,function(m,x){ return m+x.getBoundingClientRect().height; },0); }; // a rács a hasábokat egyforma magasra nyújtja, ezért a tartalmat mérjük
  sz.forEach(function(x){ (mag(bal)<mag(jobb)?bal:jobb).appendChild(x); });
}
function lapRajzOkt3(nev,p,tk,hMm,meres){
  var el=$('#lap3'); if(!el) return;
  var ma=new Date().toLocaleDateString('hu-HU',{year:'numeric',month:'long',day:'numeric'}), B=ISK.bejar;
  var o='<div class="fej"><div><h1>'+esc(nev)+': iskolába járás ma és holnap</h1><div class="alc">Bejárás, évfolyamok, előrejelzés, tagozatok, tannyelv · '+(p.tipus==='város'?'város':'község')+' · Hargita megye</div></div><div class="datum">3. oldal<br>'+ma+'</div></div>';
  if(tk && B){ o+=lapTerkepKep(tk).replace('class="terkepkep"','class="terkepkep t3"'+(hMm?' style="height:'+hMm+'mm"':''));
    o+='<div class="jelm"><span><b>Út a legközelebbi felső tagozatig (V–VIII.):</b></span>'+BEJ_KAT.map(function(k){ return '<span><i style="width:3mm;height:3mm;border-radius:50%;background:'+k[2]+';border:0.4pt solid #0d1824"></i>'+k[3]+'</span>'; }).join('')+'<span><i style="width:3mm;height:3mm;border-radius:50%;background:'+ISK_SZIN.alt+';border:0.8pt solid #fff;outline:0.4pt solid #0d1824"></i>felső tagozatos iskola</span></div>'; }
  // a rovatok két hasábban; az első kettő helye rögzített, a többi a rövidebb hasáb aljára kerül (lapOkt3Elrendez)
  var szak=function(x){ return '<div class="szak">'+x+'</div>'; };
  o+='<div class="ket"><div>'+szak('<h2>Milyen messze az iskola? <small>úttávolság a legközelebbi iskoláig, autóval</small></h2>'+(lapOkt3Bejar(nev)||'<p class="kicsi">Nincs adat.</p>'))+'</div>'+
     '<div>'+szak('<h2>Évfolyamok '+tv2(ISK.lEv)+' <small>diák osztályonként; narancs: nincs diák, sárga aláhúzás: összevont osztály</small></h2>'+(lapOkt3Evf(nev)||'<p class="kicsi">A községben nincs iskola.</p>'))+
     (ISK.tag?szak('<h2>Tagozatok változása 2016 óta</h2>'+lapOkt3Tag(nev)):'')+
     szak('<h2>Ki jár majd iskolába? <small>évfolyamok most és '+(ISK.jovo?tv2(ISK.jovo.evek[ISK.jovo.evek.length-1]):'')+'-ban</small></h2>'+(lapOkt3Jovo(nev)||'<p class="kicsi">Nincs előrejelzés.</p>'))+
     szak('<h2>Tannyelv <small>óvodások, diákok (SIIIR) és a lakosság (2021)</small></h2>'+(lapOkt3Tny(nev)||'<p class="kicsi">Nincs adat.</p>'))+'</div></div>';
  // kérdések az adatokból
  var q=[], fl=(falvakKozseg[nev]||[]).map(function(f){ return [f.properties.n,B&&B.telep[nev+'|'+f.properties.n]]; }).filter(function(x){ return x[1] && x[1].fe && x[1].fe.km; }).sort(function(a,b){ return b[1].fe.km-a[1].fe.km; });
  if(fl.length) q.push('Melyik faluból kell a legmesszebb utaznia egy ötödikesnek? Hány km és kb. hány perc ez autóval? Mennyi idő lehet iskolabusszal vagy gyalog?');
  else q.push('A község minden településén van felső tagozat? Nézd meg a térképen, honnan járnak be a gyerekek a községbe!');
  q.push('Keresd meg a térképen, melyik falvakon át vezet az út az iskoláig! Milyen domborzati akadályokat (völgy, hágó, erdő) kell megtenni?');
  q.push('Melyik évfolyamban nincs diák a község iskoláiban? Mi lehet ennek az oka, és mi történik ilyenkor a gyerekekkel?');
  if(ISK.jovo) q.push('Hány elemis lesz a községben '+tv2(ISK.jovo.evek[ISK.jovo.evek.length-1])+'-ban? Melyik iskolában kerülhet a létszám 10 alá?');
  if(ISK.tny) q.push('Hasonlítsd össze a magyar tannyelvű gyerekek arányát a magyar anyanyelvű lakosok arányával! Ha eltér, mi lehet az oka?');
  q.push('Tervezz meg egy iskolabusz-útvonalat a község falvai között! Hol legyenek a megállók?');
  o+='<div class="kerdes"><h2>Kérdések, feladatok</h2><ol>'+q.map(function(x){ return '<li>'+x+'<div class="v"></div></li>'; }).join('')+'</ol></div>';
  o+='<div class="lab"><span>Források: bejárás: OSRM útvonaltervező az OpenStreetMap úthálózatán (© OpenStreetMap-közreműködők), saját számítás; évfolyamok, tannyelv, tagozatok: Oktatási Minisztérium, SIIIR (data.gov.ro); előrejelzés: SIIIR + INS TEMPO POP201D (születések); lakosság: INS, 2021-es népszámlálás · Alaptérkép: '+esc(ALAP_NEV[allapot.alap]())+'</span><span>szaszfzsolt.github.io/hargita-terkep</span></div>';
  el.className='okt'; el.innerHTML=o; el.hidden=false;
  lapOkt3Elrendez(el);
  if(meres) return;
  // ami nem fér ki: a kérdések rovata zsugorodik; ha a táblázatok így is kilógnak, a leghosszabb táblázat utolsó sorai maradnak le
  requestAnimationFrame(function(){
    var k=el.querySelector('.kerdes'), lab=el.querySelector('.lab'), alja=function(){ return el.getBoundingClientRect().bottom-parseFloat(getComputedStyle(el).paddingBottom); };
    var vagas=0;
    while(lab.getBoundingClientRect().bottom>alja()+1 && vagas<80){
      var sorok=function(t){ return t.querySelectorAll('tr:not(.tobb)'); };
      var oszlopH=function(t){ return [].slice.call(t.closest('.ket>div').children).reduce(function(h,x){ return h+x.getBoundingClientRect().height; },0); };
      // a magasabb sorpár celláját vágjuk: a hosszabb oszlop legmagasabb táblázatából
      var tb=[].slice.call(el.querySelectorAll('.ket table tbody')).filter(function(t){ return sorok(t).length>3; }).sort(function(a,c){ return oszlopH(c)-oszlopH(a) || c.getBoundingClientRect().height-a.getBoundingClientRect().height; })[0];
      if(!tb) break; var sr=sorok(tb); sr[sr.length-1].remove(); vagas++;
      if(!tb.querySelector('.tobb')){ var ncol=Math.max.apply(null,[].map.call(tb.closest('table').rows,function(r){ return [].reduce.call(r.cells,function(n,c){ return n+(c.colSpan||1); },0); })); tb.insertAdjacentHTML('beforeend','<tr class="tobb"><td colspan="'+ncol+'" class="kicsi" style="white-space:normal">… a többi a honlapon (QR-kód az 1. oldalon).</td></tr>'); }
    }
    var ol=k&&k.querySelector('ol');
    while(ol && ol.children.length>1 && ol.lastElementChild.getBoundingClientRect().bottom>k.getBoundingClientRect().bottom) ol.lastElementChild.remove();
    if(ol && ol.lastElementChild && ol.lastElementChild.getBoundingClientRect().bottom>k.getBoundingClientRect().bottom+1) k.remove();
  });
}
function lapRajz(nev,p,tk){
  if(LAP.lap==='oktatas.html' && ISK){ lapRajzOkt(nev,p,tk); return; }
  tk=tk||{};
  var fl=(falvakKozseg[nev]||[]).slice().sort(function(a,b){ return b.properties.p-a.properties.p; });
  var ma=new Date().toLocaleDateString('hu-HU',{year:'numeric',month:'long',day:'numeric'});
  var hoBe = allapot.tema==='ho' && HO && HO.kozseg[nev];
  var K=NEP&&NEP.kozseg[nev], M=window.HARGITA_NEPMULT&&HARGITA_NEPMULT.kozseg[nev];
  var NF={}; if(NEP) NEP.falvak.features.forEach(function(x){ if(x.properties.k===nev) NF[x.properties.n]=x.properties; });
  var szazV=function(v){ return (v>0?'+':v<0?'−':'±')+szam(Math.abs(Math.round(v*10)/10))+'%'; };
  var o='<div class="fej"><div><h1>'+esc(nev)+'</h1><div class="alc">'+esc(p.nev_ro.replace(/^Balan$/,'Bălan'))+' · '+(p.tipus==='város'?'város':'község')+' · Hargita megye</div></div><div class="datum">Hargita megye térképe<br>'+ma+'</div></div>';
  o+='<div class="terkepkep">'+(tk.kep?'<img alt="A község térképe" src="'+tk.kep+'">':'<p style="padding:30mm;text-align:center">A térképkép nem készült el.</p>')+
     '<div class="eszak"><svg width="16" height="22" viewBox="0 0 16 22"><path d="M8 0L15 20L8 15L1 20Z" fill="#14202c"/><path d="M8 0L8 15L1 20Z" fill="#fff" stroke="#14202c" stroke-width=".8"/></svg>É</div>'+
     (tk.hTxt?'<div class="lepte"><div class="szamok"><span>0</span><span>'+tk.hTxt(tk.hossz)+'</span></div><div class="vonal" style="width:'+tk.lepteMm.toFixed(1)+'mm"></div><div style="margin-top:0.5mm">kb. 1 : '+tk.meretarany.toLocaleString('hu-HU')+'</div></div>':'')+'</div>';
  o+='<div class="jelm"><span><i style="width:9mm;height:0;border-top:2.4pt solid #ffd23f;outline:0.6pt solid #0d1824"></i>a község határa</span>'+
     '<span><i style="width:9mm;height:0;border-top:1.2pt dashed #777"></i>szomszédos községek határa</span>'+
     '<span><i style="width:2.6mm;height:2.6mm;border-radius:50%;background:#fff;border:0.8pt solid #0d1824"></i>település</span>'+
     '<span>Alaptérkép: '+esc(ALAP_NEV[allapot.alap]())+'</span>'+(allapot.tema?'<span>Téma: '+esc(($('#temak button[data-tema="'+allapot.tema+'"]')||{}).textContent||'')+' (jelmagyarázat jobbra lent)</span>':'')+'</div>';
  // 1. hasáb: adatok és falvak
  var nep21=K?K.n21:p.nep, nep11=K?K.n11:null;
  o+='<div class="adatsor"><span>Terület: <b>'+szam(Math.round(p.terulet_km*10)/10)+' km²'+(GYANUS[nev]?' (?)':'')+'</b></span>'+
     '<span>Népesség (2021): <b>'+szam(nep21)+' fő</b>'+(nep11?' ('+szazV((nep21-nep11)/nep11*100)+' 2011 óta)':'')+'</span>'+
     '<span>Népsűrűség: <b>'+szam(Math.round(nep21/p.terulet_km*10)/10)+' fő/km²</b></span><span>Települések: <b>'+fl.length+'</b></span></div>';
  o+='<div class="also"><div><h2>Települések</h2>'+
     '<table'+(fl.length>9?' class="suru"':'')+'><thead><tr><th>Település</th><th>Románul</th><th class="sz">2021</th><th class="sz">2011–21</th></tr></thead><tbody>'+
     fl.map(function(x){ var q=x.properties, n=NF[q.n], b=n?n.b:null, c=n&&n.c!=null?szazV(n.c):'–';
       return '<tr><td>'+esc(q.n)+(q.rang>0?' ★':'')+'</td><td class="ro">'+esc(q.r)+'</td><td class="sz">'+(b!=null?szam(b):(q.p?szam(q.p)+'*':'–'))+'</td><td class="sz">'+c+(n&&n.gy?' ⚠':'')+'</td></tr>'; }).join('')+
     '</tbody></table><div class="kicsi" style="margin-top:1mm">★ város- vagy községközpont · lakónépesség a 2021-es népszámláláskor'+(fl.some(function(x){ var n=NF[x.properties.n]; return n&&n.gy; })?' · ⚠ a változás mögött közigazgatási átsorolás is lehet':'')+'</div></div>';
  // 2. hasáb: népesség alakulása és felekezetek
  o+='<div class="graf"><h2>A népesség alakulása</h2>';
  var sor=[]; if(M) sor=M.n.slice(); if(nep11) sor.push([2011,nep11]); sor.push([2021,nep21]);
  sor.sort(function(a,b){ return a[0]-b[0]; });
  o+=lapNepOszlop(sor)+'<div class="kicsi">'+(M?'A község mai '+fl.length+' települése együtt. '+(M.hiany&&M.hiany.length?'Nincs adat: '+M.hiany.join(', ')+'. ':'')+'Forrás: '+esc(M.forras):'A régebbi népszámlálások adatai ehhez a községhez még hiányoznak. Forrás: INS')+'</div>';
  if(K&&K.vallas) o+='<h2 style="margin-top:3mm">Felekezetek</h2>'+lapFelekezet(K,M)+'<div class="kicsi" style="margin-top:1mm">Forrás: INS, 2021-es népszámlálás'+(M&&M.fel1910?'; 1910: Varga E. Árpád':'')+'.</div>';
  o+='</div>';
  // 3. hasáb: téma
  o+='<div class="tema">'+lapTema(nev,hoBe)+lapQR(nev)+'</div></div>';
  var tf={vag:tAll.vforr==='s2'?'Vágások: Copernicus Sentinel-2, saját számítás':'Erdővesztés: Hansen et al., UMD (CC BY 4.0)',inv:'Hőmérséklet: USGS/NASA Landsat 8–9, NASA MODIS',ho:'Hó: NASA MODIS MOD10A1/MYD10A1',
    nep:'Népesség: INS, 2011 és 2021',isk:'Iskolák: Edu.ro (SIIIR) és vizsgaeredmények',ved:'Védett területek: WDPA (UNEP-WCMC, IUCN), Natura 2000 Románia',ut:'Közlekedés: OpenStreetMap, TED-közbeszerzések'};
  o+='<div class="lab" style="margin-top:2mm">Források: '+esc(ALAP_FORRAS[allapot.alap]())+' · Községhatárok: geoBoundaries (CC BY 4.0) · Településnevek: Varga E. Árpád gyűjtése alapján · Népesség: INS (2011, 2021)'+(M?', Varga E. Árpád: Erdély etnikai és felekezeti statisztikája':'')+(tf[allapot.tema]&&allapot.tema!=='nep'?' · '+tf[allapot.tema]:'')+'<br>Készült a '+esc(LAP.cim||'Hargita megye térképe')+' oldalon: szaszfzsolt.github.io/hargita-terkep/'+LAP.lap+'#'+esc(nev)+(GYANUS[nev]?' · (?) A határ forrásadata ennél a városnál bizonytalan.':'')+'</div>';
  $('#lap').className=''; $('#lap').innerHTML=o;
  requestAnimationFrame(function(){ requestAnimationFrame(lapTemaIgazit); }); // a végleges elrendezés után mérjünk
  lapRajz2(nev,p);
  $('#lapAll').textContent=($('#lap2')&&!$('#lap2').hidden?'A két oldal elkészült.':'A lap elkészült.')+' Nyomtatáskor: A4, álló, „Háttérgrafika” bekapcsolva.';
  $('#bLapNyomtat').disabled=false; $('#bLapPdf').disabled=false;
}
$('#bNyomtat').addEventListener('click',lapKeszit);
$('#bLapNyomtat').addEventListener('click',function(){ window.print(); });
// Közvetlen PDF-letöltés: a lapot képpé alakítjuk (html2canvas-pro), és egy A4-es PDF-oldalra tesszük (jsPDF).
// Nem kell hozzá a nyomtatási ablak „Mentés PDF-ként” célja, ami sok gépen nincs meg.
$('#bLapPdf').addEventListener('click',function(){
  var gomb=this, all=$('#lapAll'), regi=all.textContent, nev=allapot.kozseg||'kozseg';
  gomb.disabled=true; all.textContent='Készül a PDF… (néhány másodperc)';
  var vege=function(szoveg){ gomb.disabled=false; all.textContent=szoveg||regi; };
  var n=2, hiba=function(){ vege('A PDF nem készült el. Használd a Nyomtatás gombot.'); };
  var tovabb=function(){ if(--n) return;
    var lapok=[$('#lap')]; if($('#lap2')&&!$('#lap2').hidden) lapok.push($('#lap2')); if($('#lap3')&&!$('#lap3').hidden) lapok.push($('#lap3'));
    var pdf=new jspdf.jsPDF({unit:'mm',format:'a4',orientation:'portrait',compress:true});
    pdf.setProperties({title:nev+' – községlap',subject:LAP.cim||'Hargita megye térképe',creator:'szaszfzsolt.github.io/hargita-terkep'});
    var kep=function(i){   // oldalanként képpé alakítjuk, egymás után
      if(i>=lapok.length){ pdf.save(nev+' községlap.pdf'); vege('A PDF letöltődött: '+nev+' községlap.pdf'+(lapok.length>1?' ('+lapok.length+' oldal)':'')); return; }
      var lap=lapok[i];
      html2canvas(lap,{scale:2.6,backgroundColor:'#ffffff',logging:false,windowWidth:Math.max(lap.scrollWidth+40,document.documentElement.clientWidth)}).then(function(c){
        if(i) pdf.addPage('a4','portrait');
        pdf.addImage(c.toDataURL('image/jpeg',0.92),'JPEG',0,0,210,297);
        kep(i+1);
      }).catch(hiba);
    };
    kep(0);
  };
  scriptBetolt('lib/pdf/html2canvas-pro.min.js','html2canvas',tovabb,hiba);
  scriptBetolt('lib/pdf/jspdf.umd.min.js','jspdf',tovabb,hiba);
});
$('#bLapBezar').addEventListener('click',function(){ $('#lapKeret').classList.remove('nyitva'); $('#lapKeret').setAttribute('aria-hidden','true'); });

/* ---------- Fogyó hó téma ---------- */
var HO=null, hoAll={mit:'valt',hogy:'kozseg'};
var HO_SZIN={
  valt:{kozseg:[-35,'#7a3a0e',-28,'#a85a1f',-21,'#cc7830',-14,'#ecbe78',-7,'#f5e6cc',0,'#f5eee1'],
        kep:[-50,'#964814',-33,'#cc7830',-17,'#ecbe78',0,'#f5eee1',10,'#ebf0f5',20,'#96bee1',30,'#326ebe'],
        sk:{kozseg:['−35 nap','−20','0'],kep:['−50 nap','0','+30 nap']},
        sz:'A havas napok változása: a 2016–2025 közötti telek átlaga mínusz a 2002–2011 közöttieké. Barna = fogyott a hó.'},
  a:{kozseg:[0,'#e8e0ce',36,'#cee2f0',72,'#84b8e2',108,'#3a7bc4',144,'#1a3e8c',180,'#0e1e54'],sk:['0','90','180 nap'],sz:'A havas napok átlagos száma egy télen, 2002–2011.'},
  b:{kozseg:[0,'#e8e0ce',36,'#cee2f0',72,'#84b8e2',108,'#3a7bc4',144,'#1a3e8c',180,'#0e1e54'],sk:['0','90','180 nap'],sz:'A havas napok átlagos száma egy télen, 2016–2025.'}
};
function hoBetolt(kesz){
  if (window.HARGITA_HO) { HO=window.HARGITA_HO; return kesz(); }
  jelez('A hóadatok betöltése…',1500);
  var sc=document.createElement('script'); sc.src='adat/ho.js';
  sc.onload=function(){ HO=window.HARGITA_HO; kesz(); };
  sc.onerror=function(){ jelez('A hóadatok nem töltődtek be.',4000); };
  document.head.appendChild(sc);
}
function hoReteg(){
  if (map.getSource('ho-kep')) return;
  ['valt','a','b'].forEach(function(m){
    map.addSource('ho-kep-'+m,{type:'image',url:HO.kep[m],coordinates:HO.sarkok});
    map.addLayer({id:'ho-kep-'+m,type:'raster',source:'ho-kep-'+m,layout:{visibility:'none'},paint:{'raster-opacity':0.82,'raster-fade-duration':0}},'maszk');
  });
  map.addSource('ho-kep',{type:'geojson',data:{type:'FeatureCollection',features:[]}}); // jelző: a rétegek megvannak
  kozsegek.forEach(function(f){ var h=HO.kozseg[f.properties.nev_hu]; if(h) map.setFeatureState({source:'kozsegek',id:f.properties.id},{ho_valt:h.b-h.a,ho_a:h.a,ho_b:h.b}); });
}
function hoFrissit(){
  var be=allapot.tema==='ho' && HO;
  map.setLayoutProperty('ho-kozseg','visibility',be&&hoAll.hogy==='kozseg'?'visible':'none');
  ['valt','a','b'].forEach(function(m){ if(map.getLayer('ho-kep-'+m)) map.setLayoutProperty('ho-kep-'+m,'visibility',be&&hoAll.hogy==='kep'&&hoAll.mit===m?'visible':'none'); });
  document.querySelectorAll('[data-hom]').forEach(function(b){ b.setAttribute('aria-pressed',b.dataset.hom===hoAll.mit); });
  document.querySelectorAll('[data-hok]').forEach(function(b){ b.setAttribute('aria-pressed',b.dataset.hok===hoAll.hogy); });
  if (!be) { $('#iHo').hidden=true; return; }
  var c=HO_SZIN[hoAll.mit], skala=(hoAll.mit==='valt'&&hoAll.hogy==='kep')?c.kep:c.kozseg;
  map.setPaintProperty('ho-kozseg','fill-color',['interpolate',['linear'],['coalesce',['feature-state','ho_'+hoAll.mit],0]].concat(c.kozseg));
  var stops=[]; for (var i=0;i<skala.length;i+=2) stops.push(skala[i+1]+' '+Math.round((skala[i]-skala[0])/(skala[skala.length-2]-skala[0])*100)+'%');
  $('#hoSav').style.background='linear-gradient(90deg,'+stops.join(',')+')';
  var sk=hoAll.mit==='valt'?c.sk[hoAll.hogy]:c.sk;
  $('#hoSk').innerHTML='<span>'+sk[0]+'</span><span>'+sk[1]+'</span><span>'+sk[2]+'</span>';
  var m=HO.megye;
  $('#hoSzoveg').textContent=c.sz+' Megyei átlag: '+szam(m.a)+' → '+szam(m.b)+' nap ('+szam(Math.round((m.b-m.a)*10)/10)+').';
  hoInfo();
}
function oszlopok(sor){
  var w=300,h=70,n=sor.length,mx=Math.max.apply(null,sor),bw=w/n;
  var o='<svg viewBox="0 0 '+w+' '+(h+12)+'" preserveAspectRatio="none" role="img" aria-label="Havas napok telenként">';
  sor.forEach(function(v,i){ var y=h-v/mx*(h-4); o+='<rect x="'+(i*bw+1).toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+(bw-2).toFixed(1)+'" height="'+(h-y).toFixed(1)+'" rx="1.5" fill="'+(i<10?'#3a7bc4':i>=14?'#cc7830':'#9db0c6')+'"><title>'+(2002+i)+'/'+String(3+i).padStart(2,'0').slice(-2)+': '+v+' nap</title></rect>'; });
  return o+'<text x="0" y="'+(h+11)+'" font-size="10" fill="currentColor">2002/03</text><text x="'+w+'" y="'+(h+11)+'" font-size="10" text-anchor="end" fill="currentColor">2025/26</text></svg>';
}
function hoInfo(){
  var el=$('#iHo');
  if (allapot.tema!=='ho' || !HO || !allapot.kozseg || !HO.kozseg[allapot.kozseg]) { el.hidden=true; return; }
  var k=HO.kozseg[allapot.kozseg], d=Math.round((k.b-k.a)*10)/10;
  el.hidden=false;
  el.innerHTML='<div style="font-weight:700;margin-bottom:4px">❄ Havas napok egy télen'+(k.m?' <span style="font-weight:400;color:var(--mut);font-size:13px">(átlagos magasság '+szam(k.m)+' m)</span>':'')+'</div>'+
    '<div class="szamok"><div>2002–2011<b>'+szam(k.a)+' nap</b></div><div>2016–2025<b>'+szam(k.b)+' nap</b></div><div>változás<b style="color:'+(d<0?'#b4581c':'#3a7bc4')+'">'+(d>0?'+':'−')+szam(Math.abs(d))+' nap</b></div></div>'+
    oszlopok(k.sor)+'<p class="hint" style="margin-top:2px">Trend: '+(k.tr>0?'+':'−')+szam(Math.abs(k.tr))+' nap/évtized'+(k.p<0.05?', statisztikailag biztos.':', nem biztos (lehet véletlen ingadozás).')+'</p>';
}
/* ---------- Földrajzi nevek: csúcsok, folyók, tavak, látnivalók + idegenvezető a körrepüléshez ---------- */
var FN=null, fnBe=false, idegenUtolso=null, idegenIdo=0, idegenVolt=[];
function ikonok(){
  if (map.hasImage('csucs')) return;
  function rajz(fn){ var c=document.createElement('canvas'); c.width=c.height=44; var g=c.getContext('2d'); fn(g); return g.getImageData(0,0,44,44); }
  map.addImage('csucs',rajz(function(g){ g.beginPath(); g.moveTo(22,6); g.lineTo(38,36); g.lineTo(6,36); g.closePath(); g.fillStyle='#8a4b22'; g.fill(); g.lineWidth=4; g.strokeStyle='#ffffff'; g.stroke(); }),{pixelRatio:2});
  map.addImage('csillag',rajz(function(g){ g.beginPath(); for (var i=0;i<10;i++){ var r=i%2?8:18, a=-Math.PI/2+i*Math.PI/5; g.lineTo(22+r*Math.cos(a),22+r*Math.sin(a)); } g.closePath(); g.fillStyle='#ffc61a'; g.fill(); g.lineWidth=3.5; g.strokeStyle='#5a3a00'; g.stroke(); }),{pixelRatio:2});
}
function fnBetolt(kesz){
  scriptBetolt('adat/foldrajz.js','HARGITA_FOLDRAJZ',function(){
    FN=window.HARGITA_FOLDRAJZ;
    if (!map.getSource('fn-csucsok')) {
      ikonok();
      map.addSource('fn-folyok',{type:'geojson',data:FN.folyok});
      map.addSource('fn-tavak',{type:'geojson',data:FN.tavak});
      map.addSource('fn-csucsok',{type:'geojson',data:FN.csucsok,attribution:'Földrajzi nevek: © OpenStreetMap-közreműködők (ODbL)'});
      map.addSource('fn-helyek',{type:'geojson',data:FN.helyek});
      map.addSource('fn-kiemel',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
      var ala='falu-pont';
      map.addLayer({id:'fn-folyo',type:'line',source:'fn-folyok',layout:{visibility:'none','line-join':'round','line-cap':'round'},paint:{'line-color':'#4aa3ff','line-opacity':0.85,'line-width':['interpolate',['linear'],['zoom'],8,1.2,12,2.6]}},ala);
      map.addLayer({id:'fn-folyo-nev',type:'symbol',source:'fn-folyok',layout:{visibility:'none','symbol-placement':'line','symbol-spacing':420,'text-field':['get','n'],'text-font':['Noto Sans Medium'],'text-size':['interpolate',['linear'],['zoom'],8,12,13,15],'text-letter-spacing':0.05,'text-max-angle':35},paint:{'text-color':'#cfe9ff','text-halo-color':'#0b2a4a','text-halo-width':1.6}});
      map.addLayer({id:'fn-to-nev',type:'symbol',source:'fn-tavak',minzoom:9,layout:{visibility:'none','text-field':['get','n'],'text-font':['Noto Sans Medium'],'text-size':13,'text-offset':[0,1],'text-anchor':'top'},paint:{'text-color':'#cfe9ff','text-halo-color':'#0b2a4a','text-halo-width':1.6}});
      var csucsLayout=function(){ return {visibility:'none','icon-image':'csucs','icon-size':0.8,'text-field':['case',['>',['get','e'],0],['format',['get','n'],{},'\n',{},['concat',['to-string',['get','e']],' m'],{'font-scale':0.82}],['get','n']],'text-font':['Noto Sans Medium'],'text-size':['interpolate',['linear'],['zoom'],8,12,13,15],'text-anchor':'top','text-offset':[0,0.7],'symbol-sort-key':['-',3000,['get','e']],'text-padding':4}; };
      var csucsPaint={'text-color':'#ffe9d6','text-halo-color':'#2b1608','text-halo-width':1.6};
      map.addLayer({id:'fn-csucs-fo',type:'symbol',source:'fn-csucsok',minzoom:7.5,filter:['any',['>=',['get','e'],1500],['==',['get','v'],1]],layout:csucsLayout(),paint:csucsPaint});
      map.addLayer({id:'fn-csucs',type:'symbol',source:'fn-csucsok',minzoom:10.5,filter:['all',['<',['get','e'],1500],['==',['get','v'],0]],layout:csucsLayout(),paint:csucsPaint});
      map.addLayer({id:'fn-kiemel',type:'circle',source:'fn-kiemel',paint:{'circle-radius':22,'circle-color':'rgba(255,198,26,0.18)','circle-stroke-color':'#ffc61a','circle-stroke-width':3,'circle-pitch-alignment':'viewport'}});
      map.addLayer({id:'fn-hely',type:'symbol',source:'fn-helyek',minzoom:7,layout:{visibility:'none','icon-image':'csillag','icon-size':0.9,'icon-allow-overlap':true,'text-field':['get','n'],'text-font':['Noto Sans Medium'],'text-size':['interpolate',['linear'],['zoom'],8,13,13,17],'text-anchor':'top','text-offset':[0,0.9],'text-padding':2,'symbol-sort-key':0},paint:{'text-color':'#ffe08a','text-halo-color':'#2a1d00','text-halo-width':1.8}});
      fnSzin();
    }
    kesz&&kesz();
  });
}
var FN_RETEGEK=['fn-folyo','fn-folyo-nev','fn-to-nev','fn-csucs-fo','fn-csucs','fn-hely'];
function fnLathato(be){
  fnBe=be; $('#kFn').checked=be;
  if (be) fnBetolt(function(){ FN_RETEGEK.forEach(function(id){ map.setLayoutProperty(id,'visibility',fnBe?'visible':'none'); }); lebegoFrissit(); });
  else if (map.getLayer('fn-hely')) { FN_RETEGEK.forEach(function(id){ map.setLayoutProperty(id,'visibility','none'); }); idegenRejt(); lebegoFrissit(); }
}
function fnSzin(){
  if (!map.getLayer('fn-hely')) return;
  var sotet=SOTET_ALAP[allapot.alap];
  ['fn-folyo-nev','fn-to-nev'].forEach(function(id){ map.setPaintProperty(id,'text-color',sotet?'#cfe9ff':'#0f4f99'); map.setPaintProperty(id,'text-halo-color',sotet?'#0b2a4a':'rgba(255,255,255,0.9)'); });
  ['fn-csucs-fo','fn-csucs'].forEach(function(id){ map.setPaintProperty(id,'text-color',sotet?'#ffe9d6':'#5a2a0a'); map.setPaintProperty(id,'text-halo-color',sotet?'#2b1608':'rgba(255,255,255,0.9)'); });
  map.setPaintProperty('fn-hely','text-color',sotet?'#ffe08a':'#6b4300'); map.setPaintProperty('fn-hely','text-halo-color',sotet?'#2a1d00':'rgba(255,255,255,0.92)');
  map.setPaintProperty('fn-folyo','line-color',sotet?'#4aa3ff':'#1f6fd1');
}
function iranyFok(f){ return ['észak','északkelet','kelet','délkelet','dél','délnyugat','nyugat','északnyugat'][Math.round(((f%360)+360)%360/45)%8]; }
// Idegenvezető: körrepülés közben megnevezi, ami épp előttünk van (a kép közepén, a látóhatár felé)
function idegen(){
  if (!FN || !fnBe) return;
  var c=map.getCanvas(), W=c.clientWidth, H=c.clientHeight, legjobb=null;
  var kozep=map.unproject([W/2,H*0.98]);   // a kép alja középen: innen nézünk előre, ehhez mérjük a távolságot
  function vizsgal(f,suly){
    var ll=f.geometry.coordinates, p=map.project(ll);
    if (p.x<W*0.28||p.x>W*0.72||p.y<H*0.08||p.y>H*0.62) return;   // előttünk: középen, a kép felső részén
    if (idegenVolt.indexOf(f)>=0) return;                            // amit az imént mutattunk, azt most nem
    var d=tavolsag(kozep,{lng:ll[0],lat:ll[1]}), pont=suly-Math.abs(p.x-W/2)/W*80+(H*0.62-p.y)/H*40;   // inkább a távolabbi, a látóhatár felé eső
    if (!legjobb||pont>legjobb.pont) legjobb={f:f,pont:pont,d:d};
  }
  FN.helyek.features.forEach(function(f){ vizsgal(f,100); });
  FN.csucsok.features.forEach(function(f){ if (f.properties.e>=1450||f.properties.v) vizsgal(f,40+f.properties.e/60); });
  FN.tavak.features.forEach(function(f){ vizsgal(f,55); });
  if (!legjobb) return;
  idegenUtolso=legjobb.f; idegenVolt.push(legjobb.f); if (idegenVolt.length>7) idegenVolt.shift();
  var p=legjobb.f.properties, ll=legjobb.f.geometry.coordinates, irany=iranyFok(map.getBearing());
  var cim=p.sz!==undefined?'⭐ '+p.n:p.e!==undefined?'▲ '+p.n:'💧 '+p.n;
  var reszlet=p.sz!==undefined?p.sz:p.e!==undefined?(p.v?'Vulkán':'Csúcs')+(p.e?', '+szam(p.e)+' m':'')+(p.ro&&p.ro!==p.n?' · románul: '+p.ro:''):'Tó'+(p.ro?' · románul: '+p.ro:'');
  lebegoAktiv=lebegoElemek?lebegoElemek.filter(function(o){ return o.f===legjobb.f; })[0]||null:null;
  $('#idegen').innerHTML=(p.sz!==undefined?kepHtml(p.n,true):'')+'<div class="kicsi">Előtted, '+irany+' felé · kb. '+kmTxt(Math.round(legjobb.d/100)*100)+'-re</div><div class="cim">'+esc(cim)+'</div><div class="szoveg">'+esc(reszlet)+'</div>'+(typeof vedSor==='function'?vedSor(ll):'');
  $('#idegen').classList.add('lat');
  map.getSource('fn-kiemel').setData(legjobb.f);
}
function idegenRejt(){ idegenUtolso=null; idegenVolt=[]; lebegoAktiv=null; $('#idegen').classList.remove('lat'); if (map.getSource('fn-kiemel')) map.getSource('fn-kiemel').setData({type:'FeatureCollection',features:[]}); }
function fnPopup(f){
  var p=f.properties, html;
  if (p.sz!==undefined) html='<b>⭐ '+esc(p.n)+'</b>'+kepHtml(p.n,false)+(KEPEK[p.n]?'':'<br>')+esc(p.sz);
  else if (p.e!==undefined) html='<b>▲ '+esc(p.n)+'</b>'+(p.e?'<br>'+szam(p.e)+' m':'')+(p.v?'<br>vulkán':'')+(p.ro&&p.ro!==p.n?'<br><span style="opacity:.8">'+esc(p.ro)+'</span>':'');
  else if (p.km!==undefined) html='<b>〰 '+esc(p.n)+'</b>'+(p.ro&&p.ro!==p.n?'<br><span style="opacity:.8">'+esc(p.ro)+'</span>':'')+'<br>kb. '+p.km+' km a megyében';
  else html='<b>💧 '+esc(p.n)+'</b>'+(p.ro?'<br><span style="opacity:.8">'+esc(p.ro)+'</span>':'');
  var ll=f.geometry.type==='Point'?f.geometry.coordinates:null;
  return {html:html,ll:ll};
}

$('#kFn').addEventListener('change',function(){ fnLathato(this.checked); });
/* ---------- Lebegő látnivaló-feliratok vonallal (3D) és képek ---------- */
// Kép a látnivalókhoz: Wikimedia Commons, szabad licenc. Új kép: fájl a kepek/latnivalok/ mappába + egy sor ide.
var KEPEK={
  'Szent Anna-tó':{src:'kepek/latnivalok/szent-anna-to.jpg',szerzo:'Csanády (2006)',licenc:'közkincs (public domain)',url:'https://commons.wikimedia.org/wiki/File:Szent_Anna_t%C3%B3_3.jpg'},
  'Mohos-tőzegláp':{src:'kepek/latnivalok/mohos.jpg',szerzo:'Csanády (2006)',licenc:'közkincs (public domain)',url:'https://commons.wikimedia.org/wiki/File:Mohos_Peat_Bog_3.jpg'},
  'Csomád vulkán':{src:'kepek/latnivalok/csomad.jpg',szerzo:'Szabi237 (2010)',licenc:'CC BY-SA 3.0',lic:'https://creativecommons.org/licenses/by-sa/3.0/',url:'https://commons.wikimedia.org/wiki/File:Csom%C3%A1d.jpg'},
  'Tusnádi-szoros':{src:'kepek/latnivalok/tusnadi-szoros.jpg',szerzo:'Emilia Țuțuianu (2014)',licenc:'CC BY-SA 4.0',lic:'https://creativecommons.org/licenses/by-sa/4.0/',url:'https://commons.wikimedia.org/wiki/File:Tu%C5%9Fnad_vedere_de_pe_Piatra_%C5%9Eoimului.jpg'},
  'Gyilkos-tó':{src:'kepek/latnivalok/gyilkos-to.jpg',szerzo:'Kelemen Ferenc (KeFe)',licenc:'közkincs (public domain)',url:'https://commons.wikimedia.org/wiki/File:Gyilkost%C3%B3_4.jpg'},
  'Békási-szoros':{src:'kepek/latnivalok/bekasi-szoros.jpg',szerzo:'Pear Blossom (2012)',licenc:'CC BY-SA 3.0',lic:'https://creativecommons.org/licenses/by-sa/3.0/',url:'https://commons.wikimedia.org/wiki/File:B%C3%A9k%C3%A1s-szoros.jpg'},
  'Nagy-Hagymás':{src:'kepek/latnivalok/nagy-hagymas.jpg',szerzo:'jeffwarder (2008)',licenc:'CC BY-SA 3.0',lic:'https://creativecommons.org/licenses/by-sa/3.0/',url:'https://commons.wikimedia.org/wiki/File:Hasmasul_Mare_-_Nagyhagymas_-_panoramio.jpg'},
  'Madarasi-Hargita':{src:'kepek/latnivalok/madarasi-hargita.jpg',szerzo:'Albertistvan (2007)',licenc:'CC BY-SA 4.0',lic:'https://creativecommons.org/licenses/by-sa/4.0/',url:'https://commons.wikimedia.org/wiki/File:Madarasi_Hargita3.jpg'},
  'Parajdi sóbánya és Sóhegy':{src:'kepek/latnivalok/parajd.jpg',szerzo:'Pasztilla aka Attila Terbócs (2024)',licenc:'CC BY-SA 4.0',lic:'https://creativecommons.org/licenses/by-sa/4.0/',url:'https://commons.wikimedia.org/wiki/File:Parajdi_s%C3%B3b%C3%A1nya_2024_01.jpg'},
  'Egyes-kő':{src:'kepek/latnivalok/egyes-ko.jpg',szerzo:'Csanády (2009)',licenc:'közkincs (public domain)',url:'https://commons.wikimedia.org/wiki/File:Egyesk%C5%91.jpg'},
  // 'Szent Anna-tó':{src:'kepek/latnivalok/szent-anna-to.jpg',szerzo:'…',licenc:'CC BY-SA 4.0',url:'https://commons.wikimedia.org/wiki/File:…'}
};
function kepHtml(n,kicsi){
  var k=KEPEK[n]; if(!k) return '';
  return '<figure class="'+(kicsi?'kepK':'kepN')+'"><img src="'+esc(k.src)+'" alt="'+esc(n)+'" loading="lazy">'+
    (kicsi?'':'<figcaption>Fotó: '+esc(k.szerzo)+', '+(k.lic?'<a href="'+esc(k.lic)+'" target="_blank" rel="noopener">'+esc(k.licenc)+'</a>, kivágva':esc(k.licenc))+' · <a href="'+esc(k.url)+'" target="_blank" rel="noopener">Wikimedia Commons</a></figcaption>')+'</figure>';
}
var lebegoElemek=null, lebegoKeres=false, lebegoAktiv=null;
function lebegoEpit(){
  if (lebegoElemek || !FN) return;
  var c=$('#lebego'); lebegoElemek=[];
  FN.helyek.features.forEach(function(f){
    var el=document.createElement('div'); el.className='lb';
    el.innerHTML='<button class="lb-cim" type="button">'+(KEPEK[f.properties.n]?'<img src="'+esc(KEPEK[f.properties.n].src)+'" alt="">':'⭐ ')+'<span>'+esc(f.properties.n)+'</span></button><div class="lb-vonal"></div><div class="lb-talp"></div>';
    el.querySelector('.lb-cim').addEventListener('click',function(ev){ ev.stopPropagation(); korStop(); var fp=fnPopup(f); popup.setLngLat(fp.ll).setHTML(fp.html).addTo(map); });
    c.appendChild(el); lebegoElemek.push({f:f,el:el});
  });
}
function lebegoFrissit(){
  lebegoKeres=false;
  var c=$('#lebego'), be=fnBe && FN && map.getPitch()>22;
  if (map.getLayer('fn-hely')) map.setLayoutProperty('fn-hely','visibility',fnBe&&!be?'visible':'none');
  c.style.display=be?'':'none';
  if (!be) return;
  lebegoEpit();
  var W=c.clientWidth, H=c.clientHeight, pf=Math.min(1,(map.getPitch()-22)/40), lerakott=[];
  var lista=lebegoElemek.map(function(o){ return {o:o,p:map.project(o.f.geometry.coordinates)}; });
  // elsőbbség: a kiemelt, aztán a képes látnivaló, aztán a közelebbi (lent lévő)
  lista.sort(function(a,b){ var ka=(a.o===lebegoAktiv?2:0)+(KEPEK[a.o.f.properties.n]?1:0), kb=(b.o===lebegoAktiv?2:0)+(KEPEK[b.o.f.properties.n]?1:0); return kb-ka || b.p.y-a.p.y; });
  lista.forEach(function(x){
    var p=x.p, el=x.o.el;
    if (p.x<-40||p.x>W+40||p.y<H*0.04||p.y>H+20) { el.style.display='none'; return; }
    var mely=Math.max(0.35,Math.min(1,p.y/H));                 // fent (messze) kisebb
    var h=(26+90*pf)*mely, s=0.72+0.38*mely;
    var cim=el.firstChild, w=(cim.offsetWidth||120)*s, hh=(cim.offsetHeight||30)*s;
    var r={x0:p.x-w/2,x1:p.x+w/2,y0:p.y-h-hh,y1:p.y-h};
    var utkozik=lerakott.some(function(q){ return r.x0<q.x1+6&&r.x1>q.x0-6&&r.y0<q.y1+4&&r.y1>q.y0-4; });
    el.style.display='';
    el.classList.toggle('rejtett',utkozik && x.o!==lebegoAktiv);
    el.classList.toggle('aktiv',x.o===lebegoAktiv);
    if (!utkozik || x.o===lebegoAktiv) lerakott.push(r);
    el.style.transform='translate('+p.x.toFixed(1)+'px,'+p.y.toFixed(1)+'px)';
    el.querySelector('.lb-vonal').style.height=h.toFixed(1)+'px';
    cim.style.transform='translate(-50%,'+(-h).toFixed(1)+'px) translateY(-100%) scale('+s.toFixed(2)+')';
    el.style.zIndex=Math.round(p.y);
    el.style.opacity=(0.55+0.45*mely).toFixed(2);
  });
}
map.on('render',function(){ if (!lebegoKeres){ lebegoKeres=true; requestAnimationFrame(lebegoFrissit); } });


/* ---------- Erdőkivágás és hőmérsékleti inverzió témák ---------- */
var RET=null, VAG=null;
var RETEG_URL=function(nev){ return new URL('retegek/'+nev+'/{z}/{x}/{y}.png',location.href).href.replace('%7Bz%7D','{z}').replace('%7Bx%7D','{x}').replace('%7By%7D','{y}'); };
var INV=[
  {id:'st_20170119',n:'2017. jan. 19.',e:'tel',sz:'Derült, havas téli nap. A medencék alja (Csík, Gyergyó) hidegebb, mint a fölöttük lévő hegyoldalak: megült bennük a hideg levegő.'},
  {id:'st_20260120',n:'2026. jan. 20.',e:'tel',sz:'Derült, havas téli nap: a hideg a medencék alján gyűlik össze.'},
  {id:'st_20150215',n:'2015. febr. 15.',e:'tel',sz:'Késő téli nap: a déli lejtők már melegszenek, a medencék alja még hideg.'},
  {id:'st_20131226',n:'2013. dec. 26.',e:'tel',sz:'Téli nap havas medencékkel.'},
  {id:'st_20221219',n:'2022. dec. 19.',e:'tel',sz:'Ellenpélda: tél, de hó és inverzió nélkül. Itt a magasabb hely a hidegebb, ahogy „szokás”.'},
  {id:'st_20250704',n:'2025. júl. 4.',e:'nyar',sz:'Forró nyári nap: a medencék alja és a települések a legmelegebbek, a hegyek hűvösebbek.'},
  {id:'st_20260731',n:'2026. júl. 31.',e:'nyar',sz:'Nyári nap: a csupasz, napsütötte felszín (szántó, város) sokkal melegebb, mint az erdő.'},
  {id:'modis_tel',n:'Téli éjszakák',e:'modis',sz:'Tíz tél (2015–2025) derült éjszakáinak átlaga (MODIS, 1 km). A medencék minden télen hidegebbek: az inverzió itt szabály, nem kivétel.'},
  {id:'modis_nyar',n:'Nyári éjszakák',e:'modis',sz:'Tíz nyár (2015–2025) derült éjszakáinak átlaga (MODIS, 1 km). Éjjel nyáron is a medencealjon gyűlik a hűvös levegő.'}
];
var INV_PALETTA=['#08306b','#2171b5','#6baed6','#c6dbef','#ffffff','#ffffb2','#fed976','#fd8d3c','#e31a1c','#800026'];
var KOZOS={tel:[-18,10],nyar:[20,46]};
var tAll={vforr:'s2',inv:'st_20170119',kozos:false};

function scriptBetolt(src,nev,kesz,hiba){
  if (window[nev]) return kesz();
  var sc=document.createElement('script'); sc.src=src;
  sc.onload=kesz; sc.onerror=function(){ jelez('Az adat nem töltődött be: '+src,4000); if(hiba) hiba(); };
  document.head.appendChild(sc);
}
// Saját csempék „ret://” protokollal: ami nincs a listában (üres csempe), azt le sem kérjük
var URES_PNG='iVBORw0KGgoAAAANSUhEUgAAAQAAAAEACAYAAABccqhmAAABFUlEQVR42u3BMQEAAADCoPVP7WsIoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAeAMBPAAB2ClDBAAAAABJRU5ErkJggg==';
function vanCsempe(nev,z,x,y){ var l=RET&&RET.retegek[nev]; if(!l) return false; if(!l.halmaz) l.halmaz=new Set(l.csempek); return l.halmaz.has(z+'/'+x+'/'+y); }
maplibregl.addProtocol('ret',function(params,abort){
  var m=params.url.replace('ret://','').split('/'), nev=m[0], z=+m[1], x=+m[2], y=+m[3];
  if (!vanCsempe(nev,z,x,y)) { var bin=atob(URES_PNG), u=new Uint8Array(bin.length); for(var i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i); return Promise.resolve({data:u.buffer}); }
  return fetch(RETEG_URL(nev).replace('{z}',z).replace('{x}',x).replace('{y}',y),{signal:abort&&abort.signal}).then(function(r){ if(!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(function(b){ return {data:b}; });
});
function retegekBe(kesz){
  scriptBetolt('retegek/retegek.js','HARGITA_RETEGEK',function(){
    RET=window.HARGITA_RETEGEK;
    if (!map.getSource('vagas_s2')) {
      var b=RET.bounds;
      ['vagas_hansen','vagas_s2'].forEach(function(n){
        var l=RET.retegek[n];
        map.addSource(n,{type:'raster',tiles:['ret://'+n+'/{z}/{x}/{y}'],tileSize:256,minzoom:l.minzoom,maxzoom:l.maxzoom,bounds:b,
          attribution:n==='vagas_s2'?'Vágások: Copernicus Sentinel-2 (saját számítás, T02)':'Erdővesztés: Hansen/UMD/Google/USGS/NASA (CC BY 4.0)'});
        map.addLayer({id:n,type:'raster',source:n,layout:{visibility:'none'},paint:{'raster-resampling':'nearest','raster-opacity':0.92,'raster-fade-duration':0}},'maszk');
      });
      INV.forEach(function(d){
        var l=RET.retegek[d.id];
        map.addSource(d.id,{type:'raster-dem',tiles:['ret://'+d.id+'/{z}/{x}/{y}'],tileSize:256,minzoom:l.minzoom,maxzoom:l.maxzoom,bounds:b,encoding:'terrarium',
          attribution:d.e==='modis'?'Hőmérséklet: NASA MODIS MOD11A1/MYD11A1':'Felszínhőmérséklet: USGS/NASA Landsat 8–9 (Collection 2)'});
        map.addLayer({id:d.id,type:'color-relief',source:d.id,layout:{visibility:'none'},paint:{'color-relief-opacity':0.85,'color-relief-color':homSzinek(l.min,l.max)}},'maszk');
      });
    }
    kesz();
  });
}
function homSkala(id){
  var d=INV.filter(function(x){ return x.id===id; })[0], l=RET.retegek[id];
  if (tAll.kozos && KOZOS[d.e]) return KOZOS[d.e];
  return [Math.floor(l.min), Math.ceil(l.max)];
}
function homSzinek(min,max){
  var e=['interpolate',['linear'],['elevation'],-10000,'rgba(0,0,0,0)',-60,'rgba(0,0,0,0)',-59.9,INV_PALETTA[0]];
  INV_PALETTA.forEach(function(c,i){ var v=min+(max-min)*i/(INV_PALETTA.length-1); if (v>-59.9) e.push(v,c); });
  return e;
}
function vagFrissit(){
  var be=allapot.tema==='vag' && RET;
  ['vagas_s2','vagas_hansen'].forEach(function(n){ if (map.getLayer(n)) map.setLayoutProperty(n,'visibility',be&&tAll.vforr===n.slice(6)?'visible':'none'); });
  document.querySelectorAll('[data-vforr]').forEach(function(b){ b.setAttribute('aria-pressed',b.dataset.vforr===tAll.vforr); });
  if (!be) { $('#iVag').hidden=true; return; }
  var szinek=RET.retegek['vagas_'+tAll.vforr].szinek, evek=Object.keys(szinek).sort();
  $('#vagJm').innerHTML=evek.map(function(ev){ return '<span><i style="background:'+szinek[ev]+'"></i>'+ev+'</span>'; }).join('');
  $('#vagSzoveg').textContent = tAll.vforr==='s2'
    ? 'Sentinel-2 nyári képek összevetése (10 m): ott jelöl vágást, ahol az erdő az előző nyáron zöld volt, a következőre eltűnt, és két év múlva sem nőtt vissza. A szín azt az évet mutatja, amelyik nyarára eltűnt az erdő. A 2020-as kiugrás nagy része valószínűleg a 2020-as széldöntés a csíki és a gyergyói erdőkben.'
    : 'Hansen-féle globális erdővesztés (Marylandi Egyetem, Landsat, 30 m): melyik évben tűnt el a fák lombkoronája. Tarvágás, széldöntés és szúkár is benne van.';
  vagInfo();
}
function oszlopEvek(adat,evek,szinek){
  var w=300,h=64,n=evek.length,mx=Math.max.apply(null,evek.map(function(e){ return adat[e]||0; }).concat([1])),bw=w/n;
  var o='<svg viewBox="0 0 '+w+' '+(h+12)+'" preserveAspectRatio="none" role="img" aria-label="Vágásterület évenként">';
  evek.forEach(function(e,i){ var v=adat[e]||0, y=h-v/mx*(h-4); o+='<rect x="'+(i*bw+1).toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+(bw-2).toFixed(1)+'" height="'+(h-y).toFixed(1)+'" rx="1.5" fill="'+szinek[e]+'" stroke="#0003"><title>'+e+': '+szam(Math.round(v))+' ha</title></rect>'; });
  return o+'<text x="0" y="'+(h+11)+'" font-size="10" fill="currentColor">'+evek[0]+'</text><text x="'+w+'" y="'+(h+11)+'" font-size="10" text-anchor="end" fill="currentColor">'+evek[n-1]+'</text></svg>';
}
function vagInfo(){
  var el=$('#iVag');
  if (allapot.tema!=='vag' || !RET || !allapot.kozseg) { el.hidden=true; return; }
  scriptBetolt('retegek/vagas_stat.js','HARGITA_VAGAS',function(){
    VAG=window.HARGITA_VAGAS; var k=VAG.kozseg[allapot.kozseg]; if(!k||allapot.tema!=='vag') return;
    var szinek=RET.retegek['vagas_'+tAll.vforr].szinek, evek=Object.keys(szinek).sort(), adat=k[tAll.vforr];
    var ossz=evek.reduce(function(s,e){ return s+(adat[e]||0); },0), ter=kozsegNev[allapot.kozseg].properties.terulet_km*100;
    var maxEv=evek.reduce(function(a,e){ return (adat[e]||0)>(adat[a]||0)?e:a; },evek[0]);
    el.hidden=false;
    el.innerHTML='<div style="font-weight:700;margin-bottom:4px">🌲 Kivágott erdő '+evek[0]+'–'+evek[evek.length-1]+'</div>'+
      '<div class="szamok"><div>összesen<b>'+szam(Math.round(ossz))+' ha</b></div><div>a község területének<b>'+(Math.round(ossz/ter*1000)/10).toLocaleString('hu-HU')+'%</b></div><div>legtöbb<b>'+(adat[maxEv]?maxEv:'–')+'</b></div></div>'+
      oszlopEvek(adat,evek,szinek)+'<p class="hint" style="margin-top:2px">1 ha = 100 m × 100 m, kb. egy és fél futballpálya.</p>';
  });
}
function invFrissit(){
  var be=allapot.tema==='inv' && RET;
  INV.forEach(function(d){ if (map.getLayer(d.id)) map.setLayoutProperty(d.id,'visibility',be&&tAll.inv===d.id?'visible':'none'); });
  document.querySelectorAll('[data-inv]').forEach(function(b){ b.setAttribute('aria-pressed',b.dataset.inv===tAll.inv); });
  if (!be) return;
  var d=INV.filter(function(x){ return x.id===tAll.inv; })[0], sk=homSkala(d.id);
  map.setPaintProperty(d.id,'color-relief-color',homSzinek(sk[0],sk[1]));
  $('#invSav').style.background='linear-gradient(90deg,'+INV_PALETTA.join(',')+')';
  $('#invSk').innerHTML='<span>'+sk[0]+' °C</span><span>'+Math.round((sk[0]+sk[1])/2)+'</span><span>'+sk[1]+' °C</span>';
  $('#invSzoveg').textContent=d.sz+(d.e==='modis'?'':' Landsat, 30 m (itt 60 m-esre átlagolva), délelőtt kb. 11:30-kor. Ez a felszín hőmérséklete, nem a levegőé. Üres folt = felhő.');
  $('#kKozosSor').style.display=d.e==='modis'?'none':'';
  if ($('#profil').classList.contains('lat') && meres.pontok.length>=2 && !meres.aktiv) profilKeszit();
}
// Érték egy pontban a saját csempékből
function pixel(nev,z,p){
  var n=Math.pow(2,z), fx=(p.lng+180)/360*n, la=p.lat*Math.PI/180, fy=(1-Math.log(Math.tan(la)+1/Math.cos(la))/Math.PI)/2*n;
  var x=Math.floor(fx), y=Math.floor(fy), px=Math.min(255,Math.floor((fx-x)*256)), py=Math.min(255,Math.floor((fy-y)*256));
  if (!vanCsempe(nev,z,x,y)) return Promise.resolve(null);
  return csempe(RETEG_URL(nev),z,x,y).then(function(d){ var i=(py*256+px)*4; return [d[i],d[i+1],d[i+2],d[i+3]]; }, function(){ return null; });
}
function homErtek(id,p){
  var l=RET.retegek[id];
  return pixel(id,l.maxzoom,p).then(function(c){ if(!c) return null; var v=c[0]*256+c[1]+c[2]/256-32768; return v<-100?null:Math.round(v*10)/10; });
}
function vagErtek(p){
  var n='vagas_'+tAll.vforr, l=RET.retegek[n];
  return pixel(n,l.maxzoom,p).then(function(c){
    if(!c||c[3]<128) return null;
    var hex='#'+c.slice(0,3).map(function(v){ return ('0'+v.toString(16)).slice(-2); }).join('');
    var sz=l.szinek; for (var e in sz) if (sz[e]===hex) return +e; return null;
  });
}
function kozsegItt(ll){
  var k=map.queryRenderedFeatures(map.project(ll),{layers:['kozseg-kitolt']});
  return k.length?k[0].properties.nev_hu:null;
}
function temaKattint(ll){
  var nev=kozsegItt(ll), gomb=nev&&nev!==allapot.kozseg?'<br><button class="pGomb" data-k="'+esc(nev)+'">→ '+esc(nev)+' kiválasztása</button>':'';
  var pr = allapot.tema==='vag' ? vagErtek(ll).then(function(e){
      if (!e) return '<b>Itt nem jelölt vágást</b><br><span style="opacity:.8">'+(tAll.vforr==='s2'?'2019–2025 között':'2001–2024 között')+'</span>';
      return tAll.vforr==='s2' ? '<b>🌲 Kivágva: '+(e-1)+' és '+e+' nyara között</b><br><span style="opacity:.8">Sentinel-2 alapján</span>' : '<b>🌲 Erdővesztés: '+e+'</b><br><span style="opacity:.8">Hansen-adat</span>';
    }) : homErtek(tAll.inv,ll).then(function(v){
      var d=INV.filter(function(x){ return x.id===tAll.inv; })[0];
      return v===null ? '<b>Itt nincs adat</b><br><span style="opacity:.8">felhő vagy a megyén kívül</span>' : '<b>🌡 '+(v>0?'+':'')+v.toLocaleString('hu-HU')+' °C</b><br><span style="opacity:.8">'+d.n+(d.e==='modis'?' (átlag)':', felszín')+'</span>';
    });
  pr.then(function(h){
    popup.setLngLat(ll).setHTML(h+gomb).addTo(map);
    var b=popup.getElement().querySelector('.pGomb'); if (b) b.addEventListener('click',function(){ popup.remove(); valaszt(b.dataset.k); });
  });
}

/* ---------- Utak és útjavítások téma ---------- */
var UT=null, utAll={ev:0, jatszik:null};
var UT_SZIN={t:'#5aa9ff',m:'#ff9f1c',k:'#3ddc84',n:'#b9aea1'}, UT_FN={t:'tervezés, közbeszerzés',m:'munka folyik',k:'kész',l:'lezárás, forgalomkorlátozás',n:'régóta nincs róla hír'};
var UT_IKON={t:'📝',m:'🚧',k:'✅',l:'⛔'};
// closeOnClick nélkül: a térképkattintás maga zárja be, különben egy új pontra kattintva az új ablak is azonnal bezárulna
var utPopup=new maplibregl.Popup({closeButton:true,closeOnClick:false,maxWidth:'360px',offset:10});
function utBetolt(kesz){
  scriptBetolt('adat/kozlekedes.js','HARGITA_KOZL',function(){
    UT=window.HARGITA_KOZL; UT.p={}; UT.projektek.forEach(function(p){ UT.p[p.id]=p; });
    UT.v={}; UT.vasmunka.forEach(function(m){ UT.v[m.id]=m; });
    kesz();
  });
}
function utDatum(d){ var t=d.split('-'); return t[0]+'. '+t[1]+'. '+t[2]+'.'; }
function utAllapot(p,ev){ // a projekt állapota az adott év végén (ev=0: ma)
  var hatar=ev?ev+'-12-31':'9999', utolso=null, idei=false;
  p.e.forEach(function(e){ if (e.d<=hatar) { utolso=e; if (ev && e.d.slice(0,4)==String(ev)) idei=true; } });
  if (!utolso) return null;
  var f=utolso.f==='l'?'m':utolso.f;
  // ha egy munkáról másfél éve nincs hír, nem mondjuk rá, hogy „folyik” (valószínűleg kész, de nem tudjuk)
  if (f==='m' && (new Date(ev?ev+'-12-31':UT.keszult)-new Date(utolso.d))/864e5>540) f='n';
  return {f:f, d:utolso.d, idei:ev?idei:true};
}
function utReteg(){
  if (map.getSource('ut-utak')) return;
  var ala='falu-pont';
  map.addSource('ut-utak',{type:'geojson',data:UT.utak,attribution:'Utak: © OpenStreetMap-közreműködők (ODbL) · Útjavítások: TED, Hargita Megye Tanácsa'});
  map.addSource('ut-szak',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
  map.addLayer({id:'ut-vonal-kont',type:'line',source:'ut-utak',layout:{visibility:'none','line-join':'round','line-cap':'round'},paint:{'line-color':'#1b1308','line-opacity':0.55,'line-width':['interpolate',['linear'],['zoom'],8,['match',['get','k'],'DN',3.6,2.6],13,['match',['get','k'],'DN',7,5]]}},ala);
  map.addLayer({id:'ut-vonal',type:'line',source:'ut-utak',layout:{visibility:'none','line-join':'round','line-cap':'round'},paint:{'line-color':['match',['get','k'],'DN','#ff6b5a','#ffe08a'],'line-width':['interpolate',['linear'],['zoom'],8,['match',['get','k'],'DN',2,1.2],13,['match',['get','k'],'DN',4.5,3]]}},ala);
  map.addLayer({id:'ut-szak-kont',type:'line',source:'ut-szak',filter:['==',['geometry-type'],'LineString'],layout:{visibility:'none','line-join':'round','line-cap':'round'},paint:{'line-color':'#ffffff','line-opacity':['case',['get','a'],0.95,0.35],'line-width':['interpolate',['linear'],['zoom'],8,7,13,13]}},ala);
  map.addLayer({id:'ut-szak',type:'line',source:'ut-szak',filter:['all',['==',['geometry-type'],'LineString'],['!=',['get','f'],'t']],layout:{visibility:'none','line-join':'round','line-cap':'round'},paint:{'line-color':['match',['get','f'],'k',UT_SZIN.k,'n',UT_SZIN.n,UT_SZIN.m],'line-opacity':['case',['get','a'],1,0.4],'line-width':['interpolate',['linear'],['zoom'],8,4.5,13,9]}},ala);
  map.addLayer({id:'ut-szak-terv',type:'line',source:'ut-szak',filter:['all',['==',['geometry-type'],'LineString'],['==',['get','f'],'t']],layout:{visibility:'none','line-join':'round'},paint:{'line-color':UT_SZIN.t,'line-opacity':['case',['get','a'],1,0.4],'line-width':['interpolate',['linear'],['zoom'],8,4.5,13,9],'line-dasharray':[1.2,0.8]}},ala);
  map.addLayer({id:'ut-pont',type:'circle',source:'ut-szak',filter:['==',['geometry-type'],'Point'],layout:{visibility:'none'},paint:{'circle-radius':['interpolate',['linear'],['zoom'],8,6,13,10],'circle-color':['match',['get','f'],'k',UT_SZIN.k,'t',UT_SZIN.t,'n',UT_SZIN.n,UT_SZIN.m],'circle-opacity':['case',['get','a'],1,0.45],'circle-stroke-color':'#ffffff','circle-stroke-width':2.5,'circle-stroke-opacity':['case',['get','a'],1,0.45]}},ala);
  map.addSource('vas-vonal',{type:'geojson',data:UT.vasut,attribution:'Vasút: © OpenStreetMap-közreműködők, pályamunkák: CFR · Repülőterek: OurAirports'});
  map.addSource('vas-munka',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
  map.addSource('vas-allomas',{type:'geojson',data:UT.allomasok});
  map.addSource('repter',{type:'geojson',data:UT.repter});
  map.addLayer({id:'vas-meg',type:'line',source:'vas-vonal',filter:['==',['get','k'],'meg'],layout:{visibility:'none'},paint:{'line-color':'#cfc8be','line-opacity':0.8,'line-width':1.4,'line-dasharray':[2,2]}},ala);
  map.addLayer({id:'vas-munka-alap',type:'line',source:'vas-munka',layout:{visibility:'none','line-cap':'round','line-join':'round'},paint:{'line-color':'#c04cfd','line-opacity':['match',['get','s'],'jov',0.0,0.95],'line-width':['interpolate',['linear'],['zoom'],8,9,13,16]}},ala);
  map.addLayer({id:'vas-munka-jov',type:'line',source:'vas-munka',filter:['==',['get','s'],'jov'],layout:{visibility:'none','line-join':'round'},paint:{'line-color':'#c04cfd','line-width':['interpolate',['linear'],['zoom'],8,7,13,12],'line-dasharray':[1,0.9]}},ala);
  map.addLayer({id:'vas-alap',type:'line',source:'vas-vonal',filter:['==',['get','k'],'uz'],layout:{visibility:'none','line-join':'round'},paint:{'line-color':'#1b1b1b','line-width':['interpolate',['linear'],['zoom'],8,3,13,5.5]}},ala);
  map.addLayer({id:'vas-csik',type:'line',source:'vas-vonal',filter:['==',['get','k'],'uz'],layout:{visibility:'none','line-join':'round'},paint:{'line-color':'#ffffff','line-width':['interpolate',['linear'],['zoom'],8,1.4,13,2.8],'line-dasharray':[3,3]}},ala);
  map.addLayer({id:'vas-allomas',type:'circle',source:'vas-allomas',minzoom:8.5,layout:{visibility:'none'},paint:{'circle-radius':['interpolate',['linear'],['zoom'],8.5,['case',['==',['get','t'],1],4,2.5],13,['case',['==',['get','t'],1],8,5.5]],'circle-color':'#ffffff','circle-stroke-color':'#1b1b1b','circle-stroke-width':2}},ala);
  if (!map.hasImage('repulo')) {
    var cv=document.createElement('canvas'); cv.width=cv.height=56; var c=cv.getContext('2d');
    c.beginPath(); c.arc(28,28,25,0,Math.PI*2); c.fillStyle='#1f5fbf'; c.fill(); c.lineWidth=4; c.strokeStyle='#ffffff'; c.stroke();
    c.translate(28,28); c.rotate(-Math.PI/4); c.fillStyle='#ffffff'; c.beginPath();
    c.moveTo(0,-17); c.lineTo(3,-12); c.lineTo(3,-4); c.lineTo(15,3); c.lineTo(15,7); c.lineTo(3,3); c.lineTo(3,10); c.lineTo(7,14); c.lineTo(7,17); c.lineTo(0,15); c.lineTo(-7,17); c.lineTo(-7,14); c.lineTo(-3,10); c.lineTo(-3,3); c.lineTo(-15,7); c.lineTo(-15,3); c.lineTo(-3,-4); c.lineTo(-3,-12); c.closePath(); c.fill();
    map.addImage('repulo',c.getImageData(0,0,56,56),{pixelRatio:2});
  }
  map.addSource('ut-cimkek',{type:'geojson',data:UT.cimkek});
  map.addLayer({id:'vas-allomas-nev',type:'symbol',source:'vas-allomas',minzoom:10.2,layout:{visibility:'none','text-field':['coalesce',['get','hu'],['get','ro']],'text-font':['Noto Sans Medium'],'text-size':12.5,'text-offset':[0,0.9],'text-anchor':'top','text-optional':true},paint:{'text-color':'#ffffff','text-halo-color':'#1b1b1b','text-halo-width':1.8}});
  map.addLayer({id:'repter',type:'symbol',source:'repter',layout:{visibility:'none','icon-image':'repulo','icon-size':['interpolate',['linear'],['zoom'],8,0.75,13,1.1],'icon-allow-overlap':true,'text-field':['step',['zoom'],['case',['==',['get','icao'],'LRHR'],['get','nev'],''],9.5,['get','nev']],'text-font':['Noto Sans Medium'],'text-size':13,'text-offset':[0,1.4],'text-anchor':'top','text-optional':true},paint:{'text-color':'#d9e8ff','text-halo-color':'#0b2550','text-halo-width':1.8}});
  map.addLayer({id:'ut-szam',type:'symbol',source:'ut-cimkek',filter:['any',['==',['get','k'],'DN'],['>=',['zoom'],8.6]],layout:{visibility:'none','text-field':['get','r'],'text-font':['Noto Sans Medium'],'text-size':['interpolate',['linear'],['zoom'],8,['match',['get','k'],'DN',13,11.5],13,['match',['get','k'],'DN',16,14]],'text-letter-spacing':0.04,'text-padding':4,'symbol-sort-key':['match',['get','k'],'DN',0,1]},paint:{'text-color':['match',['get','k'],'DN','#ffffff','#2b2100'],'text-halo-color':['match',['get','k'],'DN','#b3261e','#ffd36b'],'text-halo-width':2.6}});
}
var UT_RETEGEK=['ut-vonal-kont','ut-vonal','ut-szak-kont','ut-szak','ut-szak-terv','ut-pont'], VAS_RETEGEK=['vas-meg','vas-munka-alap','vas-munka-jov','vas-alap','vas-csik','vas-allomas','vas-allomas-nev'];
function kozlLathato(){
  var be=allapot.tema==='ut' && UT, ku=be&&$('#kKozut').checked, kv=be&&$('#kVasut').checked, kr=be&&$('#kRepter').checked;
  if (!map.getLayer('ut-vonal')) return;
  UT_RETEGEK.forEach(function(id){ map.setLayoutProperty(id,'visibility',ku?'visible':'none'); });
  map.setLayoutProperty('ut-szam','visibility',ku&&$('#kUtszam').checked?'visible':'none');
  VAS_RETEGEK.forEach(function(id){ map.setLayoutProperty(id,'visibility',kv?'visible':'none'); });
  map.setLayoutProperty('repter','visibility',kr?'visible':'none');
}
function vasAllapot(m,ev){ // 'akt' = folyik (az adott évben / ma), 'jov' = tervezett, 'mult' = lezajlott
  var ma=UT.keszult, a=ev?ev+'-01-01':ma, b=ev?ev+'-12-31':ma, akt=false, jov=false;
  m.idok.forEach(function(t){ if (t.k<=b && t.v>=a) akt=true; else if (t.k>b) jov=true; });
  return akt?'akt':jov?'jov':'mult';
}
function utFrissit(){
  var be=allapot.tema==='ut' && UT;
  kozlLathato();
  if (!be) { utPopup.remove(); utMegallit(); return; }
  var ev=utAll.ev, f=[], db={t:0,m:0,k:0,n:0}, aktiv=0;
  UT.szakaszok.features.forEach(function(g){
    var a=utAllapot(UT.p[g.properties.p],ev); if (!a) return;
    f.push({type:'Feature',geometry:g.geometry,properties:{p:g.properties.p,f:a.f,a:a.idei}});
  });
  UT.projektek.forEach(function(p){ var a=utAllapot(p,ev); if (a) { db[a.f]++; if (a.idei) aktiv++; } });
  map.getSource('ut-szak').setData({type:'FeatureCollection',features:f});
  var vf=[], vdb={akt:0,jov:0};
  UT.vasgeo.features.forEach(function(g){ var st=vasAllapot(UT.v[g.properties.v],ev); if (st==='akt'||(st==='jov'&&!ev)) vf.push({type:'Feature',geometry:g.geometry,properties:{v:g.properties.v,s:st}}); });
  UT.vasmunka.forEach(function(m){ var st=vasAllapot(m,ev); if (vdb[st]!==undefined) vdb[st]++; });
  map.getSource('vas-munka').setData({type:'FeatureCollection',features:vf});
  document.querySelectorAll('[data-utev]').forEach(function(b){ b.setAttribute('aria-pressed',+b.dataset.utev===ev); });
  $('#utSzoveg').textContent = ev
    ? ev+'. év végén: '+db.k+' kész, '+db.m+' folyamatban, '+db.t+' tervezés alatt'+(db.n?', '+db.n+' régóta hír nélkül':'')+'. Élénk színnel az a '+aktiv+' munka, amelyről '+ev+'-ben hír vagy hirdetmény jelent meg; halványan a korábbiak.'
    : 'Utak ma: '+db.k+' kész, '+db.m+' folyamatban, '+db.t+' tervezés alatt, '+db.n+' régóta hír nélkül ('+UT.projektek.length+' munka 2020 és 2026 között). Válassz egy évet, vagy játszd le.';
  if ($('#kVasut').checked) $('#utSzoveg').textContent += ev ? ' Vasút: '+vdb.akt+' szakaszon volt pályamunka '+ev+'-ben.' : ' Vasút: '+vdb.akt+' szakaszon folyik most pályamunka'+(vdb.jov?', '+vdb.jov+' szakaszon tervezett (szaggatott)':'')+'.';
  utLista();
}
function utLista(){
  var ev=utAll.ev, sor=UT.projektek.map(function(p){ return {p:p,a:utAllapot(p,ev)}; }).filter(function(x){ return x.a; });
  sor.sort(function(x,y){ return (y.a.idei-x.a.idei) || (y.a.d<x.a.d?-1:y.a.d>x.a.d?1:0); });
  var o='';
  if ($('#kKozut').checked) o += '<h3>Útjavítások</h3>' + (sor.length ? sor.map(function(x){
    return '<button data-utp="'+x.p.id+'"'+(x.a.idei?'':' class="halvany"')+'><i style="background:'+UT_SZIN[x.a.f]+'"></i><span>'+esc(x.p.cim)+'<small>'+UT_FN[x.a.f]+' · '+utDatum(x.a.d)+'</small></span></button>';
  }).join('') : '<p class="hint">Ebben az évben még nincs adat.</p>');
  if ($('#kVasut').checked) {
    var vs=UT.vasmunka.map(function(m){ return {m:m,s:vasAllapot(m,ev)}; }).filter(function(x){ return x.s==='akt'||(x.s==='jov'&&!ev); });
    o += '<h3>Vasúti pályamunkák</h3>' + (vs.length ? vs.map(function(x){
      var t=x.m.idok, k=t[0].k, v=t[t.length-1].v;
      return '<button data-vasm="'+x.m.id+'"><i style="background:#c04cfd'+(x.s==='jov'?';opacity:.5':'')+'"></i><span>'+esc(x.m.cim)+'<small>'+(x.s==='jov'?'tervezett · ':'')+utDatum(k)+' – '+utDatum(v)+'</small></span></button>';
    }).join('') : '<p class="hint">'+(ev?'Ebben az évben nincs adat (a CFR-táblák 2022-től szólnak).':'Most nincs.')+'</p>');
  }
  $('#utLista').innerHTML=o;
  document.querySelectorAll('[data-utp]').forEach(function(b){ b.addEventListener('click',function(){ utMutat(b.dataset.utp); }); });
  document.querySelectorAll('[data-vasm]').forEach(function(b){ b.addEventListener('click',function(){ vasMutat(b.dataset.vasm); }); });
}
// A községlaphoz: csak a község területét érintő útjavítások, vasúti munkák, állomások, repülőterek
function geoKozsegben(g,kg){
  var gy=kg.type==='Polygon'?[kg.coordinates]:kg.type==='MultiPolygon'?kg.coordinates:[], el=[];
  gy.forEach(function(P){ P.forEach(function(r){ for(var i=1;i<r.length;i++) el.push([r[i-1],r[i]]); }); });
  function ccw(a,b,c){ return (c[1]-a[1])*(b[0]-a[0]) > (b[1]-a[1])*(c[0]-a[0]); }
  function metsz(a,b,c,d){ return ccw(a,c,d)!==ccw(b,c,d) && ccw(a,b,c)!==ccw(a,b,d); }
  var vonalak=g.type==='Point'?[[g.coordinates]]:g.type==='LineString'?[g.coordinates]:g.type==='MultiLineString'?g.coordinates:[];
  return vonalak.some(function(v){
    if (v.some(function(c){ return pontBenne(c,kg); })) return true;
    for (var i=1;i<v.length;i++) for (var j=0;j<el.length;j++) if (metsz(v[i-1],v[i],el[j][0],el[j][1])) return true;
    return false;
  });
}
function utKozsegLap(nev){
  var kg=kozsegNev[nev]&&kozsegNev[nev].geometry; if(!kg||!UT) return '';
  var ev=utAll.ev, o='<h4>A község területén</h4>', ures=[];
  if ($('#kKozut').checked){
    var pk={}; UT.szakaszok.features.forEach(function(g){ if(!pk[g.properties.p] && geoKozsegben(g.geometry,kg)) pk[g.properties.p]=1; });
    var sor=UT.projektek.filter(function(p){ return pk[p.id]; }).map(function(p){ return {p:p,a:utAllapot(p,ev)}; }).filter(function(x){ return x.a; });
    if (sor.length) o+='<div style="font-weight:700;margin-top:1mm">Útjavítások</div><div class="lst">'+sor.map(function(x){ return '<span><i style="background:'+UT_SZIN[x.a.f]+'"></i>'+esc(x.p.cim)+' <small>('+UT_FN[x.a.f]+', '+utDatum(x.a.d)+')</small></span>'; }).join('')+'</div>';
    else ures.push('2020 és 2026 között nem volt nagyobb útjavítás');
  }
  if ($('#kVasut').checked){
    var vk={}; UT.vasgeo.features.forEach(function(g){ if(!vk[g.properties.v] && geoKozsegben(g.geometry,kg)) vk[g.properties.v]=1; });
    var vs=UT.vasmunka.filter(function(m){ return vk[m.id]; });
    if (vs.length) o+='<div style="font-weight:700;margin-top:1mm">Vasúti pályamunkák</div><div class="lst">'+vs.map(function(m){
      var st=vasAllapot(m,ev), ho=function(d){ return d.slice(0,4)+'. '+d.slice(5,7)+'.'; }, k=ho(m.idok[0].k), v=ho(m.idok[m.idok.length-1].v);
      var all=st==='akt'?(ev?'munka '+ev+'-ben':'munka folyik'):st==='jov'?'tervezett':'lezajlott';
      return '<span><i style="background:#c04cfd'+(st==='akt'?'':';opacity:.45')+'"></i>'+esc(m.cim)+' <small>('+all+', '+k+'–'+v+')</small></span>'; }).join('')+'</div>';
    else ures.push('a CFR adatai szerint nem volt és nincs tervezve vasúti pályamunka');
    var al=UT.allomasok.features.filter(function(f){ return pontBenne(f.geometry.coordinates,kg); }).map(function(f){ return f.properties.hu||f.properties.ro; });
    o+='<p style="margin-top:0.6mm">Vasútállomás: '+(al.length?esc(al.join(', ')):'nincs')+'</p>';
  }
  if ($('#kRepter').checked){
    var rp=UT.repter.features.filter(function(f){ return pontBenne(f.geometry.coordinates,kg); }).map(function(f){ return f.properties.nev; });
    if (rp.length) o+='<p>Repülőtér: '+esc(rp.join(', '))+'</p>';
  }
  if (ures.length) o+='<p class="kicsi" style="margin-top:1mm">A község területén '+ures.join('; ')+'.</p>';
  return o;
}
function utKoord(g){ return g.type==='Point'?[g.coordinates]:g.type==='LineString'?g.coordinates:[].concat.apply([],g.coordinates); }
function utMutat(id){
  var cs=[]; UT.szakaszok.features.forEach(function(g){ if (g.properties.p===id) cs=cs.concat(utKoord(g.geometry)); });
  if (!cs.length) return;
  var bb=cs.reduce(function(b,c){ return [Math.min(b[0],c[0]),Math.min(b[1],c[1]),Math.max(b[2],c[0]),Math.max(b[3],c[1])]; },[180,90,-180,-90]);
  var kozep=cs[Math.floor(cs.length/2)];
  mobilCsuk();
  map.fitBounds([[bb[0],bb[1]],[bb[2],bb[3]]],{padding:panelPadding(),maxZoom:12.5,duration:1200});
  map.once('moveend',function(){ utProjektPopup(id,kozep); });
}
function vasMutat(id){
  var cs=[]; UT.vasgeo.features.forEach(function(g){ if (g.properties.v===id) cs=cs.concat(utKoord(g.geometry)); });
  if (!cs.length) return;
  var bb=cs.reduce(function(b,c){ return [Math.min(b[0],c[0]),Math.min(b[1],c[1]),Math.max(b[2],c[0]),Math.max(b[3],c[1])]; },[180,90,-180,-90]);
  var kozep=cs[Math.floor(cs.length/2)];
  mobilCsuk();
  map.fitBounds([[bb[0],bb[1]],[bb[2],bb[3]]],{padding:panelPadding(),maxZoom:12.5,duration:1200});
  map.once('moveend',function(){ vasPopup(id,kozep); });
}
function vasPopup(id,ll){
  var m=UT.v[id], ev=utAll.ev, ma=UT.keszult;
  var o='<div class="utp"><b class="c">🚆 '+esc(m.cim)+'</b><div class="meta">Vasúti pályamunka · '+esc(m.vonal)+' · '+szam(m.hossz_km)+' km a megyében<br>CFR-szakasz: '+esc(m.ro)+'</div><ol>';
  o+=m.idok.map(function(t){
    var akt = ev ? (t.k<=ev+'-12-31' && t.v>=ev+'-01-01') : (t.k<=ma && t.v>=ma), jov=!ev && t.k>ma;
    return '<li style="--c:'+(akt?'#c04cfd':jov?'#d9a8f5':'#b9aea1')+'"'+(akt?' class="akt"':'')+'>'+(t.zar?'⛔ ':'🚧 ')+esc(t.sz||'Forgalomkorlátozás pályamunka miatt.')+'<span>'+utDatum(t.k)+' – '+utDatum(t.v)+(jov?' · tervezett':'')+'</span></li>';
  }).join('')+'</ol><div class="meta">Forrás: '+esc(UT.forras_vasut)+'</div></div>';
  popup.remove(); utPopup.setLngLat(ll).setHTML(o).addTo(map);
}
function utProjektHtml(p){
  var a=utAllapot(p,utAll.ev)||utAllapot(p,0), o='<b class="c">'+esc(p.cim)+'</b>';
  o+='<div class="meta">'+p.utak.join(', ')+(p.hossz_km?' · '+szam(p.hossz_km)+' km a térképen':'')+(p.km?'<br>'+esc(p.km):'')+(p.pontos?'':'<br>⚠ A hely a térképen közelítő.')+'</div>';
  if (p.leiras) o+='<div>'+esc(p.leiras)+'</div>';
  if (p.ertek) o+='<div class="meta" style="margin-top:4px">'+(p.ertek.b?'Becsült érték':'Szerződéses érték')+' (TED, ÁFA nélkül): <b style="font-size:14px">'+(p.ertek.v/1e6).toLocaleString('hu-HU',{maximumFractionDigits:1})+' millió lej</b></div>';
  o+='<ol>'+p.e.map(function(e){
    var halv=utAll.ev && e.d.slice(0,4)>String(utAll.ev);
    return '<li style="--c:'+(UT_SZIN[e.f==='l'?'m':e.f])+(halv?';opacity:.45':'')+'"'+(utAll.ev&&e.d.slice(0,4)==String(utAll.ev)?' class="akt"':'')+'>'+UT_IKON[e.f]+' '+esc(e.sz)+'<span>'+utDatum(e.d)+' · <a href="'+esc(e.u)+'" target="_blank" rel="noopener">'+esc(e.fn)+'</a></span></li>';
  }).join('')+'</ol>';
  return o;
}
function utProjektPopup(id,ll){
  popup.remove();
  utPopup.setLngLat(ll).setHTML('<div class="utp">'+utProjektHtml(UT.p[id])+'</div>').addTo(map);
}
function utPontKattint(box){ // repülőtér és állomás: ezek elsőbbséget kapnak a településnevek előtt
  if (allapot.tema!=='ut' || !UT || !map.getLayer('repter')) return false;
  var r=map.queryRenderedFeatures(box,{layers:['repter']});
  if (r.length) { var q=r[0].properties;
    utPopup.setLngLat(r[0].geometry.coordinates).setHTML('<div class="utp"><b class="c">✈ '+esc(q.nev)+'</b><div class="meta">'+esc(q.telepules)+(q.megye!=='Hargita'?' · megyén kívül':'')+(q.icao&&q.icao!=='null'?' · ICAO: '+esc(q.icao):'')+(q.magassag_m&&q.magassag_m!=='null'?' · '+szam(+q.magassag_m)+' m magasan':'')+'</div><div>'+esc(q.megjegyzes)+'</div><div class="meta" style="margin-top:4px">Eredeti név: '+esc(q.nev_eredeti)+' · Forrás: OurAirports</div></div>').addTo(map); return true; }
  var a=map.queryRenderedFeatures(box,{layers:['vas-allomas']});
  if (a.length) { var q2=a[0].properties;
    utPopup.setLngLat(a[0].geometry.coordinates).setHTML('<div class="utp"><b class="c">🚉 '+esc(q2.hu||q2.ro)+'</b><div class="meta">'+(q2.hu?esc(q2.ro)+' · ':'')+(q2.t==1?'állomás':'megállóhely')+'</div>'+(q2.kor?'<div>Tartós korlát (CFR): '+esc(q2.kor)+'.</div>':'')+'</div>').addTo(map); return true; }
  return false;
}
function utKattint(e){
  var pad=10, box=[[e.point.x-pad,e.point.y-pad],[e.point.x+pad,e.point.y+pad]];
  if (utPontKattint(box)) return true;
  var vm=map.queryRenderedFeatures(box,{layers:['vas-munka-alap','vas-munka-jov']});
  if (vm.length) { vasPopup(vm[0].properties.v,e.lngLat); return true; }
  var f=map.queryRenderedFeatures(box,{layers:['ut-pont','ut-szak','ut-szak-terv']});
  if (f.length) { utProjektPopup(f[0].properties.p,e.lngLat); return true; }
  var u=map.queryRenderedFeatures(box,{layers:['ut-vonal','ut-szam']});
  if (!u.length) {
    var vv=map.queryRenderedFeatures(box,{layers:['vas-alap','vas-meg']});
    if (!vv.length) return false;
    utPopup.setLngLat(e.lngLat).setHTML('<div class="utp"><b class="c">🚆 '+(vv[0].properties.k==='uz'?'Vasútvonal':'Megszűnt vagy használaton kívüli vasút')+'</b><div class="meta">'+(vv[0].properties.k==='uz'?'Kattints egy lila szakaszra a pályamunkákért, vagy egy állomásra.':'A sínek egy része már fel van szedve.')+'</div></div>').addTo(map);
    return true;
  }
  var r=u[0].properties.r, h=UT.utak.features.filter(function(x){ return x.properties.r===r; })[0].properties.h, pr=UT.projektek.filter(function(p){ return p.utak.indexOf(r)>=0; });
  var o='<div class="utp"><b class="c">'+r+'</b><div class="meta">'+(r.slice(0,2)==='DN'?'országos út (drum național)':'megyei út (drum județean)')+' · '+szam(h)+' km Hargita megyében</div>';
  o+= pr.length ? '<div>Ismert munkák ezen az úton:</div><div style="display:flex;flex-direction:column;gap:4px;margin-top:4px">'+pr.map(function(p){ return '<button class="pGomb" style="text-align:left" data-utp2="'+p.id+'">'+esc(p.cim)+'</button>'; }).join('')+'</div>'
     : '<div>Az összegyűjtött adatokban (2020–2026) nincs nagyobb felújítás ezen az úton. A kisebb javítások (kátyúzás, karbantartás) nem szerepelnek.</div>';
  utPopup.setLngLat(e.lngLat).setHTML(o+'</div>').addTo(map);
  utPopup.getElement().querySelectorAll('[data-utp2]').forEach(function(b){ b.addEventListener('click',function(){ utProjektPopup(b.dataset.utp2,e.lngLat); }); });
  return true;
}
function utMegallit(){ if (utAll.jatszik) { clearInterval(utAll.jatszik); utAll.jatszik=null; } $('#utLejatszas').setAttribute('aria-pressed','false'); $('#utLejatszas').textContent='▶ Lejátszás évről évre'; }
function utEv(ev){ utAll.ev=ev; utPopup.remove(); utFrissit(); }
[0,2020,2021,2022,2023,2024,2025,2026].forEach(function(ev){
  var b=document.createElement('button'); b.type='button'; b.dataset.utev=ev; b.textContent=ev||'Ma'; b.setAttribute('aria-pressed',ev===0);
  b.addEventListener('click',function(){ utMegallit(); utEv(ev); });
  $('#utEvek').appendChild(b);
});
$('#utLejatszas').addEventListener('click',function(){
  if (utAll.jatszik) { utMegallit(); return; }
  this.setAttribute('aria-pressed','true'); this.textContent='⏸ Megállítás';
  utEv(2020);
  utAll.jatszik=setInterval(function(){ if (utAll.ev>=2026) { utMegallit(); utEv(0); return; } utEv(utAll.ev+1); },1800);
});
['#kUtszam','#kKozut','#kVasut','#kRepter'].forEach(function(id){ $(id).addEventListener('change',function(){ utPopup.remove(); if (allapot.tema==='ut' && UT) utFrissit(); }); });

/* ---------- Népesség téma (2011-es és 2021-es népszámlálás) ---------- */
var NEP=null, nepAll={m:'valt',al:{agazat:'mezo',term:'ter',kor:'elt'},ev:{etn:2021,vallas:2021},jatszik:null};
var NEP_AL={agazat:[['mezo','Mezőgazdaság'],['ipar','Ipar, építőipar'],['szolg','Szolgáltatás'],['fogl','Hányan dolgoznak?']],
  term:[['ter','Születések − halálozások'],['szr','Születések'],['hr','Halálozások']],
  kor:[['elt','Eltartottak'],['idx','Idősek és gyerekek'],['nyfo','Nyugdíjas / dolgozó']],
  csucs:[['ev','Mikor éltek itt a legtöbben?'],['m1910','1910 → 2021'],['most','Ma a csúcshoz képest'],['ido','Évről évre']]};
nepAll.al.csucs='ev'; nepAll.ev.csucs=1850;
// Népességcsúcs: a község lakossága népszámlálásonként (Varga 1850–2002 + INS 2011, 2021); a csúcsév korszakokba sorolva
var CS_EVEK=[1850,1880,1890,1900,1910,1920,1930,1941,1956,1966,1977,1992,2002,2011,2021];
var CS_KOR=[[1910,'1850–1910','a század elején vagy előbb','#3f2a6b'],[1941,'1920–1941','a két világháború között','#3b6fb6'],[1966,'1956–1966','az 1950–60-as években','#2a9d8f'],
  [1977,'1977','1977-ben (szocialista iparosítás)','#8cc63f'],[1992,'1992','1992-ben (a városok csúcsa)','#f2b134'],[2021,'2002–2021','most nő (2002 után)','#e4572e']];
var NEP_CS=null;
function nepCsKor(ev){ for (var i=0;i<CS_KOR.length;i++) if (ev<=CS_KOR[i][0]) return i; return CS_KOR.length-1; }
function nepCsSor(nev){
  var M=window.HARGITA_NEPMULT&&HARGITA_NEPMULT.kozseg[nev], K=NEP&&NEP.kozseg[nev]; if (!M||!K) return null;
  var s=M.n.filter(function(r){ return r[0]<2011; }).map(function(r){ return [r[0],r[1]]; }); s.push([2011,K.n11],[2021,K.n21]); return s;
}
function nepCsSzamol(){
  if (NEP_CS) return NEP_CS;
  var R={k:{},kor:CS_KOR.map(function(){ return []; }),kisebb:0,van1910:0};
  Object.keys(HARGITA_NEPMULT.kozseg).forEach(function(nev){ var s=nepCsSor(nev); if (!s) return;
    var cs=s[0]; s.forEach(function(r){ if (r[1]>cs[1]) cs=r; });
    var e10=s.filter(function(r){ return r[0]===1910; })[0], ma=s[s.length-1][1], ki=nepCsKor(cs[0]);
    R.k[nev]={s:s,cs:cs,kor:ki,m1910:e10?Math.round((ma/e10[1]-1)*1000)/10:null,most:Math.round(ma/cs[1]*1000)/10,hiany:HARGITA_NEPMULT.kozseg[nev].hiany||[]};
    R.kor[ki].push(nev); if (e10){ R.van1910++; if (ma<e10[1]) R.kisebb++; } });
  return NEP_CS=R;
}
function nepCsAllapot(){
  var R=nepCsSzamol(), ev=nepAll.ev.csucs;
  kozsegek.forEach(function(f){ var c=R.k[f.properties.nev_hu], st={cs_kor:-1,cs_1910:-999,cs_most:-1,cs_t:-1};
    if (c){ st.cs_kor=c.kor; if (c.m1910!=null) st.cs_1910=c.m1910; st.cs_most=c.most;
      var r=c.s.filter(function(x){ return x[0]===ev; })[0]; if (r) st.cs_t=Math.round(r[1]/c.cs[1]*1000)/10; }
    map.setFeatureState({source:'kozsegek',id:f.properties.id},st); });
}
function nepEvek(m){ return NEP_IDO[m]?NEP_IDO[m].evek:(m==='csucs'&&nepAll.al.csucs==='ido'?CS_EVEK:null); }
// Idősorok (nepmult.js): nemzetiség és felekezet 1850–2021; az utolsó elem a „nem nyilatkozott”, ezt az arányokból kihagyjuk
var NEP_ETN_SZIN=['#2f6db5','#e08a1e','#7d5ba6','#2e9e8f','#8a8f96','#d0d4d9'];
var NEP_FEL_SZIN=['#e0a526','#3a6fb0','#8e5bb5','#c0392b','#2e9e8f','#7f8c8d','#bdc3c7','#e4e6e9'];
var NEP_IDO={etn:{k:'etn',szin:NEP_ETN_SZIN,evek:[1850,1880,1890,1900,1910,1920,1930,1941,1956,1966,1977,1992,2002,2011,2021]},
  vallas:{k:'fel',szin:NEP_FEL_SZIN,evek:[1850,1857,1869,1880,1890,1900,1910,1930,1941,1992,2002,2011,2021]}};
var NEP_VALLAS={'római katolikus':'#e0a526','református':'#3a6fb0','unitárius':'#8e5bb5','ortodox':'#c0392b','görögkatolikus':'#2e9e8f','neoprotestáns, más':'#7f8c8d','nincs vallása':'#bdc3c7'};
var NEP_SKALA={
  rejt:{st:[-5,'#d1e5f0',0,'#fff5eb',6,'#fdd0a2',12,'#fd8d3c',18,'#d94801',26,'#7f2704'],e:'%',c:'Láthatatlan elvándorlás',
        sz:function(m){ return 'Akiknek itt van az állandó lakcímük, de a népszámláláskor nem itt éltek (külföldön vagy más megyében dolgoznak, tanulnak): a lakcímes népesség hány százaléka. Megyei szinten '+szam(m.dom22-m.n21)+' fő, a lakcímesek '+szam(Math.round((m.dom22-m.n21)/m.dom22*1000)/10)+'%-a.'; }},
  ures:{st:[15,'#f2f0f7',25,'#cbc9e2',35,'#9e9ac8',45,'#756bb1',56,'#54278f'],e:'%',c:'Üres lakások',
        sz:function(){ return 'A lakások hány százalékában nem lakott senki 2021-ben (nyaraló, örökölt ház, külföldön élők lakása). A megyében a 150 589 lakásból 42 476 üres (28%).'; }},
  mezo:{st:[0,'#f7fcf5',8,'#c7e9c0',16,'#74c476',24,'#31a354',30,'#006d2c'],e:'%',c:'Mezőgazdaság, erdészet',sz:function(){ return 'A foglalkoztatottak hány százaléka dolgozik a mezőgazdaságban, erdészetben. Megyei átlag: 11%.'; }},
  ipar:{st:[24,'#f7fbff',32,'#c6dbef',40,'#6baed6',48,'#2171b5',55,'#08306b'],e:'%',c:'Ipar és építőipar',sz:function(){ return 'A foglalkoztatottak hány százaléka dolgozik az iparban (feldolgozóipar, bányászat, energia, víz) és az építőiparban. Megyei átlag: 39%.'; }},
  szolg:{st:[29,'#fff7f3',40,'#fcc5c0',50,'#f768a1',60,'#ae017e',71,'#49006a'],e:'%',c:'Szolgáltatások',sz:function(){ return 'Kereskedelem, közlekedés, vendéglátás, közigazgatás, oktatás, egészségügy és más szolgáltatások: a foglalkoztatottak hány százaléka. Megyei átlag: 50%.'; }},
  fogl:{st:[22,'#fff7ec',30,'#fdd49e',38,'#fc8d59',45,'#d7301f',51,'#7f0000'],e:'%',c:'Foglalkoztatottak',sz:function(){ return 'A teljes lakosság (gyerekeket, nyugdíjasokat is beleértve) hány százaléka dolgozik. Ahol kevés, ott sok az idős és a munkanélküli. Megyei átlag: 40%.'; }},
  mashol:{st:[2,'#fff7fb',6,'#d0d1e6',12,'#74a9cf',18,'#0570b0',26,'#023858'],e:'%',c:'Máshol születtek',sz:function(){ return 'A lakosok hány százaléka született más megyében vagy külföldön. Megyei átlag: 11%.'; }},
  lakter:{st:[17,'#ffffe5',22,'#fee391',27,'#fe9929',32,'#cc4c02',40,'#662506'],e:' m²',c:'Lakószoba-terület egy lakosra',sz:function(){ return 'A lakószobák összterülete osztva a lakosok számával (konyha, fürdő nélkül). Ahol sokan elköltöztek, ott a megmaradtakra több hely jut. Megyei átlag: 27 m².'; }},
  ter:{st:[-10,'#b2182b',-6,'#ef8a62',-3,'#fddbc7',0,'#f7f7f7',2,'#92c5de',4.5,'#2166ac'],e:'‰',c:'Természetes szaporodás (2016–2025)',
        sz:function(m){ var S=m.szh, sz=0, h=0, d=0; for (var i=S.sz.length-10;i<S.sz.length;i++){ sz+=S.sz[i]; h+=S.h[i]; d+=S.d[i]; }
          return 'Évente hány gyerek születik és hány ember hal meg ezer lakosra, 2016 és 2025 átlagában (lakcím szerint). A megyében 10 év alatt '+szam(sz)+' gyerek született és '+szam(h)+' ember halt meg: a különbség '+szam(h-sz)+' fő ('+szamT(Math.round((sz-h)/d*10000)/10)+'‰ évente). Csak kevés községben születik több gyerek, mint ahányan meghalnak. A kártyán évenként.'; }},
  szr:{st:[5,'#fff7f3',8,'#fcc5c0',10,'#f768a1',12.5,'#ae017e',15,'#49006a'],e:'‰',c:'Születések ezer lakosra (2016–2025)',
        sz:function(m){ var S=m.szh, n=S.sz.length; return 'Évente hány gyerek születik ezer lakosra, 2016 és 2025 átlagában. A megyében '+szam(S.sz[n-10])+' születés volt 2016-ban, '+szam(S.sz[n-1])+' 2025-ben ('+szamT(Math.round((S.sz[n-1]/S.sz[n-10]-1)*1000)/10)+'%). Ahol fiatalabb a lakosság, ott több a születés.'; }},
  hr:{st:[9,'#ffffe5',11,'#fee391',13,'#fe9929',15,'#cc4c02',17.5,'#662506'],e:'‰',c:'Halálozások ezer lakosra (2016–2025)',
        sz:function(){ return 'Évente hányan halnak meg ezer lakosra, 2016 és 2025 átlagában. Ahol sok az idős ember, ott magas. A 2021-es kiugrás a koronavírus-járvány miatt van (a kártya grafikonján látszik).'; }},
  elt:{st:[46,'#f7fcfd',52,'#ccece6',58,'#66c2a4',64,'#238b45',71,'#00441b'],e:'%',c:'Eltartottsági ráta (2021)',
        sz:function(m){ var c=m.kor21; return 'Száz munkaképes korú (15–64 éves) lakosra hány gyerek (0–14) és idős (65+) jut. A megyében '+szamT(Math.round((nepOssz(c,0,3)+nepOssz(c,13,18))/nepOssz(c,3,13)*1000)/10)+'. Ugyanaz a szám kétféle helyen is magas lehet: ahol sok a gyerek (Etéd, Galambfalva), és ahol sok az idős. A „Idősek és gyerekek” gomb mutatja, melyik.'; }},
  idx:{st:[60,'#2166ac',85,'#92c5de',100,'#f7f7f7',130,'#f4a582',165,'#d6604d',205,'#67001f'],e:'',c:'Öregedési index (2021): 65+ évesek 100 gyerekre',
        sz:function(m){ var c=m.kor21, a=nepOssz(c,13,18), b=nepOssz(c,0,3), c1=m.kor11, a1=nepOssz(c1,13,18), b1=nepOssz(c1,0,3);
          return 'Száz 0–14 évesre hány 65 éves vagy idősebb lakos jut. 100 felett több az idős, mint a gyerek (piros). A megyében 2011-ben '+Math.round(a1/b1*100)+', 2021-ben '+Math.round(a/b*100)+': tíz év alatt fordult meg az arány. A kártyán a korfa (korcsoportok) 2011-ben és 2021-ben.'; }},
  nyfo:{st:[0.35,'#fff7ec',0.5,'#fdd49e',0.6,'#fc8d59',0.75,'#d7301f',0.96,'#7f0000'],e:'',c:'Nyugdíjas egy foglalkoztatottra (2021)',
        sz:function(){ return 'Hány nyugdíjas jut egy dolgozó lakosra. 1 körül annyi a nyugdíjas, ahány a dolgozó (Székelyandrásfalva 0,96). A megyében kb. 0,58.'; }},
  cs1910:{st:[-60,'#b2182b',-40,'#ef8a62',-20,'#fddbc7',0,'#f7f7f7',20,'#d1e5f0',60,'#67a9cf',100,'#2166ac'],e:'%',c:'Népességváltozás 1910 → 2021'},
  csmost:{st:[35,'#67000d',50,'#cb181d',65,'#fb6a4a',80,'#fcbba1',95,'#fff5f0',100,'#6baed6'],e:'%',c:'Lakosság a község csúcsévének %-ában'},
  valt:{st:[-30,'#b2182b',-15,'#ef8a62',-5,'#fddbc7',0,'#f7f7f7',5,'#d1e5f0',15,'#67a9cf',30,'#2166ac'],e:'%',c:'Népességváltozás 2011 → 2021'}
};
function nepBetolt(kesz){ scriptBetolt('adat/nepesseg.js','HARGITA_NEP',function(){ NEP=window.HARGITA_NEP; kesz(); }); }
function nepMutato(){ return NEP_AL[nepAll.m]?nepAll.al[nepAll.m]:nepAll.m; }
function nepOssz(a,i,j){ var x=0; for (var k=i;k<j;k++) x+=a[k]; return x; }
// Egy idősor egy évének sora (vagy null) és a legnagyobb csoport
function nepIdoSor(nev,mod,ev){
  var M=window.HARGITA_NEPMULT&&HARGITA_NEPMULT.kozseg[nev]; if (!M) return null;
  var r=(M[NEP_IDO[mod].k]||[]).filter(function(x){ return x[0]===ev; })[0]; return r||null;
}
function nepIdoAllapot(mod){
  var ev=nepAll.ev[mod];
  kozsegek.forEach(function(f){ var r=nepIdoSor(f.properties.nev_hu,mod,ev), st={nep_ifo:-1,nep_isz:0};
    if (r){ var v=r.slice(1,r.length-1), o=nepOssz(v,0,v.length), fo=0; v.forEach(function(x,i){ if (x>v[fo]) fo=i; });
      if (o){ st.nep_ifo=fo; st.nep_isz=Math.round(v[fo]/o*1000)/10; } }
    map.setFeatureState({source:'kozsegek',id:f.properties.id},st); });
}
function nepMegyeIdo(mod,ev){   // megyei összeg az adott évben (csak a 67 község közül azokból, ahol van adat)
  var o=null, db=0; Object.keys(HARGITA_NEPMULT.kozseg).forEach(function(k){ var r=nepIdoSor(k,mod,ev); if (!r) return; db++;
    o=o?o.map(function(x,i){ return x+r[i+1]; }):r.slice(1); }); return {v:o,db:db};
}
function nepJatszik(be){
  if (nepAll.jatszik){ clearInterval(nepAll.jatszik); nepAll.jatszik=null; }
  if (!be) return;
  var mod=nepAll.m;
  nepAll.jatszik=setInterval(function(){ var E=nepEvek(mod)||[], i=E.indexOf(nepAll.ev[mod]);
    if (allapot.tema!=='nep' || nepAll.m!==mod || i<0 || i>=E.length-1){ nepJatszik(false); nepFrissit(); return; }
    nepAll.ev[mod]=E[i+1]; nepFrissit(); },1300);
}
function nepReteg(){
  if (map.getLayer('nep-kozseg')) return;
  map.addLayer({id:'nep-kozseg',type:'fill',source:'kozsegek',layout:{visibility:'none'},paint:{'fill-color':'#fff','fill-opacity':0.8}},'maszk');
  map.addSource('nep-falvak',{type:'geojson',data:NEP.falvak,attribution:'Népesség: INS, 2011-es és 2021-es népszámlálás'});
  map.addLayer({id:'nep-falu',type:'circle',source:'nep-falvak',filter:['has','c'],layout:{visibility:'none','circle-sort-key':['-',['get','b']]},paint:{
    'circle-radius':['interpolate',['linear'],['zoom'],8,['interpolate',['linear'],['sqrt',['get','b']],5,2.5,60,9,190,20],12,['interpolate',['linear'],['sqrt',['get','b']],5,6,60,20,190,40]],
    'circle-color':['interpolate',['linear'],['get','c']].concat(NEP_SKALA.valt.st),
    'circle-stroke-color':['case',['==',['get','gy'],1],'#ffd400','#1b1b1b'],'circle-stroke-width':['case',['==',['get','gy'],1],3,1],'circle-opacity':0.92}},'falu-pont');
  kozsegek.forEach(function(f){ var k=NEP.kozseg[f.properties.nev_hu]; if (!k) return;
    var st={}; ['rejt','ures','mezo','ipar','szolg','fogl','mashol','lakter','valt','vszaz','ter','szr','hr','elt','idx','nyfo'].forEach(function(x){ if (k.m[x]!=null) st['nep_'+x]=k.m[x]; });
    st.nep_vfo=k.m.vfo; map.setFeatureState({source:'kozsegek',id:f.properties.id},st); });
}
function nepUtReteg(){
  if (map.getSource('nep-utak')) return;
  map.addSource('nep-utak',{type:'geojson',data:UT.utak}); map.addSource('nep-vasut',{type:'geojson',data:UT.vasut}); map.addSource('nep-allomas',{type:'geojson',data:UT.allomasok});
  map.addLayer({id:'nep-ut',type:'line',source:'nep-utak',layout:{visibility:'none','line-join':'round'},paint:{'line-color':['match',['get','k'],'DN','#ff6b5a','#ffe08a'],'line-width':['match',['get','k'],'DN',2.4,1.2],'line-opacity':0.9}},'nep-falu');
  map.addLayer({id:'nep-vas',type:'line',source:'nep-vasut',filter:['==',['get','k'],'uz'],layout:{visibility:'none'},paint:{'line-color':'#1b1b1b','line-width':2.4}},'nep-falu');
  map.addLayer({id:'nep-allo',type:'circle',source:'nep-allomas',layout:{visibility:'none'},paint:{'circle-radius':3.5,'circle-color':'#fff','circle-stroke-color':'#1b1b1b','circle-stroke-width':1.5}},'nep-falu');
}
function nepJelmagy(sk,cim){
  var st=sk.st, stops=[]; for (var i=0;i<st.length;i+=2) stops.push(st[i+1]+' '+Math.round((st[i]-st[0])/(st[st.length-2]-st[0])*100)+'%');
  return '<div style="font-size:13px;font-weight:600;margin:2px 0">'+cim+'</div><div class="hojm"><div class="sav" style="background:linear-gradient(90deg,'+stops.join(',')+')"></div><div class="sk"><span>'+st[0]+sk.e+'</span><span>'+st[Math.floor(st.length/4)*2]+sk.e+'</span><span>'+st[st.length-2]+sk.e+'</span></div></div>';
}
function nepSav(sorok,cim){
  var mx=Math.max.apply(null,sorok.map(function(x){ return Math.abs(x.valt); }))||1;
  return '<div style="font-size:13px;font-weight:600;margin-top:8px">'+cim+'</div><div class="nepsav">'+sorok.map(function(x){
    return '<span>'+x.c+' <small style="color:var(--mut)">('+x.db+' falu)</small></span><span class="s '+(x.valt<0?'neg':'poz')+'" style="width:'+Math.max(2,Math.abs(x.valt)/mx*100)+'%"></span><b>'+(x.valt>0?'+':x.valt<0?'−':'')+szam(Math.abs(x.valt))+'%</b>';
  }).join('')+'</div>';
}
function nepFrissit(){
  var be=allapot.tema==='nep' && NEP;
  if (!map.getLayer('nep-kozseg')) { nepInfo(); return; }
  var m=nepAll.m, mut=nepMutato(), falu=(m==='valt'||m==='kozl');
  map.setLayoutProperty('nep-kozseg','visibility',be&&!falu?'visible':'none');
  map.setLayoutProperty('nep-falu','visibility',be&&falu?'visible':'none');
  ['nep-ut','nep-vas','nep-allo'].forEach(function(id){ if (map.getLayer(id)) map.setLayoutProperty(id,'visibility',be&&m==='kozl'?'visible':'none'); });
  document.querySelectorAll('[data-nm]').forEach(function(b){ b.setAttribute('aria-pressed',b.dataset.nm===m); });
  var al=$('#nepAl'); al.innerHTML='';
  if (NEP_AL[m]) NEP_AL[m].forEach(function(x){
    var b=document.createElement('button'); b.type='button'; b.textContent=x[1]; b.setAttribute('aria-pressed',nepAll.al[m]===x[0]);
    b.addEventListener('click',function(){ nepJatszik(false); nepAll.al[m]=x[0]; nepFrissit(); }); al.appendChild(b); });
  var EV=nepEvek(m);
  if (EV) {   // évválasztó és lejátszás
    if (NEP_AL[m]) { var tor=document.createElement('span'); tor.className='nepsortor'; al.appendChild(tor); }
    EV.forEach(function(ev){ var b=document.createElement('button'); b.type='button'; b.textContent=ev; b.className='nepev'; b.setAttribute('aria-pressed',nepAll.ev[m]===ev);
      b.addEventListener('click',function(){ nepJatszik(false); nepAll.ev[m]=ev; nepFrissit(); }); al.appendChild(b); });
    var pb=document.createElement('button'); pb.type='button'; pb.className='nepjatszik'; pb.textContent=nepAll.jatszik?'⏸ Megállítás':'▶ Lejátszás '+EV[0]+'-től';
    pb.setAttribute('aria-pressed',!!nepAll.jatszik);
    pb.addEventListener('click',function(){ if (nepAll.jatszik){ nepJatszik(false); nepFrissit(); return; } nepAll.ev[m]=EV[0]; nepJatszik(true); nepFrissit(); }); al.appendChild(pb);
  }
  if (!be) { nepInfo(); return; }
  if ((NEP_IDO[m]||m==='csucs') && !window.HARGITA_NEPMULT) { scriptBetolt('adat/nepmult.js','HARGITA_NEPMULT',nepFrissit); return; }
  var M=NEP.megye, jm='', sz='', ex='';
  if (NEP_IDO[m]) {
    var I=NEP_IDO[m], cim=HARGITA_NEPMULT[I.k+'_cim'], ev=nepAll.ev[m], nk=I.k==='etn'?4:5;   // ennyi kategória kap saját színt a térképen
    nepIdoAllapot(m);
    var szinek=['match',['coalesce',['feature-state','nep_ifo'],-1]]; for (var i=0;i<nk;i++) szinek.push(i,I.szin[i]); szinek.push('#9aa0a6');
    map.setPaintProperty('nep-kozseg','fill-color',['case',['<',['coalesce',['feature-state','nep_ifo'],-1],0],'#ffffff',szinek]);
    map.setPaintProperty('nep-kozseg','fill-opacity',['case',['<',['coalesce',['feature-state','nep_ifo'],-1],0],0.35,['interpolate',['linear'],['coalesce',['feature-state','nep_isz'],50],40,0.4,95,0.92]]);
    var MI=nepMegyeIdo(m,ev), v=MI.v.slice(0,MI.v.length-1), o=nepOssz(v,0,v.length), nv=MI.v[MI.v.length-1];
    jm='<div style="font-size:13px;font-weight:600;margin:2px 0">'+(m==='etn'?'A legnagyobb nemzetiség':'A legnagyobb felekezet')+' községenként, '+ev+'</div><div class="nepkat">'+cim.slice(0,nk).map(function(c,i){ return '<span><i style="background:'+I.szin[i]+'"></i>'+c+'</span>'; }).join('')+'<span><i style="background:#fff;border:1px solid #999"></i>nincs adat</span></div>'+
      '<div style="font-size:13px;margin-top:4px">A '+(MI.db<67?MI.db+' községben, amelyről '+ev+'-ből van adat':'megyében')+', '+ev+':</div>'+
      cim.slice(0,cim.length-1).map(function(c,i){ return {c:c,v:v[i],i:i}; }).filter(function(x){ return x.v/o>=0.003; }).map(function(x){
        return '<div class="nepsor"><span>'+x.c+'</span><i style="width:'+Math.max(0.5,x.v/o*100)+'%;background:'+I.szin[x.i]+'"></i><b>'+szamT(Math.round(x.v/o*1000)/10)+'%</b></div>'; }).join('')+
      (nv?'<div class="hint" style="margin-top:2px">'+szam(nv)+' fő nem nyilatkozott ('+szamT(Math.round(nv/(o+nv)*1000)/10)+'%); az arányok a nyilatkozók közül.</div>':'');
    sz= m==='etn'
      ? 'Minél erősebb a szín, annál nagyobb a legnagyobb nemzetiség többsége. 1850–1910: anyanyelv, 1920-tól (ahol van) nemzetiség. Fehér: abból az évből nincs adat a mai község egészére (pl. 1956-ban csak községenként közöltek nemzetiséget, falvanként nem). Kattints egy községre: a kártyán a teljes idősor.'
      : 'Minél erősebb a szín, annál nagyobb a legnagyobb felekezet többsége. Csík, Gyergyó és Udvarhely környéke római katolikus, a Nagy-Küküllő mente (Székelykeresztúr, Bögöz vidéke) református, a Homoród mente unitárius, Maroshévíz, Bélbor és Balánbánya vidéke ortodox. 1941 és 1992 között nem kérdezték a vallást. 2021-ben sokan nem válaszoltak, ezért a nyilatkozók arányát mutatjuk. Kattints egy községre: a kártyán a teljes idősor.';
  } else if (m==='csucs') {
    var R=nepCsSzamol(), a=nepAll.al.csucs, nincs=function(kulcs,hatar){ return ['<',['coalesce',['feature-state',kulcs],hatar-1],hatar]; };
    nepCsAllapot();
    var rang=function(kulcs,irany,db){ return Object.keys(R.k).filter(function(k){ return R.k[k][kulcs]!=null; }).sort(function(x,y){ return irany*(R.k[x][kulcs]-R.k[y][kulcs]); }).slice(0,db); };
    var lista=function(cim,nevek,f){ return '<div style="font-size:13px;font-weight:600;margin-top:8px">'+cim+'</div><div style="font-size:13px">'+nevek.map(function(k){ return '<button class="pGomb" data-cskoz="'+esc(k)+'" style="margin:2px 4px 2px 0">'+esc(k)+' '+f(R.k[k])+'</button>'; }).join('')+'</div>'; };
    if (a==='ev') {
      var sz2=['match',['coalesce',['feature-state','cs_kor'],-1]]; CS_KOR.forEach(function(x,i){ sz2.push(i,x[3]); }); sz2.push('#ffffff');
      map.setPaintProperty('nep-kozseg','fill-color',sz2);
      map.setPaintProperty('nep-kozseg','fill-opacity',['case',nincs('cs_kor',0),0.3,0.82]);
      jm='<div style="font-size:13px;font-weight:600;margin:2px 0">Melyik népszámláláskor élt a legtöbb ember a községben?</div>'+
        CS_KOR.map(function(x,i){ return '<div class="cskor"><i style="background:'+x[3]+'"></i><span><b>'+x[1]+'</b> <small>'+x[2]+'</small></span><b>'+R.kor[i].length+'</b></div>'; }).join('');
      sz='Három nagy hullám látszik. A falvak többsége 1941-ben volt a legnépesebb: utána háború, elvándorlás és kevesebb gyerek jött. A csíki és gyergyói falvak egy része 1977-ben, amikor a közeli városok gyárai munkát adtak. A városok és az iparosodott helyek (Csíkszereda, Székelyudvarhely, Gyergyószentmiklós, Maroshévíz) 1992-ben, a rendszerváltás után pedig mind fogyni kezdtek. 2021-ben '+R.kor[5].length+' község a legnépesebb eddig (narancs): '+R.kor[5].join(', ')+'. Kattints egy községre: a kártyán a teljes görbe.';
      ex='<p class="hint" style="color:var(--ink)">A 67 községből <b>'+R.kisebb+'</b> lakossága ma kisebb, mint 1910-ben ('+R.van1910+' községről van 1910-es adat).</p>';
    } else if (a==='ido') {
      var ev=nepAll.ev.csucs, sk3=NEP_SKALA.csmost;
      map.setPaintProperty('nep-kozseg','fill-color',['interpolate',['linear'],['max',['coalesce',['feature-state','cs_t'],-1],sk3.st[0]]].concat(sk3.st));
      map.setPaintProperty('nep-kozseg','fill-opacity',['case',nincs('cs_t',0),0.25,0.82]);
      var csucsnal=Object.keys(R.k).filter(function(k){ return R.k[k].cs[0]===ev; });
      jm=nepJelmagy(sk3,'Lakosság '+ev+'-ben, a község saját csúcsának %-ában')+'<div class="nepkat"><span><i style="background:#6baed6"></i>épp a csúcsán ('+csucsnal.length+' község)</span><span><i style="background:#fff;border:1px solid #999"></i>nincs adat</span></div>';
      sz='Minden község a saját legnépesebb évéhez mérve: kék, amikor épp a csúcsán van, sötétvörös, ha annak csak a harmada-fele él ott. Indítsd el a lejátszást, és figyeld, hogyan vándorol a kék: 1941-ben a falvak, 1977-ben Csík és Gyergyó, 1992-ben a városok. Fehér: abból az évből a mai községre nincs teljes adat.';
      ex=csucsnal.length?lista('Ebben az évben volt a csúcson:',csucsnal.sort(),function(){ return ''; }):'';
    } else {
      var kulcs=a==='m1910'?'cs_1910':'cs_most', sk2=NEP_SKALA[a==='m1910'?'cs1910':'csmost'], hatar=a==='m1910'?-998:0;
      map.setPaintProperty('nep-kozseg','fill-color',['interpolate',['linear'],['max',['coalesce',['feature-state',kulcs],-999],sk2.st[0]]].concat(sk2.st));
      map.setPaintProperty('nep-kozseg','fill-opacity',['case',nincs(kulcs,hatar),0.25,0.82]);
      jm=nepJelmagy(sk2,sk2.c+' községenként');
      if (a==='m1910') {
        sz='Az 1910-es népszámlálás az első világháború előtti utolsó, ezért szokás kiindulópontnak venni. Kék: azóta nőtt, piros: ma kevesebben élnek ott. Csíkszereda és Székelyudvarhely a többszörösére nőtt, a Nagy-Küküllő és a Homoród menti falvak közül több a felére-harmadára fogyott. '+R.kisebb+' község ma kisebb, mint 1910-ben.';
        var pj=function(c){ return '<small>('+(c.m1910>0?'+':'−')+szam(Math.abs(Math.round(c.m1910)))+'%)</small>'; };
        ex=lista('Legnagyobb fogyás 1910 óta:',rang('m1910',1,6),pj)+lista('Legnagyobb növekedés 1910 óta:',rang('m1910',-1,6),pj);
      } else {
        sz='A 2021-es lakosság a község legnépesebb évének hány százaléka. Ahol 50% alatt van, ott ma a csúcs idején élők felénél is kevesebben laknak: üres házak, bezárt iskolák. A kék községek épp most a legnépesebbek.';
        ex=lista('Legtávolabb a csúcstól:',rang('most',1,6),function(c){ return '<small>('+szamT(c.most)+'%, csúcs '+c.cs[0]+')</small>'; });
      }
    }
  } else if (!falu) {
    var sk=NEP_SKALA[mut];
    map.setPaintProperty('nep-kozseg','fill-color',['interpolate',['linear'],['coalesce',['feature-state','nep_'+mut],sk.st[0]]].concat(sk.st));
    map.setPaintProperty('nep-kozseg','fill-opacity',0.8);
    jm=nepJelmagy(sk,sk.c+' községenként'); sz=sk.sz(M);
  } else {
    jm=nepJelmagy(NEP_SKALA.valt,'Lakónépesség változása 2011 és 2021 között, falvanként')+'<div class="nepkat"><span><i style="background:#fff;border:3px solid #ffd400;width:8px;height:8px"></i>nagy változás: lehet közigazgatási átsorolás is</span><span>kör mérete = lakosság 2021-ben</span></div>';
    var ff=NEP.falvak.features.filter(function(f){ return f.properties.c!=null && f.properties.a>=50; });
    var nott=ff.filter(function(f){ return f.properties.c>0; }).length;
    sz= m==='valt' ? 'A megye 2011-ben '+szam(M.n11)+', 2021-ben '+szam(M.n21)+' lakos (−'+szam(Math.abs(Math.round((M.n21-M.n11)/M.n11*1000)/10))+'%). Az 50 főnél népesebb falvak közül '+nott+' nőtt, '+(ff.length-nott)+' fogyott. A városok közelében fekvő, új lakóházas falvak nőnek, a félreesők fogynak; de a kép vegyes, nézd meg a saját környéked!'
      : 'Számít-e, milyen messze van a falu a várostól, a főúttól vagy a vasúttól? Az alábbi sávok a falvak együttes népességváltozását mutatják 2011 és 2021 között (városok, 50 fő alatti falvak és a gyanúsan nagy változások nélkül, '+NEP.osszefugges.minta+' falu).';
    if (m==='kozl') {
      var O=NEP.osszefugges;
      ex=nepSav(O.varos,'Távolság a legközelebbi várostól')+nepSav(O.dn,'Távolság a legközelebbi országos úttól (DN)')+nepSav(O.allomas,'Távolság a legközelebbi vasúti megállótól')+
        '<p class="hint" style="color:var(--ink)">Meglepő: nincs egyértelmű összefüggés. A legtöbb sávban 3–5% a fogyás, a várostól 20 km-nél messzebb fekvő falvak (kevés, 21 falu) pedig épp nem fogytak. A fogyást inkább a korszerkezet (sok idős, kevés születés) és a külföldi munka okozza. A városközeli falvak közt vannak a leggyorsabban növők és a fogyók is: az átlag elfedi a különbségeket, ezért érdemes a térképen falunként is megnézni.</p>';
      if (!map.getSource('nep-utak')) { utBetolt(function(){ nepUtReteg(); nepFrissit(); }); }
    }
  }
  $('#nepJm').innerHTML=jm; $('#nepSzoveg').textContent=sz; $('#nepExtra').innerHTML=ex;
  document.querySelectorAll('#nepExtra [data-cskoz]').forEach(function(b){ b.addEventListener('click',function(){ valaszt(b.dataset.cskoz); }); });
  nepInfo();
}
function nepSzazSor(c,v,szin,mx){ return '<div class="sor"><span>'+c+'</span><i style="width:'+Math.max(1,v/(mx||100)*100)+'%;background:'+szin+'"></i><b>'+szam(v)+'%</b></div>'; }
function nepInfo(){
  var el=$('#iNepK');
  if (allapot.tema!=='nep' || !NEP || !allapot.kozseg || !NEP.kozseg[allapot.kozseg]) { el.hidden=true; return; }
  var k=NEP.kozseg[allapot.kozseg], m=k.m, o='';
  var kerek=function(x){ return Math.round(x*10)/10; };
  o+='<h4>👥 Népesség (népszámlálás)</h4><div class="szamok"><div>2011<b>'+szam(k.n11)+'</b></div><div>2021<b>'+szam(k.n21)+'</b></div><div>változás<b style="color:'+(m.valt<0?'#b4581c':'#2166ac')+'">'+(m.valt>0?'+':'−')+szam(Math.abs(m.valt))+'%</b></div></div>';
  if (k.dom22) o+='<div style="margin-top:4px">Állandó lakcíme '+szam(k.dom22)+' főnek van itt (2022), ebből <b>'+szam(Math.max(0,k.dom22-k.n21))+' fő</b> ('+szam(m.rejt)+'%) nem itt él.</div>';
  if (k.szh && nepAll.m==='term') { var S=k.szh, n=S.sz.length;
    o+='<h4>👶 Születések és halálozások, '+S.ev0+'–'+(S.ev0+n-1)+'</h4><div>Évente átlagosan (2016–2025, ezer lakosra): <b>'+szamT(m.szr)+'‰</b> születés, <b>'+szamT(m.hr)+'‰</b> halálozás, a különbség <b style="color:'+(m.ter<0?'#b4581c':'#2166ac')+'">'+(m.ter>0?'+':'')+szamT(m.ter)+'‰</b>.</div>'+nepSzhGrafikon(S); }
  if (k.kor21 && nepAll.m==='kor') o+='<h4>👵 Korszerkezet (korfa) <span style="text-transform:none;font-weight:400">2021, vonallal 2011</span></h4><div>Eltartottsági ráta <b>'+szamT(m.elt)+'</b> · öregedési index <b>'+m.idx+'</b> · 65 éves vagy idősebb <b>'+szamT(m.id65)+'%</b>'+(m.nyfo!=null?' · nyugdíjas egy dolgozóra <b>'+szamT(m.nyfo)+'</b>':'')+'</div>'+nepKorfa(k.kor21,k.kor11);
  if (window.HARGITA_NEPMULT && HARGITA_NEPMULT.kozseg[allapot.kozseg] && (nepAll.m==='etn'||nepAll.m==='vallas')) {
    var MM=HARGITA_NEPMULT.kozseg[allapot.kozseg], mod=nepAll.m;
    o+='<h4>'+(mod==='etn'?'🗣 Nemzetiségek':'⛪ Felekezetek')+' 1850–2021</h4>'+nepIdoGrafikon(MM[NEP_IDO[mod].k],NEP_IDO[mod].szin,HARGITA_NEPMULT[NEP_IDO[mod].k+'_cim'],nepAll.ev[mod]);
  }
  if (nepAll.m==='csucs' && window.HARGITA_NEPMULT) { var CS=nepCsSzamol().k[allapot.kozseg];
    if (CS) o+='<h4>⛰ Népesség 1850–2021</h4><div>A legtöbben <b>'+CS.cs[0]+'-ben</b> éltek itt ('+szam(CS.cs[1])+' fő). 2021-ben a csúcs <b>'+szamT(CS.most)+'%-a</b>'+(CS.m1910!=null?'; 1910-hez képest <b style="color:'+(CS.m1910<0?'#b4581c':'#2166ac')+'">'+(CS.m1910>0?'+':'−')+szamT(Math.abs(CS.m1910))+'%</b>':'')+'.</div>'+nepCsGrafikon(CS); }
  if (k.lakas) o+='<h4>🏠 Lakások</h4><div>'+szam(k.lakas.ossz)+' lakás, ebből <b>'+szam(k.lakas.ossz-k.lakas.lakott)+' üres</b> ('+szam(m.ures)+'%). Lakószoba-terület egy lakosra: <b>'+szam(m.lakter)+' m²</b>.</div>';
  if (k.agazat) { var A=k.agazat, f=A.fogl;
    o+='<h4>🔧 Miből élnek? ('+szam(f)+' foglalkoztatott, a lakosság '+szam(m.fogl)+'%-a)</h4>'+
      nepSzazSor('Mezőgazdaság',kerek(A.mezo/f*100),'#31a354')+nepSzazSor('Ipar',kerek(A.ipar/f*100),'#2171b5')+nepSzazSor('Építőipar',kerek(A.epito/f*100),'#6baed6')+
      nepSzazSor('Kereskedelem, szállítás, vendéglátás',kerek(A.kereskedelem/f*100),'#f768a1')+nepSzazSor('Közigazgatás, oktatás, egészségügy',kerek(A.kozszolg/f*100),'#ae017e')+nepSzazSor('Egyéb szolgáltatás',kerek(A.egyeb_szolg/f*100),'#fcc5c0'); }
  if (k.szul) { var S=k.szul, n=k.n21;
    o+='<h4>🧳 Hol születtek a lakosok?</h4>'+nepSzazSor('Ugyanitt',kerek(S.helyben/n*100),'#9e9ac8')+nepSzazSor('Máshol a megyében',kerek(S.megye/n*100),'#74a9cf')+nepSzazSor('Más megyében',kerek(S.mas_megye/n*100),'#0570b0')+nepSzazSor('Külföldön',kerek(S.kulfold/n*100),'#023858'); }
  if (k.vallas && nepAll.m!=='vallas') { var V=k.vallas, vo=0; Object.keys(V).forEach(function(x){ vo+=V[x]; });
    var V11=k.vallas11||{};
    o+='<h4>⛪ Felekezetek 2021-ben <span style="text-transform:none;font-weight:400">(zárójelben 2011)</span></h4>'+Object.keys(V).filter(function(x){ return V[x]/vo>=0.01; }).sort(function(a,b){ return V[b]-V[a]; }).map(function(x){
      var v=kerek(V[x]/vo*100), r11=V11[x]!=null&&V11['össz']?' <small style="color:var(--mut)">('+szam(kerek(V11[x]/V11['össz']*100))+'%)</small>':'';
      return '<div class="sor"><span>'+x+r11+'</span><i style="width:'+Math.max(1,v)+'%;background:'+(NEP_VALLAS[x]||'#bbb')+'"></i><b>'+szam(v)+'%</b></div>'; }).join(''); }
  el.innerHTML=o; el.hidden=false;
}
// Születések (oszlop) és halálozások (vonal) évenként
function nepSzhGrafikon(S){
  var n=S.sz.length, W=300, H=118, bal=26, alj=16, fel=8, mx=0;
  for (var i=0;i<n;i++) mx=Math.max(mx,S.sz[i]||0,S.h[i]||0);
  var lep=mx>40?Math.ceil(mx/4/10)*10:Math.max(1,Math.ceil(mx/4)), fo=lep*Math.ceil(mx/lep), bw=(W-bal-4)/n;
  var y=function(v){ return fel+(H-fel-alj)*(1-v/fo); }, o='';
  for (var t=0;t<=fo;t+=lep) o+='<line x1="'+bal+'" x2="'+W+'" y1="'+y(t)+'" y2="'+y(t)+'" stroke="currentColor" stroke-opacity=".12"/><text x="'+(bal-3)+'" y="'+(y(t)+3)+'" text-anchor="end" font-size="8" fill="currentColor" opacity=".7">'+t+'</text>';
  for (i=0;i<n;i++){ var x=bal+i*bw; o+='<rect x="'+(x+1)+'" y="'+y(S.sz[i]||0)+'" width="'+(bw-2)+'" height="'+(y(0)-y(S.sz[i]||0))+'" fill="#4a90d9"><title>'+(S.ev0+i)+': '+S.sz[i]+' születés, '+S.h[i]+' halálozás</title></rect>';
    if ((S.ev0+i)%5===0) o+='<text x="'+(x+bw/2)+'" y="'+(H-4)+'" text-anchor="middle" font-size="8" fill="currentColor" opacity=".7">'+(S.ev0+i)+'</text>'; }
  o+='<polyline fill="none" stroke="#c0392b" stroke-width="2" points="'+S.h.map(function(v,i){ return (bal+i*bw+bw/2)+','+y(v||0); }).join(' ')+'"/>';
  return '<svg viewBox="0 0 '+W+' '+H+'" style="width:100%;height:auto;display:block;margin-top:4px" role="img" aria-label="Születések és halálozások évenként">'+o+'</svg>'+
    '<div class="nepkat"><span><i style="background:#4a90d9"></i>születések</span><span><i style="background:#c0392b;height:3px;vertical-align:3px"></i>halálozások</span></div>';
}
// Népesség népszámlálásonként: vonal a valódi évszámoknál, a csúcs és 1910 kiemelve, a hiányzó évek jelölve
function nepCsGrafikon(c){
  var s=c.s, W=300, H=130, bal=34, jobb=8, fel=14, alj=16, e0=1850, e1=2021, mx=c.cs[1], o='';
  var lep=[50,100,200,500,1000,2000,5000,10000,20000].filter(function(l){ return mx/l<=5; })[0]||10000, fo=lep*Math.ceil(mx/lep);
  var x=function(ev){ return bal+(W-bal-jobb)*(ev-e0)/(e1-e0); }, y=function(v){ return fel+(H-fel-alj)*(1-v/fo); };
  for (var t=0;t<=fo;t+=lep) o+='<line x1="'+bal+'" x2="'+(W-jobb)+'" y1="'+y(t)+'" y2="'+y(t)+'" stroke="currentColor" stroke-opacity=".12"/><text x="'+(bal-3)+'" y="'+(y(t)+3)+'" text-anchor="end" font-size="8" fill="currentColor" opacity=".7">'+(t>=1000?szam(t/1000)+'e':t)+'</text>';
  [1850,1900,1950,2000].forEach(function(ev){ o+='<text x="'+x(ev)+'" y="'+(H-4)+'" text-anchor="middle" font-size="8" fill="currentColor" opacity=".7">'+ev+'</text>'; });
  c.hiany.forEach(function(ev){ o+='<line x1="'+x(ev)+'" x2="'+x(ev)+'" y1="'+fel+'" y2="'+(H-alj)+'" stroke="currentColor" stroke-opacity=".25" stroke-dasharray="2 2"/>'; });
  o+='<polyline fill="none" stroke="#3b6fb6" stroke-width="2" points="'+s.map(function(r){ return x(r[0])+','+y(r[1]); }).join(' ')+'"/>';
  s.forEach(function(r){ var cs=r[0]===c.cs[0], ev=nepAll.al.csucs==='ido'&&r[0]===nepAll.ev.csucs;
    o+='<circle cx="'+x(r[0])+'" cy="'+y(r[1])+'" r="'+(cs||ev?4.5:2.6)+'" fill="'+(cs?CS_KOR[c.kor][3]:'#3b6fb6')+'" stroke="'+(ev?'currentColor':'#fff')+'" stroke-width="'+(ev?2:1)+'"><title>'+r[0]+': '+szam(r[1])+' fő</title></circle>'; });
  var cx=x(c.cs[0]); o+='<text x="'+Math.min(Math.max(cx,bal+20),W-jobb-20)+'" y="'+(y(c.cs[1])-6)+'" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">'+c.cs[0]+': '+szam(c.cs[1])+'</text>';
  return '<svg viewBox="0 0 '+W+' '+H+'" style="width:100%;height:auto;display:block;margin-top:4px" role="img" aria-label="Népesség népszámlálásonként">'+o+'</svg>'+
    '<div class="hint" style="margin:0">A pontok a népszámlálások événél állnak; rámutatva a pontos szám.'+(c.hiany.length?' Szaggatott vonal: abból az évből a mai községre nincs teljes adat ('+c.hiany.join(', ')+').':'')+'</div>';
}
// Korfa: korcsoportok 2021-ben (sáv), 2011-ben (vonal); 18 ötéves csoport
function nepKorfa(c21,c11){
  var cim=['0–4','5–9','10–14','15–19','20–24','25–29','30–34','35–39','40–44','45–49','50–54','55–59','60–64','65–69','70–74','75–79','80–84','85+'];
  var W=300, sm=10, H=18*sm+4, bal=40, mx=Math.max.apply(null,c21.concat(c11||[])), o='';
  for (var i=0;i<18;i++){ var y=H-4-(i+1)*sm, w=(W-bal-6)*c21[i]/mx, sz=i<3?'#4a90d9':i>=13?'#d6604d':'#8fb98b';
    o+='<rect x="'+bal+'" y="'+(y+1)+'" width="'+w+'" height="'+(sm-2)+'" fill="'+sz+'"><title>'+cim[i]+' év: '+szam(c21[i])+' fő 2021-ben'+(c11?', '+szam(c11[i])+' fő 2011-ben':'')+'</title></rect>';
    if (c11) o+='<line x1="'+(bal+(W-bal-6)*c11[i]/mx)+'" x2="'+(bal+(W-bal-6)*c11[i]/mx)+'" y1="'+y+'" y2="'+(y+sm)+'" stroke="currentColor" stroke-width="1.6"/>';
    if (i%2===0) o+='<text x="'+(bal-3)+'" y="'+(y+sm-2)+'" text-anchor="end" font-size="8" fill="currentColor" opacity=".75">'+cim[i]+'</text>'; }
  return '<svg viewBox="0 0 '+W+' '+H+'" style="width:100%;height:auto;display:block;margin-top:4px" role="img" aria-label="Korfa 2011 és 2021">'+o+'</svg>'+
    '<div class="nepkat"><span><i style="background:#4a90d9"></i>0–14 év</span><span><i style="background:#8fb98b"></i>15–64</span><span><i style="background:#d6604d"></i>65+</span><span><i style="background:none;border-left:2px solid currentColor;border-radius:0;width:2px"></i>2011</span></div>';
}
// 100%-os oszlopok évenként (a valódi évszámnál), a kijelölt év kiemelve
function nepIdoGrafikon(sorok,szin,cim,kijelolt,mag){
  var W=300, H=mag||130, bal=4, jobb=4, alj=16, e0=1850, e1=2021, bw=9, o='', van={};
  var x=function(ev){ return bal+(W-bal-jobb-bw)*(ev-e0)/(e1-e0); };
  sorok.forEach(function(r){ var v=r.slice(1,r.length-1), s=nepOssz(v,0,v.length), y=H-alj; if (!s) return;
    var tt=r[0]+': '+v.map(function(z,i){ return z/s>=0.005?cim[i]+' '+szamT(Math.round(z/s*1000)/10)+'%':null; }).filter(Boolean).join(', ');
    v.forEach(function(z,i){ var h=(H-alj-6)*z/s; if (h<=0) return; van[i]=1; y-=h; o+='<rect x="'+x(r[0])+'" y="'+y+'" width="'+bw+'" height="'+h+'" fill="'+szin[i]+'"><title>'+tt+'</title></rect>'; });
    if (r[0]===kijelolt) o+='<rect x="'+(x(r[0])-1.5)+'" y="4.5" width="'+(bw+3)+'" height="'+(H-alj-4)+'" fill="none" stroke="currentColor" stroke-width="1.5"/>'; });
  [1850,1900,1950,2000].forEach(function(ev){ o+='<text x="'+(x(ev)+bw/2)+'" y="'+(H-4)+'" text-anchor="middle" font-size="8" fill="currentColor" opacity=".7">'+ev+'</text>'; });
  return '<svg viewBox="0 0 '+W+' '+H+'" style="width:100%;height:auto;display:block;margin-top:4px" role="img" aria-label="Arányok népszámlálásonként">'+o+'</svg>'+
    '<div class="nepkat">'+cim.slice(0,cim.length-1).map(function(c,i){ return van[i]?'<span><i style="background:'+szin[i]+'"></i>'+c+'</span>':''; }).join('')+'</div>'+
    '<div class="hint" style="margin:0">Az oszlopok a népszámlálások événél állnak (a hiányzó évekről a mai községre nincs teljes adat). Rámutatva: a pontos arányok.</div>';
}
function nepFaluHtml(q){
  var c=q.c!=null?(q.c>0?'+':'−')+szam(Math.abs(q.c))+'%':'–';
  return '<div class="utp"><b class="c">'+esc(q.n)+'</b><div class="meta">'+esc(q.r)+' · '+esc(q.k)+(q.v===2?'':' község')+'</div>'+
    '<div class="szamok" style="display:flex;gap:14px;font-size:13px"><div>2011<br><b style="font-size:16px">'+(q.a!=null?szam(q.a):'–')+'</b></div><div>2021<br><b style="font-size:16px">'+(q.b!=null?szam(q.b):'–')+'</b></div><div>változás<br><b style="font-size:16px;color:'+(q.c<0?'#b4581c':'#2166ac')+'">'+c+'</b></div></div>'+
    (q.gy?'<div class="meta" style="color:#8a6d00">⚠ Ekkora változás mögött közigazgatási átsorolás is lehet (falurészt máshová számoltak).</div>':'')+
    '<div class="meta" style="margin-top:4px">Legközelebbi város: '+esc(q.vn)+' ('+szam(q.dv)+' km) · országos út: '+szam(q.dn)+' km · vasúti megálló: '+szam(q.da)+' km (légvonalban)</div></div>';
}
function nepFaluKattint(box){
  if (!map.getLayer('nep-falu') || map.getLayoutProperty('nep-falu','visibility')!=='visible') return false;
  var f=map.queryRenderedFeatures(box,{layers:['nep-falu']}); if (!f.length) return false;
  popup.remove(); utPopup.setLngLat(f[0].geometry.coordinates).setHTML(nepFaluHtml(f[0].properties)).addTo(map); return true;
}
function nepKattint(box){ return false; }
document.querySelectorAll('[data-nm]').forEach(function(b){ b.addEventListener('click',function(){ nepJatszik(false); nepAll.m=b.dataset.nm; utPopup.remove(); nepFrissit(); }); });

// ===== Iskolahálózat téma =====
var ISK=null, iskAll={lsz:'Összesen',l0:2005,m:(LAP.lap==='oktatas.html'?'falu':'halo'),szint:{bol:1,ovo:1,ele:1,alt:1,lic:1,post:1,spec:1,fel:1},ev:null,sor:'atl',ov:'ar',ek:'3',em:'atl',jo:'el',jev:null,bsz:'fe',tm:'arany',tsz:'ia',tev:null,gm:'falu',gsz:'fe',gb:null};
var ISK_SZINT=[
  ['bol','Bölcsőde','#f783ac','creșă, 0–3 év; halvány pont = új, még nem működő vagy épülő bölcsőde'],
  ['ovo','Óvoda','#ffa94d','grădiniță, 3–6 év'],
  ['ele','Elemi iskola','#8ce99a','școală primară, előkészítő–IV. osztály'],
  ['alt','Általános iskola','#2f9e44','școală gimnazială, előkészítő–VIII. osztály'],
  ['lic','Líceum, kollégium','#339af0','liceu / colegiu, IX–XII. osztály; a szakközépiskolák (liceu tehnologic) szakiskolai (profesional) osztályokat is indítanak'],
  ['post','Posztliceális iskola','#845ef7','școală postliceală, érettségi utáni szakképzés'],
  ['spec','Speciális nevelés','#fcc419','centru școlar pentru educație incluzivă'],
  ['fel','Egyetem, kihelyezett kar','#e8590c','felsőoktatás']
];
var ISK_SZIN={}, ISK_NEV={}; ISK_SZINT.forEach(function(x){ ISK_SZIN[x[0]]=x[2]; ISK_NEV[x[0]]=x[1]; });
var ISK_HELY=['közelítő hely (a település pontja mellett)','pontos hely','valószínű hely (a település egyetlen ilyen épülete az OpenStreetMapen)','kézzel megadott hely (helyismeret alapján)'];
function iskBetolt(kesz){ scriptBetolt('adat/iskolak.js','HARGITA_ISK',function(){ ISK=window.HARGITA_ISK; iskElokeszit();
  var tovabb=function(){ ISK.felv=window.HARGITA_FELV||null; var vege=function(){ ISK.jovo=window.HARGITA_JOVO||null; if (!ISK.jovo) { ['jovo','vesz'].forEach(function(m){ var g=document.querySelector('[data-im="'+m+'"]'); if (g) g.hidden=true; }); } var vege2=function(){ ISK.helyi=window.HARGITA_HELYI||null; var vege3=function(){ ISK.bejar=window.HARGITA_BEJAR||null; if (!ISK.bejar) { var g=document.querySelector('[data-im="bejar"]'); if (g) g.hidden=true; } var vege4=function(){ ISK.tny=window.HARGITA_TNY||null; if (!ISK.tny) { var g2=document.querySelector('[data-im="tny"]'); if (g2) g2.hidden=true; } var vege5=function(){ ISK.tag=window.HARGITA_TAG||null; if (!ISK.tag) { var g3=document.querySelector('[data-im="tag"]'); if (g3) g3.hidden=true; } kesz(); }; scriptBetolt('adat/tagozat.js','HARGITA_TAG',vege5,vege5); }; scriptBetolt('adat/tannyelv.js','HARGITA_TNY',vege4,vege4); }; scriptBetolt('adat/bejaras.js','HARGITA_BEJAR',vege3,vege3); }; scriptBetolt('adat/helyi_siiir.js','HARGITA_HELYI',vege2,vege2); }; scriptBetolt('adat/jovo.js','HARGITA_JOVO',vege,vege); }; scriptBetolt('adat/felveteli.js','HARGITA_FELV',tovabb,tovabb); }); }
function iskElokeszit(){
  if (ISK._kesz) return; ISK._kesz=true;
  ISK.f=ISK.egysegek.features.map(function(f){ return f.properties; });
  ISK.evek={bac:Object.keys(ISK.rang.bac).map(Number).sort(),en:Object.keys(ISK.rang.en).map(Number).sort()};
  if (ISK.kozseg) $('#iskLetszGomb').hidden=false;
  var c=$('#iskSzint'); c.innerHTML='';
  ISK_SZINT.forEach(function(x){
    var db=ISK.f.filter(function(p){ return p.sz===x[0]; }).length; if (!db) return;
    var b=document.createElement('button'); b.type='button'; b.dataset.isz=x[0]; b.title=x[3];
    b.innerHTML='<i style="background:'+x[2]+'"></i>'+x[1]+' <small>('+db+')</small>';
    b.addEventListener('click',function(){ iskAll.szint[x[0]]=!iskAll.szint[x[0]]; iskFrissit(); });
    c.appendChild(b);
  });
}
function iskReteg(){
  if (map.getSource('isk')) return;
  map.addSource('isk',{type:'geojson',data:ISK.egysegek,attribution:'Iskolák: ISJ/CJSU Hargita (2021), Oktatási Minisztérium (data.gov.ro), BacPlus, © OpenStreetMap'});
  map.addLayer({id:'isk-kozseg',type:'fill',source:'kozsegek',layout:{visibility:'none'},paint:{'fill-color':'#fff','fill-opacity':0.8}},'maszk');
  map.addLayer({id:'isk-pont',type:'circle',source:'isk',layout:{visibility:'none'},paint:{
    'circle-radius':['interpolate',['linear'],['zoom'],8,['case',['>',['coalesce',['get','ln'],0],0],['interpolate',['linear'],['sqrt',['get','ln']],3,2.6,30,8],['match',['get','sz'],'fel',7,3.2]],13,['case',['>',['coalesce',['get','ln'],0],0],['interpolate',['linear'],['sqrt',['get','ln']],3,5,30,18],['match',['get','sz'],'fel',12,6.5]]],
    'circle-color':['match',['get','sz']].concat([].concat.apply([],ISK_SZINT.map(function(x){ return [x[0],x[2]]; }))).concat(['#adb5bd']),
    'circle-stroke-color':['case',['==',['get','h'],0],'#5c6b7a','#ffffff'],'circle-stroke-width':['case',['==',['get','h'],0],1,1.6],
    'circle-opacity':['case',['>=',['coalesce',['get','all'],1],2],0.4,['==',['get','h'],0],0.8,0.95]}},'falu-pont');
  map.addLayer({id:'isk-nev',type:'symbol',source:'isk',minzoom:12.5,layout:{visibility:'none','text-field':['get','n'],'text-font':['Noto Sans Regular'],'text-size':12,'text-offset':[0,1],'text-anchor':'top','text-max-width':12,'text-optional':true,'symbol-sort-key':['match',['get','sz'],'fel',0,'lic',1,'alt',2,3]},
    paint:{'text-color':'#fff','text-halo-color':'#0d1824','text-halo-width':1.4}});
  // Hiányzó évfolyamok: kör a település pontján, fölötte a hiányzó évfolyamok
  map.addSource('iskevf',{type:'geojson',data:iskEvfGeo()});
  map.addLayer({id:'isk-evf',type:'circle',source:'iskevf',layout:{visibility:'none'},paint:{'circle-color':'#e8590c','circle-stroke-color':'#fff','circle-stroke-width':1.8,'circle-radius':['interpolate',['linear'],['zoom'],8,['+',3,['get','db']],12,['+',6,['*',1.5,['get','db']]]]}});
  map.addLayer({id:'isk-evf-szoveg',type:'symbol',source:'iskevf',layout:{visibility:'none','text-field':['get','szoveg'],'text-font':['Noto Sans Medium'],'text-size':['interpolate',['linear'],['zoom'],8,10,12,13],'text-anchor':'bottom','text-offset':[0,-0.9],'text-max-width':14,'text-padding':2},paint:{'text-color':'#ffe8cc','text-halo-color':'#0d1824','text-halo-width':1.6}});
  // Előrejelzés: a települések iskolái, színük a várható változás, méretük a várható létszám
  if (ISK.jovo) { map.addSource('iskjovo',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
    map.addLayer({id:'isk-jovo',type:'circle',source:'iskjovo',layout:{visibility:'none','circle-sort-key':['-',0,['get','n1']]},paint:{'circle-color':['interpolate',['linear'],['get','v']].concat(ISK_VALT_ST),'circle-stroke-color':'#0d1824','circle-stroke-width':1.2,
      'circle-radius':['interpolate',['linear'],['zoom'],8,['interpolate',['linear'],['sqrt',['max',['get','n1'],0]],0,2.5,40,13],12,['interpolate',['linear'],['sqrt',['max',['get','n1'],0]],0,5,40,26]]}});
    map.addLayer({id:'isk-jovo-szoveg',type:'symbol',source:'iskjovo',minzoom:9.6,layout:{visibility:'none','text-field':['get','szoveg'],'text-font':['Noto Sans Medium'],'text-size':['interpolate',['linear'],['zoom'],9.6,10,12,13],'text-anchor':'top','text-offset':[0,0.9],'text-padding':2},paint:{'text-color':'#fff','text-halo-color':'#0d1824','text-halo-width':1.6}}); }
  // Összevont osztályok / bezárás-veszély: az elemi tagozatok várható létszáma, kategória szerint színezve
  if (ISK.jovo) { map.addSource('iskvesz',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
    map.addLayer({id:'isk-vesz',type:'circle',source:'iskvesz',layout:{visibility:'none','circle-sort-key':['-',0,['get','n1']]},paint:{'circle-color':['match',['get','kat']].concat([].concat.apply([],VESZ_KAT.map(function(x,i){ return [i,x[3]]; }))).concat(['#adb5bd']),'circle-stroke-color':['case',['get','uj'],'#fff','#0d1824'],'circle-stroke-width':['case',['get','uj'],2.4,1.2],
      'circle-radius':['interpolate',['linear'],['zoom'],8,['interpolate',['linear'],['sqrt',['max',['get','n1'],0]],0,3,10,7,40,12],12,['interpolate',['linear'],['sqrt',['max',['get','n1'],0]],0,6,10,13,40,24]]}});
    map.addLayer({id:'isk-vesz-szoveg',type:'symbol',source:'iskvesz',minzoom:9.6,filter:['<',['get','kat'],2],layout:{visibility:'none','text-field':['get','szoveg'],'text-font':['Noto Sans Medium'],'text-size':['interpolate',['linear'],['zoom'],9.6,10,12,13],'text-anchor':'top','text-offset':[0,0.9],'text-padding':2},paint:{'text-color':'#fff','text-halo-color':'#0d1824','text-halo-width':1.6}}); }
  // Bejárás: vonal a legközelebbi iskoláig, kör a falun, színük a távolság
  if (ISK.bejar) { map.addSource('iskbejar',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
    var bejSzin=['match',['get','kat']].concat([].concat.apply([],BEJ_KAT.map(function(x,i){ return [i,x[2]]; }))).concat(['#adb5bd']);
    map.addLayer({id:'isk-bejar-ut',type:'line',source:'iskbejar',filter:['==',['geometry-type'],'LineString'],layout:{visibility:'none','line-cap':'round','line-join':'round','line-sort-key':['get','km']},paint:{'line-color':bejSzin,'line-opacity':0.75,'line-width':['interpolate',['linear'],['zoom'],8,1.3,12,3]}});
    map.addLayer({id:'isk-bejar',type:'circle',source:'iskbejar',filter:['==',['geometry-type'],'Point'],layout:{visibility:'none','circle-sort-key':['get','km']},paint:{'circle-color':bejSzin,'circle-stroke-color':'#0d1824','circle-stroke-width':1.2,
      'circle-radius':['interpolate',['linear'],['zoom'],8,['interpolate',['linear'],['sqrt',['max',['get','p'],0]],0,2.5,40,9],12,['interpolate',['linear'],['sqrt',['max',['get','p'],0]],0,5,40,18]]}});
    map.addLayer({id:'isk-bejar-szoveg',type:'symbol',source:'iskbejar',minzoom:9.6,filter:['all',['==',['geometry-type'],'Point'],['>',['get','km'],0]],layout:{visibility:'none','text-field':['get','szoveg'],'text-font':['Noto Sans Medium'],'text-size':['interpolate',['linear'],['zoom'],9.6,10,12,13],'text-anchor':'top','text-offset':[0,0.9],'text-padding':2},paint:{'text-color':'#fff','text-halo-color':'#0d1824','text-halo-width':1.6}}); }
  // Tannyelv: kör a településeken, színe a magyar tannyelvű gyerekek aránya
  if (ISK.tny) { map.addSource('isktny',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
    map.addLayer({id:'isk-tny',type:'circle',source:'isktny',layout:{visibility:'none','circle-sort-key':['-',0,['get','n']]},paint:{'circle-color':['interpolate',['linear'],['get','a']].concat(TNY_ST),'circle-stroke-color':'#0d1824','circle-stroke-width':1.2,
      'circle-radius':['interpolate',['linear'],['zoom'],8,['interpolate',['linear'],['sqrt',['get','n']],1,3,60,16],12,['interpolate',['linear'],['sqrt',['get','n']],1,6,60,30]]}});
    map.addLayer({id:'isk-tny-szoveg',type:'symbol',source:'isktny',minzoom:9.6,filter:['all',['>',['get','a'],0],['<',['get','a'],100]],layout:{visibility:'none','text-field':['get','szoveg'],'text-font':['Noto Sans Medium'],'text-size':['interpolate',['linear'],['zoom'],9.6,10,12,13],'text-anchor':'top','text-offset':[0,0.9],'text-padding':2},paint:{'text-color':'#fff','text-halo-color':'#0d1824','text-halo-width':1.6}}); }
  // Megszűnő tagozatok: pont a falvakon, színe az esemény
  if (ISK.tag) { map.addSource('isktag',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
    map.addLayer({id:'isk-tag',type:'circle',source:'isktag',layout:{visibility:'none','circle-sort-key':['-',0,['get','kat']]},paint:{'circle-color':['match',['get','kat']].concat([].concat.apply([],TAG_KAT.map(function(x,i){ return [i,x[2]]; }))).concat(['#adb5bd']),'circle-stroke-color':'#fff','circle-stroke-width':1.8,'circle-radius':['interpolate',['linear'],['zoom'],8,6,12,11]}});
    map.addLayer({id:'isk-tag-szoveg',type:'symbol',source:'isktag',minzoom:9,layout:{visibility:'none','text-field':['get','szoveg'],'text-font':['Noto Sans Medium'],'text-size':['interpolate',['linear'],['zoom'],9,10,12,13],'text-anchor':'top','text-offset':[0,0.9],'text-padding':2},paint:{'text-color':'#fff','text-halo-color':'#0d1824','text-halo-width':1.6}}); }
  // Felvételi: vonalak a nyolcadikosok iskolájától (vagy községétől) a líceumig
  map.addSource('iskfelv',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
  map.addLayer({id:'isk-felv-vonal',type:'line',source:'iskfelv',filter:['==',['geometry-type'],'LineString'],layout:{visibility:'none','line-cap':'round'},paint:{'line-color':'#ffd43b','line-opacity':0.85,'line-width':['interpolate',['linear'],['get','n'],1,1.2,10,3.5,50,8,200,14]}});
  map.addLayer({id:'isk-felv-cel',type:'circle',source:'iskfelv',filter:['==',['geometry-type'],'Point'],layout:{visibility:'none'},paint:{'circle-color':'#339af0','circle-stroke-color':'#fff','circle-stroke-width':1.6,'circle-radius':['interpolate',['linear'],['sqrt',['get','n']],1,4,15,18]}});
  map.addLayer({id:'isk-felv-szam',type:'symbol',source:'iskfelv',filter:['==',['geometry-type'],'Point'],layout:{visibility:'none','text-field':['get','t'],'text-font':['Noto Sans Medium'],'text-size':12,'text-offset':[0,1.4],'text-anchor':'top','text-max-width':14},paint:{'text-color':'#fff','text-halo-color':'#0d1824','text-halo-width':1.6}});
  // Falvak legmagasabb szintű intézménye: kör a település pontján, benne a szint betűje
  map.addSource('iskfalu',{type:'geojson',data:iskFalvak().geo});
  map.addLayer({id:'isk-falu',type:'circle',source:'iskfalu',layout:{visibility:'none','circle-sort-key':['get','rr']},paint:{
    'circle-radius':['interpolate',['linear'],['zoom'],8,['match',['get','lv'],'nincs',2.2,'fel',5.5,'lic',5.2,'post',5,'alt',4.6,'ele',4.2,3.8],12,['match',['get','lv'],'nincs',4.5,'fel',11,'lic',10.5,'post',10,'alt',9.5,'ele',9,8.5]],
    'circle-color':['match',['get','lv'],'nincs','#ffffff'].concat([].concat.apply([],ISK_SZINT.map(function(x){ return [x[0],x[2]]; }))).concat(['#adb5bd']),
    'circle-stroke-color':['match',['get','lv'],'nincs','#5c6b7a','#ffffff'],'circle-stroke-width':['match',['get','lv'],'nincs',1.3,1.8]}},'nevek-falu');
  map.addLayer({id:'isk-falu-betu',type:'symbol',source:'iskfalu',minzoom:9.2,filter:['!=',['get','lv'],'nincs'],
    layout:{visibility:'none','text-field':['get','b'],'text-font':['Noto Sans Medium'],'text-size':['interpolate',['linear'],['zoom'],9.2,8,12,13],'text-allow-overlap':true,'text-ignore-placement':true},
    paint:{'text-color':['match',['get','lv'],['ele','ovo','spec','bol'],'#0d1824','#ffffff']}},'nevek-falu');
}
/* ---------- Falvak legmagasabb szintű oktatási intézménye ---------- */
var ISK_RANG={fel:7,lic:6,post:5,alt:4,ele:3,spec:2,ovo:1,bol:0.5};
var ISK_BETU={fel:'F',lic:'L',post:'P',alt:'Á',ele:'E',spec:'S',ovo:'Ó',bol:'B'};
var ISK_FALU_NEV={fel:'egyetem, főiskola',lic:'líceum (IX–XII. osztály)',post:'posztliceális iskola',alt:'általános iskola (I–VIII.)',ele:'elemi iskola (I–IV.)',spec:'speciális iskola',ovo:'csak óvoda',bol:'csak bölcsőde',nincs:'nincs oktatási intézmény'};
var ISK_FALU_SOR=['fel','lic','post','alt','ele','spec','ovo','bol'];
// A legmagasabb szint: a legutóbbi tanév (2025/26, SIIIR) tényleges szintjei szerint, ha van ilyen adat; különben a hivatalos típus
function iskSzintje(p){
  if (p.n25 && p.sz!=='spec' && p.sz!=='fel') { var l=null; Object.keys(p.n25).forEach(function(k){ var kk=k==='pro'?'lic':k; if (p.n25[k]>0 && ISK_RANG[kk]!=null && (!l || ISK_RANG[kk]>ISK_RANG[l])) l=kk; }); if (l) return l; }
  var a=p.sz, b=p.sz2; return (b && (ISK_RANG[b]||0)>(ISK_RANG[a]||0))?b:a; }
var ISK_NY={h:'magyar',r:'román',n:'német',hr:'magyar és román'};
function iskLn(p){ var u=p.l&&p.l[p.l.length-1]; return u&&u[0]===ISK.lEv?u[1]:null; } // csak a legutóbbi tanév létszáma
function iskMukodik(p){ return (p.all||1)<2; } // all = 2: átadva, de még nem fogad gyereket; 3: épül
function iskFalvak(){
  if (ISK.falu) return ISK.falu;
  var F={}; ISK.lEv=Math.max.apply(null,ISK.f.map(function(p){ return p.l&&p.l.length?p.l[p.l.length-1][0]:0; }));
  ISK.f.forEach(function(p){ if (!iskMukodik(p)) return;
    var key=p.k+'|'+p.t, x=F[key]=F[key]||{isk:[],lv:null,ln:0};
    x.isk.push(p); x.ln+=iskLn(p)||0; var l=iskSzintje(p); if (!x.lv || ISK_RANG[l]>ISK_RANG[x.lv]) x.lv=l; });
  Object.keys(F).forEach(function(k){ F[k].isk.sort(function(a,b){ return ISK_RANG[iskSzintje(b)]-ISK_RANG[iskSzintje(a)] || (b.ln||0)-(a.ln||0); }); });
  var feats=falvak.map(function(f){ var q=f.properties, x=F[q.k+'|'+q.n];
    return {type:'Feature',geometry:f.geometry,properties:{n:q.n,k:q.k,p:q.p||0,lv:x?x.lv:'nincs',b:x?ISK_BETU[x.lv]:'',rr:x?ISK_RANG[x.lv]:0,ln:x?x.ln:0}}; });
  ISK.falu={adat:F,geo:{type:'FeatureCollection',features:feats}};
  return ISK.falu;
}
function iskBetuJel(lv,kicsi){ if (lv==='nincs') return '<b class="ikb nincs'+(kicsi?' k':'')+'"></b>';
  return '<b class="ikb'+(kicsi?' k':'')+'" style="background:'+ISK_SZIN[lv]+';color:'+(['ele','ovo','spec','bol'].indexOf(lv)>=0?'#0d1824':'#fff')+'">'+ISK_BETU[lv]+'</b>'; }
function iskFaluJm(lvk){ return '<div class="nepkat iskfjm">'+lvk.map(function(lv){ return '<span>'+iskBetuJel(lv)+esc(ISK_FALU_NEV[lv])+'</span>'; }).join('')+'</div>'; }
function iskFaluHtml(k,n){
  var x=iskFalvak().adat[k+'|'+n], kf=kozsegNev[k], varos=kf&&kf.properties.tipus==='város';
  var o='<div class="utp"><b class="c">'+iskBetuJel(x?x.lv:'nincs')+' '+esc(n)+'</b><div class="meta">'+(n!==k?esc(k)+(varos?' város':' község')+' · ':'')+'legmagasabb szint: '+esc(ISK_FALU_NEV[x?x.lv:'nincs'])+'</div>';
  if (!x) return o+'<div>Ezen a településen nincs működő óvoda vagy iskola. '+(varos?'A városrész gyerekei a város óvodáiba, iskoláiba járnak.':'A gyerekek a községközpontba vagy egy szomszédos faluba járnak.')+'</div></div>';
  o+='<div class="iskfl">'+x.isk.map(function(p){ return '<button type="button" data-i="'+p.i+'"><i style="background:'+ISK_SZIN[p.sz]+'"></i>'+esc(p.n)+' <small>'+esc(ISK_NEV[p.sz])+(iskLn(p)?' · '+szam(iskLn(p))+' gyerek, diák':' · '+tv2(ISK.lEv)+'-ban nincs külön létszáma')+(p.ny?' · '+ISK_NY[p.ny]+' tannyelv':'')+'</small></button>'; }).join('')+'</div>';
  if (x.ln) o+='<div class="meta">Összesen '+szam(x.ln)+' beíratott gyerek, diák a 2025/26-os tanévben (SIIIR). Kattints egy intézményre: létszám, vizsgaeredmények.</div>';
  return o+'</div>';
}
function iskFaluPopup(f){
  var q=f.properties; popup.remove();
  utPopup.setLngLat(f.geometry.coordinates).setHTML(iskFaluHtml(q.k,q.n)).addTo(map);
  var el=utPopup.getElement(); if (el) el.querySelectorAll('[data-i]').forEach(function(b){ b.addEventListener('click',function(){ iskMutat(+b.dataset.i); }); });
}
// A község településeinek táblázata: legmagasabb szint, intézmények, létszám
function iskFaluTabla(nev,nyomtat){
  var FV=iskFalvak(), fl=(falvakKozseg[nev]||[]).slice();
  fl.sort(function(a,b){ var x=FV.adat[nev+'|'+a.properties.n], y=FV.adat[nev+'|'+b.properties.n];
    return (y?ISK_RANG[y.lv]:0)-(x?ISK_RANG[x.lv]:0) || (b.properties.p||0)-(a.properties.p||0); });
  var o='<table class="isktab iskfalu"><thead><tr><th>Település</th><th>Legmagasabb szintű intézmény</th><th title="Működő óvodák, iskolák a településen, szintenként">Egységek</th><th class="sz" title="Beíratott gyerekek, diákok a 2025/26-os tanévben (SIIIR)">Gyerek, diák</th></tr></thead><tbody>';
  var nincs=[];
  fl.forEach(function(f){ var q=f.properties, x=FV.adat[nev+'|'+q.n];
    if (!x) { nincs.push(q.n); return; }
    var cs=x.isk.filter(function(p){ return iskSzintje(p)===x.lv; }), db={};
    x.isk.forEach(function(p){ db[p.sz]=(db[p.sz]||0)+1; });
    var nv=cs.length>1?cs.length+' '+ISK_NEV[x.lv].toLowerCase()+(nyomtat?'':': '+cs.map(function(p){ return esc(p.n); }).join(', ')):esc(cs[0].n);
    o+='<tr><td>'+iskBetuJel(x.lv,1)+esc(q.n)+'</td><td>'+nv+'</td><td>'+ISK_FALU_SOR.filter(function(l){ return db[l]; }).map(function(l){ return '<span class="iskdb">'+ISK_BETU[l]+(db[l]>1?'×'+db[l]:'')+'</span>'; }).join(' ')+'</td><td class="sz">'+(x.ln?szam(x.ln):'–')+'</td></tr>'; });
  if (nincs.length) o+='<tr class="nincs"><td>'+iskBetuJel('nincs',1)+(nincs.length>1?nincs.length+' település':esc(nincs[0]))+'</td><td colspan="3">nincs óvoda, iskola'+(nincs.length>1?': '+nincs.map(esc).join(', '):'')+'</td></tr>';
  return o+'</tbody></table>';
}

/* ---------- Diagramok (SVG): vonal-, oszlop- és kördiagram a községkártyán és a községlapon ---------- */
function dgLepes(d){ if (!(d>0)) return 1; var n=d/4, p=Math.pow(10,Math.floor(Math.log(n)/Math.LN10)), q=n/p; return (q<=1?1:q<=2?2:q<=2.5?2.5:q<=5?5:10)*p; }
function dgSzam(v){ return Math.abs(v)>=1000?szam(Math.round(v)):szamT(Math.round(v*100)/100); }
function dgJm(sorok){ return '<div class="dgjm">'+sorok.map(function(s){ return '<span><i style="'+(s.szagg?'background:repeating-linear-gradient(90deg,'+s.szin+' 0 4px,transparent 4px 7px)':'background:'+s.szin)+'"></i>'+esc(s.nev)+'</span>'; }).join('')+'</div>'; }
// o: {evek:[…], sorok:[{nev, szin, v:[…], szagg, vastag}], W, H, min, max, lepes, egyseg, cim, cimke (az utolsó értékek kiírása)}
function dgVonal(o){
  var W=o.W||320, H=o.H||150, L=36, R=o.cimke?30:10, T=8, B=17, ev=o.evek, e0=ev[0], e1=ev[ev.length-1];
  var mind=[]; o.sorok.forEach(function(s){ s.v.forEach(function(x){ if (x!=null) mind.push(x); }); });
  if (!mind.length) return '';
  var lo=o.min!=null?o.min:0, hi=o.max!=null?o.max:Math.max.apply(null,mind), lep=o.lepes||dgLepes(hi-lo);
  if (o.max==null) hi=Math.ceil(hi/lep)*lep||lep;
  var X=function(e){ return L+(e1===e0?0.5:(e-e0)/(e1-e0))*(W-L-R); }, Y=function(v){ return T+(1-(v-lo)/(hi-lo))*(H-T-B); };
  var s='<svg viewBox="0 0 '+W+' '+H+'" class="dg" role="img" aria-label="'+esc(o.cim||'Vonaldiagram')+'">';
  for (var i=0;;i++) { var y=lo+i*lep; if (y>hi+1e-9) break; var yy=Y(y).toFixed(1);
    s+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+yy+'" y2="'+yy+'" stroke="currentColor" stroke-opacity="'+(i===0?0.55:0.14)+'" stroke-width=".8"/>'+
       '<text x="'+(L-4)+'" y="'+(+yy+3.2)+'" font-size="9.5" text-anchor="end" fill="currentColor" fill-opacity=".75">'+dgSzam(y)+(o.egyseg||'')+'</text>'; }
  var span=e1-e0, lp=span>24?10:span>10?5:span>5?2:1, xl=[];
  ev.forEach(function(e){ if (e%lp===0) xl.push(e); });
  if (xl[0]!==e0 && (!xl.length || xl[0]-e0>=lp*0.6)) xl.unshift(e0);
  if (xl[xl.length-1]!==e1 && e1-xl[xl.length-1]>=lp*0.6) xl.push(e1);
  xl.forEach(function(e){ s+='<text x="'+X(e).toFixed(1)+'" y="'+(H-4)+'" font-size="9.5" text-anchor="middle" fill="currentColor" fill-opacity=".75">'+e+'</text><line x1="'+X(e).toFixed(1)+'" x2="'+X(e).toFixed(1)+'" y1="'+Y(lo).toFixed(1)+'" y2="'+(Y(lo)+3).toFixed(1)+'" stroke="currentColor" stroke-opacity=".5"/>'; });
  var vegek=[];
  o.sorok.forEach(function(sr){
    var d='', tol=false, utolso=null;
    sr.v.forEach(function(v,j){ if (v==null) { tol=false; return; } d+=(tol?'L':'M')+X(ev[j]).toFixed(1)+' '+Y(v).toFixed(1); tol=true; utolso=j; });
    if (!d) return;
    s+='<path d="'+d+'" fill="none" stroke="'+sr.szin+'" stroke-width="'+(sr.vastag||2)+'" stroke-linejoin="round" stroke-linecap="round"'+(sr.szagg?' stroke-dasharray="5 3"':'')+'/>';
    var pont=ev.length<=16;
    sr.v.forEach(function(v,j){ if (v==null || (!pont && j!==utolso)) return;
      s+='<circle cx="'+X(ev[j]).toFixed(1)+'" cy="'+Y(v).toFixed(1)+'" r="'+(pont?2.1:2.6)+'" fill="'+sr.szin+'"><title>'+esc(sr.nev)+', '+ev[j]+': '+dgSzam(v)+(o.egyseg||'')+'</title></circle>'; });
    if (o.cimke && utolso!=null) vegek.push([Y(sr.v[utolso]),dgSzam(sr.v[utolso]),sr.szin]);
  });
  // az utolsó értékek a jobb szélen, egymástól legalább 10 egységre
  vegek.sort(function(a,b){ return a[0]-b[0]; }); for (var k=1;k<vegek.length;k++) if (vegek[k][0]-vegek[k-1][0]<10) vegek[k][0]=vegek[k-1][0]+10;
  vegek.forEach(function(v){ s+='<text x="'+(W-R+3)+'" y="'+(v[0]+3.2).toFixed(1)+'" font-size="9.5" font-weight="700" fill="'+v[2]+'">'+v[1]+'</text>'; });
  return s+'</svg>';
}
// o: {cimkek:[…], sorok:[{nev, szin, szinek:[…], v:[…]}], W, H, ertek (értékek az oszlopok fölött), ferde}
function dgOszlop(o){
  var W=o.W||320, H=o.H||140, L=34, R=6, T=13, B=o.ferde?(o.ferde>1?o.ferde:44):17, n=o.cimkek.length, k=o.sorok.length;
  var mind=[]; o.sorok.forEach(function(s){ s.v.forEach(function(x){ if (x!=null) mind.push(x); }); });
  if (!mind.length || !n) return '';
  var mx=Math.max.apply(null,mind)||1, lep=dgLepes(mx), hi=Math.ceil(mx/lep)*lep;
  var cw=(W-L-R)/n, bw=Math.min(o.bw||24,cw*0.82/k), Y=function(v){ return T+(1-v/hi)*(H-T-B); };
  var s='<svg viewBox="0 0 '+W+' '+H+'" class="dg" role="img" aria-label="'+esc(o.cim||'Oszlopdiagram')+'">';
  for (var i=0;;i++) { var y=i*lep; if (y>hi+1e-9) break; var yy=Y(y).toFixed(1);
    s+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+yy+'" y2="'+yy+'" stroke="currentColor" stroke-opacity="'+(i===0?0.55:0.14)+'" stroke-width=".8"/><text x="'+(L-4)+'" y="'+(+yy+3.2)+'" font-size="9.5" text-anchor="end" fill="currentColor" fill-opacity=".75">'+dgSzam(y)+'</text>'; }
  var kiir=o.ertek && n*k<=24, cimke='';
  o.cimkek.forEach(function(c,i){
    var x0=L+i*cw+(cw-bw*k)/2;
    o.sorok.forEach(function(sr,j){ var v=sr.v[i]; if (v==null) return; var x=x0+j*bw, yv=Y(v), sz=(sr.szinek&&sr.szinek[i])||sr.szin;
      s+='<rect x="'+(x+0.6).toFixed(1)+'" y="'+yv.toFixed(1)+'" width="'+Math.max(1,bw-1.2).toFixed(1)+'" height="'+(Y(0)-yv).toFixed(1)+'" fill="'+sz+'" rx="1"><title>'+esc(c)+(k>1?' · '+esc(sr.nev):'')+': '+dgSzam(v)+'</title></rect>';
      var tx=dgSzam(v), fs=tx.length*5.2>bw?(tx.length*4.2>bw+2?0:6.8):8.5;
      if (kiir && fs) cimke+='<text x="'+(x+bw/2).toFixed(1)+'" y="'+(yv-2.5).toFixed(1)+'" font-size="'+fs+'" text-anchor="middle" fill="currentColor" style="stroke:var(--dg-hatter,#fff)" stroke-width="2" paint-order="stroke">'+dgSzam(v)+'</text>'; });
    var cx=L+i*cw+cw/2;
    s+= o.ferde ? '<text transform="translate('+cx.toFixed(1)+' '+(Y(0)+6)+') rotate(-38)" font-size="8.8" text-anchor="end" fill="currentColor" fill-opacity=".85">'+esc(c)+'</text>'
                : '<text x="'+cx.toFixed(1)+'" y="'+(H-4)+'" font-size="9.5" text-anchor="middle" fill="currentColor" fill-opacity=".75">'+esc(c)+'</text>';
  });
  return s+cimke+'</svg>';
}
// tetelek: [[név, érték, szín], …] → kördiagram jelmagyarázattal (darab és %)
function dgKor(tetelek,cim,egyseg){
  var ossz=0; tetelek.forEach(function(t){ ossz+=t[1]; }); if (!ossz) return '';
  var R=48,c=52,a=-Math.PI/2,s='<svg viewBox="0 0 104 104" class="dgkor" role="img" aria-label="'+esc(cim||'Kördiagram')+'">';
  tetelek.forEach(function(t){
    var d=t[1]/ossz*Math.PI*2, a2=a+d;
    if (d>=Math.PI*2-1e-6) s+='<circle cx="'+c+'" cy="'+c+'" r="'+R+'" fill="'+t[2]+'"/>';
    else s+='<path d="M'+c+' '+c+'L'+(c+R*Math.cos(a)).toFixed(2)+' '+(c+R*Math.sin(a)).toFixed(2)+'A'+R+' '+R+' 0 '+(d>Math.PI?1:0)+' 1 '+(c+R*Math.cos(a2)).toFixed(2)+' '+(c+R*Math.sin(a2)).toFixed(2)+'Z" fill="'+t[2]+'" stroke="#fff" stroke-width="1.2"><title>'+esc(t[0])+': '+szam(t[1])+'</title></path>';
    var sz=t[1]/ossz*100;
    if (sz>=8) { var am=a+d/2, r=R*0.62; s+='<text x="'+(c+r*Math.cos(am)).toFixed(1)+'" y="'+(c+r*Math.sin(am)+3.5).toFixed(1)+'" font-size="10.5" font-weight="700" text-anchor="middle" fill="#fff" stroke="#0008" stroke-width="2.2" paint-order="stroke">'+Math.round(sz)+'%</text>'; }
    a=a2;
  });
  s+='</svg>';
  var jm='<div class="dgkorjm">'+tetelek.map(function(t){ return '<i style="background:'+t[2]+'"></i><span>'+esc(t[0])+'</span><b>'+szam(t[1])+'</b><small>'+szamT(Math.round(t[1]/ossz*1000)/10)+'%</small>'; }).join('')+
    '<span></span><span>összesen</span><b>'+szam(ossz)+'</b><small>'+(egyseg||'')+'</small></div>';
  return '<div class="dgkordoboz">'+s+jm+'</div>';
}

/* ---------- Tanügyi mutatók községenként (a kártyán, a térképnézetekben és a községlapon közösek) ---------- */
var ISK_LSZ_SZIN={'Bölcsőde':'#f783ac','Óvoda':'#ffa94d','Elemi (I–IV.)':'#8ce99a','Általános (V–VIII.)':'#2f9e44','Líceum':'#339af0','Szakiskola':'#15aabf','Posztliceális':'#845ef7','Egyetem':'#e8590c','Összesen':'#868e96'};
function tv2(e){ return e+'/'+String(e+1).slice(2); }
function iskKozsegK(nev){ return nev?(ISK.kozseg&&ISK.kozseg[nev]):ISK.megye; }
// Kördiagram: a gyerekek, diákok szintenként a legutóbbi tanévben (INS TEMPO, a tanintézmény helye szerint)
function iskKorDg(nev){
  var K=iskKozsegK(nev); if (!K) return '';
  var j=K.evek.length-1, t=Object.keys(K.szint).filter(function(x){ return x!=='Összesen'; }).map(function(x){ return [x.replace(/ \(.*\)/,'').replace('Általános','Felső tagozat'),K.szint[x][j]||0,ISK_LSZ_SZIN[x]]; }).filter(function(t){ return t[1]>0; });
  return dgKor(t,'Gyerekek, diákok szintenként '+tv2(K.evek[j]),'fő');
}
// Vonaldiagram: létszám szintenként 1992-től
function iskLetszDg(nev,W,H){
  var K=iskKozsegK(nev); if (!K) return '';
  var sorok=Object.keys(K.szint).filter(function(x){ return x!=='Összesen' && K.szint[x].some(function(v){ return v; }); }).map(function(x){ return {nev:x,szin:ISK_LSZ_SZIN[x],v:K.szint[x]}; });
  return dgVonal({evek:K.evek,sorok:sorok,W:W||320,H:H||150,cim:'Diáklétszám szintenként'})+dgJm(sorok);
}
// Óvodai mutatók (nev = null: a megye)
function iskOvodMut(nev){
  var U=ISK.utan, k=U&&(nev?U.kozseg[nev]:U.megye), K=iskKozsegK(nev), r={};
  var ov=K&&K.szint['Óvoda'], E=K&&K.evek;
  if (ov) { r.ovN=ov[ov.length-1]; r.ovE=E[E.length-1]; var i0=E.indexOf(2015); r.ov0=i0>=0?ov[i0]:null; if (r.ov0 && r.ovN!=null) r.valt=Math.round((r.ovN-r.ov0)/r.ov0*1000)/10; }
  if (k) { r.kor35=(k.kor[3]||0)+(k.kor[4]||0)+(k.kor[5]||0); if (r.kor35 && r.ovN!=null) r.ar=Math.round(r.ovN/r.kor35*100);
    r.uj=[k.kor[2],k.kor[1],k.kor[0]]; if (k.kor[2]) r.ut=Math.round((k.kor[0]-k.kor[2])/k.kor[2]*1000)/10;
    var s=k.szul, a=s[0]+s[1]+s[2], b=s[s.length-3]+s[s.length-2]+s[s.length-1]; if (a) r.szul=Math.round((b-a)/a*1000)/10; }
  return r;
}
// Évjáratok: hány gyerek született, és hányan vannak ma (jan. 1.) bejelentve a községben
function iskEvjaratDg(nev,W,H){
  var U=ISK.utan, k=U&&(nev?U.kozseg[nev]:U.megye); if (!k) return '';
  var Y=U.kor_ev, ev=U.szul_evek, ma=ev.map(function(e){ var a=Y-1-e; return a>=0&&a<k.kor.length?k.kor[a]:null; });
  var ovi=ev.map(function(e){ return e>=Y-3?'#e8590c':'#4dabf7'; });
  var sorok=[{nev:'született (az anya lakhelye szerint)',szin:'#adb5bd',v:k.szul},{nev:'ma itt lakik ('+Y+'. jan. 1., lakcím szerint)',szin:'#4dabf7',szinek:ovi,v:ma}];
  return dgOszlop({cimkek:ev.map(String),sorok:sorok,W:W||320,H:H||140,ertek:!nev||Math.max.apply(null,k.szul)<1000,cim:'Évjáratok'})+
    '<div class="dgjm"><span><i style="background:#adb5bd"></i>született</span><span><i style="background:#4dabf7"></i>ma itt lakik</span><span><i style="background:#e8590c"></i>ők kezdik az óvodát '+tv2(Y)+'–'+tv2(Y+2).slice(-5)+' között</span></div>';
}
// Vizsgaeredmények összesítése intézménylistára (a megjelent vizsgázók számával súlyozva)
function iskVizsgaOssz(lista){
  var en={}, bac={}, add=function(o,kulcs,v,w){ if (v==null || !w) return; o[kulcs]=(o[kulcs]||0)+v*w; o[kulcs+'_w']=(o[kulcs+'_w']||0)+w; };
  lista.forEach(function(p){
    (p.oen||[]).forEach(function(r){ var e=en[r[0]]=en[r[0]]||{j:0,n:0}, w=r[2]||0; e.j+=r[1]||0; e.n+=w; add(e,'atl',r[3],w); add(e,'p5',r[4],w); add(e,'ro',r[5],w); add(e,'an',r[6],w); add(e,'ma',r[7],w); });
    (p.obac||[]).forEach(function(r){ var e=bac[r[0]]=bac[r[0]]||{j:0,n:0,pr:0}, w=r[2]||0; e.j+=r[1]||0; e.n+=w; e.pr+=r[3]||0; add(e,'atl',r[5],w); });
  });
  return {en:en,bac:bac};
}
function iskVizsga(nev){
  if (!ISK.vk) { var by={}; ISK.f.forEach(function(p){ if (p.oen||p.obac) (by[p.k]=by[p.k]||[]).push(p); });
    ISK.vk={_megye:iskVizsgaOssz(ISK.f)}; Object.keys(by).forEach(function(k){ ISK.vk[k]=iskVizsgaOssz(by[k]); }); }
  return nev?ISK.vk[nev]:ISK.vk._megye;
}
// Több év együtt: súlyozott átlag (kulcs: atl, p5, ro, an, ma; 'pr' = átmenési arány)
function vkIdoszak(o,evek,kulcs){
  var s=0,w=0,n=0,pr=0; evek.forEach(function(ev){ var e=o&&o[ev]; if (!e) return; n+=e.n; pr+=e.pr||0; if (e[kulcs+'_w']) { s+=e[kulcs]; w+=e[kulcs+'_w']; } });
  if (kulcs==='pr') return {v:n?pr/n*100:null,n:n};
  return {v:w?s/w:null,n:n};
}
function vkEv(o,ev,kulcs){ return vkIdoszak(o,[ev],kulcs).v; }
function iskKerek(v,j){ if (v==null) return null; var t=Math.pow(10,j==null?2:j); return Math.round(v*t)/t; }
// Képességvizsga: a község iskoláinak átlaga a megyeihez mérve
function iskEnDg(nev,W,H){
  var V=iskVizsga(nev), M=iskVizsga(null); if (!V || !Object.keys(V.en).length) return '';
  var ev=ISK.evek.en, a=ev.map(function(e){ return iskKerek(vkEv(V.en,e,'atl')); }), m=ev.map(function(e){ return iskKerek(vkEv(M.en,e,'atl')); });
  var mind=a.concat(m).filter(function(x){ return x!=null; }), lo=Math.max(1,Math.floor(Math.min.apply(null,mind))), hi=Math.min(10,Math.ceil(Math.max.apply(null,mind)));
  if (hi-lo<2) { lo=Math.max(1,hi-2); }
  var sorok=[{nev:'a község iskolái',szin:'#2f9e44',v:a,vastag:2.4},{nev:'megye',szin:'#868e96',v:m,szagg:1}];
  return dgVonal({evek:ev,sorok:sorok,W:W||320,H:H||140,min:lo,max:hi,lepes:hi-lo>4?1:0.5,cimke:1,cim:'Képességvizsga átlaga'})+dgJm(sorok);
}
function iskBacDg(nev,W,H,mit){
  var V=iskVizsga(nev), M=iskVizsga(null); if (!V || !Object.keys(V.bac).length) return '';
  var ev=Object.keys(M.bac).map(Number).sort();
  var k=mit||'atl', f=function(o,e){ return iskKerek(k==='pr'?vkIdoszak(o,[e],'pr').v:vkEv(o,e,'atl'),k==='pr'?0:2); };
  var a=ev.map(function(e){ return f(V.bac,e); }), m=ev.map(function(e){ return f(M.bac,e); });
  var sorok=[{nev:'a község líceumai',szin:'#339af0',v:a,vastag:2.4},{nev:'megye',szin:'#868e96',v:m,szagg:1}];
  var o=k==='pr'?{min:0,max:100,lepes:25,egyseg:'%'}:{min:5,max:10,lepes:1};
  return dgVonal(Object.assign({evek:ev,sorok:sorok,W:W||320,H:H||130,cimke:1,cim:k==='pr'?'Érettségi: átmenési arány':'Érettségi átlaga'},o))+dgJm(sorok);
}
// Oszlopdiagram: melyik líceumba hányan kerültek a község nyolcadikosai közül (a legutóbbi év)
function iskFelvDg(nev,W,H){
  if (!ISK.felv) return ''; var ev=ISK.felv.evek[ISK.felv.evek.length-1], sor=iskFelvKozsegSorok(nev,[ev]); if (sor.length<3) return '';
  var m=iskFelvMut(sor), h=Object.keys(m.hova).map(function(k){ return [k,m.hova[k]]; }).sort(function(a,b){ return b[1]-a[1]; }), fo=h.slice(0,7), tobbi=h.slice(7).reduce(function(a,x){ return a+x[1]; },0);
  var nv=function(k){ if (/^m:/.test(k)) return 'más megye ('+k.slice(2)+')'; var d=ISK.f[+k], n=d.n+', '+d.t; return n.length>46?n.slice(0,45)+'…':n; };
  var c=fo.map(function(x){ return nv(x[0]); }), v=fo.map(function(x){ return x[1]; }); if (tobbi){ c.push('többi líceum'); v.push(tobbi); }
  var mx=Math.max.apply(null,v);
  return '<div class="dgsav">'+c.map(function(x,j){ return '<span>'+esc(x)+'</span><i style="width:'+Math.max(2,v[j]/mx*100)+'%"></i><b>'+v[j]+'</b>'; }).join('')+'</div>'+
    '<div class="kicsi">'+m.n+' jelölt; '+(m.helyA!=null?m.helyA+'% a saját községében maradt, ':'')+'átlagosan '+szamT(m.tav)+' km-re a líceum; '+m.elmA+'% elméleti (reál, humán) osztályba került. Szakiskola nélkül (admitere.edu.ro).</div>';
}
// Nyolcadikosok a képességvizsgán (jelentkezett, megjelent)
function iskNyolcDg(nev,W,H){
  var V=iskVizsga(nev); if (!V || !Object.keys(V.en).length) return '';
  var ev=ISK.evek.en;
  return dgOszlop({cimkek:ev.map(function(e){ return "'"+String(e).slice(2); }),sorok:[{nev:'jelentkezett',szin:'#b2dfc0',v:ev.map(function(e){ return V.en[e]?V.en[e].j:null; })},{nev:'megjelent',szin:'#2f9e44',v:ev.map(function(e){ return V.en[e]?V.en[e].n:null; })}],W:W||320,H:H||130,ertek:true,cim:'Nyolcadikosok'})+
    '<div class="dgjm"><span><i style="background:#b2dfc0"></i>jelentkezett</span><span><i style="background:#2f9e44"></i>megjelent a vizsgán</span></div>';
}
// Intézményenként: beíratottak 2015/16 és a legutóbbi tanév (SIIIR), a legnagyobbak
function iskEgysegDg(nev,W,H,max){
  var l=ISK.f.filter(function(p){ return p.k===nev && p.l && p.l.length; }).sort(function(a,b){ return (iskLn(b)||0)-(iskLn(a)||0) || (b.ln||0)-(a.ln||0); }).slice(0,max||8);
  l=l.filter(function(p){ return p.l.some(function(x){ return x[0]===2015 || x[0]===ISK.lEv; }); });
  if (!l.length) return '';
  var e1=Math.max.apply(null,[].concat.apply([],l.map(function(p){ return p.l.map(function(x){ return x[0]; }); })));
  var v0=l.map(function(p){ var x=p.l.filter(function(y){ return y[0]===2015; })[0]; return x?x[1]:null; }), v1=l.map(function(p){ var x=p.l.filter(function(y){ return y[0]===e1; })[0]; return x?x[1]:null; });
  var rov=function(p){ var n=p.n.replace(/ (Általános Iskola|Óvoda|Napközi Otthon|Elemi Iskola|Technológiai Líceum|Elméleti Líceum|Gimnázium|Kollégium|Líceum)$/,function(m){ return ' '+({' Általános Iskola':'Ált.',' Óvoda':'óv.',' Napközi Otthon':'napk.',' Elemi Iskola':'elemi',' Technológiai Líceum':'Techn.',' Elméleti Líceum':'Elm. Líc.',' Gimnázium':'Gimn.',' Kollégium':'Koll.',' Líceum':'Líc.'}[m]); });
    if (/^(Óvoda|Általános Iskola|Elemi Iskola|Napközi Otthon)$/.test(p.n)) n=p.n.split(' ')[0]+', '+p.t; return n.length>19?n.slice(0,18)+'…':n; };
  return dgOszlop({cimkek:l.map(rov),sorok:[{nev:'2015/16',szin:'#adb5bd',v:v0},{nev:tv2(e1),szin:'#4dabf7',szinek:l.map(function(p){ return ISK_SZIN[p.sz]; }),v:v1}],W:W||320,H:H||170,ferde:66,ertek:l.length<=8,bw:16,cim:'Intézmények létszáma'})+
    '<div class="dgjm"><span><i style="background:#adb5bd"></i>2015/16</span><span><i style="background:linear-gradient(90deg,#ffa94d,#2f9e44,#339af0)"></i>'+tv2(e1)+' (a szint színével)</span></div>';
}
function iskSzintSzuro(){
  var be=Object.keys(iskAll.szint).filter(function(k){ return iskAll.szint[k]; });
  return ['any',['in',['get','sz'],['literal',be]],['in',['coalesce',['get','sz2'],'–'],['literal',be]]];
}
function iskRangKulcs(){ return iskAll.m==='bac'?'bac':'en'; }
function iskRangLista(){
  var k=iskRangKulcs(), ev=iskAll.ev, l=(ISK.rang[k][ev]||[]).slice();
  if (k==='bac' && iskAll.sor==='prom') l.sort(function(a,b){ return (b[2]||0)-(a[2]||0) || b[1]-a[1]; });
  return l;
}
function iskFrissit(){
  var be=allapot.tema==='isk' && ISK;
  if (!map.getLayer('isk-pont')) { iskInfo(); return; }
  var KOZ={letsz:1,ovod:1,enk:1,felv:1,jovo:1,tny:(iskAll.tm||'arany')!=='telep',tag:iskAll.gm==='koz'};
  ['isk-jovo','isk-jovo-szoveg'].forEach(function(id){ if (map.getLayer(id)) map.setLayoutProperty(id,'visibility',be&&iskAll.m==='jovo'?'visible':'none'); });
  ['isk-evf','isk-evf-szoveg'].forEach(function(id){ if (map.getLayer(id)) map.setLayoutProperty(id,'visibility',be&&iskAll.m==='evf'?'visible':'none'); });
  ['isk-vesz','isk-vesz-szoveg'].forEach(function(id){ if (map.getLayer(id)) map.setLayoutProperty(id,'visibility',be&&iskAll.m==='vesz'?'visible':'none'); });
  ['isk-tag','isk-tag-szoveg'].forEach(function(id){ if (map.getLayer(id)) map.setLayoutProperty(id,'visibility',be&&iskAll.m==='tag'&&iskAll.gm!=='koz'?'visible':'none'); });
  ['isk-tny','isk-tny-szoveg'].forEach(function(id){ if (map.getLayer(id)) map.setLayoutProperty(id,'visibility',be&&iskAll.m==='tny'&&iskAll.tm==='telep'?'visible':'none'); });
  ['isk-bejar-ut','isk-bejar','isk-bejar-szoveg'].forEach(function(id){ if (map.getLayer(id)) map.setLayoutProperty(id,'visibility',be&&iskAll.m==='bejar'?'visible':'none'); });
  ['isk-felv-vonal','isk-felv-cel','isk-felv-szam'].forEach(function(id){ if (map.getLayer(id)) map.setLayoutProperty(id,'visibility',be&&iskAll.m==='felv'?'visible':'none'); });
  ['isk-pont','isk-nev'].forEach(function(id){ map.setLayoutProperty(id,'visibility',be&&!KOZ[iskAll.m]&&iskAll.m!=='falu'&&iskAll.m!=='evf'&&iskAll.m!=='vesz'&&iskAll.m!=='bejar'&&iskAll.m!=='tny'&&iskAll.m!=='tag'?'visible':'none'); });
  ['isk-falu','isk-falu-betu'].forEach(function(id){ map.setLayoutProperty(id,'visibility',be&&iskAll.m==='falu'?'visible':'none'); });
  // a falvak iskolái nézetben a kiemelt településnevek a kör alá kerülnek, hogy ne takarják el
  var fb=be&&(iskAll.m==='falu'||iskAll.m==='bejar'); map.setLayoutProperty('nevek-kiemelt','text-anchor',fb?'top':'center'); map.setLayoutProperty('nevek-kiemelt','text-offset',fb?[0,0.85]:[0,0]);
  map.setLayoutProperty('isk-kozseg','visibility',be&&KOZ[iskAll.m]?'visible':'none');
  document.querySelectorAll('[data-im]').forEach(function(b){ b.setAttribute('aria-pressed',b.dataset.im===iskAll.m); });
  document.querySelectorAll('[data-isz]').forEach(function(b){ b.setAttribute('aria-pressed',!!iskAll.szint[b.dataset.isz]); });
  if (!be) { iskInfo(); return; }
  var m=iskAll.m, sz='', ex='', va='';
  $('#iskSzint').hidden = (m!=='halo');
  if (m==='letsz' || m==='ovod' || m==='enk' || m==='felv') {
    var L=(m==='letsz'?iskLetszAllit:m==='ovod'?iskOvodAllit:m==='felv'?iskFelvAllit:iskEnkAllit)(); va=L.va; sz=L.sz; ex=L.ex;
  } else if (m==='jovo' && ISK.jovo) {
    var L3=iskJovoAllit(); va=L3.va; sz=L3.sz; ex=L3.ex;
  } else if (m==='tag' && ISK.tag) {
    var L7=iskTagAllit(); va=L7.va; sz=L7.sz; ex=L7.ex;
  } else if (m==='tny' && ISK.tny) {
    var L6=iskTnyAllit(); va=L6.va; sz=L6.sz; ex=L6.ex;
  } else if (m==='bejar' && ISK.bejar) {
    var L5=iskBejarAllit(); va=L5.va; sz=L5.sz; ex=L5.ex;
  } else if (m==='vesz' && ISK.jovo) {
    var L4=iskVeszAllit(); va=L4.va; sz=L4.sz; ex=L4.ex;
  } else if (m==='evf') {
    var L2=iskEvfAllit(); va=L2.va; sz=L2.sz; ex=L2.ex;
  } else if (m==='falu') {
    var FV=iskFalvak(), db={}, nep={}; FV.geo.features.forEach(function(f){ var q=f.properties; db[q.lv]=(db[q.lv]||0)+1; nep[q.lv]=(nep[q.lv]||0)+q.p; });
    var n=function(l){ return db[l]||0; };
    sz='Minden település a legmagasabb szintű működő oktatási intézményével, a '+tv2(ISK.lEv)+'-os tanév tényleges osztályai szerint (SIIIR): ha egy általános iskolában már csak I–IV. osztály van, elemi iskolának számít. A megye '+FV.geo.features.length+' településéből '+(n('lic')+n('fel'))+' településen van líceum, '+n('alt')+' településen általános iskola (I–VIII. osztály) a legmagasabb, '+n('ele')+' településen csak elemi iskola (I–IV.), '+(n('ovo')+n('bol'))+' településen csak óvoda; '+n('nincs')+' településen (a városrészekkel együtt, kb. '+szam(Math.round((nep.nincs||0)/100)*100)+' lakos) nincs óvoda és iskola sem. A betű és a szín a szintet mutatja. Kattints egy településre: kiírja az óvodáit, iskoláit és a létszámukat.';
    ex=iskFaluJm(ISK_FALU_SOR.filter(function(l){ return db[l]; }).concat(['nincs']));
  } else if (m==='halo') {
    map.setFilter('isk-pont',iskSzintSzuro()); map.setFilter('isk-nev',iskSzintSzuro());
    map.setPaintProperty('isk-pont','circle-color',['match',['get','sz']].concat([].concat.apply([],ISK_SZINT.map(function(x){ return [x[0],x[2]]; }))).concat(['#adb5bd']));
    map.setPaintProperty('isk-pont','circle-radius',['interpolate',['linear'],['zoom'],8,['case',['>',['coalesce',['get','ln'],0],0],['interpolate',['linear'],['sqrt',['get','ln']],3,2.6,30,8],['match',['get','sz'],'fel',7,3.2]],13,['case',['>',['coalesce',['get','ln'],0],0],['interpolate',['linear'],['sqrt',['get','ln']],3,5,30,18],['match',['get','sz'],'fel',12,6.5]]]);
    var db={}; ISK.f.forEach(function(p){ db[p.sz]=(db[p.sz]||0)+1; });
    var pj=ISK.f.filter(function(p){ return p.st==='PJ'; }).length, ar=ISK.f.filter(function(p){ return p.st==='AR'; }).length;
    sz='A megye közoktatási hálózata: '+pj+' önálló intézmény (saját igazgatóval, jogi személy) és hozzájuk tartozó '+ar+' tagintézmény, összesen '+szam(pj+ar)+' egység: '+szam(db.ovo||0)+' óvoda, '+szam(db.ele||0)+' elemi iskola, '+szam(db.alt||0)+' általános iskola, '+szam(db.lic||0)+' líceum és kollégium. Kattints egy pontra! Fehér keretes pont = pontos hely; szürke keretes, halványabb = csak a település ismert. A pont mérete a 2025/26-os tanévben beíratott gyerekek, tanulók száma (SIIIR).';
    ex='<div class="nepkat">'+ISK_SZINT.map(function(x){ return '<span title="'+esc(x[3])+'"><i style="background:'+x[2]+';border-radius:50%"></i>'+x[1]+'</span>'; }).join('')+'</div>';
  } else {
    var k=iskRangKulcs(), evek=ISK.evek[k];
    if (!iskAll.ev || evek.indexOf(iskAll.ev)<0) iskAll.ev=evek[evek.length-1];
    var lista=iskRangLista(), rangOf={}; lista.forEach(function(x,j){ rangOf[x[0]]=j+1; });
    var ids=lista.map(function(x){ return x[0]; });
    map.setFilter('isk-pont',['in',['get','i'],['literal',ids]]); map.setFilter('isk-nev',['in',['get','i'],['literal',ids]]);
    var ertek={}; lista.forEach(function(x){ ertek[x[0]]= (k==='bac'&&iskAll.sor==='prom')?x[2]:x[1]; });
    var st= (k==='bac'&&iskAll.sor==='prom') ? [0,'#c92a2a',50,'#f08c00',75,'#fcc419',90,'#69db7c',100,'#2b8a3e'] : [4.5,'#c92a2a',5.5,'#f08c00',6.5,'#fcc419',7.5,'#69db7c',8.5,'#2b8a3e'];
    var expr=['match',['get','i']]; lista.forEach(function(x){ expr.push(x[0],ertek[x[0]]==null?0:ertek[x[0]]); }); expr.push(0);
    map.setPaintProperty('isk-pont','circle-color',['interpolate',['linear'],expr].concat(st));
    var rexpr=['match',['get','i']]; lista.forEach(function(x){ rexpr.push(x[0],x[k==='bac'?3:2]||10); }); rexpr.push(10);
    map.setPaintProperty('isk-pont','circle-radius',['interpolate',['linear'],['zoom'],8,['interpolate',['linear'],['sqrt',rexpr],2,3,14,9],13,['interpolate',['linear'],['sqrt',rexpr],2,8,14,22]]);
    va='<label>Év: <select id="iskEv">'+evek.slice().reverse().map(function(e){ return '<option'+(e===iskAll.ev?' selected':'')+'>'+e+'</option>'; }).join('')+'</select></label>';
    if (k==='bac') va+='<label>Sorrend: <select id="iskSor"><option value="atl"'+(iskAll.sor==='atl'?' selected':'')+'>érettségi átlag</option><option value="prom"'+(iskAll.sor==='prom'?' selected':'')+'>átmenési arány</option></select></label>';
    sz = k==='bac'
      ? 'A megye líceumai a '+iskAll.ev+'. évi nyári érettségi alapján ('+lista.length+' iskola, legalább 5 vizsgázó). Átlag: a megjelent vizsgázók érettségi átlaga; átmenési arány: hány százalékuk tett sikeres érettséget. A pont színe az eredmény, mérete a vizsgázók száma.'+iskRangForras('bac')
      : 'A '+iskAll.ev+'. évi képességvizsga (Evaluare Națională, VIII. osztály) iskolai átlaga ('+lista.length+' iskola, legalább 3 vizsgázó). A pont színe az átlag, mérete a vizsgázók száma.'+iskRangForras('en');
    ex='<div class="hojm"><div class="sav" style="background:linear-gradient(90deg,'+st.filter(function(x,j){ return j%2; }).join(',')+')"></div><div class="sk"><span>'+st[0]+(iskAll.sor==='prom'&&k==='bac'?'%':'')+'</span><span>'+st[4]+(iskAll.sor==='prom'&&k==='bac'?'%':'')+'</span><span>'+st[8]+(iskAll.sor==='prom'&&k==='bac'?'%':'')+'</span></div></div>';
    ex+='<ol class="isklista">'+lista.map(function(x,j){ var p=ISK.f[x[0]];
      var jobb = k==='bac' ? '<b>'+szamT(x[1])+'</b><small>'+(x[2]!=null?szamT(x[2])+'%':'')+' · '+x[3]+' fő</small>' : '<b>'+szamT(x[1])+'</b><small>'+(x[3]!=null?Math.round(x[3])+'% ≥5 · ':'')+x[2]+' fő</small>';
      return '<li data-i="'+p.i+'"><b class="h">'+(j+1)+'.</b><span>'+esc(p.n)+'<small>'+esc(p.t)+'</small></span><span class="e">'+jobb+'</span></li>'; }).join('')+'</ol>';
  }
  $('#iskValaszt').innerHTML=va; $('#iskSzoveg').textContent=sz; $('#iskExtra').innerHTML=ex;
  $('#iskForras').innerHTML='Források: az oktatási egységek listája a Hargita Megyei Katasztrófavédelmi Bizottság 19/2021-es határozatának melléklete (a tanfelügyelőség adatai, 423 egység; a 2025-ös összevonások még nincsenek benne); vizsgaeredmények: Oktatási Minisztérium, jelöltenkénti érettségi (2014–2026) és képességvizsga-eredmények (2015–2026, 2017 nélkül), data.gov.ro, saját összesítés; felvételi átlagok, címek: <a href="https://bacplus.ro/top-licee/harghita" target="_blank" rel="noopener" style="color:var(--acc)">BacPlus</a>; helyek: OpenStreetMap; egyetemek: az intézmények honlapja'+(ISK.kozseg?'; iskolánkénti létszám 2015–2025: Oktatási Minisztérium, SIIIR („Elevi înmatriculați”, data.gov.ro); létszámok községenként: INS TEMPO (SCL103D, 1992–'+ISK.megye.evek[ISK.megye.evek.length-1]+')':'')+(ISK.utan?'; óvodai utánpótlás: INS TEMPO (POP107D, 0–6 évesek lakcím szerint '+ISK.utan.kor_ev+'. jan. 1-jén; POP201D, születések '+ISK.utan.szul_evek[0]+'–'+ISK.utan.szul_evek[ISK.utan.szul_evek.length-1]+')':'')+'.';
  var sl=$('#iskLsz'); if (sl) sl.addEventListener('change',function(){ iskAll.lsz=this.value; iskFrissit(); });
  var s0=$('#iskL0'); if (s0) s0.addEventListener('change',function(){ iskAll.l0=+this.value; iskFrissit(); });
  var sv=$('#iskOvAl'); if (sv) sv.addEventListener('change',function(){ iskAll.ov=this.value; iskFrissit(); });
  var sk=$('#iskEk'); if (sk) sk.addEventListener('change',function(){ iskAll.ek=this.value; iskFrissit(); });
  var sm=$('#iskEm'); if (sm) sm.addEventListener('change',function(){ iskAll.em=this.value; iskFrissit(); });
  var sfe=$('#iskFe'); if (sfe) sfe.addEventListener('change',function(){ iskAll.fe=this.value; iskFrissit(); });
  var sfa=$('#iskFa'); if (sfa) sfa.addEventListener('change',function(){ iskAll.fa=this.value; iskFrissit(); });
  document.querySelectorAll('.iskklista li').forEach(function(li){ li.addEventListener('click',function(){ valaszt(li.dataset.k); }); });
  document.querySelectorAll('.evflista li').forEach(function(li){ li.addEventListener('click',function(){ var x=iskEvfFalvak().filter(function(y){ return y.k===li.dataset.k && y.t===li.dataset.t; })[0]; if (!x) return; map.flyTo({center:x.ll,zoom:Math.max(map.getZoom(),12.5),duration:1200}); setTimeout(function(){ iskEvfPopup(x.k,x.t); },900); }); });
  document.querySelectorAll('.veszlista li').forEach(function(li){ li.addEventListener('click',function(){ var x=jovoTelep().filter(function(y){ return y.k===li.dataset.k && y.t===li.dataset.t; })[0]; if (!x) return; map.flyTo({center:x.ll,zoom:Math.max(map.getZoom(),12.5),duration:1200}); setTimeout(function(){ veszPopup(x.k,x.t); },900); }); });
  document.querySelectorAll('.bejlista li').forEach(function(li){ li.addEventListener('click',function(){ var f=falvak.filter(function(g){ return g.properties.k===li.dataset.k && g.properties.n===li.dataset.t; })[0]; if (!f) return; map.flyTo({center:f.geometry.coordinates,zoom:Math.max(map.getZoom(),11.5),duration:1200}); setTimeout(function(){ bejPopup(li.dataset.k,li.dataset.t); },900); }); });
  document.querySelectorAll('.tnylista li').forEach(function(li){ li.addEventListener('click',function(){ var f=falvak.filter(function(g){ return g.properties.k===li.dataset.k && g.properties.n===li.dataset.t; })[0]; if (!f) return; map.flyTo({center:f.geometry.coordinates,zoom:Math.max(map.getZoom(),11.5),duration:1200}); setTimeout(function(){ tnyPopup(li.dataset.k,li.dataset.t); },900); }); });
  document.querySelectorAll('.taglista li').forEach(function(li){ li.addEventListener('click',function(){ var f=falvak.filter(function(g){ return g.properties.k===li.dataset.k && g.properties.n===li.dataset.t; })[0]; if (!f) return; map.flyTo({center:f.geometry.coordinates,zoom:Math.max(map.getZoom(),11.5),duration:1200}); setTimeout(function(){ tagPopup(li.dataset.k,li.dataset.t); },900); }); });
  var sgm=$('#iskGm'); if (sgm) sgm.addEventListener('change',function(){ iskAll.gm=this.value; iskFrissit(); });
  var sgs=$('#iskGsz'); if (sgs) sgs.addEventListener('change',function(){ iskAll.gsz=this.value; iskAll.gb=null; iskFrissit(); });
  var sgb=$('#iskGb'); if (sgb) sgb.addEventListener('change',function(){ iskAll.gb=+this.value; iskFrissit(); });
  var stm=$('#iskTm'); if (stm) stm.addEventListener('change',function(){ iskAll.tm=this.value; iskFrissit(); });
  var sts=$('#iskTsz'); if (sts) sts.addEventListener('change',function(){ iskAll.tsz=this.value; iskFrissit(); });
  var stv=$('#iskTev'); if (stv) stv.addEventListener('change',function(){ iskAll.tev=+this.value; iskFrissit(); });
  var sbs=$('#iskBsz'); if (sbs) sbs.addEventListener('change',function(){ iskAll.bsz=this.value; iskFrissit(); });
  var sjo=$('#iskJo'); if (sjo) sjo.addEventListener('change',function(){ iskAll.jo=this.value; iskFrissit(); });
  var sje=$('#iskJev'); if (sje) sje.addEventListener('change',function(){ iskAll.jev=+this.value; iskFrissit(); });
  document.querySelectorAll('.jovolista li').forEach(function(li){ li.addEventListener('click',function(){ var x=jovoTelep().filter(function(y){ return y.k===li.dataset.k && y.t===li.dataset.t; })[0]; if (!x) return; map.flyTo({center:x.ll,zoom:Math.max(map.getZoom(),12.5),duration:1200}); setTimeout(function(){ jovoPopup(x.k,x.t); },900); }); });
  var se=$('#iskEv'); if (se) se.addEventListener('change',function(){ iskAll.ev=+this.value; iskFrissit(); });
  var so=$('#iskSor'); if (so) so.addEventListener('change',function(){ iskAll.sor=this.value; iskFrissit(); });
  document.querySelectorAll('.isklista li[data-i]').forEach(function(li){ li.addEventListener('click',function(){ iskMutat(+li.dataset.i); }); });
  iskInfo();
}
function iskRangForras(k){
  var f=ISK.rang_forras&&ISK.rang_forras[k]&&ISK.rang_forras[k][iskAll.ev];
  return f==='min' ? ' Saját rangsor az Oktatási Minisztérium jelöltenkénti adataiból (data.gov.ro).' : f==='bp' ? ' Forrás: BacPlus (csak az általa közölt iskolák).' : '';
}
function szamT(x){ return x==null?'–':String(x).replace('.',','); }
function iskMutat(i){
  var ft=ISK.egysegek.features[i];
  map.flyTo({center:ft.geometry.coordinates,zoom:Math.max(map.getZoom(),13.5),duration:1200});
  setTimeout(function(){ popup.remove(); utPopup.setLngLat(ft.geometry.coordinates).setHTML(iskHtml(ft.properties)).addTo(map); },700);
}
function iskTablaBac(p){
  // hivatalos (minisztérium, jelöltszintű adatokból): [év, jelölt, vizsgázó, átment, átmenési %, átlag]; felvételi: BacPlus
  var felv={}; (p.bac||[]).forEach(function(r){ felv[r[0]]=r[2]; });
  var sorok = p.obac ? p.obac.map(function(r){ return [r[0],r[5],r[4],r[2],felv[r[0]],r[1],r[3]]; })
                     : p.bac.map(function(r){ return [r[0],r[1],r[5],r[4],r[2],null,null]; });
  return '<table class="isktab"><tr><th>Év</th><th>Átlag</th><th>Átment</th><th title="Megjelent vizsgázók (zárójelben: átment)">Vizsgázó</th><th title="Megyei hely az átlag szerint">Hely</th><th title="A felvételi átlaga (az utolsóként felvett diák), BacPlus">Felvételi</th></tr>'+
    sorok.slice().reverse().map(function(r){ var rh=p.rang_bac&&p.rang_bac[r[0]]; return '<tr><td>'+r[0]+'</td><td><b>'+szamT(r[1])+'</b></td><td>'+(r[2]!=null?szamT(r[2])+'%':'–')+'</td><td>'+(r[3]!=null?r[3]+(r[6]!=null?' <small>('+r[6]+')</small>':''):'–')+'</td><td>'+(rh?rh+'.':'–')+'</td><td>'+szamT(r[4])+'</td></tr>'; }).join('')+'</table>';
}
function iskTablaEn(p){
  // hivatalos: [év, jelölt, vizsgázó, átlag, 5 fölötti %, román, anyanyelv, matek]
  var sorok = p.oen ? p.oen.map(function(r){ return [r[0],r[3],r[5],r[7],r[6],r[4],r[2]]; })
                    : p.en.map(function(r){ return [r[0],r[1],r[3],r[4],r[5],null,r[7]]; });
  return '<table class="isktab"><tr><th>Év</th><th>Átlag</th><th>Román</th><th>Matek</th><th>Anyany.</th><th title="Hány százalékuk ért el legalább 5-ös átlagot">≥5</th><th>Vizsgázó</th><th title="Megyei hely az átlag szerint">Hely</th></tr>'+
    sorok.slice().reverse().map(function(r){ var rh=p.rang_en&&p.rang_en[r[0]]; return '<tr><td>'+r[0]+'</td><td><b>'+szamT(r[1])+'</b></td><td>'+szamT(r[2])+'</td><td>'+szamT(r[3])+'</td><td>'+szamT(r[4])+'</td><td>'+(r[5]!=null?szamT(Math.round(r[5]))+'%':'–')+'</td><td>'+(r[6]!=null?r[6]:'–')+'</td><td>'+(rh?rh+'.':'–')+'</td></tr>'; }).join('')+'</table>';
}
function iskHtml(p){
  var o='<div class="utp"><b class="c"><i style="display:inline-block;width:11px;height:11px;border-radius:50%;background:'+(ISK_SZIN[p.sz]||'#aaa')+';margin-right:5px"></i>'+esc(p.n)+'</b>';
  if (p.r) o+='<div class="meta">'+esc(p.r)+'</div>';
  o+='<div class="meta">'+esc(ISK_NEV[p.sz]||'')+(p.sz2==='alt'?' (általános iskolai osztályokkal)':'')+' · '+esc(p.t)+(p.k&&p.k!==p.t?', '+esc(p.k)+' község':'')+'</div>';
  if (p.st==='PJ') { var tag=ISK.f.filter(function(q){ return q.pj===p.i; }); o+='<div>Önálló intézmény'+(tag.length?', '+tag.length+' tagintézménnyel: '+tag.map(function(q){ return esc(q.n)+' ('+esc(q.t)+')'; }).join(', '):'')+'.</div>'; }
  else if (p.st==='AR' && p.pj!=null) o+='<div>Tagintézmény, anyaiskolája: <b>'+esc(ISK.f[p.pj].n)+'</b> ('+esc(ISK.f[p.pj].t)+').</div>';
  if (p.cim) o+='<div class="meta">📍 '+esc(p.cim)+'</div>';
  var hx=helyiEgyseg(p); if (hx) o+='<div>Óvodás '+hx[0]+'-ben: <b>'+hx[1].ossz+'</b> <span class="meta">(az iskola SIIIR-listája szerint)</span></div>';
  if (p.ny || p.n25) o+='<div class="meta">'+(p.ny?'Tannyelv: <b>'+ISK_NY[p.ny]+'</b>':'')+(p.n25?(p.ny?' · ':'')+tv2(ISK.lEv)+': '+['bol','ovo','ele','alt','lic','pro','post'].filter(function(k){ return p.n25[k]; }).map(function(k){ return {bol:'bölcsőde',ovo:'óvoda',ele:'elemi',alt:'felső tagozat',lic:'líceum',pro:'szakiskola',post:'posztliceális'}[k]+' '+p.n25[k]; }).join(', '):'')+'</div>';
  if (p.l) o+='<div style="font-weight:600;margin-top:6px">👧 Beíratott gyerekek, tanulók ebben az épületben (SIIIR)</div>'+iskSor(p.l);
  if (p.lpj && p.lpj.length) o+='<div class="meta">Az egész intézmény a tagintézményekkel: '+iskSor(p.lpj,true)+'</div>';
  if (p.uj) o+='<div class="meta">A 2021-es hivatalos listában nem szerepelt ezen a néven (új vagy átnevezett intézmény).</div>';
  if (p.megj) o+='<div style="margin:4px 0">'+esc(p.megj)+'</div>';
  if (p.fh) o+='<div>Férőhely: <b>'+p.fh+'</b></div>';
  if ((p.sz==='ovo'||p.sz==='bol') && p.k) o+=iskUtan(p.k,true);
  if (p.hallg) o+='<div>'+(p.sz==='bol'?'Beíratott gyerekek a községben (INS TEMPO): ':'Hallgatók: ')+p.hallg.map(function(x){ return '<b>'+szam(x[1])+'</b> ('+x[0]+(p.sz==='bol'?'':'/'+String(x[0]+1).slice(2))+')'; }).join(', ')+'</div>';
  if (p.obac||p.bac) o+='<div style="font-weight:600;margin-top:6px">🎓 Érettségi (nyári vizsgaidőszak) és felvételi</div>'+iskTablaBac(p);
  if (p.spec) o+='<div class="meta">Felvételi '+(p.bac?p.bac[p.bac.length-1][0]:'')+', szakonként (utolsó felvett átlaga, felvettek): '+p.spec.map(function(x){ return esc(x[0])+': '+szamT(x[1])+' ('+x[2]+')'; }).join('; ')+'</div>';
  var fh=iskFelvHonnan(p.i); if (fh) o+=fh;
  if (p.oen||p.en) o+='<div style="font-weight:600;margin-top:6px">📝 Képességvizsga (VIII. osztály)</div>'+iskTablaEn(p);
  var fv=iskFelvHova([p.i],5); if (fv) o+='<div style="font-weight:600;margin-top:6px">🎒 Hova kerültek a nyolcadikosai ('+ISK.felv.evek[ISK.felv.evek.length-1]+', líceumi felvételi)</div>'+fv;
  if (p.obac||p.oen) o+='<div class="meta">Vizsgaeredmények: Oktatási Minisztérium, jelöltenkénti adatok (data.gov.ro), saját összesítés; az átlag a megjelent vizsgázóké.</div>';
  if (!p.obac && !p.bac && !p.oen && !p.en && (p.sz==='alt'||p.sz==='lic')) o+='<div class="meta">Ehhez az egységhez nincs külön vizsgaeredmény (a vizsgázók rendszerint az anyaiskolánál szerepelnek).</div>';
  o+='<div class="meta" style="margin-top:6px">Hely: '+ISK_HELY[p.h]+'.'+(p.bp?' <a href="https://bacplus.ro/i/'+esc(p.bp)+'" target="_blank" rel="noopener" style="color:var(--acc)">BacPlus-oldal →</a>':'')+(p.forras?' <a href="'+esc(p.forras)+'" target="_blank" rel="noopener" style="color:var(--acc)">Forrás →</a>':'')+'</div>';
  return o+'</div>';
}
/* Óvodai utánpótlás (INS TEMPO POP107D: 0–6 évesek lakcím szerint jan. 1-jén; POP201D: születések az anya lakhelye szerint).
   Aki jan. 1-jén a évesen van a nyilvántartásban, az (Y−1−a)-ben született, és (Y+2−a) őszén lesz 3 éves: akkor kezdhet óvodát. */
function iskUtan(kozseg,rovid){
  var U=ISK.utan, k=U&&U.kozseg[kozseg]; if (!k) return '';
  var Y=U.kor_ev, tv=function(e){ return e+'/'+String(e+1).slice(2); }, sz=function(v){ return v==null?'–':szam(v); };
  var uj=[2,1,0].map(function(a){ return [Y+2-a,k.kor[a],Y-1-a]; });
  if (rovid) return '<div style="font-weight:600;margin-top:6px">🧒 Várható új óvodások a községben</div><div>'+uj.map(function(x){ return tv(x[0])+': <b>'+sz(x[1])+'</b>'; }).join(' · ')+'</div><div class="meta">Lakcím szerint, INS TEMPO ('+Y+'. jan. 1.). Részletek a községkártyán.</div>';
  var j=U.szul_evek.indexOf(Y-3), szul23=j>=0?k.szul[j]:null, marad=szul23&&k.kor[2]!=null?Math.round(k.kor[2]/szul23*100):null;
  var ovkor=[3,4,5].reduce(function(s,a){ return s+(k.kor[a]||0); },0);
  var K=ISK.kozseg&&ISK.kozseg[kozseg], ov=K&&K.szint['Óvoda'], ovE=ov&&K.evek[K.evek.length-1], ovN=ov&&ov[ov.length-1];
  var o='<h4>🧒 Óvodai utánpótlás</h4><table class="isktab"><tr><th>Tanév</th><th>Új óvodás</th><th>Született</th></tr>'+
    uj.map(function(x){ return '<tr><td>'+tv(x[0])+'</td><td><b>'+sz(x[1])+'</b></td><td>'+x[2]+'</td></tr>'; }).join('')+'</table>';
  o+='<div class="nepkat" style="margin-top:4px"><span>Most óvodás korú (3–5 évesek): <b>'+szam(ovkor)+'</b></span>'+
    (ov?'<span>Beíratott óvodás a községben ('+tv(ovE)+'): <b>'+sz(ovN)+'</b></span>':'')+
    '<span>Előkészítő osztályba '+Y+' őszén (5 évesek): <b>'+sz(k.kor[5])+'</b></span>'+
    (marad!=null?'<span title="A '+(Y-3)+'-ban itt lakó anyáktól született gyerekek közül hány van ma is ide bejelentve. 100% fölött: beköltözés, alatta: elköltözés.">Helyben maradt a '+(Y-3)+'-as évjáratból: <b>'+marad+'%</b></span>':'')+'</div>';
  o+='<div style="overflow-x:auto"><table class="isktab" style="white-space:nowrap"><tr><th>Született</th>'+U.szul_evek.map(function(e){ return '<th>'+e+'</th>'; }).join('')+'</tr><tr><td>fő</td>'+k.szul.map(function(v){ return '<td>'+sz(v)+'</td>'; }).join('')+'</tr></table></div>';
  o+='<p class="hint" style="color:var(--ink)">Új óvodás: a '+Y+'. január 1-jén ide bejelentett 2, 1 és 0 évesek, vagyis akik az adott ősszel lesznek 3 évesek. Lakcím szerint, nem a tényleges lakóhely szerint; a falvakra külön nincs adat. Születések: az anya lakhelye szerint (a '+U.szul_evek[U.szul_evek.length-1]+'-ös adat félvégleges). Forrás: INS TEMPO, POP107D és POP201D.</p>';
  return o;
}
function iskSor(l,rovid){
  var v=l.map(function(x){ return x[1]; }), mx=Math.max.apply(null,v)||1, w=Math.min(300,l.length*26);
  var sv='<svg width="'+w+'" height="34" style="display:block;margin:2px 0" aria-hidden="true">'+l.map(function(x,j){ var h=Math.round(x[1]/mx*24); return '<rect x="'+(j*w/l.length+2)+'" y="'+(26-h)+'" width="'+(w/l.length-4)+'" height="'+h+'" fill="#4dabf7"><title>'+x[0]+'/'+String(x[0]+1).slice(2)+': '+x[1]+'</title></rect>'; }).join('')+'<text x="0" y="34" font-size="9" fill="currentColor">'+l[0][0]+'</text><text x="'+(w-24)+'" y="34" font-size="9" fill="currentColor">'+l[l.length-1][0]+'</text></svg>';
  var a=l[0], b=l[l.length-1];
  return (rovid?'':sv)+'<span>'+a[0]+'/'+String(a[0]+1).slice(2)+': <b>'+szam(a[1])+'</b> → '+b[0]+'/'+String(b[0]+1).slice(2)+': <b>'+szam(b[1])+'</b>'+(a[1]?' ('+(b[1]>=a[1]?'+':'−')+Math.abs(Math.round((b[1]-a[1])/a[1]*100))+'%)':'')+'</span>';
}
function iskKattint(box){
  if (map.getLayer('isk-tag') && map.getLayoutProperty('isk-tag','visibility')==='visible') {
    var fg=map.queryRenderedFeatures(box,{layers:['isk-tag','isk-tag-szoveg']}); if (fg.length) { tagPopup(fg[0].properties.k,fg[0].properties.t); return true; } return false; }
  if (map.getLayer('isk-tny') && map.getLayoutProperty('isk-tny','visibility')==='visible') {
    var ft=map.queryRenderedFeatures(box,{layers:['isk-tny','isk-tny-szoveg']}); if (ft.length) { tnyPopup(ft[0].properties.k,ft[0].properties.t); return true; } return false; }
  if (map.getLayer('isk-bejar') && map.getLayoutProperty('isk-bejar','visibility')==='visible') {
    var fb=map.queryRenderedFeatures(box,{layers:['isk-bejar','isk-bejar-szoveg']}); if (fb.length) { bejPopup(fb[0].properties.k,fb[0].properties.t); return true; } return false; }
  if (map.getLayer('isk-vesz') && map.getLayoutProperty('isk-vesz','visibility')==='visible') {
    var fv=map.queryRenderedFeatures(box,{layers:['isk-vesz','isk-vesz-szoveg']}); if (fv.length) { veszPopup(fv[0].properties.k,fv[0].properties.t); return true; } return false; }
  if (map.getLayer('isk-jovo') && map.getLayoutProperty('isk-jovo','visibility')==='visible') {
    var fj=map.queryRenderedFeatures(box,{layers:['isk-jovo','isk-jovo-szoveg']}); if (fj.length) { jovoPopup(fj[0].properties.k,fj[0].properties.t); return true; } return false; }
  if (map.getLayer('isk-evf') && map.getLayoutProperty('isk-evf','visibility')==='visible') {
    var fe=map.queryRenderedFeatures(box,{layers:['isk-evf','isk-evf-szoveg']}); if (fe.length) { iskEvfPopup(fe[0].properties.k,fe[0].properties.t); return true; } return false; }
  if (map.getLayer('isk-falu') && map.getLayoutProperty('isk-falu','visibility')==='visible') {
    var ff=map.queryRenderedFeatures(box,{layers:['isk-falu','isk-falu-betu']});
    if (ff.length) { var q=ff[0].properties, fx=iskFalvak().geo.features.filter(function(g){ return g.properties.k===q.k && g.properties.n===q.n; })[0]; if (fx) { iskFaluPopup(fx); return true; } }
    return false;
  }
  if (!map.getLayer('isk-pont') || map.getLayoutProperty('isk-pont','visibility')!=='visible') return false;
  var f=map.queryRenderedFeatures(box,{layers:['isk-pont']}); if (!f.length) return false;
  var p=ISK.f[f[0].properties.i];
  popup.remove(); utPopup.setLngLat(ISK.egysegek.features[p.i].geometry.coordinates).setHTML(iskHtml(p)).addTo(map); return true;
}
var ISK_VALT_ST=[-50,'#b2182b',-25,'#ef8a62',-8,'#fddbc7',0,'#f7f7f7',8,'#d1e5f0',25,'#67a9cf',50,'#2166ac'];
function iskLetszAllit(){
  var M=ISK.megye, E=M.evek, j1=E.length-1, h=iskAll.lsz;
  if (!M.szint[h]) h=iskAll.lsz='Összesen';
  var j0=E.indexOf(iskAll.l0); if (j0<0) j0=0;
  // a választott kezdőévben nincs adat (pl. bölcsőde 2016 előtt): az első év, amikor van
  while (j0<j1 && M.szint[h][j0]==null) j0++;
  var e0=E[j0], e1=E[j1];
  kozsegek.forEach(function(f){ var K=ISK.kozseg[f.properties.nev_hu], v=null;
    if (K && K.szint[h]) { var a=K.szint[h][j0], b=K.szint[h][j1]; if (a && b!=null) v=Math.round((b-a)/a*1000)/10; }
    map.setFeatureState({source:'kozsegek',id:f.properties.id},{isk_valt:v}); });
  map.setPaintProperty('isk-kozseg','fill-color',['case',['==',['feature-state','isk_valt'],null],'#cfcfcf',['interpolate',['linear'],['feature-state','isk_valt']].concat(ISK_VALT_ST)]);
  var a=M.szint[h][j0], b=M.szint[h][j1];
  var va='<label>Szint: <select id="iskLsz">'+Object.keys(M.szint).map(function(k){ return '<option'+(k===h?' selected':'')+'>'+k+'</option>'; }).join('')+'</select></label>'+
    '<label>Ettől: <select id="iskL0">'+[1995,2000,2005,2010,2015,2020].map(function(e){ return '<option'+(e===iskAll.l0?' selected':'')+'>'+e+'</option>'; }).join('')+'</select></label>';
  var csop=({'Összesen':'beíratott gyerekek, diákok és hallgatók','Bölcsőde':'bölcsődés gyerekek','Óvoda':'óvodások','Elemi (I–IV.)':'elemisták (előkészítő–IV. osztály)','Általános (V–VIII.)':'felső tagozatosok (V–VIII. osztály)','Líceum':'líceumi diákok','Szakiskola':'szakiskolai diákok','Posztliceális':'posztliceális diákok','Egyetem':'egyetemi hallgatók'}[h]||h); var sz='Hány százalékkal változott '+(/^[aáeéiíoóöőuúüű]/i.test(csop)?'az ':'a ')+csop+' száma '+e0+' és '+e1+' között, községenként (a tanintézmény helye szerint, nem a lakóhely szerint). A megyében: '+szam(a)+' → '+szam(b)+' fő ('+(b>=a?'+':'−')+szam(Math.abs(Math.round((b-a)/a*1000)/10))+'%). Kattints egy községre: a kártyán az idősor.';
  var st=ISK_VALT_ST, stops=[]; for (var i=0;i<st.length;i+=2) stops.push(st[i+1]+' '+Math.round((st[i]-st[0])/(st[st.length-2]-st[0])*100)+'%');
  var ex='<div class="hojm"><div class="sav" style="background:linear-gradient(90deg,'+stops.join(',')+')"></div><div class="sk"><span>−50%</span><span>0</span><span>+50%</span></div></div><div class="nepkat"><span><i style="background:#cfcfcf"></i>nincs adat, ill. ekkor még nem volt ilyen iskola</span></div>';
  ex+='<div style="font-size:13px;font-weight:600;margin-top:8px">A megye diáklétszáma szintenként (INS TEMPO, SCL103D)</div>'+iskIdosor(M)+
    '<p class="hint" style="color:var(--ink)">Figyeld meg: 2012-ben az elemi iskolában ugrás van, mert akkor került az előkészítő osztály az óvodából az iskolába. A 2002–2004-ben önállóvá vált községeknek (pl. Csíkszentimre, Máréfalva) korábbról nincs adatuk.</p>';
  return {va:va,sz:sz,ex:ex};
}
function iskLetszMegye(){
  var M=ISK.megye; if (!M) return '';
  return '<div style="font-size:13px;font-weight:600;margin-top:8px">A megye diáklétszáma szintenként (INS TEMPO)</div>'+iskIdosor(M);
}
function iskIdosor(S){
  // S: {evek:[...], szint:{nev:[...]}}
  var o='<div style="overflow-x:auto"><table class="isktab" style="white-space:nowrap"><tr><th>Év</th>'+Object.keys(S.szint).map(function(k){ return '<th>'+esc(k)+'</th>'; }).join('')+'</tr>';
  S.evek.forEach(function(ev,j){ if (j%3!==0 && j!==S.evek.length-1) return;
    o+='<tr><td>'+ev+'</td>'+Object.keys(S.szint).map(function(k){ var v=S.szint[k][j]; return '<td>'+(v==null?'–':szam(v))+'</td>'; }).join('')+'</tr>'; });
  return o+'</table></div>';
}
// Községi színezés: óvodák és képességvizsga
var ISK_ARANY_ST=[40,'#b2182b',70,'#ef8a62',90,'#fddbc7',100,'#f7f7f7',110,'#d1e5f0',130,'#67a9cf',160,'#2166ac'];
var ISK_EN_ST=[4.5,'#c92a2a',5.5,'#f08c00',6.5,'#fcc419',7.5,'#69db7c',8.5,'#2b8a3e'], ISK_P5_ST=[40,'#c92a2a',55,'#f08c00',70,'#fcc419',85,'#69db7c',100,'#2b8a3e'];
function iskSkalaJm(st,jel,szurke){
  var stops=[]; for (var i=0;i<st.length;i+=2) stops.push(st[i+1]+' '+Math.round((st[i]-st[0])/(st[st.length-2]-st[0])*100)+'%');
  var f=function(v){ return szamT(v)+jel; };
  return '<div class="hojm"><div class="sav" style="background:linear-gradient(90deg,'+stops.join(',')+')"></div><div class="sk"><span>'+f(st[0])+'</span><span>'+f(st[Math.floor(st.length/4)*2])+'</span><span>'+f(st[st.length-2])+'</span></div></div><div class="nepkat"><span><i style="background:#cfcfcf"></i>'+esc(szurke||'nincs adat')+'</span></div>';
}
function elojel(v){ return v==null?'–':(v>0?'+':v<0?'−':'±')+szamT(Math.abs(v)); }
function iskKozsegLista(lista,fmt,cim){
  return '<div style="font-size:13px;font-weight:600;margin-top:8px">'+esc(cim||'Községek sorrendben')+' (kattints rá)</div><ol class="isklista iskklista">'+lista.map(function(x,j){
    return '<li data-k="'+esc(x[0])+'"><b class="h">'+(j+1)+'.</b><span>'+esc(x[0])+'</span><span class="e"><b>'+fmt(x[1])+'</b>'+(x[2]!=null?'<small>'+x[2]+'</small>':'')+'</span></li>'; }).join('')+'</ol>';
}
function iskOvodAllit(){
  var al=iskAll.ov, U=ISK.utan, Y=U?U.kor_ev:2026, st=al==='ar'?ISK_ARANY_ST:ISK_VALT_ST, lista=[];
  kozsegek.forEach(function(f){ var nev=f.properties.nev_hu, r=iskOvodMut(nev), v=r[al]; if (v===undefined) v=null;
    map.setFeatureState({source:'kozsegek',id:f.properties.id},{isk_ov:v}); if (v!=null) lista.push([nev,v,al==='ar'?r.ovN+' / '+r.kor35:al==='ut'?r.uj[0]+' → '+r.uj[2]:null]); });
  map.setPaintProperty('isk-kozseg','fill-color',['case',['==',['feature-state','isk_ov'],null],'#cfcfcf',['interpolate',['linear'],['feature-state','isk_ov']].concat(st)]);
  var M=iskOvodMut(null);
  var va='<label>Mutató: <select id="iskOvAl">'+[['ar','Óvodába járók aránya'],['ut','Várható új óvodások'],['szul','Születések'],['valt','Óvodások 2015 óta']].map(function(x){ return '<option value="'+x[0]+'"'+(x[0]===al?' selected':'')+'>'+x[1]+'</option>'; }).join('')+'</select></label>';
  var sz={ar:'Hány gyerek jár óvodába a községben ('+tv2(M.ovE)+', INS TEMPO) 100 óvodás korú, 3–5 éves helyi lakosra ('+Y+'. jan. 1., lakcím szerint). 100 fölött: más községekből is ide hozzák a gyerekeket (város, nagyobb falu); jóval 100 alatt: sokan máshová járnak óvodába, vagy a bejelentett gyerekek egy része nem itt (pl. külföldön) él. A megyében: '+M.ar+'.',
    ut:'Hány százalékkal több (kék) vagy kevesebb (piros) új óvodás várható '+tv2(Y+2)+' őszén, mint '+tv2(Y)+' őszén: a '+Y+'. január 1-jén itt bejelentett 0 évesek a 2 évesekhez mérve. A megyében: '+szam(M.uj[0])+' → '+szam(M.uj[2])+' ('+elojel(M.ut)+'%).',
    szul:'Hány százalékkal változott a születések száma: 2023–2025 együtt a 2017–2019-es évekhez mérve (az anya lakhelye szerint, INS TEMPO POP201D). A megyében: '+elojel(M.szul)+'%.',
    valt:'Hány százalékkal változott az óvodások száma 2015/16 és '+tv2(M.ovE)+' között (a tanintézmény helye szerint, INS TEMPO SCL103D). A megyében: '+szam(M.ov0)+' → '+szam(M.ovN)+' ('+elojel(M.valt)+'%).'}[al];
  lista.sort(function(a,b){ return b[1]-a[1]; });
  var fmt=al==='ar'?function(v){ return v+'%'; }:function(v){ return elojel(v)+'%'; };
  var ex=(al==='ar'?iskSkalaJm(st,'%','nincs adat'):iskSkalaJm(st,'%','nincs adat'))+iskKozsegLista(lista,fmt);
  ex+='<p class="hint" style="color:var(--ink)">A községkártyán (kattints egy községre) évjáratonként is látszik, hány gyerek született és hányan laknak ma is a községben. A falvakra külön nincs ilyen adat.</p>';
  return {va:va,sz:sz,ex:ex};
}
function iskEnkEvek(){ var ev=ISK.evek.en, k=iskAll.ek; if (k==='3') return ev.slice(-3); if (k==='5') return ev.slice(-5); return [+k]; }
var ISK_EN_MUT=[['atl','vizsgaátlag'],['p5','legalább 5-ös átlag aránya'],['ro','román nyelv és irodalom'],['ma','matematika'],['an','anyanyelv (magyar)']];
function iskEnkAllit(){
  var ev=ISK.evek.en, evek=iskEnkEvek(), km=iskAll.em, st=km==='p5'?ISK_P5_ST:ISK_EN_ST, lista=[], j=km==='p5'?0:2;
  kozsegek.forEach(function(f){ var nev=f.properties.nev_hu, V=iskVizsga(nev), r=V?vkIdoszak(V.en,evek,km):{v:null,n:0}, v=r.n>=5&&r.v!=null?iskKerek(r.v,j):null;
    map.setFeatureState({source:'kozsegek',id:f.properties.id},{isk_en:v}); if (v!=null) lista.push([nev,v,r.n+' vizsgázó']); });
  map.setPaintProperty('isk-kozseg','fill-color',['case',['==',['feature-state','isk_en'],null],'#cfcfcf',['interpolate',['linear'],['feature-state','isk_en']].concat(st)]);
  var M=vkIdoszak(iskVizsga(null).en,evek,km), idoszak=evek.length>1?evek[0]+'–'+evek[evek.length-1]:String(evek[0]);
  var va='<label>Időszak: <select id="iskEk"><option value="3"'+(iskAll.ek==='3'?' selected':'')+'>utolsó 3 év ('+ev.slice(-3)[0]+'–'+ev[ev.length-1]+')</option><option value="5"'+(iskAll.ek==='5'?' selected':'')+'>utolsó 5 év ('+ev.slice(-5)[0]+'–'+ev[ev.length-1]+')</option>'+
    ev.slice().reverse().map(function(e){ return '<option value="'+e+'"'+(iskAll.ek===String(e)?' selected':'')+'>'+e+'</option>'; }).join('')+'</select></label>'+
    '<label>Mutató: <select id="iskEm">'+ISK_EN_MUT.map(function(x){ return '<option value="'+x[0]+'"'+(x[0]===km?' selected':'')+'>'+x[1]+'</option>'; }).join('')+'</select></label>';
  var mn=ISK_EN_MUT.filter(function(x){ return x[0]===km; })[0][1];
  var sz='Képességvizsga (Evaluare Națională, VIII. osztály) községenként, '+idoszak+': a község összes iskolájának megjelent vizsgázói együtt. Mutató: '+mn+(km==='p5'?' (hány százalékuk ért el legalább 5-ös vizsgaátlagot)':km==='an'?' (csak a magyar tannyelvű osztályokban)':'')+'. A megyében: '+(M.v!=null?szamT(iskKerek(M.v,j))+(km==='p5'?'%':''):'–')+'. A kis falusi iskolákban évente csak néhány nyolcadikos vizsgázik, egy-egy év sokat ingadozhat: ezért alapból a legutóbbi 3 év együtt látszik. Kattints egy községre: a kártyán az idősor.';
  lista.sort(function(a,b){ return b[1]-a[1]; });
  var ex=iskSkalaJm(st,km==='p5'?'%':'','nincs felső tagozat, vagy 5-nél kevesebb vizsgázó')+iskKozsegLista(lista,function(v){ return szamT(v)+(km==='p5'?'%':''); });
  return {va:va,sz:sz,ex:ex};
}
/* ---------- Líceumi felvételi: hova mennek tovább a nyolcadikosok (admitere.edu.ro, számítógépes elosztás) ---------- */
var FELV_SZIN=['#339af0','#f06595','#495057','#fab005','#40c057'];
function iskKoord(i){ return ISK.egysegek.features[i].geometry.coordinates; }
function iskKm(a,b){ return tavolsag({lng:a[0],lat:a[1]},{lng:b[0],lat:b[1]})/1000; }
function iskFelvEvek(){ var F=ISK.felv; if (!F) return []; return iskAll.fe==='mind'?F.evek:[+(iskAll.fe||F.evek[F.evek.length-1])]; }
function iskFelvSorok(evek){ var F=ISK.felv; if (!F) return []; return F.s.filter(function(r){ return evek.indexOf(r[0])>=0; }); }
// Egy község (vagy iskolák) nyolcadikosainak mutatói: r = [év, honnan, hova, átlag×100, profil, nyelv, megye]
function iskFelvMut(sorok){
  var m={n:0,el:0,helyben:0,kulso:0,nincs:0,km:0,kmn:0,elm:0,prn:0,atl:0,atln:0,hova:{},prof:[0,0,0,0,0],ny:{h:0,r:0}};
  sorok.forEach(function(r){ m.n++;
    if (r[2]===-2) { m.nincs++; return; } m.el++;
    if (r[2]===-1) { m.kulso++; m.hova['m:'+r[6]]=(m.hova['m:'+r[6]]||0)+1; }
    else { var o=ISK.f[r[1]], d=ISK.f[r[2]]; if (o && d && o.k===d.k) m.helyben++; if (o) { m.km+=iskKm(iskKoord(r[1]),iskKoord(r[2])); m.kmn++; } m.hova[r[2]]=(m.hova[r[2]]||0)+1; }
    if (r[4]<5) { m.prof[r[4]]++; m.prn++; if (r[4]<2) m.elm++; }
    if (r[3]!=null) { m.atl+=r[3]/100; m.atln++; }
    if (r[5]) m.ny[r[5]]=(m.ny[r[5]]||0)+1; });
  m.tav=m.kmn?Math.round(m.km/m.kmn*10)/10:null; m.atlag=m.atln?Math.round(m.atl/m.atln*100)/100:null;
  m.elmA=m.prn?Math.round(m.elm/m.prn*100):null; m.helyA=m.el?Math.round(m.helyben/m.el*100):null;
  return m;
}
function iskFelvKozsegSorok(nev,evek){ return iskFelvSorok(evek).filter(function(r){ return r[1]>=0 && (!nev || ISK.f[r[1]].k===nev); }); }
// táblázat: hova kerültek (iskolák listája alapján)
function iskFelvHova(ids,max,evek){
  if (!ISK.felv) return ''; evek=evek||[ISK.felv.evek[ISK.felv.evek.length-1]];
  var sor=iskFelvSorok(evek).filter(function(r){ return ids.indexOf(r[1])>=0; }); if (!sor.length) return '';
  var m=iskFelvMut(sor), h=Object.keys(m.hova).map(function(k){ return [k,m.hova[k]]; }).sort(function(a,b){ return b[1]-a[1]; });
  var nev=function(k){ if (/^m:/.test(k)) return 'más megyében ('+k.slice(2)+')'; var d=ISK.f[+k]; return esc(d.n)+' <small>'+esc(d.t)+'</small>'; };
  var o='<table class="isktab iskfalu"><tr><th>Líceum</th><th class="sz">fő</th></tr>'+h.slice(0,max||8).map(function(x){ return '<tr><td>'+nev(x[0])+'</td><td class="sz">'+x[1]+'</td></tr>'; }).join('')+(h.length>(max||8)?'<tr><td colspan="2"><small>… és még '+(h.length-(max||8))+' líceum</small></td></tr>':'')+'</table>';
  return o+'<div class="meta">'+m.n+' jelölt'+(m.nincs?', '+m.nincs+' nem kapott helyet az 1. körben':'')+(m.atlag!=null?' · átlagos felvételi jegy: '+szamT(m.atlag):'')+'. Csak a líceumi (nappali) számítógépes elosztás; a szakiskolába (profesional, dual) jelentkezők nincsenek benne.</div>';
}
// líceum: honnan jöttek a kilencedikesek
function iskFelvHonnan(i){
  if (!ISK.felv) return ''; var ev=ISK.felv.evek[ISK.felv.evek.length-1], sor=iskFelvSorok([ev]).filter(function(r){ return r[2]===i; }); if (!sor.length) return '';
  var k={}; sor.forEach(function(r){ var x=r[1]>=0?ISK.f[r[1]].k:'más megye ('+r[6]+')'; k[x]=(k[x]||0)+1; });
  var l=Object.keys(k).map(function(x){ return [x,k[x]]; }).sort(function(a,b){ return b[1]-a[1]; });
  var hely=l.filter(function(x){ return x[0]===ISK.f[i].k; }).map(function(x){ return x[1]; })[0]||0;
  return '<div style="font-weight:600;margin-top:6px">🎒 Honnan jöttek a kilencedikesek ('+ev+', '+sor.length+' fő)</div><div>'+l.slice(0,10).map(function(x){ return esc(x[0])+': <b>'+x[1]+'</b>'; }).join(' · ')+(l.length>10?' · és még '+(l.length-10)+' helyről':'')+'</div><div class="meta">'+Math.round(hely/sor.length*100)+'% a líceum községéből, a többiek bejárók vagy kollégisták. Líceumi felvételi, számítógépes elosztás (admitere.edu.ro).</div>';
}
var FELV_ST={tav:[0,'#fff5eb',5,'#fdd0a2',10,'#fdae6b',20,'#f16913',35,'#8c2d04'],elm:[20,'#c92a2a',35,'#f08c00',50,'#fcc419',65,'#69db7c',80,'#2b8a3e'],atl:ISK_EN_ST,hely:[0,'#f7fbff',25,'#c6dbef',50,'#6baed6',75,'#2171b5',100,'#08306b']};
var FELV_MUT=[['tav','Milyen messze van a líceum? (km)'],['elm','Elméleti (reál, humán) osztályba jutók aránya'],['atl','Felvételi átlag'],['hely','Saját községében marad']];
function iskFelvAllit(){
  var F=ISK.felv; if (!F) return {va:'',sz:'A felvételi adatok nem töltődtek be.',ex:''};
  if (!iskAll.fe) iskAll.fe=String(F.evek[F.evek.length-1]); if (!iskAll.fa) iskAll.fa='tav';
  var evek=iskFelvEvek(), al=iskAll.fa, st=FELV_ST[al], lista=[];
  kozsegek.forEach(function(f){ var nev=f.properties.nev_hu, m=iskFelvMut(iskFelvKozsegSorok(nev,evek)), v=m.n>=5?{tav:m.tav,elm:m.elmA,atl:m.atlag,hely:m.helyA}[al]:null; if (v===undefined) v=null;
    map.setFeatureState({source:'kozsegek',id:f.properties.id},{isk_fv:v}); if (v!=null) lista.push([nev,v,m.n+' jelölt']); });
  map.setPaintProperty('isk-kozseg','fill-color',['case',['==',['feature-state','isk_fv'],null],'#cfcfcf',['interpolate',['linear'],['feature-state','isk_fv']].concat(st)]);
  var M=iskFelvMut(iskFelvKozsegSorok(null,evek)), ido=evek.length>1?evek.join(' és '):String(evek[0]);
  var va='<label>Év: <select id="iskFe">'+F.evek.slice().reverse().map(function(e){ return '<option value="'+e+'"'+(iskAll.fe===String(e)?' selected':'')+'>'+e+'</option>'; }).join('')+'<option value="mind"'+(iskAll.fe==='mind'?' selected':'')+'>'+F.evek.join(' + ')+'</option></select></label>'+
    '<label>Mutató: <select id="iskFa">'+FELV_MUT.map(function(x){ return '<option value="'+x[0]+'"'+(x[0]===al?' selected':'')+'>'+x[1]+'</option>'; }).join('')+'</select></label>';
  var sz={tav:'Átlagosan hány km-re (légvonalban) van a líceum, ahová a község nyolcadikosai bekerültek. A megyében: '+szamT(M.tav)+' km.',
    elm:'A felvett nyolcadikosok hány százaléka került elméleti (reál vagy humán) osztályba; a többiek műszaki, szolgáltatási vagy természeti erőforrás (mezőgazdaság, környezetvédelem) szakra. A megyében: '+M.elmA+'%.',
    atl:'A község nyolcadikosainak átlagos felvételi jegye (80% képességvizsga + 20% az V–VIII. osztály átlaga). A megyében: '+szamT(M.atlag)+'.',
    hely:'A felvett nyolcadikosok hány százaléka maradt a saját községében (ott van líceum). A megyében: '+M.helyA+'%.'}[al];
  sz='Líceumi felvételi '+ido+': '+szam(M.n)+' hargitai nyolcadikos, számítógépes elosztás (az 1. kör). '+sz+' A vonalak: '+(allapot.kozseg?esc(allapot.kozseg)+' iskoláiból melyik líceumba hányan kerültek.':'a községekből a líceumvárosokba (legalább 3 fő); válassz községet a részletekért.')+' Szürke: 5-nél kevesebb jelölt.';
  lista.sort(function(a,b){ return b[1]-a[1]; });
  var ex=iskSkalaJm(st,al==='tav'?' km':al==='atl'?'':'%','5-nél kevesebb jelölt')+iskKozsegLista(lista,function(v){ return szamT(v)+(al==='tav'?' km':al==='atl'?'':'%'); });
  ex+='<p class="hint" style="color:var(--ink)">Forrás: Oktatási Minisztérium, admitere.edu.ro (név nélküli, jelöltenkénti elosztás). A szakiskolába (profesional, dual) és a vizsga nélkül jelentkezők nincsenek benne. Más megyébe '+M.kulso+' hargitai nyolcadikos került, más megyékből '+iskFelvSorok(evek).filter(function(r){ return r[1]<0; }).length+' jött Hargitára.</p>';
  iskFelvVonalak();
  return {va:va,sz:sz,ex:ex};
}
function iskFelvVonalak(){
  var src=map.getSource('iskfelv'); if (!src || !ISK.felv) return;
  var evek=iskFelvEvek(), nev=allapot.kozseg, fe=[];
  if (iskAll.m!=='felv' || allapot.tema!=='isk') { src.setData({type:'FeatureCollection',features:[]}); return; }
  var kp=function(k){ var f=(falvakKozseg[k]||[])[0]; return f?f.geometry.coordinates:null; };
  var agg={};
  iskFelvKozsegSorok(nev,evek).forEach(function(r){ if (r[2]<0) return; var o=ISK.f[r[1]], d=ISK.f[r[2]];
    var k=nev?r[1]+'>'+r[2]:o.k+'>'+d.k+'|'+d.t; if (!nev && o.k===d.k) return;
    var x=agg[k]=agg[k]||{n:0,a:nev?iskKoord(r[1]):kp(o.k),b:nev?iskKoord(r[2]):((falvak.filter(function(f){ return f.properties.k===d.k && f.properties.n===d.t; })[0]||{geometry:{coordinates:iskKoord(r[2])}}).geometry.coordinates),c:nev?d.n:d.t}; x.n++; });
  var cel={};
  Object.keys(agg).forEach(function(k){ var x=agg[k]; if (!x.a || (!nev && x.n<3)) return;
    fe.push({type:'Feature',geometry:{type:'LineString',coordinates:[x.a,x.b]},properties:{n:x.n}});
    var ck=x.b.join(','); cel[ck]=cel[ck]||{n:0,b:x.b,c:x.c}; cel[ck].n+=x.n; });
  Object.keys(cel).forEach(function(k){ var c=cel[k]; fe.push({type:'Feature',geometry:{type:'Point',coordinates:c.b},properties:{n:c.n,c:c.c,t:nev?c.n+' · '+c.c:String(c.n)}}); });
  src.setData({type:'FeatureCollection',features:fe});
  // a kiválasztott községnél a térkép a célliceumokat is mutassa
  if (nev && fe.length && iskFelvVonalak.utolso!==nev) { iskFelvVonalak.utolso=nev;
    var bb=[180,90,-180,-90]; fe.forEach(function(f){ (f.geometry.type==='Point'?[f.geometry.coordinates]:f.geometry.coordinates).forEach(function(c){ bb=[Math.min(bb[0],c[0]),Math.min(bb[1],c[1]),Math.max(bb[2],c[0]),Math.max(bb[3],c[1])]; }); });
    var kb=bbox(kozsegNev[nev].geometry); bb=[Math.min(bb[0],kb[0][0]),Math.min(bb[1],kb[0][1]),Math.max(bb[2],kb[1][0]),Math.max(bb[3],kb[1][1])];
    setTimeout(function(){ map.fitBounds([[bb[0],bb[1]],[bb[2],bb[3]]],{padding:panelPadding(),maxZoom:12,duration:1200}); },1500); }
  if (!nev) iskFelvVonalak.utolso=null;
}
/* ---------- Hiányzó évfolyamok (SIIIR 2025/26, osztályonként): melyik faluban melyik évfolyamban nincs diák ---------- */
var EVF_NEV=['előkészítő','I.','II.','III.','IV.','V.','VI.','VII.','VIII.'], EVF_ROV=['0.','I.','II.','III.','IV.','V.','VI.','VII.','VIII.'];
function evfTartomany(h){ // [2,3,4,6] -> "II–IV., VI."
  var r=[], i=0; while (i<h.length) { var j=i; while (j+1<h.length && h[j+1]===h[j]+1) j++;
    var a=h[i]===0?'előkészítő':EVF_ROV[h[i]].replace('.',''), b=EVF_ROV[h[j]].replace('.','');
    r.push(i===j?(h[i]===0?'előkészítő':EVF_ROV[h[i]]):(a+'–'+b+'.')); i=j+1; }
  return r.join(', ');
}
function iskEvfFalvak(){
  if (ISK.evfF) return ISK.evfF;
  var F={};
  ISK.f.forEach(function(p){ if (!p.evf) return; var key=p.k+'|'+p.t, x=F[key]=F[key]||{k:p.k,t:p.t,e:[0,0,0,0,0,0,0,0,0],szim:{},isk:[]};
    p.evf.forEach(function(v,i){ x.e[i]+=v; }); (p.szim||[]).forEach(function(i){ x.szim[i]=1; }); x.isk.push(p); });
  var l=[];
  Object.keys(F).forEach(function(key){ var x=F[key], felso=x.e.slice(5).some(function(v){ return v>0; }), also=x.e.slice(0,5).some(function(v){ return v>0; });
    var cel=felso?9:also?5:0, h=[]; for (var i=0;i<cel;i++) if (!x.e[i]) h.push(i);
    var fv=falvak.filter(function(f){ return f.properties.k===x.k && f.properties.n===x.t; })[0];
    x.hiany=h; x.felso=felso; x.ll=fv?fv.geometry.coordinates:iskKoord(x.isk[0].i); x.n=x.e.reduce(function(a,b){ return a+b; },0); l.push(x); });
  ISK.evfF=l; return l;
}
function iskEvfGeo(){
  return {type:'FeatureCollection',features:iskEvfFalvak().filter(function(x){ return x.hiany.length; }).map(function(x){
    return {type:'Feature',geometry:{type:'Point',coordinates:x.ll},properties:{k:x.k,t:x.t,db:x.hiany.length,szoveg:'hiányzik: '+evfTartomany(x.hiany)}}; })};
}
function iskEvfTabla(x){
  return '<table class="isktab evftab"><tr><th></th>'+EVF_ROV.map(function(r){ return '<th>'+r.replace('.','')+'</th>'; }).join('')+'</tr><tr><td>fő</td>'+x.e.map(function(v,i){ var cel=x.felso?9:5;
    return '<td class="'+(i<cel&&!v?'evf0':'')+(x.szim[i]?' evfsz':'')+'">'+(i<cel||v?v:'·')+'</td>'; }).join('')+'</tr></table>';
}
function iskEvfHtml(k,t){
  var x=iskEvfFalvak().filter(function(y){ return y.k===k && y.t===t; })[0]; if (!x) return '';
  var o='<div class="utp"><b class="c">'+esc(t)+'</b><div class="meta">'+(t!==k?esc(k)+' · ':'')+'Évfolyamok a '+tv2(ISK.lEv)+'-os tanévben (SIIIR), a település összes iskolájában</div>';
  o+=(x.hiany.length?'<div><b>Hiányzó évfolyam: '+evfTartomany(x.hiany)+'</b></div>':'<div>Minden évfolyamban van diák.</div>')+iskEvfTabla(x);
  var sz=Object.keys(x.szim).map(Number).sort(function(a,b){ return a-b; });
  if (sz.length) o+='<div class="meta">Összevont (szimultán) osztályban tanul: '+evfTartomany(sz)+' (sárga). </div>';
  o+='<div class="meta">Iskolák: '+x.isk.map(function(p){ return esc(p.n); }).join(', ')+'. Ha egy évfolyamban nincs diák, attól az iskola nem szűnik meg: abban az évben nem volt ilyen korú gyerek, vagy egy szomszédos faluba (az anyaiskolába) járnak.</div>';
  return o+'</div>';
}
function iskEvfAllit(){
  var l=iskEvfFalvak(), h=l.filter(function(x){ return x.hiany.length; }), db=[0,0,0,0,0,0,0,0,0];
  h.forEach(function(x){ x.hiany.forEach(function(i){ db[i]++; }); });
  var src=map.getSource('iskevf'); if (src) src.setData(iskEvfGeo());
  var sz='Hiányzó évfolyamok: azok a települések, ahol az iskolában (vagy iskolákban) a '+tv2(ISK.lEv)+'-os tanévben valamelyik évfolyamban nincs egy diák sem. Ahol van felső tagozat, ott az előkészítőtől a VIII. osztályig, ahol csak elemi, ott az előkészítőtől a IV. osztályig nézzük. '+l.length+' iskolás településből '+h.length+' ilyen. A kör fölött: melyik évfolyam hiányzik. Kattints rá: osztályonkénti létszám, összevont osztályok.';
  var ex='<div class="evfdb">'+db.map(function(v,i){ return '<span>'+EVF_NEV[i]+'<b>'+v+'</b></span>'; }).join('')+'</div><div class="meta" style="color:var(--mut);font-size:12px">Hány településen hiányzik az adott évfolyam.</div>';
  h.sort(function(a,b){ return b.hiany.length-a.hiany.length || a.t.localeCompare(b.t,'hu'); });
  ex+='<ol class="isklista evflista">'+h.map(function(x,j){ return '<li data-k="'+esc(x.k)+'" data-t="'+esc(x.t)+'"><b class="h">'+(j+1)+'.</b><span>'+esc(x.t)+'<small>'+(x.t!==x.k?esc(x.k)+' · ':'')+x.n+' diák</small></span><span class="e"><b>'+evfTartomany(x.hiany)+'</b></span></li>'; }).join('')+'</ol>';
  ex+='<p class="hint" style="color:var(--ink)">Forrás: Oktatási Minisztérium, SIIIR, beíratott tanulók osztályonként 2025/26 (data.gov.ro). Csak a tömegoktatás, a speciális osztályok nélkül.</p>';
  return {va:'',sz:sz,ex:ex};
}
function iskEvfPopup(k,t){
  var x=iskEvfFalvak().filter(function(y){ return y.k===k && y.t===t; })[0]; if (!x) return;
  popup.remove(); utPopup.setLngLat(x.ll).setHTML(iskEvfHtml(k,t)).addTo(map);
}
/* ---------- Ki jár majd iskolába? Előrejelzés 2026/27–2031/32 (évjárat-továbbvezetés, web/adat/jovo.js) ---------- */
var JOVO_MUT=[['el','Elemi tagozat (előkészítő–IV.)',0,5,'elemi tagozat (előkészítő–IV.)'],['fe','Felső tagozat (V–VIII.)',5,9,'felső tagozat (V–VIII.)'],['p','Előkészítősök',0,1,'előkészítősök'],['v','Ötödikesek',5,6,'ötödikesek'],['ossz','Előkészítő–VIII. együtt',0,9,'előkészítő–VIII. együtt']];
// egészre kerekítés úgy, hogy az évfolyamok összege a kerekített összeg legyen (legnagyobb maradék)
function jovoKerek(v){ var o=v.map(Math.floor), c=Math.round(v.reduce(function(a,b){ return a+b; },0))-o.reduce(function(a,b){ return a+b; },0), r=v.map(function(x,i){ return [x-Math.floor(x),i]; }).sort(function(a,b){ return b[0]-a[0]; }); for (var j=0;j<c&&j<r.length;j++) o[r[j][1]]++; return o; }
function jovoMut(m){ return JOVO_MUT.filter(function(x){ return x[0]===m; })[0]||JOVO_MUT[0]; }
function jovoSzint(m){ return (m==='p'||m==='el')?jovoMut('el'):(m==='v'||m==='fe')?jovoMut('fe'):jovoMut('ossz'); } // a település köreihez: a teljes tagozat
function jovoOsszeg(v,mu){ var s=0; for (var g=mu[2];g<mu[3];g++) s+=v[g]||0; return s; }
function jovoEv(){ var J=ISK.jovo, e=J.evek; if (!iskAll.jev || e.indexOf(iskAll.jev)<0) iskAll.jev=e[e.length-1]; return iskAll.jev; }
// x: {e:[9], p:{év:[9]}} → [mai, várható, változás %]
function jovoErtek(x,mu,t){ if (!x) return null; var a=jovoOsszeg(x.e,mu), b=Math.round(jovoOsszeg(x.p[t],mu)); return [a,b,a?Math.round((b-a)/a*1000)/10:null]; }
function jovoTelep(){
  var J=ISK.jovo; if (J._t) return J._t;
  var ll={}; iskEvfFalvak().forEach(function(x){ ll[x.k+'|'+x.t]=x.ll; });
  J._t=J.telep.map(function(x){ var fv=falvak.filter(function(f){ return f.properties.k===x.k && f.properties.n===x.t; })[0];
    return Object.assign({ll:ll[x.k+'|'+x.t]||(fv&&fv.geometry.coordinates)},x); }).filter(function(x){ return x.ll; });
  return J._t;
}
function jovoGeo(){
  var mu=jovoSzint(iskAll.jo), t=jovoEv();
  return {type:'FeatureCollection',features:jovoTelep().map(function(x){ var r=jovoErtek(x,mu,t); if (!r || !r[0]) return null;
    return {type:'Feature',geometry:{type:'Point',coordinates:x.ll},properties:{k:x.k,t:x.t,n0:r[0],n1:r[1],v:r[2]==null?0:r[2],szoveg:x.t+'\n'+r[1]+' fő'+(r[2]?' ('+(r[2]>0?'+':'-')+Math.round(Math.abs(r[2]))+'%)':'')}}; }).filter(Boolean)};
}
function jovoTabla(x,t){
  var tv=function(v){ return Math.round(v); };
  return '<table class="isktab evftab"><tr><th></th>'+EVF_ROV.map(function(r){ return '<th>'+r.replace('.','')+'</th>'; }).join('')+'<th>Ö.</th></tr>'+
    '<tr><td>'+tv2(ISK.jovo.alap).slice(2)+'</td>'+x.e.map(function(v,g){ var van=g<5?jovoOsszeg(x.e,jovoMut('el'))>0:jovoOsszeg(x.e,jovoMut('fe'))>0; return '<td>'+(van||v?v:'·')+'</td>'; }).join('')+'<td><b>'+jovoOsszeg(x.e,jovoMut('ossz'))+'</b></td></tr>'+
    '<tr><td>'+tv2(t).slice(2)+'</td>'+jovoKerek(x.p[t]).map(function(v,g){ var van=g<5?jovoOsszeg(x.e,jovoMut('el'))>0:jovoOsszeg(x.e,jovoMut('fe'))>0; return '<td class="'+(v===0&&van?'evf0':'')+'">'+(van||v?v:'·')+'</td>'; }).join('')+'<td><b>'+Math.round(jovoOsszeg(x.p[t],jovoMut('ossz')))+'</b></td></tr></table>';
}
function jovoHtml(k,t){
  var x=jovoTelep().filter(function(y){ return y.k===k && y.t===t; })[0]; if (!x) return '';
  var ev=jovoEv(), el=jovoErtek(x,jovoMut('el'),ev), fe=jovoErtek(x,jovoMut('fe'),ev);
  var o='<div class="utp"><b class="c">'+esc(t)+'</b><div class="meta">'+(t!==k?esc(k)+' · ':'')+'Várható diáklétszám a település iskoláiban, '+tv2(ev)+' (előrejelzés)</div>';
  if (el[0]) o+='<div>Elemi tagozat (előkészítő–IV.): <b>'+el[0]+' → '+el[1]+'</b> ('+elojel(el[2])+'%)</div>';
  if (fe[0]) o+='<div>Felső tagozat (V–VIII.): <b>'+fe[0]+' → '+fe[1]+'</b> ('+elojel(fe[2])+'%)</div>';
  o+=tagMegjHtml(k,t);
  o+=jovoTabla(x,ev)+'<div class="meta">Felső sor: '+tv2(ISK.jovo.alap)+' (SIIIR), alsó: '+tv2(ev)+' (becslés; piros: várhatóan nem lesz diák). Akik már iskolába járnak, évről évre feljebb lépnek; az új előkészítősök és ötödikesek a község születéseiből jönnek, a település mai részesedése szerint. Kis iskolánál ±2–3 gyerek is sokat számít: ez irány, nem pontos szám.</div>';
  return o+'</div>';
}
function jovoPopup(k,t){ var x=jovoTelep().filter(function(y){ return y.k===k && y.t===t; })[0]; if (!x) return; popup.remove(); utPopup.setLngLat(x.ll).setHTML(jovoHtml(k,t)).addTo(map); }
function iskJovoAllit(){
  var J=ISK.jovo, m=iskAll.jo, mu=jovoMut(m), t=jovoEv(), B=J.alap, lista=[];
  kozsegek.forEach(function(f){ var nev=f.properties.nev_hu, r=jovoErtek(J.kozseg[nev],mu,t), v=r&&r[0]?r[2]:null;
    map.setFeatureState({source:'kozsegek',id:f.properties.id},{isk_jo:v}); if (v!=null) lista.push([nev,v,r[0]+' → '+r[1]]); });
  map.setPaintProperty('isk-kozseg','fill-color',['case',['==',['feature-state','isk_jo'],null],'#cfcfcf',['interpolate',['linear'],['feature-state','isk_jo']].concat(ISK_VALT_ST)]);
  var src=map.getSource('iskjovo'); if (src) src.setData(jovoGeo());
  var M=jovoErtek(J.megye,mu,t), Mel=jovoErtek(J.megye,jovoMut('el'),J.evek[J.evek.length-1]), Mfe=jovoErtek(J.megye,jovoMut('fe'),J.evek[J.evek.length-1]);
  var va='<label>Mutató: <select id="iskJo">'+JOVO_MUT.map(function(x){ return '<option value="'+x[0]+'"'+(x[0]===m?' selected':'')+'>'+x[1]+'</option>'; }).join('')+'</select></label>'+
    '<label>Tanév: <select id="iskJev">'+J.evek.map(function(e){ return '<option value="'+e+'"'+(e===t?' selected':'')+'>'+tv2(e)+'</option>'; }).join('')+'</select></label>';
  var P=J.pontossag.filter(function(x){ return x.szint==='elemi' && x.t0===B-4; })[0];
  var sz='Előrejelzés: hány gyerek jár majd a község iskoláiba '+tv2(t)+'-ban, a '+tv2(B)+'-os tanévhez mérve. Mutató: '+mu[4]+'. A megyében: '+szam(M[0])+' → '+szam(M[1])+' ('+elojel(M[2])+'%). '+
    'Akik már iskolába járnak, évről évre egy évfolyammal feljebb lépnek; az új előkészítősök a 6 évvel, az új ötödikesek a 11 évvel korábbi születésekből jönnek, a község mai arányával (ebben benne van, hányan járnak be máshonnan, és hányan költöznek el). '+
    (P?'Visszamenőleg kipróbálva ('+P.t0+'-es arányokkal a '+P.ev+'-ös létszámra) a községek felénél '+szamT(P.med)+'%-nál kisebb volt az eltérés. ':'')+'A színes körök a települések iskolái: '+(jovoSzint(m)[0]==='ossz'?'összes diák':jovoSzint(m)[4])+': a kör mérete és a mellette álló szám a várható létszám, a színe a változás. Kattints rájuk!';
  lista.sort(function(a,b){ return a[1]-b[1]; });
  var ex='<div class="evfdb" style="grid-template-columns:1fr 1fr"><span>Elemi '+tv2(J.evek[J.evek.length-1])+'<b>'+elojel(Mel[2])+'%</b></span><span>Felső tagozat<b>'+elojel(Mfe[2])+'%</b></span><span>Előkészítős '+J.evek[J.evek.length-1]+'<b>'+szam(Math.round(J.megye.p[J.evek[J.evek.length-1]][0]))+'</b></span><span>ma<b>'+szam(J.megye.e[0])+'</b></span></div>';
  ex+=iskSkalaJm(ISK_VALT_ST,'%','nincs ilyen tagozat')+iskKozsegLista(lista,function(v){ return elojel(v)+'%'; },'Községek, a legnagyobb csökkenéssel kezdve');
  var tl=jovoTelep().map(function(x){ var r=jovoErtek(x,jovoSzint(m),t); return r&&r[0]?{x:x,r:r}:null; }).filter(Boolean).sort(function(a,b){ return a.r[1]-b.r[1] || a.r[2]-b.r[2]; }).slice(0,15);
  ex+='<div style="font-size:13px;font-weight:600;margin-top:8px">A legkevesebb diák '+tv2(t)+'-ban ('+(jovoSzint(m)[0]==='ossz'?'előkészítő–VIII.':jovoSzint(m)[4])+')</div><ol class="isklista jovolista">'+tl.map(function(y,j){
    return '<li data-k="'+esc(y.x.k)+'" data-t="'+esc(y.x.t)+'"><b class="h">'+(j+1)+'.</b><span>'+esc(y.x.t)+'<small>'+(y.x.t!==y.x.k?esc(y.x.k):'')+'</small></span><span class="e"><b>'+y.r[0]+' → '+y.r[1]+'</b><small>'+elojel(y.r[2])+'%</small></span></li>'; }).join('')+'</ol>';
  ex+='<p class="hint" style="color:var(--ink)">Becslés, nem jóslat: nem tudja, ha egy iskola bezár, összevonják, vagy ha egy falu gyerekei máshová kezdenek járni. Források: SIIIR '+tv2(B)+', évfolyamonként; INS TEMPO POP201D (születések az anya lakhelye szerint, '+J.szul0+'–'+B+'), SCL103D (az ellenőrzéshez). Saját számítás.</p>';
  return {va:va,sz:sz,ex:ex};
}
// Községkártya: elemi és felső tagozat 2012-től, előrejelzéssel
function jovoDg(nev,W,H){
  var J=ISK.jovo, x=J&&J.kozseg[nev], K=iskKozsegK(nev); if (!x || !K) return '';
  var B=J.alap, ev=[]; for (var e=2012;e<=J.evek[J.evek.length-1];e++) ev.push(e);
  // 2024-ig INS TEMPO, a 2025/26-os tanév a SIIIR évfolyamainak összege (ebből indul az előrejelzés), így a vonal nem ugrik
  var tem=function(sz,mu){ return ev.map(function(e){ var i=K.evek.indexOf(e); if (e===B) return jovoOsszeg(x.e,mu)||null; return e<B&&i>=0&&K.szint[sz]?K.szint[sz][i]:null; }); };
  var jo=function(mu){ return ev.map(function(e){ return e<B?null:e===B?(jovoOsszeg(x.e,mu)||null):Math.round(jovoOsszeg(x.p[e],mu)); }); };
  var sorok=[{nev:'elemi (előkészítő–IV.)',szin:ISK_LSZ_SZIN['Elemi (I–IV.)'],v:tem('Elemi (I–IV.)',jovoMut('el'))},{nev:'felső tagozat (V–VIII.)',szin:ISK_LSZ_SZIN['Általános (V–VIII.)'],v:tem('Általános (V–VIII.)',jovoMut('fe'))},
    {nev:'elemi, előrejelzés',szin:ISK_LSZ_SZIN['Elemi (I–IV.)'],v:jo(jovoMut('el')),szagg:1},{nev:'felső, előrejelzés',szin:ISK_LSZ_SZIN['Általános (V–VIII.)'],v:jo(jovoMut('fe')),szagg:1}];
  sorok=sorok.filter(function(s){ return s.v.some(function(v){ return v; }); });
  return dgVonal({evek:ev,sorok:sorok,W:W||320,H:H||140,cimke:1,cim:'Diáklétszám és előrejelzés'})+dgJm(sorok);
}
/* ---------- ⚠ Összevont osztályok: az elemi tagozatok (előkészítő–IV.) várható létszáma (a jovo.js előrejelzéséből) ---------- */
// [kód, alsó határ, felső határ, szín, rövid név, magyarázat]; 10 ≈ a kisebbségi tannyelvű elemi osztály legkisebb létszáma (12 × 80%)
var VESZ_KAT=[
  ['a',0,10,'#e03131','10 diák alatt','Kevesebb gyerek, mint amennyi egyetlen osztályhoz kell: az egész elemi tagozat egy összevont osztály, ilyenkor merül fel a bezárás vagy a szomszéd iskolához csatolás.'],
  ['b',10,20,'#f76707','10–19 diák','Az öt évfolyam egy vagy két összevont (szimultán) osztályban tanul.'],
  ['c',20,50,'#fab005','20–49 diák','Néhány évfolyam közös osztályban tanul, a többi külön.'],
  ['d',50,1e9,'#37b24d','50 vagy több','Átlagosan évfolyamonként legalább 10 gyerek: minden évfolyam lehet külön osztály.']];
function veszKat(n){ for (var i=0;i<VESZ_KAT.length;i++) if (n<VESZ_KAT[i][2]) return i; return VESZ_KAT.length-1; }
function veszSor(x){ var mu=jovoMut('el'); return [jovoOsszeg(x.e,mu)].concat(ISK.jovo.evek.map(function(t){ return Math.round(jovoOsszeg(x.p[t],mu)); })); }
function veszTelep(){ return jovoTelep().filter(function(x){ return jovoOsszeg(x.e,jovoMut('el'))>0; }); }
function veszGeo(){
  var t=jovoEv(), J=ISK.jovo;
  return {type:'FeatureCollection',features:veszTelep().map(function(x){ var r=veszSor(x), n0=r[0], n1=r[1+J.evek.indexOf(t)], k=veszKat(n1);
    return {type:'Feature',geometry:{type:'Point',coordinates:x.ll},properties:{k:x.k,t:x.t,n0:n0,n1:n1,kat:k,uj:k<veszKat(n0),szoveg:x.t+'\n'+n1+' fő (ma '+n0+')'}}; })};
}
function veszSorHtml(x,kiemel){
  var J=ISK.jovo, r=veszSor(x), ev=[J.alap].concat(J.evek);
  return '<table class="isktab evftab veszsor"><tr>'+ev.map(function(e){ return '<th'+(e===kiemel?' style="text-decoration:underline"':'')+'>'+String(e).slice(2)+'/'+String(e+1).slice(2)+'</th>'; }).join('')+'</tr><tr>'+
    r.map(function(n,j){ var k=VESZ_KAT[veszKat(n)]; return '<td style="background:'+k[3]+';color:'+(veszKat(n)===2?'#1a1a1a':'#fff')+';font-weight:700;border-radius:3px" title="'+k[4]+'">'+n+'</td>'; }).join('')+'</tr></table>';
}
function veszHtml(k,t){
  var x=jovoTelep().filter(function(y){ return y.k===k && y.t===t; })[0]; if (!x) return '';
  var J=ISK.jovo, ev=jovoEv(), r=veszSor(x), n1=r[1+J.evek.indexOf(ev)], K=VESZ_KAT[veszKat(n1)];
  var el=J.evek.filter(function(e,j){ return r[1+j]<10; })[0];
  var o='<div class="utp"><b class="c">'+esc(t)+'</b><div class="meta">'+(t!==k?esc(k)+' · ':'')+'Elemi tagozat (előkészítő–IV.), a település iskoláiban együtt</div>';
  o+='<div>'+tv2(J.alap)+': <b>'+r[0]+'</b> diák → '+tv2(ev)+': <b>'+n1+'</b> (becslés)</div>';
  o+='<div style="margin:3px 0"><b style="color:'+K[3]+'">● '+K[4]+':</b> '+K[5]+'</div>';
  o+=tagMegjHtml(k,t);
  o+='<div class="meta" style="margin-top:4px">Évről évre (az első oszlop a SIIIR, a többi becslés):</div>'+veszSorHtml(x,ev);
  if (el && r[0]>=10) o+='<div>Várhatóan '+tv2(el)+'-ban csökken először 10 alá.</div>';
  o+='<div class="meta" style="margin-top:4px">Évfolyamonként:</div>'+jovoTabla(x,ev);
  o+='<div class="meta">Kis iskolánál ±2–3 gyerek is sokat számít: ez irány, nem pontos szám. Nem tudja előre, ha egy falu gyerekeit máshová viszik, vagy ha az iskolát összevonják.</div>';
  return o+'</div>';
}
function veszPopup(k,t){ var x=jovoTelep().filter(function(y){ return y.k===k && y.t===t; })[0]; if (!x) return; popup.remove(); utPopup.setLngLat(x.ll).setHTML(veszHtml(k,t)).addTo(map); }
function iskVeszAllit(){
  var J=ISK.jovo, t=jovoEv(), ti=1+J.evek.indexOf(t), T=veszTelep();
  var src=map.getSource('iskvesz'); if (src) src.setData(veszGeo());
  var db0=[0,0,0,0], db1=[0,0,0,0], uj=[];
  T.forEach(function(x){ var r=veszSor(x), a=veszKat(r[0]), b=veszKat(r[ti]); db0[a]++; db1[b]++; if (b<a && b<2) uj.push(x.t); });
  var va='<label>Tanév: <select id="iskJev">'+J.evek.map(function(e){ return '<option value="'+e+'"'+(e===t?' selected':'')+'>'+tv2(e)+'</option>'; }).join('')+'</select></label>';
  var sz='Hány gyerek jár majd az elemi tagozatra (előkészítő–IV. osztály) azokon a településeken, ahol ma van elemi oktatás, és mit jelent ez az osztályokra. A '+T.length+' ilyen település közül '+tv2(J.alap)+'-ban '+db0[0]+' iskolában volt 10-nél kevesebb diák, '+tv2(t)+'-ban várhatóan '+db1[0]+' iskolában lesz. '+
    'A törvény szerint egy elemi osztály legalább 12 diák, a magyar (kisebbségi) tannyelvű osztályokban legalább ennek 80%-a, vagyis 10 körül; ha kevesebb a gyerek, több évfolyam tanul együtt egy összevont (szimultán) osztályban. '+
    'A kör színe a '+tv2(t)+'-os várható létszám kategóriája, a mérete a létszám; fehér keret: ide csúszik le a mostani kategóriájából. Kattints rájuk!';
  var ex='<table class="isktab"><tr><th></th><th>'+tv2(J.alap)+'</th><th>'+tv2(t)+'</th></tr>'+VESZ_KAT.map(function(k,i){ return '<tr><td><i style="display:inline-block;width:11px;height:11px;border-radius:50%;background:'+k[3]+';margin-right:5px;vertical-align:-1px"></i>'+k[4]+'</td><td>'+db0[i]+'</td><td><b>'+db1[i]+'</b></td></tr>'; }).join('')+'</table>';
  ex+='<div class="hint" style="color:var(--ink);margin:4px 0">'+VESZ_KAT.map(function(k){ return '<div><b style="color:'+k[3]+'">●</b> <b>'+k[4]+'</b>: '+k[5]+'</div>'; }).join('')+'</div>';
  var tl=T.map(function(x){ return {x:x,r:veszSor(x)}; }).filter(function(y){ return y.r[ti]<20; }).sort(function(a,b){ return a.r[ti]-b.r[ti] || a.r[0]-b.r[0]; });
  ex+='<div style="font-size:13px;font-weight:600;margin-top:8px">Ahol '+tv2(t)+'-ban 20-nál kevesebb elemis lesz ('+tl.length+' település)</div><ol class="isklista veszlista">'+tl.map(function(y,j){ var k=VESZ_KAT[veszKat(y.r[ti])];
    return '<li data-k="'+esc(y.x.k)+'" data-t="'+esc(y.x.t)+'"><b class="h" style="color:'+k[3]+'">'+(j+1)+'.</b><span>'+esc(y.x.t)+'<small>'+(y.x.t!==y.x.k?esc(y.x.k):'')+'</small></span><span class="e"><b>'+y.r[0]+' → '+y.r[ti]+'</b><small>'+k[4]+'</small></span></li>'; }).join('')+'</ol>';
  ex+='<p class="hint" style="color:var(--ink)">Becslés, nem jóslat: a „🔮 Ki jár majd iskolába?” előrejelzéséből (SIIIR '+tv2(J.alap)+' évfolyamonként, INS TEMPO POP201D születések, a település mai részesedése). Iskolabezárást, átirányítást nem lát előre. Létszámszabály: a 198/2023-as tanügyi törvény 23. cikke a 141/2025-ös törvénnyel módosítva (elemi osztály: legalább 12, legfeljebb 24 diák; kisebbségi tannyelvű osztály: legalább ennek 80%-a). Kivételt a minisztérium engedélyezhet. Saját számítás.</p>';
  return {va:va,sz:sz,ex:ex};
}
/* ---------- 🚌 Bejárás: úttávolság a legközelebbi iskoláig (OSRM-útvonaltervező, OpenStreetMap-úthálózat) ---------- */
var BEJ_SZ=[['el','Elemi (előkészítő–IV.)','elemi tagozat'],['fe','Felső tagozat (V–VIII.)','felső tagozat'],['li','Líceum (IX–XII.)','líceum']];
var BEJ_KAT=[[0,0.05,'#37b24d','helyben van'],[0.05,5,'#a9e34b','5 km alatt'],[5,10,'#fab005','5–10 km'],[10,20,'#f76707','10–20 km'],[20,1e9,'#e03131','20 km fölött']];
function bejKat(km){ for (var i=0;i<BEJ_KAT.length;i++) if (km<BEJ_KAT[i][1]) return i; return BEJ_KAT.length-1; }
function bejSzNev(sz){ return BEJ_SZ.filter(function(x){ return x[0]===sz; })[0]; }
function bejLista(sz){
  var B=ISK.bejar; return falvak.map(function(f){ var q=f.properties, x=B.telep[q.k+'|'+q.n]; if (!x||!x[sz]) return null;
    return {k:q.k,t:q.n,p:x.p||0,ll:f.geometry.coordinates,r:x[sz]}; }).filter(Boolean);
}
function bejGeo(sz){
  var F=[];
  bejLista(sz).forEach(function(x){ var r=x.r, kat=bejKat(r.km);
    if (r.g) F.push({type:'Feature',geometry:{type:'LineString',coordinates:r.g},properties:{kat:kat,km:r.km}});
    F.push({type:'Feature',geometry:{type:'Point',coordinates:x.ll},properties:{k:x.k,t:x.t,kat:kat,km:r.km,p:x.p,szoveg:r.km?x.t+'\n'+szamT(r.km)+' km':''}}); });
  return {type:'FeatureCollection',features:F};
}
function bejSor(r,sz){
  var n=bejSzNev(sz);
  if (!r.km) return '<div><b style="color:'+BEJ_KAT[0][2]+'">●</b> <b>'+n[1]+'</b>: helyben van.</div>';
  var p=ISK.f[r.i], K=BEJ_KAT[bejKat(r.km)];
  return '<div><b style="color:'+K[2]+'">●</b> <b>'+n[1]+'</b>: <b>'+szamT(r.km)+' km</b>'+(r.min?', autóval kb. '+r.min+' perc':'')+' → '+esc(p.t)+'<br><small>'+esc(p.n)+(p.ny?' · '+ISK_NY[p.ny]+' tannyelv':'')+' · légvonalban '+szamT(r.lv)+' km</small></div>';
}
function bejHtml(k,t){
  var x=ISK.bejar.telep[k+'|'+t]; if (!x) return '';
  var o='<div class="utp"><b class="c">'+esc(t)+'</b><div class="meta">'+(t!==k?esc(k)+' · ':'')+(x.p?szam(x.p)+' lakos (2021) · ':'')+'a legközelebbi iskola úton (a megyén belül)</div>';
  BEJ_SZ.forEach(function(s){ if (x[s[0]]) o+=bejSor(x[s[0]],s[0]); });
  o+='<div class="meta" style="margin-top:4px">Úttávolság a falu pontjától az iskoláig a legrövidebb autós útvonalon (OpenStreetMap). Nem tudja, melyik iskolába járnak ténylegesen a gyerekek: sokan a községközpontba vagy egy jobb hírű iskolába mennek, nem a legközelebbibe.</div>';
  return o+'</div>';
}
function bejPopup(k,t){ var f=falvak.filter(function(f){ return f.properties.k===k && f.properties.n===t; })[0]; if (!f) return; popup.remove(); utPopup.setLngLat(f.geometry.coordinates).setHTML(bejHtml(k,t)).addTo(map); }
function iskBejarAllit(){
  var sz=iskAll.bsz||'fe', n=bejSzNev(sz), l=bejLista(sz), src=map.getSource('iskbejar'); if (src) src.setData(bejGeo(sz));
  var db=[0,0,0,0,0], nep=[0,0,0,0,0], tav=[];
  l.forEach(function(x){ var k=bejKat(x.r.km); db[k]++; nep[k]+=x.p; if (x.r.km) tav.push(x); });
  var ossz=tav.reduce(function(a,x){ return a+x.p; },0), sulyt=tav.reduce(function(a,x){ return a+x.p*x.r.km; },0);
  var va='<label>Iskolaszint: <select id="iskBsz">'+BEJ_SZ.map(function(s){ return '<option value="'+s[0]+'"'+(s[0]===sz?' selected':'')+'>'+s[1]+'</option>'; }).join('')+'</select></label>';
  var szo='Milyen messze van a legközelebbi '+n[2]+' (a '+tv2(ISK.lEv)+'-os tanév tényleges osztályai szerint, SIIIR) a megye '+l.length+' településéről, úton mérve. '+
    'A megye '+(l.length-tav.length)+' településén helyben van, '+tav.length+' településről ('+szam(ossz)+' lakos) be kell járni; ezekről átlagosan '+szamT(Math.round(sulyt/Math.max(ossz,1)*10)/10)+' km az út (lakossággal súlyozva). '+
    'A kör színe a távolság, mérete a falu lakossága; a vékony vonal a legrövidebb út a legközelebbi iskoláig. Kattints egy falura: mindhárom szint távolsága, a cél iskola neve.';
  var ex='<table class="isktab"><tr><th></th><th>település</th><th>lakos</th></tr>'+BEJ_KAT.map(function(k,i){ return '<tr><td><i style="display:inline-block;width:11px;height:11px;border-radius:50%;background:'+k[2]+';margin-right:5px;vertical-align:-1px"></i>'+k[3]+'</td><td>'+db[i]+'</td><td>'+szam(nep[i])+'</td></tr>'; }).join('')+'</table>';
  var tl=tav.filter(function(x){ return x.r.km>=10 && x.p>0; }).sort(function(a,b){ return b.r.km-a.r.km; });
  ex+='<div style="font-size:13px;font-weight:600;margin-top:8px">Legalább 10 km-re a legközelebbi '+n[2]+' ('+tl.length+' lakott település)</div><ol class="isklista bejlista">'+tl.map(function(x,j){ var K=BEJ_KAT[bejKat(x.r.km)];
    return '<li data-k="'+esc(x.k)+'" data-t="'+esc(x.t)+'"><b class="h" style="color:'+K[2]+'">'+(j+1)+'.</b><span>'+esc(x.t)+'<small>'+(x.t!==x.k?esc(x.k)+' · ':'')+szam(x.p)+' lakos → '+esc(ISK.f[x.r.i].t)+'</small></span><span class="e"><b>'+szamT(x.r.km)+' km</b>'+(x.r.min?'<small>~'+x.r.min+' perc</small>':'')+'</span></li>'; }).join('')+'</ol>';
  ex+='<p class="hint" style="color:var(--ink)">Számítás: a falu pontjától a megye minden olyan iskolájáig, amely légvonalban a 4 legközelebbi közt van, az OSRM útvonaltervező legrövidebb autós útja az OpenStreetMap teljes úthálózatán (falusi utcák, mellékutak is), '+esc(ISK.bejar.keszult)+'. A perc szabad úton, autóval; iskolabusszal, megállókkal több. A szomszéd megyék iskolái nincsenek benne (a határ menti falvaknál lehet közelebbi). A lakosság a 2021-es népszámlálásé. Saját számítás.</p>';
  return {va:va,sz:szo,ex:ex};
}
/* ---------- 🗣 Tannyelv: magyar és román tannyelvű óvodások, diákok (SIIIR) és a 2021-es népszámlálás ---------- */
var TNY_SZ=[['ia','Óvoda–VIII. osztály',[0,1,2],'óvodától VIII. osztályig'],['ovo','Óvoda',[0],'óvodás'],['ele','Elemi (előkészítő–IV.)',[1],'előkészítőtől IV. osztályig'],['alt','Felső tagozat (V–VIII.)',[2],'V–VIII. osztályos'],['lic','Líceum, szakiskola (IX–XII.)',[3],'líceumi, szakiskolai'],['mind','Mind (óvoda–XII.)',[0,1,2,3],'óvodától XII. osztályig']];
var TNY_MOD=[['arany','Magyar tannyelvű arány községenként'],['elt','Eltérés a magyar anyanyelvű lakosság arányától'],['telep','Iskolák településenként']];
var TNY_ST=[0,'#e8590c',25,'#ffa94d',50,'#e9ecef',75,'#74c0fc',100,'#1971c2'];
var TNY_EST=[-20,'#c92a2a',-10,'#ff8787',-3,'#f1f3f5',3,'#f1f3f5',10,'#74c0fc',20,'#1971c2'];
function tnySzint(){ return TNY_SZ.filter(function(x){ return x[0]===(iskAll.tsz||'ia'); })[0]; }
function tnyOssz(d,idx){ var h=0,r=0,o=0; if (!d) return null; idx.forEach(function(i){ h+=d[i][0]; r+=d[i][1]; o+=d[i][2]; }); return {h:h,r:r,o:o,n:h+r+o,a:h+r+o?h/(h+r+o)*100:null}; }
function tnyKoz(nev,ev,idx){ var x=ISK.tny.kozseg[nev]; return x?tnyOssz(x.d[String(ev)],idx):null; }
function tnyMegye(ev,idx){ var s={h:0,r:0,o:0}; Object.keys(ISK.tny.kozseg).forEach(function(k){ var v=tnyKoz(k,ev,idx); if (v) { s.h+=v.h; s.r+=v.r; s.o+=v.o; } }); s.n=s.h+s.r+s.o; s.a=s.n?s.h/s.n*100:null; return s; }
// a népszámlálás aránya azok közül, akiknek ismert a nemzetisége / anyanyelve: [össz, román, magyar, roma, nincs adat]
function tnyNep(v){ if (!v) return null; var i=v[0]-v[4]; return i>0?{ro:v[1]/i*100,hu:v[2]/i*100,roma:v[3]/i*100,ism:i,n:v[0]}:null; }
function tnyPct(v){ return v==null?'–':szamT(Math.round(v*10)/10)+'%'; }
function tnyTelepGeo(idx){
  return {type:'FeatureCollection',features:falvak.map(function(f){ var q=f.properties, v=tnyOssz(ISK.tny.telep[q.k+'|'+q.n],idx); if (!v||!v.n) return null;
    return {type:'Feature',geometry:f.geometry,properties:{k:q.k,t:q.n,n:v.n,a:v.a,szoveg:q.n+'\n'+Math.round(v.a)+'% magyar'}}; }).filter(Boolean)};
}
function tnyTelepHtml(k,t){
  var d=ISK.tny.telep[k+'|'+t]; if (!d) return '';
  var o='<div class="utp"><b class="c">'+esc(t)+'</b><div class="meta">'+(t!==k?esc(k)+' · ':'')+'óvodások, diákok tannyelv szerint, '+tv2(ISK.tny.evek[ISK.tny.evek.length-1])+' (SIIIR)</div>';
  o+='<table class="isktab"><tr><th></th><th>magyar</th><th>román</th></tr>'+TNY_SZ.slice(1,5).map(function(s){ var v=tnyOssz(d,s[2]); return v.n?'<tr><td>'+s[1]+'</td><td>'+v.h+'</td><td>'+v.r+'</td></tr>':''; }).join('')+'</table>';
  var eg=ISK.f.filter(function(p){ return p.k===k && p.t===t && ISK.tny.egys[p.i]; });
  if (eg.length) o+='<div class="meta" style="margin-top:4px">'+eg.map(function(p){ var e=ISK.tny.egys[p.i]; return esc(p.n)+': '+(e[0]?e[0]+' magyar':'')+(e[0]&&e[1]?', ':'')+(e[1]?e[1]+' román':''); }).join('<br>')+'</div>';
  var N=tnyNep(ISK.tny.kozseg[k]&&ISK.tny.kozseg[k].any);
  if (N) o+='<div class="meta" style="margin-top:4px">A község ('+esc(k)+') lakosságának '+tnyPct(N.hu)+'-a magyar, '+tnyPct(N.ro)+'-a román anyanyelvű (2021).</div>';
  return o+'</div>';
}
function tnyPopup(k,t){ var f=falvak.filter(function(f){ return f.properties.k===k && f.properties.n===t; })[0]; if (!f) return; popup.remove(); utPopup.setLngLat(f.geometry.coordinates).setHTML(tnyTelepHtml(k,t)).addTo(map); }
function iskTnyAllit(){
  var T=ISK.tny, S=tnySzint(), idx=S[2], m=iskAll.tm||'arany', evek=T.evek, u=evek[evek.length-1];
  if (!iskAll.tev || evek.indexOf(iskAll.tev)<0) iskAll.tev=u;
  var ev=m==='arany'?iskAll.tev:u, lista=[];
  var src=map.getSource('isktny'); if (src) src.setData(m==='telep'?tnyTelepGeo(idx):{type:'FeatureCollection',features:[]});
  kozsegek.forEach(function(f){ var nev=f.properties.nev_hu, v=tnyKoz(nev,ev,idx), x=null;
    if (v && v.n>=10) { if (m==='elt') { var N=tnyNep(T.kozseg[nev].any); if (N) x=Math.round((v.a-N.hu)*10)/10; } else x=Math.round(v.a*10)/10; }
    map.setFeatureState({source:'kozsegek',id:f.properties.id},{isk_tny:x});
    if (x!=null) lista.push([nev,x,(m==='elt'?tnyPct(v.a)+' tanul magyarul · ':'')+v.n+' fő']); });
  var st=m==='elt'?TNY_EST:TNY_ST;
  map.setPaintProperty('isk-kozseg','fill-color',['case',['==',['feature-state','isk_tny'],null],'#cfcfcf',['interpolate',['linear'],['feature-state','isk_tny']].concat(st)]);
  var M=tnyMegye(ev,idx), M0=tnyMegye(evek[0],idx), MN=(function(){ var s=[0,0,0,0,0]; Object.keys(T.kozseg).forEach(function(k){ var a=T.kozseg[k].any; if (a) a.forEach(function(v,i){ s[i]+=v; }); }); return tnyNep(s); })();
  var va='<label>Mit mutasson: <select id="iskTm">'+TNY_MOD.map(function(x){ return '<option value="'+x[0]+'"'+(x[0]===m?' selected':'')+'>'+x[1]+'</option>'; }).join('')+'</select></label>'+
    '<label>Szint: <select id="iskTsz">'+TNY_SZ.map(function(x){ return '<option value="'+x[0]+'"'+(x[0]===S[0]?' selected':'')+'>'+x[1]+'</option>'; }).join('')+'</select></label>'+
    (m==='arany'?'<label>Tanév: <select id="iskTev">'+evek.slice().reverse().map(function(e){ return '<option value="'+e+'"'+(e===ev?' selected':'')+'>'+tv2(e)+'</option>'; }).join('')+'</select></label>':'');
  var alap='A megyében '+tv2(ev)+'-ban '+szam(M.n)+' gyerek, diák ('+S[3]+') közül '+szam(M.h)+' ('+tnyPct(M.a)+') tanul magyar, '+szam(M.r)+' román tannyelven'+(ev!==evek[0]?'; '+tv2(evek[0])+'-ban '+tnyPct(M0.a)+' volt a magyar tannyelvűek aránya':'')+'. A 2021-es népszámlálás szerint a megye lakóinak '+tnyPct(MN.hu)+'-a magyar, '+tnyPct(MN.ro)+'-a román anyanyelvű (azok közül, akiknek ismert az anyanyelve). ';
  var sz= m==='arany' ? alap+'A község színe: a magyar tannyelvű óvodások, diákok aránya (kék: magyar, narancs: román; szürke: 10-nél kevesebb gyerek). Kattints egy községre: a kártyán évek szerint is.'
        : m==='elt' ? alap+'A község színe: a magyar tannyelvű gyerekek aránya mínusz a magyar anyanyelvű lakosok aránya, százalékpontban. Piros: kevesebben tanulnak magyarul, mint amennyit a lakosság anyanyelve alapján várnánk (pl. magyar családok gyerekei román osztályban, vagy nincs helyben magyar osztály); kék: többen (pl. roma vagy vegyes családok gyerekei magyar osztályban, vagy a szomszéd községből bejárók). '+tv2(u)+', a népszámlálás 2021-es.'
        : alap+'Kör minden településen, ahol van óvoda vagy iskola: színe a magyar tannyelvű gyerekek aránya, mérete a gyerekek száma ('+tv2(u)+'). Kattints rá: intézményenként is.';
  var ex=m==='telep'?iskSkalaJm(TNY_ST,'% magyar tannyelvű',''):iskSkalaJm(st,m==='elt'?' százalékpont':'%','10-nél kevesebb gyerek');
  if (m==='telep') { var tl=tnyTelepGeo(idx).features.map(function(f){ return f.properties; }).filter(function(p){ return p.a>0 && p.a<100; }).sort(function(a,b){ return a.a-b.a; });
    ex+='<div style="font-size:13px;font-weight:600;margin-top:8px">Vegyes tannyelvű települések ('+tl.length+')</div><ol class="isklista tnylista">'+tl.map(function(p,j){ return '<li data-k="'+esc(p.k)+'" data-t="'+esc(p.t)+'"><b class="h">'+(j+1)+'.</b><span>'+esc(p.t)+'<small>'+(p.t!==p.k?esc(p.k)+' · ':'')+p.n+' gyerek</small></span><span class="e"><b>'+tnyPct(p.a)+'</b><small>magyar</small></span></li>'; }).join('')+'</ol>'; }
  else { lista.sort(function(a,b){ return a[1]-b[1]; }); if (m==='arany') lista=lista.filter(function(x){ return x[1]<100; });
    ex+=iskKozsegLista(lista,function(v){ return m==='elt'?(v>0?'+':'')+szamT(v):szamT(v)+'%'; },m==='elt'?'Községek az eltérés szerint':'Ahol nem mindenki tanul magyarul'); }
  ex+='<p class="hint" style="color:var(--ink)">Források: Oktatási Minisztérium, SIIIR, beíratott óvodások és tanulók tannyelv szerint, 2015/16–'+tv2(u)+' (data.gov.ro; a 2020/21-es tanév kimarad, abban csak intézményi összeg van); INS, 2021-es népszámlálás, 2.2.2 és 2.3.2 tábla (nemzetiség, anyanyelv községenként). A líceumi szinten a bejárás miatt a községi arány kevésbé mond a helyi lakosságról. Saját számítás.</p>';
  return {va:va,sz:sz,ex:ex};
}
function tnyKartya(nev){
  var T=ISK.tny, x=T&&T.kozseg[nev]; if (!x || !Object.keys(x.d).length) return '';
  var u=T.evek[T.evek.length-1], e0=T.evek[0], N=tnyNep(x.nemz), A=tnyNep(x.any);
  var o='<h4>🗣 Tannyelv (SIIIR) és nemzetiség (2021)</h4><table class="isktab"><tr><th></th><th>'+tv2(e0)+'<br>magyar / román</th><th>'+tv2(u)+'<br>magyar / román</th></tr>'+
    TNY_SZ.slice(1).map(function(s){ var a=tnyKoz(nev,e0,s[2]), b=tnyKoz(nev,u,s[2]); if ((!a||!a.n)&&(!b||!b.n)) return '';
      var f=function(v){ return v&&v.n?v.h+' / '+v.r:'–'; }; return '<tr><td>'+s[1]+'</td><td>'+f(a)+'</td><td><b>'+f(b)+'</b></td></tr>'; }).join('')+'</table>';
  var ia=tnyKoz(nev,u,[0,1,2]);
  if (N && A) o+='<div style="font-size:12.5px;margin-top:4px">Lakosság 2021: '+tnyPct(N.hu)+' magyar, '+tnyPct(N.ro)+' román'+(N.roma>=1?', '+tnyPct(N.roma)+' roma':'')+' nemzetiségű; '+tnyPct(A.hu)+' magyar anyanyelvű.'+(ia&&ia.n?' Óvodától VIII. osztályig '+tnyPct(ia.a)+' tanul magyarul.':'')+'</div>';
  return o;
}
/* ---------- 📉 Megszűnő tagozatok: falvanként (SIIIR 2016/17–2025/26) és községenként (INS TEMPO SCL103D) ---------- */
var TAG_KAT=[['fe0','megszűnt a felső tagozat','#c92a2a'],['el0','megszűnt az elemi tagozat','#f76707'],['szun','szünetelt, újraindult','#fab005'],['uj','új tagozat','#37b24d']];
var TAG_SZ=[['fe','Felső tagozat (V–VIII.)','Általános (V–VIII.)',[2005,2016],'a','felső tagozat (V–VIII.)'],['el','Elemi (előkészítő–IV.)','Elemi (I–IV.)',[2012,2016],'e','elemi tagozat (előkészítő–IV.)']];
var TAG_ST=[-50,'#c92a2a',-25,'#ff8787',0,'#f1f3f5',25,'#74c0fc',50,'#1971c2'];
// Helyismeret: kézi megjegyzések a falvakhoz (forrás: Szász Ferenc Zsolt, 2026-12)
var TAG_MEGJ={
  'Bögöz|Vágás':'A vágási Márton Áron Általános Iskola Székelydobó, Vágás és Béta közös iskolája: 2018/19 óta itt csak felső tagozat van, az elemisek Székelydobón és Bétán tanulnak. Nem minden gyerek jön ide: egyesek Bögözbe járnak, másokat a szülők Székelyudvarhelyre hordanak. 2023/24-ben és 2024/25-ben a kevés gyerek (osztályonként 3–5) miatt nem lehetett önálló osztályt indítani; összevont osztályok helyett a vágási felső tagozatosok Bögözben tanultak. 2025/26-ban újraindult az V. osztály, a következő tanévben ismét lesz ötödik; utána a létszám miatt bizonytalan.',
  'Bögöz|Székelydobó':'A Vágás–Székelydobó–Béta iskolaközösség elemi tagozata: 2018/19 óta itt tanulnak a dobói elemisek (előtte Vágáson); V. osztálytól Vágásra járnak.',
  'Felsőboldogfalva|Székelylengyelfalva':'Székelylengyelfalván Waldorf-iskola működik: diákjait Székelyudvarhely egész környékéről kapja, felmenő ágon bővül (2024/25-től felső tagozat is), és a szülők önzetlen adományaiból fejlődik. A diákokat a Felsőboldogfalváról induló iskolabusz Székelyudvarhelyen át gyűjti össze. Ezért a létszáma nem a falu gyerekeitől függ: az előrejelzés (amely a helyi születésekből számol) itt nem érvényes.',
  'Bögöz|Béta':'A Vágás–Székelydobó–Béta iskolaközösség elemi tagozata; V. osztálytól Vágásra (vagy Bögözbe, Székelyudvarhelyre) járnak.'};
function tagMegjHtml(k,t){ var m=TAG_MEGJ[k+'|'+t]; return m?'<div style="margin:4px 0;padding:4px 6px;border-left:3px solid #4dabf7;font-size:12.5px"><b>Helyismeret:</b> '+esc(m)+'</div>':''; }
function tagSz(){ return TAG_SZ.filter(function(x){ return x[0]===(iskAll.gsz||'fe'); })[0]; }
function tagEvTv(e){ return tv2(e); }
// egy település eseményei: [kategória, szint betű, év]
function tagEsemeny(s){ var E=ISK.tag.evek, l=[];
  [['a','fe'],['e','el']].forEach(function(z){ var v=s[z[0]], n=v.length, utolso=-1, elso=-1; v.forEach(function(x,i){ if (x>0) { if (elso<0) elso=i; utolso=i; } });
    if (utolso<0) return;
    if (v[0]>0 && v[n-1]===0) l.push([z[1]+'0',z[1],E[utolso]]);
    else if (v[0]===0 && v[n-1]>0) l.push(['uj',z[1],E[elso]]);
    else if (v.slice(elso,utolso+1).indexOf(0)>=0) l.push(['szun',z[1],E[v.indexOf(0,elso)]]); });
  return l; }
function tagLista(){ var T=ISK.tag, o=[]; Object.keys(T.telep).forEach(function(key){ var e=tagEsemeny(T.telep[key]); if (!e.length) return; var p=key.split('|'), f=falvak.filter(function(g){ return g.properties.k===p[0] && g.properties.n===p[1]; })[0]; if (!f) return;
    e.sort(function(a,b){ return TAG_KAT.map(function(x){ return x[0]; }).indexOf(a[0])-TAG_KAT.map(function(x){ return x[0]; }).indexOf(b[0]); });
    o.push({k:p[0],t:p[1],ll:f.geometry.coordinates,e:e,kat:TAG_KAT.map(function(x){ return x[0]; }).indexOf(e[0][0])}); }); return o.sort(function(a,b){ return a.kat-b.kat || a.e[0][2]-b.e[0][2]; }); }
function tagEsSzoveg(x){ var nev={fe:'felső tagozat',el:'elemi tagozat'}[x[1]];
  return x[0]==='uj'?'új: '+nev+' '+tv2(x[2])+'-tól':x[0]==='szun'?nev+': szünetelt '+tv2(x[2])+'-tól, újraindult':nev+': utoljára '+tv2(x[2])+'-ban'; }
function tagHtml(k,t){
  var T=ISK.tag, s=T.telep[k+'|'+t]; if (!s) return '';
  var o='<div class="utp"><b class="c">'+esc(t)+'</b><div class="meta">'+(t!==k?esc(k)+' · ':'')+'beíratott tanulók a település iskoláiban (SIIIR)</div>';
  o+=tagEsemeny(s).map(function(x){ var K=TAG_KAT.filter(function(z){ return z[0]===x[0]; })[0]; return '<div><b style="color:'+K[2]+'">●</b> '+tagEsSzoveg(x)+'</div>'; }).join('');
  if (TAG_MEGJ[k+'|'+t]) o+='<div style="margin:4px 0;padding:4px 6px;border-left:3px solid #4dabf7;font-size:12.5px"><b>Helyismeret:</b> '+esc(TAG_MEGJ[k+'|'+t])+'</div>';
  o+='<table class="isktab evftab"><tr><th></th>'+T.evek.map(function(e){ return '<th>'+String(e).slice(2)+'/'+String(e+1).slice(2)+'</th>'; }).join('')+'</tr>'+
    [['e','elemi'],['a','felső']].map(function(z){ return '<tr><td>'+z[1]+'</td>'+s[z[0]].map(function(v){ return '<td class="'+(v?'':'evf0')+'">'+v+'</td>'; }).join('')+'</tr>'; }).join('')+'</table>';
  o+='<div class="meta" style="margin-top:4px">Ha egy tagozat „megszűnt”, a gyerekek a község másik iskolájába (anyaiskola) vagy a szomszéd faluba járnak; egy év kimaradása azt is jelentheti, hogy abban az évben nem volt ilyen korú gyerek. A 2020/21-es tanév hiányzik a forrásból.</div>';
  return o+'</div>';
}
function tagPopup(k,t){ var f=falvak.filter(function(f){ return f.properties.k===k && f.properties.n===t; })[0]; if (!f) return; popup.remove(); utPopup.setLngLat(f.geometry.coordinates).setHTML(tagHtml(k,t)).addTo(map); }
function tagValt(nev,S,b){ var K=nev?ISK.kozseg[nev]:ISK.megye; if (!K) return null; var s=K.szint[S[2]]; if (!s) return null; var a=s[K.evek.indexOf(b)], c=s[s.length-1]; return a?{a:a,c:c,v:Math.round((c-a)/a*1000)/10}:null; }
function iskTagAllit(){
  var m=iskAll.gm||'falu', S=tagSz(), b=S[3].indexOf(+iskAll.gb)>=0?+iskAll.gb:S[3][0]; iskAll.gb=b;
  var L=tagLista(), src=map.getSource('isktag');
  if (src) src.setData({type:'FeatureCollection',features:m==='falu'?L.map(function(x){ return {type:'Feature',geometry:{type:'Point',coordinates:x.ll},properties:{k:x.k,t:x.t,kat:x.kat,szoveg:x.t}}; }):[]});
  var M=ISK.megye, mf=M.szint['Általános (V–VIII.)'], i95=M.evek.indexOf(1995), uev=M.evek[M.evek.length-1];
  var megye='A megyében a felső tagozatosok száma '+uev+'-ig '+szam(mf[i95])+'-ről (1995) '+szam(mf[mf.length-1])+'-re csökkent ('+String(Math.round((mf[mf.length-1]-mf[i95])/mf[i95]*100)).replace('-','−')+'%, INS TEMPO). ';
  var va='<label>Mit mutasson: <select id="iskGm"><option value="falu"'+(m==='falu'?' selected':'')+'>Falvak: hol szűnt meg tagozat (2016–2025)</option><option value="koz"'+(m==='koz'?' selected':'')+'>Községek: hány diák maradt</option></select></label>';
  var sz, ex;
  if (m==='falu') {
    var db=[0,0,0,0]; L.forEach(function(x){ x.e.forEach(function(e){ db[TAG_KAT.map(function(z){ return z[0]; }).indexOf(e[0])]++; }); });
    sz=megye+'Falvanként a minisztérium iskolai adatai (SIIIR) 2016/17-től '+tv2(ISK.tag.evek[ISK.tag.evek.length-1])+'-ig követhetők. Ennyi idő alatt '+db[0]+' faluban szűnt meg a felső tagozat és '+db[1]+' faluban az elemi tagozat; '+db[2]+' helyen szünetelt egy tagozat, '+db[3]+' helyen indult új. Korábbra (1992-től) falvankénti adat nincs, csak községenkénti: válts a „Községek” nézetre. Kattints egy pontra: évenkénti létszám.';
    ex='<div class="hint" style="color:var(--ink);margin:4px 0">'+TAG_KAT.map(function(k,i){ return '<div><b style="color:'+k[2]+'">●</b> '+k[1]+': <b>'+db[i]+'</b></div>'; }).join('')+'</div>';
    ex+='<ol class="isklista taglista">'+L.map(function(x,j){ var K=TAG_KAT[x.kat]; return '<li data-k="'+esc(x.k)+'" data-t="'+esc(x.t)+'"><b class="h" style="color:'+K[2]+'">'+(j+1)+'.</b><span>'+esc(x.t)+'<small>'+(x.t!==x.k?esc(x.k)+' · ':'')+x.e.map(tagEsSzoveg).join('; ')+(TAG_MEGJ[x.k+'|'+x.t]?' · ℹ helyismeret':'')+'</small></span></li>'; }).join('')+'</ol>';
  } else {
    va+='<label>Szint: <select id="iskGsz">'+TAG_SZ.map(function(x){ return '<option value="'+x[0]+'"'+(x[0]===S[0]?' selected':'')+'>'+x[1]+'</option>'; }).join('')+'</select></label>'+
      '<label>Ehhez képest: <select id="iskGb">'+S[3].map(function(e){ return '<option value="'+e+'"'+(e===b?' selected':'')+'>'+tv2(e)+'</option>'; }).join('')+'</select></label>';
    var lista=[];
    kozsegek.forEach(function(f){ var nev=f.properties.nev_hu, r=tagValt(nev,S,b), v=r&&r.a>=10?r.v:null; map.setFeatureState({source:'kozsegek',id:f.properties.id},{isk_tag:v}); if (v!=null) lista.push([nev,v,r.a+' → '+r.c]); });
    map.setPaintProperty('isk-kozseg','fill-color',['case',['==',['feature-state','isk_tag'],null],'#cfcfcf',['interpolate',['linear'],['feature-state','isk_tag']].concat(TAG_ST)]);
    var R=tagValt(null,S,b); lista.sort(function(a,c){ return a[1]-c[1]; });
    sz=megye+'A község színe: hány százalékkal változott a '+S[5]+' tanulóinak száma '+tv2(b)+' és '+tv2(uev)+' között a község összes iskolájában (INS TEMPO). A megyében: '+(R?(R.v>0?'+':'')+szamT(R.v).replace('-','−')+'%':'–')+'. '+(S[0]==='el'?'Az elemi 2012-től számít az előkészítő osztállyal együtt, ezért korábbi évvel nem vethető össze. ':'1995-ös községi összevetés nincs, mert 2002–2004-ben 9 község vált ki, és előtte az anyaközségben számolták őket. ')+'Kattints egy községre: a kártyán a teljes idősor.';
    ex=iskSkalaJm(TAG_ST,'%','10-nél kevesebb diák '+tv2(b)+'-ban')+iskKozsegLista(lista,function(v){ return (v>0?'+':'')+szamT(v).replace('-','−')+'%'; },'Községek a változás szerint');
  }
  ex+='<p class="hint" style="color:var(--ink)">Források: Oktatási Minisztérium, SIIIR, beíratott tanulók egységenként és szintenként, 2016/17–'+tv2(ISK.tag.evek[ISK.tag.evek.length-1])+' (data.gov.ro; a 2015/16-os tanév kimarad, mert akkor több tagintézmény diákjai az anyaiskolánál szerepeltek, a 2020/21-es pedig, mert csak intézményi összeg van); INS TEMPO SCL103D, tanulók szintenként és községenként, 1995–'+uev+'. Saját számítás.</p>';
  return {va:va,sz:sz,ex:ex};
}
function jovoKartya(nev){
  var J=ISK.jovo, x=J&&J.kozseg[nev]; if (!x) return '';
  var t=J.evek[J.evek.length-1], el=jovoErtek(x,jovoMut('el'),t), fe=jovoErtek(x,jovoMut('fe'),t);
  var o='<h4>🔮 Ki jár majd iskolába? (előrejelzés '+tv2(t)+'-ig)</h4>'+jovoDg(nev);
  o+='<div class="nepkat" style="margin-top:4px">'+(el[0]?'<span>Elemi: <b>'+el[0]+' → '+el[1]+'</b> ('+elojel(el[2])+'%)</span>':'')+(fe[0]?'<span>Felső tagozat: <b>'+fe[0]+' → '+fe[1]+'</b> ('+elojel(fe[2])+'%)</span>':'')+
    '<span>Előkészítős '+t+' őszén: <b>'+Math.round(x.p[t][0])+'</b> (ma '+x.e[0]+')</span></div>';
  o+=dgOszlop({cimkek:EVF_ROV.map(function(r){ return r.replace('.',''); }),sorok:[{nev:tv2(J.alap),szin:'#adb5bd',v:x.e},{nev:tv2(t),szin:'#4dabf7',v:jovoKerek(x.p[t])}],W:320,H:120,ertek:Math.max.apply(null,x.e)<100,cim:'Évfolyamok most és '+tv2(t)+'-ban'})+
    '<div class="dgjm"><span><i style="background:#adb5bd"></i>'+tv2(J.alap)+' (SIIIR)</span><span><i style="background:#4dabf7"></i>'+tv2(t)+' (becslés)</span></div>';
  var tl=jovoTelep().filter(function(y){ return y.k===nev; });
  if (tl.length>1) o+='<table class="isktab"><tr><th>Település</th><th>Elemi</th><th>Felső</th></tr>'+tl.map(function(y){ var a=jovoErtek(y,jovoMut('el'),t), b=jovoErtek(y,jovoMut('fe'),t);
    var f=function(r){ return r[0]?r[0]+' → <b>'+r[1]+'</b>':'–'; }; return '<tr><td>'+esc(y.t)+'</td><td>'+f(a)+'</td><td>'+f(b)+'</td></tr>'; }).join('')+'</table>';
  var kv=veszTelep().filter(function(y){ return y.k===nev; }).map(function(y){ return [y.t,veszSor(y)]; }).filter(function(y){ return y[1][y[1].length-1]<20; });
  if (kv.length) o+='<div style="margin:4px 0">⚠ <b>Kis elemi tagozat '+tv2(t)+'-ban</b> (20 diák alatt, összevont osztályok): '+kv.map(function(y){ var n=y[1][y[1].length-1]; return esc(y[0])+' <b style="color:'+VESZ_KAT[veszKat(n)][3]+'">'+n+'</b>'; }).join(', ')+'. Térképen: „⚠ Összevont osztályok” nézet.</div>';
  o+='<p class="hint" style="color:var(--ink)">Folytonos vonal: INS TEMPO 2012–2024, a '+tv2(J.alap)+'-os pont a SIIIR évfolyamaiból; szaggatott vonal: becslés. Az új évjáratok a község születéseiből (INS TEMPO) és a mostani arányokból jönnek; ami már iskolában van, feljebb lép. Iskolabezárást, összevonást nem lát előre. Részletek: „🔮 Ki jár majd iskolába?” nézet.</p>';
  return o;
}
/* ---------- Helyi SIIIR-adatok (az iskola saját tanulólistájából; most csak Bögöz) – web/adat/helyi_siiir.js ---------- */
function helyiEgyseg(p){ var H=ISK.helyi, K=H&&H.kozseg[p.k]; if (!K) return null; var x=K.telep.filter(function(y){ return y.kod===String(p.c); })[0]; return x?[K.tanev,x]:null; }
function helyiKartya(nev){
  var H=ISK.helyi, K=H&&H.kozseg[nev]; if (!K) return '';
  var T=K.telep, ossz=T.reduce(function(s,x){ return s+x.ossz; },0), tav=T.reduce(function(s,x){ return s+(x.tavaly||0); },0);
  var cs=K.csoportok.map(function(c,i){ return T.some(function(x){ return x.csop[i]; })?i:-1; }).filter(function(i){ return i>=0; });
  var csNev={'kiscsoport':'kis','középső csoport':'középső','nagycsoport':'nagy','vegyes csoport':'vegyes'};
  var o='<h4>🧸 Óvodások '+K.tanev+' – az iskola SIIIR-listájából</h4>';
  o+='<div class="nepkat"><span>Óvodás a községben '+K.tanev+'-ben: <b>'+ossz+'</b></span><span>'+tv2(ISK.lEv)+'-ban (SIIIR, data.gov.ro): <b>'+tav+'</b> ('+elojel(tav?Math.round((ossz-tav)/tav*1000)/10:0)+'%)</span></div>';
  o+='<table class="isktab"><tr><th>Település</th><th>'+tv2(ISK.lEv).slice(2)+'</th><th>'+K.tanev.slice(2)+'</th>'+cs.map(function(i){ return '<th>'+csNev[K.csoportok[i]]+'</th>'; }).join('')+'</tr>'+
    T.map(function(x){ return '<tr><td>'+esc(x.t)+'</td><td>'+(x.tavaly==null?'–':x.tavaly)+'</td><td><b>'+x.ossz+'</b></td>'+cs.map(function(i){ return '<td>'+(x.csop[i]||'')+'</td>'; }).join('')+'</tr>'; }).join('')+
    '<tr><td><b>Összesen</b></td><td>'+tav+'</td><td><b>'+ossz+'</b></td>'+cs.map(function(i){ return '<td>'+T.reduce(function(s,x){ return s+x.csop[i]; },0)+'</td>'; }).join('')+'</tr></table>';
  var SZ=['#4dabf7','#f59f00','#51cf66','#cc5de8','#ff6b6b','#20c997'];
  var sorok=T.map(function(x,j){ return {nev:x.t,szin:SZ[j%SZ.length],v:x.kor}; });
  o+=dgOszlop({cimkek:K.korok.map(function(k){ return k.replace(' éves','').replace('2 év alatti','2 alatt'); }),sorok:sorok,W:320,H:130,ertek:1,cim:'Életkor '+K.kornap.slice(0,4)+'. szept. 1-jén (betöltött év)'})+dgJm(sorok);
  o+='<p class="hint" style="color:var(--ink)">Forrás: '+esc(K.forras)+'. A 2 évesek év végéig betöltik a 3-at, ezért járhatnak kiscsoportba. Ilyen részletes, friss adat csak ehhez a községhez van, mert a többi község iskoláinak listájához nem férünk hozzá; a térkép többi része mindenhol a nyilvános adatokból (INS TEMPO, data.gov.ro) készül.</p>';
  return o;
}
function iskInfo(){
  var el=$('#iIsk');
  if (allapot.tema==='isk' && ISK && ISK.felv && iskAll.m==='felv' && map.getSource('iskfelv') && iskInfo.utolso!==allapot.kozseg) { iskInfo.utolso=allapot.kozseg; iskFrissitCsakSzoveg(); }
  if (allapot.tema!=='isk' || !ISK || !allapot.kozseg) { el.hidden=true; return; }
  var nev=allapot.kozseg, l=ISK.f.filter(function(p){ return p.k===nev; });
  var db={}; l.forEach(function(p){ db[p.sz]=(db[p.sz]||0)+1; });
  var o='<h4>🏫 Oktatási intézmények a községben ('+l.length+')</h4><div class="nepkat">'+ISK_SZINT.filter(function(x){ return db[x[0]]; }).map(function(x){ return '<span><i style="background:'+x[2]+';border-radius:50%"></i>'+x[1]+': <b>'+db[x[0]]+'</b></span>'; }).join('')+'</div>';
  o+='<div class="lst">'+l.slice().sort(function(a,b){ return ['fel','lic','post','alt','ele','spec','ovo','bol'].indexOf(a.sz)-['fel','lic','post','alt','ele','spec','ovo','bol'].indexOf(b.sz); }).map(function(p){
    var ob=p.obac&&p.obac[p.obac.length-1], oe=p.oen&&p.oen[p.oen.length-1];
    var e=ob?' · érettségi '+ob[0]+': '+szamT(ob[5]):p.bac?' · érettségi '+p.bac[p.bac.length-1][0]+': '+szamT(p.bac[p.bac.length-1][1]):oe?' · képességvizsga '+oe[0]+': '+szamT(oe[3]):p.en?' · képességvizsga '+p.en[p.en.length-1][0]+': '+szamT(p.en[p.en.length-1][1]):'';
    return '<button type="button" data-i="'+p.i+'"><i style="background:'+ISK_SZIN[p.sz]+'"></i>'+esc(p.n)+' <small style="color:var(--mut)">'+esc(p.t)+e+'</small></button>'; }).join('')+'</div>';
  o+='<h4>🏘 Települések és legmagasabb szintű intézményük</h4>'+iskFaluTabla(nev);
  var K=ISK.kozseg&&ISK.kozseg[nev];
  if (K) o+='<h4>🥧 Kik tanulnak a községben? ('+tv2(K.evek[K.evek.length-1])+')</h4>'+iskKorDg(nev)+
    '<h4>📈 Diáklétszám '+K.evek[0]+'–'+K.evek[K.evek.length-1]+' (INS TEMPO)</h4>'+iskLetszDg(nev)+'<details class="iskreszl"><summary>Számokban</summary>'+iskIdosor(K)+'</details>';
  var ef=iskEvfFalvak().filter(function(x){ return x.k===nev; });
  if (ef.length) o+='<h4>🕳 Évfolyamok '+tv2(ISK.lEv)+' (piros: nincs diák, sárga: összevont osztály)</h4>'+ef.sort(function(a,b){ return b.n-a.n; }).map(function(x){ return '<div style="font-size:12.5px;font-weight:600;margin-top:4px">'+esc(x.t)+(x.hiany.length?' <span style="color:#e8590c">· hiányzik: '+evfTartomany(x.hiany)+'</span>':'')+'</div>'+iskEvfTabla(x); }).join('');
  if (ISK.jovo) o+=jovoKartya(nev);
  if (ISK.tny) o+=tnyKartya(nev);
  o+=iskUtan(nev,false);
  o+=helyiKartya(nev);
  var ej=iskEvjaratDg(nev); if (ej) o+='<h4>👶 Évjáratok: született és ma itt lakik</h4>'+ej;
  var en=iskEnDg(nev);
  if (en) { var V=iskVizsga(nev), M=iskVizsga(null), e3=ISK.evek.en.slice(-3), r=function(k,o2){ var x=vkIdoszak(o2.en,e3,k).v; return x==null?'–':szamT(iskKerek(x,k==='p5'?0:2))+(k==='p5'?'%':''); };
    o+='<h4>📝 Képességvizsga: a község iskolái és a megye</h4>'+en+'<table class="isktab"><tr><th>'+e3[0]+'–'+e3[2]+'</th><th>Átlag</th><th>Román</th><th>Matek</th><th>Anyany.</th><th>≥5</th></tr>'+
      '<tr><td>község</td><td><b>'+r('atl',V)+'</b></td><td>'+r('ro',V)+'</td><td>'+r('ma',V)+'</td><td>'+r('an',V)+'</td><td>'+r('p5',V)+'</td></tr><tr><td>megye</td><td>'+r('atl',M)+'</td><td>'+r('ro',M)+'</td><td>'+r('ma',M)+'</td><td>'+r('an',M)+'</td><td>'+r('p5',M)+'</td></tr></table>'; }
  var ba=iskBacDg(nev); if (ba) o+='<h4>🎓 Érettségi: a község líceumai és a megye</h4>'+ba+iskBacDg(nev,320,120,'pr');
  if (ISK.felv) { var fel=iskFelvKozsegSorok(nev,[ISK.felv.evek[ISK.felv.evek.length-1]]);
    if (fel.length) { var fm=iskFelvMut(fel), ids=l.map(function(p){ return p.i; });
      o+='<h4>🎒 Hova mentek tovább a nyolcadikosok? ('+ISK.felv.evek[ISK.felv.evek.length-1]+')</h4>'+iskFelvHova(ids,10)+iskFelvProfDg(fm); } }
  el.innerHTML=o; el.hidden=false;
  el.querySelectorAll('.lst button').forEach(function(b){ b.addEventListener('click',function(){ iskMutat(+b.dataset.i); }); });
}
function iskFrissitCsakSzoveg(){ var L=iskFelvAllit(); $('#iskSzoveg').textContent=L.sz; }
function iskFelvProfDg(fm){ var P=ISK.felv.profil; return dgKor(fm.prof.map(function(v,j){ return [P[j],v,FELV_SZIN[j]]; }).filter(function(t){ return t[1]>0; }),'Profilok','fő'); }
document.querySelectorAll('[data-im]').forEach(function(b){ b.addEventListener('click',function(){ iskAll.m=b.dataset.im; utPopup.remove(); iskFrissit(); }); });

/* ---------- Védett területek téma: Natura 2000 és hazai védettség ---------- */
var VED=null;
var VED_SZIN={sci:'#2fbf71',spa:'#40a4ff',np:'#ff8c1a',pn:'#ffb000',rez:'#ffb000',em:'#ffd23f',mas:'#ffb000'};
var VED_NEV={sci:'Natura 2000 · élőhelyvédelmi',spa:'Natura 2000 · madárvédelmi',np:'Nemzeti park',pn:'Natúrpark',rez:'Rezervátum',em:'Természeti emlék',mas:'Védett terület'};
var VED_HAZAI=['np','pn','rez','em','mas'];
var vedPopup=new maplibregl.Popup({closeButton:true,closeOnClick:false,maxWidth:'340px',offset:10});
function vedBetolt(kesz){ scriptBetolt('adat/vedett.js','HARGITA_VEDETT',function(){ VED=window.HARGITA_VEDETT; kesz(); }); }
function vedReteg(){
  if (map.getSource('ved')) return;
  if (!map.hasImage('ved-sraff')) {
    var c=document.createElement('canvas'); c.width=c.height=16; var g=c.getContext('2d');
    g.strokeStyle='rgba(64,164,255,0.85)'; g.lineWidth=2.2;
    for (var i=-16;i<=16;i+=8){ g.beginPath(); g.moveTo(i,16); g.lineTo(i+16,0); g.stroke(); }
    map.addImage('ved-sraff',g.getImageData(0,0,16,16),{pixelRatio:1});
  }
  var pontok=VED.teruletek.features.filter(function(f){ return VED_HAZAI.indexOf(f.properties.k)>=0 && f.properties.km<3; }).map(function(f){
    var b=f.properties.bb; return {type:'Feature',properties:f.properties,geometry:{type:'Point',coordinates:[(b[0]+b[2])/2,(b[1]+b[3])/2]}}; });
  map.addSource('ved',{type:'geojson',data:VED.teruletek,attribution:'Védett területek: UNEP-WCMC és IUCN, Protected Planet (WDPA)'});
  map.addSource('ved-pont',{type:'geojson',data:{type:'FeatureCollection',features:pontok}});
  map.addSource('ved-kiemel',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
  var H=['in',['get','k'],['literal',VED_HAZAI]];
  map.addLayer({id:'ved-sci',type:'fill',source:'ved',filter:['==',['get','k'],'sci'],layout:{visibility:'none'},paint:{'fill-color':'#2fbf71','fill-opacity':0.3}},'maszk');
  map.addLayer({id:'ved-spa',type:'fill',source:'ved',filter:['==',['get','k'],'spa'],layout:{visibility:'none'},paint:{'fill-pattern':'ved-sraff','fill-opacity':0.75}},'maszk');
  map.addLayer({id:'ved-haz',type:'fill',source:'ved',filter:H,layout:{visibility:'none'},paint:{'fill-color':['match',['get','k'],'np','#ff8c1a','#ffb000'],'fill-opacity':['match',['get','k'],'np',0.22,0.45]}},'maszk');
  map.addLayer({id:'ved-sci-vonal',type:'line',source:'ved',filter:['==',['get','k'],'sci'],layout:{visibility:'none','line-join':'round'},paint:{'line-color':'#7dffb4','line-width':['interpolate',['linear'],['zoom'],8,1.2,13,2.6]}},'maszk');
  map.addLayer({id:'ved-spa-vonal',type:'line',source:'ved',filter:['==',['get','k'],'spa'],layout:{visibility:'none','line-join':'round'},paint:{'line-color':'#8fd0ff','line-width':['interpolate',['linear'],['zoom'],8,1.2,13,2.4],'line-dasharray':[3,2]}},'maszk');
  map.addLayer({id:'ved-haz-vonal',type:'line',source:'ved',filter:H,layout:{visibility:'none','line-join':'round'},paint:{'line-color':['match',['get','k'],'np','#ff8c1a','#ffcf4d'],'line-width':['interpolate',['linear'],['zoom'],8,['match',['get','k'],'np',2.4,1.4],13,['match',['get','k'],'np',4,2.6]]}},'maszk');
  map.addLayer({id:'ved-pont',type:'circle',source:'ved-pont',maxzoom:12,layout:{visibility:'none'},paint:{'circle-radius':['interpolate',['linear'],['zoom'],7,3.5,11,6],'circle-color':'#ffb000','circle-stroke-color':'#3a2500','circle-stroke-width':1.5}});
  map.addLayer({id:'ved-pont-nev',type:'symbol',source:'ved-pont',minzoom:10,maxzoom:13,layout:{visibility:'none','text-field':['get','n'],'text-font':['Noto Sans Medium'],'text-size':12.5,'text-offset':[0,0.8],'text-anchor':'top','text-padding':2},paint:{'text-color':'#ffe08a','text-halo-color':'#2a1d00','text-halo-width':1.6}});
  map.addLayer({id:'ved-kiemel',type:'line',source:'ved-kiemel',layout:{'line-join':'round'},paint:{'line-color':'#ffd23f','line-width':5,'line-opacity':0.95}});
  vedSzin();
}
function vedSzin(){
  if (!map.getLayer('ved-sci')) return;
  var sotet=SOTET_ALAP[allapot.alap];
  map.setPaintProperty('ved-sci-vonal','line-color',sotet?'#7dffb4':'#11803f');
  map.setPaintProperty('ved-spa-vonal','line-color',sotet?'#8fd0ff':'#1565b8');
  map.setPaintProperty('ved-pont-nev','text-color',sotet?'#ffe08a':'#6b4300');
  map.setPaintProperty('ved-pont-nev','text-halo-color',sotet?'#2a1d00':'rgba(255,255,255,0.92)');
}
function vedLathatok(){ var be=allapot.tema==='ved'&&VED; return {sci:be&&$('#kVedSci').checked, spa:be&&$('#kVedSpa').checked, haz:be&&$('#kVedHaz').checked}; }
function vedFrissit(){
  var l=vedLathatok(), vis=function(b){ return b?'visible':'none'; };
  if (map.getLayer('ved-sci')) {
    ['ved-sci','ved-sci-vonal'].forEach(function(id){ map.setLayoutProperty(id,'visibility',vis(l.sci)); });
    ['ved-spa','ved-spa-vonal'].forEach(function(id){ map.setLayoutProperty(id,'visibility',vis(l.spa)); });
    ['ved-haz','ved-haz-vonal','ved-pont','ved-pont-nev'].forEach(function(id){ map.setLayoutProperty(id,'visibility',vis(l.haz)); });
    if (allapot.tema!=='ved') { map.getSource('ved-kiemel').setData({type:'FeatureCollection',features:[]}); vedPopup.remove(); }
  }
  vedInfo();
  if (allapot.tema!=='ved'||!VED) return;
  var M=VED.megye, sz=function(x){ return Math.round(x/M.km*1000)/10; };
  $('#vedStat').innerHTML='<div style="font-weight:700;margin-top:6px">Hargita megye '+szam(M.km)+' km²-éből</div>'+
    '<div class="vedarany" title="Natura 2000"><i style="width:'+sz(M.n2k)+'%;background:#2fbf71"></i></div>'+
    '<div style="font-size:14px"><b>'+szam(M.n2k)+' km² ('+szam(sz(M.n2k))+'%) Natura 2000</b> terület, ebből élőhelyvédelmi '+szam(M.sci)+' km², madárvédelmi '+szam(M.spa)+' km² (a kettő sok helyen fedi egymást).</div>'+
    '<div class="vedarany" title="Hazai védettség"><i style="width:'+Math.max(0.6,sz(M.hazai))+'%;background:#ffb000"></i></div>'+
    '<div style="font-size:14px"><b>'+szam(M.hazai)+' km² ('+szam(sz(M.hazai))+'%)</b> hazai védettség (nemzeti park, rezervátum, természeti emlék).</div>'+
    '<p class="hint" style="margin-top:4px">Összehasonlításul: Románia területének kb. negyede Natura 2000.</p>';
  var csop=[['sci','🌿 Natura 2000: élőhelyvédelmi'],['spa','🐦 Natura 2000: madárvédelmi'],['haz','🏞 Hazai védettség']], o='';
  csop.forEach(function(c){
    var fs=VED.teruletek.features.filter(function(f){ return c[0]==='haz'?VED_HAZAI.indexOf(f.properties.k)>=0:f.properties.k===c[0]; })
      .sort(function(a,b){ return b.properties.mkm-a.properties.mkm; });
    if (!fs.length) return;
    o+='<h3>'+c[1]+' ('+fs.length+')</h3>'+fs.map(function(f){ var p=f.properties;
      return '<button type="button" data-vid="'+p.id+'"><i style="background:'+VED_SZIN[p.k]+'"></i><span>'+esc(p.n)+'<small>'+(p.kod?p.kod+' · ':'')+(c[0]==='haz'?VED_NEV[p.k]+' · ':'')+vedKm(p)+'</small></span></button>'; }).join('');
  });
  $('#vedLista').innerHTML=o;
  $('#vedLista').querySelectorAll('[data-vid]').forEach(function(b){ b.addEventListener('click',function(){ vedMutat(+b.dataset.vid); }); });
}
function vedKm(p){ var v=function(x){ return x<10?szam(Math.round(x*10)/10):szam(Math.round(x)); }; return p.mkm<p.km-0.5?v(p.mkm)+' km² a megyében (összesen '+v(p.km)+' km²)':v(p.km)+' km²'; }
function vedTerulet(id){ return VED.teruletek.features.filter(function(f){ return f.properties.id===id; })[0]; }
function vedMutat(id){
  var f=vedTerulet(id); if (!f) return;
  var p=f.properties, k=p.k==='sci'?'#kVedSci':p.k==='spa'?'#kVedSpa':'#kVedHaz';
  if (!$(k).checked){ $(k).checked=true; vedFrissit(); }
  korStop(); mobilCsuk();
  map.getSource('ved-kiemel').setData(f);
  map.fitBounds([[p.bb[0],p.bb[1]],[p.bb[2],p.bb[3]]],{padding:panelPadding(),maxZoom:13.5,pitch:allapot.d3?55:0,duration:1300});
  vedPopup.setLngLat([(p.bb[0]+p.bb[2])/2,(p.bb[1]+p.bb[3])/2]).setHTML('<div class="vedp">'+vedHtml(p,true)+'</div>').addTo(map);
}
function vedHtml(p,hosszu){
  var mv=p.mv, o='<div class="t" style="border-color:'+VED_SZIN[p.k]+'"><b>'+esc(p.n)+'</b><div class="m">'+VED_NEV[p.k]+(p.kod?' · '+p.kod:'')+(p.ev?' · '+p.ev+' óta':'')+' · '+vedKm(p)+'</div>'+
    (p.n!==p.ro?'<div class="m">Románul: '+esc(p.ro)+'</div>':'');
  if (mv && mv.kiem) {
    o+='<div style="margin-top:4px">'+esc(mv.taj)+'</div>';
    if (mv.kiem.length) o+='<div class="mitc">Amit véd</div><div class="mit">'+mv.kiem.map(function(x){ return '<span>'+x[0]+' '+esc(x[1])+'</span>'; }).join('')+'</div>';
    if (hosszu) {
      var n=0; mv.csop.forEach(function(c){ n+=c[2].length; });
      o+='<details><summary>Teljes lista: '+(n?n+' védett faj, ':'')+mv.eh.length+' élőhelytípus</summary>'+
        mv.csop.map(function(c){ return '<p><b>'+c[0]+' '+esc(c[1])+':</b> '+c[2].map(esc).join(', ')+'</p>'; }).join('')+
        (mv.eh.length?'<p><b>🌿 Élőhelyek:</b> '+mv.eh.map(esc).join(', ')+'</p>':'')+
        '<p class="m">Forrás: Hargita megye területrendezési terve (PATJ, 2023), a Natura 2000-adatlapok alapján.</p></details>'+eloVedSor(p);
      o+='<div class="m" style="margin-top:3px">'+esc(p.ksz)+'</div>';
    }
  } else if (mv && mv.tip) {
    o+='<div style="margin-top:4px">'+mv.em+' <b>'+esc(mv.tip)+':</b> '+esc(mv.taj)+'</div>';
    if (hosszu) o+='<div class="m" style="margin-top:3px">'+esc(p.ksz)+'</div>';
  } else if (hosszu||p.sz) o+='<div style="margin-top:3px">'+esc(p.sz||p.ksz)+'</div>';
  return o+'</div>';
}
// Pont a sokszögben (GeoJSON Polygon / MultiPolygon), lyukakkal együtt
function pontBenne(ll,geom){
  function gyuru(r){ var b=false; for (var i=0,j=r.length-1;i<r.length;j=i++){ var xi=r[i][0],yi=r[i][1],xj=r[j][0],yj=r[j][1]; if (((yi>ll[1])!==(yj>ll[1])) && (ll[0]<(xj-xi)*(ll[1]-yi)/(yj-yi)+xi)) b=!b; } return b; }
  function poli(P){ if (!gyuru(P[0])) return false; for (var i=1;i<P.length;i++) if (gyuru(P[i])) return false; return true; }
  if (geom.type==='Polygon') return poli(geom.coordinates);
  if (geom.type==='MultiPolygon') return geom.coordinates.some(poli);
  if (geom.type==='GeometryCollection') return geom.geometries.some(function(g){ return pontBenne(ll,g); });
  return false;
}
function vedItt(ll,mind){
  var l=vedLathatok();
  return VED.teruletek.features.filter(function(f){ var k=f.properties.k, lat=k==='sci'?l.sci:k==='spa'?l.spa:l.haz; var b=f.properties.bb;
    return (mind||lat) && ll[0]>=b[0]&&ll[0]<=b[2]&&ll[1]>=b[1]&&ll[1]<=b[3] && pontBenne(ll,f.geometry); })
    .sort(function(a,b){ return a.properties.km-b.properties.km; });
}
function vedKattint(e){
  if (allapot.tema!=='ved'||!VED) return false;
  var ll=[e.lngLat.lng,e.lngLat.lat], box=[[e.point.x-8,e.point.y-8],[e.point.x+8,e.point.y+8]];
  var pt=map.getLayer('ved-pont')?map.queryRenderedFeatures(box,{layers:['ved-pont']}):[];
  var fs=pt.length?[vedTerulet(pt[0].properties.id)]:vedItt(ll);
  var nev=kozsegItt(e.lngLat), gomb=nev&&nev!==allapot.kozseg?'<button class="pGomb" data-k="'+esc(nev)+'">→ '+esc(nev)+' kiválasztása</button>':'';
  var h;
  if (!fs.length) { h='<b>Itt nincs védett terület</b><div class="m" style="opacity:.85">(a bekapcsolt rétegek szerint)</div>'; map.getSource('ved-kiemel').setData({type:'FeatureCollection',features:[]}); }
  else {
    h=(fs.length>1?'<b>Itt '+fs.length+'-féle védettség érvényes egyszerre:</b>':'')+fs.map(function(f){ return vedHtml(f.properties,fs.length===1); }).join('');
    map.getSource('ved-kiemel').setData(fs[0]);
  }
  vedPopup.setLngLat(e.lngLat).setHTML('<div class="vedp">'+h+'</div>'+gomb).addTo(map);
  var b=vedPopup.getElement().querySelector('.pGomb'); if (b) b.addEventListener('click',function(){ vedPopup.remove(); valaszt(b.dataset.k); });
  return true;
}
function vedInfo(){
  var el=$('#iVed');
  if (allapot.tema!=='ved' || !VED || !allapot.kozseg || !VED.kozseg[allapot.kozseg]) { el.hidden=true; return; }
  var k=VED.kozseg[allapot.kozseg];
  var o='<div style="font-weight:700;margin-bottom:4px">🌿 Védett területek a községben</div>'+
    '<div class="szamok"><div>Natura 2000<b style="color:#1d9a57">'+szam(k.n2k)+'%</b></div><div>bármilyen védettség<b>'+szam(k.barmi)+'%</b></div></div>';
  if (!k.t.length) o+='<p class="hint">A község területén nincs védett terület.</p>';
  else o+=k.t.map(vedTerulet).filter(Boolean).sort(function(a,b){ return a.properties.km-b.properties.km; }).map(function(f){ var p=f.properties;
    return '<button type="button" class="vt" data-vid="'+p.id+'"><i class="p" style="background:'+VED_SZIN[p.k]+'"></i><span>'+esc(p.n)+'<small>'+VED_NEV[p.k]+(p.kod?' · '+p.kod:'')+'</small></span></button>'; }).join('');
  el.innerHTML=o; el.hidden=false;
  el.querySelectorAll('[data-vid]').forEach(function(b){ b.addEventListener('click',function(){ vedMutat(+b.dataset.vid); }); });
}
// az idegenvezetőnek: milyen védettség alatt áll a megnevezett hely
function vedKiemSor(fs){
  var l=[]; fs.forEach(function(f){ var mv=f.properties.mv; if (mv&&mv.kiem) mv.kiem.forEach(function(x){ if (l.length<3&&l.indexOf(x[1])<0) l.push(x[1]); }); });
  return l.length?'<br><span style="opacity:.85">Védett: '+l.map(esc).join(', ')+'</span>':'';
}
function vedSor(ll){
  if (allapot.tema!=='ved' || !VED) return '';
  var fs=vedItt(ll,true); if (!fs.length) return '';
  var n2k=fs.filter(function(f){ return f.properties.k==='sci'||f.properties.k==='spa'; }), haz=fs.filter(function(f){ return VED_HAZAI.indexOf(f.properties.k)>=0; });
  return '<div class="szoveg" style="margin-top:4px">🌿 '+(haz.length?esc(VED_NEV[haz[0].properties.k])+': '+esc(haz[0].properties.n)+(n2k.length?' · ':''):'')+(n2k.length?'Natura 2000: '+esc(n2k[n2k.length-1].properties.n):'')+vedKiemSor(fs)+'</div>';
}
['#kVedSci','#kVedSpa','#kVedHaz'].forEach(function(id){ $(id).addEventListener('change',function(){ vedPopup.remove(); vedFrissit(); }); });

/* ---------- Élővilág téma: GBIF-megfigyelések (megye) és a bögözi iNaturalist-projekt ---------- */
var ELO=null, ELO_VED=null, eloAll={m:'megye', cs:''};
var ELO_SKALA={megye:[1,'#fff3b0',5,'#c7e9a0',20,'#7fcf8f',60,'#36a98a',150,'#1d7a85',400,'#24466e'],
               bogoz:[1,'#fff3b0',3,'#c7e9a0',8,'#7fcf8f',20,'#36a98a',45,'#1d7a85',90,'#24466e']};
var eloPopup=new maplibregl.Popup({closeButton:true,closeOnClick:false,maxWidth:'360px',offset:10,focusAfterOpen:false});
// ha a felugró ablak kilóg a térképről (alacsony telefonképernyő), a térkép annyit csúszik, hogy beférjen
function popupBefer(pp){
  requestAnimationFrame(function(){
    var el=pp.getElement(); if (!el) return;
    el.querySelectorAll('.vedp').forEach(function(v){ v.scrollTop=0; });
    var r=el.getBoundingClientRect(), m=map.getContainer().getBoundingClientRect(), dx=0, dy=0;
    if (r.top<m.top+6) dy=r.top-m.top-6; else if (r.bottom>m.bottom-6) dy=r.bottom-m.bottom+6;
    if (r.left<m.left+6) dx=r.left-m.left-6; else if (r.right>m.right-6) dx=r.right-m.right+6;
    if (dx||dy) map.panBy([dx,dy],{duration:300});
  });
}
function eloBetolt(kesz){
  scriptBetolt('adat/elovilag.js','HARGITA_ELO',function(){
    ELO=window.HARGITA_ELO; ELO.CS={}; ELO.csoportok.forEach(function(c){ ELO.CS[c[0]]={e:c[1],n:c[2]}; });
    if (!ELO.gbif) { eloAll.m='bogoz'; var mb=$('[data-em="megye"]'); if (mb) mb.hidden=true; }
    if (!ELO.bogoz) { var bb=$('[data-em="bogoz"]'); if (bb) bb.hidden=true; }
    kesz();
  });
}
function eloVedBetolt(kesz){ scriptBetolt('adat/elovilag_ved.js','HARGITA_ELO_VED',function(){ ELO_VED=window.HARGITA_ELO_VED; kesz(); },kesz); }
function eloForras(){ return eloAll.m==='bogoz'?ELO.bogoz:ELO.gbif; }
// a négyzetek fajszáma a kiválasztott csoportra
function eloRacsAdat(){
  var F=eloForras(); if (!F) return {type:'FeatureCollection',features:[]};
  var faj=eloAll.m==='bogoz'?F.taxonok:F.fajok, cf=eloAll.m==='bogoz'?F.cfaj:F.cfajok, cs=eloAll.cs;
  F.racs.features.forEach(function(f){
    var l=cf[f.properties.id], fs=0, n=0;
    l.forEach(function(x){ if (!cs||faj[x[0]][2]===cs){ fs++; n+=x[1]; } });
    f.properties.fs=fs; f.properties.ns=n;
  });
  return {type:'FeatureCollection',features:F.racs.features.filter(function(f){ return f.properties.fs>0; })};
}
function eloReteg(){
  if (map.getSource('elo-racs')) return;
  map.addSource('elo-racs',{type:'geojson',data:{type:'FeatureCollection',features:[]},attribution:'Élővilág: GBIF.org, iNaturalist'});
  map.addLayer({id:'elo-racs',type:'fill',source:'elo-racs',layout:{visibility:'none'},paint:{'fill-color':'#7fcf8f','fill-opacity':0.72}},'maszk');
  map.addLayer({id:'elo-racs-vonal',type:'line',source:'elo-racs',layout:{visibility:'none'},paint:{'line-color':'rgba(20,40,50,0.45)','line-width':['interpolate',['linear'],['zoom'],8,0.2,13,0.9]}},'maszk');
  map.addSource('elo-kiemel',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
  map.addLayer({id:'elo-kiemel',type:'line',source:'elo-kiemel',paint:{'line-color':'#ffd23f','line-width':3.5}});
}
function eloFrissit(){
  var be=allapot.tema==='elo' && ELO;
  if (!map.getLayer('elo-racs')) { eloInfo(); return; }
  ['elo-racs','elo-racs-vonal','elo-kiemel'].forEach(function(id){ map.setLayoutProperty(id,'visibility',be?'visible':'none'); });
  document.querySelectorAll('[data-em]').forEach(function(b){ b.setAttribute('aria-pressed',b.dataset.em===eloAll.m); });
  if (!be) { eloPopup.remove(); eloInfo(); return; }
  var F=eloForras();
  if (!F) { $('#eloSzoveg').textContent='Ehhez a nézethez még nincs adat.'; $('#eloJm').innerHTML=''; $('#eloExtra').innerHTML=''; map.getSource('elo-racs').setData({type:'FeatureCollection',features:[]}); return; }
  map.getSource('elo-racs').setData(eloRacsAdat());
  map.getSource('elo-kiemel').setData({type:'FeatureCollection',features:[]});
  var sk=ELO_SKALA[eloAll.m];
  map.setPaintProperty('elo-racs','fill-color',['interpolate',['linear'],['get','fs']].concat(sk));
  // csoportszűrő
  var db={}; (eloAll.m==='bogoz'?F.taxonok:F.fajok).forEach(function(x){ db[x[2]]=(db[x[2]]||0)+1; });
  $('#eloCs').innerHTML='<button type="button" data-ecs="" aria-pressed="'+(!eloAll.cs)+'">Mind</button>'+ELO.csoportok.filter(function(c){ return db[c[0]]; }).map(function(c){
    return '<button type="button" data-ecs="'+c[0]+'" aria-pressed="'+(eloAll.cs===c[0])+'" title="'+esc(c[2])+'">'+c[1]+' '+esc(c[2])+' <small>'+szam(db[c[0]])+'</small></button>'; }).join('');
  $('#eloCs').querySelectorAll('[data-ecs]').forEach(function(b){ b.addEventListener('click',function(){ eloAll.cs=b.dataset.ecs; eloPopup.remove(); eloFrissit(); }); });
  var stops=[]; for (var i=0;i<sk.length;i+=2) stops.push('<span><i style="background:'+sk[i+1]+'"></i>'+(i+2<sk.length?sk[i]+'–'+(sk[i+2]-1):sk[i]+' felett')+'</span>');
  var cim=eloAll.cs?ELO.CS[eloAll.cs].e+' '+ELO.CS[eloAll.cs].n:'minden élőlény';
  $('#eloJm').innerHTML='<div style="font-size:13px;font-weight:600;margin:2px 0">Hányféle élőlényt figyeltek meg a négyzetben ('+esc(cim)+'), kb. '+(eloAll.m==='bogoz'?'250 × 250 m':'2 × 2 km')+'</div><div class="nepkat">'+stops.join('')+'</div>';
  if (eloAll.m==='megye') eloMegyePanel(F); else eloBogozPanel(F);
  eloInfo();
}
function eloSav(par,mx,szin){ return par.map(function(x){ return '<span>'+x[0]+'</span><div class="sv"><i style="width:'+Math.max(1,x[1]/mx*100)+'%;background:'+(szin||'#36a98a')+'"></i></div><b>'+szam(x[1])+'</b>'; }).join(''); }
function eloCsSav(cs){
  var p=Object.keys(cs).map(function(k){ return [k,cs[k]]; }).sort(function(a,b){ return b[1]-a[1]; });
  var mx=p.length?p[0][1]:1;
  return '<div class="elosav">'+eloSav(p.map(function(x){ return [ELO.CS[x[0]].e+' '+esc(ELO.CS[x[0]].n),x[1]]; }),mx)+'</div>';
}
var IUCN_HU={CR:'kritikusan veszélyeztetett',EN:'veszélyeztetett',VU:'sérülékeny',NT:'mérsékelten fenyegetett',EW:'vadon kihalt',EX:'kihalt'};
function eloFajNev(x){ return x[1]?'<b>'+esc(x[1])+'</b> <i>'+esc(x[0])+'</i>':'<i>'+esc(x[0])+'</i>'; }
function eloMegyePanel(F){
  var M=F.meta, lista=F.fajok.filter(function(x){ return !eloAll.cs||x[2]===eloAll.cs; });
  $('#eloSzoveg').textContent='A GBIF (Global Biodiversity Information Facility) a világ élővilág-megfigyeléseit gyűjti egy helyre: múzeumi gyűjteményeket, kutatók felméréseit, madarászok (eBird) és lelkes amatőrök (iNaturalist) adatait. Hargita megyéből '+szam(M.rekord)+' helyhez kötött megfigyelés és '+szam(M.faj)+' faj szerepel benne. A térkép azt mutatja, hol hány fajt figyeltek meg; a fehér foltokon nem feltétlenül kevés az élőlény, lehet, hogy csak senki nem járt ott és jegyzett fel semmit. Kattints egy négyzetre a fajlistáért.';
  var ev=M.evek.filter(function(x){ return x[0]>=2000; }), mx=Math.max.apply(null,ev.map(function(x){ return x[1]; }).concat([1]));
  $('#eloExtra').innerHTML='<div class="eloszam"><div>megfigyelés<b>'+szam(M.rekord)+'</b></div><div>faj<b>'+szam(M.faj)+'</b></div><div>adatkészlet<b>'+szam(M.adatkeszlet)+'</b></div></div>'+
    '<div style="font-size:13px;font-weight:600;margin-top:8px">Leggyakrabban feljegyzett fajok'+(eloAll.cs?' ('+esc(ELO.CS[eloAll.cs].n.toLowerCase())+')':'')+'</div><ol class="elolista">'+lista.slice(0,10).map(function(x){ return '<li>'+eloFajNev(x)+' <small>'+szam(x[3])+'</small></li>'; }).join('')+'</ol>'+
    '<div style="font-size:13px;font-weight:600;margin-top:8px">Megfigyelések évenként</div><div class="eloev">'+ev.map(function(x){ return '<i title="'+x[0]+': '+szam(x[1])+'" style="height:'+Math.max(2,x[1]/mx*100)+'%"></i>'; }).join('')+'</div><div class="eloevsk"><span>'+(ev[0]?ev[0][0]:'')+'</span><span>'+(ev.length?ev[ev.length-1][0]:'')+'</span></div>'+
    '<p class="hint">Forrás: '+esc(M.idezes)+'. Legnagyobb adatkészletek: '+M.top_adatk.slice(0,4).map(function(a){ return esc(a[0])+' ('+szam(a[1])+')'; }).join(', ')+'. A pontatlan helyű (5 km-nél bizonytalanabb) rekordok kimaradtak. A megfigyelések négyzetekbe összesítve, hogy a ritka fajok pontos helye ne legyen kiolvasható.</p>';
}
function eloKep(k,meret){
  if (!k) return '';
  return '<a class="elokep" href="'+esc(k[3])+'" target="_blank" rel="noopener" title="Fotó: iNaturalist, '+esc(k[1].toUpperCase())+' – a szerző neve a megfigyelés oldalán"><img loading="lazy" src="'+esc(k[0])+'" alt="" style="width:'+meret+'px;height:'+meret+'px"></a>';
}
function eloBogozPanel(B){
  var lista=B.taxonok.filter(function(x){ return (!eloAll.cs||x[2]===eloAll.cs) && x[6]; });
  var hon=B.honap, mx=Math.max.apply(null,hon.map(function(x){ return x[1]; }));
  var HO=['jan.','febr.','márc.','ápr.','máj.','jún.','júl.','aug.','szept.','okt.','nov.','dec.'];
  $('#eloSzoveg').textContent=B.projekt.leiras.split('\n')[0];
  $('#eloExtra').innerHTML='<div class="eloszam"><div>megfigyelés<b>'+szam(B.n)+'</b></div><div>faj<b>'+szam(B.faj)+'</b></div><div>szakértők megerősítették<b>'+Math.round(B.kutatasi/B.n*100)+'%</b></div></div>'+
    '<div style="font-size:13px;font-weight:600;margin-top:8px">Mit fotóztak?</div>'+eloCsSav(B.cs)+
    '<div style="font-size:13px;font-weight:600;margin-top:8px">Mikor?</div><div class="elosav">'+eloSav(hon.map(function(x){ return [HO[+x[0].slice(5)-1]+' '+x[0].slice(0,4),x[1]]; }),mx,'#c98a2b')+'</div>'+
    '<div style="font-size:13px;font-weight:600;margin-top:8px">Leggyakrabban megfigyelt fajok'+(eloAll.cs?' ('+esc(ELO.CS[eloAll.cs].n.toLowerCase())+')':'')+'</div><div class="elogal">'+lista.slice(0,12).map(function(x){
      return '<figure>'+eloKep(x[6],84)+'<figcaption>'+esc(x[1]||x[0])+' <small>'+x[3]+'×</small></figcaption></figure>'; }).join('')+'</div>'+
    '<p class="hint"><a href="'+esc(B.projekt.link)+'" target="_blank" rel="noopener">A projekt az iNaturalist-en ↗</a> · letöltve: '+esc(B.letoltve)+'. A megfigyelések kb. 250 m-es négyzetekbe összesítve. A fotók CC BY-NC licencűek; a szerző neve a megfigyelés iNaturalist-oldalán látszik (kattints a képre). „Szakértők megerősítették” = kutatási szintű megfigyelés: legalább két felhasználó egyetért a fajban; csak ezek jutnak el a GBIF-be is.</p>';
}
function eloKattint(e){
  if (allapot.tema!=='elo' || !ELO || !eloForras()) return false;
  var f=map.queryRenderedFeatures(e.point,{layers:['elo-racs']});
  if (!f.length) return false;
  var F=eloForras(), bog=eloAll.m==='bogoz', id=f[0].properties.id;
  var cell=F.racs.features.filter(function(x){ return x.properties.id===id; })[0];
  map.getSource('elo-kiemel').setData(cell);
  var faj=bog?F.taxonok:F.fajok, l=(bog?F.cfaj:F.cfajok)[id].filter(function(x){ return !eloAll.cs||faj[x[0]][2]===eloAll.cs; });
  var n=0; l.forEach(function(x){ n+=x[1]; });
  var cs={}; l.forEach(function(x){ var c=faj[x[0]][2]; cs[c]=(cs[c]||0)+1; });
  var h='<div class="vedp"><b>'+(bog?'Ebben a kb. 250 m-es négyzetben':'Ebben a kb. 2 × 2 km-es négyzetben')+': '+szam(l.length)+'-féle élőlény, '+szam(n)+' megfigyelés</b>'+
    '<div class="m" style="margin:3px 0">'+Object.keys(cs).sort(function(a,b){ return cs[b]-cs[a]; }).map(function(c){ return ELO.CS[c].e+' '+cs[c]; }).join(' · ')+'</div>';
  if (bog) {
    h+='<div class="elogal kicsi">'+l.slice(0,9).map(function(x){ var t=faj[x[0]]; return '<figure>'+eloKep(t[6],60)+'<figcaption>'+esc(t[1]||t[0])+(x[1]>1?' <small>'+x[1]+'×</small>':'')+'</figcaption></figure>'; }).join('')+'</div>';
    if (l.length>9) h+='<details><summary>Mind a '+l.length+'</summary><p>'+l.map(function(x){ var t=faj[x[0]]; return esc(t[1]||t[0]); }).join(', ')+'</p></details>';
  } else {
    h+='<ol class="elolista">'+l.slice(0,15).map(function(x){ var t=faj[x[0]];
      return '<li>'+ELO.CS[t[2]].e+' '+eloFajNev(t)+(t[6]?' <span class="elovt" title="Szerepel a Natura 2000-területek védett fajai között">védett</span>':'')+(t[5]?' <span class="elovt piros" title="IUCN világszintű vörös lista: '+(IUCN_HU[t[5]]||t[5])+'">'+esc(t[5])+'</span>':'')+' <small>'+x[1]+'×, utoljára '+(t[4]||'?')+'</small></li>'; }).join('')+'</ol>';
    if (l.length>15) h+='<details><summary>Mind a '+l.length+' faj</summary><p>'+l.slice(15).map(function(x){ var t=faj[x[0]]; return esc(t[1]||t[0]); }).join(', ')+'</p></details>';
    var c=cell.geometry.coordinates[0], wkt='POLYGON(('+c.map(function(p){ return p[0]+' '+p[1]; }).join(',')+'))';
    h+='<div class="m" style="margin-top:4px"><a href="https://www.gbif.org/occurrence/search?geometry='+encodeURIComponent(wkt)+'" target="_blank" rel="noopener">A megfigyelések a GBIF-en ↗</a></div>';
  }
  var nev=kozsegItt(e.lngLat), gomb=nev&&nev!==allapot.kozseg?'<button class="pGomb" data-k="'+esc(nev)+'">→ '+esc(nev)+' kiválasztása</button>':'';
  eloPopup.setLngLat(e.lngLat).setHTML(h+'</div>'+gomb).addTo(map);
  popupBefer(eloPopup);
  var b=eloPopup.getElement().querySelector('.pGomb'); if (b) b.addEventListener('click',function(){ eloPopup.remove(); valaszt(b.dataset.k); });
  return true;
}
function eloInfo(){
  var el=$('#iElo');
  if (allapot.tema!=='elo' || !ELO || !allapot.kozseg) { el.hidden=true; return; }
  var o='', G=ELO.gbif, k=G&&G.kozseg[allapot.kozseg];
  if (k) {
    o+='<h4>🦋 Megfigyelések a községben (GBIF)</h4><div class="eloszam"><div>megfigyelés<b>'+szam(k.n)+'</b></div><div>faj<b>'+szam(k.f)+'</b></div></div>'+eloCsSav(k.cs)+
      '<div style="font-size:13px;margin-top:4px"><b>Leggyakoribbak:</b> '+k.top.slice(0,8).map(function(i){ var t=G.fajok[i]; return esc(t[1]||t[0]); }).join(', ')+'</div>';
  } else if (G) o+='<h4>🦋 Megfigyelések a községben</h4><p class="hint">A GBIF-ben nincs helyhez kötött megfigyelés a községből.</p>';
  if (allapot.kozseg==='Bögöz' && ELO.bogoz) o+='<button type="button" class="elogomb" data-em2="bogoz">🏫 Bögöz község élővilága: '+szam(ELO.bogoz.n)+' megfigyelés, '+szam(ELO.bogoz.faj)+' faj (iskolai iNaturalist-projekt)</button>';
  el.innerHTML=o; el.hidden=!o;
  var b=el.querySelector('[data-em2]'); if (b) b.addEventListener('click',function(){ eloNezet('bogoz'); });
}
function eloNezet(m){
  eloAll.m=m; eloPopup.remove(); eloFrissit();
  if (m==='bogoz' && ELO.bogoz) {
    if (allapot.kozseg!=='Bögöz') valaszt('Bögöz');
    else map.fitBounds(bbox(kozsegNev['Bögöz'].geometry),{padding:panelPadding(),maxZoom:13,duration:1200});
  } else if (!allapot.kozseg) map.fitBounds(MEGYE_BB,{padding:panelPadding(),duration:1200});
}
document.querySelectorAll('[data-em]').forEach(function(b){ b.addEventListener('click',function(){ eloNezet(b.dataset.em); }); });
// a Védett területek „Mit véd?” ablakába: a felsorolt védett fajok közül melyiket figyelték meg a területen
function eloVedSor(p){
  if (!ELO_VED || !ELO_VED.ter[p.id]) return '';
  var v=ELO_VED.ter[p.id];
  if (!v.talalt.length) return '<div class="m" style="margin-top:4px">🔭 A felsorolt '+v.osszes+' védett faj közül a GBIF-ben egyiknek sincs megfigyelése a területen belül.</div>';
  return '<div class="mitc">🔭 Megfigyelték a területen (GBIF): '+v.talalt.length+' a '+v.osszes+' védett fajból</div><div class="m">'+
    v.talalt.slice(0,12).map(function(x){ return x[2]+' '+esc(x[1])+' <small>('+x[3]+'×'+(x[4]?', utoljára '+x[4]:'')+')</small>'; }).join(' · ')+(v.talalt.length>12?' …':'')+'</div>';
}

function tema(t){
  allapot.tema=t; popup.remove();
  document.querySelectorAll('[data-tema]').forEach(function(b){ b.setAttribute('aria-pressed',b.dataset.tema===t); });
  $('#hoPanel').hidden = t!=='ho'; $('#vagPanel').hidden = t!=='vag'; $('#invPanel').hidden = t!=='inv';
  $('#utPanel').hidden = t!=='ut'; $('#nepPanel').hidden = t!=='nep'; $('#iskPanel').hidden = t!=='isk'; $('#vedPanel').hidden = t!=='ved'; $('#eloPanel').hidden = t!=='elo';
  if (t==='ved') vedBetolt(function(){ vedReteg(); vedFrissit(); eloVedBetolt(function(){}); }); else vedFrissit();
  if (t==='elo') eloBetolt(function(){ eloReteg(); if (eloAll.m==='bogoz') eloNezet('bogoz'); else eloFrissit(); }); else eloFrissit();
  if (t==='isk') iskBetolt(function(){ iskReteg(); iskFrissit(); }); else iskFrissit();
  if (t==='nep') nepBetolt(function(){ nepReteg(); nepFrissit(); }); else nepFrissit();
  if (t==='ut') utBetolt(function(){ utReteg(); utFrissit(); }); else utFrissit();
  if (t==='ho') hoBetolt(function(){ hoReteg(); hoFrissit(); }); else hoFrissit();
  if ((t==='vag'||t==='inv') && location.protocol==='file:') { jelez('Ez a téma csak a weboldalon működik (szaszfzsolt.github.io/hargita-terkep), pendrive-ról nem.',6000); vagFrissit(); invFrissit(); return; }
  if (t==='vag'||t==='inv') retegekBe(function(){ vagFrissit(); invFrissit(); });
  else { vagFrissit(); invFrissit(); }
}
INV.forEach(function(d){
  var b=document.createElement('button'); b.type='button'; b.dataset.inv=d.id; b.setAttribute('aria-pressed','false');
  b.innerHTML=esc(d.n)+'<small>'+(d.e==='tel'?(d.id==='st_20221219'?'tél, hó nélkül':'tél'):d.e==='nyar'?'nyár':'átlag, MODIS')+'</small>';
  b.addEventListener('click',function(){ tAll.inv=d.id; invFrissit(); });
  $('#invNapok').appendChild(b);
});
document.querySelectorAll('[data-vforr]').forEach(function(b){ b.addEventListener('click',function(){ tAll.vforr=b.dataset.vforr; vagFrissit(); popup.remove(); }); });
$('#kKozos').addEventListener('change',function(){ tAll.kozos=this.checked; invFrissit(); });
document.querySelectorAll('[data-tema]').forEach(function(b){ b.addEventListener('click',function(){ tema(b.dataset.tema); }); });
document.querySelectorAll('[data-hom]').forEach(function(b){ b.addEventListener('click',function(){ hoAll.mit=b.dataset.hom; hoFrissit(); }); });
document.querySelectorAll('[data-hok]').forEach(function(b){ b.addEventListener('click',function(){ hoAll.hogy=b.dataset.hok; hoFrissit(); }); });

map.on('load',function(){
  alap('s2');
  map.fitBounds(MEGYE_BB,{padding:panelPadding(),duration:0});
  if (mobil()) setTimeout(function(){ document.querySelectorAll('.maplibregl-ctrl-attrib').forEach(function(el){ el.classList.remove('maplibregl-compact-show'); }); },300);
  if (LAP.tema) tema(LAP.tema);
  var h=decodeURIComponent(location.hash.slice(1));
  if (h && kozsegNev[h]) valaszt(h);
});
window.addEventListener('hashchange',function(){ var h=decodeURIComponent(location.hash.slice(1)); if (h && kozsegNev[h] && h!==allapot.kozseg) valaszt(h); });
// a másik térképlapra a kiválasztott község is átmegy
document.querySelectorAll('a[data-hash]').forEach(function(a){ a.addEventListener('click',function(){ a.href=a.getAttribute('href').split('#')[0]+location.hash; }); });
window.hargitaTerkep=map; // ellenőrzéshez
})();
