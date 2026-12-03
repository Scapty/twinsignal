"use client";
import { useEffect, useRef, useState } from "react";

type Slot = "card" | "link";
const SLOTS: { id: Slot; title: string; hint: string; optional?: boolean }[] = [
  { id: "card", title: "Your twin’s card", hint: "The screen that starts with “Your audio twin is close to”" },
  { id: "link", title: "How you’re connected", hint: "The screen with the two artists and your shared genre", optional: true },
];

/** The two-box screenshot picker. Hands the chosen files back; reading happens in the caller. */
export default function Upload({ open, reading, onClose, onRead, onManual }: {
  open: boolean; reading: boolean; onClose: () => void; onRead: (files: File[]) => void; onManual: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [files, setFiles] = useState<Partial<Record<Slot, File>>>({});
  const [previews, setPreviews] = useState<Partial<Record<Slot, string>>>({});
  const [over, setOver] = useState<Slot | null>(null);

  useEffect(() => {
    const d = dialog.current!;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  // Thumbnails are local object URLs: nothing leaves the device.
  useEffect(() => {
    const urls: Partial<Record<Slot, string>> = {};
    for (const s of ["card", "link"] as Slot[]) if (files[s]) urls[s] = URL.createObjectURL(files[s]!);
    setPreviews(urls);
    return () => Object.values(urls).forEach((u) => URL.revokeObjectURL(u!));
  }, [files]);

  // Picking two images at once fills both boxes. Which is which does not matter: we tell them apart by their text.
  const put = (slot: Slot, list: FileList | null) => {
    const picked = Array.from(list ?? []).filter((f) => f.type.startsWith("image/"));
    if (!picked.length) return;
    const other: Slot = slot === "card" ? "link" : "card";
    setFiles((p) => ({ ...p, [slot]: picked[0], ...(picked[1] ? { [other]: picked[1] } : {}) }));
  };
  const chosen = [files.card, files.link].filter(Boolean) as File[];

  return (
    <dialog ref={dialog} className="sheet" onClose={onClose} onClick={(e) => e.target === dialog.current && onClose()}>
      <div className="sheet-in">
        <div className="sheet-head">
          <h2>Add your <em>screenshots</em></h2>
          <button className="x" onClick={onClose} aria-label="Close">×</button>
        </div>
        <p className="note" style={{ marginTop: 8 }}>Both are in your Wrapped, one after the other. They are read on your device and never uploaded.</p>
        <div className="slots">
          {SLOTS.map((s, i) => (
            <label key={s.id} className={`slot${files[s.id] ? " full" : ""}${over === s.id ? " over" : ""}`}
              onDragOver={(e) => { e.preventDefault(); setOver(s.id); }} onDragLeave={() => setOver(null)}
              onDrop={(e) => { e.preventDefault(); setOver(null); put(s.id, e.dataTransfer.files); }}>
              <input type="file" accept="image/*" multiple hidden onChange={(e) => put(s.id, e.target.files)} />
              {previews[s.id]
                ? <img src={previews[s.id]} alt="" />
                : <span className="plus" aria-hidden="true">+</span>}
              <span className="slot-n">{files[s.id] ? "✓ Added" : `${i + 1}${s.optional ? " · optional" : ""}`}</span>
              <strong>{s.title}</strong>
              <span className="slot-hint">{files[s.id] ? "Tap to change" : s.hint}</span>
            </label>
          ))}
        </div>
        <div className="actions">
          <button className="btn" disabled={!chosen.length || reading} onClick={() => onRead(chosen)}>
            {reading ? <><span className="spin" />Reading</> : "Read my screenshots"}
          </button>
          <button className="link" onClick={onManual}>or type it in</button>
        </div>
      </div>
    </dialog>
  );
}
