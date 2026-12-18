/**
 * app.js — DarkHorse 1 client
 *
 * Message flow (client → server):
 *   start            → {type:"start", topics:[…], count:N}
 *   (bytes)          → raw PCM while listening window is open
 *   silence_timeout  → {type:"silence_timeout"}
 *   intro_done       → {type:"intro_done"}    (TTS intro finished)
 *   statement_spoken → {type:"statement_spoken"} (TTS statement finished)
 *
 * Message flow (server → client):
 *   config           → {silence_timeout, statements_per_topic}
 *   intro            → {prompt}
 *   topic            → {index, total, topic}
 *   generating       → {}
 *   statement        → {text, topic, stmt_index, stmt_total, topic_index, topic_total}
 *   listening        → {silence_timeout}
 *   response_end     → {}
 *   scoring          → {}
 *   results          → {results:[…]}
 *   error            → {message}
 */

// ── Audio constants ──────────────────────────────────────────────────────────
const SAMPLE_RATE        = 16_000;
const CHUNK_SECONDS      = 0.1;
const MIN_SPEECH_RMS     = 0.01;
const NOISE_FACTOR       = 3;

// ── DOM helpers ──────────────────────────────────────────────────────────────
const $  = (id) => document.getElementById(id);
const show = (id) => {
  for (const sec of ["setup", "exam", "results"]) $(sec).hidden = sec !== id;
};

// ── State ────────────────────────────────────────────────────────────────────
let socket;
let config;                         // received from server on connect
let noiseFloor = 0.003;
const mic = {
  active: false,   // true while the listening window is open
  samples: 0,
  silence: 0,
  spoke:   false,
};
let silenceTimerInterval = null;    // drives the silence countdown bar

// ── Setup button ─────────────────────────────────────────────────────────────
$("start-btn").addEventListener("click", async () => {
  const count  = Number($("count").value);
  const topics = [...new Set(
    $("topics").value.split("\n").map((t) => t.trim()).filter(Boolean)
  )];

  if (!Number.isInteger(count) || count < 1) {
    setSetupStatus("Enter a number of topics of at least 1.", true);
    return;
  }
  if (topics.length < count) {
    setSetupStatus(`Enter at least ${count} distinct topics.`, true);
    return;
  }

  $("start-btn").disabled = true;
  setSetupStatus("");

  try {
    await startMicrophone();
    await connect();
    send({ type: "start", topics, count });
  } catch (err) {
    setSetupStatus(err.message, true);
    $("start-btn").disabled = false;
  }
});

// ── Restart button ───────────────────────────────────────────────────────────
$("restart-btn").addEventListener("click", () => {
  location.reload();
});

// ── Microphone setup ─────────────────────────────────────────────────────────
async function startMicrophone() {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });
  const context = new AudioContext({ sampleRate: SAMPLE_RATE });
  await context.audioWorklet.addModule("recorder-worklet.js");
  const recorder = new AudioWorkletNode(context, "recorder", {
    numberOfOutputs: 0,
    processorOptions: { chunkSize: SAMPLE_RATE * CHUNK_SECONDS },
  });
  recorder.port.onmessage = (evt) => onChunk(evt.data);
  context.createMediaStreamSource(stream).connect(recorder);
}

// ── WebSocket connection ──────────────────────────────────────────────────────
function connect() {
  return new Promise((resolve, reject) => {
    // Use wss:// when served over https (e.g. VS Code port forwarding, Cloudflare tunnel)
    const wsProtocol = location.protocol === "https:" ? "wss" : "ws";
    socket = new WebSocket(`${wsProtocol}://${location.host}/ws`);
    socket.onerror = () => reject(new Error("Cannot connect to the server."));
    socket.onclose = () => setExamStatus("Connection closed.");
    socket.onmessage = (evt) => {
      const msg = JSON.parse(evt.data);
      if (msg.type === "config") {
        config = msg;
        resolve();
      } else {
        handlers[msg.type]?.(msg);
      }
    };
  });
}

