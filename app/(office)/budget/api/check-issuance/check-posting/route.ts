import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";

export async function POST(req: Request) {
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
        { error: "Unauthorized. Please log in." },
        { status: 401 }
      );
    }

    const jwtSecret = process.env.JWT_SECRET;

    if (!jwtSecret) {
      throw new Error("JWT_SECRET is not configured.");
    }

    let posted_by: string;

    try {
      const decoded = jwt.verify(token, jwtSecret) as {
        id?: string;
        userId?: string;
      };

      posted_by = decoded.id ?? decoded.userId ?? "";

      // Validate UUID
      const uuidRegex =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

      if (!uuidRegex.test(posted_by)) {
        return NextResponse.json(
          { error: "Invalid user session." },
          { status: 401 }
        );
      }
    } catch {
      return NextResponse.json(
        { error: "Invalid or expired session." },
        { status: 401 }
      );
    }

    // =====================================================
    // REQUEST BODY
    // =====================================================
    const body = await req.json();

    const {
      check_assign_id,
      check_advice_id,
      posting_date,
      remarks,
    } = body;

    if (!check_assign_id || !check_advice_id) {
      return NextResponse.json(
        { error: "Check assignment and advice are required." },
        { status: 400 }
      );
    }

    const effectivePostingDate =
      posting_date || new Date().toISOString().slice(0, 10);

    const postingYear = Number(
      effectivePostingDate.slice(0, 4)
    );

    if (
      !Number.isInteger(postingYear) ||
      postingYear < 1900 ||
      postingYear > 9999
    ) {
      return NextResponse.json(
        { error: "Invalid posting date." },
        { status: 400 }
      );
    }

    // =====================================================
    // BEGIN TRANSACTION
    // =====================================================
    await client.query("BEGIN");
    transactionStarted = true;

    // =====================================================
    // VALIDATE ASSIGNMENT AND ADVICE
    // =====================================================
    const validation = await client.query(
      `
      SELECT
        dca.id AS check_assign_id,
        dca.dv_id,
        dcaad.id AS check_advice_id
      FROM public.disbursement_check_assign dca
      INNER JOIN public.disbursement_check_advice dcaad
        ON dcaad.check_assign_id = dca.id
      WHERE dca.id = $1
        AND dcaad.id = $2
      FOR UPDATE OF dca
      `,
      [check_assign_id, check_advice_id]
    );

    if (validation.rowCount === 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return NextResponse.json(
        { error: "Invalid check assignment or advice reference." },
        { status: 400 }
      );
    }

    const dvId = validation.rows[0].dv_id;

    // =====================================================
    // LOCK DV RECORD AND VALIDATE STATUS
    // =====================================================
    const dvResult = await client.query(
      `
      SELECT id, status
      FROM public.disbursement_vouchers
      WHERE id = $1
      FOR UPDATE
      `,
      [dvId]
    );

    if (dvResult.rowCount === 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return NextResponse.json(
        { error: "Disbursement voucher not found." },
        { status: 404 }
      );
    }

    const currentStatus = String(
      dvResult.rows[0].status
    ).toLowerCase();

    if (currentStatus === "posted") {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return NextResponse.json(
        { error: "This disbursement voucher is already posted." },
        { status: 409 }
      );
    }

    // DV must already be advised
    if (currentStatus !== "adviced") {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return NextResponse.json(
        {
          error: `Cannot post check. Current DV status is '${currentStatus}'. The DV must be advised first.`,
        },
        { status: 400 }
      );
    }

    // =====================================================
    // PREVENT DUPLICATE CHECK POSTING
    // =====================================================
    const existing = await client.query(
      `
      SELECT id
      FROM public.disbursement_check_posting
      WHERE check_assign_id = $1
         OR check_advice_id = $2
      `,
      [check_assign_id, check_advice_id]
    );

    if (existing.rowCount && existing.rowCount > 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return NextResponse.json(
        { error: "This check has already been posted." },
        { status: 409 }
      );
    }

    // =====================================================
    // GENERATE POSTING NUMBER
    // =====================================================
    const postingNumber = `CP-${postingYear}-${Date.now()}`;

    // =====================================================
    // INSERT CHECK POSTING
    // posted_by = LOGGED-IN USER UUID
    // =====================================================
    const postingResult = await client.query(
      `
      INSERT INTO public.disbursement_check_posting (
        check_assign_id,
        check_advice_id,
        posting_number,
        posting_date,
        remarks,
        posted_by
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
      `,
      [
        check_assign_id,
        check_advice_id,
        postingNumber,
        effectivePostingDate,
        remarks || null,
        posted_by,
      ]
    );

    // =====================================================
    // UPDATE DV STATUS
    // =====================================================
    await client.query(
      `
      UPDATE public.disbursement_vouchers
      SET
        status = 'posted',
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      `,
      [dvId]
    );

    // =====================================================
    // COMMIT
    // =====================================================
    await client.query("COMMIT");
    transactionStarted = false;

    return NextResponse.json(
      {
        message: "Check posted successfully.",
        posting: postingResult.rows[0],
      },
      { status: 201 }
    );
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error(
          "Check posting rollback error:",
          rollbackError
        );
      }
    }

    console.error("Check posting error:", error);

    return NextResponse.json(
      { error: "Failed to post check." },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}