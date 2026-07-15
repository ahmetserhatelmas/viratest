import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import * as XLSX from "xlsx";
import { EXCEL_REQUIRED_COLUMNS, type ProcessName } from "@/lib/types";

/** Download platform+process specific Excel template */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const process = (searchParams.get("process") || "Incident") as ProcessName;
  const platform = searchParams.get("platform") || "ServiceNow";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sample = [
    {
      Ticket_ID: "INC0001001",
      Priority: "P1",
      Created_Date: "2026-01-10T08:00:00Z",
      Resolved_Date: "2026-01-10T14:30:00Z",
      Assignment_Group: "Network Ops",
      SLA_Status: "Met",
      Platform: platform,
      Process: process,
    },
    {
      Ticket_ID: "INC0001002",
      Priority: "P1",
      Created_Date: "2026-01-11T09:00:00Z",
      Resolved_Date: "2026-01-11T15:00:00Z",
      Assignment_Group: "",
      SLA_Status: "Met",
      Platform: platform,
      Process: process,
    },
  ];

  const ws = XLSX.utils.json_to_sheet(sample, {
    header: [...EXCEL_REQUIRED_COLUMNS, "Platform", "Process"],
  });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Tickets");
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

  return new NextResponse(buf, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="vira-${platform}-${process}-template.xlsx"`,
    },
  });
}