// ── Server message handlers ───────────────────────────────────────────────────
const handlers = {

  async intro({ prompt }) {
    show("exam");
    setState("speaking", "AI is speaking the introduction…");
    $("statement-bubble").hidden = true;
    await speak(prompt);
    send({ type: "intro_done" });
    setState("waiting", "Waiting for the first topic…");
  },

  topic({ index, total, topic }) {
    $("topic-progress").textContent = `Topic ${index + 1} of ${total}`;
    $("topic-name").textContent      = topic;
    $("statement-bubble").hidden     = true;
  },

  generating() {
    setState("loading", "Generating statement…");
    $("statement-bubble").hidden = true;
    $("silence-row").hidden      = true;
    $("disagree-hint").hidden    = true;
  },

  async statement({ text, stmt_index, stmt_total, topic_index, topic_total }) {
    $("topic-progress").textContent = `Topic ${topic_index + 1} of ${topic_total}`;
    $("stmt-progress").textContent  = `Statement ${stmt_index + 1} of ${stmt_total}`;
    $("statement-text").textContent = text;
    $("statement-bubble").hidden    = false;
    setState("speaking", "AI is speaking…");
    await speak(text);
    send({ type: "statement_spoken" });
  },

  listening({ silence_timeout }) {
    resetMic();
    mic.active = true;
    setState("listening", "Your turn — argue back if something is wrong!");
    $("silence-row").hidden   = false;
    $("disagree-hint").hidden = false;
    startSilenceBar(silence_timeout);
  },

  response_end() {
    mic.active = false;
    stopSilenceBar();
    $("silence-row").hidden   = true;
    $("disagree-hint").hidden = true;
    setState("loading", "Processing your response…");
    setExamStatus("");
  },

  scoring() {
    setState("loading", "Scoring all responses…");
  },

  results({ results }) {
    buildResults(results);
    show("results");
    socket.onclose = null;
    socket.close();
  },

  error({ message }) {
    setSetupStatus(message, true);
    setExamStatus(message);
    $("start-btn").disabled = false;
  },
};

// ── Audio chunk processing ────────────────────────────────────────────────────
function onChunk({ pcm, rms }) {
  if (!mic.active) return;
  socket.send(pcm);
  mic.samples += pcm.byteLength / 2;
  detectSilence(rms);
}

function detectSilence(rms) {
  const threshold = Math.max(MIN_SPEECH_RMS, noiseFloor * NOISE_FACTOR);
  if (rms >= threshold) {
    Object.assign(mic, { silence: 0, spoke: true });
    return;
  }
  noiseFloor = 0.95 * noiseFloor + 0.05 * rms;
  mic.silence += CHUNK_SECONDS;

  if (mic.silence >= config.silence_timeout) {
    mic.active = false;
    stopSilenceBar();
    send({ type: "silence_timeout" });
  }
}

function resetMic() {
  Object.assign(mic, { active: false, samples: 0, silence: 0, spoke: false });
}

// ── Silence countdown bar ─────────────────────────────────────────────────────
function startSilenceBar(timeoutSeconds) {
  stopSilenceBar();
  const bar   = $("silence-bar");
  const label = $("silence-label");
  let elapsed = 0;
  const tick  = 0.1;

  silenceTimerInterval = setInterval(() => {
    if (!mic.spoke) {
      // Reset visually if student hasn't spoken yet
      bar.style.width = "100%";
      bar.className   = "silence-bar";
      label.textContent = `${timeoutSeconds}s`;
      return;
    }
    elapsed += tick;
    const fraction = Math.min(elapsed / timeoutSeconds, 1);
    bar.style.width = `${(1 - fraction) * 100}%`;
    const remaining = Math.max(0, Math.ceil(timeoutSeconds - elapsed));
    label.textContent = `${remaining}s`;
    bar.className = "silence-bar" +
      (fraction > 0.66 ? " danger" : fraction > 0.33 ? " warn" : "");
  }, tick * 1000);
}

function stopSilenceBar() {
  if (silenceTimerInterval) {
    clearInterval(silenceTimerInterval);
    silenceTimerInterval = null;
  }
  // Observe mic.silence resets handle visuals via startSilenceBar on next open
}

// ── State indicator ───────────────────────────────────────────────────────────
/**
 * @param {"loading"|"speaking"|"listening"|"waiting"} mode
 * @param {string} label
 */
function setState(mode, label) {
  const indicator = document.querySelector(".state-indicator");
  const spinner   = document.querySelector(".spinner");
  const existing  = document.querySelector(".pulse");

  // Remove old pulse if any
  if (existing) existing.remove();

  spinner.className = "spinner";
  $("state-label").textContent = label;

  if (mode === "listening") {
    spinner.className = "spinner hidden";
    const pulse = document.createElement("div");
    pulse.className = "pulse";
    indicator.prepend(pulse);
  } else if (mode === "speaking") {
    spinner.className = "spinner";
    spinner.style.borderTopColor = "var(--danger)";
  } else {
    spinner.className = "spinner";
    spinner.style.borderTopColor = "var(--accent)";
  }
}

