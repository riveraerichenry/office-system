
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
// PATCH: Update or deactivate account mapping
// =====================================================

export async function PATCH(
  request: NextRequest,
  context: Context
) {
  const client = await pool.connect();

  try {
    const { id } = await context.params;

    if (!isValidUUID(id)) {
      return errorResponse("Invalid account mapping ID.");
    }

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

    const existingResult = await client.query(
      `
      SELECT id
      FROM public.soe_account_mappings
      WHERE id = $1
      FOR UPDATE
      `,
      [id]
    );

    if (!existingResult.rowCount) {
      await client.query("ROLLBACK");

      return errorResponse(
        "SOE account mapping not found.",
        404
      );
    }

    const accountResult = await client.query(
      `
      SELECT ea.id
      FROM public.expense_accounts ea
      INNER JOIN public.expense_account_category eac
        ON eac.id = ea.category_id
      WHERE ea.id = $1
        AND ea.is_active = TRUE
        AND eac.is_active = TRUE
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

    const duplicateResult = await client.query(
      `
      SELECT id
      FROM public.soe_account_mappings
      WHERE expense_account_id = $1
        AND id <> $2
      LIMIT 1
      `,
      [expenseAccountId, id]
    );

    if (duplicateResult.rowCount) {
      await client.query("ROLLBACK");

      return errorResponse(
        "This expense account already has another SOE mapping. Edit that mapping instead.",
        409
      );
    }

    const result = await client.query(
      `
      UPDATE public.soe_account_mappings
      SET
        expense_account_id = $1,
        reporting_line_id = $2,
        is_active = $3,
        updated_at = NOW()
      WHERE id = $4
      RETURNING *
      `,
      [
        expenseAccountId,
        reportingLineId,
        isActive,
        id,
      ]
    );

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      message: "SOE account mapping updated successfully.",
      data: result.rows[0],
    });
  } catch (error: any) {
    await client.query("ROLLBACK");

    console.error("PATCH SOE Account Mapping Error:", error);

    if (error.code === "23503") {
      return errorResponse(
        "Invalid expense account or reporting line."
      );
    }

    if (error.code === "23505") {
      return errorResponse(
        "This expense account already has another SOE mapping.",
        409
      );
    }

    return errorResponse(
      "Failed to update SOE account mapping.",
      500
    );
  } finally {
    client.release();
  }
}
