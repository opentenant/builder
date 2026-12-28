import React, { useEffect, useRef, useState } from "react";
import { Stage } from "../components/3d";
import { CSS } from "../components/css";
import { Elevation, Logo } from "../components/ui";
import { type Platform } from "../api/platform";
import { type PinChart } from "../shared";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { Log } from "../components/log";
import { BuilderAside } from "../components/aside";
import { setDrawer, setPicker, setTab, setZoom } from "../store/slices/ui";
import { useDeploy } from "../hooks/useDeploy";
import { useBuilder } from "../hooks/useBuilder";
import { TopPicker } from "../components/toppicker";
import { ToastUI } from "../components/toast";
import { RackInspector } from "../components/inspector";
/* ---------------- Builder ---------------- */
export default function OpenTenantBuilder({
  platform,
  pin,
  wheelNeedsCtrl = false,
}: {
  platform?: Platform;
  pin?: PinChart;
  wheelNeedsCtrl?: boolean;
}) {
  const API = platform?.api;
  const dispatch = useAppDispatch();
  const pickRef = useRef<(x: number, y: number) => number>(() => -1);
  const busy = useAppSelector((state) => state.ui.busy);
  const role = useAppSelector((state) => state.ui.role);
  const drag = useAppSelector((state) => state.ui.drag);
  const zoom = useAppSelector((state) => state.ui.zoom);
  const over = useAppSelector((state) => state.ui.over);
  const drawer = useAppSelector((state) => state.ui.drawer);
  /* ----- live deploy ----- */
  const deploy = useDeploy({ API });
  const { racks, tower, rays, ghostRef, racksRef, overName } = useBuilder({
    pin,
    API,
  });
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => setSelected(null), [zoom]);
  return (
    <div className={"ot" + (drawer ? " drawer" : "")}>
      <style>{CSS}</style>
      <Stage
        racks={racks}
        tower={tower}
        rays={rays}
        zoomRack={zoom}
        overRack={over}
        pickRef={pickRef}
        onRack={(i) => dispatch(setZoom(i))}
        wheelNeedsCtrl={wheelNeedsCtrl}
        selected={selected}
        onSelect={setSelected}
      >
        {zoom > -1 && racks[zoom] && (
          <RackInspector
            API={API}
            rack={racks[zoom]}
            selected={selected}
            onSelect={setSelected}
            onBack={() => dispatch(setZoom(-1))}
          />
        )}
      </Stage>

      <div className="ot-top">
        <div className="ot-bar">
          {racks.length > 0 && (
            <>
              <span className="ot-zl">
                {zoom > -1 ? "" : "Zoom into a rack (click, or scroll up)"}
              </span>
              {racks.map((rk, i) => (
                <button
                  type="button"
                  key={rk.h}
                  className={"ot-zb" + (zoom === i ? " on" : "")}
                  aria-label={"Zoom into the " + rk.h + " rack"}
                  onClick={() => dispatch(setZoom(i))}
                >
                  <Logo n={rk.h} size={16} />
                  {rk.h}
                </button>
              ))}
            </>
          )}
        </div>
        <div className="ot-bar">
          {API && (
            <span className="ot-zl">{role === "host" ? "Host" : "Tenant"}</span>
          )}
          <button
            type="button"
            className="ot-rp"
            onClick={() => dispatch(setPicker("host"))}
          >
            {API
              ? role === "host"
                ? "+ Cluster"
                : "Choose cluster"
              : "+ Server"}
          </button>
          <button
            type="button"
            className="ot-rp b"
            onClick={() =>
              API
                ? (dispatch(setTab("dns")), dispatch(setDrawer(true)))
                : dispatch(setPicker("dns"))
            }
          >
            {API ? "DNS" : "+ DNS"}
          </button>
          {API && role === "host" && (
            <button
              type="button"
              className="ot-rp"
              onClick={() => {
                dispatch(setTab("settings"));
                dispatch(setDrawer(true));
              }}
            >
              Settings
            </button>
          )}
          {API && (
            <button
              type="button"
              className="ot-rp c"
              disabled={busy}
              onClick={deploy}
            >
              {busy ? "Deploying…" : "Deploy"}
            </button>
          )}
        </div>
      </div>
      <Log API={API} />
      <ToastUI API={API} />
      <button
        type="button"
        className="ot-dtog"
        onClick={() => dispatch(setDrawer(!drawer))}
      >
        Marketplace
      </button>
      <BuilderAside
        ghostRef={ghostRef}
        platform={platform}
        pickRef={pickRef}
        racksRef={racksRef}
        pin={pin}
      />

      {drag && (
        <div className={"ot-ghost" + (overName ? " ok" : "")} ref={ghostRef}>
          <Logo n={drag.n} size={22} />{" "}
          {overName ? `Drop to deploy on ${overName}` : drag.n}
        </div>
      )}
      <TopPicker API={API} />
    </div>
  );
}
