import { Platform } from "../api/platform";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { setRunId } from "../store/slices/cluster";
import { setBusy, setEsoMsg, setTip } from "../store/slices/ui";
import { useClusterData } from "./useClusterData";
import { useFail } from "./useFail";
export function useDeploy({ API }: { API?: Platform["api"] | null }) {
  const dispatch = useAppDispatch();
  const cid = useAppSelector((state) => state.cluster.clusterId);
  const clusterShared = useAppSelector((state) => state.cluster.clusterShared);
  const { fail } = useFail();
  const { isPending, clusterData } = useClusterData({ API });
  const busy = useAppSelector((state) => state.ui.busy);
  const deploy = async () => {
    if (!API || busy || isPending) return;
    if (!cid) return;
    dispatch(setBusy(true));
    try {
      const e = await API.esoStatus(
        cid,
        clusterData?.shared ? "shared" : "private",
      );
      if (!(e.installed && e.ready && e.storeReady !== false)) {
        dispatch(setEsoMsg(e.message || e.storeMessage || ""));
        dispatch(setTip("eso"));
        dispatch(setBusy(false));
        return;
      }
    } catch (x) {
      dispatch(setBusy(false));
      return fail("eso status error:" + JSON.stringify(x), cid, clusterShared);
    }
    try {
      const sh = clusterShared === "shared" ? true : false;
      console.info({ shared: sh });
      const run = await API.createRun(cid, "deploy from builder", sh);
      await API.startRun(run.id);
      dispatch(setRunId({ runId: run.id }));
    } catch (e) {
      void fail(e, cid, clusterShared);
    }
    dispatch(setBusy(false));
  };
  return deploy;
}
