(() => {
  const MAX_CHARS = 8000;
  const DELAY = 300; // ms; wait for a double / triple click to finish
  const WIDTH = 360;
  const GAP = 12;
  const BLOCKS = "p,li,blockquote,h1,h2,h3,h4,h5,h6,dd,dt,td,th,figcaption,pre";

  let panel = null;
  let timer = 0;
  let current = 0; // only show the result of the latest selection

  const CSS = `
    .box { box-sizing: border-box; width: 100%; max-height: 60vh; overflow: auto;
           padding: 12px 14px; border: 1px solid #c9d3df; border-radius: 8px;
           background: #fff; color: #1c2430; box-shadow: 0 4px 18px rgba(0,0,0,.18);
           font: 16px/1.7 "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif;
           text-align: left; white-space: pre-wrap; overflow-wrap: anywhere; }
    .error { color: #b3261e; }
    @media (prefers-color-scheme: dark) {
      .box { background: #20262e; color: #e8edf3; border-color: #3d4855; }
      .error { color: #ff9a8f; }
    }`;

  function close() {
    clearTimeout(timer);
    current++;
    panel?.host.remove();
    panel = null;
  }

  // Prefer the right side, then the left, otherwise below or above
  function place() {
    const { host, rect } = panel;
    const vw = document.documentElement.clientWidth;
    const vh = innerHeight;
    const w = Math.min(WIDTH, vw - 16);
    host.style.width = w + "px";
    const h = host.offsetHeight;
    let left;
    let top = rect.top;
    if (vw - rect.right >= w + GAP + 8) left = rect.right + GAP;
    else if (rect.left >= w + GAP + 8) left = rect.left - w - GAP;
    else {
      left = Math.min(Math.max(8, rect.left), vw - w - 8);
      top = rect.bottom + 8;
      if (top + h > vh - 8 && rect.top - h - 8 >= 8) top = rect.top - h - 8;
    }
    top = Math.max(8, Math.min(top, vh - h - 8));
    host.style.left = left + panel.scrollX + "px";
    host.style.top = top + panel.scrollY + "px";
  }

  function open(rect) {
    const host = document.createElement("div");
    host.style.cssText = "all:initial;position:absolute;z-index:2147483647";
    const root = host.attachShadow({ mode: "open" }); // isolate from the site's CSS
    const style = document.createElement("style");
    style.textContent = CSS;
    const box = document.createElement("div");
    box.className = "box";
    box.lang = "zh-Hant";
    root.append(style, box);
    document.documentElement.append(host);
    panel = { host, box, rect, scrollX, scrollY };
  }

  function show(text, isError = false) {
    panel.box.textContent = text;
    panel.box.classList.toggle("error", isError);
    place();
  }

  // Context: 2 blocks before the selection, the selected blocks, 1 block after
  function getContext(range) {
    const elOf = (n) => (n.nodeType === Node.ELEMENT_NODE ? n : n.parentElement);
    const start = elOf(range.startContainer);
    const scope = start?.closest("article,main") || document.body;
    const blocks = [...scope.querySelectorAll(BLOCKS)].filter(
      (b) => !b.querySelector(BLOCKS) && b.textContent.trim()
    );
    const hits = blocks.flatMap((b, i) => (range.intersectsNode(b) ? [i] : []));
    if (!hits.length) return (start?.textContent || "").trim().slice(0, 3000);
    return blocks
      .slice(Math.max(0, hits[0] - 2), hits.at(-1) + 2)
      .map((b) => b.textContent.trim().replace(/\s+/g, " ").slice(0, 1500))
      .join("\n\n")
      .slice(0, 6000);
  }

  // Without an API key, use Chrome's built-in translator: free and on-device, but ignores context
  async function builtIn(text, isCurrent) {
    const pair = { sourceLanguage: "en", targetLanguage: "zh-Hant" };
    if (
      !("Translator" in self) ||
      (await Translator.availability(pair)) === "unavailable"
    ) {
      throw new Error(
        "Chrome's built-in translator is not available on this page. Click the toolbar icon to set a Gemini API key."
      );
    }
    const translator = await Translator.create({
      ...pair,
      monitor(m) {
        m.addEventListener("downloadprogress", (e) => {
          if (isCurrent()) show(`First use: downloading language pack ${Math.round(e.loaded * 100)}%`);
        });
      },
    });
    try {
      const out = [];
      for (const line of text.split(/\n+/)) {
        if (line.trim()) out.push(await translator.translate(line));
      }
      return out.join("\n\n");
    } finally {
      translator.destroy();
    }
  }

  async function run() {
    const sel = getSelection();
    if (!sel.rangeCount || sel.isCollapsed) return;
    const text = sel.toString().trim();
    if (!/[A-Za-z]{2}/.test(text)) return;
    const active = document.activeElement;
    if (active?.isContentEditable || active?.matches?.("input,textarea")) return;

    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    close();
    const id = current;
    const isCurrent = () => id === current;
    open(rect);
    show("Translating...");

    try {
      if (text.length > MAX_CHARS) throw new Error(`Selection too long (limit: ${MAX_CHARS} characters)`);
      const res = await chrome.runtime.sendMessage({
        type: "translate",
        text,
        context: getContext(range),
        title: document.title,
      });
      if (res.error) throw new Error(res.error);
      const out = res.noKey ? await builtIn(text, isCurrent) : res.text;
      if (isCurrent()) show(out);
    } catch (e) {
      if (!isCurrent()) return;
      // After the extension reloads, content scripts in old tabs stop working
      show(chrome.runtime?.id ? e.message : "Extension updated. Please refresh the page.", true);
    }
  }

  const inPanel = (e) => panel && e.composedPath().includes(panel.host);

  document.addEventListener("mousedown", (e) => {
    if (!inPanel(e)) close();
  }, true);
  document.addEventListener("mouseup", (e) => {
    if (e.button !== 0 || inPanel(e)) return;
    clearTimeout(timer);
    timer = setTimeout(run, DELAY);
  }, true);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
  }, true);
})();
