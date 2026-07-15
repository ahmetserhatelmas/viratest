import mammoth from "mammoth";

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
    try {
      const api = mammoth as unknown as MammothMarkdown;
      if (typeof api.convertToMarkdown === "function") {
        const result = await api.convertToMarkdown({ buffer });
        return result.value?.trim() || "(boş doküman)";
      }
      const result = await mammoth.extractRawText({ buffer });
      return result.value?.trim() || "(boş doküman)";
    } catch (err) {
      console.error("docx parse error", err);
      throw new Error(
        "DOCX okunamadı. Dosyayı yeniden kaydedip tekrar deneyin.",
      );
    }
  }

  if (lower.endsWith(".pdf")) {
    try {
      const { PDFParse } = await import("pdf-parse");
      const parser = new PDFParse({ data: buffer });
      const result = await parser.getText();
      return result.text?.trim() || "(boş PDF)";
    } catch (err) {
      console.error("pdf-parse error", err);
      return "(PDF ayrıştırılamadı — metin çıkarılamadı)";
    }
  }

  if (lower.endsWith(".md") || lower.endsWith(".txt")) {
    return buffer.toString("utf8");
  }

  throw new Error(
    "Desteklenmeyen format. Yalnızca PDF, DOCX veya DOC yükleyebilirsiniz.",
  );
}
