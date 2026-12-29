import test from "node:test";
import assert from "node:assert/strict";
import * as gry from "../metadata/gryonlinepl/source.js";
import * as auto from "../metadata/steamgriddb-gallery/source.js";
import * as core from "../extensions/steamgriddb-gallery/core.js";
import * as gallery from "../extensions/steamgriddb-gallery/main.js";
const response=(data,status=200)=>({status,text:typeof data==="string"?data:JSON.stringify(data),json:()=>data});
const ctx=(responses,settings={})=>({settings:{get:k=>settings[k]},date:{parse:s=>/^\d{4}$/.test(s)?s:null},http:{get:async(url,opts)=>{const item=responses.shift();assert.ok(item,"Unexpected request "+url);return item;}},unreachable:s=>new Error(s)});
const card="https://www.gry-online.pl/gry/portal-2/z1234";
const html='<h1>Portal 2</h1><title>Portal 2 - Wielka Encyklopedia Gier</title><script type="application/ld+json">'+JSON.stringify({about:{"@type":"VideoGame",name:"Portal 2",description:"Polski opis testowy.",author:{name:"Valve"},publisher:[{name:"Valve"}],genre:"Puzzle",gamePlatform:"PC",aggregateRating:{ratingValue:"8.5"}}})+'</script>Data wydania: <b>19 kwietnia 2011</b><div id="description"><h2>Fabuła</h2><p>To jest fikcyjny akapit testowy o rozgrywce.</p><h2>Rozgrywka</h2><p>Drugi fikcyjny akapit testowy na potrzeby sprawdzenia.</p><p>Autor opisu gry: Test</p></div><div id="konto-inline">';
const image=(id,width,height,extra={})=>({id,width,height,url:"https://cdn.steamgriddb.com/a"+id+".png",score:id,...extra});
test("GryOnline normalization and XML allowlist",()=>{assert.equal(gry.key("Łódź – II"),"lodz 2");assert.deepEqual(gry.searchRows('<root><row name="A &amp; B" url="'+card+'"/><row name="bad" url="https://attacker.com/gry/a/z1"/></root>'),[{id:card,title:"A & B"}]);});
test("GryOnline exact results plus ambiguous review candidates",async()=>{let hits=await gry.find({title:"Portal 2"},ctx([response('<root><row name="Portal 2" url="'+card+'"/><row name="Portal" url="/gry/portal/z2"/></root>'),response("<root/>")]));assert.equal(hits[0].confidence,1);assert.equal(hits[1].confidence,.5);});
test("GryOnline parse Polish date, fields, selectable description, attribution",()=>{let r=gry.parsePage(html,ctx([], {gameplay:true}));assert.equal(r.releaseDate,"2011-04-19");assert.deepEqual(r.developers,["Valve"]);assert.equal(r.score,85);assert.match(r.description,/Fabuła/);assert.match(r.description,/Rozgrywka/);assert.match(r.description,/Autor opisu gry: Test/);assert.equal(gry.parseDate("31 lutego 2020",ctx([])),undefined);});
test("GryOnline fetch refuses foreign URLs and optional images do not require key",async()=>{assert.equal(await gry.fetch("https://evil.test/gry/portal/z1",ctx([])),null);let r=await gry.fetch(card,ctx([response(html)]));assert.equal(r.title,"Portal 2");assert.deepEqual(r.images,[]);assert.deepEqual(r.websites,[card]);});
test("GryOnline artwork exact and closest aspect ratio",()=>{assert.equal(gry.pickArtwork([image(1,600,900),image(2,1920,1080)],"600x900",false,true).id,1);assert.equal(gry.pickArtwork([image(3,660,930)],"600x900",false,true).id,3);});
test("SG filters keep slot shape, filter properties, exclude sensitive tags",()=>{let list=[image(1,600,900,{style:"official",language:"pl"}),image(2,600,900,{style:"custom"}),image(3,600,900,{style:"official",language:"pl",tags:["nsfw"]}),image(4,900,600,{style:"official",language:"pl"})];assert.deepEqual(core.filterArtwork(list,"cover",core.profile("style=Official;language=pl")).map(x=>x.id),[1]);});
test("SG fallback relaxes dimensions only, keeps ratio",()=>{let list=[image(1,660,990,{style:"official"}),image(2,600,900,{style:"custom"}),image(3,1000,1000,{style:"official"})];assert.equal(core.automatic(list,"cover",core.profile("style=Official;dimensions=600x900")).id,1);});
test("SG likes sorting and deduplication",()=>{let list=[image(1,600,900,{hearts:8}),image(2,600,900,{hearts:1}),image(3,600,900),image(1,600,900,{hearts:8})];assert.deepEqual(core.filterArtwork(list,"cover",core.profile("sort=Most Likes")).map(x=>x.id),[1,2,3]);});
test("SG automatic source chooses native slots and respects Off",async()=>{let r=await auto.fetch("123",ctx([response({data:{name:"Portal"}}),response({data:[image(1,600,900)]}),response({data:[image(2,1920,1080)]})],{apiKey:"test",coverSquare:"Off",coverWide:"Off",logo:"Off"}));assert.deepEqual(r.images.map(x=>x.kind),["cover","background"]);assert.equal(await auto.fetch("invalid",ctx([])),null);});
test("SG gallery manual flow selects artwork, then user saves and grants file",async()=>{let calls=[];let host={call:async(op,args)=>{calls.push([op,args]);if(op==="storage.get")return null;if(op==="settings.getSecret")return "test";if(op==="http.get"&&args.responseType==="bytes")return {status:200,encoding:"base64",body:"AAA="};if(op==="http.get")return {status:200,body:JSON.stringify({data:[{id:1,name:"Portal"}]})};if(op==="http.post")return {status:200,body:JSON.stringify({data:{assets:[image(1,600,900)]}})};if(op==="files.saveAs")return {name:"steamgriddb-1.png"};if(op==="files.pick")return {handle:"h"};if(op==="games.setArt")return {games:[{set:["cover"]}]};throw Error(op);}};
 let r=await gallery.onSurface({props:{key:"g",title:"Portal"}},host);assert.equal(r.state.id,"1");r=await gallery.onSurface({state:r.state,msg:{action:"asset-0"}},host);assert.equal(r.state.selected.id,1);r=await gallery.onSurface({state:r.state,msg:{action:"apply"}},host);assert.equal(r.state.error,"Zastosowano grafikę.");assert.deepEqual(calls.find(x=>x[0]==="games.setArt")[1].games,[{key:"g",cover:{handle:"h"}}]);});
