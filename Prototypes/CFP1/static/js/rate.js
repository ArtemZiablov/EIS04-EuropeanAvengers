// Rating flow: Part A (questions), Part B (links). Every click is saved immediately.
const packId = new URLSearchParams(location.search).get("pack");
const TYPES = {
  recall: "asks to state, define or list something",
  why: "asks for a reason, justification or cause",
  how: "asks to explain a process, mechanism or application",
  linking: "asks to connect this topic with another concept or topic",
};
let state = { raterId: null, data: null, part: "A", i: 0 };
const $ = id => document.getElementById(id);

$("go").onclick = async () => {
  const name = $("name").value.trim();
  if (!name) return;
  try {
    const { rater_id } = await jsonPost(`/api/packs/${packId}/raters`, { name });
    state.raterId = rater_id;
    state.data = await api(`/api/raters/${rater_id}/items`);
    $("who").textContent = `Rater: ${state.data.rater.name} · ${state.data.pack_name}`;
    $("start").hidden = true; $("stage").hidden = false;
    const firstQ = state.data.questions.findIndex(q => !qDone(q));
    if (firstQ === -1) { state.part = "B"; state.i = Math.max(0, state.data.links.findIndex(l => l.score == null)); }
    else state.i = firstQ;
    render();
  } catch (e) { $("err").textContent = e.message; }
};
api(`/api/packs/${packId}/raters`).then(r => { $("existing").textContent = r.length ? "Existing raters (type your name to resume): " + r.map(x => x.name).join(", ") : ""; }).catch(() => {});

const qDone = q => q.relevant != null && q.exam_like != null && q.answerable != null && q.rater_type != null;

function render() {
  const items = state.part === "A" ? state.data.questions : state.data.links;
  const done = items.filter(x => state.part === "A" ? qDone(x) : x.score != null).length;
  const head = `<div class="card row"><strong>Part ${state.part} — ${state.part === "A" ? "Questions" : "Links"}</strong>
    <span class="muted">${state.i + 1} / ${items.length} (${done} completed)</span></div>`;
  if (!items.length) return endOfPart(head);
  $("stage").innerHTML = head + (state.part === "A" ? cardQ(items[state.i]) : cardL(items[state.i])) + nav(items.length);
}

function yn(field, val) {
  const cls = v => val === v ? (v ? "sel-yes" : "sel-no") : "";
  return `<span class="yn"><button class="${cls(true)}" onclick="setQ('${field}', true)">Yes</button><button class="${cls(false)}" onclick="setQ('${field}', false)">No</button></span>`;
}

function cardQ(q) {
  return `<div class="card">
    <div class="muted">${esc(q.chapter_title)} › ${esc(q.topic_title)}</div>
    <h2>${esc(q.text)}</h2>
    <button class="secondary" onclick="toggleSource(${q.topic_id})">Show source</button>
    <div id="source" class="src" hidden></div>
    <table style="margin-top:12px">
      <tr><td>Relevant to the topic/course?</td><td>${yn("relevant", q.relevant)}</td></tr>
      <tr><td>Exam-like (a real examiner could ask it)?</td><td>${yn("exam_like", q.exam_like)}</td></tr>
      <tr><td>Answerable from the material?</td><td>${yn("answerable", q.answerable)}</td></tr>
    </table>
    <p><strong>Question type</strong></p>
    <div>${Object.entries(TYPES).map(([t, d]) => `<button class="${q.rater_type === t ? "" : "secondary"}" style="margin:2px" title="${d}" onclick="setType('${t}')">${t}</button>`).join("")}</div>
    <p class="muted">${Object.entries(TYPES).map(([t, d]) => `<b>${t}</b> — ${d}`).join("<br>")}</p>
  </div>`;
}

function cardL(l) {
  const box = (t, c, s) => `<div style="flex:1;min-width:240px"><div class="muted">${esc(c)}</div><h3>${esc(t)}</h3><p>${esc(s)}</p></div>`;
  return `<div class="card"><div class="row" style="align-items:flex-start">${box(l.a_title, l.a_chapter, l.a_summary)}<div>↔</div>${box(l.b_title, l.b_chapter, l.b_summary)}</div>
    ${l.reason ? `<p class="muted">Proposed reason: ${esc(l.reason)}</p>` : ""}
    <h3>Does it make sense to connect these two topics?</h3>
    <div>${[1, 2, 3, 4, 5].map(n => `<button class="${l.score === n ? "" : "secondary"}" style="margin:2px" onclick="setScore(${n})">${n}</button>`).join("")}</div>
    <p class="muted">1 = no sense, 5 = clearly makes sense</p></div>`;
}

function nav(n) {
  return `<div class="row"><button class="secondary" onclick="go(-1)" ${state.i === 0 ? "disabled" : ""}>Back</button>
    <button onclick="go(1)">${state.i === n - 1 ? "Finish part" : "Next"}</button></div>`;
}

function go(d) {
  const n = (state.part === "A" ? state.data.questions : state.data.links).length;
  state.i += d;
  if (state.i >= n) return endOfPart("");
  render();
}

function endOfPart(head) {
  if (state.part === "A") {
    $("stage").innerHTML = head + `<div class="card"><h3>Part A finished</h3><button onclick="startB()">Continue to Part B (links)</button>
      <button class="secondary" onclick="state.i=0;render()">Review questions</button></div>`;
  } else {
    $("stage").innerHTML = head + `<div class="card"><h3>All done — thank you!</h3><div class="row"><a class="btn" href="/">Back to packs</a><button class="secondary" onclick="state.i=0;render()">Review links</button></div></div>`;
  }
}
function startB() { state.part = "B"; state.i = Math.max(0, state.data.links.findIndex(l => l.score == null)); render(); }

async function toggleSource(topicId) {
  const el = $("source");
  if (!el.hidden) { el.hidden = true; return; }
  const { units } = await api(`/api/topics/${topicId}/source`);
  el.textContent = units.map(u => `[${u.label}]\n${u.text}`).join("\n\n");
  el.hidden = false;
}

async function setQ(field, val) {
  const q = state.data.questions[state.i];
  q[field] = val; render();
  try { await jsonPut(`/api/raters/${state.raterId}/questions/${q.id}`, { [field]: val }); } catch (e) { $("err").textContent = "Save failed: " + e.message; }
}
const setType = t => setQ("rater_type", t);
async function setScore(n) {
  const l = state.data.links[state.i];
  l.score = n; render();
  try { await jsonPut(`/api/raters/${state.raterId}/links/${l.id}`, { score: n }); } catch (e) { $("err").textContent = "Save failed: " + e.message; }
}
