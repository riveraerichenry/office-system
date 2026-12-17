
import { NextRequest, NextResponse } from "next/server";
import { authorize } from "@/lib/authorize";
import { pool } from "@/lib/db";
import { MODULE_PATHS } from "@/lib/module-paths";

// ============================================================
// GET - LOGGED-IN USER'S RIS REQUESTS WITH ISSUED BOOKLETS
// ============================================================

export async function GET(req: NextRequest) {
  try {
    const user = await authorize(
      req,
      MODULE_PATHS.RIS,
      "view"
    );

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") ?? "";

    const result = await pool.query(
      `
      SELECT
          rr.id,
          rr.ris_no,
          rr.request_date,
          rr.created_at,
          rr.status,
          rr.remarks,

          u.full_name AS accountable_officer,

          COALESCE(summary.quantity, 0) AS quantity,

          COALESCE(
              booklet_data.booklets,
              '[]'::json
          ) AS booklets

      FROM ris_requests rr

      LEFT JOIN users u
          ON u.id = rr.requested_by

      -- TOTAL REQUESTED QUANTITY
      LEFT JOIN LATERAL (
          SELECT
              SUM(ri.quantity) AS quantity
          FROM ris_request_items ri
          WHERE ri.ris_request_id = rr.id
            AND ri.is_active = TRUE
      ) summary ON TRUE

      -- BOOKLET ASSIGNMENTS
      LEFT JOIN LATERAL (
          SELECT
              json_agg(
                  json_build_object(
                      'rat_id', rh.id,
                      'rat_no', rh.rat_no,

                      'ris_request_item_id', ri.id,

                      'accountable_form_id', af.id,
                      'form_code', af.form_code,
                      'form_name', af.form_name,

                      'booklet_registration_id', sbr.id,
                      'booklet_no', sbr.control_no,

                      'fiscal_year', sbr.fiscal_year,
                      'series', sbr.series,

                      'series_from', sbr.beginning_or,
                      'series_to', sbr.ending_or,

                      'receipt_count', sbr.receipt_count,
                      'current_or', sbr.current_or,

                      'booklet_status', sbr.status,

                      'issued_at', rati.issued_at,
                      'remarks', rati.remarks
                  )
                  ORDER BY sbr.control_no
              ) AS booklets

          FROM rat_headers rh

          INNER JOIN rat_items rati
              ON rati.rat_id = rh.id
              AND rati.is_active = TRUE

          INNER JOIN ris_request_items ri
              ON ri.id = rati.ris_request_item_id
              AND ri.is_active = TRUE

          INNER JOIN smi_booklet_registration sbr
              ON sbr.id = rati.booklet_registration_id
              AND sbr.is_active = TRUE

          INNER JOIN accountable_forms af
              ON af.id = ri.accountable_form_id

          WHERE
              rh.ris_id = rr.id
              AND rh.is_active = TRUE

      ) booklet_data ON TRUE

      WHERE
          rr.is_active = TRUE
          AND rr.requested_by = $1

          AND (
              rr.ris_no ILIKE $2
              OR u.full_name ILIKE $2
              OR rr.status ILIKE $2

              OR EXISTS (
                  SELECT 1

                  FROM ris_request_items sri

                  INNER JOIN rat_items srat
                      ON srat.ris_request_item_id = sri.id
                      AND srat.is_active = TRUE

                  INNER JOIN smi_booklet_registration ssbr
                      ON ssbr.id = srat.booklet_registration_id
                      AND ssbr.is_active = TRUE

                  WHERE
                      sri.ris_request_id = rr.id
                      AND ssbr.control_no ILIKE $2
              )
          )

      ORDER BY
          rr.created_at DESC,
          rr.request_date DESC,
          rr.ris_no DESC
      `,
      [
        user.id,
        `%${search}%`,
      ]
    );

    return NextResponse.json({
      success: true,
      data: result.rows,
    });

  } catch (err: any) {
    console.error("GET RIS ERROR:", err);

    return NextResponse.json(
      {
        success: false,
        message: err.message,
      },
      {
        status: 500,
      }
    );
  }
}

// ============================================================
// POST - CREATE RIS REQUEST
// ============================================================

export async function POST(req: NextRequest) {
  const client = await pool.connect();

  try {
    const user = await authorize(
      req,
      MODULE_PATHS.RIS,
      "add"
    );

    const body = await req.json();

    const {
      request_date,
      remarks,
      items,
    } = body;

    if (!items || items.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Please add at least one accountable form.",
        },
        { status: 400 }
      );
    }

    await client.query("BEGIN");

    // GENERATE RIS NUMBER
    const year = new Date().getFullYear();

    const risResult = await client.query(
      `
      SELECT ris_no
      FROM ris_requests
      WHERE ris_no LIKE $1
      ORDER BY ris_no DESC
      LIMIT 1
      `,
      [`RIS-${year}-%`]
    );

    let nextNumber = 1;

    if (risResult.rows.length > 0) {
      const lastRis = risResult.rows[0].ris_no;
      const lastSequence = parseInt(lastRis.split("-")[2]);

      nextNumber = lastSequence + 1;
    }

    const risNo = `RIS-${year}-${String(nextNumber).padStart(6, "0")}`;

    // INSERT RIS HEADER
    const header = await client.query(
      `
      INSERT INTO ris_requests
      (
        ris_no,
        request_date,
        requested_by,
        status,
        remarks,
        created_by,
        updated_by
      )
      VALUES
      (
        $1, $2, $3, $4, $5, $6, $7
      )
      RETURNING id
      `,
      [
        risNo,
        request_date,
        user.id,
        "Pending",
        remarks ?? "",
        user.id,
        user.id,
      ]
    );

    const risRequestId = header.rows[0].id;

    // INSERT RIS ITEMS
    for (const item of items) {
      await client.query(
        `
        INSERT INTO ris_request_items
        (
          ris_request_id,
          accountable_form_id,
          quantity,
          remarks,
          created_by,
          updated_by
        )
        VALUES
        (
          $1, $2, $3, $4, $5, $6
        )
        `,
        [
          risRequestId,
          item.accountable_form_id,
          item.quantity,
          item.remarks ?? "",
          user.id,
          user.id,
        ]
      );
    }

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      message: "RIS request created successfully.",
      data: {
        id: risRequestId,
        ris_no: risNo,
      },
    });

  } catch (err: any) {
    await client.query("ROLLBACK");

    console.error("POST RIS ERROR:", err);

    return NextResponse.json(
      {
        success: false,
        message: err.message,
      },
      {
        status: 500,
      }
    );

  } finally {
    client.release();
  }
}
