"use strict";
(() => {
  // src/protocol.ts
  var MAX_REQUEST_BYTES = 60 * 1024;
  var MAX_RESPONSE_BYTES = 820 * 1024;
  var MAX_PUSH_BATCH_BYTES = 180 * 1024;
  var COMMAND_IDS = {
    refresh: "kubernetes.refresh",
    switchContext: "kubernetes.switchContext",
    toggleReadOnly: "kubernetes.toggleReadOnly",
    clearCache: "kubernetes.clearCache",
    showPortForwards: "kubernetes.showPortForwards"
  };
  var DEFAULT_PLUGIN_SETTINGS = Object.freeze({
    kubeconfigPath: "",
    kubectlPath: "",
    helmPath: "",
    readOnlyMode: false,
    suppressKubeconfigWarnings: false,
    autoRefreshSeconds: 0,
    enableWatchStream: true,
    statusBarEnabled: true,
    notifyOnWorkloadFailure: false
  });
  var PLUGIN_SETTING_KEYS = Object.freeze([
    "kubeconfigPath",
    "kubectlPath",
    "helmPath",
    "readOnlyMode",
    "suppressKubeconfigWarnings",
    "autoRefreshSeconds",
    "enableWatchStream",
    "statusBarEnabled",
    "notifyOnWorkloadFailure"
  ]);
  function errorResponse(code, message, details, identityEpoch) {
    const error = details ? { code, message, details } : { code, message };
    return identityEpoch ? { ok: false, error, identityEpoch } : { ok: false, error };
  }

  // src/panel/bridge.ts
  var encoder = new TextEncoder();
  function measureJsonBytes(payload) {
    try {
      const serialized = JSON.stringify(payload ?? {});
      if (serialized === void 0) {
        return { ok: false, error: "Payload cannot be serialized to JSON." };
      }
      return { ok: true, bytes: encoder.encode(serialized).byteLength };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  }
  var PanelBridge = class {
    orca;
    generation = 0;
    scopeGenerations = /* @__PURE__ */ new Map();
    identityEpoch;
    epochListeners = /* @__PURE__ */ new Set();
    constructor(orca) {
      this.orca = orca ?? (typeof window !== "undefined" ? window.orca : void 0);
    }
    isConnectedToHost() {
      return this.orca !== void 0;
    }
    getLocale() {
      return this.orca?.locale ?? "en";
    }
    getGeneration() {
      return this.generation;
    }
    getIdentityEpoch() {
      return this.identityEpoch;
    }
    bumpGeneration(scope) {
      this.generation += 1;
      if (scope) {
        this.scopeGenerations.set(scope, this.generation);
      } else {
        this.scopeGenerations.clear();
      }
      return this.generation;
    }
    resetBoundary(nextEpoch) {
      const prev = this.identityEpoch;
      this.identityEpoch = nextEpoch;
      this.bumpGeneration();
      if (prev !== nextEpoch) {
        for (const listener of this.epochListeners) {
          listener(nextEpoch, prev);
        }
      }
    }
    onEpochChange(listener) {
      this.epochListeners.add(listener);
      return {
        dispose: () => {
          this.epochListeners.delete(listener);
        }
      };
    }
    canOpenExternal() {
      return typeof this.orca?.shell?.openExternal === "function";
    }
    async openExternal(url) {
      if (!this.orca?.shell?.openExternal) {
        return false;
      }
      await this.orca.shell.openExternal(url);
      return true;
    }
    canSaveAs() {
      return typeof this.orca?.files?.saveAs === "function";
    }
    async saveAs(options) {
      if (!this.orca?.files?.saveAs) {
        return false;
      }
      const result = await this.orca.files.saveAs(options);
      return result !== false;
    }
    onEvent(event, handler) {
      if (!this.orca) {
        return { dispose: () => {
        } };
      }
      return this.orca.plugin.on(event, handler);
    }
    async requestRaw(name, input, options) {
      const scope = options?.scope ?? String(name);
      const reqGen = this.bumpGeneration(scope);
      const startEpoch = this.identityEpoch;
      const measured = measureJsonBytes(input);
      if (!measured.ok) {
        return {
          stale: false,
          generation: reqGen,
          response: errorResponse("INVALID_PARAMS", `Invalid IPC request payload: ${measured.error}`)
        };
      }
      if (measured.bytes > MAX_REQUEST_BYTES) {
        return {
          stale: false,
          generation: reqGen,
          response: errorResponse(
            "TOO_LARGE",
            `IPC request "${String(name)}" is ${measured.bytes} bytes, exceeding the ${MAX_REQUEST_BYTES}-byte safe ceiling.`,
            { bytes: measured.bytes, limit: MAX_REQUEST_BYTES }
          )
        };
      }
      if (!this.orca) {
        return {
          stale: false,
          generation: reqGen,
          response: errorResponse("UNAVAILABLE", "Orca frame runtime (window.orca) is not available.")
        };
      }
      try {
        const response = await this.orca.plugin.request(name, input, {
          signal: options?.signal,
          timeoutMs: options?.timeoutMs
        });
        const latestScopeGen = this.scopeGenerations.get(scope);
        const generationSuperseded = latestScopeGen !== reqGen;
        const epochSuperseded = Boolean(options?.bindEpoch) && startEpoch !== void 0 && this.identityEpoch !== startEpoch;
        if (generationSuperseded || epochSuperseded) {
          return {
            stale: true,
            generation: reqGen,
            response: errorResponse("EXPIRED", "Stale response discarded after newer request or epoch reset.")
          };
        }
        if (response && typeof response === "object" && "identityEpoch" in response && response.identityEpoch) {
          const canAdoptEpoch = name === "k8s:bootstrap" || name === "k8s:settings.set" && response.ok;
          if (this.identityEpoch === void 0) {
            this.identityEpoch = response.identityEpoch;
          } else if (this.identityEpoch !== response.identityEpoch && canAdoptEpoch) {
            const prev = this.identityEpoch;
            this.identityEpoch = response.identityEpoch;
            this.bumpGeneration();
            for (const listener of this.epochListeners) {
              listener(response.identityEpoch, prev);
            }
          }
        }
        return { stale: false, generation: reqGen, response };
      } catch (error) {
        const latestScopeGen = this.scopeGenerations.get(scope);
        const stale = latestScopeGen !== reqGen;
        return {
          stale,
          generation: reqGen,
          response: errorResponse(
            "INTERNAL_ERROR",
            error instanceof Error ? error.message : String(error)
          )
        };
      }
    }
    async bootstrap(input = {}, options) {
      return await this.requestRaw("k8s:bootstrap", input, {
        scope: "bootstrap",
        ...options
      });
    }
    async op(input, options) {
      const payload = {
        ...input,
        identityEpoch: input.identityEpoch ?? this.identityEpoch
      };
      return await this.requestRaw("k8s:op", payload, {
        scope: options?.scope ?? `op:${input.op}`,
        bindEpoch: options?.bindEpoch ?? true,
        signal: options?.signal,
        timeoutMs: options?.timeoutMs
      });
    }
    async updateSettings(patch, options) {
      return await this.requestRaw("k8s:settings.set", patch, {
        scope: "settings.set",
        ...options
      });
    }
    async diagnostics(options) {
      return await this.requestRaw("k8s:diagnostics", {}, {
        scope: "diagnostics",
        ...options
      });
    }
  };

  // src/panel/ui/dom.ts
  function h(tag, props, ...children) {
    const el = document.createElement(tag);
    if (props) {
      if (props.id !== void 0) el.id = props.id;
      if (props.className !== void 0) el.className = props.className;
      if (props.title !== void 0) el.title = props.title;
      if (props.role !== void 0) el.setAttribute("role", props.role);
      if (props.tabIndex !== void 0) el.tabIndex = props.tabIndex;
      if (props.hidden !== void 0) el.hidden = props.hidden;
      if (props.dir !== void 0) el.dir = props.dir;
      if (props.type !== void 0 && "type" in el) {
        el.type = props.type;
      }
      if (props.name !== void 0 && "name" in el) {
        el.name = props.name;
      }
      if (props.value !== void 0 && "value" in el) {
        el.value = props.value;
      }
      if (props.placeholder !== void 0 && "placeholder" in el) {
        el.placeholder = props.placeholder;
      }
      if (props.disabled !== void 0 && "disabled" in el) {
        el.disabled = props.disabled;
      }
      if (props.checked !== void 0 && "checked" in el) {
        el.checked = props.checked;
      }
      if (props.readOnly !== void 0 && "readOnly" in el) {
        el.readOnly = props.readOnly;
      }
      if (props.rows !== void 0 && el instanceof HTMLTextAreaElement) {
        el.rows = props.rows;
      }
      if (props.cols !== void 0 && el instanceof HTMLTextAreaElement) {
        el.cols = props.cols;
      }
      if (props.dataset) {
        for (const [key, val] of Object.entries(props.dataset)) {
          if (val !== void 0) {
            el.dataset[key] = val;
          }
        }
      }
      if (props.attrs) {
        for (const [key, val] of Object.entries(props.attrs)) {
          if (val === void 0 || val === false) continue;
          el.setAttribute(key, val === true ? "" : String(val));
        }
      }
      if (props.style) {
        for (const [key, val] of Object.entries(props.style)) {
          if (val !== void 0) {
            el.style.setProperty(key, val);
          }
        }
      }
      const target = el;
      if (props.onClick) target.addEventListener("click", props.onClick);
      if (props.onDblClick) target.addEventListener("dblclick", props.onDblClick);
      if (props.onContextMenu) target.addEventListener("contextmenu", props.onContextMenu);
      if (props.onKeyDown) target.addEventListener("keydown", props.onKeyDown);
      if (props.onInput) target.addEventListener("input", props.onInput);
      if (props.onChange) target.addEventListener("change", props.onChange);
      if (props.onFocus) target.addEventListener("focus", props.onFocus);
      if (props.onBlur) target.addEventListener("blur", props.onBlur);
      if (props.onPointerDown) target.addEventListener("pointerdown", props.onPointerDown);
      if (props.onMouseEnter) target.addEventListener("mouseenter", props.onMouseEnter);
      if (props.onMouseLeave) target.addEventListener("mouseleave", props.onMouseLeave);
    }
    for (const child of children) {
      if (child === null || child === void 0 || typeof child === "boolean") continue;
      if (typeof child === "string" || typeof child === "number") {
        el.appendChild(document.createTextNode(String(child)));
      } else {
        el.appendChild(child);
      }
    }
    return el;
  }
  function clear(el) {
    el.replaceChildren();
  }
  function copyTextSync(value) {
    if (typeof document === "undefined" || !document.body) {
      return false;
    }
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const textarea = document.createElement("textarea");
    textarea.value = value;
    textarea.readOnly = true;
    textarea.setAttribute("aria-hidden", "true");
    textarea.style.position = "fixed";
    textarea.style.insetBlockStart = "-9999px";
    textarea.style.insetInlineStart = "-9999px";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    let copied = false;
    try {
      copied = typeof document.execCommand === "function" ? document.execCommand("copy") : false;
    } catch {
      copied = false;
    } finally {
      textarea.remove();
      if (previousFocus && previousFocus.isConnected) {
        previousFocus.focus();
      }
    }
    return copied;
  }
  var LiveAnnouncer = class {
    element;
    constructor(politeness = "polite") {
      this.element = h("div", {
        className: "k8s-sr-only",
        attrs: {
          "aria-live": politeness,
          "aria-atomic": "true",
          role: politeness === "assertive" ? "alert" : "status"
        }
      });
    }
    announce(message) {
      this.element.textContent = "";
      this.element.textContent = message;
    }
    dispose() {
      this.element.remove();
    }
  };

  // src/panel/ui/icons.ts
  var SVG_NS = "http://www.w3.org/2000/svg";
  var ICON_SHAPES = {
    kubernetes: {
      viewBox: "0 0 24 24",
      mode: "fill",
      paths: [
        "M12 4.2A7.8 7.8 0 1 1 11.99 4.2ZM12 6.5A5.5 5.5 0 1 0 12.01 6.5ZM12 9.4A2.6 2.6 0 1 1 11.99 9.4ZM12 11.05A0.95 0.95 0 1 0 12.01 11.05ZM12.75 9.7L12.75 6.3L11.25 6.3L11.25 9.7ZM12.85 4.4L13.05 1.1L10.95 1.1L11.15 4.4ZM14.27 11.16L16.93 9.04L15.99 7.86L13.33 9.98ZM18.47 7.92L21.17 6.02L19.87 4.38L17.41 6.60ZM14.07 13.24L17.39 14.00L17.73 12.54L14.41 11.78ZM19.22 14.52L22.40 15.45L22.86 13.41L19.60 12.86ZM12.32 14.40L13.79 17.47L15.15 16.81L13.68 13.74ZM14.53 19.22L15.78 22.28L17.68 21.36L16.07 18.48ZM11.68 14.40L10.21 17.47L8.85 16.81L10.32 13.74ZM9.47 19.22L8.22 22.28L6.32 21.36L7.93 18.48ZM9.93 13.24L6.61 14.00L6.27 12.54L9.59 11.78ZM4.78 14.52L1.60 15.45L1.14 13.41L4.40 12.86ZM9.73 11.16L7.07 9.04L8.01 7.86L10.67 9.98ZM5.53 7.92L2.83 6.02L4.13 4.38L6.59 6.60Z"
      ]
    },
    "chevron-right": {
      paths: ["M6 3.5L10.5 8L6 12.5"]
    },
    "chevron-down": {
      paths: ["M3.5 6L8 10.5L12.5 6"]
    },
    cluster: {
      paths: ["M8 1.75L13.5 4.9V11.1L8 14.25L2.5 11.1V4.9L8 1.75Z", "M8 5.2V10.8", "M5.5 6.8L10.5 9.2", "M10.5 6.8L5.5 9.2"]
    },
    namespace: {
      paths: ["M2.5 4A1.5 1.5 0 0 1 4 2.5H12A1.5 1.5 0 0 1 13.5 4V12A1.5 1.5 0 0 1 12 13.5H4A1.5 1.5 0 0 1 2.5 12Z", "M2.5 6H13.5"]
    },
    node: {
      paths: ["M2.5 3.5H13.5V6.8H2.5Z", "M2.5 9.2H13.5V12.5H2.5Z", "M4.75 5.15H4.76", "M4.75 10.85H4.76"]
    },
    workload: {
      paths: ["M8 2L13.5 5L8 8L2.5 5Z", "M2.5 8L8 11L13.5 8", "M2.5 11L8 14L13.5 11"]
    },
    deployment: {
      paths: ["M3 3H7.2V7.2H3Z", "M8.8 3H13V7.2H8.8Z", "M3 8.8H7.2V13H3Z", "M8.8 8.8H13V13H8.8Z"]
    },
    pod: {
      paths: ["M8 2L13 4.8V11.2L8 14L3 11.2V4.8Z", "M8 8V14", "M8 8L13 4.8", "M8 8L3 4.8"]
    },
    service: {
      paths: ["M8 2.5A2 2 0 1 1 8 6.5A2 2 0 1 1 8 2.5Z", "M3.5 10A1.75 1.75 0 1 1 3.5 13.5A1.75 1.75 0 1 1 3.5 10Z", "M12.5 10A1.75 1.75 0 1 1 12.5 13.5A1.75 1.75 0 1 1 12.5 10Z", "M6.8 6.1L4.5 10.2", "M9.2 6.1L11.5 10.2"]
    },
    network: {
      paths: ["M8 2A6 6 0 1 0 8 14A6 6 0 1 0 8 2Z", "M2 8H14", "M8 2C9.8 4 9.8 12 8 14", "M8 2C6.2 4 6.2 12 8 14"]
    },
    storage: {
      paths: ["M3 4.5C3 3.4 5.2 2.5 8 2.5C10.8 2.5 13 3.4 13 4.5V11.5C13 12.6 10.8 13.5 8 13.5C5.2 13.5 3 12.6 3 11.5Z", "M3 4.5C3 5.6 5.2 6.5 8 6.5C10.8 6.5 13 5.6 13 4.5", "M3 8C3 9.1 5.2 10 8 10C10.8 10 13 9.1 13 8"]
    },
    config: {
      paths: ["M3 4H13", "M3 8H13", "M3 12H13", "M5.5 2.75V5.25", "M10.5 6.75V9.25", "M7 10.75V13.25"]
    },
    secret: {
      paths: ["M5.5 6.5A3 3 0 1 1 9.5 9.3L13.5 13.3M11.2 11L12.6 9.6M9.7 9.5L11.1 8.1"]
    },
    crd: {
      paths: ["M5.5 4L2.5 8L5.5 12", "M10.5 4L13.5 8L10.5 12", "M9 3L7 13"]
    },
    helm: {
      paths: ["M8 2.2A5.8 5.8 0 1 0 8 13.8A5.8 5.8 0 1 0 8 2.2Z", "M8 5.5A2.5 2.5 0 1 0 8 10.5A2.5 2.5 0 1 0 8 5.5Z", "M8 1V5.5", "M8 10.5V15", "M1 8H5.5", "M10.5 8H15"]
    },
    "helm-repo": {
      paths: ["M2.5 3.5H13.5V12.5H2.5Z", "M5.5 3.5V12.5", "M8 6.5H11.5", "M8 9.5H11.5"]
    },
    "status-ready": {
      paths: ["M8 2A6 6 0 1 0 8 14A6 6 0 1 0 8 2Z", "M5.4 8.2L7.1 9.9L10.8 6.2"]
    },
    "status-progressing": {
      paths: ["M8 2A6 6 0 1 0 14 8", "M8 4.8V8L10.2 9.4"]
    },
    "status-warning": {
      paths: ["M8 2.2L14 13H2Z", "M8 6V9.2", "M8 11.2H8.01"]
    },
    "status-error": {
      paths: ["M8 2A6 6 0 1 0 8 14A6 6 0 1 0 8 2Z", "M5.7 5.7L10.3 10.3", "M10.3 5.7L5.7 10.3"]
    },
    "status-unknown": {
      paths: ["M8 2A6 6 0 1 0 8 14A6 6 0 1 0 8 2Z", "M6.4 6.3C6.6 5.4 7.3 5 8.1 5C9 5 9.6 5.6 9.6 6.4C9.6 7.4 8 7.7 8 8.8", "M8 11.1H8.01"]
    },
    refresh: {
      paths: ["M13 8A5 5 0 1 1 11.5 4.4", "M13 2.5V5.5H10"]
    },
    collapse: {
      paths: ["M3 4H13", "M5 8L8 5.5L11 8", "M5 12.5L8 10L11 12.5"]
    },
    copy: {
      paths: ["M5.5 5.5H12.5V12.5H5.5Z", "M3.5 10.5V3.5H10.5"]
    },
    more: {
      mode: "fill",
      paths: ["M4 8A1.1 1.1 0 1 1 1.8 8A1.1 1.1 0 1 1 4 8ZM9.1 8A1.1 1.1 0 1 1 6.9 8A1.1 1.1 0 1 1 9.1 8ZM14.2 8A1.1 1.1 0 1 1 12 8A1.1 1.1 0 1 1 14.2 8Z"]
    },
    terminal: {
      paths: ["M2.5 3.5H13.5V12.5H2.5Z", "M5 6.5L7 8L5 9.5", "M8.5 9.5H11"]
    },
    "port-forward": {
      paths: ["M3 5.5H12.5", "M10 3L12.5 5.5L10 8", "M13 10.5H3.5", "M6 8L3.5 10.5L6 13"]
    },
    search: {
      paths: ["M7 2.5A4.5 4.5 0 1 0 7 11.5A4.5 4.5 0 1 0 7 2.5Z", "M10.4 10.4L13.5 13.5"]
    },
    settings: {
      paths: ["M8 5.5A2.5 2.5 0 1 0 8 10.5A2.5 2.5 0 1 0 8 5.5Z", "M8 2V3.6", "M8 12.4V14", "M2 8H3.6", "M12.4 8H14", "M3.8 3.8L4.9 4.9", "M11.1 11.1L12.2 12.2", "M12.2 3.8L11.1 4.9", "M4.9 11.1L3.8 12.2"]
    },
    close: {
      paths: ["M4 4L12 12", "M12 4L4 12"]
    },
    check: {
      paths: ["M3.5 8.5L6.5 11.5L12.5 4.5"]
    },
    info: {
      paths: ["M8 2A6 6 0 1 0 8 14A6 6 0 1 0 8 2Z", "M8 7.2V11", "M8 5.1H8.01"]
    },
    lock: {
      paths: ["M4 7.5H12V13H4Z", "M5.5 7.5V5.5A2.5 2.5 0 0 1 10.5 5.5V7.5"]
    },
    unlock: {
      paths: ["M4 7.5H12V13H4Z", "M5.5 7.5V5.5A2.5 2.5 0 0 1 10.2 4.3"]
    },
    spinner: {
      paths: ["M8 2A6 6 0 0 1 14 8"]
    },
    file: {
      paths: ["M4 2.5H9.5L12.5 5.5V13.5H4Z", "M9.5 2.5V5.5H12.5"]
    },
    diff: {
      paths: ["M3 3H13V13H3Z", "M8 3V13", "M5.5 6.5V9.5", "M4 8H7", "M9.5 8H12"]
    },
    "arrow-left": {
      paths: ["M12.5 8H3.5", "M7 4.5L3.5 8L7 11.5"]
    }
  };
  function createIcon(name, className = "", size = 16) {
    const shape = ICON_SHAPES[name];
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", shape.viewBox ?? "0 0 16 16");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    svg.setAttribute("class", className ? `k8s-icon ${className}` : "k8s-icon");
    const mode = shape.mode ?? "stroke";
    for (const d of shape.paths) {
      const pathEl = document.createElementNS(SVG_NS, "path");
      pathEl.setAttribute("d", d);
      if (mode === "fill") {
        pathEl.setAttribute("fill", "currentColor");
      } else {
        pathEl.setAttribute("fill", "none");
        pathEl.setAttribute("stroke", "currentColor");
        pathEl.setAttribute("stroke-width", "1.4");
        pathEl.setAttribute("stroke-linecap", "round");
        pathEl.setAttribute("stroke-linejoin", "round");
      }
      svg.appendChild(pathEl);
    }
    return svg;
  }

  // src/panel/ui/primitives.ts
  var tabsInstanceCounter = 0;
  function escapeAttrValue(value) {
    if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
      return CSS.escape(value);
    }
    return value.replace(/["\\]/g, "\\$&");
  }
  var Tabs = class {
    element;
    instanceId;
    tabList;
    panelHost;
    tabs = [];
    activeId = null;
    onChange;
    constructor(tabs, initialTabId, onChange) {
      tabsInstanceCounter += 1;
      this.instanceId = tabsInstanceCounter;
      this.onChange = onChange;
      this.tabList = h("div", {
        className: "k8s-tablist",
        role: "tablist"
      });
      this.panelHost = h("div", {
        className: "k8s-tabpanel-host"
      });
      this.element = h("div", { className: "k8s-tabs" }, this.tabList, this.panelHost);
      this.setTabs(tabs, initialTabId);
    }
    setTabs(tabs, activeTabId) {
      this.tabs = tabs;
      const candidate = activeTabId ?? this.activeId;
      this.activeId = candidate && tabs.some((t) => t.id === candidate) ? candidate : tabs[0]?.id ?? null;
      this.render();
    }
    getActiveId() {
      return this.activeId;
    }
    select(tabId, focus = false) {
      if (!this.tabs.some((t) => t.id === tabId) || this.activeId === tabId) return;
      this.activeId = tabId;
      this.render();
      if (focus) {
        const btn = this.tabList.querySelector(`[data-tab-id="${escapeAttrValue(tabId)}"]`);
        btn?.focus();
      }
      this.onChange?.(tabId);
    }
    render() {
      clear(this.tabList);
      clear(this.panelHost);
      const buttons = [];
      for (const tab of this.tabs) {
        const isSelected = tab.id === this.activeId;
        const tabDomId = `k8s-tab-${this.instanceId}-${tab.id}`;
        const panelDomId = `k8s-tabpanel-${this.instanceId}-${tab.id}`;
        const btn = h(
          "button",
          {
            id: tabDomId,
            type: "button",
            role: "tab",
            className: isSelected ? "k8s-tab is-active" : "k8s-tab",
            tabIndex: isSelected ? 0 : -1,
            dataset: { tabId: tab.id },
            attrs: {
              "aria-selected": String(isSelected),
              "aria-controls": panelDomId
            },
            onClick: () => this.select(tab.id, false),
            onKeyDown: (event) => {
              const idx = buttons.indexOf(btn);
              if (event.key === "ArrowRight") {
                event.preventDefault();
                const next = this.tabs[(idx + 1) % this.tabs.length];
                if (next) this.select(next.id, true);
              } else if (event.key === "ArrowLeft") {
                event.preventDefault();
                const prev = this.tabs[(idx - 1 + this.tabs.length) % this.tabs.length];
                if (prev) this.select(prev.id, true);
              } else if (event.key === "Home") {
                event.preventDefault();
                if (this.tabs[0]) this.select(this.tabs[0].id, true);
              } else if (event.key === "End") {
                event.preventDefault();
                const last = this.tabs[this.tabs.length - 1];
                if (last) this.select(last.id, true);
              }
            }
          },
          tab.icon ? createIcon(tab.icon, "k8s-tab-icon", 14) : null,
          h("span", null, tab.label),
          tab.badge ? h("span", { className: "k8s-badge" }, tab.badge) : null
        );
        buttons.push(btn);
        this.tabList.appendChild(btn);
      }
      const active = this.tabs.find((t) => t.id === this.activeId);
      if (active) {
        const panel = h(
          "div",
          {
            id: `k8s-tabpanel-${this.instanceId}-${active.id}`,
            className: "k8s-tabpanel",
            role: "tabpanel",
            attrs: { "aria-labelledby": `k8s-tab-${this.instanceId}-${active.id}` }
          },
          active.render()
        );
        this.panelHost.appendChild(panel);
      }
    }
  };
  var ToastManager = class {
    element;
    timers = /* @__PURE__ */ new Map();
    counter = 0;
    constructor() {
      this.element = h("div", {
        className: "k8s-toast-stack",
        attrs: { "aria-live": "polite", "aria-relevant": "additions removals" }
      });
    }
    show(options) {
      this.counter += 1;
      const id = `k8s-toast-${this.counter}`;
      const tone = options.tone ?? "info";
      const iconName = tone === "success" ? "status-ready" : tone === "warning" ? "status-warning" : tone === "error" ? "status-error" : "info";
      const toastEl = h(
        "div",
        {
          id,
          className: `k8s-toast k8s-toast-${tone}`,
          role: tone === "error" ? "alert" : "status"
        },
        createIcon(iconName, "k8s-toast-icon", 14),
        h("span", { className: "k8s-toast-msg" }, options.message),
        h(
          "button",
          {
            type: "button",
            className: "k8s-icon-btn",
            title: "Dismiss",
            attrs: { "aria-label": "Dismiss notification" },
            onClick: () => this.dismiss(id)
          },
          createIcon("close", "", 12)
        )
      );
      this.element.appendChild(toastEl);
      const duration = options.durationMs ?? 4e3;
      if (duration > 0) {
        const timer = setTimeout(() => this.dismiss(id), duration);
        this.timers.set(id, timer);
      }
      return id;
    }
    dismiss(id) {
      const timer = this.timers.get(id);
      if (timer) {
        clearTimeout(timer);
        this.timers.delete(id);
      }
      const el = this.element.querySelector(`#${id}`);
      el?.remove();
    }
    clearAll() {
      for (const timer of this.timers.values()) {
        clearTimeout(timer);
      }
      this.timers.clear();
      clear(this.element);
    }
  };
  function createEmptyState(options) {
    return h(
      "div",
      { className: "k8s-state-card" },
      createIcon(options.icon ?? "info", "k8s-state-icon", 22),
      h("div", { className: "k8s-state-title" }, options.title),
      options.description ? h("p", { className: "k8s-state-desc" }, options.description) : null,
      options.actionLabel && options.onAction ? h(
        "button",
        {
          type: "button",
          className: "k8s-btn k8s-btn-primary",
          onClick: options.onAction
        },
        options.actionLabel
      ) : null
    );
  }
  function createErrorState(options) {
    return h(
      "div",
      { className: "k8s-state-card k8s-state-card-error", role: "alert" },
      createIcon(options.icon ?? "status-error", "k8s-state-icon k8s-tone-error", 22),
      h("div", { className: "k8s-state-title" }, options.title),
      options.description ? h("p", { className: "k8s-state-desc" }, options.description) : null,
      options.actionLabel && options.onAction ? h(
        "button",
        {
          type: "button",
          className: "k8s-btn",
          onClick: options.onAction
        },
        options.actionLabel
      ) : null
    );
  }

  // src/panel/ui/split-view.ts
  var SplitView = class {
    element;
    primaryPane;
    secondaryPane;
    divider;
    ratio;
    minPrimaryPx;
    minSecondaryPx;
    minRatio;
    maxRatio;
    onRatioChange;
    dragging = false;
    handlePointerMoveBound;
    handlePointerUpBound;
    constructor(options = {}) {
      this.minPrimaryPx = options.minPrimaryPx ?? 180;
      this.minSecondaryPx = options.minSecondaryPx ?? 240;
      this.minRatio = options.minRatio ?? 0.18;
      this.maxRatio = options.maxRatio ?? 0.72;
      this.onRatioChange = options.onRatioChange;
      this.ratio = this.clampRatio(options.initialRatio ?? 0.3, 0);
      this.primaryPane = h("section", {
        className: "k8s-split-primary",
        attrs: { "aria-label": "Explorer" }
      });
      this.secondaryPane = h("section", {
        className: "k8s-split-secondary",
        attrs: { "aria-label": "Inspector" }
      });
      this.divider = h("div", {
        className: "k8s-split-divider",
        role: "separator",
        tabIndex: 0,
        attrs: {
          "aria-orientation": "vertical",
          "aria-label": options.ariaLabel ?? "Resize explorer and inspector panes",
          "aria-valuemin": Math.round(this.minRatio * 100),
          "aria-valuemax": Math.round(this.maxRatio * 100),
          "aria-valuenow": Math.round(this.ratio * 100)
        },
        onPointerDown: (event) => this.startDrag(event),
        onKeyDown: (event) => this.handleKeyDown(event)
      });
      this.element = h(
        "div",
        {
          className: "k8s-split-view",
          dataset: { activePane: "primary" }
        },
        this.primaryPane,
        this.divider,
        this.secondaryPane
      );
      this.handlePointerMoveBound = (event) => this.onPointerMove(event);
      this.handlePointerUpBound = () => this.stopDrag();
      this.applyRatio();
    }
    getRatio() {
      return this.ratio;
    }
    setRatio(nextRatio) {
      const width = this.element.getBoundingClientRect().width;
      const clamped = this.clampRatio(nextRatio, width);
      if (clamped === this.ratio) return;
      this.ratio = clamped;
      this.applyRatio();
      this.onRatioChange?.(this.ratio);
    }
    setActivePane(pane) {
      this.element.dataset.activePane = pane;
    }
    getActivePane() {
      return this.element.dataset.activePane === "secondary" ? "secondary" : "primary";
    }
    dispose() {
      this.stopDrag();
    }
    clampRatio(candidate, containerWidth) {
      let min = this.minRatio;
      let max = this.maxRatio;
      if (containerWidth > 0) {
        const minByPx = this.minPrimaryPx / containerWidth;
        const maxByPx = 1 - this.minSecondaryPx / containerWidth;
        if (minByPx < maxByPx) {
          min = Math.max(min, minByPx);
          max = Math.min(max, maxByPx);
        }
      }
      if (min > max) {
        return this.minRatio;
      }
      return Math.round(Math.max(min, Math.min(max, candidate)) * 1e3) / 1e3;
    }
    applyRatio() {
      const pct = (this.ratio * 100).toFixed(2);
      this.element.style.setProperty("--k8s-split-primary", `${pct}%`);
      this.divider.setAttribute("aria-valuenow", String(Math.round(this.ratio * 100)));
    }
    startDrag(event) {
      event.preventDefault();
      this.dragging = true;
      this.element.classList.add("is-dragging");
      window.addEventListener("pointermove", this.handlePointerMoveBound);
      window.addEventListener("pointerup", this.handlePointerUpBound);
      window.addEventListener("pointercancel", this.handlePointerUpBound);
    }
    onPointerMove(event) {
      if (!this.dragging) return;
      const rect = this.element.getBoundingClientRect();
      if (rect.width <= 0) return;
      const isRtl = document.documentElement.dir === "rtl";
      const rawOffset = isRtl ? rect.right - event.clientX : event.clientX - rect.left;
      this.setRatio(rawOffset / rect.width);
    }
    stopDrag() {
      if (!this.dragging) return;
      this.dragging = false;
      this.element.classList.remove("is-dragging");
      window.removeEventListener("pointermove", this.handlePointerMoveBound);
      window.removeEventListener("pointerup", this.handlePointerUpBound);
      window.removeEventListener("pointercancel", this.handlePointerUpBound);
    }
    handleKeyDown(event) {
      const step = event.shiftKey ? 0.08 : 0.02;
      const isRtl = document.documentElement.dir === "rtl";
      const shrinkKey = isRtl ? "ArrowRight" : "ArrowLeft";
      const growKey = isRtl ? "ArrowLeft" : "ArrowRight";
      if (event.key === shrinkKey) {
        event.preventDefault();
        this.setRatio(this.ratio - step);
      } else if (event.key === growKey) {
        event.preventDefault();
        this.setRatio(this.ratio + step);
      } else if (event.key === "Home") {
        event.preventDefault();
        this.setRatio(this.minRatio);
      } else if (event.key === "End") {
        event.preventDefault();
        this.setRatio(this.maxRatio);
      }
    }
  };

  // src/panel/ui/tree.ts
  function computeFlippedPosition(anchorX, anchorY, popupWidth, popupHeight, viewport, margin = 8) {
    let left = anchorX;
    let top = anchorY;
    let flippedX = false;
    let flippedY = false;
    if (left + popupWidth + margin > viewport.width) {
      left = Math.max(margin, anchorX - popupWidth);
      flippedX = true;
    }
    if (top + popupHeight + margin > viewport.height) {
      top = Math.max(margin, anchorY - popupHeight);
      flippedY = true;
    }
    left = Math.max(margin, Math.min(left, Math.max(margin, viewport.width - popupWidth - margin)));
    top = Math.max(margin, Math.min(top, Math.max(margin, viewport.height - popupHeight - margin)));
    return { left, top, flippedX, flippedY };
  }
  var Tree = class {
    element;
    options;
    nodes = [];
    flatRows = [];
    selectedId = null;
    focusedId = null;
    expandedIds = /* @__PURE__ */ new Set();
    rowElements = /* @__PURE__ */ new Map();
    activeMenu = null;
    activeTooltip = null;
    onDocumentPointerDown;
    onDocumentKeyDown;
    constructor(options) {
      this.options = options;
      this.element = h("div", {
        className: "k8s-tree",
        role: "tree",
        attrs: {
          "aria-label": options.ariaLabel
        },
        onKeyDown: (event) => this.handleTreeKeyDown(event)
      });
      this.onDocumentPointerDown = (event) => {
        if (this.activeMenu && event.target instanceof Node && !this.activeMenu.contains(event.target)) {
          this.closeContextMenu();
        }
      };
      this.onDocumentKeyDown = (event) => {
        if (event.key === "Escape") {
          this.closeContextMenu();
          this.hideTooltip();
        }
      };
      document.addEventListener("pointerdown", this.onDocumentPointerDown);
      document.addEventListener("keydown", this.onDocumentKeyDown);
    }
    setNodes(nodes) {
      this.nodes = nodes;
      this.syncInitialExpanded(nodes);
      this.render();
    }
    getNodes() {
      return this.nodes;
    }
    getSelectedId() {
      return this.selectedId;
    }
    getFocusedId() {
      return this.focusedId;
    }
    isExpanded(id) {
      return this.expandedIds.has(id);
    }
    selectNode(id, focus = false) {
      this.selectedId = id;
      if (id) {
        this.focusedId = id;
      }
      this.render();
      if (focus && id) {
        this.rowElements.get(id)?.focus();
      }
      if (id) {
        const found = this.findNodeById(this.nodes, id);
        if (found) {
          this.options.onSelect?.(found);
        }
      }
    }
    setExpanded(id, expanded, notify = true) {
      const node = this.findNodeById(this.nodes, id);
      if (!node || !this.isNodeExpandable(node)) {
        return;
      }
      const wasExpanded = this.expandedIds.has(id);
      if (wasExpanded === expanded) {
        return;
      }
      if (expanded) {
        this.expandedIds.add(id);
      } else {
        this.expandedIds.delete(id);
      }
      node.expanded = expanded;
      this.render();
      if (notify) {
        this.options.onToggleExpand?.(node, expanded);
      }
    }
    toggleExpand(id) {
      this.setExpanded(id, !this.expandedIds.has(id), true);
    }
    collapseAll() {
      this.expandedIds.clear();
      const clearExpandedFlag = (list) => {
        for (const item of list) {
          item.expanded = false;
          if (item.children) {
            clearExpandedFlag(item.children);
          }
        }
      };
      clearExpandedFlag(this.nodes);
      this.render();
    }
    updateNodeState(id, state, stateMessage) {
      const node = this.findNodeById(this.nodes, id);
      if (!node) return;
      node.state = state;
      node.stateMessage = stateMessage;
      this.render();
    }
    openContextMenuForNode(node, clientX, clientY) {
      this.closeContextMenu();
      const actions = this.options.getContextActions ? this.options.getContextActions(node) : node.contextActions ?? [];
      if (actions.length === 0) {
        return;
      }
      const menu = h("div", {
        className: "k8s-context-menu",
        role: "menu",
        attrs: { "aria-label": `Actions for ${node.label}` }
      });
      const buttons = [];
      for (const action of actions) {
        const btn = h(
          "button",
          {
            type: "button",
            className: action.danger ? "k8s-menu-item k8s-menu-item-danger" : "k8s-menu-item",
            role: "menuitem",
            disabled: action.disabled,
            onClick: (event) => {
              event.stopPropagation();
              this.closeContextMenu();
              action.onSelect(node);
            }
          },
          action.icon ? createIcon(action.icon, "k8s-menu-item-icon", 14) : null,
          h("span", { className: "k8s-menu-item-label" }, action.label)
        );
        buttons.push(btn);
        menu.appendChild(btn);
      }
      menu.addEventListener("keydown", (event) => {
        const enabled = buttons.filter((b) => !b.disabled);
        if (enabled.length === 0) return;
        const currentIdx = enabled.indexOf(document.activeElement);
        if (event.key === "ArrowDown") {
          event.preventDefault();
          enabled[(currentIdx + 1) % enabled.length]?.focus();
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          enabled[(currentIdx - 1 + enabled.length) % enabled.length]?.focus();
        } else if (event.key === "Home") {
          event.preventDefault();
          enabled[0]?.focus();
        } else if (event.key === "End") {
          event.preventDefault();
          enabled[enabled.length - 1]?.focus();
        } else if (event.key === "Escape") {
          event.preventDefault();
          this.closeContextMenu();
          this.rowElements.get(node.id)?.focus();
        } else if (event.key === "Tab") {
          this.closeContextMenu();
        }
      });
      document.body.appendChild(menu);
      const rect = menu.getBoundingClientRect();
      const width = rect.width || 188;
      const height = rect.height || Math.max(36, actions.length * 28 + 8);
      const viewport = {
        width: window.innerWidth || 800,
        height: window.innerHeight || 600
      };
      const pos = computeFlippedPosition(clientX, clientY, width, height, viewport);
      menu.style.left = `${pos.left}px`;
      menu.style.top = `${pos.top}px`;
      menu.dataset.flippedX = String(pos.flippedX);
      menu.dataset.flippedY = String(pos.flippedY);
      this.activeMenu = menu;
      buttons.find((b) => !b.disabled)?.focus();
    }
    closeContextMenu() {
      if (this.activeMenu) {
        this.activeMenu.remove();
        this.activeMenu = null;
      }
    }
    showTooltip(text, anchor) {
      this.hideTooltip();
      if (!text) return;
      const tip = h(
        "div",
        {
          className: "k8s-tooltip",
          role: "tooltip"
        },
        text
      );
      document.body.appendChild(tip);
      const anchorRect = anchor.getBoundingClientRect();
      const tipRect = tip.getBoundingClientRect();
      const width = tipRect.width || 220;
      const height = tipRect.height || 32;
      const viewport = {
        width: window.innerWidth || 800,
        height: window.innerHeight || 600
      };
      const pos = computeFlippedPosition(anchorRect.left + 12, anchorRect.bottom + 6, width, height, viewport);
      tip.style.left = `${pos.left}px`;
      tip.style.top = `${pos.top}px`;
      this.activeTooltip = tip;
    }
    hideTooltip() {
      if (this.activeTooltip) {
        this.activeTooltip.remove();
        this.activeTooltip = null;
      }
    }
    dispose() {
      this.closeContextMenu();
      this.hideTooltip();
      document.removeEventListener("pointerdown", this.onDocumentPointerDown);
      document.removeEventListener("keydown", this.onDocumentKeyDown);
    }
    syncInitialExpanded(list) {
      for (const node of list) {
        if (node.expanded) {
          this.expandedIds.add(node.id);
        }
        if (node.children) {
          this.syncInitialExpanded(node.children);
        }
      }
    }
    isNodeExpandable(node) {
      return Boolean(node.expandable || node.children && node.children.length > 0);
    }
    findNodeById(list, id) {
      for (const node of list) {
        if (node.id === id) return node;
        if (node.children) {
          const match = this.findNodeById(node.children, id);
          if (match) return match;
        }
      }
      return void 0;
    }
    flattenRows() {
      const out = [];
      const visit = (list, parentId, level) => {
        const setSize = list.length;
        list.forEach((node, idx) => {
          out.push({
            node,
            parentId,
            level,
            posInSet: idx + 1,
            setSize,
            kind: "node"
          });
          if (this.isNodeExpandable(node) && this.expandedIds.has(node.id)) {
            const children = node.children ?? [];
            if (children.length > 0) {
              visit(children, node.id, level + 1);
            } else if (node.state === "loading" || node.state === "empty" || node.state === "failed") {
              const placeholderLabel = node.state === "loading" ? node.stateMessage ?? "Loading..." : node.state === "failed" ? node.stateMessage ?? "Failed to load" : node.stateMessage ?? "No items";
              out.push({
                node: {
                  id: `${node.id}::__placeholder__`,
                  label: placeholderLabel,
                  state: node.state,
                  tone: node.state === "failed" ? "error" : "muted"
                },
                parentId: node.id,
                level: level + 1,
                posInSet: 1,
                setSize: 1,
                kind: "placeholder"
              });
            }
          }
        });
      };
      visit(this.nodes, null, 1);
      return out;
    }
    render() {
      clear(this.element);
      this.rowElements.clear();
      this.flatRows = this.flattenRows();
      const interactiveRows = this.flatRows.filter((row) => row.kind === "node");
      if (interactiveRows.length === 0) {
        this.element.appendChild(
          h("div", { className: "k8s-tree-empty" }, this.options.emptyLabel ?? "No resources found")
        );
        return;
      }
      if (!this.focusedId || !interactiveRows.some((r) => r.node.id === this.focusedId)) {
        this.focusedId = this.selectedId && interactiveRows.some((r) => r.node.id === this.selectedId) ? this.selectedId : interactiveRows[0]?.node.id ?? null;
      }
      for (const row of this.flatRows) {
        const { node, level, posInSet, setSize, kind } = row;
        const indentPx = (level - 1) * 16 + 6;
        if (kind === "placeholder") {
          const placeholderEl = h(
            "div",
            {
              className: `k8s-tree-row k8s-tree-row-placeholder k8s-tree-state-${node.state ?? "empty"}`,
              style: { "padding-inline-start": `${indentPx + 18}px` },
              dataset: { state: node.state ?? "empty" }
            },
            node.state === "loading" ? createIcon("spinner", "k8s-spin", 14) : null,
            h("span", { className: "k8s-tree-label" }, node.label)
          );
          this.element.appendChild(placeholderEl);
          continue;
        }
        const expandable = this.isNodeExpandable(node);
        const expanded = expandable && this.expandedIds.has(node.id);
        const isSelected = this.selectedId === node.id;
        const isFocused = this.focusedId === node.id;
        const nodeState = node.state ?? "idle";
        const chevronControl = expandable ? h(
          "button",
          {
            type: "button",
            className: "k8s-tree-chevron",
            tabIndex: -1,
            attrs: {
              "aria-label": expanded ? `Collapse ${node.label}` : `Expand ${node.label}`
            },
            onClick: (event) => {
              event.stopPropagation();
              this.focusedId = node.id;
              this.toggleExpand(node.id);
            },
            onDblClick: (event) => {
              event.stopPropagation();
            }
          },
          nodeState === "loading" ? createIcon("spinner", "k8s-spin", 14) : createIcon(expanded ? "chevron-down" : "chevron-right", expanded ? "" : "k8s-icon-rtl-flip", 14)
        ) : h("span", { className: "k8s-tree-chevron-spacer", attrs: { "aria-hidden": "true" } });
        const iconEl = node.icon ? createIcon(node.icon, `k8s-tree-node-icon k8s-tone-${node.tone ?? "neutral"}`, 15) : null;
        const actionsEl = node.inlineActions && node.inlineActions.length > 0 ? h(
          "span",
          { className: "k8s-tree-actions" },
          ...node.inlineActions.map(
            (action) => h(
              "button",
              {
                type: "button",
                className: action.danger ? "k8s-tree-action-btn k8s-danger" : "k8s-tree-action-btn",
                title: action.label,
                tabIndex: -1,
                disabled: action.disabled,
                attrs: { "aria-label": action.label },
                onClick: (event) => {
                  event.stopPropagation();
                  action.onSelect(node);
                }
              },
              action.icon ? createIcon(action.icon, "", 13) : action.label
            )
          )
        ) : null;
        const stateTag = nodeState === "stale" ? h("span", { className: "k8s-tree-state-pill k8s-tree-state-stale" }, "stale") : nodeState === "failed" ? h("span", { className: "k8s-tree-state-pill k8s-tree-state-failed" }, "failed") : null;
        const rowEl = h(
          "div",
          {
            className: [
              "k8s-tree-row",
              isSelected ? "is-selected" : "",
              nodeState !== "idle" ? `k8s-tree-state-${nodeState}` : ""
            ].filter(Boolean).join(" "),
            role: "treeitem",
            tabIndex: isFocused ? 0 : -1,
            style: { "padding-inline-start": `${indentPx}px` },
            dataset: {
              nodeId: node.id,
              level: String(level),
              state: nodeState
            },
            attrs: {
              "aria-level": level,
              "aria-posinset": posInSet,
              "aria-setsize": setSize,
              "aria-selected": String(isSelected),
              "aria-expanded": expandable ? String(expanded) : void 0,
              "aria-busy": nodeState === "loading" ? "true" : void 0
            },
            onClick: () => {
              this.closeContextMenu();
              this.selectNode(node.id, true);
            },
            onDblClick: (event) => {
              event.preventDefault();
              window.getSelection?.()?.removeAllRanges();
              if (expandable) {
                this.toggleExpand(node.id);
              } else {
                this.options.onActivate?.(node);
              }
            },
            onContextMenu: (event) => {
              event.preventDefault();
              this.selectNode(node.id, false);
              this.openContextMenuForNode(node, event.clientX, event.clientY);
            },
            onMouseEnter: (event) => {
              if (node.tooltip && event.currentTarget instanceof HTMLElement) {
                this.showTooltip(node.tooltip, event.currentTarget);
              }
            },
            onMouseLeave: () => {
              this.hideTooltip();
            },
            onFocus: () => {
              this.focusedId = node.id;
              this.updateRovingTabIndex();
            }
          },
          chevronControl,
          iconEl,
          h("span", { className: "k8s-tree-label" }, node.label),
          node.description ? h("span", { className: "k8s-tree-desc" }, node.description) : null,
          stateTag,
          actionsEl
        );
        this.rowElements.set(node.id, rowEl);
        this.element.appendChild(rowEl);
      }
    }
    updateRovingTabIndex() {
      for (const [id, el] of this.rowElements.entries()) {
        el.tabIndex = id === this.focusedId ? 0 : -1;
      }
    }
    handleTreeKeyDown(event) {
      if (event.target instanceof Element && event.target.closest("button")) {
        return;
      }
      const interactiveRows = this.flatRows.filter((row) => row.kind === "node");
      if (interactiveRows.length === 0) return;
      const currentIndex = Math.max(
        0,
        interactiveRows.findIndex((row) => row.node.id === this.focusedId)
      );
      const currentRow = interactiveRows[currentIndex];
      if (!currentRow) return;
      const focusRowAt = (index) => {
        const target = interactiveRows[index];
        if (!target) return;
        this.focusedId = target.node.id;
        this.updateRovingTabIndex();
        this.rowElements.get(target.node.id)?.focus();
      };
      switch (event.key) {
        case "ArrowDown": {
          event.preventDefault();
          focusRowAt(Math.min(interactiveRows.length - 1, currentIndex + 1));
          break;
        }
        case "ArrowUp": {
          event.preventDefault();
          focusRowAt(Math.max(0, currentIndex - 1));
          break;
        }
        case "Home": {
          event.preventDefault();
          focusRowAt(0);
          break;
        }
        case "End": {
          event.preventDefault();
          focusRowAt(interactiveRows.length - 1);
          break;
        }
        case "ArrowRight": {
          event.preventDefault();
          const node = currentRow.node;
          if (!this.isNodeExpandable(node)) return;
          if (!this.expandedIds.has(node.id)) {
            this.setExpanded(node.id, true, true);
            this.rowElements.get(node.id)?.focus();
          } else if (currentIndex + 1 < interactiveRows.length) {
            const next = interactiveRows[currentIndex + 1];
            if (next && next.parentId === node.id) {
              focusRowAt(currentIndex + 1);
            }
          }
          break;
        }
        case "ArrowLeft": {
          event.preventDefault();
          const node = currentRow.node;
          if (this.isNodeExpandable(node) && this.expandedIds.has(node.id)) {
            this.setExpanded(node.id, false, true);
            this.rowElements.get(node.id)?.focus();
          } else if (currentRow.parentId) {
            const parentIdx = interactiveRows.findIndex((r) => r.node.id === currentRow.parentId);
            if (parentIdx >= 0) {
              focusRowAt(parentIdx);
            }
          }
          break;
        }
        case "Enter": {
          event.preventDefault();
          this.selectNode(currentRow.node.id, true);
          this.options.onActivate?.(currentRow.node);
          break;
        }
        case " ": {
          event.preventDefault();
          this.selectNode(currentRow.node.id, true);
          break;
        }
        case "ContextMenu":
        case "F10": {
          if (event.key === "F10" && !event.shiftKey) return;
          event.preventDefault();
          const el = this.rowElements.get(currentRow.node.id);
          const rect = el?.getBoundingClientRect();
          this.openContextMenuForNode(
            currentRow.node,
            rect ? rect.left + 24 : 24,
            rect ? rect.bottom : 24
          );
          break;
        }
        default:
          break;
      }
    }
  };

  // src/panel/main.ts
  var RTL_LANGS = /* @__PURE__ */ new Set(["ar", "he", "fa", "ur"]);
  function isRtlLocale(locale) {
    const base = locale.toLowerCase().split(/[-_]/)[0] ?? "";
    return RTL_LANGS.has(base);
  }
  function applyColorScheme(scheme) {
    const root = document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(scheme);
  }
  function applyEditorTypography(typography) {
    const style = document.documentElement.style;
    if (typography.fontFamily) {
      style.setProperty("--k8s-code-font", typography.fontFamily);
    }
    if (typeof typography.fontSize === "number" && typography.fontSize > 0) {
      style.setProperty("--k8s-code-size", `${typography.fontSize}px`);
    }
    if (typeof typography.lineHeight === "number" && typography.lineHeight > 0) {
      style.setProperty("--k8s-code-line-height", String(typography.lineHeight));
    }
    if (typeof typography.fontLigatures === "boolean") {
      style.setProperty("--k8s-code-ligatures", typography.fontLigatures ? "normal" : "none");
    }
  }
  function applyLocaleDirection(locale) {
    document.documentElement.lang = locale || "en";
    document.documentElement.dir = isRtlLocale(locale) ? "rtl" : "ltr";
  }
  var DEFAULT_EXPLORER_GROUPS = [
    { id: "group:namespaces", label: "Namespaces", icon: "namespace" },
    { id: "group:nodes", label: "Nodes", icon: "node" },
    { id: "group:workloads", label: "Workloads", icon: "workload" },
    { id: "group:network", label: "Network", icon: "network" },
    { id: "group:storage", label: "Storage", icon: "storage" },
    { id: "group:configuration", label: "Configuration", icon: "config" },
    { id: "group:crds", label: "Custom Resources", icon: "crd" },
    { id: "group:helm-releases", label: "Helm Releases", icon: "helm" }
  ];
  function mountPanelApp(root, orcaApi) {
    const orca = orcaApi ?? (typeof window !== "undefined" ? window.orca : void 0);
    const bridge = new PanelBridge(orca);
    const disposables = [];
    const announcer = new LiveAnnouncer("polite");
    const toasts = new ToastManager();
    let currentSettings = { ...DEFAULT_PLUGIN_SETTINGS };
    let lastBootstrap = null;
    let selectedNode = null;
    applyLocaleDirection(bridge.getLocale());
    if (!document.documentElement.classList.contains("light") && !document.documentElement.classList.contains("dark")) {
      const prefersLight = typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: light)").matches;
      applyColorScheme(prefersLight ? "light" : "dark");
    }
    if (orca) {
      disposables.push(
        orca.on("theme", (event) => {
          applyColorScheme(event.colorScheme);
        })
      );
      disposables.push(
        orca.on("editor.typography.changed", (typography) => {
          applyEditorTypography(typography);
        })
      );
      if (orca.host.has("editor.readTypography")) {
        void orca.host.call("editor.readTypography").then((typography) => {
          if (typography) applyEditorTypography(typography);
        }).catch(() => {
        });
      }
    }
    const readOnlyBadge = h(
      "span",
      { className: "k8s-badge k8s-badge-warning", hidden: true },
      createIcon("lock", "", 11),
      "Read-Only"
    );
    const epochBadge = h("span", { className: "k8s-badge k8s-mono" }, "M0");
    const splitView = new SplitView({
      initialRatio: 0.3,
      minPrimaryPx: 180,
      minSecondaryPx: 240
    });
    const inspectorHost = h("div", { className: "k8s-pane-scroll" });
    const renderInspector = () => {
      clear(inspectorHost);
      if (!selectedNode) {
        inspectorHost.appendChild(
          createEmptyState({
            icon: "kubernetes",
            title: "Kubernetes Explorer Ready",
            description: lastBootstrap ? `Connected to Orca Host API ${lastBootstrap.apiVersion.major}.${lastBootstrap.apiVersion.minor}. Select a cluster or resource group to inspect.` : "Waiting for cluster discovery (Phase 1 kubeconfig & direct HTTPS transport)."
          })
        );
        return;
      }
      const tabs = new Tabs([
        {
          id: "summary",
          label: "Summary",
          icon: "info",
          render: () => h(
            "div",
            { className: "k8s-inspector-body" },
            h("div", { className: "k8s-state-title" }, selectedNode?.label ?? ""),
            h(
              "p",
              { className: "k8s-state-desc" },
              selectedNode?.description ?? "Resource inspection, Describe, Logs, Events, and Live Watch are mounted in this workspace."
            )
          )
        },
        {
          id: "yaml",
          label: "YAML",
          icon: "file",
          render: () => h(
            "div",
            { className: "k8s-inspector-body" },
            h(
              "pre",
              { className: "k8s-code-pane" },
              `# ${selectedNode?.label ?? "resource"}
# Manifest inspection arrives in Phase 2.`
            )
          )
        }
      ]);
      inspectorHost.appendChild(tabs.element);
    };
    const tree = new Tree({
      ariaLabel: "Kubernetes Clusters Explorer",
      emptyLabel: "No Kubernetes contexts discovered yet.",
      onSelect: (node) => {
        selectedNode = node;
        splitView.setActivePane("secondary");
        renderInspector();
        announcer.announce(`Selected ${node.label}`);
      }
    });
    const buildShellNodes = (payload) => {
      const contextNodes = payload && payload.contexts.length > 0 ? payload.contexts.map((ctx) => ({
        id: `context:${ctx.name}`,
        label: ctx.name,
        description: ctx.namespace ? `ns: ${ctx.namespace}` : void 0,
        icon: "cluster",
        tone: ctx.isCurrent ? "ready" : "muted",
        expandable: ctx.isCurrent,
        expanded: ctx.isCurrent,
        inlineActions: [
          {
            id: "copy-name",
            label: "Copy Name",
            icon: "copy",
            onSelect: (n) => {
              const ok = copyTextSync(n.label);
              toasts.show({
                message: ok ? `Copied "${n.label}"` : "Copy failed",
                tone: ok ? "success" : "warning"
              });
            }
          }
        ],
        children: ctx.isCurrent ? DEFAULT_EXPLORER_GROUPS.map((g) => ({
          id: `${ctx.name}:${g.id}`,
          label: g.label,
          icon: g.icon,
          expandable: true,
          state: "empty"
        })) : void 0
      })) : [
        {
          id: "context:pending",
          label: "Clusters",
          description: "awaiting kubeconfig",
          icon: "cluster",
          tone: "muted",
          expandable: true,
          expanded: true,
          children: DEFAULT_EXPLORER_GROUPS.map((g) => ({
            id: g.id,
            label: g.label,
            icon: g.icon,
            expandable: true,
            state: "empty"
          }))
        }
      ];
      return contextNodes;
    };
    const refresh = async (forceReload = false) => {
      const result = await bridge.bootstrap({ forceReload });
      if (result.stale) return;
      if (result.response.ok) {
        lastBootstrap = result.response.data;
        currentSettings = result.response.data.settings;
        readOnlyBadge.hidden = !currentSettings.readOnlyMode;
        epochBadge.textContent = result.response.data.identityEpoch.slice(0, 10);
        tree.setNodes(buildShellNodes(lastBootstrap));
        renderInspector();
      } else {
        tree.setNodes(buildShellNodes(null));
        clear(inspectorHost);
        inspectorHost.appendChild(
          createErrorState({
            title: "Worker Bootstrap Unavailable",
            description: result.response.error.message,
            actionLabel: "Retry",
            onAction: () => {
              void refresh(true);
            }
          })
        );
      }
    };
    const header = h(
      "header",
      { className: "k8s-header" },
      h(
        "div",
        { className: "k8s-header-group" },
        h(
          "div",
          { className: "k8s-brand" },
          createIcon("kubernetes", "k8s-brand-icon", 16),
          h("h1", { className: "k8s-title" }, "Kubernetes")
        ),
        readOnlyBadge,
        epochBadge
      ),
      h(
        "div",
        { className: "k8s-header-group" },
        h(
          "button",
          {
            type: "button",
            className: "k8s-icon-btn",
            title: "Refresh Explorer",
            attrs: { "aria-label": "Refresh Explorer" },
            onClick: () => {
              void refresh(true);
            }
          },
          createIcon("refresh", "", 14)
        ),
        h(
          "button",
          {
            type: "button",
            className: "k8s-icon-btn",
            title: "Collapse All",
            attrs: { "aria-label": "Collapse All" },
            onClick: () => tree.collapseAll()
          },
          createIcon("collapse", "", 14)
        )
      )
    );
    const explorerHeader = h(
      "div",
      { className: "k8s-pane-header" },
      h("span", null, "Clusters"),
      h(
        "div",
        { className: "k8s-pane-header-actions" },
        h(
          "button",
          {
            type: "button",
            className: "k8s-icon-btn",
            title: "Collapse All",
            attrs: { "aria-label": "Collapse All" },
            onClick: () => tree.collapseAll()
          },
          createIcon("collapse", "", 13)
        )
      )
    );
    const mobileBackBar = h(
      "div",
      { className: "k8s-mobile-back-bar" },
      h(
        "button",
        {
          type: "button",
          className: "k8s-btn k8s-btn-xs",
          onClick: () => splitView.setActivePane("primary")
        },
        createIcon("arrow-left", "k8s-icon-rtl-flip", 12),
        "Clusters"
      )
    );
    splitView.primaryPane.appendChild(explorerHeader);
    splitView.primaryPane.appendChild(h("div", { className: "k8s-pane-scroll" }, tree.element));
    splitView.secondaryPane.appendChild(mobileBackBar);
    splitView.secondaryPane.appendChild(inspectorHost);
    const workspace = h("main", { className: "k8s-workspace" }, splitView.element);
    clear(root);
    root.appendChild(header);
    root.appendChild(workspace);
    root.appendChild(toasts.element);
    root.appendChild(announcer.element);
    disposables.push(
      bridge.onEvent("k8s:settings", ({ settings }) => {
        currentSettings = settings;
        readOnlyBadge.hidden = !settings.readOnlyMode;
      })
    );
    disposables.push(
      bridge.onEvent("k8s:command", ({ commandId }) => {
        if (commandId === COMMAND_IDS.refresh || commandId === COMMAND_IDS.clearCache) {
          void refresh(true);
        } else if (commandId === COMMAND_IDS.toggleReadOnly) {
          toasts.show({
            message: currentSettings.readOnlyMode ? "Read-Only Mode enabled" : "Read-Only Mode disabled",
            tone: "info"
          });
        }
      })
    );
    tree.setNodes(buildShellNodes(null));
    renderInspector();
    if (bridge.isConnectedToHost()) {
      void refresh(false);
    }
    return {
      bridge,
      tree,
      splitView,
      toasts,
      refresh,
      dispose: () => {
        tree.dispose();
        splitView.dispose();
        toasts.clearAll();
        announcer.dispose();
        for (const disposable of disposables.splice(0)) {
          disposable.dispose();
        }
      }
    };
  }
  if (typeof document !== "undefined") {
    const mount = () => {
      const appEl = document.getElementById("app");
      if (appEl && !appEl.dataset.mounted) {
        appEl.dataset.mounted = "true";
        mountPanelApp(appEl);
      }
    };
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", mount, { once: true });
    } else {
      mount();
    }
  }
})();
