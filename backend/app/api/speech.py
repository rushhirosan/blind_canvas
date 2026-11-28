from fastapi import APIRouter, WebSocket

from app.services.relay import RelayContext, serve

router = APIRouter()


@router.websocket("/ws/speech")
async def speech_ws(ws: WebSocket) -> None:
    ctx: RelayContext = ws.app.state.relay
    await serve(ws, ctx)
