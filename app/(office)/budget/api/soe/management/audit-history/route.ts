
import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";

function errorResponse(message: string, status = 400) {
  return NextResponse.json(
    { success: false, message },
    { status }
  );
}

function isValidUUID(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

// =====================================================
// GET: Retrieve SOE management audit history
// =====================================================

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;

    const entityType = params.get("entity_type");
    const action = params.get("action");
    const entityId = params.get("entity_id");
    const search = params.get("search")?.trim() || "";

    const page = Number(params.get("page") || 1);
    const limit = Number(params.get("limit") || 25);

    if (entityId && !isValidUUID(entityId)) {
      return errorResponse("Invalid entity ID.");
    }

    if (
      !Number.isInteger(page) ||
      page < 1 ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100
    ) {
      return errorResponse("Invalid pagination values.");
    }

    const conditions: string[] = [];
    const values: any[] = [];

    function addCondition(sql: string, value: any) {
      values.push(value);
      conditions.push(
        sql.replace("?", `$${values.length}`)
      );
    }

    if (entityType) {
      addCondition("entity_type = ?", entityType);
    }

    if (action) {
      addCondition("action = ?", action);
    }

    if (entityId) {
      addCondition("entity_id = ?", entityId);
    }

    if (search) {
      values.push(`%${search}%`);
      const placeholder = `$${values.length}`;

      conditions.push(`
        (
          description ILIKE ${placeholder}
          OR entity_type ILIKE ${placeholder}
          OR action ILIKE ${placeholder}
        )
      `);
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const countResult = await pool.query(
      `
      SELECT COUNT(*)::INTEGER AS total
      FROM public.soe_management_audit_logs
      ${whereClause}
      `,
      values
    );

    const offset = (page - 1) * limit;

    const result = await pool.query(
      `
      SELECT
        id,
        action,
        entity_type,
        entity_id,
        description,
        old_values,
        new_values,
        performed_by,
        performed_at
      FROM public.soe_management_audit_logs
      ${whereClause}
      ORDER BY performed_at DESC, id DESC
      LIMIT $${values.length + 1}
      OFFSET $${values.length + 2}
      `,
      [...values, limit, offset]
    );

    const total = Number(countResult.rows[0]?.total || 0);

    return NextResponse.json({
      success: true,
      filters: {
        entity_type: entityType,
        action,
        entity_id: entityId,
        search,
      },
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      count: result.rowCount ?? 0,
      data: result.rows,
    });
  } catch (error) {
    console.error("GET SOE Audit History Error:", error);

    return errorResponse(
      "Failed to retrieve SOE audit history.",
      500
    );
  }
}
