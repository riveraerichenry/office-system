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

    let released_by: string;

    try {
      const decoded = jwt.verify(token, jwtSecret) as {
        id?: string;
        userId?: string;
      };

      released_by = decoded.id ?? decoded.userId ?? "";

      // Validate UUID
      const uuidRegex =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

      if (!uuidRegex.test(released_by)) {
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
      check_posting_id,
      release_date,
      released_to,
      recipient_id_type,
      recipient_id_number,
      remarks,
    } = body;

    if (!check_posting_id) {
      return NextResponse.json(
        { error: "Check posting is required." },
        { status: 400 }
      );
    }

    if (!released_to || !String(released_to).trim()) {
      return NextResponse.json(
        { error: "Recipient name is required." },
        { status: 400 }
      );
    }

    const effectiveReleaseDate =
      release_date || new Date().toISOString().slice(0, 10);

    const releaseYear = Number(
      effectiveReleaseDate.slice(0, 4)
    );

    if (
      !Number.isInteger(releaseYear) ||
      releaseYear < 1900 ||
      releaseYear > 9999
    ) {
      return NextResponse.json(
        { error: "Invalid release date." },
        { status: 400 }
      );
    }

    // =====================================================
    // BEGIN TRANSACTION
    // =====================================================
    await client.query("BEGIN");
    transactionStarted = true;

    // =====================================================
    // LOCK POSTING RECORD AND VALIDATE DV
    // =====================================================
    const postingResult = await client.query(
      `
      SELECT
        dcp.id AS check_posting_id,
        dca.dv_id,
        dv.status
      FROM public.disbursement_check_posting dcp
      INNER JOIN public.disbursement_check_assign dca
        ON dca.id = dcp.check_assign_id
      INNER JOIN public.disbursement_vouchers dv
        ON dv.id = dca.dv_id
      WHERE dcp.id = $1
      FOR UPDATE OF dcp
      `,
      [check_posting_id]
    );

    if (postingResult.rowCount === 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return NextResponse.json(
        { error: "Posted check not found." },
        { status: 404 }
      );
    }

    const posting = postingResult.rows[0];
    const dvId = posting.dv_id;
    const currentStatus = String(posting.status).toLowerCase();

    // =====================================================
    // VALIDATE DV STATUS
    // =====================================================
    if (currentStatus === "released") {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return NextResponse.json(
        { error: "This disbursement voucher has already been released." },
        { status: 409 }
      );
    }

    if (currentStatus !== "posted") {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return NextResponse.json(
        {
          error: `Cannot release check. Current DV status is '${currentStatus}'. The DV must be posted first.`,
        },
        { status: 400 }
      );
    }

    // =====================================================
    // PREVENT DUPLICATE RELEASE
    // =====================================================
    const existingRelease = await client.query(
      `
      SELECT id
      FROM public.disbursement_check_release
      WHERE check_posting_id = $1
      `,
      [check_posting_id]
    );

    if (
      existingRelease.rowCount &&
      existingRelease.rowCount > 0
    ) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return NextResponse.json(
        { error: "This check has already been released." },
        { status: 409 }
      );
    }

    // =====================================================
    // GENERATE RELEASE NUMBER
    // =====================================================
    const releaseNumber = `CR-${releaseYear}-${Date.now()}`;

    // =====================================================
    // INSERT CHECK RELEASE
    // released_by = LOGGED-IN USER UUID
    // =====================================================
    const result = await client.query(
      `
      INSERT INTO public.disbursement_check_release (
        check_posting_id,
        release_number,
        release_date,
        released_to,
        recipient_id_type,
        recipient_id_number,
        remarks,
        released_by
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
      `,
      [
        check_posting_id,
        releaseNumber,
        effectiveReleaseDate,
        String(released_to).trim(),
        recipient_id_type || null,
        recipient_id_number || null,
        remarks || null,
        released_by,
      ]
    );

    // =====================================================
    // UPDATE DV STATUS TO RELEASED
    // =====================================================
    await client.query(
      `
      UPDATE public.disbursement_vouchers
      SET
        status = 'released',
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
        message: "Check released successfully.",
        release: result.rows[0],
      },
      { status: 201 }
    );
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error(
          "Check releasing rollback error:",
          rollbackError
        );
      }
    }

    console.error("Check releasing error:", error);

    return NextResponse.json(
      { error: "Failed to release check." },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}