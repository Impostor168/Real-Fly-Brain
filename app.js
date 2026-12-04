const state = {
  concepts: [], index: 0, running: false, stats: {}, correct: 0, attempts: 0
};
const $ = id => document.getElementById(id);
const icons = { apple:"🍎", dog:"🐕", bicycle:"🚲", chair:"🪑", red:"🟥", blue:"🟦", run:"🏃", happiness:"😊" };
const KEY = "pixel-dust-wordlab-pixel-recall-v2";

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "{}");
    state.stats = saved.stats || {};
    state.correct = Number(saved.correct) || 0;
    state.attempts = Number(saved.attempts) || 0;
  } catch {
    state.stats = {};
    state.correct = 0;
    state.attempts = 0;
  }
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({
      stats: state.stats, correct: state.correct, attempts: state.attempts
    }));
  } catch {}
}
function progress() {
  const done = Object.values(state.stats).filter(x => x.attempts > 0).length;
  const total = state.concepts.length;
  $("progress-count").textContent = done + " / " + total + " checked";
  $("progress-fill").style.width = (total ? done / total * 100 : 0) + "%";
  $("stat-practiced").textContent = done;
  $("stat-correct").textContent = state.correct;
  $("stat-accuracy").textContent = state.attempts
    ? Math.round(state.correct / state.attempts * 100) + "%" : "—";
}
function showWord() {
  const c = state.concepts[state.index];
  $("word-position").textContent = "Word " + (state.index + 1) + " of " + state.concepts.length;
  $("word").textContent = c.word;
  $("part-of-speech").textContent = (c.part_of_speech || "word").toUpperCase();
  $("definition").textContent = c.definitions?.[0] || "Definition coming soon.";
  $("example").textContent = c.examples?.[0] || "";
  $("visual").textContent = icons[c.id] || "🧩";
  $("visual-note").textContent = c.visual_search_terms?.length
    ? "Image references planned: " + c.visual_search_terms.join(", ")
    : "Abstract idea: use examples and context. Licensed image examples are not added yet.";
  $("previous").disabled = state.index === 0 || state.running;
  $("next").disabled = state.index === state.concepts.length - 1 || state.running;
}
function shuffle(items) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
function prepareQuiz() {
  const c = state.concepts[state.index];
  const options = shuffle([c, ...shuffle(state.concepts.filter(x => x.id !== c.id)).slice(0, 3)]);
  const choices = $("choices");
  choices.replaceChildren();
  options.forEach(item => {
    const card = document.createElement("div");
    card.className = "choice";
    card.textContent = item.definitions?.[0] || item.word;
    card.dataset.conceptId = item.id;
    card.style.padding = "12px 14px";
    card.style.borderRadius = "12px";
    choices.appendChild(card);
  });
  $("question").textContent = "Pixel is getting ready to learn about “" + c.word + "”.";
  $("feedback").className = "feedback";
  $("feedback").textContent = "Tap Start Learning and Pixel will go through the words automatically.";
  return options;
}
function pixelRecall(concept, options) {
  const savedConcept = state.concepts.find(item => item.id === concept.id);
  const savedMeaning = savedConcept?.definitions?.[0];
  const chosen = options.find(item => item.definitions?.[0] === savedMeaning);
  const card = [...$("choices").children].find(el => el.dataset.conceptId === chosen?.id);
  state.attempts++;
  state.stats[concept.id] ??= { attempts: 0, correct: 0 };
  state.stats[concept.id].attempts++;
  if (chosen) {
    state.correct++;
    state.stats[concept.id].correct++;
    if (card) card.classList.add("correct");
    $("feedback").textContent = "Pixel matched “" + concept.word + "” with its saved meaning: " + savedMeaning;
    $("feedback").className = "feedback good";
  } else {
    $("feedback").textContent = "Pixel could not find a saved meaning for this word yet.";
    $("feedback").className = "feedback bad";
  }
  save();
  progress();
}
async function startLearning() {
  if (state.running) return;
  state.running = true;
  const button = $("let-pixel-answer");
  button.disabled = true;
  button.textContent = "Pixel is learning…";
  $("previous").disabled = true;
  $("next").disabled = true;
  $("next-question").disabled = true;
  for (let i = state.index; i < state.concepts.length; i++) {
    state.index = i;
    showWord();
    const options = prepareQuiz();
    const concept = state.concepts[i];
    $("question").textContent = "Pixel is studying the word “" + concept.word + "”…";
    await delay(900);
    $("question").textContent = "Pixel is trying to recall the meaning of “" + concept.word + "”.";
    pixelRecall(concept, options);
    await delay(1200);
  }
  state.running = false;
  button.disabled = false;
  button.textContent = "Start Learning Again";
  $("next-question").disabled = false;
  showWord();
  $("question").textContent = "Pixel finished this learning session!";
  $("feedback").textContent = "Pixel checked all the words in its saved vocabulary. This is a saved-word lookup demo, not yet a trained model that learns new meanings from experience.";
  $("feedback").className = "feedback good";
  $("next-question").textContent = "Start over";
}
function move(n) {
  if (state.running) return;
  state.index = Math.max(0, Math.min(state.concepts.length - 1, state.index + n));
  showWord();
  prepareQuiz();
  $("let-pixel-answer").textContent = "Start Learning";
  $("next-question").textContent = "Start Learning";
}
async function init() {
  load();
  try {
    const response = await fetch("data/vocabulary.json");
    if (!response.ok) throw new Error("Vocabulary file could not be loaded.");
    state.concepts = (await response.json()).concepts || [];
    if (!state.concepts.length) throw new Error("No vocabulary entries found.");
    $("stat-correct").parentElement.querySelector("span").textContent = "Pixel recalls";
    $("stat-accuracy").parentElement.querySelector("span").textContent = "Recall checks";
    showWord();
    prepareQuiz();
    progress();
    $("let-pixel-answer").onclick = startLearning;
    $("previous").onclick = () => move(-1);
    $("next").onclick = () => move(1);
    $("next-question").onclick = () => {
      if (state.running) return;
      state.index = 0;
      showWord();
      prepareQuiz();
      $("let-pixel-answer").textContent = "Start Learning";
      $("next-question").textContent = "Start Learning";
    };
  } catch (error) {
    $("word").textContent = "Could not load vocabulary";
    $("definition").textContent = error.message;
    $("feedback").textContent = "Open this project through GitHub Pages or a web server, not as a local file.";
  }
}
init();
