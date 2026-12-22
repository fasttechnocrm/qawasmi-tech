/* CELINE · realistic video performance.
   Celine is filmed footage (generated clips on a green screen). Every clip starts and ends on the
   same standing pose, so any clip can follow any other without a jump. This module plays the clip
   that fits what she is doing (waiting, talking, greeting, presenting the page, listening, saying
   goodbye), removes the green in WebGL and hands the engine a transparent frame to draw.
   window.CELINE_VIDEO_CLIPS (data/celine/video-clips.js): {name:{src:url}}. */
(function () {
  "use strict";
  var CLIPS = window.CELINE_VIDEO_CLIPS || {};
  var reduced = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced || !CLIPS.idle || !CLIPS.idle.src) {
    window.CELINE_VIDEO = null;
    return;
  }
  var W = 540,
    H = 960,
    cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  var gl = null;
  try {
    gl = cv.getContext("webgl", {
      premultipliedAlpha: true,
      alpha: true,
      antialias: false,
      preserveDrawingBuffer: true,
    });
  } catch (e) {}
  if (!gl) {
    window.CELINE_VIDEO = null;
    return;
  }
  var VS = "attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}";
  /* key: how much greener a pixel is than its red/blue; soft edge, green spill pulled out of hair and suit */
  var FS =
    "precision mediump float;varying vec2 v;uniform sampler2D a;uniform sampler2D b;uniform float w;uniform float fa;uniform float fb;uniform vec2 px;" +
    "vec4 key(sampler2D s,vec2 u){vec3 c=texture2D(s,u).rgb;float m=max(c.r,c.b),d=c.g-m;float al=1.-smoothstep(.06,.2,d);" +
    "c.g=min(c.g,m+.02);return vec4(c*al,al);}" +
    "vec4 soft(sampler2D s,float fl){vec2 u=vec2(fl>.5?1.-v.x:v.x,v.y);vec4 c=key(s,u);float n=min(min(key(s,u+vec2(px.x,0.)).a,key(s,u-vec2(px.x,0.)).a),min(key(s,u+vec2(0.,px.y)).a,key(s,u-vec2(0.,px.y)).a));" +
    "float k=min(c.a,mix(n,c.a,.35));return c.a>0.?c*(k/c.a):c;}" +
    "void main(){vec4 A=soft(a,fa);if(w<=0.){gl_FragColor=A;return;}vec4 B=soft(b,fb);gl_FragColor=mix(A,B,w);}";
  function sh(t, s) {
    var o = gl.createShader(t);
    gl.shaderSource(o, s);
    gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
    return o;
  }
  var prog, uW, uFA, uFB, texA, texB;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("link");
    gl.useProgram(prog);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1i(gl.getUniformLocation(prog, "a"), 0);
    gl.uniform1i(gl.getUniformLocation(prog, "b"), 1);
    gl.uniform2f(gl.getUniformLocation(prog, "px"), 1 / W, 1 / H);
    uW = gl.getUniformLocation(prog, "w");
    uFA = gl.getUniformLocation(prog, "fa");
    uFB = gl.getUniformLocation(prog, "fb");
    texA = mkTex();
    texB = mkTex();
    gl.viewport(0, 0, W, H);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  } catch (e) {
    window.CELINE_VIDEO = null;
    return;
  }
  function mkTex() {
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  var lost = false;
  cv.addEventListener(
    "webglcontextlost",
    function (e) {
      e.preventDefault();
      lost = true;
    },
    false,
  );

  /* ---- clips ---- */
  var V = {};
  /* a clip may have an Arabic-spoken take ("<name>_ar"); it is used while the page is in Arabic */
  function isAr() {
    return (document.documentElement.getAttribute("lang") || "ar").slice(0, 2) === "ar";
  }
  function clip(n) {
    var k = isAr() && CLIPS[n + "_ar"] && CLIPS[n + "_ar"].src ? n + "_ar" : n;
    if (V[k]) return V[k];
    var c = CLIPS[k];
    if (!c || !c.src) return null;
    var v = document.createElement("video");
    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;
    v.setAttribute("playsinline", "");
    v.setAttribute("muted", "");
    v.preload = "auto";
    v.crossOrigin = "anonymous";
    v.loop = false;
    v.src = c.src;
    var o = { n: n, v: v, ok: false, bad: false, up: false };
    v.addEventListener("loadeddata", function () {
      o.ok = true;
    });
    v.addEventListener("error", function () {
      o.bad = true;
    });
    try {
      v.load();
    } catch (e) {}
    V[k] = o;
    return o;
  }
  function has(n) {
    var o = clip(n);
    return !!o && !o.bad;
  }
  function usable(n) {
    var o = clip(n);
    return !!o && o.ok && !o.bad;
  }
  /* speaking family: an opening gesture once per sentence, then talking takes that alternate */
  var talkI = 0,
    introFor = null;
  function talkClip() {
    var t = ["talkA", "talkB"].filter(usable);
    if (!t.length) return usable("idle") ? "idle" : null;
    talkI++;
    return t[talkI % t.length];
  }
  function pick(want, gid) {
    if (want === "bye") return usable("bye") ? "bye" : talkClip();
    if (want === "greet" || want === "present") {
      if (introFor !== gid && usable(want)) {
        introFor = gid;
        return want;
      }
      return talkClip();
    }
    if (want === "talk") return talkClip();
    if (want === "listen") return usable("listen") ? "listen" : "idle";
    return "idle";
  }
  function group(n) {
    return n === "idle" ? "idle" : n === "listen" ? "listen" : n === "bye" ? "bye" : "talk";
  }
  function wantGroup(w) {
    return w === "idle" ? "idle" : w === "listen" ? "listen" : w === "bye" ? "bye" : "talk";
  }

  var mirror = false,
    cur = null,
    prev = null,
    fade = 0,
    fadeT = 0,
    FADE = 0.3,
    lastTick = 0,
    drawn = false,
    wantSince = 0,
    lastWant = "idle",
    lastGid = null,
    byeDone = false;
  function nowS() {
    return performance.now() / 1000;
  }
  function playFrom0(o) {
    try {
      if (o.v.currentTime > 0.02) o.v.currentTime = 0;
      var p = o.v.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }
  function go(n, cross) {
    var o = clip(n);
    if (!o || !o.ok) return false;
    if (cur && cur !== o && cross) {
      if (prev && prev !== cur && prev !== o)
        try {
          prev.v.pause();
        } catch (e) {}
      prev = cur;
      fade = 1;
      fadeT = nowS();
    } else if (cur && cur !== o) {
      try {
        cur.v.pause();
      } catch (e) {}
      prev = null;
      fade = 0;
    }
    cur = o;
    o.up = false;
    o.flip = n === "present" && mirror;
    playFrom0(o);
    return true;
  }
  function upload(tex, unit, o) {
    var v = o.v;
    if (v.readyState < 2 || v.seeking) return o.up;
    try {
      gl.activeTexture(unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v);
      o.up = true;
    } catch (e) {
      o.bad = true;
      return false;
    }
    return true;
  }
  function ended(o) {
    var v = o.v;
    return v.ended || (v.duration > 0 && v.currentTime >= v.duration - 0.045);
  }

  /* want: idle | talk | greet | present | listen | bye ; gid: changes when a new sentence starts;
   mir: mirror the presenting gesture (she points to the page, which is on her other side in English) */
  function tick(want, gid, mir) {
    if (lost) return false;
    var t = nowS();
    lastTick = t;
    mirror = !!mir;
    if (!cur) {
      clip("idle");
      if (!usable("idle")) return false;
      go("idle", false); /* warm the clips she needs first, then the rest one by one so the page keeps its bandwidth */
      ["greet", "talkA", "talkB"].forEach(function (n) {
        clip(n);
      });
      ["present", "listen", "bye"].forEach(function (n, i) {
        setTimeout(
          function () {
            clip(n);
          },
          2500 * (i + 1),
        );
      });
    }
    if (want !== lastWant) {
      lastWant = want;
      wantSince = t;
      if (want !== "bye") byeDone = false;
    }
    var cg = group(cur.n),
      wg = wantGroup(want),
      newLine = gid !== lastGid;
    lastGid = gid;
    if (wg !== cg) {
      /* talking -> waiting needs the request to hold for a moment (short pauses between sentences) */
      var hold = cg === "talk" && wg === "idle" ? 0.45 : 0;
      if (t - wantSince >= hold) {
        var n = pick(want, gid);
        if (n && n !== cur.n) go(n, true);
      }
    } else if (
      wg === "talk" &&
      newLine &&
      (want === "greet" || want === "present") &&
      introFor !== gid &&
      usable(want)
    ) {
      introFor = gid;
      go(want, true);
    }
    if (ended(cur)) {
      if (cur.n === "bye") {
        byeDone = true;
        try {
          cur.v.pause();
        } catch (e) {}
      } /* hold the last frame until she leaves */
      else {
        var nx = pick(want, gid) || "idle";
        if (nx === cur.n) playFrom0(cur);
        else go(nx, true);
      }
    } else if (cur.v.paused && !(cur.n === "bye" && byeDone)) {
      var p = cur.v.play();
      if (p && p.catch) p.catch(function () {});
    }
    /* draw */
    var w = 0;
    if (prev) {
      w = 1 - Math.min(1, (t - fadeT) / FADE);
      if (w <= 0) {
        try {
          prev.v.pause();
        } catch (e) {}
        prev = null;
        w = 0;
      }
    }
    var okA = upload(texA, gl.TEXTURE0, cur);
    if (prev) {
      if (!okA) {
        /* new clip not decoded yet: keep showing the old one */ upload(texA, gl.TEXTURE0, prev);
        w = 0;
        fadeT = t;
      } else upload(texB, gl.TEXTURE1, prev);
    }
    if (!okA && !prev && !drawn) return false;
    gl.uniform1f(uFA, (okA ? cur : prev || cur).flip ? 1 : 0);
    gl.uniform1f(uFB, prev && prev.flip ? 1 : 0);
    gl.uniform1f(uW, prev && okA ? w : 0);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    drawn = true;
    return true;
  }
  /* the engine stops calling tick() while she is hidden or off screen: stop decoding then */
  setInterval(function () {
    if (cur && nowS() - lastTick > 0.6) {
      try {
        cur.v.pause();
      } catch (e) {}
      if (prev) {
        try {
          prev.v.pause();
        } catch (e) {}
        prev = null;
      }
    }
  }, 400);
  window.CELINE_VIDEO = {
    canvas: cv,
    tick: tick,
    has: has,
    state: function () {
      return cur ? cur.n : null;
    },
    /* seconds until the named clip, if it is the one playing, reaches its end */
    left: function (n) {
      return cur && cur.n === n && cur.v.duration > 0 ? Math.max(0, cur.v.duration - cur.v.currentTime) : 0;
    },
    /* where the video frame sits relative to the 476x900 figure box of the engine */
    box: { x: -36.6, y: -45.8, w: 549.2, h: 976.4 },
  };
})();
