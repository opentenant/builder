import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { UH, lum } from "../shared";
import type { Rack, Ray, Tower } from "../shared";

/* ---------------- three.js helpers ---------------- */
function canvasTex(
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D) => void,
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function pillSprite(
  text: string,
  bg = "rgba(255,255,255,.96)",
  fg = "#0a1f7a",
): THREE.Sprite {
  const s = 2,
    fs = 15 * s,
    font = `800 ${fs}px "Bricolage Grotesque",system-ui,sans-serif`;
  const m = document.createElement("canvas").getContext("2d")!;
  m.font = font;
  const w = Math.ceil(m.measureText(text).width + 28 * s),
    h = fs + 18 * s;
  const tex = canvasTex(w, h, (g) => {
    g.fillStyle = bg;
    g.beginPath();
    g.roundRect(0, 0, w, h, h / 2);
    g.fill();
    g.font = font;
    g.fillStyle = fg;
    g.textBaseline = "middle";
    g.textAlign = "center";
    g.fillText(text, w / 2, h / 2 + 1);
  });
  const sp = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }),
  );
  sp.scale.set(w / 150, h / 150, 1);
  sp.renderOrder = 10;
  return sp;
}

function faceTex(
  name: string,
  color: string,
  high: boolean,
): THREE.CanvasTexture {
  const dk = lum(color) > 0.5;
  return canvasTex(256, 228, (g) => {
    g.fillStyle = color;
    g.fillRect(0, 0, 256, 228);
    g.textBaseline = "top";
    g.font = "700 28px ui-monospace,Menlo,monospace";
    g.fillStyle = dk ? "rgba(10,31,122,.7)" : "rgba(255,255,255,.7)";
    g.fillText("id:", 20, 22);
    g.fillStyle = dk ? "#0a1f7a" : "#fff";
    g.fillText(
      name.length > 9
        ? name.slice(0, 8).toLowerCase() + "…"
        : name.toLowerCase(),
      20,
      66,
    );
    g.fillStyle = high ? "rgba(200,30,30,.95)" : "rgba(0,0,0,.4)";
    g.fillRect(12, 140, 232, 52);
  });
}

function disposeGroup(g: THREE.Object3D): void {
  g.traverse((o) => {
    const mesh = o as THREE.Mesh;
    mesh.geometry?.dispose();
    const ms = mesh.material
      ? Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material]
      : [];
    ms.forEach((m) => {
      (m as THREE.MeshBasicMaterial).map?.dispose();
      m.dispose();
    });
  });
  g.clear();
}

/* ---------------- Stage: the 3D rack scene ---------------- */
interface StageProps {
  racks: Rack[];
  tower: Tower;
  rays: Ray[];
  zoomRack: number;
  overRack: number;
  pickRef: React.MutableRefObject<(x: number, y: number) => number>;
  onRack: (i: number) => void;
  wheelNeedsCtrl: boolean;
  selected: string | null;
  onSelect: (n: string | null) => void;
  children?: React.ReactNode;
}
interface Anim {
  rays: {
    curve: THREE.QuadraticBezierCurve3;
    dots: THREE.Mesh[];
    ph: number;
  }[];
  leds: {
    mat: THREE.MeshBasicMaterial;
    on: string;
    off: string;
    f: number;
    p: number;
  }[];
  glass: THREE.MeshPhysicalMaterial[];
}
type Live = Pick<
  StageProps,
  | "racks"
  | "zoomRack"
  | "overRack"
  | "onRack"
  | "wheelNeedsCtrl"
  | "selected"
  | "onSelect"
>;
interface Scene3D {
  anim: Anim;
  picks: THREE.Object3D[];
  items: THREE.Group[];
  dyn: THREE.Group;
}

const HOME_YAW = Math.PI / 4;
const HOME_PITCH = 0.54;
/* zoomed view: lower and more front-on than isometric, in radians */
const ZOOM_YAW = 0.42;
const ZOOM_PITCH = 0.3;

