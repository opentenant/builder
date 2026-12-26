import React from "react";
import {
  ClusterPicker,
  DnsPicker,
  HostPicker,
  HostSettings,
  LiveDnsTab,
} from "./dns";
import { useAppSelector, useAppDispatch } from "../store/hooks";
import { setPicker } from "../store/slices/ui";
import { useClusterControls } from "../hooks/useClusterControls";
import { Platform } from "../api/platform";
import { useFail } from "../hooks/useFail";
export function TopPicker({ API }: { API?: Platform["api"] | null }) {
  const picker = useAppSelector((state) => state.ui.picker);
  const w = useAppSelector((state) => state.ui.w);
  const warn = useAppSelector((state) => state.ui.warn);
  const role = useAppSelector((state) => state.ui.role);
  const clusterId = useAppSelector((state) => state.cluster.clusterId);
  const dispatch = useAppDispatch();
  const { connectDns, adoptCluster, connectHost } = useClusterControls();
  const { fail } = useFail();

  if (!picker) return;

  return (
    <div
      className="ot-picker"
      role="dialog"
      aria-modal="true"
      onClick={(e) => e.target === e.currentTarget && dispatch(setPicker(null))}
    >
      <div className="pk">
        {picker === "dns" ? (
          <DnsPicker
            cur={w.dns}
            done={(p, z) => {
              connectDns(p, z);
              setPicker(null);
            }}
            close={() => dispatch(setPicker(null))}
          />
        ) : API ? (
          <ClusterPicker
            API={API}
            role={role}
            used={clusterId}
            adopt={(c, n) => {
              adoptCluster(c, n);
              setPicker(null);
            }}
            fail={fail}
            close={() => dispatch(setPicker(null))}
          />
        ) : (
          <HostPicker
            provs={w.provs}
            rec={warn?.alt.h}
            done={(h) => {
              connectHost(h);
              dispatch(setPicker(null));
            }}
            close={() => dispatch(setPicker(null))}
          />
        )}
      </div>
    </div>
  );
}
