/* Guardiões V90: as matrizes PNG aprovadas nunca são redesenhadas. */
(function(g){
  'use strict';
  const baseURL=new URL('../assets/documentos/guardioes-v90/',document.currentScript.src);
  const ids=['ipc','pop','provador'];
  const css=`
.operation-page.guardiao-approved-page{position:relative;width:min(100%,760px);aspect-ratio:210/297;margin:0 auto;overflow:hidden;background:#fff!important;color:#000!important;box-shadow:0 18px 44px rgba(15,23,42,.22);padding:0!important;border:0!important;border-radius:0!important}
.guardiao-approved-page .guardiao-art-v90{position:absolute;left:0;top:50%;transform:translateY(-50%);width:100%;aspect-ratio:3/4;overflow:hidden;background:#fefefe}
.guardiao-approved-page .guardiao-art-v90>img,.guardiao-approved-page .guardiao-art-v90>svg{display:block;position:absolute;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;object-fit:contain}
.guardiao-approved-page .guardiao-art-v90>svg{pointer-events:none;overflow:hidden}
@media print{.operation-page.guardiao-approved-page{box-shadow:none!important;break-after:auto!important;page-break-after:auto!important;-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}}
`;
  const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const date=s=>{const v=String(s||'').trim();const m=v.match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?`${m[3]}/${m[2]}/${m[1]}`:v||'--/--/----';};
  const name=(v,fallback)=>String(v||'').trim().toUpperCase()||fallback;
  const font='"Arial Black", "DejaVu Sans", Arial, sans-serif';
  const ctx=document.createElement('canvas').getContext('2d');
  function field(value, sample, rect, x, cy, height, maxWidth, align='middle'){
    if(value===sample)return ''; // A arte aprovada, com seus dados de referência, permanece pixel a pixel.
    let size=100;ctx.font=`900 ${size}px ${font}`;
    const m=ctx.measureText(value);
    const h=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent||size*.78;
    size=Math.min(size*height/h,size*maxWidth/Math.max(1,m.width));
    ctx.font=`900 ${size}px ${font}`;
    const a=ctx.measureText(value);
    const y=cy+(a.actualBoundingBoxAscent-a.actualBoundingBoxDescent)/2;
    return `<rect x="${rect[0]}" y="${rect[1]}" width="${rect[2]}" height="${rect[3]}" fill="#fefefe"/><text x="${x}" y="${y.toFixed(2)}" text-anchor="${align}" font-family="${escape(font)}" font-weight="900" font-size="${size.toFixed(2)}" fill="#090909" stroke="#090909" stroke-width=".9" paint-order="stroke fill">${escape(value)}</text>`;
  }
  function render(tpl,dados={}){
    const tipo=String(tpl?.id||'');if(!ids.includes(tipo))return '';
    const pop=tipo==='pop';const ipc=tipo==='ipc';
    const inicio=date(dados.dataInicio), fim=date(dados.dataFim);
    const caixa=name(dados.caixa,'NOME 1'), salao=name(dados.salao,'NOME 2'), responsavel=name(dados.responsavel,'NOME');
    let overlay=field(inicio,'14/12/2026',[270,663,550,89],543,pop?716.5:707.5,pop?56:65,520)+field(fim,'21/12/2026',[270,830,550,89],543,pop?875.5:874.5,pop?56:65,520);
    if(ipc){
      overlay+=field('CAIXA: '+caixa,'CAIXA: JOICE',[180,1018,750,87],207,1064.5,62,710,'start');
      overlay+=field('SALÃO: '+salao,'SALÃO: MARCO',[180,1107,750,102],207,1157,76,710,'start');
    }else{
      overlay+=field(responsavel,pop?'JOAO PEDRO':'SÔNIA',[145,1037,795,123],543,pop?1091:1098,pop?64:85,760);
    }
    const title=tpl.nome||({ipc:'Guardião do I.P.C',pop:'Guardião do P.O.P',provador:'Guardião do Provador'})[tipo];
    const label=`${title}, ${inicio} a ${fim}, ${ipc?'Caixa: '+caixa+'; salão: '+salao:responsavel}`;
    const src=new URL(tipo+'.png',baseURL).href;
    return `<div class="operation-page guardiao-approved-page active" data-operation-template="${tipo}" data-operation-page="1" aria-hidden="false"><div class="guardiao-art-v90" role="img" aria-label="${escape(label)}"><img src="${escape(src)}" alt="" draggable="false"/><svg viewBox="0 0 1086 1448" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${overlay}</svg></div></div>`;
  }
  async function print(tpl,dados){
    const frame=document.createElement('iframe');frame.setAttribute('aria-hidden','true');
    Object.assign(frame.style,{position:'fixed',left:'-10000px',top:'0',width:'210mm',height:'297mm',opacity:'0',pointerEvents:'none',border:'0'});
    document.body.appendChild(frame);
    try{
      const doc=frame.contentDocument;const win=frame.contentWindow;
      if(!doc||!win)throw new Error('Área de impressão indisponível.');
      doc.open();doc.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title></title><style>${css}*{box-sizing:border-box}html,body{margin:0;padding:0;width:210mm;height:297mm;background:#fff;overflow:hidden;-webkit-print-color-adjust:exact;print-color-adjust:exact}.operation-page.guardiao-approved-page{width:210mm!important;height:297mm!important;max-width:none!important;aspect-ratio:auto!important;box-shadow:none!important}@page{size:A4 portrait;margin:0}</style></head><body>${render(tpl,dados)}</body></html>`);doc.close();
      await Promise.all(Array.from(doc.images,img=>img.decode()));
      if(doc.fonts?.ready)await doc.fonts.ready;
      await new Promise(resolve=>win.requestAnimationFrame(()=>win.requestAnimationFrame(resolve)));
      win.addEventListener('afterprint',()=>frame.remove(),{once:true});win.focus();win.print();
      setTimeout(()=>frame.remove(),60000);return true;
    }catch(e){frame.remove();throw e;}
  }
  const style=document.createElement('style');style.id='guardioes-v90-style';style.textContent=css;document.head.appendChild(style);
  g.AVGuardioesV90=Object.freeze({render,print,css});
})(window);
