
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import { pool } from "@/lib/db";
import type { PoolClient } from "pg";

export const dynamic = "force-dynamic";

type TokenPayload = {
  id?: string;
  userId?: string;
};

function isValidDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  );
}

export async function POST(request: NextRequest) {
  let client: PoolClient | null = null;
  let transactionStarted = false;

  try {
    // =========================================
    // AUTHENTICATION
    // =========================================

    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json(
        { message: "Unauthorized. Please log in again." },
        { status: 401 }
      );
    }

    const secret = process.env.JWT_SECRET;

    if (!secret) {
      console.error("JWT_SECRET is not configured.");

      return NextResponse.json(
        { message: "Server authentication configuration is missing." },
        { status: 500 }
      );
    }

    let decoded: TokenPayload;

    try {
      decoded = jwt.verify(token, secret) as TokenPayload;
    } catch {
      return NextResponse.json(
        { message: "Invalid or expired session." },
        { status: 401 }
      );
    }

    const userId = decoded.id ?? decoded.userId;

    if (!userId || !isUuid(userId)) {
      return NextResponse.json(
        { message: "Invalid user information in session." },
        { status: 401 }
      );
    }

    // =========================================
    // REQUEST VALIDATION
    // =========================================

    const body = await request.json();

    const checkAssignIds: unknown = body.check_assign_ids;
    const adviceDate: unknown = body.advice_date;
    const remarks: unknown = body.remarks;

    if (
      !Array.isArray(checkAssignIds) ||
      checkAssignIds.length === 0
    ) {
      return NextResponse.json(
        { message: "Please select at least one assigned check." },
        { status: 400 }
      );
    }

    const ids = [...new Set(checkAssignIds)];

    if (
      ids.some(
        (id) => typeof id !== "string" || !isUuid(id)
      )
    ) {
      return NextResponse.json(
        {
          message:
            "One or more selected check assignment IDs are invalid.",
        },
        { status: 400 }
      );
    }

    if (
      typeof adviceDate !== "string" ||
      !isValidDate(adviceDate)
    ) {
      console.error("Invalid advice date received:", adviceDate);

      return NextResponse.json(
        {
          message:
            "Invalid advice date. Expected a valid date in YYYY-MM-DD format.",
          received_date: adviceDate ?? null,
        },
        { status: 400 }
      );
    }

    const cleanRemarks =
      typeof remarks === "string" && remarks.trim()
        ? remarks.trim()
        : null;

    // =========================================
    // DATABASE CONNECTION
    // =========================================

    client = await pool.connect();

    await client.query("BEGIN");
    transactionStarted = true;

    // =========================================
    // GET AND LOCK ASSIGNED CHECKS
    // =========================================

    const selectedResult = await client.query(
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
      [ids]
    );

    if (selectedResult.rowCount !== ids.length) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return NextResponse.json(
        {
          message:
            "Some selected check assignments could not be found. Refresh the page and try again.",
        },
        { status: 404 }
      );
    }

    // =========================================
    // VALIDATE VOUCHER STATUS
    // =========================================

    const invalidVouchers = selectedResult.rows.filter(
      (row) => row.status !== "assigned"
    );

    if (invalidVouchers.length > 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return NextResponse.json(
        {
          message:
            "Only assigned disbursement vouchers can be included in check advice.",
          invalid_vouchers: invalidVouchers.map((row) => ({
            dv_no: row.dv_no,
            status: row.status,
          })),
        },
        { status: 409 }
      );
    }

    // =========================================
    // CHECK EXISTING ADVICE
    // =========================================

    const existingAdvice = await client.query(
      `
        SELECT check_assign_id
        FROM public.disbursement_check_advice
        WHERE check_assign_id = ANY($1::uuid[])
      `,
      [ids]
    );

    if (
      existingAdvice.rowCount &&
      existingAdvice.rowCount > 0
    ) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return NextResponse.json(
        {
          message:
            "One or more selected checks already have a check advice.",
        },
        { status: 409 }
      );
    }

    // =========================================
    // GENERATE ADVICE NUMBER
    // =========================================

    const adviceYear = Number(adviceDate.slice(0, 4));

    // Prevent simultaneous requests from generating
    // the same advice number for the same year.
    await client.query(
      `SELECT pg_advisory_xact_lock($1, $2)`,
      [20261201, adviceYear]
    );

    const numberResult = await client.query(
      `
        SELECT COALESCE(
          MAX(
            CAST(
              SUBSTRING(advice_number FROM 9) AS INTEGER
            )
          ),
          0
        ) AS last_number
        FROM public.disbursement_check_advice
        WHERE advice_number LIKE $1
      `,
      [`CA-${adviceYear}-%`]
    );

    const nextNumber =
      Number(numberResult.rows[0]?.last_number || 0) + 1;

    const adviceNumber = `CA-${adviceYear}-${String(
      nextNumber
    ).padStart(4, "0")}`;

    // =========================================
    // INSERT CHECK ADVICE RECORDS
    // =========================================

    const insertedRecords = [];

    for (const row of selectedResult.rows) {
      const insertResult = await client.query(
        `
          INSERT INTO public.disbursement_check_advice (
            check_assign_id,
            advice_number,
            advice_date,
            remarks,
            created_by
          )
          VALUES ($1, $2, $3::date, $4, $5)
          RETURNING
            id,
            check_assign_id,
            advice_number,
            advice_date
        `,
        [
          row.check_assign_id,
          adviceNumber,
          adviceDate,
          cleanRemarks,
          userId,
        ]
      );

      insertedRecords.push(insertResult.rows[0]);
    }

    // =========================================
    // UPDATE DISBURSEMENT VOUCHER STATUS
    // =========================================

    const dvIds = [
      ...new Set(
        selectedResult.rows.map((row) => row.dv_id)
      ),
    ];

    const updateResult = await client.query(
      `
        UPDATE public.disbursement_vouchers
        SET
          status = 'adviced',
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ANY($1::uuid[])
          AND status = 'assigned'
        RETURNING id, dv_no, status
      `,
      [dvIds]
    );

    if (updateResult.rowCount !== dvIds.length) {
      throw new Error(
        "Not all disbursement vouchers could be updated. The transaction was cancelled."
      );
    }

    // =========================================
    // VERIFY INSERTED ADVICE RECORDS
    // =========================================

    const verifyResult = await client.query(
      `
        SELECT COUNT(*)::integer AS total
        FROM public.disbursement_check_advice
        WHERE check_assign_id = ANY($1::uuid[])
          AND advice_number = $2
      `,
      [ids, adviceNumber]
    );

    const insertedCount = Number(
      verifyResult.rows[0]?.total || 0
    );

    if (insertedCount !== ids.length) {
      throw new Error(
        "Check advice verification failed. The transaction was cancelled."
      );
    }

    // =========================================
    // COMMIT
    // =========================================

    await client.query("COMMIT");
    transactionStarted = false;

    console.log("Check advice successfully created:", {
      adviceNumber,
      adviceDate,
      checksAdvised: insertedCount,
      vouchersUpdated: updateResult.rowCount,
    });

    return NextResponse.json(
      {
        success: true,
        message: `Check advice ${adviceNumber} successfully prepared.`,
        advice_number: adviceNumber,
        advice_date: adviceDate,
        checks_advised: insertedCount,
        vouchers_updated: updateResult.rowCount,
        records: insertedRecords,
      },
      { status: 201 }
    );
  } catch (error) {
    // =========================================
    // ROLLBACK
    // =========================================

    if (client && transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error(
          "Check advice rollback error:",
          rollbackError
        );
      }
    }

    console.error("POST check advice error:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "An unexpected error occurred while preparing check advice.",
      },
      { status: 500 }
    );
  } finally {
    // =========================================
    // RELEASE DATABASE CONNECTION
    // =========================================

    if (client) {
      client.release();
    }
  }
}
