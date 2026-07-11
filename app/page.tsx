"use client";

import { ChangeEvent, DragEvent, useMemo, useRef, useState } from "react";

type Row = Record<string, string>;
type Result = { records: Row[]; skipped: { row: number; reason: string }[]; aiUsed: boolean };

function parseCsv(text: string): { headers: string[]; rows: Row[] } {
  const cleaned = text.replace(/^\uFEFF/, ""); const cells: string[][] = [[]]; let value = "", quoted = false;
  for (let i = 0; i < cleaned.length; i++) { const c = cleaned[i], next = cleaned[i + 1];
    if (c === '"' && quoted && next === '"') { value += '"'; i++; }
    else if (c === '"') quoted = !quoted;
    else if (c === "," && !quoted) { cells[cells.length - 1].push(value.trim()); value = ""; }
    else if ((c === "\n" || c === "\r") && !quoted) { if (c === "\r" && next === "\n") i++; cells[cells.length - 1].push(value.trim()); value = ""; cells.push([]); }
    else value += c;
  }
  if (value || cells[cells.length - 1].length) cells[cells.length - 1].push(value.trim());
  const [headerRow = [], ...body] = cells.filter(r => r.some(v => v !== ""));
  const headers = headerRow.map((h, i) => h || `Column ${i + 1}`);
  return { headers, rows: body.map(row => Object.fromEntries(headers.map((h, i) => [h, row[i] || ""]))) };
}

const crmColumns = ["created_at", "name", "email", "country_code", "mobile_without_country_code", "company", "city", "state", "country", "lead_owner", "crm_status", "crm_note", "data_source", "possession_time", "description"];

export default function Home() {
  const [fileName, setFileName] = useState(""); const [csv, setCsv] = useState(""); const [headers, setHeaders] = useState<string[]>([]); const [rows, setRows] = useState<Row[]>([]);
  const [dragging, setDragging] = useState(false); const [loading, setLoading] = useState(false); const [error, setError] = useState(""); const [result, setResult] = useState<Result | null>(null); const input = useRef<HTMLInputElement>(null);
  const preview = useMemo(() => rows.slice(0, 8), [rows]);
  async function load(file?: File) { if (!file) return; if (!file.name.toLowerCase().endsWith(".csv")) { setError("Please select a valid .csv file."); return; }
    try { const text = await file.text(); const parsed = parseCsv(text); if (!parsed.headers.length || !parsed.rows.length) throw new Error("This CSV appears empty."); setFileName(file.name); setCsv(text); setHeaders(parsed.headers); setRows(parsed.rows); setResult(null); setError(""); } catch (e) { setError(e instanceof Error ? e.message : "We couldn't read that file."); }
  }
  function onDrop(e: DragEvent<HTMLDivElement>) { e.preventDefault(); setDragging(false); void load(e.dataTransfer.files[0]); }
  async function importCsv() { setLoading(true); setError(""); try { const response = await fetch("/api/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ csv }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Import failed."); setResult(data); } catch (e) { setError(e instanceof Error ? e.message : "Import failed."); } finally { setLoading(false); } }
  return <main><nav><div className="brand"><span className="mark">G</span> groweasy</div><span className="beta">SMART IMPORTER</span></nav>
    <section className="hero"><p className="eyebrow">CRM DATA, SIMPLIFIED</p><h1>Turn any CSV into<br/><em>ready-to-use leads.</em></h1><p>Upload your export. We’ll intelligently organize your lead data into the GrowEasy CRM format.</p></section>
    <section className="steps"><div className={fileName ? "done" : "active"}><b>01</b><span>Upload CSV</span></div><i/><div className={fileName && !result ? "active" : result ? "done" : ""}><b>02</b><span>Review & import</span></div><i/><div className={result ? "active" : ""}><b>03</b><span>Results</span></div></section>
    {!fileName && <section className={`dropzone ${dragging ? "over" : ""}`} onDrop={onDrop} onDragOver={e => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onClick={() => input.current?.click()}><input ref={input} type="file" accept=".csv,text/csv" onChange={(e: ChangeEvent<HTMLInputElement>) => void load(e.target.files?.[0])}/><div className="upload-icon">↑</div><h2>Drop your CSV here</h2><p>or <u>browse files</u> from your computer</p><small>CSV files only · Up to 10 MB</small></section>}
    {fileName && !result && <section className="panel"><div className="panel-top"><div><p className="eyebrow">FILE PREVIEW</p><h2>{fileName}</h2><span>{rows.length.toLocaleString()} records · {headers.length} columns</span></div><button className="text-button" onClick={() => { setFileName(""); setRows([]); }}>Replace file</button></div><div className="table-wrap"><table><thead><tr>{headers.map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{preview.map((row, i) => <tr key={i}>{headers.map(h => <td key={h}>{row[h] || <span className="empty">—</span>}</td>)}</tr>)}</tbody></table></div>{rows.length > 8 && <p className="footnote">Showing 8 of {rows.length.toLocaleString()} records</p>}<div className="import-bar"><div><b>Ready to organize your data?</b><span>AI processing starts only after you confirm.</span></div><button className="primary" onClick={() => void importCsv()} disabled={loading}>{loading ? "Mapping your leads…" : "Confirm & import →"}</button></div></section>}
    {result && <section className="panel results"><div className="success"><div>✓</div><span><p className="eyebrow">IMPORT COMPLETE</p><h2>Your leads are ready.</h2><p>{result.aiUsed ? "AI mapping applied to your uploaded columns." : "Smart field mapping applied. Add an OpenAI key for AI-assisted mapping."}</p></span></div><div className="stats"><div><b>{result.records.length}</b><span>Imported</span></div><div><b>{result.skipped.length}</b><span>Skipped</span></div><div><b>{rows.length}</b><span>Total scanned</span></div></div><div className="table-wrap"><table><thead><tr>{crmColumns.map(c => <th key={c}>{c}</th>)}</tr></thead><tbody>{result.records.slice(0, 20).map((row, i) => <tr key={i}>{crmColumns.map(c => <td key={c}>{row[c] || <span className="empty">—</span>}</td>)}</tr>)}</tbody></table></div>{result.skipped.length > 0 && <p className="warning">{result.skipped.length} row(s) skipped because they contained no email or phone number.</p>}<button className="secondary" onClick={() => { setFileName(""); setRows([]); setResult(null); }}>Import another file</button></section>}
    {error && <p className="error">{error}</p>}<footer>Built for GrowEasy · Intelligent lead import</footer>
  </main>;
}
