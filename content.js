// Pawsture — Always-on floating desk cat docked to the right edge of webpages (Shadow DOM isolated)
(() => {
  if (window.__PAWSTURE_MOUNTED__) return;
  window.__PAWSTURE_MOUNTED__ = true;

  const DEFAULTS = {
    enabled: true,
    interval: 20,
    working: false,
    treatsFed: 0,
    mood: 'neutral',
    nextDueAt: 0,
    due: false,
    currentPrompt: null,
    soundEnabled: true,
    floatingWidget: true,
    widgetMinimized: false,
    widgetBottom: 28
  };

  const FALLBACK_MOVE = {
    id: 'chin-tuck',
    name: 'Chin Tucks',
    cue: 'Glide your chin straight back gently. Keep eyes level.',
    repCount: 10,
    reps: '10 slow reps · 30s',
    durationSec: 30,
    pace: ['Glide chin back', 'Hold gently', 'Relax forward']
  };

  const MOOD_TAG = {
    neutral: '',
    happy: 'yum~',
    angry: 'hmph!',
    sad: 'hungry...'
  };

  const host = document.createElement('div');
  host.id = 'pawsture-floating-root';
  host.style.cssText = 'all:initial;position:fixed;right:0;bottom:28px;z-index:2147483647;pointer-events:none;';
  const shadow = host.attachShadow({ mode: 'open' });

  shadow.innerHTML = `
    <style>
      * { box-sizing: border-box; }
      :host { all: initial; }
      .wrap {
        font-family: ui-rounded, -apple-system, BlinkMacSystemFont, "SF Pro Rounded", system-ui, sans-serif;
        color: #231f20;
        pointer-events: auto;
        user-select: none;
        display: flex;
        flex-direction: column;
        align-items: flex-end;
      }
      .wrap.hidden { display: none; }

      /* Minimized right-edge tab */
      .edge-tab {
        display: none;
        align-items: center;
        justify-content: center;
        width: 34px;
        height: 44px;
        background: #fdf8f7;
        border: 1px solid #e6dad8;
        border-right: 0;
        border-radius: 12px 0 0 12px;
        box-shadow: -2px 3px 12px rgba(35,31,32,0.12);
        cursor: pointer;
        position: relative;
        transition: width 0.15s ease;
      }
      .edge-tab:hover { width: 40px; }
      .edge-tab img { width: 22px; height: 22px; border-radius: 6px; }
      .edge-dot {
        position: absolute;
        top: 6px;
        left: 6px;
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: #d5c8c7;
      }
      .edge-dot.on { background: #5cb88a; }
      .edge-dot.due { background: #d96b6b; }
      .wrap.minimized .edge-tab { display: flex; }
      .wrap.minimized .dock-card { display: none; }

      /* Main right-docked card (ultra-tiny 86px while working!) */
      .dock-card {
        width: 86px;
        background: rgba(253, 248, 247, 0.96);
        backdrop-filter: blur(8px);
        border: 1px solid #e8dcd9;
        border-right: 0;
        border-radius: 14px 0 0 14px;
        padding: 5px 6px 6px;
        box-shadow: -2px 4px 14px rgba(35,31,32,0.11);
      }
      .dock-card.is-due {
        width: 222px;
        background: #ffffff;
        border-color: #d69d9d;
        box-shadow: -4px 8px 22px rgba(184,139,139,0.26);
        padding: 8px 10px 9px;
      }

      .bar-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 3px;
        margin-bottom: 3px;
        cursor: grab;
      }
      .bar-top:active { cursor: grabbing; }
      .mini-title {
        display: flex;
        align-items: center;
        gap: 4px;
        font-size: 8.5px;
        font-weight: 800;
        color: #8a7b7b;
      }
      .status-dot {
        width: 5.5px;
        height: 5.5px;
        border-radius: 50%;
        background: #d5c8c7;
        flex-shrink: 0;
      }
      .status-dot.on { background: #5cb88a; }
      .status-dot.due { background: #d96b6b; }

      .top-btns {
        display: flex;
        gap: 2px;
        opacity: 0.45;
        transition: opacity 0.15s;
      }
      .dock-card:hover .top-btns,
      .dock-card.is-due .top-btns { opacity: 1; }
      .tiny-btn {
        border: 0;
        background: #f2e8e6;
        color: #6b5e5e;
        width: 16px;
        height: 16px;
        border-radius: 5px;
        font-size: 9.5px;
        font-weight: 800;
        line-height: 1;
        cursor: pointer;
        display: grid;
        place-items: center;
        padding: 0;
      }
      .tiny-btn:hover { background: #e7d8d5; color: #231f20; }

      /* Cat Stage */
      .cat-stage {
        position: relative;
        height: 60px;
        border-radius: 9px;
        background: #ffffff;
        border: 1px solid #f2e8e6;
        display: grid;
        place-items: center;
        overflow: hidden;
      }
      .dock-card.is-due .cat-stage {
        height: 84px;
        background: #fdf8f7;
        margin-bottom: 6px;
      }
      .cat-svg { width: 70px; height: 59px; }
      .dock-card.is-due .cat-svg { width: 98px; height: 83px; }

      .speech-tag {
        position: absolute;
        top: 3px;
        right: 4px;
        font-size: 7.5px;
        font-weight: 800;
        color: #9c6e6e;
        background: #fff;
        border: 1px solid #eadad8;
        border-radius: 99px;
        padding: 1px 4.5px;
        opacity: 0;
        pointer-events: none;
        z-index: 2;
      }

      /* Compact work footer */
      .work-foot {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-top: 4px;
        gap: 3px;
      }
      .timer {
        font-size: 11px;
        font-weight: 900;
        font-variant-numeric: tabular-nums;
        letter-spacing: -0.3px;
      }
      .pill-btn {
        border: 0;
        border-radius: 6px;
        padding: 2.5px 5.5px;
        font: 800 8.5px inherit;
        cursor: pointer;
        background: #231f20;
        color: #fff;
      }
      .pill-btn.soft { background: #f2e8e6; color: #231f20; }
      .pill-btn:hover { opacity: 0.88; }

      /* Break Panel (only when due) */
      .break-box { display: none; }
      .dock-card.is-due .work-foot { display: none; }
      .dock-card.is-due .break-box { display: block; }

      .break-tags {
        display: flex;
        align-items: center;
        gap: 4px;
        margin-bottom: 3px;
        flex-wrap: wrap;
      }
      .b-pill {
        font-size: 8.5px;
        font-weight: 800;
        text-transform: uppercase;
        color: #9c6e6e;
        background: #f5ebeb;
        padding: 1.5px 6px;
        border-radius: 99px;
      }
      .r-pill {
        font-size: 8.5px;
        font-weight: 800;
        color: #231f20;
        background: #fdf8f7;
        border: 1px solid #eee3e1;
        padding: 1px 6px;
        border-radius: 99px;
      }
      .move-name {
        font-size: 12.5px;
        font-weight: 800;
        margin: 0 0 2px;
      }
      .move-cue {
        font-size: 10px;
        line-height: 1.35;
        color: #6b5e5e;
        margin: 0 0 7px;
      }

      .guide-wrap {
        background: #fdf8f7;
        border-radius: 8px;
        padding: 5px 7px;
        margin-bottom: 7px;
      }
      .guide-row {
        display: flex;
        justify-content: space-between;
        font-size: 9.5px;
        font-weight: 700;
        color: #9c6e6e;
      }
      .guide-row b { color: #231f20; font-variant-numeric: tabular-nums; }
      .track {
        height: 3.5px;
        background: #efe5e3;
        border-radius: 99px;
        overflow: hidden;
        margin-top: 4px;
      }
      .fill {
        height: 100%;
        width: 0;
        background: #b88b8b;
        transition: width 0.35s ease;
      }

      .actions { display: flex; gap: 5px; }
      .btn {
        border: 0;
        border-radius: 8px;
        padding: 6.5px 8px;
        font: 700 10px inherit;
        cursor: pointer;
        white-space: nowrap;
      }
      .btn-primary { flex: 1; background: #231f20; color: #fff; }
      .btn-soft { background: #f5ebeb; color: #231f20; }
      .btn-guide { background: #fff; color: #231f20; border: 1px solid #eee3e1; }
      .btn-guide.running { background: #9c6e6e; color: #fff; border-color: #9c6e6e; }

      /* SVG Animation States */
      .cat-body,.cat-shadow,.cat-head,.cat-torso,.cat-arm-left,.cat-arm-right,.angel-left,.angel-right,.cat-tail,.cat-ear-left,.cat-ear-right,.eyes-blink,.eyes-scan,.teardrop,.anger-mark,.happy-heart,.note-1,.note-2,.type-paw-left,.type-paw-right,.tap-tick-l,.tap-tick-r,.screen-glow,.cow-spine,.cow-head,.cow-tail { transform-box: fill-box; }
      .face-neutral,.face-happy,.face-angry,.face-sad,.laptop-prop,.treat-prop,.hint-arrow,.dance-notes,.happy-heart,.breath-arcs,.roll-arcs,.tilt-arcs,.angel-arms,.cat-cow-scene,.tap-tick-l,.tap-tick-r,.screen-glow { display: none; }

      .cat-stage[data-mood="neutral"] .face-neutral { display: block; }
      .cat-stage[data-mood="happy"] .face-happy { display: block; }
      .cat-stage[data-mood="angry"] .face-angry { display: block; }
      .cat-stage[data-mood="sad"] .face-sad { display: block; }

      .eyes-blink { transform-origin: center center; animation: blink 4.6s ease-in-out infinite; }
      .cat-torso { transform-origin: center bottom; animation: breathe 3.4s ease-in-out infinite; }
      .cat-tail { transform-origin: left bottom; animation: tail 3.2s ease-in-out infinite; }

      .cat-stage[data-mode="idle"] .laptop-prop,
      .cat-stage[data-mode="working"] .laptop-prop { display: block; }
      .cat-stage[data-mode="idle"] .cat-arm-left,
      .cat-stage[data-mode="idle"] .cat-arm-right,
      .cat-stage[data-mode="working"] .cat-arm-left,
      .cat-stage[data-mode="working"] .cat-arm-right { display: none; }
      .cat-stage[data-mode="working"] .tap-tick-l,
      .cat-stage[data-mode="working"] .tap-tick-r,
      .cat-stage[data-mode="working"] .screen-glow { display: block; }

      .cat-stage[data-mood="happy"][data-mode="idle"] .treat-prop,
      .cat-stage[data-mood="happy"][data-mode="working"] .treat-prop,
      .cat-stage[data-mood="happy"][data-mode="idle"] .happy-heart,
      .cat-stage[data-mood="happy"][data-mode="working"] .happy-heart { display: block; }
      .happy-heart { transform-origin: center center; animation: floatHeart 2.2s ease-in-out infinite; }

      .cat-stage[data-mode="dancing"] .speech-tag,
      .cat-stage[data-mood="happy"][data-mode="working"] .speech-tag,
      .cat-stage[data-mood="happy"][data-mode="idle"] .speech-tag,
      .cat-stage[data-mood="angry"][data-mode="working"] .speech-tag,
      .cat-stage[data-mood="angry"][data-mode="idle"] .speech-tag,
      .cat-stage[data-mood="sad"][data-mode="working"] .speech-tag,
      .cat-stage[data-mood="sad"][data-mode="idle"] .speech-tag { opacity: 1; }

      .cat-stage[data-mode="working"] .type-paw-left { transform-origin: center center; animation: pawTapL 0.36s cubic-bezier(0.4,0,0.2,1) infinite; }
      .cat-stage[data-mode="working"] .type-paw-right { transform-origin: center center; animation: pawTapR 0.36s cubic-bezier(0.4,0,0.2,1) infinite; }
      .cat-stage[data-mode="working"] .tap-tick-l { animation: tickPop 0.36s ease-out infinite; }
      .cat-stage[data-mode="working"] .tap-tick-r { animation: tickPop 0.36s ease-out 0.18s infinite; }
      .cat-stage[data-mode="working"] .screen-glow { animation: glowPulse 2s ease-in-out infinite; }
      .cat-stage[data-mode="working"] .eyes-scan { animation: eyeRead 3.4s ease-in-out infinite; }
      .cat-stage[data-mode="working"] .cat-head { transform-origin: center bottom; animation: workNod 1.8s ease-in-out infinite; }

      .cat-stage[data-mood="angry"] .cat-tail { animation: tailFast 0.36s ease-in-out infinite; }
      .cat-stage[data-mood="sad"] .cat-ear-left { transform-origin: right bottom; transform: rotate(-18deg); }
      .cat-stage[data-mood="sad"] .cat-ear-right { transform-origin: left bottom; transform: rotate(18deg); }
      .cat-stage[data-mood="sad"] .teardrop { animation: tearFall 1.9s ease-in infinite; }

      .cat-stage[data-mode="dancing"] .dance-notes { display: block; }
      .cat-stage[data-mode="dancing"] .cat-body { transform-origin: center bottom; animation: danceHop 0.76s ease-in-out infinite; }
      .cat-stage[data-mode="dancing"] .cat-arm-left { transform-origin: right top; animation: danceArmL 0.76s ease-in-out infinite; }
      .cat-stage[data-mode="dancing"] .cat-arm-right { transform-origin: left top; animation: danceArmR 0.76s ease-in-out infinite; }
      .cat-stage[data-mode="dancing"] .cat-tail { animation: tailFast 0.38s ease-in-out infinite; }
      .note-1 { animation: noteDrift 1.8s ease-in-out infinite; }
      .note-2 { animation: noteDrift 1.8s ease-in-out 0.6s infinite; }

      .cat-stage[data-mode="exercise"][data-move="chin-tuck"] .cat-head { transform-origin: center bottom; animation: chinTuck 3s ease-in-out infinite; }
      .cat-stage[data-mode="exercise"][data-move="chin-tuck"] .hint-arrow { display: block; }
      .cat-stage[data-mode="exercise"][data-move="wall-angels"] .cat-arm-left,
      .cat-stage[data-mode="exercise"][data-move="wall-angels"] .cat-arm-right { display: none; }
      .cat-stage[data-mode="exercise"][data-move="wall-angels"] .angel-arms { display: block; }
      .cat-stage[data-mode="exercise"][data-move="wall-angels"] .angel-left { transform-origin: right bottom; animation: wallAngelL 3.2s ease-in-out infinite; }
      .cat-stage[data-mode="exercise"][data-move="wall-angels"] .angel-right { transform-origin: left bottom; animation: wallAngelR 3.2s ease-in-out infinite; }
      .cat-stage[data-mode="exercise"][data-move="shoulder-rolls"] .roll-arcs { display: block; }
      .cat-stage[data-mode="exercise"][data-move="shoulder-rolls"] .cat-arm-left { transform-origin: right top; animation: rollL 2.2s linear infinite; }
      .cat-stage[data-mode="exercise"][data-move="shoulder-rolls"] .cat-arm-right { transform-origin: left top; animation: rollR 2.2s linear infinite; }
      .cat-stage[data-mode="exercise"][data-move="chest-opener"] .breath-arcs { display: block; }
      .cat-stage[data-mode="exercise"][data-move="chest-opener"] .cat-arm-left { transform-origin: right top; animation: openL 3.4s ease-in-out infinite; }
      .cat-stage[data-mode="exercise"][data-move="chest-opener"] .cat-arm-right { transform-origin: left top; animation: openR 3.4s ease-in-out infinite; }
      .cat-stage[data-mode="exercise"][data-move="cat-cow"] .cat-body { display: none; }
      .cat-stage[data-mode="exercise"][data-move="cat-cow"] .cat-cow-scene { display: block; }
      .cat-stage[data-mode="exercise"][data-move="cat-cow"] .cow-spine { transform-origin: center bottom; animation: cowArch 3.4s ease-in-out infinite; }
      .cat-stage[data-mode="exercise"][data-move="cat-cow"] .cow-head { transform-origin: right center; animation: cowHead 3.4s ease-in-out infinite; }
      .cat-stage[data-mode="exercise"][data-move="neck-tilt"] .tilt-arcs { display: block; }
      .cat-stage[data-mode="exercise"][data-move="neck-tilt"] .cat-head { transform-origin: center bottom; animation: neckTilt 4s ease-in-out infinite; }

      @keyframes blink { 0%,92%,100%{transform:scaleY(1)} 96%{transform:scaleY(0.1)} }
      @keyframes breathe { 0%,100%{transform:scaleY(1)} 50%{transform:scaleY(1.03)} }
      @keyframes tail { 0%,100%{transform:rotate(0)} 50%{transform:rotate(9deg)} }
      @keyframes tailFast { 0%,100%{transform:rotate(-8deg)} 50%{transform:rotate(18deg)} }
      @keyframes pawTapL { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-6px) scaleY(1.08)} }
      @keyframes pawTapR { 0%,100%{transform:translateY(-6px) scaleY(1.08)} 50%{transform:translateY(0)} }
      @keyframes tickPop { 0%{opacity:0;transform:translateY(2px)} 45%{opacity:1;transform:translateY(-2px)} 100%{opacity:0;transform:translateY(-5px)} }
      @keyframes glowPulse { 0%,100%{opacity:.45} 50%{opacity:.9} }
      @keyframes eyeRead { 0%,100%{transform:translateX(-1.5px)} 50%{transform:translateX(1.5px)} }
      @keyframes workNod { 0%,100%{transform:translateY(0)} 50%{transform:translateY(1.8px)} }
      @keyframes floatHeart { 0%{transform:translateY(4px) scale(.75);opacity:0} 30%{opacity:1} 100%{transform:translateY(-10px) scale(1.05);opacity:0} }
      @keyframes tearFall { 0%{transform:translateY(-2px);opacity:0} 25%{opacity:1} 85%{transform:translateY(6px);opacity:.9} 100%{transform:translateY(9px);opacity:0} }
      @keyframes danceHop { 0%,100%{transform:translateY(0) scale(1.04,.95) rotate(-3deg)} 25%,75%{transform:translateY(-8px) scale(.96,1.05)} 50%{transform:translateY(0) scale(1.04,.95) rotate(3deg)} }
      @keyframes danceArmL { 0%,100%{transform:rotate(24deg)} 50%{transform:rotate(102deg)} }
      @keyframes danceArmR { 0%,100%{transform:rotate(-102deg)} 50%{transform:rotate(-24deg)} }
      @keyframes noteDrift { 0%,100%{transform:translateY(2px);opacity:.45} 50%{transform:translateY(-6px);opacity:1} }
      @keyframes chinTuck { 0%,100%{transform:translateX(4.5px)} 40%,65%{transform:translateX(-4.5px)} }
      @keyframes wallAngelL { 0%,100%{transform:translateY(3px) rotate(-4deg)} 45%,60%{transform:translateY(-13px) rotate(14deg) scaleY(1.12)} }
      @keyframes wallAngelR { 0%,100%{transform:translateY(3px) rotate(4deg)} 45%,60%{transform:translateY(-13px) rotate(-14deg) scaleY(1.12)} }
      @keyframes rollL { 0%{transform:translate(0,0)} 25%{transform:translate(-2px,-6px)} 50%{transform:translate(3px,-5px)} 75%{transform:translate(2px,1px)} 100%{transform:translate(0,0)} }
      @keyframes rollR { 0%{transform:translate(0,0)} 25%{transform:translate(2px,-6px)} 50%{transform:translate(-3px,-5px)} 75%{transform:translate(-2px,1px)} 100%{transform:translate(0,0)} }
      @keyframes openL { 0%,100%{transform:rotate(0)} 50%{transform:rotate(62deg)} }
      @keyframes openR { 0%,100%{transform:rotate(0)} 50%{transform:rotate(-62deg)} }
      @keyframes cowArch { 0%,100%{transform:scaleY(1)} 42%{transform:scaleY(1.16) translateY(-4px)} 78%{transform:scaleY(.88) translateY(3px)} }
      @keyframes cowHead { 0%,100%{transform:rotate(0)} 42%{transform:rotate(-10deg) translateY(2px)} 78%{transform:rotate(10deg) translateY(-3px)} }
      @keyframes neckTilt { 0%,100%{transform:rotate(0)} 25%{transform:rotate(16deg)} 50%{transform:rotate(0)} 75%{transform:rotate(-16deg)} }
    </style>

    <div class="wrap" id="wrap">
      <button class="edge-tab" id="edgeTab" type="button" title="Show Pawsture">
        <span class="edge-dot" id="edgeDot"></span>
        <img id="edgeIcon" alt="Pawsture">
      </button>

      <div class="dock-card" id="dockCard">
        <div class="bar-top" id="dragHandle" title="Drag up or down">
          <span class="mini-title">
            <span class="status-dot" id="statusDot"></span>
            <span id="topLabel">Pawsture</span>
          </span>
          <div class="top-btns">
            <button class="tiny-btn" id="minBtn" type="button" title="Tuck to side">–</button>
          </div>
        </div>

        <div class="cat-stage" id="catStage" data-mode="idle" data-mood="neutral" data-move="chin-tuck">
          <span class="speech-tag" id="speechTag">mew~</span>
          <svg viewBox="0 0 132 112" class="cat-svg" fill="none" xmlns="http://www.w3.org/2000/svg">
            <ellipse class="cat-shadow" cx="66" cy="99" rx="34" ry="4.5" fill="#eee2e0"/>
            <g class="dance-notes">
              <path class="note-1" d="M22 36 V25 L29 23 V33" stroke="#b88b8b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              <circle class="note-1" cx="20" cy="36" r="2.2" fill="#b88b8b"/>
              <circle class="note-1" cx="27" cy="33" r="2.2" fill="#b88b8b"/>
              <path class="note-2" d="M106 32 V23 L112 21" stroke="#b88b8b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              <circle class="note-2" cx="104" cy="32" r="2.2" fill="#b88b8b"/>
            </g>
            <g class="happy-heart">
              <path d="M98 28 C98 25.5 95.5 24 93.8 25.8 C92.2 24 89.6 25.5 89.6 28 C89.6 31.2 93.8 33.8 93.8 33.8 C93.8 33.8 98 31.2 98 28 Z" fill="#e59c9c"/>
            </g>
            <g class="hint-arrow">
              <line x1="66" y1="12" x2="66" y2="96" stroke="#e4d2d0" stroke-width="1.6" stroke-dasharray="3 3"/>
              <path d="M22 43 H34 M27 39 L21 43 L27 47" stroke="#b88b8b" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
            </g>
            <g class="breath-arcs">
              <path d="M22 58 Q15 68 22 78" stroke="#cfa7a7" stroke-width="2.2" stroke-linecap="round"/>
              <path d="M110 58 Q117 68 110 78" stroke="#cfa7a7" stroke-width="2.2" stroke-linecap="round"/>
            </g>
            <g class="roll-arcs">
              <path d="M32 54 A10 10 0 0 1 44 48" stroke="#cfa7a7" stroke-width="2" stroke-linecap="round"/>
              <path d="M100 54 A10 10 0 0 0 88 48" stroke="#cfa7a7" stroke-width="2" stroke-linecap="round"/>
            </g>
            <g class="tilt-arcs">
              <path d="M35 28 Q31 35 34 42" stroke="#cfa7a7" stroke-width="2" stroke-linecap="round"/>
              <path d="M97 28 Q101 35 98 42" stroke="#cfa7a7" stroke-width="2" stroke-linecap="round"/>
            </g>
            <g class="cat-cow-scene">
              <path d="M84 74 L86 94 C86 96 89 96 92 95" stroke="#231f20" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M92 73 L95 94 C95 96 98 96 100 95" stroke="#231f20" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
              <path class="cow-tail" d="M94 60 C106 52 108 32 97 26 C90 23 84 29 86 35" stroke="#231f20" stroke-width="3" stroke-linecap="round"/>
              <g class="cow-spine">
                <path d="M39 76 C47 64 58 54 74 54 C88 54 96 63 95 75 C94 83 84 85 75 84 C64 83 54 88 42 89 Z" fill="#ffffff" stroke="#231f20" stroke-width="2.8" stroke-linejoin="round"/>
                <path d="M68 55 L66 63 M75 55 L73 63" stroke="#b88b8b" stroke-width="2.6" stroke-linecap="round"/>
              </g>
              <path d="M44 82 L22 93 C19 94 19 96 23 96 L46 92" fill="#ffffff" stroke="#231f20" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
              <g class="cow-head">
                <path d="M35 61 L33 48 L44 55 Z" fill="#ffffff" stroke="#231f20" stroke-width="2.6" stroke-linejoin="round"/>
                <path d="M46 57 L53 47 L56 59 Z" fill="#ffffff" stroke="#231f20" stroke-width="2.6" stroke-linejoin="round"/>
                <ellipse cx="42" cy="69" rx="14.5" ry="12" fill="#ffffff" stroke="#231f20" stroke-width="2.8"/>
                <path d="M39 58 L40 62 M43 57.5 L43 62" stroke="#b88b8b" stroke-width="2" stroke-linecap="round"/>
                <circle cx="36.5" cy="68.5" r="2" fill="#231f20"/>
                <circle cx="46.5" cy="69.5" r="2" fill="#231f20"/>
                <path d="M40 72.5 Q41.5 74.2 43 72.5 Z" fill="#231f20"/>
                <path d="M38.5 74.8 Q41.5 77.2 44.5 74.8" stroke="#231f20" stroke-width="1.9" stroke-linecap="round" fill="none"/>
                <path d="M29 70 L22 68.5 M29 73 L22 74" stroke="#231f20" stroke-width="1.6" stroke-linecap="round"/>
              </g>
            </g>
            <g class="cat-body">
              <path class="cat-tail" d="M82 82 C97 80 103 65 97 53" stroke="#231f20" stroke-width="3" stroke-linecap="round"/>
              <g class="cat-torso">
                <path d="M49 62 C49 54 56 52 66 52 C76 52 83 54 83 62 L85 90 C85 94 81 96 76 96 L56 96 C51 96 47 94 47 90 Z" fill="#ffffff" stroke="#231f20" stroke-width="2.8" stroke-linejoin="round"/>
                <path d="M61 64 Q66 67 71 64" stroke="#b88b8b" stroke-width="2" stroke-linecap="round"/>
              </g>
              <g class="cat-arm-left">
                <path d="M51 62 C42 63 36 69 39 76" stroke="#231f20" stroke-width="3" stroke-linecap="round"/>
                <circle cx="39" cy="77" r="3.5" fill="#ffffff" stroke="#231f20" stroke-width="2.4"/>
              </g>
              <g class="cat-arm-right">
                <path d="M81 62 C90 63 96 69 93 76" stroke="#231f20" stroke-width="3" stroke-linecap="round"/>
                <circle cx="93" cy="77" r="3.5" fill="#ffffff" stroke="#231f20" stroke-width="2.4"/>
              </g>
              <g class="angel-arms">
                <g class="angel-left">
                  <path d="M50 61 L35 61 L33 44" stroke="#231f20" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round"/>
                  <circle cx="33" cy="43" r="3.5" fill="#ffffff" stroke="#231f20" stroke-width="2.4"/>
                </g>
                <g class="angel-right">
                  <path d="M82 61 L97 61 L99 44" stroke="#231f20" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round"/>
                  <circle cx="99" cy="43" r="3.5" fill="#ffffff" stroke="#231f20" stroke-width="2.4"/>
                </g>
              </g>
              <g class="cat-head">
                <g class="cat-ear-left">
                  <path d="M50 37 L46 19 L60 28 Z" fill="#ffffff" stroke="#231f20" stroke-width="2.8" stroke-linejoin="round"/>
                  <path d="M50.5 33 L49 24.5 L56.5 29.5 Z" fill="#cfa7a7"/>
                </g>
                <g class="cat-ear-right">
                  <path d="M82 37 L86 19 L72 28 Z" fill="#ffffff" stroke="#231f20" stroke-width="2.8" stroke-linejoin="round"/>
                  <path d="M81.5 33 L83 24.5 L75.5 29.5 Z" fill="#cfa7a7"/>
                </g>
                <ellipse cx="66" cy="42" rx="19.5" ry="16" fill="#ffffff" stroke="#231f20" stroke-width="2.8"/>
                <path d="M62 27.5 L63 31.5 M66 26.5 L66 31.5 M70 27.5 L69 31.5" stroke="#b88b8b" stroke-width="2.2" stroke-linecap="round"/>
                <path d="M48 43 L40 41.5 M48 46.5 L40 47.5" stroke="#231f20" stroke-width="1.8" stroke-linecap="round"/>
                <path d="M84 43 L92 41.5 M84 46.5 L92 47.5" stroke="#231f20" stroke-width="1.8" stroke-linecap="round"/>
                <g class="face-neutral">
                  <g class="eyes-blink">
                    <g class="eyes-scan">
                      <ellipse cx="59" cy="41.5" rx="2.2" ry="2.8" fill="#231f20"/>
                      <ellipse cx="73" cy="41.5" rx="2.2" ry="2.8" fill="#231f20"/>
                      <circle cx="58.3" cy="40.4" r="0.7" fill="#ffffff"/>
                      <circle cx="72.3" cy="40.4" r="0.7" fill="#ffffff"/>
                    </g>
                  </g>
                  <path d="M64.5 45.2 Q66 47.2 67.5 45.2 Q66 44.2 64.5 45.2 Z" fill="#231f20"/>
                  <path d="M63 47.8 Q66 50.2 69 47.8" stroke="#231f20" stroke-width="2" stroke-linecap="round" fill="none"/>
                </g>
                <g class="face-happy">
                  <path d="M55.5 42 Q59 37.2 62.5 42" stroke="#231f20" stroke-width="2.4" stroke-linecap="round" fill="none"/>
                  <path d="M69.5 42 Q73 37.2 76.5 42" stroke="#231f20" stroke-width="2.4" stroke-linecap="round" fill="none"/>
                  <ellipse cx="53.5" cy="45.5" rx="3.6" ry="2" fill="#f0b6b6"/>
                  <ellipse cx="78.5" cy="45.5" rx="3.6" ry="2" fill="#f0b6b6"/>
                  <path d="M64.5 45 Q66 47 67.5 45 Q66 44 64.5 45 Z" fill="#231f20"/>
                  <path d="M61.5 47.2 Q66 52 70.5 47.2" stroke="#231f20" stroke-width="2.1" stroke-linecap="round" fill="none"/>
                </g>
                <g class="face-angry">
                  <path d="M55 37.5 L62 40.2" stroke="#231f20" stroke-width="2.2" stroke-linecap="round"/>
                  <path d="M77 37.5 L70 40.2" stroke="#231f20" stroke-width="2.2" stroke-linecap="round"/>
                  <ellipse cx="59" cy="42.5" rx="2.1" ry="2.2" fill="#231f20"/>
                  <ellipse cx="73" cy="42.5" rx="2.1" ry="2.2" fill="#231f20"/>
                  <path d="M64.5 45.2 Q66 47 67.5 45.2 Z" fill="#231f20"/>
                  <path d="M62.5 49.2 Q66 46.5 69.5 49.2" stroke="#231f20" stroke-width="2" stroke-linecap="round" fill="none"/>
                  <g class="anger-mark">
                    <path d="M85 28 L89 32 M89 28 L85 32" stroke="#c96b6b" stroke-width="2" stroke-linecap="round"/>
                  </g>
                </g>
                <g class="face-sad">
                  <path d="M55 40 L61.5 38" stroke="#231f20" stroke-width="1.9" stroke-linecap="round"/>
                  <path d="M77 40 L70.5 38" stroke="#231f20" stroke-width="1.9" stroke-linecap="round"/>
                  <ellipse cx="59" cy="42.5" rx="2.2" ry="2.7" fill="#231f20"/>
                  <ellipse cx="73" cy="42.5" rx="2.2" ry="2.7" fill="#231f20"/>
                  <circle cx="58.3" cy="41.4" r="0.85" fill="#ffffff"/>
                  <circle cx="72.3" cy="41.4" r="0.85" fill="#ffffff"/>
                  <path class="teardrop" d="M76 46.5 C77.6 48.8 77.6 50.8 76 50.8 C74.4 50.8 74.4 48.8 76 46.5 Z" fill="#8fbce6"/>
                  <path d="M63 49.2 Q66 46.8 69 49.2" stroke="#231f20" stroke-width="2" stroke-linecap="round" fill="none"/>
                </g>
              </g>
            </g>
            <g class="laptop-prop">
              <ellipse class="screen-glow" cx="66" cy="70" rx="22" ry="9" fill="#f7e6e4"/>
              <path d="M36 96 L96 96 L91 89 L41 89 Z" fill="#e8dedd" stroke="#231f20" stroke-width="2.2" stroke-linejoin="round"/>
              <rect x="48" y="73" width="36" height="22" rx="3.5" fill="#ffffff" stroke="#231f20" stroke-width="2.4"/>
              <circle cx="66" cy="84" r="2.4" fill="#b88b8b"/>
              <circle cx="62.5" cy="81" r="1.1" fill="#b88b8b"/>
              <circle cx="66" cy="79.8" r="1.1" fill="#b88b8b"/>
              <circle cx="69.5" cy="81" r="1.1" fill="#b88b8b"/>
              <g class="type-paw-left">
                <ellipse cx="44" cy="87" rx="5.2" ry="3.8" fill="#ffffff" stroke="#231f20" stroke-width="2.2"/>
                <path class="tap-tick-l" d="M37 80 L34 77 M40 78 L39 74" stroke="#b88b8b" stroke-width="1.8" stroke-linecap="round"/>
              </g>
              <g class="type-paw-right">
                <ellipse cx="88" cy="87" rx="5.2" ry="3.8" fill="#ffffff" stroke="#231f20" stroke-width="2.2"/>
                <path class="tap-tick-r" d="M95 80 L98 77 M92 78 L93 74" stroke="#b88b8b" stroke-width="1.8" stroke-linecap="round"/>
              </g>
            </g>
            <g class="treat-prop">
              <path d="M96 94 L115 94 L112 87 L99 87 Z" fill="#f5ebeb" stroke="#231f20" stroke-width="2.1" stroke-linejoin="round"/>
              <ellipse cx="105.5" cy="85.5" rx="4.5" ry="2.4" fill="#d99696" stroke="#231f20" stroke-width="1.6"/>
              <path d="M110 85.5 L113.5 83.2 L113.5 87.8 Z" fill="#d99696" stroke="#231f20" stroke-width="1.4" stroke-linejoin="round"/>
            </g>
          </svg>
        </div>

        <div class="work-foot">
          <span class="timer" id="timer">20:00</span>
          <button class="pill-btn" id="toggleWork" type="button">Start</button>
        </div>

        <div class="break-box">
          <div class="break-tags">
            <span class="b-pill">Break</span>
            <span class="r-pill" id="repsPill">10 slow reps · 30s</span>
          </div>
          <div class="move-name" id="moveName">Chin Tucks</div>
          <p class="move-cue" id="moveCue">Glide your chin straight back gently.</p>

          <div class="guide-wrap" id="guideWrap" hidden>
            <div class="guide-row">
              <span id="guidePace">Rep 1/10</span>
              <b id="guideClock">30s</b>
            </div>
            <div class="track"><div class="fill" id="guideFill"></div></div>
          </div>

          <div class="actions">
            <button class="btn btn-guide" id="guideBtn" type="button">30s</button>
            <button class="btn btn-primary" id="feedBtn" type="button">Feed cat</button>
            <button class="btn btn-soft" id="skipBtn" type="button">Skip</button>
          </div>
        </div>
      </div>
    </div>
  `;

  const $ = (id) => shadow.getElementById(id);
  const edgeIcon = $('edgeIcon');
  if (chrome.runtime?.getURL) {
    edgeIcon.src = chrome.runtime.getURL('icons/icon-48.png');
  }

  let state = { ...DEFAULTS };
  let guideTimer = null;
  let isGuiding = false;
  let guideRemaining = 0;
  let guideTotal = 30;

  function move() {
    return (state.currentPrompt && state.currentPrompt.id) ? state.currentPrompt : FALLBACK_MOVE;
  }

  function stopGuide() {
    if (guideTimer) {
      clearInterval(guideTimer);
      guideTimer = null;
    }
    isGuiding = false;
    guideRemaining = 0;
    $('guideWrap').hidden = true;
    $('guideBtn').classList.remove('running');
    $('guideBtn').textContent = `${move().durationSec || 30}s`;
  }

  function updateGuide() {
    const m = move();
    const elapsed = guideTotal - guideRemaining;
    const paces = m.pace || ['Breathe slowly', 'Hold gently', 'Relax'];
    const totalReps = m.repCount || 10;
    const curRep = Math.min(totalReps, Math.floor((elapsed / guideTotal) * totalReps) + 1);
    $('guidePace').textContent = `Rep ${curRep}/${totalReps} · ${paces[Math.floor(elapsed / 3) % paces.length]}`;
    $('guideClock').textContent = `${guideRemaining}s`;
    $('guideFill').style.width = `${Math.round((elapsed / guideTotal) * 100)}%`;
    $('guideBtn').textContent = `${guideRemaining}s`;
  }

  function render() {
    const wrap = $('wrap');
    wrap.classList.toggle('hidden', state.floatingWidget === false);

    // Auto-unminimize when break is due!
    const minimized = Boolean(state.widgetMinimized) && !state.due;
    wrap.classList.toggle('minimized', minimized);

    const bottom = Math.max(12, Math.min(window.innerHeight - 120, Number(state.widgetBottom) || 28));
    host.style.bottom = `${bottom}px`;

    const card = $('dockCard');
    card.classList.toggle('is-due', Boolean(state.due));

    const dot = $('statusDot');
    const eDot = $('edgeDot');
    const dotClass = state.due ? 'due' : (state.working ? 'on' : '');
    dot.className = `status-dot ${dotClass}`;
    eDot.className = `edge-dot ${dotClass}`;

    const m = move();
    const mood = MOOD_TAG[state.mood] !== undefined ? state.mood : 'neutral';
    let mode = state.working ? 'working' : 'idle';
    if (state.due) mode = isGuiding ? 'exercise' : 'dancing';

    const stage = $('catStage');
    stage.dataset.mode = mode;
    stage.dataset.mood = state.due ? (mood === 'angry' || mood === 'sad' ? mood : 'neutral') : mood;
    stage.dataset.move = m.id || 'chin-tuck';
    $('speechTag').textContent = mode === 'dancing' ? 'mew~' : MOOD_TAG[mood];

    const toggleBtn = $('toggleWork');
    toggleBtn.textContent = state.working ? '⏸' : '▶';
    toggleBtn.title = state.working ? 'Pause' : 'Start working';
    toggleBtn.classList.toggle('soft', state.working);

    $('repsPill').textContent = m.reps || '10 reps · 30s';
    $('moveName').textContent = m.name;
    $('moveCue').textContent = m.cue;
    if (!isGuiding) $('guideBtn').textContent = `${m.durationSec || 30}s`;
  }

  function tick() {
    if (!state.working || !state.enabled) {
      $('timer').textContent = `${String(state.interval).padStart(2, '0')}:00`;
      return;
    }
    const left = Math.max(0, Math.ceil((state.nextDueAt - Date.now()) / 1000));
    $('timer').textContent = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
  }

  async function send(msg) {
    try {
      return await chrome.runtime.sendMessage(msg);
    } catch {
      return null;
    }
  }

  async function load() {
    const res = await send({ type: 'getState' });
    if (res?.state) {
      state = { ...DEFAULTS, ...res.state };
    } else if (chrome.storage?.local) {
      const stored = await chrome.storage.local.get(DEFAULTS);
      state = { ...DEFAULTS, ...stored };
    }
    render();
    tick();
  }

  // Events
  $('minBtn').addEventListener('click', async () => {
    state.widgetMinimized = true;
    render();
    await chrome.storage.local.set({ widgetMinimized: true });
  });

  $('edgeTab').addEventListener('click', async () => {
    state.widgetMinimized = false;
    render();
    await chrome.storage.local.set({ widgetMinimized: false });
  });

  $('toggleWork').addEventListener('click', async () => {
    const res = await send(state.working
      ? { type: 'stop' }
      : { type: 'start', interval: state.interval, enabled: state.enabled });
    if (res?.state) {
      state = { ...DEFAULTS, ...res.state };
      render();
      tick();
    }
  });

  $('guideBtn').addEventListener('click', () => {
    if (isGuiding) {
      stopGuide();
      render();
      return;
    }
    guideTotal = move().durationSec || 30;
    guideRemaining = guideTotal;
    isGuiding = true;
    $('guideWrap').hidden = false;
    $('guideBtn').classList.add('running');
    render();
    updateGuide();
    guideTimer = setInterval(async () => {
      guideRemaining -= 1;
      if (guideRemaining <= 0) {
        stopGuide();
        const res = await send({ type: 'complete' });
        if (res?.state) {
          state = { ...DEFAULTS, ...res.state };
          render();
          tick();
        }
      } else {
        updateGuide();
      }
    }, 1000);
  });

  $('feedBtn').addEventListener('click', async () => {
    stopGuide();
    const res = await send({ type: 'complete' });
    if (res?.state) {
      state = { ...DEFAULTS, ...res.state };
      render();
      tick();
    }
  });

  $('skipBtn').addEventListener('click', async () => {
    stopGuide();
    const res = await send({ type: 'snooze', minutes: 5 });
    if (res?.state) {
      state = { ...DEFAULTS, ...res.state };
      render();
      tick();
    }
  });

  // Vertical drag along the right edge
  let dragging = false;
  let startY = 0;
  let startBottom = 28;
  $('dragHandle').addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    dragging = true;
    startY = e.clientY;
    startBottom = parseInt(host.style.bottom, 10) || 28;
    $('dragHandle').setPointerCapture(e.pointerId);
  });
  $('dragHandle').addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dy = startY - e.clientY;
    const next = Math.max(12, Math.min(window.innerHeight - 140, startBottom + dy));
    host.style.bottom = `${next}px`;
    state.widgetBottom = next;
  });
  $('dragHandle').addEventListener('pointerup', async () => {
    if (!dragging) return;
    dragging = false;
    await chrome.storage.local.set({ widgetBottom: state.widgetBottom });
  });

  chrome.storage?.onChanged?.addListener((changes, area) => {
    if (area !== 'local') return;
    let dirty = false;
    for (const [k, { newValue }] of Object.entries(changes)) {
      if (state[k] !== newValue) {
        state[k] = newValue;
        dirty = true;
      }
    }
    if (dirty) {
      render();
      tick();
    }
  });

  (document.body || document.documentElement).appendChild(host);
  load();
  setInterval(tick, 1000);
})();
