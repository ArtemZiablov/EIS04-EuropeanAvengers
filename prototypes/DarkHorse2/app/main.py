import json
import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.staticfiles import StaticFiles

from .config import Settings
from .scoring import Assessor
from .session import ProtocolError, Session
from .stt import Transcriber

STATIC_DIR = Path(__file__).resolve().parent.parent / "static"

logging.basicConfig(level=logging.INFO)
settings = Settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.transcriber = Transcriber(
        settings.whisper_model, settings.whisper_device, settings.whisper_compute_type
    )
    app.state.assessor = Assessor(settings.ollama_host, settings.ollama_model)
    yield


app = FastAPI(lifespan=lifespan)


@app.websocket("/ws")
async def session_socket(ws: WebSocket) -> None:
    await ws.accept()
    session = Session(ws.app.state.transcriber, ws.app.state.assessor, ws.send_json, settings.data_dir)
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
                    await session.handle(json.loads(message["text"]))
                except (ProtocolError, json.JSONDecodeError) as error:
                    await ws.send_json({"type": "error", "message": str(error)})
    except WebSocketDisconnect:
        return


app.mount("/", StaticFiles(directory=STATIC_DIR, html=True), name="static")
