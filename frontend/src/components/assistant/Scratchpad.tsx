import { useRef, useState, type PointerEvent } from 'react';
import { Download, Eraser, Paperclip, PenLine, Redo2, Trash2, Undo2 } from 'lucide-react';

type Point = { x: number; y: number };
type Stroke = { tool: 'ink' | 'erase' | 'clear'; points: Point[]; width: number };
interface Props {
  attach?: (jpeg: string) => void;
  replacing?: boolean;
}

/** Keep strokes in canvas coordinates, independent of zoom, viewport or pointer type. */
function segment(canvas: HTMLCanvasElement, stroke: Stroke, from: Point, to: Point) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.globalCompositeOperation = stroke.tool === 'erase' ? 'destination-out' : 'source-over';
  ctx.strokeStyle = '#163e75';
  ctx.lineCap = 'round';
  ctx.lineWidth = stroke.width;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
}

function redraw(canvas: HTMLCanvasElement, strokes: Stroke[]) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (const stroke of strokes) {
    if (stroke.tool === 'clear') ctx.clearRect(0, 0, canvas.width, canvas.height);
    else
      stroke.points.forEach((point, i) =>
        segment(canvas, stroke, stroke.points[i - 1] ?? point, point),
      );
  }
}

function snapshot(canvas: HTMLCanvasElement, format: 'image/png' | 'image/jpeg') {
  const copy = document.createElement('canvas');
  copy.width = canvas.width;
  copy.height = canvas.height;
  const ctx = copy.getContext('2d');
  if (!ctx) throw new Error('Не вдалося створити знімок.');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, copy.width, copy.height);
  ctx.drawImage(canvas, 0, 0);
  return copy.toDataURL(format, 0.85);
}

export function Scratchpad({ attach, replacing }: Props) {
  const [portrait] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 500px)').matches,
  );
  const canvas = useRef<HTMLCanvasElement>(null);
  const active = useRef<{ pointer: number; stroke: Stroke } | null>(null);
  const [erase, setErase] = useState(false);
  const [error, setError] = useState('');
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [count, setCount] = useState(0);
  const blank = !count || strokes[count - 1].tool === 'clear';
  function commit(stroke: Stroke) {
    if (stroke.tool === 'erase' && blank) return;
    const next = [...strokes.slice(0, count), stroke];
    setStrokes(next);
    setCount(next.length);
    setError('');
    if (stroke.tool === 'clear' && canvas.current) redraw(canvas.current, []);
  }
  function move(next: number) {
    if (active.current || !canvas.current || next < 0 || next > strokes.length) return;
    redraw(canvas.current, strokes.slice(0, next));
    setCount(next);
    setError('');
  }
  function track(event: PointerEvent<HTMLCanvasElement>) {
    const pen = active.current;
    if (!pen || event.pointerId !== pen.pointer) return;
    const surface = event.currentTarget;
    const box = surface.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const next = {
      x: ((event.clientX - box.left) * surface.width) / box.width,
      y: ((event.clientY - box.top) * surface.height) / box.height,
    };
    const prev = pen.stroke.points.at(-1) ?? next;
    segment(surface, pen.stroke, prev, next);
    pen.stroke.points.push(next);
  }
  function finish(event: PointerEvent<HTMLCanvasElement>) {
    const pen = active.current;
    if (!pen || pen.pointer !== event.pointerId) return;
    if (event.type === 'pointerup') track(event);
    active.current = null;
    if (pen.stroke.points.length) commit(pen.stroke);
  }
  function save(share: boolean) {
    const surface = canvas.current;
    if (!surface || active.current) return;
    setError('');
    try {
      if (share) {
        const jpeg = snapshot(surface, 'image/jpeg').split(',')[1];
        if (!jpeg || jpeg.length > 1_400_000)
          throw new Error('Знімок завеликий. Спробуйте коротший запис.');
        attach?.(jpeg);
      } else {
        const link = document.createElement('a');
        link.download = 'mogformulas-notes.png';
        link.href = snapshot(surface, 'image/png');
        link.click();
      }
    } catch (failure) {
      setError((failure as Error).message);
    }
  }

  return (
    <section className="tutor-stack">
      <div className="tutor-tools" role="group" aria-label="Письмове приладдя">
        <button className="ui-choice" aria-pressed={!erase} onClick={() => setErase(false)}>
          <PenLine size={16} />
          Ручка
        </button>
        <button className="ui-choice" aria-pressed={erase} onClick={() => setErase(true)}>
          <Eraser size={16} />
          Гумка
        </button>
        <button
          className="ui-icon-btn"
          disabled={!count}
          title="Скасувати"
          aria-label="Скасувати"
          onClick={() => move(count - 1)}
        >
          <Undo2 size={17} />
        </button>
        <button
          className="ui-icon-btn"
          disabled={count === strokes.length}
          title="Повторити"
          aria-label="Повторити"
          onClick={() => move(count + 1)}
        >
          <Redo2 size={17} />
        </button>
        <button
          className="ui-icon-btn"
          disabled={blank}
          title="Очистити аркуш"
          aria-label="Очистити аркуш"
          onClick={() => commit({ tool: 'clear', width: 0, points: [] })}
        >
          <Trash2 size={17} />
        </button>
      </div>
      <canvas
        className="tutor-paper"
        ref={canvas}
        width={portrait ? 900 : 1300}
        height={attach ? (portrait ? 1100 : 840) : portrait ? 540 : 370}
        data-erase={erase}
        aria-label="Аркуш для розв’язання від руки"
        onPointerDown={(event) => {
          if (active.current || (event.button !== 0 && event.button !== 5)) return;
          const surface = event.currentTarget;
          const rubber = erase || event.button === 5;
          active.current = {
            pointer: event.pointerId,
            stroke: {
              tool: rubber ? 'erase' : 'ink',
              points: [],
              width: ((rubber ? 22 : 2.1) * surface.width) / surface.getBoundingClientRect().width,
            },
          };
          surface.setPointerCapture(event.pointerId);
          track(event);
        }}
        onPointerMove={track}
        onPointerCancel={finish}
        onPointerUp={finish}
        onLostPointerCapture={finish}
      />
      {attach && (
        <p className="ui-label">
          Пишіть пальцем, стилусом або мишею. Аркуш залишається на пристрої до закриття помічника.
          Щоб передати копію моделі, додайте її до чату й натисніть «Надіслати».
        </p>
      )}
      {error && (
        <p role="alert" className="ui-alert p-3">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button className="ui-btn ui-btn-secondary" disabled={blank} onClick={() => save(false)}>
          <Download size={16} />
          Зберегти PNG
        </button>
        {attach && (
          <button className="ui-btn ui-btn-primary" disabled={blank} onClick={() => save(true)}>
            <Paperclip size={16} />
            {replacing ? 'Замінити вкладення' : 'Додати до чату'}
          </button>
        )}
      </div>
    </section>
  );
}
