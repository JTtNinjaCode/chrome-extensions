const $ = (id) => document.getElementById(id);

chrome.storage.local.get(["apiKey", "model"]).then(({ apiKey, model }) => {
  $("apiKey").value = apiKey || "";
  $("model").value = model || "gemini-3.1-flash-lite";
});

$("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  await chrome.storage.local.set({
    apiKey: $("apiKey").value.trim(),
    model: $("model").value.trim(),
  });
  $("status").textContent = "Saved";
});
