export const BASE="https://www.steamgriddb.com/api/v2/";
export const slots={cover:["grids","Okładka wysoka"],coverSquare:["grids","Okładka kwadratowa"],coverWide:["grids","Okładka szeroka"],hero:["heroes","Tło"],logo:["logos","Logo"]};
export const orders={"Highest Score (Beta)":"score_desc","Lowest Score (Beta)":"score_asc","Highest Score (Old)":"score_old_desc","Lowest Score (Old)":"score_old_asc","Newest First":"age_desc","Oldest First":"age_asc","Most Likes":"score_desc","Fewest Likes":"score_desc"};
export const options={dimensions:["Any","342x482","600x900","660x930","720x1080","1080x1620","460x215","920x430","512x512","1024x1024","1600x650","1920x620","3840x1240","1280x720","1920x1080","2560x1440","3840x2160"],style:["Any","Official","Custom","Alternate","Blurred","Material"],language:["Any","pl","en","de","fr","es","ja"],format:["Any","PNG","JPEG","WEBP","GIF","APNG","WEBM","MP4"],sort:Object.keys(orders),type:["Any","Static","Animated","Prefer Animated"],tags:["Any","Untagged","Humor"]};
export const defaults={dimensions:"Any",style:"Any",language:"Any",format:"Any",sort:"Highest Score (Beta)",type:"Any",tags:"Any"};
export function normalize(s){return String(s??"").toLowerCase().normalize("NFD").replace(/\p{M}/gu,"").replace(/ł/g,"l").replace(/[^\p{L}\p{N}]+/gu," ").trim();}
export function withoutEdition(s){return String(s).replace(/\s*(?:[:\-–]\s*)?(?:(?:ultimate|complete|deluxe|gold|legendary|definitive|special)\s+edition|the\s+final\s+cut)\s*$/i,"").trim();}
// Polish labels are presentation only: internal values stay compatible with old profiles.
export const filterLabels={dimensions:"Rozdzielczość",style:"Styl",language:"Język",format:"Format",sort:"Sortowanie",type:"Animacja",tags:"Tagi"};
export const optionLabels={
 Any:"Dowolne",Static:"Statyczne",Animated:"Animowane","Prefer Animated":"Preferuj animowane",
 Official:"Oficjalne",Custom:"Własne",Alternate:"Alternatywne",Blurred:"Rozmyte",Material:"Material",
 "Highest Score (Beta)":"Najwyższa ocena (beta)","Lowest Score (Beta)":"Najniższa ocena (beta)",
 "Highest Score (Old)":"Najwyższa ocena (stara)","Lowest Score (Old)":"Najniższa ocena (stara)",
 "Newest First":"Najnowsze","Oldest First":"Najstarsze","Most Likes":"Najwięcej polubień","Fewest Likes":"Najmniej polubień",
 Untagged:"Bez tagów",Humor:"Humor",pl:"Polski",en:"Angielski",de:"Niemiecki",fr:"Francuski",es:"Hiszpański",ja:"Japoński"
};
export const slotDimensions={cover:["342x482","600x900","660x930","720x1080","1080x1620"],coverSquare:["512x512","1024x1024"],coverWide:["460x215","920x430","1280x720","1920x1080"],hero:["1600x650","1920x620","3840x1240","1280x720","1920x1080","2560x1440","3840x2160"],logo:["512x512","1024x1024","1280x720","1920x1080"]};
const aliases={rozmiar:"dimensions",rozdzielczosc:"dimensions",wymiary:"dimensions",styl:"style",jezyk:"language",format:"format",sortowanie:"sort",animacja:"type",typ:"type",tagi:"tags"};
function optionValue(k,v){
 let q=normalize(v);if(!q||!Object.prototype.hasOwnProperty.call(options,k))return undefined;
 if(k==="dimensions"){let dim=String(v).replace(/\s/g,"").replace(/×/g,"x").toLowerCase();if(/^\d{2,5}x\d{2,5}$/.test(dim))return dim;}
 return options[k]?.find(x=>normalize(x)===q||(optionLabels[x]&&normalize(optionLabels[x])===q));
}
export function profile(raw){let f={...defaults};for(let pair of String(raw??"").split(";")){let [k,...rest]=pair.split("="),v=rest.join("=").trim();k=normalize(k);k=aliases[k]??k;let choice=optionValue(k,v);if(choice)f[k]=choice;}return f;}
export function slotProfile(ctx,slot){
 let raw=ctx.settings.get(slot),motion=ctx.settings.get(slot+"Motion"),size=ctx.settings.get(slot+"Size");
 if(["off","wylacz"].includes(normalize(raw))||["off","wylacz"].includes(normalize(motion)))return null;
 let f=profile(raw),d=optionValue("dimensions",size),t=optionValue("type",motion);
 if(d)f.dimensions=d;if(t)f.type=t;
 if(slot==="logo"&&f.type==="Animated")return null;
 return f;
}
// SteamGridDB uses numbered CDN hosts too (e.g. cdn2.steamgriddb.com).
export function safeUrl(s){return /^https:\/\/cdn[0-9]*\.steamgriddb\.com\/[^\s]+$/i.test(String(s??""));}
function tags(a){return Array.isArray(a.tags)?a.tags.map(t=>String(t).toLowerCase()):[];}
export function fileFormat(url,mime=""){let m=String(mime).toLowerCase().split(";")[0].trim();
 const known={"image/png":"png","image/apng":"apng","image/jpeg":"jpeg","image/webp":"webp","image/gif":"gif","video/webm":"webm","video/mp4":"mp4"};
 if(known[m])return known[m];let ext=String(url??"").split(/[?#]/)[0].split(".").pop().toLowerCase();return ext==="jpg"?"jpeg":ext;
}
const pictureFormats=["png","jpeg","webp","gif","apng"];
const videoFormats=["webm","mp4"];
export function isAnimated(a){if(videoFormats.includes(fileFormat(a.thumb))||videoFormats.includes(fileFormat(a.url,a.mime)))return true;let flag=a.is_animated??a.animated;if(flag===true||flag===1||a.type==="animated")return true;if(flag===false||flag===0||a.type==="static")return false;return ["gif","apng"].includes(fileFormat(a.url,a.mime));}
function videoUrl(a){for(let u of [a.thumb,a.url])if(safeUrl(u)&&videoFormats.includes(fileFormat(u)))return u;return null;}
// Native gallery supports videos; metadata API only materializes images. A moving
// WebP background is not played by Heronite, unlike a moving WebP cover.
export function artworkMedia(a,slot,mode="gallery"){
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
export function supported(a,slot="cover",mode="gallery"){return !!artworkMedia(a,slot,mode);}
function shape(a,slot){let ratio=Number(a.width)/Number(a.height);if(slot==="cover")return ratio<0.9;if(slot==="coverSquare")return ratio>=0.9&&ratio<=1.1;if(slot==="coverWide")return ratio>1.1;return true;}
export function filterArtwork(list,slot,f=defaults,relax=false,mode="gallery"){
 let seen=new Set(), items=[];
 for(let a of list){
  let media=artworkMedia(a,slot,mode);if(!media||!shape(a,slot)||seen.has(media.url))continue;
  if(f.style!=="Any"&&String(a.style).toLowerCase()!==f.style.toLowerCase())continue;
  if(f.language!=="Any"&&String(a.language).toLowerCase()!==f.language)continue;
  if(f.format!=="Any"&&media.format!==f.format.toLowerCase()&&!(f.format==="PNG"&&media.format==="apng"))continue;
  if(f.type==="Animated"&&!media.animated||f.type==="Static"&&media.animated)continue;
  if(f.tags!=="Any"&&!(f.tags==="Untagged"?tags(a).length===0:tags(a).includes(f.tags.toLowerCase())))continue;
  if(!relax&&f.dimensions!=="Any"&&f.dimensions!==a.width+"x"+a.height)continue;
  seen.add(media.url);items.push({...a,media});
 }
 let n=x=>Number(x)||0, likes=x=>x.hearts??x.likes;
 if(f.sort==="Newest First")items.sort((a,b)=>n(b.id)-n(a.id));
 else if(f.sort==="Oldest First")items.sort((a,b)=>n(a.id)-n(b.id));
 else if(f.sort==="Most Likes"||f.sort==="Fewest Likes")items.sort((a,b)=>(likes(a)==null)-(likes(b)==null)||(f.sort==="Most Likes"?n(likes(b))-n(likes(a)):n(likes(a))-n(likes(b)))||n(b.score)-n(a.score));
 else if(f.sort.includes("Lowest"))items.sort((a,b)=>n(a.score)-n(b.score));else items.sort((a,b)=>n(b.score)-n(a.score));
 if(f.type==="Prefer Animated")items.sort((a,b)=>Number(b.media.animated)-Number(a.media.animated));
 return items;
}
export function automatic(list,slot,f,mode="metadata"){let exact=filterArtwork(list,slot,f,false,mode);if(exact.length)return exact[0];let [w,h]=f.dimensions.split("x").map(Number);if(!w||!h)return undefined;return filterArtwork(list,slot,f,true,mode).filter(a=>a.width>0&&a.height>0&&(!slot.startsWith("cover")||Math.abs(a.width/a.height-w/h)<=.06)).sort((a,b)=>(f.type==="Prefer Animated"?Number(b.media.animated)-Number(a.media.animated):0)||Math.abs(a.width/w-1)+Math.abs(a.height/h-1)-Math.abs(b.width/w-1)-Math.abs(b.height/h-1))[0];}
export function candidates(list,title){let k=normalize(title);return list.filter(x=>/^\d+$/.test(String(x.id))&&x.name).map(x=>({id:String(x.id),title:String(x.name),confidence:normalize(x.name)===k?1:.5,year:Number.isFinite(x.release_date)?new Date(x.release_date*1000).getUTCFullYear():undefined})).sort((a,b)=>b.confidence-a.confidence).slice(0,25);}
export function imageKind(slot,url){return {kind:slot==="hero"?"background":slot==="logo"?"logo":"cover",...(slot==="coverSquare"?{shape:"square"}:slot==="coverWide"?{shape:"wide"}:{}),url};}
export function publicQuery(slot,id,page,sort){return {styles:["all"],languages:["all"],dimensions:["all"],formats:["all"],order:orders[sort]??"score_desc",game_id:[Number(id)],static:true,animated:true,nsfw:false,epilepsy:false,humor:true,untagged:true,asset_type:{grids:"grid",heroes:"hero",logos:"logo"}[slots[slot][0]],page,limit:48,user_steam64:null,user_steam64_likes:null};}
async function get(ctx,path){let api=ctx.settings.get("apiKey");if(!api)return null;let r=await ctx.http.get(BASE+path,{headers:{Authorization:"Bearer "+api}});if([429,503].includes(r.status))throw ctx.unreachable("SteamGridDB chwilowo niedostępne");return r.status===200?r.json()?.data:null;}
export async function find(game,ctx){if(!game.title)return [];let list=await get(ctx,"search/autocomplete/"+encodeURIComponent(game.title));let hits=candidates(Array.isArray(list)?list:[],game.title);if(!hits.some(x=>x.confidence===1)&&withoutEdition(game.title)!==game.title){let b=await get(ctx,"search/autocomplete/"+encodeURIComponent(withoutEdition(game.title)));let seen=new Set(hits.map(x=>x.id));hits.push(...candidates(Array.isArray(b)?b:[],game.title).filter(x=>!seen.has(x.id)));}return hits.slice(0,25);}
export async function fetch(id,ctx){
 if(!/^\d+$/.test(id))return null;
 let data=await get(ctx,"games/id/"+id);if(!data?.name)return null;
 let images=[], cached={};
 for(let slot of Object.keys(slots)){
  let f=slotProfile(ctx,slot);if(!f)continue;let kind=slots[slot][0];
  if(!cached[kind]){let list=await get(ctx,kind+"/game/"+id+"?limit=50&types=static,animated&nsfw=false&humor=any&epilepsy=false");cached[kind]=Array.isArray(list)?list:[];}
  let chosen=automatic(cached[kind],slot,f);if(chosen)images.push(imageKind(slot,chosen.media.url));
 }
 return {title:data.name,images};
}
export async function test(ctx){return Array.isArray(await get(ctx,"search/autocomplete/Portal%202"))?true:"Sprawdź klucz API SteamGridDB.";}
