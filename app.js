const STORAGE_KEY = "simple_rag_notes";

const form = document.querySelector("#noteForm");
const noteId = document.querySelector("#noteId");
const titleInput = document.querySelector("#titleInput");
const contentInput = document.querySelector("#contentInput");
const tagsInput = document.querySelector("#tagsInput");
const formHeading = document.querySelector("#formHeading");
const cancelEditBtn = document.querySelector("#cancelEditBtn");
const saveBtn = document.querySelector("#saveBtn");
const seedBtn = document.querySelector("#seedBtn");
const searchInput = document.querySelector("#searchInput");
const searchBtn = document.querySelector("#searchBtn");
const clearAllBtn = document.querySelector("#clearAllBtn");
const notesList = document.querySelector("#notesList");
const noteCount = document.querySelector("#noteCount");
const resultsHeading = document.querySelector("#resultsHeading");
const summaryText = document.querySelector("#summaryText");

let notes = loadNotes();
let activeResults = notes;

const demoNotes = [
  {
    title: "AWS EC2 deployment",
    content: "Deploy the Node app on AWS EC2. Use security groups for port 80 and 443, connect Route 53 DNS, and add SSL with a load balancer.",
    tags: "aws, ec2, cloud, devops"
  },
  {
    title: "S3 backup idea",
    content: "Store daily database backups in Amazon S3. Add lifecycle rules so older backups move to cheaper storage.",
    tags: "aws, s3, backup"
  },
  {
    title: "React study plan",
    content: "Practice components, props, state, effects, and routing. Build small projects to understand frontend patterns.",
    tags: "react, javascript"
  },
  {
    title: "Healthy lunch",
    content: "Make a quick salad with cucumber, tomato, olive oil, lemon, and paneer. Good option for a light meal.",
    tags: "food, health"
  }
];

const synonymMap = {
  aws: ["amazon", "cloud", "ec2", "s3", "lambda", "route53", "server"],
  amazon: ["aws", "cloud", "ec2", "s3"],
  cloud: ["aws", "amazon", "server", "deployment", "hosting"],
  deploy: ["deployment", "hosting", "server", "release"],
  deployment: ["deploy", "hosting", "server", "cloud"],
  database: ["db", "sql", "backup", "storage"],
  summary: ["brief", "short", "overview"],
  notes: ["note", "content", "document"]
};

render();

form.addEventListener("submit", handleSave);
cancelEditBtn.addEventListener("click", resetForm);
seedBtn.addEventListener("click", addDemoNotes);
searchBtn.addEventListener("click", runSearch);
searchInput.addEventListener("input", runSearch);
clearAllBtn.addEventListener("click", clearAllNotes);

