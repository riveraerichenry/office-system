import { NextResponse } from "next/server";
import { pool } from "@/lib/db";

export async function GET() {
  try {
    const result = await pool.query(`
      SELECT
        dcp.id AS check_posting_id,
        dcp.posting_number,
        dcp.posting_date,
        dcp.remarks AS posting_remarks,
        dcp.posted_by,
        dcp.posted_at,

        dca.id AS check_assign_id,
        dca.dv_id,
        dca.check_number,
        dca.check_date,
        dca.amount AS check_amount,
        dca.remarks AS assignment_remarks,
        dca.assigned_at,
        dca.signatory_1_id,
        dca.signatory_2_id,

        dcaad.id AS check_advice_id,
        dcaad.advice_number,
        dcaad.advice_date,

        dv.dv_no,
        dv.dv_date,
        dv.payee,
        dv.payor,
        dv.particulars AS dv_particulars,
        dv.grand_total,
        dv.total_deductions,
        dv.net_amount,
        dv.status

      FROM public.disbursement_check_posting dcp

      INNER JOIN public.disbursement_check_assign dca
        ON dca.id = dcp.check_assign_id

      INNER JOIN public.disbursement_check_advice dcaad
        ON dcaad.id = dcp.check_advice_id

      INNER JOIN public.disbursement_vouchers dv
        ON dv.id = dca.dv_id

      LEFT JOIN public.disbursement_check_release dcr
        ON dcr.check_posting_id = dcp.id

      WHERE dv.status = 'posted'
        AND dcr.id IS NULL

      ORDER BY
        dcp.posting_date DESC,
        dcp.posted_at DESC
    `);

    return NextResponse.json(result.rows);
  } catch (error) {
    console.error("Pending check releasing error:", error);

    return NextResponse.json(
      { error: "Failed to fetch checks for releasing." },
      { status: 500 }
    );
  }
}