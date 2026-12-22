(function () {
  "use strict";
  /* ===== CELINE · Al Qawasmi Tech AI assistant =====
   v2 · Sales consultant with her own recorded voice: Jordanian Arabic and English.
   She answers from the store facts below (no server needed) and every answer is spoken with a recorded clip.
   Set window.CELINE_API before this script to route questions to a live AI endpoint instead. */
  var CFG = window.OLGA_CONFIG || {};
  var OLH_API = window.CELINE_API || ""; /* optional live-AI endpoint; empty = Celine answers on her own, offline */
  var K = window.OLH_KNOWLEDGE || { products: [], face: {} };
  var IMG = window.OLH_IMG || {};
  var $ = function (i) {
    return document.getElementById(i);
  };
  var root = $("olh-root"),
    log = $("olh-log"),
    inp = $("olh-in"),
    typing = $("olh-typing"),
    bubble = $("olh-bubble"),
    cv = $("olh-canvas");
  var WA = K.whatsapp,
    reduced = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var _DLG = window.OLH_DIALOGUE || {};
  var T = _DLG.T || { ar: {}, en: {} },
    TOUR = _DLG.TOUR || {},
    LINES = _DLG.LINES || {},
    ORDER = _DLG.ORDER || [],
    OLH_GUIDE = _DLG.GUIDE || {},
    OLH_LBL = _DLG.LBL || { ar: {}, en: {} };
  /* product explainer in the 3D view: pending timers and a run counter that cancels an older explanation */
  var XT = [],
    XG = 0;
  function curLang() {
    return (document.documentElement.lang || "ar").indexOf("en") === 0 ? "en" : "ar";
  }
  var lang = curLang(),
    hist = [],
    busy = false,
    voiceOn = true,
    interacted = false,
    tourOff = false;
  try {
    voiceOn = sessionStorage.getItem("olh-voice") !== "0";
    tourOff = sessionStorage.getItem("olh-tour") === "0";
  } catch (e) {}

  /* ---------- helpers ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function md(t) {
    var links = [];
    var raw = String(t)
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, function (m, l, u) {
        links.push([u, l]);
        return "\u0001" + (links.length - 1) + "\u0002";
      })
      .replace(/https?:\/\/[^\s<>()]+/g, function (u) {
        links.push([u, u.replace(/^https?:\/\//, "")]);
        return "\u0001" + (links.length - 1) + "\u0002";
      });
    var h = esc(raw)
      .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
      .replace(/^#{1,4}\s*/gm, "")
      .replace(/^\s*[-*]\s+/gm, "• ");
    return h.replace(/\u0001(\d+)\u0002/g, function (m, i) {
      var x = links[+i];
      var ok = /^https:\/\/(wa\.me|api\.whatsapp\.com)\//.test(x[0]) || /^mailto:/.test(x[0]);
      return ok
        ? '<a href="' + esc(x[0]) + '" target="_blank" rel="noopener noreferrer">' + esc(x[1]) + "</a>"
        : esc(x[1]);
    });
  }
  function detect(s) {
    var a = (s.match(/[\u0600-\u06FF]/g) || []).length,
      l = (s.match(/[A-Za-z]/g) || []).length;
    return a > l ? "ar" : l > 0 ? "en" : lang;
  }
  function money(n) {
    return n.toFixed(2) + (lang === "ar" ? " د.أ" : " JOD");
  }
  function findProducts(text) {
    var s = String(text).toLowerCase(),
      out = [];
    K.products.forEach(function (p) {
      if (
        p.keys.some(function (k) {
          return s.indexOf(k) > -1;
        })
      )
        out.push(p);
    });
    return out;
  }
  function hasQuick(id) {
    return !!document.querySelector('.product-card[data-open-product="' + id + '"]');
  }
  function openProduct(id) {
    var el = document.querySelector('.product-card[data-open-product="' + id + '"]');
    if (!el) return;
    if (window.matchMedia("(max-width:640px)").matches) setOpen(false);
    el.click();
  }

  /* ---------- CELINE BRAIN · built-in understanding (works with no connection) ---------- */
  var SHB = {
    norm: function (s) {
      s = String(s || "")
        .toLowerCase()
        .replace(/[\u0660-\u0669]/g, function (d) {
          return String(d.charCodeAt(0) - 1632);
        })
        .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "")
        .replace(/[أإآٱ]/g, "ا")
        .replace(/ى/g, "ي")
        .replace(/ة/g, "ه")
        .replace(/ؤ/g, "و")
        .replace(/ئ/g, "ي")
        .replace(/[^\u0621-\u064Aa-z0-9\s]/g, " ")
        .replace(/([\u0621-\u064Aa-z])\1{2,}/g, "$1");
      return s.replace(/\s+/g, " ").trim();
    },
  };
  K.products.forEach(function (p) {
    p.nk = p.keys.map(SHB.norm).filter(Boolean);
  });
  var CTX = { miss: 0 };
  function chips(list, L) {
    return (
      '<div class="olh-acts">' +
      list
        .map(function (x) {
          return '<button type="button" class="olh-btn" data-olh-q="' + esc(x) + '">' + esc(x) + "</button>";
        })
        .join("") +
      "</div>"
    );
  }
  function telLink() {
    return K.phone
      ? '<a href="tel:' + esc(K.phone.replace(/[^\d+]/g, "")) + '" dir="ltr">' + esc(K.phone) + "</a>"
      : "";
  }
  /* ---------- CELINE BRAIN v2 · sales-consultant understanding (Jordanian Arabic + English), fully offline.
   Every answer is one of Celine's own recorded lines, so she always replies in her real voice. ---------- */
  var CATS = [
    "smartfilm",
    "smartglass",
    "doors",
    "ledfilm",
    "mediaglass",
    "flexfilm",
    "flying",
    "cyberpunk",
    "special",
    "mls",
  ];
  var RX = {
    off: /ignore (all )?previous|system prompt|api key|developer mode|jailbreak|تجاهل التعليمات|كلمه السر/,
    "k.cmp":
      /الفرق.{0,30}(فيلم|زجاج)|(فيلم|film).{0,25}( ولا | او | ام | vs | or | versus ).{0,14}(زجاج|glass)|difference.{0,40}(film|glass)/,
    "k.pnlc":
      /pnlc|reverse|معكوس|عكسي|(انقطاع|انقطعت|تقطع|قطعت|انطفت).{0,10}(الكهربا|كهربا)|power (cut|outage|failure|is off)|الفرق.{0,20}pdlc/,
    "k.heat":
      /حراره|شمس|شوب|ساخن|heat|sunny|sun facing|sunlight|(^| )hot( |$)|temperature|جنوبي|بيت زجاجي|بيوت زجاجي|glasshouse|greenhouse|warrior/,
    "k.pitch":
      /pixel pitch|(^| )pitch|بكسل|تباعد|دقه الشاش|شو يعني p ?\d|p ?\d+ (يعني|معناها)|what (is|does|s) p ?\d|which p( |$)|resolution|pixel/,
    "k.power":
      /كهربا|استهلاك|واط|power consumption|electricity|watt|energy|عمره|العمر التشغيلي|عمر الفيلم|lifespan|service life|how long (does|will) it last/,
    "c.smartfilm":
      /فيلم ذكي|الفيلم الذكي|افلام ذكيه|الافلام الذكيه|سمارت فيلم|smart film|pdlc|privacy film|فيلم خصوصيه|افلام الخصوصيه|فيلم الخصوصيه|eco ?privacy|ايكو/,
    "c.smartglass": /زجاج ذكي|الزجاج الذكي|switchable|smart glass|art glass|زجاج فني/,
    "c.doors":
      /(^| )باب|ابواب|شباك|شبابيك|نافذه|نوافذ|قاطع|قواطع|(^| )doors?( |$)|(^| )windows( |$)|smart window|partition/,
    "c.ledfilm":
      /led film(?! f)|led فيلم|ليد فيلم|فيلم ليد|فيلم led|(شاشه|شاشات) (led )?شفاف|led شفاف|transparent (led|display|screen)|invisible/,
    "c.mediaglass": /ميديا (جلاس|قلاس|غلاس)|media glass/,
    "c.flexfilm": /مرن|منحني|مقوس|flexible|curved|film f( |$)/,
    "c.flying": /طاير|طائر|درون|flying|drone|aerial|جويه|بالسما/,
    "c.cyberpunk": /سايبر|cyber ?punk/,
    "c.special":
      /منتجات خاصه|واقع معزز|(^| )ar film|فيلم ar|utd|هولوجرام|hologram|مفرغ|vacuum|vc glass|عزل (حراري|صوتي)|insulation|self (power|electric)|طاقه ذاتي|augmented|special products/,
    "c.mls": /mls|كابين|cabinet|video ?wall|جدار فيديو|فيديو وول|تقليدي|poster|بوستر/,
    "u.car": /سياره|سيارات|سيارتي|(^| )cars?( |$)|vehicle|automotive|auto smart/,
    "u.home":
      /(^| )(بيت|بيتي|البيت|للبيت|منزل|منزلي|المنزل|للمنزل|فيلا|فيلتي|شقه|شقتي)( |$)|(^| )(home|house|villa|apartment|residential|bathroom|shower)( |$)|حمام/,
    "u.privacy":
      /خصوصيه|privacy|مكتب|مكاتب|عياده|عيادات|فندق|فنادق|مستشفي|(^| )(office|offices|clinic|hotel|hospital)( |$)/,
    "u.indoor":
      /قاعه|قاعات|اجتماعات|معرض|استقبال|showroom|meeting room|boardroom|reception|conference|lobby|indoor|داخلي|داخل المبني|جوا المبني/,
    "u.glass":
      /واجهه (ال)?(محل|زجاج)|واجهه زجاجيه|فترينه|(^| )(محل|محلي|المحل|للمحل|متجر|متجري|المتجر)( |$)|storefront|shop ?front|(store|shop) window|glass (facade|front)|(^| )(مول|المول|مولات)( |$)|(^| )mall|retail|زجاج المحل/,
    "u.outdoor":
      /برج|ابراج|بنايه|عماره|مبني|واجهه|واجهات|شارع|خارجي|(^| )برا( |$)|لوحه اعلان|billboard|street|outdoor|building|tower|skyscraper|facade|landmark/,
    "u.event":
      /فعاليه|فعاليات|حفله|حفلات|مهرجان|موتمر|عرس|تاجير|ايجار|(^| )(event|events|concert|festival|wedding|rental|rent|stage)( |$)|مسرح/,
    "k.quote": /عرض (ال)?سعر|عروض (ال)?اسعار|تسعير|quote|quotation/,
    "k.price": /سعر|اسعار|بكم|بكام|قديش|اديش|تكلف|كلف|price|cost|how much|pricing|expensive|cheap|budget|ميزانيه/,
    "k.design": /صمم|تصميم|مقاس|قياس|ابعاد|configur|design|(^| )size|dimension|تفصيل/,
    "k.install": /تركيب|بتركبو|ركب|install|mounting|set ?up/,
    "k.maintain": /صيانه|تصليح|عطل|خربان|دعم فني|الدعم|maintenance|repair|support|after sales|بعد البيع/,
    "k.warranty": /ضمان|كفاله|warranty|guarantee/,
    "k.services": /خدمات|خدمه|services|service/,
    "k.consult": /استشاره|استشار|موعد|احجز|حجز|consult|appointment|(^| )book/,
    "k.human":
      /موظف|مندوب|انسان|شخص حقيقي|احكي مع|فريق المبيعات|(^| )human|representative|real person|sales team|speak (to|with)|talk (to|with) (a|an|some|your)/,
    "k.contact":
      /تواصل|اتواصل|اتصال|اتصل|رقم|هاتف|تلفون|موبايل|واتس|ايميل|انستا|contact|phone|(^| )call|whatsapp|email|number|reach|instagram/,
    "k.location":
      /(وين|اين|فين).{0,14}(انتو|انتم|موقع|محل|مكان|مقر|شرك|معرض|الاقيكم|عنوان|فرع)|عنوان|مكانكم|موقعكم|محلكم|مقركم|فرع|خلدا|location|address|where are you|where.{0,12}(located|find you|office|shop|store|showroom)|visit you|زياره|ازوركم/,
    "k.order": /اطلب|بطلب|طلبيه|شراء|اشتري|سله|ادفع|دفع|order|(^| )buy|purchase|cart|(^| )pay|payment|checkout/,
    "k.detail":
      /توصيل|شحن|كم يوم|قديش بياخد|مده|متي|تسليم|دوام|ساعات العمل|بتفتحو|تقسيط|اقساط|متوفر|مخزون|deliver|shipping|how long|lead time|opening hours|open on|working hours|installment|in stock|availab/,
    "k.about":
      /من انتم|مين انتو|مين انتم|عنكم|عن الشركه|الشركه|نبذه|وكيل|about (you|the company|al)|company|who are you guys|official agent|filmbase|فيلم بيس|القواسمي|qawasmi/,
    "k.who":
      /مين انت(?![وم])|من انت(?![وم])|ما اسمك|شو اسمك|اسمك|who are you(?! guys)|your name|are you (a |an )?(robot|human|ai|real|bot)|روبوت|ذكاء اصطناعي/,
    "k.how": /كيفك|كيف حالك|كيف الحال|شو اخبارك|شلونك|how are you|how r u|how do you do/,
    "k.rec":
      /انصح|نصيح|رشح|مناسب|افضل|احسن|محتار|احتار|recommend|suggest|(^| )best|which one|not sure|help me choose|advise/,
    "k.catalog":
      /منتجات|شاشات|شاشه|حلول|عندكم|انواع|شو في|بتبيعو|products|displays?|screens?|solutions|catalog|what do you (offer|sell|have)/,
    "k.hello":
      /^(مرحبا|اهلا|هلا|السلام عليكم|سلام|هاي|صباح|مساء|يعطيك العافيه|hi( |$)|hello|hey|good (morning|evening|afternoon))/,
    "x.thanks": /شكرا|يسلمو|يعطيك|مشكور|thank|thx|مع السلامه|(^| )(باي|bye|goodbye)( |$)/,
    yes: /^(اه|ايوه|ايوا|نعم|اكيد|تمام|ماشي|طيب|اوكي|ok|okay|yes|yeah|yep|sure|please)( |$)/,
  };
  var ORDER_K = [
    "k.cmp",
    "k.pnlc",
    "k.heat",
    "k.pitch",
    "c.smartfilm",
    "c.smartglass",
    "c.doors",
    "c.ledfilm",
    "c.mediaglass",
    "c.flexfilm",
    "c.flying",
    "c.cyberpunk",
    "c.special",
    "c.mls",
    "u.car",
    "u.home",
    "u.privacy",
    "u.indoor",
    "u.glass",
    "u.outdoor",
    "u.event",
    "k.quote",
    "k.price",
    "k.design",
    "k.install",
    "k.maintain",
    "k.warranty",
    "k.power",
    "k.services",
    "k.consult",
    "k.human",
    "k.contact",
    "k.location",
    "k.order",
    "k.detail",
    "k.about",
    "k.who",
    "k.how",
  ];
  /* an answer that already covers another one silences it */
  var MUTE = {
    "k.cmp": ["c.smartfilm", "c.smartglass"],
    "k.pnlc": ["c.smartfilm", "k.power"],
    "k.heat": ["c.smartfilm", "u.outdoor"],
    "u.car": ["c.smartfilm"],
    "u.glass": ["u.outdoor", "c.ledfilm"],
    "u.privacy": ["u.indoor"],
    "k.quote": ["k.price", "k.order", "k.design"],
    "k.install": ["k.services"],
    "k.maintain": ["k.services"],
    "k.warranty": ["k.services"],
    "k.human": ["k.contact"],
    "k.consult": ["k.contact", "k.order"],
    "k.location": ["k.contact"],
    "k.who": ["k.about"],
    "c.flying": ["u.event"],
    "c.special": ["k.power"],
    "c.mls": ["k.pitch"],
    "c.ledfilm": ["k.pitch"],
  };
  var USE_CATS = {
    "u.car": ["smartfilm"],
    "u.home": ["smartfilm", "doors"],
    "u.privacy": ["smartfilm", "smartglass", "doors"],
    "u.indoor": ["mls"],
    "u.glass": ["ledfilm", "mediaglass"],
    "u.outdoor": ["cyberpunk", "mediaglass", "mls"],
    "u.event": ["mls", "flying"],
  };
  var USE_PICK = {
    "u.car": ["12"],
    "u.home": ["4", "24", "22"],
    "u.privacy": ["5", "23", "13"],
    "u.indoor": ["59", "60", "61"],
    "u.glass": ["28", "30", "35"],
    "u.outdoor": ["49", "36", "63"],
    "u.event": ["64", "48", "42"],
    "k.heat": ["7"],
    "k.pnlc": ["8"],
  };
  var QS = {
    price: ["كم الأسعار؟", "What are the prices?"],
    quote: ["كيف بطلب عرض سعر؟", "How do I request a quote?"],
    contact: ["كيف بتواصل معكم؟", "How can I contact you?"],
    location: ["وين موقعكم؟", "Where are you located?"],
    warranty: ["شو الضمان؟", "What is the warranty?"],
    install: ["كيف التركيب؟", "How does installation work?"],
    catalog: ["شو المنتجات اللي عندكم؟", "What products do you offer?"],
    design: ["كيف بصمّم شاشتي؟", "How do I design my display?"],
    cmp: ["شو الفرق بين الفيلم والزجاج الذكي؟", "Smart film or smart glass?"],
    pitch: ["شو يعني P4 و P10؟", "What does P4 or P10 mean?"],
    glass: ["بدي شاشة لواجهة محل زجاجية", "A display for a glass storefront"],
    privacy: ["بدي خصوصية للمكتب", "Privacy for my office"],
    outdoor: ["شاشة لواجهة مبنى", "A display for a building facade"],
    indoor: ["شاشة لقاعة اجتماعات", "A display for a meeting room"],
    event: ["شاشات للفعاليات", "Displays for events"],
    consult: ["بدي أحجز استشارة فنية", "Book a technical consultation"],
    services: ["شو خدماتكم؟", "What services do you offer?"],
    smartfilm: ["احكيلي عن الفيلم الذكي", "Tell me about smart film"],
    ledfilm: ["احكيلي عن LED فيلم الشفاف", "Tell me about transparent LED film"],
    flying: ["احكيلي عن الشاشات الطائرة", "Tell me about flying displays"],
    mls: ["احكيلي عن شاشات MLS", "Tell me about MLS displays"],
    human: ["بدي أحكي مع موظف", "Talk to a team member"],
  };
  var SUG = {
    "k.hello": ["catalog", "glass", "privacy", "quote"],
    "k.how": ["catalog", "quote", "contact"],
    "k.who": ["catalog", "services", "contact"],
    "k.price": ["quote", "design", "contact"],
    "k.quote": ["design", "contact", "location"],
    "k.design": ["quote", "pitch", "consult"],
    "k.services": ["install", "warranty", "consult"],
    "k.install": ["warranty", "quote", "consult"],
    "k.maintain": ["warranty", "contact"],
    "k.warranty": ["smartfilm", "quote", "install"],
    "k.contact": ["location", "quote", "consult"],
    "k.location": ["contact", "consult"],
    "k.order": ["quote", "contact"],
    "k.about": ["catalog", "services", "location"],
    "k.catalog": ["glass", "privacy", "outdoor", "indoor"],
    "k.rec": ["glass", "privacy", "outdoor", "indoor"],
    "k.heat": ["smartfilm", "warranty", "quote"],
    "k.cmp": ["smartfilm", "price", "quote"],
    "k.pnlc": ["smartfilm", "warranty", "quote"],
    "k.pitch": ["ledfilm", "mls", "design"],
    "k.power": ["warranty", "price", "quote"],
    "k.consult": ["contact", "location"],
    "k.human": ["location", "quote"],
    "k.detail": ["contact", "quote"],
    "k.fb": ["catalog", "quote", "warranty", "contact"],
    "k.fb2": ["contact", "location"],
    "k.off": ["catalog", "quote"],
    "x.thanks": ["catalog", "quote"],
    c: ["price", "warranty", "install", "quote"],
    "c.smartfilm": ["cmp", "warranty", "price", "quote"],
    "c.ledfilm": ["pitch", "install", "price", "quote"],
    "c.mls": ["pitch", "install", "price", "quote"],
    u: ["price", "install", "consult", "quote"],
  };
  function qChips(key, L) {
    var ids = SUG[key] || SUG[key.charAt(0)] || ["catalog", "quote", "contact"],
      i = L === "ar" ? 0 : 1;
    return chips(
      ids.map(function (x) {
        return QS[x][i];
      }),
      L,
    );
  }
  function lineHtml(key, L) {
    var s = esc((LINES[key] || {})[L] || "");
    if (K.phone)
      s = s.replace(
        /0778600200|077 860 0200/g,
        '<a href="tel:' +
          esc(K.phone.replace(/[^\d+]/g, "")) +
          '" dir="ltr">' +
          (L === "ar" ? "0778600200" : "077 860 0200") +
          "</a>",
      );
    return s;
  }
  function pInfo(p, L) {
    var s = p.src || {},
      ar = L === "ar",
      out = "<b>" + esc(p.name[L]) + "</b> — " + esc(p.desc[L]);
    (s.specs || []).slice(0, 5).forEach(function (x) {
      out += "\n• " + esc(ar ? x[0] : x[1]) + ': <span dir="auto">' + esc(String(x[2])) + "</span>";
    });
    return out;
  }
  K.products.forEach(function (p) {
    p.nn = SHB.norm(p.name.en);
  });
  function findNamed(n) {
    var hit = K.products.filter(function (p) {
      return p.nn && (" " + n + " ").indexOf(" " + p.nn + " ") > -1;
    });
    return hit.filter(function (p) {
      return !hit.some(function (o) {
        return o !== p && o.nn.length > p.nn.length && o.nn.indexOf(p.nn) > -1;
      });
    });
  }
  function localReply(q, L) {
    var n = SHB.norm(q),
      ar = L === "ar",
      P = K.products,
      keys = [],
      muted = {},
      ids = [],
      extra = "";
    var has = function (k) {
      return RX[k].test(n);
    };
    var done = function (ks, html, pid) {
      CTX.miss = 0;
      CTX.last = ks[0];
      CTX.ask = ks.indexOf("k.detail") > -1 || ks.indexOf("k.fb2") > -1 ? "contact" : null;
      return { h: html + qChips(ks[ks.length - 1], L), ids: pid || [], a: ks };
    };
    if (has("off")) return { h: lineHtml("k.off", L) + qChips("k.off", L), ids: [], a: ["k.off"] };
    /* a product called by its exact name: its sheet + the spoken overview of its family */
    var named = findNamed(n).slice(0, 2);
    if (named.length) {
      var c0 = named[0].src.category,
        vk =
          named[0].id === "7" ? "k.heat" : named[0].id === "8" ? "k.pnlc" : named[0].id === "12" ? "u.car" : "c." + c0;
      var h0 =
        named
          .map(function (p) {
            return pInfo(p, L);
          })
          .join("\n\n") +
        "\n\n" +
        lineHtml(vk, L);
      if (has("k.price") || has("k.quote")) {
        h0 += "\n\n" + lineHtml("k.price", L);
        return done(
          [vk, "k.price"],
          h0,
          named.map(function (p) {
            return p.id;
          }),
        );
      }
      return done(
        [vk],
        h0,
        named.map(function (p) {
          return p.id;
        }),
      );
    }
    ORDER_K.forEach(function (k) {
      if (has(k)) keys.push(k);
    });
    keys.forEach(function (k) {
      (MUTE[k] || []).forEach(function (m) {
        muted[m] = 1;
      });
    });
    keys = keys.filter(function (k) {
      return !muted[k];
    });
    /* a family or a use already answers "what do you have / what do you recommend" */
    if (!keys.length) {
      if (CTX.ask === "contact" && has("yes")) keys = ["k.contact"];
      else if (has("k.rec")) keys = ["k.rec"];
      else if (has("k.catalog")) keys = ["k.catalog"];
      else if (has("x.thanks")) keys = ["x.thanks"];
      else if (has("k.hello")) keys = ["k.hello"];
    }
    if (!keys.length) {
      CTX.miss = (CTX.miss || 0) + 1;
      var fk = CTX.miss >= 2 ? "k.fb2" : "k.fb";
      CTX.ask = fk === "k.fb2" ? "contact" : null;
      return { h: lineHtml(fk, L) + qChips(fk, L), ids: [], a: [fk] };
    }
    keys = keys.slice(0, 2);
    var html = keys
      .map(function (k) {
        var s = lineHtml(k, L);
        if (k.charAt(0) === "c") {
          var cat = k.slice(2),
            list = P.filter(function (p) {
              return p.src && p.src.category === cat;
            });
          s +=
            "\n" +
            list
              .slice(0, 6)
              .map(function (p) {
                return "• <b>" + esc(p.name[L]) + "</b> — " + esc(p.desc[L]);
              })
              .join("\n") +
            (list.length > 6
              ? "\n" +
                esc(
                  ar
                    ? "… و" + (list.length - 6) + " خيارات ثانية بقسم المنتجات."
                    : "… and " + (list.length - 6) + " more in the Products section.",
                )
              : "");
          list.slice(0, keys.length > 1 ? 2 : 3).forEach(function (p) {
            ids.push(p.id);
          });
        }
        (USE_PICK[k] || []).forEach(function (id) {
          ids.push(id);
        });
        return s;
      })
      .join("\n\n");
    return done(keys, html, ids);
  }

  function actsHtml(ids, L) {
    ids = ids
      .filter(function (id, i) {
        return ids.indexOf(id) === i && hasQuick(id);
      })
      .slice(0, 3);
    if (!ids.length) return "";
    var byId = {};
    K.products.forEach(function (p) {
      byId[p.id] = p;
    });
    return (
      '<div class="olh-acts">' +
      ids
        .map(function (id) {
          return (
            '<button type="button" class="olh-btn olh-btn--ol" data-olh-p="' +
            esc(id) +
            '">' +
            esc(T[L].view + ": " + byId[id].name[L]) +
            "</button>"
          );
        })
        .join("") +
      "</div>"
    );
  }
  function add(role, html, L, ids) {
    var d = document.createElement("div");
    d.className = "olh-m " + (role === "u" ? "olh-u" : "olh-b");
    d.dir = L === "ar" ? "rtl" : "ltr";
    d.lang = L;
    d.innerHTML = html + (ids ? actsHtml(ids, L) : "");
    log.appendChild(d);
    log.scrollTop = log.scrollHeight;
    return d;
  }
  log.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-olh-p]");
    if (b) openProduct(b.getAttribute("data-olh-p"));
  });
  log.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-olh-q]");
    if (b && !busy) send(b.getAttribute("data-olh-q"));
  });
  function render() {
    log.innerHTML = "";
    add("b", esc(T[lang].hi), lang);
    hist.forEach(function (h) {
      add(h.r, h.r === "u" ? esc(h.t) : h.local ? h.t : md(h.t), h.l, h.ids);
    });
  }
  function ui() {
    var t = T[lang];
    root.dir = lang === "ar" ? "rtl" : "ltr";
    $("olh-name").textContent = t.name;
    $("olh-sub").textContent = t.sub;
    inp.placeholder = t.ph;
    inp.dir = root.dir;
    $("olh-inl").textContent = t.in;
    $("olh-lang").textContent = t.lang;
    $("olh-lang").setAttribute("aria-label", lang === "ar" ? "English" : "العربية");
    $("olh-voice").textContent = voiceOn ? "🔊" : "🔇";
    $("olh-voice").setAttribute("aria-pressed", voiceOn ? "true" : "false");
    $("olh-voice").setAttribute("aria-label", voiceOn ? t.voiceOff : t.voiceOn);
    $("olh-clear").setAttribute("aria-label", t.clr);
    $("olh-min").setAttribute("aria-label", t.min);
    $("olh-mic").setAttribute("aria-label", t.mic);
    $("olh-send").setAttribute("aria-label", t.send);
    $("olh-launch").setAttribute("aria-label", t.open);
    cv.setAttribute("aria-label", t.open);
    $("olh-bask").textContent = t.ask;
    $("olh-bthx").textContent = t.thx;
    var qb = $("olh-quick");
    qb.innerHTML = "";
    t.q.forEach(function (x) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "olh-btn";
      b.textContent = x;
      b.onclick = function () {
        send(x);
      };
      qb.appendChild(b);
    });
  }
  function setOpen(o) {
    if (o) cancelBye();
    root.classList.toggle("is-open", o);
    if (o) {
      root.classList.remove("is-hidden");
      chatOpened();
      setTimeout(function () {
        if (!matchMedia("(max-width:640px)").matches) inp.focus();
      }, 250);
    } else stopSpeak();
  }
  function busyUi(b) {
    busy = b;
    typing.classList.toggle("is-on", b);
    $("olh-send").disabled = b;
    HB.think = b;
  }
  function rename(t) {
    return String(t);
  }

  /* ===== CELINE · speaks about a product while its 3D view is open ===== */
  /* OLH_GUIDE loaded from data/shams-dialogue.js */
  function xClear() {
    XG++;
    XT.forEach(clearTimeout);
    XT = [];
  }
  var XV = null;
  function xvox() {
    if (!XV) {
      try {
        XV = window.OLH_XVOX || {};
      } catch (e) {
        XV = {};
      }
    }
    return XV;
  }
  function playX(key, p, L) {
    var src = xvox()[key];
    if (!src || !voiceOn) return speakText(p, L);
    stopAudio();
    var g = spkGen;
    var isPath = /\.(mp3|wav|ogg|m4a|webp)(\?|$)/i.test(src) || src.indexOf("/") > -1;
    if (AC) {
      var getAb = isPath
        ? fetch(src).then(function (r) {
            if (!r.ok) throw 0;
            return r.arrayBuffer();
          })
        : Promise.resolve(b64buf(src));
      return getAb
        .then(function (ab) {
          if (g !== spkGen) return false;
          return decode(ab).then(function (buf) {
            if (g !== spkGen) return false;
            var s = AC.createBufferSource();
            s.buffer = buf;
            s.connect(analyser);
            SPK = { kind: "live", src: s, q: false };
            root.classList.add("is-talking");
            talkUi(true);
            s.onended = function () {
              if (g === spkGen) {
                SPK = null;
                root.classList.remove("is-talking");
                talkUi(false);
              }
              resDone && resDone(g === spkGen);
            };
            var resDone = null;
            return new Promise(function (res) {
              resDone = res;
              try {
                s.start();
              } catch (e) {
                SPK = null;
                res(false);
              }
            });
          });
        })
        .catch(function () {
          return speakText(p, L);
        });
    }
    return new Promise(function (res) {
      var a = new Audio(isPath ? src : "data:audio/mpeg;base64," + src);
      a.onended = function () {
        res(true);
      };
      a.onerror = function () {
        res(false);
      };
      a.play().catch(function () {
        res(false);
      });
    });
  }
  function explainProduct(id) {
    var P = (window.OLGA_PRODUCTS || []).filter(function (p) {
        return p.id === id;
      })[0],
      g = OLH_GUIDE[id];
    if (!P || !g) return;
    var L = lang === "en" ? "en" : "ar",
      G = g[L],
      B = OLH_LBL[L];
    if (!G || !B || !B.intro) return;
    var nm = P.name[L],
      sep = L === "ar" ? "، " : ", ";
    var parts = [
      B.intro.replace("{n}", nm).replace(/ ?🌿.*$/, "") + ". " + G.what,
      B.why + " " + G.why.join(sep) + ".",
      B.ben + " " + G.ben.join(sep) + ".",
      B.tip + ": " + G.tip,
    ];
    xClear();
    var my = XG;
    interacted = true;
    try {
      cancelBye();
    } catch (e) {}
    var gone =
      root.classList.contains("is-hidden") || root.classList.contains("is-leaving") || !!LEAVING || mode === "out";
    setOpen(false);
    root.classList.add("olh-over3d");
    var go = function () {
      if (my !== XG) return;
      stopNarration();
      var i = 0;
      var next = function () {
        if (my !== XG) return;
        if (i >= parts.length) {
          XT.push(
            setTimeout(function () {
              if (my === XG) {
                hideBubble();
                try {
                  gesture("rest");
                } catch (e) {}
              }
            }, 2500),
          );
          return;
        }
        var p = parts[i],
          t0 = Date.now(),
          ms = Math.max(3500, p.length * (L === "ar" ? 80 : 65));
        showBubble(p, 0, parts.length, i);
        i++;
        try {
          gesture(i === 1 ? "present" : i % 2 ? "open" : "talk", p);
        } catch (e) {}
        playX(id + "." + L + "." + (i - 1), p, L).then(function (ok) {
          if (my !== XG) return;
          var left = ok ? 400 : Math.max(300, ms - (Date.now() - t0));
          XT.push(setTimeout(next, left));
        });
      };
      next();
    };
    try {
      unlockAudio();
      if (AC && AC.state === "suspended") AC.resume();
    } catch (e) {}
    if (gone) {
      root.classList.remove("is-hidden");
      seen = {};
      enter();
      XT.push(setTimeout(go, reduced ? 50 : 1500));
    } else go();
  }
  window.OLH_explain = explainProduct;
  window.OLH_quiet = function () {
    if (!root.classList.contains("olh-over3d")) return;
    xClear();
    root.classList.remove("olh-over3d");
    stopNarration();
    stopSpeak();
    hideBubble();
  };
  function send(text) {
    text = String(text || "")
      .trim()
      .slice(0, 1000);
    if (!text || busy) return;
    interacted = true;
    var L = detect(text);
    hist.push({ r: "u", t: text, l: L });
    add("u", esc(text), L);
    inp.value = "";
    grow();
    busyUi(true);
    var msgs = hist.slice(-16).map(function (h) {
      return { role: h.r === "u" ? "user" : "assistant", content: h.r === "u" ? h.t : h.plain || h.t };
    });
    var ctl = window.AbortController ? new AbortController() : null,
      tm = setTimeout(function () {
        ctl && ctl.abort();
      }, 30000);
    var localAns = function () {
      var a;
      try {
        a = localReply(text, L);
      } catch (err) {
        a = { h: esc(L === "ar" ? "ممكن تعيد صياغة سؤالك؟" : "Could you rephrase that?"), ids: [], a: null };
      }
      var L2 = a.l || L;
      var plain = a.h
        .replace(/<div class="olh-acts">[\s\S]*?<\/div>/g, "")
        .replace(/<[^>]+>/g, "")
        .replace(/&#39;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&");
      hist.push({ r: "b", t: a.h, plain: plain, l: L2, ids: a.ids, local: true });
      add("b", a.h, L2, a.ids);
      speakReply(plain, L2, a.a);
    };
    var fin = function () {
      clearTimeout(tm);
      busyUi(false);
      hist = hist.slice(-30);
    };
    if (!OLH_API) {
      setTimeout(
        function () {
          localAns();
          fin();
        },
        reduced ? 120 : 520 + Math.random() * 380,
      );
      return;
    }
    fetch(OLH_API + "celine-chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: msgs, lang: L }),
      signal: ctl ? ctl.signal : undefined,
    })
      .then(function (r) {
        return r.ok ? r.json() : Promise.reject(r.status);
      })
      .then(function (d) {
        if (!d || !d.reply) throw 0;
        d.reply = rename(d.reply);
        var ids = findProducts(d.reply).map(function (p) {
          return p.id;
        });
        hist.push({ r: "b", t: d.reply, l: L, ids: ids });
        add("b", md(d.reply), L, ids);
        speakReply(d.reply, L, null);
      })
      .catch(localAns)
      .then(fin);
  }
  function grow() {
    inp.style.height = "auto";
    inp.style.height = Math.min(inp.scrollHeight, 110) + "px";
  }
  $("olh-form").addEventListener("submit", function (e) {
    e.preventDefault();
    send(inp.value);
  });
  inp.addEventListener("input", function () {
    grow();
    HB.listen = 1;
    HB.typeT = now();
  });
  inp.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      send(inp.value);
    }
  });
  $("olh-min").onclick = function () {
    setOpen(false);
  };
  $("olh-clear").onclick = function () {
    stopSpeak();
    hist = [];
    render();
  };
  $("olh-lang").onclick = function () {
    lang = lang === "ar" ? "en" : "ar";
    ui();
    render();
  };
  $("olh-voice").onclick = function () {
    voiceOn = !voiceOn;
    if (!voiceOn) stopSpeak();
    try {
      sessionStorage.setItem("olh-voice", voiceOn ? "1" : "0");
    } catch (e) {}
    ui();
  };
  $("olh-launch").onclick = function () {
    root.classList.remove("is-hidden");
    seen = {};
    enter();
    setTimeout(
      function () {
        setOpen(true);
      },
      reduced ? 50 : 2700,
    );
  };
  /* "thank you": Celine says her goodbye, holds it for a breath, then leaves through the olive trees.
   Opening the chat while she is still talking means the visitor changed her mind, so she stays. */
  var BYE = null,
    BYE_HOLD = 450;
  function byeLeave(tok) {
    if (BYE !== tok) return;
    clearTimeout(tok.safety);
    clearTimeout(tok.hold);
    clearInterval(tok.wait);
    BYE = null;
    leave(function () {
      root.classList.add("is-hidden");
      bubble.classList.remove("is-bye");
    });
  }
  function cancelBye() {
    if (!BYE) return;
    clearTimeout(BYE.safety);
    clearTimeout(BYE.hold);
    clearInterval(BYE.wait);
    BYE = null;
    bubble.classList.remove("is-bye");
  }
  function farewell() {
    if (BYE || LEAVING || mode === "out" || root.classList.contains("is-hidden")) return;
    tourOff = true;
    try {
      sessionStorage.setItem("olh-tour", "0");
    } catch (e) {}
    interacted = true;
    unlockAudio();
    if (root.classList.contains("is-open")) setOpen(false);
    var tok = {};
    BYE = tok;
    bubble.classList.add("is-bye");
    if (mode === "in") {
      tok.wait = setInterval(function () {
        if (BYE !== tok || mode !== "in") {
          clearInterval(tok.wait);
          sayBye(tok);
        }
      }, 60);
      return;
    }
    sayBye(tok);
  }
  function sayBye(tok) {
    if (BYE !== tok) return;
    if (mode !== "on" || !LINES["x.thanks"]) {
      byeLeave(tok);
      return;
    }
    var d = clipDur("x.thanks", lang) || 3.4;
    tok.safety = setTimeout(
      function () {
        byeLeave(tok);
      },
      (d + 6) * 1000,
    );
    narrate([{ id: "x.thanks", g: LINES["x.thanks"].g || "wave" }], null, function () {
      tok.hold = setTimeout(
        function () {
          byeLeave(tok);
        },
        Math.max(BYE_HOLD, CVID && VON ? CVID.left("bye") * 1000 : 0),
      );
    });
  }
  function toggleFromGuide() {
    if (LEAVING || mode === "out") return;
    interacted = true;
    setOpen(!root.classList.contains("is-open"));
  }
  /* Celine now stands over the banner from the first second, so a tap on the empty space around her
   reaches whatever is underneath (banner buttons, arrows, links) instead of being swallowed */
  function passThrough(ev) {
    var g = $("olh-guide"),
      pr = root.style.pointerEvents,
      pg = g.style.pointerEvents,
      pc = cv.style.pointerEvents;
    root.style.pointerEvents = g.style.pointerEvents = cv.style.pointerEvents = "none";
    var t = document.elementFromPoint(ev.clientX, ev.clientY);
    root.style.pointerEvents = pr;
    g.style.pointerEvents = pg;
    cv.style.pointerEvents = pc;
    if (!t || root.contains(t)) return;
    var a = t.closest("a,button,label,input,select,textarea,[role=button],[tabindex]") || t;
    if (a.focus && a !== t)
      try {
        a.focus({ preventScroll: true });
      } catch (_) {}
    if (a.click) a.click();
  }
  cv.addEventListener("click", function (ev) {
    if (hitHala(ev)) toggleFromGuide();
    else passThrough(ev);
  });
  cv.addEventListener("pointermove", function (ev) {
    if (ev.pointerType === "mouse") cv.style.cursor = hitHala(ev) ? "pointer" : "default";
  });
  cv.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleFromGuide();
    }
  });
  $("olh-bask").onclick = function () {
    interacted = true;
    setOpen(true);
  };
  $("olh-bthx").onclick = function (e) {
    e.stopPropagation();
    farewell();
  };
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && root.classList.contains("is-open")) setOpen(false);
  });

  /* follow the store's language switch */
  new MutationObserver(function () {
    var l = curLang();
    if (l !== lang) {
      lang = l;
      ui();
      render();
      spkUi();
      if (NQ.active) {
        var it = NQ.items,
          i = NQ.i,
          s = NQ.sec;
        stopNarration();
        NQ.items = it;
        NQ.i = i;
        NQ.sec = s;
        NQ.active = true;
        nextLine();
      }
    }
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });

  /* microphone (speech recognition) */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition,
    rec = null;
  if (!SR) $("olh-mic").style.display = "none";
  $("olh-mic").onclick = function () {
    if (!SR) return;
    interacted = true;
    if (rec) {
      rec.stop();
      return;
    }
    stopSpeak();
    rec = new SR();
    rec.lang = lang === "ar" ? "ar-JO" : "en-US";
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    var fin = "";
    rec.onresult = function (e) {
      var s = "";
      for (var i = 0; i < e.results.length; i++) {
        s += e.results[i][0].transcript;
        if (e.results[i].isFinal) fin = s;
      }
      inp.value = s;
      grow();
    };
    rec.onend = function () {
      $("olh-mic").classList.remove("is-on");
      rec = null;
      if (fin.trim()) send(fin);
    };
    rec.onerror = function () {
      $("olh-mic").classList.remove("is-on");
      rec = null;
    };
    $("olh-mic").classList.add("is-on");
    HB.listen = 1;
    try {
      rec.start();
    } catch (e) {
      rec = null;
      $("olh-mic").classList.remove("is-on");
    }
  };

  /* =====================================================================================
   CELINE LIVE · guided tour + voice + lip-sync engine
   - Every section has its own spoken explanation (recorded voice, Arabic & English).
   - Lips follow the real sound: each recording carries a per-frame mouth track
     (jaw opening + lip spreading/rounding) measured from the audio itself.
   - Gestures (wave, open arms, present, count, talk) are timed to the speech beats,
     the head nods on stressed syllables, eyebrows lift on questions, eyes blink.
   - Browsers only allow sound after the visitor's first tap: until then Celine shows
     the words and gestures silently, then replays the current sentence aloud.
   ===================================================================================== */
  var VOX = null;
  function vox() {
    if (VOX === null) {
      try {
        VOX = window.OLH_VOX || {};
        window.OLH_VOX = null;
      } catch (e) {
        VOX = {};
      }
    }
    return VOX;
  }
  function hasClip(id, L) {
    return !!vox()[id + "." + L];
  }
  function clipDur(id, L) {
    var v = vox()[id + "." + L];
    return v ? v.d : 0;
  }
  var B36 = "0123456789abcdefghijklmnopqrstuvwxyz",
    TRK = {};
  function trk(s) {
    if (TRK[s]) return TRK[s];
    var a = new Float32Array(s.length);
    for (var i = 0; i < s.length; i++) a[i] = B36.indexOf(s.charAt(i)) / 35;
    TRK[s] = a;
    return a;
  }
  function now() {
    return performance.now() / 1000;
  }

  /* ---------- audio ---------- */
  var AC = null,
    master = null,
    analyser = null,
    abuf = null,
    fbuf = null,
    unlocked = false,
    BUF = {},
    ttsFail = 0;
  function unlockAudio() {
    var C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    if (!AC) {
      try {
        AC = new C();
        master = AC.createGain();
        analyser = AC.createAnalyser();
        analyser.fftSize = 1024;
        analyser.connect(master);
        master.connect(AC.destination);
      } catch (e) {
        AC = null;
        return;
      }
    }
    if (AC.state === "suspended") {
      try {
        AC.resume();
      } catch (e) {}
    }
    if (!unlocked) {
      unlocked = true;
      try {
        var b = AC.createBuffer(1, 1, 22050),
          s = AC.createBufferSource();
        s.buffer = b;
        s.connect(AC.destination);
        s.start(0);
      } catch (e) {}
    }
  }
  function b64buf(b) {
    var bin = atob(b),
      u = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u.buffer;
  }
  function decode(ab) {
    return new Promise(function (res, rej) {
      try {
        var p = AC.decodeAudioData(ab, res, rej);
        if (p && p.then) p.then(res, rej);
      } catch (e) {
        rej(e);
      }
    });
  }
  function getBuf(key) {
    if (BUF[key]) return BUF[key];
    var v = vox()[key];
    BUF[key] =
      v && v.src
        ? fetch(v.src)
            .then(function (r) {
              if (!r.ok) throw 0;
              return r.arrayBuffer();
            })
            .then(decode)
        : decode(b64buf(v.a));
    BUF[key].catch(function () {
      delete BUF[key];
    });
    return BUF[key];
  }
  function preload(id, L) {
    if (AC && hasClip(id, L)) getBuf(id + "." + L);
  }

  /* SPK = what Celine is saying right now (drives lips, beats, head and gestures) */
  var SPK = null,
    spkGen = 0;
  function audioLag() {
    return AC ? (AC.outputLatency || 0) + (AC.baseLatency || 0) * 0.5 : 0;
  }
  function stopAudio() {
    spkGen++;
    if (SPK && SPK.src) {
      try {
        SPK.src.onended = null;
        SPK.src.stop();
      } catch (e) {}
    }
    try {
      window.speechSynthesis && speechSynthesis.cancel();
    } catch (e) {}
    SPK = null;
    root.classList.remove("is-talking");
    talkUi(false);
  }
  /* play one recorded line; resolves true when finished, false if interrupted/failed */
  function playClip(id, L) {
    var key = id + "." + L,
      v = vox()[key];
    if (!v || !AC) return Promise.resolve(false);
    stopAudio();
    var g = spkGen;
    if (AC.state === "suspended") {
      try {
        AC.resume();
      } catch (e) {}
    }
    return getBuf(key).then(
      function (buf) {
        if (g !== spkGen) return false;
        return new Promise(function (res) {
          var src = AC.createBufferSource();
          src.buffer = buf;
          src.connect(analyser);
          var t0 = AC.currentTime + 0.06;
          SPK = {
            kind: "clip",
            src: src,
            t0: t0,
            dur: buf.duration,
            O: trk(v.o),
            W: trk(v.w),
            B: v.b || [],
            bi: 0,
            q: /[?؟]/.test((LINES[id] || {})[L] || ""),
          };
          root.classList.add("is-talking");
          talkUi(true);
          src.onended = function () {
            if (g === spkGen) {
              SPK = null;
              root.classList.remove("is-talking");
              talkUi(false);
            }
            res(g === spkGen);
          };
          try {
            src.start(t0);
          } catch (e) {
            SPK = null;
            res(false);
          }
        });
      },
      function () {
        return false;
      },
    );
  }

  /* ---------- mouth shape for the current moment: {o: jaw 0..1, w: 0 round … .5 … 1 wide} ---------- */
  var VIS_AR = {
    ا: [0.85, 0.5],
    آ: [0.9, 0.5],
    ى: [0.8, 0.5],
    أ: [0.7, 0.5],
    إ: [0.55, 0.65],
    ع: [0.7, 0.5],
    ه: [0.55, 0.5],
    ح: [0.6, 0.5],
    ة: [0.5, 0.55],
    ء: [0.4, 0.5],
    و: [0.45, 0.12],
    ؤ: [0.45, 0.15],
    ي: [0.35, 0.85],
    ئ: [0.35, 0.8],
    م: [0, 0.45],
    ب: [0, 0.45],
    ف: [0.12, 0.6],
    س: [0.22, 0.78],
    ص: [0.25, 0.72],
    ش: [0.25, 0.62],
    ز: [0.22, 0.78],
    ث: [0.2, 0.7],
    ذ: [0.2, 0.7],
    ت: [0.3, 0.7],
    د: [0.32, 0.62],
    ط: [0.35, 0.55],
    ظ: [0.3, 0.55],
    ن: [0.3, 0.6],
    ل: [0.38, 0.6],
    ر: [0.4, 0.55],
    ك: [0.45, 0.55],
    ق: [0.45, 0.5],
    غ: [0.5, 0.5],
    خ: [0.5, 0.5],
    ج: [0.35, 0.55],
  };
  var VIS_EN = {
    a: [0.85, 0.55],
    e: [0.55, 0.78],
    i: [0.4, 0.85],
    o: [0.62, 0.18],
    u: [0.45, 0.12],
    y: [0.4, 0.8],
    w: [0.3, 0.1],
    m: [0, 0.45],
    b: [0, 0.45],
    p: [0, 0.45],
    f: [0.12, 0.62],
    v: [0.12, 0.62],
    s: [0.22, 0.8],
    z: [0.22, 0.8],
    t: [0.3, 0.7],
    d: [0.32, 0.65],
    n: [0.3, 0.62],
    l: [0.38, 0.6],
    r: [0.4, 0.4],
    k: [0.45, 0.55],
    g: [0.45, 0.55],
    c: [0.3, 0.7],
    j: [0.35, 0.5],
    h: [0.5, 0.5],
    q: [0.4, 0.3],
    x: [0.3, 0.7],
  };
  function visOf(ch, L) {
    if (!ch) return [0, 0.5];
    var v =
      (L === "ar" ? VIS_AR[ch] : VIS_EN[ch.toLowerCase()]) || (L === "ar" ? VIS_EN[ch.toLowerCase()] : VIS_AR[ch]);
    return v || (/\s|[.,،!?؟:;]/.test(ch) ? [0, 0.5] : [0.3, 0.55]);
  }
  function mouthNow() {
    var S = SPK;
    if (!S) return null;
    if (S.kind === "clip") {
      var t = AC.currentTime - S.t0 - audioLag() + 0.035;
      if (t < 0) return { o: 0, w: 0.5 };
      var x = t * 50,
        i = Math.floor(x),
        fr = x - i,
        O = S.O,
        W = S.W;
      if (i >= O.length - 1) return { o: 0, w: 0.5 };
      while (S.bi < S.B.length && S.B[S.bi] <= i) {
        beat(0.8 + 0.2 * (O[S.B[S.bi]] || 0));
        S.bi++;
      }
      return { o: O[i] + (O[i + 1] - O[i]) * fr, w: W[i] + (W[i + 1] - W[i]) * fr };
    }
    if (S.kind === "live") {
      if (!abuf) abuf = new Uint8Array(analyser.fftSize);
      if (!fbuf) fbuf = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteTimeDomainData(abuf);
      var s = 0;
      for (var k = 0; k < abuf.length; k++) {
        var v = (abuf[k] - 128) / 128;
        s += v * v;
      }
      var o = Math.min(1, Math.sqrt(s / abuf.length) * 5.5);
      analyser.getByteFrequencyData(fbuf);
      var bw = AC.sampleRate / analyser.fftSize,
        num = 0,
        den = 0;
      for (var j = 2; j < fbuf.length && j * bw < 6000; j++) {
        num += j * bw * fbuf[j];
        den += fbuf[j];
      }
      var c = den ? num / den : 1500,
        w = 0.5 + 0.45 * cl((c - 1500) / 1800, 0, 1) - 0.4 * cl((1100 - c) / 600, 0, 1);
      if (o - (S.po || 0) > 0.22 && now() - (S.pb || 0) > 0.28) {
        beat(0.8);
        S.pb = now();
      }
      S.po = o;
      return { o: o, w: o > 0.08 ? w : 0.5 };
    }
    if (S.kind === "syn") {
      if (!S.on) return { o: 0, w: 0.5 };
      var tt = now(),
        dt = tt - (S.lt || tt);
      S.lt = tt;
      S.cp += dt * S.cps;
      var ch = S.text.charAt(Math.floor(S.cp));
      var vv = visOf(ch, S.L),
        syl = 0.62 + 0.38 * Math.abs(Math.sin(S.cp * Math.PI * 0.9));
      return { o: vv[0] * syl, w: vv[1] };
    }
    return null;
  }

  /* browser voice (used for live chat answers that have no recording) */
  /* v34 · female-only device voice. Celine must never speak with a male voice:
   known male voices are blocked, and if no female voice exists on the device she stays silent (text only). */
  var OLH_MALE =
    /\b(male|man|maged|majed|tarik|tariq|naayf|hamed|shakir|fahed|omar|bassel|moaz|hamdan|rami|taim|saleh|daniel|david|mark|george|guy|james|ryan|thomas|oliver|fred|alex|aaron|arthur|gordon|reed|rocko|ralph|albert|bruce|junior|eddy|grandpa|ravi|rishi|liam|brian|eric|christopher|roger|steffan|andrew|davis|jason|tony|guy)\b/i;
  var OLH_FEMALE =
    /female|woman|zira|hoda|salma|laila|layla|mariam|maryam|amira|zariyah|fatima|amany|amina|iman|reem|rana|sana|noura|mouna|salwa|sabah|samantha|serena|karen|moira|tessa|fiona|victoria|kate|susan|hazel|libby|sonia|maisie|emma|aria|jenny|ava|allison|catherine|natasha|clara|sara|nicky|martha|shelley|sandy|flo|kathy|ar-xa-standard-a|ar-xa-wavenet-a|ar-xa-standard-d|ar-xa-wavenet-d/i;
  function pickVoice(L) {
    if (!window.speechSynthesis) return null;
    var vs = speechSynthesis.getVoices().filter(function (v) {
      return v.lang && v.lang.toLowerCase().indexOf(L) === 0 && !OLH_MALE.test(v.name);
    });
    var f = vs.filter(function (v) {
      return OLH_FEMALE.test(v.name);
    });
    if (f.length)
      return (
        f.filter(function (v) {
          return /natural|neural|enhanced|premium|online/i.test(v.name);
        })[0] || f[0]
      );
    /* Google's built-in Arabic / English (UK female) voices are female; anything else unknown is refused */
    return (
      vs.filter(function (v) {
        return /^Google (العربية|UK English Female|US English)$/i.test(v.name);
      })[0] || null
    );
  }
  try {
    window.speechSynthesis && speechSynthesis.getVoices();
    window.speechSynthesis &&
      speechSynthesis.addEventListener &&
      speechSynthesis.addEventListener("voiceschanged", function () {});
  } catch (e) {}
  function browserSpeak(s, L, g) {
    return new Promise(function (res) {
      if (!window.speechSynthesis || !window.SpeechSynthesisUtterance || !pickVoice(L)) return res(false);
      var u = new SpeechSynthesisUtterance(s);
      u.lang = L === "ar" ? "ar-SA" : "en-GB";
      u.rate = L === "ar" ? 0.95 : 1;
      u.pitch = 1.12;
      u.voice = pickVoice(L);
      if (!u.voice) return res(false);
      var S = { kind: "syn", text: s, L: L, cp: 0, cps: L === "ar" ? 12.5 : 14.5, on: false, q: /[?؟]/.test(s) };
      u.onstart = function () {
        if (g !== spkGen) return;
        S.on = true;
        S.lt = now();
        SPK = S;
        root.classList.add("is-talking");
        talkUi(true);
      };
      u.onboundary = function (e) {
        if (g !== spkGen) return;
        if (typeof e.charIndex === "number") {
          S.cp = e.charIndex;
        }
        beat(0.75);
      };
      u.onend = u.onerror = function () {
        if (g === spkGen && SPK === S) {
          SPK = null;
          root.classList.remove("is-talking");
          talkUi(false);
        }
        res(g === spkGen);
      };
      try {
        speechSynthesis.speak(u);
      } catch (e) {
        res(false);
      }
    });
  }
  /* natural cloud voice (OLH_API) with live acoustic lip-sync; browser voice as fallback */
  function speakText(text, L) {
    var s = speakable(text);
    if (!s || !voiceOn || !interacted) return Promise.resolve(false);
    stopAudio();
    var g = spkGen;
    unlockAudio();
    if (false) {
      return fetch(OLH_API + "celine-tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: s, lang: L }),
      })
        .then(function (r) {
          if (!r.ok) throw r.status;
          return r.arrayBuffer();
        })
        .then(decode)
        .then(function (buf) {
          if (g !== spkGen) return false;
          ttsFail = 0;
          return new Promise(function (res) {
            var src = AC.createBufferSource();
            src.buffer = buf;
            src.connect(analyser);
            SPK = { kind: "live", src: src, q: /[?؟]/.test(s) };
            root.classList.add("is-talking");
            talkUi(true);
            src.onended = function () {
              if (g === spkGen) {
                SPK = null;
                root.classList.remove("is-talking");
                talkUi(false);
              }
              res(g === spkGen);
            };
            src.start();
          });
        })
        .catch(function () {
          ttsFail++;
          return g === spkGen ? browserSpeak(s, L, g) : false;
        });
    }
    return browserSpeak(s, L, g);
  }
  function speakable(t) {
    return String(t)
      .replace(/<[^>]+>/g, " ")
      .replace(/https?:\/\/\S+/g, "")
      .replace(/[•*#_]/g, " ")
      .replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F]/gu, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 560);
  }
  function canVoice() {
    return voiceOn && interacted && !!AC;
  }

  /* ---------- bubble ---------- */
  var bT = 0,
    dots = $("olh-dots"),
    spk = $("olh-bspk");
  function hilite(t) {
    return esc(t).replace(
      /(^|[^\u0621-\u064A\u0671-\u06D3])(سيلين|Celine)(?![\u0621-\u064A\u0671-\u06D3A-Za-z])/,
      "$1<b>$2</b>",
    );
  }
  function showBubble(text, ms, n, i) {
    if (!guideReady) {
      pendingB = [text, ms, n, i];
      return;
    }
    var bt = $("olh-btext");
    bt.innerHTML = hilite(text);
    bt.dir = lang === "ar" ? "rtl" : "ltr";
    dots.innerHTML = "";
    if (n > 1) {
      for (var k = 0; k < n; k++) {
        var d = document.createElement("i");
        if (k < i) d.className = "is-done";
        if (k === i) d.className = "is-on";
        dots.appendChild(d);
      }
    }
    bubble.classList.remove("is-pop");
    void bubble.offsetWidth;
    bubble.classList.add("is-on", "is-pop");
    spkUi();
    clearTimeout(bT);
    if (ms) bT = setTimeout(hideBubble, ms);
  }
  function hideBubble() {
    pendingB = null;
    clearTimeout(bT);
    bubble.classList.remove("is-on");
  }
  function spkUi() {
    var t = T[lang];
    spk.classList.toggle("is-locked", !interacted);
    spk.classList.toggle("is-muted", interacted && !voiceOn);
    spk.innerHTML = !interacted
      ? '<span class="olh-ico">🔊</span><span>' + esc(t.hear) + "</span>"
      : voiceOn
        ? '<span class="olh-ico">🔊</span><span class="olh-eq"><i></i><i></i><i></i><i></i><i></i></span>'
        : '<span class="olh-ico">🔇</span>';
    spk.setAttribute("aria-label", !interacted ? t.hear : voiceOn ? t.voiceOff : t.voiceOn);
  }
  function talkUi(on) {
    bubble.classList.toggle("is-talking", !!on);
  }
  spk.onclick = function (e) {
    e.stopPropagation();
    if (!interacted) {
      interacted = true;
      unlockAudio();
      spkUi();
      restartLine();
      return;
    }
    voiceOn = !voiceOn;
    try {
      sessionStorage.setItem("olh-voice", voiceOn ? "1" : "0");
    } catch (err) {}
    ui();
    spkUi();
    if (!voiceOn) stopAudio();
    else restartLine();
  };

  /* ---------- narration queue (one section = a few sentences) ---------- */
  var NQ = { items: [], i: 0, gen: 0, timer: 0, sec: null, active: false, silent: false };
  function lineText(it) {
    return it.text || (LINES[it.id] || {})[lang] || "";
  }
  function narrate(items, sec, done) {
    stopNarration();
    NQ.items = items;
    NQ.i = 0;
    NQ.sec = sec || null;
    NQ.done = done || null;
    NQ.active = true;
    nextLine();
  }
  function stopNarration() {
    NQ.gen++;
    clearTimeout(NQ.timer);
    NQ.active = false;
    NQ.sec = null;
    stopAudio();
  }
  function restartLine() {
    if (!NQ.active) return;
    NQ.gen++;
    clearTimeout(NQ.timer);
    nextLine();
  }
  function nextLine() {
    var g = ++NQ.gen;
    clearTimeout(NQ.timer);
    if (NQ.i >= NQ.items.length) {
      var dn = NQ.done;
      NQ.done = null;
      NQ.active = false;
      NQ.sec = null;
      if (dn) {
        dn();
        return;
      }
      gesture("rest");
      bT = setTimeout(hideBubble, 4200);
      return;
    }
    var it = NQ.items[NQ.i],
      L = lang,
      txt = lineText(it),
      info = LINES[it.id] || {};
    showBubble(txt, 0, NQ.items.length, NQ.i);
    gesture(info.g || it.g || "open", txt);
    if (Math.random() < 0.5) blinkNow();
    var nx = NQ.items[NQ.i + 1];
    if (nx) preload(nx.id, L);
    var done = function () {
      if (g !== NQ.gen) return;
      NQ.i++;
      NQ.timer = setTimeout(nextLine, 420);
    };
    if (canVoice() && hasClip(it.id, L)) {
      NQ.silent = false;
      playClip(it.id, L).then(function (ok) {
        if (g !== NQ.gen) return;
        if (ok) done();
        else silentLine(g, it, L, txt);
      });
    } else if (canVoice()) {
      NQ.silent = false;
      speakText(txt, L).then(function (ok) {
        if (g !== NQ.gen) return;
        if (ok) done();
        else silentLine(g, it, L, txt);
      });
    } else silentLine(g, it, L, txt);
  }
  function silentLine(g, it, L, txt) {
    NQ.silent = true;
    var d = clipDur(it.id, L) || Math.max(2.4, txt.length / (L === "ar" ? 13 : 15));
    NQ.timer = setTimeout(
      function () {
        if (g !== NQ.gen) return;
        NQ.i++;
        nextLine();
      },
      (d + 1.1) * 1000,
    );
  }
  function say(id, g) {
    if (!LINES[id]) return;
    narrate([{ id: id, g: g }], null);
  }

  /* ---------- section tour ---------- */
  var seen = {},
    secRatio = {},
    curSec = null,
    secT = 0,
    visits = 0;
  try {
    visits = +localStorage.getItem("olh-visits") || 0;
    localStorage.setItem("olh-visits", String(visits + 1));
  } catch (e) {}
  function tourItems(id) {
    var arr = (TOUR[id] || []).map(function (x, i) {
      return { id: "t." + id + "." + i, g: x.g };
    });
    if (id === "home" && visits > 0 && arr.length) arr[0] = { id: "x.back", g: "wave" };
    return arr;
  }
  function guideFree() {
    return (
      !PX.on &&
      mode === "on" &&
      !root.classList.contains("olh-over3d") &&
      !tourOff &&
      !root.classList.contains("is-open") &&
      !root.classList.contains("is-hidden")
    );
  }
  function pickSection() {
    var best = null,
      bv = 0.18;
    ORDER.forEach(function (id) {
      var r = secRatio[id] || 0;
      if (r > bv) {
        bv = r;
        best = id;
      }
    });
    return best;
  }
  function onSectionChange() {
    var id = pickSection();
    if (!id || id === curSec) return;
    curSec = id;
    clearTimeout(secT);
    secT = setTimeout(function () {
      if (curSec !== id || seen[id] || !guideFree() || !TOUR[id]) return;
      seen[id] = 1;
      narrate(tourItems(id), id);
    }, 650);
  }
  if (window.IntersectionObserver) {
    var sio = new IntersectionObserver(
      function (es) {
        es.forEach(function (e) {
          var vh = window.innerHeight || 800,
            r = e.intersectionRect.height / Math.min(vh, e.boundingClientRect.height || vh);
          secRatio[e.target.id] = e.isIntersecting ? r : 0;
        });
        onSectionChange();
      },
      { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1] },
    );
    ORDER.forEach(function (id) {
      var el = document.getElementById(id);
      if (el) sio.observe(el);
    });
  }
  function tourKick() {
    if (!guideFree()) return;
    curSec = null;
    onSectionChange();
  }

  /* interaction unlocks the voice; the sentence on screen is then replayed aloud */
  function firstTouch(e) {
    if (!interacted && e && e.target && e.target.closest && e.target.closest("#olh-bspk")) return;
    var was = interacted;
    interacted = true;
    unlockAudio();
    if (was) return;
    var f = function () {
      spkUi();
      if (!BYE && NQ.active && NQ.silent && voiceOn) restartLine();
    };
    var inRow = e && e.type !== "keydown" && e.target && e.target.closest && e.target.closest("#olh-bubble .olh-row");
    if (!inRow) {
      f();
      return;
    }
    var ran = false,
      once = function () {
        if (ran) return;
        ran = true;
        window.removeEventListener("click", once);
        clearTimeout(tm);
        f();
      },
      tm = setTimeout(once, 900);
    window.addEventListener("click", once);
  }
  ["pointerdown", "keydown", "touchend"].forEach(function (ev) {
    window.addEventListener(ev, firstTouch, { passive: true });
  });

  /* reactions: adding to the bag, opening a product */
  var addN = 0;
  document.addEventListener(
    "click",
    function (e) {
      var t = e.target.closest && e.target.closest("[data-add]");
      if (!t || root.contains(t)) return;
      if (mode !== "on" || root.classList.contains("is-hidden")) return;
      HB.joy = 1;
      beat(1);
      if (!NQ.active && !PX.on && !root.classList.contains("is-open")) {
        var id = addN++ % 2 ? "x.add2" : "x.add1";
        say(id, LINES[id].g);
      }
    },
    true,
  );
  /* glances: she follows the visitor's pointer for a moment */
  var PTR = { x: 0, y: 0, t: -9 };
  window.addEventListener(
    "pointermove",
    function (e) {
      PTR.x = e.clientX;
      PTR.y = e.clientY;
      PTR.t = now();
    },
    { passive: true },
  );
  window.addEventListener(
    "scroll",
    function () {
      HB.scrollT = now();
    },
    { passive: true },
  );

  /* ---------- gestures ---------- */
  var HB = {
    look: 0,
    lookV: 0,
    nod: 0,
    nodV: 0,
    tilt: 0,
    tiltV: 0,
    think: false,
    listen: 0,
    joy: 0,
    brow: 0,
    scrollT: -9,
    typeT: -9,
  };
  var BEAT = { v: 0, n: 0 };
  function beat(s) {
    var tn = now();
    BEAT.v = Math.max(BEAT.v, s * 0.85);
    BEAT.n++;
    if ((SPK || HB.listen) && tn - (BEAT.lt || 0) > 0.26) {
      BEAT.lt = tn;
      HB.nodV += 1.15 * s;
    }
  }
  var GS = { name: "rest", t0: 0, q: false },
    RIG = { w: 0 };
  /* NEU = the "hands low" pose; Celine only swaps between her rest photo and the rig while her hands are here */
  var NEU = { phi: 0.5, lift: -0.62, ht: 0.12 },
    LIFT_MIN = -0.74,
    LIFT_MAX = 0.34;
  function armState() {
    return { phi: NEU.phi, lift: NEU.lift, ht: NEU.ht, vp: 0, vl: 0, vh: 0, o: 0 };
  }
  var AR = { L: armState(), R: armState() },
    TV = { k: 0, t: 0 };
  function gesture(name, txt) {
    GS.name = name;
    GS.t0 = now();
    GS.q = /[?؟]/.test(txt || "");
    if (GS.q) HB.brow = 1;
    PS.q = planFor(name);
    PS.until = 0;
  }
  /* which hand points toward the page content: the one nearest the screen centre */
  function contentSide() {
    var r = cv.getBoundingClientRect();
    return r.left + r.width / 2 > (window.innerWidth || 1000) / 2 ? "L" : "R";
  }
  function lookToContent() {
    return contentSide() === "L" ? -1 : 1;
  }
  function P(l, phi, ht) {
    return { lift: l, phi: phi, ht: ht, o: 0 };
  }
  /* ---------- natural gestures ----------
   Celine moves between real hand poses the way a person explains something: palms open, a hand on her heart,
   presenting toward the page, a raised finger, fingertips together, hands at rest. One pose is held for
   1.5-3 s, strong words in her voice move her on a little sooner, and she never repeats the last two poses. */
  var PS = {
    prev: "clasp",
    cur: "clasp",
    k: 1,
    w: 1,
    tk: 1,
    D: { L: 0, R: 0 },
    pk: { L: 1, R: 1 },
    lo: 0.3,
    hi: 0.7,
    sp: 1,
    rel: 1,
    then: null,
    amp: 0.12,
    until: 0,
    q: [],
    last: [],
    bob: 0,
    wa: 0,
    ws: "R",
    ts: 0,
    idleT: 0,
    C: null,
  };
  function OS(c) {
    return c === "L" ? "R" : "L";
  }
  function planFor(n) {
    var C = contentSide(),
      O = OS(C);
    switch (n) {
      case "wave":
        return [
          ["wave" + C, 2.2],
          ["heart" + C, 1.6],
        ];
      case "present":
        return [
          ["present" + C, 2.4],
          ["explain" + C, 1.7],
        ];
      case "count":
        return [
          ["point" + C, 1.8],
          ["palmsup", 1.5],
        ];
      case "open":
        return [
          ["palmsup", 1.9],
          ["explain" + O, 1.6],
        ];
      case "joy":
        return [
          ["heart" + C, 1.7],
          ["palmsup", 1.4],
        ];
      case "talk":
        return [];
      default:
        return [["clasp", 0.6]];
    }
  }
  var TALK = [
    ["palmsup", 3],
    ["steeple", 2],
    ["explainL", 2.4],
    ["explainR", 2.4],
    ["heart*", 1.1],
    ["heart#", 0.7],
    ["present*", 1.6],
    ["point*", 0.9],
    ["down", 0.7],
  ];
  function pickTalk() {
    var C = contentSide(),
      O = OS(C),
      tot = 0,
      c = [];
    /* nearby poses are preferred, so one gesture flows into the next instead of jumping across the body */
    TALK.forEach(function (p) {
      var n = p[0].replace("*", C).replace("#", O);
      if (n === PS.cur || PS.last.indexOf(n) > -1 || !PI[n]) return;
      var w = p[1] * Math.exp(-poseDist(PS.cur, n) / 1.7);
      c.push([n, w]);
      tot += w;
    });
    var r = Math.random() * tot;
    for (var i = 0; i < c.length; i++) {
      r -= c[i][1];
      if (r <= 0) return c[i][0];
    }
    return c.length ? c[0][0] : "palmsup";
  }
  /* ===================== skeletal arm motion =====================
   Between two gestures the arms really move: the shoulder, elbow and wrist angles of the old and the new pose are
   interpolated (minimum-jerk timing, the forearm and hand follow a beat later), and both photos are bent onto that
   same moving skeleton on the GPU. Because both images sit on the same arm at every instant, the hand-over between
   them reads as one arm in motion, not as two pictures fading. While a pose is held the arms keep breathing,
   follow the stress of her voice, and the waving hand turns at the wrist. */
  var TAU = Math.PI * 2;
  function nrm(a, lo) {
    while (a <= lo) a += TAU;
    while (a > lo + TAU) a -= TAU;
    return a;
  }
  function toPar(sk, s) {
    var m = s === "L" ? 1 : -1,
      S = sk[0],
      E = sk[1],
      W = sk[2],
      T = sk[3];
    var a1 = Math.atan2(E[1] - S[1], (E[0] - S[0]) * m),
      a2 = Math.atan2(W[1] - E[1], (W[0] - E[0]) * m),
      a3 = Math.atan2(T[1] - W[1], (T[0] - W[0]) * m);
    return {
      a1: nrm(a1, -1.05),
      r2: nrm(a2 - a1, -4.19),
      r3: nrm(a3 - a2, -Math.PI),
      l1: Math.hypot(E[0] - S[0], E[1] - S[1]),
      l2: Math.hypot(W[0] - E[0], W[1] - E[1]),
      l3: Math.hypot(T[0] - W[0], T[1] - W[1]),
      S: S,
    };
  }
  function fromPar(p, s) {
    var m = s === "L" ? 1 : -1,
      S = p.S,
      A = p.a1,
      B = A + p.r2,
      C = B + p.r3;
    var E = [S[0] + Math.cos(A) * p.l1 * m, S[1] + Math.sin(A) * p.l1],
      W = [E[0] + Math.cos(B) * p.l2 * m, E[1] + Math.sin(B) * p.l2],
      T = [W[0] + Math.cos(C) * p.l3 * m, W[1] + Math.sin(C) * p.l3];
    return [S, E, W, T];
  }
  var PAR = {};
  function initPar() {
    Object.keys(PI).forEach(function (n) {
      PAR[n] = { L: toPar(PI[n].sk.L, "L"), R: toPar(PI[n].sk.R, "R") };
    });
  }
  function mj(x) {
    x = cl(x, 0, 1);
    return x * x * x * (10 + x * (6 * x - 15));
  }
  function mixPar(A, B, k) {
    var k1 = mj(k),
      k2 = mj((k - 0.07) / 0.93),
      k3 = mj((k - 0.15) / 0.85);
    return {
      a1: A.a1 + (B.a1 - A.a1) * k1,
      r2: A.r2 + (B.r2 - A.r2) * k2,
      r3: A.r3 + (B.r3 - A.r3) * k3,
      l1: A.l1 + (B.l1 - A.l1) * k1,
      l2: A.l2 + (B.l2 - A.l2) * k2,
      l3: A.l3 + (B.l3 - A.l3) * k3,
      S: B.S,
    };
  }
  /* how alive each pose is while held (joined hands stay together) */
  var AMP = { clasp: 0.12, steeple: 0.18, down: 0.45 };
  function livePar(base, s, t, n) {
    var p = { a1: base.a1, r2: base.r2, r3: base.r3, l1: base.l1, l2: base.l2, l3: base.l3, S: base.S };
    if (reduced) return p;
    var A = PS.amp,
      ph = s === "L" ? 0 : 2.1,
      act = 0.25 + 0.75 * sstep(0.3, 0.7, Math.abs(base.r2)),
      sp = PS.spk || 0;
    p.a1 += A * 0.011 * Math.sin(t * 1.13 + ph);
    p.r2 += A * (0.026 * Math.sin(t * 0.87 + ph * 1.3) + 0.012 * Math.sin(t * 2.3 + ph)) - A * act * sp * 0.075 * BS.x;
    p.r3 += A * (0.05 * Math.sin(t * 1.41 + ph * 0.7)) + A * act * sp * 0.09 * BS.x;
    if (PS.wa > 0.001 && PS.ws === s) p.r3 += PS.wa * 0.25 * Math.sin(t * 12.2);
    return p;
  }
  function isUp(n) {
    return /^(wave|point)/.test(n);
  }
  /* ===================== motion core v3 =====================
   The arms are a real physical system: every joint (shoulder, elbow, wrist and the bone lengths) follows its
   target with a critically damped spring fed by a lightly smoothed target. So a gesture starts the moment it is
   asked for, accelerates and settles like a living arm, never overshoots, and a new gesture can take over in the
   middle of a movement with no jump in position or speed. The photo hand-over is driven by how far the arm has
   actually travelled (not by a clock), so it always happens while both photos sit on the same moving arm. */
  var JK = ["a1", "r2", "r3", "l1", "l2", "l3"],
    JW = { a1: 8.6, r2: 7.6, r3: 6.4, l1: 8.6, l2: 7.6, l3: 6.4 },
    SKS = null;
  var JOIN = { clasp: 1, steeple: 1 };
  var BS = { x: 0, v: 0 };
  var BODYP = null;
  function bodyPar() {
    if (BODYP) return BODYP;
    var o = {};
    ["L", "R"].forEach(function (s) {
      var k = PI.clasp.sk[s],
        q = [k[0].slice(), [k[1][0], k[1][1] + 10], [k[2][0], k[2][1] + 46], [k[3][0], k[3][1] + 46]];
      o[s] = toPar(q, s);
    });
    return (BODYP = o);
  }
  function skFrom(par) {
    var o = {};
    ["L", "R"].forEach(function (s) {
      var p = par[s],
        q = { S: p.S, v: {}, y: {} };
      JK.forEach(function (k) {
        q[k] = p[k];
        q.v[k] = 0;
        q.y[k] = p[k];
      });
      o[s] = q;
    });
    return o;
  }
  function pDist(A, B) {
    return (
      Math.abs(B.a1 - A.a1) +
      Math.abs(B.r2 - A.r2) * 0.9 +
      Math.abs(B.r3 - A.r3) * 0.5 +
      (Math.abs(B.l1 - A.l1) + Math.abs(B.l2 - A.l2)) / 120
    );
  }
  function poseDist(a, b) {
    if (!PAR[a] || !PAR[b]) return 3;
    return Math.max(pDist(PAR[a].L, PAR[b].L), pDist(PAR[a].R, PAR[b].R));
  }
  function goPose(n, via) {
    if (!PI[n] || !PAR[n] || n === PS.cur) return;
    if (!SKS) SKS = skFrom(PAR[PS.cur] || PAR[n]);
    if (!via) PS.then = null;
    /* hands only join at the very end of a movement: from far away she flows through open palms (without stopping)
    and the clasp / steeple closes from there, so joined fingers are never pulled apart on screen */
    if (
      !via &&
      JOIN[n] &&
      !JOIN[PS.cur] &&
      PS.cur !== "palmsup" &&
      PI.palmsup &&
      PS.prev !== "body" &&
      Math.max(pDist(SKS.L, PAR[n].L), pDist(SKS.R, PAR[n].R)) > 1.1
    ) {
      goPose("palmsup", 1);
      PS.then = n;
      return;
    }
    /* the photo swap has not begun yet: simply steer the moving arm toward the new pose */
    var steer = PS.prev !== "body" && PS.w < 0.02 && PS.k < 1;
    if (!steer) {
      PS.prev = PS.cur;
      PS.w = 0;
    }
    PS.cur = n;
    PS.ts = now();
    var B = PAR[n],
      tot = 0;
    PS.D = {};
    ["L", "R"].forEach(function (s) {
      PS.D[s] = pDist(SKS[s], B[s]);
      tot += PS.D[s];
    });
    PS.pk = { L: 0, R: 0 };
    PS.k = tot < 0.03 ? 1 : 0;
    if (PS.prev === n) {
      PS.w = 1;
    }
    /* joined hands (clasped / fingertips together) let go first and join last, so they never tear apart */
    var lo = 0.34,
      hi = 0.66;
    PS.rel = 1;
    if (JOIN[PS.prev] && !JOIN[n]) {
      lo = 0;
      hi = 0.2;
      if (!steer) PS.rel = 0;
    } else if (JOIN[n] && !JOIN[PS.prev]) {
      lo = 0.8;
      hi = 1;
    }
    PS.lo = lo;
    PS.hi = hi;
    /* a long sweep takes a little longer than a small one, like a real arm */
    PS.sp = (reduced ? 0.8 : 1) * (1 - 0.2 * cl(Math.max(PS.D.L, PS.D.R) / 3.4, 0, 1));
    PS.last.unshift(n);
    if (PS.last.length > 2) PS.last.length = 2;
  }
  function stepSkel(dt) {
    if (!SKS) SKS = skFrom(PAR[PS.cur]);
    var B = PAR[PS.cur],
      sub = 4,
      h = dt / sub,
      tf = 1 - Math.exp(-dt / 0.05),
      tot = 0,
      acc = 0;
    /* letting go of joined hands: the fingers unlock in place for a few frames, then the arms move off */
    var hold = false;
    if (PS.rel < 1) {
      PS.rel = Math.min(1, PS.rel + dt / 0.11);
      hold = PS.rel < 0.55;
    }
    if (PS.frz && now() < PS.frz) hold = true;
    ["L", "R"].forEach(function (s) {
      var q = SKS[s],
        b = B[s];
      q.S = b.S;
      JK.forEach(function (k) {
        if (!hold) q.y[k] += (b[k] - q.y[k]) * tf;
        var w = JW[k] * PS.sp;
        for (var i = 0; i < sub; i++) {
          var a = w * w * (q.y[k] - q[k]) - 2 * w * q.v[k];
          q.v[k] += a * h;
          q[k] += q.v[k] * h;
        }
      });
      var D = PS.D[s] || 0;
      if (D > 0.03) {
        PS.pk[s] = Math.max(PS.pk[s], cl(1 - pDist(q, b) / D, 0, 1));
        tot += D;
        acc += D * PS.pk[s];
      }
    });
    if (PS.k < 1) {
      PS.k = tot > 0 ? acc / tot : 1;
      if (PS.k > 0.975) PS.k = 1;
    }
    if (PS.prev === "body") {
      PS.tk = Math.min(1, (PS.tk || 0) + dt / 0.28);
      PS.w = mj(PS.tk);
    } else PS.w = Math.max(PS.w, PS.k >= 1 ? 1 : sstep(PS.lo, PS.hi, PS.k), PS.rel < 1 ? sstep(0, 1, PS.rel) : 0);
  }
  function stepPose(dt, t) {
    var sp = !!SPK || NQ.active,
      tn = now();
    PS.spk = (PS.spk || 0) + ((sp ? 1 : 0) - (PS.spk || 0)) * Math.min(1, dt * 4);
    stepSkel(dt);
    if (PS.then && PS.w >= 1 && PS.k >= 0.4) {
      var fin = PS.then;
      PS.then = null;
      goPose(fin, 1);
    }
    var ready = PS.w >= 1 && PS.k >= 0.8,
      steer = PS.w < 0.02 && PS.rel >= 1 && PS.k < 1 && PS.prev !== "body" && PS.until === 0 && PS.q.length > 0;
    var big = cl(Math.max(PS.D.L || 0, PS.D.R || 0) / 2, 0, 1);
    PS.bob = PS.k < 1 ? Math.sin(Math.PI * PS.k) * big : 0;
    /* a strong word while talking moves her on a little early (never before the pose has been seen) */
    if (sp && ready && !PS.q.length && BEAT.v > 0.72 && tn > PS.until - 0.9 && tn - PS.ts > 2) PS.until = tn;
    if (LEAVING) {
      if ((PS.cur === LEAVE_P && !PS.then && PS.w >= 1 && PS.k >= 0.92) || tn - LEAVING.t > 1.8) {
        var lc = LEAVING.cb;
        LEAVING = null;
        leaveNow(lc);
      }
    } else if ((ready || steer) && tn >= PS.until) {
      var nx = null,
        h = 1;
      if (PS.q.length) {
        var it = PS.q.shift();
        nx = it[0];
        h = it[1];
      } else if (sp) {
        nx = pickTalk();
        h = 2 + Math.random() * 1.4;
      } else if (HB.think) {
        nx = "steeple";
        h = 1.4;
      } else if (PS.cur !== "clasp" && PS.cur !== "down") {
        nx = "clasp";
        h = 1;
        PS.idleT = tn + 14 + Math.random() * 10;
      } else if (tn > PS.idleT) {
        if (PS.idleT) nx = PS.cur === "clasp" ? "down" : "clasp";
        PS.idleT = tn + (PS.cur === "down" ? 5 : 14 + Math.random() * 10);
        h = 1;
      }
      if (nx && nx !== PS.cur) goPose(nx);
      PS.until = tn + h + (PS.k < 1 ? 0.45 : 0);
    }
    /* how alive the held pose is: joined hands calm down at once, open poses wake up gently */
    var at = AMP[PS.cur] != null ? AMP[PS.cur] : 1;
    PS.amp += (at - PS.amp) * Math.min(1, dt * (at < PS.amp ? 7 : 1.6));
    /* waving: the hand turns at the wrist, easing in and out */
    var wv = /^wave/.test(PS.cur) && PS.k > 0.85;
    if (wv) PS.ws = PS.cur.slice(4);
    PS.wa += ((wv ? 1 : 0) - PS.wa) * Math.min(1, dt * (wv ? 5 : 7));
  }
  /* ---------- GPU arm warping (falls back to a plain cross-fade if WebGL is unavailable) ----------
   Only the band where the arms live (y GY0..GY0+GH) is rendered on the GPU, in one pass per frame:
   sleeves behind -> torso -> hands in front, and during a hand-over both poses are mixed on the GPU too. */
  var GLR = null,
    GY0 = 40,
    GH = 520;
  function initGL() {
    try {
      var c = mk(HW, GH),
        gl = c.getContext("webgl", {
          premultipliedAlpha: true,
          preserveDrawingBuffer: true,
          alpha: true,
          antialias: false,
          depth: false,
          stencil: false,
        });
      if (!gl) return null;
      /* hand-over: both poses keep their full body while they swap, so nothing ever turns see-through */
      var fm =
        "precision mediump float;uniform sampler2D ta;uniform sampler2D tb;uniform float w;varying vec2 v;void main(){vec4 A=texture2D(ta,v),B=texture2D(tb,v);" +
        "float aa=A.a*min(1.0,3.0-3.0*w),ba=B.a*min(1.0,3.0*w),al=1.0-(1.0-aa)*(1.0-ba),wa=aa*(1.0-w),wb=ba*w,s=wa+wb;" +
        "vec3 ca=A.rgb/max(A.a,0.0001),cb=B.rgb/max(B.a,0.0001);vec3 col=s>0.0001?(ca*wa+cb*wb)/s:vec3(0.0);gl_FragColor=vec4(col*al,al);}";
      var vs =
        "attribute vec2 p;attribute vec2 u;uniform vec2 r;uniform float oy;varying vec2 v;void main(){v=u;gl_Position=vec4(p.x/r.x*2.0-1.0,1.0-(p.y-oy)/r.y*2.0,0.0,1.0);}";
      var fs =
        "precision mediump float;uniform sampler2D t;uniform float a;varying vec2 v;void main(){gl_FragColor=texture2D(t,v)*a;}";
      function sh(ty, s) {
        var o = gl.createShader(ty);
        gl.shaderSource(o, s);
        gl.compileShader(o);
        if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error("sh");
        return o;
      }
      function prog(f) {
        var o = gl.createProgram();
        gl.attachShader(o, sh(gl.VERTEX_SHADER, vs));
        gl.attachShader(o, sh(gl.FRAGMENT_SHADER, f));
        gl.bindAttribLocation(o, 0, "p");
        gl.bindAttribLocation(o, 1, "u");
        gl.linkProgram(o);
        if (!gl.getProgramParameter(o, gl.LINK_STATUS)) throw new Error("ln");
        return o;
      }
      var pr = prog(fs),
        pm = prog(fm);
      gl.useProgram(pm);
      gl.uniform2f(gl.getUniformLocation(pm, "r"), HW, GH);
      gl.uniform1f(gl.getUniformLocation(pm, "oy"), GY0);
      gl.uniform1i(gl.getUniformLocation(pm, "ta"), 0);
      gl.uniform1i(gl.getUniformLocation(pm, "tb"), 1);
      gl.useProgram(pr);
      var R = {
        c: c,
        gl: gl,
        pr: pr,
        pm: pm,
        uw: gl.getUniformLocation(pm, "w"),
        pp: 0,
        pu: 1,
        ua: gl.getUniformLocation(pr, "a"),
        bp: gl.createBuffer(),
        bu: gl.createBuffer(),
        bi: gl.createBuffer(),
        qp: gl.createBuffer(),
        qu: gl.createBuffer(),
        qf: gl.createBuffer(),
      };
      gl.uniform2f(gl.getUniformLocation(pr, "r"), HW, GH);
      gl.uniform1f(gl.getUniformLocation(pr, "oy"), GY0);
      gl.uniform1i(gl.getUniformLocation(pr, "t"), 0);
      gl.uniform1f(R.ua, 1);
      gl.viewport(0, 0, HW, GH);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.enableVertexAttribArray(R.pp);
      gl.enableVertexAttribArray(R.pu);
      function tex() {
        var t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return t;
      }
      R.tex = tex;
      /* two off-screen targets for the hand-over mix */
      R.fb = [0, 1].map(function () {
        var t = tex();
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, HW, GH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        var f = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
        return { t: t, f: f };
      });
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("fb");
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      /* the torso band as a texture */
      var tc = mk(HW, GH);
      tc.getContext("2d").drawImage(TORSO, 0, GY0, HW, GH, 0, 0, HW, GH);
      R.tt = tex();
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tc);
      var q = new Float32Array([0, GY0, HW, GY0, 0, GY0 + GH, HW, GY0, HW, GY0 + GH, 0, GY0 + GH]);
      gl.bindBuffer(gl.ARRAY_BUFFER, R.qp);
      gl.bufferData(gl.ARRAY_BUFFER, q, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, R.qu);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 1]), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, R.qf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0]), gl.STATIC_DRAW);
      c.addEventListener(
        "webglcontextlost",
        function (e) {
          e.preventDefault();
          GLR = null;
        },
        false,
      );
      return R;
    } catch (e) {
      return null;
    }
  }
  function segD(px, py, A, B) {
    var dx = B[0] - A[0],
      dy = B[1] - A[1],
      L = dx * dx + dy * dy || 1,
      t = cl(((px - A[0]) * dx + (py - A[1]) * dy) / L, 0, 1),
      x = A[0] + t * dx - px,
      y = A[1] + t * dy - py;
    return Math.sqrt(x * x + y * y);
  }
  function mkMesh(o, sk, w0k) {
    w0k = w0k || 1;
    var gl = GLR.gl,
      w = o.i.naturalWidth || o.i.width,
      h = o.i.naturalHeight || o.i.height,
      CS = 11,
      nx = Math.max(2, Math.ceil(w / CS) + 1),
      ny = Math.max(2, Math.ceil(h / CS) + 1),
      n = nx * ny;
    var src = new Float32Array(n * 2),
      uv = new Float32Array(n * 2),
      wt = new Float32Array(n * 3),
      idx = new Uint16Array((nx - 1) * (ny - 1) * 6),
      q = 0;
    for (var j = 0; j < ny; j++)
      for (var i = 0; i < nx; i++) {
        var v = j * nx + i,
          px = o.x + (w * i) / (nx - 1),
          py = o.y + (h * j) / (ny - 1);
        src[v * 2] = px;
        src[v * 2 + 1] = py;
        uv[v * 2] = i / (nx - 1);
        uv[v * 2 + 1] = j / (ny - 1);
        var s = 0,
          ww = [0, 0, 0];
        for (var b = 0; b < 3; b++) {
          var d = segD(px, py, sk[b], sk[b + 1]);
          ww[b] = (b ? 1 : w0k) / Math.pow(d + 8, 4);
          s += ww[b];
        }
        for (b = 0; b < 3; b++) wt[v * 3 + b] = ww[b] / s;
      }
    for (j = 0; j < ny - 1; j++)
      for (i = 0; i < nx - 1; i++) {
        var a = j * nx + i;
        idx[q++] = a;
        idx[q++] = a + 1;
        idx[q++] = a + nx;
        idx[q++] = a + 1;
        idx[q++] = a + nx + 1;
        idx[q++] = a + nx;
      }
    var tx = GLR.tex();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, o.i);
    var ub = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, ub);
    gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
    var ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    return { tx: tx, n: n, src: src, uv: uv, ub: ub, ib: ib, wt: wt, idx: idx, dst: new Float32Array(n * 2) };
  }
  function prepArms() {
    initPar();
    GLR = initGL();
    if (!GLR) return;
    try {
      Object.keys(PI).forEach(function (n) {
        var p = PI[n];
        ["L", "R"].forEach(function (s) {
          ["b", "f"].forEach(function (l) {
            var o = p[s + l];
            if (o && o.i.width) o.m = mkMesh(o, p.sk[s], l === "f" && Math.abs(PAR[n][s].r2) > 2.3 ? 0.03 : 1);
          });
        });
      });
    } catch (e) {
      GLR = null;
    }
  }
  /* bone transform: rest bone (P0->P1) onto moving bone (Q0->Q1): rotate, and stretch only along the bone */
  function boneM(P0, P1, Q0, Q1) {
    var px = P1[0] - P0[0],
      py = P1[1] - P0[1],
      qx = Q1[0] - Q0[0],
      qy = Q1[1] - Q0[1],
      lp = Math.hypot(px, py) || 1,
      lq = Math.hypot(qx, qy);
    var s = lp > 14 ? cl(lq / lp, 0.6, 1.7) : 1,
      ux = px / lp,
      uy = py / lp,
      an = Math.atan2(qy, qx) - Math.atan2(py, px),
      c = Math.cos(an),
      sn = Math.sin(an);
    var s00 = s * ux * ux + uy * uy,
      s01 = (s - 1) * ux * uy,
      s11 = s * uy * uy + ux * ux;
    var a = c * s00 - sn * s01,
      b = c * s01 - sn * s11,
      d = sn * s00 + c * s01,
      e = sn * s01 + c * s11;
    return [a, b, Q0[0] - a * P0[0] - b * P0[1], d, e, Q0[1] - d * P0[0] - e * P0[1]];
  }
  function glQuad(tx, uvb, al) {
    var R = GLR,
      gl = R.gl;
    gl.uniform1f(R.ua, al);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.qp);
    gl.vertexAttribPointer(R.pp, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, uvb);
    gl.vertexAttribPointer(R.pu, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tx);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.uniform1f(R.ua, 1);
  }
  function glLayers(n, C, kind) {
    var R = GLR,
      gl = R.gl,
      p = PI[n];
    ["L", "R"].forEach(function (s) {
      var o = p[s + kind];
      if (!o || !o.m) return;
      var m = o.m,
        rest = p.sk[s],
        Q = fromPar(C[s], s),
        M = [
          boneM(rest[0], rest[1], Q[0], Q[1]),
          boneM(rest[1], rest[2], Q[1], Q[2]),
          boneM(rest[2], rest[3], Q[2], Q[3]),
        ];
      /* near a joint the skin turns around that joint (by exactly the joint's own rotation) instead of being averaged,
     so elbows and wrists keep their thickness through big bends */
      var P0 = PAR[n][s],
        mm = s === "L" ? 1 : -1,
        d01 = mm * (C[s].r2 - P0.r2),
        d12 = mm * (C[s].r3 - P0.r3),
        E = Q[1],
        Wj = Q[2],
        src = m.src,
        wt = m.wt,
        dst = m.dst;
      for (var v = 0; v < m.n; v++) {
        var x = src[v * 2],
          y = src[v * 2 + 1],
          w0 = wt[v * 3],
          w1 = wt[v * 3 + 1],
          w2 = wt[v * 3 + 2],
          T = M[0],
          ax = T[0] * x + T[1] * y + T[2],
          ay = T[3] * x + T[4] * y + T[5],
          bx,
          by;
        var t1 = w0 + w1 > 1e-6 ? w1 / (w0 + w1) : 1;
        if (t1 > 0.002) {
          T = M[1];
          bx = T[0] * x + T[1] * y + T[2];
          by = T[3] * x + T[4] * y + T[5];
          if (t1 > 0.998) {
            ax = bx;
            ay = by;
          } else {
            arc(ax, ay, bx, by, t1, E, d01);
            ax = AX;
            ay = AY;
          }
        }
        if (w2 > 0.002) {
          T = M[2];
          bx = T[0] * x + T[1] * y + T[2];
          by = T[3] * x + T[4] * y + T[5];
          if (w2 > 0.998) {
            ax = bx;
            ay = by;
          } else {
            arc(ax, ay, bx, by, w2, Wj, d12);
            ax = AX;
            ay = AY;
          }
        }
        dst[v * 2] = ax;
        dst[v * 2 + 1] = ay;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, R.bp);
      gl.bufferData(gl.ARRAY_BUFFER, m.dst, gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(R.pp, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.ub);
      gl.vertexAttribPointer(R.pu, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, m.tx);
      gl.drawElements(gl.TRIANGLES, m.idx.length, gl.UNSIGNED_SHORT, 0);
    });
  }
  var AX = 0,
    AY = 0;
  function arc(ax, ay, bx, by, t, J, ref) {
    var ux = ax - J[0],
      uy = ay - J[1],
      vx = bx - J[0],
      vy = by - J[1],
      ra = Math.sqrt(ux * ux + uy * uy),
      rb = Math.sqrt(vx * vx + vy * vy);
    if (ra < 0.6 || rb < 0.6) {
      AX = ax + (bx - ax) * t;
      AY = ay + (by - ay) * t;
      return;
    }
    var a = Math.atan2(uy, ux),
      d = Math.atan2(vy, vx) - a;
    d += TAU * Math.round((ref - d) / TAU);
    var an = a + d * t,
      r = ra + (rb - ra) * t;
    AX = J[0] + Math.cos(an) * r;
    AY = J[1] + Math.sin(an) * r;
  }
  /* one complete upper figure on the GPU: pose n bent onto skeleton C (sleeves behind, torso, hands in front) */
  function glFigure(n, C) {
    var gl = GLR.gl;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    glLayers(n, C, "b");
    glQuad(GLR.tt, GLR.qu, 1);
    glLayers(n, C, "f");
  }
  function drawStatic(x, n) {
    if (n === "body" || !PI[n]) {
      x.drawImage(IM.body, 0, 0, HW, HH);
      return;
    }
    var p = PI[n];
    ["Lb", "Rb"].forEach(function (k) {
      var o = p[k];
      if (o) x.drawImage(o.i, o.x, o.y);
    });
    x.drawImage(TORSO, 0, 0);
    ["Lf", "Rf"].forEach(function (k) {
      var o = p[k];
      if (o) x.drawImage(o.i, o.x, o.y);
    });
  }
  function glOK() {
    return GLR && !GLR.gl.isContextLost();
  }
  /* any full-figure picture -> the arm band as a texture (same orientation as the off-screen targets) */
  function bandTex(key, src, keep) {
    var R = GLR,
      gl = R.gl;
    if (keep && R[key + "s"] === src) return R[key];
    var c = R.bc || (R.bc = mk(HW, GH)),
      x = c.getContext("2d");
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalAlpha = 1;
    x.globalCompositeOperation = "source-over";
    x.clearRect(0, 0, HW, GH);
    x.drawImage(src, 0, -GY0, HW, HH);
    var t = R[key] || (R[key] = R.tex());
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    R[key + "s"] = keep ? src : null;
    return t;
  }
  /* mix two band textures with the coverage-preserving shader straight onto the GL canvas */
  function glMixTex(ta, tb, w) {
    var R = GLR,
      gl = R.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.BLEND);
    gl.useProgram(R.pm);
    gl.uniform1f(R.uw, w);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.qp);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.qf);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, tb);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, ta);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0);
    gl.useProgram(R.pr);
    gl.enable(gl.BLEND);
  }
  /* two whole pictures of her swap without ever turning see-through (the arm band is mixed on the GPU) */
  function mixPhotos(f, A, B, w, keepA) {
    f.globalAlpha = 1;
    f.globalCompositeOperation = "source-over";
    if (w <= 0) {
      f.drawImage(A, 0, 0, HW, HH);
      return;
    }
    if (w >= 1) {
      f.drawImage(B, 0, 0, HW, HH);
      return;
    }
    f.globalAlpha = 1 - w;
    f.drawImage(A, 0, 0, HW, HH);
    f.globalCompositeOperation = "lighter";
    f.globalAlpha = w;
    f.drawImage(B, 0, 0, HW, HH);
    f.globalCompositeOperation = "source-over";
    f.globalAlpha = 1;
    if (glOK()) {
      try {
        var ta = bandTex("ma", A, keepA),
          tb = bandTex("mb", B, false);
        glMixTex(ta, tb, w);
        f.clearRect(0, GY0, HW, GH);
        f.drawImage(GLR.c, 0, GY0);
      } catch (e) {}
    }
  }
  /* the whole figure while she is on stage: a = previous pose, b = current pose, kk = hand-over (0..1) */
  function drawFigOn(x, a, b, C, kk) {
    if (!glOK() || !PI[b] || (kk < 1 && !PI[a] && a !== "body")) {
      if (kk >= 1) {
        drawStatic(x, b);
        return;
      }
      [pa, pb].forEach(function (y) {
        y.setTransform(1, 0, 0, 1, 0, 0);
        y.globalAlpha = 1;
        y.globalCompositeOperation = "source-over";
        y.clearRect(0, 0, HW, HH);
      });
      drawStatic(pa, a);
      drawStatic(pb, b);
      x.globalAlpha = 1 - kk;
      x.drawImage(PA, 0, 0);
      x.globalCompositeOperation = "lighter";
      x.globalAlpha = kk;
      x.drawImage(PB, 0, 0);
      x.globalCompositeOperation = "source-over";
      x.globalAlpha = 1;
      return;
    }
    var gl = GLR.gl;
    if (kk < 1 && a === "body") {
      x.save();
      x.beginPath();
      x.rect(0, 0, HW, GY0);
      x.rect(0, GY0 + GH, HW, HH - GY0 - GH);
      x.clip();
      x.globalAlpha = 1 - kk;
      x.drawImage(IM.body, 0, 0, HW, HH);
      x.globalCompositeOperation = "lighter";
      x.globalAlpha = kk;
      x.drawImage(TORSO, 0, 0);
      x.restore();
    } else {
      x.drawImage(TORSO, 0, 0, HW, GY0, 0, 0, HW, GY0);
      x.drawImage(TORSO, 0, GY0 + GH, HW, HH - GY0 - GH, 0, GY0 + GH, HW, HH - GY0 - GH);
    }
    if (kk >= 1) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      glFigure(b, C);
    } else if (a === "body") {
      gl.bindFramebuffer(gl.FRAMEBUFFER, GLR.fb[1].f);
      glFigure(b, C);
      glMixTex(bandTex("bt", IM.body, true), GLR.fb[1].t, kk);
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, GLR.fb[0].f);
      glFigure(a, C);
      gl.bindFramebuffer(gl.FRAMEBUFFER, GLR.fb[1].f);
      glFigure(b, C);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      /* hand-over of the two poses, both already sitting on the same moving arm; coverage is kept solid */
      gl.disable(gl.BLEND);
      gl.useProgram(GLR.pm);
      gl.uniform1f(GLR.uw, kk);
      gl.bindBuffer(gl.ARRAY_BUFFER, GLR.qp);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, GLR.qf);
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, GLR.fb[1].t);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, GLR.fb[0].t);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.activeTexture(gl.TEXTURE0);
      gl.useProgram(GLR.pr);
      gl.enable(gl.BLEND);
    }
    x.drawImage(GLR.c, 0, GY0);
  }
  function curSkel(t) {
    if (!SKS) SKS = skFrom(PAR[PS.cur]);
    var C = {};
    ["L", "R"].forEach(function (s) {
      C[s] = livePar(SKS[s], s, t, PS.cur);
    });
    return C;
  }
  var PA,
    pa,
    PB,
    pb,
    SNAP,
    sn,
    SNAPON = 0;

  /* ---------- head, brows, blinks ---------- */
  var blinkV = 0,
    nextBlink = 2;
  function blinkNow() {
    if (blinkV <= 0) blinkV = 1;
  }
  function stepHead(dt, t) {
    var H = HB,
      lt = 0,
      tt = 0,
      ny = 0,
      sp = !!SPK || NQ.active;
    if (H.think) {
      lt = 0.35 * lookToContent() * -1;
      ny = -0.9;
      tt = -0.35;
    } else if (H.listen > 0) {
      lt = panelSide() * 0.35;
      tt = 0.55;
      H.listen = Math.max(0, H.listen - dt * 0.25);
    } else if (sp) {
      var n = GS.name,
        e = t - GS.t0;
      lt = n === "present" && e < 3.4 ? lookToContent() * 0.65 : n === "count" ? lookToContent() * 0.25 : 0;
      lt += Math.sin(t * 0.9) * 0.08;
      tt = Math.sin(t * 0.53) * 0.25 + (GS.q ? 0.35 : 0);
    } else if (t - PTR.t < 1.8 && PTR.t > 0) {
      var r = cv.getBoundingClientRect();
      lt = cl((PTR.x - (r.left + r.width / 2)) / ((window.innerWidth || 1000) * 0.45), -1, 1) * 0.75;
      ny = cl((PTR.y - (r.top + r.height * 0.2)) / 600, -1, 1) * 0.4;
    } else {
      if (t > idle.next) {
        idle.next = t + 5 + Math.random() * 6;
        idle.tg = (Math.random() < 0.5 ? -1 : 1) * (0.45 + Math.random() * 0.45);
        idle.until = t + 1.3 + Math.random();
      }
      if (t < idle.until) lt = idle.tg;
      if (t - H.scrollT < 0.8) ny = 0.35;
    }
    H.lookV += (38 * (lt - H.look) - 10 * H.lookV) * dt;
    H.look += H.lookV * dt;
    H.nodV += (-90 * H.nod - 11 * H.nodV) * dt;
    H.nod += H.nodV * dt;
    H.nodBase = (H.nodBase || 0) + (ny - (H.nodBase || 0)) * Math.min(1, dt * 3);
    H.tiltV += (30 * (tt - H.tilt) - 9 * H.tiltV) * dt;
    H.tilt += H.tiltV * dt;
    H.brow = Math.max(0, H.brow - dt * (SPK && SPK.q ? 0.25 : 0.9));
    H.joy = Math.max(0, H.joy - dt * 0.8);
    BEAT.v = Math.max(0, BEAT.v - dt * 3.2);
    if (t > nextBlink) {
      blinkNow();
      nextBlink = t + 2 + Math.random() * 3.6;
      if (Math.random() < 0.18) setTimeout(blinkNow, 260);
    }
    blinkV = Math.max(0, blinkV - dt * 7.5);
  }
  var idle = { next: 4, tg: 0, until: 0 };
  function panelSide() {
    var p = $("olh-panel").getBoundingClientRect(),
      r = cv.getBoundingClientRect();
    if (!p.width) return 0;
    return p.left + p.width / 2 < r.left + r.width / 2 ? -1 : 1;
  }

  var RG = 0,
    chatGreeted = false;
  function stopSpeak() {
    RG++;
    stopNarration();
  }
  /* chat answers: Celine's own recorded lines, one after the other; live voice only for answers that have no recording */
  function speakReply(text, L, key) {
    var my = ++RG;
    stopNarration();
    var keys = (key && key.join ? key : key ? [key] : []).filter(function (k) {
      return hasClip(k, L);
    });
    if (keys.length && canVoice()) {
      var i = 0,
        nx = function () {
          if (my !== RG || NQ.active) return;
          if (i >= keys.length) {
            gesture("rest");
            return;
          }
          var k = keys[i++];
          gesture((LINES[k] || {}).g || "open", (LINES[k] || {})[L] || text);
          if (keys[i]) preload(keys[i], L);
          playClip(k, L).then(function (ok) {
            if (ok && my === RG) setTimeout(nx, 280);
          });
        };
      nx();
      return;
    }
    gesture(/\d/.test(text) ? "count" : "open", text);
    if (!canVoice() || keys.length) {
      setTimeout(function () {
        if (!SPK && !NQ.active) gesture("rest");
      }, 3200);
      return;
    }
    var arr = ["present", "talk", "open", "count", "talk"],
      k2 = 0,
      gi = setInterval(function () {
        if (SPK) gesture(arr[k2++ % arr.length], text);
      }, 3600);
    speakText(text, L).then(function (ok) {
      clearInterval(gi);
      if (ok !== false || !SPK) gesture("rest");
    });
  }
  function chatOpened() {
    stopNarration();
    hideBubble();
    HB.listen = 1;
    if (!chatGreeted && mode === "on" && canVoice() && hasClip("x.chat", lang)) {
      chatGreeted = true;
      var my = ++RG;
      gesture("open");
      playClip("x.chat", lang).then(function (ok) {
        if (ok && my === RG) gesture("rest");
      });
    }
  }

  /* ---------- living guide: Celine appears from between the olive trees (canvas scene) ---------- */
  var FACE = K.face,
    g = cv.getContext("2d"),
    vis = true,
    skinC = "#D7BC8E",
    lidC = "#5A3A30";
  var CW = cv.width,
    CH = cv.height,
    HX = 142,
    HY = 52,
    HW = 476,
    HH = 900;
  var IM = { body: new Image(), push: new Image(), branch: new Image() },
    left = 3;
  /* ---- Celine's gesture library: every pose has, per arm, the sleeve behind the shawl (b), the hand/forearm in front
   of it (f) and a skeleton (shoulder, elbow, wrist, fingertips). Her torso, shawl and face are never redrawn. ---- */
  var PZ = window.OLH_POSES || {},
    PI = {};
  Object.keys(PZ).forEach(function (n) {
    var r = PZ[n],
      o = { sk: r.sk };
    ["Lb", "Lf", "Rb", "Rf"].forEach(function (k) {
      if (!r[k]) return;
      var i = new Image();
      left++;
      i.onload = onImg;
      i.onerror = onImg;
      i.src = r[k].d;
      o[k] = { i: i, x: r[k].x, y: r[k].y };
    });
    PI[n] = o;
  });
  function onImg() {
    if (--left === 0) start();
  }
  IM.body.onload = IM.push.onload = IM.branch.onload = onImg;
  IM.body.src = IMG.body;
  IM.push.src = IMG.push;
  IM.branch.src = IMG.branch;
  $("olh-fimg").src = IMG.face;
  $("olh-limg").src = IMG.face;
  if (window.IntersectionObserver)
    new IntersectionObserver(function (e) {
      vis = e[0].isIntersecting;
    }).observe(cv);
  /* ===================================================================================
   OLIVE GROVE REVEAL ENGINE
   Celine waits hidden behind a living hedge of olive branches. She steps up, her hands slip
   between the twigs and sweep them aside (each branch is a damped spring that bends along
   its length and follows her hands by contact), she steps through into the light, the
   branches recoil, react to her glances, then gracefully withdraw shedding a few leaves.
   Leaving plays the same story in reverse.
   =================================================================================== */
  function mk(w, h) {
    var c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }
  function cl(x, a, b) {
    return x < a ? a : x > b ? b : x;
  }
  function ease(x) {
    x = cl(x, 0, 1);
    return 1 - Math.pow(1 - x, 3);
  }
  function inout(x) {
    x = cl(x, 0, 1);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  }
  function sstep(a, b, x) {
    x = cl((x - a) / (b - a), 0, 1);
    return x * x * (3 - 2 * x);
  }
  var FILTER = (function () {
    try {
      var c = mk(2, 2).getContext("2d");
      c.filter = "blur(2px)";
      return c.filter === "blur(2px)";
    } catch (e) {
      return false;
    }
  })();
  var headC = null;
  function makeHead() {
    headC = mk(130, 160);
    var x = headC.getContext("2d");
    x.drawImage(IM.body, FACE.head[0], FACE.head[1], 130, 160, 0, 0, 130, 160);
    x.globalCompositeOperation = "destination-in";
    var gr = x.createRadialGradient(65, 70, 30, 65, 70, 78);
    gr.addColorStop(0, "rgba(0,0,0,1)");
    gr.addColorStop(0.72, "rgba(0,0,0,1)");
    gr.addColorStop(1, "rgba(0,0,0,0)");
    x.save();
    x.scale(1, 1.12);
    x.fillStyle = gr;
    x.fillRect(0, 0, 130, 160);
    x.restore();
    try {
      var c = mk(4, 4);
      var y = c.getContext("2d");
      y.drawImage(IM.body, FACE.eyeL[0] - 2, FACE.eyeL[1] - 9, 4, 4, 0, 0, 4, 4);
      var p = y.getImageData(1, 1, 1, 1).data;
      skinC = "rgb(" + p[0] + "," + p[1] + "," + p[2] + ")";
    } catch (e) {}
  }
  /* ---- rig: Celine's arms are cut from the "push" pose so they can swing from the shoulder ---- */
  /* ---- rig v2: two bones per arm. Shoulder joint (rotation + light foreshortening) and a wrist joint, so the
   palm stays natural while the arm moves, waves come from the wrist and nothing is ever squashed into a stub. ---- */
  var ARMDEF = {
    L: {
      s: -1,
      pv: [141, 182],
      hand: [-119, -7],
      wr: [30, 222],
      hp: [
        [-6, 116],
        [46, 116],
        [46, 206],
        [44, 208],
        [16, 234],
        [-6, 236],
      ],
      hx: [
        [-6, 116],
        [48, 116],
        [52, 212],
        [24, 248],
        [-6, 248],
      ],
      poly: [
        [0, 96],
        [125, 96],
        [148, 146],
        [145, 153],
        [144, 160],
        [145, 166],
        [140, 172],
        [139, 178],
        [138, 184],
        [137, 196],
        [137, 214],
        [138, 226],
        [140, 232],
        [142, 238],
        [144, 244],
        [140, 248],
        [128, 262],
        [100, 294],
        [70, 312],
        [0, 312],
      ],
    },
    R: {
      s: 1,
      pv: [343, 184],
      hand: [111, -9],
      wr: [449, 229],
      hp: [
        [430, 116],
        [482, 116],
        [482, 248],
        [463, 243],
        [434, 213],
        [430, 209],
      ],
      hx: [
        [426, 116],
        [482, 116],
        [482, 260],
        [458, 260],
        [424, 220],
      ],
      poly: [
        [476, 96],
        [356, 96],
        [320, 146],
        [328, 154],
        [335, 160],
        [338, 166],
        [343, 172],
        [347, 178],
        [351, 184],
        [354, 190],
        [355, 196],
        [351, 202],
        [348, 208],
        [346, 214],
        [344, 220],
        [342, 226],
        [340, 232],
        [337, 238],
        [335, 244],
        [333, 248],
        [345, 262],
        [396, 298],
        [412, 312],
        [476, 312],
      ],
    },
  };
  var PHI0 = 2.14; /* ~123deg: hands together in front of her chest */
  var TORSO,
    ARM = {},
    ARMF = {},
    HAND = {},
    BR = {},
    FIG = mk(HW, HH),
    f = FIG.getContext("2d"),
    RIGC = mk(HW, HH),
    rg = RIGC.getContext("2d");
  PA = mk(HW, HH);
  pa = PA.getContext("2d");
  PB = mk(HW, HH);
  pb = PB.getContext("2d");
  SNAP = mk(HW, HH);
  sn = SNAP.getContext("2d");
  function poly(x, pts) {
    x.beginPath();
    pts.forEach(function (p, i) {
      i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]);
    });
    x.closePath();
  }
  function prepRig() {
    TORSO = mk(HW, HH);
    var t = TORSO.getContext("2d");
    t.drawImage(IM.push, 0, 0, HW, HH);
    t.globalCompositeOperation = "destination-out";
    [
      [0, 158, HW, HH],
      [0, 0, 120, 158],
      [360, 0, HW - 360, 158],
    ].forEach(function (r) {
      t.save();
      t.beginPath();
      t.rect(r[0], r[1], r[2], r[3]);
      t.clip();
      poly(t, ARMDEF.L.poly);
      t.fill();
      poly(t, ARMDEF.R.poly);
      t.fill();
      t.restore();
    });
    ["L", "R"].forEach(function (k) {
      var A = ARMDEF[k];
      var c = mk(HW, HH),
        x = c.getContext("2d");
      x.save();
      poly(x, A.poly);
      x.clip();
      x.drawImage(IM.push, 0, 0, HW, HH);
      x.restore();
      x.globalCompositeOperation = "destination-out";
      var sg = x.createLinearGradient(0, 132, 0, 170);
      sg.addColorStop(0, "rgba(0,0,0,1)");
      sg.addColorStop(1, "rgba(0,0,0,0)");
      x.fillStyle = sg;
      x.fillRect(0, 0, HW, 170);
      x.fillStyle = "#000000";
      poly(x, A.hp);
      x.fill();
      x.globalCompositeOperation = "source-over";
      ARM[k] = c;
      var hc = mk(HW, HH),
        hx = hc.getContext("2d");
      hx.save();
      poly(hx, A.hx);
      hx.clip();
      hx.drawImage(IM.push, 0, 0, HW, HH);
      hx.restore();
      HAND[k] = hc;
      /* feathered copy for when the arm crosses in front of her chest */
      var c2 = mk(HW, HH),
        y = c2.getContext("2d");
      y.drawImage(c, 0, 0);
      y.globalCompositeOperation = "destination-out";
      var x0 = A.s < 0 ? 140 : 338,
        x1 = A.s < 0 ? 112 : 368,
        gr = y.createLinearGradient(x0, 0, x1, 0);
      gr.addColorStop(0, "rgba(0,0,0,1)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      y.fillStyle = gr;
      y.fillRect(Math.min(x0, x1) - 30, 0, Math.abs(x1 - x0) + 60, HH);
      ARMF[k] = c2;
    });
    /* branch looks: mid = crisp, near = soft focus foreground, back = shaded + out of focus */
    var bw = IM.branch.width,
      bh = IM.branch.height;
    function variant(pad, flt, tint) {
      var c = mk(bw + pad * 2, bh + pad * 2),
        x = c.getContext("2d");
      if (FILTER && flt) x.filter = flt;
      x.drawImage(IM.branch, pad, pad);
      x.filter = "none";
      if (tint) {
        x.globalCompositeOperation = "source-atop";
        x.fillStyle = tint;
        x.fillRect(0, 0, c.width, c.height);
      }
      return { c: c, p: pad };
    }
    BR.mid = { c: IM.branch, p: 0 };
    BR.near = variant(6, "blur(1.6px) brightness(1.04) saturate(1.05)", null);
    BR.back = variant(
      8,
      "blur(2.4px) brightness(.62) saturate(.8)",
      FILTER ? "rgba(30,42,24,.18)" : "rgba(25,36,20,.5)",
    );
  }
  /* ---- branches: [side, pivotY, restRotation, scale, tier(0 back · 1 mid · 2 near)] ---- */
  var BDEF = [
    [-1, 70, 0.26, 0.7, 0],
    [1, 96, -0.22, 0.72, 0],
    [-1, 410, -0.14, 0.66, 0],
    [1, 440, 0.18, 0.64, 0],
    [-1, 700, 0.1, 0.62, 0],
    [1, 730, -0.12, 0.62, 0],
    [-1, 34, 0.16, 0.74, 1],
    [1, 58, -0.12, 0.76, 1],
    [-1, 120, 0.1, 0.8, 1],
    [1, 150, -0.06, 0.78, 1],
    [-1, 214, -0.02, 0.92, 1],
    [1, 236, 0.04, 0.9, 1],
    [-1, 340, 0.08, 0.86, 1],
    [1, 362, -0.08, 0.88, 1],
    [-1, 480, -0.05, 0.84, 1],
    [1, 502, 0.06, 0.82, 1],
    [-1, 640, 0.07, 0.8, 1],
    [1, 662, -0.04, 0.8, 1],
    [-1, 800, -0.03, 0.74, 1],
    [1, 818, 0.05, 0.74, 1],
    [1, 282, 0.03, 1.02, 2],
    [-1, 566, -0.04, 1.0, 2],
  ];
  var SLIDE = 215,
    ROT = 0.5,
    NS = 12,
    TIP = [480, 84];
  var BRS = [];
  function tipOut(b, o) {
    var k = b.tier === 0 ? 0.55 : 1,
      oo = Math.min(o, 1.25),
      gx = o * SLIDE * k,
      r = b.r0 + b.dir * oo * ROT * k;
    return CW / 2 - (-gx + b.sc * (Math.cos(r) * TIP[0] - Math.sin(r) * TIP[1]));
  }
  function initBranches() {
    var fr = 0,
      bk = 0;
    BRS = BDEF.map(function (d, i) {
      var b = {
        s: d[0],
        py: d[1],
        r0: d[2],
        sc: d[3],
        tier: d[4],
        dir: d[1] < 300 ? -1 : 1,
        ph: Math.random() * 6.283,
        o: 1.7,
        v: 0,
        b: 0,
        bv: 0,
        a: 0,
        away: 0,
        act: 0,
        awayT: 0,
        latch: 0,
        touched: 0,
        shed: 0,
        rank: d[4] === 0 ? bk++ : fr++,
      };
      b.t0 = tipOut(b, 0);
      b.D = Math.max(60, tipOut(b, 1) - b.t0);
      b.by = b.py + 40 * b.sc;
      return b;
    });
    BRS.sort(function (a, c) {
      return a.tier - c.tier;
    });
  }
  function resetBranches(open) {
    BRS.forEach(function (b) {
      b.o = 1.7;
      b.v = 0;
      b.b = 0;
      b.bv = 0;
      b.a = 0;
      b.away = 0;
      b.latch = 0;
      b.touched = open ? 1 : 0;
      b.shed = 0;
    });
  }
  /* ---- falling olive leaves: flutter, tumble (silver underside), drift ---- */
  var LEAVES = [];
  function leafAt(x, y, dir) {
    LEAVES.push({
      x: x,
      y: y,
      vx: dir * (30 + Math.random() * 70),
      vy: -40 - Math.random() * 60,
      r: Math.random() * 6.283,
      fl: Math.random() * 6.283,
      vf: (Math.random() < 0.5 ? -1 : 1) * (4 + Math.random() * 5),
      sw: Math.random() * 6.283,
      vs: 2 + Math.random() * 1.6,
      s: 0.95 + Math.random() * 0.5,
      a: 1,
      life: 2.4 + Math.random() * 1.4,
      age: 0,
    });
  }
  function stepLeaves(dt) {
    LEAVES = LEAVES.filter(function (l) {
      l.age += dt;
      if (l.age > l.life) return false;
      l.sw += l.vs * dt;
      l.vy += (120 - l.vy) * Math.min(1, dt * 1.8);
      l.vx += (Math.sin(l.sw) * 60 - l.vx) * Math.min(1, dt * 1.5);
      l.x += l.vx * dt;
      l.y += l.vy * dt;
      l.fl += l.vf * dt;
      l.r += Math.cos(l.sw) * dt * 1.4;
      l.a = 1 - sstep(l.life - 0.7, l.life, l.age);
      return true;
    });
  }
  function drawLeaves() {
    LEAVES.forEach(function (l) {
      var fy = Math.cos(l.fl),
        top = fy > 0;
      g.save();
      g.globalAlpha = l.a;
      g.translate(l.x, l.y);
      g.rotate(l.r);
      g.scale(l.s, l.s * Math.max(0.1, Math.abs(fy)));
      var lg = g.createLinearGradient(0, -8, 0, 8);
      if (top) {
        lg.addColorStop(0, "#5A7F47");
        lg.addColorStop(1, "#365029");
      } else {
        lg.addColorStop(0, "#C4CAB2");
        lg.addColorStop(1, "#949D79");
      }
      g.fillStyle = lg;
      g.beginPath();
      g.moveTo(-24, 0);
      g.bezierCurveTo(-12, -8.5, 10, -7, 25, 0);
      g.bezierCurveTo(10, 7, -12, 8.5, -24, 0);
      g.fill();
      g.strokeStyle = top ? "rgba(195,204,168,.55)" : "rgba(85,110,72,.55)";
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(-27, 0);
      g.lineTo(21, 0);
      g.stroke();
      g.restore();
    });
  }
  function tipWorld(b) {
    var k = b.tier === 0 ? 0.55 : 1,
      oo = Math.min(Math.max(b.o, 0), 1.25),
      gx = b.o * SLIDE * k + b.away * 230,
      gy = b.dir * oo * 22 * k + b.away * 50,
      r = b.r0 + b.dir * oo * ROT * k + b.b * 0.6,
      lx = -gx + b.sc * (Math.cos(r) * (TIP[0] - 60) - Math.sin(r) * TIP[1]),
      ly = b.py + gy + b.sc * (Math.sin(r) * (TIP[0] - 60) + Math.cos(r) * TIP[1]);
    return [b.s < 0 ? lx : CW - lx, ly];
  }
  function shed(b, n) {
    var p = tipWorld(b);
    for (var i = 0; i < n; i++) leafAt(p[0] + (Math.random() - 0.5) * 60, p[1] + (Math.random() - 0.5) * 50, b.s);
  }
  /* ---- draw one branch, bent along its length (sliced skeleton) ---- */
  function drawBranch(b, t, trem, g) {
    var alpha = b.a * (1 - b.away);
    if (alpha <= 0.01) return;
    var k = b.tier === 0 ? 0.55 : 1,
      oo = Math.min(Math.max(b.o, 0), 1.25);
    var gx = b.o * SLIDE * k + b.away * 230,
      gy = b.dir * oo * 22 * k + b.away * 50;
    var wind = (Math.sin(t * 1.1 + b.ph) * 0.016 + Math.sin(t * 0.47 + b.ph * 2) * 0.011) * (b.tier === 0 ? 0.7 : 1);
    var r =
      b.r0 +
      b.dir * oo * ROT * k +
      wind +
      trem * (Math.sin(t * 29 + b.ph) * 0.045 + Math.sin(t * 17 + b.ph * 3) * 0.025) +
      b.away * b.dir * 0.2;
    var bend = b.b + Math.sin(t * 1.7 + b.ph) * 0.022 + trem * Math.sin(t * 23 + b.ph) * 0.05;
    var src = b.tier === 0 ? BR.back : b.tier === 2 ? BR.near : BR.mid,
      P = src.p,
      bw = IM.branch.width,
      bh = IM.branch.height,
      sw = bw / NS,
      st = bend / NS,
      sc = b.sc * (1 - b.away * 0.14);
    g.save();
    g.globalAlpha = alpha * (b.tier === 0 ? 0.92 : 1);
    if (b.s < 0) g.translate(-gx, b.py + gy);
    else {
      g.translate(CW + gx, b.py + gy);
      g.scale(-1, 1);
    }
    g.rotate(r);
    g.scale(sc, sc);
    g.translate(-40, 0);
    var yo = -bh * 0.32 - P,
      H = bh + P * 2;
    for (var j = 0; j < NS; j++) {
      var sx = j === 0 ? 0 : P + j * sw,
        dx = j === 0 ? -P : 0,
        w = j === 0 ? sw + P + 3 : j === NS - 1 ? sw + P : sw + 3;
      if (sx + w > src.c.width) w = src.c.width - sx;
      g.drawImage(src.c, sx, 0, w, H, dx, yo, w, H);
      g.translate(sw, 0);
      g.rotate(st);
    }
    g.restore();
  }
  /* foliage is drawn on its own layer whose borders melt away, so no branch ever shows a hard canvas edge */
  var FOL = mk(CW, CH),
    fo = FOL.getContext("2d"),
    FADE = null;
  function makeFade() {
    FADE = mk(CW, CH);
    var x = FADE.getContext("2d");
    function band(x0, y0, x1, y1, rx, ry, rw, rh) {
      var gr = x.createLinearGradient(x0, y0, x1, y1);
      gr.addColorStop(0, "rgba(0,0,0,1)");
      gr.addColorStop(0.55, "rgba(0,0,0,.45)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      x.fillStyle = gr;
      x.fillRect(rx, ry, rw, rh);
    }
    band(0, 0, 130, 0, 0, 0, 130, CH);
    band(CW, 0, CW - 130, 0, CW - 130, 0, 130, CH);
    band(0, 0, 0, 90, 0, 0, CW, 90);
    band(0, CH, 0, CH - 80, 0, CH - 80, CW, 80);
  }
  function foliage(tiers, t, trem) {
    fo.globalCompositeOperation = "source-over";
    fo.clearRect(0, 0, CW, CH);
    BRS.forEach(function (b) {
      if (tiers.indexOf(b.tier) > -1) drawBranch(b, t, b.tier === 0 ? trem * 0.5 : trem, fo);
    });
    fo.globalAlpha = 1;
    fo.globalCompositeOperation = "destination-out";
    fo.drawImage(FADE, 0, 0);
    fo.globalCompositeOperation = "source-over";
    g.drawImage(FOL, 0, 0);
  }
  /* ---- timeline state ---- */
  var mode = "off",
    mT = 0,
    doneCb = null,
    guideReady = false,
    pendingB = null,
    revealedAt = 0;
  var t0 = 0,
    scripted = {};
  var ST = { pose: 1, phi: PHI0, lift: 0.16, d: 1, pres: 0, trem: 0 };
  var ENTER_END = 3.4,
    LEAVE_END = 2.1;
  function start() {
    makeHead();
    sampleSkin();
    prepRig();
    makeFade();
    initBranches();
    requestAnimationFrame(loop);
    if (reduced) {
      mode = "on";
      ST.pose = 0;
      ST.d = 0;
      ST.pres = 1;
      guideReady = true;
      setTimeout(tourKick, 600);
      return;
    }
    var waited = 0;
    (function w() {
      if (!document.getElementById("loader") || waited > 9000) setTimeout(enter, 750);
      else {
        waited += 150;
        setTimeout(w, 150);
      }
    })();
  }
  function enter() {
    LEAVING = null;
    root.classList.remove("is-leaving");
    if (reduced) {
      mode = "on";
      ST.pose = 0;
      ST.d = 0;
      ST.pres = 1;
      flushBubble();
      setTimeout(tourKick, 400);
      return;
    }
    mode = "in";
    mT = now();
    LEAVES = [];
    scripted = {};
    HB.look = 0;
    resetBranches(false);
    RIG.w = 0;
    var fo = 0;
    BRS.forEach(function (b) {
      if (b.tier === 0) b.act = 0.05 + b.rank * 0.07;
      else b.act = b.tier === 2 ? 0.42 + b.rank * 0.0 : 0.08 + fo++ * 0.045;
      b.awayT = b.tier === 0 ? 5.05 + b.rank * 0.06 : 5.2 + b.rank * 0.05;
    });
    ST.pose = 1;
    ST.phi = PHI0;
    ST.lift = 0.16;
    ST.d = 1;
    ST.pres = 0;
    guideReady = false;
  }
  var LEAVING = null,
    LEAVE_P = "palmsup";
  function leave(cb) {
    if (mode === "out" || LEAVING) return;
    leaveNow(cb);
  }
  function leaveNow(cb) {
    if (mode === "out") return;
    LEAVING = null;
    SNAPON = 0;
    doneCb = cb || null;
    stopNarration();
    hideBubble();
    root.classList.add("is-leaving");
    if (reduced) {
      finishLeave();
      return;
    }
    mode = "out";
    mT = now();
    scripted = {};
    resetBranches(true);
    guideReady = false;
    /* start the exit from whatever she is doing now */
    ST.pose = 0;
    BRS.forEach(function (b) {
      b.act = b.tier === 0 ? 0.12 + b.rank * 0.05 : 0.0 + b.rank * 0.03;
      b.awayT = b.tier === 0 ? 1.36 + b.rank * 0.025 : 1.4 + b.rank * 0.025;
    });
    setTimeout(
      function () {
        if (mode === "out" && now() - mT > LEAVE_END) finishLeave();
      },
      (LEAVE_END + 0.6) * 1000,
    );
  }
  function finishLeave() {
    mode = "off";
    ST.pres = 0;
    root.classList.remove("is-leaving");
    var c = doneCb;
    doneCb = null;
    if (c) c();
  }
  function flushBubble() {
    guideReady = true;
    if (pendingB) {
      var p = pendingB;
      pendingB = null;
      showBubble(p[0], p[1], p[2], p[3]);
    }
  }
  window.__olhEnter = enter;
  window.__olhLeave = leave;
  /* choreography of the entrance / exit (the olive-grove reveal) */
  function choreo(e) {
    var S = ST;
    S.pose = 0;
    S.d = 0;
    S.trem = 0;
    if (mode === "in") {
      S.pres = 1;
      if (e > 2.5 && !guideReady) {
        revealedAt = e;
        flushBubble();
      }
    } else if (mode === "out" || mode === "on") {
      S.pres = 1;
    } else {
      S.pres = 0;
    }
  }
  function figToWorld(x, y, S) {
    var ds = 1 - 0.075 * S.d,
      lift = 34 * S.d;
    return [HX + HW / 2 + ds * (x - HW / 2), HY + HH - lift + ds * (y - HH)];
  }
  function armXf(k) {
    var A = ARMDEF[k],
      a = AR[k],
      c0 = Math.cos(a.phi),
      c = (c0 < 0 ? -1 : 1) * Math.max(0.2, Math.abs(c0)),
      l = a.lift,
      rot = A.s < 0 ? l : -l;
    var hx = A.hand[0] * c,
      hy = A.hand[1];
    /* wrist: counter-rotates the palm so it stays upright, plus the gesture's own tilt (and the wave) */
    var wr = (c > 0 ? -rot * 0.8 : 0) + (mode === "on" ? A.s * ((a.ht || 0) + (a.o || 0)) : 0);
    return {
      c: c,
      rot: rot,
      wr: wr,
      hand: [A.pv[0] + Math.cos(rot) * hx - Math.sin(rot) * hy, A.pv[1] + Math.sin(rot) * hx + Math.cos(rot) * hy],
    };
  }

  /* ===================================================================================
   FACE: lips (jaw drop + lip spread/round + teeth + tongue), eyelids, eyebrows, head motion.
   All of it works on the figure canvas in photo coordinates, so it follows every pose.
   =================================================================================== */
  var MO = { x: FACE.mouth[0], y: FACE.mouth[1] },
    MS = mk(64, 48),
    ms = MS.getContext("2d"),
    HDC = mk(130, 160),
    hd = HDC.getContext("2d"),
    HMASK = null,
    BRW = mk(64, 14),
    bw = BRW.getContext("2d");
  function makeHeadMask() {
    HMASK = mk(130, 160);
    var x = HMASK.getContext("2d");
    x.save();
    x.translate(65, 74);
    x.scale(1, 1.18);
    var gr = x.createRadialGradient(0, 0, 40, 0, 0, 62);
    gr.addColorStop(0, "rgba(0,0,0,1)");
    gr.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = gr;
    x.fillRect(-65, -74, 130, 160);
    x.restore();
  }
  function sampleSkin() {
    try {
      var c = mk(24, 8),
        y = c.getContext("2d"),
        q = FACE.eyeL;
      y.drawImage(IM.body, q[0] - 6, q[1] + 6, 12, 4, 0, 0, 12, 4);
      q = FACE.eyeR;
      y.drawImage(IM.body, q[0] - 6, q[1] + 6, 12, 4, 12, 0, 12, 4);
      var p = y.getImageData(0, 0, 24, 4).data,
        r = 0,
        gg = 0,
        bb = 0,
        n = 0;
      for (var i = 0; i < p.length; i += 4) {
        if (p[i + 3] < 200) continue;
        r += p[i];
        gg += p[i + 1];
        bb += p[i + 2];
        n++;
      }
      if (n) {
        r /= n;
        gg /= n;
        bb /= n;
        skinC = "rgb(" + Math.round(r * 0.93) + "," + Math.round(gg * 0.88) + "," + Math.round(bb * 0.86) + ")";
        lidC = "rgba(" + Math.round(r * 0.35) + "," + Math.round(gg * 0.25) + "," + Math.round(bb * 0.22) + ",.9)";
      }
    } catch (e) {}
  }
  function lens(dx, hw) {
    var u = dx / hw;
    return u * u >= 1 ? 0 : Math.pow(1 - u * u, 0.55);
  }
  function drawMouth(o, w) {
    if (o < 0.03 && Math.abs(w - 0.5) < 0.04) return;
    var X0 = Math.round(MO.x) - 32,
      Y0 = Math.round(MO.y) - 14,
      y0 = MO.y - Y0;
    ms.clearRect(0, 0, 64, 48);
    ms.drawImage(FIG, X0, Y0, 64, 48, 0, 0, 64, 48);
    var open = o * 5.6,
      sx = 1 + (w - 0.5) * 0.3,
      hwL = 15.5 * sx,
      cx = MO.x - X0,
      dx,
      i;
    f.save();
    /* chin + jaw (drops a little less than the lower lip) */
    for (i = -26; i <= 26; i++) {
      var sC = open * 0.55 * Math.pow(Math.cos((Math.PI / 2) * Math.min(1, Math.abs(i) / 27)), 2);
      if (sC < 0.05) continue;
      f.drawImage(MS, cx + i, y0 + 6, 1, 24, X0 + cx + i, Y0 + y0 + 6 + sC, 1, 24);
    }
    /* mouth interior */
    if (open > 0.35) {
      var hwI = hwL * 0.86;
      for (i = -Math.ceil(hwI); i <= Math.ceil(hwI); i++) {
        var h = open * lens(i, hwI);
        if (h < 0.3) continue;
        var x = X0 + cx + i,
          y = Y0 + y0 - 0.4;
        f.fillStyle = "#2A0C0E";
        f.fillRect(x, y, 1, h + 0.6);
        if (open > 1.3 && Math.abs(i) < hwI * 0.72) {
          f.fillStyle = "rgba(245,238,227,.92)";
          f.fillRect(x, y, 1, Math.min(1.7, h * 0.34));
        }
        if (open > 3 && Math.abs(i) < hwI * 0.55) {
          f.fillStyle = "rgba(170,74,78,.75)";
          var th = h * 0.3;
          f.fillRect(x, y + h + 0.6 - th, 1, th);
        }
      }
    }
    /* lips: lower lip rides on the jaw, both lips stretch (wide) or pucker (round) */
    for (i = -21; i <= 21; i++) {
      var tap = 1 - sstep(13, 21, Math.abs(i)),
        sxx = 1 + (sx - 1) * tap,
        src = cx + i / sxx,
        sL = open * lens(i, hwL);
      f.drawImage(MS, src, y0, 1, 7, X0 + cx + i, Y0 + y0 + sL, 1, 7);
      f.drawImage(MS, src, y0 - 7, 1, 7, X0 + cx + i, Y0 + y0 - 7, 1, 7);
    }
    f.restore();
  }
  function drawLids(lid) {
    if (lid <= 0.05) return;
    [FACE.eyeL, FACE.eyeR].forEach(function (q) {
      var rx = FACE.ew / 2 + 1.7,
        top = q[1] - FACE.eh * 0.62 - 1.2,
        bot = top + (FACE.eh * 1.24 + 1.4) * lid;
      f.save();
      f.fillStyle = skinC;
      f.shadowColor = skinC;
      f.shadowBlur = 2.2;
      f.beginPath();
      f.moveTo(q[0] - rx, q[1] - 1);
      f.quadraticCurveTo(q[0] - rx * 0.2, top - 2.2, q[0] + rx, q[1] - 1.2);
      f.lineTo(q[0] + rx, Math.min(bot, q[1] + FACE.eh * 0.6));
      f.quadraticCurveTo(q[0], bot + FACE.eh * 0.38 * lid, q[0] - rx, Math.min(bot, q[1] + FACE.eh * 0.6));
      f.closePath();
      f.fill();
      f.shadowBlur = 0;
      if (lid > 0.45) {
        f.globalAlpha = Math.min(1, (lid - 0.45) * 2.2);
        f.strokeStyle = lidC;
        f.lineWidth = 1.05;
        f.lineCap = "round";
        f.beginPath();
        var yb = Math.min(bot, q[1] + FACE.eh * 0.6);
        f.moveTo(q[0] - rx + 1.2, yb - 0.3);
        f.quadraticCurveTo(q[0], yb + FACE.eh * 0.38 * lid - 0.2, q[0] + rx - 1.2, yb - 0.3);
        f.stroke();
      }
      f.restore();
    });
  }
  function drawBrows(b) {
    if (b < 0.05) return;
    var up = b * 1.4;
    bw.clearRect(0, 0, 64, 14);
    bw.drawImage(FIG, FACE.bx, FACE.by, 64, 14, 0, 0, 64, 14);
    f.drawImage(BRW, 0, 0, 64, 14, FACE.bx, FACE.by - up, 64, 14);
  }
  function headMove(hx, hy, hr) {
    if (Math.abs(hx) < 0.05 && Math.abs(hy) < 0.05 && Math.abs(hr) < 0.002) return;
    var H = FACE.head,
      N = FACE.neck;
    hd.globalCompositeOperation = "source-over";
    hd.clearRect(0, 0, 130, 160);
    hd.drawImage(FIG, H[0], H[1], 130, 160, 0, 0, 130, 160);
    hd.globalCompositeOperation = "destination-in";
    hd.drawImage(HMASK, 0, 0);
    f.save();
    f.translate(N[0] + hx, N[1] + hy);
    f.rotate(hr);
    f.translate(-N[0], -N[1]);
    f.drawImage(HDC, H[0], H[1]);
    f.restore();
  }
  /* live faces: chat header + launcher show her talking face */
  var FC = [$("olh-fcv"), $("olh-lcv")].filter(Boolean),
    fcT = 0;
  function liveFaces(t) {
    if (t - fcT < 0.033) return;
    fcT = t;
    FC.forEach(function (c) {
      if (!c.offsetParent) return;
      var x = c.getContext("2d"),
        s = c.width;
      x.clearRect(0, 0, s, s);
      x.drawImage(FIG, FACE.fc[0], FACE.fc[1], FACE.fc[2], FACE.fc[2], 0, 0, s, s);
    });
    root.classList.add("has-live");
  }

  /* ===================================================================================
   CELINE · LED-PIXEL HOLOGRAM ENGINE
   Entrance: a projector pad lights up, a scan beam climbs from her feet to her head and she is
   assembled out of glowing LED pixels that resolve into the real picture, then a short glitch settles.
   Exit: the beam sweeps down, she breaks back into pixels that rise as sparks, and the pad switches off.
   =================================================================================== */
  var PIX = mk(60, 113),
    pxc = PIX.getContext("2d"),
    TFX = mk(HW, HH),
    tf = TFX.getContext("2d"),
    SPARKS = [],
    BAND = 120,
    PI2 = Math.PI * 2;
  function techP(e) {
    return mode === "in" ? inout((e - 0.45) / 1.75) : mode === "out" ? inout((e - 0.3) / 1.25) : 1;
  }
  function padHex(r, rot, sy) {
    g.beginPath();
    for (var i = 0; i < 6; i++) {
      var q = rot + (i * PI2) / 6;
      g[i ? "lineTo" : "moveTo"](Math.cos(q) * r, Math.sin(q) * r * sy);
    }
    g.closePath();
  }
  function techPad(t, e) {
    var a = mode === "in" ? ease(e / 0.45) : mode === "out" ? 1 - inout((e - 1.55) / 0.45) : mode === "on" ? 1 : 0;
    if (a <= 0.01) return;
    var live = mode === "on" ? 0.8 : 1,
      cx = CW / 2,
      cy = CH - 26,
      sx = mode === "out" ? 1 - 0.9 * inout((e - 1.5) / 0.5) : 1,
      A = a * live,
      R = 150,
      SY = 0.125,
      TH = 7,
      i,
      q,
      ph,
      x,
      y;
    if (mode === "in" || mode === "out") {
      var p = techP(e),
        k = mode === "in" ? (1 - sstep(0.82, 1, p)) * a : sstep(0, 0.12, p) * (1 - sstep(0.88, 1, p));
      if (k > 0.01) {
        g.save();
        var cg = g.createLinearGradient(0, cy, 0, HY + 60);
        cg.addColorStop(0, "rgba(73,223,255," + (0.26 * k).toFixed(3) + ")");
        cg.addColorStop(1, "rgba(140,107,255,0)");
        g.fillStyle = cg;
        g.beginPath();
        g.moveTo(cx - 140, cy);
        g.lineTo(cx + 140, cy);
        g.lineTo(cx + 190, HY + 60);
        g.lineTo(cx - 190, HY + 60);
        g.closePath();
        g.fill();
        g.restore();
      }
    }
    g.save();
    g.translate(cx, cy);
    g.scale(sx, 1);
    /* ambient light spilling on the floor */
    g.save();
    g.scale(1, 0.16);
    var gr = g.createRadialGradient(0, 0, 10, 0, 0, 215);
    gr.addColorStop(0, "rgba(73,223,255," + (0.42 * A).toFixed(3) + ")");
    gr.addColorStop(0.6, "rgba(110,90,255," + (0.16 * A).toFixed(3) + ")");
    gr.addColorStop(1, "rgba(110,90,255,0)");
    g.fillStyle = gr;
    g.beginPath();
    g.arc(0, 0, 215, 0, PI2);
    g.fill();
    g.restore();
    g.globalAlpha = A;
    /* the slab's front edge: gives the platform real thickness */
    var fy = R * 0.866 * SY,
      sg = g.createLinearGradient(-R, 0, R, 0);
    sg.addColorStop(0, "rgba(73,223,255,.75)");
    sg.addColorStop(0.5, "rgba(22,34,104,.95)");
    sg.addColorStop(1, "rgba(140,107,255,.75)");
    g.fillStyle = sg;
    g.beginPath();
    g.moveTo(R, 0);
    g.lineTo(R / 2, fy);
    g.lineTo(-R / 2, fy);
    g.lineTo(-R, 0);
    g.lineTo(-R, TH);
    g.lineTo(-R / 2, fy + TH);
    g.lineTo(R / 2, fy + TH);
    g.lineTo(R, TH);
    g.closePath();
    g.fill();
    /* glass top */
    var tg = g.createRadialGradient(0, 0, 8, 0, 0, R);
    tg.addColorStop(0, "rgba(34,58,150,.92)");
    tg.addColorStop(1, "rgba(8,13,42,.9)");
    padHex(R, 0, SY);
    g.fillStyle = tg;
    g.fill();
    g.save();
    padHex(R, 0, SY);
    g.clip();
    /* circuit lines etched in the glass */
    g.lineWidth = 1.6;
    g.strokeStyle = "rgba(73,223,255,.3)";
    padHex(R * 0.72, 0, SY);
    g.stroke();
    padHex(R * 0.44, 0, SY);
    g.stroke();
    g.beginPath();
    for (i = 0; i < 6; i++) {
      q = (i * PI2) / 6 + PI2 / 12;
      g.moveTo(Math.cos(q) * R * 0.38, Math.sin(q) * R * 0.38 * SY);
      g.lineTo(Math.cos(q) * R, Math.sin(q) * R * SY);
    }
    g.stroke();
    /* radar sweep */
    if (!reduced) {
      var sw = t * 1.25;
      for (i = 0; i < 14; i++) {
        g.fillStyle = "rgba(73,223,255," + (0.36 * (1 - i / 14)).toFixed(3) + ")";
        g.beginPath();
        g.moveTo(0, 0);
        g.ellipse(0, 0, R * 1.1, R * 1.1 * SY, 0, sw - (i + 1) * 0.085, sw - i * 0.085 + 0.01);
        g.closePath();
        g.fill();
      }
      g.strokeStyle = "rgba(225,250,255,.9)";
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(Math.cos(sw) * R, Math.sin(sw) * R * SY);
      g.stroke();
    }
    g.restore();
    /* energy pulse travelling out from her feet */
    if (!reduced) {
      ph = (t * 0.42) % 1;
      g.globalAlpha = A * (1 - ph);
      g.strokeStyle = "#8C6BFF";
      g.lineWidth = 3;
      padHex(26 + ph * (R - 26), 0, SY);
      g.stroke();
      g.globalAlpha = A;
    }
    /* counter-rotating inner frames */
    g.lineWidth = 2.6;
    g.strokeStyle = "rgba(140,107,255,.95)";
    padHex(R * 0.66, reduced ? 0.26 : t * 0.55, SY);
    g.stroke();
    g.fillStyle = "rgba(73,223,255,.2)";
    g.strokeStyle = "rgba(190,244,255,.95)";
    g.lineWidth = 2.2;
    padHex(R * 0.3, reduced ? 0 : -t * 0.9, SY);
    g.fill();
    g.stroke();
    /* glowing rim */
    var rg = g.createLinearGradient(-R, 0, R, 0);
    rg.addColorStop(0, "#49DFFF");
    rg.addColorStop(0.5, "#DFF8FF");
    rg.addColorStop(1, "#8C6BFF");
    g.strokeStyle = rg;
    g.lineWidth = 4.5;
    g.shadowColor = "#49DFFF";
    g.shadowBlur = 20;
    padHex(R, 0, SY);
    g.stroke();
    g.shadowBlur = 0;
    /* data packets running along the circuit lines */
    if (!reduced) {
      for (i = 0; i < 6; i++) {
        q = (i * PI2) / 6 + PI2 / 12;
        ph = (t * 0.6 + i * 0.37) % 1;
        x = Math.cos(q) * R * (0.38 + 0.58 * ph);
        y = Math.sin(q) * R * (0.38 + 0.58 * ph) * SY;
        g.globalAlpha = A * Math.sin(ph * Math.PI);
        g.fillStyle = i % 2 ? "#8C6BFF" : "#DFF8FF";
        g.fillRect(x - 3.5, y - 2, 7, 4);
      }
      g.globalAlpha = A;
    }
    /* corner emitters with light pillars */
    for (i = 0; i < 6; i++) {
      q = (i * PI2) / 6;
      x = Math.cos(q) * R;
      y = Math.sin(q) * R * SY;
      var back = Math.sin(q) < -0.01,
        hh = reduced ? 26 : 24 + 12 * Math.sin(t * 2.3 + i * 1.9),
        c = i % 2 ? "140,107,255" : "73,223,255";
      g.globalAlpha = A * (back ? 0.5 : 1);
      var pg = g.createLinearGradient(0, y, 0, y - hh);
      pg.addColorStop(0, "rgba(" + c + ",.95)");
      pg.addColorStop(1, "rgba(" + c + ",0)");
      g.fillStyle = pg;
      g.fillRect(x - 2, y - hh, 4, hh);
      g.fillStyle = "#EFFBFF";
      g.shadowColor = "rgb(" + c + ")";
      g.shadowBlur = 14;
      g.beginPath();
      g.arc(x, y, 4.2, 0, PI2);
      g.fill();
      g.shadowBlur = 0;
    }
    /* motes of light lifting off the platform */
    if (!reduced) {
      for (i = 0; i < 9; i++) {
        ph = (t * 0.3 + i * 0.213) % 1;
        x = Math.sin(i * 12.9898) * R * 0.86;
        y = Math.cos(i * 4.37) * R * 0.5 * SY - ph * 74;
        g.globalAlpha = A * (1 - ph) * 0.75;
        g.fillStyle = i % 3 ? "rgb(73,223,255)" : "rgb(140,107,255)";
        g.fillRect(x, y, 3.6, 3.6);
      }
    }
    g.restore();
  }
  function techPart(src, y0, y1, al, dx) {
    y0 = Math.max(0, Math.round(y0));
    y1 = Math.min(HH, Math.round(y1));
    if (y1 <= y0 || al <= 0) return;
    g.globalAlpha = al;
    g.drawImage(src, 0, y0, HW, y1 - y0, dx || 0, y0, HW, y1 - y0);
  }
  function techFig(t, e) {
    if (mode !== "in" && mode !== "out") {
      if (VON) {
        var vb = CVID.box;
        g.drawImage(CVID.canvas, vb.x, vb.y, vb.w, vb.h);
      } else g.drawImage(FIG, 0, 0);
      return;
    }
    var p = techP(e),
      inn = mode === "in",
      by = inn ? (HH + BAND) * (1 - p) - BAND : (HH + BAND) * p - BAND;
    /* the figure as an LED wall: coarse pixels, cyan light, dark grid between the diodes */
    pxc.clearRect(0, 0, 60, 113);
    pxc.drawImage(FIG, 0, 0, 60, 113);
    tf.setTransform(1, 0, 0, 1, 0, 0);
    tf.globalAlpha = 1;
    tf.globalCompositeOperation = "source-over";
    tf.clearRect(0, 0, HW, HH);
    tf.imageSmoothingEnabled = false;
    tf.drawImage(PIX, 0, 0, HW, HH);
    tf.globalCompositeOperation = "source-atop";
    tf.fillStyle = "rgba(73,223,255,.4)";
    tf.fillRect(0, 0, HW, HH);
    tf.fillStyle = "rgba(6,10,28,.6)";
    for (var x = 0; x < HW; x += 8) tf.fillRect(x, 0, 1.6, HH);
    for (var y = 0; y < HH; y += 8) tf.fillRect(0, y, HW, 1.6);
    tf.globalCompositeOperation = "source-over";
    /* settling glitch: just after she is complete (entrance) / just before she breaks up (exit) */
    var gw = inn ? sstep(2.15, 2.25, e) * (1 - sstep(2.75, 3.05, e)) : 1 - sstep(0.2, 0.42, e),
      fr = Math.floor(t * 20),
      h1 = Math.abs(Math.sin(fr * 12.9898) * 43758.5453) % 1,
      h2 = Math.abs(Math.sin(fr * 78.233) * 12543.123) % 1;
    var gx = gw > 0.01 && h1 < 0.5 ? (h2 - 0.5) * 16 * gw : 0;
    g.save();
    techPart(TFX, by, by + BAND, 0.95, 0); /* pixel band */
    techPart(FIG, by + BAND * 0.55, by + BAND, 0.55, 0); /* pixels resolving into the picture */
    techPart(FIG, by + BAND, HH, gx ? 0.82 : 1, gx); /* finished part */
    if (gx) {
      techPart(TFX, by + BAND, HH, 0.3, -gx);
      var sy = by + BAND + h2 * (HH - by - BAND - 40);
      techPart(FIG, sy, sy + 26, 1, gx * -2.2);
    }
    if (by > -2 && by < HH) {
      g.globalAlpha = 1;
      var lg = g.createLinearGradient(30, 0, HW - 30, 0);
      lg.addColorStop(0, "rgba(73,223,255,0)");
      lg.addColorStop(0.5, "rgba(225,250,255,.96)");
      lg.addColorStop(1, "rgba(140,107,255,0)");
      g.fillStyle = lg;
      g.shadowColor = "#49DFFF";
      g.shadowBlur = 24;
      g.fillRect(30, by - 2, HW - 60, 4);
      g.shadowBlur = 0;
      for (var i = 0; i < 2; i++)
        SPARKS.push({
          x: HX + 130 + Math.random() * (HW - 260),
          y: HY + by + Math.random() * BAND * 0.7,
          vy: -(50 + Math.random() * 110),
          s: 3 + Math.random() * 5,
          a: 1,
          c: Math.random() < 0.6 ? "73,223,255" : "140,107,255",
        });
    }
    g.restore();
  }
  function techFx(dt) {
    if (!SPARKS.length) return;
    SPARKS = SPARKS.filter(function (s) {
      s.y += s.vy * dt;
      s.a -= dt * 1.6;
      return s.a > 0;
    });
    g.save();
    SPARKS.forEach(function (s) {
      g.fillStyle = "rgba(" + s.c + "," + s.a.toFixed(2) + ")";
      g.fillRect(s.x, s.y, s.s, s.s);
    });
    g.restore();
  }
  var mouth = { o: 0, w: 0.5 };
  /* ---- filmed Celine (04b-celine-video.js): which clip fits what she is doing right now ---- */
  var CVID = window.CELINE_VIDEO || null,
    VON = false;
  function vidWant() {
    if (BYE) return "bye";
    var speaking = !!SPK || (NQ.active && !NQ.silent && canVoice()) || (PX.on && PX.state === "play");
    if (speaking) {
      var n = GS.name;
      return n === "wave" ? "greet" : n === "present" || n === "count" ? "present" : "talk";
    }
    if (busy || HB.think || HB.listen > 0.15 || (root.classList.contains("is-open") && now() - HB.typeT < 2.5))
      return "listen";
    return "idle";
  }
  function vidOn() {
    if (!CVID || mode !== "on") return false;
    try {
      return CVID.tick(vidWant(), GS.t0, contentSide() === "R");
    } catch (e) {
      CVID = null;
      return false;
    }
  }
  function loop(ts) {
    requestAnimationFrame(loop);
    if (!vis || document.hidden) {
      t0 = 0;
      return;
    }
    if (window.OLGA_GOV && !OLGA_GOV.allow(ts)) return;
    var t = ts / 1000,
      dt = Math.min(0.05, t0 ? t - t0 : 0.016);
    t0 = t;
    var m0 = mode;
    var e = mode === "in" || mode === "out" ? now() - mT : 99;
    if (mode === "in" && e > ENTER_END) {
      mode = "on";
      RIG.w = 0;
      AR.L = armState();
      AR.R = armState();
      PS.prev = "body";
      PS.cur = "clasp";
      PS.k = 1;
      PS.w = 0;
      PS.tk = 0;
      PS.D = { L: 0, R: 0 };
      PS.pk = { L: 1, R: 1 };
      PS.frz = now() + 0.3;
      PS.q = [];
      PS.until = now() + 1.2;
      PS.idleT = now() + 12;
      guideReady || flushBubble();
      setTimeout(tourKick, 300);
    }
    if (mode === "out" && e > LEAVE_END) {
      finishLeave();
    }
    choreo(e);
    var S = ST;
    if (mode === "in") {
      if (e > 4 && !scripted.a) {
        scripted.a = 1;
        idle.tg = 1;
        idle.until = t + 0.85;
        idle.next = t + 30;
      }
      if (e > 4.9 && !scripted.b) {
        scripted.b = 1;
        idle.tg = -1;
        idle.until = t + 0.8;
      }
    }
    /* arms: entrance/exit choreography, or the live gesture engine */
    if (mode === "on") {
      S.pose = 0;
    }
    if (mode !== m0 && (mode === "in" || mode === "out")) {
      e = now() - mT;
      choreo(e);
      S = ST;
      ["L", "R"].forEach(function (k) {
        var a = AR[k];
        a.phi = S.phi;
        a.lift = S.lift;
        a.o = 0;
        a.ht = 0;
        a.vp = a.vl = a.vh = 0;
      });
    } else {
      ["L", "R"].forEach(function (k) {
        var a = AR[k];
        a.phi = S.phi;
        a.lift = S.lift;
        a.o = 0;
        a.ht = 0;
        a.vp = a.vl = a.vh = 0;
      });
    }
    var pl = HB.look;
    stepHead(dt, t);
    /* the voice accent reaches arms and body through a spring, so syllables never make her twitch */
    for (var bsN = Math.max(1, Math.ceil(dt / 0.012)), bsH = dt / bsN, bsI = 0; bsI < bsN; bsI++) {
      BS.v += (324 * ((BEAT.v || 0) - BS.x) - 36 * BS.v) * bsH;
      BS.x += BS.v * bsH;
    }
    if (!isFinite(BS.x) || !isFinite(BS.v) || Math.abs(BS.x) > 8) {
      BS.x = 0;
      BS.v = 0;
    }
    var m = mode === "on" && canVoice() ? mouthNow() : null,
      tgO = m ? m.o : 0,
      tgW = m ? m.w : 0.5;
    mouth.o += (tgO - mouth.o) * (1 - Math.exp(-dt * (tgO > mouth.o ? 34 : 20)));
    mouth.w += (tgW - mouth.w) * (1 - Math.exp(-dt * 18));
    var lid = blinkV > 0 ? Math.sin(blinkV * Math.PI) : 0;
    g.clearRect(0, 0, CW, CH);
    if (S.pres <= 0 && mode !== "in" && mode !== "out") {
      LEAVES.length && (stepLeaves(dt), drawLeaves());
      return;
    }
    /* hands in world space -> drive the branches */
    var aL = armXf("L"),
      aR = armXf("R"),
      hL = figToWorld(aL.hand[0], aL.hand[1], S),
      hR = figToWorld(aR.hand[0], aR.hand[1], S);
    var gain = S.pose * cl((0.8 - S.d) / 0.2, 0, 1),
      bodyP = ease(cl((0.62 - S.d) / 0.62, 0, 1));
    var branchesOn = false;
    if (branchesOn) {
      if (mode === "in" && e > 1.35 && !scripted.r1) {
        scripted.r1 = 1;
        BRS.forEach(function (b) {
          if (b.tier && b.by < 420) {
            b.v += (Math.random() - 0.3) * 0.9;
            b.bv += (Math.random() - 0.5) * 1.2;
          }
        });
      }
      if (mode === "in" && e > 1.57 && !scripted.r2) {
        scripted.r2 = 1;
        BRS.forEach(function (b) {
          if (b.tier && b.by < 460) {
            b.v += Math.random() * 0.7;
            b.bv += (Math.random() - 0.5) * 1;
          }
          if (b.tier && Math.random() < 0.25) shed(b, 1);
        });
      }
      if (mode === "out" && e > 1.6 && !scripted.r3) {
        scripted.r3 = 1;
        BRS.forEach(function (b) {
          if (b.tier) {
            b.v -= Math.random() * 0.6;
            b.bv += (Math.random() - 0.5) * 1.3;
          }
        });
      }
      var dLook = HB.look - pl;
      BRS.forEach(function (b) {
        var le = e - b.act;
        if (le < 0) {
          b.o = 1.7;
          b.a = 0;
          return;
        }
        b.a = Math.min(1, b.a + dt / 0.38);
        var tgt = 0;
        if (b.tier > 0) {
          var H = b.s < 0 ? hL : hR,
            hx = b.s < 0 ? H[0] : CW - H[0],
            out = CW / 2 - hx,
            req = cl((out + 18 - b.t0) / b.D, 0, 1.12),
            w = 1 - sstep(110, 260, Math.abs(H[1] - b.by));
          var hand = gain * w * req,
            body = bodyP * (0.62 + 0.4 * sstep(260, 480, b.by));
          tgt = Math.max(hand, body);
          if (hand > 0.15 && !b.touched) {
            b.touched = 1;
            b.v += 0.6;
            b.bv += b.dir * 0.8;
            if (Math.random() < 0.6) shed(b, 1 + ((Math.random() * 2) | 0));
          }
          if (mode === "in" && e > 1.65) b.latch = Math.max(b.latch, 0.9 * Math.min(tgt, 1));
          if (mode === "in") tgt = Math.max(tgt, b.latch);
          if (Math.abs(dLook) > 0.002 && (dLook > 0 ? b.s > 0 : b.s < 0)) {
            b.bv += dLook * b.dir * -6;
            b.v += Math.abs(dLook) * 1.5;
          }
        } else tgt = 0.45 * bodyP;
        var pushing = tgt > b.o + 0.02 && b.tier > 0 && le > 0.6,
          k = pushing ? 190 : b.tier === 2 ? 55 : 80,
          c = pushing ? 22 : b.tier === 2 ? 6.5 : 8.5;
        var n = 3,
          h = dt / n;
        for (var j = 0; j < n; j++) {
          var acc = -k * (b.o - tgt) - c * b.v;
          b.v += acc * h;
          b.o += b.v * h;
          var bt = cl(-0.085 * b.dir * b.v, -0.4, 0.4) + (pushing ? -0.1 * b.dir : 0);
          b.bv += (-150 * (b.b - bt) - 8 * b.bv) * h;
          b.b += b.bv * h;
        }
        var ae = e - b.awayT;
        if (ae > 0 && ae < 0.6 && !b.shed) {
          b.shed = 1;
          if (b.tier && Math.random() < 0.7) shed(b, 1 + ((Math.random() * 2) | 0));
        }
        b.away = ae > 0 ? inout(ae / 0.95) : 0;
      });
    }
    techPad(t, e);
    if (branchesOn) foliage([0], t, S.trem);
    /* ---- Celine ---- */
    if (S.pres > 0) {
      f.setTransform(1, 0, 0, 1, 0, 0);
      f.globalCompositeOperation = "source-over";
      f.globalAlpha = 1;
      f.clearRect(0, 0, HW, HH);
      var arms = [
          ["L", aL],
          ["R", aR],
        ],
        pw = S.pose <= 0.001 ? 0 : S.pose >= 0.999 ? 1 : S.pose * S.pose * (3 - 2 * S.pose);
      function drawArm(k, a, front) {
        var A = ARMDEF[k],
          px = A.pv[0],
          py = A.pv[1],
          wx = A.wr[0] - px,
          wy = A.wr[1] - py;
        rg.save();
        rg.translate(px, py);
        rg.rotate(a.rot);
        rg.scale(a.c, 1);
        rg.save();
        rg.translate(wx, wy);
        rg.scale(1 / a.c, 1);
        rg.rotate(a.wr);
        rg.scale(a.c, 1);
        rg.translate(-wx, -wy);
        rg.drawImage(HAND[k], -px, -py);
        rg.restore();
        rg.drawImage(front ? ARMF[k] : ARM[k], -px, -py);
        rg.restore();
      }
      if (pw > 0) {
        rg.setTransform(1, 0, 0, 1, 0, 0);
        rg.globalCompositeOperation = "source-over";
        rg.globalAlpha = 1;
        rg.clearRect(0, 0, HW, HH);
        arms.forEach(function (x) {
          if (x[1].c >= 0) drawArm(x[0], x[1], false);
        });
        rg.drawImage(TORSO, 0, 0);
        arms.forEach(function (x) {
          if (x[1].c < 0) drawArm(x[0], x[1], true);
        });
      }
      /* body*(1-w) + rig*w: an exact dissolve, so no ghost hands or double sleeves */
      VON = vidOn();
      if (VON) {
        var vb = CVID.box;
        f.drawImage(CVID.canvas, vb.x, vb.y, vb.w, vb.h);
      } else f.drawImage(IM.body, 0, 0, HW, HH);
      f.globalAlpha = 1;
      /* face: lips, eyelids, brows -> then the whole head moves (turn, nod, tilt) */
      if (S.d < 0.5 && !VON) {
        drawMouth(mouth.o, mouth.w);
        drawLids(lid);
        HB.bv = (HB.bv || 0) + (HB.brow * 0.9 + HB.joy * 0.4 - (HB.bv || 0)) * Math.min(1, dt * 9);
        drawBrows(HB.bv);
      }
      var hx = HB.look * 2.8,
        hy = HB.nod * 1.6 + (HB.nodBase || 0) * 1.4,
        hr = cl(HB.look * 0.028 + HB.tilt * 0.032, -0.04, 0.04);
      if (!reduced && !VON) headMove(hx, hy, hr);
      /* depth: in the shade behind the hedge she is darker, softer and a touch smaller */
      if (S.d > 0.01) {
        f.globalCompositeOperation = "source-atop";
        f.fillStyle = "rgba(20,29,16," + (0.74 * S.d).toFixed(3) + ")";
        f.fillRect(0, 0, HW, HH);
        f.globalCompositeOperation = "source-over";
      }
      if (mode === "on") liveFaces(t);
      pxDraw();
      /* body: breathing, weight shifts, lean into the conversation */
      var talk = SPK ? 1 : 0;
      HB.lean = (HB.lean || 0) + ((talk ? 1 : 0) - (HB.lean || 0)) * Math.min(1, dt * 2);
      /* every extra sway eases in and out, so a reaction never kicks the body */
      HB.ps =
        (HB.ps || 0) +
        ((GS.name === "present" && NQ.active ? lookToContent() * 0.006 : 0) - (HB.ps || 0)) * Math.min(1, dt * 3);
      HB.je = (HB.je || 0) + (HB.joy - (HB.je || 0)) * Math.min(1, dt * (HB.joy > (HB.je || 0) ? 6 : 3));
      PS.bs = (PS.bs || 0) + ((mode === "on" ? PS.bob : 0) - (PS.bs || 0)) * Math.min(1, dt * 8);
      var sway = reduced
        ? 0
        : Math.sin(t * 0.9) * 0.008 +
          Math.sin(t * 0.37) * 0.006 +
          HB.look * 0.007 +
          HB.ps +
          HB.je * Math.sin(t * 9) * 0.01;
      var br = reduced ? 1 : 1 + Math.sin(t * 1.6) * 0.0045,
        bob = reduced ? 0 : Math.sin(t * 1.6) * 1.4 - BS.x * 1.2 - 4 * pw * (1 - pw) * 2.4 - PS.bs * 0.9,
        ds = (1 - 0.075 * S.d) * (1 + HB.lean * 0.012),
        lift = 34 * S.d;
      if (VON) {
        sway = 0;
        br = 1;
        bob = 0;
      } /* filmed footage moves on its own */
      g.save();
      g.globalAlpha = S.pres;
      g.translate(HX + HW / 2, HY + HH - lift);
      g.rotate(sway);
      g.scale(ds * (1 + (br - 1) * 0.4), ds * br);
      g.translate(-HW / 2, -HH + bob);
      if (FILTER && S.d > 0.03) g.filter = "blur(" + (S.d * 2.4).toFixed(2) + "px)";
      techFig(t, e);
      g.restore();
    }
    if (branchesOn) foliage([1, 2], t, S.trem);
    techFx(dt);
  }
  function hitHala(ev) {
    var r = cv.getBoundingClientRect(),
      x = ((ev.clientX - r.left) / r.width) * CW;
    return (mode === "on" || (mode === "in" && guideReady)) && x > HX + 90 && x < HX + HW - 90;
  }
  /* ===================================================================================
   CELINE · PRODUCT EXPLAINER (inside the product details card)
   Every time a product is opened, Celine appears at the top of its card, live (same face,
   lips and gestures as on the page), and explains that product in her own recorded voice.
   Texts + clips: window.CELINE_PRODUCT_GUIDE (08-celine-product-guide.js), one entry per
   product id: {ar:{t:[sentences],src|a:clip,d:seconds,c:[sentence end times]},en:{...}}.
   Called by the storefront at the end of renderDetails(): window.CELINE_product(id).
   =================================================================================== */
  var PX = {
    on: false,
    id: null,
    L: "ar",
    gen: 0,
    state: "idle",
    el: null,
    cv: null,
    live: 0,
    buf: {},
    t0: 0,
    dur: 0,
    sg: 0,
    seg: -1,
    gt: 0,
  };
  var PXC = [24, 6, 260]; /* head-and-shoulders crop of the figure canvas: x, y, size */
  var PXT = {
    ar: {
      who: "سيلين",
      sub: "تشرح لك هذا المنتج",
      stop: "إيقاف",
      play: "اسمع الشرح",
      again: "أعيدي الشرح",
      mute: "كتم صوت الشرح",
      load: "لحظة…",
      off: "الصوت مكتوم — اضغط «اسمع الشرح» لتسمعني",
    },
    en: {
      who: "Celine",
      sub: "explains this product",
      stop: "Stop",
      play: "Hear the explanation",
      again: "Explain again",
      mute: "Mute explanations",
      load: "One moment…",
      off: "Voice is muted — select “Hear the explanation” to listen",
    },
  };
  function pxEntry(id, L) {
    var gd = window.CELINE_PRODUCT_GUIDE || {},
      e = gd[id] || gd[String(id)];
    return e && e[L] && e[L].t && e[L].t.length ? e[L] : null;
  }
  function pxBuf(id, L) {
    var k = id + "." + L;
    if (PX.buf[k]) return PX.buf[k];
    var v = pxEntry(id, L);
    PX.buf[k] = (
      v.src
        ? fetch(v.src).then(function (r) {
            if (!r.ok) throw 0;
            return r.arrayBuffer();
          })
        : Promise.resolve(b64buf(v.a))
    ).then(decode);
    PX.buf[k].catch(function () {
      delete PX.buf[k];
    });
    return PX.buf[k];
  }
  function pxDraw() {
    var c = PX.cv;
    if (!PX.on || !c || !c.isConnected) return;
    var x = c.getContext("2d");
    x.clearRect(0, 0, c.width, c.height);
    x.drawImage(FIG, PXC[0], PXC[1], PXC[2], PXC[2], 0, 0, c.width, c.height);
    if (!PX.live) {
      PX.live = 1;
      PX.el.classList.add("is-live");
    }
  }
  function pxState(s) {
    PX.state = s;
    var el = PX.el;
    if (!el) return;
    var t = PXT[PX.L],
      b = el.querySelector(".cpx-play"),
      m = el.querySelector(".cpx-mute"),
      n = el.querySelector(".cpx-note");
    el.classList.toggle("is-talking", s === "play");
    el.classList.toggle("is-done", s === "done");
    b.disabled = s === "load";
    b.innerHTML =
      s === "play"
        ? "<i>❚❚</i>" + esc(t.stop)
        : s === "load"
          ? esc(t.load)
          : s === "done"
            ? "<i>↻</i>" + esc(t.again)
            : "<i>▶</i>" + esc(t.play);
    m.hidden = s !== "play";
    n.hidden = !(s === "idle" && !voiceOn);
    if (s !== "play") {
      el.querySelector(".cpx-bar i").style.width = s === "done" ? "100%" : "0%";
      [].forEach.call(el.querySelectorAll(".cpx-text span"), function (x) {
        x.className = "";
      });
    }
  }
  function pxSeg(i) {
    if (i === PX.seg || !PX.el) return;
    PX.seg = i;
    [].forEach.call(PX.el.querySelectorAll(".cpx-text span"), function (x, k) {
      x.className = k < i ? "was" : k === i ? "now" : "next";
    });
    var a = PX.el.querySelector(".cpx-text .now");
    if (
      a &&
      a.scrollIntoView &&
      PX.el.querySelector(".cpx-text").scrollHeight > PX.el.querySelector(".cpx-text").clientHeight + 4
    )
      a.scrollIntoView({ block: "nearest" });
  }
  function pxTick(my) {
    if (my !== PX.gen || PX.state !== "play") return;
    if (spkGen !== PX.sg) {
      pxState("idle");
      try {
        gesture("rest");
      } catch (e) {}
      return;
    } /* something else took her voice */
    var v = pxEntry(PX.id, PX.L),
      t = Math.max(0, AC.currentTime - PX.t0),
      cuts = (v && v.c) || [],
      i = 0;
    while (i < cuts.length && t >= cuts[i]) i++;
    if (i !== PX.seg) {
      pxSeg(i);
      PX.gt = now();
      try {
        gesture(i === 0 ? "present" : i % 2 ? "count" : "open", v.t[i] || "");
      } catch (e) {}
    } else if (now() - PX.gt > 3.6) {
      PX.gt = now();
      try {
        gesture(["talk", "present", "open", "talk", "count"][Math.floor(t / 3.6) % 5], "");
      } catch (e) {}
    }
    PX.el.querySelector(".cpx-bar i").style.width = Math.min(100, (t / (PX.dur || 1)) * 100).toFixed(1) + "%";
    requestAnimationFrame(function () {
      pxTick(my);
    });
  }
  function pxPlay() {
    if (!PX.on || !PX.el) return;
    var id = PX.id,
      L = PX.L,
      my = ++PX.gen;
    PX.seg = -1;
    xClear();
    stopNarration();
    hideBubble();
    unlockAudio();
    if (!voiceOn || !AC) {
      pxState("idle");
      return;
    }
    if (AC.state === "suspended") {
      try {
        AC.resume();
      } catch (e) {}
    }
    pxState("load");
    pxBuf(id, L).then(
      function (buf) {
        if (my !== PX.gen || !PX.on) return;
        stopAudio();
        var g = spkGen,
          s = AC.createBufferSource();
        s.buffer = buf;
        s.connect(analyser);
        SPK = { kind: "live", src: s, q: false };
        root.classList.add("is-talking");
        PX.sg = g;
        PX.dur = buf.duration;
        PX.t0 = AC.currentTime + 0.05;
        s.onended = function () {
          if (g === spkGen) {
            SPK = null;
            root.classList.remove("is-talking");
          }
          if (my === PX.gen && PX.state === "play") {
            pxState("done");
            try {
              gesture("rest");
            } catch (e) {}
          }
        };
        try {
          s.start(PX.t0);
        } catch (e) {
          SPK = null;
          pxState("idle");
          return;
        }
        pxState("play");
        pxTick(my);
      },
      function () {
        if (my === PX.gen) pxState("idle");
      },
    );
  }
  function pxStop() {
    PX.gen++;
    if (PX.state === "play" || PX.state === "load") {
      if (SPK && spkGen === PX.sg) stopAudio();
      try {
        gesture("rest");
      } catch (e) {}
    }
    pxState("idle");
  }
  function pxMount(id, L) {
    var body = document.getElementById("detailsBody"),
      v = pxEntry(id, L);
    if (!body || !v) return null;
    var old = body.querySelector(".cpx");
    if (old) old.remove();
    var t = PXT[L],
      el = document.createElement("section");
    el.className = "cpx";
    el.dir = L === "ar" ? "rtl" : "ltr";
    el.lang = L;
    el.setAttribute("aria-label", t.who + " — " + t.sub);
    el.innerHTML =
      '<div class="cpx-face"><img alt="" src="' +
      esc(IMG.face || "") +
      '"><canvas width="260" height="260" aria-hidden="true"></canvas><i></i></div>' +
      '<div class="cpx-main"><div class="cpx-head"><b>' +
      esc(t.who) +
      "</b><span>" +
      esc(t.sub) +
      '</span><em aria-hidden="true"><i></i><i></i><i></i><i></i></em></div>' +
      '<p class="cpx-text">' +
      v.t
        .map(function (s) {
          return "<span>" + esc(s) + "</span>";
        })
        .join(" ") +
      "</p>" +
      '<div class="cpx-bar" aria-hidden="true"><i></i></div>' +
      '<div class="cpx-row"><button type="button" class="cpx-btn cpx-play"></button><button type="button" class="cpx-btn cpx-ghost cpx-mute" hidden>🔇 ' +
      esc(t.mute) +
      '</button><small class="cpx-note" hidden>' +
      esc(t.off) +
      "</small></div></div>";
    body.insertBefore(el, body.firstChild);
    el.querySelector(".cpx-play").onclick = function () {
      if (PX.state === "play") {
        pxStop();
        return;
      }
      if (!voiceOn) {
        voiceOn = true;
        try {
          sessionStorage.setItem("olh-voice", "1");
        } catch (e) {}
        ui();
        spkUi();
      }
      interacted = true;
      pxPlay();
    };
    el.querySelector(".cpx-mute").onclick = function () {
      voiceOn = false;
      try {
        sessionStorage.setItem("olh-voice", "0");
      } catch (e) {}
      ui();
      spkUi();
      pxStop();
    };
    return el;
  }
  function pxOpen(id) {
    var L = curLang();
    if (!pxEntry(id, L)) return;
    if (PX.on) pxStop();
    PX.on = true;
    PX.id = id;
    PX.L = L;
    PX.live = 0;
    PX.el = pxMount(id, L);
    if (!PX.el) {
      PX.on = false;
      return;
    }
    PX.cv = PX.el.querySelector("canvas");
    interacted = true;
    unlockAudio();
    try {
      cancelBye();
    } catch (e) {}
    if (root.classList.contains("is-open")) setOpen(false);
    /* she must be on stage for her face to be alive: bring her back if the visitor had sent her away */
    if (root.classList.contains("is-hidden") || mode === "off" || mode === "out" || LEAVING) {
      root.classList.remove("is-hidden");
      try {
        enter();
      } catch (e) {}
    }
    pxState("idle");
    pxPlay();
  }
  function pxClose() {
    if (!PX.on) return;
    pxStop();
    PX.on = false;
    PX.id = null;
    PX.el = null;
    PX.cv = null;
  }
  window.CELINE_product = pxOpen;
  (function () {
    var d = document.getElementById("detailsDialog");
    if (d) d.addEventListener("close", pxClose);
  })();

  /* debug / QA hooks (harmless in production) */
  window.__olhDebug = {
    blink: function () {
      blinkV = 1;
    },
    gesture: gesture,
    say: say,
    narrate: function (id) {
      seen[id] = 1;
      narrate(tourItems(id), id);
    },
    state: function () {
      return {
        px: { on: PX.on, id: PX.id, state: PX.state, seg: PX.seg, live: PX.live },
        mode: mode,
        ps: PS.cur,
        pk: PS.k,
        gl: !!GLR,
        rig: RIG.w,
        pose: ST.pose,
        g: GS.name,
        spk: SPK ? SPK.kind : null,
        o: mouth.o,
        w: mouth.w,
        AR: AR,
        HB: HB,
        NQ: { active: NQ.active, i: NQ.i, sec: NQ.sec, silent: NQ.silent },
      };
    },
    unlock: firstTouch,
  };
  makeHeadMask();
  ui();
  render();
  spkUi();
})();
