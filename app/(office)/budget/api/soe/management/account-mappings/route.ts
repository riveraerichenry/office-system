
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
// GET: Retrieve account mappings and available accounts
// =====================================================

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;

    const includeInactive =
      params.get("include_inactive") === "true";

    const view = params.get("view") || "mappings";

    // Available expense accounts for the mapping dropdown.
    if (view === "accounts") {
      const accountsResult = await pool.query(`
        SELECT
          ea.id,
          ea.category_id,
          ea.account_code,
          ea.account_name,
          ea.description,
          ea.is_active,
          eac.category_code,
          eac.category_name
        FROM public.expense_accounts ea
        INNER JOIN public.expense_account_category eac
          ON eac.id = ea.category_id
        WHERE ea.is_active = TRUE
          AND eac.is_active = TRUE
        ORDER BY
          eac.category_code,
          ea.account_code,
          ea.account_name
      `);

      return NextResponse.json({
        success: true,
        count: accountsResult.rowCount ?? 0,
        data: accountsResult.rows,
      });
    }

    const result = await pool.query(
      `
      SELECT
        m.id,
        m.expense_account_id,
        m.reporting_line_id,
        m.is_active,
        m.created_at,
        m.updated_at,

        ea.account_code,
        ea.account_name,
        ea.category_id,

        eac.category_code,
        eac.category_name,

        rl.line_code,
        rl.line_name,
        rl.line_type,

        f.function_code,
        f.function_name,

        s.sector_code,
        s.sector_name

      FROM public.soe_account_mappings m

      INNER JOIN public.expense_accounts ea
        ON ea.id = m.expense_account_id

      INNER JOIN public.expense_account_category eac
        ON eac.id = ea.category_id

      INNER JOIN public.soe_reporting_lines rl
        ON rl.id = m.reporting_line_id

      INNER JOIN public.soe_functions f
        ON f.id = rl.function_id

      INNER JOIN public.soe_sectors s
        ON s.id = f.sector_id

      WHERE
        ($1::BOOLEAN = TRUE OR m.is_active = TRUE)

      ORDER BY
        eac.category_code,
        ea.account_code
      `,
      [includeInactive]
    );

    return NextResponse.json({
      success: true,
      count: result.rowCount ?? 0,
      data: result.rows,
    });
  } catch (error) {
    console.error("GET SOE Account Mappings Error:", error);

    return errorResponse(
      "Failed to retrieve SOE account mappings.",
      500
    );
  }
}

// =====================================================
// POST: Create or reactivate account mapping
// =====================================================

export async function POST(request: NextRequest) {
  const client = await pool.connect();

  try {
    const body = await request.json();

    const expenseAccountId = String(
      body.expense_account_id ?? ""
    ).trim();

    const reportingLineId = String(
      body.reporting_line_id ?? ""
    ).trim();

    const isActive = body.is_active !== false;

    if (!isValidUUID(expenseAccountId)) {
      return errorResponse(
        "Please select a valid expense account."
      );
    }

    if (!isValidUUID(reportingLineId)) {
      return errorResponse(
        "Please select a valid reporting line."
      );
    }

    await client.query("BEGIN");

    const accountResult = await client.query(
      `
      SELECT ea.id
      FROM public.expense_accounts ea
      INNER JOIN public.expense_account_category eac
        ON eac.id = ea.category_id
      WHERE ea.id = $1
        AND ea.is_active = TRUE
        AND eac.is_active = TRUE
      FOR UPDATE OF ea
      `,
      [expenseAccountId]
    );

    if (!accountResult.rowCount) {
      await client.query("ROLLBACK");

      return errorResponse(
        "Selected expense account does not exist or is inactive.",
        404
      );
    }

    const lineResult = await client.query(
      `
      SELECT id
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

    const existingResult = await client.query(
      `
      SELECT id, reporting_line_id, is_active
      FROM public.soe_account_mappings
      WHERE expense_account_id = $1
      FOR UPDATE
      `,
      [expenseAccountId]
    );

    let result;

    if (existingResult.rowCount) {
      const existing = existingResult.rows[0];

      if (
        existing.is_active &&
        existing.reporting_line_id !== reportingLineId
      ) {
        await client.query("ROLLBACK");

        return errorResponse(
          "This expense account is already assigned to another reporting line.",
          409
        );
      }

      result = await client.query(
        `
        UPDATE public.soe_account_mappings
        SET
          reporting_line_id = $1,
          is_active = $2,
          updated_at = NOW()
        WHERE id = $3
        RETURNING *
        `,
        [
          reportingLineId,
          isActive,
          existing.id,
        ]
      );
    } else {
      result = await client.query(
        `
        INSERT INTO public.soe_account_mappings (
          expense_account_id,
          reporting_line_id,
          is_active,
          created_at,
          updated_at
        )
        VALUES ($1, $2, $3, NOW(), NOW())
        RETURNING *
        `,
        [
          expenseAccountId,
          reportingLineId,
          isActive,
        ]
      );
    }

    await client.query("COMMIT");

    return NextResponse.json(
      {
        success: true,
        message: existingResult.rowCount
          ? "SOE account mapping updated successfully."
          : "SOE account mapping created successfully.",
        data: result.rows[0],
      },
      { status: existingResult.rowCount ? 200 : 201 }
    );
  } catch (error: any) {
    await client.query("ROLLBACK");

    console.error("POST SOE Account Mapping Error:", error);

    if (error.code === "23503") {
      return errorResponse(
        "Invalid expense account or reporting line."
      );
    }

    if (error.code === "23505") {
      return errorResponse(
        "This expense account already has an SOE mapping.",
        409
      );
    }

    return errorResponse(
      "Failed to save SOE account mapping.",
      500
    );
  } finally {
    client.release();
  }
}