// ── Text-to-Speech ────────────────────────────────────────────────────────────
function speak(text) {
  speechSynthesis.cancel();
  const sentences = text.match(/[^.!?:]+[.!?:]*/g) ?? [text];
  return new Promise((resolve) => {
    sentences.forEach((sentence, i) => {
      const utt  = new SpeechSynthesisUtterance(sentence.trim());
      utt.lang   = "en-US";
      utt.rate   = 0.95;
      if (i === sentences.length - 1) utt.onend = utt.onerror = resolve;
      speechSynthesis.speak(utt);
    });
  });
}

// ── Results rendering ─────────────────────────────────────────────────────────
function buildResults(results) {
  const body = $("results-body");
  body.innerHTML = "";

  for (const topic of results) {
    const wrap = document.createElement("div");
    wrap.className = "topic-result";

    // Header (clickable to toggle detail)
    const header = document.createElement("div");
    header.className = "topic-result-header";
    header.setAttribute("role", "button");
    header.setAttribute("aria-expanded", "true");

    const title = document.createElement("h3");
    title.textContent = topic.topic;

    const detected = document.createElement("span");
    detected.className = "detected-count";
    detected.textContent = `${topic.detected}/${topic.total} detected`;

    const badge = document.createElement("div");
    badge.className = `grade-badge grade-${topic.grade}`;
    badge.textContent = topic.grade;

    header.append(title, detected, badge);

    // Statement list
    const list = document.createElement("div");
    list.className = "stmt-list";

    topic.statements.forEach((stmt, idx) => {
      const item = document.createElement("div");
      item.className = "stmt-item";

      const itemHeader = document.createElement("div");
      itemHeader.className = "stmt-item-header";

      const num = document.createElement("span");
      num.className = "stmt-num";
      num.textContent = `Statement ${idx + 1}`;

      const detBadge = document.createElement("span");
      detBadge.className = `badge-detected ${stmt.detected ? "yes" : "no"}`;
      detBadge.textContent = stmt.detected ? "Error detected ✓" : "Missed ✗";

      const stmtGrade = document.createElement("div");
      stmtGrade.className = `grade-badge grade-${stmt.grade}`;
      stmtGrade.style.cssText = "width:28px;height:28px;font-size:.85rem;margin-left:auto;";
      stmtGrade.textContent = stmt.grade;

      itemHeader.append(num, detBadge, stmtGrade);

      const stmtText = document.createElement("p");
      stmtText.className = "stmt-text";
      stmtText.textContent = `"${stmt.statement}"`;

      const explanation = document.createElement("p");
      explanation.className = "stmt-explanation";
      explanation.textContent = stmt.explanation;

      // Show what the actual errors were
      if (stmt.errors && stmt.errors.length) {
        const errLabel = document.createElement("p");
        errLabel.style.cssText = "font-size:.75rem;color:var(--text-muted);margin-top:.4rem;font-weight:600;text-transform:uppercase;letter-spacing:.06em;";
        errLabel.textContent = "Actual errors:";

        const errList = document.createElement("ul");
        errList.className = "errors-list";
        stmt.errors.forEach((e) => {
          const li = document.createElement("li");
          li.textContent = e;
          errList.append(li);
        });

        item.append(itemHeader, stmtText, explanation, errLabel, errList);
      } else {
        item.append(itemHeader, stmtText, explanation);
      }

      // Show the true fact the flawed statement was derived from
      if (stmt.correct_version) {
        const okLabel = document.createElement("p");
        okLabel.style.cssText = "font-size:.75rem;color:var(--text-muted);margin-top:.4rem;font-weight:600;text-transform:uppercase;letter-spacing:.06em;";
        okLabel.textContent = "Correct version:";

        const okText = document.createElement("p");
        okText.className = "stmt-explanation";
        okText.textContent = stmt.correct_version;

        item.append(okLabel, okText);
      }

      list.append(item);
    });

    // Toggle detail on click
    let open = true;
    header.addEventListener("click", () => {
      open = !open;
      list.hidden = !open;
      header.setAttribute("aria-expanded", String(open));
    });

    wrap.append(header, list);
    body.append(wrap);
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function send(message) { socket.send(JSON.stringify(message)); }

function setSetupStatus(text, isError = false) {
  const el = $("setup-status");
  el.textContent = text;
  el.className   = "status-line" + (isError ? " error" : "");
}

function setExamStatus(text) {
  $("exam-status").textContent = text;
}
