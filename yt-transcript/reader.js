const PARA_SIZE = 300; // target paragraph length (a CJK character counts as 2.5)
const PROMPT = "Translate the following into Traditional Chinese (Taiwan usage). Keep technical terms and proper nouns in English, preserve the original paragraph breaks, and output only the translation:";

const $ = (id) => document.getElementById(id);
const videoId = new URLSearchParams(location.search).get("v");
const key = "v:" + videoId;

const CJK = /[\u3040-\u30ff\u3400-\u9fff\uff00-\uffef\u3000-\u303f]/;
const SENTENCE_END = /[.!?\u3002\uff01\uff1f\u2026]["'\u201d\u2019)\]\u300d\u300f\uff09]*$/;
const weight = (s) => [...s].reduce((n, c) => n + (CJK.test(c) ? 2.5 : 1), 0);
const join = (a, b) => (!a ? b : CJK.test(a.at(-1)) && CJK.test(b[0]) ? a + b : a + " " + b);

// Caption lines -> sentences -> paragraphs. Without punctuation, cut at a max length instead.
function toParagraphs(lines) {
  const paras = [];
  let cur = null;
  for (const [line, { text }] of lines.entries()) {
    for (const piece of text.split(/(?<=[.!?\u2026]["'\u201d\u2019)\]]*)\s+|(?<=[\u3002\uff01\uff1f][\u300d\u300f\uff09]*)(?![\u3002\uff01\uff1f\u300d\u300f\uff09])/)) {
      if (!piece) continue;
      if (cur) {
        const len = weight(cur.text);
        if ((len >= PARA_SIZE && SENTENCE_END.test(cur.text)) || len >= PARA_SIZE * 1.8) cur = null;
      }
      if (!cur) paras.push((cur = { text: "", parts: [] }));
      const before = cur.text.length;
      cur.text = join(cur.text, piece);
      cur.parts.push({ line, text: cur.text.slice(before) });
    }
  }
  return paras;
}

const seconds = (t) => t.split(":").reduce((n, x) => n * 60 + Number(x), 0) || 0;

// Playback time of the original video tab, or null (tab closed, other video, or an ad is playing).
async function getVideoTime(tabId) {
  try {
    const [res] = await chrome.scripting.executeScript({
      target: { tabId },
      args: [videoId],
      func: (id) => {
        const video = document.querySelector("#movie_player video") || document.querySelector("video");
        if (!video || document.querySelector("#movie_player.ad-showing")) return null;
        return new URLSearchParams(location.search).get("v") === id ? video.currentTime : null;
      },
    });
    return res?.result ?? null;
  } catch {
    return null;
  }
}

let toastTimer;
function toast(msg) {
  $("toast").textContent = msg;
  $("toast").classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("on"), 1500);
}

(async () => {
  const data = (await chrome.storage.local.get(key))[key];
  if (!data) {
    $("title").textContent = "Transcript not found";
    $("hint").textContent = "Go back to the YouTube video and click the icon again.";
    return;
  }

  document.title = $("title").textContent = data.title;

  const paras = toParagraphs(data.lines);
  const copied = new Set(data.copied); // copied paragraphs are dimmed, so you can see where you stopped

  const spans = data.lines.map(() => []); // caption line -> its <span>s
  const els = paras.map(({ parts }, i) => {
    const p = document.createElement("p");
    p.className = "para";
    p.tabIndex = 0;
    for (const part of parts) {
      const span = document.createElement("span");
      span.textContent = part.text;
      spans[part.line].push(span);
      p.append(span);
    }
    p.onclick = () => {
      if (!String(getSelection())) copy([i]); // skip if the user is selecting text by hand
    };
    p.onkeydown = (e) => {
      if (e.key === "Enter") copy([i]);
    };
    return p;
  });
  $("text").append(...els);

  const render = () => els.forEach((el, i) => el.classList.toggle("copied", copied.has(i)));
  render();

  async function copy(ids) {
    try {
      await navigator.clipboard.writeText(PROMPT + "\n\n" + ids.map((i) => paras[i].text).join("\n\n"));
    } catch {
      return toast("Copy failed. Click again.");
    }
    ids.forEach((i) => copied.add(i));
    render();
    toast("Copied");
    chrome.storage.local.set({ [key]: { ...data, copied: [...copied] } });
  }

  $("all").onclick = () => copy(paras.map((_, i) => i));

  // --- Follow the video ---
  const starts = data.lines.map((l) => seconds(l.time));
  let now = -1; // current caption line
  let scrollingUntil = 0;

  const inView = (el) => {
    const r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight;
  };
  const updateBack = () => {
    const el = spans[now]?.[0];
    $("back").hidden = !el || inView(el) || Date.now() < scrollingUntil;
  };

  function scrollToNow() {
    const top = spans[now][0].getBoundingClientRect().top - innerHeight * 0.3;
    const smooth = Math.abs(top) < innerHeight * 1.5 && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    scrollingUntil = Date.now() + (smooth ? 900 : 0);
    scrollBy({ top, behavior: smooth ? "smooth" : "instant" });
  }

  function setNow(line) {
    if (line === now) return;
    const prev = spans[now]?.[0];
    // Keep following only if the reader hasn't scrolled away to read something else.
    const following = !prev || inView(prev) || Date.now() < scrollingUntil;
    spans[now]?.forEach((s) => s.classList.remove("now"));
    now = line;
    spans[now]?.forEach((s) => s.classList.add("now"));
    const el = spans[now]?.[0];
    if (!el || !following || String(getSelection())) return;
    const y = el.getBoundingClientRect().top;
    if (y < 40 || y > innerHeight * 0.7) scrollToNow();
  }

  $("back").onclick = scrollToNow;
  addEventListener("scroll", updateBack, { passive: true });

  for (;;) {
    if (!document.hidden) {
      const t = await getVideoTime(data.tabId);
      if (t !== null) setNow(starts.findLastIndex((s) => s <= t));
      updateBack();
    }
    await new Promise((r) => setTimeout(r, 300));
  }
})();
