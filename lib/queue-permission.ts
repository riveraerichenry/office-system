
import { PoolClient } from "pg";
import { QueueGroup } from "@/lib/queue-session";

export type ServiceType =
    | "RPT"
    | "BUSINESS"
    | "GENERAL"
    | "CEDULA";

export const QUEUE_GROUPS: QueueGroup[] = [
    "BR",
    "GC",
    "A",
];

export const SERVICE_TYPES: ServiceType[] = [
    "RPT",
    "BUSINESS",
    "GENERAL",
    "CEDULA",
];

export const GROUP_SERVICES: Record<
    QueueGroup,
    ServiceType[]
> = {
    BR: ["BUSINESS", "RPT"],
    GC: ["GENERAL", "CEDULA"],
    A: ["BUSINESS", "RPT", "GENERAL", "CEDULA"],
};

export function isValidQueueGroup(
    value: unknown
): value is QueueGroup {
    return (
        value === "BR" ||
        value === "GC" ||
        value === "A"
    );
}

export function isValidServiceType(
    value: unknown
): value is ServiceType {
    return SERVICE_TYPES.includes(value as ServiceType);
}

export function isServiceAllowed(
    group: QueueGroup,
    service: ServiceType
): boolean {
    return GROUP_SERVICES[group].includes(service);
}

export async function getCollectorQueueGroups(
    collectorId: string,
    client?: PoolClient
): Promise<QueueGroup[]> {
    const executor = client;

    const result = executor
        ? await executor.query(
            `
            SELECT queue_group
            FROM collector_queue_groups
            WHERE collector_id = $1
            ORDER BY queue_group
            `,
            [collectorId]
        )
        : await (
            await import("@/lib/db")
        ).pool.query(
            `
            SELECT queue_group
            FROM collector_queue_groups
            WHERE collector_id = $1
            ORDER BY queue_group
            `,
            [collectorId]
        );

    return result.rows.map(
        (row) => row.queue_group as QueueGroup
    );
}

export async function hasQueueGroupAccess(
    collectorId: string,
    queueGroup: QueueGroup,
    client: PoolClient
): Promise<boolean> {
    const result = await client.query(
        `
        SELECT 1
        FROM collector_queue_groups
        WHERE collector_id = $1
          AND queue_group = $2
        LIMIT 1
        `,
        [collectorId, queueGroup]
    );

    return result.rows.length > 0;
}
