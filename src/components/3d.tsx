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
  cost: number,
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
    g.fillStyle = "#fff";
    // g.fillText((high ? "! " : "") + fmt(cost) + "/mo", 20, 150);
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
interface Live {
  racks: Rack[];
  zoomRack: number;
  overRack: number;
  onRack: (i: number) => void;
  wheelNeedsCtrl: boolean;
}
interface Scene3D {
  anim: Anim;
  picks: THREE.Object3D[];
  dyn: THREE.Group;
}
export function Stage({
  racks,
  tower,
  rays,
  zoomRack,
  overRack,
  pickRef,
  onRack,
  wheelNeedsCtrl,
  children,
}: StageProps) {
  const wrap = useRef<HTMLDivElement>(null),
    mount = useRef<HTMLDivElement>(null);
  const R = useRef<Scene3D>({
    anim: { rays: [], leds: [], glass: [] },
    picks: [],
    dyn: new THREE.Group(),
  });
  const live = useRef<Live>({
    racks,
    zoomRack,
    overRack,
    onRack,
    wheelNeedsCtrl,
  });
  live.current = { racks, zoomRack, overRack, onRack, wheelNeedsCtrl };

  useEffect(() => {
    const el = mount.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    el.appendChild(renderer.domElement);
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
    plat.position.set(-3.8 + 6.2, -0.125, -1.2 + 2.8);
    scene.add(plat);
    const grid = new THREE.GridHelper(12.4, 12, 0x0b2fb8, 0x0b2fb8);
    grid.scale.z = 5.6 / 12.4;
    grid.material.opacity = 0.12;
    grid.material.transparent = true;
    grid.position.set(2.4, 0.002, 1.6);
    scene.add(grid);
    R.current.dyn = dyn;

    const ray = new THREE.Raycaster(),
      v = new THREE.Vector2();
    const pick = (cx: number, cy: number): number => {
      const r = renderer.domElement.getBoundingClientRect();
      v.set(
        ((cx - r.left) / r.width) * 2 - 1,
        -((cy - r.top) / r.height) * 2 + 1,
      );
      ray.setFromCamera(v, cam);
      const h = ray.intersectObjects(R.current.picks, false)[0];
      return h ? (h.object.userData.rack as number) : -1;
    };
    pickRef.current = pick;
    const nearest = (e: { clientX: number; clientY: number }): number => {
      const r = renderer.domElement.getBoundingClientRect();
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

    const base = new THREE.Vector3(2.4, 1.3, 1.5),
      tgt = new THREE.Vector3(),
      dir = new THREE.Vector3(1, 0.85, 1).normalize().multiplyScalar(40);
    let zt = 0,
      last = -1,
      raf = 0,
      t0 = performance.now(),
      clock = 0;
    const reduce = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min((now - t0) / 1000, 0.05);
      t0 = now;
      clock += reduce ? 0 : dt;
      const L = live.current;
      if (L.zoomRack > -1) last = L.zoomRack;
      const goal = L.zoomRack > -1 ? 1 : 0;
      zt += reduce
        ? goal - zt
        : Math.max(-3.2 * dt, Math.min(3.2 * dt, goal - zt));
      const e = zt * zt * (3 - 2 * zt),
        rk = L.racks[Math.max(0, last)];
      tgt.copy(base);
      if (rk) tgt.lerp(new THREE.Vector3(rk.px + 1.2, rk.top / 2, 1.2), e);
      cam.zoom = 1 + e * 1.5;
      cam.position.copy(tgt).add(dir);
      cam.lookAt(tgt);
      cam.updateProjectionMatrix();
      renderer.domElement.style.opacity = String(1 - e);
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

    const w = wrap.current!;
    const wheel = (e: WheelEvent) => {
      const L = live.current;
      if (!L.racks.length || (L.wheelNeedsCtrl && !(e.ctrlKey || e.metaKey)))
        return;
      if (L.zoomRack < 0 && e.deltaY < 0) {
        let i = pick(e.clientX, e.clientY);
        if (i < 0) i = nearest(e);
        if (i > -1) {
          e.preventDefault();
          L.onRack(i);
        }
      } else if (L.zoomRack > -1) {
        e.preventDefault();
        if (e.deltaY > 0) L.onRack(-1);
      }
    };
    w.addEventListener("wheel", wheel, { passive: false });
    const click = (e: MouseEvent) => {
      if (live.current.zoomRack < 0 && e.target === renderer.domElement) {
        const i = pick(e.clientX, e.clientY);
        if (i > -1) live.current.onRack(i);
      }
    };
    const move = (e: PointerEvent) => {
      if (live.current.zoomRack < 0 && e.target === renderer.domElement)
        renderer.domElement.style.cursor =
          pick(e.clientX, e.clientY) > -1 ? "zoom-in" : "";
    };
    w.addEventListener("click", click);
    w.addEventListener("pointermove", move);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      w.removeEventListener("wheel", wheel);
      w.removeEventListener("click", click);
      w.removeEventListener("pointermove", move);
      disposeGroup(dyn);
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [pickRef]);

  /* rebuild the dynamic part of the scene whenever the world changes */
  useEffect(() => {
    const { dyn } = R.current,
      A: Anim = { rays: [], leds: [], glass: [] },
      picks: THREE.Object3D[] = [];
    disposeGroup(dyn);
    const M = (c: string): THREE.MeshStandardMaterial =>
      new THREE.MeshStandardMaterial({ color: c, roughness: 0.55 });
    /* original coordinates (x, y, z) map to three.js (x, z, y); the camera looks from +x, +y, +z */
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
    box(-2.6, 1.2, 0, 1.2, 1.2, 2.6, M(tower.color));
    const tl = pillSprite(tower.label);
    tl.position.set(-2, 3.4, 1.8);
    dyn.add(tl);

    racks.forEach((rk, i) => {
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
          const g = box(
            x,
            0.75,
            z,
            0.9,
            0.9,
            0.8,
            new THREE.MeshBasicMaterial({ visible: false }),
          );
          edges(g, 0xffffff, i === overRack ? 0.9 : 0.5, true);
          continue;
        }
        const cube = box(x, 0.75, z, 0.9, 0.9, 0.8, M(it.color));
        const face = new THREE.Mesh(
          new THREE.PlaneGeometry(0.9, 0.8),
          new THREE.MeshBasicMaterial({
            map: faceTex(it.n, it.cost, it.color, it.high),
          }),
        );
        face.position.set(x + 0.45, z + 0.4, 1.652);
        dyn.add(face);
        if (it.high) edges(cube, 0xff5a50, 1);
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
      const p = pillSprite(
        rk.h, //+ " · " + rk.ip
      );
      p.position.set(rk.px + 1.2, 0.15, 3.1);
      dyn.add(p);
    });
    if (!racks.length) {
      const p = pillSprite(tower.empty, "rgba(11,47,184,.9)", "#fff");
      p.position.set(2.4, 0.3, 2.4);
      dyn.add(p);
    }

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
    R.current.anim = A;
    R.current.picks = picks;
  }, [racks, tower, rays, overRack]);

  return (
    <div className="ot-stage" ref={wrap}>
      <div className="ot-gl" ref={mount} />
      {children}
    </div>
  );
}
