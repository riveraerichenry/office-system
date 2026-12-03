import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";

export async function POST(request: Request) {
  const client = await pool.connect();
  let transactionStarted = false;

  try {
    // =========================================================
    // 1. AUTHENTICATE USER
    // =========================================================
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json(
        { success: false, message: "Unauthorized. Please log in." },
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
        { success: false, message: "Invalid user authentication." },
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

    await client.query("BEGIN");
    transactionStarted = true;

    // =========================================================
    // 3. LOCK AND FETCH DV
    // =========================================================
    const dvResult = await client.query(
      `
      SELECT
        id,
        dv_no,
        grand_total,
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
    // 4. VALIDATE DV STATUS
    // =========================================================
    const currentStatus = String(dv.status || "").toLowerCase();

    if (currentStatus === "assigned") {
      throw new Error("This DV is already marked as assigned.");
    }

    if (currentStatus === "cancelled") {
      throw new Error("A cancelled DV cannot be assigned a check.");
    }

    // =========================================================
    // 5. CHECK EXISTING ASSIGNMENT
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
      throw new Error("This DV already has an assigned check.");
    }

    // =========================================================
    // 6. LOCK AND FETCH CHECK BOOKLET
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
      throw new Error("Registered check booklet not found.");
    }

    const booklet = bookletResult.rows[0];

    // =========================================================
    // 7. VALIDATE BANK ACCOUNT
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
    // 8. VALIDATE REMAINING CHECKS
    // =========================================================
    if (Number(booklet.remaining_checks) <= 0) {
      throw new Error("This check booklet has no remaining checks.");
    }

    if (!booklet.current_check_no) {
      throw new Error("No current check number is registered.");
    }

    // =========================================================
    // 9. VALIDATE CHECK NUMBERS
    // =========================================================
    const checkNumber = String(booklet.current_check_no).trim();
    const endingCheckNumber = String(booklet.ending_check_no).trim();

    if (!/^\d+$/.test(checkNumber)) {
      throw new Error("The current check number must be numeric.");
    }

    if (!/^\d+$/.test(endingCheckNumber)) {
      throw new Error("The ending check number must be numeric.");
    }

    const currentCheckBigInt = BigInt(checkNumber);
    const endingCheckBigInt = BigInt(endingCheckNumber);

    if (currentCheckBigInt > endingCheckBigInt) {
      throw new Error(
        "The current check number exceeds the booklet's ending check number."
      );
    }

    // =========================================================
    // 10. CHECK FOR DUPLICATE CHECK ASSIGNMENT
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
    // 11. FETCH TWO ACTIVE SIGNATORIES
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
    // 12. COMPUTE NEXT CHECK NUMBER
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
    // 13. UPDATE BOOKLET COUNTERS
    // =========================================================
    const newIssuedChecks =
      Number(booklet.issued_checks || 0) + 1;

    const newRemainingChecks =
      Number(booklet.remaining_checks || 0) - 1;

    // =========================================================
    // 14. INSERT CHECK ASSIGNMENT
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
        dv.grand_total,
        userId,
        remarks || null,
        signatory1Id,
        signatory2Id,
      ]
    );

    const checkAssignId = assignmentResult.rows[0].id;

    // =========================================================
    // 15. UPDATE DV STATUS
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
    // 16. UPDATE CHECK BOOKLET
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
    // 17. COMMIT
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
        amount: dv.grand_total,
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
    if (transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error(
          "Check assignment rollback error:",
          rollbackError
        );
      }
    }

    console.error("Check assignment API error:", error);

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
    client.release();
  }
}