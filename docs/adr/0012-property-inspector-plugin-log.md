# ADR 0012: Read the latest plugin log in the property inspector

- Status: Accepted
- Date: 2026-12-22
- Superseded in part by: [ADR 0014](0014-last-error-in-property-inspector.md) (Latest plugin log moved out of Connection & plugin settings and paired with a Last error card)

## Context

When a key fails, the key itself shows only a short error and an alert. The full BenchUp error with its hint is written to the plugin log, and the documentation referred to "the plugin log" without saying where it lives. A user had to find the installed plugin folder on disk and had to know that the Stream Deck SDK logger rotates files as `it.uhlig.benchup.<index>.log`, with the lowest index (usually `it.uhlig.benchup.0.log`) being the newest. Stream Deck's own application log and the plugin process output are in a separate location, and are only needed when the plugin fails to start or Stream Deck reports a problem.

The property inspector is already open while a user configures or diagnoses a key, and its WebSocket connection can carry custom messages in both directions. Putting the log readout there exposes the log without adding an action type, key assets, a key on the deck, or another use of the long-press gesture that opens documentation.

## Decision

Add a **Latest plugin log** panel inside **Connection & plugin settings** in `it.uhlig.benchup.sdPlugin/ui/settings.html`:

- The panel shows the newest log's path and modification time, the last 40 lines (at most 64 KiB, dropping any partial first line), and **Refresh**, **Open log file**, and **Reveal folder** buttons.
- The property inspector sends `{ "command": "logTail" | "openLog" | "revealLog" }` with `sendToPlugin`, and renders the plugin's `sendToPropertyInspector` reply.
- The plugin registers a `streamDeck.ui.onSendToPlugin` listener in `src/plugin.ts`; `src/logging.ts` handles the commands and isolates the file and platform logic.
- The newest log is selected by modification time among `it.uhlig.benchup(.N)?.log` files in the same `logs/` directory the SDK logger uses (`process.cwd()/logs`), with the lower rotation index breaking a tie. The rotation number is not trusted alone because older files can be copied, left behind, or have equal timestamps.
- Opening and revealing use an operating system program directly, never a shell: `open -t` and `open -R` on macOS, `notepad.exe` and `explorer.exe /select,` on Windows, and `xdg-open` elsewhere. When no log file exists yet, **Reveal folder** opens the logs directory and **Open log file** reports that there is no log yet.
- The plugin logs the resolved log directory once at startup.
- `README.md` and `docs/actions.md` gain a Troubleshooting section with the exact macOS and Windows log paths, the `.0.log` rotation rule, terminal commands for reading the latest log, and the separate location of Stream Deck's application and process logs.

No Stream Deck action, profile page, or key layout changes.

## Consequences

### Positive

- A user can read the latest error, its path, and its time directly in the property inspector while looking at the keys, and open the full file in one click.
- The log locations and rotation order are documented, so terminal users do not have to guess.
- Resolution by modification time works for installed copies, development symlinks, and rotated or renamed log files, and reading only the tail avoids loading a 50 MiB rotation file.
- No shell is invoked and the path is never interpolated into a command string.

### Negative and tradeoffs

- The property inspector relies on `streamDeck.ui.onSendToPlugin`, which only dispatches messages for an action known to the SDK; a selected action that has not appeared yet shows no log until it is visible again.
- Only the plugin log is shown; Stream Deck's application log and the plugin process output remain separate on disk, documented but not displayed.
- The panel shows at most 40 recent lines, so reading earlier entries still means opening the file.
- The panel displays local file paths. Those messages stay between the plugin and its property inspector and are not sent off the machine.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| Dedicated **Show Log** key action | Adds an action type, image assets, a docs page, and a rarely used key, while the long-press gesture is already documentation and the property inspector is where diagnosis happens. |
| Only document the log paths in README and docs | Still leaves the user navigating hidden Application Support or AppData folders and guessing which rotated file is current. |
| Open the log folder from a key press or error state | Same discoverability issue as the short key error and needs another key or a changed gesture; it also gives no inline preview. |
| Maintain a stable `latest.log` symlink or copy | Symlinks are awkward on Windows and copies go stale; resolving the newest file by modification time is simpler and always current. |
| Read and display Stream Deck's application log as well | It is large, lives elsewhere, and is rarely what a failed key press needs; documenting its paths covers startup failures. |
