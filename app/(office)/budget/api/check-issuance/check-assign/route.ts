
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import type { PoolClient } from "pg";

export async function POST(request: Request) {
  let client: PoolClient | null = null;
  let transactionStarted = false;

  try {
    // =========================================================
    // 1. AUTHENTICATE USER
    // =========================================================
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized. Please log in.",
        },
        { status: 401 }
      );
    }

    const jwtSecret = process.env.JWT_SECRET;

    if (!jwtSecret) {
      throw new Error("JWT_SECRET is not configured.");
    }

    const decoded = jwt.verify(token, jwtSecret) as {
      id?: string;
      userId?: string;
    };

    const userId = decoded.id ?? decoded.userId;

    if (
      !userId ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        userId
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid user authentication.",
        },
        { status: 401 }
      );
    }

    // =========================================================
    // 2. READ REQUEST BODY
    // =========================================================
    const body = await request.json();

    const {
      dv_id,
      bank_account_id,
      booklet_registration_id,
      check_date,
      remarks,
    } = body;

    if (
      !dv_id ||
      !bank_account_id ||
      !booklet_registration_id ||
      !check_date
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Missing required fields.",
        },
        { status: 400 }
      );
    }

    // Validate date format
    if (
      typeof check_date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(check_date)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid check date.",
        },
        { status: 400 }
      );
    }

    // =========================================================
    // 3. CONNECT TO DATABASE
    // =========================================================
    client = await pool.connect();

    await client.query("BEGIN");
    transactionStarted = true;

    // =========================================================
    // 4. LOCK AND FETCH DV
    // =========================================================
    const dvResult = await client.query(
      `
      SELECT
        id,
        dv_no,
        grand_total,
        total_deductions,
        net_amount,
        status
      FROM public.disbursement_vouchers
      WHERE id = $1
      FOR UPDATE
      `,
      [dv_id]
    );

    if (dvResult.rows.length === 0) {
      throw new Error("Disbursement voucher not found.");
    }

    const dv = dvResult.rows[0];

    // =========================================================
    // 5. VALIDATE DV AMOUNTS
    // =========================================================
    const grandTotal = Number(dv.grand_total);
    const netAmount = Number(dv.net_amount);

    if (!Number.isFinite(netAmount) || netAmount < 0) {
      throw new Error(
        "Invalid DV net amount. Please verify the disbursement voucher."
      );
    }

    if (!Number.isFinite(grandTotal)) {
      throw new Error(
        "Invalid DV grand total. Please verify the disbursement voucher."
      );
    }

    console.log("CHECK ASSIGNMENT AMOUNT VALIDATION:", {
      dv_no: dv.dv_no,
      grand_total: grandTotal,
      total_deductions: Number(dv.total_deductions || 0),
      net_amount: netAmount,
      check_amount_to_insert: netAmount,
    });

    // =========================================================
    // 6. VALIDATE DV STATUS
    // =========================================================
    const currentStatus = String(dv.status || "").toLowerCase();

    if (currentStatus === "assigned") {
      throw new Error(
        "This DV is already marked as assigned."
      );
    }

    if (currentStatus === "cancelled") {
      throw new Error(
        "A cancelled DV cannot be assigned a check."
      );
    }

    // =========================================================
    // 7. CHECK EXISTING ASSIGNMENT
    // =========================================================
    const existingAssignment = await client.query(
      `
      SELECT id
      FROM public.disbursement_check_assign
      WHERE dv_id = $1
      `,
      [dv_id]
    );

    if (existingAssignment.rows.length > 0) {
      throw new Error(
        "This DV already has an assigned check."
      );
    }

    // =========================================================
    // 8. LOCK AND FETCH CHECK BOOKLET
    // =========================================================
    const bookletResult = await client.query(
      `
      SELECT
        id,
        bank_account_id,
        current_check_no,
        ending_check_no,
        issued_checks,
        remaining_checks,
        total_checks
      FROM public.check_booklet_registration
      WHERE id = $1
      FOR UPDATE
      `,
      [booklet_registration_id]
    );

    if (bookletResult.rows.length === 0) {
      throw new Error(
        "Registered check booklet not found."
      );
    }

    const booklet = bookletResult.rows[0];

    // =========================================================
    // 9. VALIDATE BANK ACCOUNT
    // =========================================================
    if (
      String(booklet.bank_account_id) !==
      String(bank_account_id)
    ) {
      throw new Error(
        "The registered booklet does not belong to the selected bank account."
      );
    }

    // =========================================================
    // 10. VALIDATE REMAINING CHECKS
    // =========================================================
    if (Number(booklet.remaining_checks) <= 0) {
      throw new Error(
        "This check booklet has no remaining checks."
      );
    }

    if (!booklet.current_check_no) {
      throw new Error(
        "No current check number is registered."
      );
    }

    // =========================================================
    // 11. VALIDATE CHECK NUMBERS
    // =========================================================
    const checkNumber = String(
      booklet.current_check_no
    ).trim();

    const endingCheckNumber = String(
      booklet.ending_check_no
    ).trim();

    if (!/^\d+$/.test(checkNumber)) {
      throw new Error(
        "The current check number must be numeric."
      );
    }

    if (!/^\d+$/.test(endingCheckNumber)) {
      throw new Error(
        "The ending check number must be numeric."
      );
    }

    const currentCheckBigInt = BigInt(checkNumber);
    const endingCheckBigInt = BigInt(endingCheckNumber);

    if (currentCheckBigInt > endingCheckBigInt) {
      throw new Error(
        "The current check number exceeds the booklet's ending check number."
      );
    }

    // =========================================================
    // 12. CHECK FOR DUPLICATE CHECK ASSIGNMENT
    // =========================================================
    const duplicateCheck = await client.query(
      `
      SELECT id
      FROM public.disbursement_check_assign
      WHERE booklet_registration_id = $1
        AND check_number = $2
      `,
      [booklet_registration_id, checkNumber]
    );

    if (duplicateCheck.rows.length > 0) {
      throw new Error(
        `Check number ${checkNumber} has already been assigned.`
      );
    }

    // =========================================================
    // 13. FETCH TWO ACTIVE SIGNATORIES
    // =========================================================
    const signatoriesResult = await client.query(
      `
      SELECT id
      FROM public.signatories
      WHERE is_active = true
      ORDER BY created_at ASC
      LIMIT 2
      `
    );

    if (signatoriesResult.rows.length < 2) {
      throw new Error(
        "Two active signatories are required before assigning a check."
      );
    }

    const signatory1Id = signatoriesResult.rows[0].id;
    const signatory2Id = signatoriesResult.rows[1].id;

    // =========================================================
    // 14. COMPUTE NEXT CHECK NUMBER
    // =========================================================
    const nextBigInt = currentCheckBigInt + BigInt(1);

    const paddedNextCheckNumber = nextBigInt
      .toString()
      .padStart(checkNumber.length, "0");

    const hasNextCheck =
      nextBigInt <= endingCheckBigInt &&
      Number(booklet.remaining_checks) > 1;

    const nextCheckNumber = hasNextCheck
      ? paddedNextCheckNumber
      : null;

    // =========================================================
    // 15. UPDATE BOOKLET COUNTERS
    // =========================================================
    const newIssuedChecks =
      Number(booklet.issued_checks || 0) + 1;

    const newRemainingChecks =
      Number(booklet.remaining_checks || 0) - 1;

    // =========================================================
    // 16. INSERT CHECK ASSIGNMENT
    // IMPORTANT: USE NET AMOUNT, NOT GRAND TOTAL
    // =========================================================
    const assignmentResult = await client.query(
      `
      INSERT INTO public.disbursement_check_assign (
        dv_id,
        booklet_registration_id,
        check_number,
        check_date,
        amount,
        assigned_by,
        assigned_at,
        remarks,
        signatory_1_id,
        signatory_2_id
      )
      VALUES (
        $1,
        $2,
        $3,
        $4,
        $5,
        $6,
        CURRENT_TIMESTAMP,
        $7,
        $8,
        $9
      )
      RETURNING id
      `,
      [
        dv.id,
        booklet_registration_id,
        checkNumber,
        check_date,

        // THIS IS THE IMPORTANT FIX
        dv.net_amount,

        userId,
        remarks || null,
        signatory1Id,
        signatory2Id,
      ]
    );

    const checkAssignId = assignmentResult.rows[0].id;

    // =========================================================
    // 17. UPDATE DV STATUS
    // =========================================================
    await client.query(
      `
      UPDATE public.disbursement_vouchers
      SET
        status = 'assigned',
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      `,
      [dv.id]
    );

    // =========================================================
    // 18. UPDATE CHECK BOOKLET
    // =========================================================
    await client.query(
      `
      UPDATE public.check_booklet_registration
      SET
        current_check_no = $1,
        issued_checks = $2,
        remaining_checks = $3,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $4
      `,
      [
        nextCheckNumber,
        newIssuedChecks,
        newRemainingChecks,
        booklet_registration_id,
      ]
    );

    // =========================================================
    // 19. COMMIT
    // =========================================================
    await client.query("COMMIT");
    transactionStarted = false;

    return NextResponse.json({
      success: true,
      message: "Check assigned successfully.",
      data: {
        check_assign_id: checkAssignId,
        dv_id: dv.id,
        dv_no: dv.dv_no,
        status: "assigned",
        check_number: checkNumber,
        check_date,

        // Return the actual check amount
        amount: netAmount,

        grand_total: grandTotal,
        total_deductions: Number(dv.total_deductions || 0),
        net_amount: netAmount,

        bank_account_id,
        booklet_registration_id,
        assigned_by: userId,
        next_check_number: nextCheckNumber,
        issued_checks: newIssuedChecks,
        remaining_checks: newRemainingChecks,
        signatory_1_id: signatory1Id,
        signatory_2_id: signatory2Id,
      },
    });
  } catch (error) {
    if (transactionStarted && client) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error(
          "Check assignment rollback error:",
          rollbackError
        );
      }
    }

    console.error(
      "Check assignment API error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Failed to assign check.",
      },
      { status: 500 }
    );
  } finally {
    client?.release();
  }
}
