export const ID='sangue-escuro-fear-and-hunger',SCENARIO='fear-and-hunger',TITLE='Fear & Hunger';
export const active=()=>globalThis.game?.system?.id==='sangue-escuro'&&!!game.sangueEscuro?.api?.cenarioEh(SCENARIO);
export function permitted(a){if(!active()||a?.type!=='character'||!a.isOwner)throw Error('Selecione um sobrevivente que você controla no cenário ativo.');}
