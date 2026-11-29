// 나고야 여행 사이트 — 「클로드에게」 채팅 창(11-30). 친구들이 질문·사이트 수정·되돌리기를 보내면
// 사용자 PC 의 Claude 가 답하고 사이트를 고쳐 배포한다(PC 가 켜져 있을 때만). 서버 = Cloudflare Worker aquapado-trip-chat.
// 이름·그룹 암호는 이 브라우저(localStorage)에만 저장. 남의 글은 전부 textContent 로만 넣는다(HTML 끼어들기 방지).
(function () {
  if (window.__tripChat) return;
  window.__tripChat = 1;
  var API = "https://aquapado-trip-chat.aquapado.workers.dev";
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) { try { API = localStorage.getItem("tc.api") || API; } catch (e) {} } // 로컬 시험 때만
  var TRIP = "japan-2701";
  var LS = { name: "tc.name", code: "tc.code", seen: "tc.seen" };
  var get = function (k) { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } };
  var set = function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} };
  var st = { open: false, tab: "chat", msgs: [], versions: [], online: false, timer: 0, armed: 0, unread: false, busy: false };

  var css = document.createElement("style");
  css.textContent = [
    "#tc{--tc-bg:#fbf7ef;--tc-card:#fff;--tc-ink:#1d1a16;--tc-sub:#6f675c;--tc-line:#e5dccb;--tc-red:#c8341f;--tc-me:#fdebe6;--tc-ai:#eef4ec;font-family:inherit;color:var(--tc-ink)}",
    "@media (prefers-color-scheme:dark){#tc{--tc-bg:#191714;--tc-card:#22201c;--tc-ink:#f1ece3;--tc-sub:#a49b8d;--tc-line:#3a352d;--tc-me:#3a231d;--tc-ai:#1f2b1f}}",
    "#tc .tc-pill{position:fixed;right:14px;bottom:calc(14px + env(safe-area-inset-bottom));z-index:9998;display:flex;align-items:center;gap:6px;border:0;border-radius:999px;padding:12px 16px;min-height:48px;background:var(--tc-red);color:#fff;font-weight:600;font-size:15px;line-height:1;font-family:inherit;box-shadow:0 6px 18px rgba(0,0,0,.22);cursor:pointer}",
    "#tc .tc-dot{width:9px;height:9px;border-radius:50%;background:#bbb;box-shadow:0 0 0 2px rgba(255,255,255,.6)}#tc .tc-dot.on{background:#3ccf5a}",
    "#tc .tc-badge{display:none;background:#fff;color:var(--tc-red);border-radius:999px;font-size:11px;padding:2px 6px}#tc .tc-badge.on{display:inline-block}",
    "#tc .tc-sheet{position:fixed;z-index:9999;display:none;flex-direction:column;background:var(--tc-bg);border:1px solid var(--tc-line);overflow:hidden}",
    "#tc.open .tc-sheet{display:flex}#tc.open .tc-pill{display:none}",
    "@media (max-width:640px){#tc .tc-sheet{inset:0;height:var(--tc-vh,100dvh);border:0;border-radius:0;padding-top:env(safe-area-inset-top)}}",
    "@media (min-width:641px){#tc .tc-sheet{right:16px;bottom:16px;width:420px;height:min(680px,calc(100vh - 32px));border-radius:16px;box-shadow:0 14px 40px rgba(0,0,0,.25)}}",
    "#tc .tc-hd{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--tc-line);background:var(--tc-card)}",
    "#tc .tc-hd b{font-size:16px}#tc .tc-st{font-size:12px;color:var(--tc-sub);flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    "#tc .tc-x{border:0;background:none;font-size:22px;line-height:1;color:var(--tc-sub);width:44px;height:44px;cursor:pointer}",
    "#tc .tc-tabs{display:flex;background:var(--tc-card);border-bottom:1px solid var(--tc-line)}",
    "#tc .tc-tabs button{flex:1;border:0;background:none;padding:11px 0;font-weight:600;font-size:14px;font-family:inherit;color:var(--tc-sub);border-bottom:2px solid transparent;cursor:pointer}",
    "#tc .tc-tabs button[aria-selected=true]{color:var(--tc-red);border-bottom-color:var(--tc-red)}",
    "#tc .tc-body{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;padding:12px;display:flex;flex-direction:column;gap:10px}",
    "#tc .tc-m{display:flex;flex-direction:column;gap:4px;max-width:88%}#tc .tc-m.me{align-self:flex-end;align-items:flex-end}",
    "#tc .tc-who{font-size:11.5px;color:var(--tc-sub)}",
    "#tc .tc-bub{padding:9px 12px;border-radius:14px;background:var(--tc-card);border:1px solid var(--tc-line);font-size:15px;line-height:1.5;white-space:pre-wrap;word-break:break-word}",
    "#tc .me .tc-bub{background:var(--tc-me)}#tc .tc-ai{align-self:flex-start;max-width:92%}#tc .tc-ai .tc-bub{background:var(--tc-ai)}",
    "#tc .tc-bub a{color:var(--tc-red)}#tc .tc-tag{font-size:12px;color:var(--tc-sub)}#tc .tc-tag.err{color:var(--tc-red)}",
    "#tc .tc-ver{font-size:12.5px;padding:6px 10px;border-radius:10px;background:var(--tc-card);border:1px dashed var(--tc-line)}",
    "#tc .tc-in{border-top:1px solid var(--tc-line);background:var(--tc-card);padding:8px 10px calc(8px + env(safe-area-inset-bottom));display:flex;gap:8px;align-items:flex-end}",
    "#tc textarea{flex:1;min-height:44px;max-height:140px;resize:none;font-size:16px;line-height:1.4;font-family:inherit;padding:10px 12px;border:1px solid var(--tc-line);border-radius:12px;background:var(--tc-bg);color:var(--tc-ink)}",
    "#tc .tc-go{border:0;border-radius:12px;min-width:56px;height:44px;background:var(--tc-red);color:#fff;font-weight:700;font-size:15px;font-family:inherit;cursor:pointer}#tc .tc-go:disabled{opacity:.5}",
    "#tc .tc-form{display:flex;flex-direction:column;gap:10px;padding:4px}#tc .tc-form label{font-size:13px;color:var(--tc-sub)}",
    "#tc .tc-form input{font-size:16px;font-family:inherit;padding:11px 12px;border:1px solid var(--tc-line);border-radius:12px;background:var(--tc-card);color:var(--tc-ink)}",
    "#tc .tc-help{font-size:13px;color:var(--tc-sub);line-height:1.55}#tc .tc-help b{color:var(--tc-ink)}",
    "#tc .tc-vrow{display:flex;gap:10px;align-items:center;padding:10px 12px;border:1px solid var(--tc-line);border-radius:12px;background:var(--tc-card)}",
    "#tc .tc-vrow .tc-vn{font-weight:700;font-size:15px;font-family:inherit;color:var(--tc-red);min-width:34px}#tc .tc-vrow .tc-vt{flex:1;min-width:0;font-size:14px}",
    "#tc .tc-vrow small{display:block;color:var(--tc-sub);font-size:12px}",
    "#tc .tc-rv{border:1px solid var(--tc-line);background:var(--tc-bg);color:var(--tc-ink);border-radius:10px;padding:8px 10px;min-height:40px;font-weight:600;font-size:13px;font-family:inherit;cursor:pointer;white-space:nowrap}",
    "#tc .tc-rv.arm{background:var(--tc-red);color:#fff;border-color:var(--tc-red)}",
    "#tc .tc-empty{color:var(--tc-sub);font-size:14px;text-align:center;margin:24px 0}",
    "#tc .tc-link{border:0;background:none;color:var(--tc-sub);font-size:12px;text-decoration:underline;cursor:pointer;padding:4px}",
  ].join("");
  document.head.appendChild(css);

  var root = document.createElement("div");
  root.id = "tc";
  root.innerHTML =
    '<button class="tc-pill" type="button" aria-label="클로드에게 묻기"><span class="tc-dot"></span>💬 클로드에게<span class="tc-badge">새 답</span></button>' +
    '<section class="tc-sheet" role="dialog" aria-label="클로드에게 묻기·고치기">' +
    '<div class="tc-hd"><b>클로드에게</b><span class="tc-st"></span><button class="tc-x" type="button" aria-label="닫기">×</button></div>' +
    '<div class="tc-tabs" role="tablist"><button type="button" role="tab" data-t="chat" aria-selected="true">대화</button><button type="button" role="tab" data-t="ver" aria-selected="false">버전·되돌리기</button></div>' +
    '<div class="tc-body"></div>' +
    '<form class="tc-in"><textarea rows="1" placeholder="예) 토요일 점심 어디야? · 2/14 저녁을 라무치로 바꿔 줘" aria-label="메시지"></textarea><button class="tc-go" type="submit">보내기</button></form>' +
    "</section>";
  document.body.appendChild(root);
  var $ = function (s) { return root.querySelector(s); };
  var pill = $(".tc-pill"), body = $(".tc-body"), ta = $("textarea"), form = $(".tc-in"), go = $(".tc-go"), stEl = $(".tc-st"), dot = $(".tc-dot"), badge = $(".tc-badge");

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function linkify(node, text) {
    var re = /(https?:\/\/[^\s<>()]+)/g, last = 0, m;
    while ((m = re.exec(text))) {
      node.appendChild(document.createTextNode(text.slice(last, m.index)));
      var a = el("a", "", m[1]); a.href = m[1]; a.target = "_blank"; a.rel = "noopener"; node.appendChild(a);
      last = m.index + m[1].length;
    }
    node.appendChild(document.createTextNode(text.slice(last)));
  }
  function hm(ts) { var d = new Date(ts); return (d.getMonth() + 1) + "/" + d.getDate() + " " + ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); }
  function api(path, obj) {
    return fetch(API + path, { method: "POST", headers: { "content-type": "text/plain;charset=utf-8" }, body: JSON.stringify(obj) })
      .then(function (r) { return r.json().then(function (j) { j.__status = r.status; return j; }); });
  }
  var me = function () { return get(LS.name); };
  var ready = function () { return !!(get(LS.name) && get(LS.code)); };
  var pendingMine = function () { return st.msgs.some(function (m) { return (m.status === "new" || m.status === "working"); }); };

  function status() {
    dot.classList.toggle("on", st.online);
    stEl.textContent = st.online ? "🟢 PC 켜짐 · 보통 1~3분 안에 답" : "⚪ PC 꺼짐 · 켜지면 순서대로 답해요";
  }

  function setupView(err) {
    body.innerHTML = "";
    form.style.display = "none";
    var f = el("div", "tc-form");
    var help = el("p", "tc-help");
    help.innerHTML = "여행 일정이 궁금하면 묻고, 고칠 게 있으면 말로 시키세요. <b>사용자 PC의 Claude</b>가 답하고 사이트를 고쳐 배포해요.<br>고친 것은 전부 <b>버전</b>으로 남아 누가 바꿨는지 보이고, 언제든 되돌릴 수 있어요.";
    f.appendChild(help);
    f.appendChild(el("label", "", "이름 (이니셜로, 예: ㅌㅎ)"));
    var n = el("input"); n.maxLength = 20; n.value = get(LS.name); n.autocomplete = "nickname"; f.appendChild(n);
    f.appendChild(el("label", "", "그룹 암호 (단톡방에 공유된 것)"));
    var c = el("input"); c.value = get(LS.code); c.autocomplete = "off"; c.autocapitalize = "off"; c.spellcheck = false; f.appendChild(c);
    if (err) f.appendChild(el("p", "tc-tag err", err));
    var b = el("button", "tc-go", "시작하기"); b.type = "button"; f.appendChild(b);
    b.onclick = function () {
      var nv = n.value.trim(), cv = c.value.trim();
      if (!nv || !cv) return setupView("이름과 암호를 둘 다 적어 주세요");
      set(LS.name, nv); set(LS.code, cv);
      refresh(true);
    };
    body.appendChild(f);
  }

  function chatView() {
    form.style.display = "";
    var atBottom = body.scrollHeight - body.scrollTop - body.clientHeight < 80;
    body.innerHTML = "";
    if (!st.msgs.length) body.appendChild(el("p", "tc-empty", "아직 대화가 없어요. 첫 질문을 보내 보세요!"));
    st.msgs.forEach(function (m) {
      var mine = m.name === me();
      var box = el("div", "tc-m" + (mine ? " me" : ""));
      box.appendChild(el("span", "tc-who", m.name + " · " + hm(m.ts)));
      var bub = el("div", "tc-bub"); linkify(bub, m.kind === "revert" ? "↩ " + m.text : m.text); box.appendChild(bub);
      body.appendChild(box);
      var ai = el("div", "tc-m tc-ai");
      if (m.status === "new") ai.appendChild(el("span", "tc-tag", m.reply || (st.online ? "⏳ 곧 클로드가 읽어요" : "⏳ PC가 켜지면 답해요")));
      else if (m.status === "working") ai.appendChild(el("span", "tc-tag", "✍️ 클로드가 확인·수정 중…"));
      else {
        ai.appendChild(el("span", "tc-who", "클로드" + (m.reply_ts ? " · " + hm(m.reply_ts) : "")));
        var rb = el("div", "tc-bub"); linkify(rb, m.reply || "(답 없음)"); ai.appendChild(rb);
        if (m.status === "error") ai.appendChild(el("span", "tc-tag err", "⚠ 처리하다 문제가 생겼어요"));
        if (m.version) {
          var v = el("div", "tc-ver", "📦 v" + m.version + " 배포됨 · 1~2분 뒤 새로고침하면 보여요 ");
          var r = el("button", "tc-link", "새로고침"); r.type = "button"; r.onclick = function () { location.reload(); }; v.appendChild(r);
          ai.appendChild(v);
        }
      }
      body.appendChild(ai);
    });
    var foot = el("button", "tc-link", "이름·암호 바꾸기 (지금: " + me() + ")"); foot.type = "button"; foot.onclick = function () { setupView(); };
    body.appendChild(foot);
    if (atBottom || st.justSent) { body.scrollTop = body.scrollHeight; st.justSent = false; }
  }

  function verView() {
    form.style.display = "none";
    body.innerHTML = "";
    var help = el("p", "tc-help");
    help.innerHTML = "사이트를 고칠 때마다 버전이 하나씩 생겨요. <b>되돌리기</b>를 누르면 그 버전의 내용으로 새 버전을 만들어 다시 배포해요(이력은 지워지지 않아요).";
    body.appendChild(help);
    if (!st.versions.length) body.appendChild(el("p", "tc-empty", "아직 버전 기록이 없어요"));
    st.versions.forEach(function (v, i) {
      var row = el("div", "tc-vrow");
      row.appendChild(el("span", "tc-vn", "v" + v.v));
      var t = el("div", "tc-vt", v.summary); t.appendChild(el("small", "", v.name + " · " + hm(v.ts) + (i === 0 ? " · 지금 사이트" : ""))); row.appendChild(t);
      if (i > 0) {
        var b = el("button", "tc-rv", "되돌리기"); b.type = "button";
        b.onclick = function () {
          if (st.armed !== v.v) { st.armed = v.v; verView(); return; }
          st.armed = 0; b.disabled = true;
          send({ kind: "revert", target: v.v });
        };
        if (st.armed === v.v) { b.classList.add("arm"); b.textContent = "한 번 더 누르면 v" + v.v + "로"; }
        row.appendChild(b);
      }
      body.appendChild(row);
    });
  }

  function render() {
    status();
    root.querySelectorAll(".tc-tabs button").forEach(function (b) { b.setAttribute("aria-selected", String(b.dataset.t === st.tab)); });
    if (!ready()) return setupView();
    if (st.tab === "ver") verView(); else chatView();
  }

  function schedule() {
    clearTimeout(st.timer);
    if (document.hidden || !ready()) return;
    var ms = pendingMine() ? (st.open ? 8000 : 30000) : (st.open ? 60000 : 0);
    if (ms) st.timer = setTimeout(function () { refresh(false); }, ms);
  }

  function refresh(force) {
    if (!ready()) { render(); return; }
    api("/api/feed", { trip: TRIP, code: get(LS.code) }).then(function (j) {
      if (j.__status === 403) { set(LS.code, ""); st.msgs = []; if (st.open) setupView("그룹 암호가 맞지 않아요"); return; }
      if (!j.msgs) throw new Error(j.error || "feed");
      var prevDone = st.msgs.filter(function (m) { return m.status === "done" || m.status === "error"; }).length;
      st.msgs = j.msgs; st.versions = j.versions || []; st.online = !!j.online;
      var done = st.msgs.filter(function (m) { return m.status === "done" || m.status === "error"; }).length;
      if (!st.open && done > prevDone && prevDone) { st.unread = true; }
      badge.classList.toggle("on", st.unread);
      if (st.open || force) render(); else status();
    }).catch(function () { stEl.textContent = "연결이 잠시 안 돼요 · 다시 시도 중"; })
      .then(schedule);
  }

  function send(extra) {
    if (st.busy) return;
    var text = ta.value.trim();
    if (!extra && !text) return;
    st.busy = true; go.disabled = true;
    var payload = { trip: TRIP, code: get(LS.code), name: get(LS.name), text: text };
    if (extra) for (var k in extra) payload[k] = extra[k];
    api("/api/ask", payload).then(function (j) {
      if (j.ok) { if (!extra) { ta.value = ""; grow(); } st.justSent = true; st.tab = "chat"; }
      else if (j.__status === 429) alertMsg("오늘 보낼 수 있는 양을 넘었어요. 내일 다시 보내 주세요.");
      else if (j.__status === 403) { set(LS.code, ""); return setupView("그룹 암호가 맞지 않아요"); }
      else alertMsg("보내지 못했어요 (" + (j.error || j.__status) + ")");
    }).catch(function () { alertMsg("인터넷 연결을 확인해 주세요"); })
      .then(function () { st.busy = false; go.disabled = false; refresh(true); });
  }
  function alertMsg(t) { var p = el("p", "tc-tag err", t); body.appendChild(p); body.scrollTop = body.scrollHeight; }

  function grow() { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 140) + "px"; }
  ta.addEventListener("input", grow);
  ta.addEventListener("keydown", function (e) {
    var touch = matchMedia("(pointer:coarse)").matches; // 휴대폰은 Enter = 줄바꿈, 보내기 버튼으로 보냄
    if (e.key === "Enter" && !e.shiftKey && !touch && !e.isComposing) { e.preventDefault(); send(); }
  });
  form.addEventListener("submit", function (e) { e.preventDefault(); send(); });
  root.querySelectorAll(".tc-tabs button").forEach(function (b) { b.onclick = function () { st.tab = b.dataset.t; st.armed = 0; render(); }; });

  function fitViewport() { // 휴대폰 키보드가 올라오면 보이는 높이에 맞춤
    var vv = window.visualViewport; if (!vv) return;
    root.style.setProperty("--tc-vh", vv.height + "px");
  }
  if (window.visualViewport) { visualViewport.addEventListener("resize", fitViewport); fitViewport(); }

  function openSheet() {
    st.open = true; st.unread = false; badge.classList.remove("on"); root.classList.add("open");
    document.documentElement.style.overflow = matchMedia("(max-width:640px)").matches ? "hidden" : "";
    render(); refresh(true);
  }
  function closeSheet() { st.open = false; st.armed = 0; root.classList.remove("open"); document.documentElement.style.overflow = ""; schedule(); }
  pill.onclick = openSheet;
  $(".tc-x").onclick = closeSheet;
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && st.open) closeSheet(); });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) refresh(false); else clearTimeout(st.timer); });
  if (location.hash === "#chat") openSheet(); else if (ready()) refresh(false);
})();
