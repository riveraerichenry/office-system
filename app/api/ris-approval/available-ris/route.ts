
import { NextRequest, NextResponse } from "next/server";
import { authorize } from "@/lib/authorize";
import { pool } from "@/lib/db";
import { MODULE_PATHS } from "@/lib/module-paths";

export async function GET(req: NextRequest) {
  try {
    await authorize(
      req,
      MODULE_PATHS.RIS_APPROVAL,
      "view"
    );

    const { searchParams } = new URL(req.url);

    const fiscalYear = Number(
      searchParams.get("fiscal_year") ??
      new Date().getFullYear()
    );

    const search =
      searchParams.get("search")?.trim() ?? "";

    // ==========================================
    // VALIDATE FISCAL YEAR
    // ==========================================

    if (
      !Number.isInteger(fiscalYear) ||
      fiscalYear < 2000 ||
      fiscalYear > 9999
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid fiscal year.",
        },
        { status: 400 }
      );
    }

    // ==========================================
    // AVAILABLE / PENDING RIS REQUESTS
    // ==========================================

    const result = await pool.query(
      `
      SELECT
          rr.id,
          rr.ris_no,
          rr.request_date,
          rr.status,

          requested_user.full_name AS accountable_officer,

          COALESCE(
              items.total_forms,
              0
          )::int AS total_forms,

          COALESCE(
              items.total_quantity,
              0
          )::int AS total_quantity,

          COALESCE(
              items.forms,
              '[]'::json
          ) AS forms

      FROM ris_requests rr

      INNER JOIN users requested_user
          ON requested_user.id = rr.requested_by

      LEFT JOIN LATERAL (
          SELECT
              COUNT(
                  DISTINCT rri.accountable_form_id
              )::int AS total_forms,

              COALESCE(
                  SUM(rri.quantity),
                  0
              )::int AS total_quantity,

              JSON_AGG(
                  JSON_BUILD_OBJECT(
                      'id', rri.id,
                      'form_code', af.form_code,
                      'form_name', af.form_name,
                      'description', af.description,
                      'quantity', rri.quantity,
                      'remarks', rri.remarks,
                      'is_serialized', af.is_serialized
                  )
                  ORDER BY af.form_code
              ) AS forms

          FROM ris_request_items rri

          INNER JOIN accountable_forms af
              ON af.id = rri.accountable_form_id

          WHERE
              rri.ris_request_id = rr.id
              AND rri.is_active = true
              AND af.is_active = true

      ) items ON true

      WHERE
          rr.status = 'Pending'

          AND EXTRACT(YEAR FROM rr.request_date) = $1

          AND (
              rr.ris_no ILIKE $2
              OR requested_user.full_name ILIKE $2
          )

      ORDER BY
          rr.request_date DESC,
          rr.ris_no ASC
      `,
      [
        fiscalYear,
        `%${search}%`,
      ]
    );

    // ==========================================
    // RESPONSE
    // ==========================================

    return NextResponse.json({
      success: true,
      data: result.rows,
      total: result.rows.length,
    });

  } catch (error: any) {
    console.error(
      "Available RIS API Error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message:
          error.message ??
          "Unable to retrieve available RIS requests.",
      },
      { status: 500 }
    );
  }
}
