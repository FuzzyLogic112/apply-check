chrome.action.onClicked.addListener(async (tab) => {
  let notice = { text: "", title: "", url: "" };
  if (/^https?:/.test(tab.url || "")) {
    try {
      const [frame] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const body =
            document.querySelector(
              "article,.TRS_Editor,.wp_articlecontent,main,[role=main]",
            ) || document.body;
          const selected = window.getSelection()?.toString()?.trim();
          return {
            text: (selected || body.innerText).slice(0, 60000),
            title: document.title.slice(0, 150),
            url: location.href,
            selected: !!selected,
          };
        },
      });
      notice = frame.result;
    } catch {
      /* Restricted tabs still support paste. */
    }
  }
  const key = crypto.randomUUID();
  await chrome.storage.session.set({ [key]: notice });
  await chrome.tabs.create({ url: chrome.runtime.getURL("index.html#" + key) });
});
