
import { PoolClient } from "pg";
import { getPhilippineDate } from "@/lib/queue-date";

export type QueueType = "REGULAR" | "PRIORITY";
export type QueueGroup = "BR" | "GC" | "A";

export type QueueSession = {
    id: number;
    queue_date: string;
    session_number: number;
    queue_type: QueueType;
    queue_group: QueueGroup;
};

export async function getActiveQueueSession(
    client: PoolClient,
    queueGroup: QueueGroup,
    queueType: QueueType
): Promise<QueueSession> {
    const queueDate = getPhilippineDate();

    const result = await client.query(
        `
        SELECT
            id,
            queue_date,
            session_number,
            queue_type,
            queue_group
        FROM queue_sessions
        WHERE queue_date = $1
          AND queue_group = $2
          AND queue_type = $3
        ORDER BY session_number DESC, id DESC
        LIMIT 1
        `,
        [queueDate, queueGroup, queueType]
    );

    if (result.rows.length > 0) {
        return result.rows[0];
    }

    return createNewQueueSession(
        client,
        "",
        queueGroup,
        queueType
    );
}

export async function createNewQueueSession(
    client: PoolClient,
    collectorId: string,
    queueGroup: QueueGroup,
    queueType: QueueType
): Promise<QueueSession> {
    const queueDate = getPhilippineDate();

    const result = await client.query(
        `
        SELECT
            COALESCE(MAX(session_number), 0) AS session_number
        FROM queue_sessions
        WHERE queue_date = $1
          AND queue_group = $2
          AND queue_type = $3
        `,
        [queueDate, queueGroup, queueType]
    );

    const nextSessionNumber =
        Number(result.rows[0].session_number) + 1;

    const created = await client.query(
        `
        INSERT INTO queue_sessions (
            queue_date,
            session_number,
            created_by,
            queue_type,
            queue_group
        )
        VALUES ($1, $2, $3, $4, $5)
        RETURNING
            id,
            queue_date,
            session_number,
            queue_type,
            queue_group
        `,
        [
            queueDate,
            nextSessionNumber,
            collectorId || null,
            queueType,
            queueGroup,
        ]
    );

    return created.rows[0];
}
