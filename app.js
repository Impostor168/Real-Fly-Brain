const state={concepts:[],index:0,answered:false,options:[],stats:{},correct:0,attempts:0};
const $=id=>document.getElementById(id);
const icons={apple:"🍎",dog:"🐕",bicycle:"🚲",chair:"🪑",red:"🟥",blue:"🟦",run:"🏃",happiness:"😊"};
const KEY="pixel-dust-wordlab-pixel-recall-v2";
function load(){try{const x=JSON.parse(localStorage.getItem(KEY)||"{}");state.stats=x.stats||{};state.correct=Number(x.correct)||0;state.attempts=Number(x.attempts)||0}catch{state.stats={};state.correct=0;state.attempts=0}}
function save(){try{localStorage.setItem(KEY,JSON.stringify({stats:state.stats,correct:state.correct,attempts:state.attempts}))}catch{}}
function progress(){const done=Object.values(state.stats).filter(x=>x.attempts>0).length,total=state.concepts.length;$("progress-count").textContent=done+" / "+total+" checked";$("progress-fill").style.width=(done/total*100)+"%";$("stat-practiced").textContent=done;$("stat-correct").textContent=state.correct;$("stat-accuracy").textContent=state.attempts?Math.round(state.correct/state.attempts*100)+"%":"—"}
function showWord(){const c=state.concepts[state.index];$("word-position").textContent="Word "+(state.index+1)+" of "+state.concepts.length;$("word").textContent=c.word;$("part-of-speech").textContent=(c.part_of_speech||"word").toUpperCase();$("definition").textContent=c.definitions?.[0]||"Definition coming soon.";$("example").textContent=c.examples?.[0]||"";$("visual").textContent=icons[c.id]||"🧩";$("visual-note").textContent=c.visual_search_terms?.length?"Image references planned: "+c.visual_search_terms.join(", "):"Abstract idea: use examples and context. Licensed image examples are not added yet.";$("previous").disabled=state.index===0;$("next").disabled=state.index===state.concepts.length-1}
function shuffle(a){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function quiz(){
 state.answered=false;
 const c=state.concepts[state.index];
 $("question").textContent="Pixel's turn: which saved meaning belongs to “"+c.word+"”?";
 const opts=shuffle([c,...shuffle(state.concepts.filter(x=>x.id!==c.id)).slice(0,3)]);\n state.options=opts;
 const choices=$("choices");choices.replaceChildren();
 opts.forEach(item=>{const card=document.createElement("div");card.className="choice";card.textContent=item.definitions?.[0]||item.word;card.dataset.conceptId=item.id;card.style.padding="12px 14px";card.style.borderRadius="12px";choices.appendChild(card)});
 $("feedback").className="feedback";
 $("feedback").textContent="Pixel is checking its saved word bank…";
 $("next-question").textContent=state.index===state.concepts.length-1?"Restart quiz":"Next question";
 // Pixel runs the recall check itself; the visitor does not select an answer.
 pixelRecall(c,opts);
}
function pixelRecall(concept,options){
 const savedConcept=state.concepts.find(item=>item.id===concept.id);
 const savedMeaning=savedConcept?.definitions?.[0];
 const chosen=options.find(item=>item.definitions?.[0]===savedMeaning);
 const ok=Boolean(chosen);
 state.answered=true;
 state.attempts++;
 state.stats[concept.id]??={attempts:0,correct:0};
 state.stats[concept.id].attempts++;
 if(ok){
   state.correct++;
   state.stats[concept.id].correct++;
   $("feedback").textContent="Pixel matched “"+concept.word+"” with its saved meaning: "+savedMeaning+" This is a saved-word lookup demo, not yet a trained learning model.";
   $("feedback").className="feedback good";
   const card=[...$("choices").children].find(el=>el.dataset.conceptId===chosen.id);
   if(card)card.classList.add("correct");
 }else{
   $("feedback").textContent="Pixel could not find a saved meaning for this word yet.";
   $("feedback").className="feedback bad";
 }
 save();progress();
}
function move(n){state.index=Math.max(0,Math.min(state.concepts.length-1,state.index+n));showWord();quiz()}
async function init(){
 load();
 try{
   const r=await fetch("data/vocabulary.json");
   if(!r.ok)throw Error("Vocabulary file could not be loaded.");
   state.concepts=(await r.json()).concepts||[];
   if(!state.concepts.length)throw Error("No vocabulary entries found.");
   // Make the page clear that Pixel, not the visitor, is answering.
   const correctLabel=$("stat-correct")?.parentElement?.querySelector("span");
   if(correctLabel)correctLabel.textContent="Pixel recalls";
   const accuracyLabel=$("stat-accuracy")?.parentElement?.querySelector("span");
   if(accuracyLabel)accuracyLabel.textContent="Recall checks";
   showWord();quiz();progress();
   $("previous").onclick=()=>move(-1);
   $("next").onclick=()=>move(1);
   $("next-question").onclick=()=>{
     if(state.index===state.concepts.length-1){state.index=0;showWord();quiz()}
     else move(1);
   };
 }catch(e){
   $("word").textContent="Could not load vocabulary";
   $("definition").textContent=e.message;
   $("feedback").textContent="Open this project through GitHub Pages or a web server, not as a local file.";
 }
}
init();