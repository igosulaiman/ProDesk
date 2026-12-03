import { useRef, useState } from 'preact/hooks';
import { live, newId, Note } from '../lib/model';
import { mutate, put, remove, useDoc } from '../lib/store';

export const NOTE_COLORS = ['#DCE5EF', '#C7D5E6', '#E6DECB', '#D3DCD0'];
const NOTE_W = 220;
const STEP = 0.015;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function topZ(notes: Note[]) {
  return Math.max(0, ...notes.map((n) => n.z));
}

function NoteText({ note, onFocus }: { note: Note; onFocus?: () => void }) {
  return (
    <>
      <label for={`note-${note.id}`} class="sr-only">Isi catatan</label>
      <textarea id={`note-${note.id}`} class="note-text" rows={5} value={note.text} placeholder="Tulis catatan..." onPointerDown={onFocus}
        onInput={(e) => { const text = e.currentTarget.value; mutate((d) => put(d, 'notes', { ...note, text })); }} />
    </>
  );
}

function DeleteNote({ note }: { note: Note }) {
  return (
    <button type="button" class="note-del" aria-label="Hapus catatan" onClick={() => mutate((d) => remove(d, 'notes', note.id))}>
      <svg aria-hidden="true" width="11" height="11" viewBox="0 0 12 12"><path d="M2 2l8 8M10 2L2 10" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
    </button>
  );
}

function FloatingNote({ note, all, layer }: { note: Note; all: Note[]; layer: () => HTMLElement | null }) {
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const grab = useRef<{ dx: number; dy: number; w: number; h: number; left: number; top: number } | null>(null);

  const bringFront = () => {
    if (note.z < topZ(all)) mutate((d) => put(d, 'notes', { ...note, z: topZ(all) + 1 }));
  };

  const onDown = (e: PointerEvent) => {
    const box = layer()?.getBoundingClientRect();
    if (!box) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    grab.current = { dx: e.clientX - (box.left + note.x * box.width), dy: e.clientY - (box.top + note.y * box.height), w: box.width, h: box.height, left: box.left, top: box.top };
    setDrag({ x: note.x, y: note.y });
    bringFront();
  };
  const onMove = (e: PointerEvent) => {
    const g = grab.current;
    if (!g) return;
    setDrag({
      x: clamp((e.clientX - g.left - g.dx) / g.w, 0, 1 - NOTE_W / g.w),
      y: clamp((e.clientY - g.top - g.dy) / g.h, 0, 0.97)
    });
  };
  const onUp = () => {
    if (grab.current && drag) mutate((d) => put(d, 'notes', { ...note, x: drag.x, y: drag.y, z: Math.max(note.z, topZ(all)) }));
    grab.current = null;
    setDrag(null);
  };
  const onKey = (e: KeyboardEvent) => {
    const step = ({ ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP] } as Record<string, number[]>)[e.key];
    if (!step) return;
    e.preventDefault();
    mutate((d) => put(d, 'notes', { ...note, x: clamp(note.x + step[0], 0, 0.95), y: clamp(note.y + step[1], 0, 0.97) }));
  };

  const pos = drag ?? note;
  return (
    <div class="note floating" style={{ left: `${pos.x * 100}%`, top: `${pos.y * 100}%`, zIndex: note.z + 10, background: NOTE_COLORS[note.color % NOTE_COLORS.length] }}>
      <button type="button" class="note-tape" aria-label="Geser catatan. Bisa juga pakai tombol panah."
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onKeyDown={onKey}></button>
      <DeleteNote note={note} />
      <NoteText note={note} onFocus={bringFront} />
    </div>
  );
}

// Lapisan sticky di atas area kerja, hanya untuk layar lebar.
export function NotesLayer({ layer }: { layer: () => HTMLElement | null }) {
  const doc = useDoc();
  const notes = live(doc.notes);
  return (
    <div class="notes-layer">
      {notes.map((n) => <FloatingNote key={n.id} note={n} all={notes} layer={layer} />)}
    </div>
  );
}

export function NotesPanel({ layer }: { layer: () => HTMLElement | null }) {
  const doc = useDoc();
  const panel = useRef<HTMLElement>(null);
  const notes = live(doc.notes).sort((a, b) => b.updatedAt - a.updatedAt);

  const add = () => {
    const box = layer()?.getBoundingClientRect();
    const p = panel.current?.getBoundingClientRect();
    const count = live(doc.notes).length;
    let x = 0.4;
    let y = 0.6;
    if (box && p && box.width && box.height) {
      x = clamp((p.left - box.left + 16 + (count % 5) * 30) / box.width, 0, 0.9);
      y = clamp((p.top - box.top + 56 + (count % 5) * 14) / box.height, 0, 0.95);
    }
    mutate((d) => put(d, 'notes', { id: newId('n'), text: '', color: count % NOTE_COLORS.length, x, y, z: topZ(live(d.notes)) + 1, updatedAt: 0 }));
  };

  return (
    <section class="panel notes-panel" ref={panel} aria-labelledby="notes-h">
      <div class="panel-head">
        <div>
          <h2 id="notes-h">Papan catatan</h2>
          <p class="muted small wide-only">Geser lewat pita di atas catatan. Boleh ditumpuk.</p>
        </div>
        <button type="button" class="btn small-btn" onClick={add}>+ sticky</button>
      </div>
      <div class="notes-grid narrow-only">
        {notes.map((n) => (
          <div class="note" style={{ background: NOTE_COLORS[n.color % NOTE_COLORS.length] }}>
            <DeleteNote note={n} />
            <NoteText note={n} />
          </div>
        ))}
        {!notes.length && <p class="muted small">Belum ada catatan tempel.</p>}
      </div>
    </section>
  );
}
