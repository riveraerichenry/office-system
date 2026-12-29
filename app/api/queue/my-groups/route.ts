
import { NextResponse } from "next/server";
import { getQueueCollector } from "@/lib/queue-auth";
import { getCollectorQueueGroups } from "@/lib/queue-permission";

export async function GET() {
    try {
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

        const groups = await getCollectorQueueGroups(
            collector.id
        );

        return NextResponse.json({
            success: true,
            collector: {
                id: collector.id,
                full_name: collector.full_name,
            },
            groups,
        });
    } catch (error) {
        console.error("QUEUE GROUPS ERROR:", error);

        return NextResponse.json(
            {
                success: false,
                message: "Failed to load collector queue groups.",
            },
            { status: 500 }
        );
    }
}
