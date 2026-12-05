/** Armazenamento interno da página; texto do Diário é somente apresentação.
 * O JSON fica em uma flag string para substituir o estado completo em uma única
 * gravação nativa, sem a mesclagem de objetos reintroduzir registros excluídos.
 */
const CONFIG={"id": "sangue-escuro-fear-and-hunger", "pageName": "Recibos e operações FH", "setting": "bancoPedidos", "title": "Fear & Hunger — Pedidos", "instruction": "Abra a conferência de pedidos nas configurações do módulo."};
const {id,title,instruction,pageName,setting}=CONFIG;
const KEY='stateJSON',VERSION='storageVersion';
const all=c=>c?.contents??Array.from(c?.values?.()??c??[]);
const activeGM=()=>!!game.user?.isGM&&game.users?.activeGM?.id===game.user.id;
const guard=()=>{if(!activeGM())throw Error('Esta gravação exige o Mestre ativo.');};
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const intro=()=>`<p><strong>${escape(title)}</strong></p><p>${escape(instruction)}</p><p>Este Diário é mantido pelo módulo. Use o painel para alterar os registros.</p>`;
const valid=s=>{if(!s||typeof s!=='object')throw Error('Registro interno inválido. Os dados originais foram preservados.');return s;};
export function legacyState(html){
 if(typeof html!=='string')throw Error('Página sem dados. Restaure o backup.');
 const text=html.replace(/^\s*<pre[^>]*>/,'').replace(/<\/pre>\s*$/,'').replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&quot;','"').replaceAll('&#39;',"'").replaceAll('&amp;','&');
 return valid(JSON.parse(text));
}
export function readJournal(page){
 if(!page)throw Error('Página de registros indisponível. Restaure o backup.');
 const flags=page.flags?.[id];
 if(flags&&Object.hasOwn(flags,KEY)){
  if(flags[VERSION]!==1||typeof flags[KEY]!=='string')throw Error('Formato interno não reconhecido. Os dados foram preservados.');
  return valid(JSON.parse(flags[KEY]));
 }
 return legacyState(page.text?.content);
}
export function journalData(state){return {flags:{[id]:{data:true,[VERSION]:1,[KEY]:JSON.stringify(valid(state))}},text:{format:1,content:intro()}};}
const queues=new WeakMap();
function serial(page,fn){const next=(queues.get(page)??Promise.resolve()).catch(()=>{}).then(fn);queues.set(page,next);return next;}
function same(a,b){if(a===b)return true;if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]));}
async function commit(page,state,{recover=false}={}){
 guard();const encoded=JSON.stringify(valid(state)),expected=JSON.parse(encoded);
 const committed=()=>{try{return page.flags?.[id]?.[VERSION]===1&&same(readJournal(page),expected);}catch{return false;}};
 try{await page.update({['flags.'+id+'.'+KEY]:encoded,['flags.'+id+'.'+VERSION]:1,'text.content':intro()});}
 catch(error){if(!recover||!committed())throw error;}
 if(!committed())throw Error('Gravação recusada. Confira o arquivo do módulo.');
}
export async function writeJournal(page,state){guard();const snapshot=JSON.parse(JSON.stringify(valid(state)));return serial(page,()=>commit(page,snapshot));}
function configuredId(){try{return game.settings.get(id,setting);}catch{return null;}}
function belongs(journal,page){
 const f=journal.flags?.[id],owned=f?.database||f?.viewFor||f?.pedidos||journal.id===configuredId();
 return !!owned&&(page.flags?.[id]?.data===true||page.name===pageName);
}
export async function migrateJournals(){
 if(!activeGM())return {migrated:0,errors:[]};
 const result={migrated:0,errors:[]};
 for(const journal of all(game.journal))for(const page of all(journal.pages)){
  if(!belongs(journal,page))continue;
  try{await serial(page,async()=>{
   guard();if(Object.hasOwn(page.flags?.[id]??{},KEY)){readJournal(page);return;}
   // Ler novamente dentro da fila impede que uma migração antiga substitua uma
   // gravação mais recente. Uma página ilegível nunca é reinicializada.
   const state=readJournal(page);await commit(page,state,{recover:true});result.migrated++;
  });}catch(error){result.errors.push({journal:journal.id,page:page.id,message:error.message});}
 }
 return result;
}
let migrating;
async function boot(){if(!activeGM())return;if(migrating)return migrating;migrating=migrateJournals().then(result=>{if(result.errors.length){console.error(id,'Registros preservados; migração pendente:',result.errors);ui.notifications.warn(title+': alguns Diários não puderam ser atualizados. Consulte o console; os dados foram preservados.');}return result;}).catch(error=>{console.error(id,error);ui.notifications.warn(title+': revisão dos Diários pendente. Os dados foram preservados.');}).finally(()=>{migrating=null;});return migrating;}
globalThis.Hooks?.once?.('ready',boot);
globalThis.Hooks?.on?.('updateUser',()=>{if(game.ready)void boot();});
