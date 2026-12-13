/* Folgas adicionais para colaboradores que descansam no domingo. */
(function(){
 'use strict';
 const $=id=>document.getElementById(id);
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let draft=null,focusBefore=null;
 const overlay=document.createElement('div');overlay.className='av85-back';overlay.hidden=true;
 overlay.innerHTML=`<section class="av85-dialog" role="dialog" aria-modal="true" aria-labelledby="av85Titulo"><header><div><span>ESCALAS · FOLGAS</span><h2 id="av85Titulo">Escala semanal</h2><p id="av85Periodo"></p></div><button type="button" class="av85-close" aria-label="Fechar">✕</button></header><div class="av85-body"><p class="av85-intro">Colaboradores ativos que não estão na abertura ou no fechamento de domingo. Selecione uma ou duas folgas adicionais de segunda a sábado, sem folga ou indisponibilidade.</p><p class="av85-hint">Confira afastamentos, férias e a convenção coletiva antes de finalizar.</p><div class="av85-table-wrap"><table><thead><tr><th>Colaborador</th><th>Domingo</th><th>Folga adicional</th></tr></thead><tbody id="av85Rows"></tbody></table></div><p id="av85Empty" hidden>Nenhum colaborador ativo está fora da escala de domingo.</p><p id="av85Msg" role="status"></p></div><footer><button type="button" class="btn secondary av85-cancel">Cancelar</button><button type="button" class="btn good av85-apply">Aplicar à escala</button></footer></section>`;
 document.body.appendChild(overlay);
 const iso=d=>`${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}-${String(d.getUTCDate()).padStart(2,'0')}`;
 function diaSeguro(value){if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;const [y,m,d]=value.split('-').map(Number),dt=new Date(Date.UTC(y,m-1,d));return iso(dt)===value?dt:null;}
 function nomes(){return (db?.funcionarios||[]).filter(f=>f&&f.id!=null&&String(f.nome||'').trim()&&String(f.status||'ATIVO').trim().toUpperCase()==='ATIVO'&&!ehCadastroOperacional(f)).sort((a,b)=>String(a.nome).localeCompare(String(b.nome),'pt-BR',{sensitivity:'base'}));}
 function selecionados(){return new Set([...(escalaDraft.abertura||[]),...(escalaDraft.fechamento||[])].map(p=>String(p.funcId)));}
 function dias(data){const d=diaSeguro(data);return Array.from({length:6},(_,i)=>{const x=new Date(d);x.setUTCDate(x.getUTCDate()+i+1);const v=iso(x);return {v,label:nomeDiaSemanaData(v)+' — '+dataBRSimples(v)}});}
 function fechar(){overlay.hidden=true;document.removeEventListener('keydown',tecla,true);focusBefore?.focus?.();}
 function tecla(e){if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();fechar();return}if(e.key!=='Tab')return;const controls=[...overlay.querySelectorAll('button:not(:disabled),select:not(:disabled)')].filter(x=>x.getClientRects().length);if(!controls.length)return;const first=controls[0],last=controls[controls.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}
 function render(){
  const data=draft.data, ds=dias(data), bloqueados=selecionados();const pessoas=nomes().filter(f=>!bloqueados.has(String(f.id)));
  $('av85Periodo').textContent=`Domingo ${dataBRSimples(data)} · semana até ${dataBRSimples(ds[5].v)}`;
  function opcoes(valor,principal){return '<option value="">Selecione</option>'+ds.map(d=>`<option value="${d.v}" ${valor===d.v?'selected':''}>${esc(d.label)}</option>`).join('')+(principal?`<option value="SEM_FOLGA" ${valor==='SEM_FOLGA'?'selected':''}>Sem folga</option><option value="INDISPONIVEL" ${valor==='INDISPONIVEL'?'selected':''}>Indisponível / afastado</option>`:'');}
  $('av85Rows').innerHTML=pessoas.map(f=>{const id=String(f.id),records=draft.folgas.filter(x=>String(x.funcId)===id),indisponivel=(draft.indisponiveis||[]).includes(id),semFolga=(draft.semFolga||[]).includes(id);const primeiro=indisponivel?'INDISPONIVEL':semFolga?'SEM_FOLGA':records[0]?.diaFolga||'';const segundo=records[1]?.diaFolga||'';return `<tr data-av85-id="${esc(id)}"><td><strong>${esc(f.nome)}</strong><small>${esc(f.cargo||'Equipe')}</small></td><td>Folga</td><td><div class="av85-folga-campo"><select data-func="${esc(id)}" class="av85-principal" aria-label="Folga adicional de ${esc(f.nome)}">${opcoes(primeiro,true)}</select></div><div class="av85-folga-campo av85-segunda" ${segundo?'':'hidden'}><select class="av85-outra" aria-label="Segunda folga adicional de ${esc(f.nome)}">${opcoes(segundo,false)}</select><button type="button" class="btn secondary av85-remover" aria-label="Remover segunda folga">✕</button></div><button type="button" class="btn secondary av85-adicionar" ${segundo||indisponivel||semFolga?'hidden':''}>＋ Adicionar folga</button></td></tr>`}).join('');
  $('av85Rows').querySelectorAll('tr').forEach(row=>{const principal=row.querySelector('.av85-principal'),outro=row.querySelector('.av85-segunda'),extra=row.querySelector('.av85-outra'),add=row.querySelector('.av85-adicionar');function atualizar(){const especial=['SEM_FOLGA','INDISPONIVEL'].includes(principal.value);if(especial){outro.hidden=true;extra.value='';}add.hidden=especial||!outro.hidden;}principal.addEventListener('change',atualizar);add.addEventListener('click',()=>{outro.hidden=false;atualizar();extra.focus();});row.querySelector('.av85-remover').addEventListener('click',()=>{outro.hidden=true;extra.value='';atualizar();add.focus();});atualizar();});
  $('av85Empty').hidden=!!pessoas.length; $('av85Msg').textContent='';
 }
 window.abrirEscalaSemanal=async function(){
  const data=$('escalaData')?.value||'',tipo=$('escalaTipo')?.value||'',date=diaSeguro(data);
  if(tipo!=='DOMINGO'||!date||date.getUTCDay()!==0){await avNotice('Selecione uma escala de domingo com uma data de domingo válida.');return;}
  if(escalaDraft.semanal&&escalaDraft.semanal.data!==data){
   if(!await avConfirm('A data do domingo mudou. Deseja descartar a escala semanal anterior e preencher a nova semana?'))return;
  }
  draft=escalaDraft.semanal?.data===data?JSON.parse(JSON.stringify(escalaDraft.semanal)):{data,folgas:[],indisponiveis:[],semFolga:[]};
  draft.folgas=Array.isArray(draft.folgas)?draft.folgas:[];draft.indisponiveis=Array.isArray(draft.indisponiveis)?draft.indisponiveis:[];draft.semFolga=Array.isArray(draft.semFolga)?draft.semFolga:[];
  render();focusBefore=document.activeElement;overlay.hidden=false;document.addEventListener('keydown',tecla,true);overlay.querySelector('.av85-close').focus();
 };
 overlay.querySelector('.av85-close').onclick=fechar;overlay.querySelector('.av85-cancel').onclick=fechar;
 overlay.addEventListener('click',e=>{if(e.target===overlay)fechar()});
 overlay.querySelector('.av85-apply').onclick=()=>{
  const fields=[...overlay.querySelectorAll('select[data-func]')],missing=fields.find(x=>!x.value);
  if(missing){$('av85Msg').textContent='Selecione uma opção para cada colaborador.';missing.focus();return;}
  for(const sel of fields){const row=sel.closest('tr'),area=row.querySelector('.av85-segunda'),second=row.querySelector('.av85-outra');if(!area.hidden&&!second.value){$('av85Msg').textContent='Selecione o segundo dia ou remova o campo.';second.focus();return;}if(!area.hidden&&second.value===sel.value){$('av85Msg').textContent='Selecione dias diferentes para as duas folgas.';second.focus();return;}}
  const pessoas=nomes(),folgas=[],indisponiveis=[],semFolga=[];
  fields.forEach(sel=>{if(sel.value==='SEM_FOLGA'){semFolga.push(sel.dataset.func);return}if(sel.value==='INDISPONIVEL'){indisponiveis.push(sel.dataset.func);return}const f=pessoas.find(x=>String(x.id)===sel.dataset.func),row=sel.closest('tr'),second=row.querySelector('.av85-segunda');const valores=[sel.value,...(!second.hidden?[second.querySelector('select').value]:[])];valores.forEach(data=>folgas.push({funcId:sel.dataset.func,nome:f?.nome||'',diaFolga:data,diaFolgaLabel:nomeDiaSemanaData(data)+' — '+dataBRSimples(data)}));});
  escalaDraft.semanal={data:draft.data,folgas,indisponiveis,semFolga};fechar();avNotice('Escala semanal aplicada. Salve a escala de domingo para guardar as folgas.');
 };
 window.validarSemanalAoSalvar=function(data,tipo){
  const semana=escalaDraft.semanal;if(!semana)return true;
  if(tipo!=='DOMINGO'||semana.data!==data){avNotice('A escala semanal pertence a outro domingo. Abra Escala semanal e atualize a semana antes de salvar.');return false;}
  const bloqueados=selecionados(),conflito=(semana.folgas||[]).find(f=>bloqueados.has(String(f.funcId)));
  if(conflito){avNotice(`${conflito.nome||'Um colaborador'} foi incluído na escala de domingo. Abra Escala semanal para atualizar as folgas antes de salvar.`);return false;}
  const previstos=new Set([...(semana.folgas||[]).map(f=>String(f.funcId)),...(semana.indisponiveis||[]).map(String),...(semana.semFolga||[]).map(String)]);
  const pendente=nomes().find(f=>!bloqueados.has(String(f.id))&&!previstos.has(String(f.id)));
  if(pendente){avNotice(`${pendente.nome} ficou fora da escala de domingo. Abra Escala semanal para definir sua folga ou indisponibilidade.`);return false;}
  return true;
 };
})();
