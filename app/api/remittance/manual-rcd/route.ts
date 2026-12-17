
import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { randomUUID } from "crypto";
import { pool } from "@/lib/db";

type JwtPayload = {
  id?: string;
  username?: string;
  full_name?: string;
};

type ManualRCDBody = {
  report_no?: string;
  report_date?: string;
  fund_source_id?: string;
  collector_id?: string;
  date_from?: string;
  date_to?: string;
  total_collections?: number | string;
};

/* ============================================================
   DATE VALIDATION
============================================================ */

function normalizeDate(value: unknown): string | null {
  if (typeof value !== "string") return null;

  const date = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);

  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const parsed = new Date(Date.UTC(year, month - 1, day));

  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
}

/* ============================================================
   MONEY VALIDATION
============================================================ */

function moneyToCents(value: unknown): number | null {
  if (
    value === null ||
    value === undefined ||
    String(value).trim() === ""
  ) {
    return null;
  }

  const amount = Number(value);

  if (!Number.isFinite(amount) || amount <= 0) {
    return null;
  }

  const cents = Math.round(amount * 100);

  if (Math.abs(amount * 100 - cents) > 0.000001) {
    return null;
  }

  if (!Number.isSafeInteger(cents)) {
    return null;
  }

  return cents;
}

/* ============================================================
   POST: CREATE MANUAL RCD
============================================================ */

