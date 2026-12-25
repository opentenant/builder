import React from "react";
import { Platform } from "../api/platform";
import { useToast } from "../hooks/useToast";
import { PinChart } from "../shared";

export function ToastUI({
  API,
  pin,
}: {
  API?: Platform["api"] | null;
  pin?: PinChart;
}) {
  const toast = useToast({ API, pin });
  if (!toast) return;
  return (
    <div className={"ot-toast" + (toast.bad ? " bad" : "")} role="status">
      <div>{toast.msg}</div>
      {toast.acts && (
        <div className="wa">
          {toast.acts.map(([t, f]) => (
            <button type="button" key={t} onClick={f}>
              {t}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
