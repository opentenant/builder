import React, { useMemo, useRef } from "react";
import type { Platform } from "../api/platform";
import { useAppSelector, useAppDispatch } from "../store/hooks";
import {
  setDrag,
  setOver,
  setTip,
  setW,
  setWhitelist,
} from "../store/slices/ui";
import { CardItem, parseChart, PinChart, PLATFORM, Rack } from "../shared";
import { usePlaceApp } from "./usePlaceApp";
import { useFail } from "./useFail";
import { useSearchHub } from "./useSearchHub";
export function useAside({
  API,
  ghostRef,
  pickRef,
  racksRef,
  pin,
}: {
  API?: Platform["api"] | null;
  ghostRef: ReturnType<typeof useRef<HTMLDivElement | null>>;
  pickRef: ReturnType<typeof useRef<(x: number, y: number) => number>>;
  racksRef: ReturnType<typeof useRef<Rack[]>>;
  pin?: PinChart;
}) {
  const dispatch = useAppDispatch();
  const whitelist = useAppSelector((state) => state.ui.whitelist);
  const wlInfo = useAppSelector((state) => state.ui.wlInfo);
  const role = useAppSelector((state) => state.ui.role);
  const tab = useAppSelector((state) => state.ui.tab);
  const search = useAppSelector((state) => state.ui.search);
  const q = useAppSelector((state) => state.ui.searchQuery);
  const gh = useAppSelector((state) => state.ui.gh);
  const gl = useAppSelector((state) => state.ui.gl);
  const usePlacing = usePlaceApp({ API });
  const { placeApp } = usePlacing;
  const { fail } = useFail();
  useSearchHub({ API });
  const allow = (c: { n: string; repo?: string }) =>
    !API ||
    role === "host" ||
    (whitelist
      ? whitelist.some((x) => x === c.n || x === c.repo + "/" + c.n)
      : false);
  const startDrag = (it: CardItem, e: React.PointerEvent) => {
    const el = e.target as HTMLElement;
    if (e.button > 0 || el.closest("button,a")) return;
    if (e.pointerType !== "mouse" && !String(el.className).includes("grip"))
      return;
    e.preventDefault();
    dispatch(setDrag({ n: it.n }));
    const mv = (ev: { clientX: number; clientY: number }) => {
      if (ghostRef.current)
        ghostRef.current.style.transform = `translate(${ev.clientX + 14}px,${ev.clientY + 14}px)`;
      dispatch(setOver(pickRef.current!(ev.clientX, ev.clientY)));
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", mv);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      const i =
        ev.type === "pointercancel"
          ? -1
          : pickRef.current!(ev.clientX, ev.clientY);
      dispatch(setDrag(null));
      dispatch(setOver(-1));
      if (ev.type === "pointercancel") return;
      if (i > -1 && racksRef.current![i])
        placeApp(it.n, racksRef.current![i].h);
      else if (!racksRef.current!.length) dispatch(setTip("noprov"));
    };
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    mv(e);
  };

  /* host: approve a chart for tenants straight from its card */
  const wlEntry = (it: CardItem) => `${it.repoUrl}`;
  const isWl = (it: CardItem) =>
    (whitelist || []).some((x) => x === wlEntry(it) || x === it.n);
  const approveBtn = (it: CardItem) =>
    API && role === "host" && tab === "apps" && it.repo ? (
      <button
        type="button"
        className={"ap" + (isWl(it) ? " on" : "")}
        onClick={() => toggleWl(it)}
      >
        {isWl(it) ? "✓ Approved for tenants" : "Approve for tenants"}
      </button>
    ) : null;
  const toggleWl = async (it: CardItem) => {
    const oci = await (
      await fetch(`/api/v1/packages/helm/${it.repo}/${it.n}`)
    ).json();
    console.info({ oci });
    it.repoUrl = oci.content_url;
    const cur = whitelist || [],
      next = isWl(it)
        ? cur.filter((x) => x !== wlEntry(it) && x !== it.n)
        : [...cur, wlEntry(it)];
    dispatch(setWhitelist(next));
    API?.writeCharts(next).catch((e: unknown) => {
      setWhitelist(cur);
      void fail(e);
    });
  };

  /* ----- drawer content ----- */
  const tenantView = !!API && role !== "host";
  const wlItems = useMemo(
    () =>
      (whitelist || []).map(parseChart).map((c) => {
        const i = wlInfo[c.key];
        return {
          n: c.n,
          repo: c.repo,
          desc: i?.d,
          sub: i
            ? `${i.pub || c.repo || "Helm"} · v${i.ver}`
            : c.oci
              ? "OCI chart"
              : c.repo || "Helm chart",
        };
      }),
    [whitelist, wlInfo],
  );
  const items = useMemo<CardItem[]>(() => {
    if (tab === "apps") {
      if (tenantView) return wlItems;
      if (q.trim()) return search.items.filter(allow);
      const pinned = pin
        ? [
            {
              n: pin.n,
              repo: pin.repo,
              sub: `${pin.pub || pin.repo} · this page${pin.ver ? " · v" + pin.ver : ""}`,
              repoUrl: pin.repoUrl,
              pin: true,
            },
          ]
        : [];
      return [...pinned];
    }
    if (tab === "platform") return PLATFORM;
    if (tab === "repos")
      return [
        ...(gh ? [{ n: "acme-web", sub: "GitHub · acme/web" }] : []),
        ...(gl ? [{ n: "acme-api", sub: "GitLab · acme/api" }] : []),
      ];
    return [];
  }, [tab, q, search, pin, gh, gl, role, whitelist, tenantView, wlItems]); // eslint-disable-line

  return {
    ...usePlacing,
    approveBtn,
    toggleWl,
    startDrag,
    items,
    tenantView,
    allow,
    wlItems,
  };
}