export async function POST(request: NextRequest) {
  /* ==========================================================
     AUTHENTICATION
  ========================================================== */

  const token = request.cookies.get("token")?.value;

  if (!token) {
    return NextResponse.json(
      {
        success: false,
        message: "Authentication required.",
      },
      { status: 401 }
    );
  }

  const jwtSecret = process.env.JWT_SECRET;

  if (!jwtSecret) {
    console.error("JWT_SECRET is not configured.");

    return NextResponse.json(
      {
        success: false,
        message: "Authentication configuration error.",
      },
      { status: 500 }
    );
  }

  let decoded: JwtPayload;

  try {
    decoded = jwt.verify(token, jwtSecret) as JwtPayload;
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: "Invalid or expired session.",
      },
      { status: 401 }
    );
  }

  if (!decoded?.id) {
    return NextResponse.json(
      {
        success: false,
        message: "Unable to determine logged-in user.",
      },
      { status: 401 }
    );
  }

  /* ==========================================================
     READ REQUEST BODY
  ========================================================== */

  let body: ManualRCDBody;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: "Invalid request body.",
      },
      { status: 400 }
    );
  }

  /* ==========================================================
     NORMALIZE INPUTS
  ========================================================== */

  const reportNo = String(body.report_no ?? "").trim();

  const reportDate = normalizeDate(body.report_date);

  const fundSourceId = String(
    body.fund_source_id ?? ""
  ).trim();

  const collectorId = String(
    body.collector_id ?? ""
  ).trim();

  const dateFrom = normalizeDate(body.date_from);
  const dateTo = normalizeDate(body.date_to);

  const totalCents = moneyToCents(
    body.total_collections
  );

  /* ==========================================================
     VALIDATE REPORT NUMBER
  ========================================================== */

  if (!reportNo) {
    return NextResponse.json(
      {
        success: false,
        message: "Report number is required.",
      },
      { status: 400 }
    );
  }

  if (reportNo.length > 100) {
    return NextResponse.json(
      {
        success: false,
        message: "Report number must not exceed 100 characters.",
      },
      { status: 400 }
    );
  }

  /* ==========================================================
     VALIDATE FUND SOURCE
  ========================================================== */

  if (!fundSourceId) {
    return NextResponse.json(
      {
        success: false,
        message: "Fund source is required.",
      },
      { status: 400 }
    );
  }

  /* ==========================================================
     VALIDATE COLLECTOR
  ========================================================== */

  if (!collectorId) {
    return NextResponse.json(
      {
        success: false,
        message: "Collector is required.",
      },
      { status: 400 }
    );
  }

  /* ==========================================================
     VALIDATE DATES
  ========================================================== */

  if (!reportDate || !dateFrom || !dateTo) {
    return NextResponse.json(
      {
        success: false,
        message: "Please provide valid dates.",
      },
      { status: 400 }
    );
  }

  if (dateFrom > dateTo) {
    return NextResponse.json(
      {
        success: false,
        message: "Date From cannot be later than Date To.",
      },
      { status: 400 }
    );
  }

  /* ==========================================================
     VALIDATE TOTAL COLLECTIONS
  ========================================================== */

  if (totalCents === null) {
    return NextResponse.json(
      {
        success: false,
        message:
          "Enter a valid total collection amount greater than zero with no more than two decimal places.",
      },
      { status: 400 }
    );
  }

  const totalCollections = totalCents / 100;

  /* ==========================================================
     DATABASE CONNECTION
  ========================================================== */

  let client;

  try {
    client = await pool.connect();
  } catch (error) {
    console.error("Manual RCD database connection error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to connect to the database.",
      },
      { status: 500 }
    );
  }

  let transactionStarted = false;

  try {
    /* ========================================================
       VERIFY LOGGED-IN USER
    ======================================================== */

    const userResult = await client.query(
      `
        SELECT
          id,
          username,
          full_name
        FROM users
        WHERE id = $1
        LIMIT 1
      `,
      [decoded.id]
    );

    if (userResult.rows.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Logged-in user was not found.",
        },
        { status: 401 }
      );
    }

    const loggedInUser = userResult.rows[0];

    /* ========================================================
       GET SELECTED COLLECTOR
    ======================================================== */

    const collectorResult = await client.query(
      `
        SELECT
          id,
          username,
          full_name
        FROM users
        WHERE id = $1
        LIMIT 1
      `,
      [collectorId]
    );

    if (collectorResult.rows.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Selected collector was not found.",
        },
        { status: 404 }
      );
    }

    const collector = collectorResult.rows[0];

    /* ========================================================
       GET FUND SOURCE
    ======================================================== */

    const fundResult = await client.query(
      `
        SELECT
          id,
          fund_code,
          fund_name,
          acronym
        FROM fund_sources
        WHERE id = $1
          AND is_active = TRUE
        LIMIT 1
      `,
      [fundSourceId]
    );

    if (fundResult.rows.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Fund source not found or inactive.",
        },
        { status: 404 }
      );
    }

    const fundSource = fundResult.rows[0];

    /* ========================================================
       START DATABASE TRANSACTION
    ======================================================== */

    await client.query("BEGIN");
    transactionStarted = true;

    /* ========================================================
       LOCK REPORT NUMBER CHECK
    ======================================================== */

    await client.query(
      `
        SELECT pg_advisory_xact_lock(
          hashtext('MANUAL_RCD_REPORT_NUMBER')
        )
      `
    );

    /* ========================================================
       CHECK DUPLICATE REPORT NUMBER
    ======================================================== */

    const duplicateResult = await client.query(
      `
        SELECT id
        FROM rcd_transaction
        WHERE LOWER(TRIM(report_no)) = LOWER(TRIM($1))
        LIMIT 1
      `,
      [reportNo]
    );

    if (duplicateResult.rows.length > 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return NextResponse.json(
        {
          success: false,
          message: "Report number already exists.",
        },
        { status: 409 }
      );
    }

    /* ========================================================
       CREATE RCD TRANSACTION

       rcd_by = SELECTED COLLECTOR

       No collector_id column is used.
    ======================================================== */

    const rcdId = randomUUID();

    const rcdResult = await client.query(
      `
        INSERT INTO rcd_transaction (
          id,
          report_no,
          report_date,
          fund_source_id,
          date_from,
          date_to,
          total_collections,
          total_remittances,
          total_deposits,
          balance,
          status,
          created_at,
          updated_at,
          rcd_by
        )
        VALUES (
          $1,
          $2,
          $3,
          $4,
          $5,
          $6,
          $7,
          0,
          0,
          $7,
          'FOR REMITTANCE',
          CURRENT_TIMESTAMP,
          CURRENT_TIMESTAMP,
          $8
        )
        RETURNING *
      `,
      [
        rcdId,
        reportNo,
        reportDate,
        fundSource.id,
        dateFrom,
        dateTo,
        totalCollections,
        collector.id,
      ]
    );

    const rcd = rcdResult.rows[0];

    /* ========================================================
       COMMIT
    ======================================================== */

    await client.query("COMMIT");
    transactionStarted = false;

    return NextResponse.json(
      {
        success: true,
        message: "Manual RCD created successfully.",

        rcd: {
          ...rcd,
          total_collections: Number(rcd.total_collections),
          total_remittances: Number(rcd.total_remittances),
          total_deposits: Number(rcd.total_deposits),
          balance: Number(rcd.balance),
        },

        fund_source: fundSource,

        collector: {
          id: collector.id,
          username: collector.username,
          full_name: collector.full_name,
        },

        created_by: {
          id: loggedInUser.id,
          username: loggedInUser.username,
          full_name: loggedInUser.full_name,
        },
      },
      { status: 201 }
    );

  } catch (error) {
    /* ========================================================
       ROLLBACK
    ======================================================== */

    if (transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error(
          "Manual RCD rollback error:",
          rollbackError
        );
      }
    }

    console.error("MANUAL RCD API ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Unable to create manual RCD.",
      },
      { status: 500 }
    );

  } finally {
    client.release();
  }
}
