// =====================================================================
// Hargita megye – W02: VÉDETT TERÜLETEK a webes térképhez (web/terkep.html)
// Egy GeoJSON megy a Google Drive „hargita_web” mappájába: minden védett terület,
// amely Hargita megyét érinti (Natura 2000: ROSCI és ROSPA, nemzeti és natúrpark,
// rezervátumok, természeti emlékek). Forrás: WDPA (Protected Planet, UNEP-WCMC),
// az Earth Engine „WCMC/WDPA/current/polygons” adatkészlete.
// A területek NINCSENEK a megyehatárra vágva (a Călimani–Gurghiu például átnyúlik
// Maros megyébe); a megyén belüli részt a „megyei_km2” oszlop adja meg.
//
// HASZNÁLAT:
//   1. Code Editor → NEW → File → név: W02_vedett_teruletek_export → ide bemásolni → Save → Run
//   2. A Console-ban megjelenik, hány terület van, és egy lista. A térképen is látszanak.
//   3. Jobb oldalt a Tasks fülön: W02_vedett_teruletek → RUN (a felugró ablakban is RUN).
//   4. Kb. 1–5 perc. A Drive „hargita_web” mappájában lesz: W02_vedett_teruletek.geojson
// =====================================================================

var PROJEKT = 'projects/tidal-velocity-494919-e2/assets/';
var megye = ee.FeatureCollection(PROJEKT + 'hargita_megye_shp');
var terulet = megye.geometry();

var wdpa = ee.FeatureCollection('WCMC/WDPA/current/polygons')
  .filter(ee.Filter.eq('ISO3', 'ROU'))
  .filterBounds(terulet);

var OSZLOPOK = ['WDPAID', 'NAME', 'ORIG_NAME', 'DESIG', 'DESIG_ENG', 'DESIG_TYPE',
                'IUCN_CAT', 'REP_AREA', 'GIS_AREA', 'STATUS', 'STATUS_YR', 'MANG_AUTH'];

var vedett = wdpa.map(function (f) {
  var bent = f.geometry().intersection(terulet, 50).area(50).divide(1e6);
  return ee.Feature(f.geometry(), f.toDictionary(OSZLOPOK))
    .set('megyei_km2', ee.Number(bent).format('%.2f'));
}).filter(ee.Filter.neq('megyei_km2', '0.00'));

print('Védett területek száma:', vedett.size());
print('Lista (név, megnevezés, megyén belül km²):',
  vedett.reduceColumns(ee.Reducer.toList(3), ['NAME', 'DESIG', 'megyei_km2']).get('list'));

Map.centerObject(megye, 9);
Map.addLayer(megye.style({color: 'ffffff', fillColor: '00000000', width: 2}), {}, 'Hargita megye');
Map.addLayer(vedett.style({color: '2e7d32', fillColor: '2e7d3255', width: 1}), {}, 'Védett területek');

Export.table.toDrive({
  collection: vedett,
  description: 'W02_vedett_teruletek',
  folder: 'hargita_web',
  fileNamePrefix: 'W02_vedett_teruletek',
  fileFormat: 'GeoJSON'
});
