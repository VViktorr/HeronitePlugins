import {BASE,slots,options,defaults,filterArtwork,candidates,publicQuery,safeUrl,profile,artworkMedia,filterLabels,optionLabels,slotDimensions} from "./core.js";
const site="https://www.steamgriddb.com";
const clean=(s,max=110)=>String(s??"").replace(/[\x00-\x1f\x7f\u200b-\u200f\u202a-\u202e]/g," ").slice(0,max);
const button=(label,action)=>({type:"button",label:clean(label).slice(0,64),action});
const select=(name,label,values,value)=>({type:"select",name,label,value,options:values.map(x=>({value:x,label:name==="slot"?slots[x][1]:optionLabels[x]??x})),onChange:"filter"});
async function api(ctx,path,key){let r=await ctx.call("http.get",{url:BASE+path,headers:{Authorization:"Bearer "+key}});if(r.status!==200)throw new Error("SteamGridDB HTTP "+r.status);return JSON.parse(r.body).data;}
async function loadPage(ctx,s,key){
 let r=await ctx.call("http.post",{url:site+"/api/public/search/assets",body:publicQuery(s.slot,s.id,s.page,s.filters[s.slot].sort)});
 let list;try{if(r.status===200)list=JSON.parse(r.body).data?.assets;}catch{}
 if(!Array.isArray(list))list=await api(ctx,slots[s.slot][0]+"/game/"+s.id+"?limit=50&page="+s.page+"&types=static,animated",key);
 s.assets=Array.isArray(list)?list.filter(x=>safeUrl(x.url)).slice(0,50):[];s.selected=null;
}
function frame(s){let f=s.filters[s.slot],items=filterArtwork(s.assets??[],s.slot,f);let body=[{type:"text",text:clean(s.title)},{type:"textInput",name:"query",label:"Tytuł gry",value:s.query},button("Szukaj","search")];
 if(s.hits?.length)for(let x of s.hits.slice(0,10))body.push(button(clean(x.title),"game-"+x.id));
 if(s.id){body.push(select("slot","Rodzaj grafiki",Object.keys(slots),s.slot));for(let [k,v] of Object.entries(options)){let choices=k==="dimensions"?["Any",...slotDimensions[s.slot]]:k==="type"&&s.slot==="logo"?["Any","Static"]:k==="format"&&s.slot==="logo"?["Any","PNG","JPEG","WEBP"]:v;if(!choices.includes(f[k]))choices=[...choices,f[k]];body.push(select(k,filterLabels[k],choices,f[k]));}body.push({type:"text",text:"Strona "+(s.page+1)+" · "+items.length+" wyników"},button("Poprzednia","previous"),button("Następna","next"),button("Zapisz filtry","save-filters"));
 for(let [i,a] of items.slice(0,24).entries()){let t=a.hearts??a.likes;body.push({type:"row",children:[...(a.media.preview?[{type:"image",src:a.media.preview,alt:"Podgląd grafiki"}]:[]),{type:"text",text:clean(a.width+" × "+a.height+" · "+(a.media.animated?"Animowana":"Statyczna")+" "+a.media.format.toUpperCase()+" · ocena "+(a.score??"—")+" · polubienia "+(t??"—"))},button("Wybierz","asset-"+i)]});}
 if(s.selected){let m=artworkMedia(s.selected,s.slot);if(m){body.push({type:"text",text:"Wybrana "+(m.animated?"animowana ":"")+"grafika ("+m.format.toUpperCase()+")"});if(m.preview)body.push({type:"image",src:m.preview,alt:"Podgląd grafiki"});body.push(button(m.route==="native-video"?"Zapisz wideo i otwórz okładki":"Zapisz i zastosuj","apply"),button("Kopiuj adres URL","copy"),button("Otwórz okładki Heronite","open-covers"));}}

 }
 if(s.error)body.push({type:"text",text:clean(s.error,500)});
 return {state:s,surface:{kind:"dialog",title:"SteamGridDB – galeria grafik",body,footer:[button("Zamknij","close")]}};
}
export async function onCommand({args},ctx){let keys=args?.gameKey?[args.gameKey]:(await ctx.call("games.selected",{})).keys;if(!keys?.length){await ctx.call("ui.notify",{message:"Najpierw wybierz grę."});return;}let game=await ctx.call("games.get",{key:keys[0]});if(game)await ctx.call("ui.openSurface",{surface:"gallery",props:{key:game.key,title:clean(game.title)}});}
export async function onSurface({props,state,msg},ctx){
 let s=state??{key:props.key,title:props.title,query:props.title,slot:"cover",page:0,id:null,filters:Object.fromEntries(Object.keys(slots).map(x=>[x,{...defaults}])),assets:[],hits:[]};
 if(!state){let saved=await ctx.call("storage.get",{key:"filters"});for(let slot of Object.keys(slots))if(saved?.[slot])s.filters[slot]=profile(Object.entries(saved[slot]).map(([k,v])=>k+"="+v).join(";"));}
 let action=msg?.action??"search";s.error=null;
 if(action==="close")return {effects:[{effect:"close"}]};
 try{
 if(action==="open-covers"){await ctx.call("app.openCovers",{key:s.key});return frame(s);}
 let key=await ctx.call("settings.getSecret",{key:"apiKey"});if(!key)throw new Error("Ustaw klucz API SteamGridDB w ustawieniach rozszerzenia.");
 if(action==="search"){s.query=clean(msg?.values?.query??s.query);s.id=null;s.assets=[];s.selected=null;s.hits=candidates(await api(ctx,"search/autocomplete/"+encodeURIComponent(s.query),key)??[],s.query);let exact=s.hits.filter(x=>x.confidence===1);if(exact.length===1){s.id=exact[0].id;s.page=0;await loadPage(ctx,s,key);}}
 else if(action.startsWith("game-")){let id=action.slice(5);if(s.hits.some(x=>x.id===id)){s.id=id;s.page=0;await loadPage(ctx,s,key);}}
 else if(action==="filter"){if(msg.name==="slot"&&Object.hasOwn(slots,msg.value)){s.slot=msg.value;s.page=0;await loadPage(ctx,s,key);}else if(options[msg.name]?.includes(msg.value)){s.filters[s.slot][msg.name]=msg.value;s.selected=null;if(msg.name==="sort"){s.page=0;await loadPage(ctx,s,key);}}}
 else if(action==="next"||action==="previous"){s.page=Math.max(0,s.page+(action==="next"?1:-1));await loadPage(ctx,s,key);}
 else if(action==="save-filters"){await ctx.call("storage.set",{key:"filters",value:s.filters});s.error="Zapisano filtry.";}
 else if(action.startsWith("asset-")){s.selected=filterArtwork(s.assets,s.slot,s.filters[s.slot])[Number(action.slice(6))]??null;}
 else if(action==="copy"&&s.selected){let m=artworkMedia(s.selected,s.slot);if(m)await ctx.call("ui.copy",{text:m.url});}
 else if(action==="apply"&&s.selected){
  let m=artworkMedia(s.selected,s.slot);if(!m)throw new Error("Nieobsługiwany format grafiki.");
  let r;try{r=await ctx.call("http.get",{url:m.url,responseType:"bytes"});}catch{}
  if(r?.status!==200||r.encoding!=="base64")throw new Error("Pobieranie nie powiodło się lub plik przekracza limit API. Skopiuj adres, pobierz w przeglądarce i otwórz okładki Heronite.");
  let suffix={jpeg:"jpg",apng:"png"}[m.format]??m.format;
  let id=/^\d+$/.test(String(s.selected.id))?s.selected.id:"asset";
  let saved=await ctx.call("files.saveAs",{suggestedName:"steamgriddb-"+id+"."+suffix,bytes:r.body});if(!saved)return frame(s);
  if(m.route==="native-video"){
   await ctx.call("app.openCovers",{key:s.key});s.error="Zapisano wideo. Wybierz plik w odpowiednim polu okładek Heronite.";return frame(s);
  }
  let picked=await ctx.call("files.pick",{pickId:"artwork",title:"Wybierz zapisany przed chwilą plik grafiki"});if(!picked)return frame(s);
  let result=await ctx.call("games.setArt",{games:[{key:s.key,[s.slot]:{handle:picked.handle}}],label:"SteamGridDB Gallery"});let entry=result.games?.[0];s.error=entry?.set?.includes(s.slot)?"Zastosowano grafikę.":entry?.skipped?.[0]?.why??"Nie zastosowano grafiki.";
 }

 }catch(e){s.error=clean(e.message??e,500);}
 return frame(s);
}
