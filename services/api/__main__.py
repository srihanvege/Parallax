import secrets
import uvicorn
from .app import create_app

if __name__ == '__main__':
    token = secrets.token_urlsafe(32)
    print('Parallax local API: http://127.0.0.1:8000', flush=True)
    print(f'Per-launch Authorization header: Bearer {token}', flush=True)
    print('Volatile storage; capture and analysis not implemented.', flush=True)
    uvicorn.run(create_app(token), host='127.0.0.1', port=8000, access_log=False)
