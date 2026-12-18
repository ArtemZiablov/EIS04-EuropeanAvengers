"""main.py — FastAPI application entry point for DarkHorse 1.

Exposes a single WebSocket endpoint at /ws.  The client sends:
  - JSON control messages (start, silence_timeout, intro_done, statement_spoken)
  - Raw PCM bytes (16 kHz, mono, int16) while the listening window is open.

The server sends JSON messages back:
  config, intro, topic, generating, statement, listening,
  response_end, scoring, results, error.
"""

import json
import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.staticfiles import StaticFiles

from .config import Settings
from .scoring import Evaluator
from .session import ProtocolError, Session
from .statement_gen import StatementGenerator
from .stt import Transcriber

STATIC_DIR = Path(__file__).resolve().parent.parent / "static"

logging.basicConfig(level=logging.INFO)
settings = Settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.transcriber = Transcriber(
        settings.whisper_model, settings.whisper_device, settings.whisper_compute_type
    )
    app.state.generator = StatementGenerator(settings.ollama_host, settings.ollama_model)
    app.state.evaluator = Evaluator(settings.ollama_host, settings.ollama_model)
    app.state.settings = settings
    yield


app = FastAPI(lifespan=lifespan)


@app.websocket("/ws")
async def session_socket(ws: WebSocket) -> None:
    await ws.accept()
    s = ws.app.state.settings
    session = Session(
        transcriber=ws.app.state.transcriber,
        generator=ws.app.state.generator,
        evaluator=ws.app.state.evaluator,
        send=ws.send_json,
        data_dir=s.data_dir,
        statements_per_topic=s.statements_per_topic,
    )
    try:
        await session.open()
        while True:
            message = await ws.receive()
            if message["type"] == "websocket.disconnect":
                return
            if message.get("bytes") is not None:
                session.add_audio(message["bytes"])
            elif message.get("text") is not None:
                try:
                    msg = json.loads(message["text"])
                    match msg.get("type"):
                        case "intro_done":
                            await session.advance()
                        case "statement_spoken":
                            await session.statement_spoken()
                        case _:
                            await session.handle(msg)
                except (ProtocolError, json.JSONDecodeError) as error:
                    await ws.send_json({"type": "error", "message": str(error)})
    except WebSocketDisconnect:
        return


app.mount("/", StaticFiles(directory=STATIC_DIR, html=True), name="static")
