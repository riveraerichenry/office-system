
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";

export async function GET() {
  try {
    const result = await pool.query(`
      SELECT
        dca.id AS check_assign_id,
        dca.dv_id,

        dv.dv_no,
        dv.dv_date,
        dv.payee,
        dv.payor,
        dv.particulars AS dv_particulars,
        dv.grand_total,
        dv.total_deductions,
        dv.net_amount,

        dca.check_number,
        dca.check_date,
        dca.amount AS check_amount,
        dca.assigned_at,
        dca.remarks AS assignment_remarks,

        dca.signatory_1_id,
        dca.signatory_2_id,

        dcaad.id AS check_advice_id,
        dcaad.advice_number,
        dcaad.advice_date,
        dcaad.remarks AS advice_remarks,
        dcaad.created_by AS advice_created_by,
        dcaad.created_at AS advice_created_at

      FROM public.disbursement_check_assign dca

      INNER JOIN public.disbursement_vouchers dv
        ON dv.id = dca.dv_id

      INNER JOIN public.disbursement_check_advice dcaad
        ON dcaad.check_assign_id = dca.id

      LEFT JOIN public.disbursement_check_posting dcp
        ON dcp.check_assign_id = dca.id

      WHERE dcp.id IS NULL

      ORDER BY
        dcaad.advice_date DESC,
        dcaad.created_at DESC
    `);

    return NextResponse.json(result.rows);
  } catch (error) {
    console.error("Pending check posting error:", error);

    return NextResponse.json(
      {
        error: "Failed to fetch pending check postings.",
      },
      { status: 500 }
    );
  }
}
