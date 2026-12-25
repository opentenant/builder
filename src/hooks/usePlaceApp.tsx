import { Platform } from "../api/platform";
import { slug, syncRec } from "../shared";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import {
  setChoose,
  setEsoMsg,
  setPicker,
  setTip,
  setW,
  setWarn,
} from "../store/slices/ui";
import { useFail } from "./useFail";

export function usePlaceApp({ API }: { API?: Platform["api"] | null }) {
  const dispatch = useAppDispatch();
  const whitelist = useAppSelector((state) => state.ui.whitelist);
  const s = useAppSelector((state) => state.ui.w);
  const w = s;
  const meta = useAppSelector((state) => state.ui.meta);
  const clusterId = useAppSelector((state) => state.cluster.clusterId);
  const clusterShared = useAppSelector((state) => state.cluster.clusterShared);
  const warn = useAppSelector((state) => state.ui.warn);
  const { fail } = useFail();
  // const setPicker = useAppSelector()
  const unplaceLocal = (n: string) => {
    const place = { ...s.place };
    delete place[n];
    dispatch(
      setW({
        ...s,
        place,
        order: s.order.filter((x) => x !== n),
        records: s.records.filter((r) => r.svc !== n),
      }),
    );
  };

  const unplace = (n: string) => {
    const h = w.place[n];
    unplaceLocal(n);
    if (warn?.n === n) dispatch(setWarn(null));
    if (API && h && clusterId)
      API.toggle(clusterId, slug(n), "off").catch(
        (e: unknown) => void fail(e),
      ); /* 'off' uninstalls on the next run */
  };
  const quickPlace = (n: string) => {
    // console.info(n, whitelist)
    if (!w.provs.length) return dispatch(setPicker("host"));
    if (w.provs.length === 1) return placeApp(n, w.provs[0]);
    setChoose(n);
  };
  const placeApp = async (n: string, h: string) => {
    dispatch(
      setW({
        ...s,
        place: { ...s.place, [n]: h },
        order: s.order.includes(n) ? s.order : [...s.order, n],
        records: syncRec(s.records, s.dns, n, h),
      }),
    );
    dispatch(setTip(null));
    dispatch(setChoose(null));
    if (API && clusterId) {
      const mt = meta[n] || {};
      const oci = whitelist?.find((i) => i.search(n) > -1);
      // console.info({ mt, oci, n });
      API.connect(clusterId, slug(n), {
        chartSource: oci!,
        chartVersion: mt.ver || undefined,
        defaultValues: {},
        env: mt.repoUrl ? { chartRepository: mt.repoUrl } : {},
      }).catch((e) => {
        unplaceLocal(n);
        fail(e);
      });
    }
  };

  const installEso = async () => {
    const cid = clusterId;
    if (!API || !cid) return;
    dispatch(setTip("esoinst"));
    try {
      const r = await API.installEso(cid, {}, clusterShared);
      dispatch(setEsoMsg("clusterId: " + cid + " - " + (r.message || "")));
      dispatch(setTip(r.installed && r.ready ? "esook" : "eso"));
    } catch (e) {
      void fail("install eso error" + JSON.stringify(e), cid, clusterShared);
    }
  };
  return { placeApp, unplace, quickPlace, unplaceLocal, installEso };
}