test("Shared SG source and gallery core remain identical",()=>{assert.deepEqual(auto.options,core.options);assert.deepEqual(auto.filterArtwork([image(1,600,900)],"cover",auto.defaults),core.filterArtwork([image(1,600,900)],"cover",core.defaults));});
const motionCover=image(10,600,900,{url:"https://cdn2.steamgriddb.com/c.webp",thumb:"https://cdn2.steamgriddb.com/c.webm",mime:"image/webp",is_animated:true});
const motionHero=image(11,1920,1080,{url:"https://cdn2.steamgriddb.com/h.webp",thumb:"https://cdn2.steamgriddb.com/h.webm",fake_png:"https://cdn2.steamgriddb.com/h.png",mime:"image/webp",is_animated:true});
const gifHero=image(12,1920,1080,{url:"https://cdn.steamgriddb.com/h.gif",mime:"image/gif",animated:true});
const apngHero=image(13,1920,1080,{url:"https://cdn.steamgriddb.com/h.apng",mime:"image/apng"});
test("Animated cover retains WebP and CDN allowlist rejects lookalikes",()=>{
 assert.ok(core.safeUrl(motionCover.url));assert.ok(!core.safeUrl("https://cdn2.steamgriddb.com.evil.test/c.webp"));
 assert.deepEqual(core.artworkMedia(motionCover,"cover","metadata"),{url:motionCover.url,format:"webp",animated:true,preview:motionCover.url,route:"image"});
});
test("Animated background prefers WebM for native gallery but never returns video or unsupported WebP from metadata",()=>{
 assert.equal(core.artworkMedia(motionHero,"hero").url,motionHero.thumb);
 assert.equal(core.artworkMedia(motionHero,"hero").route,"native-video");
 assert.equal(core.artworkMedia(motionHero,"hero").preview,motionHero.fake_png);
 assert.equal(core.artworkMedia(motionHero,"hero","metadata"),null);
 assert.equal(core.artworkMedia(gifHero,"hero","metadata").format,"gif");
 assert.equal(core.artworkMedia(apngHero,"hero","metadata").format,"apng");
 assert.equal(core.artworkMedia(motionHero,"logo"),null);
});
test("Animation filters and preferred motion preserve static fallback",()=>{
 let x=image(100,600,900),list=[x,motionCover];
 assert.equal(core.automatic(list,"cover",core.profile("type=Prefer Animated")).id,10);
 assert.equal(core.automatic([x],"cover",core.profile("type=Prefer Animated")).id,100);
 assert.equal(core.automatic(list,"cover",core.profile("type=Static")).id,100);
 assert.equal(core.automatic([x],"cover",core.profile("type=Animated")),undefined);
 assert.equal(core.isAnimated({...gifHero,is_animated:false}),false);
});
test("GryOnline motion and resolution settings choose compatible media",()=>{
 assert.equal(gry.pickArtwork([image(99,600,900),motionCover],"Prefer Animated: 600x900",false,true).media.url,motionCover.url);
 assert.equal(gry.pickArtwork([motionHero,gifHero],"Animated: Any",false,false).media.url,gifHero.url);
 assert.equal(gry.pickArtwork([motionHero],"Animated: Any",false,false),undefined);
});
test("Automatic source requests animated results and returns only usable background image",async()=>{
 const settings={apiKey:"test",cover:"Off",coverSquare:"Off",coverWide:"Off",logo:"Off",hero:"type=Animated"};
 let h=ctx([response({data:{name:"Portal"}}),response({data:[motionHero,gifHero]})],settings),calls=[];
 let get=h.http.get;h.http.get=async(...args)=>{calls.push(args[0]);return get(...args);};
 assert.deepEqual((await auto.fetch("123",h)).images,[{kind:"background",url:gifHero.url}]);assert.match(calls[1],/types=static,animated/);
});
test("Native video handoff saves WebM and opens Covers instead of calling games.setArt",async()=>{
 let calls=[],host={call:async(op,args)=>{calls.push([op,args]);if(op==="settings.getSecret")return "test";if(op==="http.get")return {status:200,encoding:"base64",body:"AAA="};if(op==="files.saveAs")return {name:"movie.webm"};if(op==="app.openCovers")return {};throw Error(op);}};
 let state={key:"g",title:"Portal",query:"Portal",slot:"hero",page:0,id:"1",filters:{hero:{...core.defaults}},assets:[motionHero],hits:[]};
 let r=await gallery.onSurface({state,msg:{action:"asset-0"}},host);
 assert.equal(r.state.selected.media.url,motionHero.thumb);
 assert.ok(!JSON.stringify(r.surface).includes(motionHero.thumb));
 assert.match(JSON.stringify(r.surface),/Zapisz wideo i otwórz okładki/);
 r=await gallery.onSurface({state:r.state,msg:{action:"apply"}},host);
 assert.equal(calls.find(x=>x[0]==="files.saveAs")[1].suggestedName,"steamgriddb-11.webm");
 assert.deepEqual(calls.find(x=>x[0]==="app.openCovers")[1],{key:"g"});
 assert.ok(!calls.some(x=>x[0]==="games.setArt"));
 assert.match(r.state.error,/Wybierz plik/);
});
test("Oversized animated downloads can be copied and handed to native Covers",async()=>{
 let calls=[],host={call:async(op,args)=>{calls.push([op,args]);if(op==="settings.getSecret")return "test";if(op==="http.get")throw Error("Too large");if(op==="ui.copy"||op==="app.openCovers")return {};throw Error(op);}};
 let state={key:"g",title:"Portal",query:"Portal",slot:"hero",page:0,id:"1",filters:{hero:{...core.defaults}},assets:[motionHero],hits:[],selected:motionHero};
 let r=await gallery.onSurface({state,msg:{action:"apply"}},host);assert.match(r.state.error,/przekracza limit API/);
 await gallery.onSurface({state:r.state,msg:{action:"copy"}},host);assert.deepEqual(calls.find(x=>x[0]==="ui.copy")[1],{text:motionHero.thumb});
 await gallery.onSurface({state:r.state,msg:{action:"open-covers"}},host);assert.ok(calls.some(x=>x[0]==="app.openCovers"));
});
test("Polish advanced profiles and original English values remain compatible",()=>{
 const a=core.profile("rozdzielczość=600 × 900;styl=Oficjalne;język=Polski;format=PNG;sortowanie=Najwięcej polubień;animacja=Preferuj animowane;tagi=Bez tagów");
 const b=core.profile("dimensions=600x900;style=Official;language=pl;format=PNG;sort=Most Likes;type=Prefer Animated;tags=Untagged");
 assert.deepEqual(a,b);
 assert.deepEqual(core.profile("constructor=whatever;style="),core.defaults);
});
test("Per-slot dropdowns override only selected fields and preserve old profiles",()=>{
 const c=settings=>({settings:{get:k=>settings[k]}});
 assert.deepEqual(core.slotProfile(c({cover:"dimensions=600x900;style=Official;type=Static",coverSize:"Profile",coverMotion:"Profile"}),"cover"),core.profile("dimensions=600x900;style=Official;type=Static"));
 const f=core.slotProfile(c({cover:"dimensions=600x900;style=Official;type=Static",coverSize:"660x930",coverMotion:"Prefer Animated"}),"cover");
 assert.equal(f.dimensions,"660x930");assert.equal(f.type,"Prefer Animated");assert.equal(f.style,"Official");
 assert.equal(core.slotProfile(c({heroMotion:"Off"}),"hero"),null);
 assert.equal(core.slotProfile(c({cover:"Wyłącz"}),"cover"),null);
 assert.equal(core.slotProfile(c({logoMotion:"Animated"}),"logo"),null);
 assert.deepEqual(core.slotProfile(c({}),"cover"),core.defaults);
});
test("Automatic source uses per-slot dropdowns and respects disabled slots",async()=>{
 const r=await auto.fetch("123",ctx([response({data:{name:"Gra"}}),response({data:[image(100,600,900),motionCover]})],{apiKey:"test",coverSize:"600x900",coverMotion:"Prefer Animated",coverSquareMotion:"Off",coverWideMotion:"Off",heroMotion:"Off",logoMotion:"Off"}));
 assert.deepEqual(r.images,[{kind:"cover",url:motionCover.url}]);
});
test("Manual gallery renders Polish filter labels while retaining stable option values",async()=>{
 const state={key:"g",title:"Gra",query:"Gra",slot:"hero",page:0,id:"1",filters:{hero:{...core.defaults}},assets:[],hits:[]};
 const host={call:async(op)=>{assert.equal(op,"settings.getSecret");return "test";}};
 const {surface}=await gallery.onSurface({state,msg:{action:"noop"}},host);
 const size=surface.body.find(x=>x.name==="dimensions"),motion=surface.body.find(x=>x.name==="type");
 assert.equal(size.label,"Rozdzielczość");assert.ok(size.options.some(x=>x.value==="3840x2160"));assert.ok(!size.options.some(x=>x.value==="600x900"));
 assert.equal(motion.label,"Animacja");assert.ok(motion.options.some(x=>x.value==="Prefer Animated"&&x.label==="Preferuj animowane"));
});
