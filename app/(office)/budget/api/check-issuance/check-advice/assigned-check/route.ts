// app/api/check-issuance/check-advice/assigned-check/route.ts

import { NextResponse } from "next/server";
import { pool } from "@/lib/db";

export async function GET() {
  try {
    const result = await pool.query(`
      SELECT
        dca.id AS check_assign_id,
        dv.id AS dv_id,
        dv.dv_no,
        dv.dv_date,
        dv.payee,
        dv.particulars,
        dca.check_number,
        dca.check_date,
        dca.amount,
        dca.assigned_at
      FROM public.disbursement_check_assign dca
      INNER JOIN public.disbursement_vouchers dv
        ON dv.id = dca.dv_id
      LEFT JOIN public.disbursement_check_advice dca_advice
        ON dca_advice.check_assign_id = dca.id
      WHERE dca_advice.check_assign_id IS NULL
      ORDER BY
        dca.check_date ASC,
        dv.dv_no ASC
    `);

    return NextResponse.json(result.rows, { status: 200 });
  } catch (error) {
    console.error(
      "GET assigned checks for check advice error:",
      error
    );

    return NextResponse.json(
      {
        message: "Failed to fetch assigned checks for check advice.",
      },
      { status: 500 }
    );
  }
}