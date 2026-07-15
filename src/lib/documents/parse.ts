import mammoth from "mammoth";
import { PDFParse } from "pdf-parse";

type MammothMarkdown = {
  convertToMarkdown: (input: {
    buffer: Buffer;
  }) => Promise<{ value: string }>;
};

export async function fileToMarkdown(
  buffer: Buffer,
  filename: string,
): Promise<string> {
  const lower = filename.toLowerCase();

  if (lower.endsWith(".docx") || lower.endsWith(".doc")) {
    const api = mammoth as unknown as MammothMarkdown;
    if (typeof api.convertToMarkdown === "function") {
      const result = await api.convertToMarkdown({ buffer });
      return result.value?.trim() || "(boş doküman)";
    }
    const result = await mammoth.extractRawText({ buffer });
    return result.value?.trim() || "(boş doküman)";
  }

  if (lower.endsWith(".pdf")) {
    try {
      const parser = new PDFParse({ data: buffer });
      const result = await parser.getText();
      return result.text?.trim() || "(boş PDF)";
    } catch (err) {
      console.error("pdf-parse error", err);
      return "(PDF ayrıştırılamadı)";
    }
  }

  if (lower.endsWith(".md") || lower.endsWith(".txt")) {
    return buffer.toString("utf8");
  }

  throw new Error(
    "Desteklenmeyen format. Yalnızca PDF, DOCX veya DOC yükleyebilirsiniz.",
  );
}
