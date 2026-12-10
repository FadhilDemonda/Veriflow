import fs from "fs/promises";
import path from "path";
import zlib from "zlib";
import { DEFAULT_UNIT_OPTIONS } from "./form-templates";

const EXCEL_PATH = path.join(process.cwd(), "data", "Form Permintaan DTO dan UAT.xlsx");

function extractZipEntries(buf: Buffer): Map<string, Buffer> {
  const entries = new Map<string, Buffer>();
  // Find End of Central Directory (signature 0x06054b50)
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65558); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) return entries;

  const cdCount = buf.readUInt16LE(eocdOffset + 10);
  let cdOffset = buf.readUInt32LE(eocdOffset + 16);

  for (let i = 0; i < cdCount; i++) {
    if (cdOffset + 46 > buf.length || buf.readUInt32LE(cdOffset) !== 0x02014b50) break;
    const compression = buf.readUInt16LE(cdOffset + 10);
    const compSize = buf.readUInt32LE(cdOffset + 20);
    const nameLen = buf.readUInt16LE(cdOffset + 28);
    const extraLen = buf.readUInt16LE(cdOffset + 30);
    const commentLen = buf.readUInt16LE(cdOffset + 32);
    const localHeaderOffset = buf.readUInt32LE(cdOffset + 42);
    const name = buf.toString("utf-8", cdOffset + 46, cdOffset + 46 + nameLen);

    cdOffset += 46 + nameLen + extraLen + commentLen;

    if (localHeaderOffset + 30 > buf.length) continue;
    const localNameLen = buf.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const rawData = buf.subarray(dataStart, dataStart + compSize);

    try {
      if (compression === 0) entries.set(name, rawData);
      else if (compression === 8) entries.set(name, zlib.inflateRawSync(rawData));
    } catch {
      /* ignore corrupt entry */
    }
  }
  return entries;
}

function decodeXmlEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function parseSharedStrings(xml: string): string[] {
  const result: string[] = [];
  const siRegex = /<si[^>]*>([\s\S]*?)<\/si>/g;
  let m: RegExpExecArray | null;
  while ((m = siRegex.exec(xml)) !== null) {
    const tRegex = /<t[^>]*>([\s\S]*?)<\/t>/g;
    let tMatch: RegExpExecArray | null;
    let combined = "";
    while ((tMatch = tRegex.exec(m[1])) !== null) {
      combined += decodeXmlEntities(tMatch[1]);
    }
    result.push(combined);
  }
  return result;
}

/**
 * Reads unit options from the "Unit" sheet in data/Form Permintaan DTO dan UAT.xlsx
 * if that sheet exists; otherwise returns DEFAULT_UNIT_OPTIONS.
 */
export async function getUnitOptionsFromExcel(): Promise<string[]> {
  try {
    const buf = await fs.readFile(EXCEL_PATH);
    const entries = extractZipEntries(buf);
    const workbookXml = entries.get("xl/workbook.xml")?.toString("utf-8");
    const relsXml = entries.get("xl/_rels/workbook.xml.rels")?.toString("utf-8");
    if (!workbookXml || !relsXml) return DEFAULT_UNIT_OPTIONS;

    const sheetMatch = /<sheet[^>]*name="Unit"[^>]*r:id="([^"]+)"/i.exec(workbookXml);
    if (!sheetMatch) return DEFAULT_UNIT_OPTIONS;

    const rid = sheetMatch[1];
    const relMatch = new RegExp(`<Relationship[^>]*Id="${rid}"[^>]*Target="([^"]+)"`).exec(relsXml);
    if (!relMatch) return DEFAULT_UNIT_OPTIONS;

    const target = relMatch[1].replace(/^\/+/, "");
    const sheetPath = target.startsWith("xl/") ? target : `xl/${target}`;
    const sheetXml = entries.get(sheetPath)?.toString("utf-8");
    if (!sheetXml) return DEFAULT_UNIT_OPTIONS;

    const ssXml = entries.get("xl/sharedStrings.xml")?.toString("utf-8") ?? "";
    const sharedStrings = ssXml ? parseSharedStrings(ssXml) : [];

    const values: string[] = [];
    const cellRegex = /<c\b([^>]*)>([\s\S]*?)<\/c>/g;
    let cm: RegExpExecArray | null;
    while ((cm = cellRegex.exec(sheetXml)) !== null) {
      const attrs = cm[1];
      const inner = cm[2];
      const refMatch = /r="([A-Z]+)(\d+)"/.exec(attrs);
      if (!refMatch) continue;
      const col = refMatch[1];
      const rowNum = Number.parseInt(refMatch[2], 10);
      if (col !== "A") continue;

      const typeMatch = /t="([^"]+)"/.exec(attrs);
      const cellType = typeMatch?.[1] ?? "";
      const vMatch = /<v>([\s\S]*?)<\/v>/.exec(inner);
      let text = "";
      if (vMatch) {
        const rawVal = vMatch[1];
        text =
          cellType === "s" ? sharedStrings[Number.parseInt(rawVal, 10)] ?? "" : decodeXmlEntities(rawVal);
      } else {
        const isMatch = /<t[^>]*>([\s\S]*?)<\/t>/.exec(inner);
        if (isMatch) text = decodeXmlEntities(isMatch[1]);
      }
      const trimmed = text.trim();
      if (!trimmed) continue;
      if (rowNum === 1 && /^(no|unit|nama unit|unit \/ instalasi|daftar unit)$/i.test(trimmed)) {
        continue;
      }
      values.push(trimmed);
    }

    return values.length > 0 ? Array.from(new Set(values)) : DEFAULT_UNIT_OPTIONS;
  } catch {
    return DEFAULT_UNIT_OPTIONS;
  }
}
