
import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import type { PoolClient } from "pg";

type SettlementInput = {
  deduction_id: string;
  amount: number | string;
};

type RemittanceRequest = {
  dv_no: string;
  dv_date: string;
  remarks?: string;
  items: SettlementInput[];
};

function errorResponse(message: string, status = 400) {
  return NextResponse.json(
    { success: false, message },
    { status }
  );
}

function isValidUUID(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  );
}

function toCents(value: unknown): number {
  const amount = Number(value);

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error(
      "Settlement amounts must be greater than zero."
    );
  }

  return Math.round(amount * 100);
}

// ============================================================
// GET: OUTSTANDING TRUST LIABILITIES
// ============================================================

export async function GET() {
  try {
    const result = await pool.query(
      `
        SELECT
          d.id AS deduction_id,
          d.dv_id,

          original_dv.dv_no,
          original_dv.dv_date,
          original_dv.payee AS original_payee,

          d.deduction_type,
          d.description,
          d.reference_number,
          d.remarks,

          d.total_deduction_amount AS original_amount,

          COALESCE(balance.released_amount, 0)
            AS total_settled,

          COALESCE(balance.reserved_amount, 0)
            AS reserved_amount,

          (
            d.total_deduction_amount
            - COALESCE(balance.released_amount, 0)
            - COALESCE(balance.reserved_amount, 0)
          ) AS available_balance,

          COALESCE(
            d.soe_reporting_line_id,
            dm.reporting_line_id
          ) AS reporting_line_id,

          rl.line_code,
          rl.line_name

        FROM public.dv_deductions d

        INNER JOIN public.disbursement_vouchers original_dv
          ON original_dv.id = d.dv_id

        LEFT JOIN LATERAL (
          SELECT
            mapping.reporting_line_id
          FROM public.soe_deduction_mappings mapping
          WHERE UPPER(TRIM(mapping.deduction_type)) =
                UPPER(TRIM(d.deduction_type))
            AND mapping.is_active = TRUE
          ORDER BY mapping.created_at DESC NULLS LAST
          LIMIT 1
        ) dm ON TRUE

        INNER JOIN public.soe_reporting_lines rl
          ON rl.id = COALESCE(
            d.soe_reporting_line_id,
            dm.reporting_line_id
          )

        LEFT JOIN LATERAL (
          SELECT
            COALESCE(
              SUM(st.settlement_amount) FILTER (
                WHERE EXISTS (
                  SELECT 1
                  FROM public.disbursement_check_assign ca
                  INNER JOIN public.disbursement_check_posting cp
                    ON cp.check_assign_id = ca.id
                  INNER JOIN public.disbursement_check_release cr
                    ON cr.check_posting_id = cp.id
                  WHERE ca.dv_id = st.settlement_dv_id
                )
              ),
              0
            ) AS released_amount,

            COALESCE(
              SUM(st.settlement_amount) FILTER (
                WHERE NOT EXISTS (
                  SELECT 1
                  FROM public.disbursement_check_assign ca
                  INNER JOIN public.disbursement_check_posting cp
                    ON cp.check_assign_id = ca.id
                  INNER JOIN public.disbursement_check_release cr
                    ON cr.check_posting_id = cp.id
                  WHERE ca.dv_id = st.settlement_dv_id
                )
                AND LOWER(
                  COALESCE(settlement_dv.status, '')
                ) <> 'cancelled'
              ),
              0
            ) AS reserved_amount

          FROM public.soe_trust_liability_settlements st

          INNER JOIN public.disbursement_vouchers settlement_dv
            ON settlement_dv.id = st.settlement_dv_id

          WHERE st.original_deduction_id = d.id
        ) balance ON TRUE

        WHERE
          rl.line_type = 'trust_liability'

          AND EXISTS (
            SELECT 1
            FROM public.disbursement_check_assign ca

            INNER JOIN public.disbursement_check_posting cp
              ON cp.check_assign_id = ca.id

            INNER JOIN public.disbursement_check_release cr
              ON cr.check_posting_id = cp.id

            WHERE ca.dv_id = original_dv.id
          )

          AND (
            d.total_deduction_amount
            - COALESCE(balance.released_amount, 0)
            - COALESCE(balance.reserved_amount, 0)
          ) > 0

        ORDER BY
          rl.line_name ASC,
          original_dv.dv_date ASC,
          original_dv.dv_no ASC,
          d.deduction_type ASC
      `
    );

    const totalAvailableCents = result.rows.reduce(
      (sum, row) =>
        sum + Math.round(Number(row.available_balance) * 100),
      0
    );

    return NextResponse.json({
      success: true,
      data: result.rows,
      summary: {
        total_records: result.rows.length,
        total_available: Number(
          (totalAvailableCents / 100).toFixed(2)
        ),
      },
    });

  } catch (error) {
    console.error(
      "GET outstanding trust liabilities:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message:
          "Failed to retrieve outstanding trust liabilities.",
      },
      { status: 500 }
    );
  }
}

