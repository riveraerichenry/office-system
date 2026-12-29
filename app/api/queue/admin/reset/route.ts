
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { getQueueCollector } from "@/lib/queue-auth";
import {
    createNewQueueSession,
    type QueueGroup,
    type QueueType,
} from "@/lib/queue-session";

const VALID_GROUPS: QueueGroup[] = ["BR", "GC"];
const VALID_TYPES: QueueType[] = ["REGULAR", "PRIORITY"];

export async function POST(request: Request) {
    const collector = await getQueueCollector();

    if (!collector) {
        return NextResponse.json(
            {
                success: false,
                message: "Unauthorized.",
            },
            { status: 401 }
        );
    }

    const isAdmin = collector.roles.some(
        (role) => role.role_name === "Administrator"
    );

    if (!isAdmin) {
        return NextResponse.json(
            {
                success: false,
                message: "Administrator access required.",
            },
            { status: 403 }
        );
    }

    let body: {
        queue_group?: QueueGroup;
        queue_type?: QueueType;
    };

    try {
        body = await request.json();
    } catch {
        return NextResponse.json(
            {
                success: false,
                message: "Invalid request.",
            },
            { status: 400 }
        );
    }

    const queueGroup = body.queue_group;
    const queueType = body.queue_type;

    if (
        !queueGroup ||
        !VALID_GROUPS.includes(queueGroup)
    ) {
        return NextResponse.json(
            {
                success: false,
                message: "Invalid queue group. Select BR or GC.",
            },
            { status: 400 }
        );
    }

    if (
        !queueType ||
        !VALID_TYPES.includes(queueType)
    ) {
        return NextResponse.json(
            {
                success: false,
                message: "Invalid queue type.",
            },
            { status: 400 }
        );
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // Serialize queue operations to prevent conflicts.
        await client.query(
            "SELECT pg_advisory_xact_lock(782341)"
        );

        // Create a new session only for the selected group and type.
        // Existing queue records remain untouched.
        const session = await createNewQueueSession(
            client,
            collector.id,
            queueGroup,
            queueType
        );

        await client.query("COMMIT");

        const groupLabel =
            queueGroup === "BR"
                ? "Business / RPT"
                : "General / Cedula";

        const typeLabel =
            queueType === "PRIORITY"
                ? "Senior / PWD"
                : "Regular";

        const startingNumber =
            queueGroup === "BR" ? 1 : 201;

        const formattedStartingNumber =
            queueType === "PRIORITY"
                ? `S-${String(startingNumber).padStart(3, "0")}`
                : String(startingNumber).padStart(3, "0");

        return NextResponse.json({
            success: true,
            message: `${groupLabel} ${typeLabel} queue successfully reset.`,
            queue_group: queueGroup,
            queue_type: queueType,
            next_queue_number: formattedStartingNumber,
            session,
        });

    } catch (error) {
        await client.query("ROLLBACK");

        console.error("QUEUE RESET ERROR:", error);

        return NextResponse.json(
            {
                success: false,
                message: "Failed to reset queue.",
            },
            { status: 500 }
        );

    } finally {
        client.release();
    }
}
