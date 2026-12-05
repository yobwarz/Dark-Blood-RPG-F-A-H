import {lightAction,lightData,advanceLightTime} from './iluminacao.mjs';
import {useScenario,extraScenario} from './inventario-acoes.mjs';
import {ID,SCENARIO,TITLE,active,permitted} from './inventario-config.mjs';
import {all,num,esc,meta,physical,inventoryData,unavailable,usable} from './inventario-data.mjs';
import {inventoryHTML} from './inventario-view.mjs';
import {openInventory,refreshInventories,renderEmbeddedInventory,closeEmbeddedInventory} from './inventario-ui.mjs';
export {inventoryData,inventoryHTML,openInventory,refreshInventories,renderEmbeddedInventory,closeEmbeddedInventory};
const busy=new Set();
function turn(a,cost=0){permitted(a);if(unavailable(a))throw Error('Aguarde seu turno ou confira as condições do sobrevivente.');if(game.combat?.started&&num(a.system.turno?.acoes)<cost)throw Error('Ações insuficientes.');}
function itemOf(a,id){const i=a.items.get(id);if(!i||i.parent&&i.parent.uuid!==a.uuid)throw Error('O item não pertence a esta ficha.');if(i.flags?.['sangue-escuro-saques-mercantes']?.provisional||i.flags?.['sangue-escuro-saques-mercantes']?.lock)throw Error('Conclua a transferência deste item antes de usá-lo.');return i;}
export async function inventoryAction(a,action,itemId,event){permitted(a);if(busy.has(a.uuid))return false;busy.add(a.uuid);try{
 if(action==='light-time')return await advanceLightTime();
 if(action==='sheet')return await a.sheet.render(true);
 if(action==='create'){if(!['arma','protecao','equipamento'].includes(itemId))throw Error('Tipo de item inválido.');const [i]=await a.createEmbeddedDocuments('Item',[{name:{arma:'Nova arma',protecao:'Nova proteção',equipamento:'Novo equipamento'}[itemId],type:itemId}]);await i?.sheet.render(true);return i;}
 if(action==='backpack'){if(!Object.hasOwn(globalThis.CONFIG?.SE?.MOCHILAS??{basica:4,media:6,grande:8,tatica:10},itemId))throw Error('Mochila inválida.');return await a.update({'system.mochila':itemId});}
 const i=itemId?itemOf(a,itemId):null;
 if(action==='inspect')return i?.sheet.render(true);
 if(action==='remove'){if(!i)throw Error('Selecione um item.');if(i.flags?.['sangue-escuro-saques-mercantes']?.record)throw Error('Use Saques e Mercantes para transferir ou remover este item com seus registros.');if(await foundry.applications.api.DialogV2.confirm({window:{title:'Remover item'},content:`<p>Remover <strong>${esc(i.name)}</strong> desta ficha?</p>`})){permitted(a);const live=itemOf(a,itemId);if(live.flags?.['sangue-escuro-saques-mercantes']?.record)throw Error('Item vinculado a uma transferência.');return await live.delete();}return;}
 if(['light-on','light-off','light-refuel'].includes(action))return await lightAction(a,itemId,action);
 turn(a,['attack','reload','unjam','use','treatment'].includes(action)?1:0);
 if(action==='equip'){if(!['arma','protecao'].includes(i?.type))throw Error('Selecione uma arma ou proteção.');const key=i.type==='arma'?'equipada':'vestida',value=!i.system[key];const rows=all(a.items).filter(x=>i.type==='protecao'&&x.type==='protecao'&&x.system.vestida&&x.id!==i.id).map(x=>({_id:x.id,'system.vestida':false}));rows.push({_id:i.id,['system.'+key]:value});await a.updateEmbeddedDocuments('Item',rows);if(i.type==='arma'&&value)await a.setFlag(ID,'armaHUD',i.id);return;}
 if(['attack','reload','unjam'].includes(action)){if(i?.type!=='arma')throw Error('Selecione uma arma.');return await (action==='attack'?a.rolarAtaque(i,event):action==='reload'?a.recarregar(i):a.destravar(i));}
 if(action==='drop'){if(lightData(i).active)throw Error('Apague a fonte de luz antes de transferi-la.');const m=game.modules.get('sangue-escuro-saques-mercantes');if(!m?.active||typeof m.api?.command!=='function')throw Error('Ative Saques e Mercantes para largar itens.');if(!i||!physical(i)||i.type==='habilidade')throw Error('Selecione um item físico.');const scene=globalThis.canvas?.scene,t=all(scene?.tokens).find(t=>t.actor?.uuid===a.uuid||a.uuid==='Actor.'+a.id&&t.actorId===a.id);if(!scene||!t)throw Error('Coloque este sobrevivente na cena atual.');const f=await foundry.applications.api.DialogV2.prompt({window:{title:'Largar '+i.name},content:`<label>Quantidade<input type="number" name="qty" value="1" min="1" max="${i.type==='equipamento'?num(i.system.quantidade):1}" step="1"></label>`,rejectClose:false,ok:{label:'Largar',callback:(e,b)=>new foundry.applications.ux.FormDataExtended(b.form).object}});if(f){turn(a);const live=itemOf(a,itemId);return await m.api.command('quick',{uuid:live.uuid,qty:f.qty,sceneUuid:scene.uuid,x:t.x+t.width*(scene.grid.size||100)/2,y:t.y+t.height*(scene.grid.size||100)/2,dropId:foundry.utils.randomID()});}return;}
 if(action==='use'){
  if(!i||!usable(i)||i.type==='equipamento'&&num(i.system.quantidade)<=0)throw Error('Sem uso automático disponível. Abra a descrição deste item.');
  if(!await foundry.applications.api.DialogV2.confirm({window:{title:i.name},content:'<p>Confirme os requisitos da descrição. O uso seguirá os custos e efeitos atuais da expansão.</p>'}))return;
  turn(a,1);const live=itemOf(a,itemId);if(live.type==='equipamento'&&num(live.system.quantidade)<=0)throw Error('Item esgotado.');
  return await useScenario(a,live,event);
 }
 if(action==='treatment'||action==='combine')return await extraScenario(a,action);
 throw Error('Ação de inventário desconhecida.');
 }finally{busy.delete(a.uuid);}}
export function registerInventory(){
 game.settings.register(ID,'inventarioIntegrado',{name:TITLE+': inventário personalizado na ficha',hint:'Substitui a apresentação da mochila, preservando os itens e compartimentos reais. Desmarque para restaurar a mochila nativa.',scope:'client',config:true,type:Boolean,default:true,onChange:()=>{void refreshInventories();for(const a of all(game.actors))for(const app of Object.values(a.apps??{}))if(app.rendered)void app.render(false);}});
 const module=game.modules?.get(ID);if(module)module.api={...(module.api??{}),openInventory,inventoryAction,inventoryData};
}
export function installInventory(){
 for(const hook of ['renderCharacterSheet','renderAlternativeCharacterSheet'])Hooks.on(hook,(...args)=>renderEmbeddedInventory(...args).catch(e=>ui.notifications.warn(e.message)));
 for(const hook of ['closeCharacterSheet','closeAlternativeCharacterSheet'])Hooks.on(hook,closeEmbeddedInventory);
 for(const hook of ['updateWorldTime','updateActor','createItem','updateItem','deleteItem','updateCombat','deleteCombat','updateSetting','deleteToken','updateUser'])Hooks.on(hook,()=>void refreshInventories());
}
