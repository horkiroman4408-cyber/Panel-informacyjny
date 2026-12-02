'use strict';
/* INCYDENTY · Employee Export: ignore rows with no work and no KPI.
   Keep the existing worker parser, validation, storage and calculations intact.
   This adapter recognizes only the employee report format; other Excel imports
   pass through unchanged. It never replaces a missing KPI with 0%. */
(()=>{
  const read=globalThis.xlsxRows;
  if(typeof read!=='function')return;
  // An XLSX blank can arrive as null, undefined, empty text or NaN
  // (the current reader converts non-numeric Excel error cells to NaN).
  const missing=v=>v==null||(typeof v==='number'&&Number.isNaN(v))||
    (typeof v==='string'&&/^(?:\s*|[-–—]|null|blank|#N\/A|#DIV\/0!)$/i.test(v.trim()));
  const numeric=v=>{
    if(typeof v==='number')return v;
    if(typeof v!=='string')return NaN;
    const s=v.trim().replace(',','.');
    return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s)?Number(s):NaN;
  };
  const noPieces=v=>missing(v)||numeric(v)===0;
  const zeroShownHours=v=>{
    if(missing(v))return true;
    const n=numeric(v);
    // The card and source display hours to one decimal: 0.049 h -> 0.0 h.
    return Number.isFinite(n)&&n>=0&&n<0.05;
  };
  const isFooter=v=>/zastosowane filtry|примененные фильтры|applied filters/i.test(String(v??''));
  function normalize(rows){
    if(!Array.isArray(rows))return rows;
    const header=rows.findIndex(r=>Array.isArray(r)&&String(r[0]||'').trim().toUpperCase()==='PROCESS'&&r.some(v=>String(v).trim()==='KPI %'));
    if(header<0)return rows;
    const labels=rows[header].map(v=>String(v).trim());
    const pc=labels.indexOf('Pieces'),tc=labels.indexOf('Time'),kc=labels.indexOf('KPI %');
    if([pc,tc,kc].some(i=>i<0))return rows;
    // Same employee-report marker used by the existing import validator.
    if(!rows.flat().some(v=>typeof v==='string'&&/^\s*Login TH\b/im.test(v)))return rows;
    let inData=true;
    return rows.filter((row,i)=>{
      if(i<=header||!inData||!Array.isArray(row))return true;
      if(isFooter(row[0])){inData=false;return true;}
      if(!String(row[0]??'').trim())return true;
      // Never discard positive volume or a nonzero KPI. Skip only a placeholder
      // with no volume, no measurable KPI and zero displayed hours. A complete
      // numeric KPI=0 row is retained as a genuine result if otherwise valid.
      const p=row[pc],t=row[tc],k=row[kc];
      const complete=[p,t,k].every(v=>typeof v==='number'&&Number.isFinite(v)&&v>=0);
      if(complete)return true;
      return !(noPieces(p)&&zeroShownHours(t)&&(missing(k)||numeric(k)===0));
    });
  }
  globalThis.xlsxRows=async function(buffer,wantedSheet='RAPORT'){
    const rows=await Reflect.apply(read,this,arguments);
    return wantedSheet==='Export'?normalize(rows):rows;
  };
})();
