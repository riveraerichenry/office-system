
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { getPhilippineDate } from "@/lib/queue-date";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type QueueGroup = "BR" | "GC";
type QueueType = "REGULAR" | "PRIORITY";

function formatQueueNumber(
    type: QueueType,
    number: number
): string {
    const formatted = String(number).padStart(3, "0");

    return type === "PRIORITY"
        ? `S-${formatted}`
        : formatted;
}

function getGroupLabel(group: QueueGroup): string {
    const labels: Record<QueueGroup, string> = {
        BR: "BUSINESS / RPT",
        GC: "GENERAL / CEDULA",
    };

    return labels[group];
}

function getQueueTypeLabel(type: QueueType): string {
    return type === "PRIORITY"
        ? "SENIOR / PWD"
        : "REGULAR";
}

function formatRecord(row: Record<string, any>) {
    const group = row.queue_group as QueueGroup;
    const type = row.queue_type as QueueType;

    return {
        ...row,
        queue_number: Number(row.queue_number),
        window_number: Number(row.window_number),

        formatted_number: formatQueueNumber(
            type,
            Number(row.queue_number)
        ),

        queue_group_label: getGroupLabel(group),
        queue_type_label: getQueueTypeLabel(type),
    };
}

export async function GET() {
    const queueDate = getPhilippineDate();

    try {
        // Retrieve the latest queue call events.
        const callsResult = await pool.query(
            `
            SELECT
                qr.id,
                qr.queue_date,
                qr.queue_number,
                qr.collector_id,
                qr.collector_name,
                qr.call_type,
                qr.called_at,
                qr.window_number,
                qr.session_id,
                qr.queue_type,
                qr.queue_group,
                qs.session_number
            FROM queue_records qr
            INNER JOIN queue_sessions qs
                ON qs.id = qr.session_id
            WHERE qr.queue_date = $1
              AND qr.queue_group IN ('BR', 'GC')
              AND qr.queue_type IN ('REGULAR', 'PRIORITY')
              AND qr.call_type IN ('NEXT', 'RECALL')
            ORDER BY qr.called_at DESC, qr.id DESC
            LIMIT 20
            `,
            [queueDate]
        );

        const recentCalls = callsResult.rows.map(formatRecord);

        const latest = recentCalls[0] ?? null;

        // Count actual NEXT events only.
        // RECALL events are not counted as new numbers.
        const totalResult = await pool.query(
            `
            SELECT COUNT(*) AS total_today
            FROM queue_records
            WHERE queue_date = $1
              AND queue_group IN ('BR', 'GC')
              AND queue_type IN ('REGULAR', 'PRIORITY')
              AND call_type = 'NEXT'
            `,
            [queueDate]
        );

        return NextResponse.json(
            {
                success: true,
                queue_date: queueDate,
                latest,
                latest_call: latest,
                current: latest,
                recent_calls: recentCalls,
                total_today: Number(
                    totalResult.rows[0].total_today
                ),
            },
            {
                headers: {
                    "Cache-Control":
                        "no-store, no-cache, must-revalidate",
                },
            }
        );

    } catch (error) {
        console.error("QUEUE DISPLAY ERROR:", error);

        return NextResponse.json(
            {
                success: false,
                message: "Failed to load queue display.",
            },
            { status: 500 }
        );
    }
}
