
import { NextResponse } from "next/server";
import { PoolClient } from "pg";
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

type QueueCandidate = {
    group: ActualQueueGroup;
    session: Awaited<ReturnType<typeof getActiveQueueSession>>;
    number: number;
    formattedNumber: string;
};

function getStartingNumber(group: ActualQueueGroup): number {
    return group === "BR" ? 1 : 201;
}

function getMaximumNumber(group: ActualQueueGroup): number {
    return group === "BR" ? 199 : 399;
}

function formatQueueNumber(
    type: QueueType,
    number: number
): string {
    const formatted = String(number).padStart(3, "0");

    return type === "PRIORITY"
        ? `S-${formatted}`
        : formatted;
}

async function getNextCandidate(
    client: PoolClient,
    group: ActualQueueGroup,
    type: QueueType,
    queueDate: string
): Promise<QueueCandidate | null> {
    const session = await getActiveQueueSession(
        client,
        group,
        type
    );

    const result = await client.query(
        `
        SELECT COALESCE(MAX(queue_number), 0) AS last_number
        FROM queue_records
        WHERE session_id = $1
          AND queue_date = $2
          AND queue_group = $3
          AND queue_type = $4
          AND call_type = 'NEXT'
        `,
        [
            session.id,
            queueDate,
            group,
            type,
        ]
    );

    const lastNumber = Number(result.rows[0].last_number);

    // Always respect the starting number of the selected group.
    // BR starts at 001; GC starts at 201.
    const startingNumber = getStartingNumber(group);

    const nextNumber = Math.max(
        lastNumber,
        startingNumber - 1
    ) + 1;

    if (nextNumber > getMaximumNumber(group)) {
        return null;
    }

    return {
        group,
        session,
        number: nextNumber,
        formattedNumber: formatQueueNumber(type, nextNumber),
    };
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

        // Prevent simultaneous number generation conflicts.
        await client.query(
            `SELECT pg_advisory_xact_lock(782341)`
        );

        const queueDate = getPhilippineDate();

        const groupsToCheck: ActualQueueGroup[] =
            requestedGroup === "A"
                ? ["BR", "GC"]
                : [requestedGroup];

        const candidates: QueueCandidate[] = [];

        for (const group of groupsToCheck) {
            const candidate = await getNextCandidate(
                client,
                group,
                queueType,
                queueDate
            );

            if (candidate) {
                candidates.push(candidate);
            }
        }

        if (candidates.length === 0) {
            await client.query("ROLLBACK");

            return NextResponse.json(
                {
                    message: requestedGroup === "A"
                        ? "Both queue groups have reached their maximum numbers."
                        : `Group ${requestedGroup} has reached its maximum queue number.`,
                },
                { status: 409 }
            );
        }

        // Group A randomly selects between available BR and GC numbers.
        const selectedIndex =
            requestedGroup === "A"
                ? Math.floor(Math.random() * candidates.length)
                : 0;

        const selected = candidates[selectedIndex];

        // Save the actual group, never A.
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
                $1, $2, $3, $4, 'NEXT',
                NOW(), $5, $6, $7, $8
            )
            RETURNING *
            `,
            [
                queueDate,
                selected.number,
                collector.id,
                collector.full_name,
                windowNumber,
                selected.session.id,
                queueType,
                selected.group,
            ]
        );

        await client.query("COMMIT");

        return NextResponse.json({
            success: true,
            message: "Next queue number generated.",
            requested_queue_group: requestedGroup,
            queue: {
                ...inserted.rows[0],
                formatted_number: selected.formattedNumber,
            },
        });

    } catch (error) {
        await client.query("ROLLBACK");

        console.error("QUEUE NEXT ERROR:", error);

        return NextResponse.json(
            {
                message: "Failed to generate the next queue number.",
            },
            { status: 500 }
        );

    } finally {
        client.release();
    }
}
