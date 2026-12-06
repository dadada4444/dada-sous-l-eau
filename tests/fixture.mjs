// Plongée FICTIVE pour les tests (aucune donnée réelle).
export function fakeZxu({ id = '1_1_20250510093000_1', dt = '20250510093000', depth = 18, gps = '[43.2,5.35]', country = 'France', locname = 'Calanque test', fo2 = 32, deco = 'N', memo = 'Belle vue (U0027)ici' } = {}) {
  const rows = [];
  // descente à `depth` m en 4 min, fond 30 min, palier 3 min à 5 m, remontée
  const pts = [];
  for (let t = 0; t <= 4; t += 0.5) pts.push([t, (depth * t) / 4]);
  for (let t = 4.5; t <= 34; t += 0.5) pts.push([t, depth]);
  pts.push([34.5, 12], [35, 8], [35.5, 5]);
  for (let t = 36; t <= 38.5; t += 0.5) pts.push([t, 5]);
  pts.push([39, 2.5], [39.5, 0]);
  for (const [t, d] of pts) rows.push(`|${t.toFixed(6)}|${d.toFixed(2)}||0.50||||21,5|||`);
  return `FSH|^~<>{}|OCI201^^|ZXU|20250510120000|
ZRH|^~<>{}|AQUGD|1|MSWG|ThM|C|BAR|L|
ZAR{
<AQUALUNG>
<DUID>${id}</DUID>
<TITLE></TITLE>
<DIVE_DT>${dt}</DIVE_DT>
<PDC_MODEL>TestModel</PDC_MODEL>
<LOCATION>GPS=${gps},LOCNAME=[${locname}],CITY=[Marseille],STATE/PROVINCE=[PACA],COUNTRY=[${country}],MINTEMP=21.5</LOCATION>
<DIVESTATS>DIVENO=2,DATATYPE=8,DECO=${deco},VIOL=N,MODE=0,MANUALDIVE=0,EDT=003930,SI=011500,MAXDEPTH=${depth},MAXO2=7,PO2=1.02,MINTEMP=21.5</DIVESTATS>
<TANK>NUMBER=1,TID=0,ON=N,CYLNAME=[],CYLSIZE=0.0CU FT,WORKINGPRESSURE=0.0PSI,STARTPRESSURE=0.00000,ENDPRESSURE=0.00000,FO2=${fo2},AVGDEPTH=14.2,DIVETIME=39.500000,SAC=0</TANK>
<DIVEMEMO>${memo}</DIVEMEMO>
</AQUALUNG>
}
ZDH|1|1|I|Q30S|${dt}|86||PO2|
ZDP{
|0|0|2,32|
${rows.join('\n')}
ZDP}
ZDT|1|1|${depth}|${dt}|0.000000|0|
`;
}
