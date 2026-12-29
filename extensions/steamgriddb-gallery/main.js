import {BASE,slots,options,defaults,filterArtwork,candidates,publicQuery,safeUrl,profile,artworkMedia} from "./core.js";
const site="https://www.steamgriddb.com";
const clean=s=>String(s??"").replace(/[\x00-\x1f\x7f\u200b-\u200f\u202a-\u202e]/g," ").slice(0,110);
const button=(label,action)=>({type:"button",label:clean(label).slice(0,64),action});
const select=(name,label,values,value)=>({type:"select",name,label,value,options:values.map(x=>({value:x,label:x})),onChange:"filter"});
async function api(ctx,path,key){let r=await ctx.call("http.get",{url:BASE+path,headers:{Authorization:"Bearer "+key}});if(r.status!==200)throw new Error("SteamGridDB HTTP "+r.status);return JSON.parse(r.body).data;}
async function loadPage(ctx,s,key){
 let r=await ctx.call("http.post",{url:site+"/api/public/search/assets",body:publicQuery(s.slot,s.id,s.page,s.filters[s.slot].sort)});
 let list;try{if(r.status===200)list=JSON.parse(r.body).data?.assets;}catch{}
 if(!Array.isArray(list))list=await api(ctx,slots[s.slot][0]+"/game/"+s.id+"?limit=50&page="+s.page+"&types=static,animated",key);
 s.assets=Array.isArray(list)?list.filter(x=>safeUrl(x.url)).slice(0,50):[];s.selected=null;
}
function frame(s){let f=s.filters[s.slot],items=filterArtwork(s.assets??[],s.slot,f);let body=[{type:"text",text:clean(s.title)},{type:"textInput",name:"query",label:"Game title",value:s.query},button("Search","search")];
 if(s.hits?.length)for(let x of s.hits.slice(0,10))body.push(button(clean(x.title),"game-"+x.id));
 if(s.id){body.push(select("slot","Artwork",Object.keys(slots),s.slot));for(let [k,v] of Object.entries(options))body.push(select(k,k,v,f[k]));body.push({type:"text",text:"Page "+(s.page+1)+" · "+items.length+" results"},button("Previous","previous"),button("Next","next"),button("Save filters","save-filters"));
 for(let [i,a] of items.slice(0,24).entries()){let t=a.hearts??a.likes;body.push({type:"row",children:[...(a.media.preview?[{type:"image",src:a.media.preview,alt:"Artwork preview"}]:[]),{type:"text",text:clean(a.width+" × "+a.height+" · "+(a.media.animated?"Animated":"Static")+" "+a.media.format.toUpperCase()+" · score "+(a.score??"—")+" · likes "+(t??"—"))},button("Select","asset-"+i)]});}
 if(s.selected){let m=artworkMedia(s.selected,s.slot);if(m){body.push({type:"text",text:"Selected "+(m.animated?"animated ":"")+"artwork ("+m.format.toUpperCase()+")"});if(m.preview)body.push({type:"image",src:m.preview,alt:"Artwork preview"});body.push(button(m.route==="native-video"?"Save video and open Covers":"Save and apply","apply"),button("Copy URL","copy"),button("Open native Covers","open-covers"));}}

 }
 if(s.error)body.push({type:"text",text:clean(s.error)});
 return {state:s,surface:{kind:"dialog",title:"SteamGridDB Gallery",body,footer:[button("Close","close")]}};
}
export async function onCommand({args},ctx){let keys=args?.gameKey?[args.gameKey]:(await ctx.call("games.selected",{})).keys;if(!keys?.length){await ctx.call("ui.notify",{message:"Select a game first."});return;}let game=await ctx.call("games.get",{key:keys[0]});if(game)await ctx.call("ui.openSurface",{surface:"gallery",props:{key:game.key,title:clean(game.title)}});}
export async function onSurface({props,state,msg},ctx){
 let s=state??{key:props.key,title:props.title,query:props.title,slot:"cover",page:0,id:null,filters:Object.fromEntries(Object.keys(slots).map(x=>[x,{...defaults}])),assets:[],hits:[]};
 if(!state){let saved=await ctx.call("storage.get",{key:"filters"});for(let slot of Object.keys(slots))if(saved?.[slot])s.filters[slot]=profile(Object.entries(saved[slot]).map(([k,v])=>k+"="+v).join(";"));}
 let action=msg?.action??"search";s.error=null;
 if(action==="close")return {effects:[{effect:"close"}]};
 try{
 if(action==="open-covers"){await ctx.call("app.openCovers",{key:s.key});return frame(s);}
 let key=await ctx.call("settings.getSecret",{key:"apiKey"});if(!key)throw new Error("Set SteamGridDB API key in extension settings.");
 if(action==="search"){s.query=clean(msg?.values?.query??s.query);s.id=null;s.assets=[];s.hits=candidates(await api(ctx,"search/autocomplete/"+encodeURIComponent(s.query),key)??[],s.query);let exact=s.hits.filter(x=>x.confidence===1);if(exact.length===1){s.id=exact[0].id;s.page=0;await loadPage(ctx,s,key);}}
 else if(action.startsWith("game-")){let id=action.slice(5);if(s.hits.some(x=>x.id===id)){s.id=id;s.page=0;await loadPage(ctx,s,key);}}
 else if(action==="filter"){if(msg.name==="slot"&&slots[msg.value]){s.slot=msg.value;s.page=0;await loadPage(ctx,s,key);}else if(options[msg.name]?.includes(msg.value)){s.filters[s.slot][msg.name]=msg.value;s.selected=null;if(msg.name==="sort"){s.page=0;await loadPage(ctx,s,key);}}}
 else if(action==="next"||action==="previous"){s.page=Math.max(0,s.page+(action==="next"?1:-1));await loadPage(ctx,s,key);}
 else if(action==="save-filters"){await ctx.call("storage.set",{key:"filters",value:s.filters});}
 else if(action.startsWith("asset-")){s.selected=filterArtwork(s.assets,s.slot,s.filters[s.slot])[Number(action.slice(6))]??null;}
 else if(action==="copy"&&s.selected){let m=artworkMedia(s.selected,s.slot);if(m)await ctx.call("ui.copy",{text:m.url});}
 else if(action==="apply"&&s.selected){
  let m=artworkMedia(s.selected,s.slot);if(!m)throw new Error("Unsupported artwork.");
  let r;try{r=await ctx.call("http.get",{url:m.url,responseType:"bytes"});}catch{}
  if(r?.status!==200||r.encoding!=="base64")throw new Error("Download failed or exceeds API limit. Copy URL, save in browser, then open native Covers.");
  let suffix={jpeg:"jpg",apng:"png"}[m.format]??m.format;
  let id=/^\d+$/.test(String(s.selected.id))?s.selected.id:"asset";
  let saved=await ctx.call("files.saveAs",{suggestedName:"steamgriddb-"+id+"."+suffix,bytes:r.body});if(!saved)return frame(s);
  if(m.route==="native-video"){
   await ctx.call("app.openCovers",{key:s.key});s.error="Video saved. Select the saved video in the matching native Covers slot.";return frame(s);
  }
  let picked=await ctx.call("files.pick",{pickId:"artwork",title:"Select the image you just saved"});if(!picked)return frame(s);
  let result=await ctx.call("games.setArt",{games:[{key:s.key,[s.slot]:{handle:picked.handle}}],label:"SteamGridDB Gallery"});let entry=result.games?.[0];s.error=entry?.set?.includes(s.slot)?"Artwork applied.":entry?.skipped?.[0]?.why??"No image applied.";
 }

 }catch(e){s.error=clean(e.message??e);}
 return frame(s);
}
