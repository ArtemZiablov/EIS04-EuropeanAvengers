const id = new URLSearchParams(location.search).get("id");
document.getElementById("csv").href = `/api/packs/${id}/export.csv`;
const f = v => v == null ? "–" : v;
const bar = p => `<div class="hbar"><div style="width:${p || 0}%"></div></div>`;
const table = (head, rows) => `<table><tr>${head.map(h => `<th>${esc(h)}</th>`).join("")}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</table>`;

function typeTable(llm, rater) {
  return table(["Type", "LLM tag", "LLM %", "Rater tag", "Rater %", ""],
    Object.keys(llm).map(t => [t, llm[t].count, f(llm[t].pct), rater[t].count, f(rater[t].pct), bar(rater[t].pct)]));
}

(async () => {
  try {
    const r = await api(`/api/packs/${id}/results`);
    document.getElementById("title").textContent = `Results — ${r.pack.name}`;
    const h = r.hypothesis.map(x => {
      const cls = x.verdict === "supported" ? "v-supported" : x.verdict === "not supported" ? "v-not" : "muted";
      return [esc(x.part), esc(x.metric), f(x.value), `${x.op} ${x.threshold}`, `<span class="${cls}">${x.verdict}</span>`];
    });
    const q = r.questions;
    const dist = s => Object.entries(r.links[s].distribution).map(([k, v]) => `${k}: ${v}`).join(" · ");
    const ag = r.agreement;
    document.getElementById("out").innerHTML = `
      <div class="card"><p class="muted">Model ${esc(r.pack.model)} · prompts ${esc(r.pack.prompt_version)} · num_ctx ${r.pack.num_ctx} · max topics ${r.pack.max_topics || "no cap"} · raters: ${esc(r.raters.join(", ") || "none")}</p></div>
      <div class="card"><h3>Hypothesis check</h3>${table(["Hypothesis part", "Metric", "Measured", "Threshold", "Verdict"], h)}
        <p class="muted">Thresholds are set in config and must be fixed before rating starts.</p></div>
      <div class="card"><h3>Questions — % Yes per rater</h3>${table(["Rater", "Rated", "% relevant", "% exam-like", "% answerable"],
        q.per_rater.map(p => [esc(p.rater), p.questions_rated, f(p.pct_relevant), f(p.pct_exam_like), f(p.pct_answerable)]))}
        <p>Both raters Yes: relevant <b>${f(q.both_yes.pct_both_relevant)}%</b> · exam-like <b>${f(q.both_yes.pct_both_exam_like)}%</b> · answerable <b>${f(q.both_yes.pct_both_answerable)}%</b></p></div>
      <div class="card"><h3>Question types</h3>${typeTable(q.type_llm, q.type_rater)}</div>
      <div class="card"><h3>Links</h3>${table(["Scope", "Proposed", "Scores", "Mean", "Median", "Distribution"],
        ["within", "cross"].map(s => [s, r.links[s].proposed, r.links[s].n_scores, f(r.links[s].mean), f(r.links[s].median), dist(s)]))}</div>
      <div class="card"><h3>Rater agreement</h3>${Object.keys(ag).length ? table(["Item", "N", "% agreement", "Cohen's kappa"],
        ["relevant", "exam_like", "answerable", "question_type"].map(k => [k, ag[k].n, f(ag[k].pct_agreement), f(ag[k].kappa)])) +
        `<p>Link scores: mean abs. difference <b>${f(ag.link_score.mean_abs_diff)}</b> · within 1 point <b>${f(ag.link_score.pct_within_1)}%</b> (n=${ag.link_score.n})</p>`
        : '<p class="muted">Needs two raters.</p>'}</div>
      <div class="card"><h3>Coverage</h3><p>${r.coverage.chapters} chapters · ${r.coverage.topics} topics · ${r.coverage.questions} questions · ${r.coverage.links} links</p>
        ${table(["Chapter", "Topics"], r.coverage.topics_per_chapter.map(c => [esc(c.title), c.topics]))}</div>`;
  } catch (e) { document.getElementById("err").textContent = e.message; }
})();
