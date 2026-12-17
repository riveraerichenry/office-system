
import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";

function errorResponse(message: string, status = 400) {
  return NextResponse.json(
    { success: false, message },
    { status }
  );
}

function isValidUUID(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  );
}

// =====================================================
// SHARED QUERY: Retrieve complete mapping information
// =====================================================

const MAPPING_SELECT = `
  SELECT
    dm.id,
    dm.deduction_type,
    dm.reporting_line_id,
    dm.is_active,
    dm.created_at,
    dm.updated_at,

    rl.line_code,
    rl.line_name,
    rl.line_type,
    rl.function_id,

    f.function_code,
    f.function_name,

    s.sector_code,
    s.sector_name

  FROM public.soe_deduction_mappings dm

  INNER JOIN public.soe_reporting_lines rl
    ON rl.id = dm.reporting_line_id

  INNER JOIN public.soe_functions f
    ON f.id = rl.function_id

  INNER JOIN public.soe_sectors s
    ON s.id = f.sector_id
`;

// =====================================================
// GET: Retrieve deduction mappings
// =====================================================

export async function GET(request: NextRequest) {
  try {
    const includeInactive =
      request.nextUrl.searchParams.get("include_inactive") === "true";

    const result = await pool.query(
      `
      ${MAPPING_SELECT}

      WHERE
        ($1::BOOLEAN = TRUE OR dm.is_active = TRUE)

      ORDER BY
        dm.deduction_type ASC
      `,
      [includeInactive]
    );

    return NextResponse.json({
      success: true,
      count: result.rowCount ?? 0,
      data: result.rows,
    });
  } catch (error) {
    console.error(
      "GET SOE Deduction Mappings Error:",
      error
    );

    return errorResponse(
      "Failed to retrieve SOE deduction mappings.",
      500
    );
  }
}

// =====================================================
// POST: Create or reactivate deduction mapping
// =====================================================

export async function POST(request: NextRequest) {
  const client = await pool.connect();

  try {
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

    await client.query("BEGIN");

    // -------------------------------------------------
    // Validate reporting line
    // -------------------------------------------------

    const lineResult = await client.query(
      `
      SELECT
        id,
        line_code,
        line_name,
        line_type,
        function_id
      FROM public.soe_reporting_lines
      WHERE id = $1
        AND is_active = TRUE
      `,
      [reportingLineId]
    );

    if (!lineResult.rowCount) {
      await client.query("ROLLBACK");

      return errorResponse(
        "Selected reporting line does not exist or is inactive.",
        404
      );
    }

    // -------------------------------------------------
    // Check existing mapping
    // -------------------------------------------------

    const existingResult = await client.query(
      `
      SELECT
        id,
        reporting_line_id,
        is_active
      FROM public.soe_deduction_mappings
      WHERE LOWER(TRIM(deduction_type)) =
            LOWER(TRIM($1))
      LIMIT 1
      FOR UPDATE
      `,
      [deductionType]
    );

    let mappingId: string;
    let message: string;
    let status = 200;

    if (existingResult.rowCount) {
      const existing = existingResult.rows[0];

      if (existing.is_active) {
        await client.query("ROLLBACK");

        return errorResponse(
          "This deduction type is already mapped.",
          409
        );
      }

      // Reactivate existing mapping
      const updatedResult = await client.query(
        `
        UPDATE public.soe_deduction_mappings
        SET
          deduction_type = $1,
          reporting_line_id = $2,
          is_active = $3,
          updated_at = NOW()
        WHERE id = $4
        RETURNING id
        `,
        [
          deductionType,
          reportingLineId,
          isActive,
          existing.id,
        ]
      );

      mappingId = updatedResult.rows[0].id;

      message =
        "Existing deduction mapping updated successfully.";
    } else {
      // Create new mapping
      const insertResult = await client.query(
        `
        INSERT INTO public.soe_deduction_mappings (
          deduction_type,
          reporting_line_id,
          is_active,
          created_at,
          updated_at
        )
        VALUES ($1, $2, $3, NOW(), NOW())
        RETURNING id
        `,
        [
          deductionType,
          reportingLineId,
          isActive,
        ]
      );

      mappingId = insertResult.rows[0].id;

      message =
        "Deduction mapping created successfully.";

      status = 201;
    }

    // -------------------------------------------------
    // Retrieve complete mapping including line_code
    // -------------------------------------------------

    const completeResult = await client.query(
      `
      ${MAPPING_SELECT}
      WHERE dm.id = $1
      `,
      [mappingId]
    );

    await client.query("COMMIT");

    return NextResponse.json(
      {
        success: true,
        message,
        data: completeResult.rows[0],
      },
      { status }
    );
  } catch (error: any) {
    await client.query("ROLLBACK");

    console.error(
      "POST SOE Deduction Mapping Error:",
      error
    );

    if (error.code === "23503") {
      return errorResponse(
        "Invalid reporting line."
      );
    }

    if (error.code === "23505") {
      return errorResponse(
        "This deduction mapping already exists.",
        409
      );
    }

    return errorResponse(
      "Failed to create deduction mapping.",
      500
    );
  } finally {
    client.release();
  }
}
