
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { getQueueCollector } from "@/lib/queue-auth";
import {
    getActiveQueueSession,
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

export async function POST(request: Request) {
    const collector = await getQueueCollector();

    if (!collector) {
        return NextResponse.json(
            { message: "Unauthorized." },
            { status: 401 }
        );
    }

    let body: {
        window_number?: number;
        queue_group?: QueueGroup;
        queue_type?: QueueType;
    };

    try {
        body = await request.json();
    } catch {
        return NextResponse.json(
            { message: "Invalid request body." },
            { status: 400 }
        );
    }

    const windowNumber = Number(body.window_number);
    const requestedGroup = body.queue_group;
    const queueType = body.queue_type;

    if (
        !Number.isInteger(windowNumber) ||
        windowNumber < 1 ||
        windowNumber > 20
    ) {
        return NextResponse.json(
            { message: "Invalid window number." },
            { status: 400 }
        );
    }

    if (
        !requestedGroup ||
        !VALID_GROUPS.includes(requestedGroup)
    ) {
        return NextResponse.json(
            { message: "Invalid queue group." },
            { status: 400 }
        );
    }

    if (
        !queueType ||
        !VALID_TYPES.includes(queueType)
    ) {
        return NextResponse.json(
            { message: "Invalid queue type." },
            { status: 400 }
        );
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // Prevent concurrent queue operations.
        await client.query(
            `SELECT pg_advisory_xact_lock(782341)`
        );

        const queueDate = getPhilippineDate();

        let previous;

        if (requestedGroup === "A") {
            // Group A recalls the most recent actual BR or GC
            // queue called by this collector for this queue type.
            previous = await client.query(
                `
                SELECT *
                FROM queue_records
                WHERE queue_date = $1
                  AND collector_id = $2
                  AND queue_group IN ('BR', 'GC')
                  AND queue_type = $3
                  AND call_type = 'NEXT'
                ORDER BY called_at DESC, id DESC
                LIMIT 1
                `,
                [
                    queueDate,
                    collector.id,
                    queueType,
                ]
            );
        } else {
            const actualGroup = requestedGroup as ActualQueueGroup;

            const session = await getActiveQueueSession(
                client,
                actualGroup,
                queueType
            );

            previous = await client.query(
                `
                SELECT *
                FROM queue_records
                WHERE queue_date = $1
                  AND collector_id = $2
                  AND queue_group = $3
                  AND queue_type = $4
                  AND session_id = $5
                  AND call_type = 'NEXT'
                ORDER BY called_at DESC, id DESC
                LIMIT 1
                `,
                [
                    queueDate,
                    collector.id,
                    actualGroup,
                    queueType,
                    session.id,
                ]
            );
        }

        if (previous.rows.length === 0) {
            await client.query("ROLLBACK");

            return NextResponse.json(
                {
                    message:
                        "There is no queue number to recall for this group.",
                },
                { status: 404 }
            );
        }

        const previousQueue = previous.rows[0];

        const actualGroup = previousQueue.queue_group as ActualQueueGroup;

        const inserted = await client.query(
            `
            INSERT INTO queue_records (
                queue_date,
                queue_number,
                collector_id,
                collector_name,
                call_type,
                called_at,
                window_number,
                session_id,
                queue_type,
                queue_group
            )
            VALUES (
                $1, $2, $3, $4, 'RECALL',
                NOW(), $5, $6, $7, $8
            )
            RETURNING *
            `,
            [
                queueDate,
                previousQueue.queue_number,
                collector.id,
                collector.full_name,
                windowNumber,
                previousQueue.session_id,
                queueType,
                actualGroup,
            ]
        );

        await client.query("COMMIT");

        return NextResponse.json({
            success: true,
            message: "Queue number recalled.",
            requested_queue_group: requestedGroup,
            queue: {
                ...inserted.rows[0],
                formatted_number: formatQueueNumber(
                    queueType,
                    Number(previousQueue.queue_number)
                ),
            },
        });

    } catch (error) {
        await client.query("ROLLBACK");

        console.error("QUEUE RECALL ERROR:", error);

        return NextResponse.json(
            { message: "Failed to recall queue number." },
            { status: 500 }
        );

    } finally {
        client.release();
    }
}
