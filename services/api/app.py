"""Local session foundation. Capture and analysis endpoints are not yet exposed."""
import secrets
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, HTTPException, Response
from fastapi.responses import JSONResponse
from .models import Consent, Session, Transition, State
from .store import Store, Conflict, Capacity


def create_app(token: str, store: Store | None = None, origin='http://127.0.0.1:8000'):
    if len(token) < 32:
        raise ValueError('Use a per-launch token with at least 32 characters')
    storage = store if store is not None else Store()

    @asynccontextmanager
    async def lifespan(app):
        yield
        if store is None:
            storage.close()

    app = FastAPI(title='Parallax local API', docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)
    expected_host = origin.removeprefix('http://')

    @app.middleware('http')
    async def local_boundary(request: Request, call_next):
        if request.headers.get('host') != expected_host:
            return JSONResponse({'detail': 'Untrusted Host'}, status_code=403)
        if request.headers.get('origin') not in (None, origin):
            return JSONResponse({'detail': 'Untrusted Origin'}, status_code=403)
        if not secrets.compare_digest(request.headers.get('authorization', ''), f'Bearer {token}'):
            return JSONResponse({'detail': 'Launch token required'}, status_code=401)
        # Read incrementally to enforce a bound even without Content-Length.
        body = bytearray()
        async for chunk in request.stream():
            body.extend(chunk)
            if len(body) > 8192:
                return JSONResponse({'detail': 'Request too large'}, status_code=413)
        request._body = bytes(body)
        response = await call_next(request)
        response.headers['Cache-Control'] = 'no-store'
        return response

    @app.exception_handler(Conflict)
    async def conflict_handler(request, error):
        return JSONResponse({'detail': str(error)}, status_code=409)

    @app.exception_handler(Capacity)
    async def capacity_handler(request, error):
        return JSONResponse({'detail': str(error)}, status_code=503)

    @app.exception_handler(KeyError)
    async def missing_handler(request, error):
        return JSONResponse({'detail': 'Unknown session'}, status_code=404)

    @app.get('/v1/health')
    def health():
        return {'status': 'ok', 'storage': 'volatile', 'capture': False, 'analysis': False}

    @app.post('/v1/sessions', response_model=Session, status_code=201)
    def create_session(consent: Consent):
        return storage.create(consent)

    @app.get('/v1/sessions/{sid}', response_model=Session)
    def get_session(sid: str):
        return storage.get(sid)

    @app.post('/v1/sessions/{sid}/transitions', response_model=Session)
    def transition(sid: str, change: Transition):
        if change.state not in {state.value for state in State}:
            raise HTTPException(422, 'Unknown session state')
        return storage.transition(sid, change.state)

    @app.delete('/v1/sessions/{sid}', status_code=204)
    def erase(sid: str):
        storage.erase(sid)
        return Response(status_code=204)

    return app
