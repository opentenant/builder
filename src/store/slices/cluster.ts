import { createSlice } from "@reduxjs/toolkit";
import {
  DnsStatusDTO,
  IngressStatusDTO,
  TenantBindingDTO,
} from "opentenant-platform";

export interface ClusterState {
  clusterId?: string;
  clusterShared: "private" | "shared";
  dns?: DnsStatusDTO;
  ingress?: IngressStatusDTO;
  bindings?: TenantBindingDTO[];
  runId?: string;
}

const initialState: ClusterState = {
  clusterShared: "private",
};

const clusterSlice = createSlice({
  name: "cluster",
  initialState,
  reducers: {
    setClusterId(state, { payload }: { payload: string | undefined }) {
      if (state.clusterId !== payload) {
        state.ingress = undefined;
        state.dns = undefined;
        state.bindings = undefined;
        state.clusterShared = "private";
        state.runId = undefined;
      }
      state.clusterId = payload;
    },
    setClusterShared(state, { payload }: { payload: "private" | "shared" }) {
      state.clusterShared = payload;
    },
    setClusterDns(state, { payload }: { payload: { dns: DnsStatusDTO } }) {
      state.dns = payload.dns;
    },
    setRunId(state, { payload }: { payload: { runId: string | undefined } }) {
      state.runId = payload.runId;
    },
    setClusterIngress(
      state,
      { payload }: { payload: { ingress: IngressStatusDTO } },
    ) {
      state.ingress = payload.ingress;
    },
    setClusterBindings(
      state,
      { payload }: { payload: { bindings: TenantBindingDTO[] } },
    ) {
      state.bindings = payload.bindings;
    },
  },
});
export const {
  setClusterId,
  setClusterShared,
  setClusterBindings,
  setClusterDns,
  setClusterIngress,
  setRunId,
} = clusterSlice.actions;
export default clusterSlice.reducer;
