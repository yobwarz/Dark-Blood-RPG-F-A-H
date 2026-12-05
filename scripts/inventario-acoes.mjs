import {ID} from './inventario-config.mjs';
import {meta} from './inventario-data.mjs';
import {usarConsumivel} from './exploracao.mjs';
export async function useScenario(a,i,event){const part=meta(i).consumivel?'Exploracao':'Magia';if(!game.settings.get(ID,'parte'+part))throw Error('Esta parte da expansão está desativada.');if(meta(i).consumivel)return usarConsumivel(a,i);return game.sangueEscuro.api.executarAcao('fh-magia',meta(i).tipo==='magia'?'conjurar':'pergaminho',{ator:a,alvo:{closest:()=>({dataset:{itemId:i.id}})},evento:event});}
export function extraScenario(){throw Error('Controle indisponível.');}