export function Stage({
  racks,
  tower,
  rays,
  zoomRack,
  overRack,
  pickRef,
  onRack,
  wheelNeedsCtrl,
  selected,
  onSelect,
  children,
}: StageProps) {
  const wrap = useRef<HTMLDivElement>(null),
    mount = useRef<HTMLDivElement>(null);
  const R = useRef<Scene3D>({
    anim: { rays: [], leds: [], glass: [] },
    picks: [],
    items: [],
    dyn: new THREE.Group(),
  });
  const props: Live = {
    racks,
    zoomRack,
    overRack,
    onRack,
    wheelNeedsCtrl,
    selected,
    onSelect,
  };
  const live = useRef<Live>(props);
  live.current = props;

  useEffect(() => {
    const el = mount.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    el.appendChild(renderer.domElement);
    const canvas = renderer.domElement;
    canvas.style.touchAction = "none";

    const scene = new THREE.Scene(),
      cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x5a6fb0, 1.25));
    const sun = new THREE.DirectionalLight(0xffffff, 1.3);
    sun.position.set(6, 12, 9);
    scene.add(sun);
    const dyn = new THREE.Group();
    scene.add(dyn);
    const plat = new THREE.Mesh(
      new THREE.BoxGeometry(12.4, 0.25, 5.6),
      new THREE.MeshStandardMaterial({ color: "#dfe7f5", roughness: 0.8 }),
    );
    plat.position.set(2.4, -0.125, 1.6);
    scene.add(plat);
    const grid = new THREE.GridHelper(12.4, 12, 0x0b2fb8, 0x0b2fb8);
    grid.scale.z = 5.6 / 12.4;
    grid.material.opacity = 0.12;
    grid.material.transparent = true;
    grid.position.set(2.4, 0.002, 1.6);
    scene.add(grid);
    R.current.dyn = dyn;

    /* ----- picking ----- */
    const ray = new THREE.Raycaster(),
      v = new THREE.Vector2();
    const pick = (cx: number, cy: number): number => {
      const r = canvas.getBoundingClientRect();
      v.set(
        ((cx - r.left) / r.width) * 2 - 1,
        -((cy - r.top) / r.height) * 2 + 1,
      );
      ray.setFromCamera(v, cam);
      const z = live.current.zoomRack;
      const targets = R.current.picks.filter(
        (o) => z < 0 || o.userData.rack === z,
      );
      const h = ray.intersectObjects(targets, false)[0];
      return h ? (h.object.userData.rack as number) : -1;
    };
    pickRef.current = pick;

    const pickTenant = (e: MouseEvent): string | null => {
      pick(e.clientX, e.clientY); // aims the raycaster
      const mine = R.current.items.filter(
        (g) => g.userData.owner === live.current.zoomRack,
      );
      const hit = ray.intersectObjects(mine, true)[0];
      return hit ? (hit.object.parent!.userData.tenant as string) : null;
    };

    const nearest = (e: { clientX: number; clientY: number }): number => {
      const r = canvas.getBoundingClientRect();
      let best = -1,
        bd = 1e9;
      live.current.racks.forEach((k, i) => {
        const p = new THREE.Vector3(k.px + 1.2, k.top / 2, 1.2).project(cam);
        const d = Math.hypot(
          (p.x * 0.5 + 0.5) * r.width + r.left - e.clientX,
          (-p.y * 0.5 + 0.5) * r.height + r.top - e.clientY,
        );
        if (d < bd) {
          bd = d;
          best = i;
        }
      });
      return best;
    };

    const resize = () => {
      const w = el.clientWidth || 1,
        h = el.clientHeight || 1,
        a = w / h,
        hh = Math.max(6.2, 8.4 / a);
      renderer.setSize(w, h);
      cam.left = -hh * a;
      cam.right = hh * a;
      cam.top = hh;
      cam.bottom = -hh;
      cam.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    /* ----- camera and animation ----- */
    const base = new THREE.Vector3(2.4, 1.3, 1.5),
      tgt = new THREE.Vector3();
    let yaw = ZOOM_YAW,
      pitch = ZOOM_PITCH,
      sYaw = ZOOM_YAW,
      sPitch = ZOOM_PITCH,
      user = 1,
      zt = 0,
      last = -1,
      raf = 0,
      t0 = performance.now(),
      clock = 0,
      sx = 0,
      sy = 0,
      travel = 0,
      down = false;
    const reduce = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min((now - t0) / 1000, 0.05);
      t0 = now;
      clock += reduce ? 0 : dt;
      const L = live.current;
      const zoomed = L.zoomRack > -1;
      if (zoomed) last = L.zoomRack;
      else {
        /* return the short way round, however far the person rotated */
        const off = yaw - HOME_YAW;
        const shift = Math.atan2(Math.sin(off), Math.cos(off)) - off;
        yaw += shift;
        sYaw += shift;
        if (zt === 0) {
          yaw = sYaw = ZOOM_YAW;
          pitch = sPitch = ZOOM_PITCH;
          user = 1;
        }
      }
      const goal = zoomed ? 1 : 0;
      zt += reduce
        ? goal - zt
        : Math.max(-2.2 * dt, Math.min(2.2 * dt, goal - zt));
      const e = zt * zt * (3 - 2 * zt),
        rk = L.racks[Math.max(0, last)];
      tgt.copy(base);
      let fit = 1;
      if (rk) {
        /* orbit the rack itself, wide enough to keep the DNS tower in view */
        const height = Math.max(rk.top, 3.6);
        tgt.lerp(new THREE.Vector3(rk.px + 1.2, height / 2, 1.2), e);
        fit = Math.min(cam.top / (height * 0.85), cam.right / (rk.px + 4.2));
      }
      cam.zoom = 1 + e * (fit * user - 1);
      const ease = reduce ? 1 : 1 - Math.exp(-12 * dt);
      sYaw += (yaw - sYaw) * ease;
      sPitch += (pitch - sPitch) * ease;
      /* blend from the isometric overview into the zoomed angle */
      const ay = HOME_YAW + (sYaw - HOME_YAW) * e,
        ap = HOME_PITCH + (sPitch - HOME_PITCH) * e;
      cam.position
        .set(
          Math.cos(ap) * Math.sin(ay),
          Math.sin(ap),
          Math.cos(ap) * Math.cos(ay),
        )
        .multiplyScalar(40)
        .add(tgt);
      cam.lookAt(tgt);
      cam.updateProjectionMatrix();

      /* only the zoomed rack stays visible; the selected tenant slides out */
      R.current.dyn.children.forEach((o) => {
        o.visible =
          !zoomed || o.userData.keep || o.userData.owner === L.zoomRack;
        /* see through the tower when it swings in front of the rack */
        if (o.userData.tower)
          ((o as THREE.Mesh).material as THREE.Material).opacity =
            zoomed && Math.sin(ay) < -0.5 ? 0.2 : 1;
      });
      R.current.items.forEach((g) => {
        const on = zoomed && g.userData.tenant === L.selected;
        g.position.z += ((on ? 1.1 : 0) - g.position.z) * (reduce ? 1 : 0.15);
        g.userData.outline.visible = on;
      });

      const A = R.current.anim;
      A.rays.forEach((r) =>
        r.dots.forEach((d, k) =>
          d.position.copy(r.curve.getPoint((clock * 0.28 + r.ph + k / 3) % 1)),
        ),
      );
      A.leds.forEach((l) =>
        l.mat.color.set(Math.sin(clock * l.f + l.p) > -0.3 ? l.on : l.off),
      );
      A.glass.forEach((m, i) =>
        m.emissive.set(L.overRack === i ? 0x2386ff : 0x000000),
      );
      renderer.render(scene, cam);
    };
    raf = requestAnimationFrame(loop);

    /* ----- input ----- */
    const w = wrap.current!;
    const wheel = (e: WheelEvent) => {
      const L = live.current;
      if (e.target !== canvas || !L.racks.length) return;
      if (L.wheelNeedsCtrl && !(e.ctrlKey || e.metaKey)) return;
      if (L.zoomRack < 0) {
        if (e.deltaY >= 0) return;
        const i = pick(e.clientX, e.clientY);
        e.preventDefault();
        L.onRack(i > -1 ? i : nearest(e));
      } else {
        e.preventDefault();
        user = Math.min(2, user * Math.exp(-e.deltaY * 0.001));
        if (user < 0.6) L.onRack(-1);
      }
    };
    const press = (e: PointerEvent) => {
      if (e.target !== canvas) return;
      down = true;
      travel = 0;
      sx = e.clientX;
      sy = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    };
    const release = () => {
      down = false;
    };
    const move = (e: PointerEvent) => {
      if (e.target !== canvas) return;
      const zoomed = live.current.zoomRack > -1;
      if (zoomed && down) {
        const dx = e.clientX - sx,
          dy = e.clientY - sy;
        travel += Math.abs(dx) + Math.abs(dy);
        yaw -= dx * 0.008;
        pitch = Math.max(0.08, Math.min(0.9, pitch + dy * 0.006));
        sx = e.clientX;
        sy = e.clientY;
        canvas.style.cursor = "grabbing";
      } else if (zoomed) {
        canvas.style.cursor = pickTenant(e) ? "pointer" : "grab";
      } else {
        canvas.style.cursor =
          pick(e.clientX, e.clientY) > -1 ? "zoom-in" : "";
      }
    };
    const click = (e: MouseEvent) => {
      if (e.target !== canvas || travel > 6) return; // a drag is not a click
      const L = live.current;
      if (L.zoomRack > -1) {
        L.onSelect(pickTenant(e));
        return;
      }
      const i = pick(e.clientX, e.clientY);
      if (i > -1) L.onRack(i);
    };
    const key = (e: KeyboardEvent) => {
      if (
        live.current.zoomRack < 0 ||
        (e.target as HTMLElement).closest("input,textarea,select")
      )
        return;
      if (e.key === "ArrowLeft") yaw -= 0.25;
      if (e.key === "ArrowRight") yaw += 0.25;
    };
    w.addEventListener("wheel", wheel, { passive: false });
    w.addEventListener("pointerdown", press);
    w.addEventListener("pointermove", move);
    w.addEventListener("pointerup", release);
    w.addEventListener("pointercancel", release);
    w.addEventListener("click", click);
    window.addEventListener("keydown", key);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      w.removeEventListener("wheel", wheel);
      w.removeEventListener("pointerdown", press);
      w.removeEventListener("pointermove", move);
      w.removeEventListener("pointerup", release);
      w.removeEventListener("pointercancel", release);
      w.removeEventListener("click", click);
      window.removeEventListener("keydown", key);
      disposeGroup(dyn);
      renderer.dispose();
      canvas.remove();
    };
  }, [pickRef]);

  /* rebuild the dynamic part of the scene whenever the world changes */
  useEffect(() => {
    const { dyn } = R.current,
      A: Anim = { rays: [], leds: [], glass: [] },
      picks: THREE.Object3D[] = [],
      items: THREE.Group[] = [];
    disposeGroup(dyn);
    const M = (c: string): THREE.MeshStandardMaterial =>
      new THREE.MeshStandardMaterial({ color: c, roughness: 0.55 });
    /* original coordinates (x, y, z) map to three.js (x, z, y) */
    const box = (
      x: number,
      y: number,
      z: number,
      w: number,
      d: number,
      h: number,
      mat: THREE.Material,
    ): THREE.Mesh => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x + w / 2, z + h / 2, y + d / 2);
      dyn.add(m);
      return m;
    };
    const edges = (
      m: THREE.Mesh,
      col: number,
      op: number,
      dashed?: boolean,
    ): THREE.LineSegments => {
      const l = new THREE.LineSegments(
        new THREE.EdgesGeometry(m.geometry),
        dashed
          ? new THREE.LineDashedMaterial({
              color: col,
              dashSize: 0.12,
              gapSize: 0.08,
              transparent: true,
              opacity: op,
            })
          : new THREE.LineBasicMaterial({
              color: col,
              transparent: true,
              opacity: op,
            }),
      );
      if (dashed) l.computeLineDistances();
      l.position.copy(m.position);
      dyn.add(l);
      return l;
    };
    const dnsTower = box(-2.6, 1.2, 0, 1.2, 1.2, 2.6, M(tower.color));
    const tl = pillSprite(tower.label);
    tl.position.set(-2, 3.4, 1.8);
    dyn.add(tl);
    dnsTower.userData.keep = tl.userData.keep = true;
    dnsTower.userData.tower = true;
    (dnsTower.material as THREE.Material).transparent = true;

    racks.forEach((rk, i) => {
      const start = dyn.children.length;
      const glass = new THREE.MeshPhysicalMaterial({
        color: rk.color,
        transparent: true,
        opacity: 0.38,
        roughness: 0.15,
        depthWrite: false,
      });
      A.glass.push(glass);
      for (let u = 0; u < rk.units; u++) {
        const m = box(rk.px, 0, u * UH, 2.4, 2.4, UH - 0.04, glass);
        m.renderOrder = 2;
        edges(m, 0xffffff, 0.6);
        (
          [
            [0.22, "#4ade80", "#14532d", 3],
            [0.42, "#fbbf24", "#78350f", 5],
          ] as [number, string, string, number][]
        ).forEach(([dx, on, off, f], q) => {
          const mat = new THREE.MeshBasicMaterial({ color: on }),
            s = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), mat);
          s.position.set(rk.px + dx, u * UH + (UH - 0.04) / 2, 2.41);
          dyn.add(s);
          A.leds.push({ mat, on, off, f, p: u * 3 + q * 7 + i });
        });
      }
      for (let s = 0; s < rk.units * 2; s++) {
        const u = s >> 1,
          j = s & 1,
          x = rk.px + [0.2, 1.3][j],
          z = u * UH + 0.12,
          it = rk.items[s];
        if (!it) {
          const slot = box(
            x,
            0.75,
            z,
            0.9,
            0.9,
            0.8,
            new THREE.MeshBasicMaterial({ visible: false }),
          );
          edges(slot, 0xffffff, i === overRack ? 0.9 : 0.5, true);
          continue;
        }
        const cube = box(x, 0.75, z, 0.9, 0.9, 0.8, M(it.color));
        const map = faceTex(it.n, it.color, it.high);
        const faces = [1.652, 0.748].map((fz, side) => {
          const f = new THREE.Mesh(
            new THREE.PlaneGeometry(0.9, 0.8),
            new THREE.MeshBasicMaterial({ map }),
          );
          f.position.set(x + 0.45, z + 0.4, fz);
          f.rotation.y = side * Math.PI; // readable from the back too
          return f;
        });
        const g = new THREE.Group();
        g.add(cube, ...faces);
        if (it.high) {
          const warn = edges(cube, 0xff5a50, 1);
          warn.raycast = () => {};
          g.add(warn);
        }
        const outline = edges(cube, 0xffe08a, 1);
        outline.scale.setScalar(1.08);
        outline.raycast = () => {}; // lines have a wide hit area
        g.add(outline);
        g.userData = { tenant: it.n, outline };
        dyn.add(g);
        items.push(g);
      }
      const pb = box(
        rk.px,
        0,
        0,
        2.4,
        2.4,
        rk.top,
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      pb.userData.rack = i;
      picks.push(pb);
      const p = pillSprite(rk.h);
      p.position.set(rk.px + 1.2, 0.15, 3.1);
      dyn.add(p);
      /* tag everything added for this rack, so the others can be hidden */
      dyn.children.slice(start).forEach((o) => (o.userData.owner = i));
    });
    if (!racks.length) {
      const p = pillSprite(tower.empty, "rgba(11,47,184,.9)", "#fff");
      p.position.set(2.4, 0.3, 2.4);
      dyn.add(p);
    }

    const rayStart = dyn.children.length;
    const from = new THREE.Vector3(-2, 2.6, 1.8);
    rays.forEach((r, i) => {
      const to = new THREE.Vector3(r.to[0], r.to[2], r.to[1]),
        mid = from.clone().lerp(to, 0.5);
      mid.y += from.distanceTo(to) * 0.3;
      const curve = new THREE.QuadraticBezierCurve3(from, mid, to);
      dyn.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(curve.getPoints(40)),
          new THREE.LineBasicMaterial({
            color: 0xffe28c,
            transparent: true,
            opacity: 0.4,
          }),
        ),
      );
      const dots = [0, 1, 2].map((): THREE.Mesh => {
        const d = new THREE.Mesh(
          new THREE.SphereGeometry(0.07, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xfff2c2 }),
        );
        dyn.add(d);
        return d;
      });
      A.rays.push({ curve, dots, ph: i * 0.137 });
    });
    dyn.children.slice(rayStart).forEach((o) => (o.userData.keep = true));
    R.current.anim = A;
    R.current.picks = picks;
    R.current.items = items;
  }, [racks, tower, rays, overRack]);

  return (
    <div className="ot-stage" ref={wrap}>
      <div className="ot-gl" ref={mount} />
      {children}
    </div>
  );
}