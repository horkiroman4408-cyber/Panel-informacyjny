'use strict';
/* Employee print: read the actual rendered cards, expand only when necessary,
   restore the previous expansion state, and print in an isolated A4 layout. */
(()=>{
  const area=document.getElementById('workerArea'), cards=document.getElementById('workerCards');
  const filters=area?.querySelector('.workerfilters'), clear=document.getElementById('workerClear');
  if(!area||!cards||!filters||!clear||document.getElementById('workerPrintAll'))return;
  const style=document.createElement('style');
  style.textContent=`#workerArea .employee-foot{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  #workerArea .employee-print,#workerPrintAll{display:inline-flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap}
  #workerArea .employee-print svg,#workerPrintAll svg{width:15px;height:15px;flex:none}
  body.tv #workerArea .employee-print,body.tv #workerPrintAll,body.monthly-tv #workerArea .employee-print,body.monthly-tv #workerPrintAll{display:none!important}
  #workerPrintSheet{display:none!important}`;
  document.head.append(style);
  const icon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v7H6zM17 12h1"/></svg>';
  function button(label){const b=document.createElement('button');b.type='button';b.innerHTML=icon; b.append(document.createTextNode(label));return b;}
  const all=button('Drukuj karty');all.id='workerPrintAll';all.title='Drukuj wszystkie karty dla bieżącego okresu i filtra pracownika';clear.before(all);
  const visibleCards=()=>Array.from(cards.querySelectorAll(':scope > .employee-card[data-key]'));
  const tv=()=>document.body.classList.contains('tv')||document.body.classList.contains('monthly-tv');
  const findCard=key=>visibleCards().find(card=>card.dataset.key===key);
  function refresh(){all.disabled=visibleCards().length===0; if(tv())return;for(const card of visibleCards()){
    const foot=card.querySelector('.employee-foot');if(!foot||foot.querySelector('.employee-print'))continue;
    const b=button('Drukuj');b.className='employee-print';b.title='Drukuj pełną kartę pracownika';b.addEventListener('click',()=>printCards([card.dataset.key]));foot.append(b);
  }}
  new MutationObserver(refresh).observe(cards,{childList:true});
  all.addEventListener('click',()=>printCards(visibleCards().map(c=>c.dataset.key)));refresh();
  let printing=false;
  function collect(keys){const toggled=[],copies=[];try{for(const key of keys){let card=findCard(key);if(!card)throw Error('Nie znaleziono karty.');
      const count=parseInt(card.querySelector('.employee-badge')?.textContent||'',10);const shown=card.querySelectorAll('.employee-process').length;
      if(Number.isFinite(count)&&shown<count){const toggle=card.querySelector('.employee-expand');if(!toggle)throw Error('Nie można rozwinąć karty.');toggle.click();toggled.push(key);card=findCard(key);if(!card||card.querySelectorAll('.employee-process').length!==count)throw Error('Nie udało się odczytać wszystkich procesów.');}
      const copy=card.cloneNode(true);copy.querySelector('.employee-foot')?.remove();copy.removeAttribute('data-key');copy.className='employee-card';copies.push(copy);
    }}finally{for(const key of toggled.reverse())findCard(key)?.querySelector('.employee-expand')?.click();refresh();}return copies;}
  function printCards(keys){if(printing||tv()||!keys.length)return;printing=true;let sheet,printStyle;
    function cleanup(){sheet?.remove();printStyle?.remove();document.body.classList.remove('employee-printing');window.removeEventListener('afterprint',cleanup);printing=false;}
    try{const copies=collect(keys);if(!copies.length){cleanup();return;}
      sheet=document.createElement('section');sheet.id='workerPrintSheet';sheet.setAttribute('aria-hidden','true');
      for(const copy of copies){const page=document.createElement('article');page.className='worker-print-page';const head=document.createElement('div');head.className='worker-print-brand';head.innerHTML='<strong>INCYDENTY</strong><span>Karta pracownika · Wyniki za wybrany okres</span>';page.append(head,copy);sheet.append(page);}
      printStyle=document.createElement('style');printStyle.textContent=`@media print{
      @page{size:A4 portrait;margin:14mm}
      html:has(body.employee-printing),body.employee-printing{display:block!important;position:static!important;height:auto!important;min-height:0!important;width:auto!important;overflow:visible!important;margin:0!important;padding:0!important;background:#fff!important;color:#24374a!important;zoom:1!important;transform:none!important}
      body.employee-printing > :not(#workerPrintSheet){display:none!important}
      body.employee-printing #workerPrintSheet{display:block!important;position:static!important;width:100%!important;height:auto!important;overflow:visible!important;color:#24374a;font-family:Arial,sans-serif;font-size:11pt;print-color-adjust:exact;-webkit-print-color-adjust:exact}
      #workerPrintSheet *{box-sizing:border-box;animation:none!important;transition:none!important;text-shadow:none!important;box-shadow:none!important;transform:none!important}
      #workerPrintSheet .worker-print-page{display:block;position:static;width:100%;margin:0;padding:0;break-inside:auto}
      #workerPrintSheet .worker-print-page+.worker-print-page{break-before:page;page-break-before:always}
      #workerPrintSheet .worker-print-brand{display:flex;align-items:baseline;justify-content:space-between;gap:12px;border-bottom:1px solid #d5dee7;padding:0 0 12px;margin:0 0 18px;font-size:10pt;color:#53687d;break-after:avoid}
      #workerPrintSheet .worker-print-brand strong{font-size:17pt;letter-spacing:1.6px;color:#172d40}
      #workerPrintSheet .employee-card{display:block!important;position:static!important;overflow:visible!important;width:100%!important;max-width:none!important;height:auto!important;min-height:0!important;margin:0!important;padding:16px!important;background:white!important;border:1px solid #d4dfe8!important;border-radius:12px!important;break-inside:auto!important}
      #workerPrintSheet .employee-head{display:flex!important;align-items:center;justify-content:space-between;gap:12px;margin:0 0 14px!important;padding:0!important;break-inside:avoid;break-after:avoid}
      #workerPrintSheet .employee-head .eyebrow{font-size:9pt;letter-spacing:1px;color:#617589;margin:0 0 5px}
      #workerPrintSheet .employee-head h3{font-size:21pt;color:#172d40;margin:0 0 5px;line-height:1.15}
      #workerPrintSheet .employee-head p{font-size:11pt;color:#52677b;margin:0}
      #workerPrintSheet .employee-badge{font-size:10pt;background:#edf3f8;color:#284b66;border-radius:12px;padding:6px 10px;white-space:nowrap}
      #workerPrintSheet .employee-summary{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr));gap:0;margin:0 0 16px!important;padding:12px 0!important;border-top:1px solid #d9e2e9;border-bottom:1px solid #d9e2e9;break-inside:avoid;break-after:avoid}
      #workerPrintSheet .employee-summary>div{display:block!important;padding:0 12px;border-right:1px solid #d9e2e9;min-width:0}
      #workerPrintSheet .employee-summary>div:first-child{padding-left:0}#workerPrintSheet .employee-summary>div:last-child{border:0}
      #workerPrintSheet .employee-summary span{display:block;color:#54697b;font-size:9pt;margin-bottom:5px}
      #workerPrintSheet .employee-summary strong{display:block;font-size:17pt;line-height:1.15;color:#24374a}
      #workerPrintSheet .employee-summary strong.goodtext{color:#177451}
      #workerPrintSheet .employee-summary small{font-size:10pt}
      #workerPrintSheet .employee-table,#workerPrintSheet .employee-processes{display:block!important;height:auto!important;max-height:none!important;overflow:visible!important;padding:0!important;margin:0!important}
      #workerPrintSheet .employee-table-head,#workerPrintSheet .employee-process-line{display:grid!important;grid-template-columns:minmax(0,1.7fr) minmax(0,.8fr) minmax(0,.8fr) minmax(0,.7fr);align-items:center;gap:8px;text-align:right;font-size:10pt;line-height:1.25}
      #workerPrintSheet .employee-table-head{padding:7px 0!important;color:#53687d;border-bottom:1px solid #d9e2e9;break-after:avoid}
      #workerPrintSheet .employee-table-head>:first-child,#workerPrintSheet .employee-process-line>:first-child{text-align:left;overflow-wrap:anywhere;white-space:normal!important}
      #workerPrintSheet .employee-process{display:block!important;padding:10px 0!important;margin:0!important;break-inside:avoid;page-break-inside:avoid;border-bottom:1px solid #e8edf1}
      #workerPrintSheet .employee-process-line strong{font-size:10pt;color:#24374a}
      #workerPrintSheet .employee-process-line b{justify-self:end;padding:4px 6px;border-radius:6px;white-space:nowrap;font-size:10pt}
      #workerPrintSheet .employee-process-line b.good{background:#e2f4eb;color:#166847}#workerPrintSheet .employee-process-line b.below{background:#f9eed8;color:#80560d}
      #workerPrintSheet .employee-track{display:block!important;position:relative!important;height:5px!important;width:100%!important;background:#e8edf1!important;border-radius:3px;overflow:hidden;margin:6px 0 0!important}
      #workerPrintSheet .employee-track>div{height:5px!important;background:#39a67c!important;border-radius:3px}
      #workerPrintSheet .employee-track>div.below-fill{background:#d5a448!important}
      #workerPrintSheet .employee-track i{display:block!important;position:absolute!important;left:66.6667%;top:0;height:5px;width:1px;background:#627b8c}
      }`;
      document.head.append(printStyle);document.body.append(sheet);document.body.classList.add('employee-printing');window.addEventListener('afterprint',cleanup,{once:true});window.print();
    }catch(error){cleanup();alert('Nie udało się wydrukować kart: '+error.message);}
  }
})();
