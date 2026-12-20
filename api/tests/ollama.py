"""Loopback-only stand-in for the external model. Application HTTP and sockets stay real."""

import json
from collections.abc import Iterator
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

MODEL = 'training-model'
REPLY = 'Спочатку квадрат косинуса, потім мінус і квадрат синуса.'


@contextmanager
def ollama() -> Iterator[tuple[str, list[str]]]:
    prompts: list[str] = []

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, format: str, *args: object) -> None:
            pass

        def send_json(self, payload: dict[str, object]) -> None:
            response = json.dumps(payload).encode()
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', str(len(response)))
            self.end_headers()
            self.wfile.write(response)

        def do_GET(self) -> None:
            if self.path != '/api/tags':
                return self.send_error(404)
            self.send_json({'models': [{'name': MODEL}]})

        def do_POST(self) -> None:
            if self.path != '/api/chat':
                return self.send_error(404)
            data = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
            if data['model'] != MODEL or data['stream'] or data['messages'][-1]['role'] != 'user':
                return self.send_error(400)
            prompt = data['messages'][-1]['content']
            prompts.append(prompt)
            if 'мнемоніки' not in prompt:
                return self.send_error(422)
            self.send_json({'message': {'content': REPLY}, 'done': True, 'done_reason': 'stop'})

    with ThreadingHTTPServer(('127.0.0.1', 0), Handler) as server:
        thread = Thread(target=server.serve_forever, args=(0.05,), daemon=True)
        thread.start()
        try:
            yield f'http://127.0.0.1:{server.server_port}', prompts
        finally:
            server.shutdown()
            thread.join()
