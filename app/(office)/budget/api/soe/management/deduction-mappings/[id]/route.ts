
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

// =====================================================
// PATCH: Update deduction mapping
// =====================================================

export async function PATCH(
  request: NextRequest,
  context: Context
) {
  try {
    const { id } = await context.params;

    if (!isValidUUID(id)) {
      return errorResponse("Invalid deduction mapping ID.");
    }

    const body = await request.json();

    const deductionType = String(
      body.deduction_type ?? ""
    ).trim();

    const reportingLineId = String(
      body.reporting_line_id ?? ""
    ).trim();

    const isActive = body.is_active !== false;

    if (!deductionType) {
      return errorResponse(
        "Deduction type is required."
      );
    }

    if (!isValidUUID(reportingLineId)) {
      return errorResponse(
        "Please select a valid reporting line."
      );
    }

    const existingResult = await pool.query(
      `
      SELECT id
      FROM public.soe_deduction_mappings
      WHERE id = $1
      `,
      [id]
    );

    if (!existingResult.rowCount) {
      return errorResponse(
        "Deduction mapping not found.",
        404
      );
    }

    const lineResult = await pool.query(
      `
      SELECT id
      FROM public.soe_reporting_lines
      WHERE id = $1
        AND is_active = TRUE
      `,
      [reportingLineId]
    );

    if (!lineResult.rowCount) {
      return errorResponse(
        "Selected reporting line does not exist or is inactive.",
        404
      );
    }

    const duplicateResult = await pool.query(
      `
      SELECT id
      FROM public.soe_deduction_mappings
      WHERE LOWER(TRIM(deduction_type)) = LOWER(TRIM($1))
        AND id <> $2
      LIMIT 1
      `,
      [deductionType, id]
    );

    if (duplicateResult.rowCount) {
      return errorResponse(
        "This deduction type is already assigned to another mapping.",
        409
      );
    }

    const result = await pool.query(
      `
      UPDATE public.soe_deduction_mappings
      SET
        deduction_type = $1,
        reporting_line_id = $2,
        is_active = $3,
        updated_at = NOW()
      WHERE id = $4
      RETURNING *
      `,
      [
        deductionType,
        reportingLineId,
        isActive,
        id,
      ]
    );

    return NextResponse.json({
      success: true,
      message: "Deduction mapping updated successfully.",
      data: result.rows[0],
    });
  } catch (error: any) {
    console.error("PATCH SOE Deduction Mapping Error:", error);

    if (error.code === "23503") {
      return errorResponse("Invalid reporting line.");
    }

    if (error.code === "23505") {
      return errorResponse(
        "This deduction mapping already exists.",
        409
      );
    }

    return errorResponse(
      "Failed to update deduction mapping.",
      500
    );
  }
}
