const state = {
  concepts: [], index: 0, model: null, corrections: [],
  testQueue: [], testIndex: 0, correct: 0, attempts: 0,
  accountabilityPoints: 10, mistakes: 0, streak: 0, pendingRecoveries: 0, recoveries: 0,
  memory: [], mistakeLog: []
};
const $ = id => document.getElementById(id);
const KEY = "pixel-dust-wordlab-learning-v1";
const STOP = new Set(["a","an","the","and","or","is","are","was","were","to","of","on","in","at","for","with","this","that","it","you","your","can","be","has","have","had","he","she","they","we","i","these","those","his","her","their","its","from","as","by"]);

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "{}");
    state.corrections = Array.isArray(saved.corrections) ? saved.corrections : [];
    state.correct = Number(saved.correct) || 0;
    state.attempts = Number(saved.attempts) || 0;
    state.accountabilityPoints = Number.isFinite(saved.accountabilityPoints) ? saved.accountabilityPoints : 10;
    state.mistakes = Number(saved.mistakes) || 0;
    state.streak = Number(saved.streak) || 0;
    state.pendingRecoveries = Number(saved.pendingRecoveries) || 0;
    state.recoveries = Number(saved.recoveries) || 0;
    state.memory = Array.isArray(saved.memory) ? saved.memory : [];
    state.mistakeLog = Array.isArray(saved.mistakeLog) ? saved.mistakeLog : [];
  } catch {
    state.corrections = []; state.correct = 0; state.attempts = 0;
    state.accountabilityPoints = 10; state.mistakes = 0; state.streak = 0;
    state.pendingRecoveries = 0; state.recoveries = 0;
    state.memory = []; state.mistakeLog = [];
  }
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({
      corrections: state.corrections, correct: state.correct, attempts: state.attempts,
      accountabilityPoints: state.accountabilityPoints, mistakes: state.mistakes,
      streak: state.streak, pendingRecoveries: state.pendingRecoveries, recoveries: state.recoveries,
      memory: state.memory, mistakeLog: state.mistakeLog
    }));
  } catch {}
}
function renderMemory() {
  $("memory-learned-count").textContent = state.memory.length;
  $("memory-mistake-count").textContent = state.mistakeLog.length;
  const list = $("memory-list");
  list.replaceChildren();
  const entries = [
    ...state.memory.map(item => ({ ...item, kind: "Learned" })),
    ...state.mistakeLog.map(item => ({ ...item, kind: "Mistake" }))
  ].sort((a,b) => (b.savedAt || 0) - (a.savedAt || 0)).slice(0, 8);
  if (!entries.length) {
    const empty = document.createElement("p");
    empty.className = "fine-print";
    empty.textContent = "Pixel's memory is empty so far. Teach it an example or run a test to start building memories.";
    list.append(empty);
    return;
  }
  for (const item of entries) {
    const card = document.createElement("div");
    card.className = "memory-entry";
    const heading = document.createElement("strong");
    heading.textContent = item.kind + (item.label ? " · " + item.label : "");
    const detail = document.createElement("p");
    detail.textContent = item.text || "";
    const note = document.createElement("span");
    note.textContent = item.kind === "Mistake"
      ? "Pixel guessed " + (item.guess || "unknown") + " · correct label: " + (item.answer || "unknown")
      : "Added to Pixel's training examples";
    card.append(heading, detail, note);
    list.append(card);
  }
}
function tokens(text) {
  return (String(text).toLowerCase().match(/[a-z']+/g) || [])
    .filter(word => word.length > 1 && !STOP.has(word));
}
function trainingDocuments() {
  const docs = [];
  for (const concept of state.concepts) {
    for (const example of (concept.training_examples || [])) {
      docs.push({ label: concept.id, text: example });
    }
  }
  return docs.concat(state.corrections);
}
function trainModel() {
  const docs = trainingDocuments();
  const model = { labels: {}, vocabulary: new Set(), totalDocs: docs.length };
  for (const concept of state.concepts) {
    model.labels[concept.id] = { docs: 0, total: 0, counts: {} };
  }
  for (const doc of docs) {
    const bucket = model.labels[doc.label];
    if (!bucket) continue;
    bucket.docs++;
    for (const token of tokens(doc.text)) {
      model.vocabulary.add(token);
      bucket.counts[token] = (bucket.counts[token] || 0) + 1;
      bucket.total++;
    }
  }
  model.vocabSize = Math.max(1, model.vocabulary.size);
  state.model = model;
  $("model-status").textContent = "Trained on " + docs.length + " labeled examples · " + model.vocabSize + " distinct words";
  $("model-status").className = "feedback good";
  $("stat-practiced").textContent = state.concepts.length;
}
function predict(text) {
  if (!state.model) return null;
  const words = tokens(text);
  const labels = Object.entries(state.model.labels);
  const scores = labels.map(([id, bucket]) => {
    const prior = Math.log((bucket.docs + 1) / (state.model.totalDocs + labels.length));
    let score = prior;
    for (const word of words) {
      score += Math.log(((bucket.counts[word] || 0) + 1) / (bucket.total + state.model.vocabSize));
    }
    return { id, score };
  });
  const max = Math.max(...scores.map(x => x.score));
  const exp = scores.map(x => ({ ...x, probability: Math.exp(x.score - max) }));
  const sum = exp.reduce((n, x) => n + x.probability, 0) || 1;
  exp.forEach(x => x.probability /= sum);
  exp.sort((a,b) => b.probability - a.probability);
  return exp;
}
function updateStats() {
  $("stat-correct").textContent = state.correct;
  $("stat-accuracy").textContent = state.attempts
    ? Math.round(state.correct / state.attempts * 100) + "%" : "—";
  $("progress-count").textContent = state.attempts + " test examples checked";
  $("accountability-points").textContent = state.accountabilityPoints;
  $("mistake-count").textContent = state.mistakes;
  $("streak-count").textContent = state.streak;
  $("recovery-count").textContent = state.recoveries;
  $("recovery-status").textContent = state.pendingRecoveries
    ? state.pendingRecoveries + " point(s) waiting to be recovered. Get the next test right to earn one back."
    : "No points waiting to be recovered. Keep your streak going!";
  renderMemory();
  $("progress-fill").style.width = (state.attempts ? state.correct / state.attempts * 100 : 0) + "%";
}
function renderConnections(concept) {
  const host = $("word-connections");
  host.replaceChildren();
  const heading = document.createElement("strong");
  heading.textContent = "Connected ideas";
  host.append(heading);
  const links = concept.connections || [];
  if (!links.length) {
    const empty = document.createElement("p");
    empty.textContent = "No connections added yet.";
    host.append(empty);
    return;
  }
  for (const link of links) {
    const chip = document.createElement("span");
    chip.className = "connection-chip";
    chip.textContent = link.type + " → " + link.target;
    host.append(chip);
  }
}
function showWord() {
  const c = state.concepts[state.index];
  $("word-position").textContent = "Word " + (state.index + 1) + " of " + state.concepts.length;
  $("word").textContent = c.word;
  $("part-of-speech").textContent = (c.part_of_speech || "word").toUpperCase();
  $("definition").textContent = c.definitions?.[0] || "Definition coming soon.";
  $("example").textContent = c.examples?.[0] || "";
  const icons = { apple:"🍎", dog:"🐕", bicycle:"🚲", chair:"🪑", red:"🟥", blue:"🟦", run:"🏃", happiness:"😊", cat:"🐈", bird:"🐦", fish:"🐟", horse:"🐎", rabbit:"🐇", tree:"🌳", flower:"🌼", sun:"☀️", moon:"🌙", rain:"🌧️", cloud:"☁️", water:"💧", bread:"🍞", milk:"🥛", banana:"🍌", pizza:"🍕", table:"🪑", bed:"🛏️", door:"🚪", window:"🪟", book:"📘", phone:"📱", computer:"💻", ball:"⚽", car:"🚗", bus:"🚌", swim:"🏊", jump:"🦘", eat:"🍽️", drink:"🥤", sleep:"😴", laugh:"😂", cry:"😢", cold:"🧊", hot:"🔥", green:"🟩", yellow:"🟨", big:"🔠", small:"🔡", friendship:"🤝" };
  $("visual").textContent = icons[c.id] || "🧩";
  $("visual-note").textContent = "Training examples: " + (c.training_examples || []).length + " · Test examples: " + (c.test_examples || []).length;
  renderConnections(c);
  $("previous").disabled = state.index === 0;
  $("next").disabled = state.index === state.concepts.length - 1;
}
function shuffle(items) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i],a[j]] = [a[j],a[i]];
  }
  return a;
}
function nextTest() {
  if (!state.model) {
    $("test-prompt").textContent = "Train Pixel first, then test its predictions.";
    return;
  }
  if (!state.testQueue.length || state.testIndex >= state.testQueue.length) {
    state.testQueue = shuffle(state.concepts.flatMap(c =>
      (c.test_examples || []).map(text => ({ text, answer: c.id }))
    ));
    state.testIndex = 0;
  }
  const sample = state.testQueue[state.testIndex++];
  const result = predict(sample.text);
  const guess = result[0];
  const concept = state.concepts.find(c => c.id === guess.id);
  const answer = state.concepts.find(c => c.id === sample.answer);
  const isCorrect = guess.id === sample.answer;
  state.attempts++;
  let recoveredPoint = false;
  if (isCorrect) {
    state.correct++;
    state.streak++;
    if (state.pendingRecoveries > 0) {
      state.pendingRecoveries--;
      state.accountabilityPoints++;
      state.recoveries++;
      recoveredPoint = true;
    }
  } else {
    state.mistakes++;
    state.streak = 0;
    state.accountabilityPoints--;
    state.pendingRecoveries++;
    state.mistakeLog.push({
      text: sample.text, guess: concept.word, answer: answer.word,
      label: sample.answer, savedAt: Date.now()
    });
  }
  save();
  updateStats();
  $("test-prompt").textContent = "Test sentence: “" + sample.text + "”";
  const accountabilityMessage = isCorrect
    ? (recoveredPoint ? " Point recovered! Nice correction."
      : " Correct prediction — keep the streak alive!")
    : " -1 accountability point. Pixel should review the correct label: " + answer.word + ". A correct answer on a later test can recover one point.";
  $("test-result").textContent = "Pixel predicts: " + concept.word + " (" + Math.round(guess.probability * 100) + "% model confidence). Correct label: " + answer.word + ". " + (isCorrect ? "Pixel got this one right." : "This one needs improvement.") + accountabilityMessage;
  $("test-result").className = "feedback " + (isCorrect ? "good" : "bad");
}
function askPixel() {
  if (!state.model) { $("ask-result").textContent = "Train Pixel first."; return; }
  const text = $("ask-text").value.trim();
  if (!text) { $("ask-result").textContent = "Type a sentence for Pixel to classify."; return; }
  const result = predict(text);
  const top = result[0];
  const word = state.concepts.find(c => c.id === top.id)?.word || top.id;
  $("ask-result").textContent = "Pixel's best guess: " + word + " (" + Math.round(top.probability * 100) + "% model confidence).";
  $("ask-result").className = "feedback good";
}
function teachPixel() {
  const text = $("ask-text").value.trim();
  const label = $("teach-label").value;
  if (!text) { $("ask-result").textContent = "Type an example first, then choose what it means."; return; }
  state.corrections.push({ text, label });
  state.memory.push({
    text, label: state.concepts.find(c => c.id === label)?.word || label,
    savedAt: Date.now()
  });
  save();
  trainModel();
  renderMemory();
  $("ask-result").textContent = "Pixel learned one new labeled example for “" + (state.concepts.find(c => c.id === label)?.word || label) + "”. Try asking it again!";
  $("ask-result").className = "feedback good";
}
function move(n) {
  state.index = Math.max(0, Math.min(state.concepts.length - 1, state.index + n));
  showWord();
}
function wireButtons() {
  // Attach handlers immediately so a slow or failed vocabulary request never leaves dead buttons.
  $("train-button").addEventListener("click", () => {
    if (!state.concepts.length) {
      $("model-status").textContent = "Pixel is still loading its vocabulary. Try again in a moment.";
      return;
    }
    trainModel();
  });
  $("test-button").addEventListener("click", nextTest);
  $("ask-button").addEventListener("click", askPixel);
  $("teach-button").addEventListener("click", teachPixel);
  $("previous").addEventListener("click", () => {
    if (state.concepts.length) move(-1);
  });
  $("next").addEventListener("click", () => {
    if (state.concepts.length) move(1);
  });
}
async function init() {
  load();
  wireButtons();
  try {
    const vocabularyUrl = new URL("data/vocabulary.json", document.baseURI);
    const response = await fetch(vocabularyUrl.toString(), { cache: "no-store" });
    if (!response.ok) throw new Error("Vocabulary request failed (HTTP " + response.status + ").");
    const data = await response.json();
    state.concepts = Array.isArray(data.concepts) ? data.concepts : [];
    if (!state.concepts.length) throw new Error("The vocabulary file loaded, but it contains no word categories.");
    $("teach-label").replaceChildren(...state.concepts.map(c => {
      const option = document.createElement("option");
      option.value = c.id; option.textContent = c.word; return option;
    }));
    showWord();
    updateStats();
    trainModel();
  } catch (error) {
    $("word").textContent = "Could not load vocabulary";
    $("definition").textContent = error.message;
    $("model-status").textContent = "Pixel could not start. Refresh the page; if this continues, check that data/vocabulary.json is published with the site.";
    $("model-status").className = "feedback bad";
    $("test-prompt").textContent = "Pixel cannot run tests until its vocabulary loads.";
    $("ask-result").textContent = "Pixel cannot classify examples until its vocabulary loads.";
  }
}

