"""Manual loopback preview with disposable accounts and no provider replacement."""

import signal
import socket
from contextlib import suppress
from threading import Event

from tests.web_stack import stack


def loopback() -> str:
    # Cookie scope includes the host, but not the port. Prefer a host separate
    # from the regular localhost and 127.0.0.1 development sessions.
    with suppress(OSError):
        with socket.socket(socket.AF_INET6) as sock:
            sock.bind(('::1', 0))
            return '::1'
    return '127.0.0.1'


def main() -> None:
    done = Event()
    signal.signal(signal.SIGTERM, lambda *_: done.set())
    with stack(frontend_host=loopback()) as (url, _):
        print(f'Тимчасова база. Відкрийте {url}/#games. Зупинити та видалити базу — Ctrl+C.', flush=True)
        done.wait()


if __name__ == '__main__':
    with suppress(KeyboardInterrupt):
        main()
