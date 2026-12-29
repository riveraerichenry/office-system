
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { getQueueCollector } from "@/lib/queue-auth";
import {
    type QueueGroup,
    type QueueType,
} from "@/lib/queue-session";
import { getPhilippineDate } from "@/lib/queue-date";

const VALID_GROUPS: QueueGroup[] = ["BR", "GC", "A"];
const VALID_TYPES: QueueType[] = ["REGULAR", "PRIORITY"];

type ActualQueueGroup = "BR" | "GC";

function formatQueueNumber(
    type: QueueType,
    number: number
): string {
    const formatted = String(number).padStart(3, "0");

    return type === "PRIORITY"
        ? `S-${formatted}`
        : formatted;
}

export async function GET(request: Request) {
    const collector = await getQueueCollector();

    if (!collector) {
        return NextResponse.json(
            { message: "Unauthorized." },
            { status: 401 }
        );
    }

    const { searchParams } = new URL(request.url);

    const queueGroup = searchParams.get(
        "queue_group"
    ) as QueueGroup | null;

    const queueType = searchParams.get(
        "queue_type"
    ) as QueueType | null;

    if (!queueGroup || !VALID_GROUPS.includes(queueGroup)) {
        return NextResponse.json(
            { message: "Invalid queue group." },
            { status: 400 }
        );
    }

    if (!queueType || !VALID_TYPES.includes(queueType)) {
        return NextResponse.json(
            { message: "Invalid queue type." },
            { status: 400 }
        );
    }

    const queueDate = getPhilippineDate();
    const client = await pool.connect();

    try {
        let result;

        if (queueGroup === "A") {
            // Get the collector's latest actual BR or GC call.
            result = await client.query(
                `
                SELECT
                    qr.*,
                    qs.session_number
                FROM queue_records qr
                INNER JOIN queue_sessions qs
                    ON qs.id = qr.session_id
                WHERE qr.queue_date = $1
                  AND qr.collector_id = $2
                  AND qr.queue_group IN ('BR', 'GC')
                  AND qr.queue_type = $3
                  AND qr.call_type = 'NEXT'
                  AND qs.queue_date = $1
                ORDER BY qr.called_at DESC, qr.id DESC
                LIMIT 1
                `,
                [
                    queueDate,
                    collector.id,
                    queueType,
                ]
            );
        } else {
            const actualGroup = queueGroup as ActualQueueGroup;

            result = await client.query(
                `
                SELECT
                    qr.*,
                    qs.session_number
                FROM queue_records qr
                INNER JOIN queue_sessions qs
                    ON qs.id = qr.session_id
                WHERE qr.queue_date = $1
                  AND qr.collector_id = $2
                  AND qr.queue_group = $3
                  AND qr.queue_type = $4
                  AND qr.call_type = 'NEXT'
                  AND qs.queue_date = $1
                ORDER BY qr.called_at DESC, qr.id DESC
                LIMIT 1
                `,
                [
                    queueDate,
                    collector.id,
                    actualGroup,
                    queueType,
                ]
            );
        }

        const current =
            result.rows.length > 0
                ? {
                    ...result.rows[0],
                    formatted_number: formatQueueNumber(
                        queueType,
                        Number(result.rows[0].queue_number)
                    ),
                    actual_queue_group: result.rows[0].queue_group,
                }
                : null;

        return NextResponse.json({
            success: true,
            queue_group: queueGroup,
            queue_type: queueType,
            current,
        });

    } catch (error) {
        console.error("MY CURRENT QUEUE ERROR:", error);

        return NextResponse.json(
            { message: "Failed to retrieve current queue." },
            { status: 500 }
        );

    } finally {
        client.release();
    }
}
