'use strict';
/* Employee printing + KPI color tuning
   - Global "Drukuj karty" = full cards with adaptive A4 pagination
   - Card "Drukuj" = one full A4 portrait page per employee
   - KPI badges and bars get consistent multi-level color indication on screen and in print.
*/
(()=>{
  const area=document.getElementById('workerArea');
  const cards=document.getElementById('workerCards');
  const clear=document.getElementById('workerClear');
  if(!area||!cards||!clear||document.getElementById('workerPrintAll')) return;

  const style=document.createElement('style');
  style.textContent=`
  #workerArea .employee-foot{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  #workerArea .employee-print,#workerPrintAll{display:inline-flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap}
  #workerArea .employee-print svg,#workerPrintAll svg{width:15px;height:15px;flex:none}
  body.tv #workerArea .employee-print,body.tv #workerPrintAll,
  body.monthly-tv #workerArea .employee-print,body.monthly-tv #workerPrintAll{display:none!important}
  #workerPrintSheet{display:none!important}

  /* KPI colors on screen */
  #workerArea .employee-process-line b{transition:background-color .15s ease,color .15s ease,border-color .15s ease}
  #workerArea .employee-track>div{transition:background-color .15s ease}
  #workerArea .kpi-excellent{background:#dff6eb!important;color:#166847!important}
  #workerArea .kpi-good{background:#e8f6ef!important;color:#1f7a59!important}
  #workerArea .kpi-near{background:#f9efd8!important;color:#8b6416!important}
  #workerArea .kpi-low{background:#fde8c8!important;color:#9b5f12!important}
  #workerArea .kpi-critical{background:#f9d9d8!important;color:#a23f3a!important}
  #workerArea .kpi-fill-excellent{background:#2bb673!important}
  #workerArea .kpi-fill-good{background:#4abf92!important}
  #workerArea .kpi-fill-near{background:#d9b150!important}
  #workerArea .kpi-fill-low{background:#e29b42!important}
  #workerArea .kpi-fill-critical{background:#d46d67!important}
  #workerArea .employee-summary strong.kpi-summary-excellent{color:#166847!important}
  #workerArea .employee-summary strong.kpi-summary-good{color:#1f7a59!important}
  #workerArea .employee-summary strong.kpi-summary-near{color:#8b6416!important}
  #workerArea .employee-summary strong.kpi-summary-low{color:#9b5f12!important}
  #workerArea .employee-summary strong.kpi-summary-critical{color:#a23f3a!important}`;
  document.head.append(style);

  const icon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v7H6zM17 12h1"/></svg>';
  const q = (sel,root=document)=>root.querySelector(sel);
  const qa = (sel,root=document)=>Array.from(root.querySelectorAll(sel));
  const visibleCards = ()=>qa(':scope > .employee-card[data-key]', cards);
  const tv = ()=>document.body.classList.contains('tv')||document.body.classList.contains('monthly-tv');
  const findCard = key=>visibleCards().find(card=>card.dataset.key===key);

  function button(label){const b=document.createElement('button');b.type='button';b.innerHTML=icon; b.append(document.createTextNode(label));return b;}
  const all=button('Drukuj karty'); all.id='workerPrintAll';
  all.title='Drukuj wszystkie widoczne karty w układzie zbiorczym';
  clear.before(all);

  function parsePercent(text){
    if(text==null) return NaN;
    const norm = String(text).replace(/\s+/g,'').replace(',', '.').replace(/[^0-9.\-]/g,'');
    const v = parseFloat(norm);
    return Number.isFinite(v) ? v : NaN;
  }
  function bucket(v){
    if(!Number.isFinite(v)) return 'unknown';
    if(v>=110) return 'excellent';
    if(v>=100) return 'good';
    if(v>=90) return 'near';
    if(v>=75) return 'low';
    return 'critical';
  }
  function applyColorClasses(el, prefix, v){
    if(!el) return;
    const classes = [`${prefix}excellent`,`${prefix}good`,`${prefix}near`,`${prefix}low`,`${prefix}critical`,`${prefix}unknown`];
    el.classList.remove(...classes);
    el.classList.add(`${prefix}${bucket(v)}`);
  }
  function repaintCard(card){
    // Process KPI badges + bars
    qa('.employee-process', card).forEach(process=>{
      const badge=q('.employee-process-line b', process);
      const fill=q('.employee-track > div', process);
      const val=parsePercent(badge?.textContent);
      applyColorClasses(badge, 'kpi-', val);
      applyColorClasses(fill, 'kpi-fill-', val);
      if(fill){
        fill.classList.remove('below-fill');
      }
    });
    // Summary KPI
    qa('.employee-summary > div', card).forEach(box=>{
      const label=q('span', box)?.textContent?.trim()?.toLowerCase() || '';
      const strong=q('strong', box);
      if(label.includes('kpi')) applyColorClasses(strong, 'kpi-summary-', parsePercent(strong?.textContent));
    });
  }
  function repaintAll(){ visibleCards().forEach(repaintCard); }

  function refresh(){
    all.disabled = visibleCards().length===0;
    if(!tv()){
      for(const card of visibleCards()){
        const foot=q('.employee-foot', card);
        if(!foot || q('.employee-print', foot)) continue;
        const b=button('Drukuj');
        b.className='employee-print';
        b.title='Drukuj pełną kartę pracownika na osobnej stronie A4';
        b.addEventListener('click', ()=>printSingle([card.dataset.key]));
        foot.append(b);
      }
    }
    repaintAll();
  }

  const mo=new MutationObserver(()=>refresh());
  mo.observe(cards,{childList:true});
  all.addEventListener('click', ()=>printBatch(visibleCards().map(c=>c.dataset.key)));
  refresh();

  let printing=false;

  function collect(keys){
    const toggled=[];
    const copies=[];
    try{
      for(const key of keys){
        let card=findCard(key);
        if(!card) throw Error('Nie znaleziono karty.');
        const count=parseInt(q('.employee-badge', card)?.textContent || '', 10);
        const shown=qa('.employee-process', card).length;
        if(Number.isFinite(count) && shown < count){
          const toggle=q('.employee-expand', card);
          if(!toggle) throw Error('Nie można rozwinąć karty.');
          toggle.click();
          toggled.push(key);
          card=findCard(key);
          if(!card || qa('.employee-process', card).length !== count) throw Error('Nie udało się odczytać wszystkich procesów.');
        }
        const copy=card.cloneNode(true);
        q('.employee-foot', copy)?.remove();
        copy.removeAttribute('data-key');
        copy.className='employee-card';
        repaintCard(copy);
        copies.push(copy);
      }
    } finally {
      for(const key of toggled.reverse()) findCard(key)?.querySelector('.employee-expand')?.click();
      refresh();
    }
    return copies;
  }

  // Use the full cloned employee card, not a second reduced representation.
  const printCSS = `
    #workerPrintSheet.worker-measuring{display:block!important;position:fixed!important;left:-20000px!important;top:0!important;visibility:hidden!important;width:360px!important;pointer-events:none!important}
    #workerPrintSheet,#workerPrintSheet *{box-sizing:border-box;font-family:Arial,sans-serif;animation:none!important;transition:none!important;text-shadow:none!important;box-shadow:none!important}
    #workerPrintSheet .employee-card{display:block!important;position:static!important;width:360px!important;max-width:none!important;height:auto!important;min-height:0!important;max-height:none!important;margin:0!important;padding:13px!important;border:1px solid #dce5ed!important;border-radius:13px!important;background:#fff!important;color:#24374a!important;opacity:1!important;overflow:visible!important;transform:none!important;zoom:1!important}
    #workerPrintSheet .employee-head{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:8px!important;margin:0!important;padding:0 0 9px!important}
    #workerPrintSheet .employee-head>div{min-width:0}
    #workerPrintSheet .employee-head .eyebrow{font-size:10px!important;line-height:1.15!important;letter-spacing:1px!important;color:#617589!important;margin:0 0 4px!important}
    #workerPrintSheet .employee-head h3{font-size:23px!important;line-height:1.12!important;color:#1d2630!important;margin:0 0 4px!important;overflow-wrap:anywhere;white-space:normal!important}
    #workerPrintSheet .employee-head p{font-size:12px!important;line-height:1.15!important;color:#52677b!important;margin:0!important;white-space:normal!important}
    #workerPrintSheet .employee-badge{font-size:10px!important;line-height:1.1!important;background:#edf3f8!important;color:#284b66!important;border-radius:12px!important;padding:5px 8px!important;white-space:nowrap!important}
    #workerPrintSheet .employee-summary{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:0!important;margin:0 0 6px!important;padding:8px 0!important;border-top:1px solid #d9e2e9!important;border-bottom:1px solid #d9e2e9!important}
    #workerPrintSheet .employee-summary>div{display:block!important;min-width:0!important;padding:0 5px!important;border-right:1px solid #d9e2e9!important}
    #workerPrintSheet .employee-summary>div:first-child{padding-left:0!important}#workerPrintSheet .employee-summary>div:last-child{padding-right:0!important;border:0!important}
    #workerPrintSheet .employee-summary span{display:block!important;color:#54697b!important;font-size:10px!important;line-height:1.15!important;margin:0 0 3px!important;white-space:normal!important}
    #workerPrintSheet .employee-summary strong{display:block!important;font-size:18px!important;line-height:1.12!important;color:#24374a;white-space:normal!important;overflow-wrap:anywhere}
    #workerPrintSheet .employee-summary small{font-size:12px!important}
    #workerPrintSheet .employee-table,#workerPrintSheet .employee-processes{display:block!important;height:auto!important;max-height:none!important;overflow:visible!important;padding:0!important;margin:0!important}
    #workerPrintSheet .employee-table-head,#workerPrintSheet .employee-process-line{display:grid!important;grid-template-columns:minmax(0,1.8fr) minmax(0,.68fr) minmax(0,.77fr) minmax(0,.75fr)!important;align-items:center!important;gap:4px!important;text-align:right!important;font-size:12px!important;line-height:1.15!important;margin:0!important;padding:0!important}
    #workerPrintSheet .employee-table-head{font-size:10px!important;color:#53687d!important;padding:4px 0!important;border-bottom:1px solid #d9e2e9!important}
    #workerPrintSheet .employee-table-head>*,#workerPrintSheet .employee-process-line>*{min-width:0!important;overflow:visible!important;overflow-wrap:anywhere!important;white-space:normal!important;text-overflow:clip!important}
    #workerPrintSheet .employee-table-head>:first-child,#workerPrintSheet .employee-process-line>:first-child{text-align:left!important}
    #workerPrintSheet .employee-process{display:block!important;height:auto!important;min-height:0!important;padding:6px 0!important;margin:0!important;border-bottom:1px solid #e8edf1!important;overflow:visible!important}
    #workerPrintSheet .employee-process-line strong{font-size:11.5px!important;color:#24374a!important;font-weight:700!important}
    #workerPrintSheet .employee-process-line b{justify-self:end!important;padding:3px 4px!important;border-radius:5px!important;white-space:nowrap!important;font-size:11px!important;line-height:1.05!important}
    #workerPrintSheet .employee-track{display:block!important;position:relative!important;height:4px!important;width:100%!important;background:#e8edf1!important;border-radius:3px!important;overflow:hidden!important;margin:4px 0 0!important}
    #workerPrintSheet .employee-track>div{display:block!important;height:4px!important;border-radius:3px!important}
    #workerPrintSheet .employee-track i{display:block!important;position:absolute!important;left:66.6667%!important;top:0!important;height:4px!important;width:1px!important;background:#627b8c!important}
    #workerPrintSheet .kpi-excellent{background:#dff6eb!important;color:#166847!important}#workerPrintSheet .kpi-good{background:#e8f6ef!important;color:#1f7a59!important}#workerPrintSheet .kpi-near{background:#f9efd8!important;color:#8b6416!important}#workerPrintSheet .kpi-low{background:#fde8c8!important;color:#9b5f12!important}#workerPrintSheet .kpi-critical{background:#f9d9d8!important;color:#a23f3a!important}
    #workerPrintSheet .kpi-fill-excellent{background:#2bb673!important}#workerPrintSheet .kpi-fill-good{background:#4abf92!important}#workerPrintSheet .kpi-fill-near{background:#d9b150!important}#workerPrintSheet .kpi-fill-low{background:#e29b42!important}#workerPrintSheet .kpi-fill-critical{background:#d46d67!important}
    #workerPrintSheet .kpi-summary-excellent{color:#166847!important}#workerPrintSheet .kpi-summary-good{color:#1f7a59!important}#workerPrintSheet .kpi-summary-near{color:#8b6416!important}#workerPrintSheet .kpi-summary-low{color:#9b5f12!important}#workerPrintSheet .kpi-summary-critical{color:#a23f3a!important}
    #workerPrintSheet .worker-print-page{display:block!important;position:relative!important;padding:0!important;margin:0!important;overflow:hidden!important;break-inside:avoid!important;page-break-inside:avoid!important}
    #workerPrintSheet .worker-print-page+.worker-print-page{break-before:page!important;page-break-before:always!important}
    #workerPrintSheet .worker-print-slot{position:absolute!important;margin:0!important;padding:0!important;overflow:hidden!important;transform:none!important}
    #workerPrintSheet .worker-print-slot>.employee-card{transform:scale(var(--worker-print-scale))!important;transform-origin:top left!important}
    @media print{
      html:has(body.employee-printing),body.employee-printing{display:block!important;position:static!important;height:auto!important;min-height:0!important;width:auto!important;overflow:visible!important;margin:0!important;padding:0!important;background:#fff!important;color:#24374a!important;zoom:1!important;transform:none!important}
      body.employee-printing>:not(#workerPrintSheet){display:none!important}
      body.employee-printing #workerPrintSheet{display:block!important;position:static!important;width:100%!important;height:auto!important;overflow:visible!important;print-color-adjust:exact!important;-webkit-print-color-adjust:exact!important}
    }`;
  const mm = n=>n*96/25.4, CARD_W=360, GAP=mm(2.4);
  function splitBalanced(items,pages){const out=[];let offset=0;for(let i=0;i<pages;i++){const size=Math.ceil((items.length-offset)/(pages-i));out.push(items.slice(offset,offset+size));offset+=size;}return out;}
  function layout(items,W,H){
    let best=null;
    for(let cols=1;cols<=Math.min(5,items.length);cols++){
      const rows=[];for(let i=0;i<items.length;i+=cols)rows.push(items.slice(i,i+cols));
      const heights=rows.map(row=>Math.max(...row.map(x=>x.h)));
      const scale=Math.min(1.7,(W-(cols-1)*GAP)/(cols*CARD_W),(H-(rows.length-1)*GAP)/heights.reduce((a,b)=>a+b,0));
      if(!best||scale>best.scale)best={rows,heights,cols,scale};
    }
    return best;
  }
  function printCards(keys){
    if(printing||tv()||!keys.length)return;
    printing=true;let sheet,printStyle;
    function cleanup(){sheet?.remove();printStyle?.remove();document.body.classList.remove('employee-printing');window.removeEventListener('afterprint',cleanup);printing=false;}
    try{
      const copies=collect(keys);if(!copies.length){cleanup();return;}
      // A4 landscape for group prints, portrait for a single employee.
      const single=copies.length===1, W=mm(single?193:280), H=mm(single?280:193);
      printStyle=document.createElement('style');printStyle.textContent=`@page{size:A4 ${single?'portrait':'landscape'};margin:8mm}\n${printCSS}`;document.head.append(printStyle);
      sheet=document.createElement('section');sheet.id='workerPrintSheet';sheet.className='worker-measuring';sheet.setAttribute('aria-hidden','true');sheet.append(...copies);document.body.append(sheet);
      const items=copies.map(card=>({card,h:Math.ceil(card.getBoundingClientRect().height)+1}));
      if(items.some(x=>x.h<=1))throw Error('Nie można zmierzyć kart.');
      let pages=Math.ceil(items.length/15), layouts;
      // If unusually long reports would require excessive shrinking, allow extra sheets instead of clipping.
      for(;;){layouts=splitBalanced(items,pages).map(group=>layout(group,W,H));if(Math.min(...layouts.map(x=>x.scale))>=.48||pages===items.length)break;pages++;}
      const scale=Math.min(...layouts.map(x=>x.scale))*.995;
      sheet.replaceChildren();sheet.className='';
      for(const plan of layouts){
        const page=document.createElement('section');page.className='worker-print-page';page.style.width=`${W}px`;page.style.height=`${H}px`;page.style.setProperty('--worker-print-scale',String(scale));
        const totalH=plan.heights.reduce((a,b)=>a+b,0)*scale+(plan.rows.length-1)*GAP;
        let y=single?0:Math.max(0,(H-totalH)/2);
        plan.rows.forEach((row,i)=>{
          const rowW=row.length*CARD_W*scale+(row.length-1)*GAP;
          let x=(W-rowW)/2;
          row.forEach(({card,h})=>{const slot=document.createElement('div');slot.className='worker-print-slot';Object.assign(slot.style,{left:`${x}px`,top:`${y}px`,width:`${CARD_W*scale}px`,height:`${h*scale}px`});slot.append(card);page.append(slot);x+=CARD_W*scale+GAP;});
          y+=plan.heights[i]*scale+GAP;
        });sheet.append(page);
      }
      document.body.classList.add('employee-printing');window.addEventListener('afterprint',cleanup,{once:true});window.print();
    }catch(error){cleanup();alert('Nie udało się wydrukować kart: '+error.message);}
  }
  function printSingle(keys){printCards(keys);}
  function printBatch(keys){printCards(keys);}
})();
