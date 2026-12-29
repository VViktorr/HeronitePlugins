export const BASE="https://www.steamgriddb.com/api/v2/";
export const slots={cover:["grids","Plakat"],coverSquare:["grids","Kwadrat"],coverWide:["grids","Szeroki plakat"],hero:["heroes","Tło"],logo:["logos","Logo"]};
export const orders={"Highest Score (Beta)":"score_desc","Lowest Score (Beta)":"score_asc","Highest Score (Old)":"score_old_desc","Lowest Score (Old)":"score_old_asc","Newest First":"age_desc","Oldest First":"age_asc","Most Likes":"score_desc","Fewest Likes":"score_desc"};
export const options={dimensions:["Any","342x482","600x900","660x930","720x1080","1080x1620","460x215","920x430","512x512","1024x1024","1600x650","1920x620","3840x1240","1920x1080","2560x1440","3840x2160"],style:["Any","Official","Custom","Alternate","Blurred","Material"],language:["Any","pl","en","de","fr","es","ja"],format:["Any","PNG","JPEG","WEBP","GIF"],sort:Object.keys(orders),type:["Any","Static","Animated"],tags:["Any","Untagged","Humor"]};
export const defaults={dimensions:"Any",style:"Any",language:"Any",format:"Any",sort:"Highest Score (Beta)",type:"Any",tags:"Any"};
export function normalize(s){return String(s??"").toLowerCase().normalize("NFD").replace(/\p{M}/gu,"").replace(/ł/g,"l").replace(/[^\p{L}\p{N}]+/gu," ").trim();}
export function withoutEdition(s){return String(s).replace(/\s*(?:[:\-–]\s*)?(?:(?:ultimate|complete|deluxe|gold|legendary|definitive|special)\s+edition|the\s+final\s+cut)\s*$/i,"").trim();}
export function profile(raw){let f={...defaults};for(let pair of String(raw??"").split(";")){let [k,...rest]=pair.split("="),v=rest.join("=").trim();k=k.trim();if(options[k]?.includes(v))f[k]=v;}return f;}
export function safeUrl(s){return /^https:\/\/cdn\.steamgriddb\.com\/[^\s]+$/i.test(String(s??""));}
function tags(a){return Array.isArray(a.tags)?a.tags.map(t=>String(t).toLowerCase()):[];}
function format(a){let ext=String(a.url??"").split("?")[0].split(".").pop().toLowerCase();return ext==="jpg"?"jpeg":ext;}
export function supported(a){return safeUrl(a.url)&&!a.nsfw&&!a.epilepsy&&!tags(a).some(t=>["nsfw","epilepsy"].includes(t))&&["png","jpeg","webp","gif"].includes(format(a));}
function shape(a,slot){let ratio=Number(a.width)/Number(a.height);if(slot==="cover")return ratio<0.9;if(slot==="coverSquare")return ratio>=0.9&&ratio<=1.1;if(slot==="coverWide")return ratio>1.1;return true;}
export function filterArtwork(list,slot,f=defaults,relax=false){let seen=new Set();let items=list.filter(a=>supported(a)&&shape(a,slot)&&(!seen.has(a.url)&&seen.add(a.url))&&(f.style==="Any"||String(a.style).toLowerCase()===f.style.toLowerCase())&&(f.language==="Any"||String(a.language).toLowerCase()===f.language)&&(f.format==="Any"||format(a)===f.format.toLowerCase())&&(f.type==="Any"||(f.type==="Animated")===Boolean(a.is_animated||a.type==="animated"||format(a)==="gif"))&&(f.tags==="Any"||(f.tags==="Untagged"?tags(a).length===0:tags(a).includes(f.tags.toLowerCase())))&&(relax||f.dimensions==="Any"||f.dimensions===a.width+"x"+a.height));
 let n=x=>Number(x)||0, likes=x=>x.hearts??x.likes;
 if(f.sort==="Newest First")items.sort((a,b)=>n(b.id)-n(a.id));else if(f.sort==="Oldest First")items.sort((a,b)=>n(a.id)-n(b.id));else if(f.sort==="Most Likes"||f.sort==="Fewest Likes")items.sort((a,b)=>(likes(a)==null)-(likes(b)==null)||(f.sort==="Most Likes"?n(likes(b))-n(likes(a)):n(likes(a))-n(likes(b)))||n(b.score)-n(a.score));else if(f.sort.includes("Lowest"))items.sort((a,b)=>n(a.score)-n(b.score));else items.sort((a,b)=>n(b.score)-n(a.score));return items;}
