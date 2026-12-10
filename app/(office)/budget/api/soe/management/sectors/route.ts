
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
// GET: Retrieve SOE sectors
// =====================================================

export async function GET(request: NextRequest) {
  try {
    const includeInactive =
      request.nextUrl.searchParams.get("include_inactive") === "true";

    const result = await pool.query(
      `
      SELECT
        s.id,
        s.sector_code,
        s.sector_name,
        s.sort_order,
        s.is_active,
        s.created_at,
        s.updated_at,
        COUNT(DISTINCT f.id)::INTEGER AS function_count
      FROM public.soe_sectors s
      LEFT JOIN public.soe_functions f
        ON f.sector_id = s.id
      WHERE ($1::BOOLEAN = TRUE OR s.is_active = TRUE)
      GROUP BY s.id
      ORDER BY s.sort_order ASC, s.sector_code ASC
      `,
      [includeInactive]
    );

    return NextResponse.json({
      success: true,
      count: result.rowCount ?? 0,
      data: result.rows,
    });
  } catch (error) {
    console.error("GET SOE Sectors Error:", error);

    return errorResponse(
      "Failed to retrieve SOE sectors.",
      500
    );
  }
}

// =====================================================
// POST: Create SOE sector
// =====================================================

export async function POST(request: NextRequest) {
  try {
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
      INSERT INTO public.soe_sectors (
        sector_code,
        sector_name,
        sort_order,
        is_active,
        created_at,
        updated_at
      )
      VALUES ($1, $2, $3, $4, NOW(), NOW())
      RETURNING *
      `,
      [
        sectorCode,
        sectorName,
        sortOrder,
        isActive,
      ]
    );

    return NextResponse.json(
      {
        success: true,
        message: "SOE sector created successfully.",
        data: result.rows[0],
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("POST SOE Sector Error:", error);

    if (error.code === "23505") {
      return errorResponse(
        "A sector with this code already exists.",
        409
      );
    }

    return errorResponse(
      "Failed to create SOE sector.",
      500
    );
  }
}
