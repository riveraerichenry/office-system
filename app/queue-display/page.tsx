
"use client";

import { useEffect, useRef, useState } from "react";
import { Maximize, Volume2, VolumeX } from "lucide-react";

type QueueGroup = "BR" | "GC" | "A";
type QueueType = "REGULAR" | "PRIORITY";

type QueueCall = {
  id?: number;
  queue_number: number;
  formatted_number?: string;
  queue_type?: QueueType;
  queue_group?: QueueGroup;
  queue_group_label?: string;
  queue_type_label?: string;
  collector_id?: string;
  collector_name: string;
  window_number: number;
  call_type?: "NEXT" | "RECALL";
  called_at: string;
};

type QueueDisplayData = {
  latest?: QueueCall | null;
  latest_call?: QueueCall | null;
  current?: QueueCall | null;
  recent_calls?: QueueCall[];
  total_today?: number;
};

type AudioContextConstructor = typeof AudioContext;

declare global {
  interface Window {
    webkitAudioContext?: AudioContextConstructor;
  }
}

/* =========================================================
   HELPERS
========================================================= */

function formatQueueNumber(number: number) {
  return String(number).padStart(3, "0");
}

function getFormattedNumber(call: QueueCall) {
  return (
    call.formatted_number ??
    `${call.queue_type === "PRIORITY" ? "S-" : ""}${
      call.queue_group ?? ""
    }-${formatQueueNumber(call.queue_number)}`
  );
}

function getQueueGroupLabel(call: QueueCall) {
  if (call.queue_group_label) {
    return call.queue_group_label;
  }

  switch (call.queue_group) {
    case "BR":
      return "BUSINESS / RPT";
    case "GC":
      return "GENERAL / CEDULA";
    case "A":
      return "ALL TRANSACTIONS";
    default:
      return "QUEUE";
  }
}

function getQueueTypeLabel(call: QueueCall) {
  return call.queue_type === "PRIORITY"
    ? "SENIOR / PWD"
    : "REGULAR";
}

function getQueueTypeClass(call: QueueCall) {
  return call.queue_type === "PRIORITY"
    ? "bg-amber-100 text-amber-800 border-amber-300"
    : "bg-blue-100 text-blue-800 border-blue-200";
}

function getQueueGroupClass(call: QueueCall) {
  switch (call.queue_group) {
    case "BR":
      return "bg-orange-100 text-orange-800 border-orange-300";
    case "GC":
      return "bg-blue-100 text-blue-800 border-blue-300";
    case "A":
      return "bg-purple-100 text-purple-800 border-purple-300";
    default:
      return "bg-gray-100 text-gray-700 border-gray-300";
  }
}

function getCallKey(call: QueueCall) {
  return [
    call.id ?? "",
    call.queue_group ?? "",
    call.queue_type ?? "REGULAR",
    call.queue_number,
    call.called_at,
    call.window_number,
  ].join("-");
}

/* =========================================================
   VOICE HELPERS
========================================================= */

function getSpokenQueueNumber(call: QueueCall) {
  return getFormattedNumber(call)
    .replace(/-/g, " ")
    .split("")
    .join(" ");
}

function getSpokenGroup(call: QueueCall) {
  switch (call.queue_group) {
    case "BR":
      return "Business and Real Property Tax";
    case "GC":
      return "General Services and Community Tax Certificate";
    case "A":
      return "All Transactions";
    default:
      return "Queue";
  }
}

/* =========================================================
   DING-DONG CHIME
========================================================= */

function playDingDong(audioContext: AudioContext) {
  if (audioContext.state !== "running") return;

  const playTone = (
    frequency: number,
    startTime: number,
    duration: number,
    volume = 0.5
  ) => {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = "sine";

    oscillator.frequency.setValueAtTime(
      frequency,
      startTime
    );

    gain.gain.setValueAtTime(0.001, startTime);

    gain.gain.linearRampToValueAtTime(
      volume,
      startTime + 0.05
    );

    gain.gain.exponentialRampToValueAtTime(
      0.001,
      startTime + duration
    );

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start(startTime);
    oscillator.stop(startTime + duration);
  };

  const now = audioContext.currentTime;

  // DING
  playTone(880, now, 0.5, 0.5);
  playTone(1320, now, 0.4, 0.25);

  // DONG
  playTone(659.25, now + 0.55, 0.65, 0.5);
  playTone(987.75, now + 0.55, 0.5, 0.25);
}

