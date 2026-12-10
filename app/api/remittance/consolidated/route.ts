
import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { pool } from "@/lib/db";

/* ============================================================
   CONSTANTS
============================================================ */

const GENERAL_FUND_ID = "c3fccaef-ba38-4fb0-8179-d3249ec712f6";

/* ============================================================
   AUTHENTICATION
============================================================ */

async function authenticateUser(request: NextRequest) {
  const token = request.cookies.get("token")?.value;

  if (!token) {
    throw new Error("Unauthorized");
  }

  let decoded: { id: string };

  try {
    decoded = jwt.verify(
      token,
      process.env.JWT_SECRET!
    ) as { id: string };
  } catch (error) {
    console.error("JWT verification error:", error);
    throw new Error("Invalid or expired token");
  }

  const userResult = await pool.query(
    `
      SELECT
        id,
        full_name,
        username
      FROM users
      WHERE id = $1
      LIMIT 1
    `,
    [decoded.id]
  );

  if (userResult.rows.length === 0) {
    throw new Error("User not found");
  }

  return userResult.rows[0];
}

/* ============================================================
   NATURAL SORTING

   Example:
   REM-2
   REM-3
   REM-10
============================================================ */

function compareRemittanceNumbers(
  a: string | null | undefined,
  b: string | null | undefined
) {
  return new Intl.Collator(undefined, {
    numeric: true,
    sensitivity: "base",
  }).compare(String(a || ""), String(b || ""));
}

/* ============================================================
   GET CONSOLIDATED RCD LIST

   DATE SOURCE:
   rcd_consolidated_transaction.created_at

   ACCOUNTABLE:
   prepared_by -> users.id -> users.full_name
============================================================ */

