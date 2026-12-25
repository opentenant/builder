import { useEffect } from "react";
import { Platform } from "../api/platform";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { CardItem, HUB, HubPkg, parseChart, safeUrl } from "../shared";
import { setChartMeta, setSearch, setWlInfo } from "../store/slices/ui";

export function useSearchHub({ API }: { API?: Platform["api"] | null }) {
  const whitelist = useAppSelector((state) => state.ui.whitelist);
  const role = useAppSelector((state) => state.ui.role);
  const meta = useAppSelector((state) => state.ui.meta);
  const dispatch = useAppDispatch();
  const wlInfo = useAppSelector((state) => state.ui.wlInfo);
  const q = useAppSelector((state) => state.ui.searchQuery);
  useEffect(() => {
    if (!API || role === "host" || !whitelist) return;
    const ac = new AbortController(),
      get = (u: string): Promise<unknown> =>
        fetch(u, {
          headers: { Accept: "application/json" },
          signal: ac.signal,
        }).then((r) => (r.ok ? r.json() : null));
    whitelist.map(parseChart).forEach(async (c) => {
      const nmeta = JSON.parse(JSON.stringify(meta));
      nmeta[c.n] = {
        repo: c.repo,
        repoUrl: "",
        ver: "",
        source: c.source,
      };
      dispatch(setChartMeta(nmeta));
      if (c.oci) return;
      try {
        const p = (
          c.repo
            ? await get(
                `${HUB}helm/${encodeURIComponent(c.repo)}/${encodeURIComponent(c.n)}`,
              )
            : (
                (
                  (await get(
                    `${HUB}search?ts_query_web=${encodeURIComponent(c.n)}&kind=0&limit=10`,
                  )) as { packages?: HubPkg[] } | null
                )?.packages || []
              ).find((x) => x.name === c.n)
        ) as HubPkg | null | undefined;
        if (!p?.name) return;
        const r = p.repository || {};
        const nmeta = JSON.parse(JSON.stringify(meta));
        nmeta[c.n] = {
          repo: r.name || c.repo,
          repoUrl: safeUrl(r.url || r.name),
          ver: p.version || "",
          source: c.source,
        };
        dispatch(setChartMeta(nmeta));
        dispatch(
          setWlInfo({
            ...wlInfo,
            [c.key]: {
              d: p.description || "",
              ver: p.version || "",
              pub: r.organization_display_name || r.user_alias || r.name || "",
            },
          }),
        );
      } catch {
        /* offline or aborted: the card keeps its basic line */
      }
    });
    return () => ac.abort();
  }, [API, role, whitelist]);

  /* ----- Artifact Hub search ----- */
  useEffect(() => {
    const t = q.trim();
    if (!t) {
      dispatch(setSearch({ busy: false, err: false, items: [] }));
      return;
    }
    const ac = new AbortController();
    const id = setTimeout(() => {
      setSearch({ busy: true, err: false, items: [] });
      fetch(
        `${HUB}search?ts_query_web=${encodeURIComponent(t)}&kind=0&limit=24`,
        { headers: { Accept: "application/json" }, signal: ac.signal },
      )
        .then((r) => {
          if (!r.ok) throw new Error(String(r.status));
          return r.json() as Promise<{ packages?: HubPkg[] }>;
        })
        .then((d) => {
          const items: CardItem[] = (d.packages || []).flatMap((p) => {
            if (!p.name) return [];
            const r = p.repository || {},
              repo = r.name || "";
            if (!meta[p.name] || meta[p.name].repo === repo) {
              const nmeta = JSON.parse(JSON.stringify(meta));
              nmeta[p.name] = {
                repo,
                repoUrl: safeUrl(r.url),
                ver: p.version || "",
              };
              dispatch(setChartMeta(nmeta));
            }
            return [
              {
                n: p.name,
                repo,
                sub: [
                  repo,
                  p.stars ? "★ " + p.stars : "",
                  p.version ? "v" + p.version : "",
                ]
                  .filter(Boolean)
                  .join(" · "),
              },
            ];
          });
          dispatch(setSearch({ busy: false, err: false, items }));
        })
        .catch((e: Error) => {
          console.error("search error", e);
          if (e.name !== "AbortError")
            dispatch(setSearch({ busy: false, err: true, items: [] }));
        });
    }, 320);
    return () => {
      clearTimeout(id);
      ac.abort();
    };
  }, [q]);
}