/* =========================================================
   VOICE ANNOUNCEMENT
========================================================= */

function announceQueue(
  call: QueueCall,
  audioContext: AudioContext
) {
  if (!("speechSynthesis" in window)) return;

  window.speechSynthesis.cancel();

  playDingDong(audioContext);

  const queueType =
    call.queue_type === "PRIORITY"
      ? "Senior or P W D"
      : "Regular";

  const group = getSpokenGroup(call);
  const queueNumber = getSpokenQueueNumber(call);

  const announcement = new SpeechSynthesisUtterance(
    `${group}. ${queueType} queue. Number ${queueNumber}. Please proceed to window ${call.window_number}.`
  );

  announcement.lang = "en-US";
  announcement.rate = 0.85;
  announcement.pitch = 1;
  announcement.volume = 1;

  setTimeout(() => {
    window.speechSynthesis.speak(announcement);
  }, 1400);
}

/* =========================================================
   MAIN PAGE
========================================================= */

export default function QueueDisplayPage() {
  const [data, setData] = useState<QueueDisplayData | null>(null);

  const [timeString, setTimeString] = useState("");
  const [dateString, setDateString] = useState("");

  const [audioEnabled, setAudioEnabled] = useState(false);

  const lastAnnouncedCallRef = useRef<string | null>(null);
  const initializedRef = useRef(false);
  const audioContextRef = useRef<AudioContext | null>(null);

  /* =========================================================
     CLOCK
  ========================================================= */

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();

      setTimeString(
        now.toLocaleTimeString("en-PH", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );

      setDateString(
        now.toLocaleDateString("en-PH", {
          weekday: "long",
          month: "long",
          day: "numeric",
          year: "numeric",
        })
      );
    };

    updateClock();

    const timer = setInterval(updateClock, 1000);

    return () => clearInterval(timer);
  }, []);

  /* =========================================================
     QUEUE POLLING
  ========================================================= */

  useEffect(() => {
    let mounted = true;

    const fetchQueue = async () => {
      try {
        const response = await fetch(
          "/api/queue/display",
          {
            cache: "no-store",
          }
        );

        if (!response.ok) return;

        const result: QueueDisplayData =
          await response.json();

        if (!mounted) return;

        const calls = [
          ...(result.recent_calls ?? []),
        ].sort(
          (a, b) =>
            new Date(b.called_at).getTime() -
            new Date(a.called_at).getTime()
        );

        const latestCall =
          result.latest ??
          result.latest_call ??
          result.current ??
          calls[0] ??
          null;

        setData({
          ...result,
          recent_calls: calls,
          latest: latestCall,
        });

        /* =============================================
           NEW CALL DETECTION
        ============================================= */

        if (latestCall) {
          const callKey = getCallKey(latestCall);

          // Initial load: don't announce old calls.
          if (!initializedRef.current) {
            lastAnnouncedCallRef.current = callKey;
            initializedRef.current = true;
          } else if (
            lastAnnouncedCallRef.current !== callKey
          ) {
            lastAnnouncedCallRef.current = callKey;

            if (
              audioEnabled &&
              audioContextRef.current
            ) {
              announceQueue(
                latestCall,
                audioContextRef.current
              );
            }
          }
        }
      } catch (error) {
        console.error(
          "Queue display fetch error:",
          error
        );
      }
    };

    fetchQueue();

    const interval = setInterval(fetchQueue, 3000);

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, [audioEnabled]);

  /* =========================================================
     CALL HISTORY
  ========================================================= */

  const sortedCalls = [
    ...(data?.recent_calls ?? []),
  ].sort(
    (a, b) =>
      new Date(b.called_at).getTime() -
      new Date(a.called_at).getTime()
  );

  const latestCall =
    data?.latest ??
    data?.latest_call ??
    data?.current ??
    sortedCalls[0] ??
    null;

  const latestFourCalls = sortedCalls.slice(0, 4);

  /* =========================================================
     FULLSCREEN
  ========================================================= */

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (error) {
      console.error("Fullscreen error:", error);
    }
  };

  /* =========================================================
     ENABLE AUDIO
  ========================================================= */

  const enableAudio = async () => {
    try {
      if (!audioContextRef.current) {
        const AudioContextClass =
          window.AudioContext ||
          window.webkitAudioContext;

        if (!AudioContextClass) {
          alert(
            "Web Audio is not supported by this browser."
          );

          return;
        }

        audioContextRef.current =
          new AudioContextClass();
      }

      const audioContext = audioContextRef.current;

      if (audioContext.state !== "running") {
        await audioContext.resume();
      }

      if (audioContext.state !== "running") {
        alert("Unable to activate audio.");
        return;
      }

      // Test chime.
      playDingDong(audioContext);

      // Test voice.
      const testSpeech =
        new SpeechSynthesisUtterance(
          "Queue announcement system ready."
        );

      testSpeech.lang = "en-US";
      testSpeech.rate = 0.9;
      testSpeech.pitch = 1;
      testSpeech.volume = 1;

      setTimeout(() => {
        window.speechSynthesis.speak(testSpeech);
      }, 1400);

      setAudioEnabled(true);
    } catch (error) {
      console.error(
        "Audio activation error:",
        error
      );

      alert("Unable to activate audio.");
    }
  };

  /* =========================================================
     UI
  ========================================================= */

  return (
    <main className="h-dvh w-full overflow-hidden bg-white text-gray-900">
      <div className="flex h-full min-h-0 flex-col p-3 md:p-5">

        {/* HEADER */}
        <header className="mb-3 flex shrink-0 items-center justify-between gap-3 border-b-4 border-orange-500 pb-3 md:mb-5 md:pb-4">

          {/* LOGOS */}
          <div className="flex shrink-0 items-center gap-2 md:gap-4">
            <img
              src="/logo.png"
              alt="Logo 1"
              className="h-10 w-10 object-contain md:h-16 md:w-16"
            />

            <img
              src="/logo2.png"
              alt="Logo 2"
              className="h-10 w-10 object-contain md:h-16 md:w-16"
            />

            <img
              src="/logo3.jpg"
              alt="Logo 3"
              className="h-10 w-10 object-contain md:h-16 md:w-16"
            />
          </div>

          {/* TIME + DATE */}
          <div className="min-w-0 flex-1 text-center">
            <p className="mt-1 text-sm font-bold text-slate-700 md:text-5xl">
              {timeString}
            </p>

            <p className="text-xs font-semibold text-slate-500 md:text-3xl">
              {dateString}
            </p>
          </div>

          {/* CONTROLS */}
          <div className="flex shrink-0 items-center gap-2">

            {/* VOICE */}
            <button
              onClick={enableAudio}
              className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold transition md:px-4 ${
                audioEnabled
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-orange-100 text-orange-700"
              }`}
              title="Enable Voice Announcement"
            >
              {audioEnabled ? (
                <Volume2 size={20} />
              ) : (
                <VolumeX size={20} />
              )}

              <span className="hidden md:inline">
                {audioEnabled ? "VOICE ON" : ""}
              </span>
            </button>

            {/* FULLSCREEN */}
            <button
              onClick={toggleFullscreen}
              className="rounded-xl bg-gray-100 p-3 transition hover:bg-gray-200"
              title="Fullscreen"
            >
              <Maximize size={20} />
            </button>
          </div>
        </header>

        {/* MAIN CONTENT */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-hidden lg:grid-cols-12 lg:gap-5">

          {/* CURRENT NUMBER - LEFT COLUMN */}
          <section className="flex min-h-0 flex-col overflow-hidden lg:col-span-7">

            <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-3xl border-2 border-emerald-100 bg-white shadow-sm">

              {/* TITLE */}
              <div className="shrink-0 bg-emerald-700 px-4 py-3 text-center md:py-5">
                <h2 className="text-2xl font-black uppercase tracking-widest text-white md:text-5xl">
                  NOW SERVING
                </h2>
              </div>

              {/* CURRENT NUMBER */}
              <div className="flex min-h-0 flex-1 items-center justify-center bg-white px-3 py-4">
                <div className="w-full text-center">

                  <div className="break-all font-black leading-none tracking-tight text-orange-500 [font-variant-numeric:tabular-nums] text-[clamp(7rem,16vw,18rem)]">
                    {latestCall
                      ? getFormattedNumber(latestCall)
                      : "---"}
                  </div>

                  {latestCall && (
                    <div className="mt-5 flex flex-wrap items-center justify-center gap-2">

                      <span
                        className={`rounded-full border px-4 py-2 text-sm font-black md:text-xl ${getQueueGroupClass(latestCall)}`}
                      >
                        {getQueueGroupLabel(latestCall)}
                      </span>

                      <span
                        className={`rounded-full border px-4 py-2 text-sm font-black md:text-xl ${getQueueTypeClass(latestCall)}`}
                      >
                        {getQueueTypeLabel(latestCall)}
                      </span>

                    </div>
                  )}

                 

                </div>
              </div>

              {/* WINDOW AND COLLECTOR */}
              <div className="shrink-0 bg-emerald-700 px-4 py-5 text-center text-white md:px-8 md:py-8">

                <p className="text-3xl font-black uppercase md:text-6xl">
                  {latestCall
                    ? `WINDOW ${latestCall.window_number}`
                    : "---"}
                </p>

                <p className="mt-3 truncate text-xl font-bold md:text-4xl">
                  {latestCall?.collector_name
                    ?.split(" ")[0]
                    .toUpperCase() ?? "---"}
                </p>

              </div>
            </div>

            {/* INSTRUCTION */}
            <div className="mt-3 shrink-0 rounded-2xl bg-orange-500 px-4 py-3 text-center md:mt-5 md:py-5">
              <p className="text-sm font-black uppercase tracking-wide text-white md:text-xl">
                Please wait for your number to be called and proceed to your assigned window.
              </p>
            </div>

          </section>

          {/* LATEST CALLS - RIGHT COLUMN */}
          <section className="flex min-h-0 flex-col overflow-hidden lg:col-span-5">

            {/* TITLE */}
            <div className="mb-3 shrink-0 rounded-2xl bg-orange-500 px-3 py-3 text-center md:mb-4 md:py-4">
              <h2 className="text-xl font-black uppercase tracking-wider text-white md:text-3xl">
                LATEST CALLS
              </h2>
            </div>

            {/* FOUR ROWS */}
            <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-4 gap-2 overflow-hidden md:gap-3">

              {latestFourCalls.map((call, index) => {
                const isLatest = index === 0;

                return (
                  <div
                    key={getCallKey(call)}
                    className={`grid min-h-0 grid-cols-[1fr_0.8fr_1fr] items-center gap-2 overflow-hidden rounded-2xl border-2 px-3 py-2 md:rounded-3xl md:px-5 md:py-3 ${
                      isLatest
                        ? "border-emerald-500 bg-emerald-700 text-white shadow-lg"
                        : "border-gray-200 bg-gray-50 text-gray-800"
                    }`}
                  >

                    {/* QUEUE NUMBER - LEFT */}
                    <div className="min-w-0">
                      <div className="break-all font-black leading-none tracking-tight [font-variant-numeric:tabular-nums] text-[clamp(1.8rem,4vw,4rem)]">
                        {getFormattedNumber(call)}
                      </div>

                      <div className="mt-2 flex flex-wrap gap-1">

                        <span
                          className={`rounded-full border px-2 py-1 text-[9px] font-black md:text-xs ${getQueueGroupClass(call)}`}
                        >
                          {getQueueGroupLabel(call)}
                        </span>

                        <span
                          className={`rounded-full border px-2 py-1 text-[9px] font-black md:text-xs ${getQueueTypeClass(call)}`}
                        >
                          {getQueueTypeLabel(call)}
                        </span>

                      </div>
                    </div>

                    {/* WINDOW NUMBER - CENTER */}
                    <div className="flex flex-col items-center justify-center text-center">
                      <p
                        className={`text-sm font-black uppercase tracking-wider md:text-xl ${
                          isLatest
                            ? "text-emerald-100"
                            : "text-gray-400"
                        }`}
                      >
                        WINDOW
                      </p>

                      <p className="text-5xl font-black leading-none md:text-7xl">
                        {call.window_number}
                      </p>
                    </div>

                    {/* COLLECTOR NAME - RIGHT */}
                    <div className="min-w-0 text-right">
                      <p
                        className={`mb-1 text-xs font-bold uppercase tracking-wider md:text-base ${
                          isLatest
                            ? "text-emerald-100"
                            : "text-gray-400"
                        }`}
                      >
                        COLLECTOR
                      </p>

                      <p className="break-words text-xl font-black uppercase leading-tight md:text-3xl">
                        {call.collector_name?.trim().split(/\s+/)[0] || "---"}
                      </p>
                    </div>

                  </div>
                );
              })}

              {/* EMPTY ROWS */}
              {Array.from(
                {
                  length: Math.max(
                    0,
                    4 - latestFourCalls.length
                  ),
                },
                (_, index) => (
                  <div
                    key={`empty-${index}`}
                    className="flex min-h-0 items-center justify-center rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50"
                  >
                    <p className="text-3xl font-black text-gray-200 md:text-5xl">
                      ---
                    </p>
                  </div>
                )
              )}

            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
