
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";

export async function POST(request: Request) {
  const client = await pool.connect();
  let transactionStarted = false;

  try {
    // =====================================================
    // AUTHENTICATION
    // =====================================================
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json(
        { message: "Unauthorized. Please log in." },
        { status: 401 }
      );
    }

    const jwtSecret = process.env.JWT_SECRET;

    if (!jwtSecret) {
      throw new Error("JWT_SECRET is not configured.");
    }

    let userId: string;

    try {
      const decoded = jwt.verify(token, jwtSecret) as {
        id?: string;
        userId?: string;
      };

      userId = decoded.id ?? decoded.userId ?? "";

      // Validate UUID
      const uuidRegex =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

      if (!uuidRegex.test(userId)) {
        return NextResponse.json(
          { message: "Invalid user session." },
          { status: 401 }
        );
      }
    } catch {
      return NextResponse.json(
        { message: "Invalid or expired session." },
        { status: 401 }
      );
    }

    // =====================================================
    // REQUEST BODY
    // =====================================================
    const body = await request.json();

    const { check_assign_ids, advice_date, remarks } = body;

    if (
      !Array.isArray(check_assign_ids) ||
      check_assign_ids.length === 0
    ) {
      return NextResponse.json(
        { message: "Please select at least one check." },
        { status: 400 }
      );
    }

    if (!advice_date) {
      return NextResponse.json(
        { message: "Advice date is required." },
        { status: 400 }
      );
    }

    const checkAssignIds = [
      ...new Set(check_assign_ids),
    ];

    // =====================================================
    // BEGIN TRANSACTION
    // =====================================================
    await client.query("BEGIN");
    transactionStarted = true;

    // =====================================================
    // LOCK SELECTED CHECK ASSIGNMENTS AND VOUCHERS
    // =====================================================
    const checkResult = await client.query(
      `
      SELECT
        dca.id AS check_assign_id,
        dca.dv_id,
        dca.check_number,
        dca.amount,
        dv.dv_no,
        dv.status
      FROM public.disbursement_check_assign dca
      INNER JOIN public.disbursement_vouchers dv
        ON dv.id = dca.dv_id
      WHERE dca.id = ANY($1::uuid[])
      ORDER BY dca.id
      FOR UPDATE OF dca, dv
      `,
      [checkAssignIds]
    );

    if (checkResult.rows.length !== checkAssignIds.length) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return NextResponse.json(
        {
          message:
            "Some selected check assignments no longer exist.",
        },
        { status: 404 }
      );
    }

    // =====================================================
    // CHECK IF ALREADY ADVISED
    // =====================================================
    const alreadyAdvisedResult = await client.query(
      `
      SELECT check_assign_id
      FROM public.disbursement_check_advice
      WHERE check_assign_id = ANY($1::uuid[])
      `,
      [checkAssignIds]
    );

    if (alreadyAdvisedResult.rows.length > 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return NextResponse.json(
        {
          message:
            "One or more selected checks have already been advised.",
        },
        { status: 409 }
      );
    }

    // =====================================================
    // GENERATE ADVICE NUMBER
    // Format: CA-YYYY-0001
    // =====================================================
    const year = new Date(advice_date).getFullYear();

    await client.query(
      `SELECT pg_advisory_xact_lock($1, $2)`,
      [20261201, year]
    );

    const sequenceResult = await client.query(
      `
      SELECT COALESCE(
        MAX(
          CAST(
            SUBSTRING(advice_number FROM 9)
            AS INTEGER
          )
        ),
        0
      ) AS last_number
      FROM public.disbursement_check_advice
      WHERE advice_number LIKE $1
      `,
      [`CA-${year}-%`]
    );

    const nextNumber =
      Number(sequenceResult.rows[0].last_number) + 1;

    const adviceNumber = `CA-${year}-${String(
      nextNumber
    ).padStart(4, "0")}`;

    // =====================================================
    // INSERT CHECK ADVICE RECORDS
    // created_by = LOGGED-IN USER UUID
    // =====================================================
    const insertAdviceQuery = `
      INSERT INTO public.disbursement_check_advice (
        check_assign_id,
        advice_number,
        advice_date,
        remarks,
        created_by
      )
      VALUES ($1, $2, $3, $4, $5)
    `;

    for (const id of checkAssignIds) {
      await client.query(insertAdviceQuery, [
        id,
        adviceNumber,
        advice_date,
        remarks || null,
        userId,
      ]);
    }

    // =====================================================
    // UPDATE DISBURSEMENT VOUCHER STATUS
    // =====================================================
    const dvIds = [
      ...new Set(
        checkResult.rows.map((row) => row.dv_id)
      ),
    ];

    await client.query(
      `
      UPDATE public.disbursement_vouchers
      SET
        status = 'adviced',
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ANY($1::uuid[])
      `,
      [dvIds]
    );

    // =====================================================
    // COMMIT
    // =====================================================
    await client.query("COMMIT");
    transactionStarted = false;

    return NextResponse.json(
      {
        message: "Check advice successfully prepared.",
        advice_number: adviceNumber,
        advice_date,
        checks_advised: checkAssignIds.length,
        vouchers_updated: dvIds.length,
      },
      { status: 201 }
    );
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error(
          "Check advice rollback error:",
          rollbackError
        );
      }
    }

    console.error(
      "Prepare check advice API error:",
      error
    );

    return NextResponse.json(
      {
        message:
          error instanceof Error
            ? error.message
            : "Failed to prepare check advice.",
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
