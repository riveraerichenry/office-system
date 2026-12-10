
import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";

function errorResponse(message: string, status = 400) {
  return NextResponse.json(
    { success: false, message },
    { status }
  );
}

function isValidUUID(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

const VALID_LINE_TYPES = [
  "personnel_services",
  "maintenance_and_other_operating_expenses",
  "capital_outlay",
  "trust_liability",
  "other",
];

// =====================================================
// GET: Retrieve reporting lines
// =====================================================

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;

    const includeInactive =
      params.get("include_inactive") === "true";

    const functionId = params.get("function_id");

    if (functionId && !isValidUUID(functionId)) {
      return errorResponse("Invalid function ID.");
    }

    const result = await pool.query(
      `
      SELECT
        rl.id,
        rl.function_id,
        rl.parent_id,
        rl.office_id,
        rl.line_code,
        rl.line_name,
        rl.line_type,
        rl.sort_order,
        rl.is_active,
        rl.created_at,
        rl.updated_at,

        f.function_code,
        f.function_name,

        s.sector_code,
        s.sector_name,

        parent.line_name AS parent_line_name

      FROM public.soe_reporting_lines rl

      INNER JOIN public.soe_functions f
        ON f.id = rl.function_id

      INNER JOIN public.soe_sectors s
        ON s.id = f.sector_id

      LEFT JOIN public.soe_reporting_lines parent
        ON parent.id = rl.parent_id

      WHERE
        ($1::BOOLEAN = TRUE OR rl.is_active = TRUE)
        AND ($2::UUID IS NULL OR rl.function_id = $2)

      ORDER BY
        s.sort_order,
        f.sort_order,
        rl.sort_order,
        rl.line_code NULLS LAST,
        rl.line_name
      `,
      [includeInactive, functionId || null]
    );

    return NextResponse.json({
      success: true,
      count: result.rowCount ?? 0,
      data: result.rows,
    });
  } catch (error) {
    console.error("GET SOE Reporting Lines Error:", error);

    return errorResponse(
      "Failed to retrieve SOE reporting lines.",
      500
    );
  }
}

// =====================================================
// POST: Create reporting line
// =====================================================

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const functionId = String(
      body.function_id ?? ""
    ).trim();

    const parentId =
      String(body.parent_id ?? "").trim() || null;

    const officeId =
      String(body.office_id ?? "").trim() || null;

    const lineCode =
      String(body.line_code ?? "").trim() || null;

    const lineName = String(
      body.line_name ?? ""
    ).trim();

    const lineType = String(
      body.line_type ?? "other"
    ).trim();

    const sortOrder = Number(body.sort_order ?? 0);
    const isActive = body.is_active !== false;

    if (!isValidUUID(functionId)) {
      return errorResponse(
        "Please select a valid function."
      );
    }

    if (parentId && !isValidUUID(parentId)) {
      return errorResponse("Invalid parent reporting line.");
    }

    if (officeId && !isValidUUID(officeId)) {
      return errorResponse("Invalid office ID.");
    }

    if (!lineName) {
      return errorResponse("Reporting line name is required.");
    }

    if (!VALID_LINE_TYPES.includes(lineType)) {
      return errorResponse("Invalid reporting line type.");
    }

    if (!Number.isInteger(sortOrder) || sortOrder < 0) {
      return errorResponse("Invalid sort order.");
    }

    const functionResult = await pool.query(
      `
      SELECT id
      FROM public.soe_functions
      WHERE id = $1
        AND is_active = TRUE
      `,
      [functionId]
    );

    if (!functionResult.rowCount) {
      return errorResponse(
        "Selected function does not exist or is inactive.",
        404
      );
    }

    if (parentId) {
      const parentResult = await pool.query(
        `
        SELECT id
        FROM public.soe_reporting_lines
        WHERE id = $1
          AND function_id = $2
          AND is_active = TRUE
        `,
        [parentId, functionId]
      );

      if (!parentResult.rowCount) {
        return errorResponse(
          "Parent reporting line must be active and belong to the selected function."
        );
      }
    }

    const result = await pool.query(
      `
      INSERT INTO public.soe_reporting_lines (
        function_id,
        parent_id,
        office_id,
        line_code,
        line_name,
        line_type,
        sort_order,
        is_active,
        created_at,
        updated_at
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW()
      )
      RETURNING *
      `,
      [
        functionId,
        parentId,
        officeId,
        lineCode,
        lineName,
        lineType,
        sortOrder,
        isActive,
      ]
    );

    return NextResponse.json(
      {
        success: true,
        message: "SOE reporting line created successfully.",
        data: result.rows[0],
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("POST SOE Reporting Line Error:", error);

    if (error.code === "23503") {
      return errorResponse(
        "Invalid function, parent reporting line, or office."
      );
    }

    if (error.code === "23505") {
      return errorResponse(
        "A reporting line with this code already exists.",
        409
      );
    }

    return errorResponse(
      "Failed to create SOE reporting line.",
      500
    );
  }
}
