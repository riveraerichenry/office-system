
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

const VALID_ENTRY_TYPES = [
  "operating_disbursement",
  "withheld_deduction",
  "trust_liability_payment",
];

// =====================================================
// GET: Retrieve read-only SOE ledger
// =====================================================

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;

    const yearParam = params.get("year");
    const monthParam = params.get("month");
    const entryType = params.get("entry_type");
    const sectorId = params.get("sector_id");
    const functionId = params.get("function_id");
    const reportingLineId = params.get("reporting_line_id");
    const search = params.get("search")?.trim() || "";

    const page = Number(params.get("page") || 1);
    const limit = Number(params.get("limit") || 25);

    const year = yearParam ? Number(yearParam) : null;
    const month = monthParam ? Number(monthParam) : null;

    if (
      year !== null &&
      (!Number.isInteger(year) || year < 2000 || year > 9999)
    ) {
      return errorResponse("Invalid fiscal year.");
    }

    if (
      month !== null &&
      (!Number.isInteger(month) || month < 1 || month > 12)
    ) {
      return errorResponse("Invalid month.");
    }

    if (
      entryType &&
      !VALID_ENTRY_TYPES.includes(entryType)
    ) {
      return errorResponse("Invalid ledger entry type.");
    }

    if (sectorId && !isValidUUID(sectorId)) {
      return errorResponse("Invalid sector ID.");
    }

    if (functionId && !isValidUUID(functionId)) {
      return errorResponse("Invalid function ID.");
    }

    if (
      reportingLineId &&
      !isValidUUID(reportingLineId)
    ) {
      return errorResponse("Invalid reporting line ID.");
    }

    if (
      !Number.isInteger(page) ||
      page < 1 ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100
    ) {
      return errorResponse("Invalid pagination values.");
    }

    const conditions: string[] = [];
    const values: any[] = [];

    function addCondition(sql: string, value: any) {
      values.push(value);
      conditions.push(
        sql.replace("?", `$${values.length}`)
      );
    }

    // Fiscal year filter
    if (year !== null) {
      addCondition(
        "EXTRACT(YEAR FROM le.transaction_date)::INTEGER = ?",
        year
      );
    }

    // Month filter
    if (month !== null) {
      addCondition(
        "EXTRACT(MONTH FROM le.transaction_date)::INTEGER = ?",
        month
      );
    }

    // Entry type filter
    if (entryType) {
      addCondition("le.entry_type = ?", entryType);
    }

    // Sector filter
    if (sectorId) {
      addCondition("le.sector_id = ?", sectorId);
    }

    // Function filter
    if (functionId) {
      addCondition("le.function_id = ?", functionId);
    }

    // Reporting line filter
    if (reportingLineId) {
      addCondition("le.reporting_line_id = ?", reportingLineId);
    }

    // Search filter
    if (search) {
      values.push(`%${search}%`);
      const placeholder = `$${values.length}`;

      conditions.push(`
        (
          le.description ILIKE ${placeholder}
          OR le.entry_type ILIKE ${placeholder}
          OR le.dv_id::TEXT ILIKE ${placeholder}
          OR dv.dv_no ILIKE ${placeholder}
          OR le.release_id::TEXT ILIKE ${placeholder}
        )
      `);
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    // =====================================================
    // COUNT TOTAL RECORDS
    // =====================================================

    const countResult = await pool.query(
      `
      SELECT COUNT(*)::INTEGER AS total

      FROM public.soe_ledger_entries le

      LEFT JOIN public.disbursement_vouchers dv
        ON dv.id = le.dv_id

      ${whereClause}
      `,
      values
    );

    const offset = (page - 1) * limit;

    const dataValues = [...values, limit, offset];

    // =====================================================
    // FETCH LEDGER ENTRIES
    // =====================================================

    const result = await pool.query(
      `
      SELECT
        le.id,

        -- DV INFORMATION
        le.dv_id,
        dv.dv_no AS dv_no,

        le.release_id,

        le.dv_item_id,
        le.dv_deduction_id,
        le.settlement_id,

        le.entry_type,

        -- SECTOR
        le.sector_id,
        s.sector_code,
        s.sector_name,

        -- FUNCTION
        le.function_id,
        f.function_code,
        f.function_name,

        -- OFFICE / ACCOUNT
        le.office_id,
        le.sub_office_id,
        le.category_id,
        le.account_id,

        -- REPORTING LINE
        le.reporting_line_id,
        rl.line_code,
        rl.line_name,
        rl.line_type,

        -- TRANSACTION DETAILS
        le.transaction_date,
        le.amount,
        le.description,

        le.created_at,
        le.created_by

      FROM public.soe_ledger_entries le

      LEFT JOIN public.disbursement_vouchers dv
        ON dv.id = le.dv_id

      LEFT JOIN public.soe_sectors s
        ON s.id = le.sector_id

      LEFT JOIN public.soe_functions f
        ON f.id = le.function_id

      LEFT JOIN public.soe_reporting_lines rl
        ON rl.id = le.reporting_line_id

      ${whereClause}

      ORDER BY
        le.transaction_date DESC,
        le.created_at DESC,
        le.id DESC

      LIMIT $${values.length + 1}
      OFFSET $${values.length + 2}
      `,
      dataValues
    );

    const total = Number(
      countResult.rows[0]?.total || 0
    );

    return NextResponse.json({
      success: true,

      filters: {
        year,
        month,
        entry_type: entryType,
        sector_id: sectorId,
        function_id: functionId,
        reporting_line_id: reportingLineId,
        search,
      },

      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },

      count: result.rowCount ?? 0,

      data: result.rows,
    });

  } catch (error) {
    console.error("GET SOE Ledger Error:", error);

    return errorResponse(
      "Failed to retrieve SOE ledger entries.",
      500
    );
  }
}
