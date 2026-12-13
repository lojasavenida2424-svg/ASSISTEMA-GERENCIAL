/* Central de Escalas V84. A interface consulta as coleções existentes; não migra dados. */
(function () {
  'use strict';
  const root = document.getElementById('escalas');
  if (!root) return;
  const $ = id => document.getElementById(id);
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const normalize = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
  const today = () => { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
  const database = () => typeof db !== 'undefined' && db ? db : {};
  const config = {
    resumo: ['Visão geral','Agenda e calendário'],
    trabalho: ['Domingos e feriados','Equipes, turnos e folgas'],
    mes: ['Mensal','Calendário de folgas'],
    limpeza: ['Limpeza','Áreas e responsáveis'],
    provador: ['Provador','Cobertura dos provadores'],
    almoco: ['Almoço','Horários de intervalo']
  };
  const arrow='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 12 12 4M4 4h8v8"/></svg>';
  const typeName = {DOMINGO:'Domingo',FERIADO:'Feriado',MES:'Mensal',LIMPEZA:'Limpeza',PROVADOR:'Provador',ALMOCO:'Almoço'};
  const state = {view:'resumo',month:today().slice(0,7),type:'TODOS',search:'',day:'',limit:12};
  let internal=false, frame=0;
  const shell=document.createElement('div');
  shell.id='avEscalasCentral'; shell.className='av84-central no-print';
  shell.innerHTML=`
    <header class="av84-header"><div><span class="av84-eyebrow">ORGANIZAÇÃO DA EQUIPE</span><h1>Central de escalas<span class="av84-heading-dot"></span></h1><p>Planeje a rotina. Distribua a equipe. Acompanhe cada escala.</p></div><button type="button" class="av84-primary" id="av84Create">＋ <span>Nova escala</span></button></header>
    <div class="av84-stats" aria-label="Resumo das escalas"><div><span>Escalas no mês</span><strong id="av84Count">0</strong><small>registros com data definida</small></div><div><span>Próxima escala</span><strong id="av84Next">—</strong><small id="av84NextType">Nenhuma a partir de hoje</small></div><div><span>Equipe ativa</span><strong id="av84Team">0</strong><small>colaboradores do cadastro</small></div><div><span>Planejamento mensal</span><strong id="av84Monthly">Não salvo</strong><small id="av84MonthLabel"></small></div></div>
    <nav class="av84-nav" aria-label="Categorias de escalas">${Object.entries(config).map(([key,[label]])=>`<button type="button" data-av84-view="${key}" aria-pressed="${key==='resumo'}">${label}<span data-av84-count="${key}"></span></button>`).join('')}</nav>
    <div id="av84Context" class="av84-context" hidden><div><h2 id="av84ContextTitle"></h2><p id="av84ContextText"></p></div><span class="av84-context-tag">ESCALAS DA LOJA</span></div>
    <section id="av84Overview" aria-label="Agenda de escalas">
      <div class="av84-toolbar"><div class="av84-period"><button type="button" id="av84Prev" aria-label="Mês anterior">‹</button><label class="av84-sr" for="av84Month">Mês de referência</label><input type="month" id="av84Month" min="1900-01" max="9999-12"><button type="button" id="av84NextMonth" aria-label="Próximo mês">›</button><button type="button" id="av84Today" class="av84-today">Mês atual</button></div><div class="av84-filters"><label class="av84-sr" for="av84Search">Buscar escala, responsável ou colaborador</label><input id="av84Search" type="search" placeholder="Buscar escala, responsável ou pessoa…"><label class="av84-sr" for="av84Type">Tipo de escala</label><select id="av84Type"><option value="TODOS">Todos os tipos</option>${Object.entries(typeName).filter(([k])=>k!=='MES').map(([key,label])=>`<option value="${key}">${label}</option>`).join('')}</select></div></div>
      <div class="av84-layout"><section class="av84-agenda"><div class="av84-section-head"><div><h2>Agenda do mês</h2><p id="av84AgendaCaption"></p></div><button type="button" id="av84ClearDay" hidden>Limpar dia</button></div><div id="av84Agenda" aria-live="polite"></div><button type="button" id="av84More" class="av84-more" hidden>Carregar mais escalas</button></section><aside class="av84-aside"><div class="av84-calendar"><div class="av84-calendar-title"><h2 id="av84CalendarTitle"></h2><span>Selecione um dia</span></div><div class="av84-weekdays" aria-hidden="true">${['D','S','T','Q','Q','S','S'].map(d=>`<span>${d}</span>`).join('')}</div><div id="av84Calendar" class="av84-days" aria-label="Dias do mês"></div><p class="av84-calendar-legend"><i></i> Dia com escala cadastrada</p></div><div class="av84-month-note"><span class="av84-eyebrow">PLANEJAMENTO</span><h3>O mês inteiro em uma visão.</h3><p>Consulte os meses salvos e organize trabalho, folgas e ajustes da equipe.</p><button type="button" data-av84-view="mes">Abrir escala mensal ${arrow}</button></div><div id="av84Recurring" class="av84-recurring"></div></aside></div>
    </section>
    <section id="av84Months" class="av84-months" hidden><div class="av84-section-head"><div><h2>Planejamentos salvos</h2><p>Abra um mês para revisar a equipe, ajustar os dias ou imprimir.</p></div><button type="button" id="av84PlanMonth" class="av84-outline">Planejar este mês</button></div><div id="av84MonthList"></div></section>`;
  root.prepend(shell);
  root.classList.add('av84-enabled');
  const originalSelect=window.selecionarModuloEscalas;
  function hideModules(){ root.querySelectorAll('[data-escala-modulo]').forEach(panel=>{panel.hidden=true;}); }
  function navigate(view){
    if(!config[view])return;
    if(state.view!==view && typeof window.avFecharEditorEscalasV83==='function') window.avFecharEditorEscalasV83();
    state.view=view;
    if(view==='resumo'||view==='mes')hideModules();
    else { internal=true; try { originalSelect?.(view); } finally { internal=false; } }
    root.dataset.av84View=view;
    $('av84Overview').hidden=view!=='resumo'; $('av84Months').hidden=view!=='mes';
    $('av84Context').hidden=view==='resumo';
    $('av84ContextTitle').textContent=config[view][0]; $('av84ContextText').textContent=config[view][1];
    $('av84Create').querySelector('span').textContent=view==='mes'?'Planejar mês':view==='almoco'?'Organizar almoço':view==='resumo'?'Nova escala':`Nova escala${view==='limpeza'?' de limpeza':view==='provador'?' de provador':''}`;
    shell.querySelectorAll('[data-av84-view]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.av84View===view)));
    refresh();
  }
  if(typeof originalSelect==='function')window.selecionarModuloEscalas=function(view){
    if(internal)return originalSelect.apply(this,arguments);
    navigate(config[view]?view:'trabalho');
  };
  function records(){
    const d=database(),workers=Array.isArray(d.funcionarios)?d.funcionarios:[];
    const name=id=>workers.find(f=>String(f.id)===String(id))?.nome||String(id||'');
    const rows=[];
    for(const item of d.escalas||[]){
      const people=[...(item.abertura||[]),...(item.fechamento||[]),...(item.folgas||[])];
      rows.push({id:item.id,kind:'trabalho',type:item.tipo||'DOMINGO',date:item.data||'',title:item.tipo==='FERIADO'?(item.titulo||'Escala de feriado'):'Domingo de trabalho',owner:name(item.responsavel),detail:`${item.abertura?.length||0} abertura · ${item.fechamento?.length||0} fechamento · ${item.folgas?.length||0} folgas`,search:people.map(p=>p.nome||name(p.funcId)).join(' '),notes:item.obs||''});
    }
    for(const [collection,kind,type] of [['escalasLimpeza','limpeza','LIMPEZA'],['escalasProvador','provador','PROVADOR']]){
      for(const item of d[collection]||[])rows.push({id:item.id,kind,type,date:item.data||'',title:`Escala de ${kind}`,owner:name(item.responsavel),detail:`${item.itens?.length||0} áreas organizadas`,search:(item.itens||[]).map(p=>name(p.funcionario)+' '+(p.area||'')).join(' '),notes:item.obs||''});
    }
    for(const item of d.escalasAlmoco||[]){
      const source=(d.escalas||[]).find(e=>String(e.id)===String(item.origem));
      rows.push({id:item.id,kind:'almoco',type:'ALMOCO',date:source?.data||'',title:item.tipo==='SEMANAL'?'Almoço semanal':`Almoço · ${typeName[item.tipo]||'Escala'}`,owner:'',detail:`${item.grupos?.length||0} horários de intervalo`,search:(item.grupos||[]).flatMap(g=>g.pessoas||[]).map(name).join(' '),notes:'',recurring:item.tipo==='SEMANAL'});
    }
    return rows;
  }
  function monthTitle(period){const [y,m]=period.split('-').map(Number);return new Date(y,m-1,1).toLocaleDateString('pt-BR',{month:'long',year:'numeric'});}
  function fmt(date){const [y,m,d]=String(date).split('-');return d?`${d}/${m}`:'Sem data';}
  function scheduleRefresh(){ if(!root.classList.contains('active'))return; if(!frame)frame=requestAnimationFrame(()=>{frame=0;refresh();}); }
  function card(row){
    const date=row.date?new Date(row.date+'T12:00:00'):null;
    const day=date?String(date.getDate()).padStart(2,'0'):'↻';
    const weekday=date?date.toLocaleDateString('pt-BR',{weekday:'short'}).replace('.',''):'fixa';
    return `<article class="av84-record"><div class="av84-record-date"><strong>${day}</strong><span>${escape(weekday)}</span></div><div class="av84-record-info"><span class="av84-kind" data-kind="${escape(row.type)}">${escape(typeName[row.type]||row.type)}</span><h3>${escape(row.title)}</h3><p>${escape(row.detail)}</p>${row.owner?`<small>Responsável: ${escape(row.owner)}</small>`:''}</div><button type="button" class="av84-open" data-av84-open="${escape(row.kind)}" data-id="${escape(row.id)}" aria-label="Abrir ${escape(row.title)}${row.date?' de '+escape(fmt(row.date)):''}">Abrir ${arrow}</button></article>`;
  }
  function refresh(){
    const d=database(),rows=records(),monthRows=rows.filter(r=>r.date.slice(0,7)===state.month);
    $('av84Month').value=state.month;
    $('av84Count').textContent=String(monthRows.length);
    const next=rows.filter(r=>r.date>=today()).sort((a,b)=>a.date.localeCompare(b.date))[0];
    $('av84Next').textContent=next?fmt(next.date):'—'; $('av84NextType').textContent=next?typeName[next.type]||next.title:'Nenhuma a partir de hoje';
    $('av84Team').textContent=String((d.funcionarios||[]).filter(f=>String(f.status||'ATIVO').trim().toUpperCase()==='ATIVO'&&String(f.tipoCadastro||'FUNCIONARIO').toUpperCase()!=='OPERACIONAL').length);
    $('av84Monthly').textContent=d.escalasMensais?.[state.month]?'Salvo':'Não salvo'; $('av84MonthLabel').textContent=monthTitle(state.month);
    for(const [key] of Object.entries(config)){
      const count=key==='mes'?Object.keys(d.escalasMensais||{}).length:key==='resumo'?rows.length:rows.filter(r=>r.kind===key).length;
      const el=shell.querySelector(`[data-av84-count="${key}"]`); if(el)el.textContent=String(count);
    }
    const query=normalize(state.search);
    const filtered=monthRows.filter(r=>(state.type==='TODOS'||r.type===state.type)&&(!query||normalize(`${r.title} ${r.owner} ${r.search} ${r.notes} ${r.date}`).includes(query)));
    const shown=filtered.filter(r=>!state.day||r.date===state.day).sort((a,b)=>a.date.localeCompare(b.date)||a.title.localeCompare(b.title,'pt-BR'));
    $('av84AgendaCaption').textContent=`${shown.length} ${shown.length===1?'escala encontrada':'escalas encontradas'}${state.day?' · '+fmt(state.day):' · '+monthTitle(state.month)}`;
    $('av84ClearDay').hidden=!state.day;
    $('av84Agenda').innerHTML=shown.length?shown.slice(0,state.limit).map(card).join(''):`<div class="av84-empty"><span aria-hidden="true">▦</span><h3>${query||state.day||state.type!=='TODOS'?'Nenhuma escala neste filtro':'Seu mês começa aqui'}</h3><p>${query||state.day||state.type!=='TODOS'?'Altere a busca, o tipo ou o dia para consultar outras escalas.':'Crie uma escala para organizar a equipe e acompanhar os próximos dias.'}</p><button type="button" class="av84-outline" data-av84-empty="${query||state.day||state.type!=='TODOS'?'clear':'create'}">${query||state.day||state.type!=='TODOS'?'Limpar filtros':'Criar primeira escala'}</button></div>`;
    $('av84More').hidden=shown.length<=state.limit;
    $('av84CalendarTitle').textContent=monthTitle(state.month);
    const [year,month]=state.month.split('-').map(Number),first=new Date(year,month-1,1).getDay(),days=new Date(year,month,0).getDate();
    const counts=new Map();filtered.forEach(r=>counts.set(r.date,(counts.get(r.date)||0)+1));
    let html=Array.from({length:first},()=>'<span aria-hidden="true"></span>').join('');
    for(let n=1;n<=days;n++){
      const date=`${state.month}-${String(n).padStart(2,'0')}`,count=counts.get(date)||0;
      html+=`<button type="button" data-av84-day="${date}" class="${date===today()?'is-today ':''}${count?'has-record ':''}${date===state.day?'is-selected':''}" aria-pressed="${date===state.day}" aria-label="${n} de ${escape(monthTitle(state.month))}, ${count} ${count===1?'escala':'escalas'}">${n}${count?'<i></i>':''}</button>`;
    }
    $('av84Calendar').innerHTML=html;
    const recurring=rows.filter(r=>r.recurring&&(state.type==='TODOS'||state.type==='ALMOCO')&&(!query||normalize(`${r.title} ${r.search}`).includes(query)));
    $('av84Recurring').innerHTML=recurring.length?'<h3>Rotina semanal</h3>'+recurring.map(card).join(''):'';
    const months=Object.keys(d.escalasMensais||{}).filter(p=>/^\d{4}-(0[1-9]|1[0-2])$/.test(p)).sort().reverse();
    $('av84MonthList').innerHTML=months.length?months.map(period=>`<article class="av84-month-card"><div><span class="av84-eyebrow">ESCALA MENSAL</span><h3>${escape(monthTitle(period))}</h3><p>${Object.keys(d.escalasMensais[period]?.manual||{}).length} colaboradores com ajustes manuais</p></div><button type="button" class="av84-outline" data-av84-month="${period}">Revisar mês ↗</button></article>`).join(''):'<div class="av84-empty"><span aria-hidden="true">▦</span><h3>Nenhum mês salvo</h3><p>Comece o planejamento mensal e salve os ajustes da equipe.</p><button type="button" class="av84-outline" data-av84-month="'+state.month+'">Planejar mês</button></div>';
  }
  function create(){
    if(state.view==='mes')openMonth(state.month);
    else if(state.view==='limpeza')window.abrirCriadorEscalaLimpeza?.();
    else if(state.view==='provador')window.abrirCriadorEscalaProvador?.();
    else if(state.view==='almoco')$('almTipo')?.focus();
    else window.abrirSeletorCriacaoEscala?.();
  }
  async function openMonth(period){
    navigate('mes');
    internal=true;
    try {
      if(typeof window.abrirCalendarioFolgasPeriodo==='function')await window.abrirCalendarioFolgasPeriodo(period);
      else window.escolherCriacaoEscala?.('MES');
    } finally { internal=false; }
  }
  function openRecord(kind,id){
    const row=records().find(r=>r.kind===kind&&String(r.id)===id);if(!row)return;
    navigate(kind);
    if(kind==='trabalho')window.editarEscala?.(id);
    else if(kind==='limpeza'||kind==='provador'){
      const prefix=kind==='limpeza'?'escalaLimpeza':'escalaProvador';
      const filter='f'+prefix[0].toUpperCase()+prefix.slice(1);
      $(filter+'Data').value='';$(filter+'Responsavel').value='TODOS';$(filter+'Turno').value='TODOS';
      window[kind==='limpeza'?'renderEscalasLimpeza':'renderEscalasProvador']?.();
      const list=$(prefix+'SavedList');
      const edit=[...list.querySelectorAll('[data-edit]')].find(button=>button.dataset.edit===id);
      edit?.click();
    }else if(kind==='almoco'){
      const saved=(database().escalasAlmoco||[]).find(r=>String(r.id)===id);if(!saved)return;
      $('almTipo').value=saved.tipo;window.almocoTipo?.();
      if(saved.origem){$('almOrigem').value=saved.origem;window.almocoCarregar?.();}
    }
  }
  shell.addEventListener('click',event=>{
    const button=event.target.closest('button');if(!button)return;
    if(button.dataset.av84View)navigate(button.dataset.av84View);
    if(button.dataset.av84Day){state.day=state.day===button.dataset.av84Day?'':button.dataset.av84Day;state.limit=12;refresh();}
    if(button.dataset.av84Open)openRecord(button.dataset.av84Open,button.dataset.id);
    if(button.dataset.av84Month)openMonth(button.dataset.av84Month);
    if(button.dataset.av84Empty==='create')create();
    if(button.dataset.av84Empty==='clear'){state.search='';state.type='TODOS';state.day='';$('av84Search').value='';$('av84Type').value='TODOS';refresh();}
  });
  shell.querySelector('.av84-nav').addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    const buttons=[...event.currentTarget.querySelectorAll('button')],index=buttons.indexOf(document.activeElement);if(index<0)return;
    event.preventDefault();const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:(index+(event.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length;
    buttons[next].focus();navigate(buttons[next].dataset.av84View);
  });
  function setMonth(period){if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)||Number(period.slice(0,4))<1900)return;state.month=period;state.day='';state.limit=12;refresh();}
  function moveMonth(delta){const [y,m]=state.month.split('-').map(Number),date=new Date(y,m-1+delta,1);if(date.getFullYear()<1900||date.getFullYear()>9999)return;setMonth(`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`);}
  $('av84Create').addEventListener('click',create);
  $('av84PlanMonth').addEventListener('click',()=>openMonth(state.month));
  $('av84Month').addEventListener('change',event=>{setMonth(event.target.value);event.target.value=state.month;});
  $('av84Prev').addEventListener('click',()=>moveMonth(-1));$('av84NextMonth').addEventListener('click',()=>moveMonth(1));
  $('av84Today').addEventListener('click',()=>setMonth(today().slice(0,7)));
  $('av84ClearDay').addEventListener('click',()=>{state.day='';refresh();});
  $('av84More').addEventListener('click',()=>{state.limit+=12;refresh();});
  $('av84Search').addEventListener('input',event=>{state.search=event.target.value;state.limit=12;scheduleRefresh();});
  $('av84Type').addEventListener('change',event=>{state.type=event.target.value;state.limit=12;refresh();});
  // Atualizações são agrupadas por quadro, sem temporizadores de consulta contínua.
  for(const name of ['renderEscalas','renderEscalasLimpeza','renderEscalasProvador','saveDB']){
    const original=window[name];if(typeof original!=='function')continue;
    window[name]=function(){const result=original.apply(this,arguments);scheduleRefresh();return result;};
  }
  window.av84AtualizarEscalas=scheduleRefresh;
  window.av84NavegarEscalas=navigate;
  navigate('resumo');
})();
