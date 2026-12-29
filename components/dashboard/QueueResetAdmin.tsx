
"use client";

import { useState } from "react";
import {
    RotateCcw,
    X,
    Loader2,
    CheckCircle2,
    AlertTriangle,
} from "lucide-react";

type QueueGroup = "BR" | "GC";
type QueueType = "REGULAR" | "PRIORITY";

const options = [
    { group: "BR" as const, type: "REGULAR" as const, label: "BR Regular", number: "001" },
    { group: "BR" as const, type: "PRIORITY" as const, label: "BR Senior/PWD", number: "S-001" },
    { group: "GC" as const, type: "REGULAR" as const, label: "GC Regular", number: "201" },
    { group: "GC" as const, type: "PRIORITY" as const, label: "GC Senior/PWD", number: "S-201" },
];

export default function QueueResetAdmin() {
    const [open, setOpen] = useState(false);
    const [selected, setSelected] = useState<(typeof options)[number] | null>(null);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");
    const [success, setSuccess] = useState(false);

    async function resetQueue() {
        if (!selected) return;

        setLoading(true);
        setMessage("");
        setSuccess(false);

        try {
            const response = await fetch("/api/queue/admin/reset", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    queue_group: selected.group,
                    queue_type: selected.type,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Failed to reset queue.");
            }

            setSuccess(true);
            setMessage(
                `${selected.label} reset successfully. Next number: ${data.next_queue_number}.`
            );
        } catch (error) {
            setMessage(
                error instanceof Error ? error.message : "Something went wrong."
            );
        } finally {
            setLoading(false);
        }
    }

    function closePanel() {
        if (loading) return;
        setOpen(false);
        setSelected(null);
        setMessage("");
        setSuccess(false);
    }

    return (
        <div className="fixed bottom-5 right-5 z-[9999]">
            {open && (
                <div className="mb-3 w-[300px] overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl">
                    <div className="flex items-center justify-between border-b px-4 py-3">
                        <div>
                            <h3 className="text-sm font-bold text-gray-900">
                                Queue Reset
                            </h3>
                            <p className="text-[11px] text-gray-500">
                                Select group and queue type
                            </p>
                        </div>

                        <button
                            onClick={closePanel}
                            disabled={loading}
                            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100"
                        >
                            <X size={17} />
                        </button>
                    </div>

                    <div className="space-y-2 p-3">
                        {options.map((option) => (
                            <button
                                key={`${option.group}-${option.type}`}
                                disabled={loading}
                                onClick={() => {
                                    setSelected(option);
                                    setMessage("");
                                    setSuccess(false);
                                }}
                                className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition ${
                                    selected?.group === option.group &&
                                    selected?.type === option.type
                                        ? "border-orange-400 bg-orange-50"
                                        : "border-gray-200 hover:bg-gray-50"
                                }`}
                            >
                                <span className="text-xs font-semibold text-gray-800">
                                    {option.label}
                                </span>
                                <span className="text-xs font-bold text-gray-500">
                                    {option.number}
                                </span>
                            </button>
                        ))}

                        {selected && !success && (
                            <div className="rounded-lg bg-orange-50 p-2.5 text-xs text-orange-800">
                                <div className="flex gap-2">
                                    <AlertTriangle size={15} className="shrink-0" />
                                    Reset {selected.label}? The next number
                                    will be {selected.number}.
                                </div>
                            </div>
                        )}

                        {message && (
                            <div className={`flex items-start gap-2 rounded-lg p-2.5 text-xs ${
                                success
                                    ? "bg-green-50 text-green-700"
                                    : "bg-red-50 text-red-700"
                            }`}>
                                {success && <CheckCircle2 size={15} />}
                                {message}
                            </div>
                        )}

                        {selected && !success && (
                            <button
                                onClick={resetQueue}
                                disabled={loading}
                                className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 py-2.5 text-xs font-bold text-white hover:bg-orange-700 disabled:opacity-50"
                            >
                                {loading ? (
                                    <>
                                        <Loader2 size={15} className="animate-spin" />
                                        Resetting...
                                    </>
                                ) : (
                                    <>
                                        <RotateCcw size={15} />
                                        Confirm Reset
                                    </>
                                )}
                            </button>
                        )}
                    </div>
                </div>
            )}

            <button
                onClick={() => setOpen(!open)}
                className="flex h-12 w-12 items-center justify-center rounded-full bg-orange-600 text-white shadow-lg transition hover:scale-105 hover:bg-orange-700"
                title="Queue Reset"
            >
                {open ? <X size={21} /> : <RotateCcw size={21} />}
            </button>
        </div>
    );
}
