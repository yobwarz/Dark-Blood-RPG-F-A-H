import {FH,parte} from './util.mjs';
import {serialResource,resourceAction,requireResource,consumeUnits,spendResourceAction} from './recursos.mjs';
const path=`flags.${FH}.luz`;
export function lightKind(i){if(i?.type!=='equipamento')return null;const value=i.flags?.[FH]?.iluminacao;if(['tocha','lamparina','oleo'].includes(value))return value;return {'Tocha':'tocha','Lamparina':'lamparina','Frasco de óleo':'oleo'}[i.name]??null;}
const now=()=>Number(game.time?.worldTime)||0;
export function lightData(i){const kind=lightKind(i),state=i?.flags?.[FH]?.luz??{},capacity=kind==='tocha'?3600:14400;
 const remaining=Math.max(0,Number(state.restante??(kind==='tocha'?capacity:0))-(state.acesa?Math.max(0,now()-Number(state.inicio??now())):0));
 return {kind,remaining,active:!!state.acesa&&remaining>0,expired:!!state.acesa&&remaining<=0,capacity,text:remaining>=3600?`${Math.floor(remaining/3600)}h ${Math.ceil(remaining%3600/60)}min`:`${Math.ceil(remaining/60)}min`};}
async function settleItem(i){const d=lightData(i);if(!d.expired)return false;if(d.kind==='tocha'){if(Number(i.system.quantidade)>1)await i.update({'system.quantidade':Number(i.system.quantidade)-1,[path]:{acesa:false,restante:3600}});else await consumeUnits(i);}else await i.update({[path]:{acesa:false,restante:0}});return true;}
export async function lightAction(a,id,action){return resourceAction(a,async()=>{
 const i=a.items.get(id);requireResource(a,i);const kind=lightKind(i);if(!['tocha','lamparina'].includes(kind))throw Error('Selecione uma tocha ou lamparina.');
 if(await settleItem(i))return false;const d=lightData(i);
 if(action==='light-on'){if(d.active)return false;if(d.remaining<=0)throw Error('Reabasteça a lamparina com um frasco de óleo.');await spendResourceAction(a);return i.update({[path]:{acesa:true,restante:d.remaining,inicio:now()}});}
 if(action==='light-off'){if(!d.active)return false;await spendResourceAction(a);const live=lightData(i);return i.update({[path]:{acesa:false,restante:live.remaining}});}
 if(action==='light-refuel'){
  if(kind!=='lamparina'||d.active||d.remaining>0)throw Error('A lamparina deve estar apagada e sem combustível para receber uma carga.');
  const oil=Array.from(a.items).find(x=>lightKind(x)==='oleo'&&Number(x.system.quantidade)>0&&!x.flags?.['sangue-escuro-saques-mercantes']?.lock&&!x.flags?.['sangue-escuro-saques-mercantes']?.provisional);
  requireResource(a,oil);await spendResourceAction(a);
  // Primeiro registrar combustível; se a baixa falhar, desfazer a carga para evitar óleo gratuito.
  await i.update({[path]:{acesa:false,restante:14400}});
  try{await consumeUnits(oil);}catch(error){await i.update({[path]:{acesa:false,restante:0}});throw error;}return true;
 }
 throw Error('Controle de iluminação desconhecido.');
});}
export async function settleLights(){
 if(!parte('Exploracao')||!game.user?.isGM||game.users?.activeGM&&game.users.activeGM.id!==game.user.id)return;
 const actors=[...game.actors];for(const scene of game.scenes??[])for(const token of scene.tokens??[])if(!token.actorLink&&token.actor)actors.push(token.actor);
 const seen=new Set();for(const a of actors){if(!a.isOwner||a.type!=='character'||seen.has(a.uuid))continue;seen.add(a.uuid);await serialResource(a,async()=>{
  for(const i of [...a.items]){if((i.flags?.[FH]?.consumivel||i.flags?.[FH]?.tipo==='pergaminho')&&Number(i.system.quantidade)===0&&!i.flags?.['sangue-escuro-saques-mercantes']?.lock&&!i.flags?.['sangue-escuro-saques-mercantes']?.provisional){await i.delete();continue;}if(!['tocha','lamparina'].includes(lightKind(i))||Number(i.system.quantidade)<=0)continue;const f=i.flags?.['sangue-escuro-saques-mercantes'];if(f?.lock||f?.provisional)continue;await settleItem(i);}
 });}
}
export async function advanceLightTime(){
 if(!parte('Exploracao')||!game.user.isGM)throw Error('Somente o Mestre pode avançar o relógio do mundo.');
 const minutes=await foundry.applications.api.DialogV2.prompt({window:{title:'Avançar tempo do mundo'},content:'<p>Avança o relógio mundial, incluindo iluminação e demais durações ligadas a ele.</p><label>Minutos<input name="minutes" type="number" min="1" max="1440" step="1" value="10"></label>',rejectClose:false,ok:{label:'Avançar',callback:(e,b)=>Number(b.form.elements.minutes.value)}});
 if(minutes===null||minutes===undefined)return;if(!Number.isSafeInteger(minutes)||minutes<1||minutes>1440)throw Error('Informe de 1 a 1.440 minutos.');
 if(!game.user.isGM||!parte('Exploracao'))throw Error('Sem permissão para avançar o relógio.');await game.time.advance(minutes*60);await settleLights();
}
export function installLights(){const run=()=>settleLights().catch(e=>{console.error(FH,e);ui.notifications.warn('Fear & Hunger: confira os recursos de iluminação antes de repetir a operação.');});Hooks.on('updateWorldTime',run);Hooks.on('canvasReady',run);Hooks.on('updateUser',run);Hooks.on('updateSetting',run);void run();}
