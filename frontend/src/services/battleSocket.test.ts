import test from 'node:test';
import assert from 'node:assert/strict';
import { openBattleSocket, parseFrame } from './battleSocket';

test('incomplete frames and unrelated messages cannot clear a live battle', () => {
  for (const value of [
    null,
    '{',
    '{"type":"ping"}',
    '{"type":"battle"}',
    '{"type":"queue","queue":{}}',
    '{"type":"battle","battle":{"roomCode":"held"}}',
  ])
    assert.equal(parseFrame(value), null);
  assert.deepEqual(parseFrame('{"type":"battle","battle":null}'), { type: 'battle', battle: null });
});

test('transport unit: capped retries, stale messages and a tab replaced by another login', () => {
  type Port = ReturnType<NonNullable<Parameters<typeof openBattleSocket>[1]>['connect']>;
  const sockets: Port[] = [];
  const received: string[] = [];
  const sent: string[] = [];
  const delays: number[] = [];
  let next: (() => void) | undefined;
  function run() {
    const tick = next;
    next = undefined;
    assert.ok(tick);
    tick();
  }
  const client = openBattleSocket(
    {
      onOpening: () => {},
      onOpen: () => {},
      onClose: (code) => code !== 4000,
      onFrame: (frame) => received.push(frame.type),
      onError: () => {},
    },
    {
      connect() {
        const port: Port = {
          readyState: WebSocket.OPEN,
          send: (data) => sent.push(String(data)),
          close: () => {},
          onclose: null,
          onopen: null,
          onmessage: null,
          onerror: null,
        };
        sockets.push(port);
        return port;
      },
      later(callback, ms) {
        next = callback;
        delays.push(ms);
        return () => {
          next = undefined;
        };
      },
    },
  );
  assert.equal(client.send({ type: 'hello' }), false);
  for (let i = 0; i < 5; i++) {
    run();
    sockets[i].onclose?.call(sockets[i] as WebSocket, new CloseEvent('close', { code: 1006 }));
  }
  assert.deepEqual(delays, [0, 1000, 2000, 4000, 8000, 8000]);
  run();
  const active = sockets.at(-1)!;
  active.onopen?.call(active as WebSocket, new Event('open'));
  const frame = new MessageEvent('message', { data: '{"type":"battle","battle":null}' });
  sockets[0].onmessage?.call(sockets[0] as WebSocket, frame);
  active.onmessage?.call(active as WebSocket, frame);
  assert.deepEqual(received, ['battle']);
  assert.equal(client.send({ type: 'hello' }), true);
  assert.deepEqual(sent, ['{"type":"hello"}']);
  active.onclose?.call(active as WebSocket, new CloseEvent('close', { code: 4000 }));
  assert.equal(next, undefined);
  assert.equal(client.send({ type: 'hello' }), false);
  client.close();
});
