export const ERROR_CONSOLE_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>BenchUp Stream Deck Plugin — Error Console</title>
<style>
:root {
  color-scheme: dark;
  --bg: #18181b;
  --panel: #26262b;
  --panel-2: #1f1f23;
  --border: #3a3a42;
  --text: #f2f2f5;
  --muted: #a3a3ad;
  --accent: #7c9cff;
  --danger: #ff6b6b;
}
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--text); font: 14px/1.45 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
main { max-width: 1000px; margin: 0 auto; padding: 24px; }
header { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; margin-bottom: 16px; }
h1 { margin: 0; font-size: 20px; }
h2 { margin: 0 0 10px; font-size: 15px; }
.updated { color: var(--muted); font-size: 12px; }
.toolbar { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
button { padding: 7px 11px; border: 1px solid var(--border); border-radius: 6px; background: var(--panel); color: var(--text); font: inherit; cursor: pointer; }
button:hover { border-color: var(--accent); }
.field { display: inline-flex; align-items: center; gap: 6px; color: var(--muted); font-size: 12px; }
select { padding: 7px 9px; border: 1px solid var(--border); border-radius: 6px; background: var(--panel); color: var(--text); font: inherit; cursor: pointer; }
select:hover { border-color: var(--accent); }
.status { min-height: 20px; color: var(--muted); font-size: 12px; margin: 0 0 12px; }
section { margin-top: 20px; }
.card { padding: 12px; margin-bottom: 10px; border: 1px solid color-mix(in srgb, var(--danger) 55%, var(--border)); border-radius: 8px; background: color-mix(in srgb, var(--danger) 8%, var(--panel)); }
.card-head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; margin-bottom: 5px; }
.card-head strong { color: var(--danger); }
.time { color: var(--muted); font-size: 12px; white-space: nowrap; }
.message { font-weight: 600; overflow-wrap: anywhere; }
.hint { margin: 5px 0 8px; color: var(--muted); font-size: 12px; overflow-wrap: anywhere; }
.empty { color: var(--muted); }
.log-path { margin: 0 0 8px; color: var(--muted); font-size: 12px; word-break: break-all; }
pre { margin: 0; padding: 12px; max-height: 55vh; overflow: auto; border: 1px solid var(--border); border-radius: 8px; background: #17171a; color: var(--text); font: 12px/1.45 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; white-space: pre-wrap; word-break: break-word; }
</style>
</head>
<body>
<main>
  <header>
    <h1>Stream Deck Plugin Error Console</h1>
    <span id="updated" class="updated"></span>
  </header>
  <div class="toolbar">
    <button type="button" id="refresh">Refresh</button>
    <button type="button" id="copy-log">Copy log</button>
    <button type="button" id="open-log">Open log file</button>
    <button type="button" id="reveal-log">Reveal folder</button>
    <label class="field" for="log-level">Log level
      <select id="log-level">
        <option value="error">Error</option>
        <option value="warn">Warn</option>
        <option value="info">Info</option>
        <option value="debug">Debug</option>
      </select>
    </label>
  </div>
  <p id="status" class="status" aria-live="polite"></p>
  <section>
    <h2>Recent errors <span id="error-count"></span></h2>
    <div id="errors"></div>
  </section>
  <section>
    <h2>Latest plugin log</h2>
    <p id="log-path" class="log-path"></p>
    <pre id="log-tail"></pre>
  </section>
</main>
<script>
(() => {
  const $ = (id) => document.getElementById(id);
  let current = null;

  function formatTime(iso) {
    if (!iso) return "";
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? "" : date.toLocaleString();
  }

  function formatError(error) {
    const lines = [];
    lines.push((error.context || "Plugin") + " failed" + (error.at ? " at " + formatTime(error.at) : ""));
    if (error.message) lines.push(error.message);
    if (error.hint) lines.push("Hint: " + error.hint);
    return lines.join("\\n");
  }

  function setStatus(text) {
    $("status").textContent = text || "";
  }

  function renderErrors(errors) {
    const container = $("errors");
    container.replaceChildren();
    $("error-count").textContent = errors.length ? "(" + errors.length + ")" : "";
    if (!errors.length) {
      const empty = document.createElement("p");
      empty.className = "empty";
      empty.textContent = "No errors recorded since the plugin started. The log below keeps earlier history.";
      container.append(empty);
      return;
    }
    for (const error of errors) {
      const card = document.createElement("article");
      card.className = "card";
      const head = document.createElement("div");
      head.className = "card-head";
      const title = document.createElement("strong");
      title.textContent = (error.context || "Plugin") + " error";
      const time = document.createElement("span");
      time.className = "time";
      time.textContent = formatTime(error.at);
      head.append(title, time);
      const message = document.createElement("div");
      message.className = "message";
      message.textContent = error.message || "Unknown error";
      card.append(head, message);
      if (error.hint) {
        const hint = document.createElement("div");
        hint.className = "hint";
        hint.textContent = error.hint;
        card.append(hint);
      }
      const copy = document.createElement("button");
      copy.type = "button";
      copy.textContent = "Copy error";
      copy.addEventListener("click", async () => {
        await navigator.clipboard.writeText(formatError(error));
        setStatus("Copied error details");
      });
      card.append(copy);
      container.append(card);
    }
  }

  function renderLog(log) {
    log = log || {};
    let path = "";
    if (log.found) {
      path = log.path || "";
      if (log.updatedAt) path += " · updated " + formatTime(log.updatedAt);
    } else if (log.ok === false) {
      path = log.error || "Could not read the plugin log.";
    } else if (log.directory) {
      path = "No plugin log yet — " + log.directory;
    }
    $("log-path").textContent = path;
    const tail = $("log-tail");
    const atBottom = tail.scrollTop + tail.clientHeight >= tail.scrollHeight - 8;
    const text = log.ok === false ? (log.error || "Could not read the plugin log.") : (log.text || "(empty log)");
    if (tail.textContent !== text) {
      tail.textContent = text;
      if (atBottom) tail.scrollTop = tail.scrollHeight;
    }
  }

  function render(state) {
    current = state;
    renderErrors(state.errors || []);
    renderLog(state.log);
    const select = $("log-level");
    if (state.logLevel && document.activeElement !== select) {
      select.value = state.logLevel;
    }
    $("updated").textContent = "Updated " + new Date().toLocaleTimeString();
  }

  async function load() {
    try {
      const response = await fetch("/api/state", { cache: "no-store" });
      if (!response.ok) throw new Error("HTTP " + response.status);
      render(await response.json());
    } catch (error) {
      setStatus("Console unavailable. Is the BenchUp plugin still running?");
    }
  }

  async function post(path, payload, doneMessage) {
    try {
      const response = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload || {}),
      });
      const data = await response.json();
      if (data && data.ok === false) {
        setStatus(data.error || "Action failed.");
      } else {
        setStatus(doneMessage || "Done.");
      }
      return data;
    } catch (error) {
      setStatus("Console unavailable. Is the BenchUp plugin still running?");
      return null;
    }
  }

  $("refresh").addEventListener("click", load);
  $("copy-log").addEventListener("click", async () => {
    const text = current && current.log && current.log.text ? current.log.text : "";
    await navigator.clipboard.writeText(text);
    setStatus(text ? "Copied log" : "Nothing to copy");
  });
  $("open-log").addEventListener("click", () => post("/api/open-log"));
  $("reveal-log").addEventListener("click", () => post("/api/reveal-log"));
  $("log-level").addEventListener("change", async () => {
    const level = $("log-level").value;
    const data = await post("/api/log-level", { level }, "Log level set to " + level + ".");
    if (data && data.ok !== false && data.level) {
      setStatus("Log level set to " + data.level + ".");
      $("log-level").blur();
    }
  });

  load();
  setInterval(load, 2000);
})();
</script>
</body>
</html>`;
