import { Platform } from "../api/platform";
import { Toast } from "../components/types";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { usePlaceApp } from "./usePlaceApp";

import {
  setBusy,
  setChartMeta,
  setChoose,
  setDrawer,
  setErr,
  setEsoMsg,
  setInfra,
  setPicker,
  setRole,
  setRoleReady,
  setTab,
  setTip,
  setW,
  setWarn,
  setWhitelist,
  setZoom,
} from "../store/slices/ui";
import { fmt, PinChart } from "../shared";
export function useToast({
  API,
  pin,
}: {
  API?: Platform["api"] | null;
  pin?: PinChart;
}) {
  const choose = useAppSelector((state) => state.ui.choose);
  const tip = useAppSelector((state) => state.ui.tip);
  const err = useAppSelector((state) => state.ui.err);
  const warn = useAppSelector((state) => state.ui.warn);
  const w = useAppSelector((state) => state.ui.w);
  const role = useAppSelector((state) => state.ui.role);
  const esoMsg = useAppSelector((state) => state.ui.esoMsg);
  const { placeApp, installEso } = usePlaceApp({ API });
  const dispatch = useAppDispatch();
  const toast = ((): Toast | null => {
    if (choose)
      return {
        msg: `Deploy ${choose} on which ${API ? "cluster" : "provider"}?`,
        acts: [
          ...w.provs.map((h): [string, () => void] => [
            h,
            () => placeApp(choose, h),
          ]),
          ["Cancel", () => dispatch(setChoose(null))],
        ],
      };
    if (tip === "apierr")
      return {
        bad: true,
        msg: "Platform error: " + (err || "request failed"),
        acts: [
          [
            "Dismiss",
            () => {
              dispatch(setTip(null));
              dispatch(setErr(""));
            },
          ],
        ],
      };
    if (tip === "eso")
      return {
        bad: true,
        msg: `External Secrets Operator is not ready on ${w.provs[0]}${esoMsg ? " (" + esoMsg + ")" : ""}. Tenants need it to get their Secrets, so a deploy would fail.${role === "host" ? "" : " Ask your host to install it."}`,
        acts: [
          ...(role === "host"
            ? ([["Install it", () => void installEso()]] as [
                string,
                () => void,
              ][])
            : []),
          ["Dismiss", () => setTip(null)],
        ],
      };
    if (tip === "esoinst")
      return {
        msg: "Installing External Secrets Operator. This can take a minute.",
      };
    if (tip === "esook")
      return {
        msg: "External Secrets Operator is ready. Press Deploy again.",
        acts: [["Got it", () => dispatch(setTip(null))]],
      };
    if (warn) {
      const on = w.provs.includes(warn.alt.h);
      return {
        bad: true,
        msg: `⚠ ${warn.n} would cost ${fmt(warn.c)}/mo on ${warn.h}. On ${warn.alt.h} it is about ${fmt(warn.alt.c)}/mo.`,
        acts: [
          on
            ? ["Move to " + warn.alt.h, () => placeApp(warn.n, warn.alt.h)]
            : ["Connect " + warn.alt.h, () => dispatch(setPicker("host"))],
          ["Keep it here", () => dispatch(setWarn(null))],
        ],
      };
    }
    if (tip === "pinned" && pin)
      return {
        msg: `${pin.n} is already on a Hetzner rack, the cheapest sample host. Open the marketplace to add more apps.`,
        acts: [["Got it", () => dispatch(setTip(null))]],
      };
    if (tip === "dns1")
      return {
        msg: `DNS connected. Each app got a hostname on ${w.dns?.zone}. Change the name or the IP in the DNS tab.`,
      };
    if (tip === "conn1")
      return {
        msg: API
          ? "Cluster connected. Drag an app onto the rack, then press Deploy."
          : "Provider connected. Drag an app onto the rack.",
      };
    if (tip === "noprov")
      return {
        msg: API
          ? "Connect a Kubernetes cluster first, then drop apps onto its rack."
          : "Connect a server provider first, then drop apps onto its rack.",
        acts: [["Connect", () => dispatch(setPicker("host"))]],
      };
    return null;
  })();
  return toast;
}
