import { readFileSync } from "node:fs";
import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";
import { requireStaff } from "@/server/auth";
import { handleRouteError } from "@/server/http";

export const dynamic = "force-dynamic";

function readJson(file: string): unknown {
  try {
    return JSON.parse(readFileSync(path.join(process.cwd(), "artifacts", "evaluation", file), "utf8"));
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  try {
    await requireStaff(request);
    return NextResponse.json({
      ok: true,
      metrics: readJson("classification_metrics.json"),
      report: readJson("benchmark_report.json"),
      history: readJson("model_history.json"),
    });
  } catch (e) {
    return handleRouteError(e);
  }
}
