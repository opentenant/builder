import { useQuery } from "@tanstack/react-query";
import React, { useEffect, useRef } from "react";
import { Platform } from "../api/platform";
import { useAppSelector } from "../store/hooks";

export function Log({ API }: { API?: Platform["api"] | null }) {
  const runId = useAppSelector((state) => state.cluster.runId);
  const scrollRef = useRef<HTMLPreElement | undefined>();
  const cloudProjectLogsQuery = useQuery({
    queryKey: ["logs_" + runId],
    enabled: API !== undefined && runId !== undefined,
    refetchInterval: 5000,
    queryFn: async () => {
      const logs = await API?.logs(
        runId!,
        new Date("01.01.1970").toISOString(),
      );
      setTimeout(() => {
        scrollRef.current!.lastElementChild?.scrollIntoView({
          behavior: "smooth",
          block: "end",
        });
      }, 100);
      return logs?.logs.reduce((a, i) => {
        a += i.logs;
        return a;
      }, "");
    },
  });
  const log = cloudProjectLogsQuery.data;
  if (!runId) return;
  return (
    <div className="ot-log">
      <button
        type="button"
        aria-label="Hide deploy log"
        // onClick={() => setLog(null)}
      >
        ×
      </button>
      <pre
        style={{ overflowY: "scroll" }}
        ref={scrollRef as React.LegacyRef<HTMLPreElement> | undefined}
      >
        <span className={"w"}>{log}</span>
        <p></p>
      </pre>
    </div>
  );
}
