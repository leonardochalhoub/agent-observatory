// Referência de comportamento da lista (sem dado real). ORDEM e F saem de /api/factories e /api/faixa.
// Não copie a constante de dados. A faixa real (FactoryNoTopo.tsx) troca escolhe() por pushState em vez de desenha().
const ABAS=[['dashboard','Dashboard'],['factories','Factories'],['tarefas','Tarefas'],['execucoes','Execuções'],['traces','Traces'],['finops','FinOps'],['ingestao','Ingestão']];
const int=n=>n.toLocaleString('pt-BR'),usd=n=>'≈ US$ '+n.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const hora=q=>{const d=new Date(q);return d.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',timeZone:'America/Sao_Paulo'})+' '+d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:'America/Sao_Paulo'})};
const TODAS={nome:'Todas as factories',viva:Object.values(F).some(f=>f.viva),n:{},t:[],r:[]};
for(const f of Object.values(F)){for(const k in f.n)TODAS.n[k]=(TODAS.n[k]||0)+f.n[k];TODAS.t.push(...f.t);TODAS.r.push(...f.r)}
for(const k of['t','r'])TODAS[k]=TODAS[k].sort((a,b)=>b.q.localeCompare(a.q)).slice(0,6);
const pega=id=>id==='todas'?TODAS:F[id];
let aba='tarefas',id='fabrica-aurora',ativo=0,digitado='',quando=0;
const $=s=>document.querySelector(s),tela=$('.tela'),lista=$('.lista'),seta=()=>$('.seta');
const plural=(n,um,varios)=>n===0?'nenhuma':int(n)+' '+(n===1?um:varios);
const dado=f=>aba==='tarefas'?plural(f.n.tarefas,'tarefa','tarefas'):aba==='execucoes'?plural(f.n.execucoes,'execução','execuções'):aba==='traces'?(f.n.traces?int(f.n.traces)+' traces':'nenhum'):aba==='finops'?usd(f.n.usd):plural(f.n.andamento,'em andamento','em andamento');
const ids=()=>['todas',...ORDEM,'sem-factory'];
function opcoes(){lista.innerHTML=ids().map(i=>{const f=pega(i);return(i==='sem-factory'||i===ORDEM[0]?'<li class="fio-linha" role="presentation"></li>':'')+`<li role="option" id="op-${i}" data-id="${i}" aria-selected="${i===id}">${f.viva&&i!=='todas'?'<span class="viva" aria-hidden="true"></span>':i==='todas'?'':'<span class="parada"></span>'}<span class="n">${esc(f.nome)}${f.viva&&i!=='todas'?'<span class="sr">, em andamento</span>':''}</span><span class="d">${dado(f)}</span><svg class="certo" viewBox="0 0 16 16" aria-hidden="true"><path d="m3 8.5 3.2 3.2L13 5"/></svg></li>`}).join('')}
function marca(i){ativo=(i+ids().length)%ids().length;lista.querySelectorAll('[role=option]').forEach((o,k)=>{o.toggleAttribute('data-ativo',k===ativo);if(k===ativo){lista.setAttribute('aria-activedescendant',o.id);o.scrollIntoView({block:'nearest'})}})}
function abre(){opcoes();lista.hidden=false;seta().setAttribute('aria-expanded','true');marca(ids().indexOf(id));lista.focus()}
function fecha(volta){if(lista.hidden)return;lista.hidden=true;const s=seta();if(s){s.setAttribute('aria-expanded','false');if(volta)s.focus()}}
function desenha(){barra();faixa();corpo()}
function escolhe(i){id=i;lista.hidden=true;desenha();seta()?.focus()}
document.addEventListener('click',e=>{const t=e.target.closest('button,[role=option]');
 if(t?.dataset.aba){aba=t.dataset.aba;lista.hidden=true;desenha();return}
 if(t?.classList.contains('seta')){lista.hidden?abre():fecha(true);return}
 if(t?.classList.contains('nome')||t?.classList.contains('volta')){aba='factories';lista.hidden=true;desenha();return}
 if(t?.dataset.id){escolhe(t.dataset.id);return}
 if(t?.hasAttribute('data-todas')){escolhe('todas');return}
 if(t?.dataset.tema){tela.dataset.theme=t.dataset.tema;tela.style.colorScheme=t.dataset.tema}
 if(t?.dataset.largura)tela.dataset.largura=t.dataset.largura;
 if(t?.closest('.modos'))t.parentElement.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b===t));
 fecha(false)});
document.addEventListener('keydown',e=>{const naSeta=e.target.classList?.contains('seta');
 if(naSeta&&lista.hidden&&(e.key==='ArrowDown'||e.key==='Enter'||e.key===' ')){e.preventDefault();abre();return}
 if(lista.hidden)return;const k=e.key,n=ids().length;
 if(k==='Escape'||k==='Tab'){if(k==='Escape')e.preventDefault();fecha(true)}
 else if(k==='ArrowDown'||k==='ArrowUp'){e.preventDefault();marca(ativo+(k==='ArrowDown'?1:-1))}
 else if(k==='Home'||k==='End'){e.preventDefault();marca(k==='Home'?0:n-1)}
 else if(k==='Enter'||k===' '){e.preventDefault();escolhe(ids()[ativo])}
 else if(k.length===1){const a=Date.now();digitado=a-quando>800?k:digitado+k;quando=a;const s=digitado.toLowerCase();const i=ids().findIndex(x=>{const m=pega(x).nome.toLowerCase();return m.startsWith(s)||m.replace(/^factory /,'').startsWith(s)});if(i>=0)marca(i)}});
lista.addEventListener('mousemove',e=>{const o=e.target.closest('[role=option]');if(o)marca(ids().indexOf(o.dataset.id))});
