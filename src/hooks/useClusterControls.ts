import { ClusterDTO } from "opentenant-platform";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { setDrawer, setPicker, setTab, setTip, setW } from "../store/slices/ui";
import { setClusterId } from "../store/slices/cluster";
import { DnsRecord, syncRec } from "../shared";

export function useClusterControls() {
  const dispatch = useAppDispatch();
  const clusterId = useAppSelector((state) => state.cluster.clusterId);
  const w = useAppSelector((state) => state.ui.w);
  const connectHost = (h: string) => {
    const nw = w.provs.includes(h) ? w : { ...w, provs: [...w.provs, h] };
    dispatch(setW(nw));
    // if (!w.provs.length) {
    dispatch(setDrawer(true));
    dispatch(setTip("conn1"));
    // }
  };
  const adoptCluster = (c: ClusterDTO, given?: string) => {
    const name = given || c.name || c.id;
    if (clusterId) return;
    dispatch(setClusterId(c.id));
    // HOSTR[name] = HOSTR.Hetzner;
    // PCOL[name] = "#326ce5";
    // RIP[name] = "198.51.100." + ++nextIp.current;
    connectHost(name);
    dispatch(setPicker(null));
    // setTip("eso");
  };
  const connectDns = (prov: string, zone: string) => {
    let recs: DnsRecord[] = [];
    w.order.forEach(
      (n) => (recs = syncRec(recs, { prov, zone }, n, w.place[n])),
    );
    dispatch(setW({ ...w, dns: { prov, zone }, records: recs }));
    dispatch(setTab("dns"));
    dispatch(setTip("dns1"));
    dispatch(setDrawer(true));
  };
  return {
    adoptCluster,
    connectDns,
    connectHost,
  };
}
