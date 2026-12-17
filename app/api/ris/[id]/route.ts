
import { NextRequest, NextResponse } from "next/server";
import { authorize } from "@/lib/authorize";
import { pool } from "@/lib/db";
import { MODULE_PATHS } from "@/lib/module-paths";

type Params = {
  params: Promise<{
    id: string;
  }>;
};

export async function GET(
  req: NextRequest,
  { params }: Params
) {
  try {
    const user = await authorize(
      req,
      MODULE_PATHS.RIS,
      "view"
    );

    const { id } = await params;

    // ========================================================
    // RIS HEADER - ONLY THE LOGGED-IN USER'S REQUEST
    // ========================================================

    const headerResult = await pool.query(
      `
      SELECT
          rr.id,
          rr.ris_no,
          rr.request_date,
          rr.status,
          rr.remarks,

          rr.requested_by,
          rr.approved_date,

          rr.created_at,
          rr.submitted_at,
          rr.reviewed_at,
          rr.returned_at,
          rr.rejected_at,
          rr.cancelled_at,

          rr.rejection_reason,
          rr.return_reason,

          requester.full_name AS requested_by,
          approver.full_name AS approved_by

      FROM ris_requests rr

      LEFT JOIN users requester
          ON requester.id = rr.requested_by

      LEFT JOIN users approver
          ON approver.id = rr.approved_by

      WHERE
          rr.id = $1
          AND rr.requested_by = $2
          AND rr.is_active = TRUE

      LIMIT 1
      `,
      [id, user.id]
    );

    if (headerResult.rows.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "RIS not found.",
        },
        { status: 404 }
      );
    }

    // ========================================================
    // RIS ITEMS WITH ACTUAL BOOKLET ASSIGNMENTS
    // ========================================================

    const itemResult = await pool.query(
      `
      SELECT
          ri.id,
          ri.accountable_form_id,

          af.form_code,
          af.form_name,

          ri.quantity,
          ri.remarks,

          COALESCE(
              booklet_data.booklets,
              '[]'::json
          ) AS booklets

      FROM ris_request_items ri

      INNER JOIN accountable_forms af
          ON af.id = ri.accountable_form_id

      LEFT JOIN LATERAL (
          SELECT
              json_agg(
                  json_build_object(
                      'rat_id', rh.id,
                      'rat_no', rh.rat_no,

                      'rat_item_id', rati.id,

                      'booklet_registration_id', sbr.id,
                      'booklet_no', sbr.control_no,

                      'fiscal_year', sbr.fiscal_year,
                      'series', sbr.series,

                      'series_from', sbr.beginning_or,
                      'series_to', sbr.ending_or,

                      'receipt_count', sbr.receipt_count,
                      'current_or', sbr.current_or,

                      'booklet_status', sbr.status,

                      'issued_by', rati.issued_by,
                      'issued_at', rati.issued_at,
                      'remarks', rati.remarks
                  )
                  ORDER BY sbr.control_no
              ) AS booklets

          FROM rat_items rati

          INNER JOIN rat_headers rh
              ON rh.id = rati.rat_id
              AND rh.ris_id = ri.ris_request_id
              AND rh.is_active = TRUE

          INNER JOIN smi_booklet_registration sbr
              ON sbr.id = rati.booklet_registration_id
              AND sbr.is_active = TRUE

          WHERE
              rati.ris_request_item_id = ri.id
              AND rati.is_active = TRUE

      ) booklet_data ON TRUE

      WHERE
          ri.ris_request_id = $1
          AND ri.is_active = TRUE

      ORDER BY af.form_code
      `,
      [id]
    );

    // ========================================================
    // RESPONSE
    // ========================================================

    return NextResponse.json({
      success: true,
      data: {
        ...headerResult.rows[0],
        items: itemResult.rows,
      },
    });

  } catch (err: any) {
    console.error("GET RIS DETAILS ERROR:", err);

    return NextResponse.json(
      {
        success: false,
        message: err.message,
      },
      { status: 500 }
    );
  }
}