function handleSave(event) {
  event.preventDefault();

  const title = titleInput.value.trim();
  const content = contentInput.value.trim();
  const tags = tagsInput.value
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);

  if (!title || !content) return;

  const existingId = noteId.value;

  if (existingId) {
    notes = notes.map((note) =>
      note.id === existingId
        ? { ...note, title, content, tags, updatedAt: new Date().toISOString() }
        : note
    );
  } else {
    notes.unshift({
      id: crypto.randomUUID(),
      title,
      content,
      tags,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
  }

  saveNotes();
  resetForm();
  runSearch();
}

function runSearch() {
  const query = searchInput.value.trim();

  if (!query) {
    activeResults = notes;
    resultsHeading.textContent = "All notes";
    summaryText.textContent = "Search a topic to generate a short summary from your matching notes.";
    render();
    return;
  }

  const queryVector = buildVector(query);

  activeResults = notes
    .map((note) => ({
      ...note,
      score: cosineSimilarity(queryVector, buildVector(noteToText(note)))
    }))
    .filter((note) => note.score > 0)
    .sort((a, b) => b.score - a.score);

  resultsHeading.textContent = `Results for "${query}"`;
  summaryText.textContent = makeSummary(query, activeResults);
  render();
}

function render() {
  noteCount.textContent = `${notes.length} ${notes.length === 1 ? "note" : "notes"}`;

  if (activeResults.length === 0) {
    notesList.innerHTML = `<div class="empty-state">No matching notes found.</div>`;
    return;
  }

  notesList.innerHTML = activeResults.map(noteCard).join("");

  document.querySelectorAll("[data-edit]").forEach((button) => {
    button.addEventListener("click", () => startEdit(button.dataset.edit));
  });

  document.querySelectorAll("[data-delete]").forEach((button) => {
    button.addEventListener("click", () => deleteNote(button.dataset.delete));
  });
}

function noteCard(note) {
  const score = typeof note.score === "number"
    ? `<span class="score">${Math.round(note.score * 100)}% match</span>`
    : "";

  return `
    <article class="note-card">
      <div class="note-card-top">
        <h3>${escapeHtml(note.title)}</h3>
        ${score}
      </div>
      <p>${escapeHtml(note.content)}</p>
      <div class="tag-row">
        ${note.tags.map((tag) => `<span>#${escapeHtml(tag)}</span>`).join("")}
      </div>
      <div class="card-actions">
        <button class="link-btn" type="button" data-edit="${note.id}">Edit</button>
        <button class="danger-btn" type="button" data-delete="${note.id}">Delete</button>
      </div>
    </article>
  `;
}

function startEdit(id) {
  const note = notes.find((item) => item.id === id);
  if (!note) return;

  noteId.value = note.id;
  titleInput.value = note.title;
  contentInput.value = note.content;
  tagsInput.value = note.tags.join(", ");
  formHeading.textContent = "Edit note";
  saveBtn.textContent = "Update note";
  cancelEditBtn.classList.remove("hidden");
  titleInput.focus();
}

function deleteNote(id) {
  notes = notes.filter((note) => note.id !== id);
  saveNotes();
  runSearch();
}

function clearAllNotes() {
  if (!notes.length) return;
  const confirmed = confirm("Delete all notes?");
  if (!confirmed) return;

  notes = [];
  activeResults = [];
  saveNotes();
  resetForm();
  searchInput.value = "";
  render();
  summaryText.textContent = "Search a topic to generate a short summary from your matching notes.";
}

function addDemoNotes() {
  const newNotes = demoNotes.map((note) => ({
    id: crypto.randomUUID(),
    title: note.title,
    content: note.content,
    tags: note.tags.split(",").map((tag) => tag.trim()),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }));

  notes = [...newNotes, ...notes];
  saveNotes();
  runSearch();
}

function makeSummary(query, results) {
  if (!results.length) {
    return `No notes are related to "${query}" yet. Add a note about this topic and search again.`;
  }

  const topNotes = results.slice(0, 3);
  const titles = topNotes.map((note) => note.title).join(", ");
  const keyPoints = topNotes
    .map((note) => firstSentence(note.content))
    .filter(Boolean)
    .join(" ");

  return `Found ${results.length} related note(s): ${titles}. ${keyPoints}`;
}

function buildVector(text) {
  const vector = {};
  const words = tokenize(text);

  words.forEach((word) => {
    addWeight(vector, word, 1);

    const synonyms = synonymMap[word] || [];
    synonyms.forEach((synonym) => addWeight(vector, synonym, 0.45));
  });

  return vector;
}

function cosineSimilarity(vectorA, vectorB) {
  const words = new Set([...Object.keys(vectorA), ...Object.keys(vectorB)]);
  let dotProduct = 0;
  let lengthA = 0;
  let lengthB = 0;

  words.forEach((word) => {
    const a = vectorA[word] || 0;
    const b = vectorB[word] || 0;

    dotProduct += a * b;
    lengthA += a * a;
    lengthB += b * b;
  });

  if (lengthA === 0 || lengthB === 0) return 0;
  return dotProduct / (Math.sqrt(lengthA) * Math.sqrt(lengthB));
}

function tokenize(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 1 && !stopWords.has(word));
}

function addWeight(vector, word, weight) {
  vector[word] = (vector[word] || 0) + weight;
}

function noteToText(note) {
  return `${note.title} ${note.content} ${note.tags.join(" ")}`;
}

function firstSentence(text) {
  return text.split(/[.!?]/)[0].trim() + ".";
}

function resetForm() {
  form.reset();
  noteId.value = "";
  formHeading.textContent = "Create note";
  saveBtn.textContent = "Save note";
  cancelEditBtn.classList.add("hidden");
}

function loadNotes() {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved ? JSON.parse(saved) : [];
}

function saveNotes() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
}

function escapeHtml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

const stopWords = new Set([
  "the", "and", "for", "are", "you", "your", "show", "related", "to", "with",
  "from", "this", "that", "into", "about", "what", "how", "why", "can", "use",
  "using", "note", "notes", "please", "give", "me", "all", "my"
]);
