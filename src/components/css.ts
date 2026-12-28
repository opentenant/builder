export const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;800&display=swap');
.ot{position:relative;width:100%;height:100%;min-height:640px;overflow:hidden;color:#fff;font:14px system-ui,sans-serif;background:radial-gradient(120% 90% at 30% 10%,#1a46e0,#0b2fb8 55%,#071a6b)}
.ot *{box-sizing:border-box}.ot button{font:inherit;cursor:pointer}
.ot-stage,.ot-gl{position:absolute;inset:0}.ot-gl canvas{display:block;width:100%;height:100%}
.ot-top{position:absolute;inset:12px 12px auto 12px;display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;pointer-events:none;transition:right .25s}
.ot.drawer .ot-top{right:372px}.ot-top>*{pointer-events:auto}
.ot-bar{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.ot-zl{font-size:12px;opacity:.8}
.ot-zb{display:inline-flex;gap:6px;align-items:center;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.3);color:#fff;border-radius:99px;padding:5px 11px}
.ot-zb.on{background:#fff;color:#0a1f7a}.ot-tot{font:800 15px "Bricolage Grotesque",system-ui,sans-serif}
.ot-rp{background:#fff;color:#0a1f7a;border:0;border-radius:99px;padding:7px 14px;font-weight:700}.ot-rp.b{background:#ffe08a}.ot-rp.c{background:#4ade80}.ot-rp:disabled{opacity:.6}
.ot-lg{display:inline-grid;place-items:center;flex:none;width:var(--s);height:var(--s);border-radius:calc(var(--s)*.24);color:#fff;font:800 calc(var(--s)*.4) system-ui,sans-serif}
.ot-elev{position:absolute;inset:60px 0 0;display:flex;flex-direction:column;align-items:center;padding:0 16px 16px;animation:otin .3s both}
@keyframes otin{from{opacity:0;transform:translateY(10px)}}@media(prefers-reduced-motion:reduce){.ot-elev{animation:none}}
.ot-eh{width:min(680px,100%);display:flex;gap:10px;align-items:center;margin-bottom:12px}.ot-eh div{flex:1;display:flex;flex-direction:column}
.ot-eh b{font:800 21px "Bricolage Grotesque",system-ui,sans-serif}.ot-eh code{color:#ffe08a}
.ot-frame{width:min(680px,100%);flex:1;overflow:auto;background:#0d1117;border:2px solid rgba(255,255,255,.28);border-radius:12px;padding:8px 30px;display:flex;flex-direction:column;gap:4px}
.ot-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap;min-height:44px;padding:6px 12px;border-radius:8px;border:1.5px solid rgba(0,0,40,.35)}
.ot-row i{width:8px;height:8px;border-radius:50%;background:#4ade80}.ot-row b{font:800 16px "Bricolage Grotesque",system-ui,sans-serif}
.ot-row code{font-size:12px;opacity:.9}.ot-row em{margin-left:auto;font:700 12px ui-monospace,monospace;font-style:normal;background:rgba(255,255,255,.95);color:#0a1f7a;border-radius:99px;padding:3px 9px}
.ot-row em+em{margin-left:0}.ot-row.sw{background:#1f2937;border-color:rgba(255,224,138,.7);color:#fff}.ot-row.sw code{color:#ffe08a}.ot-row.sw em{background:#ffe08a;color:#3b2a00}
.ot-row.empty{border:1.5px dashed rgba(255,255,255,.25);color:rgba(255,255,255,.5);background:none}
.ot-elev>.ot-zb{margin-top:12px}
.ot-toast{position:absolute;left:50%;bottom:16px;transform:translateX(-50%);max-width:min(560px,92%);background:#0d1117;border:1px solid #30363d;border-radius:12px;padding:12px 14px;z-index:5}
.ot-toast.bad{border-color:#ff5a50}.ot-toast .wa{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap}.ot-toast .wa button{background:#fff;color:#0a1f7a;border:0;border-radius:99px;padding:5px 12px;font-weight:700}
.ot-log{position:absolute;left:12px;bottom:16px;width:min(420px,60%);max-height:200px;overflow:auto;background:#0d1117;border:1px solid #30363d;border-radius:10px;z-index:4}
.ot-log button{position:sticky;top:4px;float:right;margin:4px;background:none;border:0;color:#fff;font-size:18px}.ot-log pre{margin:0;padding:10px;font:11px/1.5 ui-monospace,monospace;color:#c9d1d9;white-space:pre-wrap}
.ot-log .w{color:#fff}.ot-log .g{color:#4ade80}.ot-log .r{color:#ff7b72}
.ot-dtog{position:absolute;right:12px;bottom:16px;background:#ffe08a;color:#3b2a00;border:0;border-radius:99px;padding:9px 16px;font-weight:800;z-index:6}.ot.drawer .ot-dtog{display:none}
.ot-drawer{position:absolute;top:0;right:0;bottom:0;width:360px;max-width:100%;background:#f6f8ff;color:#0a1f7a;display:flex;flex-direction:column;transform:translateX(100%);transition:transform .25s;z-index:7}
.ot.drawer .ot-drawer{transform:none}@media(prefers-reduced-motion:reduce){.ot-drawer{transition:none}}
.ot-drawer .dh{display:flex;justify-content:space-between;align-items:center;padding:14px;font:800 18px "Bricolage Grotesque",system-ui,sans-serif}
.ot-drawer .pl{width:28px;height:28px;border-radius:50%;border:1px solid transparent;background:transparent;color:#0a1f7a;display:inline-grid;place-items:center;text-decoration:none}
.dt{display:flex;gap:4px;padding:0 14px}.tab{flex:1;border:0;background:#e6ebfb;color:#0a1f7a;border-radius:8px;padding:6px}.tab.on{background:#0a1f7a;color:#fff}
.dsearch{display:flex;align-items:center;gap:8px;padding:10px 14px 0}.dsearch input{flex:1;padding:8px 10px;border:1px solid #c4cdee;border-radius:8px}.dstat{font-size:11px;opacity:.7}.dstat.bad{color:#c81e1e}
.dl{flex:1;overflow:auto;padding:10px 14px;display:flex;flex-direction:column;gap:8px}.dsrc{padding:10px 14px;font-size:11px;opacity:.7;border-top:1px solid #dbe2f8}
.cn{font-size:12.5px;line-height:1.4}
.mt2 .ds{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.ap{align-self:flex-start;margin-top:4px;border:1px solid #0a1f7a;background:#fff;color:#0a1f7a;border-radius:99px;padding:2px 10px;font-size:11.5px;font-weight:700}.ap.on{background:#238636;border-color:#238636;color:#fff}
.chips{display:flex;flex-wrap:wrap;gap:6px}.chip{display:inline-flex;align-items:center;gap:6px;background:#e6ebfb;border-radius:99px;padding:3px 4px 3px 10px;font:12px ui-monospace,monospace}
.chip button{width:18px;height:18px;padding:0;border:0;border-radius:50%;background:#0a1f7a;color:#fff;line-height:1}.chip em{font-style:normal;opacity:.6;padding-right:6px}.cn.hi{color:#c81e1e;min-height:1em}
.mc{display:flex;align-items:center;gap:8px;background:#fff;border:1px solid #dbe2f8;border-radius:10px;padding:8px;touch-action:pan-y;user-select:none}.mc.pin{border-color:#0b2fb8;box-shadow:0 0 0 2px rgba(11,47,184,.2)}
.grip{cursor:grab;opacity:.4;letter-spacing:-2px;padding:0 2px}.mt2{flex:1;min-width:0;display:flex;flex-direction:column}.mt2 b{font-weight:700}.mt2 span{font-size:11.5px;opacity:.7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mt2 em{font-size:11.5px;font-style:normal;color:#238636}
.cta,.act,.pc{border:0;border-radius:99px;padding:8px 14px;font-weight:700;background:#0a1f7a;color:#fff}.cta:disabled,.pc:disabled{opacity:.5}.act{background:#fff;color:#0a1f7a;border:1px solid #c4cdee;display:inline-flex;gap:6px;align-items:center}.act.done{background:#e3f6e8}
.row{display:flex;gap:8px}.pc.ghb{background:none;color:inherit;border:1px solid currentColor;margin-top:6px}
.rc{background:#fff;border:1px solid #dbe2f8;border-radius:10px;padding:8px;display:flex;flex-direction:column;gap:6px}.rl{display:flex;align-items:center;gap:6px}.rn{font-size:11.5px;opacity:.7}
.rin{flex:1;min-width:0;padding:6px 8px;border:1px solid #c4cdee;border-radius:6px;font:12.5px ui-monospace,monospace}.rz{font:12px ui-monospace,monospace;opacity:.7}
.ot-ghost{position:fixed;left:0;top:0;z-index:30;display:flex;gap:6px;align-items:center;background:#fff;color:#0a1f7a;border-radius:99px;padding:6px 12px;font-weight:700;pointer-events:none;box-shadow:0 6px 20px rgba(0,0,40,.3)}.ot-ghost.ok{background:#238636;color:#fff}
.ot-picker{position:absolute;inset:0;background:rgba(5,12,50,.6);display:grid;place-items:center;z-index:20;padding:12px}
.pk{width:min(440px,100%);max-height:100%;overflow:auto;background:#fff;color:#0a1f7a;border-radius:16px;padding:18px;display:flex;flex-direction:column;gap:10px}
.pt{font:800 20px "Bricolage Grotesque",system-ui,sans-serif}.pr2{display:flex;gap:10px;align-items:center;border:1px solid #dbe2f8;border-radius:10px;padding:8px}.pr2.rec{border-color:#238636;background:#f0faf2}.pr2 .tx{flex:1;display:flex;flex-direction:column}.pr2 .tx span{font-size:11.5px;opacity:.7}
.zin{padding:8px 10px;border:1px solid #c4cdee;border-radius:8px;font:inherit}
.ot button:focus-visible,.ot input:focus-visible,.ot select:focus-visible,.ot textarea:focus-visible{outline:3px solid #ffe08a;outline-offset:2px}
.logs {
  overflow-anchor: none;
}
.ot-insp{position:absolute;right:12px;top:64px;width:240px;max-height:55%;overflow:auto;display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:12px;background:rgba(7,26,107,.92);border-radius:12px}
.anchor {
  overflow-anchor: auto;
  height: 1px;
}
`;
