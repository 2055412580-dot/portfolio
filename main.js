/* ==========================================================================
   剪辑师邝颖欣 · 作品集交互脚本
   reveal 动画 / 导航同步 / 返回顶部 / 视频懒加载
   ========================================================================== */
(function () {
  "use strict";

  var prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ------------------------------------------------------------------
     1. 缩放入场动画：IntersectionObserver 触发一次后停止观察
     ------------------------------------------------------------------ */
  var revealEls = document.querySelectorAll(".reveal");

  if (prefersReduced || !("IntersectionObserver" in window)) {
    // 降级：直接显示全部内容
    revealEls.forEach(function (el) {
      el.classList.add("in-view");
    });
  } else {
    var revealIO = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("in-view");
            revealIO.unobserve(entry.target); // 只播放一次
          }
        });
      },
      {
        threshold: 0.2,
        rootMargin: "0px 0px -8% 0px" // 底部内收，避免刚露边就提前触发
      }
    );

    revealEls.forEach(function (el) {
      revealIO.observe(el);
    });
  }

  /* ------------------------------------------------------------------
     2. 导航高亮同步：监听 4 个板块，过半时切换 active
     ------------------------------------------------------------------ */
  var sections = document.querySelectorAll("[data-section]");
  var navLinks = document.querySelectorAll("[data-nav]");

  function setActiveNav(id) {
    navLinks.forEach(function (link) {
      link.classList.toggle("active", link.getAttribute("data-nav") === id);
    });
  }

  if ("IntersectionObserver" in window) {
    var sectionIO = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            setActiveNav(entry.target.id);
          }
        });
      },
      { threshold: 0.5 }
    );

    sections.forEach(function (sec) {
      sectionIO.observe(sec);
    });
  }

  /* ------------------------------------------------------------------
     3. 返回顶部按钮
     ------------------------------------------------------------------ */
  var backTopBtn = document.querySelector(".back-top");

  if (backTopBtn) {
    var toggleBackTop = function () {
      backTopBtn.classList.toggle(
        "show",
        window.scrollY > window.innerHeight * 1.5
      );
    };

    window.addEventListener("scroll", toggleBackTop, { passive: true });
    toggleBackTop();

    backTopBtn.addEventListener("click", function () {
      window.scrollTo({
        top: 0,
        behavior: prefersReduced ? "auto" : "smooth"
      });
    });
  }

  /* ------------------------------------------------------------------
     4. 视频懒加载：接近视口时才注入 iframe 真实地址
     ------------------------------------------------------------------ */
  var videoWraps = document.querySelectorAll("[data-video]");

  function loadVideo(wrap) {
    // 本地视频走独立懒加载流程
    if (wrap.getAttribute("data-local")) {
      loadLocalVideo(wrap);
      return;
    }
    // 网盘直链媒体：直接以 <video> 播放远端地址
    if (wrap.getAttribute("data-media")) {
      loadMediaVideo(wrap);
      return;
    }
    var iframe = wrap.querySelector("iframe[data-src]");
    if (iframe && iframe.getAttribute("src") === "about:blank") {
      iframe.setAttribute("src", iframe.getAttribute("data-src"));
      wrap.classList.add("loaded");
    }
  }

  // 直链媒体懒加载：<video controls src=远端地址>（百度网盘等来源的直链视频）
  function loadMediaVideo(wrap) {
    if (wrap.classList.contains("loaded") || wrap.classList.contains("loading")) return;
    var src = wrap.getAttribute("data-media");
    if (!src) return;
    wrap.classList.add("loading");
    var vEl = document.createElement("video");
    vEl.src = src;
    vEl.controls = true;
    vEl.setAttribute("playsinline", "");
    vEl.setAttribute("preload", "metadata");
    vEl.setAttribute("title", wrap.getAttribute("title") || "");
    vEl.addEventListener("loadedmetadata", function () {
      wrap.classList.add("loaded");
    }, { once: true });
    vEl.addEventListener("error", function () {
      wrap.classList.remove("loading");
      wrap.classList.add("is-error");
      var pend = wrap.querySelector(".local-pending");
      if (pend) pend.innerHTML =
        '<span class="lp-icon">⚠️</span><strong>直链播放失败，请检查链接</strong><span class="en">Media link failed</span>';
    }, { once: true });
    wrap.innerHTML = "";
    wrap.appendChild(vEl);
  }

  // 本地视频懒加载：从 IndexedDB 取 Blob → objectURL → <video controls>
  function loadLocalVideo(wrap) {
    if (wrap.classList.contains("loaded") || wrap.classList.contains("loading")) return;
    var id = wrap.getAttribute("data-local");
    if (!id) return;
    wrap.classList.add("loading");
    idbGet(id).then(function (blob) {
      wrap.classList.remove("loading");
      if (!blob) {
        wrap.classList.add("is-error");
        var pend = wrap.querySelector(".local-pending");
        if (pend) pend.innerHTML =
          '<span class="lp-icon">⚠️</span><strong>视频文件丢失</strong><span class="en">File missing</span>';
        return;
      }
      var url = URL.createObjectURL(blob);
      var vEl = document.createElement("video");
      vEl.src = url;
      vEl.controls = true;
      vEl.setAttribute("playsinline", "");
      vEl.setAttribute("preload", "metadata");
      vEl.setAttribute("title", wrap.getAttribute("title") || "");
      wrap.innerHTML = "";
      wrap.appendChild(vEl);
      wrap.classList.add("loaded");
      wrap.setAttribute("data-local-url", url); // 记录以便重渲染时回收
    }).catch(function () {
      wrap.classList.remove("loading");
      wrap.classList.add("is-error");
      var pend = wrap.querySelector(".local-pending");
      if (pend) pend.innerHTML =
        '<span class="lp-icon">⚠️</span><strong>加载失败</strong><span class="en">Load failed</span>';
    });
  }

  // 重新渲染分类页前回收旧的本地视频 object URL，避免内存泄漏
  function revokeLocalUrls() {
    if (!catList) return;
    catList.querySelectorAll("[data-local-url]").forEach(function (w) {
      try { URL.revokeObjectURL(w.getAttribute("data-local-url")); } catch (e) {}
      w.removeAttribute("data-local-url");
    });
  }

  if ("IntersectionObserver" in window) {
    var videoIO = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            loadVideo(entry.target);
            videoIO.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "200px" } // 提前 200px 开始加载
    );

    videoWraps.forEach(function (wrap) {
      videoIO.observe(wrap);
    });
  } else {
    // 降级：直接全部加载
    videoWraps.forEach(loadVideo);
  }

  /* ------------------------------------------------------------------
     5. 导航点击平滑跳转（锚点默认行为 + scroll-snap 天然对齐，
        这里仅做渐进增强，无 JS 时锚点仍可跳转）
     ------------------------------------------------------------------ */
  navLinks.forEach(function (link) {
    link.addEventListener("click", function (e) {
      var targetId = link.getAttribute("href");
      var target = document.querySelector(targetId);
      if (!target) return;

      e.preventDefault();
      target.scrollIntoView({
        behavior: prefersReduced ? "auto" : "smooth"
      });

      // 移动端小屏时短暂显示所点击的节名（保持胶囊可见反馈）
      setActiveNav(targetId.slice(1));
    });
  });

  /* ------------------------------------------------------------------
     6. 内容编辑持久化（个人模式后台修改资料与视频内容）
     ------------------------------------------------------------------ */
  var CONTENT_KEY = "tt_content_v1";
  var editEls = document.querySelectorAll("[data-edit]");

  function safeGet(storage, key) {
    try { return storage.getItem(key); } catch (e) { return null; }
  }
  function safeSet(storage, key, val) {
    try { storage.setItem(key, val); } catch (e) {}
  }
  function safeRemove(storage, key) {
    try { storage.removeItem(key); } catch (e) {}
  }

  function buildPlayerUrl(bvid) {
    return "//player.bilibili.com/player.html?bvid=" + encodeURIComponent(bvid) +
           "&page=1&high_quality=1&danmaku=0&autoplay=0";
  }

  function readContent() {
    try {
      var raw = safeGet(localStorage, CONTENT_KEY);
      return raw ? (JSON.parse(raw) || {}) : {};
    } catch (e) { return {}; }
  }
  function writeContent(data) {
    safeSet(localStorage, CONTENT_KEY, JSON.stringify(data));
  }

  function collectContent() {
    var data = readContent();
    editEls.forEach(function (el) {
      data[el.getAttribute("data-edit")] = el.textContent;
    });
    return data;
  }

  // 载入已保存内容（个人资料文案）
  (function restoreContent() {
    var data = readContent();
    editEls.forEach(function (el) {
      var k = el.getAttribute("data-edit");
      if (typeof data[k] === "string" && data[k]) el.textContent = data[k];
    });
  })();

  var saveTimer = null;
  function queueSaveContent() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      writeContent(collectContent());
    }, 400);
  }

  editEls.forEach(function (el) {
    el.setAttribute("spellcheck", "false");
    el.addEventListener("input", queueSaveContent);
  });

  /* ------------------------------------------------------------------
     7. 全局提示 toast
     ------------------------------------------------------------------ */
  var toastEl = document.querySelector("[data-toast]");
  var toastTimer = null;
  function showToast(msg, duration) {
    if (!toastEl) return;
    toastEl.innerHTML = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.hidden = true;
    }, duration || 2400);
  }

  /* ------------------------------------------------------------------
     8. 个人 / 游客模式管理
     ------------------------------------------------------------------ */
  var MODE_KEY = "tt_mode_v1";
  var adminBar = document.querySelector("[data-admin-bar]");
  var editToggleBtn = document.querySelector("[data-edit-toggle]");
  var editResetBtn = document.querySelector("[data-edit-reset]");
  var adminExitBtn = document.querySelector("[data-admin-exit]");

  function isPersonal() {
    return safeGet(sessionStorage, MODE_KEY) === "personal";
  }

  function scrollToContent() {
    var target = document.querySelector("#experience");
    if (target) {
      target.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth" });
    }
  }

  function setEditMode(on) {
    document.body.classList.toggle("edit-mode", on);
    if (editToggleBtn) {
      editToggleBtn.classList.toggle("active", on);
      var label = editToggleBtn.querySelector("strong");
      if (label) label.textContent = on ? "✅ 完成" : "✏️ 编辑";
    }
    editEls.forEach(function (el) {
      if (on) el.setAttribute("contenteditable", "true");
      else el.removeAttribute("contenteditable");
    });
  }

  function enterPersonalMode() {
    unlockGate("personal"); // 门控解锁：密码验证通过视为已选频道
    safeSet(sessionStorage, MODE_KEY, "personal");
    if (adminBar) adminBar.hidden = false;
    showToast("<strong>已进入个人模式 · 可编辑资料与管理分类视频</strong><span class=\"en\">Personal mode</span>");
    refreshCatManage();
    scrollToContent();
  }

  function exitPersonalMode() {
    safeRemove(sessionStorage, MODE_KEY);
    setEditMode(false);
    if (adminBar) adminBar.hidden = true;
    refreshCatManage();
    showToast("<strong>已退出个人模式</strong><span class=\"en\">Back to guest mode</span>");
  }

  if (editToggleBtn) {
    editToggleBtn.addEventListener("click", function () {
      var on = !document.body.classList.contains("edit-mode");
      setEditMode(on);
      showToast(on
        ? "<strong>编辑模式已开启 · 点击虚线内容修改</strong><span class=\"en\">Edit mode on</span>"
        : "<strong>修改已保存</strong><span class=\"en\">Changes saved</span>", 2000);
    });
  }
  if (editResetBtn) {
    editResetBtn.addEventListener("click", function () {
      safeRemove(localStorage, CONTENT_KEY);
      location.reload();
    });
  }
  if (adminExitBtn) adminExitBtn.addEventListener("click", exitPersonalMode);

  // 同一浏览器会话内已解锁过：直接恢复个人模式工具条
  if (isPersonal() && adminBar) adminBar.hidden = false;

  /* ------------------------------------------------------------------
     8.5 频道门（Gate）：选择频道前完全锁定滚动，选完解锁并平滑跳转
     - 状态存 sessionStorage（tt_gate_v1）：同标签页刷新无需重选；
       新开标签页/新会话需重新选择频道（个人频道仍需重新输密码）
     ------------------------------------------------------------------ */
  var GATE_KEY = "tt_gate_v1";
  var gateHintZh = document.querySelector("[data-gate-hint]");
  var gateHintEn = document.querySelector("[data-gate-hint-en]");
  var gateLocked = false;

  function unlockGate(channel) {
    if (!gateLocked) return;
    gateLocked = false;
    safeSet(sessionStorage, GATE_KEY, channel);
    document.documentElement.classList.remove("gate-locked");
    // 门已通过：提示文案恢复为常规滚动引导
    if (gateHintZh) gateHintZh.textContent = "向下滚动探索";
    if (gateHintEn) gateHintEn.textContent = "Scroll to explore";
  }

  // 瞬时强制回顶（临时覆盖 CSS scroll-behavior:smooth，防止回弹变成动画）
  function forceScrollTop() {
    var root = document.documentElement;
    var prev = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    window.scrollTo(0, 0);
    root.style.scrollBehavior = prev;
  }

  (function initGate() {
    // 本会话已选过频道（或已处于个人模式）→ 不再上锁
    var chosen = safeGet(sessionStorage, GATE_KEY);
    if (chosen === "guest" || chosen === "personal" || isPersonal()) return;
    gateLocked = true;
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    // 清掉 URL 上的锚点（防止 file.html#types 直达后续板块绕过门槛）
    if (location.hash) {
      history.replaceState(null, "", location.pathname + location.search);
    }
    forceScrollTop();
    document.documentElement.classList.add("gate-locked");
  })();
  // 兜底拦截 1：键盘滚动键（方向键 / 翻页 / 首尾 / 空格）
  // 输入框、按钮、链接内的按键不拦截，保留键盘可用性与无障碍操作
  document.addEventListener("keydown", function (e) {
    if (!gateLocked) return;
    var t = e.target;
    var inField = t && t.closest &&
      t.closest("input, textarea, select, button, a, [contenteditable]");
    if (inField) return;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
         "PageUp", "PageDown", "Home", "End", " "].indexOf(e.key) >= 0) {
      e.preventDefault();
    }
  });

  // 兜底拦截 2：触摸滑动（touchmove；点击 tap 不受影响）
  document.addEventListener("touchmove", function (e) {
    if (gateLocked) e.preventDefault();
  }, { passive: false });

  // 兜底拦截 3：任何途径造成的滚动（程序滚动 / 锚点跳转 / 滚轮）
  // 一律立即弹回顶部，确保门槛绝对不可绕过
  window.addEventListener("scroll", function () {
    if (!gateLocked) return;
    if (window.scrollY !== 0) forceScrollTop();
  }, { passive: true });

  // 兜底拦截 4：锁定期间手动改 hash 的锚点跳转同样回弹
  window.addEventListener("hashchange", function () {
    if (!gateLocked) return;
    if (window.scrollY !== 0) forceScrollTop();
    // 顺手清掉 URL 残留锚点，防止刷新时再次触发跳转
    history.replaceState(null, "", location.pathname + location.search);
  });

  /* ------------------------------------------------------------------
     9. 个人入口 · 密码验证弹窗（3 次机会 + 24 小时锁定）
     ------------------------------------------------------------------ */
  var PIN_CODE = "2608";
  var MAX_TRIES = 3;
  var LOCK_MS = 24 * 60 * 60 * 1000;
  var PIN_KEY = "tt_pin_state_v1";

  var modal = document.querySelector("[data-pin-modal]");
  var pinArea = document.querySelector("[data-pin-area]");
  var pinBoxesWrap = document.querySelector("[data-pin-boxes]");
  var pinBoxes = document.querySelectorAll(".pin-box");
  var pinInput = document.querySelector("[data-pin-input]");
  var pinStatus = document.querySelector("[data-pin-status]");
  var pinConfirmBtn = document.querySelector("[data-pin-confirm]");
  var pinCancelBtn = document.querySelector("[data-pin-cancel]");
  var lockBadge = document.querySelector("[data-lock-badge]");
  var personalEntryBtn = document.querySelector('[data-entry="personal"]');
  var guestEntryBtn = document.querySelector('[data-entry="guest"]');

  function getPinState() {
    try {
      var raw = safeGet(localStorage, PIN_KEY);
      var s = raw ? JSON.parse(raw) : null;
      if (s && typeof s === "object") {
        return { tries: Number(s.tries) || 0, lockUntil: Number(s.lockUntil) || 0 };
      }
    } catch (e) {}
    return { tries: 0, lockUntil: 0 };
  }
  function setPinState(st) {
    safeSet(localStorage, PIN_KEY, JSON.stringify(st));
  }

  function pad2(n) { return n < 10 ? "0" + n : "" + n; }
  function fmtRemaining(ms) {
    var s = Math.max(0, Math.ceil(ms / 1000));
    return pad2(Math.floor(s / 3600)) + ":" +
           pad2(Math.floor((s % 3600) / 60)) + ":" +
           pad2(s % 60);
  }

  function setPinStatus(html, cls) {
    pinStatus.className = "pin-status" + (cls ? " " + cls : "");
    pinStatus.innerHTML = html;
  }

  function renderBoxes() {
    var v = pinInput.value;
    pinBoxes.forEach(function (box, i) {
      box.textContent = v.charAt(i) || "";
      box.classList.toggle("filled", !!v.charAt(i));
    });
  }

  function shakeBoxes() {
    pinBoxesWrap.classList.remove("shake");
    void pinBoxesWrap.offsetWidth; // 强制重排以重启动画
    pinBoxesWrap.classList.add("shake");
  }

  function updateLockBadge() {
    if (lockBadge) lockBadge.hidden = !(getPinState().lockUntil > Date.now());
  }

  var lockTimer = null;
  function stopLockCountdown() {
    if (lockTimer) { clearInterval(lockTimer); lockTimer = null; }
  }

  function renderLockedStatus() {
    var remain = getPinState().lockUntil - Date.now();
    if (remain <= 0) return false;
    setPinStatus(
      "<strong>尝试次数过多，入口已锁定</strong>" +
      "<span class=\"en\">Too many attempts — locked</span>" +
      "<strong class=\"lock-time\">" + fmtRemaining(remain) + "</strong>" +
      "<span class=\"en\">until auto unlock</span>",
      "is-locked"
    );
    return true;
  }

  function startLockCountdown() {
    stopLockCountdown();
    renderLockedStatus();
    lockTimer = setInterval(function () {
      var st = getPinState();
      if (st.lockUntil - Date.now() <= 0) {
        // 锁定期满：自动解除并重置尝试次数
        stopLockCountdown();
        setPinState({ tries: 0, lockUntil: 0 });
        pinArea.classList.remove("is-locked");
        pinInput.disabled = false;
        pinInput.value = "";
        renderBoxes();
        setPinStatus(
          "<strong>锁定已解除，请重新输入密码</strong>" +
          "<span class=\"en\">Unlocked — please try again</span>",
          "is-success"
        );
        updateLockBadge();
        pinInput.focus();
      } else {
        renderLockedStatus();
      }
    }, 1000);
  }

  function openModal() {
    modal.hidden = false;
    document.documentElement.classList.add("modal-open");
    var st = getPinState();
    pinInput.value = "";
    renderBoxes();

    if (st.lockUntil > Date.now()) {
      // 锁定中：禁止输入并实时倒计时
      pinArea.classList.add("is-locked");
      pinInput.disabled = true;
      startLockCountdown();
    } else {
      if (st.lockUntil > 0) {
        // 曾锁定但已到期：重置尝试次数
        setPinState({ tries: 0, lockUntil: 0 });
        st = { tries: 0, lockUntil: 0 };
      }
      pinArea.classList.remove("is-locked");
      pinInput.disabled = false;
      var left = MAX_TRIES - st.tries;
      if (st.tries > 0) {
        setPinStatus(
          "<strong>此前密码错误，剩余 " + left + " 次机会</strong>" +
          "<span class=\"en\">" + left + " attempt(s) left</span>",
          "is-error"
        );
      } else {
        setPinStatus("<strong>请输入 4 位数字密码</strong><span class=\"en\">Enter the 4-digit code</span>", "");
      }
      setTimeout(function () { pinInput.focus(); }, 60);
    }
  }

  function closeModal() {
    modal.hidden = true;
    document.documentElement.classList.remove("modal-open");
    stopLockCountdown();
  }

  function onConfirm() {
    var st = getPinState();
    if (st.lockUntil > Date.now()) return; // 锁定中不响应

    // 第 4 次尝试：入口自动锁定 24 小时（不再校验密码）
    if (st.tries >= MAX_TRIES) {
      setPinState({ tries: st.tries, lockUntil: Date.now() + LOCK_MS });
      pinArea.classList.add("is-locked");
      pinInput.disabled = true;
      pinInput.blur();
      updateLockBadge();
      startLockCountdown();
      return;
    }

    var v = pinInput.value;
    if (!/^\d{4}$/.test(v)) {
      shakeBoxes();
      setPinStatus(
        "<strong>请输入完整 4 位数字密码</strong>" +
        "<span class=\"en\">Enter all 4 digits</span>",
        "is-error"
      );
      return;
    }

    if (v === PIN_CODE) {
      // 密码正确：关闭弹窗并进入个人模式
      setPinState({ tries: 0, lockUntil: 0 });
      setPinStatus(
        "<strong>密码正确，正在进入…</strong>" +
        "<span class=\"en\">Correct! Entering…</span>",
        "is-success"
      );
      updateLockBadge();
      setTimeout(function () {
        closeModal();
        enterPersonalMode();
      }, 700);
      return;
    }

    // 密码错误：提示剩余机会
    st.tries += 1;
    setPinState(st);
    pinInput.value = "";
    renderBoxes();
    shakeBoxes();
    var left = MAX_TRIES - st.tries;
    if (st.tries >= MAX_TRIES) {
      setPinStatus(
        "<strong>密码错误，3 次机会已全部用完</strong>" +
        "<span class=\"en\">All 3 attempts used</span>" +
        "<strong>再次尝试将锁定入口 24 小时</strong>" +
        "<span class=\"en\">One more try locks for 24 hours</span>",
        "is-error"
      );
    } else {
      setPinStatus(
        "<strong>密码错误，还剩 " + left + " 次机会</strong>" +
        "<span class=\"en\">Wrong code — " + left + " attempt(s) left</span>",
        "is-error"
      );
    }
  }

  if (modal) {
    pinInput.addEventListener("input", function () {
      pinInput.value = pinInput.value.replace(/\D/g, "").slice(0, 4);
      renderBoxes();
    });
    pinInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter") onConfirm();
    });
    pinConfirmBtn.addEventListener("click", onConfirm);
    pinCancelBtn.addEventListener("click", closeModal);
    modal.addEventListener("click", function (e) {
      if (e.target === modal) closeModal();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !modal.hidden) closeModal();
    });
  }

  /* ------------------------------------------------------------------
     10. 首屏入口点击
     ------------------------------------------------------------------ */
  if (personalEntryBtn) {
    personalEntryBtn.addEventListener("click", function () {
      if (isPersonal()) {
        unlockGate("personal"); // 兼容旧会话：已个人模式但门未记录时补解锁
        showToast("<strong>已在个人模式中</strong><span class=\"en\">Already in personal mode</span>");
        scrollToContent();
        return;
      }
      openModal(); // 未验证：弹密码框，取消则保持锁定，绝不放行
    });
  }
  if (guestEntryBtn) {
    guestEntryBtn.addEventListener("click", function () {
      unlockGate("guest"); // 游客即选即通行
      if (!isPersonal()) {
        showToast("<strong>游客模式 · 可自由浏览全部内容</strong><span class=\"en\">Guest mode — browse freely</span>");
      }
      scrollToContent();
    });
  }

  /* ------------------------------------------------------------------
     11. 视频分类库 · 四扇门 · 分类专属页 · 视频管理（仅个人模式）
     ------------------------------------------------------------------ */
  var VIDEOS_KEY = "tt_videos_v1";
  var CATS = {
    feed:    { name: "信息流",  en: "Info Feed",    emoji: "📱" },
    talking: { name: "口播",   en: "Talking Head", emoji: "🎤" },
    drama:   { name: "剧情",   en: "Drama",        emoji: "🎬" },
    ai:      { name: "AI视频", en: "AI Video",     emoji: "🤖" }
  };
  var CAT_KEYS = ["feed", "talking", "drama", "ai"];

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function uid() {
    return "v" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  /* ---- 本地视频文件存储（IndexedDB） ----
     localStorage 装不下视频 Blob，改用 IndexedDB 按视频 id 存取。
     key = 视频 id；value = File/Blob。前台渲染时取 Blob → URL.createObjectURL。 */
  var DB_NAME = "tt_video_files";
  var DB_STORE = "files";
  var dbPromise = null;
  function openVideoDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      if (!("indexedDB" in window)) { reject(new Error("IndexedDB unavailable")); return; }
      var req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE);
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
    return dbPromise;
  }
  function idbPut(key, blob) {
    return openVideoDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(DB_STORE, "readwrite");
        tx.objectStore(DB_STORE).put(blob, key);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error); };
      });
    });
  }
  function idbGet(key) {
    return openVideoDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(DB_STORE, "readonly");
        var rq = tx.objectStore(DB_STORE).get(key);
        rq.onsuccess = function () { resolve(rq.result || null); };
        rq.onerror = function () { reject(rq.error); };
      });
    });
  }
  function idbDelete(key) {
    return openVideoDB().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction(DB_STORE, "readwrite");
        tx.objectStore(DB_STORE).delete(key);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { resolve(false); };
      });
    }).catch(function () { return false; });
  }
  function fmtSize(n) {
    n = Number(n) || 0;
    if (n < 1024) return n + " B";
    if (n < 1048576) return (n / 1024).toFixed(1) + " KB";
    if (n < 1073741824) return (n / 1048576).toFixed(1) + " MB";
    return (n / 1073741824).toFixed(2) + " GB";
  }

  // 首次访问：旧版第四板块 4 支视频（含旧编辑内容）一次性无损迁移至新四分类结构
  function migrateVideos() {
    var legacy = readContent();
    function L(k, def) {
      return (typeof legacy[k] === "string" && legacy[k]) ? legacy[k] : def;
    }
    var data = {
      feed: [
        { id: "v1", title: L("v1title", "城市夜景延时 Vlog"), titleEn: L("v1titleEn", "City Night Timelapse Vlog"), desc: "城市夜景延时混剪，节奏卡点练习", descEn: "City night timelapse cut", bvid: L("v1bvid", "BV1GJ411x7h7") },
        { id: "v2", title: L("v2title", "春季新品上市广告"), titleEn: L("v2titleEn", "Spring Launch Commercial"), desc: "新品上市宣传短片，信息流投放版", descEn: "Launch promo for feeds", bvid: L("v2bvid", "BV1GJ411x7h7") }
      ],
      talking: [
        { id: "v3", title: L("v3title", "三分钟看懂量子力学"), titleEn: L("v3titleEn", "Quantum Mechanics in 3 Minutes"), desc: "知识科普口播，节奏与动画包装", descEn: "Educational talking-head video", bvid: L("v3bvid", "BV1GJ411x7h7") }
      ],
      drama: [
        { id: "v4", title: L("v4title", "我们的婚礼纪事"), titleEn: L("v4titleEn", "Our Wedding Story"), desc: "婚礼纪实短片，情绪向剪辑", descEn: "Wedding documentary edit", bvid: L("v4bvid", "BV1GJ411x7h7") }
      ],
      ai: []
    };
    writeVideos(data);
    return data;
  }

  function readVideos() {
    try {
      var raw = safeGet(localStorage, VIDEOS_KEY);
      if (raw) {
        var d = JSON.parse(raw);
        if (d && typeof d === "object") {
          CAT_KEYS.forEach(function (k) {
            if (!Array.isArray(d[k])) d[k] = [];
            d[k] = d[k].filter(function (v) {
              // 保留：B站视频（有 bvid）/ 本地视频（source=local）/ 百度网盘视频（source=baidu）
              return v && typeof v === "object" && (
                (typeof v.bvid === "string" && v.bvid) ||
                v.source === "local" ||
                (v.source === "baidu" && typeof v.panUrl === "string" && v.panUrl)
              );
            });
          });
          return d;
        }
      }
    } catch (e) {}
    return migrateVideos();
  }

  function writeVideos(d) {
    safeSet(localStorage, VIDEOS_KEY, JSON.stringify(d));
  }

  var videos = readVideos();

  // ---- 分类页 DOM ----
  var catPage = document.querySelector("[data-cat-page]");
  var catBody = document.querySelector("[data-cat-body]");
  var catList = document.querySelector("[data-cat-list]");
  var catEmpty = document.querySelector("[data-cat-empty]");
  var catNameEl = document.querySelector("[data-cat-name]");
  var catNameEnEl = document.querySelector("[data-cat-name-en]");
  var catCountEl = document.querySelector("[data-cat-count]");
  var catAddBtn = document.querySelector("[data-cat-add]");
  var catBackBtn = document.querySelector("[data-cat-back]");
  var currentCat = null;

  // 记录 admin-bar 的原父节点和位置，分类页打开时移入 cat-page 内部流式布局
  var adminBarOriginParent = adminBar ? adminBar.parentNode : null;
  var adminBarOriginNext = adminBar ? adminBar.nextSibling : null;

  function updateDoorCounts() {
    CAT_KEYS.forEach(function (k) {
      var n = (videos[k] || []).length;
      var sEl = document.querySelector('[data-door-count="' + k + '"]');
      var eEl = document.querySelector('[data-door-count-en="' + k + '"]');
      if (sEl) sEl.textContent = n + " 支作品";
      if (eEl) eEl.textContent = n + (n === 1 ? " video" : " videos");
    });
  }

  // 分类页内视频懒加载（每次渲染重建观察器）
  var catVideoIO = null;
  function observeCatVideos() {
    if (catVideoIO) { catVideoIO.disconnect(); catVideoIO = null; }
    var wraps = catList.querySelectorAll("[data-video]");
    if (!("IntersectionObserver" in window)) {
      wraps.forEach(loadVideo);
      return;
    }
    catVideoIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          loadVideo(entry.target);
          catVideoIO.unobserve(entry.target);
        }
      });
    }, { rootMargin: "200px" });
    wraps.forEach(function (w) { catVideoIO.observe(w); });
  }

  // 判断是否为可直接内联播放的媒体直链（.mp4 / .webm 等）
  function isDirectMediaUrl(u) {
    return /^https?:\/\/.+\.(mp4|webm|ogg|mov|m4v)([?#]|$)/i.test(String(u || ""));
  }

  function videoCardHtml(v, catKey) {
    var tagCls = (catKey === "talking" || catKey === "ai") ? "tag-blue" : "tag-pink";
    var manage = "";
    if (isPersonal()) {
      manage =
        '<div class="video-manage">' +
          '<button type="button" class="vm-btn vm-edit" data-vedit="' + esc(v.id) + '"><strong>✏️ 修改信息</strong><span class="en">Edit</span></button>' +
          '<button type="button" class="vm-btn vm-del" data-vdel="' + esc(v.id) + '"><strong>🗑 删除</strong><span class="en">Delete</span></button>' +
        '</div>';
    }
    // 媒体区：本地视频用 <video> 懒加载；百度网盘直链用 <video>；网盘分享页用跳转卡片；B站用 iframe
    var isLocal = v.source === "local";
    var isBaidu = v.source === "baidu";
    var mediaHtml;
    if (isLocal) {
      mediaHtml =
        '<div class="video-wrap" data-video data-local="' + esc(v.id) + '">' +
          '<div class="local-pending" aria-hidden="true">' +
            '<span class="lp-icon">⏳</span>' +
            '<strong>视频准备中</strong>' +
            '<span class="en">Loading…</span>' +
          '</div>' +
        '</div>';
    } else if (isBaidu && isDirectMediaUrl(v.panUrl)) {
      // 网盘/外链直链视频：页面内直接播放
      mediaHtml =
        '<div class="video-wrap" data-video data-media="' + esc(v.panUrl) + '" title="' + esc(v.title) + '">' +
          '<div class="local-pending" aria-hidden="true">' +
            '<span class="lp-icon">⏳</span>' +
            '<strong>视频准备中</strong>' +
            '<span class="en">Loading…</span>' +
          '</div>' +
        '</div>';
    } else if (isBaidu) {
      // 网盘分享链接卡片：点击跳转百度网盘播放
      mediaHtml =
        '<a class="video-wrap netdisk-wrap" href="' + esc(v.panUrl) + '" target="_blank" rel="noopener noreferrer" title="' + esc(v.title) + '">' +
          '<span class="netdisk-cover" aria-hidden="true">' +
            '<span class="nd-icon">☁️</span>' +
            '<strong>百度网盘视频</strong>' +
            '<span class="en">Baidu Netdisk</span>' +
            '<span class="nd-play"><strong>▶ 前往播放</strong><span class="en">Open to play</span></span>' +
          '</span>' +
        '</a>';
    } else {
      mediaHtml =
        '<div class="video-wrap" data-video>' +
          '<iframe data-src="' + buildPlayerUrl(v.bvid) + '" src="about:blank" scrolling="no" frameborder="0" allow="fullscreen; encrypted-media" title="' + esc(v.title) + '"></iframe>' +
        '</div>';
    }
    var sourceTag = isLocal
      ? '<span class="tag tag-local">本地</span>'
      : isBaidu
        ? '<span class="tag tag-baidu">网盘</span>'
        : '<span class="tag ' + tagCls + '">#' + CATS[catKey].name + '</span>';
    return (
      '<article class="video-card cat-video">' +
        mediaHtml +
        '<div class="video-meta">' +
          '<h3 class="video-title"><strong>' + esc(v.title) + '</strong>' +
            (v.titleEn ? '<span class="en">' + esc(v.titleEn) + '</span>' : '') +
          '</h3>' +
          ((v.desc || v.descEn)
            ? '<p class="video-desc"><strong>' + esc(v.desc || "") + '</strong>' +
              (v.descEn ? '<span class="en">' + esc(v.descEn) + '</span>' : '') + '</p>'
            : '') +
          '<div class="video-tags">' + sourceTag +
            (isLocal && v.fileName ? '<span class="views">' + esc(v.fileName) + '</span>' : '') +
            (isBaidu && v.panCode
              ? '<button type="button" class="views nd-code" data-ndcode="' + esc(v.panCode) + '" title="点击复制提取码">提取码 ' + esc(v.panCode) + '</button>'
              : '') +
          '</div>' +
        '</div>' +
        manage +
      '</article>'
    );
  }

  function renderCat(catKey) {
    if (!catKey || !catPage) return;
    var list = videos[catKey] || [];
    if (catNameEl) catNameEl.textContent = CATS[catKey].name;
    if (catNameEnEl) catNameEnEl.textContent = CATS[catKey].en;
    if (catCountEl) catCountEl.textContent = list.length + " 支视频";
    revokeLocalUrls(); // 先回收旧本地视频 object URL，避免内存泄漏
    catList.innerHTML = list.map(function (v) {
      return videoCardHtml(v, catKey);
    }).join("");
    catEmpty.hidden = list.length > 0;
    if (!list.length) {
      var em = catEmpty.querySelector("strong");
      var ee = catEmpty.querySelector(".en");
      if (em) em.textContent = isPersonal() ? "这个分类还没有视频，点下方按钮添加" : "这个分类还没有视频";
      if (ee) ee.textContent = isPersonal() ? "Add your first video" : "No videos here yet";
    }
    if (catAddBtn) catAddBtn.hidden = !isPersonal();
    observeCatVideos();
    updateDoorCounts();
  }

  function openCat(catKey) {
    if (!CATS[catKey] || !catPage) return;
    currentCat = catKey;
    renderCat(catKey);
    catPage.hidden = false;
    document.documentElement.classList.add("cat-open");
    catBody.scrollTop = 0;
    // 把 admin-bar 移入 cat-head 之后，作为流式元素参与布局，避免 fixed 遮挡视频
    if (adminBar && catPage && adminBar.parentNode !== catPage) {
      catPage.insertBefore(adminBar, catBody);
    }
  }

  function closeCat() {
    if (catPage && !catPage.hidden) {
      catPage.hidden = true;
      document.documentElement.classList.remove("cat-open");
      currentCat = null;
      // 把 admin-bar 移回原位
      if (adminBar && adminBarOriginParent && adminBar.parentNode === catPage) {
        if (adminBarOriginNext && adminBarOriginNext.parentNode === adminBarOriginParent) {
          adminBarOriginParent.insertBefore(adminBar, adminBarOriginNext);
        } else {
          adminBarOriginParent.appendChild(adminBar);
        }
      }
    }
  }

  // 个人/游客模式切换时刷新分类页管理按钮可见性
  function refreshCatManage() {
    if (catPage && !catPage.hidden && currentCat) renderCat(currentCat);
  }

  document.querySelectorAll("[data-door]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      openCat(btn.getAttribute("data-door"));
    });
  });
  if (catBackBtn) catBackBtn.addEventListener("click", closeCat);

  // ---- 添加 / 修改视频弹窗 ----
  var videoModal = document.querySelector("[data-video-modal]");
  var vmHeadStrong = document.querySelector("[data-vm-head] strong");
  var vmHeadEn = document.querySelector("[data-vm-head] .en");
  var videoForm = document.querySelector("[data-video-form]");
  var vfTitle = document.querySelector("[data-vf-title]");
  var vfTitleEn = document.querySelector("[data-vf-titleen]");
  var vfDesc = document.querySelector("[data-vf-desc]");
  var vfDescEn = document.querySelector("[data-vf-descen]");
  var vfBvid = document.querySelector("[data-vf-bvid]");
  var vfCat = document.querySelector("[data-vf-cat]");
  var vfStatus = document.querySelector("[data-vf-status]");
  var vmCancelBtn = document.querySelector("[data-vm-cancel]");
  var confirmModal = document.querySelector("[data-confirm-modal]");
  var confirmText = document.querySelector("[data-confirm-text]");
  var confirmOkBtn = document.querySelector("[data-confirm-ok]");
  var confirmCancelBtn = document.querySelector("[data-confirm-cancel]");
  var editingId = null;
  var pendingDeleteId = null;

  // ---- 视频来源切换（B站 / 本地 / 百度网盘） ----
  var vfSourceWrap = document.querySelector("[data-vf-source]");
  var vfSrcBtns = vfSourceWrap ? vfSourceWrap.querySelectorAll(".src-btn") : [];
  var vfBvidField = document.querySelector("[data-vf-bvid-field]");
  var vfFileField = document.querySelector("[data-vf-file-field]");
  var vfPanField = document.querySelector("[data-vf-pan-field]");
  var vfPan = document.querySelector("[data-vf-pan]");
  var vfPcode = document.querySelector("[data-vf-pcode]");
  var vfFileInput = document.querySelector("[data-vf-file]");
  var vfPickBtn = document.querySelector("[data-vf-pick]");
  var vfFname = document.querySelector("[data-vf-fname]");
  var currentSource = "bilibili"; // 默认 B 站
  var pendingFile = null;         // 临时存放用户选择的本地文件

  function setSource(src) {
    currentSource = src;
    Array.prototype.forEach.call(vfSrcBtns, function (b) {
      b.classList.toggle("active", b.getAttribute("data-src") === src);
    });
    if (vfBvidField) vfBvidField.hidden = (src !== "bilibili");
    if (vfFileField) vfFileField.hidden = (src !== "local");
    if (vfPanField) vfPanField.hidden = (src !== "baidu");
  }
  Array.prototype.forEach.call(vfSrcBtns, function (b) {
    b.addEventListener("click", function () { setSource(b.getAttribute("data-src")); });
  });
  if (vfPickBtn) vfPickBtn.addEventListener("click", function () { if (vfFileInput) vfFileInput.click(); });
  if (vfFileInput) vfFileInput.addEventListener("change", function () {
    pendingFile = (vfFileInput.files && vfFileInput.files[0]) || null;
    if (vfFname) {
      vfFname.textContent = pendingFile
        ? pendingFile.name + " · " + fmtSize(pendingFile.size)
        : "未选择文件 / No file";
    }
  });

  function findVideo(id) {
    var found = null;
    CAT_KEYS.forEach(function (k) {
      (videos[k] || []).forEach(function (v) {
        if (v.id === id) found = v;
      });
    });
    return found;
  }

  function videoCatOf(id) {
    for (var i = 0; i < CAT_KEYS.length; i++) {
      var arr = videos[CAT_KEYS[i]] || [];
      for (var j = 0; j < arr.length; j++) {
        if (arr[j].id === id) return CAT_KEYS[i];
      }
    }
    return null;
  }

  function openVideoModal(mode, catKey, v) {
    if (!videoModal) return;
    editingId = mode === "edit" && v ? v.id : null;
    if (vmHeadStrong) vmHeadStrong.textContent = mode === "edit" ? "修改视频信息" : "添加视频";
    if (vmHeadEn) vmHeadEn.textContent = mode === "edit" ? "Edit Video" : "Add Video";
    vfTitle.value = v ? (v.title || "") : "";
    vfTitleEn.value = v ? (v.titleEn || "") : "";
    vfDesc.value = v ? (v.desc || "") : "";
    vfDescEn.value = v ? (v.descEn || "") : "";
    vfBvid.value = v ? (v.bvid || "") : "";
    if (vfPan) vfPan.value = v ? (v.panUrl || "") : "";
    if (vfPcode) vfPcode.value = v ? (v.panCode || "") : "";
    vfCat.value = v ? (videoCatOf(v.id) || catKey || "feed") : (catKey || "feed");
    // 来源初始化：编辑时按视频实际来源预选，其余默认 B 站
    var src = "bilibili";
    if (v && v.source === "local") src = "local";
    else if (v && v.source === "baidu") src = "baidu";
    pendingFile = null;
    if (vfFileInput) vfFileInput.value = "";
    setSource(src);
    if (vfFname) {
      vfFname.textContent = (src === "local" && v)
        ? "已上传本地视频（可重新选择替换）/ Uploaded — re-pick to replace"
        : "未选择文件 / No file";
    }
    vfStatus.hidden = true;
    videoModal.hidden = false;
    document.documentElement.classList.add("modal-open");
    setTimeout(function () { vfTitle.focus(); }, 60);
  }

  function closeVideoModal() {
    if (!videoModal) return;
    videoModal.hidden = true;
    document.documentElement.classList.remove("modal-open");
    editingId = null;
    pendingFile = null;
  }

  // 支持直接粘贴完整链接，自动提取 BV 号
  function extractBvid(raw) {
    var s = String(raw || "").trim();
    if (!s) return "";
    var m = s.match(/BV[a-zA-Z0-9]+/);
    return m ? m[0] : s;
  }

  // 完成保存后的统一收尾
  function finishSave(msgZh, msgEn) {
    writeVideos(videos);
    closeVideoModal();
    if (msgZh) showToast("<strong>" + msgZh + "</strong>" + (msgEn ? "<span class=\"en\">" + msgEn + "</span>" : ""));
    if (currentCat) renderCat(currentCat); else updateDoorCounts();
  }

  function showVfError(text) {
    vfStatus.textContent = text;
    vfStatus.hidden = false;
  }

  if (videoForm) {
    videoForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var title = vfTitle.value.trim();
      if (!title) {
        showVfError("请填写视频标题 / Title is required");
        vfTitle.focus();
        return;
      }
      var catKey = vfCat.value;
      if (CAT_KEYS.indexOf(catKey) < 0) catKey = "feed";
      var titleEn = vfTitleEn.value.trim();
      var desc = vfDesc.value.trim();
      var descEn = vfDescEn.value.trim();
      var isLocal = currentSource === "local";

      if (isLocal) {
        // ---- 本地视频分支 ----
        var hasNewFile = !!pendingFile;
        var existingIsLocal = editingId && findVideo(editingId) && findVideo(editingId).source === "local";
        // 新视频必须选文件；编辑现有本地视频可不换文件（沿用旧文件）；从 B站切到本地必须有新文件
        if (!hasNewFile && !existingIsLocal) {
          showVfError("请选择本地视频文件 / Please pick a file");
          return;
        }
        var id = editingId || uid();
        var existingForName = findVideo(id);
        var fileName = hasNewFile ? pendingFile.name : (existingForName ? (existingForName.fileName || "") : "");

        var afterBlob = function () {
        if (editingId) {
          var v = findVideo(id);
          if (!v) { closeVideoModal(); return; }
          var oldCat = videoCatOf(id);
          v.source = "local";
          v.fileName = fileName;
          v.title = title;
          v.titleEn = titleEn;
          v.desc = desc;
          v.descEn = descEn;
          delete v.bvid;
          delete v.panUrl;
          delete v.panCode;
            if (oldCat && oldCat !== catKey) {
              videos[oldCat] = (videos[oldCat] || []).filter(function (x) { return x.id !== v.id; });
              videos[catKey].push(v);
              finishSave("已保存并移至「" + CATS[catKey].name + "」", "Moved &amp; saved");
            } else {
              finishSave("视频信息已更新", "Video updated");
            }
          } else {
            videos[catKey].push({
              id: id,
              source: "local",
              fileName: fileName,
              title: title,
              titleEn: titleEn,
              desc: desc,
              descEn: descEn
            });
            finishSave("已添加到「" + CATS[catKey].name + "」", "Video added");
          }
        };

        if (hasNewFile) {
          // 异步写入 IndexedDB 后再落库
          idbPut(id, pendingFile).then(afterBlob).catch(function () {
            showVfError("本地视频保存失败，请重试 / Save failed, please retry");
          });
        } else {
          // 编辑现有本地视频但未换文件：直接更新文字
          afterBlob();
        }
        return;
      }

      if (currentSource === "baidu") {
        // ---- 百度网盘分支 ----
        var panUrl = (vfPan ? vfPan.value : "").trim();
        if (!/^https?:\/\/.+/i.test(panUrl)) {
          showVfError("请填写以 http(s):// 开头的百度网盘分享链接 / Netdisk link is required");
          if (vfPan) vfPan.focus();
          return;
        }
        var panCode = (vfPcode ? vfPcode.value : "").trim();

        if (editingId) {
          var bv = findVideo(editingId);
          if (!bv) { closeVideoModal(); return; }
          var bOldCat = videoCatOf(editingId);
          var bWasLocal = bv.source === "local";
          bv.source = "baidu";
          bv.panUrl = panUrl;
          if (panCode) bv.panCode = panCode; else delete bv.panCode;
          bv.title = title;
          bv.titleEn = titleEn;
          bv.desc = desc;
          bv.descEn = descEn;
          delete bv.bvid;
          delete bv.fileName;
          if (bWasLocal) idbDelete(editingId); // 由本地切到网盘：清理旧本地文件
          if (bOldCat && bOldCat !== catKey) {
            videos[bOldCat] = (videos[bOldCat] || []).filter(function (x) { return x.id !== bv.id; });
            videos[catKey].push(bv);
            finishSave("已保存并移至「" + CATS[catKey].name + "」", "Moved &amp; saved");
          } else {
            finishSave("视频信息已更新", "Video updated");
          }
        } else {
          var newItem = {
            id: uid(),
            source: "baidu",
            title: title,
            titleEn: titleEn,
            desc: desc,
            descEn: descEn,
            panUrl: panUrl
          };
          if (panCode) newItem.panCode = panCode;
          videos[catKey].push(newItem);
          finishSave("已添加到「" + CATS[catKey].name + "」", "Video added");
        }
        return;
      }

      // ---- B 站链接分支 ----
      var bvid = extractBvid(vfBvid.value);
      if (!bvid) {
        showVfError("请填写 B 站视频 BV 号 / BVID is required");
        vfBvid.focus();
        return;
      }

      if (editingId) {
        var v = findVideo(editingId);
        if (!v) { closeVideoModal(); return; }
        var oldCat = videoCatOf(editingId);
        var wasLocal = v.source === "local";
        v.source = "bilibili";
        v.bvid = bvid;
        v.title = title;
        v.titleEn = titleEn;
        v.desc = desc;
        v.descEn = descEn;
        delete v.fileName;
        delete v.panUrl;
        delete v.panCode;
        if (wasLocal) idbDelete(editingId); // 由本地切回 B站：清理旧本地文件
        if (oldCat && oldCat !== catKey) {
          videos[oldCat] = (videos[oldCat] || []).filter(function (x) { return x.id !== v.id; });
          videos[catKey].push(v);
          finishSave("已保存并移至「" + CATS[catKey].name + "」", "Moved &amp; saved");
        } else {
          finishSave("视频信息已更新", "Video updated");
        }
      } else {
        videos[catKey].push({
          id: uid(),
          source: "bilibili",
          title: title,
          titleEn: titleEn,
          desc: desc,
          descEn: descEn,
          bvid: bvid
        });
        finishSave("已添加到「" + CATS[catKey].name + "」", "Video added");
      }
    });
  }
  if (vmCancelBtn) vmCancelBtn.addEventListener("click", closeVideoModal);
  if (videoModal) {
    videoModal.addEventListener("click", function (e) {
      if (e.target === videoModal) closeVideoModal();
    });
  }

  // ---- 删除确认 ----
  function openConfirmDelete(v) {
    if (!confirmModal) return;
    pendingDeleteId = v.id;
    if (confirmText) {
      confirmText.innerHTML = "<strong>确定删除「" + esc(v.title) + "」吗？</strong>" +
        "<span class=\"en\">This cannot be undone</span>";
    }
    confirmModal.hidden = false;
    document.documentElement.classList.add("modal-open");
  }

  function closeConfirm() {
    if (!confirmModal) return;
    confirmModal.hidden = true;
    if (!videoModal || videoModal.hidden) {
      document.documentElement.classList.remove("modal-open");
    }
    pendingDeleteId = null;
  }

  if (confirmOkBtn) {
    confirmOkBtn.addEventListener("click", function () {
      if (!pendingDeleteId) { closeConfirm(); return; }
      // 若为本地视频，同步清理 IndexedDB 中的文件
      var dv = findVideo(pendingDeleteId);
      if (dv && dv.source === "local") idbDelete(pendingDeleteId);
      CAT_KEYS.forEach(function (k) {
        videos[k] = (videos[k] || []).filter(function (x) { return x.id !== pendingDeleteId; });
      });
      writeVideos(videos);
      closeConfirm();
      showToast("<strong>视频已删除</strong><span class=\"en\">Video deleted</span>");
      if (currentCat) renderCat(currentCat); else updateDoorCounts();
    });
  }
  if (confirmCancelBtn) confirmCancelBtn.addEventListener("click", closeConfirm);
  if (confirmModal) {
    confirmModal.addEventListener("click", function (e) {
      if (e.target === confirmModal) closeConfirm();
    });
  }

  // ---- 分类页列表事件委托（修改 / 删除） ----
  if (catList) {
    catList.addEventListener("click", function (e) {
      // 提取码点击复制（百度网盘来源卡片）
      var codeBtn = e.target.closest(".nd-code");
      if (codeBtn) {
        var code = codeBtn.getAttribute("data-ndcode") || "";
        if (code && navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(code).then(function () {
            showToast("<strong>提取码已复制：" + esc(code) + "</strong><span class=\"en\">Code copied</span>", 1800);
          }).catch(function () {
            showToast("<strong>提取码：" + esc(code) + "</strong><span class=\"en\">Copy manually</span>", 2400);
          });
        } else {
          showToast("<strong>提取码：" + esc(code) + "</strong><span class=\"en\">Copy manually</span>", 2400);
        }
        return;
      }
      var editBtn = e.target.closest("[data-vedit]");
      var delBtn = e.target.closest("[data-vdel]");
      if (editBtn) {
        var v = findVideo(editBtn.getAttribute("data-vedit"));
        if (v) openVideoModal("edit", currentCat, v);
      } else if (delBtn) {
        var dv = findVideo(delBtn.getAttribute("data-vdel"));
        if (dv) openConfirmDelete(dv);
      }
    });
  }
  if (catAddBtn) {
    catAddBtn.addEventListener("click", function () {
      openVideoModal("add", currentCat, null);
    });
  }

  // Esc 逐层关闭：表单弹窗 → 删除确认 → 分类页
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (videoModal && !videoModal.hidden) { closeVideoModal(); return; }
    if (confirmModal && !confirmModal.hidden) { closeConfirm(); return; }
    if (catPage && !catPage.hidden) closeCat();
  });

  updateDoorCounts();
  /* ---- 模块 11 结束 ---- */

  updateLockBadge();
})();
