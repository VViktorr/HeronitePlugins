import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as gry from "../metadata/gryonlinepl/source.js";
import * as full from "../extensions/gryonlinepl-description/main.js";

const card="https://www.gry-online.pl/gry/przykladowa-gra/z1234";
const paragraph="To jest przykładowy akapit testowy o odkrywaniu nieznanego świata. ";
const article='<h1>Przykładowa gra</h1><script type="application/ld+json">'+JSON.stringify({"@type":"VideoGame",description:"Krótki opis testowy."})+'</script><div id="description"><p><em>Przykładowa gra&#x20;</em>to testowa gra.</p><h2>O czym opowiada gra?</h2><p><strong>Ważna historia</strong>, <a href="https://www.gry-online.pl/slownik-gracza-pojecie.asp?ID=60">nieliniowa</a>, z <em>bohaterem</em>.</p><p>'+paragraph.repeat(30)+'</p><h2>Jak się gra?</h2><p>Perspektywa (<a href="/slownik">TPP</a>). Witaj <b>świecie</b>!</p>'+Array.from({length:15},(_,i)=>'<p>'+paragraph+' Numer '+i+'.</p>').join("")+'<h2>Niestandardowy rozdział</h2><p>Krótki finał.</p><p>Autor opisu gry: Test</p></div><p>Reklama poza opisem.</p><div id="konto-inline">';
const settings={settings:{get:k=>({introduction:true,gameplay:true})[k]},date:{parse:()=>null}};
test("Inline conversion preserves spaces, punctuation and safe styles",()=>{
 const input='<em>Gra&#x20;</em>jest <strong>świetna</strong>, (<a href="javascript:alert(1)">TPP</a>) <script>alert(1)</script><img src="https://evil.test/image"><b onclick="bad()">tekst</b>!';
 assert.equal(gry.plain(input),"Gra jest świetna, (TPP) tekst!");
 const out=gry.safeInline(input);
 assert.match(out,/<em>Gra <\/em>jest <strong>świetna<\/strong>, \(TPP\)/);
 assert.match(out,/<strong>tekst<\/strong>!/);
 assert.doesNotMatch(out,/javascript|script|onclick|<img|alert/);
});
test("Full description contains all paragraphs, headings and author, including unknown sections",()=>{
 let out=gry.fullDescription(article);
 assert.ok(out.length>3000);
 assert.match(out,/<h2>O czym opowiada gra\?<\/h2>/);
 assert.match(out,/<h2>Jak się gra\?<\/h2>/);
 assert.match(out,/<strong>Ważna historia<\/strong>, <a href="https:\/\/www\.gry-online\.pl\/slownik-gracza-pojecie\.asp\?ID=60">nieliniowa<\/a>,/);
 assert.match(out,/Numer 14/);
 assert.match(out,/<h2>Niestandardowy rozdział<\/h2><p>Krótki finał\.<\/p>/);
 assert.match(out,/<p>Autor opisu gry: Test<\/p>$/);
 assert.doesNotMatch(out,/Reklama poza opisem|onclick|javascript/);
});
test("Automatic source respects 2000 Unicode characters and avoids a mid-word cut",()=>{
 let r=gry.parsePage(article,settings);
 assert.ok([...r.description].length<=2000);
 assert.match(r.description,/Autor opisu gry: Test$/);
 assert.doesNotMatch(r.description,/historia ,|\( TPP \)|świecie !/);
 assert.match(r.description,/[…\.]\n\nAutor opisu gry: Test$/);
 assert.match(r.description,/Ważna historia, nieliniowa,/);
});
test("Automatic settings still select individual sections",()=>{
 let parts=gry.descriptionParts(article);
 let out=gry.formatDescription(parts,k=>k==="gameplay");
 assert.match(out,/Jak się gra\?/);
 assert.doesNotMatch(out,/O czym opowiada|Autor opisu gry|Krótki opis/);
});
test("Old headingless descriptions and short paragraphs survive",()=>{
 const page='<div id="description"><p>Mała gra.</p><p><i>Krótko.</i></p></div><p>Obca treść.</p>';
 assert.equal(gry.fullDescription(page),'<p>Mała gra.</p><p><em>Krótko.</em></p>');
});
test("Manual extension opens current game and prefers its existing GRYOnline link",async()=>{
 let calls=[];let host={call:async(op,args)=>{calls.push([op,args]);if(op==="games.selected")return {keys:["g"]};if(op==="games.get")return {key:"g",title:"Przykładowa gra",metadata:{websites:[card]}};if(op==="ui.openSurface")return true;throw Error(op);}};
 await full.onCommand({},host);
 assert.equal(calls.find(x=>x[0]==="ui.openSurface")[1].props.query,card);
});
test("Manual extension confirms and writes only the full formatted description",async()=>{
 let calls=[],host={call:async(op,args)=>{calls.push([op,args]);if(op==="http.get")return {status:200,body:article};if(op==="ui.confirm")return true;if(op==="games.applyBatch")return {};throw Error(op);}};
 let r=await full.onSurface({props:{key:"g",title:"Przykładowa gra",query:card},msg:{action:"search"}},host);
 assert.equal(r.state.result.description,gry.fullDescription(article));
 assert.ok(!calls.some(x=>x[0]==="games.applyBatch"));
 await full.onSurface({state:r.state,msg:{action:"apply"}},host);
 assert.deepEqual(calls.find(x=>x[0]==="games.applyBatch")[1].changes,[{gameKey:"g",metadata:{description:gry.fullDescription(article)}}]);
 assert.ok(calls.findIndex(x=>x[0]==="ui.confirm")<calls.findIndex(x=>x[0]==="games.applyBatch"));
});
test("Cancel and foreign URL never write metadata",async()=>{
 let calls=[],host={call:async(op)=>{calls.push(op);if(op==="ui.confirm")return false;throw Error(op);}};
 let props={key:"g",title:"Gra",query:"https://evil.test/gry/gra/z1"};
 let r=await full.onSurface({props,msg:{action:"search"}},host);
 assert.match(r.state.message,/GRYOnline/);assert.deepEqual(calls,[]);
 let s={...r.state,result:{title:"Gra",description:"<p>Test.</p>",preview:"Test.",url:card}};
 await full.onSurface({state:s,msg:{action:"apply"}},host);assert.deepEqual(calls,["ui.confirm"]);
});
test("Metadata source and full-format extension share exactly the same parser",()=>{
 assert.equal(readFileSync(new URL("../metadata/gryonlinepl/source.js",import.meta.url),"utf8"),readFileSync(new URL("../extensions/gryonlinepl-description/source.js",import.meta.url),"utf8"));
});
test("Unrecognized page cannot replace description with a summary or advertisement",async()=>{
 const host={call:async(op)=>{assert.equal(op,"http.get");return {status:200,body:'<h1>Gra</h1><p>Advertising outside article.</p>'};}};
 const r=await full.onSurface({props:{key:"g",title:"Gra",query:card},msg:{action:"search"}},host);
 assert.equal(r.state.result,null);assert.match(r.state.message,/Nie znaleziono pełnego artykułu/);
});
test("Ambiguous game matches require explicit selection before any import",async()=>{
 let calls=[];const xml='<root><row name="Gra I" url="/gry/gra-i/z111"/><row name="Gra II" url="/gry/gra-ii/z222"/></root>';
 const host={call:async(op,args)=>{calls.push([op,args]);assert.equal(op,"http.get");return {status:200,body:args.url.includes("xml/gry.asp")?xml:article};}};
 let r=await full.onSurface({props:{key:"g",title:"Gra",query:"Gra"},msg:{action:"search"}},host);
 assert.equal(r.state.result,null);assert.equal(r.state.hits.length,2);
 r=await full.onSurface({state:r.state,msg:{action:"game-1"}},host);
 assert.equal(r.state.result.url,"https://www.gry-online.pl/gry/gra-ii/z222");
 assert.ok(!calls.some(x=>x[0]==="games.applyBatch"));
});
