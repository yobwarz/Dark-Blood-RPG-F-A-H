import {ID,SCENARIO} from './inventario-config.mjs';
export const all=c=>Array.from(c?.values?.()??c?.contents??c??[]);
export const num=v=>Number.isFinite(Number(v))?Number(v):0;
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const meta=i=>i?.flags?.[ID]??{};
export const physical=i=>['arma','protecao','equipamento'].includes(i.type)&&!i.flags?.['sangue-escuro']?.virtual||SCENARIO==='fear-and-hunger'&&i.type==='habilidade'&&meta(i).tipo==='magia';
export function inventoryData(a){const items=all(a.items),weapons=items.filter(i=>i.type==='arma'),equipped=weapons.filter(i=>i.system.equipada),knife=weapons.find(i=>/faca|punhal|adaga/i.test(i.name)),weapon=equipped.find(i=>i.id===meta(a).armaHUD)??equipped.find(i=>i!==knife)??equipped[0]??null;return {items:items.filter(physical),weapon,knife,load:a.system.carga??{usado:0,max:0},pv:a.system.pv,ps:a.system.ps,fome:a.system.fome,pr:num(a.system.pr),health:game.sangueEscuro?.api?.apresentarPV?.(a)??{numerico:true,texto:`${num(a.system.pv?.value)}/${num(a.system.pv?.max)}`},infinite:SCENARIO==='resident-evil-4'&&!!(meta(weapon).arsenal?.infinitaSempre||meta(weapon).arsenal?.exclusivoAtivo&&['chicago','handcannon'].includes(meta(weapon).arsenal?.chave))};}
export function usable(i){return SCENARIO==='fear-and-hunger'?!!(meta(i).consumivel||meta(i).tipo==='pergaminho'||meta(i).tipo==='magia'):!!meta(i).arsenal?.granada;}
export function unavailable(a){return a.system.pv?.value<=0||a.flags?.['sangue-escuro']?.morto||['incapacitado','paralisado','inconsciente'].some(k=>a.system.condicoes?.[k])||game.combat?.started&&game.combat.combatant?.actor?.uuid!==a.uuid;}
