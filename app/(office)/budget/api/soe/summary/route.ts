
import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;

    const yearParam = params.get("year");
    const monthParam = params.get("month");

    const year = yearParam ? Number(yearParam) : null;
    const month = monthParam ? Number(monthParam) : null;

    if (
      year !== null &&
      (!Number.isInteger(year) || year < 2000 || year > 9999)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid fiscal year." },
        { status: 400 }
      );
    }

    if (
      month !== null &&
      (!Number.isInteger(month) || month < 1 || month > 12)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid month." },
        { status: 400 }
      );
    }

    const result = await pool.query(
      `
      SELECT
        COUNT(DISTINCT release_id)::INTEGER AS released_checks,

        COUNT(*) FILTER (
          WHERE entry_type = 'operating_disbursement'
        )::INTEGER AS operating_entries,

        COALESCE(
          SUM(amount) FILTER (
            WHERE entry_type = 'operating_disbursement'
          ), 0
        ) AS operating_disbursements,

        COALESCE(
          ABS(SUM(amount) FILTER (
            WHERE entry_type = 'withheld_deduction'
          )), 0
        ) AS withheld_deductions,

        COALESCE(
          SUM(amount) FILTER (
            WHERE entry_type = 'trust_liability_payment'
          ), 0
        ) AS trust_liability_payments,

        COALESCE(SUM(amount), 0) AS net_disbursement,

        COUNT(*)::INTEGER AS total_entries

      FROM soe_ledger_entries

      WHERE ($1::INTEGER IS NULL OR
        EXTRACT(YEAR FROM transaction_date)::INTEGER = $1)
        AND ($2::INTEGER IS NULL OR
        EXTRACT(MONTH FROM transaction_date)::INTEGER = $2)
      `,
      [year, month]
    );

    const row = result.rows[0];

    return NextResponse.json({
      success: true,
      filters: { year, month },
      data: {
        releasedChecks: Number(row.released_checks),
        operatingEntries: Number(row.operating_entries),
        operatingDisbursements: Number(row.operating_disbursements),
        withheldDeductions: Number(row.withheld_deductions),
        trustLiabilityPayments: Number(row.trust_liability_payments),
        netDisbursement: Number(row.net_disbursement),
        totalEntries: Number(row.total_entries),
      },
    });
  } catch (error) {
    console.error("SOE Summary API Error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve SOE summary.",
      },
      { status: 500 }
    );
  }
}
