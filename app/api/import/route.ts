import { NextResponse } from "next/server";

type Row = Record<string, string>;
const fields = ["created_at", "name", "email", "country_code", "mobile_without_country_code", "company", "city", "state", "country", "lead_owner", "crm_status", "crm_note", "data_source", "possession_time", "description"];

function parseCsv(text: string): Row[] {
  const grid: string[][] = [[]]; let value = "", quoted = false;
  for (let i = 0; i < text.length; i++) { const c = text[i], n = text[i + 1];
    if (c === '"' && quoted && n === '"') { value += '"'; i++; } else if (c === '"') quoted = !quoted;
    else if (c === ',' && !quoted) { grid.at(-1)!.push(value.trim()); value = ""; }
    else if ((c === '\n' || c === '\r') && !quoted) { if (c === '\r' && n === '\n') i++; grid.at(-1)!.push(value.trim()); value = ""; grid.push([]); } else value += c;
  }
  if (value || grid.at(-1)!.length) grid.at(-1)!.push(value.trim());
  const [heads = [], ...body] = grid.filter(r => r.some(Boolean));
  return body.map(r => Object.fromEntries(heads.map((h, i) => [h, r[i] || ""])));
}
function normalizeKey(key: string) { return key.toLowerCase().replace(/[^a-z0-9]/g, ""); }
function phone(raw: string) { const digits = raw.replace(/[^\d+]/g, ""); if (!digits) return ["", ""]; if (digits.startsWith("+")) { const match = digits.match(/^(\+\d{1,3})(\d{6,})$/); if (match) return [match[1], match[2]]; } if (digits.length === 10) return ["+91", digits]; if (digits.length > 10) return ["+" + digits.slice(0, digits.length - 10), digits.slice(-10)]; return ["", digits]; }
function value(row: Row, aliases: string[]) { const entry = Object.entries(row).find(([key]) => aliases.some(a => normalizeKey(key).includes(a))); return entry?.[1]?.trim() || ""; }
function mapRow(row: Row): Row {
  const notes: string[] = []; const emailValue = value(row, ["email", "mail"]); const emails = emailValue.match(/[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}/g) || [];
  const rawPhone = value(row, ["mobile", "phone", "contact", "whatsapp", "telephone"]); const phones = rawPhone.split(/[;,/|]/).map(x => x.trim()).filter(Boolean); const [countryCode, mobile] = phone(phones[0] || "");
  if (emails.length > 1) notes.push(`Additional emails: ${emails.slice(1).join(", ")}`); if (phones.length > 1) notes.push(`Additional phones: ${phones.slice(1).join(", ")}`);
  const extraNotes = value(row, ["remark", "comment", "note", "followup", "message"]); if (extraNotes) notes.push(extraNotes);
  const statusRaw = value(row, ["status", "stage", "disposition"]).toLowerCase(); let crm_status = "";
  if (/sale|closed|won|converted/.test(statusRaw)) crm_status = "SALE_DONE"; else if (/not.?interest|bad|invalid|lost|reject/.test(statusRaw)) crm_status = "BAD_LEAD"; else if (/connect|busy|call.?back|unreach/.test(statusRaw)) crm_status = "DID_NOT_CONNECT"; else if (statusRaw) crm_status = "GOOD_LEAD_FOLLOW_UP";
  const sourceRaw = value(row, ["source", "campaign", "project"]).toLowerCase(); const source = ["leads_on_demand", "meridian_tower", "eden_park", "varah_swamy", "sarjapur_plots"].find(x => sourceRaw.includes(x.replace(/_/g, " ")) || sourceRaw.includes(x)) || "";
  const created = value(row, ["created", "date", "timestamp"]); const name = value(row, ["fullname", "name", "customer", "prospect", "lead"]);
  return { created_at: created && !Number.isNaN(Date.parse(created)) ? new Date(created).toISOString() : "", name, email: emails[0] || emailValue, country_code: countryCode, mobile_without_country_code: mobile, company: value(row, ["company", "organization", "business"]), city: value(row, ["city", "town"]), state: value(row, ["state", "province", "region"]), country: value(row, ["country", "nation"]), lead_owner: value(row, ["owner", "assigned", "agent"]), crm_status, crm_note: notes.join(" | "), data_source: source, possession_time: value(row, ["possession", "movein"]), description: value(row, ["description", "requirement", "details", "interest"]) };
}

export async function POST(request: Request) {
  try { const { csv } = await request.json(); if (typeof csv !== "string" || !csv.trim()) return NextResponse.json({ error: "A CSV file is required." }, { status: 400 });
    const input = parseCsv(csv); if (!input.length) return NextResponse.json({ error: "No records found in CSV." }, { status: 400 });
    const records: Row[] = [], skipped: { row: number; reason: string }[] = [];
    input.forEach((row, index) => { const mapped = mapRow(row); if (!mapped.email && !mapped.mobile_without_country_code) skipped.push({ row: index + 2, reason: "No email or mobile number" }); else records.push(mapped); });
    return NextResponse.json({ records, skipped, aiUsed: false, fields });
  } catch { return NextResponse.json({ error: "Unable to process this CSV." }, { status: 500 }); }
}
