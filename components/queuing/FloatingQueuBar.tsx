
"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  RotateCcw,
  Bookmark,
  ChevronLeft,
  Loader2,
  X,
  Users,
  Accessibility,
  Layers,
} from "lucide-react";

type QueueType = "REGULAR" | "PRIORITY";
type QueueGroup = "BR" | "GC" | "A";

type CurrentQueue = {
  queue_number: number;
  formatted_number: string;
  called_at: string;
};

const QUEUE_GROUPS: {
  value: QueueGroup;
  label: string;
  description: string;
}[] = [
  {
    value: "BR",
    label: "BUSINESS / RPT",
    description: "Business permits and real property tax",
  },
  {
    value: "GC",
    label: "GENERAL / CEDULA",
    description: "General transactions and cedula",
  },
  {
    value: "A",
    label: "ALL TRANSACTIONS",
    description: "Accept any transaction",
  },
];

export default function FloatingQueueBar() {
  const [windowNumber, setWindowNumber] = useState("1");
  const [queueGroup, setQueueGroup] = useState<QueueGroup>("BR");

  const [regularQueue, setRegularQueue] =
    useState<CurrentQueue | null>(null);

  const [priorityQueue, setPriorityQueue] =
    useState<CurrentQueue | null>(null);

  const [loading, setLoading] = useState<QueueType | null>(null);
  const [open, setOpen] = useState(false);

  const controllerRef = useRef<HTMLDivElement>(null);

  const groupLabel =
    QUEUE_GROUPS.find((group) => group.value === queueGroup)?.label ??
    queueGroup;

  /* =========================================================
     OUTSIDE CLICK AND ESCAPE
  ========================================================= */

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        controllerRef.current &&
        !controllerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  /* =========================================================
     LOAD CURRENT QUEUES
  ========================================================= */

  useEffect(() => {
    let mounted = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | null = null;
    let inFlight = false;

    const POLLING_INTERVAL = 10000;

    const loadCurrent = async () => {
      if (!mounted || inFlight || document.hidden) return;

      inFlight = true;

      const requestController = new AbortController();
      controller = requestController;

      try {
        const [regularResponse, priorityResponse] = await Promise.all([
          fetch(
            `/api/queue/my-current?queue_group=${queueGroup}&queue_type=REGULAR`,
            {
              cache: "no-store",
              signal: requestController.signal,
            }
          ),
          fetch(
            `/api/queue/my-current?queue_group=${queueGroup}&queue_type=PRIORITY`,
            {
              cache: "no-store",
              signal: requestController.signal,
            }
          ),
        ]);

        if (!mounted) return;

        if (regularResponse.ok) {
          const result = await regularResponse.json();

          if (mounted) {
            setRegularQueue(result.current ?? null);
          }
        }

        if (priorityResponse.ok) {
          const result = await priorityResponse.json();

          if (mounted) {
            setPriorityQueue(result.current ?? null);
          }
        }
      } catch (error) {
        if (
          error instanceof Error &&
          error.name !== "AbortError"
        ) {
          console.warn("Queue polling temporarily unavailable.");
        }
      } finally {
        if (controller === requestController) {
          controller = null;
        }

        inFlight = false;

        if (mounted && !document.hidden) {
          timer = setTimeout(loadCurrent, POLLING_INTERVAL);
        }
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (timer) {
          clearTimeout(timer);
          timer = undefined;
        }

        controller?.abort();
      } else {
        if (timer) {
          clearTimeout(timer);
          timer = undefined;
        }

        loadCurrent();
      }
    };

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    );

    loadCurrent();

    return () => {
      mounted = false;

      if (timer) clearTimeout(timer);

      controller?.abort();

      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );
    };
  }, [queueGroup]);

  /* =========================================================
     NEXT / RECALL QUEUE ACTION
  ========================================================= */

  const handleQueue = async (
    action: "NEXT" | "RECALL",
    queueType: QueueType
  ) => {
    if (!windowNumber) {
      alert("Please select a window.");
      return;
    }

    if (loading) return;

    const currentQueue =
      queueType === "REGULAR"
        ? regularQueue
        : priorityQueue;

    if (action === "RECALL" && !currentQueue) {
      alert("There is no queue number to recall.");
      return;
    }

    setLoading(queueType);

    try {
      const response = await fetch(
        action === "NEXT"
          ? "/api/queue/next"
          : "/api/queue/recall",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            window_number: Number(windowNumber),
            queue_group: queueGroup,
            queue_type: queueType,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        alert(result.message || "Queue operation failed.");
        return;
      }

      const queue = result.queue;

      if (queue) {
        const updatedQueue: CurrentQueue = {
          queue_number: Number(queue.queue_number),
          formatted_number:
            queue.formatted_number ??
            String(queue.queue_number).padStart(3, "0"),
          called_at: queue.called_at,
        };

        if (queueType === "REGULAR") {
          setRegularQueue(updatedQueue);
        } else {
          setPriorityQueue(updatedQueue);
        }
      }
    } catch (error) {
      console.error("Queue operation error:", error);
      alert("Unable to connect to queue server.");
    } finally {
      setLoading(null);
    }
  };

  /* =========================================================
     QUEUE CARD
  ========================================================= */

  const renderQueueCard = (
    type: QueueType,
    current: CurrentQueue | null
  ) => {
    const isRegular = type === "REGULAR";
    const isLoading = loading === type;

    return (
      <div
        className={`rounded-xl border p-3 ${
          isRegular
            ? "border-blue-200 bg-blue-50"
            : "border-emerald-200 bg-emerald-50"
        }`}
      >
        {/* QUEUE HEADER */}
        <div className="mb-3 flex items-center gap-2">
          {isRegular ? (
            <Users size={19} className="text-blue-700" />
          ) : (
            <Accessibility
              size={19}
              className="text-emerald-700"
            />
          )}

          <span
            className={`text-xs font-black ${
              isRegular ? "text-blue-800" : "text-emerald-800"
            }`}
          >
            {isRegular ? "REGULAR" : "SENIOR / PWD"}
          </span>
        </div>

        {/* CURRENT NUMBER */}
        <div
          className={`rounded-lg bg-white px-2 py-4 text-center ${
            isRegular
              ? "border border-blue-100"
              : "border border-emerald-100"
          }`}
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
            Current Number
          </p>

          <div
            className={`mt-1 text-3xl font-black tabular-nums ${
              isRegular ? "text-blue-700" : "text-emerald-700"
            }`}
          >
            {current?.formatted_number ?? "---"}
          </div>
        </div>

        {/* NEXT BUTTON */}
        <button
          type="button"
          disabled={loading !== null}
          onClick={() => handleQueue("NEXT", type)}
          className={`mt-3 flex w-full items-center justify-center gap-2 rounded-lg px-3 py-3 text-xs font-black text-white transition disabled:cursor-not-allowed disabled:opacity-50 ${
            isRegular
              ? "bg-blue-600 hover:bg-blue-700"
              : "bg-emerald-600 hover:bg-emerald-700"
          }`}
        >
          {isLoading ? (
            <Loader2 size={17} className="animate-spin" />
          ) : (
            <ArrowRight size={17} />
          )}

          NEXT {isRegular ? "REGULAR" : "SENIOR"}
        </button>

        {/* RECALL BUTTON */}
        <button
          type="button"
          disabled={loading !== null || !current}
          onClick={() => handleQueue("RECALL", type)}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-orange-500 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading ? (
            <Loader2 size={15} className="animate-spin" />
          ) : (
            <RotateCcw size={15} />
          )}

          RECALL
        </button>
      </div>
    );
  };

  /* =========================================================
     UI
  ========================================================= */

  return (
    <div
      ref={controllerRef}
      className="pointer-events-none fixed right-0 top-1/2 z-[99999] -translate-y-1/2"
    >
      {/* BOOKMARK TAB */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          title="Open Queue Controller"
          aria-label="Open Queue Controller"
          className="
            pointer-events-auto
            group relative flex h-40 w-[54px]
            flex-col items-center justify-center gap-3
            rounded-l-xl bg-emerald-700
            text-white shadow-xl
            transition-all duration-200
            hover:w-[62px] hover:bg-emerald-800
          "
        >
          <Bookmark size={21} />

          <span className="text-sm font-black tabular-nums">
            {regularQueue?.formatted_number ?? "---"}
          </span>

          <span
            className="text-[10px] font-bold tracking-[0.2em]"
            style={{ writingMode: "vertical-rl" }}
          >
            QUEUE
          </span>

          <ChevronLeft
            size={16}
            className="absolute left-1 top-1/2 -translate-y-1/2 opacity-0 transition group-hover:opacity-100"
          />
        </button>
      )}

      {/* EXPANDED QUEUE CONTROLLER */}
      {open && (
        <div
          className="
            pointer-events-auto
            w-[380px] max-w-[calc(100vw-16px)]
            overflow-hidden rounded-l-2xl
            border border-r-0 border-emerald-200
            bg-white shadow-2xl
            animate-in slide-in-from-right-4 duration-200
          "
        >
          {/* HEADER */}
          <div className="flex items-center justify-between bg-emerald-700 px-4 py-4 text-white">
            <div className="flex items-center gap-2">
              <Bookmark size={19} />

              <span className="font-bold">
                Queue Controller
              </span>
            </div>

            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1.5 transition hover:bg-emerald-600"
              title="Close"
            >
              <X size={19} />
            </button>
          </div>

          <div className="max-h-[80vh] space-y-4 overflow-y-auto p-4">

            {/* WINDOW SELECT */}
            <div>
              <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-gray-500">
                Your Window
              </label>

              <select
                value={windowNumber}
                onChange={(e) => setWindowNumber(e.target.value)}
                className="
                  w-full rounded-xl border border-gray-300
                  bg-white px-3 py-3 font-bold text-gray-800
                  outline-none focus:border-emerald-500
                  focus:ring-2 focus:ring-emerald-100
                "
              >
                {Array.from({ length: 20 }, (_, i) => i + 1).map(
                  (number) => (
                    <option key={number} value={String(number)}>
                      Window {number}
                    </option>
                  )
                )}
              </select>
            </div>

            {/* QUEUE GROUP */}
            <div>
              <label className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-500">
                <Layers size={15} />
                Select Queue Group
              </label>

              <div className="grid grid-cols-3 gap-2">
                {QUEUE_GROUPS.map((group) => {
                  const selected = queueGroup === group.value;

                  return (
                    <button
                      key={group.value}
                      type="button"
                      onClick={() => setQueueGroup(group.value)}
                      className={`rounded-xl border p-3 text-center transition ${
                        selected
                          ? "border-emerald-600 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-100"
                          : "border-gray-200 bg-white text-gray-600 hover:border-emerald-300"
                      }`}
                    >
                      <span className="block text-sm font-black">
                        {group.value}
                      </span>

                      <span className="mt-1 block text-[9px] font-bold leading-tight">
                        {group.value === "BR"
                          ? "BUSINESS / RPT"
                          : group.value === "GC"
                            ? "GENERAL / CEDULA"
                            : "ALL"}
                      </span>
                    </button>
                  );
                })}
              </div>

              <p className="mt-2 text-[11px] text-gray-500">
                {
                  QUEUE_GROUPS.find(
                    (group) => group.value === queueGroup
                  )?.description
                }
              </p>
            </div>

            {/* SELECTED QUEUE */}
            <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                Selected Queue
              </p>

              <p className="mt-1 text-sm font-black text-gray-800">
                {groupLabel}
              </p>
            </div>

            {/* REGULAR AND PRIORITY QUEUES */}
            <div className="grid grid-cols-2 gap-3">
              {renderQueueCard("REGULAR", regularQueue)}
              {renderQueueCard("PRIORITY", priorityQueue)}
            </div>

            {/* FOOTER */}
            <div className="flex items-center justify-between border-t border-gray-100 pt-3">
              <span className="text-xs text-gray-400">
                Queue Management
              </span>

              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-900"
              >
                <ChevronLeft size={14} />
                Collapse
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