// ============================================================
// POST: CREATE CONSOLIDATED TRUST REMITTANCE DV
// ============================================================

export async function POST(request: NextRequest) {
  let client: PoolClient | null = null;
  let transactionStarted = false;

  try {
    const body = (await request.json()) as RemittanceRequest;

    const dvNo = String(body.dv_no ?? "").trim();
    const dvDate = String(body.dv_date ?? "").trim();
    const remarks = String(body.remarks ?? "").trim();

    // --------------------------------------------------------
    // 1. BASIC VALIDATION
    // --------------------------------------------------------

    if (!dvNo) {
      return errorResponse(
        "Remittance DV number is required."
      );
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(dvDate)) {
      return errorResponse(
        "A valid DV date is required."
      );
    }

    const parsedDate = new Date(`${dvDate}T00:00:00Z`);

    if (
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== dvDate
    ) {
      return errorResponse(
        "The DV date is not a valid calendar date."
      );
    }

    if (!Array.isArray(body.items) || body.items.length === 0) {
      return errorResponse(
        "Select at least one outstanding deduction."
      );
    }

    // --------------------------------------------------------
    // 2. NORMALIZE SELECTED DEDUCTIONS
    // --------------------------------------------------------

    const normalizedItems = body.items.map((item) => {
      const deductionId = String(
        item.deduction_id ?? ""
      ).trim().toLowerCase();

      if (!isValidUUID(deductionId)) {
        throw new Error(
          "An invalid deduction was selected."
        );
      }

      return {
        deduction_id: deductionId,
        amount_cents: toCents(item.amount),
      };
    });

    const ids = normalizedItems.map(
      (item) => item.deduction_id
    );

    if (new Set(ids).size !== ids.length) {
      return errorResponse(
        "The same deduction cannot be selected more than once."
      );
    }

    // --------------------------------------------------------
    // 3. START DATABASE TRANSACTION
    // --------------------------------------------------------

    client = await pool.connect();

    await client.query("BEGIN");
    transactionStarted = true;

    // --------------------------------------------------------
    // 4. LOCK ORIGINAL DEDUCTION RECORDS
    // Prevent simultaneous remittance requests from
    // reserving the same outstanding balances.
    // --------------------------------------------------------

    const lockedResult = await client.query(
      `
        SELECT id
        FROM public.dv_deductions
        WHERE id = ANY($1::uuid[])
        ORDER BY id
        FOR UPDATE
      `,
      [ids]
    );

    if (lockedResult.rows.length !== ids.length) {
      throw new Error(
        "One or more selected deductions do not exist."
      );
    }

    // --------------------------------------------------------
    // 5. FETCH ORIGINAL DEDUCTIONS AND THEIR BALANCES
    // --------------------------------------------------------

    const detailsResult = await client.query(
      `
        SELECT
          d.id AS deduction_id,
          d.dv_id,
          d.deduction_type,
          d.description,
          d.total_deduction_amount,

          COALESCE(
            d.soe_reporting_line_id,
            dm.reporting_line_id
          ) AS reporting_line_id,

          rl.line_name,
          rl.line_type,

          COALESCE(balance.released_amount, 0)
            AS released_amount,

          COALESCE(balance.reserved_amount, 0)
            AS reserved_amount

        FROM public.dv_deductions d

        INNER JOIN public.disbursement_vouchers original_dv
          ON original_dv.id = d.dv_id

        LEFT JOIN LATERAL (
          SELECT
            mapping.reporting_line_id
          FROM public.soe_deduction_mappings mapping
          WHERE UPPER(TRIM(mapping.deduction_type)) =
                UPPER(TRIM(d.deduction_type))
            AND mapping.is_active = TRUE
          ORDER BY mapping.created_at DESC NULLS LAST
          LIMIT 1
        ) dm ON TRUE

        INNER JOIN public.soe_reporting_lines rl
          ON rl.id = COALESCE(
            d.soe_reporting_line_id,
            dm.reporting_line_id
          )

        LEFT JOIN LATERAL (
          SELECT
            COALESCE(
              SUM(st.settlement_amount) FILTER (
                WHERE EXISTS (
                  SELECT 1
                  FROM public.disbursement_check_assign ca
                  INNER JOIN public.disbursement_check_posting cp
                    ON cp.check_assign_id = ca.id
                  INNER JOIN public.disbursement_check_release cr
                    ON cr.check_posting_id = cp.id
                  WHERE ca.dv_id = st.settlement_dv_id
                )
              ),
              0
            ) AS released_amount,

            COALESCE(
              SUM(st.settlement_amount) FILTER (
                WHERE NOT EXISTS (
                  SELECT 1
                  FROM public.disbursement_check_assign ca
                  INNER JOIN public.disbursement_check_posting cp
                    ON cp.check_assign_id = ca.id
                  INNER JOIN public.disbursement_check_release cr
                    ON cr.check_posting_id = cp.id
                  WHERE ca.dv_id = st.settlement_dv_id
                )
                AND LOWER(
                  COALESCE(settlement_dv.status, '')
                ) <> 'cancelled'
              ),
              0
            ) AS reserved_amount

          FROM public.soe_trust_liability_settlements st

          INNER JOIN public.disbursement_vouchers settlement_dv
            ON settlement_dv.id = st.settlement_dv_id

          WHERE st.original_deduction_id = d.id
        ) balance ON TRUE

        WHERE d.id = ANY($1::uuid[])

          AND rl.line_type = 'trust_liability'

          AND EXISTS (
            SELECT 1
            FROM public.disbursement_check_assign ca
            INNER JOIN public.disbursement_check_posting cp
              ON cp.check_assign_id = ca.id
            INNER JOIN public.disbursement_check_release cr
              ON cr.check_posting_id = cp.id
            WHERE ca.dv_id = original_dv.id
          )

        ORDER BY d.id
      `,
      [ids]
    );

    if (detailsResult.rows.length !== ids.length) {
      throw new Error(
        "Some deductions are not from released DVs or do not have a valid trust-liability classification."
      );
    }

    const details = detailsResult.rows;

    // --------------------------------------------------------
    // 6. REQUIRE ONE TRUST-LIABILITY PAYEE
    // --------------------------------------------------------

    const reportingLineIds = new Set(
      details.map((item) =>
        String(item.reporting_line_id)
      )
    );

    if (reportingLineIds.size !== 1) {
      throw new Error(
        "Selected deductions belong to different trust-liability reporting lines. Create separate remittance DVs for each payee."
      );
    }

    const payee = String(
      details[0].line_name ?? ""
    ).trim();

    if (!payee) {
      throw new Error(
        "The trust-liability payee could not be identified."
      );
    }

    // --------------------------------------------------------
    // 7. VALIDATE AVAILABLE BALANCES
    // --------------------------------------------------------

    const selectedById = new Map(
      normalizedItems.map((item) => [
        item.deduction_id,
        item.amount_cents,
      ])
    );

    let totalCents = 0;

    for (const deduction of details) {
      const deductionId = String(
        deduction.deduction_id
      ).toLowerCase();

      const requestedCents = selectedById.get(
        deductionId
      );

      if (!requestedCents) {
        throw new Error(
          "Invalid settlement amount."
        );
      }

      const originalCents = Math.round(
        Number(deduction.total_deduction_amount) * 100
      );

      const releasedCents = Math.round(
        Number(deduction.released_amount) * 100
      );

      const reservedCents = Math.round(
        Number(deduction.reserved_amount) * 100
      );

      const availableCents =
        originalCents - releasedCents - reservedCents;

      if (availableCents <= 0) {
        throw new Error(
          `Deduction ${deduction.deduction_type} has no available balance.`
        );
      }

      if (requestedCents > availableCents) {
        throw new Error(
          `Settlement exceeds the available balance for ${deduction.deduction_type}. Available: ${(availableCents / 100).toFixed(2)}`
        );
      }

      totalCents += requestedCents;
    }

    if (totalCents <= 0) {
      throw new Error(
        "Total remittance must be greater than zero."
      );
    }

    const totalAmount = (
      totalCents / 100
    ).toFixed(2);

    // --------------------------------------------------------
    // 8. CREATE REMITTANCE DV
    // No OBR items.
    // No additional deductions.
    // --------------------------------------------------------

    const dvResult = await client.query(
      `
        INSERT INTO public.disbursement_vouchers (
          dv_no,
          dv_date,
          payee,
          payor,
          particulars,
          grand_total,
          total_deductions,
          net_amount,
          status
        )
        VALUES (
          $1,
          $2,
          $3,
          'Municipality of Taytay, Palawan',
          $4,
          $5,
          0,
          $5,
          'pending'
        )
        RETURNING *
      `,
      [
        dvNo,
        dvDate,
        payee,
        remarks || "Trust liability remittance",
        totalAmount,
      ]
    );

    const remittanceDV = dvResult.rows[0];

    // --------------------------------------------------------
    // 9. INSERT SETTLEMENT RECORDS
    // These reserve the balances.
    // SOE payment entries are generated by your existing
    // trigger after the check is released.
    // --------------------------------------------------------

    const savedSettlements = [];

    for (const item of normalizedItems) {
      const settlementResult = await client.query(
        `
          INSERT INTO public.soe_trust_liability_settlements (
            settlement_dv_id,
            original_deduction_id,
            settlement_amount,
            remarks
          )
          VALUES ($1, $2, $3, $4)
          RETURNING *
        `,
        [
          remittanceDV.id,
          item.deduction_id,
          (item.amount_cents / 100).toFixed(2),
          remarks || null,
        ]
      );

      savedSettlements.push(
        settlementResult.rows[0]
      );
    }

    // --------------------------------------------------------
    // 10. COMMIT
    // --------------------------------------------------------

    await client.query("COMMIT");
    transactionStarted = false;

    return NextResponse.json(
      {
        success: true,
        message:
          "Trust liability remittance DV created successfully.",
        data: {
          ...remittanceDV,
          settlements: savedSettlements,
          total_amount: totalAmount,
        },
      },
      { status: 201 }
    );

  } catch (error: unknown) {
    if (client && transactionStarted) {
      await client.query("ROLLBACK").catch(() => {});
    }

    console.error(
      "POST trust liability remittance:",
      error
    );

    const pgError = error as {
      code?: string;
      constraint?: string;
    };

    if (pgError.code === "23505") {
      return errorResponse(
        "The DV number already exists. Please use another number.",
        409
      );
    }

    if (pgError.code === "23503") {
      return errorResponse(
        "An invalid database reference was supplied.",
        400
      );
    }

    const message =
      error instanceof Error
        ? error.message
        : "Failed to create trust liability remittance.";

    return errorResponse(message, 400);

  } finally {
    client?.release();
  }
}
