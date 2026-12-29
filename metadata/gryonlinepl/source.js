const BASE = "https://www.gry-online.pl";
const SG = "https://www.steamgriddb.com/api/v2/";
const CARD = /^https:\/\/(?:www\.)?gry-online\.pl\/gry\/[a-z0-9-]+\/z[a-z0-9]+\/?$/i;
const sections = ["introduction","story","gameplay","gameModes","openWorld","rpg","combat","characters","engine"];
const defaults = {summary:true, story:true, author:true};
const fallback = {"battlefield v": ["Battlefield V",BASE+"/gry/battlefield-v/zb5321"],"tomb raider 1 3 remastered":["Tomb Raider I-III Remastered",BASE+"/gry/tomb-raider-i-iii-remastered/z46761"]};
export function key(s) {
  return String(s??"").toLowerCase().normalize("NFD").replace(/\p{M}/gu,"").replace(/ł/g,"l")
    .replace(/['’]/g,"").replace(/\b(iii|ii|iv|i)\b/g,x=>({iii:"3",ii:"2",iv:"4",i:"1"})[x]).replace(/[^\p{L}\p{N}]+/gu," ").trim();
}
function baseTitle(s) {return String(s).replace(/\s*(?:[:\-–]\s*)?(?:(?:ultimate|complete|deluxe|gold|legendary|definitive)\s+edition|the\s+final\s+cut)\s*$/i,"").trim();}
function decode(s) {return String(s??"").replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi,(m,v)=>{if(v[0]==="#"){let n=v[1].toLowerCase()==="x"?parseInt(v.slice(2),16):Number(v.slice(1));return n>0&&n<=0x10ffff?String.fromCodePoint(n):"";}return ({amp:"&",lt:"<",gt:">",quot:'"',apos:"'",nbsp:" "})[v.toLowerCase()]??m;});}
function plain(s) {return decode(String(s??"").replace(/<[^>]*>/g," ")).replace(/[\s\u200b-\u200f\u202a-\u202e]+/g," ").trim();}
function card(s) {let u=String(s??"");if(u.startsWith("/gry/"))u=BASE+u;return CARD.test(u)?u.replace(/\/$/,""):null;}
function setting(ctx,k,d){return ctx.settings.get(k)??d;}
async function get(ctx,url,opts={}) {let r=await ctx.http.get(url,opts);if([429,503].includes(r.status))throw ctx.unreachable("Serwis chwilowo niedostępny");return r.status===200?r:null;}
export function searchRows(xml){let result=[];for(let m of String(xml).matchAll(/<row\b([^>]*)>/gi)){let a={};for(let x of m[1].matchAll(/([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g))a[x[1].toLowerCase()]=decode(x[2]??x[3]);let id=card(a.url);if(id&&a.name)result.push({id,title:a.name});}return result;}
export async function find(game,ctx){let title=String(game.title??"").trim();if(!title)return [];let direct=card(title);if(direct){let r=await get(ctx,direct);let h=r&&parsePage(r.text,ctx);return h?.title?[{id:direct,title:h.title}]:[];}
 const results=new Map();for(let q of [...new Set([title,title.replace(/[\u2010-\u2015\u2212]/g,"-"),key(title),baseTitle(title)])].filter(Boolean).slice(0,4)){let r=await get(ctx,BASE+"/ajax/xml/gry.asp",{query:{search:q}});if(r)for(let hit of searchRows(r.text))results.set(hit.id,hit);}
 let fb=fallback[key(baseTitle(title))];if(fb&&!([...results.values()].some(x=>key(x.title)===key(fb[0]))))results.set(fb[1],{id:fb[1],title:fb[0]});
 return [...results.values()].map(x=>({...x,confidence:key(x.title)===key(title)?1:0.5})).sort((a,b)=>b.confidence-a.confidence).slice(0,25);
}
function videoGame(html){for(let m of html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){try{let root=JSON.parse(m[1]);let queue=[root];while(queue.length){let x=queue.shift();if(!x||typeof x!=="object")continue;if(Array.isArray(x)){queue.push(...x);continue;}if([x["@type"]].flat().includes("VideoGame"))return x;for(let k of ["about","@graph","mainEntity"])if(x[k])queue.push(x[k]);}}catch{}}return {};}
function names(v){return [...new Set([v].flat().map(x=>plain(typeof x==="object"?x?.name:x)).filter(Boolean))].slice(0,12).map(x=>x.slice(0,100));}
function paragraphs(html,max){return [...html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map(x=>plain(x[1])).filter(x=>x.length>25&&!/^(Autor opisu gry:|Ostatnia aktualizacja opisu:)/i.test(x)).slice(0,max).join("\n\n");}
function slot(s){s=key(s);let patterns=[/^fabula|^o czym opowiada|^historia/,/^gameplay|^rozgrywka|^mechanika|^jak sie gra/,/^tryb|^mode/,/^otwarty swiat|^mapa swiata/,/^elementy rpg|^rozwoj postaci/,/^walka|^system walki/,/grywalne postacie|^postacie grywalne/,/^silnik/];let i=patterns.findIndex(p=>p.test(s));return i<0?-1:i+1;}
function description(html,g,ctx){let start=html.search(/id=["']description["']/i);let block=start<0?"":html.slice(start).split(/id=["']konto-inline["']/i)[0];let out={};let h=[...block.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi)];if(!h.length)out.story=paragraphs(block,12);else{out.introduction=paragraphs(block.slice(0,h[0].index),2);let slots=h.map(x=>slot(x[1]));for(let i=0;i<Math.min(2,h.length);i++)if(slots[i]<0&&!slots.includes(i+1))slots[i]=i+1;for(let i=0;i<h.length;i++){let k=sections[slots[i]];if(k&&!out[k]){let p=paragraphs(block.slice(h[i].index+h[i][0].length,h[i+1]?.index??block.length),12);if(p)out[k]=plain(h[i][1])+"\n"+p;}}}
 let a=[...block.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map(x=>plain(x[1])).find(x=>/^Autor opisu gry:/i.test(x));let parts=[["summary",plain(g.description)],...sections.map(k=>[k,out[k]] )].filter(([k,v])=>v&&setting(ctx,k,defaults[k]??false)).map(x=>x[1]);let attribution=setting(ctx,"author",true)&&a?a.slice(0,200):"";let suffix=attribution?"\n\n"+attribution:"";return parts.length?parts.join("\n\n").slice(0,2000-suffix.length)+suffix:undefined;}
const months=["stycznia","lutego","marca","kwietnia","maja","czerwca","lipca","sierpnia","września","października","listopada","grudnia"];
export function parseDate(s,ctx){s=plain(s);let m=s.match(/^(\d{1,2})\s+(\p{L}+)\s+(\d{4})/u);if(m){let month=months.indexOf(m[2].toLowerCase())+1,day=Number(m[1]);if(month&&day>=1&&day<=new Date(Date.UTC(+m[3],month,0)).getUTCDate())return m[3]+"-"+String(month).padStart(2,"0")+"-"+String(day).padStart(2,"0");return undefined;}return s?ctx.date.parse(s)??undefined:undefined;}
function score(html,g){let x=html.match(/<div class="cf oce-short-box">(?:(?!<div class="cf oce-short-box">)[\s\S])*?<p[^>]*>\s*GRYOnline\s*<\/p>(?:(?!<div class="cf oce-short-box">)[\s\S])*/i);let v=x?.[0].match(/class="oce-rate">\s*([\d.,]+)/i)?.[1]??g.aggregateRating?.ratingValue;let n=Number(String(v??"").replace(",","."));return v!=null&&Number.isFinite(n)?Math.round(Math.max(0,Math.min(100,n*10))):undefined;}
export function parsePage(html,ctx){let g=videoGame(html);let title=plain(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]??g.name);if(!title)return null;let date=html.match(/Data wydania:\s*<b>([^<]+)<\/b>/i)?.[1]??g.datePublished;let series=plain(html.match(/<h3>\s*<span>\s*Gry z serii\s*<\/span>\s*([\s\S]*?)<\/h3>/i)?.[1]);let original=plain(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]).replace(/\s+-\s+Wielka Encyklopedia Gier.*$/i,"");original=original.startsWith(title+", ")?original.slice(title.length+2):"";return {title,description:description(html,g,ctx),releaseDate:parseDate(date,ctx),developers:names(g.author),publishers:names(g.publisher),genres:names(g.genre),platforms:names(g.gamePlatform),series:series||undefined,score:score(html,g),aliases:[...new Set([title,g.name,original,...names(g.alternateName)].filter(Boolean))]};}
function safeUrl(s){return /^https:\/\/cdn[0-9]*\.steamgriddb\.com\/[^\s]+$/i.test(String(s??""));}
function tags(a){return Array.isArray(a.tags)?a.tags.map(t=>String(t).toLowerCase()):[];}
function fileFormat(url,mime=""){let m=String(mime).toLowerCase().split(";")[0].trim();
 const known={"image/png":"png","image/apng":"apng","image/jpeg":"jpeg","image/webp":"webp","image/gif":"gif","video/webm":"webm","video/mp4":"mp4"};
 if(known[m])return known[m];let ext=String(url??"").split(/[?#]/)[0].split(".").pop().toLowerCase();return ext==="jpg"?"jpeg":ext;
}
const pictureFormats=["png","jpeg","webp","gif","apng"];
const videoFormats=["webm","mp4"];
function isAnimated(a){if(videoFormats.includes(fileFormat(a.thumb))||videoFormats.includes(fileFormat(a.url,a.mime)))return true;let flag=a.is_animated??a.animated;if(flag===true||flag===1||a.type==="animated")return true;if(flag===false||flag===0||a.type==="static")return false;return ["gif","apng"].includes(fileFormat(a.url,a.mime));}
function videoUrl(a){for(let u of [a.thumb,a.url])if(safeUrl(u)&&videoFormats.includes(fileFormat(u)))return u;return null;}
// Native gallery supports videos; metadata API only materializes images. A moving
// WebP background is not played by Heronite, unlike a moving WebP cover.
function artworkMedia(a,slot,mode="gallery"){
 if(!safeUrl(a.url)||a.nsfw||a.epilepsy||tags(a).some(t=>["nsfw","epilepsy"].includes(t)))return null;
 let format=fileFormat(a.url,a.mime), animated=isAnimated(a), video=videoUrl(a),url=a.url;
 if(slot==="hero"&&animated){
  if(mode==="gallery"&&video){url=video;format=fileFormat(video);}
  else if(!["gif","apng","png"].includes(format))return null;
 }
 if(slot==="logo"&&animated)return null;
 if(videoFormats.includes(format)&&(mode!=="gallery"||slot==="logo"))return null;
 if(!pictureFormats.includes(format)&&!videoFormats.includes(format))return null;
 // A .png can contain APNG, or even disguised WebP: native motion detection
 // inspects content. We keep the original bytes instead of converting frames.
 const preview=[a.fake_png,a.thumb,...(pictureFormats.includes(fileFormat(a.url,a.mime))?[a.url]:[])].find(u=>safeUrl(u)&&pictureFormats.includes(fileFormat(u)));
 return {url,format,animated,preview,route:videoFormats.includes(format)?"native-video":"image"};
}
function supported(a,slot="cover",mode="gallery"){return !!artworkMedia(a,slot,mode);}
export function pickArtwork(list,size,larger,poster){let [mode,requested]=String(size).includes(": ")?String(size).split(": "):["Any",size];size=requested;let a=list.map(x=>({...x,media:artworkMedia(x,poster?"cover":"hero","metadata")})).filter(x=>x.media&&(mode!=="Static"||!x.media.animated)&&(mode!=="Animated"||x.media.animated));const motion=(x,y)=>mode==="Prefer Animated"?Number(y.media.animated)-Number(x.media.animated):0;let [w,h]=String(size).split("x").map(Number);if(w&&h){a=a.filter(x=>x.width>0&&x.height>0&&(!poster||Math.abs(x.width/x.height-w/h)<=.06));let exact=a.filter(x=>larger?x.width>=w&&x.height>=h:x.width===w&&x.height===h);if(exact.length)a=exact;else return a.sort((x,y)=>motion(x,y)||Math.abs(x.width/w-1)+Math.abs(x.height/h-1)-Math.abs(y.width/w-1)-Math.abs(y.height/h-1)||(y.score??0)-(x.score??0))[0];}return a.sort((x,y)=>motion(x,y)||(y.score??0)-(x.score??0)||y.width*y.height-x.width*x.height)[0];}
async function art(ctx,aliases){let api=setting(ctx,"apiKey","");if(!api)return [];let options={headers:{Authorization:"Bearer "+api}};let id;for(let name of aliases.slice(0,2)){let r=await get(ctx,SG+"search/autocomplete/"+encodeURIComponent(name),options);let matches=r?.json()?.data??[];let exact=matches.filter(x=>key(x.name)===key(name));if(exact.length===1&&/^\d+$/.test(String(exact[0].id))){id=exact[0].id;break;}}if(!id)return [];let out=[];for(let [kind,slot,def] of [["grids","cover","600x900"],["heroes","hero","Off"]]){let size=setting(ctx,slot+"Size",def);if(size==="Off")continue;let r=await get(ctx,SG+kind+"/game/"+id+"?limit=50&types=static,animated&nsfw=false&epilepsy=false",options);let chosen=pickArtwork(r?.json()?.data??[],size,setting(ctx,slot+"Larger",false),kind==="grids");if(chosen)out.push({kind:slot==="hero"?"background":"cover",url:chosen.media.url});}return out;}
export async function fetch(id,ctx){let url=card(id);if(!url)return null;let r=await get(ctx,url);if(!r)return null;let record=parsePage(r.text,ctx);if(!record)return null;let {aliases,...fields}=record;for(let k of ["developers","publishers","genres","platforms"])if(!fields[k].length)delete fields[k];let images=[];try{images=await art(ctx,aliases);}catch{ctx.log?.("SteamGridDB unavailable; retaining text metadata");}return {...fields,websites:[url],images};}
export async function test(ctx){return (await get(ctx,BASE+"/ajax/xml/gry.asp",{query:{search:"Portal 2"}}))?true:"GRYOnline nie odpowiada.";}
