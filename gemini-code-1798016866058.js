const STORAGE_KEY = "nota_pwa_items_v1";

let notes = loadNotes();
let activeId = notes[0]?.id ?? null;
let activeCategory = "Semua";
let deferredPrompt = null;

const el = {
  noteList: document.getElementById("noteList"),
  searchInput: document.getElementById("searchInput"),
  categoryFilters: document.getElementById("categoryFilters"),
  newNoteBtn: document.getElementById("newNoteBtn"),
  titleInput: document.getElementById("titleInput"),
  categorySelect: document.getElementById("categorySelect"),
  tagsInput: document.getElementById("tagsInput"),
  bodyInput: document.getElementById("bodyInput"),
  saveBtn: document.getElementById("saveBtn"),
  deleteBtn: document.getElementById("deleteBtn"),
  pinBtn: document.getElementById("pinBtn"),
  metaInfo: document.getElementById("metaInfo"),
  exportBtn: document.getElementById("exportBtn"),
  importInput: document.getElementById("importInput"),
  installBtn: document.getElementById("installBtn"),
  statusBadge: document.getElementById("statusBadge")
};

function loadNotes() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveNotesToStorage() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
}

function createNote() {
  const now = new Date().toISOString();
  const note = {
    id: crypto.randomUUID(),
    title: "Nota Baharu",
    category: activeCategory === "Semua" ? "Peribadi" : activeCategory,
    tags: [],
    body: "",
    pinned: false,
    updatedAt: now
  };
  notes.unshift(note);
  activeId = note.id;
  saveNotesToStorage();
  renderList();
  loadEditor(note.id);
}

function loadEditor(id) {
  const note = notes.find((n) => n.id === id);
  if (!note) {
    el.titleInput.value = "";
    el.bodyInput.value = "";
    el.tagsInput.value = "";
    el.metaInfo.textContent = "Tiada nota dipilih";
    return;
  }
  activeId = note.id;
  el.titleInput.value = note.title;
  el.categorySelect.value = note.category;
  el.tagsInput.value = note.tags.join(", ");
  el.bodyInput.value = note.body;
  el.pinBtn.textContent = note.pinned ? "Nyahpin" : "Pin";
  el.metaInfo.textContent = `Dikemas kini: ${new Date(note.updatedAt).toLocaleString("ms-MY")}`;
  renderList();
}

function saveCurrentNote() {
  if (!activeId) createNote();
  const note = notes.find((n) => n.id === activeId);
  if (!note) return;

  note.title = el.titleInput.value.trim() || "Tanpa Tajuk";
  note.category = el.categorySelect.value;
  note.tags = el.tagsInput.value
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  note.body = el.bodyInput.value;
  note.updatedAt = new Date().toISOString();

  saveNotesToStorage();
  renderList();
  loadEditor(note.id);
}

function deleteCurrentNote() {
  if (!activeId) return;
  notes = notes.filter((n) => n.id !== activeId);
  activeId = notes[0]?.id ?? null;
  saveNotesToStorage();
  renderList();
  loadEditor(activeId);
}

function togglePin() {
  const note = notes.find((n) => n.id === activeId);
  if (!note) return;
  note.pinned = !note.pinned;
  note.updatedAt = new Date().toISOString();
  saveNotesToStorage();
  renderList();
  loadEditor(note.id);
}

function renderList() {
  const q = el.searchInput.value.trim().toLowerCase();
  const filtered = notes
    .filter((n) => activeCategory === "Semua" || n.category === activeCategory)
    .filter((n) => {
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.body.toLowerCase().includes(q) ||
        n.tags.some((t) => t.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));

  el.noteList.innerHTML = "";
  for (const n of filtered) {
    const li = document.createElement("li");
    li.className = `note-item ${n.id === activeId ? "active" : ""}`;
    li.innerHTML = `
      <div class="note-item-title">${n.pinned ? "📌 " : ""}${escapeHtml(n.title)}</div>
      <div class="note-item-preview">${escapeHtml(n.body || "Tiada isi")}</div>
      <div class="note-item-meta">
        <span>${escapeHtml(n.category)}</span>
        <span>${n.tags.map((t) => "#" + escapeHtml(t)).join(" ")}</span>
      </div>
    `;
    li.addEventListener("click", () => loadEditor(n.id));
    el.noteList.appendChild(li);
  }
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, (m) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[m]));
}

function updateOnlineStatus() {
  const online = navigator.onLine;
  el.statusBadge.textContent = online ? "Dalam Talian" : "Luar Talian";
  el.statusBadge.classList.toggle("offline", !online);
}

el.newNoteBtn.addEventListener("click", createNote);
el.saveBtn.addEventListener("click", saveCurrentNote);
el.deleteBtn.addEventListener("click", deleteCurrentNote);
el.pinBtn.addEventListener("click", togglePin);
el.searchInput.addEventListener("input", renderList);

el.categoryFilters.addEventListener("click", (e) => {
  const btn = e.target.closest(".chip");
  if (!btn) return;
  activeCategory = btn.dataset.cat;
  el.categoryFilters.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
  btn.classList.add("active");
  renderList();
});

el.exportBtn.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(notes, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `nota-pwa-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

el.importInput.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const imported = JSON.parse(await file.text());
    if (!Array.isArray(imported)) throw new Error("Format tidak sah");
    const map = new Map(notes.map((n) => [n.id, n]));
    for (const item of imported) {
      if (item?.id) map.set(item.id, item);
    }
    notes = [...map.values()];
    saveNotesToStorage();
    activeId = notes[0]?.id ?? null;
    renderList();
    loadEditor(activeId);
  } catch {
    alert("Gagal mengimport fail JSON nota.");
  } finally {
    e.target.value = "";
  }
});

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredPrompt = e;
  el.installBtn.classList.remove("hidden");
});

el.installBtn.addEventListener("click", async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  el.installBtn.classList.add("hidden");
});

window.addEventListener("online", updateOnlineStatus);
window.addEventListener("offline", updateOnlineStatus);

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

updateOnlineStatus();
if (!notes.length) createNote();
else {
  renderList();
  loadEditor(activeId);
}