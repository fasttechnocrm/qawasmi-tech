/* Deferred loader: keeps the first paint light, especially on phones.
   The storefront (js/script.js) runs first. Once the page has loaded and the browser is idle,
   the home 3D scene is fetched, then the Celine assistant and the language transition.
   Files in one group run in the order listed. */
(function () {
  "use strict";
  var GROUPS = [
    ["js/hero-scene.js"],
    [
      "data/celine/dialogue.js",
      "data/celine/voice.js",
      "data/celine/video-clips.js",
      "js/celine/celine-video.js",
      "js/celine/celine-engine.js",
      "js/celine/celine-ui.js",
      "data/celine/product-guide.js",
      "js/language-transition.js"
    ]
  ];
  function loadGroup(index) {
    var files = GROUPS[index];
    if (!files) return;
    var left = files.length;
    function done() {
      left -= 1;
      if (left === 0) idle(function () { loadGroup(index + 1); });
    }
    files.forEach(function (src) {
      var el = document.createElement("script");
      el.src = src;
      el.async = false; /* keep execution in list order */
      el.onload = done;
      el.onerror = done;
      document.body.appendChild(el);
    });
  }
  function idle(fn) {
    if ("requestIdleCallback" in window) requestIdleCallback(fn, { timeout: 1500 });
    else setTimeout(fn, 200);
  }
  function start() { idle(function () { loadGroup(0); }); }
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start, { once: true });
})();
