import { describe, expect, it } from "vitest";
import {
  MAX_UPLOAD_BYTES,
  buildDriveFileName,
  extractDriveFileIdFromUrl,
  parseAttachments,
  serializeAttachments,
  validateUploadMeta,
} from "../upload-validation";

describe("validateUploadMeta", () => {
  it("accepts valid document and image types within 5 MB", () => {
    const cases = [
      { name: "mock-dashboard.pdf", size: 1024, mimeType: "application/pdf" },
      { name: "DATA_REKAP.XLSX", size: 2048, mimeType: "" },
      {
        name: "screenshot.png",
        size: MAX_UPLOAD_BYTES,
        mimeType: "image/png",
      },
      { name: "bundle.zip", size: 512, mimeType: "application/octet-stream" },
    ];

    for (const item of cases) {
      const res = validateUploadMeta(item);
      expect(res.ok).toBe(true);
    }
  });

  it("rejects empty files and files exceeding 5 MB", () => {
    const emptyRes = validateUploadMeta({ name: "empty.pdf", size: 0 });
    expect(emptyRes.ok).toBe(false);

    const tooBigRes = validateUploadMeta({
      name: "huge.pdf",
      size: MAX_UPLOAD_BYTES + 1,
    });
    expect(tooBigRes.ok).toBe(false);
  });

  it("rejects disallowed extensions, missing extensions, and double extensions", () => {
    for (const name of ["script.exe", "run.sh", "page.html", "noext", "report.pdf.exe"]) {
      const res = validateUploadMeta({ name, size: 100 });
      expect(res.ok).toBe(false);
    }
  });

  it("rejects blocked executable MIME types even when extension is allowed", () => {
    const htmlAsPdf = validateUploadMeta({
      name: "fake.pdf",
      size: 120,
      mimeType: "text/html; charset=utf-8",
    });
    expect(htmlAsPdf.ok).toBe(false);

    const exeAsZip = validateUploadMeta({
      name: "fake.zip",
      size: 120,
      mimeType: "application/x-msdownload",
    });
    expect(exeAsZip.ok).toBe(false);
  });
});

describe("buildDriveFileName", () => {
  it("formats WIB timestamp prefix and sanitizes filename", () => {
    // 2026-12-15T01:30:05.000Z => 2026-12-15 08:30:05 WIB
    const fixedDate = new Date("2026-12-15T01:30:05.000Z");
    const result = buildDriveFileName("Laporan Akhir (Q4) 2026.PDF", fixedDate);
    expect(result).toBe("20261215-083005_Laporan_Akhir_Q4_2026.pdf");
  });

  it("strips path traversal and truncates overly long stems", () => {
    const fixedDate = new Date("2026-12-15T01:30:05.000Z");
    expect(buildDriveFileName("../../etc/passwd.pdf", fixedDate)).toBe(
      "20261215-083005_passwd.pdf"
    );

    const longName = `${"a".repeat(150)}.xlsx`;
    const built = buildDriveFileName(longName, fixedDate);
    expect(built.endsWith(".xlsx")).toBe(true);
    expect(built.length).toBeLessThanOrEqual("20261215-083005_".length + 100 + ".xlsx".length);
  });
});

describe("extractDriveFileIdFromUrl", () => {
  it("extracts fileId from standard Google Drive and Docs URLs", () => {
    expect(
      extractDriveFileIdFromUrl("https://drive.google.com/file/d/1AbC_dEf23456-xyz/view?usp=drivesdk")
    ).toBe("1AbC_dEf23456-xyz");
    expect(
      extractDriveFileIdFromUrl("https://drive.google.com/open?id=1AbC_dEf23456-xyz")
    ).toBe("1AbC_dEf23456-xyz");
    expect(
      extractDriveFileIdFromUrl(
        "https://docs.google.com/spreadsheets/d/1XlsxFileId_999/edit?usp=drivesdk&rtpof=true&sd=true"
      )
    ).toBe("1XlsxFileId_999");
    expect(
      extractDriveFileIdFromUrl("https://docs.google.com/document/d/1DocxFileId_888/edit")
    ).toBe("1DocxFileId_888");
    expect(
      extractDriveFileIdFromUrl("https://docs.google.com/presentation/d/1PptxFileId_777/edit")
    ).toBe("1PptxFileId_777");
  });

  it("returns null for non-Drive or invalid URLs", () => {
    expect(extractDriveFileIdFromUrl("")).toBeNull();
    expect(extractDriveFileIdFromUrl("https://example.com/file/d/123")).toBeNull();
    expect(extractDriveFileIdFromUrl("/api/uploads/test.pdf")).toBeNull();
  });
});

describe("parseAttachments & serializeAttachments", () => {
  it("parses single legacy attachment and multiple newline-separated attachments", () => {
    expect(parseAttachments("", "")).toEqual([]);
    expect(parseAttachments("https://drive.google.com/file/d/abc/view", "")).toEqual([
      { url: "https://drive.google.com/file/d/abc/view", name: "Lihat Lampiran" },
    ]);
    expect(
      parseAttachments(
        "https://drive.google.com/file/d/111/view\nhttps://drive.google.com/file/d/222/view",
        "satu.pdf"
      )
    ).toEqual([
      { url: "https://drive.google.com/file/d/111/view", name: "satu.pdf" },
      { url: "https://drive.google.com/file/d/222/view", name: "Lampiran 2" },
    ]);
  });

  it("serializes and deduplicates attachment items", () => {
    const res = serializeAttachments([
      { url: " https://drive.google.com/file/d/111/view ", name: "a.pdf" },
      { url: "https://drive.google.com/file/d/111/view", name: "duplicate.pdf" },
      { url: "https://drive.google.com/file/d/222/view", name: "" },
      { url: "  ", name: "empty" },
    ]);

    expect(res).toEqual({
      attachment_url:
        "https://drive.google.com/file/d/111/view\nhttps://drive.google.com/file/d/222/view",
      attachment_name: "a.pdf\nLampiran",
    });
  });
});
