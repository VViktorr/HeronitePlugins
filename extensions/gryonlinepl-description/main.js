import {card,find,descriptionParts,formatDescription,key,plain} from "./source.js";

const label=(s,n=110)=>[...String(s??"").replace(/[\x00-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g," ").trim()].slice(0,n).join("");
const button=(label,action)=>({type:"button",label,action});
const info=text=>({type:"text",text});
const utf8Bytes=s=>[...s].reduce((n,c)=>n+(c.codePointAt(0)<128?1:c.codePointAt(0)<2048?2:c.codePointAt(0)<65536?3:4),0);
const chunks=(text,size=3900)=>{
 let out=[],rest=[...text];while(rest.length)out.push(rest.splice(0,size).join(""));return out;
};
async function get(ctx,url){
 let r=await ctx.call("http.get",{url});
 if(r.status!==200||typeof r.body!=="string")throw new Error("GRYOnline: HTTP "+r.status);
 return r.body;
}
async function load(ctx,s,url,title){
 let checked=card(url);if(!checked)throw new Error("Nieprawidłowy adres karty gry.");
 let html=await get(ctx,checked),parts=descriptionParts(html),description=formatDescription(parts,()=>true,true);
 if(!parts.some(p=>p.section!=="author"&&p.section!=="summary"))throw new Error("Nie znaleziono pełnego artykułu. Opis gry nie zostanie zmieniony.");
 let name=plain(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1])||title;
 if(!name)throw new Error("Nie rozpoznano tytułu gry.");
 let preview=parts.flatMap(p=>p.blocks.map(b=>b.text)).join("\n\n");
 // Refuse rather than silently truncate an unexpectedly enormous article.
 if([...description].length>100000||utf8Bytes(JSON.stringify(description))>180000)throw new Error("Opis przekracza bezpieczny rozmiar importera; nie zostanie przycięty.");
 s.result={title:label(name),url:checked,description,preview:[...preview].slice(0,15600).join(""),length:[...preview].length};
}
function frame(s){
 let body=[info("Gra: "+label(s.title)),{type:"textInput",name:"query",label:"Tytuł gry lub adres karty GRYOnline",value:label(s.query,2000)},button("Wyszukaj / wczytaj","search")];
 if(s.hits.length)for(let [i,h] of s.hits.entries())body.push(button(label(h.title,64),"game-"+i));
 if(s.result){
  body.push(info("Znaleziono: "+s.result.title),info("Długość: "+s.result.length+" znaków. Nagłówki, akapity i style zostaną zapisane w opisie gry."));
  body.push({type:"link",label:"Karta GRYOnline",url:s.result.url});
  let preview=s.result.preview;
  for(let part of chunks(preview))body.push(info(part));
  if([...preview].length<s.result.length)body.push(info("Podgląd skrócony. Zapisany zostanie cały opis."));
  body.push(button("Zastąp opis gry","apply"));
 }
 if(s.message)body.push(info(label(s.message,1000)));
 return {state:s,surface:{kind:"dialog",title:"GryOnlinePL – pełny opis",body,footer:[button("Zamknij","close")]}};
}
export async function onCommand({args},ctx){
 let keys=args?.gameKey?[args.gameKey]:(await ctx.call("games.selected",{})).keys??[];
 if(keys.length!==1){await ctx.call("ui.notify",{message:"Wybierz dokładnie jedną grę."});return;}
 let game=await ctx.call("games.get",{key:keys[0]});
 if(!game){await ctx.call("ui.notify",{message:"Nie znaleziono gry."});return;}
 let websites=Array.isArray(game.metadata?.websites)?game.metadata.websites:[];
 let url=websites.map(card).find(Boolean);
 await ctx.call("ui.openSurface",{surface:"full-description",props:{key:game.key,title:game.title,query:url??game.title}});
}
export async function onSurface({props,state,msg},ctx){
 let s=state??{key:props.key,title:props.title,query:props.query??props.title,hits:[],result:null,message:null};
 let action=msg?.action;
 if(action==="close")return {effects:[{effect:"close"}]};
 s.message=null;
 try{
  if(action==="search"){
   s.query=label(msg?.values?.query??s.query,2000);s.hits=[];s.result=null;
   let url=card(s.query);
   if(url)await load(ctx,s,url,s.title);
   else {
    if(/^https?:\/\//i.test(s.query))throw new Error("Wpisz adres karty gry w serwisie GRYOnline.pl.");
    if(!s.query)throw new Error("Wpisz tytuł gry.");
    // The automatic metadata provider and manual importer share matching logic.
    let adapter={http:{get:async(url,opts={})=>{
     let q=opts.query?.search;let r=await ctx.call("http.get",{url:q==null?url:url+"?search="+encodeURIComponent(q)});
     return {status:r.status,text:r.body};
    }},unreachable:s=>new Error(s)};
    s.hits=(await find({title:s.query},adapter)).slice(0,12);
    let exact=s.hits.filter(h=>key(h.title)===key(s.query));
    if(exact.length===1)await load(ctx,s,exact[0].id,exact[0].title);
    else if(!s.hits.length)s.message="Nie znaleziono gry. Wklej adres jej karty GRYOnline.";
   }
  }else if(/^game-\d+$/.test(action??"")){
   let hit=s.hits[Number(action.slice(5))];s.result=null;if(hit)await load(ctx,s,hit.id,hit.title);
  }else if(action==="apply"&&s.result){
   const confirmed=await ctx.call("ui.confirm",{title:"Zastąpić opis gry?",message:"Zapisz pełny opis „"+s.result.title+"” w grze „"+label(s.title)+"”. Zmieniony zostanie tylko opis; poprzedni można przywrócić w historii cofania rozszerzenia.",confirm:"Zapisz opis",cancel:"Anuluj"});
   if(confirmed===true){
    await ctx.call("games.applyBatch",{changes:[{gameKey:s.key,metadata:{description:s.result.description}}],label:"GryOnlinePL – pełny opis"});
    return {effects:[{effect:"close"},{effect:"toast",message:"Zapisano pełny opis gry."}]};
   }
  }
 }catch(e){s.message=String(e?.message??e);}
 return frame(s);
}
