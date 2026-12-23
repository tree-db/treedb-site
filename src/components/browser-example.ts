// This is the dedicated store used by the example, shared across reloads.
const namespace = "gomap-treedb-opfs-v1";
const store = "treedb-dev-example-v1";
const engine = "/demo/fc572a5-br/worker.js";

function supported() {
  try {
    return window.isSecureContext && typeof Worker === "function" &&
      typeof WebAssembly?.instantiateStreaming === "function" &&
      typeof navigator.storage?.getDirectory === "function" && typeof navigator.locks?.request === "function";
  } catch {
    return false;
  }
}

async function hasExample(root: FileSystemDirectoryHandle) {
  try {
    const area = await root.getDirectoryHandle(namespace);
    await area.getDirectoryHandle(store);
    return true;
  } catch (error) {
    if (error instanceof DOMException && error.name === "NotFoundError") return false;
    throw error;
  }
}

// Use the same exclusive lock as the pinned opfs.js mount. Clearing works even
// when the Wasm download failed and never removes other stores in the bucket.
async function clearExample(root: FileSystemDirectoryHandle) {
  await navigator.locks.request(`${namespace}:${store}`, { ifAvailable: true }, async lock => {
    if (!lock) throw new Error("already has an owner");
    try {
      const area = await root.getDirectoryHandle(namespace);
      await area.removeEntry(store, { recursive: true });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "NotFoundError")) throw error;
    }
  });
}

async function readValue(worker: Worker, key: Uint8Array, write?: string) {
  // One outstanding request at a time. 'close' leaves the mount owned by this
  // worker so no other tab can change the key between the write and the read.
  const call = (op: string, value?: Uint8Array) => new Promise<unknown>((resolve, reject) => {
    worker.onerror = worker.onmessageerror = () => reject(new Error("worker failed"));
    worker.onmessage = ({ data }) => {
      if (data.error) reject(new Error(data.error));
      else resolve(data.value);
    };
    worker.postMessage({ id: op, store, op, key, value });
  });
  await call("open");
  if (write !== undefined) {
    await call("set", new TextEncoder().encode(write));
    await call("close");
    await call("open");
  }
  const saved = await call("get");
  await call("close");
  if (saved === null && write === undefined) return null;
  if (!(saved instanceof Uint8Array)) throw new Error("read did not match");
  const value = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(saved);
  if (write !== undefined && write !== value) throw new Error("read did not match");
  return value;
}

export function connectBrowserExample(root: HTMLElement) {
  if (!supported()) return;
  const fallback = root.querySelector<HTMLElement>("[data-static]")!;
  const live = root.querySelector<HTMLElement>("[data-live]")!;
  const input = live.querySelector("input")!;
  const key = new TextEncoder().encode(live.querySelector("[data-key]")!.textContent!);
  const buttons = live.querySelectorAll<HTMLButtonElement>("button");
  const status = live.querySelector<HTMLElement>('[role="status"]')!;
  let busy = false;
  let cancel: (() => void) | undefined;

  function show(state: string, label: string, text: string) {
    live.dataset.state = state;
    status.querySelector("strong")!.textContent = label;
    const output = status.querySelector("span")!;
    output.dir = state === "success" ? "auto" : "ltr";
    output.textContent = text;
    // On a phone the last visible row may be the buttons. Reveal the live
    // result on activation while leaving keyboard focus on the control.
    if (state === "busy" || state === "error") status.parentElement!.scrollIntoView({ block: "nearest" });
  }

  async function run(action: string) {
    if (busy) return;
    if (action === "write" && !input.value.trim()) {
      show("error", "Enter a value", "Use up to 64 characters of test data.");
      input.focus();
      return;
    }
    busy = true;
    buttons.forEach(button => button.setAttribute("aria-disabled", "true"));
    input.readOnly = true;
    fallback.hidden = true;
    let timeout: number | undefined;
    let worker: Worker | undefined;
    try {
      const write = action === "write" ? input.value : undefined;
      if (action === "clear") show("busy", "Clearing…", "Removing the example database.");
      else show("busy", "Opening TreeDB…", write === undefined ? "Reading the saved key." : "Writing, reopening and checking your value.");

      // A private window can expose the API but refuse access to the store.
      // Check only after a user action, before fetching the worker or Wasm.
      let interrupted = false;
      cancel = () => { interrupted = true; };
      let storageRoot: FileSystemDirectoryHandle;
      try {
        storageRoot = await navigator.storage.getDirectory();
      } catch {
        show("error", "Browser storage unavailable", "Try a window with site storage enabled or run the Go example.");
        fallback.hidden = false;
        return;
      }
      if (interrupted) throw new Error("interrupted");
      if (action === "clear") {
        await clearExample(storageRoot);
        input.value = input.defaultValue;
        show("clear", "Demo cleared", "The example database is gone. You can write a new value.");
        return;
      }
      // A first read must leave an absent database absent. Opening TreeDB
      // unconditionally here would recreate the files after Clear demo.
      if (write === undefined && !await hasExample(storageRoot)) {
        show("empty", "No value saved", "Choose Write & read to store a value in this browser.");
        return;
      }
      if (interrupted) throw new Error("interrupted");
      worker = new Worker(engine);
      const value = await Promise.race([
        readValue(worker, key, write),
        new Promise<never>((_, reject) => {
          cancel = () => reject(new Error("interrupted"));
          timeout = window.setTimeout(() => reject(new Error("timed out")), 60000);
        }),
      ]);
      if (value === null) show("empty", "No value saved", "Choose Write & read to store a value in this browser.");
      else show("success", write === undefined ? "Saved value" : "Read after reopen", value);
    } catch (error) {
      if (/interrupted/.test(String(error))) {
        show("error", "Run interrupted", "Use Read saved to check the key or try again.");
      } else if (/already has an owner/.test(String(error))) {
        show("error", "Demo busy", "Wait for the other tab to finish, then try again.");
      } else {
        const label = action === "clear" ? "Couldn’t clear the demo" :
          /timed out/.test(String(error)) ? "TreeDB timed out" :
          /did not match/.test(String(error)) ? "Read didn’t match" : "TreeDB couldn’t finish";
        show("error", label, "Check storage and connectivity. Retry or use the Go example.");
        fallback.hidden = false;
      }
    } finally {
      window.clearTimeout(timeout);
      worker?.terminate();
      cancel = undefined;
      buttons.forEach(button => button.removeAttribute("aria-disabled"));
      input.readOnly = false;
      busy = false;
    }
  }

  buttons.forEach(button => button.addEventListener("click", () => run(button.dataset.control!)));
  input.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.isComposing && !event.repeat) void run("write");
  });
  window.addEventListener("pagehide", () => cancel?.());
  fallback.hidden = true;
  live.hidden = false;
}
