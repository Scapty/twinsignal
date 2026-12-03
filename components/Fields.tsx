"use client";
import { useEffect, useState } from "react";
import { MONTHS, SIGNS } from "@/lib/types";

const YEARS = Array.from({ length: 21 }, (_, i) => 2026 - i);

export function Pick({ id, value, onChange, options, placeholder, required }: {
  id?: string; value: string; onChange: (v: string) => void; options: readonly (string | number)[]; placeholder: string; required?: boolean;
}) {
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)} required={required} className={value ? "" : "empty"} aria-label={placeholder}>
      <option value="">{placeholder}</option>
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}

export const SignPick = (p: { id: string; value: string; onChange: (v: string) => void }) =>
  <Pick {...p} options={SIGNS} placeholder="Choose" required />;

/** Month + year of joining Spotify. Month is stored as "1".."12". */
export function Joined({ month, year, onMonth, onYear }: { month: string; year: string; onMonth: (v: string) => void; onYear: (v: string) => void }) {
  return (
    <div className="pair">
      <Pick value={month ? MONTHS[Number(month) - 1] : ""} onChange={(v) => onMonth(v ? String(MONTHS.indexOf(v as (typeof MONTHS)[number]) + 1) : "")} options={MONTHS} placeholder="Month" />
      <Pick value={year} onChange={onYear} options={YEARS} placeholder="Year" />
    </div>
  );
}

export type CityChoice = { name: string; cc: string };

/** Autocomplete over the big-city list: a card only ever names a big city nearby. */
export function CityField({ value, onPick }: { value: CityChoice | null; onPick: (c: CityChoice | null) => void }) {
  const [q, setQ] = useState(value ? `${value.name}, ${value.cc}` : "");
  const [list, setList] = useState<CityChoice[]>([]);
  useEffect(() => {
    if (value || q.trim().length < 2) return setList([]);
    const ctl = new AbortController();
    fetch(`/api/cities?q=${encodeURIComponent(q)}`, { signal: ctl.signal }).then((r) => r.json()).then(setList).catch(() => {});
    return () => ctl.abort();
  }, [q, value]);
  return (
    <>
      <input id="self-city" value={q} autoComplete="off" placeholder="Start typing" required
        onChange={(e) => { setQ(e.target.value); onPick(null); }} />
      {list.length > 0 && (
        <ul className="suggest">
          {list.map((c) => (
            <li key={c.name + c.cc}>
              <button type="button" onClick={() => { onPick(c); setQ(`${c.name}, ${c.cc}`); setList([]); }}>{c.name}, {c.cc}</button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
