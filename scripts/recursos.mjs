import {FH,parte} from './util.mjs';
const queues=new Map(),busy=new Set();
export function serialResource(a,fn){const key=a.uuid,p=(queues.get(key)??Promise.resolve()).catch(()=>{}).then(fn);queues.set(key,p);return p.finally(()=>{if(queues.get(key)===p)queues.delete(key);});}
export async function resourceAction(a,fn){if(busy.has(a.uuid))return false;busy.add(a.uuid);try{return await serialResource(a,fn);}finally{busy.delete(a.uuid);}}
export function requireResource(a,i,{action=true}={}){
 if(!parte('Exploracao')||a?.type!=='character'||!a.isOwner)throw Error('Selecione um sobrevivente que você controla, com Exploração ativa.');
 if(!i||a.items.get(i.id)!==i||i.type!=='equipamento'||!Number.isSafeInteger(Number(i.system.quantidade))||Number(i.system.quantidade)<=0)throw Error('Item esgotado ou indisponível nesta ficha.');
 const f=i.flags?.['sangue-escuro-saques-mercantes'];if(f?.lock||f?.provisional)throw Error('Conclua a transferência deste item antes de usá-lo.');
 if(action&&(a.podeAgir?.()===false||a.system.pv?.value<=0||a.flags?.['sangue-escuro']?.morto||['incapacitado','paralisado','inconsciente'].some(k=>a.system.condicoes?.[k])||game.combat?.started&&game.combat.combatant?.actor?.uuid!==a.uuid))throw Error('Aguarde seu turno ou confira as condições do sobrevivente.');
}
export async function consumeUnits(i,n=1){const q=Number(i.system.quantidade);if(!Number.isSafeInteger(q)||!Number.isSafeInteger(n)||n<1||q<n)throw Error('Quantidade insuficiente.');if(q===n)await i.delete();else await i.update({'system.quantidade':q-n});}
export async function spendResourceAction(a){if(game.combat?.started&&Number(a.system.turno?.acoes)<1)throw Error('Ações insuficientes.');const spent=await a.gastarAcoes(1);if(game.combat?.started&&spent===false)throw Error('Não foi possível gastar a ação.');}
export async function consumeUse(i){
 const uses=Number(i.system.usos)||(i.name==='Conjunto de tratamento'?3:0);
 if(uses>1){const max=Number(i.flags?.[FH]?.usosPorUnidade)||(i.name==='Conjunto de tratamento'?3:uses);await i.update({'system.usos':uses-1,[`flags.${FH}.usosPorUnidade`]:max});}
 else if(uses===1&&Number(i.system.quantidade)>1){const max=Number(i.flags?.[FH]?.usosPorUnidade)||(i.name==='Conjunto de tratamento'?3:1);await i.update({'system.quantidade':Number(i.system.quantidade)-1,'system.usos':max});}
 else await consumeUnits(i);
}
