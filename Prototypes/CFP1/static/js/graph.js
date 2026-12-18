// Graph tab: force-graph with chapter colours and within/cross links.
const PALETTE = ["#3563e9", "#e8590c", "#2f9e44", "#ae3ec9", "#f59f00", "#0c8599", "#d6336c", "#5c7cfa", "#74b816", "#868e96"];
let fg = null, graphData = null, fitNext = true;

function initGraph(data) {
  const colors = {};
  data.chapters.forEach((c, i) => colors[c.id] = PALETTE[i % PALETTE.length]);
  document.getElementById("legend").innerHTML = data.chapters.map(c =>
    `<span><i class="dot" style="background:${colors[c.id]}"></i>${esc(c.title)}</span>`).join("");
  const topics = {};
  data.chapters.forEach(c => c.topics.forEach(t => topics[t.id] = { ...t, chapter: c }));
  const nodes = Object.values(topics).map(t => ({ id: t.id, title: t.title, color: colors[t.chapter.id] }));
  const links = data.links.map(l => ({ source: l.source_topic_id, target: l.target_topic_id, scope: l.scope, reason: l.reason }));
  graphData = { nodes, links };
  const el = document.getElementById("graph");
  fg = ForceGraph()(el)
    .nodeLabel("title").nodeRelSize(6)
    .nodeCanvasObjectMode(() => "replace")
    .nodeCanvasObject(drawNode)
    .nodePointerAreaPaint(paintPointerArea)
    .linkLineDash(l => l.scope === "cross" ? [4, 3] : null)
    .linkColor(() => "#9aa3b5")
    .cooldownTime(4000)
    .onEngineStop(() => { if (fitNext) { fitNext = false; fg.zoomToFit(400, 70); } })
    .onNodeClick(n => showPanel(topics[n.id], data, topics, colors));
  fg.d3Force("charge").strength(-120);
  fg.d3Force("link").distance(90);
  update();
  for (const id of ["showWithin", "showCross"]) document.getElementById(id).onchange = update;
  resizeGraph();
}

const NODE_R = 6;
const labelOf = n => n.title.length > 28 ? n.title.slice(0, 27) + "…" : n.title;
const setFont = (ctx, scale) => { ctx.font = `${12 / scale}px -apple-system, "Segoe UI", sans-serif`; };

// Clickable area = the dot AND its label, so clicking the visible text works.
function paintPointerArea(n, color, ctx, scale) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(n.x, n.y, NODE_R + 2, 0, 2 * Math.PI); ctx.fill();
  setFont(ctx, scale);
  const w = ctx.measureText(labelOf(n)).width, size = 12 / scale;
  ctx.fillRect(n.x - w / 2 - 2 / scale, n.y + NODE_R, w + 4 / scale, size + 4 / scale);
}

function drawNode(n, ctx, scale) {
  const r = NODE_R;
  ctx.beginPath(); ctx.arc(n.x, n.y, r, 0, 2 * Math.PI); ctx.fillStyle = n.color; ctx.fill();
  const label = labelOf(n);
  const size = 12 / scale;
  setFont(ctx, scale);
  ctx.textAlign = "center"; ctx.textBaseline = "top";
  ctx.lineWidth = 3 / scale; ctx.strokeStyle = "rgba(246,247,249,0.9)"; ctx.strokeText(label, n.x, n.y + r + 2 / scale);
  ctx.fillStyle = "#1d2330"; ctx.fillText(label, n.x, n.y + r + 2 / scale);
}

function update() {
  fitNext = true;
  const w = document.getElementById("showWithin").checked, c = document.getElementById("showCross").checked;
  const links = graphData.links.filter(l => l.scope === "within" ? w : c);
  fg.graphData({ nodes: graphData.nodes, links: links.map(l => ({ ...l })) });
}

function resizeGraph() {
  const el = document.getElementById("graph");
  if (fg && el.clientWidth) fg.width(el.clientWidth).height(el.clientHeight);
}

function showPanel(t, data, topics, colors) {
  const mine = data.links.filter(l => l.source_topic_id === t.id || l.target_topic_id === t.id);
  document.getElementById("panel").innerHTML = `
    <div class="muted"><i class="dot" style="background:${colors[t.chapter.id]}"></i>${esc(t.chapter.title)}</div>
    <h3>${esc(t.title)}</h3><div class="muted">Source: ${esc(t.source)}</div><p>${esc(t.summary)}</p>
    <strong>Questions</strong><ol>${t.questions.map(q => `<li>${esc(q.text)} <span class="badge">${esc(q.llm_type)}</span></li>`).join("")}</ol>
    <strong>Links</strong><ul>${mine.map(l => {
      const o = topics[l.source_topic_id === t.id ? l.target_topic_id : l.source_topic_id];
      return `<li>${esc(o.title)} <span class="badge">${esc(l.scope)}</span><br><span class="muted">${esc(l.reason)}</span></li>`;
    }).join("") || "<li class='muted'>none</li>"}</ul>`;
}
window.addEventListener("resize", resizeGraph);
