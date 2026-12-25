import { createSlice } from "@reduxjs/toolkit";

//   const nextIp = useRef(40);
//   const pickRef = useRef<(x: number, y: number) => number>(() => -1);
//   const [w, setW] = useState<World>({
//     provs: [],
//     place: {},
//     order: [],
//     dns: null,
//     records: [],
//   });
//   const [zoom, setZoom] = useState(-1),
//     [over, setOver] = useState(-1),
//     [drag, setDrag] = useState<{ n: string } | null>(null);

import {
  type CardItem,
  type ChartMeta,
  type Infra,
  type World,
} from "../../shared";
import { Tab, Tip, Warn, WlInfo } from "../../components/types";
import { Role } from "../../api/platform";

export interface UiState {
  wlInfo: Record<string, WlInfo>;
  esoMsg: string;
  infra: Record<string, Infra>;
  whitelist?: string[] | null;
  role: Role;
  gl?: boolean;
  gh?: boolean;
  busy?: boolean;
  searchQuery: string;
  search: {
    busy: boolean;
    err: boolean;
    items: CardItem[];
  };
  tip?: Tip | null;
  choose?: string | null;
  roleReady?: boolean;
  meta: Record<string, ChartMeta>;
  err: string;
  warn?: Warn | null;
  picker: "host" | "dns" | null;
  w: World;
  zoom: number;
  over: number;
  drag?: { n: string } | null;
  tab: Tab;
  drawer?: boolean;
}

const initialState: UiState = {
  searchQuery: "bitnami",
  search: { busy: false, err: false, items: [] },
  drawer: false,
  drag: null,
  picker: null,
  zoom: -1,
  over: -1,
  wlInfo: {},
  esoMsg: "",
  infra: {},
  role: "tenant",
  gl: false,
  gh: false,
  busy: false,
  meta: {},
  err: "",
  w: {
    provs: [],
    place: {},
    order: [],
    dns: null,
    records: [],
  },
  tab: "apps",
};

const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    setEsoMsg(state, { payload }: { payload: string }) {
      state.esoMsg = payload;
    },
    setSearchQuery(state, { payload }: { payload: string }) {
      state.searchQuery = payload;
    },
    setErr(state, { payload }: { payload: string }) {
      state.err = payload;
    },
    setChoose(state, { payload }: { payload: string | null }) {
      state.choose = payload;
    },
    setTab(state, { payload }: { payload: Tab }) {
      state.tab = payload;
    },
    setWlInfo(state, { payload }: { payload: Record<string, WlInfo> }) {
      state.wlInfo = payload;
    },
    setWhitelist(state, { payload }: { payload: string[] | null }) {
      state.whitelist = payload;
    },
    setInfra(state, { payload }: { payload: Record<string, Infra> }) {
      state.infra = payload;
    },
    setRoleReady(state, { payload }: { payload: boolean }) {
      state.roleReady = payload;
    },
    setGh(state, { payload }: { payload: boolean }) {
      state.gh = payload;
    },
    setGl(state, { payload }: { payload: boolean }) {
      state.gl = payload;
    },
    setBusy(state, { payload }: { payload: boolean }) {
      state.busy = payload;
    },
    setDrawer(state, { payload }: { payload: boolean }) {
      state.drawer = payload;
    },
    setRole(state, { payload }: { payload: "host" | "tenant" }) {
      state.role = payload;
    },
    setChartMeta(state, { payload }: { payload: Record<string, ChartMeta> }) {
      state.meta = payload;
    },
    setSearch(
      state,
      {
        payload,
      }: {
        payload: {
          busy: boolean;
          err: boolean;
          items: CardItem[];
        };
      },
    ) {
      state.search = payload;
    },
    setTip(state, { payload }: { payload: Tip | null }) {
      state.tip = payload;
    },
    setWarn(state, { payload }: { payload: Warn | null }) {
      state.warn = payload;
    },
    setPicker(state, { payload }: { payload: "host" | "dns" | null }) {
      state.picker = payload;
    },
    setDrag(state, { payload }: { payload: { n: string } | null }) {
      state.drag = payload;
    },
    setZoom(state, { payload }: { payload: number }) {
      state.zoom = payload;
    },
    setOver(state, { payload }: { payload: number }) {
      state.over = payload;
    },
    setW(state, { payload }: { payload: World }) {
      state.w = payload;
    },
  },
});
export const {
  setEsoMsg,
  setInfra,
  setRoleReady,
  setChoose,
  setErr,
  setW,
  setOver,
  setDrag,
  setZoom,
  setPicker,
  setWarn,
  setTip,
  setSearch,
  setSearchQuery,
  setChartMeta,
  setRole,
  setDrawer,
  setBusy,
  setGl,
  setGh,
  setTab,
  setWlInfo,
  setWhitelist,
} = uiSlice.actions;
export default uiSlice.reducer;