export function automatic(list,slot,f){let exact=filterArtwork(list,slot,f);if(exact.length)return exact[0];let [w,h]=f.dimensions.split("x").map(Number);if(!w||!h)return undefined;return filterArtwork(list,slot,f,true).filter(a=>a.width>0&&a.height>0&&(!slot.startsWith("cover")||Math.abs(a.width/a.height-w/h)<=.06)).sort((a,b)=>Math.abs(a.width/w-1)+Math.abs(a.height/h-1)-Math.abs(b.width/w-1)-Math.abs(b.height/h-1))[0];}
export function candidates(list,title){let k=normalize(title);return list.filter(x=>/^\d+$/.test(String(x.id))&&x.name).map(x=>({id:String(x.id),title:String(x.name),confidence:normalize(x.name)===k?1:.5,year:Number.isFinite(x.release_date)?new Date(x.release_date*1000).getUTCFullYear():undefined})).sort((a,b)=>b.confidence-a.confidence).slice(0,25);}
export function imageKind(slot,url){return {kind:slot==="hero"?"background":slot==="logo"?"logo":"cover",...(slot==="coverSquare"?{shape:"square"}:slot==="coverWide"?{shape:"wide"}:{}),url};}
export function publicQuery(slot,id,page,sort){return {styles:["all"],languages:["all"],dimensions:["all"],formats:["all"],order:orders[sort]??"score_desc",game_id:[Number(id)],static:true,animated:true,nsfw:false,epilepsy:false,humor:true,untagged:true,asset_type:{grids:"grid",heroes:"hero",logos:"logo"}[slots[slot][0]],page,limit:48,user_steam64:null,user_steam64_likes:null};}
async function get(ctx,path){let api=ctx.settings.get("apiKey");if(!api)return null;let r=await ctx.http.get(BASE+path,{headers:{Authorization:"Bearer "+api}});if([429,503].includes(r.status))throw ctx.unreachable("SteamGridDB unavailable");return r.status===200?r.json()?.data:null;}
export async function find(game,ctx){if(!game.title)return [];let list=await get(ctx,"search/autocomplete/"+encodeURIComponent(game.title));let hits=candidates(Array.isArray(list)?list:[],game.title);if(!hits.some(x=>x.confidence===1)&&withoutEdition(game.title)!==game.title){let b=await get(ctx,"search/autocomplete/"+encodeURIComponent(withoutEdition(game.title)));let seen=new Set(hits.map(x=>x.id));hits.push(...candidates(Array.isArray(b)?b:[],game.title).filter(x=>!seen.has(x.id)));}return hits.slice(0,25);}
export async function fetch(id,ctx){
 if(!/^\d+$/.test(id))return null;
 let data=await get(ctx,"games/id/"+id);if(!data?.name)return null;
 let images=[], cached={};
 for(let slot of Object.keys(slots)){
  let raw=ctx.settings.get(slot);if(raw==="Off")continue;let f=profile(raw),kind=slots[slot][0];
  if(!cached[kind]){let list=await get(ctx,kind+"/game/"+id+"?limit=50&nsfw=false&humor=any&epilepsy=false");cached[kind]=Array.isArray(list)?list:[];}
  let chosen=automatic(cached[kind],slot,f);if(chosen)images.push(imageKind(slot,chosen.url));
 }
 return {title:data.name,images};
}
export async function test(ctx){return Array.isArray(await get(ctx,"search/autocomplete/Portal%202"))?true:"Check SteamGridDB API key.";}
