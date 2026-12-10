
import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;

    const yearParam = params.get("year");
    const monthParam = params.get("month");
    const officeCode = params.get("officeCode");
    const categoryName = params.get("categoryName");

    const year = yearParam ? Number(yearParam) : null;
    const month = monthParam ? Number(monthParam) : null;

    if (
      year !== null &&
      (!Number.isInteger(year) || year < 2000 || year > 9999)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid fiscal year." },
        { status: 400 }
      );
    }

    if (
      month !== null &&
      (!Number.isInteger(month) || month < 1 || month > 12)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid month." },
        { status: 400 }
      );
    }

    const result = await pool.query(
      `
      SELECT
        sector_code,
        sector_name,
        function_code,
        function_name,
        office_code,
        office_name,
        sub_office_code,
        sub_office_name,
        category_name,
        account_code,
        account_name,
        SUM(operating_disbursements) AS operating_disbursements,
        SUM(withheld_deductions) AS withheld_deductions,
        SUM(trust_liability_payments) AS trust_liability_payments,
        SUM(net_disbursement) AS net_disbursement
      FROM vw_soe_disaggregated
      WHERE ($1::INTEGER IS NULL OR fiscal_year = $1)
        AND ($2::INTEGER IS NULL OR month_number = $2)
        AND ($3::VARCHAR IS NULL OR office_code = $3)
        AND ($4::VARCHAR IS NULL OR category_name = $4)
      GROUP BY
        sector_code,
        sector_name,
        function_code,
        function_name,
        office_code,
        office_name,
        sub_office_code,
        sub_office_name,
        category_name,
        account_code,
        account_name
      ORDER BY
        sector_code,
        function_code,
        office_code,
        category_name,
        account_code
      `,
      [year, month, officeCode, categoryName]
    );

    const totals = result.rows.reduce(
      (acc, row) => {
        acc.operatingDisbursements += Number(row.operating_disbursements);
        acc.withheldDeductions += Number(row.withheld_deductions);
        acc.trustLiabilityPayments += Number(row.trust_liability_payments);
        acc.netDisbursement += Number(row.net_disbursement);
        return acc;
      },
      {
        operatingDisbursements: 0,
        withheldDeductions: 0,
        trustLiabilityPayments: 0,
        netDisbursement: 0,
      }
    );

    return NextResponse.json({
      success: true,
      filters: {
        year,
        month,
        officeCode,
        categoryName,
      },
      data: result.rows.map((row) => ({
        sectorCode: row.sector_code,
        sectorName: row.sector_name,
        functionCode: row.function_code,
        functionName: row.function_name,
        officeCode: row.office_code,
        officeName: row.office_name,
        subOfficeCode: row.sub_office_code,
        subOfficeName: row.sub_office_name,
        categoryName: row.category_name,
        accountCode: row.account_code,
        accountName: row.account_name,
        operatingDisbursements: Number(row.operating_disbursements),
        withheldDeductions: Number(row.withheld_deductions),
        trustLiabilityPayments: Number(row.trust_liability_payments),
        netDisbursement: Number(row.net_disbursement),
      })),
      totals,
    });
  } catch (error) {
    console.error("SOE Disaggregated API Error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve disaggregated SOE.",
      },
      { status: 500 }
    );
  }
}
