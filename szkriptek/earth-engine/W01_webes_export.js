// =====================================================================
// Hargita megye – W01: rétegek exportja a WEBES TÉRKÉPHEZ (web/terkep.html)
// Három GeoTIFF megy a Google Drive „hargita_web” mappájába (EPSG:4326, a megyére vágva):
//   1. W01_vagasok_20m      – 1. sáv: vágás éve (2019–2025, Sentinel-2 alapján, a T02 app módszerével)
//                              2. sáv: Hansen-erdővesztés éve (2001–2024), 0 = nincs
//   2. W01_landsat_hokepek_60m – 7 sáv: felszínhőmérséklet a T03 napjain, °C × 10 (egész szám)
//   3. W01_modis_ejszakak_1km  – 2 sáv: téli és nyári éjszakák átlaga 2015–2025, °C × 10
// A forrás a már meglévő assetek (T02_s2_nyar_ÉV, T03_st_ÉÉÉÉHHNN, T03_modis_*), semmi nem számolódik újra
// a hőképekből; a vágásokat a T02 app ugyanazzal a szabállyal számolja ki, mint az appban.
//
// HASZNÁLAT:
//   1. Code Editor → NEW → File → név: W01_webes_export → ide bemásolni → Save → Run
//   2. Jobb oldalt a Tasks fülön 3 feladat jelenik meg: mindegyiknél RUN (a felugró ablakban is RUN).
//   3. Kb. 5–20 perc. Kész után a Google Drive-on a „hargita_web” mappában lesz a 3 .tif fájl.
// =====================================================================

var PROJEKT = 'projects/tidal-velocity-494919-e2/assets/';
var megye = ee.FeatureCollection(PROJEKT + 'hargita_megye_shp');
var terulet = megye.geometry();
var keret = terulet.bounds().buffer(500);
var MAPPA = 'hargita_web';

// ---------------- 1. Vágások (a T02_erdovaltozas_app_v2.js szabályai szerint) ----------------
function evMozaik(ev) { return ee.Image(PROJEKT + 'T02_s2_nyar_' + ev); }
function nbr(kep) { return kep.normalizedDifference(['B8', 'B12']); }
function ndvi(kep) { return kep.normalizedDifference(['B8', 'B4']); }
var gfc = ee.Image('UMD/hansen/global_forest_change_2024_v1_12');
var erdo2000 = gfc.select('treecover2000').gte(30);
var worldcover = ee.ImageCollection('ESA/WorldCover/v100').first().select('Map');
var erdoMaszk = worldcover.eq(10).or(erdo2000.unmask(0)).selfMask();

function vagasEvenkent(evA, evB) {
  var lista = [];
  for (var ev = evA; ev < evB; ev++) {
    var elozo = evMozaik(ev), kovetkezo = evMozaik(ev + 1);
    var esett = nbr(elozo).subtract(nbr(kovetkezo)).gt(0.2).and(ndvi(elozo).gt(0.65));
    if (ev + 2 <= 2025) { esett = esett.and(nbr(elozo).subtract(nbr(evMozaik(ev + 2))).gt(0.1)); }
    esett = esett.and(erdoMaszk.unmask(0));
    lista.push(ee.Image.constant(ev + 1).toInt16().updateMask(esett).rename('ev'));
  }
  var elso = ee.ImageCollection(lista).min();
  var folt = elso.gt(0).toByte();
  return elso.updateMask(folt.connectedPixelCount(30, true).gte(10));
}
var vagas = vagasEvenkent(2018, 2025).subtract(2000).unmask(0).toByte().rename('s2_vagas_ev');   // 19…25
var hansen = gfc.select('lossyear').unmask(0).toByte().rename('hansen_ev');                       // 1…24
var vagasok = vagas.addBands(hansen).clip(terulet).unmask(0).toByte();

Map.centerObject(terulet, 9);
Map.addLayer(vagas.selfMask(), {min: 19, max: 25, palette: ['00e5ff', '2979ff', '651fff', 'd500f9', 'ff1744', 'ff9100', 'ffea00']}, 'Vágás éve (S2)');

Export.image.toDrive({
  image: vagasok, description: 'W01_vagasok_20m', folder: MAPPA, fileNamePrefix: 'W01_vagasok_20m',
  region: keret, scale: 20, crs: 'EPSG:4326', maxPixels: 1e10,
  fileFormat: 'GeoTIFF', formatOptions: {cloudOptimized: false}
});

// ---------------- 2. Landsat-hőképek a T03 napjain ----------------
var NAPOK = ['20170119', '20260120', '20150215', '20131226', '20221219', '20250704', '20260731'];
var hokepek = ee.Image.cat(NAPOK.map(function (n) {
  return ee.Image(PROJEKT + 'T03_st_' + n).select('st').multiply(10).round()
    .unmask(-32768).toInt16().rename('st_' + n);
})).clip(terulet).unmask(-32768);
Map.addLayer(hokepek.select(0).updateMask(hokepek.select(0).gt(-32768)).divide(10),
  {min: -22, max: 0, palette: ['08306b', '2171b5', '6baed6', 'c6dbef', 'ffffff']}, '2017-01-19 (°C)', false);

Export.image.toDrive({
  image: hokepek, description: 'W01_landsat_hokepek_60m', folder: MAPPA, fileNamePrefix: 'W01_landsat_hokepek_60m',
  region: keret, scale: 60, crs: 'EPSG:4326', maxPixels: 1e10, fileFormat: 'GeoTIFF'
});

// ---------------- 3. MODIS éjszakai átlagok ----------------
var modis = ee.Image.cat([
  ee.Image(PROJEKT + 'T03_modis_tel_ej').select('t').rename('tel'),
  ee.Image(PROJEKT + 'T03_modis_nyar_ej').select('t').rename('nyar')
]).multiply(10).round().unmask(-32768).toInt16().clip(terulet).unmask(-32768);

Export.image.toDrive({
  image: modis, description: 'W01_modis_ejszakak_1km', folder: MAPPA, fileNamePrefix: 'W01_modis_ejszakak_1km',
  region: keret, scale: 1000, crs: 'EPSG:4326', maxPixels: 1e9, fileFormat: 'GeoTIFF'
});
