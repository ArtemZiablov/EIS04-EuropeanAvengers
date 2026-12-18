// List tab: chapters -> topics -> questions (collapsible).
function renderList(el, data) {
  el.innerHTML = data.chapters.map(ch => `
    <div class="card"><details open><summary><strong>${esc(ch.title)}</strong> <span class="muted">${ch.topics.length} topics</span></summary>
    ${ch.topics.map(t => `<details><summary>${esc(t.title)} <span class="muted">(${esc(t.source)})</span></summary>
      <p class="muted">${esc(t.summary)}</p>
      <ol>${t.questions.map(q => `<li>${esc(q.text)} <span class="badge">${esc(q.llm_type)}</span></li>`).join("")}</ol>
    </details>`).join("")}
    </details></div>`).join("");
}