let neuralNetwork = null;
function sigmoid(x) { return 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, x)))); }
function softmax(values) {
  const max = Math.max(...values);
  const exps = values.map(v => Math.exp(v - max));
  const sum = exps.reduce((a,b) => a + b, 0) || 1;
  return exps.map(v => v / sum);
}
function trainNeuralNetwork() {
  const docs = trainingDocuments().filter(d => state.concepts.some(c => c.id === d.label));
  if (!docs.length) {
    $("neural-status").textContent = "No labeled examples are available yet.";
    return;
  }
  const vocab = [...new Set(docs.flatMap(d => tokens(d.text)))].sort();
  const wordIndex = Object.fromEntries(vocab.map((w,i) => [w,i]));
  const labels = state.concepts.map(c => c.id);
  const hiddenCount = 12;
  const rand = scale => (Math.random() - 0.5) * scale;
  const w1 = Array.from({length:hiddenCount}, () => vocab.map(() => rand(0.18)));
  const b1 = Array(hiddenCount).fill(0);
  const w2 = Array.from({length:labels.length}, () => Array(hiddenCount).fill(0).map(() => rand(0.18)));
  const b2 = Array(labels.length).fill(0);
  const samples = docs.map(d => ({
    x: vocab.map(word => tokens(d.text).includes(word) ? 1 : 0),
    y: labels.indexOf(d.label)
  }));
  const rate = 0.08;
  for (let epoch=0; epoch<90; epoch++) {
    for (const sample of samples) {
      const hidden = w1.map((weights,j) => sigmoid(weights.reduce((sum,w,i) => sum + w * sample.x[i], b1[j])));
      const output = softmax(w2.map((weights,j) => weights.reduce((sum,w,i) => sum + w * hidden[i], b2[j])));
      const outDelta = output.map((p,j) => p - (j === sample.y ? 1 : 0));
      const hiddenDelta = hidden.map((h,i) => h * (1-h) * w2.reduce((sum,row,j) => sum + row[i] * outDelta[j], 0));
      for (let j=0;j<labels.length;j++) {
        for (let i=0;i<hiddenCount;i++) w2[j][i] -= rate * outDelta[j] * hidden[i];
        b2[j] -= rate * outDelta[j];
      }
      for (let j=0;j<hiddenCount;j++) {
        for (let i=0;i<vocab.length;i++) w1[j][i] -= rate * hiddenDelta[j] * sample.x[i];
        b1[j] -= rate * hiddenDelta[j];
      }
    }
  }
  neuralNetwork = { vocab, wordIndex, labels, w1, b1, w2, b2, hiddenCount, sampleCount: samples.length };
  $("neural-status").textContent = "Neural network trained on " + samples.length + " labeled examples, using " + vocab.length + " input features, " + hiddenCount + " hidden neurons, and " + labels.length + " output neurons.";
  $("neural-status").className = "feedback good";
  $("neuron-map").textContent = "Input layer: " + vocab.length + " word features  →  Hidden layer: " + hiddenCount + " artificial neurons  →  Output layer: " + labels.length + " concept neurons";
}
function runNeuralSignal() {
  if (!neuralNetwork) {
    $("neural-result").textContent = "Train the neural network first.";
    return;
  }
  const text = $("neural-input").value.trim();
  if (!text) {
    $("neural-result").textContent = "Enter a sentence for Pixel's neural network.";
    return;
  }
  const x = neuralNetwork.vocab.map(word => tokens(text).includes(word) ? 1 : 0);
  const hidden = neuralNetwork.w1.map((weights,j) => sigmoid(weights.reduce((sum,w,i) => sum + w*x[i], neuralNetwork.b1[j])));
  const output = softmax(neuralNetwork.w2.map((weights,j) => weights.reduce((sum,w,i) => sum + w*hidden[i], neuralNetwork.b2[j])));
  const ranked = output.map((p,i) => ({id:neuralNetwork.labels[i],p})).sort((a,b) => b.p-a.p);
  const winner = state.concepts.find(c => c.id === ranked[0].id);
  $("neural-result").textContent = "Pixel's neural network predicts: " + (winner?.word || ranked[0].id) + " (" + Math.round(ranked[0].p*100) + "% model score).";
  const host = $("neural-activity");
  host.replaceChildren();
  const title = document.createElement("strong");
  title.textContent = "Hidden neuron activity";
  host.append(title);
  hidden.forEach((value,i) => {
    const row = document.createElement("div");
    row.className = "neuron-row";
    const label = document.createElement("span");
    label.textContent = "Neuron " + (i+1);
    const track = document.createElement("div");
    track.className = "neuron-track";
    const fill = document.createElement("div");
    fill.className = "neuron-fill";
    fill.style.width = Math.round(value*100) + "%";
    track.append(fill);
    const percent = document.createElement("span");
    percent.textContent = Math.round(value*100) + "%";
    row.append(label,track,percent);
    host.append(row);
  });
  const outputTitle = document.createElement("strong");
  outputTitle.textContent = "Concept output signals";
  host.append(outputTitle);
  ranked.slice(0,3).forEach(item => {
    const concept = state.concepts.find(c => c.id === item.id);
    const row = document.createElement("div");
    row.className = "neuron-row";
    const label = document.createElement("span");
    label.textContent = concept?.word || item.id;
    const track = document.createElement("div");
    track.className = "neuron-track";
    const fill = document.createElement("div");
    fill.className = "neuron-fill";
    fill.style.width = Math.round(item.p*100) + "%";
    track.append(fill);
    const percent = document.createElement("span");
    percent.textContent = Math.round(item.p*100) + "%";
    row.append(label,track,percent);
    host.append(row);
  });
}

function wireNeuralButtons() {
  $("neural-train-button").addEventListener("click", trainNeuralNetwork);
  $("neural-run-button").addEventListener("click", runNeuralSignal);
}
wireNeuralButtons();

init();
