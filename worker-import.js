'use strict';
/* INCYDENTY · Employee Export: ignore rows with no work and no KPI.
   Keep the existing worker parser, validation, storage and calculations intact.
   This adapter recognizes only the employee report format; other Excel imports
   pass through unchanged. It never replaces a missing KPI with 0%. */
(()=>{
  const read=globalThis.xlsxRows;
  if(typeof read!=='function')return;
  const blank=v=>v==null||(typeof v==='string'&&v.trim()==='');
  const noWork=v=>blank(v)||v===0;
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
      // Power BI may emit a named process with 0 hours, no pieces and blank KPI.
      // Such a process has no result to evaluate, and must not reject the file
      // or be counted as a failed norm. Genuine numeric KPI rows remain untouched.
      return !(noWork(row[pc])&&noWork(row[tc])&&blank(row[kc]));
    });
  }
  globalThis.xlsxRows=async function(buffer,wantedSheet='RAPORT'){
    const rows=await Reflect.apply(read,this,arguments);
    return wantedSheet==='Export'?normalize(rows):rows;
  };
})();