export async function GET(request: NextRequest) {
  try {
    await authenticateUser(request);

    const { searchParams } = new URL(request.url);

    const dateFrom = searchParams.get("date_from");
    const dateTo = searchParams.get("date_to");
    const fundSourceId = searchParams.get("fund_source_id");

    /* ========================================================
       FILTERS
    ======================================================== */

    const conditions: string[] = [];
    const values: string[] = [];
    let parameterIndex = 1;

    // Filter using created_at, not consolidated_date.
    if (dateFrom) {
      conditions.push(
        `c.created_at::date >= $${parameterIndex}::date`
      );

      values.push(dateFrom);
      parameterIndex++;
    }

    if (dateTo) {
      conditions.push(
        `c.created_at::date <= $${parameterIndex}::date`
      );

      values.push(dateTo);
      parameterIndex++;
    }

    if (fundSourceId) {
      conditions.push(
        `c.fund_source_id = $${parameterIndex}`
      );

      values.push(fundSourceId);
      parameterIndex++;
    }

    const whereClause =
      conditions.length > 0
        ? `WHERE ${conditions.join(" AND ")}`
        : "";

    /* ========================================================
       GET CONSOLIDATED RCDs

       consolidatedDate comes from created_at.
    ======================================================== */

    const result = await pool.query(
      `
        SELECT
          c.id,
          c.consolidated_no,
          c.consolidated_date,
          c.created_at,
          c.updated_at,
          c.fund_source_id,
          c.total_amount,
          c.status,
          c.remarks,
          c.prepared_by,
          c.approved_by,
          c.approved_at,

          fs.fund_code,
          fs.fund_name,
          fs.acronym,

          prepared_user.full_name AS accountable

        FROM rcd_consolidated_transaction c

        LEFT JOIN fund_sources fs
          ON fs.id = c.fund_source_id

        LEFT JOIN users prepared_user
          ON prepared_user.id = c.prepared_by

        ${whereClause}

        ORDER BY
          c.created_at DESC
      `,
      values
    );

    /* ========================================================
       GET ACTIVE FUND SOURCES
    ======================================================== */

    const fundSourceResult = await pool.query(
      `
        SELECT
          id,
          fund_code,
          fund_name,
          acronym
        FROM fund_sources
        WHERE COALESCE(is_active, TRUE) = TRUE
        ORDER BY fund_code ASC
      `
    );

    /* ========================================================
       MAP CONSOLIDATED RCDs

       IMPORTANT:
       consolidatedDate = row.created_at
    ======================================================== */

    const transactions = result.rows.map((row) => ({
      id: row.id,

      consolidatedNo: row.consolidated_no,

      // Use created_at for the table's displayed date.
      consolidatedDate: row.created_at,

      // Preserve the original database date separately.
      originalConsolidatedDate: row.consolidated_date,

      fundSourceId: row.fund_source_id,

      fundCode: row.fund_code || "",
      fundName: row.fund_name || "",
      fundAcronym: row.acronym || null,

      accountable: row.accountable || "",

      totalAmount: Number(row.total_amount || 0),

      status: row.status,
      remarks: row.remarks,

      preparedBy: row.prepared_by,
      approvedBy: row.approved_by,
      approvedAt: row.approved_at,

      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));

    /* ========================================================
       MAP FUND SOURCES
    ======================================================== */

    const fundSources = fundSourceResult.rows.map((row) => ({
      id: row.id,
      fundCode: row.fund_code,
      fundName: row.fund_name,
      acronym: row.acronym,
    }));

    /* ========================================================
       RESPONSE
    ======================================================== */

    return NextResponse.json({
      success: true,
      count: transactions.length,
      transactions,
      fundSources,
    });
  } catch (error) {
    console.error(
      "GET /api/remittance/consolidated error:",
      error
    );

    const message =
      error instanceof Error
        ? error.message
        : "Failed to load consolidated RCDs";

    const status =
      message === "Unauthorized" ||
      message === "Invalid or expired token"
        ? 401
        : 500;

    return NextResponse.json(
      {
        success: false,
        error: message,
      },
      { status }
    );
  }
}

/* ============================================================
   POST CREATE CONSOLIDATED RCD

   EXISTING WORKFLOW PRESERVED

   FUND SOURCE RULE:
   - Same fund source: use that fund source.
   - Multiple fund sources: use General Fund.
   - Individual remittance fund sources remain unchanged.
============================================================ */

export async function POST(request: NextRequest) {
  const client = await pool.connect();

  let transactionStarted = false;

  try {
    const currentUser = await authenticateUser(request);

    const body = await request.json();

    const remittanceIds: unknown[] = Array.isArray(
      body.remittance_ids
    )
      ? body.remittance_ids
      : [];

    // Kept for compatibility with the existing request body.
    const requestedFundSourceId =
      body.fund_source_id || null;

    if (remittanceIds.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error:
            "No remittance transactions were selected.",
        },
        { status: 400 }
      );
    }

    /* ========================================================
       REMOVE INVALID AND DUPLICATE IDS
    ======================================================== */

    const uniqueRemittanceIds = [
      ...new Set(
        remittanceIds.filter(
          (id): id is string =>
            typeof id === "string" && id.trim() !== ""
        )
      ),
    ];

    if (uniqueRemittanceIds.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid remittance IDs.",
        },
        { status: 400 }
      );
    }

    await client.query("BEGIN");
    transactionStarted = true;

    /* ========================================================
       LOCK SELECTED REMITTANCES

       FUND SOURCE:
       rcd_remittance_transactions.fund_source_id

       Do not get the fund source from rcd_transaction.
    ======================================================== */

    const remittanceResult = await client.query(
      `
        SELECT
          rmt.id,
          rmt.remittance_no,
          rmt.remittance_date,
          rmt.total_amount,
          rmt.status,
          rmt.rcd_transaction_id,
          rmt.fund_source_id,

          fs.fund_code,
          fs.fund_name

        FROM rcd_remittance_transactions rmt

        LEFT JOIN fund_sources fs
          ON fs.id = rmt.fund_source_id

        WHERE rmt.id = ANY($1::uuid[])

        FOR UPDATE OF rmt
      `,
      [uniqueRemittanceIds]
    );

    /* ========================================================
       VERIFY ALL REMITTANCES EXIST
    ======================================================== */

    if (
      remittanceResult.rows.length !==
      uniqueRemittanceIds.length
    ) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return NextResponse.json(
        {
          success: false,
          error:
            "One or more selected remittance transactions could not be found.",
        },
        { status: 404 }
      );
    }

    /* ========================================================
       SORT REMITTANCES NATURALLY

       This ensures the first remittance number is correct
       when generating the consolidated RCD number.
    ======================================================== */

    remittanceResult.rows.sort((a, b) =>
      compareRemittanceNumbers(
        a.remittance_no,
        b.remittance_no
      )
    );

    /* ========================================================
       DETERMINE ACTUAL FUND SOURCES

       Each remittance retains its own fund_source_id.

       The consolidated parent uses:
       - The only fund source if all are the same.
       - General Fund if multiple fund sources are selected.
    ======================================================== */

    const actualFundSourceIds = [
      ...new Set(
        remittanceResult.rows
          .map((row) => row.fund_source_id)
          .filter(
            (id): id is string =>
              typeof id === "string" && id.trim() !== ""
          )
      ),
    ];

    let finalFundSourceId: string | null = null;

    if (actualFundSourceIds.length === 1) {
      finalFundSourceId = actualFundSourceIds[0];
    } else if (actualFundSourceIds.length > 1) {
      finalFundSourceId = GENERAL_FUND_ID;
    }

    /*
      requestedFundSourceId is intentionally not used to
      override the actual fund source of the selected
      remittances. The database records determine the result.
    */
    void requestedFundSourceId;

    /* ========================================================
       CHECK IF ALREADY CONSOLIDATED
    ======================================================== */

    const duplicateResult = await client.query(
      `
        SELECT
          cti.remittance_id,
          c.consolidated_no

        FROM rcd_consolidated_transaction_items cti

        INNER JOIN rcd_consolidated_transaction c
          ON c.id = cti.consolidated_transaction_id

        WHERE cti.remittance_id = ANY($1::uuid[])
      `,
      [uniqueRemittanceIds]
    );

    if (duplicateResult.rows.length > 0) {
      const consolidatedNumbers = [
        ...new Set(
          duplicateResult.rows.map(
            (row) => row.consolidated_no
          )
        ),
      ];

      await client.query("ROLLBACK");
      transactionStarted = false;

      return NextResponse.json(
        {
          success: false,
          error:
            consolidatedNumbers.length > 0
              ? `One or more remittances have already been consolidated under ${consolidatedNumbers.join(
                  ", "
                )}.`
              : "One or more remittances have already been consolidated.",
        },
        { status: 400 }
      );
    }

    /* ========================================================
       CALCULATE TOTAL
    ======================================================== */

    const totalAmount = remittanceResult.rows.reduce(
      (total, row) =>
        total + Number(row.total_amount || 0),
      0
    );

    /* ========================================================
       GENERATE CONSOLIDATED RCD NUMBER

       First naturally sorted remittance number is used.

       If consolidated_rcd_no is supplied, use that value.
       Otherwise, preserve the original CRCD- generation.
    ======================================================== */

    const primaryRemittanceNo =
      remittanceResult.rows[0]?.remittance_no;

    if (
      !primaryRemittanceNo ||
      String(primaryRemittanceNo).trim() === ""
    ) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return NextResponse.json(
        {
          success: false,
          error:
            "The selected remittance has no remittance number.",
        },
        { status: 400 }
      );
    }

    const suppliedConsolidatedNo =
      typeof body.consolidated_rcd_no === "string"
        ? body.consolidated_rcd_no.trim()
        : "";

    const consolidatedNo =
      suppliedConsolidatedNo ||
      `CRCD-${String(primaryRemittanceNo).trim()}`;

    if (consolidatedNo.length > 100) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return NextResponse.json(
        {
          success: false,
          error:
            "The Consolidated RCD Number must not exceed 100 characters.",
        },
        { status: 400 }
      );
    }

    /* ========================================================
       INSERT CONSOLIDATED PARENT

       Existing INSERT structure preserved.
    ======================================================== */

    const consolidatedResult = await client.query(
      `
        INSERT INTO rcd_consolidated_transaction
        (
          consolidated_no,
          consolidated_date,
          fund_source_id,
          total_amount,
          status,
          prepared_by,
          created_at,
          updated_at
        )
        VALUES
        (
          $1,
          CURRENT_DATE,
          $2,
          $3,
          'PENDING',
          $4,
          CURRENT_TIMESTAMP,
          CURRENT_TIMESTAMP
        )
        RETURNING
          id,
          consolidated_no,
          consolidated_date,
          fund_source_id,
          total_amount,
          status,
          prepared_by,
          created_at,
          updated_at
      `,
      [
        consolidatedNo,
        finalFundSourceId,
        totalAmount,
        currentUser.id,
      ]
    );

    const consolidated = consolidatedResult.rows[0];

    /* ========================================================
       INSERT CONSOLIDATED ITEMS

       Each item retains its original remittance_id.
       The remittance's own fund_source_id is not changed.
    ======================================================== */

    for (const remittance of remittanceResult.rows) {
      await client.query(
        `
          INSERT INTO rcd_consolidated_transaction_items
          (
            consolidated_transaction_id,
            rcd_transaction_id,
            remittance_id,
            amount,
            created_at
          )
          VALUES
          (
            $1,
            $2,
            $3,
            $4,
            CURRENT_TIMESTAMP
          )
        `,
        [
          consolidated.id,
          remittance.rcd_transaction_id,
          remittance.id,
          Number(remittance.total_amount || 0),
        ]
      );
    }

    /* ========================================================
       COMMIT
    ======================================================== */

    await client.query("COMMIT");
    transactionStarted = false;

    /* ========================================================
       RESPONSE
    ======================================================== */

    return NextResponse.json(
      {
        success: true,
        message:
          "Consolidated RCD generated successfully.",

        consolidated: {
          id: consolidated.id,
          consolidatedNo: consolidated.consolidated_no,
          consolidatedDate: consolidated.consolidated_date,
          fundSourceId: consolidated.fund_source_id,
          totalAmount: Number(
            consolidated.total_amount || 0
          ),
          totalRemittances: uniqueRemittanceIds.length,
          status: consolidated.status,
          preparedBy: consolidated.prepared_by,
          accountable: currentUser.full_name,
          createdAt: consolidated.created_at,
          updatedAt: consolidated.updated_at,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Rollback error:", rollbackError);
      }
    }

    console.error(
      "POST /api/remittance/consolidated error:",
      error
    );

    const message =
      error instanceof Error
        ? error.message
        : "Failed to generate consolidated RCD.";

    const status =
      message === "Unauthorized" ||
      message === "Invalid or expired token"
        ? 401
        : 500;

    return NextResponse.json(
      {
        success: false,
        error: message,
      },
      { status }
    );
  } finally {
    client.release();
  }
}
