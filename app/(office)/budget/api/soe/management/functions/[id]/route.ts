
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
// PATCH: Update SOE function
// =====================================================

export async function PATCH(
  request: NextRequest,
  context: Context
) {
  try {
    const { id } = await context.params;

    if (!isValidUUID(id)) {
      return errorResponse("Invalid function ID.");
    }

    const body = await request.json();

    const sectorId = String(
      body.sector_id ?? ""
    ).trim();

    const functionCode = String(
      body.function_code ?? ""
    ).trim();

    const functionName = String(
      body.function_name ?? ""
    ).trim();

    const sortOrder = Number(body.sort_order ?? 0);
    const isActive = body.is_active !== false;

    if (!isValidUUID(sectorId)) {
      return errorResponse(
        "Please select a valid sector."
      );
    }

    if (!functionCode || !functionName) {
      return errorResponse(
        "Function code and function name are required."
      );
    }

    if (
      !Number.isInteger(sortOrder) ||
      sortOrder < 0
    ) {
      return errorResponse("Invalid sort order.");
    }

    const sectorResult = await pool.query(
      `
      SELECT id
      FROM public.soe_sectors
      WHERE id = $1
        AND is_active = TRUE
      `,
      [sectorId]
    );

    if (!sectorResult.rowCount) {
      return errorResponse(
        "Selected sector does not exist or is inactive.",
        404
      );
    }

    const result = await pool.query(
      `
      UPDATE public.soe_functions
      SET
        sector_id = $1,
        function_code = $2,
        function_name = $3,
        sort_order = $4,
        is_active = $5,
        updated_at = NOW()
      WHERE id = $6
      RETURNING *
      `,
      [
        sectorId,
        functionCode,
        functionName,
        sortOrder,
        isActive,
        id,
      ]
    );

    if (!result.rowCount) {
      return errorResponse(
        "SOE function not found.",
        404
      );
    }

    return NextResponse.json({
      success: true,
      message: "SOE function updated successfully.",
      data: result.rows[0],
    });
  } catch (error: any) {
    console.error("PATCH SOE Function Error:", error);

    if (error.code === "23505") {
      return errorResponse(
        "A function with this code already exists.",
        409
      );
    }

    if (error.code === "23503") {
      return errorResponse("Invalid sector.");
    }

    return errorResponse(
      "Failed to update SOE function.",
      500
    );
  }
}
