import { useQuery } from "@tanstack/react-query";
import { useAppSelector, useAppDispatch } from "../store/hooks";
import type { Platform } from "../api/platform";
import {
  setClusterBindings,
  setClusterDns,
  setClusterIngress,
  setClusterShared,
} from "../store/slices/cluster";
import { ClusterDTO } from "opentenant-platform";
export function useClusterData({ API }: { API?: Platform["api"] | null }) {
  const clusterId = useAppSelector((state) => state.cluster.clusterId);
  const dispatch = useAppDispatch();
  const {
    isPending,
    error,
    data: clusterData,
  } = useQuery({
    queryKey: ["clusterData_" + clusterId],
    enabled: API !== undefined && clusterId !== undefined,
    queryFn: async () => {
      let data: ClusterDTO | undefined;
      try {
        data = await API?.getCluster(clusterId!);
      } catch {} // eslint-disable-line
      try {
        if (!data || !data.id) data = await API?.getSharedCluster(clusterId!);
      } catch {} // eslint-disable-line
      const shared = data?.shared ? "shared" : "private";
      dispatch(setClusterShared(shared));

      try {
        const [dns, ingress, bindings] = await Promise.all([
          API?.dnsStatus(clusterId!, shared),
          API?.ingressStatus(clusterId!, shared),
          API?.listBindings(clusterId!),
        ]);

        if (bindings) dispatch(setClusterBindings({ bindings }));
        if (dns) dispatch(setClusterDns({ dns }));
        if (ingress) dispatch(setClusterIngress({ ingress }));

        console.info({ dns, ingress, bindings });
      } catch (err) {
        console.error("cluster info error", err);
      }
      return data;
    },
  });
  const shared = clusterData?.shared ? "shared" : "private";
  return {
    clusterData,
    isPending,
    error,
    shared: shared as "private" | "shared",
  };
}
