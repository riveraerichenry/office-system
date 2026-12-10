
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
// PATCH: Update SOE sector
// =====================================================

export async function PATCH(
  request: NextRequest,
  context: Context
) {
  try {
    const { id } = await context.params;

    if (!isValidUUID(id)) {
      return errorResponse("Invalid sector ID.");
    }

    const body = await request.json();

    const sectorCode = String(
      body.sector_code ?? ""
    ).trim();

    const sectorName = String(
      body.sector_name ?? ""
    ).trim();

    const sortOrder = Number(body.sort_order ?? 0);
    const isActive = body.is_active !== false;

    if (!sectorCode || !sectorName) {
      return errorResponse(
        "Sector code and sector name are required."
      );
    }

    if (
      !Number.isInteger(sortOrder) ||
      sortOrder < 0
    ) {
      return errorResponse("Invalid sort order.");
    }

    const result = await pool.query(
      `
      UPDATE public.soe_sectors
      SET
        sector_code = $1,
        sector_name = $2,
        sort_order = $3,
        is_active = $4,
        updated_at = NOW()
      WHERE id = $5
      RETURNING *
      `,
      [
        sectorCode,
        sectorName,
        sortOrder,
        isActive,
        id,
      ]
    );

    if (!result.rowCount) {
      return errorResponse(
        "SOE sector not found.",
        404
      );
    }

    return NextResponse.json({
      success: true,
      message: "SOE sector updated successfully.",
      data: result.rows[0],
    });
  } catch (error: any) {
    console.error("PATCH SOE Sector Error:", error);

    if (error.code === "23505") {
      return errorResponse(
        "A sector with this code already exists.",
        409
      );
    }

    return errorResponse(
      "Failed to update SOE sector.",
      500
    );
  }
}
