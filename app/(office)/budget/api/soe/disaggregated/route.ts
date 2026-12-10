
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
        d.sector_code,
        d.sector_name,
        d.function_code,
        d.function_name,

        d.office_code,
        d.office_name,

        d.sub_office_code,
        d.sub_office_name,

        d.category_name,
        c.category_code,

        d.account_code,
        d.account_name,

        /* Operating disbursements by expenditure classification */
        COALESCE(
          SUM(
            CASE
              WHEN d.entry_type = 'operating_disbursement'
                AND UPPER(TRIM(COALESCE(c.category_code, ''))) = 'PS'
              THEN d.amount
              ELSE 0
            END
          ),
          0
        ) AS ps,

        COALESCE(
          SUM(
            CASE
              WHEN d.entry_type = 'operating_disbursement'
                AND UPPER(TRIM(COALESCE(c.category_code, ''))) = 'MOOE'
              THEN d.amount
              ELSE 0
            END
          ),
          0
        ) AS mooe,

        COALESCE(
          SUM(
            CASE
              WHEN d.entry_type = 'operating_disbursement'
                AND UPPER(TRIM(COALESCE(c.category_code, ''))) = 'CO'
              THEN d.amount
              ELSE 0
            END
          ),
          0
        ) AS co,

        /* Other SOE amounts */
        COALESCE(
          SUM(
            CASE
              WHEN d.entry_type = 'withheld_deduction'
              THEN ABS(d.amount)
              ELSE 0
            END
          ),
          0
        ) AS withheld_deductions,

        COALESCE(
          SUM(
            CASE
              WHEN d.entry_type = 'trust_liability_payment'
              THEN d.amount
              ELSE 0
            END
          ),
          0
        ) AS trust_liability_payments,

        COALESCE(SUM(d.amount), 0) AS net_disbursement

      FROM public.vw_soe_detail d

      LEFT JOIN public.expense_account_category c
        ON c.id = d.category_id

      WHERE
        ($1::INTEGER IS NULL OR d.fiscal_year = $1)
        AND ($2::INTEGER IS NULL OR d.month_number = $2)
        AND ($3::VARCHAR IS NULL OR d.office_code = $3)
        AND ($4::VARCHAR IS NULL OR d.category_name = $4)

      GROUP BY
        d.sector_code,
        d.sector_name,
        d.function_code,
        d.function_name,
        d.office_code,
        d.office_name,
        d.sub_office_code,
        d.sub_office_name,
        d.category_name,
        c.category_code,
        d.account_code,
        d.account_name

      ORDER BY
        d.sector_code NULLS LAST,
        d.function_code NULLS LAST,
        d.office_code NULLS LAST,
        d.sub_office_code NULLS LAST,
        c.category_code NULLS LAST,
        d.account_code NULLS LAST,
        d.account_name NULLS LAST
      `,
      [year, month, officeCode, categoryName]
    );

    const data = result.rows.map((row) => ({
      sectorCode: row.sector_code,
      sectorName: row.sector_name,

      functionCode: row.function_code,
      functionName: row.function_name,

      officeCode: row.office_code,
      officeName: row.office_name,

      subOfficeCode: row.sub_office_code,
      subOfficeName: row.sub_office_name,

      categoryCode: row.category_code,
      categoryName: row.category_name,

      accountCode: row.account_code,
      accountName: row.account_name,

      ps: Number(row.ps || 0),
      mooe: Number(row.mooe || 0),
      co: Number(row.co || 0),

      withheldDeductions: Number(row.withheld_deductions || 0),
      trustLiabilityPayments: Number(
        row.trust_liability_payments || 0
      ),
      netDisbursement: Number(row.net_disbursement || 0),
    }));

    const totals = data.reduce(
      (acc, row) => {
        acc.ps += row.ps;
        acc.mooe += row.mooe;
        acc.co += row.co;
        acc.withheldDeductions += row.withheldDeductions;
        acc.trustLiabilityPayments += row.trustLiabilityPayments;
        acc.netDisbursement += row.netDisbursement;

        return acc;
      },
      {
        ps: 0,
        mooe: 0,
        co: 0,
        withheldDeductions: 0,
        trustLiabilityPayments: 0,
        netDisbursement: 0,
      }
    );

    const operatingDisbursements =
      totals.ps + totals.mooe + totals.co;

    return NextResponse.json({
      success: true,
      filters: {
        year,
        month,
        officeCode,
        categoryName,
      },
      data,
      totals: {
        ...totals,
        operatingDisbursements,
      },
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
