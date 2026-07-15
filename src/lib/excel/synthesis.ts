import * as XLSX from "xlsx";
import {
  EXCEL_REQUIRED_COLUMNS,
  MAX_EXCEL_ROWS,
  type DataQualityResult,
  type SynthesisResult,
} from "@/lib/types";

export interface ParsedExcel {
  rows: Record<string, unknown>[];
  columns: string[];
}

export function parseExcel(buffer: Buffer): ParsedExcel {
  const workbook = XLSX.read(buffer, { type: "buffer", cellDates: true });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: "",
  });
  const columns =
    rows.length > 0 ? Object.keys(rows[0]) : EXCEL_REQUIRED_COLUMNS.slice();

  if (rows.length > MAX_EXCEL_ROWS) {
    throw new Error(
      `MVP kapsamında maksimum ${MAX_EXCEL_ROWS.toLocaleString("tr-TR")} satırlık veri işlenebilir. Lütfen dosyanızı daraltın veya Enterprise Tier için Vira Services ile iletişime geçin.`,
    );
  }

  return { rows, columns };
}

export function validateExcelColumns(columns: string[]): string[] {
  const normalized = new Set(columns.map((c) => c.trim()));
  return EXCEL_REQUIRED_COLUMNS.filter((c) => !normalized.has(c));
}

function hoursBetween(a: unknown, b: unknown): number | null {
  const da = a instanceof Date ? a : new Date(String(a));
  const db = b instanceof Date ? b : new Date(String(b));
  if (Number.isNaN(da.getTime()) || Number.isNaN(db.getTime())) return null;
  return (db.getTime() - da.getTime()) / (1000 * 60 * 60);
}

const DEFAULT_SLA_HOURS: Record<string, number> = {
  P1: 4,
  P2: 8,
  P3: 24,
  P4: 72,
};

export function computeDataQuality(
  rows: Record<string, unknown>[],
): DataQualityResult {
  const n = Math.max(rows.length, 1);
  let staticOk = 0;
  let volumeOk = 0;
  let perfOk = 0;
  const issues: DataQualityResult["issues"] = [];
  let dateLogicFails = 0;

  for (const row of rows) {
    if (row.Ticket_ID && row.Priority && row.Assignment_Group) staticOk++;
    if (row.Created_Date && row.Resolved_Date) volumeOk++;
    if (row.SLA_Status && row.Priority) perfOk++;

    const h = hoursBetween(row.Created_Date, row.Resolved_Date);
    if (h !== null && h < 0) dateLogicFails++;
  }

  const static_fill_pct = Math.round((staticOk / n) * 100);
  const volume_fill_pct = Math.round((volumeOk / n) * 100);
  const performance_fill_pct = Math.round((perfOk / n) * 100);
  const overall_score = Math.round(
    (static_fill_pct + volume_fill_pct + performance_fill_pct) / 3,
  );

  if (static_fill_pct < 90) {
    issues.push({
      severity: "yellow",
      category: "Static Data",
      title: "Statik alan doluluk oranı düşük",
      description: `Ticket_ID / Priority / Assignment_Group doluluk oranı %${static_fill_pct}.`,
      doc_url:
        "https://www.servicenow.com/docs/bundle/yokohama-it-service-management/page/product/incident-management/concept/c_IncidentManagement.html",
    });
  }
  if (volume_fill_pct < 90) {
    issues.push({
      severity: "yellow",
      category: "Volume",
      title: "Tarih alanları eksik",
      description: `Created_Date / Resolved_Date doluluk oranı %${volume_fill_pct}.`,
    });
  }
  if (performance_fill_pct < 90) {
    issues.push({
      severity: "red",
      category: "Performance",
      title: "SLA durumu eksik",
      description: `SLA_Status doluluk oranı %${performance_fill_pct}.`,
    });
  }
  if (dateLogicFails > 0) {
    issues.push({
      severity: "red",
      category: "Volume",
      title: "Tarihsel tutarsızlık",
      description: `${dateLogicFails} kayıtta çözüm tarihi açılış tarihinden önce.`,
    });
  }

  return {
    overall_score,
    static_fill_pct,
    volume_fill_pct,
    performance_fill_pct,
    issues,
  };
}

export function runSynthesis(
  rows: Record<string, unknown>[],
  slaHours: Record<string, number> = DEFAULT_SLA_HOURS,
): SynthesisResult {
  const leakage: SynthesisResult["sla_leakage"] = [];
  let unassigned = 0;

  for (const row of rows) {
    const priority = String(row.Priority || "").toUpperCase();
    const expected = slaHours[priority] ?? 24;
    const actual = hoursBetween(row.Created_Date, row.Resolved_Date);
    const slaStatus = String(row.SLA_Status || "");

    if (
      actual !== null &&
      actual > expected &&
      /met|uyumlu|başarılı/i.test(slaStatus)
    ) {
      leakage.push({
        ticket_id: String(row.Ticket_ID || "?"),
        priority,
        expected_hours: expected,
        actual_hours: Math.round(actual * 10) / 10,
        sla_status: slaStatus,
      });
    }

    const group = String(row.Assignment_Group || "").trim();
    if (!group) unassigned++;
  }

  const percentage =
    rows.length === 0 ? 0 : Math.round((unassigned / rows.length) * 100);

  return {
    sla_leakage: leakage.slice(0, 100),
    unassigned_effort: {
      count: unassigned,
      percentage,
      critical: percentage > 5 || unassigned > 10,
    },
    summary: `SLA sızıntısı: ${leakage.length} kayıt. Sahipsiz efor: ${unassigned} (${percentage}%).`,
  };
}
