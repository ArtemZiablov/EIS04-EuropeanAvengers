// Staged file picker: each pick appends, so files can come from many folders.
const SUPPORTED = [".pdf", ".pptx", ".md", ".markdown", ".txt"];
const extOf = name => (name.match(/\.[^.]+$/) || [""])[0].toLowerCase();
const fmtSize = b => b > 1e6 ? (b / 1e6).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1e3)) + " KB";

// Recursively read a dropped directory entry.
function readEntry(entry) {
  return new Promise(resolve => {
    if (entry.isFile) return entry.file(f => resolve([f]), () => resolve([]));
    if (!entry.isDirectory) return resolve([]);
    const reader = entry.createReader(), all = [];
    const next = () => reader.readEntries(async batch => {
      if (!batch.length) return resolve((await Promise.all(all.map(readEntry))).flat());
      all.push(...batch); next();
    }, () => resolve([]));
    next();
  });
}

function createFilePicker(container, onChange = () => {}) {
  const staged = new Map();   // key -> File
  let skipped = [];
  container.innerHTML = `
    <div class="row">
      <button type="button" class="secondary" data-act="files">Add files</button>
      <button type="button" class="secondary" data-act="folder">Add folder</button>
      <span class="muted">PDF, .pptx, .md, .txt — add from as many folders as you like, or drop files/folders here.</span>
    </div>
    <div class="drop muted">Drop files or folders here</div>
    <div class="staged"></div>
    <div class="skipped error"></div>
    <input type="file" multiple accept=".pdf,.pptx,.md,.markdown,.txt" hidden>
    <input type="file" webkitdirectory hidden>`;
  const [fileInput, dirInput] = container.querySelectorAll("input");
  const drop = container.querySelector(".drop");

  function add(files) {
    skipped = [];
    for (const f of files) {
      const ext = extOf(f.name);
      if (ext === ".ppt") skipped.push(`${f.name}: old .ppt is not supported, save as .pptx or PDF`);
      else if (!SUPPORTED.includes(ext)) { if (!f.webkitRelativePath) skipped.push(`${f.name}: unsupported type`); }
      else staged.set(`${f.name}|${f.size}|${f.lastModified}`, f);
    }
    render();
  }

  function render() {
    const names = [...staged.values()].map(f => f.name);
    container.querySelector(".staged").innerHTML = staged.size ? `<table>${[...staged].map(([k, f]) =>
      `<tr><td>${esc(f.name)}${names.filter(n => n === f.name).length > 1 ? ' <span class="badge">same name as another file</span>' : ""}</td>
       <td class="muted">${fmtSize(f.size)}</td><td><button type="button" class="secondary" data-key="${esc(k)}">✕</button></td></tr>`).join("")}</table>` : "";
    container.querySelector(".skipped").textContent = skipped.join("\n");
    onChange(staged.size);
  }

  container.addEventListener("click", e => {
    const act = e.target.dataset.act, key = e.target.dataset.key;
    if (act === "files") fileInput.click();
    if (act === "folder") dirInput.click();
    if (key !== undefined) { staged.delete(key); render(); }
  });
  for (const input of [fileInput, dirInput]) {
    input.addEventListener("change", () => { add([...input.files]); input.value = ""; });
  }
  drop.addEventListener("dragover", e => { e.preventDefault(); drop.classList.add("over"); });
  drop.addEventListener("dragleave", () => drop.classList.remove("over"));
  drop.addEventListener("drop", async e => {
    e.preventDefault(); drop.classList.remove("over");
    const items = [...e.dataTransfer.items || []].map(i => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean);
    add(items.length ? (await Promise.all(items.map(readEntry))).flat() : [...e.dataTransfer.files]);
  });

  return { getFiles: () => [...staged.values()], clear: () => { staged.clear(); skipped = []; render(); }, count: () => staged.size };
}
