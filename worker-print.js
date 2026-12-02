'use strict';
/* Employee printing + KPI color tuning
   - Global "Drukuj karty" = compact print grid (up to 15 cards per A4 landscape page)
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
    if(!Number.isFinite(v)) return 'near';
    if(v>=110) return 'excellent';
    if(v>=100) return 'good';
    if(v>=90) return 'near';
    if(v>=75) return 'low';
    return 'critical';
  }
  function applyColorClasses(el, prefix, v){
    if(!el) return;
    const classes = [`${prefix}excellent`,`${prefix}good`,`${prefix}near`,`${prefix}low`,`${prefix}critical`];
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
  mo.observe(cards,{childList:true,subtree:true,characterData:true});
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
      for(const key of toggled.reverse()) q('.employee-expand', findCard(key) || document)?.click?.();
      refresh();
    }
    return copies;
  }

  function compactCardFrom(copy){
    const wrap=document.createElement('article');
    wrap.className='compact-card';

    const head=document.createElement('div');
    head.className='compact-head';
    const login=q('.employee-head h3', copy)?.textContent?.trim() || '—';
    const period=q('.employee-head p', copy)?.textContent?.trim() || '';
    const badge=q('.employee-badge', copy)?.textContent?.trim() || '';
    head.innerHTML=`<div class="compact-login">${escapeHtml(login)}</div><div class="compact-period">${escapeHtml(period)}</div>${badge?`<div class="compact-badge">${escapeHtml(badge)}</div>`:''}`;

    const summary=document.createElement('div');
    summary.className='compact-summary';
    qa('.employee-summary > div', copy).forEach(box=>{
      const label=q('span', box)?.textContent?.trim() || '';
      const strong=q('strong', box)?.textContent?.trim() || '';
      const item=document.createElement('div');
      const v = parsePercent(strong);
      const cls = label.toLowerCase().includes('kpi') ? ` compact-kpi kpi-${bucket(v)}` : '';
      item.innerHTML=`<span>${escapeHtml(label)}</span><strong class="${cls.trim()}">${escapeHtml(strong)}</strong>`;
      summary.append(item);
    });

    const list=document.createElement('div');
    list.className='compact-processes';
    const processes=qa('.employee-process', copy);
    processes.forEach(proc=>{
      const name=q('.employee-process-line strong', proc)?.textContent?.trim() || '';
      const kpi=q('.employee-process-line b', proc)?.textContent?.trim() || '';
      const row=document.createElement('div');
      row.className='compact-process-row';
      row.innerHTML=`<span>${escapeHtml(name)}</span><b class="kpi-${bucket(parsePercent(kpi))}">${escapeHtml(kpi)}</b>`;
      list.append(row);
    });

    wrap.append(head, summary, list);
    return wrap;
  }

  function escapeHtml(str){
    return String(str).replace(/[&<>"']/g,ch=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[ch]));
  }

  function beginPrint(mode, builder){
    if(printing || tv()) return;
    printing=true;
    let sheet, printStyle;
    function cleanup(){
      sheet?.remove();
      printStyle?.remove();
      document.body.classList.remove('employee-printing', 'employee-printing-batch', 'employee-printing-single');
      window.removeEventListener('afterprint', cleanup);
      printing=false;
    }
    try{
      const result = builder();
      if(!result?.children?.length){ cleanup(); return; }
      sheet=result;
      sheet.id='workerPrintSheet';
      sheet.setAttribute('aria-hidden','true');

      printStyle=document.createElement('style');
      const pageRule = mode==='batch' ? '@page{size:A4 landscape;margin:8mm}' : '@page{size:A4 portrait;margin:12mm}';
      printStyle.textContent=`
      ${pageRule}
      @media print{
        html:has(body.employee-printing), body.employee-printing{
          display:block!important;position:static!important;height:auto!important;min-height:0!important;width:auto!important;
          overflow:visible!important;margin:0!important;padding:0!important;background:#fff!important;color:#24374a!important;
          zoom:1!important;transform:none!important
        }
        body.employee-printing > :not(#workerPrintSheet){display:none!important}
        body.employee-printing #workerPrintSheet{display:block!important;position:static!important;width:100%!important;height:auto!important;
          overflow:visible!important;color:#24374a;font-family:Arial,sans-serif;print-color-adjust:exact;-webkit-print-color-adjust:exact}
        #workerPrintSheet *{box-sizing:border-box;animation:none!important;transition:none!important;text-shadow:none!important;box-shadow:none!important;transform:none!important}

        body.employee-printing-single #workerPrintSheet .worker-print-page{display:block;position:static;width:100%;margin:0;padding:0;break-inside:auto}
        body.employee-printing-single #workerPrintSheet .worker-print-page+.worker-print-page{break-before:page;page-break-before:always}
        body.employee-printing-single #workerPrintSheet .worker-print-brand{display:flex;align-items:baseline;justify-content:space-between;gap:12px;border-bottom:1px solid #d5dee7;padding:0 0 10px;margin:0 0 14px;font-size:10pt;color:#53687d;break-after:avoid}
        body.employee-printing-single #workerPrintSheet .worker-print-brand strong{font-size:17pt;letter-spacing:1.6px;color:#172d40}
        body.employee-printing-single #workerPrintSheet .employee-card{display:block!important;position:static!important;overflow:visible!important;width:100%!important;max-width:none!important;height:auto!important;min-height:0!important;margin:0!important;padding:14px!important;background:white!important;border:1px solid #d4dfe8!important;border-radius:12px!important;break-inside:auto!important}
        body.employee-printing-single #workerPrintSheet .employee-head{display:flex!important;align-items:center;justify-content:space-between;gap:12px;margin:0 0 12px!important;padding:0!important;break-inside:avoid;break-after:avoid}
        body.employee-printing-single #workerPrintSheet .employee-head .eyebrow{font-size:9pt;letter-spacing:1px;color:#617589;margin:0 0 5px}
        body.employee-printing-single #workerPrintSheet .employee-head h3{font-size:21pt;color:#172d40;margin:0 0 5px;line-height:1.15}
        body.employee-printing-single #workerPrintSheet .employee-head p{font-size:11pt;color:#52677b;margin:0}
        body.employee-printing-single #workerPrintSheet .employee-badge{font-size:10pt;background:#edf3f8;color:#284b66;border-radius:12px;padding:6px 10px;white-space:nowrap}
        body.employee-printing-single #workerPrintSheet .employee-summary{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr));gap:0;margin:0 0 14px!important;padding:12px 0!important;border-top:1px solid #d9e2e9;border-bottom:1px solid #d9e2e9;break-inside:avoid;break-after:avoid}
        body.employee-printing-single #workerPrintSheet .employee-summary>div{display:block!important;padding:0 12px;border-right:1px solid #d9e2e9;min-width:0}
        body.employee-printing-single #workerPrintSheet .employee-summary>div:first-child{padding-left:0}
        body.employee-printing-single #workerPrintSheet .employee-summary>div:last-child{border:0}
        body.employee-printing-single #workerPrintSheet .employee-summary span{display:block;color:#54697b;font-size:9pt;margin-bottom:5px}
        body.employee-printing-single #workerPrintSheet .employee-summary strong{display:block;font-size:17pt;line-height:1.15;color:#24374a}
        body.employee-printing-single #workerPrintSheet .employee-table,#workerPrintSheet .employee-processes{display:block!important;height:auto!important;max-height:none!important;overflow:visible!important;padding:0!important;margin:0!important}
        body.employee-printing-single #workerPrintSheet .employee-table-head,body.employee-printing-single #workerPrintSheet .employee-process-line{display:grid!important;grid-template-columns:minmax(0,1.7fr) minmax(0,.8fr) minmax(0,.8fr) minmax(0,.7fr);align-items:center;gap:8px;text-align:right;font-size:10pt;line-height:1.25}
        body.employee-printing-single #workerPrintSheet .employee-table-head{padding:7px 0!important;color:#53687d;border-bottom:1px solid #d9e2e9;break-after:avoid}
        body.employee-printing-single #workerPrintSheet .employee-table-head>:first-child,body.employee-printing-single #workerPrintSheet .employee-process-line>:first-child{text-align:left;overflow-wrap:anywhere;white-space:normal!important}
        body.employee-printing-single #workerPrintSheet .employee-process{display:block!important;padding:10px 0!important;margin:0!important;break-inside:avoid;page-break-inside:avoid;border-bottom:1px solid #e8edf1}
        body.employee-printing-single #workerPrintSheet .employee-process-line strong{font-size:10pt;color:#24374a}
        body.employee-printing-single #workerPrintSheet .employee-process-line b{justify-self:end;padding:4px 6px;border-radius:6px;white-space:nowrap;font-size:10pt}
        body.employee-printing-single #workerPrintSheet .employee-track{display:block!important;position:relative!important;height:5px!important;width:100%!important;background:#e8edf1!important;border-radius:3px;overflow:hidden;margin:6px 0 0!important}
        body.employee-printing-single #workerPrintSheet .employee-track>div{height:5px!important;border-radius:3px}
        body.employee-printing-single #workerPrintSheet .employee-track i{display:block!important;position:absolute!important;left:66.6667%;top:0;height:5px;width:1px;background:#627b8c}

        body.employee-printing-batch #workerPrintSheet .worker-compact-page{
          break-after:page;page-break-after:always;
          display:grid!important;grid-template-columns:repeat(5,minmax(0,1fr));grid-template-rows:repeat(3,1fr);
          gap:4mm;width:100%;height:194mm;align-items:stretch
        }
        body.employee-printing-batch #workerPrintSheet .worker-compact-page:last-child{break-after:auto;page-break-after:auto}
        body.employee-printing-batch #workerPrintSheet .compact-card{
          display:flex;flex-direction:column;min-height:0;background:#fff;border:1px solid #d6e0e8;border-radius:9px;padding:3.2mm 3.2mm 2.8mm;overflow:hidden
        }
        body.employee-printing-batch #workerPrintSheet .compact-head{display:grid;grid-template-columns:1fr auto;gap:1mm 2mm;align-items:start;border-bottom:1px solid #e4ebf0;padding-bottom:1.6mm;margin-bottom:1.8mm}
        body.employee-printing-batch #workerPrintSheet .compact-login{font-size:14pt;font-weight:700;line-height:1.05;color:#172d40}
        body.employee-printing-batch #workerPrintSheet .compact-period{font-size:7.3pt;color:#607386;grid-column:1/2}
        body.employee-printing-batch #workerPrintSheet .compact-badge{grid-column:2/3;grid-row:1/3;justify-self:end;align-self:start;font-size:7pt;background:#edf3f8;color:#284b66;border-radius:10px;padding:1.1mm 1.8mm;white-space:nowrap}
        body.employee-printing-batch #workerPrintSheet .compact-summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1.4mm;margin-bottom:1.8mm}
        body.employee-printing-batch #workerPrintSheet .compact-summary>div{min-width:0;border:1px solid #ebf0f4;border-radius:7px;padding:1.3mm 1.5mm;background:#fbfcfd}
        body.employee-printing-batch #workerPrintSheet .compact-summary span{display:block;font-size:6.8pt;color:#6b7e90;margin-bottom:.5mm;line-height:1.1}
        body.employee-printing-batch #workerPrintSheet .compact-summary strong{display:block;font-size:9.4pt;line-height:1.1;color:#203447;white-space:nowrap}
        body.employee-printing-batch #workerPrintSheet .compact-processes{display:flex;flex-direction:column;gap:.7mm;min-height:0;overflow:hidden}
        body.employee-printing-batch #workerPrintSheet .compact-process-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2mm;align-items:center;border-bottom:1px solid #eef2f5;padding-bottom:.55mm}
        body.employee-printing-batch #workerPrintSheet .compact-process-row span{font-size:7pt;line-height:1.15;color:#203447;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        body.employee-printing-batch #workerPrintSheet .compact-process-row b{font-size:7pt;line-height:1;padding:1mm 1.4mm;border-radius:5px;white-space:nowrap}
        body.employee-printing-batch #workerPrintSheet .kpi-excellent{background:#dff6eb!important;color:#166847!important}
        body.employee-printing-batch #workerPrintSheet .kpi-good{background:#e8f6ef!important;color:#1f7a59!important}
        body.employee-printing-batch #workerPrintSheet .kpi-near{background:#f9efd8!important;color:#8b6416!important}
        body.employee-printing-batch #workerPrintSheet .kpi-low{background:#fde8c8!important;color:#9b5f12!important}
        body.employee-printing-batch #workerPrintSheet .kpi-critical{background:#f9d9d8!important;color:#a23f3a!important}
      }`;
      document.head.append(printStyle);
      document.body.append(sheet);
      document.body.classList.add('employee-printing', mode==='batch' ? 'employee-printing-batch' : 'employee-printing-single');
      window.addEventListener('afterprint', cleanup, {once:true});
      window.print();
    } catch(error){
      cleanup();
      alert('Nie udało się wydrukować kart: ' + error.message);
    }
  }

  function printSingle(keys){
    if(!keys?.length) return;
    beginPrint('single', ()=>{
      const copies=collect(keys);
      if(!copies.length) return null;
      const sheet=document.createElement('section');
      for(const copy of copies){
        const page=document.createElement('article');
        page.className='worker-print-page';
        const head=document.createElement('div');
        head.className='worker-print-brand';
        head.innerHTML='<strong>INCYDENTY</strong><span>Karta pracownika · Wyniki za wybrany okres</span>';
        page.append(head, copy);
        sheet.append(page);
      }
      return sheet;
    });
  }

  function printBatch(keys){
    if(!keys?.length) return;
    beginPrint('batch', ()=>{
      const copies=collect(keys);
      if(!copies.length) return null;
      const sheet=document.createElement('section');
      let page;
      copies.forEach((copy, idx)=>{
        if(idx % 15 === 0){
          page=document.createElement('section');
          page.className='worker-compact-page';
          sheet.append(page);
        }
        page.append(compactCardFrom(copy));
      });
      return sheet;
    });
  }
})();
