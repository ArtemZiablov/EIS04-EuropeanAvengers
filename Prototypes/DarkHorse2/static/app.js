const SAMPLE_RATE = 16000;
const CHUNK_SECONDS = 0.1;
const PAUSE_SECONDS = 1;
const SILENCE_WARNING_SECONDS = 2;
const MIN_SPEECH_RMS = 0.01;
const NOISE_FACTOR = 3;

const $ = (id) => document.getElementById(id);

let socket;
let config;
let noiseFloor = 0.003;
const answer = { active: false, samples: 0, silence: 0, spoke: false, pauseSent: false };

$("start").addEventListener("click", async () => {
  const count = Number($("count").value);
  const topics = [...new Set($("topics").value.split("\n").map((t) => t.trim()).filter(Boolean))];
  if (!Number.isInteger(count) || count < 1) {
    setStatus("Enter a number of questions of at least 1.");
    return;
  }
  if (topics.length < count) {
    setStatus(`Enter at least ${count} distinct topics.`);
    return;
  }
  $("start").disabled = true;
  try {
    await startMicrophone();
    await connect();
    send({ type: "start", topics, count });
  } catch (error) {
    setStatus(error.message);
    $("start").disabled = false;
  }
});

async function startMicrophone() {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  const context = new AudioContext({ sampleRate: SAMPLE_RATE });
  await context.audioWorklet.addModule("recorder-worklet.js");
  const recorder = new AudioWorkletNode(context, "recorder", {
    numberOfOutputs: 0,
    processorOptions: { chunkSize: SAMPLE_RATE * CHUNK_SECONDS },
  });
  recorder.port.onmessage = (event) => onChunk(event.data);
  context.createMediaStreamSource(stream).connect(recorder);
}

function connect() {
  return new Promise((resolve, reject) => {
    const scheme = location.protocol === "https:" ? "wss" : "ws";
    socket = new WebSocket(`${scheme}://${location.host}/ws`);
    socket.onerror = () => reject(new Error("Cannot connect to the server."));
    socket.onclose = () => setStatus("Connection closed.");
    socket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.type === "config") {
        config = message;
        drawBar();
        resolve();
      } else {
        handlers[message.type]?.(message);
      }
    };
  });
}

const handlers = {
  async question({ index, total, topic, prompt }) {
    show("exam");
    $("progress").textContent = `Topic ${index + 1} of ${total}`;
    $("topic").textContent = topic;
    resetAnswer();
    setStatus("Listen to the question.");
    await speak(prompt);
    answer.active = true;
    setStatus("Your turn.");
  },
  topic_end() {
    answer.active = false;
    $("silence").textContent = "";
    setStatus("Processing your answer...");
  },
  scoring() {
    setStatus("Scoring your answers...");
  },
  results({ results }) {
    $("rows").replaceChildren(...results.map(row));
    show("results");
    setStatus("");
    socket.onclose = null;
    socket.close();
  },
  error({ message }) {
    setStatus(message);
    $("start").disabled = false;
  },
};

function onChunk({ pcm, rms }) {
  if (!answer.active) return;
  socket.send(pcm);
  answer.samples += pcm.byteLength / 2;
  detectSilence(rms);
  render();
}

function detectSilence(rms) {
  const threshold = Math.max(MIN_SPEECH_RMS, noiseFloor * NOISE_FACTOR);
  if (rms >= threshold) {
    Object.assign(answer, { silence: 0, spoke: true, pauseSent: false });
    return;
  }
  noiseFloor = 0.95 * noiseFloor + 0.05 * rms;
  answer.silence += CHUNK_SECONDS;
  if (answer.spoke && !answer.pauseSent && answer.silence >= PAUSE_SECONDS) {
    answer.pauseSent = true;
    send({ type: "pause" });
  }
  if (answer.silence >= config.silence_timeout) {
    answer.active = false;
    send({ type: "silence_timeout" });
  }
}

function render() {
  const elapsed = answer.samples / SAMPLE_RATE;
  $("clock").textContent = formatTime(Math.floor(elapsed));
  $("clock").className = zone(elapsed);
  $("marker").style.left = `${Math.min(elapsed / barSeconds(), 1) * 100}%`;
  const left = Math.ceil(config.silence_timeout - answer.silence);
  $("silence").textContent = answer.silence >= SILENCE_WARNING_SECONDS && left > 0 ? `Moving on in ${left}` : "";
}

function zone(elapsed) {
  const [perfect, minor] = config.time_bands;
  const distance = Math.abs(elapsed - config.target_seconds);
  return distance <= perfect ? "ok" : distance <= minor ? "warn" : "bad";
}

function resetAnswer() {
  Object.assign(answer, { active: false, samples: 0, silence: 0, spoke: false, pauseSent: false });
  render();
}

function drawBar() {
  const [perfect, minor] = config.time_bands;
  const stop = (seconds) => `${(seconds / barSeconds()) * 100}%`;
  const t = config.target_seconds;
  $("bar").style.background = `linear-gradient(to right,
    var(--bad) ${stop(t - minor)}, var(--warn) ${stop(t - minor)} ${stop(t - perfect)},
    var(--ok) ${stop(t - perfect)} ${stop(t + perfect)},
    var(--warn) ${stop(t + perfect)} ${stop(t + minor)}, var(--bad) ${stop(t + minor)})`;
  const ticks = [t - minor, t - perfect, t + perfect, t + minor].map((seconds) => {
    const span = document.createElement("span");
    span.textContent = formatTime(seconds);
    span.style.left = stop(seconds);
    return span;
  });
  $("ticks").replaceChildren(...ticks);
}

function barSeconds() {
  return config.target_seconds + config.time_bands[0] + config.time_bands[1];
}

function speak(text) {
  speechSynthesis.cancel();
  const sentences = text.match(/[^.!?:]+[.!?:]*/g) ?? [text];
  return new Promise((resolve) => {
    sentences.forEach((sentence, i) => {
      const utterance = new SpeechSynthesisUtterance(sentence.trim());
      utterance.lang = "en-US";
      if (i === sentences.length - 1) utterance.onend = utterance.onerror = resolve;
      speechSynthesis.speak(utterance);
    });
  });
}

function row({ topic, grade, reason }) {
  const tr = document.createElement("tr");
  for (const value of [topic, grade, reason]) {
    const td = document.createElement("td");
    td.textContent = value;
    tr.append(td);
  }
  return tr;
}

function formatTime(seconds) {
  const sign = seconds < 0 ? "-" : "";
  const abs = Math.abs(seconds);
  return `${sign}${Math.floor(abs / 60)}:${String(abs % 60).padStart(2, "0")}`;
}

function show(id) {
  for (const section of ["setup", "exam", "results"]) $(section).hidden = section !== id;
}

function send(message) {
  socket.send(JSON.stringify(message));
}

function setStatus(text) {
  $("status").textContent = text;
}
