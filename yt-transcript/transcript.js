(async () => {
  const SEGMENT = "transcript-segment-view-model, ytd-transcript-segment-renderer";
  const TIME = ".ytwTranscriptSegmentViewModelTimestamp, .segment-timestamp";
  const TEXT = 'span[role="text"], .segment-text, .ytAttributedStringHost, .yt-core-attributed-string';
  const PANEL = "ytd-engagement-panel-section-list-renderer";
  const OPEN = "ytd-video-description-transcript-section-renderer button";

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const clean = (el) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
  // Only visible rows: YouTube keeps hidden rows from the previous video in the DOM.
  const getSegments = () =>
    [...document.querySelectorAll(SEGMENT)].filter((el) => el.getClientRects().length);

  async function waitFor(fn, timeout) {
    const end = Date.now() + timeout;
    for (;;) {
      const v = fn();
      if (v) return v;
      if (Date.now() > end) return null;
      await sleep(200);
    }
  }

  function toast(msg) {
    document.getElementById("yt-txt-toast")?.remove();
    const d = document.createElement("div");
    d.id = "yt-txt-toast";
    d.textContent = msg;
    d.style.cssText =
      "position:fixed;top:72px;right:24px;z-index:99999;padding:12px 16px;" +
      "background:#212121;color:#fff;font:14px sans-serif;border-radius:8px";
    document.body.append(d);
    setTimeout(() => d.remove(), 4000);
  }

  // Wait until the row count stops changing, scrolling the panel in case it lazy-loads.
  async function loadAll() {
    let count = -1;
    let stable = 0;
    for (let i = 0; i < 100 && stable < 3; i++) {
      const segs = getSegments();
      stable = segs.length === count ? stable + 1 : 0;
      count = segs.length;
      let box = segs.at(-1)?.parentElement;
      while (box && box !== document.body && box.scrollHeight <= box.clientHeight + 1) {
        box = box.parentElement;
      }
      if (box && box !== document.body && box.closest(PANEL)) box.scrollTop = box.scrollHeight;
      await sleep(300);
    }
    return getSegments();
  }

  if (!/(^|\.)youtube\.com$/.test(location.hostname) || location.pathname !== "/watch") {
    return void toast("Open a YouTube video first");
  }
  if (window.__ytTxtBusy) return;
  window.__ytTxtBusy = true;

  try {
    const videoId = new URLSearchParams(location.search).get("v");
    let openedByUs = false;
    toast("Getting transcript...");

    if (!getSegments().length) {
      let btn = document.querySelector(OPEN);
      if (!btn) {
        document.querySelector("ytd-watch-metadata #description-inline-expander #expand")?.click();
        btn = await waitFor(() => document.querySelector(OPEN), 4000);
      }
      if (!btn) return void toast("This video has no transcript");
      btn.click();
      openedByUs = true;
      if (!(await waitFor(() => getSegments().length, 10000))) {
        return void toast("Transcript failed to load. Refresh the page and try again.");
      }
    }

    const segments = await loadAll();
    const lines = segments
      .map((s) => ({ time: clean(s.querySelector(TIME)), text: clean(s.querySelector(TEXT)) }))
      .filter((l) => l.text);

    if (new URLSearchParams(location.search).get("v") !== videoId) {
      return void toast("The video changed. Click the icon again.");
    }
    if (!lines.length) return void toast("Could not read the text. YouTube may have changed its layout.");

    const title =
      clean(document.querySelector("ytd-watch-metadata h1")) ||
      document.title.replace(/^\(\d+\)\s*/, "").replace(/ - YouTube$/, "");
    if (openedByUs) {
      segments[0]?.closest(PANEL)?.querySelector("#visibility-button button")?.click();
    }
    document.getElementById("yt-txt-toast")?.remove();
    return { videoId, title, lines }; // goes to background.js
  } finally {
    window.__ytTxtBusy = false;
  }
})();
