import { NextResponse } from "next/server";
import { RULES } from "@/lib/compat";
import { RULE_GROUP_LABELS } from "@/lib/compat/types";

/** GET /api/rules — the compatibility rules the engine runs (static). */
export function GET() {
  return NextResponse.json({
    rules: RULES.map((r) => ({ id: r.id, group: r.group, groupLabel: RULE_GROUP_LABELS[r.group], title: r.title, description: r.description })),
  });
}
