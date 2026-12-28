const KEEP = 20; // how many transcripts to keep

async function openReader(tab) {
  let data;
  try {
    const [res] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["transcript.js"],
    });
    data = res?.result;
  } catch (e) {
    // chrome:// pages, the Web Store, etc. don't allow scripts
    console.warn(e);
  }
  if (!data) return; // transcript.js already told the user why

  // Same video again: keep the "already copied" marks
  const key = "v:" + data.videoId;
  const prev = (await chrome.storage.local.get(key))[key];
  const copied = JSON.stringify(prev?.lines) === JSON.stringify(data.lines) ? prev.copied : [];
  await chrome.storage.local.set({ [key]: { ...data, tabId: tab.id, savedAt: Date.now(), copied } });

  const all = Object.entries(await chrome.storage.local.get(null)).filter(([k]) => k.startsWith("v:"));
  const old = all.sort((a, b) => b[1].savedAt - a[1].savedAt).slice(KEEP).map(([k]) => k);
  if (old.length) await chrome.storage.local.remove(old);

  await chrome.tabs.create({
    url: chrome.runtime.getURL("reader.html") + "?v=" + encodeURIComponent(data.videoId),
    index: tab.index + 1,
  });
}

chrome.action.onClicked.addListener(openReader);
