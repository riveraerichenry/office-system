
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

// =====================================================
// GET: Retrieve SOE functions
// =====================================================

export async function GET(request: NextRequest) {
  try {
    const includeInactive =
      request.nextUrl.searchParams.get("include_inactive") === "true";

    const sectorId =
      request.nextUrl.searchParams.get("sector_id");

    if (sectorId && !isValidUUID(sectorId)) {
      return errorResponse("Invalid sector ID.");
    }

    const result = await pool.query(
      `
      SELECT
        f.id,
        f.sector_id,
        f.function_code,
        f.function_name,
        f.sort_order,
        f.is_active,
        f.created_at,
        f.updated_at,
        s.sector_code,
        s.sector_name,
        COUNT(DISTINCT rl.id)::INTEGER AS reporting_line_count
      FROM public.soe_functions f
      INNER JOIN public.soe_sectors s
        ON s.id = f.sector_id
      LEFT JOIN public.soe_reporting_lines rl
        ON rl.function_id = f.id
      WHERE
        ($1::BOOLEAN = TRUE OR f.is_active = TRUE)
        AND ($2::UUID IS NULL OR f.sector_id = $2)
      GROUP BY f.id, s.id
      ORDER BY
        s.sort_order ASC,
        f.sort_order ASC,
        f.function_code ASC
      `,
      [
        includeInactive,
        sectorId || null,
      ]
    );

    return NextResponse.json({
      success: true,
      count: result.rowCount ?? 0,
      data: result.rows,
    });
  } catch (error) {
    console.error("GET SOE Functions Error:", error);

    return errorResponse(
      "Failed to retrieve SOE functions.",
      500
    );
  }
}

// =====================================================
// POST: Create SOE function
// =====================================================

export async function POST(request: NextRequest) {
  try {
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
      INSERT INTO public.soe_functions (
        sector_id,
        function_code,
        function_name,
        sort_order,
        is_active,
        created_at,
        updated_at
      )
      VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
      RETURNING *
      `,
      [
        sectorId,
        functionCode,
        functionName,
        sortOrder,
        isActive,
      ]
    );

    return NextResponse.json(
      {
        success: true,
        message: "SOE function created successfully.",
        data: result.rows[0],
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("POST SOE Function Error:", error);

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
      "Failed to create SOE function.",
      500
    );
  }
}
