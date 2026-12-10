
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const result = await pool.query(`
      SELECT
        reporting_line_id,
        line_code,
        line_name,
        total_withheld,
        total_paid,
        outstanding_balance
      FROM vw_soe_trust_liability_balances
      ORDER BY line_name
    `);

    const data = result.rows.map((row) => ({
      reportingLineId: row.reporting_line_id,
      lineCode: row.line_code,
      lineName: row.line_name,
      withheldAmount: Number(row.total_withheld),
      paidAmount: Number(row.total_paid),
      outstandingBalance: Number(row.outstanding_balance),
    }));

    const totals = data.reduce(
      (acc, row) => {
        acc.withheldAmount += row.withheldAmount;
        acc.paidAmount += row.paidAmount;
        acc.outstandingBalance += row.outstandingBalance;

        return acc;
      },
      {
        withheldAmount: 0,
        paidAmount: 0,
        outstandingBalance: 0,
      }
    );

    return NextResponse.json({
      success: true,
      data,
      totals,
    });
  } catch (error) {
    console.error("SOE Trust Liabilities API Error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve SOE trust liabilities.",
      },
      { status: 500 }
    );
  }
}
