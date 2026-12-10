
import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";

type Context = {
  params: Promise<{ id: string }>;
};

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
// PATCH: Update reporting line
// =====================================================

export async function PATCH(
  request: NextRequest,
  context: Context
) {
  try {
    const { id } = await context.params;

    if (!isValidUUID(id)) {
      return errorResponse("Invalid reporting line ID.");
    }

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

    if (parentId === id) {
      return errorResponse(
        "A reporting line cannot be its own parent."
      );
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

    const currentResult = await pool.query(
      `
      SELECT id, function_id
      FROM public.soe_reporting_lines
      WHERE id = $1
      `,
      [id]
    );

    if (!currentResult.rowCount) {
      return errorResponse(
        "SOE reporting line not found.",
        404
      );
    }

    const currentFunctionId =
      currentResult.rows[0].function_id;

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

    // Do not move a reporting line to another function
    // while it has children.
    if (currentFunctionId !== functionId) {
      const childrenResult = await pool.query(
        `
        SELECT id
        FROM public.soe_reporting_lines
        WHERE parent_id = $1
        LIMIT 1
        `,
        [id]
      );

      if (childrenResult.rowCount) {
        return errorResponse(
          "Cannot change the function while this reporting line has child lines."
        );
      }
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

      // Prevent assigning one of this line's descendants
      // as its parent.
      const cycleResult = await pool.query(
        `
        WITH RECURSIVE descendants AS (
          SELECT id
          FROM public.soe_reporting_lines
          WHERE parent_id = $1

          UNION ALL

          SELECT child.id
          FROM public.soe_reporting_lines child
          INNER JOIN descendants d
            ON child.parent_id = d.id
        )
        SELECT id
        FROM descendants
        WHERE id = $2
        LIMIT 1
        `,
        [id, parentId]
      );

      if (cycleResult.rowCount) {
        return errorResponse(
          "Invalid parent. This would create a reporting-line hierarchy cycle."
        );
      }
    }

    const result = await pool.query(
      `
      UPDATE public.soe_reporting_lines
      SET
        function_id = $1,
        parent_id = $2,
        office_id = $3,
        line_code = $4,
        line_name = $5,
        line_type = $6,
        sort_order = $7,
        is_active = $8,
        updated_at = NOW()
      WHERE id = $9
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
        id,
      ]
    );

    return NextResponse.json({
      success: true,
      message: "SOE reporting line updated successfully.",
      data: result.rows[0],
    });
  } catch (error: any) {
    console.error("PATCH SOE Reporting Line Error:", error);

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
      "Failed to update SOE reporting line.",
      500
    );
  }
}
