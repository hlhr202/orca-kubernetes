import { createRequire as __orcaCreateRequire } from 'node:module'; const require = __orcaCreateRequire(import.meta.url);
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
  get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
}) : x)(function(x) {
  if (typeof require !== "undefined") return require.apply(this, arguments);
  throw Error('Dynamic require of "' + x + '" is not supported');
});
var __commonJS = (cb, mod) => function __require2() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/identity.js
var require_identity = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/identity.js"(exports) {
    "use strict";
    var ALIAS = Symbol.for("yaml.alias");
    var DOC = Symbol.for("yaml.document");
    var MAP = Symbol.for("yaml.map");
    var PAIR = Symbol.for("yaml.pair");
    var SCALAR = Symbol.for("yaml.scalar");
    var SEQ = Symbol.for("yaml.seq");
    var NODE_TYPE = Symbol.for("yaml.node.type");
    var isAlias = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === ALIAS;
    var isDocument = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === DOC;
    var isMap = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === MAP;
    var isPair = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === PAIR;
    var isScalar = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SCALAR;
    var isSeq = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SEQ;
    function isCollection(node) {
      if (node && typeof node === "object")
        switch (node[NODE_TYPE]) {
          case MAP:
          case SEQ:
            return true;
        }
      return false;
    }
    function isNode(node) {
      if (node && typeof node === "object")
        switch (node[NODE_TYPE]) {
          case ALIAS:
          case MAP:
          case SCALAR:
          case SEQ:
            return true;
        }
      return false;
    }
    var hasAnchor = (node) => (isScalar(node) || isCollection(node)) && !!node.anchor;
    exports.ALIAS = ALIAS;
    exports.DOC = DOC;
    exports.MAP = MAP;
    exports.NODE_TYPE = NODE_TYPE;
    exports.PAIR = PAIR;
    exports.SCALAR = SCALAR;
    exports.SEQ = SEQ;
    exports.hasAnchor = hasAnchor;
    exports.isAlias = isAlias;
    exports.isCollection = isCollection;
    exports.isDocument = isDocument;
    exports.isMap = isMap;
    exports.isNode = isNode;
    exports.isPair = isPair;
    exports.isScalar = isScalar;
    exports.isSeq = isSeq;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/visit.js
var require_visit = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/visit.js"(exports) {
    "use strict";
    var identity = require_identity();
    var BREAK = Symbol("break visit");
    var SKIP = Symbol("skip children");
    var REMOVE = Symbol("remove node");
    function visit(node, visitor) {
      const visitor_ = initVisitor(visitor);
      if (identity.isDocument(node)) {
        const cd = visit_(null, node.contents, visitor_, Object.freeze([node]));
        if (cd === REMOVE)
          node.contents = null;
      } else
        visit_(null, node, visitor_, Object.freeze([]));
    }
    visit.BREAK = BREAK;
    visit.SKIP = SKIP;
    visit.REMOVE = REMOVE;
    function visit_(key, node, visitor, path9) {
      const ctrl = callVisitor(key, node, visitor, path9);
      if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
        replaceNode(key, path9, ctrl);
        return visit_(key, ctrl, visitor, path9);
      }
      if (typeof ctrl !== "symbol") {
        if (identity.isCollection(node)) {
          path9 = Object.freeze(path9.concat(node));
          for (let i = 0; i < node.items.length; ++i) {
            const ci = visit_(i, node.items[i], visitor, path9);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              node.items.splice(i, 1);
              i -= 1;
            }
          }
        } else if (identity.isPair(node)) {
          path9 = Object.freeze(path9.concat(node));
          const ck = visit_("key", node.key, visitor, path9);
          if (ck === BREAK)
            return BREAK;
          else if (ck === REMOVE)
            node.key = null;
          const cv = visit_("value", node.value, visitor, path9);
          if (cv === BREAK)
            return BREAK;
          else if (cv === REMOVE)
            node.value = null;
        }
      }
      return ctrl;
    }
    async function visitAsync(node, visitor) {
      const visitor_ = initVisitor(visitor);
      if (identity.isDocument(node)) {
        const cd = await visitAsync_(null, node.contents, visitor_, Object.freeze([node]));
        if (cd === REMOVE)
          node.contents = null;
      } else
        await visitAsync_(null, node, visitor_, Object.freeze([]));
    }
    visitAsync.BREAK = BREAK;
    visitAsync.SKIP = SKIP;
    visitAsync.REMOVE = REMOVE;
    async function visitAsync_(key, node, visitor, path9) {
      const ctrl = await callVisitor(key, node, visitor, path9);
      if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
        replaceNode(key, path9, ctrl);
        return visitAsync_(key, ctrl, visitor, path9);
      }
      if (typeof ctrl !== "symbol") {
        if (identity.isCollection(node)) {
          path9 = Object.freeze(path9.concat(node));
          for (let i = 0; i < node.items.length; ++i) {
            const ci = await visitAsync_(i, node.items[i], visitor, path9);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              node.items.splice(i, 1);
              i -= 1;
            }
          }
        } else if (identity.isPair(node)) {
          path9 = Object.freeze(path9.concat(node));
          const ck = await visitAsync_("key", node.key, visitor, path9);
          if (ck === BREAK)
            return BREAK;
          else if (ck === REMOVE)
            node.key = null;
          const cv = await visitAsync_("value", node.value, visitor, path9);
          if (cv === BREAK)
            return BREAK;
          else if (cv === REMOVE)
            node.value = null;
        }
      }
      return ctrl;
    }
    function initVisitor(visitor) {
      if (typeof visitor === "object" && (visitor.Collection || visitor.Node || visitor.Value)) {
        return Object.assign({
          Alias: visitor.Node,
          Map: visitor.Node,
          Scalar: visitor.Node,
          Seq: visitor.Node
        }, visitor.Value && {
          Map: visitor.Value,
          Scalar: visitor.Value,
          Seq: visitor.Value
        }, visitor.Collection && {
          Map: visitor.Collection,
          Seq: visitor.Collection
        }, visitor);
      }
      return visitor;
    }
    function callVisitor(key, node, visitor, path9) {
      if (typeof visitor === "function")
        return visitor(key, node, path9);
      if (identity.isMap(node))
        return visitor.Map?.(key, node, path9);
      if (identity.isSeq(node))
        return visitor.Seq?.(key, node, path9);
      if (identity.isPair(node))
        return visitor.Pair?.(key, node, path9);
      if (identity.isScalar(node))
        return visitor.Scalar?.(key, node, path9);
      if (identity.isAlias(node))
        return visitor.Alias?.(key, node, path9);
      return void 0;
    }
    function replaceNode(key, path9, node) {
      const parent = path9[path9.length - 1];
      if (identity.isCollection(parent)) {
        parent.items[key] = node;
      } else if (identity.isPair(parent)) {
        if (key === "key")
          parent.key = node;
        else
          parent.value = node;
      } else if (identity.isDocument(parent)) {
        parent.contents = node;
      } else {
        const pt = identity.isAlias(parent) ? "alias" : "scalar";
        throw new Error(`Cannot replace node with ${pt} parent`);
      }
    }
    exports.visit = visit;
    exports.visitAsync = visitAsync;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/doc/directives.js
var require_directives = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/doc/directives.js"(exports) {
    "use strict";
    var identity = require_identity();
    var visit = require_visit();
    var escapeChars = {
      "!": "%21",
      ",": "%2C",
      "[": "%5B",
      "]": "%5D",
      "{": "%7B",
      "}": "%7D"
    };
    var escapeTagName = (tn) => tn.replace(/[!,[\]{}]/g, (ch) => escapeChars[ch]);
    var Directives = class _Directives {
      constructor(yaml, tags) {
        this.docStart = null;
        this.docEnd = false;
        this.yaml = Object.assign({}, _Directives.defaultYaml, yaml);
        this.tags = Object.assign({}, _Directives.defaultTags, tags);
      }
      clone() {
        const copy = new _Directives(this.yaml, this.tags);
        copy.docStart = this.docStart;
        return copy;
      }
      /**
       * During parsing, get a Directives instance for the current document and
       * update the stream state according to the current version's spec.
       */
      atDocument() {
        const res = new _Directives(this.yaml, this.tags);
        switch (this.yaml.version) {
          case "1.1":
            this.atNextDocument = true;
            break;
          case "1.2":
            this.atNextDocument = false;
            this.yaml = {
              explicit: _Directives.defaultYaml.explicit,
              version: "1.2"
            };
            this.tags = Object.assign({}, _Directives.defaultTags);
            break;
        }
        return res;
      }
      /**
       * @param onError - May be called even if the action was successful
       * @returns `true` on success
       */
      add(line, onError) {
        if (this.atNextDocument) {
          this.yaml = { explicit: _Directives.defaultYaml.explicit, version: "1.1" };
          this.tags = Object.assign({}, _Directives.defaultTags);
          this.atNextDocument = false;
        }
        const parts = line.trim().split(/[ \t]+/);
        const name = parts.shift();
        switch (name) {
          case "%TAG": {
            if (parts.length !== 2) {
              onError(0, "%TAG directive should contain exactly two parts");
              if (parts.length < 2)
                return false;
            }
            const [handle, prefix] = parts;
            this.tags[handle] = prefix;
            return true;
          }
          case "%YAML": {
            this.yaml.explicit = true;
            if (parts.length !== 1) {
              onError(0, "%YAML directive should contain exactly one part");
              return false;
            }
            const [version] = parts;
            if (version === "1.1" || version === "1.2") {
              this.yaml.version = version;
              return true;
            } else {
              const isValid = /^\d+\.\d+$/.test(version);
              onError(6, `Unsupported YAML version ${version}`, isValid);
              return false;
            }
          }
          default:
            onError(0, `Unknown directive ${name}`, true);
            return false;
        }
      }
      /**
       * Resolves a tag, matching handles to those defined in %TAG directives.
       *
       * @returns Resolved tag, which may also be the non-specific tag `'!'` or a
       *   `'!local'` tag, or `null` if unresolvable.
       */
      tagName(source, onError) {
        if (source === "!")
          return "!";
        if (source[0] !== "!") {
          onError(`Not a valid tag: ${source}`);
          return null;
        }
        if (source[1] === "<") {
          const verbatim = source.slice(2, -1);
          if (verbatim === "!" || verbatim === "!!") {
            onError(`Verbatim tags aren't resolved, so ${source} is invalid.`);
            return null;
          }
          if (source[source.length - 1] !== ">")
            onError("Verbatim tags must end with a >");
          return verbatim;
        }
        const [, handle, suffix] = source.match(/^(.*!)([^!]*)$/s);
        if (!suffix)
          onError(`The ${source} tag has no suffix`);
        const prefix = this.tags[handle];
        if (prefix) {
          try {
            return prefix + decodeURIComponent(suffix);
          } catch (error) {
            onError(String(error));
            return null;
          }
        }
        if (handle === "!")
          return source;
        onError(`Could not resolve tag: ${source}`);
        return null;
      }
      /**
       * Given a fully resolved tag, returns its printable string form,
       * taking into account current tag prefixes and defaults.
       */
      tagString(tag) {
        for (const [handle, prefix] of Object.entries(this.tags)) {
          if (tag.startsWith(prefix))
            return handle + escapeTagName(tag.substring(prefix.length));
        }
        return tag[0] === "!" ? tag : `!<${tag}>`;
      }
      toString(doc) {
        const lines = this.yaml.explicit ? [`%YAML ${this.yaml.version || "1.2"}`] : [];
        const tagEntries = Object.entries(this.tags);
        let tagNames;
        if (doc && tagEntries.length > 0 && identity.isNode(doc.contents)) {
          const tags = {};
          visit.visit(doc.contents, (_key, node) => {
            if (identity.isNode(node) && node.tag)
              tags[node.tag] = true;
          });
          tagNames = Object.keys(tags);
        } else
          tagNames = [];
        for (const [handle, prefix] of tagEntries) {
          if (handle === "!!" && prefix === "tag:yaml.org,2002:")
            continue;
          if (!doc || tagNames.some((tn) => tn.startsWith(prefix)))
            lines.push(`%TAG ${handle} ${prefix}`);
        }
        return lines.join("\n");
      }
    };
    Directives.defaultYaml = { explicit: false, version: "1.2" };
    Directives.defaultTags = { "!!": "tag:yaml.org,2002:" };
    exports.Directives = Directives;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/doc/anchors.js
var require_anchors = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/doc/anchors.js"(exports) {
    "use strict";
    var identity = require_identity();
    var visit = require_visit();
    function anchorIsValid(anchor) {
      if (/[\x00-\x19\s,[\]{}]/.test(anchor)) {
        const sa = JSON.stringify(anchor);
        const msg = `Anchor must not contain whitespace or control characters: ${sa}`;
        throw new Error(msg);
      }
      return true;
    }
    function anchorNames(root) {
      const anchors = /* @__PURE__ */ new Set();
      visit.visit(root, {
        Value(_key, node) {
          if (node.anchor)
            anchors.add(node.anchor);
        }
      });
      return anchors;
    }
    function findNewAnchor(prefix, exclude) {
      for (let i = 1; true; ++i) {
        const name = `${prefix}${i}`;
        if (!exclude.has(name))
          return name;
      }
    }
    function createNodeAnchors(doc, prefix) {
      const aliasObjects = [];
      const sourceObjects = /* @__PURE__ */ new Map();
      let prevAnchors = null;
      return {
        onAnchor: (source) => {
          aliasObjects.push(source);
          prevAnchors ?? (prevAnchors = anchorNames(doc));
          const anchor = findNewAnchor(prefix, prevAnchors);
          prevAnchors.add(anchor);
          return anchor;
        },
        /**
         * With circular references, the source node is only resolved after all
         * of its child nodes are. This is why anchors are set only after all of
         * the nodes have been created.
         */
        setAnchors: () => {
          for (const source of aliasObjects) {
            const ref = sourceObjects.get(source);
            if (typeof ref === "object" && ref.anchor && (identity.isScalar(ref.node) || identity.isCollection(ref.node))) {
              ref.node.anchor = ref.anchor;
            } else {
              const error = new Error("Failed to resolve repeated object (this should not happen)");
              error.source = source;
              throw error;
            }
          }
        },
        sourceObjects
      };
    }
    exports.anchorIsValid = anchorIsValid;
    exports.anchorNames = anchorNames;
    exports.createNodeAnchors = createNodeAnchors;
    exports.findNewAnchor = findNewAnchor;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/doc/applyReviver.js
var require_applyReviver = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/doc/applyReviver.js"(exports) {
    "use strict";
    function applyReviver(reviver, obj, key, val) {
      if (val && typeof val === "object") {
        if (Array.isArray(val)) {
          for (let i = 0, len = val.length; i < len; ++i) {
            const v0 = val[i];
            const v1 = applyReviver(reviver, val, String(i), v0);
            if (v1 === void 0)
              delete val[i];
            else if (v1 !== v0)
              val[i] = v1;
          }
        } else if (val instanceof Map) {
          for (const k of Array.from(val.keys())) {
            const v0 = val.get(k);
            const v1 = applyReviver(reviver, val, k, v0);
            if (v1 === void 0)
              val.delete(k);
            else if (v1 !== v0)
              val.set(k, v1);
          }
        } else if (val instanceof Set) {
          for (const v0 of Array.from(val)) {
            const v1 = applyReviver(reviver, val, v0, v0);
            if (v1 === void 0)
              val.delete(v0);
            else if (v1 !== v0) {
              val.delete(v0);
              val.add(v1);
            }
          }
        } else {
          for (const [k, v0] of Object.entries(val)) {
            const v1 = applyReviver(reviver, val, k, v0);
            if (v1 === void 0)
              delete val[k];
            else if (v1 !== v0)
              val[k] = v1;
          }
        }
      }
      return reviver.call(obj, key, val);
    }
    exports.applyReviver = applyReviver;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/toJS.js
var require_toJS = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/toJS.js"(exports) {
    "use strict";
    var identity = require_identity();
    function toJS(value, arg, ctx) {
      if (Array.isArray(value))
        return value.map((v, i) => toJS(v, String(i), ctx));
      if (value && typeof value.toJSON === "function") {
        if (!ctx || !identity.hasAnchor(value))
          return value.toJSON(arg, ctx);
        const data = { aliasCount: 0, count: 1, res: void 0 };
        ctx.anchors.set(value, data);
        ctx.onCreate = (res2) => {
          data.res = res2;
          delete ctx.onCreate;
        };
        const res = value.toJSON(arg, ctx);
        if (ctx.onCreate)
          ctx.onCreate(res);
        return res;
      }
      if (typeof value === "bigint" && !ctx?.keep)
        return Number(value);
      return value;
    }
    exports.toJS = toJS;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/Node.js
var require_Node = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/Node.js"(exports) {
    "use strict";
    var applyReviver = require_applyReviver();
    var identity = require_identity();
    var toJS = require_toJS();
    var NodeBase = class {
      constructor(type) {
        Object.defineProperty(this, identity.NODE_TYPE, { value: type });
      }
      /** Create a copy of this node.  */
      clone() {
        const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /** A plain JavaScript representation of this node. */
      toJS(doc, { mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
        if (!identity.isDocument(doc))
          throw new TypeError("A document argument is required");
        const ctx = {
          anchors: /* @__PURE__ */ new Map(),
          doc,
          keep: true,
          mapAsMap: mapAsMap === true,
          mapKeyWarned: false,
          maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
        };
        const res = toJS.toJS(this, "", ctx);
        if (typeof onAnchor === "function")
          for (const { count, res: res2 } of ctx.anchors.values())
            onAnchor(res2, count);
        return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
      }
    };
    exports.NodeBase = NodeBase;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/Alias.js
var require_Alias = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/Alias.js"(exports) {
    "use strict";
    var anchors = require_anchors();
    var visit = require_visit();
    var identity = require_identity();
    var Node = require_Node();
    var toJS = require_toJS();
    var Alias = class extends Node.NodeBase {
      constructor(source) {
        super(identity.ALIAS);
        this.source = source;
        Object.defineProperty(this, "tag", {
          set() {
            throw new Error("Alias nodes cannot have tags");
          }
        });
      }
      /**
       * Resolve the value of this alias within `doc`, finding the last
       * instance of the `source` anchor before this node.
       */
      resolve(doc, ctx) {
        if (ctx?.maxAliasCount === 0)
          throw new ReferenceError("Alias resolution is disabled");
        let nodes;
        if (ctx?.aliasResolveCache) {
          nodes = ctx.aliasResolveCache;
        } else {
          nodes = [];
          visit.visit(doc, {
            Node: (_key, node) => {
              if (identity.isAlias(node) || identity.hasAnchor(node))
                nodes.push(node);
            }
          });
          if (ctx)
            ctx.aliasResolveCache = nodes;
        }
        let found = void 0;
        for (const node of nodes) {
          if (node === this)
            break;
          if (node.anchor === this.source)
            found = node;
        }
        if (found && ctx) {
          const { anchors: anchors2, doc: doc2, maxAliasCount } = ctx;
          let data = anchors2.get(found);
          if (!data) {
            toJS.toJS(found, null, ctx);
            data = anchors2.get(found);
          }
          if (data?.res === void 0) {
            const msg = "This should not happen: Alias anchor was not resolved?";
            throw new ReferenceError(msg);
          }
          if (maxAliasCount >= 0) {
            data.count += 1;
            if (data.aliasCount === 0)
              data.aliasCount = getAliasCount(doc2, found, anchors2);
            if (data.count * data.aliasCount > maxAliasCount) {
              const msg = "Excessive alias count indicates a resource exhaustion attack";
              throw new ReferenceError(msg);
            }
          }
        }
        return found;
      }
      toJSON(_arg, ctx) {
        if (!ctx)
          return { source: this.source };
        const source = this.resolve(ctx.doc, ctx);
        if (!source) {
          const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
          throw new ReferenceError(msg);
        }
        return ctx.anchors.get(source).res;
      }
      toString(ctx, _onComment, _onChompKeep) {
        const src = `*${this.source}`;
        if (ctx) {
          anchors.anchorIsValid(this.source);
          if (ctx.options.verifyAliasOrder && !ctx.anchors.has(this.source)) {
            const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
            throw new Error(msg);
          }
          if (ctx.implicitKey)
            return `${src} `;
        }
        return src;
      }
    };
    function getAliasCount(doc, node, anchors2) {
      if (identity.isAlias(node)) {
        const source = node.resolve(doc);
        const anchor = anchors2 && source && anchors2.get(source);
        return anchor ? anchor.count * anchor.aliasCount : 0;
      } else if (identity.isCollection(node)) {
        let count = 0;
        for (const item of node.items) {
          const c = getAliasCount(doc, item, anchors2);
          if (c > count)
            count = c;
        }
        return count;
      } else if (identity.isPair(node)) {
        const kc = getAliasCount(doc, node.key, anchors2);
        const vc = getAliasCount(doc, node.value, anchors2);
        return Math.max(kc, vc);
      }
      return 1;
    }
    exports.Alias = Alias;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/Scalar.js
var require_Scalar = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/Scalar.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Node = require_Node();
    var toJS = require_toJS();
    var isScalarValue = (value) => !value || typeof value !== "function" && typeof value !== "object";
    var Scalar = class extends Node.NodeBase {
      constructor(value) {
        super(identity.SCALAR);
        this.value = value;
      }
      toJSON(arg, ctx) {
        return ctx?.keep ? this.value : toJS.toJS(this.value, arg, ctx);
      }
      toString() {
        return String(this.value);
      }
    };
    Scalar.BLOCK_FOLDED = "BLOCK_FOLDED";
    Scalar.BLOCK_LITERAL = "BLOCK_LITERAL";
    Scalar.PLAIN = "PLAIN";
    Scalar.QUOTE_DOUBLE = "QUOTE_DOUBLE";
    Scalar.QUOTE_SINGLE = "QUOTE_SINGLE";
    exports.Scalar = Scalar;
    exports.isScalarValue = isScalarValue;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/doc/createNode.js
var require_createNode = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/doc/createNode.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var identity = require_identity();
    var Scalar = require_Scalar();
    var defaultTagPrefix = "tag:yaml.org,2002:";
    function findTagObject(value, tagName, tags) {
      if (tagName) {
        const match = tags.filter((t) => t.tag === tagName);
        const tagObj = match.find((t) => !t.format) ?? match[0];
        if (!tagObj)
          throw new Error(`Tag ${tagName} not found`);
        return tagObj;
      }
      return tags.find((t) => t.identify?.(value) && !t.format);
    }
    function createNode(value, tagName, ctx) {
      if (identity.isDocument(value))
        value = value.contents;
      if (identity.isNode(value))
        return value;
      if (identity.isPair(value)) {
        const map = ctx.schema[identity.MAP].createNode?.(ctx.schema, null, ctx);
        map.items.push(value);
        return map;
      }
      if (value instanceof String || value instanceof Number || value instanceof Boolean || typeof BigInt !== "undefined" && value instanceof BigInt) {
        value = value.valueOf();
      }
      const { aliasDuplicateObjects, onAnchor, onTagObj, schema, sourceObjects } = ctx;
      let ref = void 0;
      if (aliasDuplicateObjects && value && typeof value === "object") {
        ref = sourceObjects.get(value);
        if (ref) {
          ref.anchor ?? (ref.anchor = onAnchor(value));
          return new Alias.Alias(ref.anchor);
        } else {
          ref = { anchor: null, node: null };
          sourceObjects.set(value, ref);
        }
      }
      if (tagName?.startsWith("!!"))
        tagName = defaultTagPrefix + tagName.slice(2);
      let tagObj = findTagObject(value, tagName, schema.tags);
      if (!tagObj) {
        if (value && typeof value.toJSON === "function") {
          value = value.toJSON();
        }
        if (!value || typeof value !== "object") {
          const node2 = new Scalar.Scalar(value);
          if (ref)
            ref.node = node2;
          return node2;
        }
        tagObj = value instanceof Map ? schema[identity.MAP] : Symbol.iterator in Object(value) ? schema[identity.SEQ] : schema[identity.MAP];
      }
      if (onTagObj) {
        onTagObj(tagObj);
        delete ctx.onTagObj;
      }
      const node = tagObj?.createNode ? tagObj.createNode(ctx.schema, value, ctx) : typeof tagObj?.nodeClass?.from === "function" ? tagObj.nodeClass.from(ctx.schema, value, ctx) : new Scalar.Scalar(value);
      if (tagName)
        node.tag = tagName;
      else if (!tagObj.default)
        node.tag = tagObj.tag;
      if (ref)
        ref.node = node;
      return node;
    }
    exports.createNode = createNode;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/Collection.js
var require_Collection = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/Collection.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var identity = require_identity();
    var Node = require_Node();
    function collectionFromPath(schema, path9, value) {
      let v = value;
      for (let i = path9.length - 1; i >= 0; --i) {
        const k = path9[i];
        if (typeof k === "number" && Number.isInteger(k) && k >= 0) {
          const a = [];
          a[k] = v;
          v = a;
        } else {
          v = /* @__PURE__ */ new Map([[k, v]]);
        }
      }
      return createNode.createNode(v, void 0, {
        aliasDuplicateObjects: false,
        keepUndefined: false,
        onAnchor: () => {
          throw new Error("This should not happen, please report a bug.");
        },
        schema,
        sourceObjects: /* @__PURE__ */ new Map()
      });
    }
    var isEmptyPath = (path9) => path9 == null || typeof path9 === "object" && !!path9[Symbol.iterator]().next().done;
    var Collection = class extends Node.NodeBase {
      constructor(type, schema) {
        super(type);
        Object.defineProperty(this, "schema", {
          value: schema,
          configurable: true,
          enumerable: false,
          writable: true
        });
      }
      /**
       * Create a copy of this collection.
       *
       * @param schema - If defined, overwrites the original's schema
       */
      clone(schema) {
        const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
        if (schema)
          copy.schema = schema;
        copy.items = copy.items.map((it) => identity.isNode(it) || identity.isPair(it) ? it.clone(schema) : it);
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /**
       * Adds a value to the collection. For `!!map` and `!!omap` the value must
       * be a Pair instance or a `{ key, value }` object, which may not have a key
       * that already exists in the map.
       */
      addIn(path9, value) {
        if (isEmptyPath(path9))
          this.add(value);
        else {
          const [key, ...rest] = path9;
          const node = this.get(key, true);
          if (identity.isCollection(node))
            node.addIn(rest, value);
          else if (node === void 0 && this.schema)
            this.set(key, collectionFromPath(this.schema, rest, value));
          else
            throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
        }
      }
      /**
       * Removes a value from the collection.
       * @returns `true` if the item was found and removed.
       */
      deleteIn(path9) {
        const [key, ...rest] = path9;
        if (rest.length === 0)
          return this.delete(key);
        const node = this.get(key, true);
        if (identity.isCollection(node))
          return node.deleteIn(rest);
        else
          throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
      }
      /**
       * Returns item at `key`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      getIn(path9, keepScalar) {
        const [key, ...rest] = path9;
        const node = this.get(key, true);
        if (rest.length === 0)
          return !keepScalar && identity.isScalar(node) ? node.value : node;
        else
          return identity.isCollection(node) ? node.getIn(rest, keepScalar) : void 0;
      }
      hasAllNullValues(allowScalar) {
        return this.items.every((node) => {
          if (!identity.isPair(node))
            return false;
          const n = node.value;
          return n == null || allowScalar && identity.isScalar(n) && n.value == null && !n.commentBefore && !n.comment && !n.tag;
        });
      }
      /**
       * Checks if the collection includes a value with the key `key`.
       */
      hasIn(path9) {
        const [key, ...rest] = path9;
        if (rest.length === 0)
          return this.has(key);
        const node = this.get(key, true);
        return identity.isCollection(node) ? node.hasIn(rest) : false;
      }
      /**
       * Sets a value in this collection. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      setIn(path9, value) {
        const [key, ...rest] = path9;
        if (rest.length === 0) {
          this.set(key, value);
        } else {
          const node = this.get(key, true);
          if (identity.isCollection(node))
            node.setIn(rest, value);
          else if (node === void 0 && this.schema)
            this.set(key, collectionFromPath(this.schema, rest, value));
          else
            throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
        }
      }
    };
    exports.Collection = Collection;
    exports.collectionFromPath = collectionFromPath;
    exports.isEmptyPath = isEmptyPath;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/stringifyComment.js
var require_stringifyComment = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/stringifyComment.js"(exports) {
    "use strict";
    var stringifyComment = (str) => str.replace(/^(?!$)(?: $)?/gm, "#");
    function indentComment(comment, indent) {
      if (/^\n+$/.test(comment))
        return comment.substring(1);
      return indent ? comment.replace(/^(?! *$)/gm, indent) : comment;
    }
    var lineComment = (str, indent, comment) => str.endsWith("\n") ? indentComment(comment, indent) : comment.includes("\n") ? "\n" + indentComment(comment, indent) : (str.endsWith(" ") ? "" : " ") + comment;
    exports.indentComment = indentComment;
    exports.lineComment = lineComment;
    exports.stringifyComment = stringifyComment;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/foldFlowLines.js
var require_foldFlowLines = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/foldFlowLines.js"(exports) {
    "use strict";
    var FOLD_FLOW = "flow";
    var FOLD_BLOCK = "block";
    var FOLD_QUOTED = "quoted";
    function foldFlowLines(text, indent, mode = "flow", { indentAtStart, lineWidth = 80, minContentWidth = 20, onFold, onOverflow } = {}) {
      if (!lineWidth || lineWidth < 0)
        return text;
      if (lineWidth < minContentWidth)
        minContentWidth = 0;
      const endStep = Math.max(1 + minContentWidth, 1 + lineWidth - indent.length);
      if (text.length <= endStep)
        return text;
      const folds = [];
      const escapedFolds = {};
      let end = lineWidth - indent.length;
      if (typeof indentAtStart === "number") {
        if (indentAtStart > lineWidth - Math.max(2, minContentWidth))
          folds.push(0);
        else
          end = lineWidth - indentAtStart;
      }
      let split = void 0;
      let prev = void 0;
      let overflow = false;
      let i = -1;
      let escStart = -1;
      let escEnd = -1;
      if (mode === FOLD_BLOCK) {
        i = consumeMoreIndentedLines(text, i, indent.length);
        if (i !== -1)
          end = i + endStep;
      }
      for (let ch; ch = text[i += 1]; ) {
        if (mode === FOLD_QUOTED && ch === "\\") {
          escStart = i;
          switch (text[i + 1]) {
            case "x":
              i += 3;
              break;
            case "u":
              i += 5;
              break;
            case "U":
              i += 9;
              break;
            default:
              i += 1;
          }
          escEnd = i;
        }
        if (ch === "\n") {
          if (mode === FOLD_BLOCK)
            i = consumeMoreIndentedLines(text, i, indent.length);
          end = i + indent.length + endStep;
          split = void 0;
        } else {
          if (ch === " " && prev && prev !== " " && prev !== "\n" && prev !== "	") {
            const next = text[i + 1];
            if (next && next !== " " && next !== "\n" && next !== "	")
              split = i;
          }
          if (i >= end) {
            if (split) {
              folds.push(split);
              end = split + endStep;
              split = void 0;
            } else if (mode === FOLD_QUOTED) {
              while (prev === " " || prev === "	") {
                prev = ch;
                ch = text[i += 1];
                overflow = true;
              }
              const j = i > escEnd + 1 ? i - 2 : escStart - 1;
              if (escapedFolds[j])
                return text;
              folds.push(j);
              escapedFolds[j] = true;
              end = j + endStep;
              split = void 0;
            } else {
              overflow = true;
            }
          }
        }
        prev = ch;
      }
      if (overflow && onOverflow)
        onOverflow();
      if (folds.length === 0)
        return text;
      if (onFold)
        onFold();
      let res = text.slice(0, folds[0]);
      for (let i2 = 0; i2 < folds.length; ++i2) {
        const fold = folds[i2];
        const end2 = folds[i2 + 1] || text.length;
        if (fold === 0)
          res = `
${indent}${text.slice(0, end2)}`;
        else {
          if (mode === FOLD_QUOTED && escapedFolds[fold])
            res += `${text[fold]}\\`;
          res += `
${indent}${text.slice(fold + 1, end2)}`;
        }
      }
      return res;
    }
    function consumeMoreIndentedLines(text, i, indent) {
      let end = i;
      let start = i + 1;
      let ch = text[start];
      while (ch === " " || ch === "	") {
        if (i < start + indent) {
          ch = text[++i];
        } else {
          do {
            ch = text[++i];
          } while (ch && ch !== "\n");
          end = i;
          start = i + 1;
          ch = text[start];
        }
      }
      return end;
    }
    exports.FOLD_BLOCK = FOLD_BLOCK;
    exports.FOLD_FLOW = FOLD_FLOW;
    exports.FOLD_QUOTED = FOLD_QUOTED;
    exports.foldFlowLines = foldFlowLines;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/stringifyString.js
var require_stringifyString = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/stringifyString.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var foldFlowLines = require_foldFlowLines();
    var getFoldOptions = (ctx, isBlock) => ({
      indentAtStart: isBlock ? ctx.indent.length : ctx.indentAtStart,
      lineWidth: ctx.options.lineWidth,
      minContentWidth: ctx.options.minContentWidth
    });
    var containsDocumentMarker = (str) => /^(%|---|\.\.\.)/m.test(str);
    function lineLengthOverLimit(str, lineWidth, indentLength) {
      if (!lineWidth || lineWidth < 0)
        return false;
      const limit = lineWidth - indentLength;
      const strLen = str.length;
      if (strLen <= limit)
        return false;
      for (let i = 0, start = 0; i < strLen; ++i) {
        if (str[i] === "\n") {
          if (i - start > limit)
            return true;
          start = i + 1;
          if (strLen - start <= limit)
            return false;
        }
      }
      return true;
    }
    function doubleQuotedString(value, ctx) {
      const json = JSON.stringify(value);
      if (ctx.options.doubleQuotedAsJSON)
        return json;
      const { implicitKey } = ctx;
      const minMultiLineLength = ctx.options.doubleQuotedMinMultiLineLength;
      const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
      let str = "";
      let start = 0;
      for (let i = 0, ch = json[i]; ch; ch = json[++i]) {
        if (ch === " " && json[i + 1] === "\\" && json[i + 2] === "n") {
          str += json.slice(start, i) + "\\ ";
          i += 1;
          start = i;
          ch = "\\";
        }
        if (ch === "\\")
          switch (json[i + 1]) {
            case "u":
              {
                str += json.slice(start, i);
                const code = json.substr(i + 2, 4);
                switch (code) {
                  case "0000":
                    str += "\\0";
                    break;
                  case "0007":
                    str += "\\a";
                    break;
                  case "000b":
                    str += "\\v";
                    break;
                  case "001b":
                    str += "\\e";
                    break;
                  case "0085":
                    str += "\\N";
                    break;
                  case "00a0":
                    str += "\\_";
                    break;
                  case "2028":
                    str += "\\L";
                    break;
                  case "2029":
                    str += "\\P";
                    break;
                  default:
                    if (code.substr(0, 2) === "00")
                      str += "\\x" + code.substr(2);
                    else
                      str += json.substr(i, 6);
                }
                i += 5;
                start = i + 1;
              }
              break;
            case "n":
              if (implicitKey || json[i + 2] === '"' || json.length < minMultiLineLength) {
                i += 1;
              } else {
                str += json.slice(start, i) + "\n\n";
                while (json[i + 2] === "\\" && json[i + 3] === "n" && json[i + 4] !== '"') {
                  str += "\n";
                  i += 2;
                }
                str += indent;
                if (json[i + 2] === " ")
                  str += "\\";
                i += 1;
                start = i + 1;
              }
              break;
            default:
              i += 1;
          }
      }
      str = start ? str + json.slice(start) : json;
      return implicitKey ? str : foldFlowLines.foldFlowLines(str, indent, foldFlowLines.FOLD_QUOTED, getFoldOptions(ctx, false));
    }
    function singleQuotedString(value, ctx) {
      if (ctx.options.singleQuote === false || ctx.implicitKey && value.includes("\n") || /[ \t]\n|\n[ \t]/.test(value))
        return doubleQuotedString(value, ctx);
      const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
      const res = "'" + value.replace(/'/g, "''").replace(/\n+/g, `$&
${indent}`) + "'";
      return ctx.implicitKey ? res : foldFlowLines.foldFlowLines(res, indent, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
    }
    function quotedString(value, ctx) {
      const { singleQuote } = ctx.options;
      let qs;
      if (singleQuote === false)
        qs = doubleQuotedString;
      else {
        const hasDouble = value.includes('"');
        const hasSingle = value.includes("'");
        if (hasDouble && !hasSingle)
          qs = singleQuotedString;
        else if (hasSingle && !hasDouble)
          qs = doubleQuotedString;
        else
          qs = singleQuote ? singleQuotedString : doubleQuotedString;
      }
      return qs(value, ctx);
    }
    var blockEndNewlines;
    try {
      blockEndNewlines = new RegExp("(^|(?<!\n))\n+(?!\n|$)", "g");
    } catch {
      blockEndNewlines = /\n+(?!\n|$)/g;
    }
    function blockString({ comment, type, value }, ctx, onComment, onChompKeep) {
      const { blockQuote, commentString, lineWidth } = ctx.options;
      if (!blockQuote || /\n[\t ]+$/.test(value)) {
        return quotedString(value, ctx);
      }
      const indent = ctx.indent || (ctx.forceBlockIndent || containsDocumentMarker(value) ? "  " : "");
      const literal = blockQuote === "literal" ? true : blockQuote === "folded" || type === Scalar.Scalar.BLOCK_FOLDED ? false : type === Scalar.Scalar.BLOCK_LITERAL ? true : !lineLengthOverLimit(value, lineWidth, indent.length);
      if (!value)
        return literal ? "|\n" : ">\n";
      let chomp;
      let endStart;
      for (endStart = value.length; endStart > 0; --endStart) {
        const ch = value[endStart - 1];
        if (ch !== "\n" && ch !== "	" && ch !== " ")
          break;
      }
      let end = value.substring(endStart);
      const endNlPos = end.indexOf("\n");
      if (endNlPos === -1) {
        chomp = "-";
      } else if (value === end || endNlPos !== end.length - 1) {
        chomp = "+";
        if (onChompKeep)
          onChompKeep();
      } else {
        chomp = "";
      }
      if (end) {
        value = value.slice(0, -end.length);
        if (end[end.length - 1] === "\n")
          end = end.slice(0, -1);
        end = end.replace(blockEndNewlines, `$&${indent}`);
      }
      let startWithSpace = false;
      let startEnd;
      let startNlPos = -1;
      for (startEnd = 0; startEnd < value.length; ++startEnd) {
        const ch = value[startEnd];
        if (ch === " ")
          startWithSpace = true;
        else if (ch === "\n")
          startNlPos = startEnd;
        else
          break;
      }
      let start = value.substring(0, startNlPos < startEnd ? startNlPos + 1 : startEnd);
      if (start) {
        value = value.substring(start.length);
        start = start.replace(/\n+/g, `$&${indent}`);
      }
      const indentSize = indent ? "2" : "1";
      let header = (startWithSpace ? indentSize : "") + chomp;
      if (comment) {
        header += " " + commentString(comment.replace(/ ?[\r\n]+/g, " "));
        if (onComment)
          onComment();
      }
      if (!literal) {
        const foldedValue = value.replace(/\n+/g, "\n$&").replace(/(?:^|\n)([\t ].*)(?:([\n\t ]*)\n(?![\n\t ]))?/g, "$1$2").replace(/\n+/g, `$&${indent}`);
        let literalFallback = false;
        const foldOptions = getFoldOptions(ctx, true);
        if (blockQuote !== "folded" && type !== Scalar.Scalar.BLOCK_FOLDED) {
          foldOptions.onOverflow = () => {
            literalFallback = true;
          };
        }
        const body = foldFlowLines.foldFlowLines(`${start}${foldedValue}${end}`, indent, foldFlowLines.FOLD_BLOCK, foldOptions);
        if (!literalFallback)
          return `>${header}
${indent}${body}`;
      }
      value = value.replace(/\n+/g, `$&${indent}`);
      return `|${header}
${indent}${start}${value}${end}`;
    }
    function plainString(item, ctx, onComment, onChompKeep) {
      const { type, value } = item;
      const { actualString, implicitKey, indent, indentStep, inFlow } = ctx;
      if (implicitKey && value.includes("\n") || inFlow && /[[\]{},]/.test(value)) {
        return quotedString(value, ctx);
      }
      if (/^[\n\t ,[\]{}#&*!|>'"%@`]|^[?-]$|^[?-][ \t]|[\n:][ \t]|[ \t]\n|[\n\t ]#|[\n\t :]$/.test(value)) {
        return implicitKey || inFlow || !value.includes("\n") ? quotedString(value, ctx) : blockString(item, ctx, onComment, onChompKeep);
      }
      if (!implicitKey && !inFlow && type !== Scalar.Scalar.PLAIN && value.includes("\n")) {
        return blockString(item, ctx, onComment, onChompKeep);
      }
      if (containsDocumentMarker(value)) {
        if (indent === "") {
          ctx.forceBlockIndent = true;
          return blockString(item, ctx, onComment, onChompKeep);
        } else if (implicitKey && indent === indentStep) {
          return quotedString(value, ctx);
        }
      }
      const str = value.replace(/\n+/g, `$&
${indent}`);
      if (actualString) {
        const test = (tag) => tag.default && tag.tag !== "tag:yaml.org,2002:str" && tag.test?.test(str);
        const { compat, tags } = ctx.doc.schema;
        if (tags.some(test) || compat?.some(test))
          return quotedString(value, ctx);
      }
      return implicitKey ? str : foldFlowLines.foldFlowLines(str, indent, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
    }
    function stringifyString(item, ctx, onComment, onChompKeep) {
      const { implicitKey, inFlow } = ctx;
      const ss = typeof item.value === "string" ? item : Object.assign({}, item, { value: String(item.value) });
      let { type } = item;
      if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
        if (/[\x00-\x08\x0b-\x1f\x7f-\x9f\u{D800}-\u{DFFF}]/u.test(ss.value))
          type = Scalar.Scalar.QUOTE_DOUBLE;
      }
      const _stringify = (_type) => {
        switch (_type) {
          case Scalar.Scalar.BLOCK_FOLDED:
          case Scalar.Scalar.BLOCK_LITERAL:
            return implicitKey || inFlow ? quotedString(ss.value, ctx) : blockString(ss, ctx, onComment, onChompKeep);
          case Scalar.Scalar.QUOTE_DOUBLE:
            return doubleQuotedString(ss.value, ctx);
          case Scalar.Scalar.QUOTE_SINGLE:
            return singleQuotedString(ss.value, ctx);
          case Scalar.Scalar.PLAIN:
            return plainString(ss, ctx, onComment, onChompKeep);
          default:
            return null;
        }
      };
      let res = _stringify(type);
      if (res === null) {
        const { defaultKeyType, defaultStringType } = ctx.options;
        const t = implicitKey && defaultKeyType || defaultStringType;
        res = _stringify(t);
        if (res === null)
          throw new Error(`Unsupported default string type ${t}`);
      }
      return res;
    }
    exports.stringifyString = stringifyString;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/stringify.js
var require_stringify = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/stringify.js"(exports) {
    "use strict";
    var anchors = require_anchors();
    var identity = require_identity();
    var stringifyComment = require_stringifyComment();
    var stringifyString = require_stringifyString();
    function createStringifyContext(doc, options) {
      const opt = Object.assign({
        blockQuote: true,
        commentString: stringifyComment.stringifyComment,
        defaultKeyType: null,
        defaultStringType: "PLAIN",
        directives: null,
        doubleQuotedAsJSON: false,
        doubleQuotedMinMultiLineLength: 40,
        falseStr: "false",
        flowCollectionPadding: true,
        indentSeq: true,
        lineWidth: 80,
        minContentWidth: 20,
        nullStr: "null",
        simpleKeys: false,
        singleQuote: null,
        trailingComma: false,
        trueStr: "true",
        verifyAliasOrder: true
      }, doc.schema.toStringOptions, options);
      let inFlow;
      switch (opt.collectionStyle) {
        case "block":
          inFlow = false;
          break;
        case "flow":
          inFlow = true;
          break;
        default:
          inFlow = null;
      }
      return {
        anchors: /* @__PURE__ */ new Set(),
        doc,
        flowCollectionPadding: opt.flowCollectionPadding ? " " : "",
        indent: "",
        indentStep: typeof opt.indent === "number" ? " ".repeat(opt.indent) : "  ",
        inFlow,
        options: opt
      };
    }
    function getTagObject(tags, item) {
      if (item.tag) {
        const match = tags.filter((t) => t.tag === item.tag);
        if (match.length > 0)
          return match.find((t) => t.format === item.format) ?? match[0];
      }
      let tagObj = void 0;
      let obj;
      if (identity.isScalar(item)) {
        obj = item.value;
        let match = tags.filter((t) => t.identify?.(obj));
        if (match.length > 1) {
          const testMatch = match.filter((t) => t.test);
          if (testMatch.length > 0)
            match = testMatch;
        }
        tagObj = match.find((t) => t.format === item.format) ?? match.find((t) => !t.format);
      } else {
        obj = item;
        tagObj = tags.find((t) => t.nodeClass && obj instanceof t.nodeClass);
      }
      if (!tagObj) {
        const name = obj?.constructor?.name ?? (obj === null ? "null" : typeof obj);
        throw new Error(`Tag not resolved for ${name} value`);
      }
      return tagObj;
    }
    function stringifyProps(node, tagObj, { anchors: anchors$1, doc }) {
      if (!doc.directives)
        return "";
      const props = [];
      const anchor = (identity.isScalar(node) || identity.isCollection(node)) && node.anchor;
      if (anchor && anchors.anchorIsValid(anchor)) {
        anchors$1.add(anchor);
        props.push(`&${anchor}`);
      }
      const tag = node.tag ?? (tagObj.default ? null : tagObj.tag);
      if (tag)
        props.push(doc.directives.tagString(tag));
      return props.join(" ");
    }
    function stringify(item, ctx, onComment, onChompKeep) {
      if (identity.isPair(item))
        return item.toString(ctx, onComment, onChompKeep);
      if (identity.isAlias(item)) {
        if (ctx.doc.directives)
          return item.toString(ctx);
        if (ctx.resolvedAliases?.has(item)) {
          throw new TypeError(`Cannot stringify circular structure without alias nodes`);
        } else {
          if (ctx.resolvedAliases)
            ctx.resolvedAliases.add(item);
          else
            ctx.resolvedAliases = /* @__PURE__ */ new Set([item]);
          item = item.resolve(ctx.doc);
        }
      }
      let tagObj = void 0;
      const node = identity.isNode(item) ? item : ctx.doc.createNode(item, { onTagObj: (o) => tagObj = o });
      tagObj ?? (tagObj = getTagObject(ctx.doc.schema.tags, node));
      const props = stringifyProps(node, tagObj, ctx);
      if (props.length > 0)
        ctx.indentAtStart = (ctx.indentAtStart ?? 0) + props.length + 1;
      const str = typeof tagObj.stringify === "function" ? tagObj.stringify(node, ctx, onComment, onChompKeep) : identity.isScalar(node) ? stringifyString.stringifyString(node, ctx, onComment, onChompKeep) : node.toString(ctx, onComment, onChompKeep);
      if (!props)
        return str;
      return identity.isScalar(node) || str[0] === "{" || str[0] === "[" ? `${props} ${str}` : `${props}
${ctx.indent}${str}`;
    }
    exports.createStringifyContext = createStringifyContext;
    exports.stringify = stringify;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/stringifyPair.js
var require_stringifyPair = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/stringifyPair.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var stringify = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyPair({ key, value }, ctx, onComment, onChompKeep) {
      const { allNullValues, doc, indent, indentStep, options: { commentString, indentSeq, simpleKeys } } = ctx;
      let keyComment = identity.isNode(key) && key.comment || null;
      if (simpleKeys) {
        if (keyComment) {
          throw new Error("With simple keys, key nodes cannot have comments");
        }
        if (identity.isCollection(key) || !identity.isNode(key) && typeof key === "object") {
          const msg = "With simple keys, collection cannot be used as a key value";
          throw new Error(msg);
        }
      }
      let explicitKey = !simpleKeys && (!key || keyComment && value == null && !ctx.inFlow || identity.isCollection(key) || (identity.isScalar(key) ? key.type === Scalar.Scalar.BLOCK_FOLDED || key.type === Scalar.Scalar.BLOCK_LITERAL : typeof key === "object"));
      ctx = Object.assign({}, ctx, {
        allNullValues: false,
        implicitKey: !explicitKey && (simpleKeys || !allNullValues),
        indent: indent + indentStep
      });
      let keyCommentDone = false;
      let chompKeep = false;
      let str = stringify.stringify(key, ctx, () => keyCommentDone = true, () => chompKeep = true);
      if (!explicitKey && !ctx.inFlow && str.length > 1024) {
        if (simpleKeys)
          throw new Error("With simple keys, single line scalar must not span more than 1024 characters");
        explicitKey = true;
      }
      if (ctx.inFlow) {
        if (allNullValues || value == null) {
          if (keyCommentDone && onComment)
            onComment();
          return str === "" ? "?" : explicitKey ? `? ${str}` : str;
        }
      } else if (allNullValues && !simpleKeys || value == null && explicitKey) {
        str = `? ${str}`;
        if (keyComment && !keyCommentDone) {
          str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
        } else if (chompKeep && onChompKeep)
          onChompKeep();
        return str;
      }
      if (keyCommentDone)
        keyComment = null;
      if (explicitKey) {
        if (keyComment)
          str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
        str = `? ${str}
${indent}:`;
      } else {
        str = `${str}:`;
        if (keyComment)
          str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
      }
      let vsb, vcb, valueComment;
      if (identity.isNode(value)) {
        vsb = !!value.spaceBefore;
        vcb = value.commentBefore;
        valueComment = value.comment;
      } else {
        vsb = false;
        vcb = null;
        valueComment = null;
        if (value && typeof value === "object")
          value = doc.createNode(value);
      }
      ctx.implicitKey = false;
      if (!explicitKey && !keyComment && identity.isScalar(value))
        ctx.indentAtStart = str.length + 1;
      chompKeep = false;
      if (!indentSeq && indentStep.length >= 2 && !ctx.inFlow && !explicitKey && identity.isSeq(value) && !value.flow && !value.tag && !value.anchor) {
        ctx.indent = ctx.indent.substring(2);
      }
      let valueCommentDone = false;
      const valueStr = stringify.stringify(value, ctx, () => valueCommentDone = true, () => chompKeep = true);
      let ws = " ";
      if (keyComment || vsb || vcb) {
        ws = vsb ? "\n" : "";
        if (vcb) {
          const cs = commentString(vcb);
          ws += `
${stringifyComment.indentComment(cs, ctx.indent)}`;
        }
        if (valueStr === "" && !ctx.inFlow) {
          if (ws === "\n" && valueComment)
            ws = "\n\n";
        } else {
          ws += `
${ctx.indent}`;
        }
      } else if (!explicitKey && identity.isCollection(value)) {
        const vs0 = valueStr[0];
        const nl0 = valueStr.indexOf("\n");
        const hasNewline = nl0 !== -1;
        const flow = ctx.inFlow ?? value.flow ?? value.items.length === 0;
        if (hasNewline || !flow) {
          let hasPropsLine = false;
          if (hasNewline && (vs0 === "&" || vs0 === "!")) {
            let sp0 = valueStr.indexOf(" ");
            if (vs0 === "&" && sp0 !== -1 && sp0 < nl0 && valueStr[sp0 + 1] === "!") {
              sp0 = valueStr.indexOf(" ", sp0 + 1);
            }
            if (sp0 === -1 || nl0 < sp0)
              hasPropsLine = true;
          }
          if (!hasPropsLine)
            ws = `
${ctx.indent}`;
        }
      } else if (valueStr === "" || valueStr[0] === "\n") {
        ws = "";
      }
      str += ws + valueStr;
      if (ctx.inFlow) {
        if (valueCommentDone && onComment)
          onComment();
      } else if (valueComment && !valueCommentDone) {
        str += stringifyComment.lineComment(str, ctx.indent, commentString(valueComment));
      } else if (chompKeep && onChompKeep) {
        onChompKeep();
      }
      return str;
    }
    exports.stringifyPair = stringifyPair;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/log.js
var require_log = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/log.js"(exports) {
    "use strict";
    var node_process = __require("process");
    function debug(logLevel, ...messages) {
      if (logLevel === "debug")
        console.log(...messages);
    }
    function warn(logLevel, warning) {
      if (logLevel === "debug" || logLevel === "warn") {
        if (typeof node_process.emitWarning === "function")
          node_process.emitWarning(warning);
        else
          console.warn(warning);
      }
    }
    exports.debug = debug;
    exports.warn = warn;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/merge.js
var require_merge = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/merge.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var MERGE_KEY = "<<";
    var merge = {
      identify: (value) => value === MERGE_KEY || typeof value === "symbol" && value.description === MERGE_KEY,
      default: "key",
      tag: "tag:yaml.org,2002:merge",
      test: /^<<$/,
      resolve: () => Object.assign(new Scalar.Scalar(Symbol(MERGE_KEY)), {
        addToJSMap: addMergeToJSMap
      }),
      stringify: () => MERGE_KEY
    };
    var isMergeKey = (ctx, key) => (merge.identify(key) || identity.isScalar(key) && (!key.type || key.type === Scalar.Scalar.PLAIN) && merge.identify(key.value)) && ctx?.doc.schema.tags.some((tag) => tag.tag === merge.tag && tag.default);
    function addMergeToJSMap(ctx, map, value) {
      const source = resolveAliasValue(ctx, value);
      if (identity.isSeq(source))
        for (const it of source.items)
          mergeValue(ctx, map, it);
      else if (Array.isArray(source))
        for (const it of source)
          mergeValue(ctx, map, it);
      else
        mergeValue(ctx, map, source);
    }
    function mergeValue(ctx, map, value) {
      const source = resolveAliasValue(ctx, value);
      if (!identity.isMap(source))
        throw new Error("Merge sources must be maps or map aliases");
      const srcMap = source.toJSON(null, ctx, Map);
      for (const [key, value2] of srcMap) {
        if (map instanceof Map) {
          if (!map.has(key))
            map.set(key, value2);
        } else if (map instanceof Set) {
          map.add(key);
        } else if (!Object.prototype.hasOwnProperty.call(map, key)) {
          Object.defineProperty(map, key, {
            value: value2,
            writable: true,
            enumerable: true,
            configurable: true
          });
        }
      }
      return map;
    }
    function resolveAliasValue(ctx, value) {
      return ctx && identity.isAlias(value) ? value.resolve(ctx.doc, ctx) : value;
    }
    exports.addMergeToJSMap = addMergeToJSMap;
    exports.isMergeKey = isMergeKey;
    exports.merge = merge;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/addPairToJSMap.js
var require_addPairToJSMap = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/addPairToJSMap.js"(exports) {
    "use strict";
    var log = require_log();
    var merge = require_merge();
    var stringify = require_stringify();
    var identity = require_identity();
    var toJS = require_toJS();
    function addPairToJSMap(ctx, map, { key, value }) {
      if (identity.isNode(key) && key.addToJSMap)
        key.addToJSMap(ctx, map, value);
      else if (merge.isMergeKey(ctx, key))
        merge.addMergeToJSMap(ctx, map, value);
      else {
        const jsKey = toJS.toJS(key, "", ctx);
        if (map instanceof Map) {
          map.set(jsKey, toJS.toJS(value, jsKey, ctx));
        } else if (map instanceof Set) {
          map.add(jsKey);
        } else {
          const stringKey = stringifyKey(key, jsKey, ctx);
          const jsValue = toJS.toJS(value, stringKey, ctx);
          if (stringKey in map)
            Object.defineProperty(map, stringKey, {
              value: jsValue,
              writable: true,
              enumerable: true,
              configurable: true
            });
          else
            map[stringKey] = jsValue;
        }
      }
      return map;
    }
    function stringifyKey(key, jsKey, ctx) {
      if (jsKey === null)
        return "";
      if (typeof jsKey !== "object")
        return String(jsKey);
      if (identity.isNode(key) && ctx?.doc) {
        const strCtx = stringify.createStringifyContext(ctx.doc, {});
        strCtx.anchors = /* @__PURE__ */ new Set();
        for (const node of ctx.anchors.keys())
          strCtx.anchors.add(node.anchor);
        strCtx.inFlow = true;
        strCtx.inStringifyKey = true;
        const strKey = key.toString(strCtx);
        if (!ctx.mapKeyWarned) {
          let jsonStr = JSON.stringify(strKey);
          if (jsonStr.length > 40)
            jsonStr = jsonStr.substring(0, 36) + '..."';
          log.warn(ctx.doc.options.logLevel, `Keys with collection values will be stringified due to JS Object restrictions: ${jsonStr}. Set mapAsMap: true to use object keys.`);
          ctx.mapKeyWarned = true;
        }
        return strKey;
      }
      return JSON.stringify(jsKey);
    }
    exports.addPairToJSMap = addPairToJSMap;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/Pair.js
var require_Pair = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/Pair.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var stringifyPair = require_stringifyPair();
    var addPairToJSMap = require_addPairToJSMap();
    var identity = require_identity();
    function createPair(key, value, ctx) {
      const k = createNode.createNode(key, void 0, ctx);
      const v = createNode.createNode(value, void 0, ctx);
      return new Pair(k, v);
    }
    var Pair = class _Pair {
      constructor(key, value = null) {
        Object.defineProperty(this, identity.NODE_TYPE, { value: identity.PAIR });
        this.key = key;
        this.value = value;
      }
      clone(schema) {
        let { key, value } = this;
        if (identity.isNode(key))
          key = key.clone(schema);
        if (identity.isNode(value))
          value = value.clone(schema);
        return new _Pair(key, value);
      }
      toJSON(_, ctx) {
        const pair = ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
        return addPairToJSMap.addPairToJSMap(ctx, pair, this);
      }
      toString(ctx, onComment, onChompKeep) {
        return ctx?.doc ? stringifyPair.stringifyPair(this, ctx, onComment, onChompKeep) : JSON.stringify(this);
      }
    };
    exports.Pair = Pair;
    exports.createPair = createPair;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/stringifyCollection.js
var require_stringifyCollection = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/stringifyCollection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var stringify = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyCollection(collection, ctx, options) {
      const flow = ctx.inFlow ?? collection.flow;
      const stringify2 = flow ? stringifyFlowCollection : stringifyBlockCollection;
      return stringify2(collection, ctx, options);
    }
    function stringifyBlockCollection({ comment, items }, ctx, { blockItemPrefix, flowChars, itemIndent, onChompKeep, onComment }) {
      const { indent, options: { commentString } } = ctx;
      const itemCtx = Object.assign({}, ctx, { indent: itemIndent, type: null });
      let chompKeep = false;
      const lines = [];
      for (let i = 0; i < items.length; ++i) {
        const item = items[i];
        let comment2 = null;
        if (identity.isNode(item)) {
          if (!chompKeep && item.spaceBefore)
            lines.push("");
          addCommentBefore(ctx, lines, item.commentBefore, chompKeep);
          if (item.comment)
            comment2 = item.comment;
        } else if (identity.isPair(item)) {
          const ik = identity.isNode(item.key) ? item.key : null;
          if (ik) {
            if (!chompKeep && ik.spaceBefore)
              lines.push("");
            addCommentBefore(ctx, lines, ik.commentBefore, chompKeep);
          }
        }
        chompKeep = false;
        let str2 = stringify.stringify(item, itemCtx, () => comment2 = null, () => chompKeep = true);
        if (comment2)
          str2 += stringifyComment.lineComment(str2, itemIndent, commentString(comment2));
        if (chompKeep && comment2)
          chompKeep = false;
        lines.push(blockItemPrefix + str2);
      }
      let str;
      if (lines.length === 0) {
        str = flowChars.start + flowChars.end;
      } else {
        str = lines[0];
        for (let i = 1; i < lines.length; ++i) {
          const line = lines[i];
          str += line ? `
${indent}${line}` : "\n";
        }
      }
      if (comment) {
        str += "\n" + stringifyComment.indentComment(commentString(comment), indent);
        if (onComment)
          onComment();
      } else if (chompKeep && onChompKeep)
        onChompKeep();
      return str;
    }
    function stringifyFlowCollection({ items }, ctx, { flowChars, itemIndent }) {
      const { indent, indentStep, flowCollectionPadding: fcPadding, options: { commentString } } = ctx;
      itemIndent += indentStep;
      const itemCtx = Object.assign({}, ctx, {
        indent: itemIndent,
        inFlow: true,
        type: null
      });
      let reqNewline = false;
      let linesAtValue = 0;
      const lines = [];
      for (let i = 0; i < items.length; ++i) {
        const item = items[i];
        let comment = null;
        if (identity.isNode(item)) {
          if (item.spaceBefore)
            lines.push("");
          addCommentBefore(ctx, lines, item.commentBefore, false);
          if (item.comment)
            comment = item.comment;
        } else if (identity.isPair(item)) {
          const ik = identity.isNode(item.key) ? item.key : null;
          if (ik) {
            if (ik.spaceBefore)
              lines.push("");
            addCommentBefore(ctx, lines, ik.commentBefore, false);
            if (ik.comment)
              reqNewline = true;
          }
          const iv = identity.isNode(item.value) ? item.value : null;
          if (iv) {
            if (iv.comment)
              comment = iv.comment;
            if (iv.commentBefore)
              reqNewline = true;
          } else if (item.value == null && ik?.comment) {
            comment = ik.comment;
          }
        }
        if (comment)
          reqNewline = true;
        let str = stringify.stringify(item, itemCtx, () => comment = null);
        reqNewline || (reqNewline = lines.length > linesAtValue || str.includes("\n"));
        if (i < items.length - 1) {
          str += ",";
        } else if (ctx.options.trailingComma) {
          if (ctx.options.lineWidth > 0) {
            reqNewline || (reqNewline = lines.reduce((sum, line) => sum + line.length + 2, 2) + (str.length + 2) > ctx.options.lineWidth);
          }
          if (reqNewline) {
            str += ",";
          }
        }
        if (comment)
          str += stringifyComment.lineComment(str, itemIndent, commentString(comment));
        lines.push(str);
        linesAtValue = lines.length;
      }
      const { start, end } = flowChars;
      if (lines.length === 0) {
        return start + end;
      } else {
        if (!reqNewline) {
          const len = lines.reduce((sum, line) => sum + line.length + 2, 2);
          reqNewline = ctx.options.lineWidth > 0 && len > ctx.options.lineWidth;
        }
        if (reqNewline) {
          let str = start;
          for (const line of lines)
            str += line ? `
${indentStep}${indent}${line}` : "\n";
          return `${str}
${indent}${end}`;
        } else {
          return `${start}${fcPadding}${lines.join(" ")}${fcPadding}${end}`;
        }
      }
    }
    function addCommentBefore({ indent, options: { commentString } }, lines, comment, chompKeep) {
      if (comment && chompKeep)
        comment = comment.replace(/^\n+/, "");
      if (comment) {
        const ic = stringifyComment.indentComment(commentString(comment), indent);
        lines.push(ic.trimStart());
      }
    }
    exports.stringifyCollection = stringifyCollection;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/YAMLMap.js
var require_YAMLMap = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/YAMLMap.js"(exports) {
    "use strict";
    var stringifyCollection = require_stringifyCollection();
    var addPairToJSMap = require_addPairToJSMap();
    var Collection = require_Collection();
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    function findPair(items, key) {
      const k = identity.isScalar(key) ? key.value : key;
      for (const it of items) {
        if (identity.isPair(it)) {
          if (it.key === key || it.key === k)
            return it;
          if (identity.isScalar(it.key) && it.key.value === k)
            return it;
        }
      }
      return void 0;
    }
    var YAMLMap = class extends Collection.Collection {
      static get tagName() {
        return "tag:yaml.org,2002:map";
      }
      constructor(schema) {
        super(identity.MAP, schema);
        this.items = [];
      }
      /**
       * A generic collection parsing method that can be extended
       * to other node classes that inherit from YAMLMap
       */
      static from(schema, obj, ctx) {
        const { keepUndefined, replacer } = ctx;
        const map = new this(schema);
        const add = (key, value) => {
          if (typeof replacer === "function")
            value = replacer.call(obj, key, value);
          else if (Array.isArray(replacer) && !replacer.includes(key))
            return;
          if (value !== void 0 || keepUndefined)
            map.items.push(Pair.createPair(key, value, ctx));
        };
        if (obj instanceof Map) {
          for (const [key, value] of obj)
            add(key, value);
        } else if (obj && typeof obj === "object") {
          for (const key of Object.keys(obj))
            add(key, obj[key]);
        }
        if (typeof schema.sortMapEntries === "function") {
          map.items.sort(schema.sortMapEntries);
        }
        return map;
      }
      /**
       * Adds a value to the collection.
       *
       * @param overwrite - If not set `true`, using a key that is already in the
       *   collection will throw. Otherwise, overwrites the previous value.
       */
      add(pair, overwrite) {
        let _pair;
        if (identity.isPair(pair))
          _pair = pair;
        else if (!pair || typeof pair !== "object" || !("key" in pair)) {
          _pair = new Pair.Pair(pair, pair?.value);
        } else
          _pair = new Pair.Pair(pair.key, pair.value);
        const prev = findPair(this.items, _pair.key);
        const sortEntries = this.schema?.sortMapEntries;
        if (prev) {
          if (!overwrite)
            throw new Error(`Key ${_pair.key} already set`);
          if (identity.isScalar(prev.value) && Scalar.isScalarValue(_pair.value))
            prev.value.value = _pair.value;
          else
            prev.value = _pair.value;
        } else if (sortEntries) {
          const i = this.items.findIndex((item) => sortEntries(_pair, item) < 0);
          if (i === -1)
            this.items.push(_pair);
          else
            this.items.splice(i, 0, _pair);
        } else {
          this.items.push(_pair);
        }
      }
      delete(key) {
        const it = findPair(this.items, key);
        if (!it)
          return false;
        const del = this.items.splice(this.items.indexOf(it), 1);
        return del.length > 0;
      }
      get(key, keepScalar) {
        const it = findPair(this.items, key);
        const node = it?.value;
        return (!keepScalar && identity.isScalar(node) ? node.value : node) ?? void 0;
      }
      has(key) {
        return !!findPair(this.items, key);
      }
      set(key, value) {
        this.add(new Pair.Pair(key, value), true);
      }
      /**
       * @param ctx - Conversion context, originally set in Document#toJS()
       * @param {Class} Type - If set, forces the returned collection type
       * @returns Instance of Type, Map, or Object
       */
      toJSON(_, ctx, Type) {
        const map = Type ? new Type() : ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
        if (ctx?.onCreate)
          ctx.onCreate(map);
        for (const item of this.items)
          addPairToJSMap.addPairToJSMap(ctx, map, item);
        return map;
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        for (const item of this.items) {
          if (!identity.isPair(item))
            throw new Error(`Map items must all be pairs; found ${JSON.stringify(item)} instead`);
        }
        if (!ctx.allNullValues && this.hasAllNullValues(false))
          ctx = Object.assign({}, ctx, { allNullValues: true });
        return stringifyCollection.stringifyCollection(this, ctx, {
          blockItemPrefix: "",
          flowChars: { start: "{", end: "}" },
          itemIndent: ctx.indent || "",
          onChompKeep,
          onComment
        });
      }
    };
    exports.YAMLMap = YAMLMap;
    exports.findPair = findPair;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/common/map.js
var require_map = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/common/map.js"(exports) {
    "use strict";
    var identity = require_identity();
    var YAMLMap = require_YAMLMap();
    var map = {
      collection: "map",
      default: true,
      nodeClass: YAMLMap.YAMLMap,
      tag: "tag:yaml.org,2002:map",
      resolve(map2, onError) {
        if (!identity.isMap(map2))
          onError("Expected a mapping for this tag");
        return map2;
      },
      createNode: (schema, obj, ctx) => YAMLMap.YAMLMap.from(schema, obj, ctx)
    };
    exports.map = map;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/YAMLSeq.js
var require_YAMLSeq = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/YAMLSeq.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var stringifyCollection = require_stringifyCollection();
    var Collection = require_Collection();
    var identity = require_identity();
    var Scalar = require_Scalar();
    var toJS = require_toJS();
    var YAMLSeq = class extends Collection.Collection {
      static get tagName() {
        return "tag:yaml.org,2002:seq";
      }
      constructor(schema) {
        super(identity.SEQ, schema);
        this.items = [];
      }
      add(value) {
        this.items.push(value);
      }
      /**
       * Removes a value from the collection.
       *
       * `key` must contain a representation of an integer for this to succeed.
       * It may be wrapped in a `Scalar`.
       *
       * @returns `true` if the item was found and removed.
       */
      delete(key) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          return false;
        const del = this.items.splice(idx, 1);
        return del.length > 0;
      }
      get(key, keepScalar) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          return void 0;
        const it = this.items[idx];
        return !keepScalar && identity.isScalar(it) ? it.value : it;
      }
      /**
       * Checks if the collection includes a value with the key `key`.
       *
       * `key` must contain a representation of an integer for this to succeed.
       * It may be wrapped in a `Scalar`.
       */
      has(key) {
        const idx = asItemIndex(key);
        return typeof idx === "number" && idx < this.items.length;
      }
      /**
       * Sets a value in this collection. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       *
       * If `key` does not contain a representation of an integer, this will throw.
       * It may be wrapped in a `Scalar`.
       */
      set(key, value) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          throw new Error(`Expected a valid index, not ${key}.`);
        const prev = this.items[idx];
        if (identity.isScalar(prev) && Scalar.isScalarValue(value))
          prev.value = value;
        else
          this.items[idx] = value;
      }
      toJSON(_, ctx) {
        const seq = [];
        if (ctx?.onCreate)
          ctx.onCreate(seq);
        let i = 0;
        for (const item of this.items)
          seq.push(toJS.toJS(item, String(i++), ctx));
        return seq;
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        return stringifyCollection.stringifyCollection(this, ctx, {
          blockItemPrefix: "- ",
          flowChars: { start: "[", end: "]" },
          itemIndent: (ctx.indent || "") + "  ",
          onChompKeep,
          onComment
        });
      }
      static from(schema, obj, ctx) {
        const { replacer } = ctx;
        const seq = new this(schema);
        if (obj && Symbol.iterator in Object(obj)) {
          let i = 0;
          for (let it of obj) {
            if (typeof replacer === "function") {
              const key = obj instanceof Set ? it : String(i++);
              it = replacer.call(obj, key, it);
            }
            seq.items.push(createNode.createNode(it, void 0, ctx));
          }
        }
        return seq;
      }
    };
    function asItemIndex(key) {
      let idx = identity.isScalar(key) ? key.value : key;
      if (idx && typeof idx === "string")
        idx = Number(idx);
      return typeof idx === "number" && Number.isInteger(idx) && idx >= 0 ? idx : null;
    }
    exports.YAMLSeq = YAMLSeq;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/common/seq.js
var require_seq = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/common/seq.js"(exports) {
    "use strict";
    var identity = require_identity();
    var YAMLSeq = require_YAMLSeq();
    var seq = {
      collection: "seq",
      default: true,
      nodeClass: YAMLSeq.YAMLSeq,
      tag: "tag:yaml.org,2002:seq",
      resolve(seq2, onError) {
        if (!identity.isSeq(seq2))
          onError("Expected a sequence for this tag");
        return seq2;
      },
      createNode: (schema, obj, ctx) => YAMLSeq.YAMLSeq.from(schema, obj, ctx)
    };
    exports.seq = seq;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/common/string.js
var require_string = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/common/string.js"(exports) {
    "use strict";
    var stringifyString = require_stringifyString();
    var string = {
      identify: (value) => typeof value === "string",
      default: true,
      tag: "tag:yaml.org,2002:str",
      resolve: (str) => str,
      stringify(item, ctx, onComment, onChompKeep) {
        ctx = Object.assign({ actualString: true }, ctx);
        return stringifyString.stringifyString(item, ctx, onComment, onChompKeep);
      }
    };
    exports.string = string;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/common/null.js
var require_null = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/common/null.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var nullTag = {
      identify: (value) => value == null,
      createNode: () => new Scalar.Scalar(null),
      default: true,
      tag: "tag:yaml.org,2002:null",
      test: /^(?:~|[Nn]ull|NULL)?$/,
      resolve: () => new Scalar.Scalar(null),
      stringify: ({ source }, ctx) => typeof source === "string" && nullTag.test.test(source) ? source : ctx.options.nullStr
    };
    exports.nullTag = nullTag;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/core/bool.js
var require_bool = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/core/bool.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var boolTag = {
      identify: (value) => typeof value === "boolean",
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:[Tt]rue|TRUE|[Ff]alse|FALSE)$/,
      resolve: (str) => new Scalar.Scalar(str[0] === "t" || str[0] === "T"),
      stringify({ source, value }, ctx) {
        if (source && boolTag.test.test(source)) {
          const sv = source[0] === "t" || source[0] === "T";
          if (value === sv)
            return source;
        }
        return value ? ctx.options.trueStr : ctx.options.falseStr;
      }
    };
    exports.boolTag = boolTag;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/stringifyNumber.js
var require_stringifyNumber = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/stringifyNumber.js"(exports) {
    "use strict";
    function stringifyNumber({ format, minFractionDigits, tag, value }) {
      if (typeof value === "bigint")
        return String(value);
      const num = typeof value === "number" ? value : Number(value);
      if (!isFinite(num))
        return isNaN(num) ? ".nan" : num < 0 ? "-.inf" : ".inf";
      let n = Object.is(value, -0) ? "-0" : JSON.stringify(value);
      if (!format && minFractionDigits && (!tag || tag === "tag:yaml.org,2002:float") && /^-?\d/.test(n) && !n.includes("e")) {
        let i = n.indexOf(".");
        if (i < 0) {
          i = n.length;
          n += ".";
        }
        let d = minFractionDigits - (n.length - i - 1);
        while (d-- > 0)
          n += "0";
      }
      return n;
    }
    exports.stringifyNumber = stringifyNumber;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/core/float.js
var require_float = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/core/float.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var stringifyNumber = require_stringifyNumber();
    var floatNaN = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
      resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
      stringify: stringifyNumber.stringifyNumber
    };
    var floatExp = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "EXP",
      test: /^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)[eE][-+]?[0-9]+$/,
      resolve: (str) => parseFloat(str),
      stringify(node) {
        const num = Number(node.value);
        return isFinite(num) ? num.toExponential() : stringifyNumber.stringifyNumber(node);
      }
    };
    var float = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^[-+]?(?:\.[0-9]+|[0-9]+\.[0-9]*)$/,
      resolve(str) {
        const node = new Scalar.Scalar(parseFloat(str));
        const dot = str.indexOf(".");
        if (dot !== -1 && str[str.length - 1] === "0")
          node.minFractionDigits = str.length - dot - 1;
        return node;
      },
      stringify: stringifyNumber.stringifyNumber
    };
    exports.float = float;
    exports.floatExp = floatExp;
    exports.floatNaN = floatNaN;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/core/int.js
var require_int = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/core/int.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
    var intResolve = (str, offset, radix, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str.substring(offset), radix);
    function intStringify(node, radix, prefix) {
      const { value } = node;
      if (intIdentify(value) && value >= 0)
        return prefix + value.toString(radix);
      return stringifyNumber.stringifyNumber(node);
    }
    var intOct = {
      identify: (value) => intIdentify(value) && value >= 0,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "OCT",
      test: /^0o[0-7]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 8, opt),
      stringify: (node) => intStringify(node, 8, "0o")
    };
    var int = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      test: /^[-+]?[0-9]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 0, 10, opt),
      stringify: stringifyNumber.stringifyNumber
    };
    var intHex = {
      identify: (value) => intIdentify(value) && value >= 0,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "HEX",
      test: /^0x[0-9a-fA-F]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 16, opt),
      stringify: (node) => intStringify(node, 16, "0x")
    };
    exports.int = int;
    exports.intHex = intHex;
    exports.intOct = intOct;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/core/schema.js
var require_schema = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/core/schema.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var bool = require_bool();
    var float = require_float();
    var int = require_int();
    var schema = [
      map.map,
      seq.seq,
      string.string,
      _null.nullTag,
      bool.boolTag,
      int.intOct,
      int.int,
      int.intHex,
      float.floatNaN,
      float.floatExp,
      float.float
    ];
    exports.schema = schema;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/json/schema.js
var require_schema2 = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/json/schema.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var map = require_map();
    var seq = require_seq();
    function intIdentify(value) {
      return typeof value === "bigint" || Number.isInteger(value);
    }
    var stringifyJSON = ({ value }) => JSON.stringify(value);
    var jsonScalars = [
      {
        identify: (value) => typeof value === "string",
        default: true,
        tag: "tag:yaml.org,2002:str",
        resolve: (str) => str,
        stringify: stringifyJSON
      },
      {
        identify: (value) => value == null,
        createNode: () => new Scalar.Scalar(null),
        default: true,
        tag: "tag:yaml.org,2002:null",
        test: /^null$/,
        resolve: () => null,
        stringify: stringifyJSON
      },
      {
        identify: (value) => typeof value === "boolean",
        default: true,
        tag: "tag:yaml.org,2002:bool",
        test: /^true$|^false$/,
        resolve: (str) => str === "true",
        stringify: stringifyJSON
      },
      {
        identify: intIdentify,
        default: true,
        tag: "tag:yaml.org,2002:int",
        test: /^-?(?:0|[1-9][0-9]*)$/,
        resolve: (str, _onError, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str, 10),
        stringify: ({ value }) => intIdentify(value) ? value.toString() : JSON.stringify(value)
      },
      {
        identify: (value) => typeof value === "number",
        default: true,
        tag: "tag:yaml.org,2002:float",
        test: /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]*)?(?:[eE][-+]?[0-9]+)?$/,
        resolve: (str) => parseFloat(str),
        stringify: stringifyJSON
      }
    ];
    var jsonError = {
      default: true,
      tag: "",
      test: /^/,
      resolve(str, onError) {
        onError(`Unresolved plain scalar ${JSON.stringify(str)}`);
        return str;
      }
    };
    var schema = [map.map, seq.seq].concat(jsonScalars, jsonError);
    exports.schema = schema;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/binary.js
var require_binary = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/binary.js"(exports) {
    "use strict";
    var node_buffer = __require("buffer");
    var Scalar = require_Scalar();
    var stringifyString = require_stringifyString();
    var binary = {
      identify: (value) => value instanceof Uint8Array,
      // Buffer inherits from Uint8Array
      default: false,
      tag: "tag:yaml.org,2002:binary",
      /**
       * Returns a Buffer in node and an Uint8Array in browsers
       *
       * To use the resulting buffer as an image, you'll want to do something like:
       *
       *   const blob = new Blob([buffer], { type: 'image/jpeg' })
       *   document.querySelector('#photo').src = URL.createObjectURL(blob)
       */
      resolve(src, onError) {
        if (typeof node_buffer.Buffer === "function") {
          return node_buffer.Buffer.from(src, "base64");
        } else if (typeof atob === "function") {
          const str = atob(src.replace(/[\n\r]/g, ""));
          const buffer = new Uint8Array(str.length);
          for (let i = 0; i < str.length; ++i)
            buffer[i] = str.charCodeAt(i);
          return buffer;
        } else {
          onError("This environment does not support reading binary tags; either Buffer or atob is required");
          return src;
        }
      },
      stringify({ comment, type, value }, ctx, onComment, onChompKeep) {
        if (!value)
          return "";
        const buf = value;
        let str;
        if (typeof node_buffer.Buffer === "function") {
          str = buf instanceof node_buffer.Buffer ? buf.toString("base64") : node_buffer.Buffer.from(buf.buffer).toString("base64");
        } else if (typeof btoa === "function") {
          let s = "";
          for (let i = 0; i < buf.length; ++i)
            s += String.fromCharCode(buf[i]);
          str = btoa(s);
        } else {
          throw new Error("This environment does not support writing binary tags; either Buffer or btoa is required");
        }
        type ?? (type = Scalar.Scalar.BLOCK_LITERAL);
        if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
          const lineWidth = Math.max(ctx.options.lineWidth - ctx.indent.length, ctx.options.minContentWidth);
          const n = Math.ceil(str.length / lineWidth);
          const lines = new Array(n);
          for (let i = 0, o = 0; i < n; ++i, o += lineWidth) {
            lines[i] = str.substr(o, lineWidth);
          }
          str = lines.join(type === Scalar.Scalar.BLOCK_LITERAL ? "\n" : " ");
        }
        return stringifyString.stringifyString({ comment, type, value: str }, ctx, onComment, onChompKeep);
      }
    };
    exports.binary = binary;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/pairs.js
var require_pairs = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/pairs.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    var YAMLSeq = require_YAMLSeq();
    function resolvePairs(seq, onError) {
      if (identity.isSeq(seq)) {
        for (let i = 0; i < seq.items.length; ++i) {
          let item = seq.items[i];
          if (identity.isPair(item))
            continue;
          else if (identity.isMap(item)) {
            if (item.items.length > 1)
              onError("Each pair must have its own sequence indicator");
            const pair = item.items[0] || new Pair.Pair(new Scalar.Scalar(null));
            if (item.commentBefore)
              pair.key.commentBefore = pair.key.commentBefore ? `${item.commentBefore}
${pair.key.commentBefore}` : item.commentBefore;
            if (item.comment) {
              const cn = pair.value ?? pair.key;
              cn.comment = cn.comment ? `${item.comment}
${cn.comment}` : item.comment;
            }
            item = pair;
          }
          seq.items[i] = identity.isPair(item) ? item : new Pair.Pair(item);
        }
      } else
        onError("Expected a sequence for this tag");
      return seq;
    }
    function createPairs(schema, iterable, ctx) {
      const { replacer } = ctx;
      const pairs2 = new YAMLSeq.YAMLSeq(schema);
      pairs2.tag = "tag:yaml.org,2002:pairs";
      let i = 0;
      if (iterable && Symbol.iterator in Object(iterable))
        for (let it of iterable) {
          if (typeof replacer === "function")
            it = replacer.call(iterable, String(i++), it);
          let key, value;
          if (Array.isArray(it)) {
            if (it.length === 2) {
              key = it[0];
              value = it[1];
            } else
              throw new TypeError(`Expected [key, value] tuple: ${it}`);
          } else if (it && it instanceof Object) {
            const keys = Object.keys(it);
            if (keys.length === 1) {
              key = keys[0];
              value = it[key];
            } else {
              throw new TypeError(`Expected tuple with one key, not ${keys.length} keys`);
            }
          } else {
            key = it;
          }
          pairs2.items.push(Pair.createPair(key, value, ctx));
        }
      return pairs2;
    }
    var pairs = {
      collection: "seq",
      default: false,
      tag: "tag:yaml.org,2002:pairs",
      resolve: resolvePairs,
      createNode: createPairs
    };
    exports.createPairs = createPairs;
    exports.pairs = pairs;
    exports.resolvePairs = resolvePairs;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/omap.js
var require_omap = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/omap.js"(exports) {
    "use strict";
    var identity = require_identity();
    var toJS = require_toJS();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var pairs = require_pairs();
    var YAMLOMap = class _YAMLOMap extends YAMLSeq.YAMLSeq {
      constructor() {
        super();
        this.add = YAMLMap.YAMLMap.prototype.add.bind(this);
        this.delete = YAMLMap.YAMLMap.prototype.delete.bind(this);
        this.get = YAMLMap.YAMLMap.prototype.get.bind(this);
        this.has = YAMLMap.YAMLMap.prototype.has.bind(this);
        this.set = YAMLMap.YAMLMap.prototype.set.bind(this);
        this.tag = _YAMLOMap.tag;
      }
      /**
       * If `ctx` is given, the return type is actually `Map<unknown, unknown>`,
       * but TypeScript won't allow widening the signature of a child method.
       */
      toJSON(_, ctx) {
        if (!ctx)
          return super.toJSON(_);
        const map = /* @__PURE__ */ new Map();
        if (ctx?.onCreate)
          ctx.onCreate(map);
        for (const pair of this.items) {
          let key, value;
          if (identity.isPair(pair)) {
            key = toJS.toJS(pair.key, "", ctx);
            value = toJS.toJS(pair.value, key, ctx);
          } else {
            key = toJS.toJS(pair, "", ctx);
          }
          if (map.has(key))
            throw new Error("Ordered maps must not include duplicate keys");
          map.set(key, value);
        }
        return map;
      }
      static from(schema, iterable, ctx) {
        const pairs$1 = pairs.createPairs(schema, iterable, ctx);
        const omap2 = new this();
        omap2.items = pairs$1.items;
        return omap2;
      }
    };
    YAMLOMap.tag = "tag:yaml.org,2002:omap";
    var omap = {
      collection: "seq",
      identify: (value) => value instanceof Map,
      nodeClass: YAMLOMap,
      default: false,
      tag: "tag:yaml.org,2002:omap",
      resolve(seq, onError) {
        const pairs$1 = pairs.resolvePairs(seq, onError);
        const seenKeys = [];
        for (const { key } of pairs$1.items) {
          if (identity.isScalar(key)) {
            if (seenKeys.includes(key.value)) {
              onError(`Ordered maps must not include duplicate keys: ${key.value}`);
            } else {
              seenKeys.push(key.value);
            }
          }
        }
        return Object.assign(new YAMLOMap(), pairs$1);
      },
      createNode: (schema, iterable, ctx) => YAMLOMap.from(schema, iterable, ctx)
    };
    exports.YAMLOMap = YAMLOMap;
    exports.omap = omap;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/bool.js
var require_bool2 = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/bool.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    function boolStringify({ value, source }, ctx) {
      const boolObj = value ? trueTag : falseTag;
      if (source && boolObj.test.test(source))
        return source;
      return value ? ctx.options.trueStr : ctx.options.falseStr;
    }
    var trueTag = {
      identify: (value) => value === true,
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:Y|y|[Yy]es|YES|[Tt]rue|TRUE|[Oo]n|ON)$/,
      resolve: () => new Scalar.Scalar(true),
      stringify: boolStringify
    };
    var falseTag = {
      identify: (value) => value === false,
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:N|n|[Nn]o|NO|[Ff]alse|FALSE|[Oo]ff|OFF)$/,
      resolve: () => new Scalar.Scalar(false),
      stringify: boolStringify
    };
    exports.falseTag = falseTag;
    exports.trueTag = trueTag;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/float.js
var require_float2 = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/float.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var stringifyNumber = require_stringifyNumber();
    var floatNaN = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
      resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
      stringify: stringifyNumber.stringifyNumber
    };
    var floatExp = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "EXP",
      test: /^[-+]?(?:[0-9][0-9_]*)?(?:\.[0-9_]*)?[eE][-+]?[0-9]+$/,
      resolve: (str) => parseFloat(str.replace(/_/g, "")),
      stringify(node) {
        const num = Number(node.value);
        return isFinite(num) ? num.toExponential() : stringifyNumber.stringifyNumber(node);
      }
    };
    var float = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^[-+]?(?:[0-9][0-9_]*)?\.[0-9_]*$/,
      resolve(str) {
        const node = new Scalar.Scalar(parseFloat(str.replace(/_/g, "")));
        const dot = str.indexOf(".");
        if (dot !== -1) {
          const f = str.substring(dot + 1).replace(/_/g, "");
          if (f[f.length - 1] === "0")
            node.minFractionDigits = f.length;
        }
        return node;
      },
      stringify: stringifyNumber.stringifyNumber
    };
    exports.float = float;
    exports.floatExp = floatExp;
    exports.floatNaN = floatNaN;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/int.js
var require_int2 = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/int.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
    function intResolve(str, offset, radix, { intAsBigInt }) {
      const sign = str[0];
      if (sign === "-" || sign === "+")
        offset += 1;
      str = str.substring(offset).replace(/_/g, "");
      if (intAsBigInt) {
        switch (radix) {
          case 2:
            str = `0b${str}`;
            break;
          case 8:
            str = `0o${str}`;
            break;
          case 16:
            str = `0x${str}`;
            break;
        }
        const n2 = BigInt(str);
        return sign === "-" ? BigInt(-1) * n2 : n2;
      }
      const n = parseInt(str, radix);
      return sign === "-" ? -1 * n : n;
    }
    function intStringify(node, radix, prefix) {
      const { value } = node;
      if (intIdentify(value)) {
        const str = value.toString(radix);
        return value < 0 ? "-" + prefix + str.substr(1) : prefix + str;
      }
      return stringifyNumber.stringifyNumber(node);
    }
    var intBin = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "BIN",
      test: /^[-+]?0b[0-1_]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 2, opt),
      stringify: (node) => intStringify(node, 2, "0b")
    };
    var intOct = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "OCT",
      test: /^[-+]?0[0-7_]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 1, 8, opt),
      stringify: (node) => intStringify(node, 8, "0")
    };
    var int = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      test: /^[-+]?[0-9][0-9_]*$/,
      resolve: (str, _onError, opt) => intResolve(str, 0, 10, opt),
      stringify: stringifyNumber.stringifyNumber
    };
    var intHex = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "HEX",
      test: /^[-+]?0x[0-9a-fA-F_]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 16, opt),
      stringify: (node) => intStringify(node, 16, "0x")
    };
    exports.int = int;
    exports.intBin = intBin;
    exports.intHex = intHex;
    exports.intOct = intOct;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/set.js
var require_set = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/set.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var YAMLSet = class _YAMLSet extends YAMLMap.YAMLMap {
      constructor(schema) {
        super(schema);
        this.tag = _YAMLSet.tag;
      }
      add(key) {
        let pair;
        if (identity.isPair(key))
          pair = key;
        else if (key && typeof key === "object" && "key" in key && "value" in key && key.value === null)
          pair = new Pair.Pair(key.key, null);
        else
          pair = new Pair.Pair(key, null);
        const prev = YAMLMap.findPair(this.items, pair.key);
        if (!prev)
          this.items.push(pair);
      }
      /**
       * If `keepPair` is `true`, returns the Pair matching `key`.
       * Otherwise, returns the value of that Pair's key.
       */
      get(key, keepPair) {
        const pair = YAMLMap.findPair(this.items, key);
        return !keepPair && identity.isPair(pair) ? identity.isScalar(pair.key) ? pair.key.value : pair.key : pair;
      }
      set(key, value) {
        if (typeof value !== "boolean")
          throw new Error(`Expected boolean value for set(key, value) in a YAML set, not ${typeof value}`);
        const prev = YAMLMap.findPair(this.items, key);
        if (prev && !value) {
          this.items.splice(this.items.indexOf(prev), 1);
        } else if (!prev && value) {
          this.items.push(new Pair.Pair(key));
        }
      }
      toJSON(_, ctx) {
        return super.toJSON(_, ctx, Set);
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        if (this.hasAllNullValues(true))
          return super.toString(Object.assign({}, ctx, { allNullValues: true }), onComment, onChompKeep);
        else
          throw new Error("Set items must all have null values");
      }
      static from(schema, iterable, ctx) {
        const { replacer } = ctx;
        const set2 = new this(schema);
        if (iterable && Symbol.iterator in Object(iterable))
          for (let value of iterable) {
            if (typeof replacer === "function")
              value = replacer.call(iterable, value, value);
            set2.items.push(Pair.createPair(value, null, ctx));
          }
        return set2;
      }
    };
    YAMLSet.tag = "tag:yaml.org,2002:set";
    var set = {
      collection: "map",
      identify: (value) => value instanceof Set,
      nodeClass: YAMLSet,
      default: false,
      tag: "tag:yaml.org,2002:set",
      createNode: (schema, iterable, ctx) => YAMLSet.from(schema, iterable, ctx),
      resolve(map, onError) {
        if (identity.isMap(map)) {
          if (map.hasAllNullValues(true))
            return Object.assign(new YAMLSet(), map);
          else
            onError("Set items must all have null values");
        } else
          onError("Expected a mapping for this tag");
        return map;
      }
    };
    exports.YAMLSet = YAMLSet;
    exports.set = set;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/timestamp.js
var require_timestamp = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/timestamp.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    function parseSexagesimal(str, asBigInt) {
      const sign = str[0];
      const parts = sign === "-" || sign === "+" ? str.substring(1) : str;
      const num = (n) => asBigInt ? BigInt(n) : Number(n);
      const res = parts.replace(/_/g, "").split(":").reduce((res2, p) => res2 * num(60) + num(p), num(0));
      return sign === "-" ? num(-1) * res : res;
    }
    function stringifySexagesimal(node) {
      let { value } = node;
      let num = (n) => n;
      if (typeof value === "bigint")
        num = (n) => BigInt(n);
      else if (isNaN(value) || !isFinite(value))
        return stringifyNumber.stringifyNumber(node);
      let sign = "";
      if (value < 0) {
        sign = "-";
        value *= num(-1);
      }
      const _60 = num(60);
      const parts = [value % _60];
      if (value < 60) {
        parts.unshift(0);
      } else {
        value = (value - parts[0]) / _60;
        parts.unshift(value % _60);
        if (value >= 60) {
          value = (value - parts[0]) / _60;
          parts.unshift(value);
        }
      }
      return sign + parts.map((n) => String(n).padStart(2, "0")).join(":").replace(/000000\d*$/, "");
    }
    var intTime = {
      identify: (value) => typeof value === "bigint" || Number.isInteger(value),
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "TIME",
      test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+$/,
      resolve: (str, _onError, { intAsBigInt }) => parseSexagesimal(str, intAsBigInt),
      stringify: stringifySexagesimal
    };
    var floatTime = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "TIME",
      test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\.[0-9_]*$/,
      resolve: (str) => parseSexagesimal(str, false),
      stringify: stringifySexagesimal
    };
    var timestamp = {
      identify: (value) => value instanceof Date,
      default: true,
      tag: "tag:yaml.org,2002:timestamp",
      // If the time zone is omitted, the timestamp is assumed to be specified in UTC. The time part
      // may be omitted altogether, resulting in a date format. In such a case, the time part is
      // assumed to be 00:00:00Z (start of day, UTC).
      test: RegExp("^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})(?:(?:t|T|[ \\t]+)([0-9]{1,2}):([0-9]{1,2}):([0-9]{1,2}(\\.[0-9]+)?)(?:[ \\t]*(Z|[-+][012]?[0-9](?::[0-9]{2})?))?)?$"),
      resolve(str) {
        const match = str.match(timestamp.test);
        if (!match)
          throw new Error("!!timestamp expects a date, starting with yyyy-mm-dd");
        const [, year, month, day, hour, minute, second] = match.map(Number);
        const millisec = match[7] ? Number((match[7] + "00").substr(1, 3)) : 0;
        let date = Date.UTC(year, month - 1, day, hour || 0, minute || 0, second || 0, millisec);
        const tz = match[8];
        if (tz && tz !== "Z") {
          let d = parseSexagesimal(tz, false);
          if (Math.abs(d) < 30)
            d *= 60;
          date -= 6e4 * d;
        }
        return new Date(date);
      },
      stringify: ({ value }) => value?.toISOString().replace(/(T00:00:00)?\.000Z$/, "") ?? ""
    };
    exports.floatTime = floatTime;
    exports.intTime = intTime;
    exports.timestamp = timestamp;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/schema.js
var require_schema3 = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/schema.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var binary = require_binary();
    var bool = require_bool2();
    var float = require_float2();
    var int = require_int2();
    var merge = require_merge();
    var omap = require_omap();
    var pairs = require_pairs();
    var set = require_set();
    var timestamp = require_timestamp();
    var schema = [
      map.map,
      seq.seq,
      string.string,
      _null.nullTag,
      bool.trueTag,
      bool.falseTag,
      int.intBin,
      int.intOct,
      int.int,
      int.intHex,
      float.floatNaN,
      float.floatExp,
      float.float,
      binary.binary,
      merge.merge,
      omap.omap,
      pairs.pairs,
      set.set,
      timestamp.intTime,
      timestamp.floatTime,
      timestamp.timestamp
    ];
    exports.schema = schema;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/tags.js
var require_tags = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/tags.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var bool = require_bool();
    var float = require_float();
    var int = require_int();
    var schema = require_schema();
    var schema$1 = require_schema2();
    var binary = require_binary();
    var merge = require_merge();
    var omap = require_omap();
    var pairs = require_pairs();
    var schema$2 = require_schema3();
    var set = require_set();
    var timestamp = require_timestamp();
    var schemas = /* @__PURE__ */ new Map([
      ["core", schema.schema],
      ["failsafe", [map.map, seq.seq, string.string]],
      ["json", schema$1.schema],
      ["yaml11", schema$2.schema],
      ["yaml-1.1", schema$2.schema]
    ]);
    var tagsByName = {
      binary: binary.binary,
      bool: bool.boolTag,
      float: float.float,
      floatExp: float.floatExp,
      floatNaN: float.floatNaN,
      floatTime: timestamp.floatTime,
      int: int.int,
      intHex: int.intHex,
      intOct: int.intOct,
      intTime: timestamp.intTime,
      map: map.map,
      merge: merge.merge,
      null: _null.nullTag,
      omap: omap.omap,
      pairs: pairs.pairs,
      seq: seq.seq,
      set: set.set,
      timestamp: timestamp.timestamp
    };
    var coreKnownTags = {
      "tag:yaml.org,2002:binary": binary.binary,
      "tag:yaml.org,2002:merge": merge.merge,
      "tag:yaml.org,2002:omap": omap.omap,
      "tag:yaml.org,2002:pairs": pairs.pairs,
      "tag:yaml.org,2002:set": set.set,
      "tag:yaml.org,2002:timestamp": timestamp.timestamp
    };
    function getTags(customTags, schemaName, addMergeTag) {
      const schemaTags = schemas.get(schemaName);
      if (schemaTags && !customTags) {
        return addMergeTag && !schemaTags.includes(merge.merge) ? schemaTags.concat(merge.merge) : schemaTags.slice();
      }
      let tags = schemaTags;
      if (!tags) {
        if (Array.isArray(customTags))
          tags = [];
        else {
          const keys = Array.from(schemas.keys()).filter((key) => key !== "yaml11").map((key) => JSON.stringify(key)).join(", ");
          throw new Error(`Unknown schema "${schemaName}"; use one of ${keys} or define customTags array`);
        }
      }
      if (Array.isArray(customTags)) {
        for (const tag of customTags)
          tags = tags.concat(tag);
      } else if (typeof customTags === "function") {
        tags = customTags(tags.slice());
      }
      if (addMergeTag)
        tags = tags.concat(merge.merge);
      return tags.reduce((tags2, tag) => {
        const tagObj = typeof tag === "string" ? tagsByName[tag] : tag;
        if (!tagObj) {
          const tagName = JSON.stringify(tag);
          const keys = Object.keys(tagsByName).map((key) => JSON.stringify(key)).join(", ");
          throw new Error(`Unknown custom tag ${tagName}; use one of ${keys}`);
        }
        if (!tags2.includes(tagObj))
          tags2.push(tagObj);
        return tags2;
      }, []);
    }
    exports.coreKnownTags = coreKnownTags;
    exports.getTags = getTags;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/Schema.js
var require_Schema = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/Schema.js"(exports) {
    "use strict";
    var identity = require_identity();
    var map = require_map();
    var seq = require_seq();
    var string = require_string();
    var tags = require_tags();
    var sortMapEntriesByKey = (a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
    var Schema = class _Schema {
      constructor({ compat, customTags, merge, resolveKnownTags, schema, sortMapEntries, toStringDefaults }) {
        this.compat = Array.isArray(compat) ? tags.getTags(compat, "compat") : compat ? tags.getTags(null, compat) : null;
        this.name = typeof schema === "string" && schema || "core";
        this.knownTags = resolveKnownTags ? tags.coreKnownTags : {};
        this.tags = tags.getTags(customTags, this.name, merge);
        this.toStringOptions = toStringDefaults ?? null;
        Object.defineProperty(this, identity.MAP, { value: map.map });
        Object.defineProperty(this, identity.SCALAR, { value: string.string });
        Object.defineProperty(this, identity.SEQ, { value: seq.seq });
        this.sortMapEntries = typeof sortMapEntries === "function" ? sortMapEntries : sortMapEntries === true ? sortMapEntriesByKey : null;
      }
      clone() {
        const copy = Object.create(_Schema.prototype, Object.getOwnPropertyDescriptors(this));
        copy.tags = this.tags.slice();
        return copy;
      }
    };
    exports.Schema = Schema;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/stringifyDocument.js
var require_stringifyDocument = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/stringifyDocument.js"(exports) {
    "use strict";
    var identity = require_identity();
    var stringify = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyDocument(doc, options) {
      const lines = [];
      let hasDirectives = options.directives === true;
      if (options.directives !== false && doc.directives) {
        const dir = doc.directives.toString(doc);
        if (dir) {
          lines.push(dir);
          hasDirectives = true;
        } else if (doc.directives.docStart)
          hasDirectives = true;
      }
      if (hasDirectives)
        lines.push("---");
      const ctx = stringify.createStringifyContext(doc, options);
      const { commentString } = ctx.options;
      if (doc.commentBefore) {
        if (lines.length !== 1)
          lines.unshift("");
        const cs = commentString(doc.commentBefore);
        lines.unshift(stringifyComment.indentComment(cs, ""));
      }
      let chompKeep = false;
      let contentComment = null;
      if (doc.contents) {
        if (identity.isNode(doc.contents)) {
          if (doc.contents.spaceBefore && hasDirectives)
            lines.push("");
          if (doc.contents.commentBefore) {
            const cs = commentString(doc.contents.commentBefore);
            lines.push(stringifyComment.indentComment(cs, ""));
          }
          ctx.forceBlockIndent = !!doc.comment;
          contentComment = doc.contents.comment;
        }
        const onChompKeep = contentComment ? void 0 : () => chompKeep = true;
        let body = stringify.stringify(doc.contents, ctx, () => contentComment = null, onChompKeep);
        if (contentComment)
          body += stringifyComment.lineComment(body, "", commentString(contentComment));
        if ((body[0] === "|" || body[0] === ">") && lines[lines.length - 1] === "---") {
          lines[lines.length - 1] = `--- ${body}`;
        } else
          lines.push(body);
      } else {
        lines.push(stringify.stringify(doc.contents, ctx));
      }
      if (doc.directives?.docEnd) {
        if (doc.comment) {
          const cs = commentString(doc.comment);
          if (cs.includes("\n")) {
            lines.push("...");
            lines.push(stringifyComment.indentComment(cs, ""));
          } else {
            lines.push(`... ${cs}`);
          }
        } else {
          lines.push("...");
        }
      } else {
        let dc = doc.comment;
        if (dc && chompKeep)
          dc = dc.replace(/^\n+/, "");
        if (dc) {
          if ((!chompKeep || contentComment) && lines[lines.length - 1] !== "")
            lines.push("");
          lines.push(stringifyComment.indentComment(commentString(dc), ""));
        }
      }
      return lines.join("\n") + "\n";
    }
    exports.stringifyDocument = stringifyDocument;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/doc/Document.js
var require_Document = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/doc/Document.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var Collection = require_Collection();
    var identity = require_identity();
    var Pair = require_Pair();
    var toJS = require_toJS();
    var Schema = require_Schema();
    var stringifyDocument = require_stringifyDocument();
    var anchors = require_anchors();
    var applyReviver = require_applyReviver();
    var createNode = require_createNode();
    var directives = require_directives();
    var Document = class _Document {
      constructor(value, replacer, options) {
        this.commentBefore = null;
        this.comment = null;
        this.errors = [];
        this.warnings = [];
        Object.defineProperty(this, identity.NODE_TYPE, { value: identity.DOC });
        let _replacer = null;
        if (typeof replacer === "function" || Array.isArray(replacer)) {
          _replacer = replacer;
        } else if (options === void 0 && replacer) {
          options = replacer;
          replacer = void 0;
        }
        const opt = Object.assign({
          intAsBigInt: false,
          keepSourceTokens: false,
          logLevel: "warn",
          prettyErrors: true,
          strict: true,
          stringKeys: false,
          uniqueKeys: true,
          version: "1.2"
        }, options);
        this.options = opt;
        let { version } = opt;
        if (options?._directives) {
          this.directives = options._directives.atDocument();
          if (this.directives.yaml.explicit)
            version = this.directives.yaml.version;
        } else
          this.directives = new directives.Directives({ version });
        this.setSchema(version, options);
        this.contents = value === void 0 ? null : this.createNode(value, _replacer, options);
      }
      /**
       * Create a deep copy of this Document and its contents.
       *
       * Custom Node values that inherit from `Object` still refer to their original instances.
       */
      clone() {
        const copy = Object.create(_Document.prototype, {
          [identity.NODE_TYPE]: { value: identity.DOC }
        });
        copy.commentBefore = this.commentBefore;
        copy.comment = this.comment;
        copy.errors = this.errors.slice();
        copy.warnings = this.warnings.slice();
        copy.options = Object.assign({}, this.options);
        if (this.directives)
          copy.directives = this.directives.clone();
        copy.schema = this.schema.clone();
        copy.contents = identity.isNode(this.contents) ? this.contents.clone(copy.schema) : this.contents;
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /** Adds a value to the document. */
      add(value) {
        if (assertCollection(this.contents))
          this.contents.add(value);
      }
      /** Adds a value to the document. */
      addIn(path9, value) {
        if (assertCollection(this.contents))
          this.contents.addIn(path9, value);
      }
      /**
       * Create a new `Alias` node, ensuring that the target `node` has the required anchor.
       *
       * If `node` already has an anchor, `name` is ignored.
       * Otherwise, the `node.anchor` value will be set to `name`,
       * or if an anchor with that name is already present in the document,
       * `name` will be used as a prefix for a new unique anchor.
       * If `name` is undefined, the generated anchor will use 'a' as a prefix.
       */
      createAlias(node, name) {
        if (!node.anchor) {
          const prev = anchors.anchorNames(this);
          node.anchor = // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
          !name || prev.has(name) ? anchors.findNewAnchor(name || "a", prev) : name;
        }
        return new Alias.Alias(node.anchor);
      }
      createNode(value, replacer, options) {
        let _replacer = void 0;
        if (typeof replacer === "function") {
          value = replacer.call({ "": value }, "", value);
          _replacer = replacer;
        } else if (Array.isArray(replacer)) {
          const keyToStr = (v) => typeof v === "number" || v instanceof String || v instanceof Number;
          const asStr = replacer.filter(keyToStr).map(String);
          if (asStr.length > 0)
            replacer = replacer.concat(asStr);
          _replacer = replacer;
        } else if (options === void 0 && replacer) {
          options = replacer;
          replacer = void 0;
        }
        const { aliasDuplicateObjects, anchorPrefix, flow, keepUndefined, onTagObj, tag } = options ?? {};
        const { onAnchor, setAnchors, sourceObjects } = anchors.createNodeAnchors(
          this,
          // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
          anchorPrefix || "a"
        );
        const ctx = {
          aliasDuplicateObjects: aliasDuplicateObjects ?? true,
          keepUndefined: keepUndefined ?? false,
          onAnchor,
          onTagObj,
          replacer: _replacer,
          schema: this.schema,
          sourceObjects
        };
        const node = createNode.createNode(value, tag, ctx);
        if (flow && identity.isCollection(node))
          node.flow = true;
        setAnchors();
        return node;
      }
      /**
       * Convert a key and a value into a `Pair` using the current schema,
       * recursively wrapping all values as `Scalar` or `Collection` nodes.
       */
      createPair(key, value, options = {}) {
        const k = this.createNode(key, null, options);
        const v = this.createNode(value, null, options);
        return new Pair.Pair(k, v);
      }
      /**
       * Removes a value from the document.
       * @returns `true` if the item was found and removed.
       */
      delete(key) {
        return assertCollection(this.contents) ? this.contents.delete(key) : false;
      }
      /**
       * Removes a value from the document.
       * @returns `true` if the item was found and removed.
       */
      deleteIn(path9) {
        if (Collection.isEmptyPath(path9)) {
          if (this.contents == null)
            return false;
          this.contents = null;
          return true;
        }
        return assertCollection(this.contents) ? this.contents.deleteIn(path9) : false;
      }
      /**
       * Returns item at `key`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      get(key, keepScalar) {
        return identity.isCollection(this.contents) ? this.contents.get(key, keepScalar) : void 0;
      }
      /**
       * Returns item at `path`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      getIn(path9, keepScalar) {
        if (Collection.isEmptyPath(path9))
          return !keepScalar && identity.isScalar(this.contents) ? this.contents.value : this.contents;
        return identity.isCollection(this.contents) ? this.contents.getIn(path9, keepScalar) : void 0;
      }
      /**
       * Checks if the document includes a value with the key `key`.
       */
      has(key) {
        return identity.isCollection(this.contents) ? this.contents.has(key) : false;
      }
      /**
       * Checks if the document includes a value at `path`.
       */
      hasIn(path9) {
        if (Collection.isEmptyPath(path9))
          return this.contents !== void 0;
        return identity.isCollection(this.contents) ? this.contents.hasIn(path9) : false;
      }
      /**
       * Sets a value in this document. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      set(key, value) {
        if (this.contents == null) {
          this.contents = Collection.collectionFromPath(this.schema, [key], value);
        } else if (assertCollection(this.contents)) {
          this.contents.set(key, value);
        }
      }
      /**
       * Sets a value in this document. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      setIn(path9, value) {
        if (Collection.isEmptyPath(path9)) {
          this.contents = value;
        } else if (this.contents == null) {
          this.contents = Collection.collectionFromPath(this.schema, Array.from(path9), value);
        } else if (assertCollection(this.contents)) {
          this.contents.setIn(path9, value);
        }
      }
      /**
       * Change the YAML version and schema used by the document.
       * A `null` version disables support for directives, explicit tags, anchors, and aliases.
       * It also requires the `schema` option to be given as a `Schema` instance value.
       *
       * Overrides all previously set schema options.
       */
      setSchema(version, options = {}) {
        if (typeof version === "number")
          version = String(version);
        let opt;
        switch (version) {
          case "1.1":
            if (this.directives)
              this.directives.yaml.version = "1.1";
            else
              this.directives = new directives.Directives({ version: "1.1" });
            opt = { resolveKnownTags: false, schema: "yaml-1.1" };
            break;
          case "1.2":
          case "next":
            if (this.directives)
              this.directives.yaml.version = version;
            else
              this.directives = new directives.Directives({ version });
            opt = { resolveKnownTags: true, schema: "core" };
            break;
          case null:
            if (this.directives)
              delete this.directives;
            opt = null;
            break;
          default: {
            const sv = JSON.stringify(version);
            throw new Error(`Expected '1.1', '1.2' or null as first argument, but found: ${sv}`);
          }
        }
        if (options.schema instanceof Object)
          this.schema = options.schema;
        else if (opt)
          this.schema = new Schema.Schema(Object.assign(opt, options));
        else
          throw new Error(`With a null YAML version, the { schema: Schema } option is required`);
      }
      // json & jsonArg are only used from toJSON()
      toJS({ json, jsonArg, mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
        const ctx = {
          anchors: /* @__PURE__ */ new Map(),
          doc: this,
          keep: !json,
          mapAsMap: mapAsMap === true,
          mapKeyWarned: false,
          maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
        };
        const res = toJS.toJS(this.contents, jsonArg ?? "", ctx);
        if (typeof onAnchor === "function")
          for (const { count, res: res2 } of ctx.anchors.values())
            onAnchor(res2, count);
        return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
      }
      /**
       * A JSON representation of the document `contents`.
       *
       * @param jsonArg Used by `JSON.stringify` to indicate the array index or
       *   property name.
       */
      toJSON(jsonArg, onAnchor) {
        return this.toJS({ json: true, jsonArg, mapAsMap: false, onAnchor });
      }
      /** A YAML representation of the document. */
      toString(options = {}) {
        if (this.errors.length > 0)
          throw new Error("Document with errors cannot be stringified");
        if ("indent" in options && (!Number.isInteger(options.indent) || Number(options.indent) <= 0)) {
          const s = JSON.stringify(options.indent);
          throw new Error(`"indent" option must be a positive integer, not ${s}`);
        }
        return stringifyDocument.stringifyDocument(this, options);
      }
    };
    function assertCollection(contents) {
      if (identity.isCollection(contents))
        return true;
      throw new Error("Expected a YAML collection as document contents");
    }
    exports.Document = Document;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/errors.js
var require_errors = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/errors.js"(exports) {
    "use strict";
    var YAMLError = class extends Error {
      constructor(name, pos, code, message) {
        super();
        this.name = name;
        this.code = code;
        this.message = message;
        this.pos = pos;
      }
    };
    var YAMLParseError = class extends YAMLError {
      constructor(pos, code, message) {
        super("YAMLParseError", pos, code, message);
      }
    };
    var YAMLWarning = class extends YAMLError {
      constructor(pos, code, message) {
        super("YAMLWarning", pos, code, message);
      }
    };
    var prettifyError = (src, lc) => (error) => {
      if (error.pos[0] === -1)
        return;
      error.linePos = error.pos.map((pos) => lc.linePos(pos));
      const { line, col } = error.linePos[0];
      error.message += ` at line ${line}, column ${col}`;
      let ci = col - 1;
      let lineStr = src.substring(lc.lineStarts[line - 1], lc.lineStarts[line]).replace(/[\n\r]+$/, "");
      if (ci >= 60 && lineStr.length > 80) {
        const trimStart = Math.min(ci - 39, lineStr.length - 79);
        lineStr = "\u2026" + lineStr.substring(trimStart);
        ci -= trimStart - 1;
      }
      if (lineStr.length > 80)
        lineStr = lineStr.substring(0, 79) + "\u2026";
      if (line > 1 && /^ *$/.test(lineStr.substring(0, ci))) {
        let prev = src.substring(lc.lineStarts[line - 2], lc.lineStarts[line - 1]);
        if (prev.length > 80)
          prev = prev.substring(0, 79) + "\u2026\n";
        lineStr = prev + lineStr;
      }
      if (/[^ ]/.test(lineStr)) {
        let count = 1;
        const end = error.linePos[1];
        if (end?.line === line && end.col > col) {
          count = Math.max(1, Math.min(end.col - col, 80 - ci));
        }
        const pointer = " ".repeat(ci) + "^".repeat(count);
        error.message += `:

${lineStr}
${pointer}
`;
      }
    };
    exports.YAMLError = YAMLError;
    exports.YAMLParseError = YAMLParseError;
    exports.YAMLWarning = YAMLWarning;
    exports.prettifyError = prettifyError;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/resolve-props.js
var require_resolve_props = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/resolve-props.js"(exports) {
    "use strict";
    function resolveProps(tokens, { flow, indicator, next, offset, onError, parentIndent, startOnNewline }) {
      let spaceBefore = false;
      let atNewline = startOnNewline;
      let hasSpace = startOnNewline;
      let comment = "";
      let commentSep = "";
      let hasNewline = false;
      let reqSpace = false;
      let tab = null;
      let anchor = null;
      let tag = null;
      let newlineAfterProp = null;
      let comma = null;
      let found = null;
      let start = null;
      for (const token of tokens) {
        if (reqSpace) {
          if (token.type !== "space" && token.type !== "newline" && token.type !== "comma")
            onError(token.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
          reqSpace = false;
        }
        if (tab) {
          if (atNewline && token.type !== "comment" && token.type !== "newline") {
            onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
          }
          tab = null;
        }
        switch (token.type) {
          case "space":
            if (!flow && (indicator !== "doc-start" || next?.type !== "flow-collection") && token.source.includes("	")) {
              tab = token;
            }
            hasSpace = true;
            break;
          case "comment": {
            if (!hasSpace)
              onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
            const cb = token.source.substring(1) || " ";
            if (!comment)
              comment = cb;
            else
              comment += commentSep + cb;
            commentSep = "";
            atNewline = false;
            break;
          }
          case "newline":
            if (atNewline) {
              if (comment)
                comment += token.source;
              else if (!found || indicator !== "seq-item-ind")
                spaceBefore = true;
            } else
              commentSep += token.source;
            atNewline = true;
            hasNewline = true;
            if (anchor || tag)
              newlineAfterProp = token;
            hasSpace = true;
            break;
          case "anchor":
            if (anchor)
              onError(token, "MULTIPLE_ANCHORS", "A node can have at most one anchor");
            if (token.source.endsWith(":"))
              onError(token.offset + token.source.length - 1, "BAD_ALIAS", "Anchor ending in : is ambiguous", true);
            anchor = token;
            start ?? (start = token.offset);
            atNewline = false;
            hasSpace = false;
            reqSpace = true;
            break;
          case "tag": {
            if (tag)
              onError(token, "MULTIPLE_TAGS", "A node can have at most one tag");
            tag = token;
            start ?? (start = token.offset);
            atNewline = false;
            hasSpace = false;
            reqSpace = true;
            break;
          }
          case indicator:
            if (anchor || tag)
              onError(token, "BAD_PROP_ORDER", `Anchors and tags must be after the ${token.source} indicator`);
            if (found)
              onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.source} in ${flow ?? "collection"}`);
            found = token;
            atNewline = indicator === "seq-item-ind" || indicator === "explicit-key-ind";
            hasSpace = false;
            break;
          case "comma":
            if (flow) {
              if (comma)
                onError(token, "UNEXPECTED_TOKEN", `Unexpected , in ${flow}`);
              comma = token;
              atNewline = false;
              hasSpace = false;
              break;
            }
          // else fallthrough
          default:
            onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.type} token`);
            atNewline = false;
            hasSpace = false;
        }
      }
      const last = tokens[tokens.length - 1];
      const end = last ? last.offset + last.source.length : offset;
      if (reqSpace && next && next.type !== "space" && next.type !== "newline" && next.type !== "comma" && (next.type !== "scalar" || next.source !== "")) {
        onError(next.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
      }
      if (tab && (atNewline && tab.indent <= parentIndent || next?.type === "block-map" || next?.type === "block-seq"))
        onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
      return {
        comma,
        found,
        spaceBefore,
        comment,
        hasNewline,
        anchor,
        tag,
        newlineAfterProp,
        end,
        start: start ?? end
      };
    }
    exports.resolveProps = resolveProps;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/util-contains-newline.js
var require_util_contains_newline = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/util-contains-newline.js"(exports) {
    "use strict";
    function containsNewline(key) {
      if (!key)
        return null;
      switch (key.type) {
        case "alias":
        case "scalar":
        case "double-quoted-scalar":
        case "single-quoted-scalar":
          if (key.source.includes("\n"))
            return true;
          if (key.end) {
            for (const st of key.end)
              if (st.type === "newline")
                return true;
          }
          return false;
        case "flow-collection":
          for (const it of key.items) {
            for (const st of it.start)
              if (st.type === "newline")
                return true;
            if (it.sep) {
              for (const st of it.sep)
                if (st.type === "newline")
                  return true;
            }
            if (containsNewline(it.key) || containsNewline(it.value))
              return true;
          }
          return false;
        default:
          return true;
      }
    }
    exports.containsNewline = containsNewline;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/util-flow-indent-check.js
var require_util_flow_indent_check = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/util-flow-indent-check.js"(exports) {
    "use strict";
    var utilContainsNewline = require_util_contains_newline();
    function flowIndentCheck(indent, fc, onError) {
      if (fc?.type === "flow-collection") {
        const end = fc.end[0];
        if (end.indent === indent && (end.source === "]" || end.source === "}") && utilContainsNewline.containsNewline(fc)) {
          const msg = "Flow end indicator should be more indented than parent";
          onError(end, "BAD_INDENT", msg, true);
        }
      }
    }
    exports.flowIndentCheck = flowIndentCheck;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/util-map-includes.js
var require_util_map_includes = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/util-map-includes.js"(exports) {
    "use strict";
    var identity = require_identity();
    function mapIncludes(ctx, items, search) {
      const { uniqueKeys } = ctx.options;
      if (uniqueKeys === false)
        return false;
      const isEqual = typeof uniqueKeys === "function" ? uniqueKeys : (a, b) => a === b || identity.isScalar(a) && identity.isScalar(b) && a.value === b.value;
      return items.some((pair) => isEqual(pair.key, search));
    }
    exports.mapIncludes = mapIncludes;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/resolve-block-map.js
var require_resolve_block_map = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/resolve-block-map.js"(exports) {
    "use strict";
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var resolveProps = require_resolve_props();
    var utilContainsNewline = require_util_contains_newline();
    var utilFlowIndentCheck = require_util_flow_indent_check();
    var utilMapIncludes = require_util_map_includes();
    var startColMsg = "All mapping items must start at the same column";
    function resolveBlockMap({ composeNode, composeEmptyNode }, ctx, bm, onError, tag) {
      const NodeClass = tag?.nodeClass ?? YAMLMap.YAMLMap;
      const map = new NodeClass(ctx.schema);
      if (ctx.atRoot)
        ctx.atRoot = false;
      let offset = bm.offset;
      let commentEnd = null;
      for (const collItem of bm.items) {
        const { start, key, sep, value } = collItem;
        const keyProps = resolveProps.resolveProps(start, {
          indicator: "explicit-key-ind",
          next: key ?? sep?.[0],
          offset,
          onError,
          parentIndent: bm.indent,
          startOnNewline: true
        });
        const implicitKey = !keyProps.found;
        if (implicitKey) {
          if (key) {
            if (key.type === "block-seq")
              onError(offset, "BLOCK_AS_IMPLICIT_KEY", "A block sequence may not be used as an implicit map key");
            else if ("indent" in key && key.indent !== bm.indent)
              onError(offset, "BAD_INDENT", startColMsg);
          }
          if (!keyProps.anchor && !keyProps.tag && !sep) {
            commentEnd = keyProps.end;
            if (keyProps.comment) {
              if (map.comment)
                map.comment += "\n" + keyProps.comment;
              else
                map.comment = keyProps.comment;
            }
            continue;
          }
          if (keyProps.newlineAfterProp || utilContainsNewline.containsNewline(key)) {
            onError(key ?? start[start.length - 1], "MULTILINE_IMPLICIT_KEY", "Implicit keys need to be on a single line");
          }
        } else if (keyProps.found?.indent !== bm.indent) {
          onError(offset, "BAD_INDENT", startColMsg);
        }
        ctx.atKey = true;
        const keyStart = keyProps.end;
        const keyNode = key ? composeNode(ctx, key, keyProps, onError) : composeEmptyNode(ctx, keyStart, start, null, keyProps, onError);
        if (ctx.schema.compat)
          utilFlowIndentCheck.flowIndentCheck(bm.indent, key, onError);
        ctx.atKey = false;
        if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode))
          onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
        const valueProps = resolveProps.resolveProps(sep ?? [], {
          indicator: "map-value-ind",
          next: value,
          offset: keyNode.range[2],
          onError,
          parentIndent: bm.indent,
          startOnNewline: !key || key.type === "block-scalar"
        });
        offset = valueProps.end;
        if (valueProps.found) {
          if (implicitKey) {
            if (value?.type === "block-map" && !valueProps.hasNewline)
              onError(offset, "BLOCK_AS_IMPLICIT_KEY", "Nested mappings are not allowed in compact mappings");
            if (ctx.options.strict && keyProps.start < valueProps.found.offset - 1024)
              onError(keyNode.range, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit block mapping key");
          }
          const valueNode = value ? composeNode(ctx, value, valueProps, onError) : composeEmptyNode(ctx, offset, sep, null, valueProps, onError);
          if (ctx.schema.compat)
            utilFlowIndentCheck.flowIndentCheck(bm.indent, value, onError);
          offset = valueNode.range[2];
          const pair = new Pair.Pair(keyNode, valueNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          map.items.push(pair);
        } else {
          if (implicitKey)
            onError(keyNode.range, "MISSING_CHAR", "Implicit map keys need to be followed by map values");
          if (valueProps.comment) {
            if (keyNode.comment)
              keyNode.comment += "\n" + valueProps.comment;
            else
              keyNode.comment = valueProps.comment;
          }
          const pair = new Pair.Pair(keyNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          map.items.push(pair);
        }
      }
      if (commentEnd && commentEnd < offset)
        onError(commentEnd, "IMPOSSIBLE", "Map comment with trailing content");
      map.range = [bm.offset, offset, commentEnd ?? offset];
      return map;
    }
    exports.resolveBlockMap = resolveBlockMap;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/resolve-block-seq.js
var require_resolve_block_seq = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/resolve-block-seq.js"(exports) {
    "use strict";
    var YAMLSeq = require_YAMLSeq();
    var resolveProps = require_resolve_props();
    var utilFlowIndentCheck = require_util_flow_indent_check();
    function resolveBlockSeq({ composeNode, composeEmptyNode }, ctx, bs, onError, tag) {
      const NodeClass = tag?.nodeClass ?? YAMLSeq.YAMLSeq;
      const seq = new NodeClass(ctx.schema);
      if (ctx.atRoot)
        ctx.atRoot = false;
      if (ctx.atKey)
        ctx.atKey = false;
      let offset = bs.offset;
      let commentEnd = null;
      for (const { start, value } of bs.items) {
        const props = resolveProps.resolveProps(start, {
          indicator: "seq-item-ind",
          next: value,
          offset,
          onError,
          parentIndent: bs.indent,
          startOnNewline: true
        });
        if (!props.found) {
          if (props.anchor || props.tag || value) {
            if (value?.type === "block-seq")
              onError(props.end, "BAD_INDENT", "All sequence items must start at the same column");
            else
              onError(offset, "MISSING_CHAR", "Sequence item without - indicator");
          } else {
            commentEnd = props.end;
            if (props.comment)
              seq.comment = props.comment;
            continue;
          }
        }
        const node = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, start, null, props, onError);
        if (ctx.schema.compat)
          utilFlowIndentCheck.flowIndentCheck(bs.indent, value, onError);
        offset = node.range[2];
        seq.items.push(node);
      }
      seq.range = [bs.offset, offset, commentEnd ?? offset];
      return seq;
    }
    exports.resolveBlockSeq = resolveBlockSeq;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/resolve-end.js
var require_resolve_end = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/resolve-end.js"(exports) {
    "use strict";
    function resolveEnd(end, offset, reqSpace, onError) {
      let comment = "";
      if (end) {
        let hasSpace = false;
        let sep = "";
        for (const token of end) {
          const { source, type } = token;
          switch (type) {
            case "space":
              hasSpace = true;
              break;
            case "comment": {
              if (reqSpace && !hasSpace)
                onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
              const cb = source.substring(1) || " ";
              if (!comment)
                comment = cb;
              else
                comment += sep + cb;
              sep = "";
              break;
            }
            case "newline":
              if (comment)
                sep += source;
              hasSpace = true;
              break;
            default:
              onError(token, "UNEXPECTED_TOKEN", `Unexpected ${type} at node end`);
          }
          offset += source.length;
        }
      }
      return { comment, offset };
    }
    exports.resolveEnd = resolveEnd;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/resolve-flow-collection.js
var require_resolve_flow_collection = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/resolve-flow-collection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var resolveEnd = require_resolve_end();
    var resolveProps = require_resolve_props();
    var utilContainsNewline = require_util_contains_newline();
    var utilMapIncludes = require_util_map_includes();
    var blockMsg = "Block collections are not allowed within flow collections";
    var isBlock = (token) => token && (token.type === "block-map" || token.type === "block-seq");
    function resolveFlowCollection({ composeNode, composeEmptyNode }, ctx, fc, onError, tag) {
      const isMap = fc.start.source === "{";
      const fcName = isMap ? "flow map" : "flow sequence";
      const NodeClass = tag?.nodeClass ?? (isMap ? YAMLMap.YAMLMap : YAMLSeq.YAMLSeq);
      const coll = new NodeClass(ctx.schema);
      coll.flow = true;
      const atRoot = ctx.atRoot;
      if (atRoot)
        ctx.atRoot = false;
      if (ctx.atKey)
        ctx.atKey = false;
      let offset = fc.offset + fc.start.source.length;
      for (let i = 0; i < fc.items.length; ++i) {
        const collItem = fc.items[i];
        const { start, key, sep, value } = collItem;
        const props = resolveProps.resolveProps(start, {
          flow: fcName,
          indicator: "explicit-key-ind",
          next: key ?? sep?.[0],
          offset,
          onError,
          parentIndent: fc.indent,
          startOnNewline: false
        });
        if (!props.found) {
          if (!props.anchor && !props.tag && !sep && !value) {
            if (i === 0 && props.comma)
              onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
            else if (i < fc.items.length - 1)
              onError(props.start, "UNEXPECTED_TOKEN", `Unexpected empty item in ${fcName}`);
            if (props.comment) {
              if (coll.comment)
                coll.comment += "\n" + props.comment;
              else
                coll.comment = props.comment;
            }
            offset = props.end;
            continue;
          }
          if (!isMap && ctx.options.strict && utilContainsNewline.containsNewline(key))
            onError(
              key,
              // checked by containsNewline()
              "MULTILINE_IMPLICIT_KEY",
              "Implicit keys of flow sequence pairs need to be on a single line"
            );
        }
        if (i === 0) {
          if (props.comma)
            onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
        } else {
          if (!props.comma)
            onError(props.start, "MISSING_CHAR", `Missing , between ${fcName} items`);
          if (props.comment) {
            let prevItemComment = "";
            loop: for (const st of start) {
              switch (st.type) {
                case "comma":
                case "space":
                  break;
                case "comment":
                  prevItemComment = st.source.substring(1);
                  break loop;
                default:
                  break loop;
              }
            }
            if (prevItemComment) {
              let prev = coll.items[coll.items.length - 1];
              if (identity.isPair(prev))
                prev = prev.value ?? prev.key;
              if (prev.comment)
                prev.comment += "\n" + prevItemComment;
              else
                prev.comment = prevItemComment;
              props.comment = props.comment.substring(prevItemComment.length + 1);
            }
          }
        }
        if (!isMap && !sep && !props.found) {
          const valueNode = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, sep, null, props, onError);
          coll.items.push(valueNode);
          offset = valueNode.range[2];
          if (isBlock(value))
            onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
        } else {
          ctx.atKey = true;
          const keyStart = props.end;
          const keyNode = key ? composeNode(ctx, key, props, onError) : composeEmptyNode(ctx, keyStart, start, null, props, onError);
          if (isBlock(key))
            onError(keyNode.range, "BLOCK_IN_FLOW", blockMsg);
          ctx.atKey = false;
          const valueProps = resolveProps.resolveProps(sep ?? [], {
            flow: fcName,
            indicator: "map-value-ind",
            next: value,
            offset: keyNode.range[2],
            onError,
            parentIndent: fc.indent,
            startOnNewline: false
          });
          if (valueProps.found) {
            if (!isMap && !props.found && ctx.options.strict) {
              if (sep)
                for (const st of sep) {
                  if (st === valueProps.found)
                    break;
                  if (st.type === "newline") {
                    onError(st, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
                    break;
                  }
                }
              if (props.start < valueProps.found.offset - 1024)
                onError(valueProps.found, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit flow sequence key");
            }
          } else if (value) {
            if ("source" in value && value.source?.[0] === ":")
              onError(value, "MISSING_CHAR", `Missing space after : in ${fcName}`);
            else
              onError(valueProps.start, "MISSING_CHAR", `Missing , or : between ${fcName} items`);
          }
          const valueNode = value ? composeNode(ctx, value, valueProps, onError) : valueProps.found ? composeEmptyNode(ctx, valueProps.end, sep, null, valueProps, onError) : null;
          if (valueNode) {
            if (isBlock(value))
              onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
          } else if (valueProps.comment) {
            if (keyNode.comment)
              keyNode.comment += "\n" + valueProps.comment;
            else
              keyNode.comment = valueProps.comment;
          }
          const pair = new Pair.Pair(keyNode, valueNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          if (isMap) {
            const map = coll;
            if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode))
              onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
            map.items.push(pair);
          } else {
            const map = new YAMLMap.YAMLMap(ctx.schema);
            map.flow = true;
            map.items.push(pair);
            const endRange = (valueNode ?? keyNode).range;
            map.range = [keyNode.range[0], endRange[1], endRange[2]];
            coll.items.push(map);
          }
          offset = valueNode ? valueNode.range[2] : valueProps.end;
        }
      }
      const expectedEnd = isMap ? "}" : "]";
      const [ce, ...ee] = fc.end;
      let cePos = offset;
      if (ce?.source === expectedEnd)
        cePos = ce.offset + ce.source.length;
      else {
        const name = fcName[0].toUpperCase() + fcName.substring(1);
        const msg = atRoot ? `${name} must end with a ${expectedEnd}` : `${name} in block collection must be sufficiently indented and end with a ${expectedEnd}`;
        onError(offset, atRoot ? "MISSING_CHAR" : "BAD_INDENT", msg);
        if (ce && ce.source.length !== 1)
          ee.unshift(ce);
      }
      if (ee.length > 0) {
        const end = resolveEnd.resolveEnd(ee, cePos, ctx.options.strict, onError);
        if (end.comment) {
          if (coll.comment)
            coll.comment += "\n" + end.comment;
          else
            coll.comment = end.comment;
        }
        coll.range = [fc.offset, cePos, end.offset];
      } else {
        coll.range = [fc.offset, cePos, cePos];
      }
      return coll;
    }
    exports.resolveFlowCollection = resolveFlowCollection;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/compose-collection.js
var require_compose_collection = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/compose-collection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var resolveBlockMap = require_resolve_block_map();
    var resolveBlockSeq = require_resolve_block_seq();
    var resolveFlowCollection = require_resolve_flow_collection();
    function resolveCollection(CN, ctx, token, onError, tagName, tag) {
      const coll = token.type === "block-map" ? resolveBlockMap.resolveBlockMap(CN, ctx, token, onError, tag) : token.type === "block-seq" ? resolveBlockSeq.resolveBlockSeq(CN, ctx, token, onError, tag) : resolveFlowCollection.resolveFlowCollection(CN, ctx, token, onError, tag);
      const Coll = coll.constructor;
      if (tagName === "!" || tagName === Coll.tagName) {
        coll.tag = Coll.tagName;
        return coll;
      }
      if (tagName)
        coll.tag = tagName;
      return coll;
    }
    function composeCollection(CN, ctx, token, props, onError) {
      const tagToken = props.tag;
      const tagName = !tagToken ? null : ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg));
      if (token.type === "block-seq") {
        const { anchor, newlineAfterProp: nl } = props;
        const lastProp = anchor && tagToken ? anchor.offset > tagToken.offset ? anchor : tagToken : anchor ?? tagToken;
        if (lastProp && (!nl || nl.offset < lastProp.offset)) {
          const message = "Missing newline after block sequence props";
          onError(lastProp, "MISSING_CHAR", message);
        }
      }
      const expType = token.type === "block-map" ? "map" : token.type === "block-seq" ? "seq" : token.start.source === "{" ? "map" : "seq";
      if (!tagToken || !tagName || tagName === "!" || tagName === YAMLMap.YAMLMap.tagName && expType === "map" || tagName === YAMLSeq.YAMLSeq.tagName && expType === "seq") {
        return resolveCollection(CN, ctx, token, onError, tagName);
      }
      let tag = ctx.schema.tags.find((t) => t.tag === tagName && t.collection === expType);
      if (!tag) {
        const kt = ctx.schema.knownTags[tagName];
        if (kt?.collection === expType) {
          ctx.schema.tags.push(Object.assign({}, kt, { default: false }));
          tag = kt;
        } else {
          if (kt) {
            onError(tagToken, "BAD_COLLECTION_TYPE", `${kt.tag} used for ${expType} collection, but expects ${kt.collection ?? "scalar"}`, true);
          } else {
            onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, true);
          }
          return resolveCollection(CN, ctx, token, onError, tagName);
        }
      }
      const coll = resolveCollection(CN, ctx, token, onError, tagName, tag);
      const res = tag.resolve?.(coll, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg), ctx.options) ?? coll;
      const node = identity.isNode(res) ? res : new Scalar.Scalar(res);
      node.range = coll.range;
      node.tag = tagName;
      if (tag?.format)
        node.format = tag.format;
      return node;
    }
    exports.composeCollection = composeCollection;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/resolve-block-scalar.js
var require_resolve_block_scalar = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/resolve-block-scalar.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    function resolveBlockScalar(ctx, scalar, onError) {
      const start = scalar.offset;
      const header = parseBlockScalarHeader(scalar, ctx.options.strict, onError);
      if (!header)
        return { value: "", type: null, comment: "", range: [start, start, start] };
      const type = header.mode === ">" ? Scalar.Scalar.BLOCK_FOLDED : Scalar.Scalar.BLOCK_LITERAL;
      const lines = scalar.source ? splitLines(scalar.source) : [];
      let chompStart = lines.length;
      for (let i = lines.length - 1; i >= 0; --i) {
        const content = lines[i][1];
        if (content === "" || content === "\r")
          chompStart = i;
        else
          break;
      }
      if (chompStart === 0) {
        const value2 = header.chomp === "+" && lines.length > 0 ? "\n".repeat(Math.max(1, lines.length - 1)) : "";
        let end2 = start + header.length;
        if (scalar.source)
          end2 += scalar.source.length;
        return { value: value2, type, comment: header.comment, range: [start, end2, end2] };
      }
      let trimIndent = scalar.indent + header.indent;
      let offset = scalar.offset + header.length;
      let contentStart = 0;
      for (let i = 0; i < chompStart; ++i) {
        const [indent, content] = lines[i];
        if (content === "" || content === "\r") {
          if (header.indent === 0 && indent.length > trimIndent)
            trimIndent = indent.length;
        } else {
          if (indent.length < trimIndent) {
            const message = "Block scalars with more-indented leading empty lines must use an explicit indentation indicator";
            onError(offset + indent.length, "MISSING_CHAR", message);
          }
          if (header.indent === 0)
            trimIndent = indent.length;
          contentStart = i;
          if (trimIndent === 0 && !ctx.atRoot) {
            const message = "Block scalar values in collections must be indented";
            onError(offset, "BAD_INDENT", message);
          }
          break;
        }
        offset += indent.length + content.length + 1;
      }
      for (let i = lines.length - 1; i >= chompStart; --i) {
        if (lines[i][0].length > trimIndent)
          chompStart = i + 1;
      }
      let value = "";
      let sep = "";
      let prevMoreIndented = false;
      for (let i = 0; i < contentStart; ++i)
        value += lines[i][0].slice(trimIndent) + "\n";
      for (let i = contentStart; i < chompStart; ++i) {
        let [indent, content] = lines[i];
        offset += indent.length + content.length + 1;
        const crlf = content[content.length - 1] === "\r";
        if (crlf)
          content = content.slice(0, -1);
        if (content && indent.length < trimIndent) {
          const src = header.indent ? "explicit indentation indicator" : "first line";
          const message = `Block scalar lines must not be less indented than their ${src}`;
          onError(offset - content.length - (crlf ? 2 : 1), "BAD_INDENT", message);
          indent = "";
        }
        if (type === Scalar.Scalar.BLOCK_LITERAL) {
          value += sep + indent.slice(trimIndent) + content;
          sep = "\n";
        } else if (indent.length > trimIndent || content[0] === "	") {
          if (sep === " ")
            sep = "\n";
          else if (!prevMoreIndented && sep === "\n")
            sep = "\n\n";
          value += sep + indent.slice(trimIndent) + content;
          sep = "\n";
          prevMoreIndented = true;
        } else if (content === "") {
          if (sep === "\n")
            value += "\n";
          else
            sep = "\n";
        } else {
          value += sep + content;
          sep = " ";
          prevMoreIndented = false;
        }
      }
      switch (header.chomp) {
        case "-":
          break;
        case "+":
          for (let i = chompStart; i < lines.length; ++i)
            value += "\n" + lines[i][0].slice(trimIndent);
          if (value[value.length - 1] !== "\n")
            value += "\n";
          break;
        default:
          value += "\n";
      }
      const end = start + header.length + scalar.source.length;
      return { value, type, comment: header.comment, range: [start, end, end] };
    }
    function parseBlockScalarHeader({ offset, props }, strict, onError) {
      if (props[0].type !== "block-scalar-header") {
        onError(props[0], "IMPOSSIBLE", "Block scalar header not found");
        return null;
      }
      const { source } = props[0];
      const mode = source[0];
      let indent = 0;
      let chomp = "";
      let error = -1;
      for (let i = 1; i < source.length; ++i) {
        const ch = source[i];
        if (!chomp && (ch === "-" || ch === "+"))
          chomp = ch;
        else {
          const n = Number(ch);
          if (!indent && n)
            indent = n;
          else if (error === -1)
            error = offset + i;
        }
      }
      if (error !== -1)
        onError(error, "UNEXPECTED_TOKEN", `Block scalar header includes extra characters: ${source}`);
      let hasSpace = false;
      let comment = "";
      let length = source.length;
      for (let i = 1; i < props.length; ++i) {
        const token = props[i];
        switch (token.type) {
          case "space":
            hasSpace = true;
          // fallthrough
          case "newline":
            length += token.source.length;
            break;
          case "comment":
            if (strict && !hasSpace) {
              const message = "Comments must be separated from other tokens by white space characters";
              onError(token, "MISSING_CHAR", message);
            }
            length += token.source.length;
            comment = token.source.substring(1);
            break;
          case "error":
            onError(token, "UNEXPECTED_TOKEN", token.message);
            length += token.source.length;
            break;
          /* istanbul ignore next should not happen */
          default: {
            const message = `Unexpected token in block scalar header: ${token.type}`;
            onError(token, "UNEXPECTED_TOKEN", message);
            const ts = token.source;
            if (ts && typeof ts === "string")
              length += ts.length;
          }
        }
      }
      return { mode, indent, chomp, comment, length };
    }
    function splitLines(source) {
      const split = source.split(/\n( *)/);
      const first = split[0];
      const m = first.match(/^( *)/);
      const line0 = m?.[1] ? [m[1], first.slice(m[1].length)] : ["", first];
      const lines = [line0];
      for (let i = 1; i < split.length; i += 2)
        lines.push([split[i], split[i + 1]]);
      return lines;
    }
    exports.resolveBlockScalar = resolveBlockScalar;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/resolve-flow-scalar.js
var require_resolve_flow_scalar = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/resolve-flow-scalar.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var resolveEnd = require_resolve_end();
    function resolveFlowScalar(scalar, strict, onError) {
      const { offset, type, source, end } = scalar;
      let _type;
      let value;
      const _onError = (rel, code, msg) => onError(offset + rel, code, msg);
      switch (type) {
        case "scalar":
          _type = Scalar.Scalar.PLAIN;
          value = plainValue(source, _onError);
          break;
        case "single-quoted-scalar":
          _type = Scalar.Scalar.QUOTE_SINGLE;
          value = singleQuotedValue(source, _onError);
          break;
        case "double-quoted-scalar":
          _type = Scalar.Scalar.QUOTE_DOUBLE;
          value = doubleQuotedValue(source, _onError);
          break;
        /* istanbul ignore next should not happen */
        default:
          onError(scalar, "UNEXPECTED_TOKEN", `Expected a flow scalar value, but found: ${type}`);
          return {
            value: "",
            type: null,
            comment: "",
            range: [offset, offset + source.length, offset + source.length]
          };
      }
      const valueEnd = offset + source.length;
      const re = resolveEnd.resolveEnd(end, valueEnd, strict, onError);
      return {
        value,
        type: _type,
        comment: re.comment,
        range: [offset, valueEnd, re.offset]
      };
    }
    function plainValue(source, onError) {
      let badChar = "";
      switch (source[0]) {
        /* istanbul ignore next should not happen */
        case "	":
          badChar = "a tab character";
          break;
        case ",":
          badChar = "flow indicator character ,";
          break;
        case "%":
          badChar = "directive indicator character %";
          break;
        case "|":
        case ">": {
          badChar = `block scalar indicator ${source[0]}`;
          break;
        }
        case "@":
        case "`": {
          badChar = `reserved character ${source[0]}`;
          break;
        }
      }
      if (badChar)
        onError(0, "BAD_SCALAR_START", `Plain value cannot start with ${badChar}`);
      return unfoldLines(source);
    }
    function singleQuotedValue(source, onError) {
      if (source[source.length - 1] !== "'" || source.length === 1)
        onError(source.length, "MISSING_CHAR", "Missing closing 'quote");
      return unfoldLines(source.slice(1, -1)).replace(/''/g, "'");
    }
    function unfoldLines(source) {
      const line = /(.*?)\r?\n/sy;
      let match = line.exec(source);
      if (!match)
        return source;
      let trimEnd, trimBoth;
      try {
        trimEnd = new RegExp("(?<![ 	])[ 	]+$");
        trimBoth = new RegExp("^[ 	]+|(?<![ 	])[ 	]+$", "g");
      } catch {
        trimEnd = /[ \t]+$/;
        trimBoth = /^[ \t]+|[ \t]+$/g;
      }
      let res = match[1].replace(trimEnd, "");
      let sep = " ";
      let pos = line.lastIndex;
      while (match = line.exec(source)) {
        const lm = match[1].replace(trimBoth, "");
        if (lm === "") {
          if (sep === "\n")
            res += sep;
          else
            sep = "\n";
        } else {
          res += sep + lm;
          sep = " ";
        }
        pos = line.lastIndex;
      }
      const last = /[ \t]*(.*)/sy;
      last.lastIndex = pos;
      match = last.exec(source);
      return res + sep + (match?.[1] ?? "");
    }
    function doubleQuotedValue(source, onError) {
      let res = "";
      for (let i = 1; i < source.length - 1; ++i) {
        const ch = source[i];
        if (ch === "\r" && source[i + 1] === "\n")
          continue;
        if (ch === "\n") {
          const { fold, offset } = foldNewline(source, i);
          res += fold;
          i = offset;
        } else if (ch === "\\") {
          let next = source[++i];
          const cc = escapeCodes[next];
          if (cc)
            res += cc;
          else if (next === "\n") {
            next = source[i + 1];
            while (next === " " || next === "	")
              next = source[++i + 1];
          } else if (next === "\r" && source[i + 1] === "\n") {
            next = source[++i + 1];
            while (next === " " || next === "	")
              next = source[++i + 1];
          } else if (next === "x" || next === "u" || next === "U") {
            const length = next === "x" ? 2 : next === "u" ? 4 : 8;
            res += parseCharCode(source, i + 1, length, onError);
            i += length;
          } else {
            const raw = source.substr(i - 1, 2);
            onError(i - 1, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
            res += raw;
          }
        } else if (ch === " " || ch === "	") {
          const wsStart = i;
          let next = source[i + 1];
          while (next === " " || next === "	")
            next = source[++i + 1];
          if (next !== "\n" && !(next === "\r" && source[i + 2] === "\n"))
            res += i > wsStart ? source.slice(wsStart, i + 1) : ch;
        } else {
          res += ch;
        }
      }
      if (source[source.length - 1] !== '"' || source.length === 1)
        onError(source.length, "MISSING_CHAR", 'Missing closing "quote');
      return res;
    }
    function foldNewline(source, offset) {
      let fold = "";
      let ch = source[offset + 1];
      while (ch === " " || ch === "	" || ch === "\n" || ch === "\r") {
        if (ch === "\r" && source[offset + 2] !== "\n")
          break;
        if (ch === "\n")
          fold += "\n";
        offset += 1;
        ch = source[offset + 1];
      }
      if (!fold)
        fold = " ";
      return { fold, offset };
    }
    var escapeCodes = {
      "0": "\0",
      // null character
      a: "\x07",
      // bell character
      b: "\b",
      // backspace
      e: "\x1B",
      // escape character
      f: "\f",
      // form feed
      n: "\n",
      // line feed
      r: "\r",
      // carriage return
      t: "	",
      // horizontal tab
      v: "\v",
      // vertical tab
      N: "\x85",
      // Unicode next line
      _: "\xA0",
      // Unicode non-breaking space
      L: "\u2028",
      // Unicode line separator
      P: "\u2029",
      // Unicode paragraph separator
      " ": " ",
      '"': '"',
      "/": "/",
      "\\": "\\",
      "	": "	"
    };
    function parseCharCode(source, offset, length, onError) {
      const cc = source.substr(offset, length);
      const ok = cc.length === length && /^[0-9a-fA-F]+$/.test(cc);
      const code = ok ? parseInt(cc, 16) : NaN;
      try {
        return String.fromCodePoint(code);
      } catch {
        const raw = source.substr(offset - 2, length + 2);
        onError(offset - 2, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
        return raw;
      }
    }
    exports.resolveFlowScalar = resolveFlowScalar;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/compose-scalar.js
var require_compose_scalar = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/compose-scalar.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var resolveBlockScalar = require_resolve_block_scalar();
    var resolveFlowScalar = require_resolve_flow_scalar();
    function composeScalar(ctx, token, tagToken, onError) {
      const { value, type, comment, range } = token.type === "block-scalar" ? resolveBlockScalar.resolveBlockScalar(ctx, token, onError) : resolveFlowScalar.resolveFlowScalar(token, ctx.options.strict, onError);
      const tagName = tagToken ? ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg)) : null;
      let tag;
      if (ctx.options.stringKeys && ctx.atKey) {
        tag = ctx.schema[identity.SCALAR];
      } else if (tagName)
        tag = findScalarTagByName(ctx.schema, value, tagName, tagToken, onError);
      else if (token.type === "scalar")
        tag = findScalarTagByTest(ctx, value, token, onError);
      else
        tag = ctx.schema[identity.SCALAR];
      let scalar;
      try {
        const res = tag.resolve(value, (msg) => onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg), ctx.options);
        scalar = identity.isScalar(res) ? res : new Scalar.Scalar(res);
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg);
        scalar = new Scalar.Scalar(value);
      }
      scalar.range = range;
      scalar.source = value;
      if (type)
        scalar.type = type;
      if (tagName)
        scalar.tag = tagName;
      if (tag.format)
        scalar.format = tag.format;
      if (comment)
        scalar.comment = comment;
      return scalar;
    }
    function findScalarTagByName(schema, value, tagName, tagToken, onError) {
      if (tagName === "!")
        return schema[identity.SCALAR];
      const matchWithTest = [];
      for (const tag of schema.tags) {
        if (!tag.collection && tag.tag === tagName) {
          if (tag.default && tag.test)
            matchWithTest.push(tag);
          else
            return tag;
        }
      }
      for (const tag of matchWithTest)
        if (tag.test?.test(value))
          return tag;
      const kt = schema.knownTags[tagName];
      if (kt && !kt.collection) {
        schema.tags.push(Object.assign({}, kt, { default: false, test: void 0 }));
        return kt;
      }
      onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, tagName !== "tag:yaml.org,2002:str");
      return schema[identity.SCALAR];
    }
    function findScalarTagByTest({ atKey, directives, schema }, value, token, onError) {
      const tag = schema.tags.find((tag2) => (tag2.default === true || atKey && tag2.default === "key") && tag2.test?.test(value)) || schema[identity.SCALAR];
      if (schema.compat) {
        const compat = schema.compat.find((tag2) => tag2.default && tag2.test?.test(value)) ?? schema[identity.SCALAR];
        if (tag.tag !== compat.tag) {
          const ts = directives.tagString(tag.tag);
          const cs = directives.tagString(compat.tag);
          const msg = `Value may be parsed as either ${ts} or ${cs}`;
          onError(token, "TAG_RESOLVE_FAILED", msg, true);
        }
      }
      return tag;
    }
    exports.composeScalar = composeScalar;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/util-empty-scalar-position.js
var require_util_empty_scalar_position = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/util-empty-scalar-position.js"(exports) {
    "use strict";
    function emptyScalarPosition(offset, before, pos) {
      if (before) {
        pos ?? (pos = before.length);
        for (let i = pos - 1; i >= 0; --i) {
          let st = before[i];
          switch (st.type) {
            case "space":
            case "comment":
            case "newline":
              offset -= st.source.length;
              continue;
          }
          st = before[++i];
          while (st?.type === "space") {
            offset += st.source.length;
            st = before[++i];
          }
          break;
        }
      }
      return offset;
    }
    exports.emptyScalarPosition = emptyScalarPosition;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/compose-node.js
var require_compose_node = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/compose-node.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var identity = require_identity();
    var composeCollection = require_compose_collection();
    var composeScalar = require_compose_scalar();
    var resolveEnd = require_resolve_end();
    var utilEmptyScalarPosition = require_util_empty_scalar_position();
    var CN = { composeNode, composeEmptyNode };
    function composeNode(ctx, token, props, onError) {
      const atKey = ctx.atKey;
      const { spaceBefore, comment, anchor, tag } = props;
      let node;
      let isSrcToken = true;
      switch (token.type) {
        case "alias":
          node = composeAlias(ctx, token, onError);
          if (anchor || tag)
            onError(token, "ALIAS_PROPS", "An alias node must not specify any properties");
          break;
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
        case "block-scalar":
          node = composeScalar.composeScalar(ctx, token, tag, onError);
          if (anchor)
            node.anchor = anchor.source.substring(1);
          break;
        case "block-map":
        case "block-seq":
        case "flow-collection":
          try {
            node = composeCollection.composeCollection(CN, ctx, token, props, onError);
            if (anchor)
              node.anchor = anchor.source.substring(1);
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            onError(token, "RESOURCE_EXHAUSTION", message);
          }
          break;
        default: {
          const message = token.type === "error" ? token.message : `Unsupported token (type: ${token.type})`;
          onError(token, "UNEXPECTED_TOKEN", message);
          isSrcToken = false;
        }
      }
      node ?? (node = composeEmptyNode(ctx, token.offset, void 0, null, props, onError));
      if (anchor && node.anchor === "")
        onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
      if (atKey && ctx.options.stringKeys && (!identity.isScalar(node) || typeof node.value !== "string" || node.tag && node.tag !== "tag:yaml.org,2002:str")) {
        const msg = "With stringKeys, all keys must be strings";
        onError(tag ?? token, "NON_STRING_KEY", msg);
      }
      if (spaceBefore)
        node.spaceBefore = true;
      if (comment) {
        if (token.type === "scalar" && token.source === "")
          node.comment = comment;
        else
          node.commentBefore = comment;
      }
      if (ctx.options.keepSourceTokens && isSrcToken)
        node.srcToken = token;
      return node;
    }
    function composeEmptyNode(ctx, offset, before, pos, { spaceBefore, comment, anchor, tag, end }, onError) {
      const token = {
        type: "scalar",
        offset: utilEmptyScalarPosition.emptyScalarPosition(offset, before, pos),
        indent: -1,
        source: ""
      };
      const node = composeScalar.composeScalar(ctx, token, tag, onError);
      if (anchor) {
        node.anchor = anchor.source.substring(1);
        if (node.anchor === "")
          onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
      }
      if (spaceBefore)
        node.spaceBefore = true;
      if (comment) {
        node.comment = comment;
        node.range[2] = end;
      }
      return node;
    }
    function composeAlias({ options }, { offset, source, end }, onError) {
      const alias = new Alias.Alias(source.substring(1));
      if (alias.source === "")
        onError(offset, "BAD_ALIAS", "Alias cannot be an empty string");
      if (alias.source.endsWith(":"))
        onError(offset + source.length - 1, "BAD_ALIAS", "Alias ending in : is ambiguous", true);
      const valueEnd = offset + source.length;
      const re = resolveEnd.resolveEnd(end, valueEnd, options.strict, onError);
      alias.range = [offset, valueEnd, re.offset];
      if (re.comment)
        alias.comment = re.comment;
      return alias;
    }
    exports.composeEmptyNode = composeEmptyNode;
    exports.composeNode = composeNode;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/compose-doc.js
var require_compose_doc = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/compose-doc.js"(exports) {
    "use strict";
    var Document = require_Document();
    var composeNode = require_compose_node();
    var resolveEnd = require_resolve_end();
    var resolveProps = require_resolve_props();
    function composeDoc(options, directives, { offset, start, value, end }, onError) {
      const opts = Object.assign({ _directives: directives }, options);
      const doc = new Document.Document(void 0, opts);
      const ctx = {
        atKey: false,
        atRoot: true,
        directives: doc.directives,
        options: doc.options,
        schema: doc.schema
      };
      const props = resolveProps.resolveProps(start, {
        indicator: "doc-start",
        next: value ?? end?.[0],
        offset,
        onError,
        parentIndent: 0,
        startOnNewline: true
      });
      if (props.found) {
        doc.directives.docStart = true;
        if (value && (value.type === "block-map" || value.type === "block-seq") && !props.hasNewline)
          onError(props.end, "MISSING_CHAR", "Block collection cannot start on same line with directives-end marker");
      }
      doc.contents = value ? composeNode.composeNode(ctx, value, props, onError) : composeNode.composeEmptyNode(ctx, props.end, start, null, props, onError);
      const contentEnd = doc.contents.range[2];
      const re = resolveEnd.resolveEnd(end, contentEnd, false, onError);
      if (re.comment)
        doc.comment = re.comment;
      doc.range = [offset, contentEnd, re.offset];
      return doc;
    }
    exports.composeDoc = composeDoc;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/composer.js
var require_composer = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/composer.js"(exports) {
    "use strict";
    var node_process = __require("process");
    var directives = require_directives();
    var Document = require_Document();
    var errors = require_errors();
    var identity = require_identity();
    var composeDoc = require_compose_doc();
    var resolveEnd = require_resolve_end();
    function getErrorPos(src) {
      if (typeof src === "number")
        return [src, src + 1];
      if (Array.isArray(src))
        return src.length === 2 ? src : [src[0], src[1]];
      const { offset, source } = src;
      return [offset, offset + (typeof source === "string" ? source.length : 1)];
    }
    function parsePrelude(prelude) {
      let comment = "";
      let atComment = false;
      let afterEmptyLine = false;
      for (let i = 0; i < prelude.length; ++i) {
        const source = prelude[i];
        switch (source[0]) {
          case "#":
            comment += (comment === "" ? "" : afterEmptyLine ? "\n\n" : "\n") + (source.substring(1) || " ");
            atComment = true;
            afterEmptyLine = false;
            break;
          case "%":
            if (prelude[i + 1]?.[0] !== "#")
              i += 1;
            atComment = false;
            break;
          default:
            if (!atComment)
              afterEmptyLine = true;
            atComment = false;
        }
      }
      return { comment, afterEmptyLine };
    }
    var Composer = class {
      constructor(options = {}) {
        this.doc = null;
        this.atDirectives = false;
        this.prelude = [];
        this.errors = [];
        this.warnings = [];
        this.onError = (source, code, message, warning) => {
          const pos = getErrorPos(source);
          if (warning)
            this.warnings.push(new errors.YAMLWarning(pos, code, message));
          else
            this.errors.push(new errors.YAMLParseError(pos, code, message));
        };
        this.directives = new directives.Directives({ version: options.version || "1.2" });
        this.options = options;
      }
      decorate(doc, afterDoc) {
        const { comment, afterEmptyLine } = parsePrelude(this.prelude);
        if (comment) {
          const dc = doc.contents;
          if (afterDoc) {
            doc.comment = doc.comment ? `${doc.comment}
${comment}` : comment;
          } else if (afterEmptyLine || doc.directives.docStart || !dc) {
            doc.commentBefore = comment;
          } else if (identity.isCollection(dc) && !dc.flow && dc.items.length > 0) {
            let it = dc.items[0];
            if (identity.isPair(it))
              it = it.key;
            const cb = it.commentBefore;
            it.commentBefore = cb ? `${comment}
${cb}` : comment;
          } else {
            const cb = dc.commentBefore;
            dc.commentBefore = cb ? `${comment}
${cb}` : comment;
          }
        }
        if (afterDoc) {
          for (let i = 0; i < this.errors.length; ++i)
            doc.errors.push(this.errors[i]);
          for (let i = 0; i < this.warnings.length; ++i)
            doc.warnings.push(this.warnings[i]);
        } else {
          doc.errors = this.errors;
          doc.warnings = this.warnings;
        }
        this.prelude = [];
        this.errors = [];
        this.warnings = [];
      }
      /**
       * Current stream status information.
       *
       * Mostly useful at the end of input for an empty stream.
       */
      streamInfo() {
        return {
          comment: parsePrelude(this.prelude).comment,
          directives: this.directives,
          errors: this.errors,
          warnings: this.warnings
        };
      }
      /**
       * Compose tokens into documents.
       *
       * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
       * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
       */
      *compose(tokens, forceDoc = false, endOffset = -1) {
        for (const token of tokens)
          yield* this.next(token);
        yield* this.end(forceDoc, endOffset);
      }
      /** Advance the composer by one CST token. */
      *next(token) {
        if (node_process.env.LOG_STREAM)
          console.dir(token, { depth: null });
        switch (token.type) {
          case "directive":
            this.directives.add(token.source, (offset, message, warning) => {
              const pos = getErrorPos(token);
              pos[0] += offset;
              this.onError(pos, "BAD_DIRECTIVE", message, warning);
            });
            this.prelude.push(token.source);
            this.atDirectives = true;
            break;
          case "document": {
            const doc = composeDoc.composeDoc(this.options, this.directives, token, this.onError);
            if (this.atDirectives && !doc.directives.docStart)
              this.onError(token, "MISSING_CHAR", "Missing directives-end/doc-start indicator line");
            this.decorate(doc, false);
            if (this.doc)
              yield this.doc;
            this.doc = doc;
            this.atDirectives = false;
            break;
          }
          case "byte-order-mark":
          case "space":
            break;
          case "comment":
          case "newline":
            this.prelude.push(token.source);
            break;
          case "error": {
            const msg = token.source ? `${token.message}: ${JSON.stringify(token.source)}` : token.message;
            const error = new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg);
            if (this.atDirectives || !this.doc)
              this.errors.push(error);
            else
              this.doc.errors.push(error);
            break;
          }
          case "doc-end": {
            if (!this.doc) {
              const msg = "Unexpected doc-end without preceding document";
              this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg));
              break;
            }
            this.doc.directives.docEnd = true;
            const end = resolveEnd.resolveEnd(token.end, token.offset + token.source.length, this.doc.options.strict, this.onError);
            this.decorate(this.doc, true);
            if (end.comment) {
              const dc = this.doc.comment;
              this.doc.comment = dc ? `${dc}
${end.comment}` : end.comment;
            }
            this.doc.range[2] = end.offset;
            break;
          }
          default:
            this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", `Unsupported token ${token.type}`));
        }
      }
      /**
       * Call at end of input to yield any remaining document.
       *
       * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
       * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
       */
      *end(forceDoc = false, endOffset = -1) {
        if (this.doc) {
          this.decorate(this.doc, true);
          yield this.doc;
          this.doc = null;
        } else if (forceDoc) {
          const opts = Object.assign({ _directives: this.directives }, this.options);
          const doc = new Document.Document(void 0, opts);
          if (this.atDirectives)
            this.onError(endOffset, "MISSING_CHAR", "Missing directives-end indicator line");
          doc.range = [0, endOffset, endOffset];
          this.decorate(doc, false);
          yield doc;
        }
      }
    };
    exports.Composer = Composer;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/parse/cst-scalar.js
var require_cst_scalar = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/parse/cst-scalar.js"(exports) {
    "use strict";
    var resolveBlockScalar = require_resolve_block_scalar();
    var resolveFlowScalar = require_resolve_flow_scalar();
    var errors = require_errors();
    var stringifyString = require_stringifyString();
    function resolveAsScalar(token, strict = true, onError) {
      if (token) {
        const _onError = (pos, code, message) => {
          const offset = typeof pos === "number" ? pos : Array.isArray(pos) ? pos[0] : pos.offset;
          if (onError)
            onError(offset, code, message);
          else
            throw new errors.YAMLParseError([offset, offset + 1], code, message);
        };
        switch (token.type) {
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return resolveFlowScalar.resolveFlowScalar(token, strict, _onError);
          case "block-scalar":
            return resolveBlockScalar.resolveBlockScalar({ options: { strict } }, token, _onError);
        }
      }
      return null;
    }
    function createScalarToken(value, context) {
      const { implicitKey = false, indent, inFlow = false, offset = -1, type = "PLAIN" } = context;
      const source = stringifyString.stringifyString({ type, value }, {
        implicitKey,
        indent: indent > 0 ? " ".repeat(indent) : "",
        inFlow,
        options: { blockQuote: true, lineWidth: -1 }
      });
      const end = context.end ?? [
        { type: "newline", offset: -1, indent, source: "\n" }
      ];
      switch (source[0]) {
        case "|":
        case ">": {
          const he = source.indexOf("\n");
          const head = source.substring(0, he);
          const body = source.substring(he + 1) + "\n";
          const props = [
            { type: "block-scalar-header", offset, indent, source: head }
          ];
          if (!addEndtoBlockProps(props, end))
            props.push({ type: "newline", offset: -1, indent, source: "\n" });
          return { type: "block-scalar", offset, indent, props, source: body };
        }
        case '"':
          return { type: "double-quoted-scalar", offset, indent, source, end };
        case "'":
          return { type: "single-quoted-scalar", offset, indent, source, end };
        default:
          return { type: "scalar", offset, indent, source, end };
      }
    }
    function setScalarValue(token, value, context = {}) {
      let { afterKey = false, implicitKey = false, inFlow = false, type } = context;
      let indent = "indent" in token ? token.indent : null;
      if (afterKey && typeof indent === "number")
        indent += 2;
      if (!type)
        switch (token.type) {
          case "single-quoted-scalar":
            type = "QUOTE_SINGLE";
            break;
          case "double-quoted-scalar":
            type = "QUOTE_DOUBLE";
            break;
          case "block-scalar": {
            const header = token.props[0];
            if (header.type !== "block-scalar-header")
              throw new Error("Invalid block scalar header");
            type = header.source[0] === ">" ? "BLOCK_FOLDED" : "BLOCK_LITERAL";
            break;
          }
          default:
            type = "PLAIN";
        }
      const source = stringifyString.stringifyString({ type, value }, {
        implicitKey: implicitKey || indent === null,
        indent: indent !== null && indent > 0 ? " ".repeat(indent) : "",
        inFlow,
        options: { blockQuote: true, lineWidth: -1 }
      });
      switch (source[0]) {
        case "|":
        case ">":
          setBlockScalarValue(token, source);
          break;
        case '"':
          setFlowScalarValue(token, source, "double-quoted-scalar");
          break;
        case "'":
          setFlowScalarValue(token, source, "single-quoted-scalar");
          break;
        default:
          setFlowScalarValue(token, source, "scalar");
      }
    }
    function setBlockScalarValue(token, source) {
      const he = source.indexOf("\n");
      const head = source.substring(0, he);
      const body = source.substring(he + 1) + "\n";
      if (token.type === "block-scalar") {
        const header = token.props[0];
        if (header.type !== "block-scalar-header")
          throw new Error("Invalid block scalar header");
        header.source = head;
        token.source = body;
      } else {
        const { offset } = token;
        const indent = "indent" in token ? token.indent : -1;
        const props = [
          { type: "block-scalar-header", offset, indent, source: head }
        ];
        if (!addEndtoBlockProps(props, "end" in token ? token.end : void 0))
          props.push({ type: "newline", offset: -1, indent, source: "\n" });
        for (const key of Object.keys(token))
          if (key !== "type" && key !== "offset")
            delete token[key];
        Object.assign(token, { type: "block-scalar", indent, props, source: body });
      }
    }
    function addEndtoBlockProps(props, end) {
      if (end)
        for (const st of end)
          switch (st.type) {
            case "space":
            case "comment":
              props.push(st);
              break;
            case "newline":
              props.push(st);
              return true;
          }
      return false;
    }
    function setFlowScalarValue(token, source, type) {
      switch (token.type) {
        case "scalar":
        case "double-quoted-scalar":
        case "single-quoted-scalar":
          token.type = type;
          token.source = source;
          break;
        case "block-scalar": {
          const end = token.props.slice(1);
          let oa = source.length;
          if (token.props[0].type === "block-scalar-header")
            oa -= token.props[0].source.length;
          for (const tok of end)
            tok.offset += oa;
          delete token.props;
          Object.assign(token, { type, source, end });
          break;
        }
        case "block-map":
        case "block-seq": {
          const offset = token.offset + source.length;
          const nl = { type: "newline", offset, indent: token.indent, source: "\n" };
          delete token.items;
          Object.assign(token, { type, source, end: [nl] });
          break;
        }
        default: {
          const indent = "indent" in token ? token.indent : -1;
          const end = "end" in token && Array.isArray(token.end) ? token.end.filter((st) => st.type === "space" || st.type === "comment" || st.type === "newline") : [];
          for (const key of Object.keys(token))
            if (key !== "type" && key !== "offset")
              delete token[key];
          Object.assign(token, { type, indent, source, end });
        }
      }
    }
    exports.createScalarToken = createScalarToken;
    exports.resolveAsScalar = resolveAsScalar;
    exports.setScalarValue = setScalarValue;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/parse/cst-stringify.js
var require_cst_stringify = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/parse/cst-stringify.js"(exports) {
    "use strict";
    var stringify = (cst) => "type" in cst ? stringifyToken(cst) : stringifyItem(cst);
    function stringifyToken(token) {
      switch (token.type) {
        case "block-scalar": {
          let res = "";
          for (const tok of token.props)
            res += stringifyToken(tok);
          return res + token.source;
        }
        case "block-map":
        case "block-seq": {
          let res = "";
          for (const item of token.items)
            res += stringifyItem(item);
          return res;
        }
        case "flow-collection": {
          let res = token.start.source;
          for (const item of token.items)
            res += stringifyItem(item);
          for (const st of token.end)
            res += st.source;
          return res;
        }
        case "document": {
          let res = stringifyItem(token);
          if (token.end)
            for (const st of token.end)
              res += st.source;
          return res;
        }
        default: {
          let res = token.source;
          if ("end" in token && token.end)
            for (const st of token.end)
              res += st.source;
          return res;
        }
      }
    }
    function stringifyItem({ start, key, sep, value }) {
      let res = "";
      for (const st of start)
        res += st.source;
      if (key)
        res += stringifyToken(key);
      if (sep)
        for (const st of sep)
          res += st.source;
      if (value)
        res += stringifyToken(value);
      return res;
    }
    exports.stringify = stringify;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/parse/cst-visit.js
var require_cst_visit = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/parse/cst-visit.js"(exports) {
    "use strict";
    var BREAK = Symbol("break visit");
    var SKIP = Symbol("skip children");
    var REMOVE = Symbol("remove item");
    function visit(cst, visitor) {
      if ("type" in cst && cst.type === "document")
        cst = { start: cst.start, value: cst.value };
      _visit(Object.freeze([]), cst, visitor);
    }
    visit.BREAK = BREAK;
    visit.SKIP = SKIP;
    visit.REMOVE = REMOVE;
    visit.itemAtPath = (cst, path9) => {
      let item = cst;
      for (const [field, index] of path9) {
        const tok = item?.[field];
        if (tok && "items" in tok) {
          item = tok.items[index];
        } else
          return void 0;
      }
      return item;
    };
    visit.parentCollection = (cst, path9) => {
      const parent = visit.itemAtPath(cst, path9.slice(0, -1));
      const field = path9[path9.length - 1][0];
      const coll = parent?.[field];
      if (coll && "items" in coll)
        return coll;
      throw new Error("Parent collection not found");
    };
    function _visit(path9, item, visitor) {
      let ctrl = visitor(item, path9);
      if (typeof ctrl === "symbol")
        return ctrl;
      for (const field of ["key", "value"]) {
        const token = item[field];
        if (token && "items" in token) {
          for (let i = 0; i < token.items.length; ++i) {
            const ci = _visit(Object.freeze(path9.concat([[field, i]])), token.items[i], visitor);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              token.items.splice(i, 1);
              i -= 1;
            }
          }
          if (typeof ctrl === "function" && field === "key")
            ctrl = ctrl(item, path9);
        }
      }
      return typeof ctrl === "function" ? ctrl(item, path9) : ctrl;
    }
    exports.visit = visit;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/parse/cst.js
var require_cst = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/parse/cst.js"(exports) {
    "use strict";
    var cstScalar = require_cst_scalar();
    var cstStringify = require_cst_stringify();
    var cstVisit = require_cst_visit();
    var BOM = "\uFEFF";
    var DOCUMENT = "";
    var FLOW_END = "";
    var SCALAR = "";
    var isCollection = (token) => !!token && "items" in token;
    var isScalar = (token) => !!token && (token.type === "scalar" || token.type === "single-quoted-scalar" || token.type === "double-quoted-scalar" || token.type === "block-scalar");
    function prettyToken(token) {
      switch (token) {
        case BOM:
          return "<BOM>";
        case DOCUMENT:
          return "<DOC>";
        case FLOW_END:
          return "<FLOW_END>";
        case SCALAR:
          return "<SCALAR>";
        default:
          return JSON.stringify(token);
      }
    }
    function tokenType(source) {
      switch (source) {
        case BOM:
          return "byte-order-mark";
        case DOCUMENT:
          return "doc-mode";
        case FLOW_END:
          return "flow-error-end";
        case SCALAR:
          return "scalar";
        case "---":
          return "doc-start";
        case "...":
          return "doc-end";
        case "":
        case "\n":
        case "\r\n":
          return "newline";
        case "-":
          return "seq-item-ind";
        case "?":
          return "explicit-key-ind";
        case ":":
          return "map-value-ind";
        case "{":
          return "flow-map-start";
        case "}":
          return "flow-map-end";
        case "[":
          return "flow-seq-start";
        case "]":
          return "flow-seq-end";
        case ",":
          return "comma";
      }
      switch (source[0]) {
        case " ":
        case "	":
          return "space";
        case "#":
          return "comment";
        case "%":
          return "directive-line";
        case "*":
          return "alias";
        case "&":
          return "anchor";
        case "!":
          return "tag";
        case "'":
          return "single-quoted-scalar";
        case '"':
          return "double-quoted-scalar";
        case "|":
        case ">":
          return "block-scalar-header";
      }
      return null;
    }
    exports.createScalarToken = cstScalar.createScalarToken;
    exports.resolveAsScalar = cstScalar.resolveAsScalar;
    exports.setScalarValue = cstScalar.setScalarValue;
    exports.stringify = cstStringify.stringify;
    exports.visit = cstVisit.visit;
    exports.BOM = BOM;
    exports.DOCUMENT = DOCUMENT;
    exports.FLOW_END = FLOW_END;
    exports.SCALAR = SCALAR;
    exports.isCollection = isCollection;
    exports.isScalar = isScalar;
    exports.prettyToken = prettyToken;
    exports.tokenType = tokenType;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/parse/lexer.js
var require_lexer = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/parse/lexer.js"(exports) {
    "use strict";
    var cst = require_cst();
    function isEmpty(ch) {
      switch (ch) {
        case void 0:
        case " ":
        case "\n":
        case "\r":
        case "	":
          return true;
        default:
          return false;
      }
    }
    var hexDigits = new Set("0123456789ABCDEFabcdef");
    var tagChars = new Set("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-#;/?:@&=+$_.!~*'()");
    var flowIndicatorChars = new Set(",[]{}");
    var invalidAnchorChars = new Set(" ,[]{}\n\r	");
    var isNotAnchorChar = (ch) => !ch || invalidAnchorChars.has(ch);
    var Lexer = class {
      constructor() {
        this.atEnd = false;
        this.blockScalarIndent = -1;
        this.blockScalarKeep = false;
        this.buffer = "";
        this.flowKey = false;
        this.flowLevel = 0;
        this.indentNext = 0;
        this.indentValue = 0;
        this.lineEndPos = null;
        this.next = null;
        this.pos = 0;
      }
      /**
       * Generate YAML tokens from the `source` string. If `incomplete`,
       * a part of the last line may be left as a buffer for the next call.
       *
       * @returns A generator of lexical tokens
       */
      *lex(source, incomplete = false) {
        if (source) {
          if (typeof source !== "string")
            throw TypeError("source is not a string");
          this.buffer = this.buffer ? this.buffer + source : source;
          this.lineEndPos = null;
        }
        this.atEnd = !incomplete;
        let next = this.next ?? "stream";
        while (next && (incomplete || this.hasChars(1)))
          next = yield* this.parseNext(next);
      }
      atLineEnd() {
        let i = this.pos;
        let ch = this.buffer[i];
        while (ch === " " || ch === "	")
          ch = this.buffer[++i];
        if (!ch || ch === "#" || ch === "\n")
          return true;
        if (ch === "\r")
          return this.buffer[i + 1] === "\n";
        return false;
      }
      charAt(n) {
        return this.buffer[this.pos + n];
      }
      continueScalar(offset) {
        let ch = this.buffer[offset];
        if (this.indentNext > 0) {
          let indent = 0;
          while (ch === " ")
            ch = this.buffer[++indent + offset];
          if (ch === "\r") {
            const next = this.buffer[indent + offset + 1];
            if (next === "\n" || !next && !this.atEnd)
              return offset + indent + 1;
          }
          return ch === "\n" || indent >= this.indentNext || !ch && !this.atEnd ? offset + indent : -1;
        }
        if (ch === "-" || ch === ".") {
          const dt = this.buffer.substr(offset, 3);
          if ((dt === "---" || dt === "...") && isEmpty(this.buffer[offset + 3]))
            return -1;
        }
        return offset;
      }
      getLine() {
        let end = this.lineEndPos;
        if (typeof end !== "number" || end !== -1 && end < this.pos) {
          end = this.buffer.indexOf("\n", this.pos);
          this.lineEndPos = end;
        }
        if (end === -1)
          return this.atEnd ? this.buffer.substring(this.pos) : null;
        if (this.buffer[end - 1] === "\r")
          end -= 1;
        return this.buffer.substring(this.pos, end);
      }
      hasChars(n) {
        return this.pos + n <= this.buffer.length;
      }
      setNext(state) {
        this.buffer = this.buffer.substring(this.pos);
        this.pos = 0;
        this.lineEndPos = null;
        this.next = state;
        return null;
      }
      peek(n) {
        return this.buffer.substr(this.pos, n);
      }
      *parseNext(next) {
        switch (next) {
          case "stream":
            return yield* this.parseStream();
          case "line-start":
            return yield* this.parseLineStart();
          case "block-start":
            return yield* this.parseBlockStart();
          case "doc":
            return yield* this.parseDocument();
          case "flow":
            return yield* this.parseFlowCollection();
          case "quoted-scalar":
            return yield* this.parseQuotedScalar();
          case "block-scalar":
            return yield* this.parseBlockScalar();
          case "plain-scalar":
            return yield* this.parsePlainScalar();
        }
      }
      *parseStream() {
        let line = this.getLine();
        if (line === null)
          return this.setNext("stream");
        if (line[0] === cst.BOM) {
          yield* this.pushCount(1);
          line = line.substring(1);
        }
        if (line[0] === "%") {
          let dirEnd = line.length;
          let cs = line.indexOf("#");
          while (cs !== -1) {
            const ch = line[cs - 1];
            if (ch === " " || ch === "	") {
              dirEnd = cs - 1;
              break;
            } else {
              cs = line.indexOf("#", cs + 1);
            }
          }
          while (true) {
            const ch = line[dirEnd - 1];
            if (ch === " " || ch === "	")
              dirEnd -= 1;
            else
              break;
          }
          const n = (yield* this.pushCount(dirEnd)) + (yield* this.pushSpaces(true));
          yield* this.pushCount(line.length - n);
          this.pushNewline();
          return "stream";
        }
        if (this.atLineEnd()) {
          const sp = yield* this.pushSpaces(true);
          yield* this.pushCount(line.length - sp);
          yield* this.pushNewline();
          return "stream";
        }
        yield cst.DOCUMENT;
        return yield* this.parseLineStart();
      }
      *parseLineStart() {
        const ch = this.charAt(0);
        if (!ch && !this.atEnd)
          return this.setNext("line-start");
        if (ch === "-" || ch === ".") {
          if (!this.atEnd && !this.hasChars(4))
            return this.setNext("line-start");
          const s = this.peek(3);
          if ((s === "---" || s === "...") && isEmpty(this.charAt(3))) {
            yield* this.pushCount(3);
            this.indentValue = 0;
            this.indentNext = 0;
            return s === "---" ? "doc" : "stream";
          }
        }
        this.indentValue = yield* this.pushSpaces(false);
        if (this.indentNext > this.indentValue && !isEmpty(this.charAt(1)))
          this.indentNext = this.indentValue;
        return yield* this.parseBlockStart();
      }
      *parseBlockStart() {
        const [ch0, ch1] = this.peek(2);
        if (!ch1 && !this.atEnd)
          return this.setNext("block-start");
        if ((ch0 === "-" || ch0 === "?" || ch0 === ":") && isEmpty(ch1)) {
          const n = (yield* this.pushCount(1)) + (yield* this.pushSpaces(true));
          this.indentNext = this.indentValue + 1;
          this.indentValue += n;
          return "block-start";
        }
        return "doc";
      }
      *parseDocument() {
        yield* this.pushSpaces(true);
        const line = this.getLine();
        if (line === null)
          return this.setNext("doc");
        let n = yield* this.pushIndicators();
        switch (line[n]) {
          case "#":
            yield* this.pushCount(line.length - n);
          // fallthrough
          case void 0:
            yield* this.pushNewline();
            return yield* this.parseLineStart();
          case "{":
          case "[":
            yield* this.pushCount(1);
            this.flowKey = false;
            this.flowLevel = 1;
            return "flow";
          case "}":
          case "]":
            yield* this.pushCount(1);
            return "doc";
          case "*":
            yield* this.pushUntil(isNotAnchorChar);
            return "doc";
          case '"':
          case "'":
            return yield* this.parseQuotedScalar();
          case "|":
          case ">":
            n += yield* this.parseBlockScalarHeader();
            n += yield* this.pushSpaces(true);
            yield* this.pushCount(line.length - n);
            yield* this.pushNewline();
            return yield* this.parseBlockScalar();
          default:
            return yield* this.parsePlainScalar();
        }
      }
      *parseFlowCollection() {
        let nl, sp;
        let indent = -1;
        do {
          nl = yield* this.pushNewline();
          if (nl > 0) {
            sp = yield* this.pushSpaces(false);
            this.indentValue = indent = sp;
          } else {
            sp = 0;
          }
          sp += yield* this.pushSpaces(true);
        } while (nl + sp > 0);
        const line = this.getLine();
        if (line === null)
          return this.setNext("flow");
        if (indent !== -1 && indent < this.indentNext && line[0] !== "#" || indent === 0 && (line.startsWith("---") || line.startsWith("...")) && isEmpty(line[3])) {
          const atFlowEndMarker = indent === this.indentNext - 1 && this.flowLevel === 1 && (line[0] === "]" || line[0] === "}");
          if (!atFlowEndMarker) {
            this.flowLevel = 0;
            yield cst.FLOW_END;
            return yield* this.parseLineStart();
          }
        }
        let n = 0;
        while (line[n] === ",") {
          n += yield* this.pushCount(1);
          n += yield* this.pushSpaces(true);
          this.flowKey = false;
        }
        n += yield* this.pushIndicators();
        switch (line[n]) {
          case void 0:
            return "flow";
          case "#":
            yield* this.pushCount(line.length - n);
            return "flow";
          case "{":
          case "[":
            yield* this.pushCount(1);
            this.flowKey = false;
            this.flowLevel += 1;
            return "flow";
          case "}":
          case "]":
            yield* this.pushCount(1);
            this.flowKey = true;
            this.flowLevel -= 1;
            return this.flowLevel ? "flow" : "doc";
          case "*":
            yield* this.pushUntil(isNotAnchorChar);
            return "flow";
          case '"':
          case "'":
            this.flowKey = true;
            return yield* this.parseQuotedScalar();
          case ":": {
            const next = this.charAt(1);
            if (this.flowKey || isEmpty(next) || next === ",") {
              this.flowKey = false;
              yield* this.pushCount(1);
              yield* this.pushSpaces(true);
              return "flow";
            }
          }
          // fallthrough
          default:
            this.flowKey = false;
            return yield* this.parsePlainScalar();
        }
      }
      *parseQuotedScalar() {
        const quote = this.charAt(0);
        let end = this.buffer.indexOf(quote, this.pos + 1);
        if (quote === "'") {
          while (end !== -1 && this.buffer[end + 1] === "'")
            end = this.buffer.indexOf("'", end + 2);
        } else {
          while (end !== -1) {
            let n = 0;
            while (this.buffer[end - 1 - n] === "\\")
              n += 1;
            if (n % 2 === 0)
              break;
            end = this.buffer.indexOf('"', end + 1);
          }
        }
        const qb = this.buffer.substring(0, end);
        let nl = qb.indexOf("\n", this.pos);
        if (nl !== -1) {
          while (nl !== -1) {
            const cs = this.continueScalar(nl + 1);
            if (cs === -1)
              break;
            nl = qb.indexOf("\n", cs);
          }
          if (nl !== -1) {
            end = nl - (qb[nl - 1] === "\r" ? 2 : 1);
          }
        }
        if (end === -1) {
          if (!this.atEnd)
            return this.setNext("quoted-scalar");
          end = this.buffer.length;
        }
        yield* this.pushToIndex(end + 1, false);
        return this.flowLevel ? "flow" : "doc";
      }
      *parseBlockScalarHeader() {
        this.blockScalarIndent = -1;
        this.blockScalarKeep = false;
        let i = this.pos;
        while (true) {
          const ch = this.buffer[++i];
          if (ch === "+")
            this.blockScalarKeep = true;
          else if (ch > "0" && ch <= "9")
            this.blockScalarIndent = Number(ch) - 1;
          else if (ch !== "-")
            break;
        }
        return yield* this.pushUntil((ch) => isEmpty(ch) || ch === "#");
      }
      *parseBlockScalar() {
        let nl = this.pos - 1;
        let indent = 0;
        let ch;
        loop: for (let i2 = this.pos; ch = this.buffer[i2]; ++i2) {
          switch (ch) {
            case " ":
              indent += 1;
              break;
            case "\n":
              nl = i2;
              indent = 0;
              break;
            case "\r": {
              const next = this.buffer[i2 + 1];
              if (!next && !this.atEnd)
                return this.setNext("block-scalar");
              if (next === "\n")
                break;
            }
            // fallthrough
            default:
              break loop;
          }
        }
        if (!ch && !this.atEnd)
          return this.setNext("block-scalar");
        if (indent >= this.indentNext) {
          if (this.blockScalarIndent === -1)
            this.indentNext = indent;
          else {
            this.indentNext = this.blockScalarIndent + (this.indentNext === 0 ? 1 : this.indentNext);
          }
          do {
            const cs = this.continueScalar(nl + 1);
            if (cs === -1)
              break;
            nl = this.buffer.indexOf("\n", cs);
          } while (nl !== -1);
          if (nl === -1) {
            if (!this.atEnd)
              return this.setNext("block-scalar");
            nl = this.buffer.length;
          }
        }
        let i = nl + 1;
        ch = this.buffer[i];
        while (ch === " ")
          ch = this.buffer[++i];
        if (ch === "	") {
          while (ch === "	" || ch === " " || ch === "\r" || ch === "\n")
            ch = this.buffer[++i];
          nl = i - 1;
        } else if (!this.blockScalarKeep) {
          do {
            let i2 = nl - 1;
            let ch2 = this.buffer[i2];
            if (ch2 === "\r")
              ch2 = this.buffer[--i2];
            const lastChar = i2;
            while (ch2 === " ")
              ch2 = this.buffer[--i2];
            if (ch2 === "\n" && i2 >= this.pos && i2 + 1 + indent > lastChar)
              nl = i2;
            else
              break;
          } while (true);
        }
        yield cst.SCALAR;
        yield* this.pushToIndex(nl + 1, true);
        return yield* this.parseLineStart();
      }
      *parsePlainScalar() {
        const inFlow = this.flowLevel > 0;
        let end = this.pos - 1;
        let i = this.pos - 1;
        let ch;
        while (ch = this.buffer[++i]) {
          if (ch === ":") {
            const next = this.buffer[i + 1];
            if (isEmpty(next) || inFlow && flowIndicatorChars.has(next))
              break;
            end = i;
          } else if (isEmpty(ch)) {
            let next = this.buffer[i + 1];
            if (ch === "\r") {
              if (next === "\n") {
                i += 1;
                ch = "\n";
                next = this.buffer[i + 1];
              } else
                end = i;
            }
            if (next === "#" || inFlow && flowIndicatorChars.has(next))
              break;
            if (ch === "\n") {
              const cs = this.continueScalar(i + 1);
              if (cs === -1)
                break;
              i = Math.max(i, cs - 2);
            }
          } else {
            if (inFlow && flowIndicatorChars.has(ch))
              break;
            end = i;
          }
        }
        if (!ch && !this.atEnd)
          return this.setNext("plain-scalar");
        yield cst.SCALAR;
        yield* this.pushToIndex(end + 1, true);
        return inFlow ? "flow" : "doc";
      }
      *pushCount(n) {
        if (n > 0) {
          yield this.buffer.substr(this.pos, n);
          this.pos += n;
          return n;
        }
        return 0;
      }
      *pushToIndex(i, allowEmpty) {
        const s = this.buffer.slice(this.pos, i);
        if (s) {
          yield s;
          this.pos += s.length;
          return s.length;
        } else if (allowEmpty)
          yield "";
        return 0;
      }
      *pushIndicators() {
        let n = 0;
        loop: while (true) {
          switch (this.charAt(0)) {
            case "!":
              n += yield* this.pushTag();
              n += yield* this.pushSpaces(true);
              continue loop;
            case "&":
              n += yield* this.pushUntil(isNotAnchorChar);
              n += yield* this.pushSpaces(true);
              continue loop;
            case "-":
            // this is an error
            case "?":
            // this is an error outside flow collections
            case ":": {
              const inFlow = this.flowLevel > 0;
              const ch1 = this.charAt(1);
              if (isEmpty(ch1) || inFlow && flowIndicatorChars.has(ch1)) {
                if (!inFlow)
                  this.indentNext = this.indentValue + 1;
                else if (this.flowKey)
                  this.flowKey = false;
                n += yield* this.pushCount(1);
                n += yield* this.pushSpaces(true);
                continue loop;
              }
            }
          }
          break loop;
        }
        return n;
      }
      *pushTag() {
        if (this.charAt(1) === "<") {
          let i = this.pos + 2;
          let ch = this.buffer[i];
          while (!isEmpty(ch) && ch !== ">")
            ch = this.buffer[++i];
          return yield* this.pushToIndex(ch === ">" ? i + 1 : i, false);
        } else {
          let i = this.pos + 1;
          let ch = this.buffer[i];
          while (ch) {
            if (tagChars.has(ch))
              ch = this.buffer[++i];
            else if (ch === "%" && hexDigits.has(this.buffer[i + 1]) && hexDigits.has(this.buffer[i + 2])) {
              ch = this.buffer[i += 3];
            } else
              break;
          }
          return yield* this.pushToIndex(i, false);
        }
      }
      *pushNewline() {
        const ch = this.buffer[this.pos];
        if (ch === "\n")
          return yield* this.pushCount(1);
        else if (ch === "\r" && this.charAt(1) === "\n")
          return yield* this.pushCount(2);
        else
          return 0;
      }
      *pushSpaces(allowTabs) {
        let i = this.pos - 1;
        let ch;
        do {
          ch = this.buffer[++i];
        } while (ch === " " || allowTabs && ch === "	");
        const n = i - this.pos;
        if (n > 0) {
          yield this.buffer.substr(this.pos, n);
          this.pos = i;
        }
        return n;
      }
      *pushUntil(test) {
        let i = this.pos;
        let ch = this.buffer[i];
        while (!test(ch))
          ch = this.buffer[++i];
        return yield* this.pushToIndex(i, false);
      }
    };
    exports.Lexer = Lexer;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/parse/line-counter.js
var require_line_counter = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/parse/line-counter.js"(exports) {
    "use strict";
    var LineCounter = class {
      constructor() {
        this.lineStarts = [];
        this.addNewLine = (offset) => this.lineStarts.push(offset);
        this.linePos = (offset) => {
          let low = 0;
          let high = this.lineStarts.length;
          while (low < high) {
            const mid = low + high >> 1;
            if (this.lineStarts[mid] < offset)
              low = mid + 1;
            else
              high = mid;
          }
          if (this.lineStarts[low] === offset)
            return { line: low + 1, col: 1 };
          if (low === 0)
            return { line: 0, col: offset };
          const start = this.lineStarts[low - 1];
          return { line: low, col: offset - start + 1 };
        };
      }
    };
    exports.LineCounter = LineCounter;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/parse/parser.js
var require_parser = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/parse/parser.js"(exports) {
    "use strict";
    var node_process = __require("process");
    var cst = require_cst();
    var lexer = require_lexer();
    function includesToken(list, type) {
      for (let i = 0; i < list.length; ++i)
        if (list[i].type === type)
          return true;
      return false;
    }
    function findNonEmptyIndex(list) {
      for (let i = 0; i < list.length; ++i) {
        switch (list[i].type) {
          case "space":
          case "comment":
          case "newline":
            break;
          default:
            return i;
        }
      }
      return -1;
    }
    function isFlowToken(token) {
      switch (token?.type) {
        case "alias":
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
        case "flow-collection":
          return true;
        default:
          return false;
      }
    }
    function getPrevProps(parent) {
      switch (parent.type) {
        case "document":
          return parent.start;
        case "block-map": {
          const it = parent.items[parent.items.length - 1];
          return it.sep ?? it.start;
        }
        case "block-seq":
          return parent.items[parent.items.length - 1].start;
        /* istanbul ignore next should not happen */
        default:
          return [];
      }
    }
    function getFirstKeyStartProps(prev) {
      if (prev.length === 0)
        return [];
      let i = prev.length;
      loop: while (--i >= 0) {
        switch (prev[i].type) {
          case "doc-start":
          case "explicit-key-ind":
          case "map-value-ind":
          case "seq-item-ind":
          case "newline":
            break loop;
        }
      }
      while (prev[++i]?.type === "space") {
      }
      return prev.splice(i, prev.length);
    }
    function arrayPushArray(target, source) {
      if (source.length < 1e5)
        Array.prototype.push.apply(target, source);
      else
        for (let i = 0; i < source.length; ++i)
          target.push(source[i]);
    }
    function fixFlowSeqItems(fc) {
      if (fc.start.type === "flow-seq-start") {
        for (const it of fc.items) {
          if (it.sep && !it.value && !includesToken(it.start, "explicit-key-ind") && !includesToken(it.sep, "map-value-ind")) {
            if (it.key)
              it.value = it.key;
            delete it.key;
            if (isFlowToken(it.value)) {
              if (it.value.end)
                arrayPushArray(it.value.end, it.sep);
              else
                it.value.end = it.sep;
            } else
              arrayPushArray(it.start, it.sep);
            delete it.sep;
          }
        }
      }
    }
    var Parser = class {
      /**
       * @param onNewLine - If defined, called separately with the start position of
       *   each new line (in `parse()`, including the start of input).
       */
      constructor(onNewLine) {
        this.atNewLine = true;
        this.atScalar = false;
        this.indent = 0;
        this.offset = 0;
        this.onKeyLine = false;
        this.stack = [];
        this.source = "";
        this.type = "";
        this.lexer = new lexer.Lexer();
        this.onNewLine = onNewLine;
      }
      /**
       * Parse `source` as a YAML stream.
       * If `incomplete`, a part of the last line may be left as a buffer for the next call.
       *
       * Errors are not thrown, but yielded as `{ type: 'error', message }` tokens.
       *
       * @returns A generator of tokens representing each directive, document, and other structure.
       */
      *parse(source, incomplete = false) {
        if (this.onNewLine && this.offset === 0)
          this.onNewLine(0);
        for (const lexeme of this.lexer.lex(source, incomplete))
          yield* this.next(lexeme);
        if (!incomplete)
          yield* this.end();
      }
      /**
       * Advance the parser by the `source` of one lexical token.
       */
      *next(source) {
        this.source = source;
        if (node_process.env.LOG_TOKENS)
          console.log("|", cst.prettyToken(source));
        if (this.atScalar) {
          this.atScalar = false;
          yield* this.step();
          this.offset += source.length;
          return;
        }
        const type = cst.tokenType(source);
        if (!type) {
          const message = `Not a YAML token: ${source}`;
          yield* this.pop({ type: "error", offset: this.offset, message, source });
          this.offset += source.length;
        } else if (type === "scalar") {
          this.atNewLine = false;
          this.atScalar = true;
          this.type = "scalar";
        } else {
          this.type = type;
          yield* this.step();
          switch (type) {
            case "newline":
              this.atNewLine = true;
              this.indent = 0;
              if (this.onNewLine)
                this.onNewLine(this.offset + source.length);
              break;
            case "space":
              if (this.atNewLine && source[0] === " ")
                this.indent += source.length;
              break;
            case "explicit-key-ind":
            case "map-value-ind":
            case "seq-item-ind":
              if (this.atNewLine)
                this.indent += source.length;
              break;
            case "doc-mode":
            case "flow-error-end":
              return;
            default:
              this.atNewLine = false;
          }
          this.offset += source.length;
        }
      }
      /** Call at end of input to push out any remaining constructions */
      *end() {
        while (this.stack.length > 0)
          yield* this.pop();
      }
      get sourceToken() {
        const st = {
          type: this.type,
          offset: this.offset,
          indent: this.indent,
          source: this.source
        };
        return st;
      }
      *step() {
        const top = this.peek(1);
        if (this.type === "doc-end" && top?.type !== "doc-end") {
          while (this.stack.length > 0)
            yield* this.pop();
          this.stack.push({
            type: "doc-end",
            offset: this.offset,
            source: this.source
          });
          return;
        }
        if (!top)
          return yield* this.stream();
        switch (top.type) {
          case "document":
            return yield* this.document(top);
          case "alias":
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return yield* this.scalar(top);
          case "block-scalar":
            return yield* this.blockScalar(top);
          case "block-map":
            return yield* this.blockMap(top);
          case "block-seq":
            return yield* this.blockSequence(top);
          case "flow-collection":
            return yield* this.flowCollection(top);
          case "doc-end":
            return yield* this.documentEnd(top);
        }
        yield* this.pop();
      }
      peek(n) {
        return this.stack[this.stack.length - n];
      }
      *pop(error) {
        const token = error ?? this.stack.pop();
        if (!token) {
          const message = "Tried to pop an empty stack";
          yield { type: "error", offset: this.offset, source: "", message };
        } else if (this.stack.length === 0) {
          yield token;
        } else {
          const top = this.peek(1);
          if (token.type === "block-scalar") {
            token.indent = "indent" in top ? top.indent : 0;
          } else if (token.type === "flow-collection" && top.type === "document") {
            token.indent = 0;
          }
          if (token.type === "flow-collection")
            fixFlowSeqItems(token);
          switch (top.type) {
            case "document":
              top.value = token;
              break;
            case "block-scalar":
              top.props.push(token);
              break;
            case "block-map": {
              const it = top.items[top.items.length - 1];
              if (it.value) {
                top.items.push({ start: [], key: token, sep: [] });
                this.onKeyLine = true;
                return;
              } else if (it.sep) {
                it.value = token;
              } else {
                Object.assign(it, { key: token, sep: [] });
                this.onKeyLine = !it.explicitKey;
                return;
              }
              break;
            }
            case "block-seq": {
              const it = top.items[top.items.length - 1];
              if (it.value)
                top.items.push({ start: [], value: token });
              else
                it.value = token;
              break;
            }
            case "flow-collection": {
              const it = top.items[top.items.length - 1];
              if (!it || it.value)
                top.items.push({ start: [], key: token, sep: [] });
              else if (it.sep)
                it.value = token;
              else
                Object.assign(it, { key: token, sep: [] });
              return;
            }
            /* istanbul ignore next should not happen */
            default:
              yield* this.pop();
              yield* this.pop(token);
          }
          if ((top.type === "document" || top.type === "block-map" || top.type === "block-seq") && (token.type === "block-map" || token.type === "block-seq")) {
            const last = token.items[token.items.length - 1];
            if (last && !last.sep && !last.value && last.start.length > 0 && findNonEmptyIndex(last.start) === -1 && (token.indent === 0 || last.start.every((st) => st.type !== "comment" || st.indent < token.indent))) {
              if (top.type === "document")
                top.end = last.start;
              else
                top.items.push({ start: last.start });
              token.items.splice(-1, 1);
            }
          }
        }
      }
      *stream() {
        switch (this.type) {
          case "directive-line":
            yield { type: "directive", offset: this.offset, source: this.source };
            return;
          case "byte-order-mark":
          case "space":
          case "comment":
          case "newline":
            yield this.sourceToken;
            return;
          case "doc-mode":
          case "doc-start": {
            const doc = {
              type: "document",
              offset: this.offset,
              start: []
            };
            if (this.type === "doc-start")
              doc.start.push(this.sourceToken);
            this.stack.push(doc);
            return;
          }
        }
        yield {
          type: "error",
          offset: this.offset,
          message: `Unexpected ${this.type} token in YAML stream`,
          source: this.source
        };
      }
      *document(doc) {
        if (doc.value)
          return yield* this.lineEnd(doc);
        switch (this.type) {
          case "doc-start": {
            if (findNonEmptyIndex(doc.start) !== -1) {
              yield* this.pop();
              yield* this.step();
            } else
              doc.start.push(this.sourceToken);
            return;
          }
          case "anchor":
          case "tag":
          case "space":
          case "comment":
          case "newline":
            doc.start.push(this.sourceToken);
            return;
        }
        const bv = this.startBlockValue(doc);
        if (bv)
          this.stack.push(bv);
        else {
          yield {
            type: "error",
            offset: this.offset,
            message: `Unexpected ${this.type} token in YAML document`,
            source: this.source
          };
        }
      }
      *scalar(scalar) {
        if (this.type === "map-value-ind") {
          const prev = getPrevProps(this.peek(2));
          const start = getFirstKeyStartProps(prev);
          let sep;
          if (scalar.end) {
            sep = scalar.end;
            sep.push(this.sourceToken);
            delete scalar.end;
          } else
            sep = [this.sourceToken];
          const map = {
            type: "block-map",
            offset: scalar.offset,
            indent: scalar.indent,
            items: [{ start, key: scalar, sep }]
          };
          this.onKeyLine = true;
          this.stack[this.stack.length - 1] = map;
        } else
          yield* this.lineEnd(scalar);
      }
      *blockScalar(scalar) {
        switch (this.type) {
          case "space":
          case "comment":
          case "newline":
            scalar.props.push(this.sourceToken);
            return;
          case "scalar":
            scalar.source = this.source;
            this.atNewLine = true;
            this.indent = 0;
            if (this.onNewLine) {
              let nl = this.source.indexOf("\n") + 1;
              while (nl !== 0) {
                this.onNewLine(this.offset + nl);
                nl = this.source.indexOf("\n", nl) + 1;
              }
            }
            yield* this.pop();
            break;
          /* istanbul ignore next should not happen */
          default:
            yield* this.pop();
            yield* this.step();
        }
      }
      *blockMap(map) {
        const it = map.items[map.items.length - 1];
        switch (this.type) {
          case "newline":
            this.onKeyLine = false;
            if (it.value) {
              const end = "end" in it.value ? it.value.end : void 0;
              const last = Array.isArray(end) ? end[end.length - 1] : void 0;
              if (last?.type === "comment")
                end?.push(this.sourceToken);
              else
                map.items.push({ start: [this.sourceToken] });
            } else if (it.sep) {
              it.sep.push(this.sourceToken);
            } else {
              it.start.push(this.sourceToken);
            }
            return;
          case "space":
          case "comment":
            if (it.value) {
              map.items.push({ start: [this.sourceToken] });
            } else if (it.sep) {
              it.sep.push(this.sourceToken);
            } else {
              if (this.atIndentedComment(it.start, map.indent)) {
                const prev = map.items[map.items.length - 2];
                const end = prev?.value?.end;
                if (Array.isArray(end)) {
                  arrayPushArray(end, it.start);
                  end.push(this.sourceToken);
                  map.items.pop();
                  return;
                }
              }
              it.start.push(this.sourceToken);
            }
            return;
        }
        if (this.indent >= map.indent) {
          const atMapIndent = !this.onKeyLine && this.indent === map.indent;
          const atNextItem = atMapIndent && (it.sep || it.explicitKey) && this.type !== "seq-item-ind";
          let start = [];
          if (atNextItem && it.sep && !it.value) {
            const nl = [];
            for (let i = 0; i < it.sep.length; ++i) {
              const st = it.sep[i];
              switch (st.type) {
                case "newline":
                  nl.push(i);
                  break;
                case "space":
                  break;
                case "comment":
                  if (st.indent > map.indent)
                    nl.length = 0;
                  break;
                default:
                  nl.length = 0;
              }
            }
            if (nl.length >= 2)
              start = it.sep.splice(nl[1]);
          }
          switch (this.type) {
            case "anchor":
            case "tag":
              if (atNextItem || it.value) {
                start.push(this.sourceToken);
                map.items.push({ start });
                this.onKeyLine = true;
              } else if (it.sep) {
                it.sep.push(this.sourceToken);
              } else {
                it.start.push(this.sourceToken);
              }
              return;
            case "explicit-key-ind":
              if (!it.sep && !it.explicitKey) {
                it.start.push(this.sourceToken);
                it.explicitKey = true;
              } else if (atNextItem || it.value) {
                start.push(this.sourceToken);
                map.items.push({ start, explicitKey: true });
              } else {
                this.stack.push({
                  type: "block-map",
                  offset: this.offset,
                  indent: this.indent,
                  items: [{ start: [this.sourceToken], explicitKey: true }]
                });
              }
              this.onKeyLine = true;
              return;
            case "map-value-ind":
              if (it.explicitKey) {
                if (!it.sep) {
                  if (includesToken(it.start, "newline")) {
                    Object.assign(it, { key: null, sep: [this.sourceToken] });
                  } else {
                    const start2 = getFirstKeyStartProps(it.start);
                    this.stack.push({
                      type: "block-map",
                      offset: this.offset,
                      indent: this.indent,
                      items: [{ start: start2, key: null, sep: [this.sourceToken] }]
                    });
                  }
                } else if (it.value) {
                  map.items.push({ start: [], key: null, sep: [this.sourceToken] });
                } else if (includesToken(it.sep, "map-value-ind")) {
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start, key: null, sep: [this.sourceToken] }]
                  });
                } else if (isFlowToken(it.key) && !includesToken(it.sep, "newline")) {
                  const start2 = getFirstKeyStartProps(it.start);
                  const key = it.key;
                  const sep = it.sep;
                  sep.push(this.sourceToken);
                  delete it.key;
                  delete it.sep;
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start: start2, key, sep }]
                  });
                } else if (start.length > 0) {
                  it.sep = it.sep.concat(start, this.sourceToken);
                } else {
                  it.sep.push(this.sourceToken);
                }
              } else {
                if (!it.sep) {
                  Object.assign(it, { key: null, sep: [this.sourceToken] });
                } else if (it.value || atNextItem) {
                  map.items.push({ start, key: null, sep: [this.sourceToken] });
                } else if (includesToken(it.sep, "map-value-ind")) {
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start: [], key: null, sep: [this.sourceToken] }]
                  });
                } else {
                  it.sep.push(this.sourceToken);
                }
              }
              this.onKeyLine = true;
              return;
            case "alias":
            case "scalar":
            case "single-quoted-scalar":
            case "double-quoted-scalar": {
              const fs = this.flowScalar(this.type);
              if (atNextItem || it.value) {
                map.items.push({ start, key: fs, sep: [] });
                this.onKeyLine = true;
              } else if (it.sep) {
                this.stack.push(fs);
              } else {
                Object.assign(it, { key: fs, sep: [] });
                this.onKeyLine = true;
              }
              return;
            }
            default: {
              const bv = this.startBlockValue(map);
              if (bv) {
                if (bv.type === "block-seq") {
                  if (!it.explicitKey && it.sep && !includesToken(it.sep, "newline")) {
                    yield* this.pop({
                      type: "error",
                      offset: this.offset,
                      message: "Unexpected block-seq-ind on same line with key",
                      source: this.source
                    });
                    return;
                  }
                } else if (atMapIndent) {
                  map.items.push({ start });
                }
                this.stack.push(bv);
                return;
              }
            }
          }
        }
        yield* this.pop();
        yield* this.step();
      }
      *blockSequence(seq) {
        const it = seq.items[seq.items.length - 1];
        switch (this.type) {
          case "newline":
            if (it.value) {
              const end = "end" in it.value ? it.value.end : void 0;
              const last = Array.isArray(end) ? end[end.length - 1] : void 0;
              if (last?.type === "comment")
                end?.push(this.sourceToken);
              else
                seq.items.push({ start: [this.sourceToken] });
            } else
              it.start.push(this.sourceToken);
            return;
          case "space":
          case "comment":
            if (it.value)
              seq.items.push({ start: [this.sourceToken] });
            else {
              if (this.atIndentedComment(it.start, seq.indent)) {
                const prev = seq.items[seq.items.length - 2];
                const end = prev?.value?.end;
                if (Array.isArray(end)) {
                  arrayPushArray(end, it.start);
                  end.push(this.sourceToken);
                  seq.items.pop();
                  return;
                }
              }
              it.start.push(this.sourceToken);
            }
            return;
          case "anchor":
          case "tag":
            if (it.value || this.indent <= seq.indent)
              break;
            it.start.push(this.sourceToken);
            return;
          case "seq-item-ind":
            if (this.indent !== seq.indent)
              break;
            if (it.value || includesToken(it.start, "seq-item-ind"))
              seq.items.push({ start: [this.sourceToken] });
            else
              it.start.push(this.sourceToken);
            return;
        }
        if (this.indent > seq.indent) {
          const bv = this.startBlockValue(seq);
          if (bv) {
            this.stack.push(bv);
            return;
          }
        }
        yield* this.pop();
        yield* this.step();
      }
      *flowCollection(fc) {
        const it = fc.items[fc.items.length - 1];
        if (this.type === "flow-error-end") {
          let top;
          do {
            yield* this.pop();
            top = this.peek(1);
          } while (top?.type === "flow-collection");
        } else if (fc.end.length === 0) {
          switch (this.type) {
            case "comma":
            case "explicit-key-ind":
              if (!it || it.sep)
                fc.items.push({ start: [this.sourceToken] });
              else
                it.start.push(this.sourceToken);
              return;
            case "map-value-ind":
              if (!it || it.value)
                fc.items.push({ start: [], key: null, sep: [this.sourceToken] });
              else if (it.sep)
                it.sep.push(this.sourceToken);
              else
                Object.assign(it, { key: null, sep: [this.sourceToken] });
              return;
            case "space":
            case "comment":
            case "newline":
            case "anchor":
            case "tag":
              if (!it || it.value)
                fc.items.push({ start: [this.sourceToken] });
              else if (it.sep)
                it.sep.push(this.sourceToken);
              else
                it.start.push(this.sourceToken);
              return;
            case "alias":
            case "scalar":
            case "single-quoted-scalar":
            case "double-quoted-scalar": {
              const fs = this.flowScalar(this.type);
              if (!it || it.value)
                fc.items.push({ start: [], key: fs, sep: [] });
              else if (it.sep)
                this.stack.push(fs);
              else
                Object.assign(it, { key: fs, sep: [] });
              return;
            }
            case "flow-map-end":
            case "flow-seq-end":
              fc.end.push(this.sourceToken);
              return;
          }
          const bv = this.startBlockValue(fc);
          if (bv)
            this.stack.push(bv);
          else {
            yield* this.pop();
            yield* this.step();
          }
        } else {
          const parent = this.peek(2);
          if (parent.type === "block-map" && (this.type === "map-value-ind" && parent.indent === fc.indent || this.type === "newline" && !parent.items[parent.items.length - 1].sep)) {
            yield* this.pop();
            yield* this.step();
          } else if (this.type === "map-value-ind" && parent.type !== "flow-collection") {
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            fixFlowSeqItems(fc);
            const sep = fc.end.splice(1, fc.end.length);
            sep.push(this.sourceToken);
            const map = {
              type: "block-map",
              offset: fc.offset,
              indent: fc.indent,
              items: [{ start, key: fc, sep }]
            };
            this.onKeyLine = true;
            this.stack[this.stack.length - 1] = map;
          } else {
            yield* this.lineEnd(fc);
          }
        }
      }
      flowScalar(type) {
        if (this.onNewLine) {
          let nl = this.source.indexOf("\n") + 1;
          while (nl !== 0) {
            this.onNewLine(this.offset + nl);
            nl = this.source.indexOf("\n", nl) + 1;
          }
        }
        return {
          type,
          offset: this.offset,
          indent: this.indent,
          source: this.source
        };
      }
      startBlockValue(parent) {
        switch (this.type) {
          case "alias":
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return this.flowScalar(this.type);
          case "block-scalar-header":
            return {
              type: "block-scalar",
              offset: this.offset,
              indent: this.indent,
              props: [this.sourceToken],
              source: ""
            };
          case "flow-map-start":
          case "flow-seq-start":
            return {
              type: "flow-collection",
              offset: this.offset,
              indent: this.indent,
              start: this.sourceToken,
              items: [],
              end: []
            };
          case "seq-item-ind":
            return {
              type: "block-seq",
              offset: this.offset,
              indent: this.indent,
              items: [{ start: [this.sourceToken] }]
            };
          case "explicit-key-ind": {
            this.onKeyLine = true;
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            start.push(this.sourceToken);
            return {
              type: "block-map",
              offset: this.offset,
              indent: this.indent,
              items: [{ start, explicitKey: true }]
            };
          }
          case "map-value-ind": {
            this.onKeyLine = true;
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            return {
              type: "block-map",
              offset: this.offset,
              indent: this.indent,
              items: [{ start, key: null, sep: [this.sourceToken] }]
            };
          }
        }
        return null;
      }
      atIndentedComment(start, indent) {
        if (this.type !== "comment")
          return false;
        if (this.indent <= indent)
          return false;
        return start.every((st) => st.type === "newline" || st.type === "space");
      }
      *documentEnd(docEnd) {
        if (this.type !== "doc-mode") {
          if (docEnd.end)
            docEnd.end.push(this.sourceToken);
          else
            docEnd.end = [this.sourceToken];
          if (this.type === "newline")
            yield* this.pop();
        }
      }
      *lineEnd(token) {
        switch (this.type) {
          case "comma":
          case "doc-start":
          case "doc-end":
          case "flow-seq-end":
          case "flow-map-end":
          case "map-value-ind":
            yield* this.pop();
            yield* this.step();
            break;
          case "newline":
            this.onKeyLine = false;
          // fallthrough
          case "space":
          case "comment":
          default:
            if (token.end)
              token.end.push(this.sourceToken);
            else
              token.end = [this.sourceToken];
            if (this.type === "newline")
              yield* this.pop();
        }
      }
    };
    exports.Parser = Parser;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/public-api.js
var require_public_api = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/public-api.js"(exports) {
    "use strict";
    var composer = require_composer();
    var Document = require_Document();
    var errors = require_errors();
    var log = require_log();
    var identity = require_identity();
    var lineCounter = require_line_counter();
    var parser = require_parser();
    function parseOptions(options) {
      const prettyErrors = options.prettyErrors !== false;
      const lineCounter$1 = options.lineCounter || prettyErrors && new lineCounter.LineCounter() || null;
      return { lineCounter: lineCounter$1, prettyErrors };
    }
    function parseAllDocuments3(source, options = {}) {
      const { lineCounter: lineCounter2, prettyErrors } = parseOptions(options);
      const parser$1 = new parser.Parser(lineCounter2?.addNewLine);
      const composer$1 = new composer.Composer(options);
      const docs = Array.from(composer$1.compose(parser$1.parse(source)));
      if (prettyErrors && lineCounter2)
        for (const doc of docs) {
          doc.errors.forEach(errors.prettifyError(source, lineCounter2));
          doc.warnings.forEach(errors.prettifyError(source, lineCounter2));
        }
      if (docs.length > 0)
        return docs;
      return Object.assign([], { empty: true }, composer$1.streamInfo());
    }
    function parseDocument(source, options = {}) {
      const { lineCounter: lineCounter2, prettyErrors } = parseOptions(options);
      const parser$1 = new parser.Parser(lineCounter2?.addNewLine);
      const composer$1 = new composer.Composer(options);
      let doc = null;
      for (const _doc of composer$1.compose(parser$1.parse(source), true, source.length)) {
        if (!doc)
          doc = _doc;
        else if (doc.options.logLevel !== "silent") {
          doc.errors.push(new errors.YAMLParseError(_doc.range.slice(0, 2), "MULTIPLE_DOCS", "Source contains multiple documents; please use YAML.parseAllDocuments()"));
          break;
        }
      }
      if (prettyErrors && lineCounter2) {
        doc.errors.forEach(errors.prettifyError(source, lineCounter2));
        doc.warnings.forEach(errors.prettifyError(source, lineCounter2));
      }
      return doc;
    }
    function parse(src, reviver, options) {
      let _reviver = void 0;
      if (typeof reviver === "function") {
        _reviver = reviver;
      } else if (options === void 0 && reviver && typeof reviver === "object") {
        options = reviver;
      }
      const doc = parseDocument(src, options);
      if (!doc)
        return null;
      doc.warnings.forEach((warning) => log.warn(doc.options.logLevel, warning));
      if (doc.errors.length > 0) {
        if (doc.options.logLevel !== "silent")
          throw doc.errors[0];
        else
          doc.errors = [];
      }
      return doc.toJS(Object.assign({ reviver: _reviver }, options));
    }
    function stringify(value, replacer, options) {
      let _replacer = null;
      if (typeof replacer === "function" || Array.isArray(replacer)) {
        _replacer = replacer;
      } else if (options === void 0 && replacer) {
        options = replacer;
      }
      if (typeof options === "string")
        options = options.length;
      if (typeof options === "number") {
        const indent = Math.round(options);
        options = indent < 1 ? void 0 : indent > 8 ? { indent: 8 } : { indent };
      }
      if (value === void 0) {
        const { keepUndefined } = options ?? replacer ?? {};
        if (!keepUndefined)
          return void 0;
      }
      if (identity.isDocument(value) && !_replacer)
        return value.toString(options);
      return new Document.Document(value, _replacer, options).toString(options);
    }
    exports.parse = parse;
    exports.parseAllDocuments = parseAllDocuments3;
    exports.parseDocument = parseDocument;
    exports.stringify = stringify;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/index.js
var require_dist = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/index.js"(exports) {
    "use strict";
    var composer = require_composer();
    var Document = require_Document();
    var Schema = require_Schema();
    var errors = require_errors();
    var Alias = require_Alias();
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var cst = require_cst();
    var lexer = require_lexer();
    var lineCounter = require_line_counter();
    var parser = require_parser();
    var publicApi = require_public_api();
    var visit = require_visit();
    exports.Composer = composer.Composer;
    exports.Document = Document.Document;
    exports.Schema = Schema.Schema;
    exports.YAMLError = errors.YAMLError;
    exports.YAMLParseError = errors.YAMLParseError;
    exports.YAMLWarning = errors.YAMLWarning;
    exports.Alias = Alias.Alias;
    exports.isAlias = identity.isAlias;
    exports.isCollection = identity.isCollection;
    exports.isDocument = identity.isDocument;
    exports.isMap = identity.isMap;
    exports.isNode = identity.isNode;
    exports.isPair = identity.isPair;
    exports.isScalar = identity.isScalar;
    exports.isSeq = identity.isSeq;
    exports.Pair = Pair.Pair;
    exports.Scalar = Scalar.Scalar;
    exports.YAMLMap = YAMLMap.YAMLMap;
    exports.YAMLSeq = YAMLSeq.YAMLSeq;
    exports.CST = cst;
    exports.Lexer = lexer.Lexer;
    exports.LineCounter = lineCounter.LineCounter;
    exports.Parser = parser.Parser;
    exports.parse = publicApi.parse;
    exports.parseAllDocuments = publicApi.parseAllDocuments;
    exports.parseDocument = publicApi.parseDocument;
    exports.stringify = publicApi.stringify;
    exports.visit = visit.visit;
    exports.visitAsync = visit.visitAsync;
  }
});

// src/protocol.ts
var MAX_REQUEST_BYTES = 60 * 1024;
var MAX_RESPONSE_BYTES = 820 * 1024;
var MAX_PUSH_BATCH_BYTES = 180 * 1024;
var PUSH_BATCH_INTERVAL_MS = 150;
var TERMINAL_BATCH_INTERVAL_MS = 100;
var STATUS_BAR_ITEM_ID = "kubernetes-status";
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
function normalizePluginSettings(raw) {
  const autoRefreshRaw = typeof raw.autoRefreshSeconds === "number" && Number.isFinite(raw.autoRefreshSeconds) ? Math.trunc(raw.autoRefreshSeconds) : DEFAULT_PLUGIN_SETTINGS.autoRefreshSeconds;
  return {
    kubeconfigPath: typeof raw.kubeconfigPath === "string" ? raw.kubeconfigPath.trim() : DEFAULT_PLUGIN_SETTINGS.kubeconfigPath,
    kubectlPath: typeof raw.kubectlPath === "string" ? raw.kubectlPath.trim() : DEFAULT_PLUGIN_SETTINGS.kubectlPath,
    helmPath: typeof raw.helmPath === "string" ? raw.helmPath.trim() : DEFAULT_PLUGIN_SETTINGS.helmPath,
    readOnlyMode: typeof raw.readOnlyMode === "boolean" ? raw.readOnlyMode : DEFAULT_PLUGIN_SETTINGS.readOnlyMode,
    suppressKubeconfigWarnings: typeof raw.suppressKubeconfigWarnings === "boolean" ? raw.suppressKubeconfigWarnings : DEFAULT_PLUGIN_SETTINGS.suppressKubeconfigWarnings,
    autoRefreshSeconds: Math.min(300, Math.max(0, autoRefreshRaw)),
    enableWatchStream: typeof raw.enableWatchStream === "boolean" ? raw.enableWatchStream : DEFAULT_PLUGIN_SETTINGS.enableWatchStream,
    statusBarEnabled: typeof raw.statusBarEnabled === "boolean" ? raw.statusBarEnabled : DEFAULT_PLUGIN_SETTINGS.statusBarEnabled,
    notifyOnWorkloadFailure: typeof raw.notifyOnWorkloadFailure === "boolean" ? raw.notifyOnWorkloadFailure : DEFAULT_PLUGIN_SETTINGS.notifyOnWorkloadFailure
  };
}
var PHASE2_OPS = Object.freeze([
  "inspect.load",
  "inspect.get",
  "inspect.describe",
  "inspect.clusterInfo",
  "inspect.explain",
  "inspect.loadConfigKey",
  "logs.targets",
  "logs.start",
  "logs.catchup",
  "logs.stop",
  "events.list",
  "events.follow",
  "watch.add",
  "watch.delete",
  "watch.list"
]);
var PHASE3_OPS = Object.freeze([
  "mutations.uploadChunk",
  "mutations.previewMultiDoc",
  "mutations.apply",
  "mutations.create",
  "mutations.delete",
  "mutations.applyMultiDoc",
  "mutations.createMultiDoc",
  "mutations.deleteMultiDoc",
  "mutations.scale",
  "mutations.expose",
  "mutations.runCronJobNow",
  "mutations.addConfigKey",
  "mutations.deleteConfigKey",
  "mutations.deleteNamespace",
  "kubeconfig.setPaths",
  "kubeconfig.useContext",
  "kubeconfig.useNamespace",
  "kubeconfig.planDeleteContext",
  "kubeconfig.deleteContext",
  "kubeconfig.merge",
  "kubeconfig.save"
]);
var PHASE4_OPS = Object.freeze([
  "terminal.start",
  "terminal.input",
  "terminal.resize",
  "terminal.reattach",
  "terminal.list",
  "terminal.close",
  "exec.run",
  "portforward.inspectTarget",
  "portforward.start",
  "portforward.list",
  "portforward.stop",
  "dashboard.start",
  "dashboard.status",
  "dashboard.stop"
]);
var PHASE5_OPS = Object.freeze([
  "helm.repos.list",
  "helm.repos.getChildren",
  "helm.repos.refresh",
  "helm.version",
  "helm.inspectChart",
  "helm.fetchValues",
  "helm.dependencies",
  "helm.template",
  "helm.templatePreview",
  "helm.lint",
  "helm.dryRun",
  "helm.fetch",
  "helm.depUp",
  "helm.create",
  "helm.package",
  "helm.insertDependency",
  "helm.convertToTemplate",
  "helm.parameterise",
  "helm.release.get",
  "helm.release.install",
  "helm.release.rollback",
  "helm.release.uninstall",
  "minikube.status",
  "minikube.start",
  "minikube.stop"
]);
var MAX_UPLOAD_CHUNK_BYTES = 60 * 1024;
function okResponse(data, identityEpoch) {
  return identityEpoch ? { ok: true, data, identityEpoch } : { ok: true, data };
}
function errorResponse(code, message, details, identityEpoch) {
  const error = details ? { code, message, details } : { code, message };
  return identityEpoch ? { ok: false, error, identityEpoch } : { ok: false, error };
}

// src/worker/k8s/cli-adapter.ts
import { execFile as execFile2 } from "node:child_process";
import path2 from "node:path";

// src/worker/security/redact.ts
var REDACTED = "[REDACTED]";
var PEM_PRIVATE_KEY_RE = /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g;
var AUTH_HEADER_VALUE_RE = /\b(Bearer|Basic)\s+[A-Za-z0-9\-._~+/=]{4,}/gi;
var INLINE_SECRET_KV_RE = /((?:"|')?(?:client-key-data|clientKeyData|password|token|id-token|refresh-token|access-token|client-secret|authorization|x-api-key)(?:"|')?\s*[:=]\s*(?:"|')?)([^\s"',}\]]+)/gi;
var URL_USERINFO_RE = /(https?:\/\/)([^/\s:@]+):([^/\s@]+)@/gi;
var SENSITIVE_QUERY_KEYS = /* @__PURE__ */ new Set([
  "token",
  "access_token",
  "id_token",
  "refresh_token",
  "auth",
  "key",
  "api_key",
  "apikey",
  "password",
  "passwd",
  "secret",
  "client_secret"
]);
var SENSITIVE_OBJECT_KEYS = /* @__PURE__ */ new Set([
  "authorization",
  "proxy-authorization",
  "cookie",
  "set-cookie",
  "x-api-key",
  "token",
  "access_token",
  "access-token",
  "id_token",
  "id-token",
  "refresh_token",
  "refresh-token",
  "password",
  "passwd",
  "secret",
  "client-secret",
  "client_secret",
  "client-key-data",
  "clientkeydata",
  "privatekey",
  "private_key",
  "private-key"
]);
function redactUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.username || parsed.password) {
      parsed.username = parsed.username ? REDACTED : "";
      parsed.password = parsed.password ? REDACTED : "";
    }
    for (const key of [...parsed.searchParams.keys()]) {
      if (SENSITIVE_QUERY_KEYS.has(key.toLowerCase())) {
        parsed.searchParams.set(key, REDACTED);
      }
    }
    return parsed.toString();
  } catch {
    return rawUrl.replace(URL_USERINFO_RE, `$1${REDACTED}:${REDACTED}@`).replace(
      /([?&](?:token|access_token|id_token|refresh_token|auth|key|api_key|password|secret|client_secret)=)([^&#\s]+)/gi,
      `$1${REDACTED}`
    );
  }
}
function redactText(input, extraSecrets) {
  if (!input) {
    return input;
  }
  let output = input;
  output = output.replace(PEM_PRIVATE_KEY_RE, `-----BEGIN PRIVATE KEY-----
${REDACTED}
-----END PRIVATE KEY-----`);
  output = output.replace(AUTH_HEADER_VALUE_RE, (_m, scheme) => `${scheme} ${REDACTED}`);
  output = output.replace(URL_USERINFO_RE, `$1${REDACTED}:${REDACTED}@`);
  output = output.replace(
    /([?&](?:token|access_token|id_token|refresh_token|auth|key|api_key|password|secret|client_secret)=)([^&#\s]+)/gi,
    `$1${REDACTED}`
  );
  output = output.replace(INLINE_SECRET_KV_RE, (_m, prefix) => `${prefix}${REDACTED}`);
  if (extraSecrets && extraSecrets.length > 0) {
    for (const secret of extraSecrets) {
      if (secret && secret.length >= 6) {
        output = output.split(secret).join(REDACTED);
      }
    }
  }
  return output;
}
function redactUnknown(value, extraSecrets, seen = /* @__PURE__ */ new WeakSet()) {
  if (value === null || value === void 0) {
    return value;
  }
  if (typeof value === "string") {
    return redactText(value, extraSecrets);
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (value instanceof Error) {
    return {
      name: value.name,
      message: redactText(value.message, extraSecrets)
    };
  }
  if (Buffer.isBuffer(value)) {
    return `<Buffer ${value.byteLength} bytes>`;
  }
  if (Array.isArray(value)) {
    if (seen.has(value)) return "[Circular]";
    seen.add(value);
    return value.map((item) => redactUnknown(item, extraSecrets, seen));
  }
  if (typeof value === "object") {
    if (seen.has(value)) return "[Circular]";
    seen.add(value);
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (SENSITIVE_OBJECT_KEYS.has(k.toLowerCase())) {
        out[k] = REDACTED;
      } else {
        out[k] = redactUnknown(v, extraSecrets, seen);
      }
    }
    return out;
  }
  return redactText(String(value), extraSecrets);
}
function redactErrorMessage(error, extraSecrets) {
  const raw = error instanceof Error ? error.message || error.name : typeof error === "string" ? error : String(error);
  return redactText(raw, extraSecrets);
}

// src/worker/k8s/transport.ts
import http from "node:http";
import https from "node:https";
import { createGunzip, createInflate } from "node:zlib";

// src/worker/kubeconfig/auth.ts
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
var DEFAULT_EXEC_TIMEOUT_MS = 15e3;
var DEFAULT_EXEC_CACHE_TTL_MS = 5 * 60 * 1e3;
var EXEC_EXPIRY_SKEW_MS = 15e3;
var EXEC_MAX_BUFFER_BYTES = 1024 * 1024;
var KubeAuthError = class extends Error {
  code;
  details;
  constructor(code, message, details) {
    super(redactErrorMessage(message));
    this.name = "KubeAuthError";
    this.code = code;
    this.details = details;
  }
};
function resolveRelativeFile(filePath, sourceDir) {
  return path.isAbsolute(filePath) ? filePath : path.resolve(sourceDir, filePath);
}
async function readMaterial(inlineBase64, filePath, sourceDir, label) {
  if (inlineBase64) {
    return Buffer.from(inlineBase64, "base64");
  }
  if (filePath) {
    const resolved = resolveRelativeFile(filePath, sourceDir);
    try {
      return await readFile(resolved);
    } catch (err) {
      throw new KubeAuthError(
        "UNAUTHORIZED",
        `Failed to read ${label} from ${resolved}: ${redactErrorMessage(err)}`
      );
    }
  }
  return void 0;
}
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function resolveExecCommandPath(command, sourceDir) {
  if (command.includes("/") || command.includes("\\")) {
    return resolveRelativeFile(command, sourceDir);
  }
  return command;
}
function raceWithAbort(promise, signal) {
  if (!signal) {
    return promise;
  }
  if (signal.aborted) {
    return Promise.reject(new KubeAuthError("CANCELLED", "ExecCredential plugin was cancelled."));
  }
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      reject(new KubeAuthError("CANCELLED", "ExecCredential plugin was cancelled."));
    };
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (err) => {
        signal.removeEventListener("abort", onAbort);
        reject(err);
      }
    );
  });
}
function runExecFile(command, args, env, timeoutMs) {
  return new Promise((resolve, reject) => {
    execFile(
      command,
      args,
      {
        env,
        timeout: timeoutMs,
        maxBuffer: EXEC_MAX_BUFFER_BYTES,
        windowsHide: true
      },
      (error, stdout, stderr) => {
        if (error) {
          const errObj = error;
          if (errObj.killed) {
            reject(
              new KubeAuthError(
                "TIMEOUT",
                `ExecCredential plugin "${path.basename(command)}" timed out after ${timeoutMs}ms.`
              )
            );
            return;
          }
          const detail = stderr ? `: ${redactErrorMessage(stderr.trim())}` : "";
          reject(
            new KubeAuthError(
              "UNAUTHORIZED",
              `ExecCredential plugin "${path.basename(command)}" failed${detail}`
            )
          );
          return;
        }
        resolve(stdout);
      }
    );
  });
}
var AuthResolver = class {
  loader;
  execTimeoutMs;
  defaultExecCacheTtlMs;
  now;
  execCache = /* @__PURE__ */ new Map();
  execInFlight = /* @__PURE__ */ new Map();
  constructor(options) {
    this.loader = options.loader;
    this.execTimeoutMs = options.execTimeoutMs ?? DEFAULT_EXEC_TIMEOUT_MS;
    this.defaultExecCacheTtlMs = options.defaultExecCacheTtlMs ?? DEFAULT_EXEC_CACHE_TTL_MS;
    this.now = options.now ?? (() => Date.now());
  }
  invalidate(cacheKey) {
    if (!cacheKey) return;
    this.execCache.delete(cacheKey);
  }
  invalidateContext(sourceIdentity, userName) {
    this.execCache.delete(`${sourceIdentity}:${userName}`);
  }
  clearCache() {
    this.execCache.clear();
  }
  cacheSize() {
    return this.execCache.size;
  }
  /**
   * Lazily resolves TLS material and authentication headers for a single cluster request.
   * Performs post-auth source identity recheck after any async file/exec resolution.
   */
  async resolveAuth(snapshot, contextName, signal) {
    const context = snapshot.contexts.get(contextName);
    if (!context) {
      throw new KubeAuthError("NOT_FOUND", `Kubernetes context "${contextName}" not found.`);
    }
    const cluster = snapshot.clusters.get(context.cluster);
    if (!cluster) {
      throw new KubeAuthError(
        "NOT_FOUND",
        `Cluster "${context.cluster}" referenced by context "${contextName}" not found.`
      );
    }
    let parsedServer;
    try {
      parsedServer = new URL(cluster.server);
    } catch {
      throw new KubeAuthError(
        "INVALID_PARAMS",
        `Cluster "${cluster.name}" has an invalid server URL.`
      );
    }
    if (parsedServer.protocol !== "https:" && parsedServer.protocol !== "http:") {
      throw new KubeAuthError(
        "INVALID_PARAMS",
        `Cluster "${cluster.name}" uses unsupported protocol "${parsedServer.protocol}".`
      );
    }
    const user = context.user ? snapshot.users.get(context.user) : void 0;
    const secretValues = [];
    const ca = await readMaterial(
      cluster.certificateAuthorityData,
      cluster.certificateAuthority,
      cluster.sourceDir,
      "certificate-authority"
    );
    let cert;
    let key;
    const headers = {};
    let authMethod = "none";
    let cacheKey;
    if (user) {
      cert = await readMaterial(
        user.clientCertificateData,
        user.clientCertificate,
        user.sourceDir,
        "client-certificate"
      );
      key = await readMaterial(
        user.clientKeyData,
        user.clientKey,
        user.sourceDir,
        "client-key"
      );
      if (cert && key) {
        authMethod = "mtls";
      }
      if (user.exec) {
        cacheKey = `${snapshot.sourceIdentity}:${user.name}`;
        const execCred = await this.resolveExecCredential(
          cacheKey,
          user.exec,
          user.sourceDir,
          cluster,
          signal
        );
        if (execCred.token) {
          headers.Authorization = `Bearer ${execCred.token}`;
          secretValues.push(execCred.token);
        }
        if (execCred.cert && execCred.key) {
          cert = execCred.cert;
          key = execCred.key;
        }
        authMethod = "exec";
      } else if (user.tokenFile) {
        const resolvedTokenFile = resolveRelativeFile(user.tokenFile, user.sourceDir);
        let tokenContent;
        try {
          tokenContent = (await readFile(resolvedTokenFile, "utf8")).trim();
        } catch (err) {
          throw new KubeAuthError(
            "UNAUTHORIZED",
            `Failed to read tokenFile "${resolvedTokenFile}": ${redactErrorMessage(err)}`
          );
        }
        if (!tokenContent) {
          throw new KubeAuthError(
            "UNAUTHORIZED",
            `tokenFile "${resolvedTokenFile}" is empty.`
          );
        }
        headers.Authorization = `Bearer ${tokenContent}`;
        secretValues.push(tokenContent);
        authMethod = "token-file";
      } else if (user.token) {
        headers.Authorization = `Bearer ${user.token}`;
        secretValues.push(user.token);
        authMethod = "bearer";
      } else if (user.username !== void 0 && user.password !== void 0) {
        const encoded = Buffer.from(`${user.username}:${user.password}`, "utf8").toString("base64");
        headers.Authorization = `Basic ${encoded}`;
        if (user.password) secretValues.push(user.password);
        secretValues.push(encoded);
        authMethod = "basic";
      }
    }
    const stillValid = await this.loader.verifySourceIdentity(snapshot);
    if (!stillValid) {
      if (cacheKey) {
        this.execCache.delete(cacheKey);
      }
      throw new KubeAuthError(
        "EXPIRED",
        "Kubeconfig source changed during authentication. Refresh explorer state before retrying."
      );
    }
    return {
      server: cluster.server.replace(/\/+$/, ""),
      ca,
      cert,
      key,
      rejectUnauthorized: !cluster.insecureSkipTlsVerify,
      headers,
      authMethod,
      cacheKey,
      sourceIdentity: snapshot.sourceIdentity,
      secretValues
    };
  }
  async resolveExecCredential(cacheKey, execCfg, sourceDir, cluster, signal) {
    if (execCfg.interactiveMode === "Always") {
      throw new KubeAuthError(
        "UNAUTHORIZED",
        "Interactive-only ExecCredential plugins (interactiveMode: Always) are not supported in non-interactive worker mode."
      );
    }
    if (signal?.aborted) {
      throw new KubeAuthError("CANCELLED", "ExecCredential plugin was cancelled.");
    }
    const nowMs = this.now();
    const cached = this.execCache.get(cacheKey);
    if (cached && cached.expiresAt > nowMs) {
      return cached;
    }
    const existingFlight = this.execInFlight.get(cacheKey);
    if (existingFlight) {
      return raceWithAbort(existingFlight, signal);
    }
    const promise = (async () => {
      const apiVersion = execCfg.apiVersion ?? "client.authentication.k8s.io/v1";
      const execInfo = {
        apiVersion,
        kind: "ExecCredential",
        spec: {
          interactive: false,
          ...execCfg.provideClusterInfo ? {
            cluster: {
              server: cluster.server,
              ...cluster.insecureSkipTlsVerify ? { insecureSkipTLSVerify: true } : {}
            }
          } : {}
        }
      };
      const env = {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        LANG: process.env.LANG,
        KUBERNETES_EXEC_INFO: JSON.stringify(execInfo)
      };
      if (execCfg.env) {
        for (const item of execCfg.env) {
          env[item.name] = item.value;
        }
      }
      const command = resolveExecCommandPath(execCfg.command, sourceDir);
      const args = execCfg.args ?? [];
      const stdout = await runExecFile(command, args, env, this.execTimeoutMs);
      let parsed;
      try {
        parsed = JSON.parse(stdout);
      } catch {
        throw new KubeAuthError(
          "UNAUTHORIZED",
          `ExecCredential plugin "${path.basename(command)}" returned invalid JSON.`
        );
      }
      if (!isRecord(parsed) || parsed.kind !== "ExecCredential" || !isRecord(parsed.status)) {
        throw new KubeAuthError(
          "UNAUTHORIZED",
          `ExecCredential plugin "${path.basename(command)}" did not return a valid ExecCredential status.`
        );
      }
      const status = parsed.status;
      const token = typeof status.token === "string" && status.token.trim().length > 0 ? status.token.trim() : void 0;
      const certData = typeof status.clientCertificateData === "string" && status.clientCertificateData.trim().length > 0 ? Buffer.from(status.clientCertificateData, "utf8") : void 0;
      const keyData = typeof status.clientKeyData === "string" && status.clientKeyData.trim().length > 0 ? Buffer.from(status.clientKeyData, "utf8") : void 0;
      if (!token && !(certData && keyData)) {
        throw new KubeAuthError(
          "UNAUTHORIZED",
          `ExecCredential plugin "${path.basename(command)}" returned neither token nor client certificate data.`
        );
      }
      const currentNow = this.now();
      let expiresAt = currentNow + this.defaultExecCacheTtlMs;
      if (typeof status.expirationTimestamp === "string") {
        const parsedExp = Date.parse(status.expirationTimestamp);
        if (Number.isFinite(parsedExp)) {
          expiresAt = Math.min(expiresAt, parsedExp - EXEC_EXPIRY_SKEW_MS);
        }
      }
      const entry = {
        token,
        cert: certData,
        key: keyData,
        expiresAt
      };
      if (expiresAt > currentNow) {
        this.execCache.set(cacheKey, entry);
      }
      return entry;
    })();
    this.execInFlight.set(cacheKey, promise);
    const cleanupFlight = () => {
      if (this.execInFlight.get(cacheKey) === promise) {
        this.execInFlight.delete(cacheKey);
      }
    };
    promise.then(cleanupFlight, cleanupFlight);
    return raceWithAbort(promise, signal);
  }
};

// src/worker/k8s/transport.ts
var MAX_K8S_RESPONSE_BYTES = 2e6;
var DEFAULT_K8S_REQUEST_TIMEOUT_MS = 2e4;
var PARTIAL_OBJECT_METADATA_ACCEPT = "application/json;as=PartialObjectMetadataList;v=v1;g=meta.k8s.io, application/json;as=PartialObjectMetadataList;v=v1beta1;g=meta.k8s.io, application/json";
var K8sTransportError = class extends Error {
  code;
  statusCode;
  details;
  constructor(code, message, statusCode, details) {
    super(message);
    this.name = "K8sTransportError";
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
};
function buildTargetUrl(serverBase, reqPath, query) {
  const normalizedPath = reqPath.startsWith("/") ? reqPath : `/${reqPath}`;
  const url = new URL(`${serverBase}${normalizedPath}`);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v === void 0) continue;
      url.searchParams.set(k, String(v));
    }
  }
  return url;
}
function mapStatusToErrorCode(statusCode) {
  if (statusCode >= 300 && statusCode < 400) return "REDIRECT_REFUSED";
  if (statusCode === 400 || statusCode === 422) return "INVALID_PARAMS";
  if (statusCode === 401) return "UNAUTHORIZED";
  if (statusCode === 403) return "FORBIDDEN";
  if (statusCode === 404) return "NOT_FOUND";
  if (statusCode === 409) return "CONFLICT";
  if (statusCode === 410) return "EXPIRED";
  if (statusCode === 413) return "TOO_LARGE";
  if (statusCode === 408 || statusCode === 504) return "TIMEOUT";
  return "UNAVAILABLE";
}
function extractK8sStatusMessage(rawBody, statusCode) {
  try {
    const parsed = JSON.parse(rawBody);
    if (typeof parsed.message === "string" && parsed.message.trim().length > 0) {
      return parsed.message.trim();
    }
    if (typeof parsed.reason === "string" && parsed.reason.trim().length > 0) {
      return `${parsed.reason.trim()} (HTTP ${statusCode})`;
    }
  } catch {
  }
  const snippet = rawBody.trim().slice(0, 240);
  return snippet ? `HTTP ${statusCode}: ${snippet}` : `Kubernetes API returned HTTP ${statusCode}`;
}
var K8sTransport = class {
  authResolver;
  defaultTimeoutMs;
  maxResponseBytes;
  activeRequests = /* @__PURE__ */ new Set();
  constructor(config) {
    this.authResolver = config.authResolver;
    this.defaultTimeoutMs = config.defaultTimeoutMs ?? DEFAULT_K8S_REQUEST_TIMEOUT_MS;
    this.maxResponseBytes = config.maxResponseBytes ?? MAX_K8S_RESPONSE_BYTES;
  }
  close() {
    for (const req of this.activeRequests) {
      try {
        req.destroy(new Error("Transport closed"));
      } catch {
      }
    }
    this.activeRequests.clear();
  }
  /**
   * Resolves TLS/mTLS & authentication headers for a context using the shared AuthResolver.
   * Used by Kubernetes WebSocket subresource clients and the loopback Dashboard proxy.
   */
  async resolveAuth(snapshot, contextName, signal) {
    try {
      return await this.authResolver.resolveAuth(snapshot, contextName, signal);
    } catch (err) {
      if (err instanceof KubeAuthError) {
        throw new K8sTransportError(err.code, err.message, void 0, err.details);
      }
      throw new K8sTransportError("UNAUTHORIZED", redactErrorMessage(err));
    }
  }
  invalidateAuth(cacheKey) {
    this.authResolver.invalidate(cacheKey);
  }
  async requestJson(snapshot, contextName, options) {
    let auth;
    try {
      auth = await this.authResolver.resolveAuth(snapshot, contextName, options.signal);
    } catch (err) {
      if (err instanceof KubeAuthError) {
        throw new K8sTransportError(err.code, err.message, void 0, err.details);
      }
      throw new K8sTransportError("UNAUTHORIZED", redactErrorMessage(err));
    }
    const url = buildTargetUrl(auth.server, options.path, options.query);
    const maxBytes = options.maxBytes ?? this.maxResponseBytes;
    const timeoutMs = options.timeoutMs ?? this.defaultTimeoutMs;
    const acceptHeader = options.accept ?? (options.preferPartialMetadata ? PARTIAL_OBJECT_METADATA_ACCEPT : "application/json");
    const headers = {
      Accept: acceptHeader,
      "Accept-Encoding": "gzip, deflate",
      "User-Agent": "orca-kubernetes/1.0.0",
      ...auth.headers
    };
    const raw = await this.executeRequest(url, auth, {
      method: options.method ?? "GET",
      headers,
      maxBytes,
      timeoutMs,
      signal: options.signal,
      budgetStage: options.budgetStage
    });
    if (raw.statusCode === 401) {
      this.authResolver.invalidate(auth.cacheKey);
      const msg = redactErrorMessage(
        extractK8sStatusMessage(raw.body, raw.statusCode),
        auth.secretValues
      );
      throw new K8sTransportError("UNAUTHORIZED", msg, 401, {
        endpoint: redactUrl(url.toString())
      });
    }
    if (raw.statusCode < 200 || raw.statusCode >= 300) {
      const code = mapStatusToErrorCode(raw.statusCode);
      const msg = redactErrorMessage(
        extractK8sStatusMessage(raw.body, raw.statusCode),
        auth.secretValues
      );
      throw new K8sTransportError(code, msg, raw.statusCode, {
        endpoint: redactUrl(url.toString()),
        ...options.budgetStage ? { budgetStage: options.budgetStage } : {}
      });
    }
    let parsed;
    try {
      parsed = JSON.parse(raw.body);
    } catch {
      throw new K8sTransportError(
        "UNAVAILABLE",
        `Kubernetes API returned invalid JSON for ${redactUrl(url.toString())}`,
        raw.statusCode
      );
    }
    const kind = typeof parsed === "object" && parsed !== null && "kind" in parsed ? String(parsed.kind) : "";
    return {
      statusCode: raw.statusCode,
      headers: raw.headers,
      data: parsed,
      bytesReceived: raw.bytesReceived,
      isPartialMetadata: kind === "PartialObjectMetadataList" || kind === "PartialObjectMetadata"
    };
  }
  /**
   * Executes a single non-retried Kubernetes write request (`POST` / `PUT` / `PATCH` / `DELETE`)
   * with explicit `Content-Type`, strict `3xx` redirect refusal, `401` credential cache invalidation
   * WITHOUT replaying the write, and three-layer secret redaction on all errors/URLs.
   */
  async requestMutate(snapshot, contextName, options) {
    const extraSecrets = options.extraSecrets ?? [];
    let auth;
    try {
      auth = await this.authResolver.resolveAuth(snapshot, contextName, options.signal);
    } catch (err) {
      if (err instanceof KubeAuthError) {
        throw new K8sTransportError(
          err.code,
          redactErrorMessage(err.message, extraSecrets),
          void 0,
          err.details
        );
      }
      throw new K8sTransportError("UNAUTHORIZED", redactErrorMessage(err, extraSecrets));
    }
    const allSecrets = extraSecrets.length > 0 ? [...auth.secretValues, ...extraSecrets] : auth.secretValues;
    const url = buildTargetUrl(auth.server, options.path, options.query);
    const maxBytes = options.maxBytes ?? this.maxResponseBytes;
    const timeoutMs = options.timeoutMs ?? this.defaultTimeoutMs;
    let bodyBuffer;
    let contentType = options.contentType;
    if (options.body !== void 0) {
      if (Buffer.isBuffer(options.body)) {
        bodyBuffer = options.body;
        contentType = contentType ?? "application/octet-stream";
      } else if (typeof options.body === "string") {
        bodyBuffer = Buffer.from(options.body, "utf8");
        contentType = contentType ?? "application/yaml";
      } else {
        bodyBuffer = Buffer.from(JSON.stringify(options.body), "utf8");
        contentType = contentType ?? "application/json";
      }
    }
    const headers = {
      Accept: options.accept ?? "application/json",
      "Accept-Encoding": "gzip, deflate",
      "User-Agent": "orca-kubernetes/1.0.0",
      ...auth.headers,
      ...contentType ? { "Content-Type": contentType } : {},
      ...bodyBuffer ? { "Content-Length": String(bodyBuffer.byteLength) } : {}
    };
    const raw = await this.executeRequest(url, auth, {
      method: options.method,
      headers,
      body: bodyBuffer,
      maxBytes,
      timeoutMs,
      signal: options.signal,
      extraSecrets: allSecrets
    });
    if (raw.statusCode === 401) {
      this.authResolver.invalidate(auth.cacheKey);
      const msg = redactErrorMessage(
        extractK8sStatusMessage(raw.body, raw.statusCode),
        allSecrets
      );
      throw new K8sTransportError("UNAUTHORIZED", msg, 401, {
        endpoint: redactUrl(url.toString())
      });
    }
    if (raw.statusCode < 200 || raw.statusCode >= 300) {
      const code = mapStatusToErrorCode(raw.statusCode);
      const msg = redactErrorMessage(
        extractK8sStatusMessage(raw.body, raw.statusCode),
        allSecrets
      );
      throw new K8sTransportError(code, msg, raw.statusCode, {
        endpoint: redactUrl(url.toString())
      });
    }
    let parsed;
    if (!raw.body.trim()) {
      parsed = {};
    } else {
      try {
        parsed = JSON.parse(raw.body);
      } catch {
        throw new K8sTransportError(
          "UNAVAILABLE",
          `Kubernetes API returned invalid JSON for ${redactUrl(url.toString())}`,
          raw.statusCode
        );
      }
    }
    return {
      statusCode: raw.statusCode,
      headers: raw.headers,
      data: parsed,
      bytesReceived: raw.bytesReceived,
      isPartialMetadata: false
    };
  }
  /**
   * Opens a direct HTTPS/TLS/mTLS streaming response (used by Pod Logs and Watch streams).
   * Enforces strict 3xx refusal, 401 auth cache invalidation without replay, and deterministic
   * request/response/decompressor teardown on close, error, or AbortSignal.
   */
  async openStream(snapshot, contextName, options) {
    let auth;
    try {
      auth = await this.authResolver.resolveAuth(snapshot, contextName, options.signal);
    } catch (err) {
      if (err instanceof KubeAuthError) {
        throw new K8sTransportError(err.code, err.message, void 0, err.details);
      }
      throw new K8sTransportError("UNAUTHORIZED", redactErrorMessage(err));
    }
    const url = buildTargetUrl(auth.server, options.path, options.query);
    const connectTimeoutMs = options.connectTimeoutMs ?? this.defaultTimeoutMs;
    const headers = {
      Accept: options.accept ?? "application/json",
      "Accept-Encoding": "gzip, deflate",
      "User-Agent": "orca-kubernetes/1.0.0",
      ...auth.headers
    };
    return new Promise((resolve, reject) => {
      if (options.signal?.aborted) {
        reject(new K8sTransportError("CANCELLED", "Kubernetes API stream was cancelled."));
        return;
      }
      let settled = false;
      let closed = false;
      let activeRes;
      let activeDecompressor;
      const isHttps = url.protocol === "https:";
      const requestFn = isHttps ? https.request : http.request;
      const reqOptions = {
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port || (isHttps ? 443 : 80),
        path: `${url.pathname}${url.search}`,
        method: "GET",
        headers,
        agent: false,
        ...isHttps ? {
          ca: auth.ca,
          cert: auth.cert,
          key: auth.key,
          rejectUnauthorized: auth.rejectUnauthorized
        } : {}
      };
      const closeHandle = () => {
        if (closed) return;
        closed = true;
        clearTimeout(connectTimer);
        options.signal?.removeEventListener("abort", onAbort);
        this.activeRequests.delete(req);
        if (activeDecompressor) {
          try {
            activeRes?.unpipe(activeDecompressor);
            activeDecompressor.destroy();
          } catch {
          }
          activeDecompressor = void 0;
        }
        if (activeRes) {
          try {
            activeRes.destroy();
          } catch {
          }
          activeRes = void 0;
        }
        try {
          req.destroy();
        } catch {
        }
      };
      const rejectOnce = (err) => {
        if (settled) return;
        settled = true;
        closeHandle();
        reject(err);
      };
      const req = requestFn(reqOptions, (res) => {
        clearTimeout(connectTimer);
        activeRes = res;
        const statusCode = res.statusCode ?? 0;
        if (statusCode >= 300 && statusCode < 400) {
          res.resume();
          rejectOnce(
            new K8sTransportError(
              "REDIRECT_REFUSED",
              `Kubernetes API server returned HTTP ${statusCode} redirect, which is refused.`,
              statusCode,
              { endpoint: redactUrl(url.toString()) }
            )
          );
          return;
        }
        if (statusCode < 200 || statusCode >= 300) {
          const errChunks = [];
          let errBytes = 0;
          const MAX_ERR_BODY = 64 * 1024;
          const encoding2 = String(res.headers["content-encoding"] ?? "").toLowerCase().trim();
          let errStream = res;
          if (encoding2 === "gzip") {
            const gunzip = createGunzip();
            activeDecompressor = gunzip;
            res.on("error", () => {
            });
            res.pipe(gunzip);
            errStream = gunzip;
          } else if (encoding2 === "deflate") {
            const inflate = createInflate();
            activeDecompressor = inflate;
            res.on("error", () => {
            });
            res.pipe(inflate);
            errStream = inflate;
          }
          errStream.on("data", (chunk) => {
            const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            if (errBytes < MAX_ERR_BODY) {
              const take = Math.min(buf.byteLength, MAX_ERR_BODY - errBytes);
              errChunks.push(buf.subarray(0, take));
              errBytes += take;
            }
          });
          const finalizeHttpError = () => {
            const body = Buffer.concat(errChunks, errBytes).toString("utf8");
            if (statusCode === 401) {
              this.authResolver.invalidate(auth.cacheKey);
              rejectOnce(
                new K8sTransportError(
                  "UNAUTHORIZED",
                  redactErrorMessage(extractK8sStatusMessage(body, statusCode), auth.secretValues),
                  401,
                  { endpoint: redactUrl(url.toString()) }
                )
              );
              return;
            }
            rejectOnce(
              new K8sTransportError(
                mapStatusToErrorCode(statusCode),
                redactErrorMessage(extractK8sStatusMessage(body, statusCode), auth.secretValues),
                statusCode,
                { endpoint: redactUrl(url.toString()) }
              )
            );
          };
          errStream.once("end", finalizeHttpError);
          errStream.once("error", finalizeHttpError);
          return;
        }
        const encoding = String(res.headers["content-encoding"] ?? "").toLowerCase().trim();
        let outputStream = res;
        if (encoding === "gzip") {
          const gunzip = createGunzip();
          activeDecompressor = gunzip;
          res.on("error", (err) => {
            gunzip.destroy(err);
          });
          res.pipe(gunzip);
          outputStream = gunzip;
        } else if (encoding === "deflate") {
          const inflate = createInflate();
          activeDecompressor = inflate;
          res.on("error", (err) => {
            inflate.destroy(err);
          });
          res.pipe(inflate);
          outputStream = inflate;
        }
        if (options.detachSignalOnResolve) {
          options.signal?.removeEventListener("abort", onAbort);
        }
        outputStream.once("close", () => {
          this.activeRequests.delete(req);
          options.signal?.removeEventListener("abort", onAbort);
        });
        outputStream.once("end", () => {
          this.activeRequests.delete(req);
          options.signal?.removeEventListener("abort", onAbort);
        });
        settled = true;
        resolve({
          statusCode,
          headers: res.headers,
          stream: outputStream,
          secretValues: auth.secretValues,
          close: closeHandle
        });
      });
      this.activeRequests.add(req);
      const onAbort = () => {
        if (!settled) {
          rejectOnce(new K8sTransportError("CANCELLED", "Kubernetes API stream was cancelled."));
        } else {
          closeHandle();
        }
      };
      options.signal?.addEventListener("abort", onAbort, { once: true });
      const connectTimer = setTimeout(() => {
        rejectOnce(
          new K8sTransportError(
            "TIMEOUT",
            `Kubernetes API stream timed out connecting after ${connectTimeoutMs}ms.`
          )
        );
      }, connectTimeoutMs);
      req.on("error", (err) => {
        if (closed) return;
        if (!settled) {
          const msg = redactErrorMessage(err, auth.secretValues);
          rejectOnce(
            new K8sTransportError(
              "UNAVAILABLE",
              `Kubernetes API stream failed (${redactUrl(url.toString())}): ${msg}`
            )
          );
        } else if (activeDecompressor) {
          activeDecompressor.destroy(err);
        } else if (activeRes) {
          activeRes.destroy(err);
        }
      });
      req.end();
    });
  }
  executeRequest(url, auth, params) {
    return new Promise((resolve, reject) => {
      if (params.signal?.aborted) {
        reject(new K8sTransportError("CANCELLED", "Kubernetes API request was cancelled."));
        return;
      }
      let settled = false;
      let activeRes;
      let activeDecompressor;
      const teardownStreams = () => {
        if (activeDecompressor) {
          try {
            activeRes?.unpipe(activeDecompressor);
            activeDecompressor.destroy();
          } catch {
          }
          activeDecompressor = void 0;
        }
        if (activeRes) {
          try {
            activeRes.destroy();
          } catch {
          }
          activeRes = void 0;
        }
      };
      const finishError = (err) => {
        if (settled) return;
        settled = true;
        teardownStreams();
        cleanup();
        reject(err);
      };
      const finishOk = (value) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(value);
      };
      const isHttps = url.protocol === "https:";
      const requestFn = isHttps ? https.request : http.request;
      const reqOptions = {
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port || (isHttps ? 443 : 80),
        path: `${url.pathname}${url.search}`,
        method: params.method,
        headers: params.headers,
        agent: false,
        ...isHttps ? {
          ca: auth.ca,
          cert: auth.cert,
          key: auth.key,
          rejectUnauthorized: auth.rejectUnauthorized
        } : {}
      };
      const req = requestFn(reqOptions, (res) => {
        activeRes = res;
        const statusCode = res.statusCode ?? 0;
        if (statusCode >= 300 && statusCode < 400) {
          res.resume();
          req.destroy();
          finishError(
            new K8sTransportError(
              "REDIRECT_REFUSED",
              `Kubernetes API server returned HTTP ${statusCode} redirect, which is refused.`,
              statusCode,
              { endpoint: redactUrl(url.toString()) }
            )
          );
          return;
        }
        const contentLengthHeader = res.headers["content-length"];
        if (typeof contentLengthHeader === "string") {
          const declaredLength = Number(contentLengthHeader);
          if (Number.isFinite(declaredLength) && declaredLength > params.maxBytes) {
            req.destroy();
            finishError(
              new K8sTransportError(
                "TOO_LARGE",
                `Kubernetes API response (${declaredLength} bytes) exceeds the ${params.maxBytes}-byte receive budget.`,
                statusCode,
                {
                  limit: params.maxBytes,
                  received: declaredLength,
                  ...params.budgetStage ? { budgetStage: params.budgetStage } : {}
                }
              )
            );
            return;
          }
        }
        const encoding = String(res.headers["content-encoding"] ?? "").toLowerCase().trim();
        let stream = res;
        if (encoding === "gzip") {
          const gunzip = createGunzip();
          activeDecompressor = gunzip;
          res.on("error", (err) => {
            req.destroy();
            finishError(
              new K8sTransportError(
                "UNAVAILABLE",
                `Failed reading Kubernetes API response: ${redactErrorMessage(err, params.extraSecrets ?? auth.secretValues)}`,
                statusCode
              )
            );
          });
          res.pipe(gunzip);
          stream = gunzip;
        } else if (encoding === "deflate") {
          const inflate = createInflate();
          activeDecompressor = inflate;
          res.on("error", (err) => {
            req.destroy();
            finishError(
              new K8sTransportError(
                "UNAVAILABLE",
                `Failed reading Kubernetes API response: ${redactErrorMessage(err, params.extraSecrets ?? auth.secretValues)}`,
                statusCode
              )
            );
          });
          res.pipe(inflate);
          stream = inflate;
        }
        const chunks = [];
        let totalBytes = 0;
        stream.on("data", (chunk) => {
          if (settled) return;
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          totalBytes += buf.byteLength;
          if (totalBytes > params.maxBytes) {
            req.destroy();
            finishError(
              new K8sTransportError(
                "TOO_LARGE",
                `Kubernetes API response exceeded the ${params.maxBytes}-byte receive budget.`,
                statusCode,
                {
                  limit: params.maxBytes,
                  received: totalBytes,
                  ...params.budgetStage ? { budgetStage: params.budgetStage } : {}
                }
              )
            );
            return;
          }
          chunks.push(buf);
        });
        stream.on("error", (err) => {
          req.destroy();
          finishError(
            new K8sTransportError(
              "UNAVAILABLE",
              `Failed reading Kubernetes API response: ${redactErrorMessage(err, params.extraSecrets ?? auth.secretValues)}`,
              statusCode
            )
          );
        });
        stream.on("end", () => {
          const body = Buffer.concat(chunks, totalBytes).toString("utf8");
          finishOk({
            statusCode,
            headers: res.headers,
            body,
            bytesReceived: totalBytes
          });
        });
      });
      this.activeRequests.add(req);
      const onAbort = () => {
        req.destroy();
        finishError(new K8sTransportError("CANCELLED", "Kubernetes API request was cancelled."));
      };
      params.signal?.addEventListener("abort", onAbort, { once: true });
      const timer = setTimeout(() => {
        req.destroy();
        finishError(
          new K8sTransportError(
            "TIMEOUT",
            `Kubernetes API request timed out after ${params.timeoutMs}ms.`
          )
        );
      }, params.timeoutMs);
      const cleanup = () => {
        clearTimeout(timer);
        params.signal?.removeEventListener("abort", onAbort);
        this.activeRequests.delete(req);
      };
      req.on("error", (err) => {
        if (settled) return;
        const msg = redactErrorMessage(err, params.extraSecrets ?? auth.secretValues);
        finishError(
          new K8sTransportError(
            "UNAVAILABLE",
            `Kubernetes API request failed (${redactUrl(url.toString())}): ${msg}`
          )
        );
      });
      if (params.body && params.body.byteLength > 0) {
        req.write(params.body);
      }
      req.end();
    });
  }
};

// src/worker/k8s/cli-adapter.ts
var DEFAULT_CLI_TIMEOUT_MS = 15e3;
var DEFAULT_CLI_MAX_OUTPUT_BYTES = 512 * 1024;
function assertSafeArgValue(value, label) {
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith("-") || /[\0\r\n]/.test(trimmed)) {
    throw new K8sTransportError(
      "INVALID_PARAMS",
      `Invalid ${label} argument for kubectl adapter.`
    );
  }
  return trimmed;
}
var KubectlCliAdapter = class {
  activeChildren = /* @__PURE__ */ new Set();
  close() {
    for (const child of this.activeChildren) {
      try {
        child.kill("SIGTERM");
      } catch {
      }
    }
    this.activeChildren.clear();
  }
  async describe(snapshot, contextName, params, options = {}) {
    const safeContext = assertSafeArgValue(contextName, "context");
    const safeKind = assertSafeArgValue(params.kind, "kind");
    const safeName = assertSafeArgValue(params.name, "name");
    const args = ["--context", safeContext, "describe", safeKind, safeName];
    if (params.namespace) {
      const safeNs = assertSafeArgValue(params.namespace, "namespace");
      args.push("--namespace", safeNs);
    }
    return this.runKubectl(snapshot, args, options);
  }
  async explain(snapshot, contextName, fieldPath, options = {}) {
    const safeContext = assertSafeArgValue(contextName, "context");
    const safeFieldPath = assertSafeArgValue(fieldPath, "fieldPath");
    const args = ["--context", safeContext, "explain", safeFieldPath];
    return this.runKubectl(snapshot, args, options);
  }
  runKubectl(snapshot, args, options) {
    const binary = options.kubectlPath?.trim() || "kubectl";
    const timeoutMs = options.timeoutMs ?? DEFAULT_CLI_TIMEOUT_MS;
    const maxBytes = options.maxBytes ?? DEFAULT_CLI_MAX_OUTPUT_BYTES;
    if (options.signal?.aborted) {
      return Promise.reject(new K8sTransportError("CANCELLED", "kubectl command was cancelled."));
    }
    if (snapshot.existingSources.length === 0) {
      return Promise.reject(
        new K8sTransportError(
          "UNAVAILABLE",
          "No existing kubeconfig sources are available for kubectl adapter; refusing to fall back to default host kubeconfig."
        )
      );
    }
    const env = {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      LANG: process.env.LANG,
      KUBECONFIG: snapshot.existingSources.join(path2.delimiter)
    };
    return new Promise((resolve, reject) => {
      let settled = false;
      const finishError = (err) => {
        if (settled) return;
        settled = true;
        options.signal?.removeEventListener("abort", onAbort);
        reject(err);
      };
      const finishOk = (res) => {
        if (settled) return;
        settled = true;
        options.signal?.removeEventListener("abort", onAbort);
        resolve(res);
      };
      const child = execFile2(
        binary,
        args,
        {
          env,
          timeout: timeoutMs,
          maxBuffer: maxBytes,
          windowsHide: true,
          shell: false
        },
        (error, stdout, stderr) => {
          this.activeChildren.delete(child);
          const safeStdout = redactText(String(stdout ?? ""));
          const safeStderr = redactText(String(stderr ?? ""));
          if (error) {
            const errObj = error;
            if (options.signal?.aborted) {
              finishError(new K8sTransportError("CANCELLED", "kubectl command was cancelled."));
              return;
            }
            if (errObj.code === "ENOENT" || errObj.code === "EACCES") {
              finishError(
                new K8sTransportError(
                  "UNAVAILABLE",
                  `kubectl binary "${binary}" is not available. Configure settings.kubectlPath or install kubectl on PATH.`,
                  void 0,
                  { binary, reason: errObj.code }
                )
              );
              return;
            }
            if (errObj.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER") {
              finishError(
                new K8sTransportError(
                  "TOO_LARGE",
                  `kubectl output exceeded the ${Math.floor(maxBytes / 1024)} KiB output limit.`
                )
              );
              return;
            }
            if (errObj.killed) {
              finishError(
                new K8sTransportError(
                  "TIMEOUT",
                  `kubectl command timed out after ${timeoutMs}ms.`
                )
              );
              return;
            }
            const detail = safeStderr.trim() || redactErrorMessage(error);
            finishError(
              new K8sTransportError("UNAVAILABLE", `kubectl exited with error: ${detail}`)
            );
            return;
          }
          finishOk({
            stdout: safeStdout,
            stderr: safeStderr,
            truncated: false
          });
        }
      );
      this.activeChildren.add(child);
      const onAbort = () => {
        try {
          child.kill("SIGTERM");
        } catch {
        }
        finishError(new K8sTransportError("CANCELLED", "kubectl command was cancelled."));
      };
      options.signal?.addEventListener("abort", onAbort, { once: true });
    });
  }
};

// src/worker/k8s/coordinator.ts
var QueryCoordinator = class {
  maxEntries;
  defaultTtlMs;
  maxInFlight;
  maxQueued;
  failureCooldownMs;
  now;
  cache = /* @__PURE__ */ new Map();
  inFlight = /* @__PURE__ */ new Map();
  cooldowns = /* @__PURE__ */ new Map();
  queue = [];
  activeCount = 0;
  constructor(options = {}) {
    this.maxEntries = options.maxEntries ?? 128;
    this.defaultTtlMs = options.defaultTtlMs ?? 15e3;
    this.maxInFlight = options.maxInFlight ?? 6;
    this.maxQueued = options.maxQueued ?? 48;
    this.failureCooldownMs = options.failureCooldownMs ?? 5e3;
    this.now = options.now ?? (() => Date.now());
  }
  size() {
    return this.cache.size;
  }
  getStats() {
    return {
      cacheEntries: this.cache.size,
      inFlight: this.activeCount,
      queued: this.queue.length
    };
  }
  invalidateScope(scopePrefix) {
    let removed = 0;
    for (const [key, entry] of this.cache.entries()) {
      if (entry.scopeKey === scopePrefix || entry.scopeKey.startsWith(`${scopePrefix}:`)) {
        this.cache.delete(key);
        removed += 1;
      }
    }
    for (const key of [...this.cooldowns.keys()]) {
      if (key === scopePrefix || key.startsWith(`${scopePrefix}:`)) {
        this.cooldowns.delete(key);
      }
    }
    return removed;
  }
  clearAll() {
    const count = this.cache.size;
    this.cache.clear();
    this.cooldowns.clear();
    return count;
  }
  async execute(options, fetcher) {
    const priority = options.priority ?? "manual";
    const ttlMs = options.ttlMs ?? this.defaultTtlMs;
    const nowMs = this.now();
    if (!options.forceRefresh) {
      const cached = this.getFreshCacheEntry(options.cacheKey, nowMs);
      if (cached !== void 0) {
        return { value: cached, fromCache: true };
      }
      if (priority === "background") {
        const cooldownUntil = this.cooldowns.get(options.scopeKey);
        if (cooldownUntil && cooldownUntil > nowMs) {
          throw new K8sTransportError(
            "UNAVAILABLE",
            `Background read for "${options.scopeKey}" is cooling down after a recent failure.`
          );
        }
      }
      const existingFlight = this.inFlight.get(options.cacheKey);
      if (existingFlight) {
        const value = await existingFlight;
        return { value, fromCache: false };
      }
    } else {
      this.cache.delete(options.cacheKey);
      this.cooldowns.delete(options.scopeKey);
    }
    const flightPromise = this.schedule(priority, options.signal, async () => {
      try {
        const value = await fetcher();
        this.cooldowns.delete(options.scopeKey);
        if (ttlMs > 0) {
          this.setCacheEntry(options.cacheKey, options.scopeKey, value, ttlMs);
        }
        return value;
      } catch (err) {
        this.cooldowns.set(options.scopeKey, this.now() + this.failureCooldownMs);
        throw err;
      }
    });
    if (!options.forceRefresh) {
      this.inFlight.set(options.cacheKey, flightPromise);
    }
    try {
      const value = await flightPromise;
      return { value, fromCache: false };
    } finally {
      if (this.inFlight.get(options.cacheKey) === flightPromise) {
        this.inFlight.delete(options.cacheKey);
      }
    }
  }
  getFreshCacheEntry(key, nowMs) {
    const entry = this.cache.get(key);
    if (!entry) return void 0;
    if (entry.expiresAt <= nowMs) {
      this.cache.delete(key);
      return void 0;
    }
    this.cache.delete(key);
    this.cache.set(key, entry);
    return entry.value;
  }
  setCacheEntry(key, scopeKey, value, ttlMs) {
    if (this.cache.has(key)) {
      this.cache.delete(key);
    }
    while (this.cache.size >= this.maxEntries) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey === void 0) break;
      this.cache.delete(oldestKey);
    }
    const nowMs = this.now();
    this.cache.set(key, {
      value,
      scopeKey,
      storedAt: nowMs,
      expiresAt: nowMs + ttlMs
    });
  }
  schedule(priority, signal, task) {
    if (signal?.aborted) {
      return Promise.reject(new K8sTransportError("CANCELLED", "Query was cancelled."));
    }
    return new Promise((resolve, reject) => {
      const startTask = () => {
        if (signal?.aborted) {
          reject(new K8sTransportError("CANCELLED", "Query was cancelled."));
          this.drainQueue();
          return;
        }
        this.activeCount += 1;
        task().then(resolve, reject).finally(() => {
          this.activeCount = Math.max(0, this.activeCount - 1);
          this.drainQueue();
        });
      };
      if (this.activeCount < this.maxInFlight) {
        startTask();
        return;
      }
      if (this.queue.length >= this.maxQueued) {
        if (priority === "manual") {
          const bgIdx = this.queue.findLastIndex((item) => item.priority === "background");
          if (bgIdx >= 0) {
            const evicted = this.queue.splice(bgIdx, 1)[0];
            if (evicted) {
              if (evicted.onAbort && evicted.signal) {
                evicted.signal.removeEventListener("abort", evicted.onAbort);
              }
              evicted.reject(
                new K8sTransportError("UNAVAILABLE", "Background query evicted for manual read.")
              );
            }
          } else {
            reject(new K8sTransportError("UNAVAILABLE", "Query queue is full. Please retry shortly."));
            return;
          }
        } else {
          reject(new K8sTransportError("UNAVAILABLE", "Background query queue is full."));
          return;
        }
      }
      const queued = {
        priority,
        run: startTask,
        reject,
        signal
      };
      if (signal) {
        const onAbort = () => {
          const idx = this.queue.indexOf(queued);
          if (idx >= 0) {
            this.queue.splice(idx, 1);
            reject(new K8sTransportError("CANCELLED", "Queued query was cancelled."));
          }
        };
        queued.onAbort = onAbort;
        signal.addEventListener("abort", onAbort, { once: true });
      }
      if (priority === "manual") {
        const firstBgIdx = this.queue.findIndex((item) => item.priority === "background");
        if (firstBgIdx >= 0) {
          this.queue.splice(firstBgIdx, 0, queued);
        } else {
          this.queue.push(queued);
        }
      } else {
        this.queue.push(queued);
      }
    });
  }
  drainQueue() {
    while (this.activeCount < this.maxInFlight && this.queue.length > 0) {
      const next = this.queue.shift();
      if (!next) break;
      if (next.onAbort && next.signal) {
        next.signal.removeEventListener("abort", next.onAbort);
      }
      next.run();
    }
  }
};

// src/worker/k8s/inspect-service.ts
var import_yaml = __toESM(require_dist(), 1);

// src/worker/security/kubernetes.ts
var LAST_APPLIED_ANNOTATION = "kubectl.kubernetes.io/last-applied-configuration";
function isPlainRecord(value) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  if (Buffer.isBuffer(value) || value instanceof Error || value instanceof Date || value instanceof RegExp || value instanceof Map || value instanceof Set) {
    return false;
  }
  return true;
}
function redactRecordValues(map) {
  if (!isPlainRecord(map)) {
    return void 0;
  }
  const out = {};
  for (const key of Object.keys(map)) {
    out[key] = REDACTED;
  }
  return out;
}
function sanitizeLastAppliedAnnotation(rawValue, parentIsSecret) {
  if (typeof rawValue !== "string") {
    return rawValue;
  }
  try {
    const parsed = JSON.parse(rawValue);
    if (isPlainRecord(parsed)) {
      const isSecret = parentIsSecret || parsed.kind === "Secret";
      if (isSecret) {
        const sanitized = sanitizeKubernetesObject(parsed);
        return JSON.stringify(sanitized);
      }
    }
  } catch {
    if (parentIsSecret) {
      return REDACTED;
    }
  }
  return redactText(rawValue);
}
function sanitizeKubernetesObject(obj, seen = /* @__PURE__ */ new WeakSet()) {
  if (Array.isArray(obj)) {
    if (seen.has(obj)) {
      return "[Circular]";
    }
    seen.add(obj);
    return obj.map((item) => sanitizeKubernetesObject(item, seen));
  }
  if (!isPlainRecord(obj)) {
    return obj;
  }
  if (seen.has(obj)) {
    return "[Circular]";
  }
  seen.add(obj);
  const kind = typeof obj.kind === "string" ? obj.kind : "";
  const isSecret = kind === "Secret";
  const isExecCred = kind === "ExecCredential";
  const clone = {};
  for (const [key, value] of Object.entries(obj)) {
    if (isSecret && (key === "data" || key === "stringData")) {
      clone[key] = redactRecordValues(value);
      continue;
    }
    if (isExecCred && key === "status" && isPlainRecord(value)) {
      const statusClone = {};
      for (const [sk, sv] of Object.entries(value)) {
        if ((sk === "token" || sk === "clientKeyData") && typeof sv === "string") {
          statusClone[sk] = REDACTED;
        } else {
          statusClone[sk] = sanitizeKubernetesObject(sv, seen);
        }
      }
      clone[key] = statusClone;
      continue;
    }
    if (key === "metadata" && isPlainRecord(value)) {
      const metaClone = {};
      for (const [mk, mv] of Object.entries(value)) {
        if (mk === "annotations" && isPlainRecord(mv)) {
          const annotationsClone = {};
          for (const [ak, av] of Object.entries(mv)) {
            if (ak === LAST_APPLIED_ANNOTATION) {
              annotationsClone[ak] = sanitizeLastAppliedAnnotation(av, isSecret);
            } else {
              annotationsClone[ak] = sanitizeKubernetesObject(av, seen);
            }
          }
          metaClone[mk] = annotationsClone;
        } else {
          metaClone[mk] = sanitizeKubernetesObject(mv, seen);
        }
      }
      clone[key] = metaClone;
      continue;
    }
    clone[key] = sanitizeKubernetesObject(value, seen);
  }
  return clone;
}
function extractSecretKeyNames(secretObj) {
  if (!isPlainRecord(secretObj)) {
    return [];
  }
  const keys = /* @__PURE__ */ new Set();
  if (isPlainRecord(secretObj.data)) {
    for (const key of Object.keys(secretObj.data)) {
      keys.add(key);
    }
  }
  if (isPlainRecord(secretObj.stringData)) {
    for (const key of Object.keys(secretObj.stringData)) {
      keys.add(key);
    }
  }
  return [...keys].sort((a, b) => a.localeCompare(b));
}
function extractConfigMapKeyNames(configMapObj) {
  if (!isPlainRecord(configMapObj)) {
    return [];
  }
  const keys = /* @__PURE__ */ new Set();
  if (isPlainRecord(configMapObj.data)) {
    for (const key of Object.keys(configMapObj.data)) {
      keys.add(key);
    }
  }
  if (isPlainRecord(configMapObj.binaryData)) {
    for (const key of Object.keys(configMapObj.binaryData)) {
      keys.add(key);
    }
  }
  return [...keys].sort((a, b) => a.localeCompare(b));
}

// src/worker/k8s/tree-projection.ts
var WORKLOAD_SUBGROUPS = [
  { key: "deployments", label: "Deployments", icon: "deployment" },
  { key: "statefulsets", label: "StatefulSets", icon: "workload" },
  { key: "daemonsets", label: "DaemonSets", icon: "workload" },
  { key: "jobs", label: "Jobs", icon: "workload" },
  { key: "cronjobs", label: "CronJobs", icon: "workload" },
  { key: "pods", label: "Pods", icon: "pod" }
];
var NETWORK_SUBGROUPS = [
  { key: "services", label: "Services", icon: "service" },
  { key: "endpoints", label: "Endpoints", icon: "network" },
  { key: "ingresses", label: "Ingress", icon: "network" }
];
var STORAGE_SUBGROUPS = [
  { key: "persistentvolumes", label: "Persistent Volumes", icon: "storage" },
  { key: "persistentvolumeclaims", label: "Persistent Volume Claims", icon: "storage" },
  { key: "storageclasses", label: "Storage Classes", icon: "storage" }
];
var CONFIGURATION_SUBGROUPS = [
  { key: "configmaps", label: "Config Maps", icon: "config" },
  { key: "secrets", label: "Secrets", icon: "secret" }
];
function isRecord2(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function getMetadata(item) {
  if (!isRecord2(item) || !isRecord2(item.metadata)) return {};
  return item.metadata;
}
function sortByName(items, getName) {
  return [...items].sort((a, b) => getName(a).localeCompare(getName(b)));
}
function encodeSeg(value) {
  return encodeURIComponent(value);
}
function derivePodStatus(pod) {
  const meta = getMetadata(pod);
  const spec = isRecord2(pod.spec) ? pod.spec : {};
  const statusObj = isRecord2(pod.status) ? pod.status : {};
  const phase = typeof statusObj.phase === "string" ? statusObj.phase : "Unknown";
  const podIp = typeof statusObj.podIP === "string" ? statusObj.podIP : "";
  const specContainers = Array.isArray(spec.containers) ? spec.containers : [];
  const containerStatuses = Array.isArray(statusObj.containerStatuses) ? statusObj.containerStatuses.filter(isRecord2) : [];
  const initStatuses = Array.isArray(statusObj.initContainerStatuses) ? statusObj.initContainerStatuses.filter(isRecord2) : [];
  const totalCount = Math.max(specContainers.length, containerStatuses.length);
  const readyCount = containerStatuses.filter((c) => c.ready === true).length;
  if (meta.deletionTimestamp) {
    return {
      status: "Terminating",
      readyCount,
      totalCount,
      podIp,
      tone: "warning",
      icon: "status-warning"
    };
  }
  let errorReason;
  let progressingReason;
  for (const cs of [...initStatuses, ...containerStatuses]) {
    const state = isRecord2(cs.state) ? cs.state : void 0;
    const waiting = state && isRecord2(state.waiting) ? state.waiting : void 0;
    const terminated = state && isRecord2(state.terminated) ? state.terminated : void 0;
    if (waiting && typeof waiting.reason === "string" && waiting.reason) {
      const reason = waiting.reason;
      if (reason === "CrashLoopBackOff" || reason === "ImagePullBackOff" || reason === "ErrImagePull" || reason === "CreateContainerConfigError" || reason === "InvalidImageName" || reason === "RunContainerError") {
        errorReason = reason;
      } else if (!progressingReason) {
        progressingReason = reason;
      }
    } else if (terminated) {
      const reason = typeof terminated.reason === "string" ? terminated.reason : "";
      const exitCode = typeof terminated.exitCode === "number" ? terminated.exitCode : 0;
      if (reason === "OOMKilled" || reason === "Error" || exitCode !== 0) {
        errorReason = reason || `Error(${exitCode})`;
      }
    }
  }
  if (errorReason) {
    return { status: errorReason, readyCount, totalCount, podIp, tone: "error", icon: "status-error" };
  }
  if (progressingReason) {
    return {
      status: progressingReason,
      readyCount,
      totalCount,
      podIp,
      tone: "progressing",
      icon: "status-progressing"
    };
  }
  if (phase === "Running") {
    const allReady = totalCount === 0 || readyCount >= totalCount;
    return {
      status: "Running",
      readyCount,
      totalCount,
      podIp,
      tone: allReady ? "ready" : "progressing",
      icon: allReady ? "status-ready" : "status-progressing"
    };
  }
  if (phase === "Succeeded") {
    return { status: "Succeeded", readyCount, totalCount, podIp, tone: "ready", icon: "status-ready" };
  }
  if (phase === "Pending") {
    return { status: "Pending", readyCount, totalCount, podIp, tone: "progressing", icon: "status-progressing" };
  }
  if (phase === "Failed") {
    return { status: "Failed", readyCount, totalCount, podIp, tone: "error", icon: "status-error" };
  }
  return { status: phase, readyCount, totalCount, podIp, tone: "muted", icon: "status-unknown" };
}
function deriveDeploymentStatus(dep) {
  const spec = isRecord2(dep.spec) ? dep.spec : {};
  const status = isRecord2(dep.status) ? dep.status : {};
  const desired = typeof spec.replicas === "number" ? spec.replicas : 1;
  const ready = typeof status.readyReplicas === "number" ? status.readyReplicas : 0;
  const available = typeof status.availableReplicas === "number" ? status.availableReplicas : 0;
  const conditions = Array.isArray(status.conditions) ? status.conditions.filter(isRecord2) : [];
  const replicaFailure = conditions.find((c) => c.type === "ReplicaFailure" && c.status === "True");
  const progressDeadline = conditions.find(
    (c) => c.type === "Progressing" && c.status === "False" && c.reason === "ProgressDeadlineExceeded"
  );
  let tone;
  let icon;
  if (replicaFailure || progressDeadline) {
    tone = "error";
    icon = "status-error";
  } else if (desired === 0) {
    tone = "muted";
    icon = "deployment";
  } else if (ready >= desired && available >= desired) {
    tone = "ready";
    icon = "status-ready";
  } else if (ready > 0) {
    tone = "progressing";
    icon = "status-progressing";
  } else {
    tone = "warning";
    icon = "status-warning";
  }
  return { desired, ready, available, tone, icon, description: `${ready}/${desired}` };
}
function formatServicePorts(spec) {
  if (!Array.isArray(spec.ports)) return "";
  const parts = [];
  for (const p of spec.ports) {
    if (!isRecord2(p)) continue;
    if (typeof p.port === "number") {
      const proto = typeof p.protocol === "string" ? p.protocol : "TCP";
      parts.push(`${p.port}/${proto}`);
    }
  }
  return parts.join(", ");
}
function mapPodsToNodes(contextName, items, idScope, includeNamespaceInDesc) {
  const sorted = sortByName(items, (item) => getMetadata(item).name ?? "");
  const out = [];
  for (const item of sorted) {
    if (!isRecord2(item)) continue;
    const meta = getMetadata(item);
    const name = meta.name;
    if (!name) continue;
    const ns = meta.namespace ?? "default";
    const spec = isRecord2(item.spec) ? item.spec : {};
    const nodeName = typeof spec.nodeName === "string" ? spec.nodeName : void 0;
    const podInfo = derivePodStatus(item);
    const readyText = `${podInfo.readyCount}/${podInfo.totalCount}`;
    const descParts = [`${podInfo.status} (${readyText})`];
    if (includeNamespaceInDesc) {
      descParts.push(ns);
    }
    out.push({
      id: `${contextName}:${idScope}:pod:${ns}:${name}`,
      kind: "pod",
      label: name,
      copyValue: name,
      description: descParts.join(" \xB7 "),
      tooltip: `Pod ${ns}/${name}
Status: ${podInfo.status} (${readyText})
IP: ${podInfo.podIp || "<none>"}${nodeName ? `
Node: ${nodeName}` : ""}`,
      icon: podInfo.icon,
      tone: podInfo.tone,
      expandable: true,
      context: contextName,
      namespace: ns,
      resource: {
        group: "",
        version: "v1",
        kind: "Pod",
        plural: "pods",
        name,
        namespace: ns,
        uid: meta.uid,
        resourceVersion: meta.resourceVersion,
        creationTimestamp: meta.creationTimestamp,
        namespaced: true,
        nodeName,
        podStatus: podInfo.status,
        podReady: readyText,
        podIp: podInfo.podIp,
        status: podInfo.status
      },
      actions: ["refresh-branch", "load", "diff", "apply", "get", "describe", "logs", "terminal", "exec", "portForward", "expose", "show-events", "add-watch", "explain", "delete", "deleteNow", "copy-name", "show-info"]
    });
  }
  return out;
}
function buildPodInfoLeaves(contextName, namespace, podName, resource, status, readyText, podIp, tone, icon) {
  const finalIp = podIp && podIp.length > 0 ? podIp : "<none>";
  const baseId = `${contextName}:pod-info:${namespace}:${podName}`;
  return [
    {
      id: `${baseId}:status`,
      kind: "pod-info",
      label: `${status} (${readyText})`,
      copyValue: `${status} (${readyText})`,
      tooltip: `Pod status: ${status}, ready containers: ${readyText}`,
      icon,
      tone,
      expandable: false,
      context: contextName,
      namespace,
      resource: { ...resource, podStatus: status, podReady: readyText },
      actions: ["copy-name"]
    },
    {
      id: `${baseId}:ip`,
      kind: "pod-info",
      label: `IP: ${finalIp}`,
      copyValue: finalIp === "<none>" ? "" : finalIp,
      tooltip: `Pod IP: ${finalIp}`,
      icon: "network",
      tone: finalIp === "<none>" ? "muted" : "neutral",
      expandable: false,
      context: contextName,
      namespace,
      resource: { ...resource, podIp: finalIp },
      actions: finalIp === "<none>" ? [] : ["copy-name"]
    }
  ];
}
function fitTreeResponseToIpcBudget(response, maxBytes = MAX_RESPONSE_BYTES) {
  const measure = (candidate) => Buffer.byteLength(JSON.stringify(candidate), "utf8");
  if (measure(response) <= maxBytes) {
    return response;
  }
  const truncationWarning = response.warning ?? `Result truncated to stay within the ${Math.floor(maxBytes / 1024)} KiB Orca IPC response budget.`;
  let low = 0;
  let high = response.nodes.length;
  let bestCount = 0;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const candidate = {
      ...response,
      nodes: response.nodes.slice(0, mid),
      truncated: true,
      warning: truncationWarning
    };
    if (measure(candidate) <= maxBytes) {
      bestCount = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return {
    ...response,
    nodes: response.nodes.slice(0, bestCount),
    truncated: true,
    warning: truncationWarning
  };
}
function buildNodeInfoSummary(snapshot, req) {
  const ctx = snapshot.contexts.get(req.context);
  const cluster = ctx ? snapshot.clusters.get(ctx.cluster) : void 0;
  const res = req.resource;
  const fields = [];
  const warnings = [];
  const warningKeys = [];
  fields.push({ label: "Context", labelKey: "info.fieldContext", value: req.context, mono: true });
  if (ctx?.cluster) {
    fields.push({ label: "Cluster", labelKey: "info.fieldCluster", value: ctx.cluster, mono: true });
  }
  if (cluster?.server) {
    fields.push({ label: "API Server", labelKey: "info.fieldServer", value: cluster.server, mono: true });
  }
  if (req.namespace ?? res?.namespace) {
    fields.push({
      label: "Namespace",
      labelKey: "info.fieldNamespace",
      value: req.namespace ?? res?.namespace,
      mono: true
    });
  }
  if (res?.kind) {
    fields.push({ label: "Kind", labelKey: "info.fieldKind", value: res.kind });
  }
  if (res?.name) {
    fields.push({ label: "Name", labelKey: "info.fieldName", value: res.name, mono: true });
  }
  if (res?.group !== void 0 || res?.version) {
    const apiVer = res.group ? `${res.group}/${res.version ?? ""}` : res.version ?? "";
    if (apiVer) {
      fields.push({ label: "API Version", labelKey: "info.fieldApiVersion", value: apiVer, mono: true });
    }
  }
  if (res?.uid) {
    fields.push({ label: "UID", labelKey: "info.fieldUid", value: res.uid, mono: true });
  }
  if (res?.resourceVersion) {
    fields.push({
      label: "Resource Version",
      labelKey: "info.fieldResourceVersion",
      value: res.resourceVersion,
      mono: true
    });
  }
  if (res?.namespaced !== void 0) {
    fields.push({
      label: "Scope",
      labelKey: "info.fieldScope",
      value: res.namespaced ? "Namespaced" : "Cluster"
    });
  }
  if (res?.status ?? res?.podStatus) {
    fields.push({ label: "Status", labelKey: "info.fieldStatus", value: res.status ?? res.podStatus });
  }
  if (res?.podReady) {
    fields.push({ label: "Ready", labelKey: "info.fieldReady", value: res.podReady, mono: true });
  }
  if (res?.podIp) {
    fields.push({ label: "Pod IP", labelKey: "info.fieldPodIp", value: res.podIp, mono: true });
  }
  if (res?.nodeName) {
    fields.push({ label: "Node", labelKey: "info.fieldNode", value: res.nodeName, mono: true });
  }
  if (res?.replicas) {
    fields.push({ label: "Replicas", labelKey: "info.fieldReplicas", value: res.replicas, mono: true });
  }
  if (res?.serviceType) {
    fields.push({ label: "Type", labelKey: "info.fieldServiceType", value: res.serviceType });
  }
  if (res?.clusterIp) {
    fields.push({ label: "Cluster IP", labelKey: "info.fieldClusterIp", value: res.clusterIp, mono: true });
  }
  if (res?.ports) {
    fields.push({ label: "Ports", labelKey: "info.fieldPorts", value: res.ports, mono: true });
  }
  if (res?.key) {
    fields.push({ label: "Key", labelKey: "info.fieldKey", value: res.key, mono: true });
  }
  if (res?.chart) {
    fields.push({ label: "Chart", labelKey: "info.fieldChart", value: res.chart, mono: true });
  }
  if (res?.appVersion) {
    fields.push({ label: "App Version", labelKey: "info.fieldAppVersion", value: res.appVersion, mono: true });
  }
  if (res?.revision !== void 0) {
    fields.push({ label: "Revision", labelKey: "info.fieldRevision", value: String(res.revision), mono: true });
  }
  if (res?.updated) {
    fields.push({ label: "Updated", labelKey: "info.fieldUpdated", value: res.updated, mono: true });
  }
  if (res?.creationTimestamp) {
    fields.push({ label: "Created", labelKey: "info.fieldCreated", value: res.creationTimestamp, mono: true });
  }
  if (req.nodeKind === "context" && ctx?.sourcePath) {
    fields.push({ label: "Kubeconfig Source", labelKey: "info.fieldSource", value: ctx.sourcePath, mono: true });
  }
  if (res?.selectorError) warnings.push(res.selectorError);
  if (req.nodeKind === "secret" || req.nodeKind === "data-key" && res?.kind === "Secret") {
    warnings.push("Secret values are never exposed in tree listings.");
    warningKeys.push("info.secretValuesHidden");
  }
  return {
    nodeId: req.nodeId,
    nodeKind: req.nodeKind,
    title: res?.key ?? res?.name ?? req.context,
    subtitle: res?.kind ? `${res.kind}${req.namespace ? ` \xB7 ${req.namespace}` : ""}` : req.nodeKind,
    fields,
    ...warnings.length > 0 ? { warnings } : {},
    ...warningKeys.length > 0 ? { warningKeys } : {}
  };
}

// src/worker/k8s/resource-paths.ts
var BUILTIN_BY_PLURAL = {
  namespaces: { group: "", version: "v1", plural: "namespaces", kind: "Namespace", namespaced: false },
  nodes: { group: "", version: "v1", plural: "nodes", kind: "Node", namespaced: false },
  pods: { group: "", version: "v1", plural: "pods", kind: "Pod", namespaced: true },
  deployments: { group: "apps", version: "v1", plural: "deployments", kind: "Deployment", namespaced: true },
  replicasets: { group: "apps", version: "v1", plural: "replicasets", kind: "ReplicaSet", namespaced: true },
  replicationcontrollers: { group: "", version: "v1", plural: "replicationcontrollers", kind: "ReplicationController", namespaced: true },
  statefulsets: { group: "apps", version: "v1", plural: "statefulsets", kind: "StatefulSet", namespaced: true },
  daemonsets: { group: "apps", version: "v1", plural: "daemonsets", kind: "DaemonSet", namespaced: true },
  jobs: { group: "batch", version: "v1", plural: "jobs", kind: "Job", namespaced: true },
  cronjobs: { group: "batch", version: "v1", plural: "cronjobs", kind: "CronJob", namespaced: true },
  services: { group: "", version: "v1", plural: "services", kind: "Service", namespaced: true },
  endpoints: { group: "", version: "v1", plural: "endpoints", kind: "Endpoints", namespaced: true },
  ingresses: { group: "networking.k8s.io", version: "v1", plural: "ingresses", kind: "Ingress", namespaced: true },
  persistentvolumes: { group: "", version: "v1", plural: "persistentvolumes", kind: "PersistentVolume", namespaced: false },
  persistentvolumeclaims: { group: "", version: "v1", plural: "persistentvolumeclaims", kind: "PersistentVolumeClaim", namespaced: true },
  storageclasses: { group: "storage.k8s.io", version: "v1", plural: "storageclasses", kind: "StorageClass", namespaced: false },
  configmaps: { group: "", version: "v1", plural: "configmaps", kind: "ConfigMap", namespaced: true },
  secrets: { group: "", version: "v1", plural: "secrets", kind: "Secret", namespaced: true },
  serviceaccounts: { group: "", version: "v1", plural: "serviceaccounts", kind: "ServiceAccount", namespaced: true },
  events: { group: "", version: "v1", plural: "events", kind: "Event", namespaced: true },
  roles: { group: "rbac.authorization.k8s.io", version: "v1", plural: "roles", kind: "Role", namespaced: true },
  rolebindings: { group: "rbac.authorization.k8s.io", version: "v1", plural: "rolebindings", kind: "RoleBinding", namespaced: true },
  clusterroles: { group: "rbac.authorization.k8s.io", version: "v1", plural: "clusterroles", kind: "ClusterRole", namespaced: false },
  clusterrolebindings: { group: "rbac.authorization.k8s.io", version: "v1", plural: "clusterrolebindings", kind: "ClusterRoleBinding", namespaced: false },
  networkpolicies: { group: "networking.k8s.io", version: "v1", plural: "networkpolicies", kind: "NetworkPolicy", namespaced: true },
  horizontalpodautoscalers: { group: "autoscaling", version: "v2", plural: "horizontalpodautoscalers", kind: "HorizontalPodAutoscaler", namespaced: true },
  poddisruptionbudgets: { group: "policy", version: "v1", plural: "poddisruptionbudgets", kind: "PodDisruptionBudget", namespaced: true },
  resourcequotas: { group: "", version: "v1", plural: "resourcequotas", kind: "ResourceQuota", namespaced: true },
  limitranges: { group: "", version: "v1", plural: "limitranges", kind: "LimitRange", namespaced: true },
  customresourcedefinitions: {
    group: "apiextensions.k8s.io",
    version: "v1",
    plural: "customresourcedefinitions",
    kind: "CustomResourceDefinition",
    namespaced: false
  }
};
var BUILTIN_BY_KIND = Object.fromEntries(
  Object.values(BUILTIN_BY_PLURAL).map((gvr) => [gvr.kind.toLowerCase(), gvr])
);
var NODE_KIND_TO_PLURAL = {
  namespace: "namespaces",
  node: "nodes",
  pod: "pods",
  deployment: "deployments",
  statefulset: "statefulsets",
  daemonset: "daemonsets",
  job: "jobs",
  cronjob: "cronjobs",
  service: "services",
  endpoint: "endpoints",
  ingress: "ingresses",
  persistentvolume: "persistentvolumes",
  persistentvolumeclaim: "persistentvolumeclaims",
  storageclass: "storageclasses",
  configmap: "configmaps",
  secret: "secrets",
  crd: "customresourcedefinitions"
};
function resolveGvr(resource, nodeKind) {
  if (resource?.plural && resource.version !== void 0) {
    const group = resource.group ?? "";
    const known = group === "" || group === "apps" || group === "batch" || group === "networking.k8s.io" || group === "storage.k8s.io" || group === "apiextensions.k8s.io" ? BUILTIN_BY_PLURAL[resource.plural.toLowerCase()] : void 0;
    return {
      group,
      version: resource.version || "v1",
      plural: resource.plural,
      kind: resource.kind ?? known?.kind ?? resource.plural,
      namespaced: resource.namespaced ?? known?.namespaced ?? true
    };
  }
  if (resource?.subgroupKey) {
    const sub = BUILTIN_BY_PLURAL[resource.subgroupKey];
    if (sub) return sub;
  }
  if (resource?.groupKey) {
    const map = {
      namespaces: "namespaces",
      nodes: "nodes",
      "custom-resources": "customresourcedefinitions"
    };
    const plural = map[resource.groupKey];
    if (plural && BUILTIN_BY_PLURAL[plural]) {
      return BUILTIN_BY_PLURAL[plural];
    }
  }
  if (resource?.plural) {
    const known = BUILTIN_BY_PLURAL[resource.plural.toLowerCase()];
    if (known) return known;
  }
  if (resource?.kind) {
    const known = BUILTIN_BY_KIND[resource.kind.toLowerCase()];
    if (known) return known;
  }
  if (nodeKind) {
    const plural = NODE_KIND_TO_PLURAL[nodeKind];
    if (plural && BUILTIN_BY_PLURAL[plural]) {
      return BUILTIN_BY_PLURAL[plural];
    }
  }
  throw new K8sTransportError(
    "INVALID_PARAMS",
    `Unable to resolve Kubernetes API path for resource "${resource?.kind ?? nodeKind ?? "unknown"}".`
  );
}
var CLUSTER_SCOPED_KINDS = /* @__PURE__ */ new Set([
  "namespace",
  "node",
  "persistentvolume",
  "storageclass",
  "customresourcedefinition",
  "clusterrole",
  "clusterrolebinding"
]);
function parseApiVersion(apiVersion) {
  const trimmed = apiVersion.trim();
  const slashIdx = trimmed.indexOf("/");
  if (slashIdx === -1) {
    return { group: "", version: trimmed };
  }
  return {
    group: trimmed.slice(0, slashIdx),
    version: trimmed.slice(slashIdx + 1)
  };
}
function resolveGvrFromManifest(apiVersion, kind, hint) {
  const { group, version } = parseApiVersion(apiVersion);
  const kindLower = kind.trim().toLowerCase();
  const known = BUILTIN_BY_KIND[kindLower];
  if (known && (known.group === group || !group && known.group === "")) {
    return {
      ...known,
      version: version || known.version
    };
  }
  if (hint?.plural && (!hint.kind || hint.kind.toLowerCase() === kindLower)) {
    return {
      group,
      version: version || hint.version || "v1",
      plural: hint.plural,
      kind: kind.trim(),
      namespaced: hint.namespaced ?? !CLUSTER_SCOPED_KINDS.has(kindLower)
    };
  }
  if (known) {
    return {
      ...known,
      group,
      version: version || known.version
    };
  }
  if (group && version && /^[A-Za-z][A-Za-z0-9]*$/.test(kind.trim())) {
    const base = kindLower;
    const plural = base.endsWith("s") ? `${base}es` : base.endsWith("y") && !/[aeiou]y$/.test(base) ? `${base.slice(0, -1)}ies` : `${base}s`;
    return {
      group,
      version,
      plural,
      kind: kind.trim(),
      namespaced: hint?.namespaced ?? !CLUSTER_SCOPED_KINDS.has(kindLower)
    };
  }
  throw new K8sTransportError(
    "INVALID_PARAMS",
    `Unsupported or unrecognized Kubernetes resource "${apiVersion} ${kind}".`
  );
}
function buildCollectionPath(gvr, namespace) {
  const prefix = gvr.group ? `/apis/${encodeSeg(gvr.group)}/${encodeSeg(gvr.version)}` : `/api/${encodeSeg(gvr.version)}`;
  if (gvr.namespaced && namespace) {
    return `${prefix}/namespaces/${encodeSeg(namespace)}/${encodeSeg(gvr.plural)}`;
  }
  return `${prefix}/${encodeSeg(gvr.plural)}`;
}
function buildResourceItemPath(resource, fallbackNamespace) {
  if (resource.kind === "CustomResourceDefinition" || Boolean(resource.crdName) && (!resource.name || resource.name === resource.crdName)) {
    const crdName = resource.crdName ?? resource.name ?? "";
    if (!crdName) {
      throw new K8sTransportError("INVALID_PARAMS", "CRD name is required.");
    }
    const gvr2 = BUILTIN_BY_PLURAL.customresourcedefinitions;
    return {
      path: `${buildCollectionPath(gvr2)}/${encodeSeg(crdName)}`,
      gvr: gvr2,
      name: crdName
    };
  }
  const gvr = resolveGvr(resource);
  const name = resource.name?.trim();
  if (!name) {
    throw new K8sTransportError("INVALID_PARAMS", `Resource name is required for ${gvr.kind}.`);
  }
  const ns = gvr.namespaced ? resource.namespace ?? fallbackNamespace ?? "default" : void 0;
  const collection = buildCollectionPath(gvr, ns);
  return {
    path: `${collection}/${encodeSeg(name)}`,
    gvr,
    name,
    namespace: ns
  };
}
function buildListPathForTarget(params) {
  const { resource, nodeKind, namespace } = params;
  if (nodeKind === "crd" && resource?.group && resource?.version && resource?.plural) {
    const gvr2 = {
      group: resource.group,
      version: resource.version,
      plural: resource.plural,
      kind: resource.kind ?? resource.plural,
      namespaced: resource.namespaced ?? true
    };
    const ns2 = gvr2.namespaced ? resource.namespace ?? namespace ?? "default" : void 0;
    return { path: buildCollectionPath(gvr2, ns2), gvr: gvr2, namespace: ns2 };
  }
  if (resource?.name && nodeKind !== "group" && nodeKind !== "subgroup" && nodeKind !== "crd") {
    const gvr2 = resolveGvr(resource, nodeKind);
    const ns2 = gvr2.namespaced ? resource.namespace ?? namespace ?? "default" : void 0;
    return {
      path: buildCollectionPath(gvr2, ns2),
      gvr: gvr2,
      namespace: ns2,
      fieldSelector: `metadata.name=${resource.name}`
    };
  }
  const gvr = resolveGvr(resource, nodeKind);
  const ns = gvr.namespaced ? resource?.namespace ?? namespace ?? "default" : void 0;
  return {
    path: buildCollectionPath(gvr, ns),
    gvr,
    namespace: ns
  };
}
function normalizeK8sEvent(raw) {
  const meta = getMetadata(raw);
  const involved = isRecord2(raw.involvedObject) ? raw.involvedObject : {};
  const sourceObj = isRecord2(raw.source) ? raw.source : {};
  const series = isRecord2(raw.series) ? raw.series : {};
  const firstTimestamp = typeof raw.firstTimestamp === "string" ? raw.firstTimestamp : void 0;
  const lastTimestamp = typeof raw.lastTimestamp === "string" ? raw.lastTimestamp : void 0;
  const eventTime = typeof raw.eventTime === "string" ? raw.eventTime : void 0;
  const lastObservedTime = typeof series.lastObservedTime === "string" ? series.lastObservedTime : void 0;
  const effectiveIso = lastObservedTime ?? eventTime ?? lastTimestamp ?? firstTimestamp ?? meta.creationTimestamp;
  const parsedTs = effectiveIso ? Date.parse(effectiveIso) : NaN;
  const sortTimestamp = Number.isFinite(parsedTs) ? parsedTs : 0;
  let count = 1;
  if (typeof raw.count === "number" && Number.isFinite(raw.count) && raw.count > 0) {
    count = raw.count;
  } else if (typeof series.count === "number" && Number.isFinite(series.count) && series.count > 0) {
    count = series.count;
  }
  const sourceParts = [];
  if (typeof sourceObj.component === "string" && sourceObj.component) {
    sourceParts.push(sourceObj.component);
  } else if (typeof raw.reportingComponent === "string" && raw.reportingComponent) {
    sourceParts.push(raw.reportingComponent);
  }
  if (typeof sourceObj.host === "string" && sourceObj.host) {
    sourceParts.push(sourceObj.host);
  }
  return {
    uid: meta.uid ?? `${meta.namespace ?? "default"}/${meta.name ?? String(sortTimestamp)}`,
    name: meta.name ?? "",
    namespace: meta.namespace ?? "default",
    type: typeof raw.type === "string" && raw.type ? raw.type : "Normal",
    reason: typeof raw.reason === "string" ? raw.reason : "",
    message: typeof raw.message === "string" ? raw.message : "",
    count,
    firstTimestamp,
    lastTimestamp: lastObservedTime ?? lastTimestamp,
    eventTime,
    sortTimestamp,
    involvedKind: typeof involved.kind === "string" ? involved.kind : void 0,
    involvedName: typeof involved.name === "string" ? involved.name : void 0,
    involvedUid: typeof involved.uid === "string" ? involved.uid : void 0,
    source: sourceParts.length > 0 ? sourceParts.join("/") : void 0,
    resourceVersion: meta.resourceVersion
  };
}
function sortEventsDescending(events) {
  return [...events].sort((a, b) => {
    if (b.sortTimestamp !== a.sortTimestamp) {
      return b.sortTimestamp - a.sortTimestamp;
    }
    const rvA = Number(a.resourceVersion ?? 0);
    const rvB = Number(b.resourceVersion ?? 0);
    if (Number.isFinite(rvA) && Number.isFinite(rvB) && rvB !== rvA) {
      return rvB - rvA;
    }
    return a.name.localeCompare(b.name);
  });
}
function formatRelativeAge(iso, nowMs = Date.now()) {
  if (!iso) return "-";
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return "-";
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1e3));
  if (diffSec < 60) return `${diffSec}s`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d`;
}

// src/worker/k8s/inspect-service.ts
var OPENAPI_CACHE_MAX_ENTRIES = 4;
var OPENAPI_CACHE_TTL_MS = 5 * 60 * 1e3;
var STRICT_BASE64_RE = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
var utf8FatalDecoder = new TextDecoder("utf-8", { fatal: true });
function isBinaryBuffer(buf) {
  if (buf.byteLength === 0) return false;
  for (let i = 0; i < buf.byteLength; i += 1) {
    if (buf[i] === 0) return true;
  }
  let text;
  try {
    text = utf8FatalDecoder.decode(buf);
  } catch {
    return true;
  }
  let controlCount = 0;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code < 32 && code !== 9 && code !== 10 && code !== 13) {
      controlCount += 1;
    }
  }
  return text.length > 0 && controlCount / text.length > 0.1;
}
function decodeStrictBase64(raw) {
  const compact = raw.replace(/\s+/g, "");
  if (compact.length === 0) {
    return { ok: true, buffer: Buffer.alloc(0) };
  }
  if (compact.length % 4 !== 0 || !STRICT_BASE64_RE.test(compact)) {
    return { ok: false };
  }
  return { ok: true, buffer: Buffer.from(compact, "base64") };
}
var MAX_MAP_ENTRY_CHARS = 512;
var MAX_MAP_SUMMARY_CHARS = 2048;
function formatMapSummary(map) {
  if (!isRecord2(map)) return "<none>";
  const entries = Object.entries(map).sort(([a], [b]) => a.localeCompare(b));
  if (entries.length === 0) return "<none>";
  const parts = [];
  let totalChars = 0;
  for (let i = 0; i < entries.length; i += 1) {
    const [k, rawV] = entries[i];
    const vStr = String(rawV);
    const boundedV = vStr.length > MAX_MAP_ENTRY_CHARS ? `${vStr.slice(0, MAX_MAP_ENTRY_CHARS)}...[truncated ${vStr.length - MAX_MAP_ENTRY_CHARS} chars]` : vStr;
    const item = `${k}=${boundedV}`;
    if (parts.length > 0 && totalChars + item.length + 2 > MAX_MAP_SUMMARY_CHARS) {
      parts.push(`...(+${entries.length - i} more)`);
      break;
    }
    parts.push(item);
    totalChars += item.length + 2;
  }
  return parts.join(", ");
}
function formatContainerState(statusObj) {
  if (!statusObj || !isRecord2(statusObj.state)) return "Unknown";
  const state = statusObj.state;
  if (isRecord2(state.running)) return "Running";
  if (isRecord2(state.waiting)) {
    const reason = typeof state.waiting.reason === "string" ? state.waiting.reason : "Waiting";
    return `Waiting (${reason})`;
  }
  if (isRecord2(state.terminated)) {
    const reason = typeof state.terminated.reason === "string" ? state.terminated.reason : "Terminated";
    const exit = typeof state.terminated.exitCode === "number" ? `, exit ${state.terminated.exitCode}` : "";
    return `Terminated (${reason}${exit})`;
  }
  return "Unknown";
}
function truncateUtf8ToBytes(text, maxBytes) {
  if (maxBytes <= 0) return "";
  if (Buffer.byteLength(text, "utf8") <= maxBytes) return text;
  const buf = Buffer.from(text, "utf8");
  let end = Math.min(buf.byteLength, maxBytes);
  while (end > 0 && (buf[end - 1] & 192) === 128) {
    end -= 1;
  }
  if (end > 0 && (buf[end - 1] & 128) !== 0) {
    end -= 1;
  }
  return buf.subarray(0, end).toString("utf8");
}
function resolveRefName(ref) {
  const prefix = "#/definitions/";
  return ref.startsWith(prefix) ? ref.slice(prefix.length) : ref;
}
function describePropertyType(prop) {
  if (!prop) return "object";
  if (prop.type === "array") {
    const itemType = prop.items ? describePropertyType(prop.items) : "any";
    return `[]${itemType}`;
  }
  if (prop.type === "object" && prop.additionalProperties && typeof prop.additionalProperties === "object") {
    return `map[string]${describePropertyType(prop.additionalProperties)}`;
  }
  if (prop.$ref) {
    const name = resolveRefName(prop.$ref);
    const short = name.split(".").pop() ?? name;
    return short;
  }
  return prop.type ?? "object";
}
var InspectService = class {
  transport;
  cliAdapter;
  maxIpcResponseBytes;
  now;
  openApiCache = /* @__PURE__ */ new Map();
  constructor(options) {
    this.transport = options.transport;
    this.cliAdapter = options.cliAdapter;
    this.maxIpcResponseBytes = options.maxIpcResponseBytes ?? MAX_RESPONSE_BYTES;
    this.now = options.now ?? (() => Date.now());
  }
  clearCache() {
    this.openApiCache.clear();
  }
  /**
   * `Load` (`extension.vsKubernetesLoad`): fetches exact live object by GVR/name/namespace,
   * enforces optional `expectedUid` pin (`409 RESOURCE_CHANGED`), masks Secret values,
   * renders YAML & JSON, and enforces the 820 KiB IPC DTO cap.
   */
  async loadResource(snapshot, params, signal) {
    const activeNs = snapshot.activeNamespace ?? snapshot.contexts.get(params.context)?.namespace ?? "default";
    const target = buildResourceItemPath(params.resource, activeNs);
    const resp = await this.transport.requestJson(
      snapshot,
      params.context,
      {
        path: target.path,
        preferPartialMetadata: false,
        signal
      }
    );
    const rawObj = isRecord2(resp.data) ? resp.data : {};
    const meta = getMetadata(rawObj);
    const liveUid = meta.uid;
    if (params.expectedUid && liveUid && liveUid !== params.expectedUid) {
      throw new K8sTransportError(
        "RESOURCE_CHANGED",
        `Resource "${target.name}" was replaced (expected UID ${params.expectedUid}, found ${liveUid}).`,
        409,
        {
          expectedUid: params.expectedUid,
          actualUid: liveUid,
          name: target.name,
          namespace: target.namespace
        }
      );
    }
    const resolvedKind = typeof rawObj.kind === "string" && rawObj.kind ? rawObj.kind : target.gvr.kind;
    const isSecret = resolvedKind === "Secret";
    const safeObj = sanitizeKubernetesObject({
      apiVersion: typeof rawObj.apiVersion === "string" && rawObj.apiVersion ? rawObj.apiVersion : target.gvr.group ? `${target.gvr.group}/${target.gvr.version}` : target.gvr.version,
      kind: resolvedKind,
      ...rawObj
    });
    const yamlText = (0, import_yaml.stringify)(safeObj, { lineWidth: 0 });
    const jsonText = JSON.stringify(safeObj, null, 2);
    const format = params.format === "json" ? "json" : "yaml";
    const dto = {
      context: params.context,
      apiVersion: String(safeObj.apiVersion ?? ""),
      kind: resolvedKind,
      name: meta.name ?? target.name,
      namespace: meta.namespace ?? target.namespace,
      uid: liveUid,
      resourceVersion: meta.resourceVersion,
      format,
      content: format === "json" ? jsonText : yamlText,
      yaml: yamlText,
      json: jsonText,
      maskedSecret: isSecret,
      fetchedAt: this.now()
    };
    return this.fitDocumentToBudget(dto);
  }
  /**
   * `Get` (`extension.vsKubernetesGet`): compact tabular summary for either a single resource
   * or a branch list.
   */
  async getResourceSummary(snapshot, params, signal) {
    const activeNs = params.namespace ?? params.resource?.namespace ?? snapshot.activeNamespace ?? snapshot.contexts.get(params.context)?.namespace ?? "default";
    const isSingleObject = Boolean(params.resource?.name) && params.nodeKind !== "group" && params.nodeKind !== "subgroup" && params.nodeKind !== "crd";
    let items = [];
    let kind = params.resource?.kind ?? "Resource";
    let listResourceVersion;
    let subtitle;
    if (isSingleObject && params.resource) {
      const target = buildResourceItemPath(params.resource, activeNs);
      const resp = await this.transport.requestJson(
        snapshot,
        params.context,
        {
          path: target.path,
          preferPartialMetadata: false,
          signal
        }
      );
      if (isRecord2(resp.data)) {
        items = [sanitizeKubernetesObject(resp.data)];
        kind = typeof resp.data.kind === "string" && resp.data.kind ? resp.data.kind : target.gvr.kind;
        listResourceVersion = getMetadata(resp.data).resourceVersion;
      }
      subtitle = target.namespace ? `${kind} \xB7 ${target.namespace}` : kind;
    } else {
      const target = buildListPathForTarget({
        resource: params.resource,
        nodeKind: params.nodeKind,
        namespace: activeNs
      });
      const resp = await this.transport.requestJson(
        snapshot,
        params.context,
        {
          path: target.path,
          preferPartialMetadata: false,
          signal
        }
      );
      kind = target.gvr.kind;
      listResourceVersion = resp.data.metadata?.resourceVersion;
      items = (resp.data.items ?? []).filter(isRecord2).map((item) => sanitizeKubernetesObject(item));
      subtitle = target.namespace ? `${target.gvr.plural} \xB7 ${target.namespace}` : target.gvr.plural;
    }
    const { columns, rows } = this.projectGetTable(kind, items, activeNs);
    const result = {
      title: isSingleObject ? `${kind}/${params.resource?.name ?? ""}` : kind,
      subtitle,
      context: params.context,
      namespace: activeNs,
      columns,
      rows,
      listResourceVersion,
      fetchedAt: this.now()
    };
    return this.fitGetSummaryToBudget(result);
  }
  /**
   * `Describe` + `Describe Refresh`: structured resource description + related events,
   * with optional fixed-argument `kubectl describe` adapter fallback.
   */
  async describeResource(snapshot, params, signal) {
    const activeNs = snapshot.activeNamespace ?? snapshot.contexts.get(params.context)?.namespace ?? "default";
    const target = buildResourceItemPath(params.resource, activeNs);
    if (params.useKubectl) {
      const cliRes = await this.cliAdapter.describe(
        snapshot,
        params.context,
        {
          kind: target.gvr.plural || target.gvr.kind,
          name: target.name,
          namespace: target.namespace
        },
        { kubectlPath: params.kubectlPath, signal }
      );
      return this.fitDescribeToBudget({
        context: params.context,
        kind: target.gvr.kind,
        name: target.name,
        namespace: target.namespace,
        uid: params.resource.uid,
        resourceVersion: params.resource.resourceVersion,
        source: "kubectl",
        sections: [
          {
            id: "kubectl-output",
            title: `kubectl describe ${target.gvr.kind}/${target.name}`,
            text: cliRes.stdout
          }
        ],
        relatedEvents: [],
        fetchedAt: this.now()
      });
    }
    const resp = await this.transport.requestJson(
      snapshot,
      params.context,
      {
        path: target.path,
        preferPartialMetadata: false,
        signal
      }
    );
    const rawObj = isRecord2(resp.data) ? resp.data : {};
    const safeObj = sanitizeKubernetesObject(rawObj);
    const meta = getMetadata(safeObj);
    const resolvedKind = typeof safeObj.kind === "string" && safeObj.kind ? safeObj.kind : target.gvr.kind;
    let relatedEvents = [];
    let eventsWarning;
    try {
      relatedEvents = await this.fetchRelatedEvents(
        snapshot,
        params.context,
        meta.namespace ?? target.namespace,
        meta.name ?? target.name,
        meta.uid,
        signal
      );
    } catch (err) {
      eventsWarning = `Related events unavailable: ${redactText(err instanceof Error ? err.message : String(err))}`;
    }
    const sections = this.buildDescribeSections(resolvedKind, safeObj, relatedEvents, eventsWarning);
    return this.fitDescribeToBudget({
      context: params.context,
      kind: resolvedKind,
      name: meta.name ?? target.name,
      namespace: meta.namespace ?? target.namespace,
      uid: meta.uid,
      resourceVersion: meta.resourceVersion,
      source: "api",
      sections,
      relatedEvents,
      warning: eventsWarning,
      fetchedAt: this.now()
    });
  }
  /**
   * `Cluster Info` (`extension.vsKubernetesClusterInfo`): `/version`, `/api`, `/apis`, and redacted server URL.
   */
  async getClusterInfo(snapshot, contextName, signal) {
    const ctx = snapshot.contexts.get(contextName);
    if (!ctx) {
      throw new K8sTransportError("NOT_FOUND", `Context "${contextName}" was not found.`);
    }
    const cluster = snapshot.clusters.get(ctx.cluster);
    const serverUrl = redactUrl(cluster?.server ?? "");
    const [versionResp, coreResp, apisResp] = await Promise.all([
      this.transport.requestJson(snapshot, contextName, { path: "/version", signal }).catch(() => null),
      this.transport.requestJson(snapshot, contextName, { path: "/api", signal }).catch(() => null),
      this.transport.requestJson(
        snapshot,
        contextName,
        { path: "/apis", signal }
      ).catch(() => null)
    ]);
    if (!versionResp && !coreResp && !apisResp) {
      throw new K8sTransportError(
        "UNAVAILABLE",
        `Unable to reach Kubernetes API server for context "${contextName}".`
      );
    }
    const ver = versionResp?.data ?? {};
    const groups = apisResp?.data.groups ?? [];
    const preferredApiGroups = groups.map((g) => g.preferredVersion?.groupVersion ?? g.name ?? "").filter(Boolean).sort((a, b) => a.localeCompare(b));
    return {
      context: contextName,
      clusterName: ctx.cluster,
      serverUrl,
      gitVersion: typeof ver.gitVersion === "string" ? ver.gitVersion : void 0,
      major: typeof ver.major === "string" ? ver.major : void 0,
      minor: typeof ver.minor === "string" ? ver.minor : void 0,
      platform: typeof ver.platform === "string" ? ver.platform : void 0,
      goVersion: typeof ver.goVersion === "string" ? ver.goVersion : void 0,
      apiGroupsCount: groups.length,
      coreApiVersions: Array.isArray(coreResp?.data.versions) ? coreResp.data.versions : ["v1"],
      preferredApiGroups: preferredApiGroups.slice(0, 60),
      fetchedAt: this.now()
    };
  }
  /**
   * `Explain` (`extension.vsKubernetesExplain`): OpenAPI v2 schema lookup with bounded cache
   * and 2 MB receive cap, plus optional `kubectl explain` fallback.
   */
  async explainResource(snapshot, params, signal) {
    const fieldPath = params.fieldPath.trim();
    if (!fieldPath) {
      throw new K8sTransportError("INVALID_PARAMS", 'Field path is required for Explain (e.g. "pod.spec").');
    }
    if (params.useKubectl) {
      const cliRes = await this.cliAdapter.explain(snapshot, params.context, fieldPath, {
        kubectlPath: params.kubectlPath,
        signal
      });
      return this.fitExplainToBudget({
        context: params.context,
        fieldPath,
        source: "kubectl",
        description: "",
        fields: [],
        rawText: cliRes.stdout,
        fetchedAt: this.now()
      });
    }
    let definitions;
    try {
      definitions = await this.loadOpenApiDefinitions(snapshot, params.context, signal);
    } catch (err) {
      if (err instanceof K8sTransportError && err.code === "TOO_LARGE") {
        try {
          const cliRes = await this.cliAdapter.explain(snapshot, params.context, fieldPath, {
            kubectlPath: params.kubectlPath,
            signal
          });
          return this.fitExplainToBudget({
            context: params.context,
            fieldPath,
            source: "kubectl",
            description: "",
            fields: [],
            rawText: cliRes.stdout,
            fetchedAt: this.now()
          });
        } catch {
          throw err;
        }
      }
      throw err;
    }
    const resolved = this.resolveOpenApiPath(definitions, fieldPath);
    if (!resolved) {
      throw new K8sTransportError(
        "NOT_FOUND",
        `Schema definition for "${fieldPath}" was not found in cluster OpenAPI v2 specification.`
      );
    }
    return this.fitExplainToBudget({
      context: params.context,
      fieldPath,
      source: "openapi",
      kind: resolved.kind,
      version: resolved.version,
      type: resolved.type,
      description: resolved.description,
      fields: resolved.fields,
      fetchedAt: this.now()
    });
  }
  /**
   * `Load ConfigMap / Secret Key` (`extension.vsKubernetesLoadConfigMapData`):
   * On-demand single-key fetch distinguishing `value`, `empty`, `absent`, `binary`, and `decode_error`.
   * Zero Secret value logging.
   */
  async loadConfigKeyData(snapshot, params, signal) {
    const plural = params.kind === "Secret" ? "secrets" : "configmaps";
    const ns = params.namespace || snapshot.activeNamespace || "default";
    if (!params.name || !params.key) {
      throw new K8sTransportError("INVALID_PARAMS", "Resource name and key are required.");
    }
    const resp = await this.transport.requestJson(
      snapshot,
      params.context,
      {
        path: `/api/v1/namespaces/${encodeSeg(ns)}/${plural}/${encodeSeg(params.name)}`,
        preferPartialMetadata: false,
        signal
      }
    );
    const obj = isRecord2(resp.data) ? resp.data : {};
    const meta = getMetadata(obj);
    if (params.expectedUid && meta.uid && meta.uid !== params.expectedUid) {
      throw new K8sTransportError(
        "RESOURCE_CHANGED",
        `${params.kind} "${params.name}" was replaced (UID changed).`,
        409,
        { expectedUid: params.expectedUid, actualUid: meta.uid }
      );
    }
    const base = {
      context: params.context,
      kind: params.kind,
      name: meta.name ?? params.name,
      namespace: meta.namespace ?? ns,
      uid: meta.uid,
      resourceVersion: meta.resourceVersion,
      key: params.key,
      isSecret: params.kind === "Secret",
      fetchedAt: this.now()
    };
    const ensureConfigKeyFitsBudget = (dto) => {
      const bytes = Buffer.byteLength(JSON.stringify(dto), "utf8");
      if (bytes > this.maxIpcResponseBytes) {
        throw new K8sTransportError(
          "TOO_LARGE",
          `${params.kind} key "${params.key}" (${bytes} bytes) exceeds the ${Math.floor(this.maxIpcResponseBytes / 1024)} KiB Orca IPC response budget and cannot be truncated safely.`,
          413,
          { bytes, limit: this.maxIpcResponseBytes }
        );
      }
      return dto;
    };
    const dataMap = isRecord2(obj.data) ? obj.data : void 0;
    if (params.kind === "ConfigMap") {
      const binaryMap = isRecord2(obj.binaryData) ? obj.binaryData : void 0;
      if (dataMap && Object.prototype.hasOwnProperty.call(dataMap, params.key)) {
        const val = dataMap[params.key];
        const text = typeof val === "string" ? val : String(val ?? "");
        if (text.length === 0) {
          return { ...base, state: "empty", value: "", byteLength: 0, encoding: "utf8" };
        }
        return ensureConfigKeyFitsBudget({
          ...base,
          state: "value",
          value: text,
          byteLength: Buffer.byteLength(text, "utf8"),
          encoding: "utf8"
        });
      }
      if (binaryMap && Object.prototype.hasOwnProperty.call(binaryMap, params.key)) {
        const rawB64 = String(binaryMap[params.key] ?? "");
        const decoded = decodeStrictBase64(rawB64);
        if (!decoded.ok) {
          return {
            ...base,
            state: "decode_error",
            byteLength: 0,
            encoding: "base64",
            message: `Invalid base64 encoding in ConfigMap binaryData key "${params.key}".`
          };
        }
        if (decoded.buffer.byteLength === 0) {
          return { ...base, state: "empty", value: "", byteLength: 0, encoding: "binary" };
        }
        return {
          ...base,
          state: "binary",
          byteLength: decoded.buffer.byteLength,
          encoding: "binary",
          message: `Key "${params.key}" contains ${decoded.buffer.byteLength} bytes of binary data.`
        };
      }
      return {
        ...base,
        state: "absent",
        byteLength: 0,
        message: `Key "${params.key}" is absent in ConfigMap "${params.name}".`
      };
    }
    const stringDataMap = isRecord2(obj.stringData) ? obj.stringData : void 0;
    if (dataMap && Object.prototype.hasOwnProperty.call(dataMap, params.key)) {
      const rawVal = dataMap[params.key];
      if (typeof rawVal !== "string") {
        return {
          ...base,
          state: "decode_error",
          byteLength: 0,
          encoding: "base64",
          message: `Secret key "${params.key}" is not a base64 string.`
        };
      }
      const decoded = decodeStrictBase64(rawVal);
      if (!decoded.ok) {
        return {
          ...base,
          state: "decode_error",
          byteLength: 0,
          encoding: "base64",
          message: `Failed to base64-decode Secret key "${params.key}".`
        };
      }
      if (decoded.buffer.byteLength === 0) {
        return { ...base, state: "empty", value: "", byteLength: 0, encoding: "base64" };
      }
      if (isBinaryBuffer(decoded.buffer)) {
        return {
          ...base,
          state: "binary",
          byteLength: decoded.buffer.byteLength,
          encoding: "binary",
          message: `Secret key "${params.key}" contains ${decoded.buffer.byteLength} bytes of binary/non-UTF-8 data.`
        };
      }
      const text = decoded.buffer.toString("utf8");
      return ensureConfigKeyFitsBudget({
        ...base,
        state: "value",
        value: text,
        byteLength: decoded.buffer.byteLength,
        encoding: "utf8"
      });
    }
    if (stringDataMap && Object.prototype.hasOwnProperty.call(stringDataMap, params.key)) {
      const text = String(stringDataMap[params.key] ?? "");
      if (text.length === 0) {
        return { ...base, state: "empty", value: "", byteLength: 0, encoding: "utf8" };
      }
      return ensureConfigKeyFitsBudget({
        ...base,
        state: "value",
        value: text,
        byteLength: Buffer.byteLength(text, "utf8"),
        encoding: "utf8"
      });
    }
    return {
      ...base,
      state: "absent",
      byteLength: 0,
      message: `Key "${params.key}" is absent in Secret "${params.name}".`
    };
  }
  async fetchRelatedEvents(snapshot, contextName, namespace, objectName, objectUid, signal) {
    const path9 = namespace ? `/api/v1/namespaces/${encodeSeg(namespace)}/events` : "/api/v1/events";
    const resp = await this.transport.requestJson(snapshot, contextName, {
      path: path9,
      query: { fieldSelector: `involvedObject.name=${objectName}` },
      preferPartialMetadata: false,
      signal
    });
    const events = (resp.data.items ?? []).filter(isRecord2).map((item) => normalizeK8sEvent(item)).filter((ev) => {
      if (objectUid && ev.involvedUid) {
        return ev.involvedUid === objectUid;
      }
      return !ev.involvedName || ev.involvedName === objectName;
    });
    return sortEventsDescending(events).slice(0, 50);
  }
  buildDescribeSections(kind, obj, events, eventsWarning) {
    const meta = getMetadata(obj);
    const spec = isRecord2(obj.spec) ? obj.spec : {};
    const status = isRecord2(obj.status) ? obj.status : {};
    const sections = [];
    const metaFields = [
      { label: "Name", value: meta.name ?? "-", mono: true },
      ...meta.namespace ? [{ label: "Namespace", value: meta.namespace, mono: true }] : [],
      { label: "Kind", value: kind },
      ...typeof obj.apiVersion === "string" ? [{ label: "API Version", value: obj.apiVersion, mono: true }] : [],
      ...meta.uid ? [{ label: "UID", value: meta.uid, mono: true }] : [],
      ...meta.resourceVersion ? [{ label: "Resource Version", value: meta.resourceVersion, mono: true }] : [],
      { label: "Age", value: formatRelativeAge(meta.creationTimestamp, this.now()) },
      { label: "Labels", value: formatMapSummary(meta.labels), mono: true },
      { label: "Annotations", value: formatMapSummary(obj.metadata?.annotations), mono: true }
    ];
    sections.push({ id: "metadata", title: "Metadata", fields: metaFields });
    const specFields = [];
    if (kind === "Pod") {
      if (typeof spec.nodeName === "string") specFields.push({ label: "Node", value: spec.nodeName, mono: true });
      if (typeof spec.serviceAccountName === "string") specFields.push({ label: "Service Account", value: spec.serviceAccountName, mono: true });
      if (typeof spec.restartPolicy === "string") specFields.push({ label: "Restart Policy", value: spec.restartPolicy });
      if (typeof spec.dnsPolicy === "string") specFields.push({ label: "DNS Policy", value: spec.dnsPolicy });
    } else if (kind === "Deployment" || kind === "StatefulSet") {
      if (typeof spec.replicas === "number") specFields.push({ label: "Replicas", value: String(spec.replicas), mono: true });
      if (isRecord2(spec.strategy) && typeof spec.strategy.type === "string") {
        specFields.push({ label: "Strategy", value: spec.strategy.type });
      }
      if (isRecord2(spec.selector) && isRecord2(spec.selector.matchLabels)) {
        specFields.push({ label: "Selector", value: formatMapSummary(spec.selector.matchLabels), mono: true });
      }
    } else if (kind === "Service") {
      if (typeof spec.type === "string") specFields.push({ label: "Type", value: spec.type });
      if (typeof spec.clusterIP === "string") specFields.push({ label: "Cluster IP", value: spec.clusterIP, mono: true });
      const ports = formatServicePorts(spec);
      if (ports) specFields.push({ label: "Ports", value: ports, mono: true });
      if (isRecord2(spec.selector)) specFields.push({ label: "Selector", value: formatMapSummary(spec.selector), mono: true });
    } else if (kind === "ConfigMap") {
      const keys = extractConfigMapKeyNames(obj);
      specFields.push({ label: "Data Keys", value: keys.length > 0 ? keys.join(", ") : "<none>", mono: true });
    } else if (kind === "Secret") {
      if (typeof obj.type === "string") specFields.push({ label: "Secret Type", value: obj.type, mono: true });
      const keys = extractSecretKeyNames(obj);
      specFields.push({ label: "Data Keys", value: keys.length > 0 ? `${keys.join(", ")} (values masked)` : "<none>", mono: true });
    } else if (kind === "CronJob") {
      if (typeof spec.schedule === "string") specFields.push({ label: "Schedule", value: spec.schedule, mono: true });
      if (typeof spec.suspend === "boolean") specFields.push({ label: "Suspend", value: String(spec.suspend) });
    } else {
      for (const [k, v] of Object.entries(spec).slice(0, 8)) {
        if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
          specFields.push({ label: k, value: String(v), mono: true });
        }
      }
    }
    if (specFields.length > 0) {
      sections.push({ id: "spec", title: "Spec Highlights", fields: specFields });
    }
    const statusFields = [];
    if (kind === "Pod") {
      const podInfo = derivePodStatus(obj);
      statusFields.push({ label: "Status", value: podInfo.status });
      statusFields.push({ label: "Ready", value: `${podInfo.readyCount}/${podInfo.totalCount}`, mono: true });
      if (podInfo.podIp) statusFields.push({ label: "Pod IP", value: podInfo.podIp, mono: true });
      if (typeof status.hostIP === "string") statusFields.push({ label: "Host IP", value: status.hostIP, mono: true });
      if (typeof status.qosClass === "string") statusFields.push({ label: "QoS Class", value: status.qosClass });
    } else if (kind === "Deployment") {
      const dep = deriveDeploymentStatus(obj);
      statusFields.push({ label: "Replicas", value: `${dep.ready} ready / ${dep.available} available / ${dep.desired} desired`, mono: true });
    } else {
      for (const [k, v] of Object.entries(status).slice(0, 6)) {
        if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
          statusFields.push({ label: k, value: String(v), mono: true });
        }
      }
    }
    const conditions = Array.isArray(status.conditions) ? status.conditions.filter(isRecord2) : [];
    const conditionTable = conditions.length > 0 ? {
      columns: [
        { key: "type", label: "Type" },
        { key: "status", label: "Status" },
        { key: "reason", label: "Reason" },
        { key: "message", label: "Message" }
      ],
      rows: conditions.map((c, idx) => ({
        id: `cond-${idx}`,
        cells: {
          type: String(c.type ?? ""),
          status: String(c.status ?? ""),
          reason: String(c.reason ?? "-"),
          message: String(c.message ?? "-")
        }
      }))
    } : void 0;
    if (statusFields.length > 0 || conditionTable) {
      sections.push({
        id: "status",
        title: "Status & Conditions",
        fields: statusFields.length > 0 ? statusFields : void 0,
        table: conditionTable
      });
    }
    const podSpec = kind === "Pod" ? spec : isRecord2(spec.template) && isRecord2(spec.template.spec) ? spec.template.spec : void 0;
    if (podSpec) {
      const containerRows = [];
      const appStatuses = Array.isArray(status.containerStatuses) ? status.containerStatuses.filter(isRecord2) : [];
      const initStatuses = Array.isArray(status.initContainerStatuses) ? status.initContainerStatuses.filter(isRecord2) : [];
      const ephStatuses = Array.isArray(status.ephemeralContainerStatuses) ? status.ephemeralContainerStatuses.filter(isRecord2) : [];
      const pushContainers = (list, category, statuses) => {
        if (!Array.isArray(list)) return;
        for (const item of list) {
          if (!isRecord2(item) || typeof item.name !== "string") continue;
          const st = statuses.find((s) => s.name === item.name);
          containerRows.push({
            id: `${category}-${item.name}`,
            cells: {
              name: item.name,
              category,
              image: typeof item.image === "string" ? item.image : "-",
              ready: st ? String(Boolean(st.ready)) : "-",
              state: st ? formatContainerState(st) : "-",
              restarts: st && typeof st.restartCount === "number" ? String(st.restartCount) : "-"
            }
          });
        }
      };
      pushContainers(podSpec.initContainers, "init", initStatuses);
      pushContainers(podSpec.containers, "app", appStatuses);
      pushContainers(podSpec.ephemeralContainers, "ephemeral", ephStatuses);
      if (containerRows.length > 0) {
        sections.push({
          id: "containers",
          title: "Containers",
          table: {
            columns: [
              { key: "name", label: "Name", mono: true },
              { key: "category", label: "Category" },
              { key: "image", label: "Image", mono: true },
              { key: "ready", label: "Ready" },
              { key: "state", label: "State" },
              { key: "restarts", label: "Restarts", align: "end", mono: true }
            ],
            rows: containerRows
          }
        });
      }
    }
    sections.push({
      id: "events",
      title: "Related Events",
      text: events.length === 0 ? eventsWarning ?? "No related events." : void 0,
      table: events.length > 0 ? {
        columns: [
          { key: "type", label: "Type" },
          { key: "reason", label: "Reason" },
          { key: "count", label: "Count", align: "end", mono: true },
          { key: "age", label: "Last Seen" },
          { key: "message", label: "Message" }
        ],
        rows: events.map((ev) => ({
          id: ev.uid,
          tone: ev.type === "Warning" ? "warning" : "neutral",
          cells: {
            type: ev.type,
            reason: ev.reason,
            count: String(ev.count),
            age: formatRelativeAge(ev.lastTimestamp ?? ev.eventTime ?? ev.firstTimestamp, this.now()),
            message: ev.message
          }
        }))
      } : void 0
    });
    return sections;
  }
  projectGetTable(kind, items, fallbackNs) {
    const nowMs = this.now();
    if (kind === "Pod") {
      const columns2 = [
        { key: "name", label: "Name", mono: true },
        { key: "ready", label: "Ready", mono: true },
        { key: "status", label: "Status" },
        { key: "restarts", label: "Restarts", align: "end", mono: true },
        { key: "ip", label: "IP", mono: true },
        { key: "node", label: "Node", mono: true },
        { key: "age", label: "Age" }
      ];
      const rows2 = items.map((item) => {
        const meta = getMetadata(item);
        const spec = isRecord2(item.spec) ? item.spec : {};
        const statusObj = isRecord2(item.status) ? item.status : {};
        const pod = derivePodStatus(item);
        const statuses = Array.isArray(statusObj.containerStatuses) ? statusObj.containerStatuses.filter(isRecord2) : [];
        const restarts = statuses.reduce(
          (sum, c) => sum + (typeof c.restartCount === "number" ? c.restartCount : 0),
          0
        );
        return {
          id: meta.uid ?? meta.name ?? "pod",
          tone: pod.tone,
          cells: {
            name: meta.name ?? "-",
            ready: `${pod.readyCount}/${pod.totalCount}`,
            status: pod.status,
            restarts: String(restarts),
            ip: pod.podIp || "<none>",
            node: typeof spec.nodeName === "string" ? spec.nodeName : "-",
            age: formatRelativeAge(meta.creationTimestamp, nowMs)
          }
        };
      });
      return { columns: columns2, rows: rows2 };
    }
    if (kind === "Deployment") {
      const columns2 = [
        { key: "name", label: "Name", mono: true },
        { key: "ready", label: "Ready", mono: true },
        { key: "available", label: "Available", align: "end", mono: true },
        { key: "age", label: "Age" }
      ];
      const rows2 = items.map((item) => {
        const meta = getMetadata(item);
        const dep = deriveDeploymentStatus(item);
        return {
          id: meta.uid ?? meta.name ?? "dep",
          tone: dep.tone,
          cells: {
            name: meta.name ?? "-",
            ready: dep.description,
            available: String(dep.available),
            age: formatRelativeAge(meta.creationTimestamp, nowMs)
          }
        };
      });
      return { columns: columns2, rows: rows2 };
    }
    if (kind === "Service") {
      const columns2 = [
        { key: "name", label: "Name", mono: true },
        { key: "type", label: "Type" },
        { key: "clusterIp", label: "Cluster IP", mono: true },
        { key: "ports", label: "Ports", mono: true },
        { key: "age", label: "Age" }
      ];
      const rows2 = items.map((item) => {
        const meta = getMetadata(item);
        const spec = isRecord2(item.spec) ? item.spec : {};
        return {
          id: meta.uid ?? meta.name ?? "svc",
          cells: {
            name: meta.name ?? "-",
            type: typeof spec.type === "string" ? spec.type : "ClusterIP",
            clusterIp: typeof spec.clusterIP === "string" ? spec.clusterIP : "<none>",
            ports: formatServicePorts(spec) || "<none>",
            age: formatRelativeAge(meta.creationTimestamp, nowMs)
          }
        };
      });
      return { columns: columns2, rows: rows2 };
    }
    const columns = [
      { key: "name", label: "Name", mono: true },
      { key: "namespace", label: "Namespace", mono: true },
      { key: "rv", label: "Resource Version", mono: true },
      { key: "age", label: "Age" }
    ];
    const rows = items.map((item) => {
      const meta = getMetadata(item);
      return {
        id: meta.uid ?? meta.name ?? "item",
        cells: {
          name: meta.name ?? "-",
          namespace: meta.namespace ?? fallbackNs ?? "-",
          rv: meta.resourceVersion ?? "-",
          age: formatRelativeAge(meta.creationTimestamp, nowMs)
        }
      };
    });
    return { columns, rows };
  }
  async loadOpenApiDefinitions(snapshot, contextName, signal) {
    const cacheKey = `${snapshot.identityEpoch}:${contextName}`;
    const nowMs = this.now();
    const cached = this.openApiCache.get(cacheKey);
    if (cached && cached.expiresAt > nowMs) {
      this.openApiCache.delete(cacheKey);
      this.openApiCache.set(cacheKey, cached);
      return cached.definitions;
    }
    const resp = await this.transport.requestJson(
      snapshot,
      contextName,
      {
        path: "/openapi/v2",
        maxBytes: MAX_K8S_RESPONSE_BYTES,
        budgetStage: "openapi-v2",
        signal
      }
    );
    const defs = isRecord2(resp.data?.definitions) ? resp.data.definitions : {};
    while (this.openApiCache.size >= OPENAPI_CACHE_MAX_ENTRIES) {
      const oldest = this.openApiCache.keys().next().value;
      if (oldest === void 0) break;
      this.openApiCache.delete(oldest);
    }
    this.openApiCache.set(cacheKey, {
      definitions: defs,
      expiresAt: nowMs + OPENAPI_CACHE_TTL_MS
    });
    return defs;
  }
  resolveOpenApiPath(definitions, fieldPath) {
    const segments = fieldPath.split(".").map((s) => s.trim()).filter(Boolean);
    if (segments.length === 0) return null;
    const rootSegment = segments[0].toLowerCase();
    const aliases = {
      po: "pod",
      pods: "pod",
      deploy: "deployment",
      deployments: "deployment",
      svc: "service",
      services: "service",
      cm: "configmap",
      configmaps: "configmap",
      secrets: "secret",
      ns: "namespace",
      namespaces: "namespace",
      no: "node",
      nodes: "node",
      sts: "statefulset",
      statefulsets: "statefulset",
      ds: "daemonset",
      daemonsets: "daemonset",
      jobs: "job",
      cj: "cronjob",
      cronjobs: "cronjob",
      ing: "ingress",
      ingresses: "ingress",
      pv: "persistentvolume",
      pvc: "persistentvolumeclaim",
      sc: "storageclass",
      ev: "event",
      events: "event"
    };
    const canonicalRoot = aliases[rootSegment] ?? rootSegment;
    let rootDef;
    let rootKind;
    let rootVersion;
    for (const [defName, def] of Object.entries(definitions)) {
      const gvks = def["x-kubernetes-group-version-kind"];
      if (Array.isArray(gvks)) {
        const match = gvks.find((g) => (g.kind ?? "").toLowerCase() === canonicalRoot);
        if (match) {
          rootDef = def;
          rootKind = match.kind;
          rootVersion = match.group ? `${match.group}/${match.version ?? ""}` : match.version;
          break;
        }
      }
      const shortName = (defName.split(".").pop() ?? "").toLowerCase();
      if (!rootDef && shortName === canonicalRoot) {
        rootDef = def;
        rootKind = defName.split(".").pop();
      }
    }
    if (!rootDef) {
      return null;
    }
    let currentDef = rootDef;
    let currentProp;
    for (let i = 1; i < segments.length; i += 1) {
      const seg = segments[i];
      const props = currentDef?.properties;
      if (!props) return null;
      const matchedKey = Object.prototype.hasOwnProperty.call(props, seg) ? seg : Object.keys(props).find((k) => k.toLowerCase() === seg.toLowerCase());
      if (!matchedKey) return null;
      currentProp = props[matchedKey];
      if (!currentProp) return null;
      if (currentProp.$ref) {
        currentDef = definitions[resolveRefName(currentProp.$ref)];
      } else if (currentProp.type === "array" && currentProp.items?.$ref) {
        currentDef = definitions[resolveRefName(currentProp.items.$ref)];
      } else {
        currentDef = void 0;
      }
    }
    const description = currentProp?.description ?? currentDef?.description ?? "No schema description available.";
    const requiredSet = new Set(currentDef?.required ?? []);
    const fields = [];
    if (currentDef?.properties) {
      for (const [propName, prop] of Object.entries(currentDef.properties).sort(([a], [b]) => a.localeCompare(b))) {
        fields.push({
          name: propName,
          type: describePropertyType(prop),
          required: requiredSet.has(propName) || void 0,
          description: prop.description ?? ""
        });
      }
    }
    return {
      kind: rootKind,
      version: rootVersion,
      type: currentProp ? describePropertyType(currentProp) : currentDef?.type ?? "object",
      description,
      fields
    };
  }
  fitDocumentToBudget(dto) {
    const measure = (candidate) => Buffer.byteLength(JSON.stringify(candidate), "utf8");
    if (measure(dto) <= this.maxIpcResponseBytes) {
      return dto;
    }
    const stripped = {
      ...dto,
      yaml: dto.format === "yaml" ? dto.yaml : "",
      json: dto.format === "json" ? dto.json : ""
    };
    if (measure(stripped) <= this.maxIpcResponseBytes) {
      return stripped;
    }
    const warning = `Document truncated to stay within the ${Math.floor(this.maxIpcResponseBytes / 1024)} KiB Orca IPC response budget.`;
    const fullBytes = Buffer.byteLength(dto.content, "utf8");
    let low = 0;
    let high = fullBytes;
    let bestContent = "";
    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      const sliced = truncateUtf8ToBytes(dto.content, mid);
      const candidate = {
        ...stripped,
        content: sliced,
        yaml: dto.format === "yaml" ? sliced : "",
        json: dto.format === "json" ? sliced : "",
        truncated: true,
        warning
      };
      if (measure(candidate) <= this.maxIpcResponseBytes) {
        bestContent = sliced;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
    return {
      ...stripped,
      content: bestContent,
      yaml: dto.format === "yaml" ? bestContent : "",
      json: dto.format === "json" ? bestContent : "",
      truncated: true,
      warning
    };
  }
  fitGetSummaryToBudget(summary) {
    const measure = (candidate) => Buffer.byteLength(JSON.stringify(candidate), "utf8");
    if (measure(summary) <= this.maxIpcResponseBytes) {
      return summary;
    }
    const warning = `Result truncated to stay within the ${Math.floor(this.maxIpcResponseBytes / 1024)} KiB Orca IPC response budget.`;
    let low = 0;
    let high = summary.rows.length;
    let best = 0;
    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      const candidate = {
        ...summary,
        rows: summary.rows.slice(0, mid),
        truncated: true,
        warning
      };
      if (measure(candidate) <= this.maxIpcResponseBytes) {
        best = mid;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
    return {
      ...summary,
      rows: summary.rows.slice(0, best),
      truncated: true,
      warning
    };
  }
  fitDescribeToBudget(dto) {
    const measure = (candidate) => Buffer.byteLength(JSON.stringify(candidate), "utf8");
    if (measure(dto) <= this.maxIpcResponseBytes) {
      return dto;
    }
    const warning = dto.warning ?? `Describe output truncated to stay within the ${Math.floor(this.maxIpcResponseBytes / 1024)} KiB Orca IPC response budget.`;
    let current = { ...dto, rawText: void 0, warning };
    if (measure(current) <= this.maxIpcResponseBytes) {
      return current;
    }
    if (current.sections.length === 1 && typeof current.sections[0]?.text === "string") {
      const sec = current.sections[0];
      const fullText = sec.text;
      let low = 0;
      let high = Buffer.byteLength(fullText, "utf8");
      let bestText = "";
      while (low <= high) {
        const mid = Math.floor((low + high) / 2);
        const sliced = truncateUtf8ToBytes(fullText, mid);
        const candidate = {
          ...current,
          sections: [{ ...sec, text: sliced }]
        };
        if (measure(candidate) <= this.maxIpcResponseBytes) {
          bestText = sliced;
          low = mid + 1;
        } else {
          high = mid - 1;
        }
      }
      return { ...current, sections: [{ ...sec, text: bestText }] };
    }
    current = {
      ...current,
      relatedEvents: [],
      sections: current.sections.map((sec) => ({
        ...sec,
        ...sec.fields ? {
          fields: sec.fields.map((f) => ({
            ...f,
            value: f.value.length > 256 ? `${f.value.slice(0, 256)}...` : f.value
          }))
        } : {},
        ...sec.table ? { table: { ...sec.table, rows: sec.table.rows.slice(0, 20) } } : {},
        ...sec.text ? { text: truncateUtf8ToBytes(sec.text, 2048) } : {}
      }))
    };
    if (measure(current) <= this.maxIpcResponseBytes) {
      return current;
    }
    const kept = [];
    for (const sec of current.sections) {
      const candidate = { ...current, sections: [...kept, sec] };
      if (measure(candidate) <= this.maxIpcResponseBytes) {
        kept.push(sec);
      } else {
        break;
      }
    }
    return { ...current, sections: kept };
  }
  fitExplainToBudget(dto) {
    const measure = (candidate) => Buffer.byteLength(JSON.stringify(candidate), "utf8");
    if (measure(dto) <= this.maxIpcResponseBytes) {
      return dto;
    }
    if (typeof dto.rawText === "string" && dto.rawText.length > 0) {
      const full = dto.rawText;
      let low2 = 0;
      let high2 = Buffer.byteLength(full, "utf8");
      let best2 = "";
      while (low2 <= high2) {
        const mid = Math.floor((low2 + high2) / 2);
        const sliced = truncateUtf8ToBytes(full, mid);
        const candidate = { ...dto, description: "", rawText: sliced };
        if (measure(candidate) <= this.maxIpcResponseBytes) {
          best2 = sliced;
          low2 = mid + 1;
        } else {
          high2 = mid - 1;
        }
      }
      return { ...dto, description: "", rawText: best2 };
    }
    let low = 0;
    let high = dto.fields.length;
    let best = 0;
    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      const candidate = { ...dto, fields: dto.fields.slice(0, mid) };
      if (measure(candidate) <= this.maxIpcResponseBytes) {
        best = mid;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
    return { ...dto, fields: dto.fields.slice(0, best) };
  }
};

// src/worker/k8s/log-session.ts
import { randomUUID } from "node:crypto";

// src/worker/k8s/selectors.ts
var LABEL_PREFIX_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/;
var LABEL_NAME_RE = /^[A-Za-z0-9](?:[A-Za-z0-9_.-]{0,61}[A-Za-z0-9])?$/;
var LABEL_VALUE_RE = /^(?:[A-Za-z0-9](?:[A-Za-z0-9_.-]{0,61}[A-Za-z0-9])?)?$/;
function isRecord3(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isValidLabelKey(key) {
  if (!key || key.length > 317) return false;
  const slashIdx = key.indexOf("/");
  if (slashIdx === -1) {
    return key.length <= 63 && LABEL_NAME_RE.test(key);
  }
  const prefix = key.slice(0, slashIdx);
  const name = key.slice(slashIdx + 1);
  if (!prefix || prefix.length > 253 || !name || name.length > 63 || name.includes("/")) {
    return false;
  }
  return LABEL_PREFIX_RE.test(prefix) && LABEL_NAME_RE.test(name);
}
function isValidLabelValue(value) {
  return value.length <= 63 && LABEL_VALUE_RE.test(value);
}
function buildControllerLabelSelector(rawSelector) {
  if (!isRecord3(rawSelector)) {
    return { valid: false, reason: "Selector is missing or not an object." };
  }
  const clauses = [];
  if (rawSelector.matchLabels !== void 0) {
    if (!isRecord3(rawSelector.matchLabels)) {
      return { valid: false, reason: "selector.matchLabels must be a key-value map." };
    }
    const entries = Object.entries(rawSelector.matchLabels).sort(([a], [b]) => a.localeCompare(b));
    for (const [key, val] of entries) {
      if (typeof val !== "string") {
        return { valid: false, reason: `Label value for "${key}" must be a string.` };
      }
      if (!isValidLabelKey(key)) {
        return { valid: false, reason: `Invalid label key "${key}".` };
      }
      if (!isValidLabelValue(val)) {
        return { valid: false, reason: `Invalid label value for "${key}".` };
      }
      clauses.push(`${key}=${val}`);
    }
  }
  if (rawSelector.matchExpressions !== void 0) {
    if (!Array.isArray(rawSelector.matchExpressions)) {
      return { valid: false, reason: "selector.matchExpressions must be an array." };
    }
    for (const expr of rawSelector.matchExpressions) {
      if (!isRecord3(expr)) {
        return { valid: false, reason: "matchExpressions entry must be an object." };
      }
      const key = typeof expr.key === "string" ? expr.key : "";
      const operator = typeof expr.operator === "string" ? expr.operator : "";
      if (!isValidLabelKey(key)) {
        return { valid: false, reason: `Invalid matchExpression label key "${key}".` };
      }
      if (operator === "Exists") {
        if (Array.isArray(expr.values) && expr.values.length > 0) {
          return { valid: false, reason: `Operator "Exists" for "${key}" must not specify values.` };
        }
        clauses.push(key);
      } else if (operator === "DoesNotExist") {
        if (Array.isArray(expr.values) && expr.values.length > 0) {
          return {
            valid: false,
            reason: `Operator "DoesNotExist" for "${key}" must not specify values.`
          };
        }
        clauses.push(`!${key}`);
      } else if (operator === "In" || operator === "NotIn") {
        if (!Array.isArray(expr.values) || expr.values.length === 0) {
          return {
            valid: false,
            reason: `Operator "${operator}" for "${key}" requires non-empty values.`
          };
        }
        const validatedValues = [];
        for (const item of expr.values) {
          if (typeof item !== "string" || !isValidLabelValue(item)) {
            return {
              valid: false,
              reason: `Invalid matchExpression value for "${key}".`
            };
          }
          validatedValues.push(item);
        }
        const opToken = operator === "In" ? "in" : "notin";
        clauses.push(`${key} ${opToken} (${validatedValues.join(",")})`);
      } else {
        return { valid: false, reason: `Unsupported matchExpression operator "${operator}".` };
      }
    }
  }
  if (clauses.length === 0) {
    return { valid: false, reason: "Selector is empty and would match all Pods." };
  }
  return { valid: true, selector: clauses.join(",") };
}
function buildServiceLabelSelector(rawSelector) {
  if (!isRecord3(rawSelector)) {
    return { valid: false, reason: "Service has no selector." };
  }
  const entries = Object.entries(rawSelector).sort(([a], [b]) => a.localeCompare(b));
  if (entries.length === 0) {
    return { valid: false, reason: "Service selector is empty." };
  }
  const clauses = [];
  for (const [key, val] of entries) {
    if (typeof val !== "string") {
      return { valid: false, reason: `Service selector value for "${key}" must be a string.` };
    }
    if (!isValidLabelKey(key)) {
      return { valid: false, reason: `Invalid Service selector key "${key}".` };
    }
    if (!isValidLabelValue(val)) {
      return { valid: false, reason: `Invalid Service selector value for "${key}".` };
    }
    clauses.push(`${key}=${val}`);
  }
  return { valid: true, selector: clauses.join(",") };
}
function formatNodeFieldSelector(nodeName) {
  return `spec.nodeName=${nodeName}`;
}

// src/worker/k8s/log-session.ts
var MAX_ACTIVE_LOG_SESSIONS = 8;
var LOG_BATCH_MAX_LINES = 200;
var LOG_RING_MAX_LINES = 2e3;
var LOG_RING_MAX_BYTES = 1024 * 1024;
var LOG_PENDING_MAX_LINES = 2e3;
var LOG_PENDING_MAX_BYTES = 512 * 1024;
var MAX_SINGLE_LINE_BYTES = 32 * 1024;
function extractPodContainers(pod) {
  const spec = isRecord2(pod.spec) ? pod.spec : {};
  const status = isRecord2(pod.status) ? pod.status : {};
  const appStatuses = Array.isArray(status.containerStatuses) ? status.containerStatuses.filter(isRecord2) : [];
  const initStatuses = Array.isArray(status.initContainerStatuses) ? status.initContainerStatuses.filter(isRecord2) : [];
  const ephStatuses = Array.isArray(status.ephemeralContainerStatuses) ? status.ephemeralContainerStatuses.filter(isRecord2) : [];
  const mapState = (st) => {
    if (!st || !isRecord2(st.state)) return void 0;
    if (isRecord2(st.state.running)) return "Running";
    if (isRecord2(st.state.waiting)) {
      return typeof st.state.waiting.reason === "string" ? st.state.waiting.reason : "Waiting";
    }
    if (isRecord2(st.state.terminated)) {
      return typeof st.state.terminated.reason === "string" ? st.state.terminated.reason : "Terminated";
    }
    return void 0;
  };
  const out = [];
  const add = (list, category, statuses) => {
    if (!Array.isArray(list)) return;
    for (const item of list) {
      if (!isRecord2(item) || typeof item.name !== "string" || !item.name) continue;
      const st = statuses.find((s) => s.name === item.name);
      out.push({
        name: item.name,
        category,
        state: mapState(st),
        ready: st ? Boolean(st.ready) : void 0,
        restartCount: st && typeof st.restartCount === "number" ? st.restartCount : void 0
      });
    }
  };
  add(spec.containers, "app", appStatuses);
  add(spec.initContainers, "init", initStatuses);
  add(spec.ephemeralContainers, "ephemeral", ephStatuses);
  return out;
}
function buildPodLogOption(pod, fallbackNs) {
  const meta = getMetadata(pod);
  if (!meta.name) return null;
  const podInfo = derivePodStatus(pod);
  return {
    name: meta.name,
    namespace: meta.namespace ?? fallbackNs,
    uid: meta.uid,
    status: podInfo.status,
    containers: extractPodContainers(pod)
  };
}
var LogSessionManager = class {
  transport;
  emitStream;
  batchIntervalMs;
  maxPushBatchBytes;
  maxBatchLines;
  maxRingLines;
  maxRingBytes;
  maxPendingLines;
  maxPendingBytes;
  maxActiveSessions;
  sessions = /* @__PURE__ */ new Map();
  constructor(options) {
    this.transport = options.transport;
    this.emitStream = options.emitStream;
    this.batchIntervalMs = options.batchIntervalMs ?? PUSH_BATCH_INTERVAL_MS;
    this.maxPushBatchBytes = options.maxPushBatchBytes ?? MAX_PUSH_BATCH_BYTES;
    this.maxBatchLines = options.maxBatchLines ?? LOG_BATCH_MAX_LINES;
    this.maxRingLines = options.maxRingLines ?? LOG_RING_MAX_LINES;
    this.maxRingBytes = options.maxRingBytes ?? LOG_RING_MAX_BYTES;
    this.maxPendingLines = options.maxPendingLines ?? LOG_PENDING_MAX_LINES;
    this.maxPendingBytes = options.maxPendingBytes ?? LOG_PENDING_MAX_BYTES;
    this.maxActiveSessions = options.maxActiveSessions ?? MAX_ACTIVE_LOG_SESSIONS;
  }
  activeCount() {
    let count = 0;
    for (const session of this.sessions.values()) {
      if (!session.done) count += 1;
    }
    return count;
  }
  /**
   * Lists Pod & Container (`app` / `init` / `ephemeral`) log targets for a Pod or a
   * workload/Service controller (`Job`, `Deployment`, `StatefulSet`, `DaemonSet`, `Service`).
   */
  async listLogTargets(snapshot, params, signal) {
    const activeNs = params.resource.namespace ?? snapshot.activeNamespace ?? snapshot.contexts.get(params.context)?.namespace ?? "default";
    const kind = (params.resource.kind ?? "").toLowerCase();
    if (kind === "pod" || params.resource.plural === "pods") {
      const target = buildResourceItemPath(params.resource, activeNs);
      const resp = await this.transport.requestJson(
        snapshot,
        params.context,
        { path: target.path, preferPartialMetadata: false, signal }
      );
      const opt = isRecord2(resp.data) ? buildPodLogOption(resp.data, activeNs) : null;
      return { pods: opt ? [opt] : [] };
    }
    let selector = params.resource.selector;
    if (!selector) {
      const target = buildResourceItemPath(params.resource, activeNs);
      const ownerResp = await this.transport.requestJson(
        snapshot,
        params.context,
        { path: target.path, preferPartialMetadata: false, signal }
      );
      const spec = isRecord2(ownerResp.data?.spec) ? ownerResp.data.spec : {};
      const selResult = kind === "service" ? buildServiceLabelSelector(spec.selector) : buildControllerLabelSelector(spec.selector);
      if (!selResult.valid) {
        return { pods: [], warning: selResult.reason };
      }
      selector = selResult.selector;
    }
    const podsResp = await this.transport.requestJson(
      snapshot,
      params.context,
      {
        path: `/api/v1/namespaces/${encodeSeg(activeNs)}/pods`,
        query: { labelSelector: selector },
        preferPartialMetadata: false,
        signal
      }
    );
    const items = sortByName(
      (podsResp.data.items ?? []).filter(isRecord2),
      (p) => getMetadata(p).name ?? ""
    );
    const pods = items.map((p) => buildPodLogOption(p, activeNs)).filter((p) => p !== null);
    return { pods };
  }
  async startLogs(snapshot, req, signal) {
    if (!req.podName || !req.container) {
      throw new K8sTransportError("INVALID_PARAMS", "podName and container are required to fetch logs.");
    }
    const ns = req.namespace || snapshot.activeNamespace || snapshot.contexts.get(req.context)?.namespace || "default";
    if (this.sessions.size >= this.maxActiveSessions * 2) {
      for (const [id, s] of this.sessions.entries()) {
        if (s.done) {
          this.sessions.delete(id);
          if (this.sessions.size < this.maxActiveSessions * 2) break;
        }
      }
    }
    if (req.follow && this.activeCount() >= this.maxActiveSessions) {
      throw new K8sTransportError(
        "CONFLICT",
        `Maximum of ${this.maxActiveSessions} concurrent live log streams reached. Stop an existing stream first.`
      );
    }
    const query = {
      container: req.container
    };
    if (typeof req.tailLines === "number" && Number.isFinite(req.tailLines) && req.tailLines > 0) {
      query.tailLines = Math.min(1e4, Math.trunc(req.tailLines));
    }
    if (typeof req.sinceSeconds === "number" && Number.isFinite(req.sinceSeconds) && req.sinceSeconds > 0) {
      query.sinceSeconds = Math.trunc(req.sinceSeconds);
    }
    if (req.timestamps) {
      query.timestamps = true;
    }
    if (req.previous) {
      query.previous = true;
    }
    if (req.follow) {
      query.follow = true;
    }
    const handle = await this.transport.openStream(snapshot, req.context, {
      path: `/api/v1/namespaces/${encodeSeg(ns)}/pods/${encodeSeg(req.podName)}/log`,
      query,
      accept: "text/plain, */*",
      signal,
      detachSignalOnResolve: Boolean(req.follow)
    });
    const sessionId = `log-${randomUUID()}`;
    const session = {
      sessionId,
      context: req.context,
      identityEpoch: snapshot.identityEpoch,
      namespace: ns,
      podName: req.podName,
      container: req.container,
      follow: Boolean(req.follow),
      handle,
      secretValues: handle.secretValues,
      ring: [],
      ringBytes: 0,
      oldestSeq: 0,
      latestSeq: 0,
      ringEvicted: false,
      pending: [],
      pendingBytes: 0,
      partialLine: "",
      done: false,
      truncated: false
    };
    this.sessions.set(sessionId, session);
    if (!req.follow) {
      await this.readSnapshotToCompletion(session, handle);
      const initialLines = this.fitLinesToIpcBudget(
        session.ring.map((r) => r.text),
        MAX_RESPONSE_BYTES - 4096
      );
      const truncated = session.truncated || session.ringEvicted || initialLines.truncated;
      return {
        sessionId,
        podName: req.podName,
        namespace: ns,
        container: req.container,
        follow: false,
        seq: session.latestSeq,
        lines: initialLines.lines,
        done: true,
        truncated,
        ...session.error ? { error: session.error } : {}
      };
    }
    this.attachFollowStream(session, handle);
    return {
      sessionId,
      podName: req.podName,
      namespace: ns,
      container: req.container,
      follow: true,
      seq: 0,
      lines: [],
      done: false,
      truncated: false
    };
  }
  catchupLogs(sessionId, afterSeq) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new K8sTransportError("NOT_FOUND", `Log session "${sessionId}" was not found.`);
    }
    const safeAfter = Number.isFinite(afterSeq) && afterSeq >= 0 ? Math.trunc(afterSeq) : 0;
    const missedOldest = session.ringEvicted && safeAfter < session.oldestSeq - 1;
    const delta = session.ring.filter((entry) => entry.seq > safeAfter).map((entry) => entry.text);
    const fitted = this.fitLinesToIpcBudget(delta, MAX_RESPONSE_BYTES - 4096);
    return {
      sessionId,
      seq: session.latestSeq,
      lines: fitted.lines,
      done: session.done,
      truncated: session.truncated || missedOldest || fitted.truncated,
      ...session.error ? { error: session.error } : {}
    };
  }
  stopLogs(sessionId) {
    const session = this.sessions.get(sessionId);
    if (!session) return false;
    this.teardownSession(session, true);
    return true;
  }
  stopAll() {
    for (const session of this.sessions.values()) {
      this.teardownSession(session, false);
    }
    this.sessions.clear();
  }
  teardownSession(session, keepRecord) {
    if (session.flushTimer) {
      clearTimeout(session.flushTimer);
      session.flushTimer = void 0;
    }
    session.done = true;
    session.pending.length = 0;
    session.pendingBytes = 0;
    if (session.handle) {
      try {
        session.handle.close();
      } catch {
      }
      session.handle = void 0;
    }
    if (!keepRecord) {
      this.sessions.delete(session.sessionId);
    }
  }
  pushLine(session, rawLine, queueForPush) {
    let line = redactText(rawLine, session.secretValues);
    const lineBytes = Buffer.byteLength(line, "utf8");
    if (lineBytes > MAX_SINGLE_LINE_BYTES) {
      line = `${Buffer.from(line, "utf8").subarray(0, MAX_SINGLE_LINE_BYTES).toString("utf8")}...[truncated]`;
      session.truncated = true;
    }
    const finalBytes = Buffer.byteLength(line, "utf8");
    session.latestSeq += 1;
    const entry = { seq: session.latestSeq, text: line, bytes: finalBytes };
    session.ring.push(entry);
    session.ringBytes += finalBytes;
    if (session.oldestSeq === 0) {
      session.oldestSeq = entry.seq;
    }
    while (session.ring.length > this.maxRingLines || session.ringBytes > this.maxRingBytes && session.ring.length > 1) {
      const removed = session.ring.shift();
      if (!removed) break;
      session.ringBytes -= removed.bytes;
      session.ringEvicted = true;
      session.truncated = true;
      session.oldestSeq = session.ring[0]?.seq ?? session.latestSeq;
    }
    if (queueForPush) {
      session.pending.push(entry);
      session.pendingBytes += finalBytes;
      while (session.pending.length > this.maxPendingLines || session.pendingBytes > this.maxPendingBytes && session.pending.length > 1) {
        const dropped = session.pending.shift();
        if (!dropped) break;
        session.pendingBytes = Math.max(0, session.pendingBytes - dropped.bytes);
        session.truncated = true;
      }
      this.scheduleFlush(session);
    }
  }
  ingestChunk(session, chunk, queueForPush) {
    const text = Buffer.isBuffer(chunk) ? chunk.toString("utf8") : chunk;
    const combined = session.partialLine + text;
    const parts = combined.split(/\r?\n/);
    session.partialLine = parts.pop() ?? "";
    for (const part of parts) {
      this.pushLine(session, part, queueForPush);
    }
    if (Buffer.byteLength(session.partialLine, "utf8") > MAX_SINGLE_LINE_BYTES) {
      this.pushLine(session, session.partialLine, queueForPush);
      session.partialLine = "";
    }
  }
  flushPartial(session, queueForPush) {
    if (session.partialLine.length > 0) {
      this.pushLine(session, session.partialLine, queueForPush);
      session.partialLine = "";
    }
  }
  readSnapshotToCompletion(session, handle) {
    return new Promise((resolve) => {
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        this.flushPartial(session, false);
        session.done = true;
        handle.close();
        session.handle = void 0;
        resolve();
      };
      handle.stream.on("data", (chunk) => {
        if (finished) return;
        this.ingestChunk(session, chunk, false);
      });
      handle.stream.once("end", finish);
      handle.stream.once("close", finish);
      handle.stream.once("error", (err) => {
        session.error = redactErrorMessage(err, session.secretValues);
        finish();
      });
    });
  }
  attachFollowStream(session, handle) {
    const finishStream = (err) => {
      if (session.done) return;
      this.flushPartial(session, true);
      if (err) {
        session.error = redactErrorMessage(err, session.secretValues);
      }
      session.done = true;
      handle.close();
      session.handle = void 0;
      this.flushPendingNow(session, true);
    };
    handle.stream.on("data", (chunk) => {
      if (session.done) return;
      this.ingestChunk(session, chunk, true);
    });
    handle.stream.once("end", () => finishStream());
    handle.stream.once("close", () => finishStream());
    handle.stream.once("error", (err) => finishStream(err));
  }
  scheduleFlush(session) {
    if (session.flushTimer) return;
    session.flushTimer = setTimeout(() => {
      session.flushTimer = void 0;
      this.flushPendingNow(session, false);
    }, this.batchIntervalMs);
  }
  flushPendingNow(session, forceTerminalEmit) {
    if (session.flushTimer) {
      clearTimeout(session.flushTimer);
      session.flushTimer = void 0;
    }
    if (session.pending.length === 0) {
      if (forceTerminalEmit) {
        this.emitStream({
          streamId: session.sessionId,
          kind: "log",
          seq: session.latestSeq,
          lines: [],
          done: session.done,
          truncated: session.truncated || session.ringEvicted,
          ...session.error ? { error: session.error } : {},
          identityEpoch: session.identityEpoch
        });
      }
      return;
    }
    const batchLines = [];
    let batchSeq = session.latestSeq;
    const maxPayloadBytes = Math.max(4096, this.maxPushBatchBytes - 1024);
    let accumulatedBytes = 0;
    while (session.pending.length > 0 && batchLines.length < this.maxBatchLines) {
      const next = session.pending[0];
      const encodedLen = Buffer.byteLength(JSON.stringify(next.text), "utf8") + 2;
      if (batchLines.length > 0 && accumulatedBytes + encodedLen > maxPayloadBytes) {
        break;
      }
      session.pending.shift();
      session.pendingBytes = Math.max(0, session.pendingBytes - next.bytes);
      batchLines.push(next.text);
      batchSeq = next.seq;
      accumulatedBytes += encodedLen;
    }
    const hasMorePending = session.pending.length > 0;
    const payload = {
      streamId: session.sessionId,
      kind: "log",
      seq: batchSeq,
      lines: batchLines,
      done: session.done && !hasMorePending,
      truncated: session.truncated || session.ringEvicted,
      ...session.error && !hasMorePending ? { error: session.error } : {},
      identityEpoch: session.identityEpoch
    };
    this.emitStream(payload);
    if (hasMorePending) {
      this.scheduleFlush(session);
    }
  }
  fitLinesToIpcBudget(lines, maxBytes) {
    const out = [];
    let bytes = 0;
    let truncated = false;
    for (let i = lines.length - 1; i >= 0; i -= 1) {
      const line = lines[i];
      const cost = Buffer.byteLength(JSON.stringify(line), "utf8") + 2;
      if (bytes + cost > maxBytes) {
        truncated = true;
        break;
      }
      out.push(line);
      bytes += cost;
    }
    out.reverse();
    return { lines: out, truncated };
  }
};

// src/shared/tree-types.ts
var EXPLORER_GROUP_SPECS = Object.freeze([
  { key: "namespaces", label: "Namespaces", icon: "namespace" },
  { key: "nodes", label: "Nodes", icon: "node" },
  { key: "workloads", label: "Workloads", icon: "workload" },
  { key: "network", label: "Network", icon: "network" },
  { key: "storage", label: "Storage", icon: "storage" },
  { key: "configuration", label: "Configuration", icon: "config" },
  { key: "custom-resources", label: "Custom Resources", icon: "crd" },
  { key: "helm-releases", label: "Helm Releases", icon: "helm" }
]);

// src/worker/kubeconfig/loader.ts
var import_yaml2 = __toESM(require_dist(), 1);
import { createHmac, randomBytes } from "node:crypto";
import { readFile as readFile2, stat } from "node:fs/promises";
import { homedir } from "node:os";
import path3 from "node:path";
function isRecord4(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function asNonEmptyString(value) {
  if (typeof value !== "string") return void 0;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : void 0;
}
function expandHomePath(rawPath, homeDir) {
  if (rawPath === "~") {
    return homeDir;
  }
  if (rawPath.startsWith("~/") || rawPath.startsWith("~\\")) {
    return path3.join(homeDir, rawPath.slice(2));
  }
  return rawPath;
}
function splitKubeconfigPaths(raw, homeDir = homedir(), delimiter = path3.delimiter) {
  if (!raw || typeof raw !== "string") {
    return [];
  }
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const part of raw.split(delimiter)) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const expanded = path3.resolve(expandHomePath(trimmed, homeDir));
    if (!seen.has(expanded)) {
      seen.add(expanded);
      out.push(expanded);
    }
  }
  return out;
}
function isMinikubeContext(contextName, clusterName, server) {
  const ctxLower = contextName.toLowerCase();
  const clusterLower = (clusterName ?? "").toLowerCase();
  if (ctxLower === "minikube" || ctxLower.startsWith("minikube-") || clusterLower === "minikube" || clusterLower.startsWith("minikube-")) {
    return true;
  }
  if (server && /192\.168\.49\.\d+/.test(server)) {
    return true;
  }
  return false;
}
function parseExecConfig(raw) {
  if (!isRecord4(raw)) return void 0;
  const command = asNonEmptyString(raw.command);
  if (!command) return void 0;
  const args = Array.isArray(raw.args) ? raw.args.filter((item) => typeof item === "string") : void 0;
  let env;
  if (Array.isArray(raw.env)) {
    env = [];
    for (const entry of raw.env) {
      if (isRecord4(entry) && typeof entry.name === "string" && typeof entry.value === "string") {
        env.push({ name: entry.name, value: entry.value });
      }
    }
  }
  return {
    apiVersion: asNonEmptyString(raw.apiVersion),
    command,
    args,
    env,
    interactiveMode: asNonEmptyString(raw.interactiveMode),
    provideClusterInfo: raw.provideClusterInfo === true
  };
}
var KubeconfigLoader = class {
  hmacKey;
  constructor(hmacKey) {
    this.hmacKey = hmacKey ?? randomBytes(32);
  }
  computeSourceIdentity(sources) {
    const hmac = createHmac("sha256", this.hmacKey);
    for (const src of sources) {
      hmac.update(`${src.path}|${src.exists ? "1" : "0"}|${src.mtimeMs}|${src.size}
`);
    }
    return hmac.digest("hex").slice(0, 24);
  }
  computeIdentityEpoch(discoveryMode, sourceIdentity, activeContext, activeNamespace) {
    const hmac = createHmac("sha256", this.hmacKey);
    hmac.update(`mode=${discoveryMode}
`);
    hmac.update(`src=${sourceIdentity}
`);
    hmac.update(`ctx=${activeContext ?? ""}
`);
    hmac.update(`ns=${activeNamespace ?? ""}
`);
    return `k8s-${hmac.digest("hex").slice(0, 24)}`;
  }
  /**
   * Re-stats the kubeconfig candidate paths from a snapshot and verifies whether
   * any source file appeared, disappeared, or changed mtime/size.
   */
  async verifySourceIdentity(snapshot) {
    const freshMeta = [];
    for (const candidate of snapshot.candidatePaths) {
      try {
        const info = await stat(candidate);
        freshMeta.push({
          path: candidate,
          exists: info.isFile(),
          mtimeMs: Math.trunc(info.mtimeMs),
          size: info.size
        });
      } catch {
        freshMeta.push({
          path: candidate,
          exists: false,
          mtimeMs: 0,
          size: 0
        });
      }
    }
    return this.computeSourceIdentity(freshMeta) === snapshot.sourceIdentity;
  }
  /**
   * Discovers and merges kubeconfig files strictly lazily:
   * NEVER reads client keys, certs, tokenFiles, or runs ExecCredential plugins.
   */
  async discover(options = {}) {
    const env = options.env ?? process.env;
    const homeDir = options.homeDir ?? homedir();
    const delimiter = options.delimiter ?? path3.delimiter;
    let discoveryMode;
    let candidatePaths;
    const settingsPathRaw = options.settingsKubeconfigPath?.trim() ?? "";
    const envKubeconfigRaw = env.KUBECONFIG?.trim() ?? "";
    if (settingsPathRaw.length > 0) {
      discoveryMode = "settings";
      candidatePaths = splitKubeconfigPaths(settingsPathRaw, homeDir, delimiter);
    } else if (envKubeconfigRaw.length > 0) {
      discoveryMode = "env";
      candidatePaths = splitKubeconfigPaths(envKubeconfigRaw, homeDir, delimiter);
    } else {
      discoveryMode = "default";
      candidatePaths = [path3.resolve(path3.join(homeDir, ".kube", "config"))];
    }
    const sources = [];
    const existingSources = [];
    const warnings = [];
    const contexts = /* @__PURE__ */ new Map();
    const clusters = /* @__PURE__ */ new Map();
    const users = /* @__PURE__ */ new Map();
    let currentContext;
    for (const filePath of candidatePaths) {
      let info;
      try {
        info = await stat(filePath);
      } catch {
        sources.push({ path: filePath, exists: false, mtimeMs: 0, size: 0 });
        if (discoveryMode !== "default") {
          warnings.push({
            code: "KUBECONFIG_MISSING",
            message: `Kubeconfig file not found: ${filePath}`,
            source: filePath
          });
        }
        continue;
      }
      if (!info.isFile()) {
        sources.push({ path: filePath, exists: false, mtimeMs: 0, size: 0 });
        warnings.push({
          code: "KUBECONFIG_NOT_FILE",
          message: `Kubeconfig path is not a regular file: ${filePath}`,
          source: filePath
        });
        continue;
      }
      sources.push({
        path: filePath,
        exists: true,
        mtimeMs: Math.trunc(info.mtimeMs),
        size: info.size
      });
      existingSources.push(filePath);
      let rawContent;
      try {
        rawContent = await readFile2(filePath, "utf8");
      } catch (err) {
        warnings.push({
          code: "KUBECONFIG_READ_ERROR",
          message: `Failed to read kubeconfig ${filePath}: ${redactErrorMessage(err)}`,
          source: filePath
        });
        continue;
      }
      if (!rawContent.trim()) {
        continue;
      }
      let parsed;
      try {
        parsed = (0, import_yaml2.parse)(rawContent);
      } catch (err) {
        warnings.push({
          code: "KUBECONFIG_PARSE_ERROR",
          message: `Failed to parse kubeconfig ${filePath}: ${redactErrorMessage(err)}`,
          source: filePath
        });
        continue;
      }
      if (!isRecord4(parsed)) {
        warnings.push({
          code: "KUBECONFIG_INVALID_ROOT",
          message: `Kubeconfig ${filePath} did not parse into an object.`,
          source: filePath
        });
        continue;
      }
      const sourceDir = path3.dirname(filePath);
      if (!currentContext) {
        const fileCurrent = asNonEmptyString(parsed["current-context"]);
        if (fileCurrent) {
          currentContext = fileCurrent;
        }
      }
      if (Array.isArray(parsed.clusters)) {
        for (const item of parsed.clusters) {
          if (!isRecord4(item)) continue;
          const name = asNonEmptyString(item.name);
          const clusterObj = isRecord4(item.cluster) ? item.cluster : void 0;
          const server = clusterObj ? asNonEmptyString(clusterObj.server) : void 0;
          if (!name || !clusterObj || !server) continue;
          if (clusters.has(name)) continue;
          clusters.set(name, {
            name,
            server,
            certificateAuthority: asNonEmptyString(clusterObj["certificate-authority"]),
            certificateAuthorityData: asNonEmptyString(clusterObj["certificate-authority-data"]),
            insecureSkipTlsVerify: clusterObj["insecure-skip-tls-verify"] === true,
            sourcePath: filePath,
            sourceDir
          });
        }
      }
      if (Array.isArray(parsed.users)) {
        for (const item of parsed.users) {
          if (!isRecord4(item)) continue;
          const name = asNonEmptyString(item.name);
          const userObj = isRecord4(item.user) ? item.user : {};
          if (!name) continue;
          if (users.has(name)) continue;
          users.set(name, {
            name,
            token: asNonEmptyString(userObj.token),
            tokenFile: asNonEmptyString(userObj.tokenFile),
            username: asNonEmptyString(userObj.username),
            password: typeof userObj.password === "string" ? userObj.password : void 0,
            clientCertificate: asNonEmptyString(userObj["client-certificate"]),
            clientCertificateData: asNonEmptyString(userObj["client-certificate-data"]),
            clientKey: asNonEmptyString(userObj["client-key"]),
            clientKeyData: asNonEmptyString(userObj["client-key-data"]),
            exec: parseExecConfig(userObj.exec),
            sourcePath: filePath,
            sourceDir
          });
        }
      }
      if (Array.isArray(parsed.contexts)) {
        for (const item of parsed.contexts) {
          if (!isRecord4(item)) continue;
          const name = asNonEmptyString(item.name);
          const ctxObj = isRecord4(item.context) ? item.context : void 0;
          if (!name || !ctxObj) continue;
          if (contexts.has(name)) continue;
          contexts.set(name, {
            name,
            cluster: asNonEmptyString(ctxObj.cluster) ?? "",
            user: asNonEmptyString(ctxObj.user) ?? "",
            namespace: asNonEmptyString(ctxObj.namespace),
            sourcePath: filePath,
            sourceDir
          });
        }
      }
    }
    if ((discoveryMode === "settings" || discoveryMode === "env") && existingSources.length === 0 && candidatePaths.length > 0 && !warnings.some((w) => w.code === "KUBECONFIG_NONE_FOUND")) {
      warnings.push({
        code: "KUBECONFIG_NONE_FOUND",
        message: `None of the configured kubeconfig paths exist (${candidatePaths.join(", ")}).`
      });
    }
    let activeContext;
    if (options.activeContextOverride && contexts.has(options.activeContextOverride)) {
      activeContext = options.activeContextOverride;
    } else if (currentContext && contexts.has(currentContext)) {
      activeContext = currentContext;
    } else if (currentContext && contexts.size > 0) {
      warnings.push({
        code: "CURRENT_CONTEXT_MISSING",
        message: `current-context "${currentContext}" was not found in merged contexts.`
      });
    }
    const activeCtxObj = activeContext ? contexts.get(activeContext) : void 0;
    const activeNamespace = options.activeNamespaceOverride ?? activeCtxObj?.namespace ?? (activeContext ? "default" : void 0);
    const sourceIdentity = this.computeSourceIdentity(sources);
    const identityEpoch = this.computeIdentityEpoch(
      discoveryMode,
      sourceIdentity,
      activeContext,
      activeNamespace
    );
    return {
      discoveryMode,
      candidatePaths,
      sources,
      existingSources,
      currentContext,
      activeContext,
      activeNamespace,
      contexts,
      clusters,
      users,
      warnings: options.suppressWarnings ? [] : warnings,
      sourceIdentity,
      identityEpoch
    };
  }
  summarizeContexts(snapshot) {
    const out = [];
    for (const ctx of snapshot.contexts.values()) {
      const cluster = snapshot.clusters.get(ctx.cluster);
      const isCurrent = snapshot.activeContext === ctx.name;
      out.push({
        name: ctx.name,
        cluster: ctx.cluster || void 0,
        user: ctx.user || void 0,
        namespace: (isCurrent ? snapshot.activeNamespace : void 0) ?? ctx.namespace ?? "default",
        server: cluster?.server,
        isCurrent,
        isMinikube: isMinikubeContext(ctx.name, ctx.cluster, cluster?.server),
        sourcePath: ctx.sourcePath
      });
    }
    return out;
  }
};

// src/worker/k8s/crd-service.ts
function parseCrdNameParts(crdName) {
  const dotIdx = crdName.indexOf(".");
  if (dotIdx <= 0) {
    return { plural: crdName, group: "" };
  }
  return {
    plural: crdName.slice(0, dotIdx),
    group: crdName.slice(dotIdx + 1)
  };
}
function selectServedCrdVersion(crd) {
  const versions = crd.spec?.versions;
  if (!Array.isArray(versions) || versions.length === 0) return void 0;
  const storageServed = versions.find((v) => v.served === true && v.storage === true && v.name);
  if (storageServed?.name) return storageServed.name;
  const firstServed = versions.find((v) => v.served === true && v.name);
  return firstServed?.name;
}
async function listCrdDefinitions(deps, snapshot, contextName, activeNs, forceRefresh, signal) {
  const scopeKey = `${snapshot.identityEpoch}:${contextName}:crds`;
  const { value: list } = await deps.coordinator.execute(
    { cacheKey: scopeKey, scopeKey, forceRefresh, signal },
    async () => (await deps.transport.requestJson(snapshot, contextName, {
      path: "/apis/apiextensions.k8s.io/v1/customresourcedefinitions",
      preferPartialMetadata: true,
      budgetStage: "crd-definition-list",
      signal
    })).data
  );
  const parsedEntries = (list.items ?? []).map((item) => {
    const meta = getMetadata(item);
    const crdName = meta.name;
    if (!crdName) return null;
    const fromName = parseCrdNameParts(crdName);
    const plural = item.spec?.names?.plural || fromName.plural;
    const group = item.spec?.group || fromName.group;
    const servedVersion = selectServedCrdVersion(item);
    return {
      crdName,
      plural,
      group,
      version: servedVersion,
      uid: meta.uid,
      resourceVersion: meta.resourceVersion,
      creationTimestamp: meta.creationTimestamp,
      scope: item.spec?.scope,
      kind: item.spec?.names?.kind,
      listKind: item.spec?.names?.listKind
    };
  }).filter((entry) => entry !== null);
  const pluralCounts = /* @__PURE__ */ new Map();
  for (const entry of parsedEntries) {
    pluralCounts.set(entry.plural, (pluralCounts.get(entry.plural) ?? 0) + 1);
  }
  parsedEntries.sort((a, b) => {
    const byPlural = a.plural.localeCompare(b.plural);
    return byPlural !== 0 ? byPlural : a.group.localeCompare(b.group);
  });
  const nodes = parsedEntries.map((entry) => {
    const groupVersion = entry.version ? `${entry.group}/${entry.version}` : entry.group;
    const isDuplicatePlural = (pluralCounts.get(entry.plural) ?? 0) > 1;
    return {
      id: `${contextName}:crd:${entry.crdName}`,
      kind: "crd",
      label: entry.plural,
      copyValue: entry.crdName,
      description: isDuplicatePlural ? entry.group : void 0,
      tooltip: `${entry.plural} (${groupVersion || entry.crdName})
CRD: ${entry.crdName}`,
      icon: "crd",
      tone: "neutral",
      expandable: true,
      context: contextName,
      namespace: activeNs,
      resource: {
        crdName: entry.crdName,
        name: entry.crdName,
        plural: entry.plural,
        group: entry.group,
        version: entry.version,
        kind: entry.kind ?? "CustomResourceDefinition",
        listKind: entry.listKind,
        namespaced: entry.scope ? entry.scope === "Namespaced" : void 0,
        uid: entry.uid,
        resourceVersion: entry.resourceVersion,
        creationTimestamp: entry.creationTimestamp
      },
      actions: ["refresh-branch", "load", "get", "describe", "add-watch", "explain", "copy-name", "show-info"]
    };
  });
  return {
    nodes,
    listResourceVersion: list.metadata?.resourceVersion,
    fetchedAt: deps.now()
  };
}
async function listCrdInstances(deps, snapshot, contextName, activeNs, resource, cursor, forceRefresh, signal) {
  const crdName = cursor?.crdName ?? resource?.crdName ?? resource?.name ?? "";
  if (!crdName) {
    throw new K8sTransportError("INVALID_PARAMS", "CRD name is required to list custom resource instances.");
  }
  if (cursor && deps.now() > cursor.expiresAt) {
    throw new K8sTransportError(
      "EXPIRED",
      "Continuation cursor expired. Refresh the CRD branch to reload instances."
    );
  }
  const crdRes = await deps.transport.requestJson(snapshot, contextName, {
    path: `/apis/apiextensions.k8s.io/v1/customresourcedefinitions/${encodeSeg(crdName)}`,
    preferPartialMetadata: false,
    budgetStage: "crd-definition-verify",
    signal
  });
  const crdObj = crdRes.data;
  const liveMeta = getMetadata(crdObj);
  const liveUid = liveMeta.uid ?? "";
  const liveRv = liveMeta.resourceVersion ?? "";
  const expectedUid = cursor?.crdUid ?? resource?.uid;
  const expectedRv = cursor?.crdResourceVersion ?? resource?.resourceVersion;
  if (expectedUid && expectedUid !== liveUid) {
    throw new K8sTransportError(
      "RESOURCE_CHANGED",
      `CRD "${crdName}" UID changed (${expectedUid} -> ${liveUid || "<missing>"}). Refresh Custom Resources and retry.`
    );
  }
  if (expectedRv && expectedRv !== liveRv) {
    throw new K8sTransportError(
      "RESOURCE_CHANGED",
      `CRD "${crdName}" resourceVersion changed (${expectedRv} -> ${liveRv || "<missing>"}). Refresh Custom Resources and retry.`
    );
  }
  const group = crdObj.spec?.group;
  const plural = crdObj.spec?.names?.plural;
  const expectedKind = crdObj.spec?.names?.kind;
  const expectedListKind = crdObj.spec?.names?.listKind ?? (expectedKind ? `${expectedKind}List` : void 0);
  const scope = crdObj.spec?.scope;
  const version = selectServedCrdVersion(crdObj);
  if (!group || !plural || !version || scope !== "Namespaced" && scope !== "Cluster") {
    throw new K8sTransportError(
      "CONFLICT",
      `CRD "${crdName}" does not declare a valid served group/version/plural/scope.`
    );
  }
  const isNamespaced = scope === "Namespaced";
  const discoveryRes = await deps.transport.requestJson(snapshot, contextName, {
    path: `/apis/${encodeSeg(group)}/${encodeSeg(version)}`,
    preferPartialMetadata: false,
    signal
  });
  const liveResource = (discoveryRes.data.resources ?? []).find((r) => r.name === plural);
  if (!liveResource) {
    throw new K8sTransportError(
      "CONFLICT",
      `CRD "${crdName}" (${group}/${version}/${plural}) is not served in live API discovery.`
    );
  }
  if (liveResource.namespaced !== isNamespaced) {
    throw new K8sTransportError(
      "CONFLICT",
      `CRD "${crdName}" scope mismatch between CRD (${scope}) and live API discovery.`
    );
  }
  if (expectedKind && liveResource.kind && liveResource.kind !== expectedKind) {
    throw new K8sTransportError(
      "CONFLICT",
      `CRD "${crdName}" kind mismatch (${expectedKind} vs ${liveResource.kind}).`
    );
  }
  const effectiveNs = isNamespaced ? activeNs : void 0;
  const queryKey = `${snapshot.identityEpoch}:${contextName}:crd-instances:${group}/${version}/${plural}:${effectiveNs ?? "_cluster"}`;
  if (cursor) {
    if (cursor.queryKey !== queryKey) {
      throw new K8sTransportError(
        "EXPIRED",
        "Continuation cursor does not match the current query context or namespace."
      );
    }
    if (cursor.group !== group || cursor.version !== version || cursor.plural !== plural || cursor.namespaced !== isNamespaced) {
      throw new K8sTransportError(
        "RESOURCE_CHANGED",
        "Continuation cursor no longer matches the served CRD GVR."
      );
    }
  }
  const listPath = isNamespaced ? `/apis/${encodeSeg(group)}/${encodeSeg(version)}/namespaces/${encodeSeg(activeNs)}/${encodeSeg(plural)}` : `/apis/${encodeSeg(group)}/${encodeSeg(version)}/${encodeSeg(plural)}`;
  const fetchInstances = async () => {
    const res = await deps.transport.requestJson(snapshot, contextName, {
      path: listPath,
      query: {
        limit: deps.crdPageLimit,
        ...cursor ? { continue: cursor.token } : {}
      },
      preferPartialMetadata: true,
      budgetStage: "crd-instance-list",
      signal
    });
    return res.data;
  };
  const list = cursor ? await fetchInstances() : (await deps.coordinator.execute(
    {
      cacheKey: queryKey,
      scopeKey: `${snapshot.identityEpoch}:${contextName}:crds:${crdName}`,
      forceRefresh,
      signal
    },
    fetchInstances
  )).value;
  const listRv = list.metadata?.resourceVersion ?? "";
  if (expectedListKind && list.kind && list.kind !== "PartialObjectMetadataList" && list.kind !== expectedListKind) {
    throw new K8sTransportError(
      "CONFLICT",
      `CRD "${crdName}" listKind mismatch (expected ${expectedListKind}, received ${list.kind}).`
    );
  }
  if (cursor && cursor.listResourceVersion && listRv && cursor.listResourceVersion !== listRv) {
    throw new K8sTransportError(
      "EXPIRED",
      `CRD instance list resourceVersion changed during pagination (${cursor.listResourceVersion} -> ${listRv}). Refresh to reload.`
    );
  }
  const recheckRes = await deps.transport.requestJson(snapshot, contextName, {
    path: `/apis/apiextensions.k8s.io/v1/customresourcedefinitions/${encodeSeg(crdName)}`,
    preferPartialMetadata: false,
    budgetStage: "crd-definition-verify",
    signal
  });
  const recheckMeta = getMetadata(recheckRes.data);
  const recheckUid = recheckMeta.uid ?? "";
  const recheckRv = recheckMeta.resourceVersion ?? "";
  if (liveUid && recheckUid !== liveUid || liveRv && recheckRv !== liveRv) {
    throw new K8sTransportError(
      "RESOURCE_CHANGED",
      `CRD "${crdName}" definition changed while listing instances. Refresh Custom Resources and retry.`
    );
  }
  const items = sortByName(list.items ?? [], (item) => getMetadata(item).name ?? "");
  const nodes = items.map((item) => {
    const meta = getMetadata(item);
    const name = meta.name;
    if (!name) return null;
    const itemNs = isNamespaced ? meta.namespace ?? activeNs : void 0;
    return {
      id: `${contextName}:crd-inst:${crdName}:${itemNs ?? "_cluster"}:${name}`,
      kind: "crd-instance",
      label: name,
      copyValue: name,
      tooltip: `${expectedKind ?? plural} (${group}/${version})
${itemNs ? `${itemNs}/${name}` : name}`,
      icon: "crd",
      tone: "neutral",
      expandable: false,
      context: contextName,
      namespace: itemNs,
      resource: {
        group,
        version,
        kind: expectedKind ?? plural,
        listKind: expectedListKind,
        plural,
        crdName,
        name,
        namespace: itemNs,
        uid: meta.uid,
        resourceVersion: meta.resourceVersion,
        creationTimestamp: meta.creationTimestamp,
        namespaced: isNamespaced
      },
      actions: ["load", "diff", "apply", "get", "describe", "show-events", "add-watch", "explain", "delete", "deleteNow", "copy-name", "show-info"]
    };
  }).filter((n) => n !== null);
  const nextContinue = list.metadata?.continue;
  if (typeof nextContinue === "string" && nextContinue.length > 0) {
    const nextCursor = {
      token: nextContinue,
      group,
      version,
      plural,
      crdName,
      namespaced: isNamespaced,
      namespace: effectiveNs,
      crdUid: liveUid,
      crdResourceVersion: liveRv,
      listResourceVersion: listRv || cursor?.listResourceVersion || "",
      queryKey,
      expiresAt: deps.now() + deps.crdCursorTtlMs
    };
    nodes.push({
      id: `${contextName}:load-more:${crdName}:${nextContinue.slice(0, 16)}`,
      kind: "load-more",
      label: "Load more...",
      copyValue: "",
      description: `${group}/${version}`,
      tooltip: `Load next page of ${plural} (${group}/${version})`,
      icon: "more",
      tone: "progressing",
      expandable: false,
      context: contextName,
      namespace: effectiveNs,
      resource: {
        crdName,
        group,
        version,
        plural,
        namespaced: isNamespaced
      },
      cursor: nextCursor,
      actions: ["load-more"]
    });
  }
  return {
    nodes,
    listResourceVersion: listRv || void 0,
    fetchedAt: deps.now()
  };
}

// src/worker/k8s/helm-secrets.ts
var import_yaml3 = __toESM(require_dist(), 1);
import { gunzipSync } from "node:zlib";
var MAX_HELM_INFLATED_BYTES = 2 * 1024 * 1024;
var MAX_HELM_ENCODED_BYTES = 2 * 1024 * 1024;
function isRecord5(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isGzipMagic(buf) {
  return buf.byteLength >= 2 && buf[0] === 31 && buf[1] === 139;
}
function mapHelmStatusToTone(status) {
  const lower = status.toLowerCase();
  if (lower === "deployed") return "ready";
  if (lower.startsWith("pending")) return "progressing";
  if (lower === "failed") return "error";
  if (lower === "superseded" || lower === "uninstalled" || lower === "uninstalling") return "muted";
  return "warning";
}
function formatRelativeTime(isoTimestamp, nowMs = Date.now()) {
  if (!isoTimestamp) return "";
  const ts = Date.parse(isoTimestamp);
  if (!Number.isFinite(ts)) return "";
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1e3));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  const diffMo = Math.floor(diffDay / 30);
  return `${diffMo}mo ago`;
}
function decodeHelmReleaseSecret(secretObj, maxInflatedBytes = MAX_HELM_INFLATED_BYTES) {
  if (!isRecord5(secretObj)) return null;
  const meta = isRecord5(secretObj.metadata) ? secretObj.metadata : void 0;
  const labels = meta && isRecord5(meta.labels) ? meta.labels : void 0;
  const secretName = typeof meta?.name === "string" ? meta.name : "";
  const namespace = typeof meta?.namespace === "string" ? meta.namespace : "default";
  const owner = typeof labels?.owner === "string" ? labels.owner : "";
  const secretType = typeof secretObj.type === "string" ? secretObj.type : "";
  if (owner !== "helm" && secretType !== "helm.sh/release.v1") {
    return null;
  }
  const data = isRecord5(secretObj.data) ? secretObj.data : void 0;
  const encodedRelease = typeof data?.release === "string" ? data.release.trim() : "";
  if (!encodedRelease || Buffer.byteLength(encodedRelease, "utf8") > MAX_HELM_ENCODED_BYTES) {
    return null;
  }
  let payloadBuf = Buffer.from(encodedRelease, "base64");
  if (!isGzipMagic(payloadBuf)) {
    const innerText = payloadBuf.toString("utf8").trim();
    if (innerText.length > 0 && innerText.length <= MAX_HELM_ENCODED_BYTES) {
      const decodedSecond = Buffer.from(innerText, "base64");
      if (isGzipMagic(decodedSecond) || decodedSecond.toString("utf8").trimStart().startsWith("{")) {
        payloadBuf = decodedSecond;
      }
    }
  }
  let jsonText;
  if (isGzipMagic(payloadBuf)) {
    try {
      const inflated = gunzipSync(payloadBuf, { maxOutputLength: maxInflatedBytes });
      jsonText = inflated.toString("utf8");
    } catch {
      return null;
    }
  } else {
    if (payloadBuf.byteLength > maxInflatedBytes) {
      return null;
    }
    jsonText = payloadBuf.toString("utf8");
  }
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return null;
  }
  if (!isRecord5(parsed)) return null;
  const releaseName = typeof parsed.name === "string" && parsed.name.trim() || typeof labels?.name === "string" && labels.name.trim() || "";
  if (!releaseName) return null;
  const rawRevision = typeof parsed.version === "number" ? parsed.version : typeof labels?.version === "string" ? Number(labels.version) : NaN;
  if (!Number.isInteger(rawRevision) || rawRevision < 1) {
    return null;
  }
  const info = isRecord5(parsed.info) ? parsed.info : void 0;
  const chartObj = isRecord5(parsed.chart) ? parsed.chart : void 0;
  const chartMeta = chartObj && isRecord5(chartObj.metadata) ? chartObj.metadata : void 0;
  const status = typeof info?.status === "string" && info.status.trim() || typeof labels?.status === "string" && labels.status.trim() || "unknown";
  const chartName = typeof chartMeta?.name === "string" ? chartMeta.name : void 0;
  const chartVersion = typeof chartMeta?.version === "string" ? chartMeta.version : void 0;
  const chart = chartName && chartVersion ? `${chartName}-${chartVersion}` : chartName;
  return {
    release: releaseName,
    namespace: typeof parsed.namespace === "string" && parsed.namespace.trim() || namespace,
    revision: rawRevision,
    status,
    updated: typeof info?.last_deployed === "string" ? info.last_deployed : void 0,
    chart,
    appVersion: typeof chartMeta?.appVersion === "string" ? chartMeta.appVersion : void 0,
    description: typeof info?.description === "string" ? info.description.slice(0, 160) : void 0,
    secretName
  };
}
function groupHelmReleaseSecrets(secretItems, maxInflatedBytes = MAX_HELM_INFLATED_BYTES) {
  const byRelease = /* @__PURE__ */ new Map();
  for (const item of secretItems) {
    const summary = decodeHelmReleaseSecret(item, maxInflatedBytes);
    if (!summary) continue;
    const key = `${summary.namespace}/${summary.release}`;
    const list = byRelease.get(key) ?? [];
    list.push(summary);
    byRelease.set(key, list);
  }
  const groups = [];
  for (const revisions of byRelease.values()) {
    revisions.sort((a, b) => b.revision - a.revision);
    const latest = revisions[0];
    if (!latest) continue;
    groups.push({
      release: latest.release,
      namespace: latest.namespace,
      latestRevision: latest.revision,
      status: latest.status,
      tone: mapHelmStatusToTone(latest.status),
      updated: latest.updated,
      chart: latest.chart,
      appVersion: latest.appVersion,
      revisions
    });
  }
  groups.sort((a, b) => a.release.localeCompare(b.release));
  return groups;
}
function decodeHelmReleaseDetail(secretObj, maxInflatedBytes = MAX_HELM_INFLATED_BYTES) {
  if (!isRecord5(secretObj)) return null;
  const meta = isRecord5(secretObj.metadata) ? secretObj.metadata : void 0;
  const labels = meta && isRecord5(meta.labels) ? meta.labels : void 0;
  const secretName = typeof meta?.name === "string" ? meta.name : "";
  const namespace = typeof meta?.namespace === "string" ? meta.namespace : "default";
  const owner = typeof labels?.owner === "string" ? labels.owner : "";
  const secretType = typeof secretObj.type === "string" ? secretObj.type : "";
  if (owner !== "helm" && secretType !== "helm.sh/release.v1") {
    return null;
  }
  const data = isRecord5(secretObj.data) ? secretObj.data : void 0;
  const encodedRelease = typeof data?.release === "string" ? data.release.trim() : "";
  if (!encodedRelease || Buffer.byteLength(encodedRelease, "utf8") > MAX_HELM_ENCODED_BYTES) {
    return null;
  }
  let payloadBuf = Buffer.from(encodedRelease, "base64");
  if (!isGzipMagic(payloadBuf)) {
    const innerText = payloadBuf.toString("utf8").trim();
    if (innerText.length > 0 && innerText.length <= MAX_HELM_ENCODED_BYTES) {
      const decodedSecond = Buffer.from(innerText, "base64");
      if (isGzipMagic(decodedSecond) || decodedSecond.toString("utf8").trimStart().startsWith("{")) {
        payloadBuf = decodedSecond;
      }
    }
  }
  let jsonText;
  if (isGzipMagic(payloadBuf)) {
    try {
      const inflated = gunzipSync(payloadBuf, { maxOutputLength: maxInflatedBytes });
      jsonText = inflated.toString("utf8");
    } catch {
      return null;
    }
  } else {
    if (payloadBuf.byteLength > maxInflatedBytes) {
      return null;
    }
    jsonText = payloadBuf.toString("utf8");
  }
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return null;
  }
  if (!isRecord5(parsed)) return null;
  const releaseName = typeof parsed.name === "string" && parsed.name.trim() || typeof labels?.name === "string" && labels.name.trim() || "";
  if (!releaseName) return null;
  const rawRevision = typeof parsed.version === "number" ? parsed.version : typeof labels?.version === "string" ? Number(labels.version) : NaN;
  if (!Number.isInteger(rawRevision) || rawRevision < 1) {
    return null;
  }
  const info = isRecord5(parsed.info) ? parsed.info : void 0;
  const chartObj = isRecord5(parsed.chart) ? parsed.chart : void 0;
  const chartMeta = chartObj && isRecord5(chartObj.metadata) ? chartObj.metadata : void 0;
  const status = typeof info?.status === "string" && info.status.trim() || typeof labels?.status === "string" && labels.status.trim() || "unknown";
  const chartName = typeof chartMeta?.name === "string" ? chartMeta.name : void 0;
  const chartVersion = typeof chartMeta?.version === "string" ? chartMeta.version : void 0;
  const chart = chartName && chartVersion ? `${chartName}-${chartVersion}` : chartName;
  const manifest = typeof parsed.manifest === "string" ? parsed.manifest : "";
  const notes = typeof info?.notes === "string" ? info.notes : "";
  const userConfig = isRecord5(parsed.config) ? parsed.config : {};
  const chartValues = chartObj && isRecord5(chartObj.values) ? chartObj.values : {};
  const valuesSource = Object.keys(userConfig).length > 0 ? userConfig : chartValues;
  const valuesYaml = Object.keys(valuesSource).length > 0 ? (0, import_yaml3.stringify)(valuesSource, { lineWidth: 0 }) : "{}\n";
  return {
    release: releaseName,
    namespace: typeof parsed.namespace === "string" && parsed.namespace.trim() || namespace,
    revision: rawRevision,
    status,
    updated: typeof info?.last_deployed === "string" ? info.last_deployed : void 0,
    description: typeof info?.description === "string" ? info.description.slice(0, 240) : void 0,
    chart,
    appVersion: typeof chartMeta?.appVersion === "string" ? chartMeta.appVersion : void 0,
    manifest,
    notes,
    valuesYaml,
    secretName
  };
}

// src/worker/k8s/tree-service.ts
var DEFAULT_CRD_PAGE_LIMIT = 100;
var DEFAULT_CRD_CURSOR_TTL_MS = 2 * 60 * 1e3;
var PARTIAL_SUBGROUP_CONFIGS = {
  statefulsets: {
    path: (ns) => `/apis/apps/v1/namespaces/${encodeSeg(ns)}/statefulsets`,
    nodeKind: "statefulset",
    kind: "StatefulSet",
    group: "apps",
    version: "v1",
    plural: "statefulsets",
    icon: "workload",
    expandable: true,
    namespaced: true
  },
  daemonsets: {
    path: (ns) => `/apis/apps/v1/namespaces/${encodeSeg(ns)}/daemonsets`,
    nodeKind: "daemonset",
    kind: "DaemonSet",
    group: "apps",
    version: "v1",
    plural: "daemonsets",
    icon: "workload",
    expandable: true,
    namespaced: true
  },
  jobs: {
    path: (ns) => `/apis/batch/v1/namespaces/${encodeSeg(ns)}/jobs`,
    nodeKind: "job",
    kind: "Job",
    group: "batch",
    version: "v1",
    plural: "jobs",
    icon: "workload",
    expandable: true,
    namespaced: true
  },
  cronjobs: {
    path: (ns) => `/apis/batch/v1/namespaces/${encodeSeg(ns)}/cronjobs`,
    nodeKind: "cronjob",
    kind: "CronJob",
    group: "batch",
    version: "v1",
    plural: "cronjobs",
    icon: "workload",
    expandable: false,
    namespaced: true
  },
  endpoints: {
    path: (ns) => `/api/v1/namespaces/${encodeSeg(ns)}/endpoints`,
    nodeKind: "endpoint",
    kind: "Endpoints",
    group: "",
    version: "v1",
    plural: "endpoints",
    icon: "network",
    expandable: false,
    namespaced: true
  },
  ingresses: {
    path: (ns) => `/apis/networking.k8s.io/v1/namespaces/${encodeSeg(ns)}/ingresses`,
    nodeKind: "ingress",
    kind: "Ingress",
    group: "networking.k8s.io",
    version: "v1",
    plural: "ingresses",
    icon: "network",
    expandable: false,
    namespaced: true
  },
  persistentvolumes: {
    path: () => "/api/v1/persistentvolumes",
    nodeKind: "persistentvolume",
    kind: "PersistentVolume",
    group: "",
    version: "v1",
    plural: "persistentvolumes",
    icon: "storage",
    expandable: false,
    namespaced: false
  },
  persistentvolumeclaims: {
    path: (ns) => `/api/v1/namespaces/${encodeSeg(ns)}/persistentvolumeclaims`,
    nodeKind: "persistentvolumeclaim",
    kind: "PersistentVolumeClaim",
    group: "",
    version: "v1",
    plural: "persistentvolumeclaims",
    icon: "storage",
    expandable: false,
    namespaced: true
  },
  storageclasses: {
    path: () => "/apis/storage.k8s.io/v1/storageclasses",
    nodeKind: "storageclass",
    kind: "StorageClass",
    group: "storage.k8s.io",
    version: "v1",
    plural: "storageclasses",
    icon: "storage",
    expandable: false,
    namespaced: false
  },
  configmaps: {
    path: (ns) => `/api/v1/namespaces/${encodeSeg(ns)}/configmaps`,
    nodeKind: "configmap",
    kind: "ConfigMap",
    group: "",
    version: "v1",
    plural: "configmaps",
    icon: "config",
    expandable: true,
    namespaced: true
  },
  secrets: {
    path: (ns) => `/api/v1/namespaces/${encodeSeg(ns)}/secrets`,
    nodeKind: "secret",
    kind: "Secret",
    group: "",
    version: "v1",
    plural: "secrets",
    icon: "secret",
    expandable: true,
    namespaced: true
  }
};
var ClustersTreeService = class {
  transport;
  coordinator;
  crdPageLimit;
  crdCursorTtlMs;
  maxIpcResponseBytes;
  now;
  constructor(options) {
    this.transport = options.transport;
    this.coordinator = options.coordinator;
    this.crdPageLimit = options.crdPageLimit ?? DEFAULT_CRD_PAGE_LIMIT;
    this.crdCursorTtlMs = options.crdCursorTtlMs ?? DEFAULT_CRD_CURSOR_TTL_MS;
    this.maxIpcResponseBytes = options.maxIpcResponseBytes ?? MAX_RESPONSE_BYTES;
    this.now = options.now ?? (() => Date.now());
  }
  buildRootContextNodes(snapshot) {
    const nodes = [];
    for (const ctx of snapshot.contexts.values()) {
      const cluster = snapshot.clusters.get(ctx.cluster);
      const isCurrent = snapshot.activeContext === ctx.name;
      const isMinikube = isMinikubeContext(ctx.name, ctx.cluster, cluster?.server);
      const effectiveNs = (isCurrent ? snapshot.activeNamespace : void 0) ?? ctx.namespace ?? "default";
      const baseActions = isCurrent ? ["refresh-branch", "cluster-info", "dashboard", "show-events", "follow-events", "explain"] : ["useContext"];
      if (isMinikube) {
        baseActions.push("minikubeStatus", "minikubeStart", "minikubeStop");
      }
      baseActions.push("deleteContext", "copy-name", "show-info");
      nodes.push({
        id: `context:${ctx.name}`,
        kind: "context",
        label: ctx.name,
        copyValue: ctx.name,
        description: isCurrent ? effectiveNs : void 0,
        tooltip: cluster?.server ? `${ctx.name}
${cluster.server}
Namespace: ${effectiveNs}` : `${ctx.name}
Namespace: ${effectiveNs}`,
        icon: "cluster",
        tone: isCurrent ? "ready" : "muted",
        expandable: isCurrent,
        expanded: isCurrent,
        context: ctx.name,
        namespace: effectiveNs,
        resource: { kind: "Context", name: ctx.name, namespace: effectiveNs },
        actions: baseActions,
        children: isCurrent ? this.buildGroupNodes(ctx.name, effectiveNs) : void 0
      });
    }
    return nodes;
  }
  buildGroupNodes(contextName, namespace) {
    const watchableGroups = /* @__PURE__ */ new Set(["namespaces", "nodes", "custom-resources"]);
    return EXPLORER_GROUP_SPECS.map((spec) => ({
      id: `${contextName}:group:${spec.key}`,
      kind: "group",
      label: spec.label,
      copyValue: spec.label,
      icon: spec.icon,
      expandable: true,
      expanded: false,
      context: contextName,
      namespace,
      resource: { groupKey: spec.key, name: spec.label },
      actions: watchableGroups.has(spec.key) ? ["refresh-branch", "get", "add-watch", "show-info"] : ["refresh-branch", "show-info"]
    }));
  }
  getNodeInfo(snapshot, req) {
    return buildNodeInfoSummary(snapshot, req);
  }
  async getChildren(snapshot, req, signal) {
    const contextName = req.context;
    const ctxConfig = snapshot.contexts.get(contextName);
    if (!ctxConfig) {
      throw new K8sTransportError("NOT_FOUND", `Context "${contextName}" was not found.`);
    }
    if (snapshot.activeContext !== contextName) {
      throw new K8sTransportError(
        "FORBIDDEN",
        `Context "${contextName}" is inactive. Switch to it before expanding cluster branches.`
      );
    }
    const activeNs = req.namespace ?? snapshot.activeNamespace ?? ctxConfig.namespace ?? "default";
    const rawResponse = await this.resolveChildren(snapshot, req, contextName, activeNs, signal);
    return fitTreeResponseToIpcBudget(rawResponse, this.maxIpcResponseBytes);
  }
  get crdDeps() {
    return {
      transport: this.transport,
      coordinator: this.coordinator,
      crdPageLimit: this.crdPageLimit,
      crdCursorTtlMs: this.crdCursorTtlMs,
      now: this.now
    };
  }
  async resolveChildren(snapshot, req, contextName, activeNs, signal) {
    const fetchedAt = this.now();
    const force = Boolean(req.forceRefresh);
    switch (req.nodeKind) {
      case "context":
        return { nodes: this.buildGroupNodes(contextName, activeNs), fetchedAt };
      case "group": {
        const groupKey = req.resource?.groupKey ?? this.extractKey(req.nodeId, ":group:");
        return this.resolveGroup(snapshot, contextName, activeNs, groupKey, force, signal);
      }
      case "subgroup": {
        const subKey = req.resource?.subgroupKey ?? this.extractKey(req.nodeId, ":subgroup:");
        return this.resolveSubgroup(snapshot, contextName, activeNs, subKey, force, signal);
      }
      case "node":
        return req.resource?.name ? this.listPodsForNode(snapshot, contextName, req.resource.name, force, signal) : { nodes: [], fetchedAt };
      case "deployment":
      case "statefulset":
      case "daemonset":
      case "job":
      case "service":
        return this.listPodsForOwner(
          snapshot,
          contextName,
          req.namespace ?? activeNs,
          req.nodeKind,
          req.resource,
          force,
          signal
        );
      case "pod":
        return this.resolvePodInfo(snapshot, contextName, req.namespace ?? activeNs, req.resource, force, signal);
      case "configmap":
        return this.listDataKeys(snapshot, contextName, req.namespace ?? activeNs, req.resource?.name ?? "", "configmap", force, signal);
      case "secret":
        return this.listDataKeys(snapshot, contextName, req.namespace ?? activeNs, req.resource?.name ?? "", "secret", force, signal);
      case "crd":
        return listCrdInstances(this.crdDeps, snapshot, contextName, activeNs, req.resource, void 0, force, signal);
      case "load-more":
        if (!req.cursor) {
          throw new K8sTransportError("INVALID_PARAMS", "Missing pagination cursor for Load more.");
        }
        return listCrdInstances(
          this.crdDeps,
          snapshot,
          contextName,
          activeNs,
          req.resource,
          req.cursor,
          true,
          signal
        );
      case "helm-release":
        return this.listHelmRevisions(
          snapshot,
          contextName,
          req.namespace ?? activeNs,
          req.resource?.release ?? req.resource?.name ?? "",
          force,
          signal
        );
      default:
        return { nodes: [], fetchedAt };
    }
  }
  extractKey(nodeId, marker) {
    const idx = nodeId.indexOf(marker);
    return idx === -1 ? void 0 : nodeId.slice(idx + marker.length);
  }
  makeSubgroupNodes(contextName, namespace, specs) {
    return specs.map((sub) => ({
      id: `${contextName}:subgroup:${sub.key}`,
      kind: "subgroup",
      label: sub.label,
      copyValue: sub.label,
      icon: sub.icon,
      expandable: true,
      expanded: false,
      context: contextName,
      namespace,
      resource: { subgroupKey: sub.key, name: sub.label },
      actions: ["refresh-branch", "get", "add-watch", "show-info"]
    }));
  }
  async resolveGroup(snapshot, contextName, activeNs, groupKey, forceRefresh, signal) {
    const fetchedAt = this.now();
    switch (groupKey) {
      case "namespaces":
        return this.listNamespaces(snapshot, contextName, activeNs, forceRefresh, signal);
      case "nodes":
        return this.listNodes(snapshot, contextName, forceRefresh, signal);
      case "workloads":
        return { nodes: this.makeSubgroupNodes(contextName, activeNs, WORKLOAD_SUBGROUPS), fetchedAt };
      case "network":
        return { nodes: this.makeSubgroupNodes(contextName, activeNs, NETWORK_SUBGROUPS), fetchedAt };
      case "storage":
        return { nodes: this.makeSubgroupNodes(contextName, activeNs, STORAGE_SUBGROUPS), fetchedAt };
      case "configuration":
        return { nodes: this.makeSubgroupNodes(contextName, activeNs, CONFIGURATION_SUBGROUPS), fetchedAt };
      case "custom-resources":
        return listCrdDefinitions(this.crdDeps, snapshot, contextName, activeNs, forceRefresh, signal);
      case "helm-releases":
        return this.listHelmReleases(snapshot, contextName, activeNs, forceRefresh, signal);
      default:
        throw new K8sTransportError("INVALID_PARAMS", `Unknown explorer group "${String(groupKey)}".`);
    }
  }
  async resolveSubgroup(snapshot, contextName, activeNs, subgroupKey, forceRefresh, signal) {
    if (subgroupKey === "deployments") {
      return this.listDeployments(snapshot, contextName, activeNs, forceRefresh, signal);
    }
    if (subgroupKey === "pods") {
      return this.listPods(snapshot, contextName, activeNs, void 0, void 0, forceRefresh, signal);
    }
    if (subgroupKey === "services") {
      return this.listServices(snapshot, contextName, activeNs, forceRefresh, signal);
    }
    const partialCfg = subgroupKey ? PARTIAL_SUBGROUP_CONFIGS[subgroupKey] : void 0;
    if (!partialCfg) {
      throw new K8sTransportError("INVALID_PARAMS", `Unknown subgroup "${String(subgroupKey)}".`);
    }
    return this.listPartialBuiltIn(
      snapshot,
      contextName,
      partialCfg.namespaced ? activeNs : void 0,
      partialCfg,
      forceRefresh,
      signal
    );
  }
  async listNamespaces(snapshot, contextName, activeNs, forceRefresh, signal) {
    const scopeKey = `${snapshot.identityEpoch}:${contextName}:namespaces`;
    const { value: list } = await this.coordinator.execute(
      { cacheKey: scopeKey, scopeKey, forceRefresh, signal },
      async () => (await this.transport.requestJson(snapshot, contextName, {
        path: "/api/v1/namespaces",
        preferPartialMetadata: true,
        signal
      })).data
    );
    const items = sortByName(list.items ?? [], (item) => getMetadata(item).name ?? "");
    const nodes = items.map((item) => {
      const meta = getMetadata(item);
      const name = meta.name;
      if (!name) return null;
      const isActive = name === activeNs;
      return {
        id: `${contextName}:namespace:${name}`,
        kind: "namespace",
        label: isActive ? `* ${name}` : name,
        copyValue: name,
        tooltip: isActive ? `${name} (current namespace)` : name,
        icon: "namespace",
        tone: isActive ? "ready" : "neutral",
        expandable: false,
        context: contextName,
        namespace: name,
        resource: {
          group: "",
          version: "v1",
          kind: "Namespace",
          plural: "namespaces",
          name,
          uid: meta.uid,
          resourceVersion: meta.resourceVersion,
          creationTimestamp: meta.creationTimestamp,
          namespaced: false
        },
        actions: isActive ? ["load", "diff", "apply", "get", "describe", "show-events", "follow-events", "add-watch", "explain", "deleteNamespace", "copy-name", "show-info"] : ["useNamespace", "load", "diff", "apply", "get", "describe", "show-events", "follow-events", "add-watch", "explain", "deleteNamespace", "copy-name", "show-info"]
      };
    }).filter((n) => n !== null);
    return { nodes, listResourceVersion: list.metadata?.resourceVersion, fetchedAt: this.now() };
  }
  async listNodes(snapshot, contextName, forceRefresh, signal) {
    const scopeKey = `${snapshot.identityEpoch}:${contextName}:nodes`;
    const { value: list } = await this.coordinator.execute(
      { cacheKey: scopeKey, scopeKey, forceRefresh, signal },
      async () => (await this.transport.requestJson(snapshot, contextName, {
        path: "/api/v1/nodes",
        preferPartialMetadata: true,
        signal
      })).data
    );
    const items = sortByName(list.items ?? [], (item) => getMetadata(item).name ?? "");
    const nodes = items.map((item) => {
      const meta = getMetadata(item);
      const name = meta.name;
      if (!name) return null;
      return {
        id: `${contextName}:node:${name}`,
        kind: "node",
        label: name,
        copyValue: name,
        tooltip: `Node ${name}`,
        icon: "node",
        tone: "neutral",
        expandable: true,
        context: contextName,
        resource: {
          group: "",
          version: "v1",
          kind: "Node",
          plural: "nodes",
          name,
          nodeName: name,
          uid: meta.uid,
          resourceVersion: meta.resourceVersion,
          creationTimestamp: meta.creationTimestamp,
          namespaced: false
        },
        actions: ["refresh-branch", "load", "diff", "apply", "get", "describe", "show-events", "add-watch", "explain", "delete", "deleteNow", "copy-name", "show-info"]
      };
    }).filter((n) => n !== null);
    return { nodes, listResourceVersion: list.metadata?.resourceVersion, fetchedAt: this.now() };
  }
  async listPartialBuiltIn(snapshot, contextName, namespace, cfg, forceRefresh, signal) {
    const scopeKey = `${snapshot.identityEpoch}:${contextName}:${cfg.plural}:${namespace ?? "_cluster"}`;
    const { value: list } = await this.coordinator.execute(
      { cacheKey: scopeKey, scopeKey, forceRefresh, signal },
      async () => (await this.transport.requestJson(snapshot, contextName, {
        path: cfg.path(namespace),
        preferPartialMetadata: true,
        signal
      })).data
    );
    const items = sortByName(list.items ?? [], (item) => getMetadata(item).name ?? "");
    const supportsLogs = cfg.nodeKind === "statefulset" || cfg.nodeKind === "daemonset" || cfg.nodeKind === "job";
    const supportsScale = cfg.nodeKind === "statefulset" || cfg.nodeKind === "job";
    const supportsCronRun = cfg.nodeKind === "cronjob";
    const supportsAddKey = cfg.nodeKind === "configmap" || cfg.nodeKind === "secret";
    const actions = [];
    if (cfg.expandable) actions.push("refresh-branch");
    actions.push("load", "diff", "apply", "get", "describe");
    if (supportsLogs) actions.push("logs");
    if (supportsScale) actions.push("scale");
    if (supportsCronRun) actions.push("runCronJobNow");
    if (supportsAddKey) actions.push("addKey");
    actions.push("show-events", "add-watch", "explain", "delete", "deleteNow", "copy-name", "show-info");
    const nodes = items.map((item) => {
      const meta = getMetadata(item);
      const name = meta.name;
      if (!name) return null;
      const itemNs = meta.namespace ?? namespace;
      return {
        id: `${contextName}:${cfg.nodeKind}:${itemNs ?? "_cluster"}:${name}`,
        kind: cfg.nodeKind,
        label: name,
        copyValue: name,
        tooltip: itemNs ? `${cfg.kind} ${itemNs}/${name}` : `${cfg.kind} ${name}`,
        icon: cfg.icon,
        tone: "neutral",
        expandable: cfg.expandable,
        context: contextName,
        namespace: itemNs,
        resource: {
          group: cfg.group,
          version: cfg.version,
          kind: cfg.kind,
          plural: cfg.plural,
          name,
          namespace: itemNs,
          uid: meta.uid,
          resourceVersion: meta.resourceVersion,
          creationTimestamp: meta.creationTimestamp,
          namespaced: cfg.namespaced
        },
        actions
      };
    }).filter((n) => n !== null);
    return { nodes, listResourceVersion: list.metadata?.resourceVersion, fetchedAt: this.now() };
  }
  async listDeployments(snapshot, contextName, namespace, forceRefresh, signal) {
    const scopeKey = `${snapshot.identityEpoch}:${contextName}:deployments:${namespace}`;
    const { value: list } = await this.coordinator.execute(
      { cacheKey: scopeKey, scopeKey, forceRefresh, signal },
      async () => (await this.transport.requestJson(snapshot, contextName, {
        path: `/apis/apps/v1/namespaces/${encodeSeg(namespace)}/deployments`,
        preferPartialMetadata: false,
        signal
      })).data
    );
    const items = sortByName(list.items ?? [], (item) => getMetadata(item).name ?? "");
    const nodes = items.map((item) => {
      if (!isRecord2(item)) return null;
      const meta = getMetadata(item);
      const name = meta.name;
      if (!name) return null;
      const itemNs = meta.namespace ?? namespace;
      const spec = isRecord2(item.spec) ? item.spec : {};
      const depStatus = deriveDeploymentStatus(item);
      const sel = buildControllerLabelSelector(spec.selector);
      return {
        id: `${contextName}:deployment:${itemNs}:${name}`,
        kind: "deployment",
        label: name,
        copyValue: name,
        description: depStatus.description,
        tooltip: `Deployment ${itemNs}/${name}
Ready: ${depStatus.ready}/${depStatus.desired}`,
        icon: depStatus.icon,
        tone: depStatus.tone,
        expandable: true,
        context: contextName,
        namespace: itemNs,
        resource: {
          group: "apps",
          version: "v1",
          kind: "Deployment",
          plural: "deployments",
          name,
          namespace: itemNs,
          uid: meta.uid,
          resourceVersion: meta.resourceVersion,
          creationTimestamp: meta.creationTimestamp,
          namespaced: true,
          replicas: depStatus.description,
          selector: sel.valid ? sel.selector : void 0,
          selectorError: sel.valid ? void 0 : sel.reason
        },
        actions: ["refresh-branch", "load", "diff", "apply", "get", "describe", "logs", "portForward", "scale", "expose", "show-events", "add-watch", "explain", "delete", "deleteNow", "copy-name", "show-info"]
      };
    }).filter((n) => n !== null);
    return { nodes, listResourceVersion: list.metadata?.resourceVersion, fetchedAt: this.now() };
  }
  async listServices(snapshot, contextName, namespace, forceRefresh, signal) {
    const scopeKey = `${snapshot.identityEpoch}:${contextName}:services:${namespace}`;
    const { value: list } = await this.coordinator.execute(
      { cacheKey: scopeKey, scopeKey, forceRefresh, signal },
      async () => (await this.transport.requestJson(snapshot, contextName, {
        path: `/api/v1/namespaces/${encodeSeg(namespace)}/services`,
        preferPartialMetadata: false,
        signal
      })).data
    );
    const items = sortByName(list.items ?? [], (item) => getMetadata(item).name ?? "");
    const nodes = items.map((item) => {
      if (!isRecord2(item)) return null;
      const meta = getMetadata(item);
      const name = meta.name;
      if (!name) return null;
      const itemNs = meta.namespace ?? namespace;
      const spec = isRecord2(item.spec) ? item.spec : {};
      const svcType = typeof spec.type === "string" ? spec.type : "ClusterIP";
      const clusterIp = typeof spec.clusterIP === "string" ? spec.clusterIP : "";
      const ports = formatServicePorts(spec);
      const sel = buildServiceLabelSelector(spec.selector);
      return {
        id: `${contextName}:service:${itemNs}:${name}`,
        kind: "service",
        label: name,
        copyValue: name,
        description: ports ? `${svcType} \xB7 ${ports}` : svcType,
        tooltip: `Service ${itemNs}/${name}
Type: ${svcType}${clusterIp ? `
ClusterIP: ${clusterIp}` : ""}${ports ? `
Ports: ${ports}` : ""}`,
        icon: "service",
        tone: "neutral",
        expandable: true,
        context: contextName,
        namespace: itemNs,
        resource: {
          group: "",
          version: "v1",
          kind: "Service",
          plural: "services",
          name,
          namespace: itemNs,
          uid: meta.uid,
          resourceVersion: meta.resourceVersion,
          creationTimestamp: meta.creationTimestamp,
          namespaced: true,
          serviceType: svcType,
          clusterIp,
          ports,
          selector: sel.valid ? sel.selector : void 0,
          selectorError: sel.valid ? void 0 : sel.reason
        },
        actions: ["refresh-branch", "load", "diff", "apply", "get", "describe", "logs", "portForward", "expose", "show-events", "add-watch", "explain", "delete", "deleteNow", "copy-name", "show-info"]
      };
    }).filter((n) => n !== null);
    return { nodes, listResourceVersion: list.metadata?.resourceVersion, fetchedAt: this.now() };
  }
  async listPodsForNode(snapshot, contextName, nodeName, forceRefresh, signal) {
    const scopeKey = `${snapshot.identityEpoch}:${contextName}:node-pods:${nodeName}`;
    const { value: list } = await this.coordinator.execute(
      { cacheKey: scopeKey, scopeKey, forceRefresh, signal },
      async () => (await this.transport.requestJson(snapshot, contextName, {
        path: "/api/v1/pods",
        query: { fieldSelector: formatNodeFieldSelector(nodeName) },
        preferPartialMetadata: false,
        signal
      })).data
    );
    return {
      nodes: mapPodsToNodes(contextName, list.items ?? [], `node:${nodeName}`, true),
      listResourceVersion: list.metadata?.resourceVersion,
      fetchedAt: this.now()
    };
  }
  async listPodsForOwner(snapshot, contextName, namespace, ownerKind, resource, forceRefresh, signal) {
    const ownerName = resource?.name ?? "";
    if (!ownerName) return { nodes: [], fetchedAt: this.now() };
    let selector = forceRefresh ? void 0 : resource?.selector;
    let selectorError = forceRefresh ? void 0 : resource?.selectorError;
    if (!selector && !selectorError) {
      const ns = encodeSeg(namespace);
      const n = encodeSeg(ownerName);
      const pathMap = {
        deployment: `/apis/apps/v1/namespaces/${ns}/deployments/${n}`,
        statefulset: `/apis/apps/v1/namespaces/${ns}/statefulsets/${n}`,
        daemonset: `/apis/apps/v1/namespaces/${ns}/daemonsets/${n}`,
        job: `/apis/batch/v1/namespaces/${ns}/jobs/${n}`,
        service: `/api/v1/namespaces/${ns}/services/${n}`
      };
      const cacheKey = `${snapshot.identityEpoch}:${contextName}:owner:${ownerKind}:${namespace}:${ownerName}`;
      const { value: obj } = await this.coordinator.execute(
        { cacheKey, scopeKey: cacheKey, forceRefresh, signal },
        async () => (await this.transport.requestJson(snapshot, contextName, {
          path: pathMap[ownerKind],
          preferPartialMetadata: false,
          signal
        })).data
      );
      const spec = isRecord2(obj.spec) ? obj.spec : {};
      const built = ownerKind === "service" ? buildServiceLabelSelector(spec.selector) : buildControllerLabelSelector(spec.selector);
      if (built.valid) selector = built.selector;
      else selectorError = built.reason;
    }
    if (!selector || selectorError) {
      return {
        nodes: [],
        warning: selectorError ?? "Selector is invalid or empty; refusing to list all Pods.",
        fetchedAt: this.now()
      };
    }
    return this.listPods(
      snapshot,
      contextName,
      namespace,
      selector,
      `${ownerKind}:${ownerName}`,
      forceRefresh,
      signal
    );
  }
  async listPods(snapshot, contextName, namespace, labelSelector, idPrefix, forceRefresh, signal) {
    const scopeKey = `${snapshot.identityEpoch}:${contextName}:pods:${namespace}`;
    const cacheKey = labelSelector ? `${scopeKey}:sel:${labelSelector}` : scopeKey;
    const { value: list } = await this.coordinator.execute(
      { cacheKey, scopeKey, forceRefresh, signal },
      async () => (await this.transport.requestJson(snapshot, contextName, {
        path: `/api/v1/namespaces/${encodeSeg(namespace)}/pods`,
        query: labelSelector ? { labelSelector } : void 0,
        preferPartialMetadata: false,
        signal
      })).data
    );
    return {
      nodes: mapPodsToNodes(contextName, list.items ?? [], idPrefix ?? "pods", false),
      listResourceVersion: list.metadata?.resourceVersion,
      fetchedAt: this.now()
    };
  }
  async resolvePodInfo(snapshot, contextName, namespace, resource, forceRefresh, signal) {
    const podName = resource?.name ?? "";
    let status = resource?.podStatus;
    let readyText = resource?.podReady;
    let podIp = resource?.podIp ?? "";
    let tone = "neutral";
    let icon = "info";
    if (forceRefresh || !status || readyText === void 0) {
      if (podName) {
        const cacheKey = `${snapshot.identityEpoch}:${contextName}:pod:${namespace}:${podName}`;
        const { value: pod } = await this.coordinator.execute(
          { cacheKey, scopeKey: cacheKey, forceRefresh, signal },
          async () => (await this.transport.requestJson(snapshot, contextName, {
            path: `/api/v1/namespaces/${encodeSeg(namespace)}/pods/${encodeSeg(podName)}`,
            preferPartialMetadata: false,
            signal
          })).data
        );
        const derived = derivePodStatus(pod);
        status = derived.status;
        readyText = `${derived.readyCount}/${derived.totalCount}`;
        podIp = derived.podIp;
        tone = derived.tone;
        icon = derived.icon;
      }
    } else {
      const lower = status.toLowerCase();
      if (lower === "running" || lower === "succeeded") {
        tone = "ready";
        icon = "status-ready";
      } else if (lower === "pending" || lower === "containercreating" || lower === "podinitializing") {
        tone = "progressing";
        icon = "status-progressing";
      } else if (lower === "terminating") {
        tone = "warning";
        icon = "status-warning";
      } else {
        tone = "error";
        icon = "status-error";
      }
    }
    return {
      nodes: buildPodInfoLeaves(
        contextName,
        namespace,
        podName,
        resource,
        status ?? "Unknown",
        readyText ?? "0/0",
        podIp,
        tone,
        icon
      ),
      fetchedAt: this.now()
    };
  }
  async listDataKeys(snapshot, contextName, namespace, name, kind, forceRefresh, signal) {
    if (!name) return { nodes: [], fetchedAt: this.now() };
    const plural = kind === "secret" ? "secrets" : "configmaps";
    const displayKind = kind === "secret" ? "Secret" : "ConfigMap";
    const cacheKey = `${snapshot.identityEpoch}:${contextName}:${kind}-keys:${namespace}:${name}`;
    const { value: keyMeta } = await this.coordinator.execute(
      { cacheKey, scopeKey: `${snapshot.identityEpoch}:${contextName}:${plural}:${namespace}`, forceRefresh, signal },
      async () => {
        const res = await this.transport.requestJson(snapshot, contextName, {
          path: `/api/v1/namespaces/${encodeSeg(namespace)}/${plural}/${encodeSeg(name)}`,
          preferPartialMetadata: false,
          signal
        });
        return {
          keys: kind === "secret" ? extractSecretKeyNames(res.data) : extractConfigMapKeyNames(res.data),
          uid: getMetadata(res.data).uid
        };
      }
    );
    const nodes = keyMeta.keys.map((key) => ({
      id: `${contextName}:${kind}-key:${namespace}:${name}:${key}`,
      kind: "data-key",
      label: key,
      copyValue: key,
      tooltip: kind === "secret" ? `Secret ${namespace}/${name} key "${key}" (values hidden in tree)` : `ConfigMap ${namespace}/${name} key "${key}"`,
      icon: kind === "secret" ? "secret" : "file",
      tone: "neutral",
      expandable: false,
      context: contextName,
      namespace,
      resource: { kind: displayKind, name, namespace, key, uid: keyMeta.uid },
      actions: ["load-config-key", "deleteKey", "copy-name", "show-info"]
    }));
    return { nodes, fetchedAt: this.now() };
  }
  async fetchHelmGroups(snapshot, contextName, namespace, forceRefresh, signal) {
    const scopeKey = `${snapshot.identityEpoch}:${contextName}:helm-releases:${namespace}`;
    const { value } = await this.coordinator.execute(
      { cacheKey: scopeKey, scopeKey, forceRefresh, signal },
      async () => {
        const res = await this.transport.requestJson(snapshot, contextName, {
          path: `/api/v1/namespaces/${encodeSeg(namespace)}/secrets`,
          query: { labelSelector: "owner=helm" },
          preferPartialMetadata: false,
          signal
        });
        return groupHelmReleaseSecrets(res.data.items ?? []);
      }
    );
    return value;
  }
  async listHelmReleases(snapshot, contextName, namespace, forceRefresh, signal) {
    const groups = await this.fetchHelmGroups(snapshot, contextName, namespace, forceRefresh, signal);
    const nodes = groups.map((group) => ({
      id: `${contextName}:helm-release:${group.namespace}:${group.release}`,
      kind: "helm-release",
      label: group.release,
      copyValue: group.release,
      description: `${group.status} \xB7 rev ${group.latestRevision}`,
      tooltip: `Helm Release ${group.namespace}/${group.release}
Status: ${group.status}
Latest Revision: ${group.latestRevision}${group.chart ? `
Chart: ${group.chart}` : ""}`,
      icon: "helm",
      tone: group.tone,
      expandable: true,
      context: contextName,
      namespace: group.namespace,
      resource: {
        kind: "HelmRelease",
        name: group.release,
        release: group.release,
        namespace: group.namespace,
        revision: group.latestRevision,
        status: group.status,
        chart: group.chart,
        appVersion: group.appVersion,
        updated: group.updated
      },
      actions: ["refresh-branch", "helmGet", "helmRollback", "helmUninstall", "copy-name", "show-info"]
    }));
    return { nodes, fetchedAt: this.now() };
  }
  async listHelmRevisions(snapshot, contextName, namespace, releaseName, forceRefresh, signal) {
    if (!releaseName) return { nodes: [], fetchedAt: this.now() };
    const groups = await this.fetchHelmGroups(snapshot, contextName, namespace, forceRefresh, signal);
    const match = groups.find((g) => g.release === releaseName);
    if (!match) return { nodes: [], fetchedAt: this.now() };
    const nowMs = this.now();
    const nodes = match.revisions.map((rev) => {
      const relTime = formatRelativeTime(rev.updated, nowMs);
      return {
        id: `${contextName}:helm-revision:${rev.namespace}:${rev.release}:${rev.revision}`,
        kind: "helm-revision",
        label: `Revision ${rev.revision}`,
        copyValue: String(rev.revision),
        description: relTime ? `${rev.status} \xB7 ${relTime}` : rev.status,
        tooltip: `Release: ${rev.release}
Revision: ${rev.revision}
Status: ${rev.status}${rev.chart ? `
Chart: ${rev.chart}` : ""}${rev.updated ? `
Updated: ${rev.updated}` : ""}`,
        icon: rev.status === "deployed" ? "status-ready" : rev.status === "failed" ? "status-error" : "helm",
        tone: mapHelmStatusToTone(rev.status),
        expandable: false,
        context: contextName,
        namespace: rev.namespace,
        resource: {
          kind: "HelmRevision",
          name: `${rev.release}-r${rev.revision}`,
          release: rev.release,
          namespace: rev.namespace,
          revision: rev.revision,
          status: rev.status,
          chart: rev.chart,
          appVersion: rev.appVersion,
          updated: rev.updated
        },
        actions: ["helmGet", "helmRollback", "copy-name", "show-info"]
      };
    });
    return { nodes, fetchedAt: nowMs };
  }
};

// src/worker/k8s/watch-manager.ts
import { randomUUID as randomUUID2 } from "node:crypto";
var MAX_ACTIVE_WATCHES = 8;
var DEFAULT_BASE_BACKOFF_MS = 500;
var DEFAULT_MAX_BACKOFF_MS = 15e3;
var DEFAULT_MAX_RECONNECT_ATTEMPTS = 6;
var DEFAULT_NOTIFY_COOLDOWN_MS = 3e4;
var MAX_WATCH_LINE_BYTES = 256 * 1024;
var WatchStreamManager = class {
  transport;
  emitStream;
  notifyWorkloadFailure;
  isWatchEnabled;
  isNotifyOnWorkloadFailure;
  batchIntervalMs;
  maxPushBatchBytes;
  maxActiveWatches;
  baseBackoffMs;
  maxBackoffMs;
  maxReconnectAttempts;
  notifyCooldownMs;
  now;
  watches = /* @__PURE__ */ new Map();
  notifiedAtByUid = /* @__PURE__ */ new Map();
  constructor(options) {
    this.transport = options.transport;
    this.emitStream = options.emitStream;
    this.notifyWorkloadFailure = options.notifyWorkloadFailure;
    this.isWatchEnabled = options.isWatchEnabled ?? (() => true);
    this.isNotifyOnWorkloadFailure = options.isNotifyOnWorkloadFailure ?? (() => false);
    this.batchIntervalMs = options.batchIntervalMs ?? PUSH_BATCH_INTERVAL_MS;
    this.maxPushBatchBytes = options.maxPushBatchBytes ?? MAX_PUSH_BATCH_BYTES;
    this.maxActiveWatches = options.maxActiveWatches ?? MAX_ACTIVE_WATCHES;
    this.baseBackoffMs = options.baseBackoffMs ?? DEFAULT_BASE_BACKOFF_MS;
    this.maxBackoffMs = options.maxBackoffMs ?? DEFAULT_MAX_BACKOFF_MS;
    this.maxReconnectAttempts = options.maxReconnectAttempts ?? DEFAULT_MAX_RECONNECT_ATTEMPTS;
    this.notifyCooldownMs = options.notifyCooldownMs ?? DEFAULT_NOTIFY_COOLDOWN_MS;
    this.now = options.now ?? (() => Date.now());
  }
  activeCount() {
    let count = 0;
    for (const w of this.watches.values()) {
      if (!w.stopped) count += 1;
    }
    return count;
  }
  /**
   * `Show Events` (`extension.vsKubernetesShowEvents`): lists namespace or object-scoped Events
   * preserving counts, timestamps, ordering, and `listResourceVersion`.
   */
  async listEvents(snapshot, params, signal) {
    const ns = params.namespace?.trim() || void 0;
    const path9 = ns ? `/api/v1/namespaces/${encodeSeg(ns)}/events` : "/api/v1/events";
    const query = {};
    if (params.involvedObjectName) {
      query.fieldSelector = `involvedObject.name=${params.involvedObjectName}`;
    }
    const resp = await this.transport.requestJson(snapshot, params.context, {
      path: path9,
      query,
      preferPartialMetadata: false,
      signal
    });
    let events = (resp.data.items ?? []).filter(isRecord2).map((item) => normalizeK8sEvent(item));
    if (params.involvedObjectUid) {
      events = events.filter(
        (ev) => !ev.involvedUid || ev.involvedUid === params.involvedObjectUid
      );
    }
    events = sortEventsDescending(events);
    const result = {
      context: params.context,
      namespace: ns,
      events,
      listResourceVersion: resp.data.metadata?.resourceVersion,
      expired: false,
      fetchedAt: this.now()
    };
    return this.fitEventsToBudget(result);
  }
  buildTargetKey(identityEpoch, context, targetKind, watchPath, fieldSelector) {
    return `${identityEpoch}:${context}:${targetKind}:${watchPath}:${fieldSelector ?? ""}`;
  }
  /**
   * `Follow Events` (`extension.vsKubernetesFollowEvents`): starts a live Watch stream on Events
   * from a valid list `resourceVersion`.
   */
  async followEvents(snapshot, params, signal) {
    const ns = params.namespace?.trim() || void 0;
    const path9 = ns ? `/api/v1/namespaces/${encodeSeg(ns)}/events` : "/api/v1/events";
    const targetKey = this.buildTargetKey(snapshot.identityEpoch, params.context, "events", path9);
    for (const existing of this.watches.values()) {
      if (!existing.stopped && existing.targetKey === targetKey) {
        return { watchId: existing.watchId, resourceVersion: existing.resourceVersion };
      }
    }
    const watch = await this.addWatch(
      snapshot,
      {
        context: params.context,
        targetKind: "events",
        label: ns ? `Events (${ns})` : "Events (Cluster)",
        namespace: ns,
        resource: { group: "", version: "v1", plural: "events", kind: "Event", namespaced: Boolean(ns), namespace: ns },
        resourceVersion: params.resourceVersion
      },
      signal
    );
    return {
      watchId: watch.watchId,
      resourceVersion: watch.resourceVersion
    };
  }
  /**
   * `Add Watch` (`extension.vsKubernetesAddWatch`): starts a scoped branch, single-object,
   * or events watch from a valid list `resourceVersion`.
   */
  async addWatch(snapshot, params, signal) {
    if (!this.isWatchEnabled()) {
      throw new K8sTransportError(
        "FORBIDDEN",
        "Live Watch streams are disabled in plugin settings (enableWatchStream = false)."
      );
    }
    if (this.activeCount() >= this.maxActiveWatches) {
      throw new K8sTransportError(
        "CONFLICT",
        `Maximum of ${this.maxActiveWatches} active watches reached. Delete an existing watch first.`
      );
    }
    let watchPath;
    let fieldSelector;
    let resolvedNs = params.namespace;
    if (params.targetKind === "events") {
      watchPath = params.namespace ? `/api/v1/namespaces/${encodeSeg(params.namespace)}/events` : "/api/v1/events";
    } else {
      const activeNs = params.namespace ?? params.resource?.namespace ?? snapshot.activeNamespace ?? snapshot.contexts.get(params.context)?.namespace ?? "default";
      const target = buildListPathForTarget({
        resource: params.resource,
        nodeKind: params.nodeKind,
        namespace: activeNs
      });
      watchPath = target.path;
      fieldSelector = params.targetKind === "object" ? target.fieldSelector : void 0;
      resolvedNs = target.namespace;
    }
    const targetKey = this.buildTargetKey(
      snapshot.identityEpoch,
      params.context,
      params.targetKind,
      watchPath,
      fieldSelector
    );
    for (const existing of this.watches.values()) {
      if (!existing.stopped && existing.targetKey === targetKey) {
        throw new K8sTransportError(
          "CONFLICT",
          `A watch for "${params.label}" is already active.`
        );
      }
    }
    let startRv = params.resourceVersion?.trim() || void 0;
    if (!startRv) {
      startRv = await this.fetchInitialResourceVersion(
        snapshot,
        params.context,
        watchPath,
        fieldSelector,
        signal
      );
    }
    const watchId = `watch-${randomUUID2()}`;
    const record = {
      watchId,
      targetKey,
      snapshot,
      context: params.context,
      targetKind: params.targetKind,
      label: params.label,
      namespace: resolvedNs,
      path: watchPath,
      fieldSelector,
      resource: params.resource,
      resourceVersion: startRv,
      status: "active",
      eventCount: 0,
      startedAt: this.now(),
      seq: 0,
      pending: [],
      pendingExpired: false,
      partialLine: "",
      reconnectAttempts: 0,
      stopped: false,
      lastToneByUid: /* @__PURE__ */ new Map()
    };
    this.watches.set(watchId, record);
    try {
      await this.connectWatchStream(record, signal);
    } catch (err) {
      this.watches.delete(watchId);
      throw err;
    }
    return this.toDto(record);
  }
  deleteWatch(watchId) {
    const record = this.watches.get(watchId);
    if (!record) return false;
    this.teardownWatch(record, true);
    this.watches.delete(watchId);
    return true;
  }
  listWatches(context) {
    const out = [];
    for (const record of this.watches.values()) {
      if (context && record.context !== context) continue;
      out.push(this.toDto(record));
    }
    return out.sort((a, b) => a.startedAt - b.startedAt);
  }
  stopAll(emitStopped = false) {
    for (const record of this.watches.values()) {
      this.teardownWatch(record, emitStopped);
    }
    this.watches.clear();
    this.notifiedAtByUid.clear();
  }
  toDto(record) {
    return {
      watchId: record.watchId,
      context: record.context,
      targetKind: record.targetKind,
      label: record.label,
      namespace: record.namespace,
      path: record.path,
      resource: record.resource,
      resourceVersion: record.resourceVersion,
      status: record.status,
      eventCount: record.eventCount,
      lastEventAt: record.lastEventAt,
      lastError: record.lastError,
      startedAt: record.startedAt
    };
  }
  async fetchInitialResourceVersion(snapshot, contextName, path9, fieldSelector, signal) {
    const resp = await this.transport.requestJson(snapshot, contextName, {
      path: path9,
      query: {
        ...fieldSelector ? { fieldSelector } : {},
        limit: 1
      },
      preferPartialMetadata: false,
      signal
    });
    return resp.data.metadata?.resourceVersion;
  }
  async connectWatchStream(record, signal) {
    if (record.stopped) return;
    const query = {
      watch: true,
      allowWatchBookmarks: true,
      ...record.resourceVersion ? { resourceVersion: record.resourceVersion } : {},
      ...record.fieldSelector ? { fieldSelector: record.fieldSelector } : {}
    };
    const handle = await this.transport.openStream(record.snapshot, record.context, {
      path: record.path,
      query,
      accept: "application/json",
      signal,
      detachSignalOnResolve: true
    });
    if (record.stopped) {
      handle.close();
      return;
    }
    record.handle = handle;
    record.status = "active";
    record.lastError = void 0;
    record.reconnectAttempts = 0;
    record.partialLine = "";
    const handleDisconnect = (err) => {
      if (record.stopped || record.handle !== handle) return;
      if (err) {
        record.lastError = redactErrorMessage(err, handle.secretValues);
      } else if (record.partialLine.trim().length > 0) {
        this.processWatchLine(record, record.partialLine);
        record.partialLine = "";
      }
      handle.close();
      record.handle = void 0;
      if (!record.stopped && !record.reconnectTimer) {
        this.scheduleReconnect(record, false);
      }
    };
    handle.stream.on("data", (chunk) => {
      if (record.stopped || record.handle !== handle) return;
      this.ingestWatchChunk(record, chunk);
    });
    handle.stream.once("end", () => handleDisconnect());
    handle.stream.once("close", () => handleDisconnect());
    handle.stream.once("error", (err) => handleDisconnect(err));
  }
  ingestWatchChunk(record, chunk) {
    const text = Buffer.isBuffer(chunk) ? chunk.toString("utf8") : chunk;
    const combined = record.partialLine + text;
    const lines = combined.split(/\r?\n/);
    record.partialLine = lines.pop() ?? "";
    if (Buffer.byteLength(record.partialLine, "utf8") > MAX_WATCH_LINE_BYTES) {
      record.partialLine = "";
    }
    for (const line of lines) {
      if (!line.trim()) continue;
      this.processWatchLine(record, line);
    }
  }
  processWatchLine(record, line) {
    let parsed;
    try {
      parsed = JSON.parse(line);
    } catch {
      return;
    }
    if (!isRecord2(parsed)) return;
    const frameType = typeof parsed.type === "string" ? parsed.type : "";
    const rawObj = isRecord2(parsed.object) ? parsed.object : void 0;
    if (frameType === "ERROR") {
      const code = rawObj && typeof rawObj.code === "number" ? rawObj.code : 0;
      const reason = rawObj && typeof rawObj.reason === "string" ? rawObj.reason : "";
      const message = rawObj && typeof rawObj.message === "string" ? redactText(rawObj.message) : "Watch stream error";
      if (code === 410 || reason === "Expired") {
        record.status = "expired";
        record.lastError = message;
        record.pendingExpired = true;
        this.queueDelta(record, {
          type: "RESYNC",
          summary: "Watch resourceVersion expired (410 Gone); resyncing...",
          timestamp: this.now()
        });
        record.handle?.close();
        record.handle = void 0;
        this.scheduleReconnect(record, true);
        return;
      }
      record.lastError = message;
      this.queueDelta(record, {
        type: "ERROR",
        summary: message,
        timestamp: this.now()
      });
      return;
    }
    if (!rawObj) return;
    const safeObj = sanitizeKubernetesObject(rawObj);
    const meta = getMetadata(safeObj);
    if (meta.resourceVersion) {
      record.resourceVersion = meta.resourceVersion;
    }
    if (frameType === "BOOKMARK") {
      return;
    }
    if (frameType !== "ADDED" && frameType !== "MODIFIED" && frameType !== "DELETED") {
      return;
    }
    const nowMs = this.now();
    record.eventCount += 1;
    record.lastEventAt = nowMs;
    if (record.targetKind === "events") {
      const ev = normalizeK8sEvent(safeObj);
      this.queueDelta(record, {
        type: frameType,
        name: ev.name,
        namespace: ev.namespace,
        kind: "Event",
        uid: ev.uid,
        resourceVersion: ev.resourceVersion,
        status: ev.type,
        summary: `${ev.reason}: ${ev.message}`,
        timestamp: nowMs,
        event: ev
      });
      return;
    }
    const kind = typeof safeObj.kind === "string" && safeObj.kind ? safeObj.kind : record.resource?.kind ?? "Resource";
    let derivedStatus;
    let derivedTone;
    if (kind === "Pod") {
      const podInfo = derivePodStatus(safeObj);
      derivedStatus = `${podInfo.status} (${podInfo.readyCount}/${podInfo.totalCount})`;
      derivedTone = podInfo.tone;
      this.maybeNotifyFailure(record, {
        uid: meta.uid ?? `${meta.namespace ?? ""}/${meta.name ?? ""}`,
        kind,
        name: meta.name ?? "",
        namespace: meta.namespace,
        tone: podInfo.tone,
        status: podInfo.status
      });
    } else if (kind === "Deployment") {
      const depInfo = deriveDeploymentStatus(safeObj);
      derivedStatus = depInfo.description;
      derivedTone = depInfo.tone;
      this.maybeNotifyFailure(record, {
        uid: meta.uid ?? `${meta.namespace ?? ""}/${meta.name ?? ""}`,
        kind,
        name: meta.name ?? "",
        namespace: meta.namespace,
        tone: depInfo.tone,
        status: depInfo.tone === "error" ? "ReplicaFailure" : depInfo.description
      });
    }
    this.queueDelta(record, {
      type: frameType,
      name: meta.name,
      namespace: meta.namespace ?? record.namespace,
      kind,
      uid: meta.uid,
      resourceVersion: meta.resourceVersion,
      status: derivedStatus ?? derivedTone,
      summary: derivedStatus ? `${frameType} ${kind}/${meta.name ?? ""} (${derivedStatus})` : `${frameType} ${kind}/${meta.name ?? ""}`,
      timestamp: nowMs
    });
  }
  maybeNotifyFailure(record, info) {
    const prevTone = record.lastToneByUid.get(info.uid);
    record.lastToneByUid.set(info.uid, info.tone);
    if (!this.notifyWorkloadFailure || !this.isNotifyOnWorkloadFailure()) {
      return;
    }
    if (info.tone !== "error") {
      return;
    }
    if (prevTone === "error") {
      return;
    }
    const nowMs = this.now();
    const lastNotified = this.notifiedAtByUid.get(info.uid);
    if (lastNotified !== void 0 && nowMs - lastNotified < this.notifyCooldownMs) {
      return;
    }
    this.notifiedAtByUid.set(info.uid, nowMs);
    const targetLabel = info.namespace ? `${info.namespace}/${info.name}` : info.name;
    this.notifyWorkloadFailure({
      title: `Kubernetes ${info.kind} Failure`,
      body: `${targetLabel} entered ${info.status}`,
      uid: info.uid,
      kind: info.kind,
      name: info.name,
      namespace: info.namespace,
      status: info.status
    });
  }
  scheduleReconnect(record, forceResync) {
    if (record.stopped || record.reconnectTimer) return;
    record.reconnectAttempts += 1;
    if (record.reconnectAttempts > this.maxReconnectAttempts) {
      record.status = "error";
      record.lastError = record.lastError ?? `Watch stopped after ${this.maxReconnectAttempts} reconnect attempts.`;
      this.flushNow(record, true);
      return;
    }
    record.status = forceResync ? "resyncing" : "reconnecting";
    const delayMs = forceResync ? Math.min(this.baseBackoffMs, this.maxBackoffMs) : Math.min(
      this.maxBackoffMs,
      this.baseBackoffMs * Math.pow(2, Math.max(0, record.reconnectAttempts - 1))
    );
    record.reconnectTimer = setTimeout(() => {
      record.reconnectTimer = void 0;
      void this.performReconnect(record, forceResync);
    }, delayMs);
  }
  async performReconnect(record, forceResync) {
    if (record.stopped) return;
    try {
      if (forceResync || !record.resourceVersion) {
        const freshRv = await this.fetchInitialResourceVersion(
          record.snapshot,
          record.context,
          record.path,
          record.fieldSelector
        );
        if (record.stopped) return;
        record.resourceVersion = freshRv;
      }
      await this.connectWatchStream(record);
      if (!record.stopped) {
        this.emitStatusOnly(record);
      }
    } catch (err) {
      if (record.stopped) return;
      const isGone = err instanceof K8sTransportError && err.statusCode === 410;
      record.lastError = redactErrorMessage(err);
      if (isGone) {
        record.resourceVersion = void 0;
        record.pendingExpired = true;
      }
      this.scheduleReconnect(record, isGone);
    }
  }
  queueDelta(record, delta) {
    record.pending.push(delta);
    if (!record.flushTimer) {
      record.flushTimer = setTimeout(() => {
        record.flushTimer = void 0;
        this.flushNow(record, false);
      }, this.batchIntervalMs);
    }
  }
  emitStatusOnly(record) {
    record.seq += 1;
    this.emitStream({
      streamId: record.watchId,
      kind: record.targetKind === "events" ? "events" : "watch",
      seq: record.seq,
      items: [],
      status: record.status,
      resourceVersion: record.resourceVersion,
      expired: record.pendingExpired || void 0,
      done: record.stopped || record.status === "error",
      ...record.lastError ? { error: record.lastError } : {},
      identityEpoch: record.snapshot.identityEpoch
    });
    record.pendingExpired = false;
  }
  flushNow(record, forceEmit) {
    if (record.flushTimer) {
      clearTimeout(record.flushTimer);
      record.flushTimer = void 0;
    }
    if (record.pending.length === 0) {
      if (forceEmit) {
        this.emitStatusOnly(record);
      }
      return;
    }
    const batch = [];
    const maxBytes = Math.max(4096, this.maxPushBatchBytes - 1024);
    let accumulated = 0;
    while (record.pending.length > 0 && batch.length < 200) {
      const next = record.pending[0];
      const cost = Buffer.byteLength(JSON.stringify(next), "utf8") + 2;
      if (batch.length > 0 && accumulated + cost > maxBytes) {
        break;
      }
      record.pending.shift();
      batch.push(next);
      accumulated += cost;
    }
    record.seq += 1;
    const hasMore = record.pending.length > 0;
    const expired = record.pendingExpired;
    record.pendingExpired = false;
    this.emitStream({
      streamId: record.watchId,
      kind: record.targetKind === "events" ? "events" : "watch",
      seq: record.seq,
      items: batch,
      status: record.status,
      resourceVersion: record.resourceVersion,
      ...expired ? { expired: true } : {},
      done: (record.stopped || record.status === "error") && !hasMore,
      ...record.lastError && record.status === "error" ? { error: record.lastError } : {},
      identityEpoch: record.snapshot.identityEpoch
    });
    if (hasMore && !record.stopped) {
      record.flushTimer = setTimeout(() => {
        record.flushTimer = void 0;
        this.flushNow(record, false);
      }, this.batchIntervalMs);
    }
  }
  teardownWatch(record, emitStopped) {
    record.stopped = true;
    record.status = "stopped";
    if (record.flushTimer) {
      clearTimeout(record.flushTimer);
      record.flushTimer = void 0;
    }
    if (record.reconnectTimer) {
      clearTimeout(record.reconnectTimer);
      record.reconnectTimer = void 0;
    }
    record.pending.length = 0;
    if (record.handle) {
      try {
        record.handle.close();
      } catch {
      }
      record.handle = void 0;
    }
    if (emitStopped) {
      this.emitStatusOnly(record);
    }
  }
  fitEventsToBudget(response) {
    const measure = (candidate) => Buffer.byteLength(JSON.stringify(candidate), "utf8");
    if (measure(response) <= MAX_RESPONSE_BYTES) {
      return response;
    }
    const warning = `Events truncated to stay within the ${Math.floor(MAX_RESPONSE_BYTES / 1024)} KiB Orca IPC response budget.`;
    let low = 0;
    let high = response.events.length;
    let best = 0;
    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      const candidate = {
        ...response,
        events: response.events.slice(0, mid),
        truncated: true,
        warning
      };
      if (measure(candidate) <= MAX_RESPONSE_BYTES) {
        best = mid;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
    return {
      ...response,
      events: response.events.slice(0, best),
      truncated: true,
      warning
    };
  }
};

// src/worker/k8s/ws-client.ts
import { createHash, randomBytes as randomBytes2 } from "node:crypto";
import http2 from "node:http";
import https2 from "node:https";
var WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
var K8S_CHANNEL_STDIN = 0;
var K8S_CHANNEL_STDOUT = 1;
var K8S_CHANNEL_STDERR = 2;
var K8S_CHANNEL_ERROR = 3;
var K8S_CHANNEL_RESIZE = 4;
var K8S_PF_CHANNEL_DATA = 0;
var K8S_PF_CHANNEL_ERROR = 1;
var DEFAULT_WS_PROTOCOLS = ["v4.channel.k8s.io", "v5.channel.k8s.io"];
var DEFAULT_WS_CONNECT_TIMEOUT_MS = 2e4;
var DEFAULT_MAX_WS_MESSAGE_BYTES = 4 * 1024 * 1024;
function parseK8sExecStatus(raw, secretValues = []) {
  const text = (Buffer.isBuffer(raw) ? raw.toString("utf8") : raw).trim();
  if (!text) {
    return { status: "Success", exitCode: 0 };
  }
  try {
    const parsed = JSON.parse(text);
    if (parsed.status === "Success") {
      return { status: "Success", exitCode: 0 };
    }
    const causes = Array.isArray(parsed.details?.causes) ? parsed.details.causes : [];
    const exitCause = causes.find((c) => c?.reason === "ExitCode");
    let exitCode = 1;
    if (exitCause && typeof exitCause.message === "string") {
      const parsedCode = Number.parseInt(exitCause.message.trim(), 10);
      if (Number.isFinite(parsedCode) && parsedCode >= 0) {
        exitCode = parsedCode;
      }
    }
    const rawMsg = typeof parsed.message === "string" && parsed.message.trim() ? parsed.message.trim() : typeof parsed.reason === "string" && parsed.reason.trim() ? parsed.reason.trim() : void 0;
    return {
      status: "Failure",
      exitCode,
      ...rawMsg ? { message: redactText(rawMsg, secretValues) } : {}
    };
  } catch {
    return {
      status: "Failure",
      exitCode: 1,
      message: redactText(text.slice(0, 240), secretValues)
    };
  }
}
function buildWsTargetUrl(serverBase, reqPath, query) {
  const normalizedPath = reqPath.startsWith("/") ? reqPath : `/${reqPath}`;
  const url = new URL(`${serverBase}${normalizedPath}`);
  if (Array.isArray(query)) {
    for (const [k, v] of query) {
      url.searchParams.append(k, v);
    }
  } else if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v === void 0) continue;
      url.searchParams.set(k, String(v));
    }
  }
  return url;
}
function mapHttpErrorCode(statusCode) {
  if (statusCode >= 300 && statusCode < 400) return "REDIRECT_REFUSED";
  if (statusCode === 400 || statusCode === 422) return "INVALID_PARAMS";
  if (statusCode === 401) return "UNAUTHORIZED";
  if (statusCode === 403) return "FORBIDDEN";
  if (statusCode === 404) return "NOT_FOUND";
  if (statusCode === 409) return "CONFLICT";
  if (statusCode === 410) return "EXPIRED";
  if (statusCode === 413) return "TOO_LARGE";
  if (statusCode === 408 || statusCode === 504) return "TIMEOUT";
  return "UNAVAILABLE";
}
function extractStatusMessage(rawBody, statusCode) {
  try {
    const parsed = JSON.parse(rawBody);
    if (typeof parsed.message === "string" && parsed.message.trim()) {
      return parsed.message.trim();
    }
    if (typeof parsed.reason === "string" && parsed.reason.trim()) {
      return `${parsed.reason.trim()} (HTTP ${statusCode})`;
    }
  } catch {
  }
  const snippet = rawBody.trim().slice(0, 240);
  return snippet ? `HTTP ${statusCode}: ${snippet}` : `Kubernetes WebSocket upgrade returned HTTP ${statusCode}`;
}
function encodeMaskedClientFrame(opcode, payload, fin = true) {
  const len = payload.byteLength;
  const maskKey = randomBytes2(4);
  let headerLen = 2 + 4;
  if (len >= 126 && len <= 65535) {
    headerLen += 2;
  } else if (len > 65535) {
    headerLen += 8;
  }
  const out = Buffer.allocUnsafe(headerLen + len);
  out[0] = (fin ? 128 : 0) | opcode & 15;
  let offset = 2;
  if (len < 126) {
    out[1] = 128 | len;
  } else if (len <= 65535) {
    out[1] = 128 | 126;
    out.writeUInt16BE(len, 2);
    offset = 4;
  } else {
    out[1] = 128 | 127;
    out.writeBigUInt64BE(BigInt(len), 2);
    offset = 10;
  }
  maskKey.copy(out, offset);
  offset += 4;
  for (let i = 0; i < len; i += 1) {
    out[offset + i] = payload[i] ^ maskKey[i & 3];
  }
  return out;
}
var K8sWsConnection = class {
  negotiatedProtocol;
  secretValues;
  socket;
  maxMessageBytes;
  onDispose;
  channelListeners = [];
  closeListeners = [];
  errorListeners = [];
  recvBuffer = Buffer.alloc(0);
  fragOpcode = null;
  fragChunks = [];
  fragBytes = 0;
  initialHead;
  started = false;
  closed = false;
  closeSent = false;
  closeTimer;
  constructor(params) {
    this.socket = params.socket;
    this.initialHead = params.head.byteLength > 0 ? Buffer.from(params.head) : null;
    this.negotiatedProtocol = params.negotiatedProtocol;
    this.secretValues = params.secretValues;
    this.maxMessageBytes = params.maxMessageBytes;
    this.onDispose = params.onDispose;
    this.socket.pause();
  }
  get isOpen() {
    return !this.closed && !this.closeSent && !this.socket.destroyed;
  }
  onChannel(listener) {
    this.channelListeners.push(listener);
    return () => {
      this.channelListeners = this.channelListeners.filter((l) => l !== listener);
    };
  }
  onClose(listener) {
    this.closeListeners.push(listener);
    return () => {
      this.closeListeners = this.closeListeners.filter((l) => l !== listener);
    };
  }
  onError(listener) {
    this.errorListeners.push(listener);
    return () => {
      this.errorListeners = this.errorListeners.filter((l) => l !== listener);
    };
  }
  start() {
    if (this.started || this.closed) return;
    this.started = true;
    this.socket.on("data", (chunk) => {
      if (this.closed) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      this.ingestBytes(buf);
    });
    this.socket.on("error", (err) => {
      if (this.closed) return;
      const redacted = new Error(redactErrorMessage(err, this.secretValues));
      for (const listener of [...this.errorListeners]) {
        listener(redacted);
      }
      this.finalizeClose(1006, redacted.message);
    });
    this.socket.on("end", () => {
      this.finalizeClose(1e3, "");
    });
    this.socket.on("close", () => {
      this.finalizeClose(1006, "");
    });
    if (this.initialHead) {
      const head = this.initialHead;
      this.initialHead = null;
      this.ingestBytes(head);
    }
    if (!this.closed && !this.socket.destroyed) {
      this.socket.resume();
    }
  }
  sendBinary(payload) {
    if (!this.isOpen || this.closeSent) return false;
    try {
      const frame = encodeMaskedClientFrame(2, payload, true);
      this.socket.write(frame);
      return true;
    } catch {
      return false;
    }
  }
  sendChannel(channel, payload) {
    const body = Buffer.isBuffer(payload) ? payload : Buffer.from(payload, "utf8");
    const framed = Buffer.allocUnsafe(1 + body.byteLength);
    framed[0] = channel & 255;
    body.copy(framed, 1);
    return this.sendBinary(framed);
  }
  sendPing(payload = Buffer.alloc(0)) {
    if (!this.isOpen || this.closeSent) return false;
    try {
      this.socket.write(encodeMaskedClientFrame(9, payload.subarray(0, 125), true));
      return true;
    } catch {
      return false;
    }
  }
  close(code = 1e3, reason = "") {
    if (this.closed) return;
    if (!this.closeSent && !this.socket.destroyed && this.socket.writable) {
      this.closeSent = true;
      const reasonBuf = Buffer.from(reason, "utf8").subarray(0, 123);
      const payload = Buffer.allocUnsafe(2 + reasonBuf.byteLength);
      payload.writeUInt16BE(code, 0);
      reasonBuf.copy(payload, 2);
      try {
        this.socket.write(encodeMaskedClientFrame(8, payload, true));
        this.socket.end();
      } catch {
        this.finalizeClose(code, reason);
        return;
      }
      this.closeTimer = setTimeout(() => {
        this.finalizeClose(code, reason);
      }, 500);
      this.closeTimer.unref();
      return;
    }
    this.finalizeClose(code, reason);
  }
  sendPong(payload) {
    if (this.closed || this.socket.destroyed) return;
    try {
      this.socket.write(encodeMaskedClientFrame(10, payload.subarray(0, 125), true));
    } catch {
    }
  }
  finalizeClose(code, reason) {
    if (this.closed) return;
    this.closed = true;
    if (this.closeTimer) {
      clearTimeout(this.closeTimer);
      this.closeTimer = void 0;
    }
    this.onDispose();
    if (!this.socket.destroyed) {
      try {
        this.socket.destroy();
      } catch {
      }
    }
    for (const listener of [...this.closeListeners]) {
      listener(code, reason);
    }
  }
  ingestBytes(chunk) {
    this.recvBuffer = this.recvBuffer.byteLength === 0 ? chunk : Buffer.concat([this.recvBuffer, chunk]);
    while (!this.closed && this.recvBuffer.byteLength >= 2) {
      const b0 = this.recvBuffer[0];
      const b1 = this.recvBuffer[1];
      const fin = (b0 & 128) !== 0;
      const opcode = b0 & 15;
      const masked = (b1 & 128) !== 0;
      let payloadLen = b1 & 127;
      let offset = 2;
      if (payloadLen === 126) {
        if (this.recvBuffer.byteLength < offset + 2) return;
        payloadLen = this.recvBuffer.readUInt16BE(offset);
        offset += 2;
      } else if (payloadLen === 127) {
        if (this.recvBuffer.byteLength < offset + 8) return;
        const bigLen = this.recvBuffer.readBigUInt64BE(offset);
        if (bigLen > BigInt(this.maxMessageBytes)) {
          this.failProtocol("WebSocket frame exceeds maximum allowed message size.");
          return;
        }
        payloadLen = Number(bigLen);
        offset += 8;
      }
      if (payloadLen > this.maxMessageBytes) {
        this.failProtocol("WebSocket frame exceeds maximum allowed message size.");
        return;
      }
      const maskLen = masked ? 4 : 0;
      if (this.recvBuffer.byteLength < offset + maskLen + payloadLen) {
        return;
      }
      let payload;
      if (masked) {
        const maskKey = this.recvBuffer.subarray(offset, offset + 4);
        offset += 4;
        payload = Buffer.allocUnsafe(payloadLen);
        for (let i = 0; i < payloadLen; i += 1) {
          payload[i] = this.recvBuffer[offset + i] ^ maskKey[i & 3];
        }
      } else {
        payload = Buffer.from(this.recvBuffer.subarray(offset, offset + payloadLen));
      }
      this.recvBuffer = this.recvBuffer.subarray(offset + payloadLen);
      this.handleFrame(fin, opcode, payload);
    }
  }
  handleFrame(fin, opcode, payload) {
    if (opcode === 9) {
      this.sendPong(payload);
      return;
    }
    if (opcode === 10) {
      return;
    }
    if (opcode === 8) {
      let code = 1e3;
      let reason = "";
      if (payload.byteLength >= 2) {
        code = payload.readUInt16BE(0);
        reason = payload.subarray(2).toString("utf8");
      }
      if (!this.closeSent && !this.socket.destroyed) {
        this.closeSent = true;
        try {
          const reply = Buffer.allocUnsafe(2);
          reply.writeUInt16BE(code, 0);
          this.socket.write(encodeMaskedClientFrame(8, reply, true));
          this.socket.end();
        } catch {
        }
      }
      this.finalizeClose(code, reason);
      return;
    }
    if (opcode === 1 || opcode === 2) {
      if (fin && this.fragOpcode === null) {
        this.dispatchDataMessage(payload);
        return;
      }
      this.fragOpcode = opcode;
      this.fragChunks = [payload];
      this.fragBytes = payload.byteLength;
      if (fin) {
        this.flushFragmentedMessage();
      }
      return;
    }
    if (opcode === 0) {
      if (this.fragOpcode === null) {
        this.failProtocol("Received unexpected WebSocket continuation frame.");
        return;
      }
      this.fragBytes += payload.byteLength;
      if (this.fragBytes > this.maxMessageBytes) {
        this.failProtocol("Fragmented WebSocket message exceeds maximum allowed size.");
        return;
      }
      this.fragChunks.push(payload);
      if (fin) {
        this.flushFragmentedMessage();
      }
    }
  }
  flushFragmentedMessage() {
    const full = Buffer.concat(this.fragChunks, this.fragBytes);
    this.fragOpcode = null;
    this.fragChunks = [];
    this.fragBytes = 0;
    this.dispatchDataMessage(full);
  }
  dispatchDataMessage(payload) {
    if (payload.byteLength < 1) return;
    const channel = payload[0];
    const data = payload.subarray(1);
    for (const listener of [...this.channelListeners]) {
      listener(channel, data);
    }
  }
  failProtocol(message) {
    const err = new Error(message);
    for (const listener of [...this.errorListeners]) {
      listener(err);
    }
    this.close(1002, message.slice(0, 100));
  }
};
var K8sWsClient = class {
  transport;
  defaultConnectTimeoutMs;
  activeRequests = /* @__PURE__ */ new Set();
  activeConnections = /* @__PURE__ */ new Set();
  constructor(options) {
    this.transport = options.transport;
    this.defaultConnectTimeoutMs = options.defaultConnectTimeoutMs ?? DEFAULT_WS_CONNECT_TIMEOUT_MS;
  }
  activeCount() {
    return this.activeConnections.size;
  }
  close() {
    for (const req of this.activeRequests) {
      try {
        req.destroy(new Error("WebSocket client closed"));
      } catch {
      }
    }
    this.activeRequests.clear();
    for (const conn of [...this.activeConnections]) {
      try {
        conn.close(1001, "Worker shutting down");
      } catch {
      }
    }
    this.activeConnections.clear();
  }
  async connect(snapshot, contextName, options) {
    const auth = await this.transport.resolveAuth(
      snapshot,
      contextName,
      options.signal
    );
    const url = buildWsTargetUrl(auth.server, options.path, options.query);
    const protocols = options.protocols && options.protocols.length > 0 ? [...options.protocols] : [...DEFAULT_WS_PROTOCOLS];
    const connectTimeoutMs = options.connectTimeoutMs ?? this.defaultConnectTimeoutMs;
    const maxMessageBytes = options.maxMessageBytes ?? DEFAULT_MAX_WS_MESSAGE_BYTES;
    const detachSignalOnResolve = options.detachSignalOnResolve !== false;
    const wsKey = randomBytes2(16).toString("base64");
    const expectedAccept = createHash("sha1").update(wsKey + WS_GUID).digest("base64");
    const headers = {
      Connection: "Upgrade",
      Upgrade: "websocket",
      "Sec-WebSocket-Version": "13",
      "Sec-WebSocket-Key": wsKey,
      "Sec-WebSocket-Protocol": protocols.join(", "),
      "User-Agent": "orca-kubernetes/1.0.0",
      ...auth.headers
    };
    return new Promise((resolve, reject) => {
      if (options.signal?.aborted) {
        reject(new K8sTransportError("CANCELLED", "Kubernetes WebSocket connection was cancelled."));
        return;
      }
      let settled = false;
      let activeConn;
      const isHttps = url.protocol === "https:";
      const requestFn = isHttps ? https2.request : http2.request;
      const reqOptions = {
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port || (isHttps ? 443 : 80),
        path: `${url.pathname}${url.search}`,
        method: "GET",
        headers,
        agent: false,
        ...isHttps ? {
          ca: auth.ca,
          cert: auth.cert,
          key: auth.key,
          rejectUnauthorized: auth.rejectUnauthorized
        } : {}
      };
      const cleanupHandshake = () => {
        clearTimeout(connectTimer);
        this.activeRequests.delete(req);
      };
      const rejectOnce = (err) => {
        if (settled) return;
        settled = true;
        cleanupHandshake();
        options.signal?.removeEventListener("abort", onAbort);
        try {
          req.destroy();
        } catch {
        }
        reject(err);
      };
      const req = requestFn(reqOptions);
      this.activeRequests.add(req);
      const onAbort = () => {
        if (!settled) {
          rejectOnce(new K8sTransportError("CANCELLED", "Kubernetes WebSocket connection was cancelled."));
        } else if (!detachSignalOnResolve && activeConn) {
          activeConn.close(1001, "Cancelled");
        }
      };
      options.signal?.addEventListener("abort", onAbort, { once: true });
      const connectTimer = setTimeout(() => {
        rejectOnce(
          new K8sTransportError(
            "TIMEOUT",
            `Kubernetes WebSocket upgrade timed out after ${connectTimeoutMs}ms.`
          )
        );
      }, connectTimeoutMs);
      req.on("upgrade", (res, socket, head) => {
        if (settled) {
          socket.destroy();
          return;
        }
        const statusCode = res.statusCode ?? 0;
        if (statusCode !== 101) {
          socket.destroy();
          rejectOnce(
            new K8sTransportError(
              mapHttpErrorCode(statusCode),
              `Expected HTTP 101 Switching Protocols, received HTTP ${statusCode}.`,
              statusCode,
              { endpoint: redactUrl(url.toString()) }
            )
          );
          return;
        }
        const actualAccept = String(res.headers["sec-websocket-accept"] ?? "").trim();
        if (actualAccept !== expectedAccept) {
          socket.destroy();
          rejectOnce(
            new K8sTransportError(
              "UNAVAILABLE",
              "Kubernetes WebSocket handshake failed: invalid Sec-WebSocket-Accept header.",
              502,
              { endpoint: redactUrl(url.toString()) }
            )
          );
          return;
        }
        const negotiated = String(res.headers["sec-websocket-protocol"] ?? "").trim();
        if (negotiated && !protocols.includes(negotiated)) {
          socket.destroy();
          rejectOnce(
            new K8sTransportError(
              "UNAVAILABLE",
              `Kubernetes WebSocket negotiated unexpected subprotocol "${negotiated}".`,
              502,
              { endpoint: redactUrl(url.toString()) }
            )
          );
          return;
        }
        settled = true;
        cleanupHandshake();
        if (detachSignalOnResolve) {
          options.signal?.removeEventListener("abort", onAbort);
        }
        const conn = new K8sWsConnection({
          socket,
          head,
          negotiatedProtocol: negotiated || protocols[0],
          secretValues: auth.secretValues,
          maxMessageBytes,
          onDispose: () => {
            this.activeConnections.delete(conn);
            options.signal?.removeEventListener("abort", onAbort);
          }
        });
        activeConn = conn;
        this.activeConnections.add(conn);
        resolve(conn);
      });
      req.on("response", (res) => {
        if (settled) {
          res.resume();
          return;
        }
        const statusCode = res.statusCode ?? 0;
        if (statusCode >= 300 && statusCode < 400) {
          res.resume();
          rejectOnce(
            new K8sTransportError(
              "REDIRECT_REFUSED",
              `Kubernetes WebSocket endpoint returned HTTP ${statusCode} redirect, which is refused.`,
              statusCode,
              { endpoint: redactUrl(url.toString()) }
            )
          );
          return;
        }
        const errChunks = [];
        let errBytes = 0;
        const MAX_ERR_BODY = 64 * 1024;
        res.on("data", (chunk) => {
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          if (errBytes < MAX_ERR_BODY) {
            const take = Math.min(buf.byteLength, MAX_ERR_BODY - errBytes);
            errChunks.push(buf.subarray(0, take));
            errBytes += take;
          }
        });
        const finalize = () => {
          const body = Buffer.concat(errChunks, errBytes).toString("utf8");
          if (statusCode === 401) {
            this.transport.invalidateAuth(auth.cacheKey);
            rejectOnce(
              new K8sTransportError(
                "UNAUTHORIZED",
                redactErrorMessage(extractStatusMessage(body, statusCode), auth.secretValues),
                401,
                { endpoint: redactUrl(url.toString()) }
              )
            );
            return;
          }
          rejectOnce(
            new K8sTransportError(
              mapHttpErrorCode(statusCode),
              redactErrorMessage(extractStatusMessage(body, statusCode), auth.secretValues),
              statusCode,
              { endpoint: redactUrl(url.toString()) }
            )
          );
        };
        res.once("end", finalize);
        res.once("error", finalize);
      });
      req.on("error", (err) => {
        if (settled) return;
        const msg = redactErrorMessage(err, auth.secretValues);
        rejectOnce(
          new K8sTransportError(
            "UNAVAILABLE",
            `Kubernetes WebSocket connection failed (${redactUrl(url.toString())}): ${msg}`
          )
        );
      });
      req.end();
    });
  }
};

// src/worker/mutations/handlers.ts
function resolveContext(params, input, snapshot) {
  return typeof params.context === "string" && params.context.trim() || typeof input.context === "string" && input.context.trim() || snapshot.activeContext || "";
}
function asResourceRef(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : void 0;
}
function asOptionalString(value) {
  return typeof value === "string" ? value : void 0;
}
async function handlePhase3Operation(deps, input, signal) {
  const snapshot = deps.getSnapshot();
  const epoch = snapshot.identityEpoch;
  const params = input.params ?? {};
  switch (input.op) {
    case "mutations.uploadChunk": {
      const uploadId = asOptionalString(params.uploadId) ?? "";
      const chunkIndex = typeof params.chunkIndex === "number" ? params.chunkIndex : -1;
      const totalChunks = typeof params.totalChunks === "number" ? params.totalChunks : -1;
      const chunk = typeof params.chunk === "string" ? params.chunk : "";
      const res = await deps.writeGate.execute({
        op: "mutations.uploadChunk",
        clientEpoch: input.identityEpoch,
        dedupeKey: `chunk:${uploadId}:${chunkIndex}`,
        targetLabel: `Upload chunk ${chunkIndex + 1}/${totalChunks} (${uploadId})`,
        run: async () => deps.staging.uploadChunk({
          uploadId,
          chunkIndex,
          totalChunks,
          chunk
        })
      });
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }
    case "mutations.previewMultiDoc": {
      const context = resolveContext(params, input, snapshot);
      if (!context) {
        return errorResponse("INVALID_PARAMS", "mutations.previewMultiDoc requires context.", void 0, epoch);
      }
      const preview = await deps.resourceMutations.previewMultiDoc(snapshot, {
        context,
        yaml: asOptionalString(params.yaml),
        uploadId: asOptionalString(params.uploadId),
        filePath: asOptionalString(params.filePath)
      });
      return okResponse(preview, deps.getSnapshot().identityEpoch);
    }
    case "mutations.apply": {
      const context = resolveContext(params, input, snapshot);
      if (!context) {
        return errorResponse("INVALID_PARAMS", "mutations.apply requires context.", void 0, epoch);
      }
      const modeRaw = params.mode;
      const mode = modeRaw === "merge" || modeRaw === "strategic" || modeRaw === "server-side" ? modeRaw : void 0;
      const res = await deps.resourceMutations.applyManifest(
        snapshot,
        {
          context,
          resource: asResourceRef(params.resource),
          yaml: asOptionalString(params.yaml),
          uploadId: asOptionalString(params.uploadId),
          expectedUid: asOptionalString(params.expectedUid),
          expectedResourceVersion: asOptionalString(params.expectedResourceVersion),
          mode,
          confirmed: params.confirmed === true
        },
        input.identityEpoch,
        signal
      );
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }
    case "mutations.create": {
      const context = resolveContext(params, input, snapshot);
      if (!context) {
        return errorResponse("INVALID_PARAMS", "mutations.create requires context.", void 0, epoch);
      }
      const res = await deps.resourceMutations.createManifest(
        snapshot,
        {
          context,
          namespace: asOptionalString(params.namespace) ?? input.namespace,
          yaml: asOptionalString(params.yaml),
          uploadId: asOptionalString(params.uploadId),
          confirmed: params.confirmed === true
        },
        input.identityEpoch,
        signal
      );
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }
    case "mutations.delete": {
      const context = resolveContext(params, input, snapshot);
      const resource = asResourceRef(params.resource);
      if (!context || !resource) {
        return errorResponse("INVALID_PARAMS", "mutations.delete requires context and resource.", void 0, epoch);
      }
      const res = await deps.resourceMutations.deleteResource(
        snapshot,
        {
          context,
          resource,
          confirmName: typeof params.confirmName === "string" ? params.confirmName : "",
          deleteNow: params.deleteNow === true,
          expectedUid: asOptionalString(params.expectedUid),
          expectedResourceVersion: asOptionalString(params.expectedResourceVersion)
        },
        input.identityEpoch,
        signal
      );
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }
    case "mutations.applyMultiDoc":
    case "mutations.createMultiDoc":
    case "mutations.deleteMultiDoc": {
      const context = resolveContext(params, input, snapshot);
      if (!context) {
        return errorResponse("INVALID_PARAMS", `${input.op} requires context.`, void 0, epoch);
      }
      const opKind = input.op === "mutations.applyMultiDoc" ? "apply" : input.op === "mutations.createMultiDoc" ? "create" : "delete";
      const modeRaw = params.mode;
      const mode = modeRaw === "merge" || modeRaw === "strategic" || modeRaw === "server-side" ? modeRaw : void 0;
      const res = await deps.resourceMutations.executeMultiDoc(
        snapshot,
        opKind,
        {
          context,
          yaml: asOptionalString(params.yaml),
          uploadId: asOptionalString(params.uploadId),
          filePath: asOptionalString(params.filePath),
          deleteNow: params.deleteNow === true,
          mode,
          confirmed: params.confirmed
        },
        input.identityEpoch,
        signal
      );
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }
    case "mutations.scale": {
      const context = resolveContext(params, input, snapshot);
      const resource = asResourceRef(params.resource);
      if (!context || !resource) {
        return errorResponse("INVALID_PARAMS", "mutations.scale requires context and resource.", void 0, epoch);
      }
      const res = await deps.resourceMutations.scaleWorkload(
        snapshot,
        {
          context,
          resource,
          replicas: typeof params.replicas === "number" ? params.replicas : Number.NaN,
          expectedUid: asOptionalString(params.expectedUid),
          expectedResourceVersion: asOptionalString(params.expectedResourceVersion),
          confirmed: params.confirmed
        },
        input.identityEpoch,
        signal
      );
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }
    case "mutations.expose": {
      const context = resolveContext(params, input, snapshot);
      const resource = asResourceRef(params.resource);
      if (!context || !resource) {
        return errorResponse("INVALID_PARAMS", "mutations.expose requires context and resource.", void 0, epoch);
      }
      const res = await deps.resourceMutations.exposeResource(
        snapshot,
        {
          context,
          resource,
          serviceName: typeof params.serviceName === "string" ? params.serviceName : "",
          port: typeof params.port === "number" ? params.port : Number.NaN,
          targetPort: typeof params.targetPort === "number" || typeof params.targetPort === "string" ? params.targetPort : void 0,
          protocol: asOptionalString(params.protocol),
          serviceType: asOptionalString(params.serviceType),
          expectedUid: asOptionalString(params.expectedUid),
          confirmed: params.confirmed
        },
        input.identityEpoch,
        signal
      );
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }
    case "mutations.runCronJobNow": {
      const context = resolveContext(params, input, snapshot);
      const resource = asResourceRef(params.resource);
      if (!context || !resource) {
        return errorResponse("INVALID_PARAMS", "mutations.runCronJobNow requires context and resource.", void 0, epoch);
      }
      const res = await deps.resourceMutations.runCronJobNow(
        snapshot,
        {
          context,
          resource,
          jobName: asOptionalString(params.jobName),
          expectedUid: asOptionalString(params.expectedUid),
          confirmed: params.confirmed
        },
        input.identityEpoch,
        signal
      );
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }
    case "mutations.addConfigKey": {
      const context = resolveContext(params, input, snapshot);
      const kind = params.kind === "Secret" ? "Secret" : params.kind === "ConfigMap" ? "ConfigMap" : void 0;
      if (!context || !kind) {
        return errorResponse(
          "INVALID_PARAMS",
          "mutations.addConfigKey requires context and kind (ConfigMap|Secret).",
          void 0,
          epoch
        );
      }
      const res = await deps.resourceMutations.addConfigKey(
        snapshot,
        {
          context,
          kind,
          name: typeof params.name === "string" ? params.name : "",
          namespace: asOptionalString(params.namespace) ?? input.namespace ?? snapshot.activeNamespace ?? "default",
          key: typeof params.key === "string" ? params.key : "",
          value: typeof params.value === "string" ? params.value : "",
          allowOverwrite: params.allowOverwrite === true,
          expectedUid: asOptionalString(params.expectedUid),
          expectedResourceVersion: asOptionalString(params.expectedResourceVersion),
          confirmed: params.confirmed
        },
        input.identityEpoch,
        signal
      );
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }
    case "mutations.deleteConfigKey": {
      const context = resolveContext(params, input, snapshot);
      const kind = params.kind === "Secret" ? "Secret" : params.kind === "ConfigMap" ? "ConfigMap" : void 0;
      if (!context || !kind) {
        return errorResponse(
          "INVALID_PARAMS",
          "mutations.deleteConfigKey requires context and kind (ConfigMap|Secret).",
          void 0,
          epoch
        );
      }
      const res = await deps.resourceMutations.deleteConfigKey(
        snapshot,
        {
          context,
          kind,
          name: typeof params.name === "string" ? params.name : "",
          namespace: asOptionalString(params.namespace) ?? input.namespace ?? snapshot.activeNamespace ?? "default",
          key: typeof params.key === "string" ? params.key : "",
          confirmName: typeof params.confirmName === "string" ? params.confirmName : "",
          expectedUid: asOptionalString(params.expectedUid),
          expectedResourceVersion: asOptionalString(params.expectedResourceVersion)
        },
        input.identityEpoch,
        signal
      );
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }
    case "mutations.deleteNamespace": {
      const context = resolveContext(params, input, snapshot);
      if (!context) {
        return errorResponse("INVALID_PARAMS", "mutations.deleteNamespace requires context.", void 0, epoch);
      }
      const res = await deps.resourceMutations.deleteNamespace(
        snapshot,
        {
          context,
          name: typeof params.name === "string" ? params.name : "",
          confirmName: typeof params.confirmName === "string" ? params.confirmName : "",
          expectedUid: asOptionalString(params.expectedUid)
        },
        input.identityEpoch,
        signal
      );
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }
    case "kubeconfig.setPaths": {
      const paths = Array.isArray(params.paths) ? params.paths : void 0;
      if (!paths) {
        return errorResponse("INVALID_PARAMS", "kubeconfig.setPaths requires paths: string[].", void 0, epoch);
      }
      const res = await deps.kubeconfigMutations.setKubeconfigPaths({ paths });
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }
    case "kubeconfig.useContext": {
      const contextName = typeof params.contextName === "string" ? params.contextName : "";
      const res = await deps.kubeconfigMutations.useContext(
        snapshot,
        { contextName },
        input.identityEpoch
      );
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }
    case "kubeconfig.useNamespace": {
      const context = resolveContext(params, input, snapshot);
      const namespace = typeof params.namespace === "string" ? params.namespace : "";
      const res = await deps.kubeconfigMutations.useNamespace(
        snapshot,
        { context, namespace },
        input.identityEpoch
      );
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }
    case "kubeconfig.planDeleteContext": {
      const contextName = typeof params.contextName === "string" ? params.contextName : "";
      if (!contextName.trim()) {
        return errorResponse(
          "INVALID_PARAMS",
          "kubeconfig.planDeleteContext requires contextName.",
          void 0,
          epoch
        );
      }
      const plan = deps.kubeconfigMutations.planDeleteContext(snapshot, contextName);
      return okResponse(plan, deps.getSnapshot().identityEpoch);
    }
    case "kubeconfig.deleteContext": {
      const res = await deps.kubeconfigMutations.deleteContext(
        snapshot,
        {
          contextName: typeof params.contextName === "string" ? params.contextName : "",
          confirmName: typeof params.confirmName === "string" ? params.confirmName : "",
          deleteUnusedCluster: params.deleteUnusedCluster === true,
          deleteUnusedUser: params.deleteUnusedUser === true
        },
        input.identityEpoch
      );
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }
    case "kubeconfig.merge": {
      const res = await deps.kubeconfigMutations.mergeIntoKubeconfig(
        snapshot,
        {
          yaml: asOptionalString(params.yaml),
          uploadId: asOptionalString(params.uploadId),
          targetPath: asOptionalString(params.targetPath),
          overwriteConflicts: params.overwriteConflicts === true,
          confirmed: params.confirmed
        },
        input.identityEpoch
      );
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }
    case "kubeconfig.save": {
      const res = await deps.kubeconfigMutations.saveKubeconfig(
        snapshot,
        {
          yaml: asOptionalString(params.yaml),
          uploadId: asOptionalString(params.uploadId),
          targetPath: typeof params.targetPath === "string" ? params.targetPath : "",
          expectedMtimeMs: typeof params.expectedMtimeMs === "number" ? params.expectedMtimeMs : void 0,
          allowOverwrite: params.allowOverwrite === true,
          confirmed: params.confirmed
        },
        input.identityEpoch
      );
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }
    default:
      return null;
  }
}

// src/worker/mutations/kubeconfig-mutations.ts
var import_yaml5 = __toESM(require_dist(), 1);
import { createHash as createHash2, randomBytes as randomBytes4 } from "node:crypto";
import { chmod, lstat as lstat2, open, readFile as readFile4, realpath as realpath2, rename, stat as stat3, unlink } from "node:fs/promises";
import { homedir as homedir2 } from "node:os";
import path5 from "node:path";

// src/worker/mutations/staging.ts
var import_yaml4 = __toESM(require_dist(), 1);
import { lstat, readFile as readFile3, realpath, stat as stat2 } from "node:fs/promises";
import path4 from "node:path";
var MAX_STAGED_TOTAL_BYTES = 16 * 1024 * 1024;
var STAGED_UPLOAD_TTL_MS = 2 * 60 * 1e3;
var MAX_STAGED_CHUNKS = 512;
var MAX_MULTI_DOCUMENTS = 16;
var MAX_SINGLE_DOC_BYTES = 1 * 1024 * 1024;
var MAX_LOCAL_MANIFEST_FILE_BYTES = MAX_MULTI_DOCUMENTS * MAX_SINGLE_DOC_BYTES;
var UPLOAD_ID_RE = /^[A-Za-z0-9_-]{4,64}$/;
var PayloadStagingStore = class {
  maxChunkBytes;
  maxTotalBytes;
  ttlMs;
  now;
  entries = /* @__PURE__ */ new Map();
  currentTotalBytes = 0;
  constructor(options = {}) {
    this.maxChunkBytes = options.maxChunkBytes ?? MAX_UPLOAD_CHUNK_BYTES;
    this.maxTotalBytes = options.maxTotalBytes ?? MAX_STAGED_TOTAL_BYTES;
    this.ttlMs = options.ttlMs ?? STAGED_UPLOAD_TTL_MS;
    this.now = options.now ?? (() => Date.now());
  }
  uploadChunk(req) {
    this.pruneExpired();
    if (typeof req.uploadId !== "string" || !UPLOAD_ID_RE.test(req.uploadId)) {
      throw new K8sTransportError(
        "INVALID_PARAMS",
        "uploadId must be 4-64 alphanumeric/underscore/hyphen characters.",
        400
      );
    }
    if (typeof req.totalChunks !== "number" || !Number.isInteger(req.totalChunks) || req.totalChunks < 1 || req.totalChunks > MAX_STAGED_CHUNKS) {
      throw new K8sTransportError(
        "INVALID_PARAMS",
        `totalChunks must be an integer between 1 and ${MAX_STAGED_CHUNKS}.`,
        400
      );
    }
    if (typeof req.chunkIndex !== "number" || !Number.isInteger(req.chunkIndex) || req.chunkIndex < 0 || req.chunkIndex >= req.totalChunks) {
      throw new K8sTransportError(
        "INVALID_PARAMS",
        `chunkIndex must be an integer in [0, ${req.totalChunks - 1}].`,
        400
      );
    }
    if (typeof req.chunk !== "string") {
      throw new K8sTransportError("INVALID_PARAMS", "chunk must be a UTF-8 string.", 400);
    }
    const chunkBytes = Buffer.byteLength(req.chunk, "utf8");
    if (chunkBytes > this.maxChunkBytes) {
      throw new K8sTransportError(
        "TOO_LARGE",
        `Upload chunk (${chunkBytes} bytes) exceeds the ${this.maxChunkBytes}-byte per-chunk limit.`,
        413,
        { bytes: chunkBytes, limit: this.maxChunkBytes }
      );
    }
    let entry = this.entries.get(req.uploadId);
    if (!entry) {
      entry = {
        uploadId: req.uploadId,
        totalChunks: req.totalChunks,
        chunks: /* @__PURE__ */ new Map(),
        totalBytes: 0,
        expiresAt: this.now() + this.ttlMs
      };
      this.entries.set(req.uploadId, entry);
    } else if (entry.totalChunks !== req.totalChunks) {
      throw new K8sTransportError(
        "INVALID_PARAMS",
        `totalChunks mismatch for upload "${req.uploadId}" (expected ${entry.totalChunks}, got ${req.totalChunks}).`,
        400
      );
    }
    const prevChunk = entry.chunks.get(req.chunkIndex);
    const prevBytes = prevChunk !== void 0 ? Buffer.byteLength(prevChunk, "utf8") : 0;
    const deltaBytes = chunkBytes - prevBytes;
    if (this.currentTotalBytes + deltaBytes > this.maxTotalBytes) {
      throw new K8sTransportError(
        "TOO_LARGE",
        `Staged upload buffer would exceed the ${Math.floor(this.maxTotalBytes / (1024 * 1024))} MiB total staging cap.`,
        413,
        { limit: this.maxTotalBytes }
      );
    }
    entry.chunks.set(req.chunkIndex, req.chunk);
    entry.totalBytes += deltaBytes;
    this.currentTotalBytes += deltaBytes;
    entry.expiresAt = this.now() + this.ttlMs;
    return {
      uploadId: entry.uploadId,
      receivedChunks: entry.chunks.size,
      totalChunks: entry.totalChunks,
      complete: entry.chunks.size === entry.totalChunks,
      totalBytes: entry.totalBytes
    };
  }
  peek(uploadId) {
    return this.assemble(uploadId, false);
  }
  consume(uploadId) {
    return this.assemble(uploadId, true);
  }
  delete(uploadId) {
    const entry = this.entries.get(uploadId);
    if (!entry) return false;
    this.currentTotalBytes = Math.max(0, this.currentTotalBytes - entry.totalBytes);
    this.entries.delete(uploadId);
    return true;
  }
  clear() {
    this.entries.clear();
    this.currentTotalBytes = 0;
  }
  getStats() {
    this.pruneExpired();
    return { count: this.entries.size, totalBytes: this.currentTotalBytes };
  }
  assemble(uploadId, removeAfter) {
    this.pruneExpired();
    const entry = this.entries.get(uploadId);
    if (!entry) {
      throw new K8sTransportError(
        "EXPIRED",
        `Staged upload "${uploadId}" was not found or has expired. Re-upload and retry.`,
        410
      );
    }
    if (entry.chunks.size !== entry.totalChunks) {
      throw new K8sTransportError(
        "INVALID_PARAMS",
        `Staged upload "${uploadId}" is incomplete (${entry.chunks.size}/${entry.totalChunks} chunks received).`,
        400
      );
    }
    const parts = [];
    for (let i = 0; i < entry.totalChunks; i += 1) {
      const part = entry.chunks.get(i);
      if (part === void 0) {
        throw new K8sTransportError(
          "INVALID_PARAMS",
          `Staged upload "${uploadId}" is missing chunk index ${i}.`,
          400
        );
      }
      parts.push(part);
    }
    if (removeAfter) {
      this.currentTotalBytes = Math.max(0, this.currentTotalBytes - entry.totalBytes);
      this.entries.delete(uploadId);
    } else {
      entry.expiresAt = this.now() + this.ttlMs;
    }
    return parts.join("");
  }
  pruneExpired() {
    const nowMs = this.now();
    for (const [id, entry] of this.entries.entries()) {
      if (entry.expiresAt <= nowMs) {
        this.currentTotalBytes = Math.max(0, this.currentTotalBytes - entry.totalBytes);
        this.entries.delete(id);
      }
    }
  }
};
async function validateAndReadLocalManifestFile(rawFilePath) {
  if (typeof rawFilePath !== "string" || rawFilePath.trim().length === 0 || rawFilePath.includes("\0")) {
    throw new K8sTransportError("INVALID_PARAMS", "Manifest file path must be a valid non-empty path.", 400);
  }
  const candidate = path4.resolve(rawFilePath.trim());
  try {
    await lstat(candidate);
  } catch (err) {
    throw new K8sTransportError(
      "NOT_FOUND",
      `Manifest file not found: ${candidate} (${redactErrorMessage(err)})`,
      404
    );
  }
  let resolvedPath;
  try {
    resolvedPath = await realpath(candidate);
  } catch (err) {
    throw new K8sTransportError(
      "INVALID_PARAMS",
      `Unable to resolve real path for "${candidate}" (dangling symlink or inaccessible target): ${redactErrorMessage(err)}`,
      400
    );
  }
  const targetInfo = await stat2(resolvedPath);
  if (!targetInfo.isFile()) {
    throw new K8sTransportError(
      "INVALID_PARAMS",
      `Manifest path "${resolvedPath}" must resolve to a regular file.`,
      400
    );
  }
  if (targetInfo.size > MAX_LOCAL_MANIFEST_FILE_BYTES) {
    throw new K8sTransportError(
      "TOO_LARGE",
      `Manifest file "${resolvedPath}" (${targetInfo.size} bytes) exceeds the ${Math.floor(
        MAX_LOCAL_MANIFEST_FILE_BYTES / (1024 * 1024)
      )} MiB safety limit.`,
      413,
      { bytes: targetInfo.size, limit: MAX_LOCAL_MANIFEST_FILE_BYTES }
    );
  }
  const text = await readFile3(resolvedPath, "utf8");
  return {
    resolvedPath,
    text,
    byteLength: Buffer.byteLength(text, "utf8")
  };
}
async function resolvePayloadInput(staging, input, options = {}) {
  const hasUpload = typeof input.uploadId === "string" && input.uploadId.trim().length > 0;
  const hasFile = typeof input.filePath === "string" && input.filePath.trim().length > 0;
  const hasYaml = typeof input.yaml === "string" && input.yaml.trim().length > 0;
  if (hasUpload) {
    const id = input.uploadId.trim();
    const text = options.consumeUpload === false ? staging.peek(id) : staging.consume(id);
    return { source: "upload", text };
  }
  if (hasFile) {
    if (options.allowFilePath === false) {
      throw new K8sTransportError(
        "INVALID_PARAMS",
        "filePath is not accepted for this operation; supply inline yaml or uploadId.",
        400
      );
    }
    const file = await validateAndReadLocalManifestFile(input.filePath);
    return { source: "file", text: file.text, filePath: file.resolvedPath };
  }
  if (hasYaml) {
    return { source: "inline", text: input.yaml };
  }
  throw new K8sTransportError(
    "INVALID_PARAMS",
    "Provide manifest YAML content, a staged uploadId, or a local filePath.",
    400
  );
}
function sanitizeYamlParseError(err) {
  const raw = err?.message ?? "invalid YAML";
  const firstLine = raw.split(/\r?\n/)[0]?.trim() || "invalid YAML";
  return redactText(firstLine);
}
function parseMultiDocManifests(rawText, defaultNamespace) {
  const warnings = [];
  const yamlDocs = (0, import_yaml4.parseAllDocuments)(rawText, { prettyErrors: false });
  const nonEmptyDocs = yamlDocs.filter((doc) => doc.contents !== null || doc.errors.length > 0);
  if (nonEmptyDocs.length === 0) {
    throw new K8sTransportError("INVALID_PARAMS", "No Kubernetes manifest documents found in input.", 400);
  }
  if (nonEmptyDocs.length > MAX_MULTI_DOCUMENTS) {
    throw new K8sTransportError(
      "TOO_LARGE",
      `Input contains ${nonEmptyDocs.length} documents, exceeding the maximum of ${MAX_MULTI_DOCUMENTS} documents per batch.`,
      413,
      { count: nonEmptyDocs.length, limit: MAX_MULTI_DOCUMENTS }
    );
  }
  const parsedDocs = [];
  for (let i = 0; i < nonEmptyDocs.length; i += 1) {
    const doc = nonEmptyDocs[i];
    if (doc.errors.length > 0) {
      const range = doc.range;
      const sliceLen = Array.isArray(range) && range.length >= 2 && typeof range[0] === "number" && typeof range[1] === "number" ? Buffer.byteLength(rawText.slice(range[0], range[1]), "utf8") : Buffer.byteLength(rawText, "utf8");
      parsedDocs.push({
        index: i,
        rawText: "",
        byteLength: sliceLen,
        apiVersion: "",
        kind: "",
        name: "",
        namespaced: true,
        valid: false,
        error: `YAML syntax error: ${sanitizeYamlParseError(doc.errors[0])}`
      });
      continue;
    }
    const docText = String(doc);
    const byteLength = Buffer.byteLength(docText, "utf8");
    if (byteLength > MAX_SINGLE_DOC_BYTES) {
      throw new K8sTransportError(
        "TOO_LARGE",
        `Document #${i + 1} (${byteLength} bytes) exceeds the 1 MiB per-document limit.`,
        413,
        { index: i, bytes: byteLength, limit: MAX_SINGLE_DOC_BYTES }
      );
    }
    let jsVal;
    try {
      jsVal = doc.toJS();
    } catch (err) {
      parsedDocs.push({
        index: i,
        rawText: docText,
        byteLength,
        apiVersion: "",
        kind: "",
        name: "",
        namespaced: true,
        valid: false,
        error: `YAML conversion failed: ${redactErrorMessage(err)}`
      });
      continue;
    }
    if (!isRecord2(jsVal)) {
      parsedDocs.push({
        index: i,
        rawText: docText,
        byteLength,
        apiVersion: "",
        kind: "",
        name: "",
        namespaced: true,
        valid: false,
        error: "Document root must be a YAML/JSON mapping object."
      });
      continue;
    }
    const apiVersion = typeof jsVal.apiVersion === "string" ? jsVal.apiVersion.trim() : "";
    const kind = typeof jsVal.kind === "string" ? jsVal.kind.trim() : "";
    const meta = getMetadata(jsVal);
    const name = typeof meta.name === "string" ? meta.name.trim() : "";
    const generateName = isRecord2(jsVal.metadata) && typeof jsVal.metadata.generateName === "string" ? jsVal.metadata.generateName.trim() : "";
    if (!apiVersion || !kind) {
      parsedDocs.push({
        index: i,
        rawText: docText,
        byteLength,
        object: jsVal,
        apiVersion,
        kind,
        name,
        namespace: meta.namespace,
        namespaced: true,
        valid: false,
        error: 'Manifest requires both "apiVersion" and "kind".'
      });
      continue;
    }
    if (!name && !generateName) {
      parsedDocs.push({
        index: i,
        rawText: docText,
        byteLength,
        object: jsVal,
        apiVersion,
        kind,
        name: "",
        namespace: meta.namespace,
        namespaced: true,
        valid: false,
        error: 'Manifest requires "metadata.name" (or "metadata.generateName" for Create).'
      });
      continue;
    }
    let gvr;
    try {
      gvr = resolveGvrFromManifest(apiVersion, kind);
    } catch (err) {
      parsedDocs.push({
        index: i,
        rawText: docText,
        byteLength,
        object: jsVal,
        apiVersion,
        kind,
        name: name || generateName,
        namespace: meta.namespace,
        namespaced: true,
        valid: false,
        error: redactErrorMessage(err)
      });
      continue;
    }
    const resolvedNamespace = gvr.namespaced ? meta.namespace?.trim() || defaultNamespace || "default" : void 0;
    if (!gvr.namespaced && meta.namespace) {
      warnings.push(
        `Document #${i + 1} (${kind}/${name}) is cluster-scoped; metadata.namespace "${meta.namespace}" will be ignored.`
      );
    }
    parsedDocs.push({
      index: i,
      rawText: docText,
      byteLength,
      object: jsVal,
      apiVersion,
      kind,
      name: name || generateName,
      namespace: resolvedNamespace,
      namespaced: gvr.namespaced,
      gvr,
      valid: true
    });
  }
  return { documents: parsedDocs, warnings };
}
function buildMultiDocPreview(resolved, bundle) {
  const documents = bundle.documents.map((doc) => ({
    index: doc.index,
    apiVersion: doc.apiVersion,
    kind: doc.kind,
    name: doc.name,
    namespace: doc.namespace,
    namespaced: doc.namespaced,
    valid: doc.valid,
    ...doc.error ? { error: doc.error } : {},
    byteLength: doc.byteLength
  }));
  const validCount = documents.filter((d) => d.valid).length;
  return {
    source: resolved.source,
    ...resolved.filePath ? { filePath: resolved.filePath } : {},
    totalDocuments: documents.length,
    validCount,
    invalidCount: documents.length - validCount,
    documents,
    warnings: bundle.warnings
  };
}

// src/worker/mutations/write-gate.ts
import { randomBytes as randomBytes3 } from "node:crypto";

// src/shared/mutation-types.ts
var WRITE_OPERATIONS = Object.freeze([
  "mutations.uploadChunk",
  "mutations.apply",
  "mutations.create",
  "mutations.delete",
  "mutations.applyMultiDoc",
  "mutations.createMultiDoc",
  "mutations.deleteMultiDoc",
  "mutations.scale",
  "mutations.expose",
  "mutations.runCronJobNow",
  "mutations.addConfigKey",
  "mutations.deleteConfigKey",
  "mutations.deleteNamespace",
  "kubeconfig.useContext",
  "kubeconfig.useNamespace",
  "kubeconfig.deleteContext",
  "kubeconfig.merge",
  "kubeconfig.save",
  "helm.fetch",
  "helm.depUp",
  "helm.create",
  "helm.package",
  "helm.insertDependency",
  "helm.convertToTemplate",
  "helm.parameterise",
  "helm.release.install",
  "helm.release.rollback",
  "helm.release.uninstall",
  "minikube.start",
  "minikube.stop"
]);
var WRITE_OPERATION_SET = new Set(WRITE_OPERATIONS);
function isWriteOperation(op) {
  return WRITE_OPERATION_SET.has(op);
}
var SCALABLE_KINDS = /* @__PURE__ */ new Set([
  "Deployment",
  "StatefulSet",
  "ReplicaSet",
  "Job",
  "ReplicationController"
]);
var EXPOSABLE_KINDS = /* @__PURE__ */ new Set([
  "Deployment",
  "Pod",
  "Service"
]);

// src/worker/mutations/write-gate.ts
async function verifyLiveTargetFreshness(transport, snapshot, contextName, itemPath, options = {}) {
  const res = await transport.requestJson(snapshot, contextName, {
    path: itemPath,
    preferPartialMetadata: false,
    signal: options.signal
  });
  const liveObject = isRecord2(res.data) ? res.data : {};
  const meta = getMetadata(liveObject);
  const label = options.targetLabel ?? itemPath;
  if (options.expectedUid && meta.uid && meta.uid !== options.expectedUid) {
    throw new K8sTransportError(
      "RESOURCE_CHANGED",
      `Target "${label}" was replaced in the cluster (UID changed). Reload before retrying.`,
      409,
      {
        expectedUid: options.expectedUid,
        liveUid: meta.uid,
        liveResourceVersion: meta.resourceVersion
      }
    );
  }
  if (options.expectedResourceVersion && meta.resourceVersion && meta.resourceVersion !== options.expectedResourceVersion) {
    throw new K8sTransportError(
      "RESOURCE_CHANGED",
      `Target "${label}" was modified in the cluster (resourceVersion ${options.expectedResourceVersion} -> ${meta.resourceVersion}). Reload before retrying.`,
      409,
      {
        expectedResourceVersion: options.expectedResourceVersion,
        liveResourceVersion: meta.resourceVersion,
        liveUid: meta.uid
      }
    );
  }
  return {
    liveObject,
    uid: meta.uid,
    resourceVersion: meta.resourceVersion
  };
}
function extractSensitiveStringsFromObject(obj) {
  const secrets = [];
  const collect = (node, seen = /* @__PURE__ */ new WeakSet()) => {
    if (!node || typeof node !== "object") return;
    if (seen.has(node)) return;
    seen.add(node);
    if (Array.isArray(node)) {
      for (const item of node) collect(item, seen);
      return;
    }
    const rec = node;
    if (rec.kind === "Secret") {
      if (isRecord2(rec.data)) {
        for (const v of Object.values(rec.data)) {
          if (typeof v === "string" && v.length >= 6) {
            secrets.push(v);
            try {
              const decoded = Buffer.from(v, "base64").toString("utf8");
              if (decoded.length >= 6) secrets.push(decoded);
            } catch {
            }
          }
        }
      }
      if (isRecord2(rec.stringData)) {
        for (const v of Object.values(rec.stringData)) {
          if (typeof v === "string" && v.length >= 6) {
            secrets.push(v);
          }
        }
      }
    }
    for (const [k, v] of Object.entries(rec)) {
      const lower = k.toLowerCase();
      if (typeof v === "string" && v.length >= 6 && (lower === "token" || lower === "password" || lower === "client-key-data" || lower === "clientkeydata" || lower === "client-secret" || lower === "id-token" || lower === "refresh-token")) {
        secrets.push(v);
      } else if (typeof v === "object" && v !== null) {
        collect(v, seen);
      }
    }
  };
  collect(obj);
  return secrets;
}
var WriteGate = class {
  isReadOnly;
  getCurrentEpoch;
  coordinator;
  logger;
  now;
  confirmTokenTtlMs;
  inFlight = /* @__PURE__ */ new Set();
  confirmationTokens = /* @__PURE__ */ new Map();
  constructor(options) {
    this.isReadOnly = options.isReadOnly;
    this.getCurrentEpoch = options.getCurrentEpoch;
    this.coordinator = options.coordinator;
    this.logger = options.logger;
    this.now = options.now ?? (() => Date.now());
    this.confirmTokenTtlMs = options.confirmTokenTtlMs ?? 12e4;
  }
  issueConfirmationToken(op, targetKey) {
    this.pruneExpiredTokens();
    const token = `cfm-${randomBytes3(16).toString("hex")}`;
    this.confirmationTokens.set(token, {
      op,
      targetKey,
      expiresAt: this.now() + this.confirmTokenTtlMs
    });
    return token;
  }
  verifyAndConsumeToken(token, op, targetKey) {
    this.pruneExpiredTokens();
    const entry = this.confirmationTokens.get(token);
    if (!entry) return false;
    if (entry.op !== op || entry.targetKey !== targetKey || entry.expiresAt <= this.now()) {
      this.confirmationTokens.delete(token);
      return false;
    }
    this.confirmationTokens.delete(token);
    return true;
  }
  clearState() {
    this.confirmationTokens.clear();
  }
  activeInFlightCount() {
    return this.inFlight.size;
  }
  async execute(req) {
    const startedAt = this.now();
    const extraSecrets = [...req.extraSecrets ?? []];
    const addSecrets = (secrets) => {
      for (const s of secrets) {
        if (s && !extraSecrets.includes(s)) {
          extraSecrets.push(s);
        }
      }
    };
    if (!isWriteOperation(req.op)) {
      throw new K8sTransportError(
        "FORBIDDEN",
        `Operation "${String(req.op)}" is not on the static write-operation allowlist.`,
        403
      );
    }
    if (this.isReadOnly()) {
      this.auditLog("blocked-readonly", req.op, req.targetLabel, 0, extraSecrets);
      throw new K8sTransportError(
        "FORBIDDEN",
        `Write operation "${req.op}" is blocked because Read-Only Mode is enabled.`,
        403,
        { op: req.op, readOnlyMode: true }
      );
    }
    const currentEpoch = this.getCurrentEpoch();
    const requireEpoch = req.requireEpoch !== false;
    if (requireEpoch) {
      if (!req.clientEpoch || req.clientEpoch !== currentEpoch) {
        this.auditLog("blocked-epoch", req.op, req.targetLabel, 0, extraSecrets);
        throw new K8sTransportError(
          "EXPIRED",
          "Client identityEpoch is missing or stale. Refresh explorer state before retrying.",
          410,
          { expectedEpoch: currentEpoch }
        );
      }
    } else if (req.clientEpoch && req.clientEpoch !== currentEpoch) {
      this.auditLog("blocked-epoch", req.op, req.targetLabel, 0, extraSecrets);
      throw new K8sTransportError(
        "EXPIRED",
        "Client identityEpoch is stale. Refresh explorer state before retrying.",
        410,
        { expectedEpoch: currentEpoch }
      );
    }
    if (req.requireConfirmName !== void 0) {
      if (typeof req.confirmName !== "string" || req.confirmName !== req.requireConfirmName) {
        throw new K8sTransportError(
          "INVALID_PARAMS",
          `Confirmation mismatch: type the exact target name "${req.requireConfirmName}" to confirm.`,
          400,
          { op: req.op }
        );
      }
    }
    if (req.requireConfirmedFlag && req.confirmed !== true) {
      throw new K8sTransportError(
        "INVALID_PARAMS",
        `Explicit user confirmation is required before executing "${req.op}".`,
        400,
        { op: req.op }
      );
    }
    if (req.confirmationToken !== void 0) {
      if (!this.verifyAndConsumeToken(req.confirmationToken, req.op, req.dedupeKey)) {
        throw new K8sTransportError(
          "EXPIRED",
          "Confirmation token is invalid or has expired. Re-confirm the action.",
          410,
          { op: req.op }
        );
      }
    }
    if (req.validate) {
      req.validate();
    }
    const fullKey = `${req.op}::${req.dedupeKey}`;
    if (this.inFlight.has(fullKey)) {
      this.auditLog("blocked-inflight", req.op, req.targetLabel, 0, extraSecrets);
      throw new K8sTransportError(
        "CONFLICT",
        `An identical mutation (${req.op}) for "${req.targetLabel}" is already in progress.`,
        409,
        { op: req.op }
      );
    }
    this.inFlight.add(fullKey);
    try {
      const result = await req.run({ addSecrets });
      const doInvalidate = req.shouldInvalidate ? req.shouldInvalidate(result) : true;
      if (doInvalidate) {
        if (req.invalidateScopes === "ALL") {
          this.coordinator.clearAll();
        } else if (Array.isArray(req.invalidateScopes)) {
          for (const prefix of req.invalidateScopes) {
            this.coordinator.invalidateScope(prefix);
          }
        }
      }
      const durationMs = Math.max(0, this.now() - startedAt);
      this.auditLog("succeeded", req.op, req.targetLabel, durationMs, extraSecrets);
      return result;
    } catch (err) {
      const durationMs = Math.max(0, this.now() - startedAt);
      const sanitizedMsg = redactErrorMessage(err, extraSecrets);
      this.auditLog("failed", req.op, req.targetLabel, durationMs, extraSecrets, sanitizedMsg);
      if (err instanceof K8sTransportError) {
        const safeDetails = err.details ? redactUnknown(sanitizeKubernetesObject(err.details), extraSecrets) : void 0;
        throw new K8sTransportError(err.code, sanitizedMsg, err.statusCode, safeDetails);
      }
      throw new K8sTransportError("INTERNAL_ERROR", sanitizedMsg);
    } finally {
      this.inFlight.delete(fullKey);
    }
  }
  pruneExpiredTokens() {
    const nowMs = this.now();
    for (const [token, entry] of this.confirmationTokens.entries()) {
      if (entry.expiresAt <= nowMs) {
        this.confirmationTokens.delete(token);
      }
    }
  }
  auditLog(outcome, op, targetLabel, durationMs, extraSecrets, errorMessage) {
    const meta = redactUnknown(
      {
        op,
        target: targetLabel,
        outcome,
        durationMs,
        ...errorMessage ? { error: errorMessage } : {}
      },
      extraSecrets
    );
    if (outcome === "succeeded") {
      this.logger.info("write-gate audit", meta);
    } else if (outcome === "failed") {
      this.logger.error("write-gate audit", meta);
    } else {
      this.logger.warn("write-gate audit", meta);
    }
  }
};

// src/worker/mutations/kubeconfig-mutations.ts
var DNS_1123_LABEL_RE = /^[a-z0-9](?:[-a-z0-9]{0,61}[a-z0-9])?$/;
function sha256Hex(content) {
  return createHash2("sha256").update(content).digest("hex");
}
function normalizeYamlDoc(obj) {
  return (0, import_yaml5.stringify)(obj, { lineWidth: 0 });
}
function getNamedArray(doc, key) {
  const raw = doc[key];
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRecord2);
}
function validateKubeconfigObject(raw, label) {
  if (!isRecord2(raw)) {
    throw new K8sTransportError("INVALID_PARAMS", `${label} must be a YAML/JSON object.`, 400);
  }
  const hasKubeKeys = "clusters" in raw || "contexts" in raw || "users" in raw || "current-context" in raw || raw.kind === "Config";
  if (!hasKubeKeys) {
    throw new K8sTransportError(
      "INVALID_PARAMS",
      `${label} does not appear to be a valid kubeconfig (missing clusters/contexts/users/kind: Config).`,
      400
    );
  }
  for (const field of ["clusters", "contexts", "users"]) {
    if (field in raw && raw[field] !== void 0 && !Array.isArray(raw[field])) {
      throw new K8sTransportError(
        "INVALID_PARAMS",
        `${label} field "${field}" must be an array.`,
        400
      );
    }
  }
  return raw;
}
function parseKubeconfigYamlOrThrow(rawText, label) {
  if (!rawText.trim()) {
    return {
      apiVersion: "v1",
      kind: "Config",
      clusters: [],
      contexts: [],
      users: []
    };
  }
  let parsed;
  try {
    parsed = (0, import_yaml5.parse)(rawText, { prettyErrors: false });
  } catch (err) {
    const firstLine = redactErrorMessage(err).split(/\r?\n/)[0]?.trim() || "invalid YAML";
    throw new K8sTransportError("INVALID_PARAMS", `Failed to parse ${label}: ${firstLine}`, 400);
  }
  return validateKubeconfigObject(parsed, label);
}
var KubeconfigMutationService = class {
  writeGate;
  staging;
  persistKubeconfigPaths;
  onKubeconfigMutated;
  homeDir;
  fileLocks = /* @__PURE__ */ new Map();
  constructor(options) {
    this.writeGate = options.writeGate;
    this.staging = options.staging;
    this.persistKubeconfigPaths = options.persistKubeconfigPaths;
    this.onKubeconfigMutated = options.onKubeconfigMutated;
    this.homeDir = options.homeDir ?? homedir2();
  }
  /**
   * Updates ONLY ordered kubeconfig file paths in settings (`settings.kubeconfigPath`).
   * Never stores kubeconfig file contents.
   */
  async setKubeconfigPaths(req) {
    if (!Array.isArray(req.paths)) {
      throw new K8sTransportError("INVALID_PARAMS", "paths must be an array of file paths.", 400);
    }
    const seen = /* @__PURE__ */ new Set();
    const normalized = [];
    for (const raw of req.paths) {
      if (typeof raw !== "string") {
        throw new K8sTransportError("INVALID_PARAMS", "Each kubeconfig path must be a string.", 400);
      }
      const trimmed = raw.trim();
      if (!trimmed) continue;
      if (trimmed.includes("\0") || trimmed.includes("\n") || trimmed.includes("\r")) {
        throw new K8sTransportError(
          "INVALID_PARAMS",
          "Kubeconfig paths cannot contain NUL or newline characters (store file paths only, never file contents).",
          400
        );
      }
      if (/^(?:apiVersion:|kind:\s*Config|clusters:|contexts:|users:)/m.test(trimmed)) {
        throw new K8sTransportError(
          "INVALID_PARAMS",
          "Kubeconfig settings store file paths only \u2014 never raw kubeconfig YAML contents.",
          400
        );
      }
      const resolved = path5.resolve(expandHomePath(trimmed, this.homeDir));
      if (!seen.has(resolved)) {
        seen.add(resolved);
        normalized.push(resolved);
      }
    }
    const joined = normalized.join(path5.delimiter);
    const identityEpoch = await this.persistKubeconfigPaths(joined);
    return {
      kubeconfigPath: joined,
      paths: normalized,
      identityEpoch
    };
  }
  /**
   * Updates ONLY `current-context` in the first existing kubeconfig source file,
   * verifies readback, rotates identityEpoch, and stops active streams.
   */
  async useContext(snapshot, req, clientEpoch) {
    const contextName = typeof req.contextName === "string" ? req.contextName.trim() : "";
    return this.writeGate.execute({
      op: "kubeconfig.useContext",
      clientEpoch,
      dedupeKey: `useContext:${contextName}`,
      targetLabel: `Use Context "${contextName}"`,
      invalidateScopes: "ALL",
      validate: () => {
        if (!contextName) {
          throw new K8sTransportError("INVALID_PARAMS", "contextName is required.", 400);
        }
        if (!snapshot.contexts.has(contextName)) {
          throw new K8sTransportError(
            "NOT_FOUND",
            `Kubernetes context "${contextName}" was not found in active kubeconfig sources.`,
            404
          );
        }
        if (snapshot.existingSources.length === 0) {
          throw new K8sTransportError(
            "NOT_FOUND",
            "No existing kubeconfig source file found to update current-context.",
            404
          );
        }
      },
      run: async () => {
        const targetFile = snapshot.existingSources[0];
        const writeMeta = await this.withLockedAtomicUpdate(targetFile, {
          mustExist: true,
          transform: (doc) => {
            doc["current-context"] = contextName;
            return doc;
          },
          verifyReadback: (readDoc) => {
            if (readDoc["current-context"] !== contextName) {
              throw new Error(`Readback mismatch: current-context is "${String(readDoc["current-context"])}".`);
            }
          }
        });
        const nextSnapshot = await this.onKubeconfigMutated({ clearOverrides: true });
        return {
          action: "use-context",
          changed: true,
          targetPath: writeMeta.realTargetPath,
          activeContext: nextSnapshot.activeContext,
          activeNamespace: nextSnapshot.activeNamespace,
          identityEpoch: nextSnapshot.identityEpoch,
          mtimeMs: writeMeta.mtimeMs,
          sha256: writeMeta.sha256,
          message: `Switched current-context to "${contextName}".`
        };
      }
    });
  }
  /**
   * Updates ONLY the kubeconfig file defining the target context; returns no-op if already selected;
   * verifies readback and rotates identityEpoch when changed.
   */
  async useNamespace(snapshot, req, clientEpoch) {
    const contextName = typeof req.context === "string" ? req.context.trim() : "";
    const namespace = typeof req.namespace === "string" ? req.namespace.trim() : "";
    return this.writeGate.execute({
      op: "kubeconfig.useNamespace",
      clientEpoch,
      dedupeKey: `useNamespace:${contextName}:${namespace}`,
      targetLabel: `Use Namespace "${namespace}" on context "${contextName}"`,
      invalidateScopes: "ALL",
      shouldInvalidate: (result) => result.changed && !result.noOp,
      validate: () => {
        if (!contextName || !namespace) {
          throw new K8sTransportError("INVALID_PARAMS", "context and namespace are required.", 400);
        }
        if (!DNS_1123_LABEL_RE.test(namespace)) {
          throw new K8sTransportError(
            "INVALID_PARAMS",
            `Invalid namespace name "${namespace}".`,
            400
          );
        }
        if (!snapshot.contexts.has(contextName)) {
          throw new K8sTransportError(
            "NOT_FOUND",
            `Context "${contextName}" was not found in kubeconfig.`,
            404
          );
        }
      },
      run: async () => {
        const ctxEntry = snapshot.contexts.get(contextName);
        const currentEffective = (snapshot.activeContext === contextName ? snapshot.activeNamespace : void 0) ?? ctxEntry.namespace ?? "default";
        if (currentEffective === namespace && (ctxEntry.namespace === namespace || !ctxEntry.namespace && namespace === "default")) {
          return {
            action: "use-namespace",
            changed: false,
            noOp: true,
            targetPath: ctxEntry.sourcePath,
            activeContext: snapshot.activeContext,
            activeNamespace: currentEffective,
            identityEpoch: snapshot.identityEpoch,
            message: `Namespace "${namespace}" is already selected for context "${contextName}".`
          };
        }
        const writeMeta = await this.withLockedAtomicUpdate(ctxEntry.sourcePath, {
          mustExist: true,
          transform: (doc) => {
            const contexts = getNamedArray(doc, "contexts");
            const match = contexts.find((c) => c.name === contextName);
            if (!match) {
              throw new K8sTransportError(
                "NOT_FOUND",
                `Context "${contextName}" was not found in defining file "${ctxEntry.sourcePath}".`,
                404
              );
            }
            const inner = isRecord2(match.context) ? { ...match.context } : {};
            inner.namespace = namespace;
            match.context = inner;
            doc.contexts = contexts;
            return doc;
          },
          verifyReadback: (readDoc) => {
            const contexts = getNamedArray(readDoc, "contexts");
            const match = contexts.find((c) => c.name === contextName);
            const inner = match && isRecord2(match.context) ? match.context : void 0;
            if (!inner || inner.namespace !== namespace) {
              throw new Error(`Readback mismatch: context "${contextName}" namespace was not updated.`);
            }
          }
        });
        const nextSnapshot = await this.onKubeconfigMutated({ clearOverrides: true });
        return {
          action: "use-namespace",
          changed: true,
          noOp: false,
          targetPath: writeMeta.realTargetPath,
          activeContext: nextSnapshot.activeContext,
          activeNamespace: nextSnapshot.activeNamespace,
          identityEpoch: nextSnapshot.identityEpoch,
          mtimeMs: writeMeta.mtimeMs,
          sha256: writeMeta.sha256,
          message: `Switched namespace for context "${contextName}" to "${namespace}".`
        };
      }
    });
  }
  /**
   * Read-only dependency check before Delete Context: inspects all contexts across merged
   * kubeconfig sources to identify shared cluster and user references.
   */
  planDeleteContext(snapshot, contextName) {
    const trimmed = contextName.trim();
    const target = snapshot.contexts.get(trimmed);
    if (!target) {
      throw new K8sTransportError(
        "NOT_FOUND",
        `Context "${trimmed}" was not found in kubeconfig.`,
        404
      );
    }
    const clusterSharedBy = [];
    const userSharedBy = [];
    for (const other of snapshot.contexts.values()) {
      if (other.name === target.name) continue;
      if (target.cluster && other.cluster === target.cluster) {
        clusterSharedBy.push(other.name);
      }
      if (target.user && other.user === target.user) {
        userSharedBy.push(other.name);
      }
    }
    const warnings = [];
    const isCurrentContext = snapshot.activeContext === target.name || snapshot.currentContext === target.name;
    if (isCurrentContext) {
      warnings.push(`"${target.name}" is the active current-context; deleting it will clear current-context.`);
    }
    if (clusterSharedBy.length > 0) {
      warnings.push(
        `Cluster "${target.cluster}" is shared by ${clusterSharedBy.join(", ")} and will be preserved.`
      );
    }
    if (userSharedBy.length > 0) {
      warnings.push(
        `User "${target.user}" is shared by ${userSharedBy.join(", ")} and will be preserved.`
      );
    }
    return {
      contextName: target.name,
      sourcePath: target.sourcePath,
      clusterName: target.cluster || void 0,
      userName: target.user || void 0,
      clusterSharedBy,
      userSharedBy,
      canDeleteCluster: Boolean(target.cluster) && clusterSharedBy.length === 0,
      canDeleteUser: Boolean(target.user) && userSharedBy.length === 0,
      isCurrentContext,
      warnings
    };
  }
  async deleteContext(snapshot, req, clientEpoch) {
    const contextName = typeof req.contextName === "string" ? req.contextName.trim() : "";
    return this.writeGate.execute({
      op: "kubeconfig.deleteContext",
      clientEpoch,
      dedupeKey: `deleteContext:${contextName}`,
      targetLabel: `Delete Context "${contextName}"`,
      requireConfirmName: contextName,
      confirmName: req.confirmName,
      invalidateScopes: "ALL",
      validate: () => {
        if (!contextName) {
          throw new K8sTransportError("INVALID_PARAMS", "contextName is required.", 400);
        }
        if (!snapshot.contexts.has(contextName)) {
          throw new K8sTransportError(
            "NOT_FOUND",
            `Context "${contextName}" was not found in kubeconfig.`,
            404
          );
        }
      },
      run: async () => {
        const plan = this.planDeleteContext(snapshot, contextName);
        const warnings = [];
        const shouldDeleteCluster = Boolean(req.deleteUnusedCluster) && plan.canDeleteCluster;
        const shouldDeleteUser = Boolean(req.deleteUnusedUser) && plan.canDeleteUser;
        if (req.deleteUnusedCluster && !plan.canDeleteCluster && plan.clusterName) {
          warnings.push(
            `Preserved cluster "${plan.clusterName}" because it is referenced by: ${plan.clusterSharedBy.join(", ")}.`
          );
        }
        if (req.deleteUnusedUser && !plan.canDeleteUser && plan.userName) {
          warnings.push(
            `Preserved user "${plan.userName}" because it is referenced by: ${plan.userSharedBy.join(", ")}.`
          );
        }
        const writeMeta = await this.withLockedAtomicUpdate(plan.sourcePath, {
          mustExist: true,
          transform: (doc) => {
            doc.contexts = getNamedArray(doc, "contexts").filter((c) => c.name !== contextName);
            if (doc["current-context"] === contextName) {
              doc["current-context"] = "";
            }
            if (shouldDeleteCluster && plan.clusterName) {
              doc.clusters = getNamedArray(doc, "clusters").filter((c) => c.name !== plan.clusterName);
            }
            if (shouldDeleteUser && plan.userName) {
              doc.users = getNamedArray(doc, "users").filter((u) => u.name !== plan.userName);
            }
            return doc;
          },
          verifyReadback: (readDoc) => {
            const remaining = getNamedArray(readDoc, "contexts");
            if (remaining.some((c) => c.name === contextName)) {
              throw new Error(`Readback mismatch: context "${contextName}" still present.`);
            }
          }
        });
        const primarySource = snapshot.existingSources[0];
        if (plan.isCurrentContext && primarySource && path5.resolve(primarySource) !== path5.resolve(plan.sourcePath)) {
          await this.withLockedAtomicUpdate(primarySource, {
            mustExist: true,
            transform: (doc) => {
              if (doc["current-context"] === contextName) {
                doc["current-context"] = "";
              }
              return doc;
            },
            verifyReadback: (readDoc) => {
              if (readDoc["current-context"] === contextName) {
                throw new Error("Readback mismatch: primary current-context was not cleared.");
              }
            }
          });
        }
        const nextSnapshot = await this.onKubeconfigMutated({ clearOverrides: true });
        return {
          action: "delete-context",
          changed: true,
          targetPath: writeMeta.realTargetPath,
          activeContext: nextSnapshot.activeContext,
          activeNamespace: nextSnapshot.activeNamespace,
          identityEpoch: nextSnapshot.identityEpoch,
          mtimeMs: writeMeta.mtimeMs,
          sha256: writeMeta.sha256,
          ...warnings.length > 0 ? { warnings } : {},
          message: `Deleted context "${contextName}".`
        };
      }
    });
  }
  async mergeIntoKubeconfig(snapshot, req, clientEpoch) {
    const rawTargetPath = req.targetPath?.trim() || snapshot.existingSources[0] || snapshot.candidatePaths[0] || "";
    return this.writeGate.execute({
      op: "kubeconfig.merge",
      clientEpoch,
      dedupeKey: `merge:${rawTargetPath}`,
      targetLabel: `Merge kubeconfig into ${rawTargetPath}`,
      requireConfirmedFlag: true,
      confirmed: req.confirmed,
      invalidateScopes: "ALL",
      validate: () => {
        if (!rawTargetPath || rawTargetPath.includes("\0")) {
          throw new K8sTransportError("INVALID_PARAMS", "Target kubeconfig path could not be resolved.", 400);
        }
        if (!req.uploadId?.trim() && !req.yaml?.trim()) {
          throw new K8sTransportError("INVALID_PARAMS", "Provide kubeconfig YAML or uploadId.", 400);
        }
      },
      run: async ({ addSecrets }) => {
        const resolvedInput = await resolvePayloadInput(this.staging, req, {
          consumeUpload: true,
          allowFilePath: false
        });
        const incomingDoc = parseKubeconfigYamlOrThrow(resolvedInput.text, "Incoming kubeconfig");
        const extraSecrets = extractSensitiveStringsFromObject(incomingDoc);
        addSecrets(extraSecrets);
        const resolvedTarget = path5.resolve(expandHomePath(rawTargetPath, this.homeDir));
        const addedContexts = [];
        const addedClusters = [];
        const addedUsers = [];
        const writeMeta = await this.withLockedAtomicUpdate(resolvedTarget, {
          mustExist: false,
          extraSecrets,
          transform: (existingDoc) => {
            const mergeSection = (section, addedOut) => {
              const baseItems = getNamedArray(existingDoc, section);
              const incomingItems = getNamedArray(incomingDoc, section);
              const conflicts = [];
              for (const inc of incomingItems) {
                const name = typeof inc.name === "string" ? inc.name.trim() : "";
                if (!name) continue;
                const existingIdx = baseItems.findIndex((item) => item.name === name);
                if (existingIdx >= 0) {
                  if (req.overwriteConflicts === true) {
                    baseItems[existingIdx] = inc;
                    addedOut.push(name);
                  } else {
                    conflicts.push(name);
                  }
                } else {
                  baseItems.push(inc);
                  addedOut.push(name);
                }
              }
              existingDoc[section] = baseItems;
              return conflicts;
            };
            const clusterConflicts = mergeSection("clusters", addedClusters);
            const userConflicts = mergeSection("users", addedUsers);
            const contextConflicts = mergeSection("contexts", addedContexts);
            if (clusterConflicts.length > 0 || userConflicts.length > 0 || contextConflicts.length > 0) {
              throw new K8sTransportError(
                "CONFLICT",
                `Kubeconfig merge conflict: existing entries would be overwritten (${[
                  ...contextConflicts.map((n) => `context:${n}`),
                  ...clusterConflicts.map((n) => `cluster:${n}`),
                  ...userConflicts.map((n) => `user:${n}`)
                ].join(", ")}). Enable overwrite to replace them.`,
                409,
                {
                  conflicts: {
                    contexts: contextConflicts,
                    clusters: clusterConflicts,
                    users: userConflicts
                  }
                }
              );
            }
            if ((!existingDoc["current-context"] || String(existingDoc["current-context"]).trim() === "") && typeof incomingDoc["current-context"] === "string" && incomingDoc["current-context"].trim().length > 0) {
              existingDoc["current-context"] = incomingDoc["current-context"].trim();
            }
            existingDoc.apiVersion = existingDoc.apiVersion ?? "v1";
            existingDoc.kind = existingDoc.kind ?? "Config";
            return existingDoc;
          },
          verifyReadback: (readDoc) => {
            const readCtxNames = new Set(getNamedArray(readDoc, "contexts").map((c) => String(c.name ?? "")));
            for (const ctxName of addedContexts) {
              if (!readCtxNames.has(ctxName)) {
                throw new Error(`Readback mismatch: merged context "${ctxName}" missing.`);
              }
            }
          }
        });
        const nextSnapshot = await this.onKubeconfigMutated({ clearOverrides: false });
        return {
          action: "merge",
          changed: true,
          targetPath: writeMeta.realTargetPath,
          activeContext: nextSnapshot.activeContext,
          activeNamespace: nextSnapshot.activeNamespace,
          identityEpoch: nextSnapshot.identityEpoch,
          mtimeMs: writeMeta.mtimeMs,
          sha256: writeMeta.sha256,
          addedContexts,
          addedClusters,
          addedUsers,
          message: `Merged ${addedContexts.length} context(s), ${addedClusters.length} cluster(s), and ${addedUsers.length} user(s) into "${writeMeta.realTargetPath}".`
        };
      }
    });
  }
  async saveKubeconfig(snapshot, req, clientEpoch) {
    const rawTarget = typeof req.targetPath === "string" ? req.targetPath.trim() : "";
    return this.writeGate.execute({
      op: "kubeconfig.save",
      clientEpoch,
      dedupeKey: `save:${rawTarget}`,
      targetLabel: `Save kubeconfig to ${rawTarget}`,
      requireConfirmedFlag: true,
      confirmed: req.confirmed,
      invalidateScopes: "ALL",
      validate: () => {
        if (!rawTarget || rawTarget.includes("\0")) {
          throw new K8sTransportError("INVALID_PARAMS", "targetPath is required.", 400);
        }
        if (!req.uploadId?.trim() && !req.yaml?.trim()) {
          throw new K8sTransportError("INVALID_PARAMS", "Provide kubeconfig YAML or uploadId.", 400);
        }
      },
      run: async ({ addSecrets }) => {
        const resolvedInput = await resolvePayloadInput(this.staging, req, {
          consumeUpload: true,
          allowFilePath: false
        });
        const parsedDoc = parseKubeconfigYamlOrThrow(resolvedInput.text, "Kubeconfig");
        const extraSecrets = extractSensitiveStringsFromObject(parsedDoc);
        addSecrets(extraSecrets);
        const resolvedTarget = path5.resolve(expandHomePath(rawTarget, this.homeDir));
        const writeMeta = await this.withLockedAtomicUpdate(resolvedTarget, {
          mustExist: false,
          expectedMtimeMs: req.expectedMtimeMs,
          forbidExistingUnlessAllowOverwrite: req.allowOverwrite !== true,
          extraSecrets,
          transform: () => parsedDoc,
          verifyReadback: (readDoc) => {
            validateKubeconfigObject(readDoc, "Saved kubeconfig");
          }
        });
        const isActiveSource = snapshot.candidatePaths.some(
          (p) => path5.resolve(p) === path5.resolve(resolvedTarget) || path5.resolve(p) === writeMeta.realTargetPath
        );
        const nextSnapshot = isActiveSource ? await this.onKubeconfigMutated({ clearOverrides: false }) : snapshot;
        return {
          action: "save",
          changed: true,
          targetPath: writeMeta.realTargetPath,
          activeContext: nextSnapshot.activeContext,
          activeNamespace: nextSnapshot.activeNamespace,
          identityEpoch: nextSnapshot.identityEpoch,
          mtimeMs: writeMeta.mtimeMs,
          sha256: writeMeta.sha256,
          message: `Saved kubeconfig to "${writeMeta.realTargetPath}".`
        };
      }
    });
  }
  async resolveTargetFile(rawPath, mustExist) {
    const candidate = path5.resolve(expandHomePath(rawPath, this.homeDir));
    try {
      await lstat2(candidate);
    } catch {
      if (mustExist) {
        throw new K8sTransportError("NOT_FOUND", `Kubeconfig file not found: ${candidate}`, 404);
      }
      const parentDir = path5.dirname(candidate);
      let realParent;
      try {
        realParent = await realpath2(parentDir);
      } catch {
        throw new K8sTransportError(
          "NOT_FOUND",
          `Parent directory does not exist for kubeconfig path: ${candidate}`,
          404
        );
      }
      const parentInfo = await stat3(realParent);
      if (!parentInfo.isDirectory()) {
        throw new K8sTransportError(
          "INVALID_PARAMS",
          `Parent path "${realParent}" is not a directory.`,
          400
        );
      }
      return {
        originalPath: candidate,
        realTargetPath: path5.join(realParent, path5.basename(candidate)),
        exists: false
      };
    }
    let realTargetPath;
    try {
      realTargetPath = await realpath2(candidate);
    } catch (err) {
      throw new K8sTransportError(
        "INVALID_PARAMS",
        `Kubeconfig symlink target is invalid or dangling (${candidate}): ${redactErrorMessage(err)}`,
        400
      );
    }
    const info = await stat3(realTargetPath);
    if (!info.isFile()) {
      throw new K8sTransportError(
        "INVALID_PARAMS",
        `Kubeconfig path "${realTargetPath}" must resolve to a regular file.`,
        400
      );
    }
    const content = await readFile4(realTargetPath, "utf8");
    return {
      originalPath: candidate,
      realTargetPath,
      exists: true,
      mtimeMs: Math.trunc(info.mtimeMs),
      sha256: sha256Hex(content),
      content
    };
  }
  async withFileLock(lockKey, task) {
    const prev = this.fileLocks.get(lockKey) ?? Promise.resolve();
    let release;
    const next = new Promise((resolve) => {
      release = resolve;
    });
    const chained = prev.then(() => next);
    this.fileLocks.set(lockKey, chained);
    await prev;
    try {
      return await task();
    } finally {
      release();
      if (this.fileLocks.get(lockKey) === chained) {
        this.fileLocks.delete(lockKey);
      }
    }
  }
  async withLockedAtomicUpdate(rawPath, options) {
    const preResolved = await this.resolveTargetFile(rawPath, options.mustExist);
    return this.withFileLock(preResolved.realTargetPath, async () => {
      const target = await this.resolveTargetFile(rawPath, options.mustExist);
      if (target.exists && options.forbidExistingUnlessAllowOverwrite) {
        throw new K8sTransportError(
          "CONFLICT",
          `File "${target.realTargetPath}" already exists. Enable overwrite to replace it.`,
          409,
          { exists: true, mtimeMs: target.mtimeMs }
        );
      }
      if (options.expectedMtimeMs !== void 0 && target.exists && target.mtimeMs !== void 0 && Math.trunc(options.expectedMtimeMs) !== target.mtimeMs) {
        throw new K8sTransportError(
          "CONFLICT",
          `Kubeconfig file "${target.realTargetPath}" changed on disk since last load (expected mtime ${Math.trunc(
            options.expectedMtimeMs
          )}, actual ${target.mtimeMs}).`,
          409,
          {
            expectedMtimeMs: Math.trunc(options.expectedMtimeMs),
            actualMtimeMs: target.mtimeMs
          }
        );
      }
      const existingDoc = target.exists ? parseKubeconfigYamlOrThrow(target.content ?? "", `Kubeconfig ${target.realTargetPath}`) : {
        apiVersion: "v1",
        kind: "Config",
        clusters: [],
        contexts: [],
        users: []
      };
      const nextDoc = options.transform(existingDoc);
      const serialized = normalizeYamlDoc(nextDoc);
      const expectedSha = sha256Hex(serialized);
      if (target.exists) {
        const checkInfo = await stat3(target.realTargetPath);
        if (Math.trunc(checkInfo.mtimeMs) !== target.mtimeMs) {
          throw new K8sTransportError(
            "CONFLICT",
            `Concurrent external modification detected on "${target.realTargetPath}". Retry the operation.`,
            409
          );
        }
        const checkContent = await readFile4(target.realTargetPath, "utf8");
        if (sha256Hex(checkContent) !== target.sha256) {
          throw new K8sTransportError(
            "CONFLICT",
            `Concurrent external content change detected on "${target.realTargetPath}". Retry the operation.`,
            409
          );
        }
      }
      const dir = path5.dirname(target.realTargetPath);
      const base = path5.basename(target.realTargetPath);
      const tmpPath = path5.join(dir, `.${base}.orca-tmp-${randomBytes4(8).toString("hex")}`);
      try {
        const fh = await open(tmpPath, "wx", 384);
        try {
          await fh.writeFile(serialized, "utf8");
          await fh.sync();
        } finally {
          await fh.close();
        }
        await chmod(tmpPath, 384);
        await rename(tmpPath, target.realTargetPath);
      } catch (err) {
        await unlink(tmpPath).catch(() => {
        });
        throw new K8sTransportError(
          "UNAVAILABLE",
          `Atomic kubeconfig write failed: ${redactErrorMessage(err, options.extraSecrets)}`,
          500
        );
      }
      const readbackRaw = await readFile4(target.realTargetPath, "utf8");
      const readbackSha = sha256Hex(readbackRaw);
      if (readbackSha !== expectedSha) {
        throw new K8sTransportError(
          "CONFLICT",
          "Post-write kubeconfig readback checksum mismatch.",
          409
        );
      }
      const readbackDoc = parseKubeconfigYamlOrThrow(readbackRaw, "Post-write kubeconfig readback");
      options.verifyReadback(readbackDoc);
      const finalStat = await stat3(target.realTargetPath);
      return {
        realTargetPath: target.realTargetPath,
        mtimeMs: Math.trunc(finalStat.mtimeMs),
        sha256: readbackSha
      };
    });
  }
};

// src/worker/mutations/resource-mutations.ts
import { randomBytes as randomBytes5 } from "node:crypto";
var DNS_1035_LABEL_RE = /^[a-z](?:[-a-z0-9]{0,61}[a-z0-9])?$/;
var DNS_1123_LABEL_RE2 = /^[a-z0-9](?:[-a-z0-9]{0,61}[a-z0-9])?$/;
var CONFIG_KEY_RE = /^[-._a-zA-Z0-9]{1,253}$/;
var PORT_NAME_RE = /^[a-z0-9](?:[-a-z0-9]{0,13}[a-z0-9])?$/;
var ALLOWED_PROTOCOLS = /* @__PURE__ */ new Set(["TCP", "UDP", "SCTP"]);
var ALLOWED_SERVICE_TYPES = /* @__PURE__ */ new Set(["ClusterIP", "NodePort", "LoadBalancer"]);
var STRATEGIC_PATCH_GROUPS = /* @__PURE__ */ new Set(["", "apps", "batch", "extensions", "policy", "autoscaling", "networking.k8s.io", "storage.k8s.io", "rbac.authorization.k8s.io"]);
function getContextScopePrefix(snapshot, contextName) {
  return `${snapshot.identityEpoch}:${contextName}`;
}
function getEffectiveNamespace(snapshot, contextName, explicit) {
  if (explicit && explicit.trim().length > 0) return explicit.trim();
  const ctx = snapshot.contexts.get(contextName);
  if (snapshot.activeContext === contextName && snapshot.activeNamespace) {
    return snapshot.activeNamespace;
  }
  return ctx?.namespace ?? "default";
}
function extractStringMap(value) {
  if (!isRecord2(value)) return {};
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (typeof v === "string" && k.trim().length > 0) {
      out[k] = v;
    }
  }
  return out;
}
function stripStatusForPatch(obj) {
  const clone = { ...obj };
  delete clone.status;
  if (isRecord2(clone.metadata)) {
    const metaClone = { ...clone.metadata };
    delete metaClone.managedFields;
    delete metaClone.creationTimestamp;
    delete metaClone.generation;
    delete metaClone.uid;
    if (clone.kind === "Secret" && isRecord2(metaClone.annotations)) {
      const annClone = { ...metaClone.annotations };
      const lastApplied = annClone["kubectl.kubernetes.io/last-applied-configuration"];
      if (typeof lastApplied === "string" && lastApplied.includes(REDACTED)) {
        delete annClone["kubectl.kubernetes.io/last-applied-configuration"];
      }
      metaClone.annotations = annClone;
    }
    clone.metadata = metaClone;
  }
  return clone;
}
function hasRedactedSecretEntries(obj) {
  if (obj.kind !== "Secret") return false;
  for (const field of ["data", "stringData"]) {
    const map = obj[field];
    if (!isRecord2(map)) continue;
    for (const val of Object.values(map)) {
      if (val === REDACTED) return true;
    }
  }
  return false;
}
function assertNoRedactedSecretOnCreate(obj) {
  if (hasRedactedSecretEntries(obj)) {
    throw new K8sTransportError(
      "INVALID_PARAMS",
      'Refusing to create Secret with literal "[REDACTED]" placeholder values. Supply real values or use Add Key.',
      400
    );
  }
}
function stripRedactedSecretDataForApply(obj) {
  if (obj.kind !== "Secret") return obj;
  const clone = { ...obj };
  for (const field of ["data", "stringData"]) {
    const map = clone[field];
    if (!isRecord2(map)) continue;
    const filtered = {};
    for (const [k, v] of Object.entries(map)) {
      if (v !== REDACTED) {
        filtered[k] = v;
      }
    }
    if (Object.keys(filtered).length === 0) {
      delete clone[field];
    } else {
      clone[field] = filtered;
    }
  }
  return clone;
}
function resolvePatchContentType(mode, gvr) {
  if (mode === "server-side") {
    return {
      contentType: "application/apply-patch+json",
      query: { fieldManager: "orca-kubernetes" },
      effectiveMode: "server-side"
    };
  }
  if (mode === "strategic" && STRATEGIC_PATCH_GROUPS.has(gvr.group)) {
    return {
      contentType: "application/strategic-merge-patch+json",
      effectiveMode: "strategic"
    };
  }
  return {
    contentType: "application/merge-patch+json",
    effectiveMode: "merge"
  };
}
var ResourceMutationService = class {
  transport;
  writeGate;
  staging;
  constructor(options) {
    this.transport = options.transport;
    this.writeGate = options.writeGate;
    this.staging = options.staging;
  }
  async previewMultiDoc(snapshot, req) {
    const defaultNs = getEffectiveNamespace(snapshot, req.context);
    const resolved = await resolvePayloadInput(this.staging, req, {
      consumeUpload: false,
      allowFilePath: true
    });
    const bundle = parseMultiDocManifests(resolved.text, defaultNs);
    return buildMultiDocPreview(resolved, bundle);
  }
  async applyManifest(snapshot, req, clientEpoch, signal) {
    const defaultNs = getEffectiveNamespace(snapshot, req.context, req.resource?.namespace);
    const mode = req.mode ?? "merge";
    const dedupeSuffix = req.resource?.name ? `${req.resource.kind ?? "res"}:${req.resource.namespace ?? defaultNs}:${req.resource.name}` : req.uploadId?.trim() || "inline";
    return this.writeGate.execute({
      op: "mutations.apply",
      clientEpoch,
      dedupeKey: `${req.context}:apply:${dedupeSuffix}`,
      targetLabel: req.resource?.name ? `${req.resource.kind ?? "Resource"} ${req.resource.namespace ? `${req.resource.namespace}/` : ""}${req.resource.name}` : `Manifest apply (${req.context})`,
      invalidateScopes: [getContextScopePrefix(snapshot, req.context)],
      validate: () => {
        if (!req.uploadId?.trim() && !req.yaml?.trim()) {
          throw new K8sTransportError("INVALID_PARAMS", "Provide manifest YAML or uploadId.", 400);
        }
      },
      run: async ({ addSecrets }) => {
        const resolved = await resolvePayloadInput(this.staging, req, {
          consumeUpload: true,
          allowFilePath: false
        });
        const bundle = parseMultiDocManifests(resolved.text, defaultNs);
        if (bundle.documents.length !== 1) {
          throw new K8sTransportError(
            "INVALID_PARAMS",
            `Single-resource Apply expects 1 document (received ${bundle.documents.length}). Use Apply File for multi-document YAML.`,
            400
          );
        }
        const doc = bundle.documents[0];
        if (!doc.valid || !doc.object || !doc.gvr) {
          throw new K8sTransportError("INVALID_PARAMS", doc.error ?? "Invalid manifest YAML.", 400);
        }
        const extraSecrets = extractSensitiveStringsFromObject(doc.object);
        addSecrets(extraSecrets);
        const gvr = resolveGvrFromManifest(doc.apiVersion, doc.kind, req.resource);
        const meta = getMetadata(doc.object);
        const name = meta.name?.trim();
        if (!name) {
          throw new K8sTransportError("INVALID_PARAMS", "Apply requires metadata.name.", 400);
        }
        const namespace = gvr.namespaced ? meta.namespace?.trim() || req.resource?.namespace || defaultNs : void 0;
        const itemPath = `${buildCollectionPath(gvr, namespace)}/${encodeSeg(name)}`;
        return this.applySingleParsedDocument(snapshot, req.context, doc, gvr, name, namespace, itemPath, {
          mode,
          expectedUid: req.expectedUid,
          expectedResourceVersion: req.expectedResourceVersion,
          extraSecrets,
          signal
        });
      }
    });
  }
  async createManifest(snapshot, req, clientEpoch, signal) {
    const defaultNs = getEffectiveNamespace(snapshot, req.context, req.namespace);
    return this.writeGate.execute({
      op: "mutations.create",
      clientEpoch,
      dedupeKey: `${req.context}:create:${req.uploadId?.trim() || defaultNs}`,
      targetLabel: `Manifest create (${req.context}/${defaultNs})`,
      invalidateScopes: [getContextScopePrefix(snapshot, req.context)],
      validate: () => {
        if (!req.uploadId?.trim() && !req.yaml?.trim()) {
          throw new K8sTransportError("INVALID_PARAMS", "Provide manifest YAML or uploadId.", 400);
        }
      },
      run: async ({ addSecrets }) => {
        const resolved = await resolvePayloadInput(this.staging, req, {
          consumeUpload: true,
          allowFilePath: false
        });
        const bundle = parseMultiDocManifests(resolved.text, defaultNs);
        if (bundle.documents.length !== 1) {
          throw new K8sTransportError(
            "INVALID_PARAMS",
            `Single-resource Create expects 1 document (received ${bundle.documents.length}). Use Create File for multi-document YAML.`,
            400
          );
        }
        const doc = bundle.documents[0];
        if (!doc.valid || !doc.object || !doc.gvr) {
          throw new K8sTransportError("INVALID_PARAMS", doc.error ?? "Invalid manifest YAML.", 400);
        }
        const extraSecrets = extractSensitiveStringsFromObject(doc.object);
        addSecrets(extraSecrets);
        assertNoRedactedSecretOnCreate(doc.object);
        const gvr = doc.gvr;
        const namespace = gvr.namespaced ? doc.namespace ?? defaultNs : void 0;
        const collectionPath = buildCollectionPath(gvr, namespace);
        const bodyObj = this.prepareCreateBody(doc.object, namespace, gvr.namespaced);
        const res = await this.transport.requestMutate(
          snapshot,
          req.context,
          {
            method: "POST",
            path: collectionPath,
            body: bodyObj,
            contentType: "application/json",
            extraSecrets,
            signal
          }
        );
        const createdMeta = getMetadata(res.data);
        const createdName = createdMeta.name ?? doc.name;
        return {
          action: "created",
          kind: gvr.kind,
          name: createdName,
          namespace: createdMeta.namespace ?? namespace,
          uid: createdMeta.uid,
          resourceVersion: createdMeta.resourceVersion,
          message: `Created ${gvr.kind} "${namespace ? `${namespace}/${createdName}` : createdName}".`
        };
      }
    });
  }
  async deleteResource(snapshot, req, clientEpoch, signal) {
    const fallbackNs = getEffectiveNamespace(snapshot, req.context, req.resource?.namespace);
    const target = buildResourceItemPath(req.resource, fallbackNs);
    const deleteNow = req.deleteNow === true;
    return this.writeGate.execute({
      op: "mutations.delete",
      clientEpoch,
      dedupeKey: `${req.context}:${target.path}:${deleteNow ? "now" : "std"}`,
      targetLabel: `${target.gvr.kind} ${target.namespace ? `${target.namespace}/${target.name}` : target.name}`,
      requireConfirmName: target.name,
      confirmName: req.confirmName,
      invalidateScopes: [getContextScopePrefix(snapshot, req.context)],
      run: async () => {
        let verifiedUid = req.expectedUid;
        if (req.expectedUid || req.expectedResourceVersion) {
          const live = await verifyLiveTargetFreshness(snapshotTransport(this.transport), snapshot, req.context, target.path, {
            expectedUid: req.expectedUid,
            expectedResourceVersion: req.expectedResourceVersion,
            targetLabel: `${target.gvr.kind} ${target.namespace ? `${target.namespace}/${target.name}` : target.name}`,
            signal
          });
          verifiedUid = live.uid ?? verifiedUid;
        }
        const deleteOptions = deleteNow ? { apiVersion: "v1", kind: "DeleteOptions", gracePeriodSeconds: 0 } : { apiVersion: "v1", kind: "DeleteOptions", propagationPolicy: "Background" };
        const res = await this.transport.requestMutate(
          snapshot,
          req.context,
          {
            method: "DELETE",
            path: target.path,
            query: deleteNow ? { gracePeriodSeconds: 0 } : void 0,
            body: deleteOptions,
            contentType: "application/json",
            signal
          }
        );
        const statusStr = typeof res.data.status === "string" ? res.data.status : "Deleted";
        return {
          action: deleteNow ? "deleted-now" : "deleted",
          kind: target.gvr.kind,
          name: target.name,
          namespace: target.namespace,
          uid: verifiedUid,
          ...deleteNow ? { gracePeriodSeconds: 0 } : {},
          status: statusStr,
          message: deleteNow ? `Deleted ${target.gvr.kind} "${target.name}" immediately (gracePeriodSeconds=0).` : `Deleted ${target.gvr.kind} "${target.name}".`
        };
      }
    });
  }
  async executeMultiDoc(snapshot, operation, req, clientEpoch, signal) {
    const opName = operation === "apply" ? "mutations.applyMultiDoc" : operation === "create" ? "mutations.createMultiDoc" : "mutations.deleteMultiDoc";
    const defaultNs = getEffectiveNamespace(snapshot, req.context);
    const sourceKey = req.uploadId?.trim() || req.filePath?.trim() || "inline";
    return this.writeGate.execute({
      op: opName,
      clientEpoch,
      dedupeKey: `${req.context}:${operation}:multidoc:${sourceKey}`,
      targetLabel: `Multi-doc ${operation} (${req.context})`,
      requireConfirmedFlag: true,
      confirmed: req.confirmed,
      invalidateScopes: [getContextScopePrefix(snapshot, req.context)],
      shouldInvalidate: (result) => result.succeeded > 0,
      validate: () => {
        if (!req.uploadId?.trim() && !req.filePath?.trim() && !req.yaml?.trim()) {
          throw new K8sTransportError(
            "INVALID_PARAMS",
            "Provide manifest YAML content, a staged uploadId, or a local filePath.",
            400
          );
        }
      },
      run: async ({ addSecrets }) => {
        const resolved = await resolvePayloadInput(this.staging, req, {
          consumeUpload: true,
          allowFilePath: true
        });
        const bundle = parseMultiDocManifests(resolved.text, defaultNs);
        const extraSecrets = bundle.documents.flatMap(
          (d) => d.object ? extractSensitiveStringsFromObject(d.object) : []
        );
        addSecrets(extraSecrets);
        const outcomes = [];
        let succeeded = 0;
        let failed = 0;
        for (const doc of bundle.documents) {
          if (!doc.valid || !doc.object || !doc.gvr) {
            failed += 1;
            outcomes.push({
              index: doc.index,
              kind: doc.kind || "Unknown",
              name: doc.name || `doc-${doc.index + 1}`,
              namespace: doc.namespace,
              ok: false,
              action: "failed",
              errorCode: "INVALID_PARAMS",
              message: doc.error ?? "Invalid manifest document."
            });
            continue;
          }
          const gvr = doc.gvr;
          const namespace = gvr.namespaced ? doc.namespace ?? defaultNs : void 0;
          const docSecrets = extractSensitiveStringsFromObject(doc.object);
          try {
            if (operation === "create") {
              assertNoRedactedSecretOnCreate(doc.object);
              const collectionPath = buildCollectionPath(gvr, namespace);
              const bodyObj = this.prepareCreateBody(doc.object, namespace, gvr.namespaced);
              const res = await this.transport.requestMutate(
                snapshot,
                req.context,
                {
                  method: "POST",
                  path: collectionPath,
                  body: bodyObj,
                  contentType: "application/json",
                  extraSecrets: docSecrets,
                  signal
                }
              );
              const meta = getMetadata(res.data);
              succeeded += 1;
              outcomes.push({
                index: doc.index,
                kind: gvr.kind,
                name: meta.name ?? doc.name,
                namespace: meta.namespace ?? namespace,
                ok: true,
                action: "created",
                uid: meta.uid,
                resourceVersion: meta.resourceVersion,
                message: `Created ${gvr.kind} "${meta.name ?? doc.name}".`
              });
            } else if (operation === "apply") {
              const metaName = getMetadata(doc.object).name?.trim();
              if (!metaName) {
                throw new K8sTransportError("INVALID_PARAMS", "Apply requires metadata.name.", 400);
              }
              const itemPath = `${buildCollectionPath(gvr, namespace)}/${encodeSeg(metaName)}`;
              const res = await this.applySingleParsedDocument(
                snapshot,
                req.context,
                doc,
                gvr,
                metaName,
                namespace,
                itemPath,
                { mode: req.mode ?? "merge", extraSecrets: docSecrets, signal }
              );
              succeeded += 1;
              outcomes.push({
                index: doc.index,
                kind: gvr.kind,
                name: res.name,
                namespace: res.namespace,
                ok: true,
                action: res.action === "created" ? "created" : "applied",
                uid: res.uid,
                resourceVersion: res.resourceVersion,
                message: res.message
              });
            } else {
              const metaName = getMetadata(doc.object).name?.trim();
              if (!metaName) {
                throw new K8sTransportError("INVALID_PARAMS", "Delete requires metadata.name.", 400);
              }
              const itemPath = `${buildCollectionPath(gvr, namespace)}/${encodeSeg(metaName)}`;
              const deleteNow = req.deleteNow === true;
              const deleteOptions = deleteNow ? { apiVersion: "v1", kind: "DeleteOptions", gracePeriodSeconds: 0 } : { apiVersion: "v1", kind: "DeleteOptions", propagationPolicy: "Background" };
              await this.transport.requestMutate(snapshot, req.context, {
                method: "DELETE",
                path: itemPath,
                query: deleteNow ? { gracePeriodSeconds: 0 } : void 0,
                body: deleteOptions,
                contentType: "application/json",
                extraSecrets: docSecrets,
                signal
              });
              succeeded += 1;
              outcomes.push({
                index: doc.index,
                kind: gvr.kind,
                name: metaName,
                namespace,
                ok: true,
                action: deleteNow ? "deleted-now" : "deleted",
                message: deleteNow ? `Deleted ${gvr.kind} "${metaName}" immediately (gracePeriodSeconds=0).` : `Deleted ${gvr.kind} "${metaName}".`
              });
            }
          } catch (err) {
            failed += 1;
            outcomes.push({
              index: doc.index,
              kind: gvr.kind,
              name: doc.name,
              namespace,
              ok: false,
              action: "failed",
              errorCode: err instanceof K8sTransportError ? err.code : "INTERNAL_ERROR",
              message: redactErrorMessage(err, docSecrets)
            });
          }
        }
        return {
          operation,
          total: bundle.documents.length,
          succeeded,
          failed,
          outcomes
        };
      }
    });
  }
  async scaleWorkload(snapshot, req, clientEpoch, signal) {
    const fallbackNs = getEffectiveNamespace(snapshot, req.context, req.resource?.namespace);
    const target = buildResourceItemPath(req.resource, fallbackNs);
    return this.writeGate.execute({
      op: "mutations.scale",
      clientEpoch,
      dedupeKey: `${req.context}:scale:${target.path}`,
      targetLabel: `${target.gvr.kind} ${target.namespace ? `${target.namespace}/${target.name}` : target.name}`,
      requireConfirmedFlag: true,
      confirmed: req.confirmed,
      invalidateScopes: [getContextScopePrefix(snapshot, req.context)],
      validate: () => {
        if (!SCALABLE_KINDS.has(target.gvr.kind)) {
          throw new K8sTransportError(
            "INVALID_PARAMS",
            `Kind "${target.gvr.kind}" cannot be scaled. Supported kinds: Deployment, StatefulSet, ReplicaSet, Job, ReplicationController.`,
            400
          );
        }
        if (typeof req.replicas !== "number" || !Number.isInteger(req.replicas) || req.replicas < 0 || req.replicas > 1e4) {
          throw new K8sTransportError(
            "INVALID_PARAMS",
            "replicas must be an integer between 0 and 10000.",
            400
          );
        }
      },
      run: async () => {
        const live = await verifyLiveTargetFreshness(this.transport, snapshot, req.context, target.path, {
          expectedUid: req.expectedUid,
          expectedResourceVersion: req.expectedResourceVersion,
          targetLabel: `${target.gvr.kind} ${target.namespace ? `${target.namespace}/${target.name}` : target.name}`,
          signal
        });
        const isJob = target.gvr.kind === "Job";
        const patchPath = isJob ? target.path : `${target.path}/scale`;
        const patchBody = isJob ? { spec: { parallelism: req.replicas } } : { spec: { replicas: req.replicas } };
        const res = await this.transport.requestMutate(
          snapshot,
          req.context,
          {
            method: "PATCH",
            path: patchPath,
            body: patchBody,
            contentType: "application/merge-patch+json",
            signal
          }
        );
        const resMeta = getMetadata(res.data);
        return {
          action: "scaled",
          kind: target.gvr.kind,
          name: target.name,
          namespace: target.namespace,
          uid: resMeta.uid ?? live.uid,
          resourceVersion: resMeta.resourceVersion ?? live.resourceVersion,
          message: `Scaled ${target.gvr.kind} "${target.name}" to ${req.replicas} ${isJob ? "parallelism" : "replica(s)"}.`,
          details: { replicas: req.replicas }
        };
      }
    });
  }
  async exposeResource(snapshot, req, clientEpoch, signal) {
    const fallbackNs = getEffectiveNamespace(snapshot, req.context, req.resource?.namespace);
    const target = buildResourceItemPath(req.resource, fallbackNs);
    const serviceName = typeof req.serviceName === "string" ? req.serviceName.trim() : "";
    const protocol = req.protocol ?? "TCP";
    const serviceType = req.serviceType ?? "ClusterIP";
    return this.writeGate.execute({
      op: "mutations.expose",
      clientEpoch,
      dedupeKey: `${req.context}:expose:${target.namespace ?? "default"}:${serviceName}`,
      targetLabel: `Expose ${target.gvr.kind} ${target.namespace ? `${target.namespace}/${target.name}` : target.name} -> Service ${serviceName}`,
      requireConfirmedFlag: true,
      confirmed: req.confirmed,
      invalidateScopes: [getContextScopePrefix(snapshot, req.context)],
      validate: () => {
        if (!EXPOSABLE_KINDS.has(target.gvr.kind)) {
          throw new K8sTransportError(
            "INVALID_PARAMS",
            `Kind "${target.gvr.kind}" cannot be exposed. Supported kinds: Deployment, Pod, Service.`,
            400
          );
        }
        if (!DNS_1035_LABEL_RE.test(serviceName)) {
          throw new K8sTransportError(
            "INVALID_PARAMS",
            "Service name must be a valid DNS-1035 label (lowercase alphanumeric and hyphens, starting with a letter, <= 63 chars).",
            400
          );
        }
        if (typeof req.port !== "number" || !Number.isInteger(req.port) || req.port < 1 || req.port > 65535) {
          throw new K8sTransportError("INVALID_PARAMS", "Port must be an integer between 1 and 65535.", 400);
        }
        if (req.targetPort !== void 0 && req.targetPort !== "") {
          if (typeof req.targetPort === "number") {
            if (!Number.isInteger(req.targetPort) || req.targetPort < 1 || req.targetPort > 65535) {
              throw new K8sTransportError("INVALID_PARAMS", "targetPort must be between 1 and 65535.", 400);
            }
          } else if (typeof req.targetPort === "string") {
            const trimmed = req.targetPort.trim();
            const asNum = Number(trimmed);
            if (/^\d+$/.test(trimmed)) {
              if (!Number.isInteger(asNum) || asNum < 1 || asNum > 65535) {
                throw new K8sTransportError("INVALID_PARAMS", "targetPort must be between 1 and 65535.", 400);
              }
            } else if (!PORT_NAME_RE.test(trimmed)) {
              throw new K8sTransportError("INVALID_PARAMS", "Named targetPort must be a valid IANA port name.", 400);
            }
          } else {
            throw new K8sTransportError("INVALID_PARAMS", "Invalid targetPort value.", 400);
          }
        }
        if (!ALLOWED_PROTOCOLS.has(protocol)) {
          throw new K8sTransportError("INVALID_PARAMS", `Unsupported protocol "${String(protocol)}".`, 400);
        }
        if (!ALLOWED_SERVICE_TYPES.has(serviceType)) {
          throw new K8sTransportError("INVALID_PARAMS", `Unsupported serviceType "${String(serviceType)}".`, 400);
        }
      },
      run: async () => {
        const live = await verifyLiveTargetFreshness(this.transport, snapshot, req.context, target.path, {
          expectedUid: req.expectedUid,
          targetLabel: `${target.gvr.kind} ${target.namespace ? `${target.namespace}/${target.name}` : target.name}`,
          signal
        });
        const spec = isRecord2(live.liveObject.spec) ? live.liveObject.spec : {};
        const meta = getMetadata(live.liveObject);
        let selector = {};
        if (target.gvr.kind === "Deployment") {
          const selObj = isRecord2(spec.selector) ? spec.selector : {};
          selector = extractStringMap(selObj.matchLabels);
        } else if (target.gvr.kind === "Pod") {
          selector = extractStringMap(meta.labels);
        } else if (target.gvr.kind === "Service") {
          selector = extractStringMap(spec.selector);
        }
        if (Object.keys(selector).length === 0) {
          throw new K8sTransportError(
            "INVALID_PARAMS",
            `Target ${target.gvr.kind} "${target.name}" has no usable label selector; refusing to create an unscoped Service.`,
            400
          );
        }
        const ns = target.namespace ?? fallbackNs;
        let normalizedTargetPort = req.port;
        if (req.targetPort !== void 0 && req.targetPort !== "") {
          if (typeof req.targetPort === "number") {
            normalizedTargetPort = req.targetPort;
          } else if (/^\d+$/.test(req.targetPort.trim())) {
            normalizedTargetPort = Number(req.targetPort.trim());
          } else {
            normalizedTargetPort = req.targetPort.trim();
          }
        }
        const serviceManifest = {
          apiVersion: "v1",
          kind: "Service",
          metadata: {
            name: serviceName,
            namespace: ns,
            labels: { ...selector }
          },
          spec: {
            type: serviceType,
            selector,
            ports: [
              {
                protocol,
                port: req.port,
                targetPort: normalizedTargetPort
              }
            ]
          }
        };
        const res = await this.transport.requestMutate(
          snapshot,
          req.context,
          {
            method: "POST",
            path: `/api/v1/namespaces/${encodeSeg(ns)}/services`,
            body: serviceManifest,
            contentType: "application/json",
            signal
          }
        );
        const createdMeta = getMetadata(res.data);
        return {
          action: "exposed",
          kind: "Service",
          name: createdMeta.name ?? serviceName,
          namespace: createdMeta.namespace ?? ns,
          uid: createdMeta.uid,
          resourceVersion: createdMeta.resourceVersion,
          message: `Exposed ${target.gvr.kind} "${target.name}" as Service "${serviceName}" (${serviceType} ${req.port}/${protocol}).`,
          details: { selector, port: req.port, targetPort: normalizedTargetPort, serviceType }
        };
      }
    });
  }
  async runCronJobNow(snapshot, req, clientEpoch, signal) {
    const fallbackNs = getEffectiveNamespace(snapshot, req.context, req.resource?.namespace);
    const target = buildResourceItemPath(
      { ...req.resource, group: "batch", version: "v1", kind: "CronJob", plural: "cronjobs", namespaced: true },
      fallbackNs
    );
    const customJobName = typeof req.jobName === "string" && req.jobName.trim().length > 0 ? req.jobName.trim() : void 0;
    return this.writeGate.execute({
      op: "mutations.runCronJobNow",
      clientEpoch,
      dedupeKey: `${req.context}:cronjob-run:${target.path}:${customJobName ?? "auto"}`,
      targetLabel: `CronJob ${target.namespace}/${target.name}`,
      requireConfirmedFlag: true,
      confirmed: req.confirmed,
      invalidateScopes: [getContextScopePrefix(snapshot, req.context)],
      validate: () => {
        if (customJobName && !DNS_1123_LABEL_RE2.test(customJobName)) {
          throw new K8sTransportError(
            "INVALID_PARAMS",
            "Manual Job name must be a valid DNS-1123 label (<= 63 lowercase alphanumeric/hyphen chars).",
            400
          );
        }
      },
      run: async () => {
        const live = await verifyLiveTargetFreshness(this.transport, snapshot, req.context, target.path, {
          expectedUid: req.expectedUid,
          targetLabel: `CronJob ${target.namespace}/${target.name}`,
          signal
        });
        const liveUid = live.uid;
        if (!liveUid) {
          throw new K8sTransportError(
            "UNAVAILABLE",
            `CronJob "${target.name}" is missing a live UID; cannot bind manual Job ownerReferences safely.`,
            500
          );
        }
        const spec = isRecord2(live.liveObject.spec) ? live.liveObject.spec : {};
        const jobTemplate = isRecord2(spec.jobTemplate) ? spec.jobTemplate : void 0;
        if (!jobTemplate || !isRecord2(jobTemplate.spec)) {
          throw new K8sTransportError(
            "INVALID_PARAMS",
            `CronJob "${target.name}" does not contain a valid spec.jobTemplate.spec.`,
            400
          );
        }
        const tplMeta = isRecord2(jobTemplate.metadata) ? jobTemplate.metadata : {};
        const tplAnnotations = extractStringMap(tplMeta.annotations);
        const tplLabels = extractStringMap(tplMeta.labels);
        const suffix = `manual-${randomBytes5(3).toString("hex")}`;
        const maxPrefixLen = Math.max(1, 63 - suffix.length - 1);
        const prefix = target.name.slice(0, maxPrefixLen).replace(/-+$/, "") || "job";
        const jobName = customJobName ?? `${prefix}-${suffix}`;
        const ns = target.namespace ?? fallbackNs;
        const jobManifest = {
          apiVersion: "batch/v1",
          kind: "Job",
          metadata: {
            name: jobName,
            namespace: ns,
            labels: tplLabels,
            annotations: {
              ...tplAnnotations,
              "cronjob.kubernetes.io/instantiate": "manual"
            },
            ownerReferences: [
              {
                apiVersion: "batch/v1",
                kind: "CronJob",
                name: target.name,
                uid: liveUid,
                controller: true,
                blockOwnerDeletion: true
              }
            ]
          },
          spec: structuredClone(jobTemplate.spec)
        };
        const res = await this.transport.requestMutate(
          snapshot,
          req.context,
          {
            method: "POST",
            path: `/apis/batch/v1/namespaces/${encodeSeg(ns)}/jobs`,
            body: jobManifest,
            contentType: "application/json",
            signal
          }
        );
        const createdMeta = getMetadata(res.data);
        return {
          action: "cronjob-triggered",
          kind: "Job",
          name: createdMeta.name ?? jobName,
          namespace: createdMeta.namespace ?? ns,
          uid: createdMeta.uid,
          resourceVersion: createdMeta.resourceVersion,
          message: `Created manual Job "${createdMeta.name ?? jobName}" from CronJob "${target.name}".`,
          details: { cronJobName: target.name, cronJobUid: liveUid }
        };
      }
    });
  }
  async addConfigKey(snapshot, req, clientEpoch, signal) {
    const isSecret = req.kind === "Secret";
    const plural = isSecret ? "secrets" : "configmaps";
    const ns = req.namespace.trim() || getEffectiveNamespace(snapshot, req.context);
    const name = req.name.trim();
    const key = req.key.trim();
    const itemPath = `/api/v1/namespaces/${encodeSeg(ns)}/${plural}/${encodeSeg(name)}`;
    const extraSecrets = [];
    if (isSecret && typeof req.value === "string" && req.value.length > 0) {
      extraSecrets.push(req.value);
      const b64 = Buffer.from(req.value, "utf8").toString("base64");
      if (b64.length > 0) extraSecrets.push(b64);
    }
    return this.writeGate.execute({
      op: "mutations.addConfigKey",
      clientEpoch,
      dedupeKey: `${req.context}:${plural}:${ns}:${name}:add:${key}`,
      targetLabel: `${req.kind} ${ns}/${name} key "${key}"`,
      requireConfirmedFlag: true,
      confirmed: req.confirmed,
      invalidateScopes: [getContextScopePrefix(snapshot, req.context)],
      extraSecrets,
      validate: () => {
        if (req.kind !== "ConfigMap" && req.kind !== "Secret") {
          throw new K8sTransportError("INVALID_PARAMS", 'kind must be "ConfigMap" or "Secret".', 400);
        }
        if (!name) {
          throw new K8sTransportError("INVALID_PARAMS", `${req.kind} name is required.`, 400);
        }
        if (!CONFIG_KEY_RE.test(key)) {
          throw new K8sTransportError(
            "INVALID_PARAMS",
            "Key name must match ^[-._a-zA-Z0-9]{1,253}$.",
            400
          );
        }
        if (typeof req.value !== "string") {
          throw new K8sTransportError("INVALID_PARAMS", "Key value must be a string.", 400);
        }
      },
      run: async ({ addSecrets }) => {
        const live = await verifyLiveTargetFreshness(this.transport, snapshot, req.context, itemPath, {
          expectedUid: req.expectedUid,
          expectedResourceVersion: req.expectedResourceVersion,
          targetLabel: `${req.kind} ${ns}/${name}`,
          signal
        });
        const liveSecrets = isSecret ? extractSensitiveStringsFromObject(live.liveObject) : [];
        if (liveSecrets.length > 0) addSecrets(liveSecrets);
        const allSecrets = liveSecrets.length > 0 ? [...extraSecrets, ...liveSecrets] : extraSecrets;
        const liveData = isRecord2(live.liveObject.data) ? { ...live.liveObject.data } : {};
        const liveBinaryData = isRecord2(live.liveObject.binaryData) ? { ...live.liveObject.binaryData } : void 0;
        const keyExists = Object.prototype.hasOwnProperty.call(liveData, key) || Boolean(liveBinaryData && Object.prototype.hasOwnProperty.call(liveBinaryData, key));
        if (keyExists && req.allowOverwrite !== true) {
          throw new K8sTransportError(
            "CONFLICT",
            `Key "${key}" already exists in ${req.kind} "${ns}/${name}". Confirm overwrite to replace it.`,
            409,
            { keyExists: true, key }
          );
        }
        if (!isSecret && liveBinaryData && Object.prototype.hasOwnProperty.call(liveBinaryData, key)) {
          delete liveBinaryData[key];
        }
        liveData[key] = isSecret ? Buffer.from(req.value, "utf8").toString("base64") : req.value;
        const updatedObj = {
          ...live.liveObject,
          apiVersion: "v1",
          kind: req.kind,
          data: liveData,
          ...liveBinaryData ? { binaryData: liveBinaryData } : {}
        };
        delete updatedObj.stringData;
        const res = await this.transport.requestMutate(
          snapshot,
          req.context,
          {
            method: "PUT",
            path: itemPath,
            body: updatedObj,
            contentType: "application/json",
            extraSecrets: allSecrets,
            signal
          }
        );
        const resMeta = getMetadata(res.data);
        const finalCount = (isRecord2(res.data.data) ? Object.keys(res.data.data).length : Object.keys(liveData).length) + (isRecord2(res.data.binaryData) ? Object.keys(res.data.binaryData).length : 0);
        return {
          action: keyExists ? "updated" : "added",
          kind: req.kind,
          name,
          namespace: ns,
          key,
          uid: resMeta.uid ?? live.uid,
          resourceVersion: resMeta.resourceVersion,
          keyCount: finalCount,
          overwritten: keyExists,
          message: keyExists ? `Updated key "${key}" in ${req.kind} "${ns}/${name}".` : `Added key "${key}" to ${req.kind} "${ns}/${name}".`
        };
      }
    });
  }
  async deleteConfigKey(snapshot, req, clientEpoch, signal) {
    const isSecret = req.kind === "Secret";
    const plural = isSecret ? "secrets" : "configmaps";
    const ns = req.namespace.trim() || getEffectiveNamespace(snapshot, req.context);
    const name = req.name.trim();
    const key = req.key.trim();
    const itemPath = `/api/v1/namespaces/${encodeSeg(ns)}/${plural}/${encodeSeg(name)}`;
    return this.writeGate.execute({
      op: "mutations.deleteConfigKey",
      clientEpoch,
      dedupeKey: `${req.context}:${plural}:${ns}:${name}:del:${key}`,
      targetLabel: `${req.kind} ${ns}/${name} key "${key}"`,
      requireConfirmName: key,
      confirmName: req.confirmName,
      invalidateScopes: [getContextScopePrefix(snapshot, req.context)],
      validate: () => {
        if (req.kind !== "ConfigMap" && req.kind !== "Secret") {
          throw new K8sTransportError("INVALID_PARAMS", 'kind must be "ConfigMap" or "Secret".', 400);
        }
        if (!name || !key) {
          throw new K8sTransportError("INVALID_PARAMS", `${req.kind} name and key are required.`, 400);
        }
      },
      run: async () => {
        const live = await verifyLiveTargetFreshness(this.transport, snapshot, req.context, itemPath, {
          expectedUid: req.expectedUid,
          expectedResourceVersion: req.expectedResourceVersion,
          targetLabel: `${req.kind} ${ns}/${name}`,
          signal
        });
        const liveSecrets = isSecret ? extractSensitiveStringsFromObject(live.liveObject) : [];
        const liveData = isRecord2(live.liveObject.data) ? { ...live.liveObject.data } : {};
        const liveBinaryData = isRecord2(live.liveObject.binaryData) ? { ...live.liveObject.binaryData } : void 0;
        const inData = Object.prototype.hasOwnProperty.call(liveData, key);
        const inBinary = Boolean(liveBinaryData && Object.prototype.hasOwnProperty.call(liveBinaryData, key));
        if (!inData && !inBinary) {
          throw new K8sTransportError(
            "NOT_FOUND",
            `Key "${key}" does not exist in ${req.kind} "${ns}/${name}".`,
            404
          );
        }
        if (inData) delete liveData[key];
        if (inBinary && liveBinaryData) delete liveBinaryData[key];
        const updatedObj = {
          ...live.liveObject,
          apiVersion: "v1",
          kind: req.kind,
          data: liveData,
          ...liveBinaryData ? { binaryData: liveBinaryData } : {}
        };
        const res = await this.transport.requestMutate(
          snapshot,
          req.context,
          {
            method: "PUT",
            path: itemPath,
            body: updatedObj,
            contentType: "application/json",
            extraSecrets: liveSecrets,
            signal
          }
        );
        const resMeta = getMetadata(res.data);
        const finalCount = (isRecord2(res.data.data) ? Object.keys(res.data.data).length : Object.keys(liveData).length) + (isRecord2(res.data.binaryData) ? Object.keys(res.data.binaryData).length : 0);
        return {
          action: "deleted",
          kind: req.kind,
          name,
          namespace: ns,
          key,
          uid: resMeta.uid ?? live.uid,
          resourceVersion: resMeta.resourceVersion,
          keyCount: finalCount,
          message: `Deleted key "${key}" from ${req.kind} "${ns}/${name}".`
        };
      }
    });
  }
  async deleteNamespace(snapshot, req, clientEpoch, signal) {
    const name = typeof req.name === "string" ? req.name.trim() : "";
    return this.writeGate.execute({
      op: "mutations.deleteNamespace",
      clientEpoch,
      dedupeKey: `${req.context}:delete-namespace:${name}`,
      targetLabel: `Namespace ${name}`,
      requireConfirmName: name,
      confirmName: req.confirmName,
      invalidateScopes: [getContextScopePrefix(snapshot, req.context)],
      validate: () => {
        if (!name) {
          throw new K8sTransportError("INVALID_PARAMS", "Namespace name is required.", 400);
        }
      },
      run: async () => {
        const steps = [];
        const nsPath = `/api/v1/namespaces/${encodeSeg(name)}`;
        const live = await verifyLiveTargetFreshness(this.transport, snapshot, req.context, nsPath, {
          expectedUid: req.expectedUid,
          targetLabel: `Namespace ${name}`,
          signal
        });
        steps.push({
          step: "verify-namespace",
          ok: true,
          detail: `Verified Namespace "${name}" (UID: ${live.uid ?? "unknown"}).`
        });
        const summary = {};
        const inspectTargets = [
          { key: "pods", path: `/api/v1/namespaces/${encodeSeg(name)}/pods` },
          { key: "deployments", path: `/apis/apps/v1/namespaces/${encodeSeg(name)}/deployments` },
          { key: "services", path: `/api/v1/namespaces/${encodeSeg(name)}/services` },
          { key: "configmaps", path: `/api/v1/namespaces/${encodeSeg(name)}/configmaps` },
          { key: "secrets", path: `/api/v1/namespaces/${encodeSeg(name)}/secrets` },
          { key: "persistentvolumeclaims", path: `/api/v1/namespaces/${encodeSeg(name)}/persistentvolumeclaims` }
        ];
        for (const check of inspectTargets) {
          try {
            const listRes = await this.transport.requestJson(
              snapshot,
              req.context,
              {
                path: check.path,
                preferPartialMetadata: true,
                signal
              }
            );
            const count = Array.isArray(listRes.data.items) ? listRes.data.items.length : 0;
            summary[check.key] = count;
            steps.push({
              step: `inspect:${check.key}`,
              ok: true,
              detail: `${count} active ${check.key}`
            });
          } catch (err) {
            steps.push({
              step: `inspect:${check.key}`,
              ok: false,
              detail: `Skipped (${redactErrorMessage(err)})`
            });
          }
        }
        await this.transport.requestMutate(snapshot, req.context, {
          method: "DELETE",
          path: nsPath,
          body: { apiVersion: "v1", kind: "DeleteOptions", propagationPolicy: "Background" },
          contentType: "application/json",
          signal
        });
        steps.push({
          step: "delete-namespace",
          ok: true,
          detail: `Issued DELETE for Namespace "${name}".`
        });
        return {
          name,
          uid: live.uid,
          deleted: true,
          activeResourceSummary: summary,
          steps,
          message: `Namespace "${name}" deletion initiated.`
        };
      }
    });
  }
  prepareCreateBody(raw, namespace, namespaced) {
    const clone = { ...raw };
    delete clone.status;
    if (isRecord2(clone.metadata)) {
      const metaClone = { ...clone.metadata };
      delete metaClone.resourceVersion;
      delete metaClone.uid;
      delete metaClone.creationTimestamp;
      delete metaClone.managedFields;
      if (namespaced && namespace && !metaClone.namespace) {
        metaClone.namespace = namespace;
      }
      if (!namespaced) {
        delete metaClone.namespace;
      }
      clone.metadata = metaClone;
    }
    return clone;
  }
  async applySingleParsedDocument(snapshot, contextName, doc, gvr, name, namespace, itemPath, options) {
    let exists = true;
    try {
      await verifyLiveTargetFreshness(this.transport, snapshot, contextName, itemPath, {
        expectedUid: options.expectedUid,
        expectedResourceVersion: options.expectedResourceVersion,
        targetLabel: `${gvr.kind} ${namespace ? `${namespace}/${name}` : name}`,
        signal: options.signal
      });
    } catch (err) {
      if (err instanceof K8sTransportError && err.code === "NOT_FOUND" && !options.expectedUid) {
        exists = false;
      } else {
        throw err;
      }
    }
    if (!exists && options.mode !== "server-side") {
      assertNoRedactedSecretOnCreate(doc.object);
      const collectionPath = buildCollectionPath(gvr, namespace);
      const createBody = this.prepareCreateBody(doc.object, namespace, gvr.namespaced);
      const created = await this.transport.requestMutate(
        snapshot,
        contextName,
        {
          method: "POST",
          path: collectionPath,
          body: createBody,
          contentType: "application/json",
          extraSecrets: options.extraSecrets,
          signal: options.signal
        }
      );
      const createdMeta = getMetadata(created.data);
      return {
        action: "created",
        kind: gvr.kind,
        name: createdMeta.name ?? name,
        namespace: createdMeta.namespace ?? namespace,
        uid: createdMeta.uid,
        resourceVersion: createdMeta.resourceVersion,
        message: `Created ${gvr.kind} "${namespace ? `${namespace}/${name}` : name}".`
      };
    }
    if (!exists && options.mode === "server-side") {
      assertNoRedactedSecretOnCreate(doc.object);
    }
    const safeObj = stripRedactedSecretDataForApply(doc.object);
    const patchBody = stripStatusForPatch(safeObj);
    if (isRecord2(patchBody.metadata)) {
      if (gvr.namespaced && namespace && !patchBody.metadata.namespace) {
        patchBody.metadata.namespace = namespace;
      } else if (!gvr.namespaced) {
        delete patchBody.metadata.namespace;
      }
    }
    const { contentType, query, effectiveMode } = resolvePatchContentType(options.mode, gvr);
    const patched = await this.transport.requestMutate(
      snapshot,
      contextName,
      {
        method: "PATCH",
        path: itemPath,
        query,
        body: patchBody,
        contentType,
        extraSecrets: options.extraSecrets,
        signal: options.signal
      }
    );
    const patchedMeta = getMetadata(patched.data);
    return {
      action: "applied",
      kind: gvr.kind,
      name: patchedMeta.name ?? name,
      namespace: patchedMeta.namespace ?? namespace,
      uid: patchedMeta.uid,
      resourceVersion: patchedMeta.resourceVersion,
      message: `Applied ${gvr.kind} "${namespace ? `${namespace}/${name}` : name}" (${effectiveMode}).`,
      details: { mode: effectiveMode }
    };
  }
};
function snapshotTransport(transport) {
  return transport;
}

// src/worker/security/logs.ts
function formatMeta(meta) {
  if (meta === void 0) {
    return "";
  }
  try {
    const sanitized = redactUnknown(sanitizeKubernetesObject(meta));
    const json = JSON.stringify(sanitized);
    if (!json) return "";
    return ` ${redactText(json)}`;
  } catch {
    return ` ${redactText(String(meta))}`;
  }
}
function createWorkerLogger(sink, prefix = "[kubernetes]") {
  const emit = (level, message, meta) => {
    const safeMsg = redactText(message);
    const safeMeta = formatMeta(meta);
    sink(`${prefix} [${level.toUpperCase()}] ${safeMsg}${safeMeta}`);
  };
  return {
    debug: (message, meta) => emit("debug", message, meta),
    info: (message, meta) => emit("info", message, meta),
    warn: (message, meta) => emit("warn", message, meta),
    error: (message, meta) => emit("error", message, meta)
  };
}

// src/worker/sessions/dashboard-service.ts
import { randomUUID as randomUUID3 } from "node:crypto";
import http3 from "node:http";
import https3 from "node:https";
var DASHBOARD_CANDIDATE_NAMESPACES = ["kubernetes-dashboard", "kube-system"];
var KNOWN_DASHBOARD_SERVICE_NAMES = /* @__PURE__ */ new Set([
  "kubernetes-dashboard",
  "kubernetes-dashboard-web",
  "kubernetes-dashboard-kong-proxy"
]);
var HOP_BY_HOP_HEADERS = /* @__PURE__ */ new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "host",
  "authorization"
]);
var STRIPPED_INBOUND_HEADERS = /* @__PURE__ */ new Set([
  ...HOP_BY_HOP_HEADERS,
  "cookie",
  "origin",
  "referer"
]);
function isValidLoopbackHostHeader(hostHeader, localPort) {
  if (typeof hostHeader !== "string") return false;
  const normalized = hostHeader.trim().toLowerCase();
  return normalized === `127.0.0.1:${localPort}` || normalized === `localhost:${localPort}`;
}
function hasUnsafeRequestPath(rawUrl) {
  const pathPart = rawUrl.split(/[?#]/, 1)[0] ?? "";
  if (!pathPart.startsWith("/")) return true;
  if (pathPart.startsWith("//") || pathPart.startsWith("/\\")) return true;
  if (/\\|%5c/i.test(pathPart)) return true;
  if (/(?:^|\/)(?:\.|%2e){1,2}(?:$|\/)/i.test(pathPart)) return true;
  let current = pathPart;
  for (let pass = 0; pass < 3; pass += 1) {
    let decoded;
    try {
      decoded = decodeURIComponent(current);
    } catch {
      return true;
    }
    if (decoded.includes("\\")) return true;
    if (decoded.startsWith("//")) return true;
    const segments = decoded.split("/");
    for (const seg of segments) {
      if (seg === "." || seg === "..") return true;
    }
    if (decoded === current) break;
    current = decoded;
  }
  return false;
}
function sanitizeProxyRedirectLocation(rawLocation, expectedPrefix, proxyPrefix) {
  if (!rawLocation || /[\r\n\\]|%5c/i.test(rawLocation)) {
    return null;
  }
  let candidate = null;
  if (rawLocation === expectedPrefix || rawLocation.startsWith(`${expectedPrefix}/`)) {
    candidate = rawLocation.slice(expectedPrefix.length) || "/";
  } else if (rawLocation === proxyPrefix || rawLocation.startsWith(`${proxyPrefix}/`)) {
    candidate = rawLocation.slice(proxyPrefix.length) || "/";
  } else if (rawLocation.startsWith("/")) {
    candidate = rawLocation;
  }
  if (!candidate) return null;
  if (!candidate.startsWith("/") || candidate.startsWith("//") || candidate.startsWith("/\\")) {
    return null;
  }
  if (hasUnsafeRequestPath(candidate)) {
    return null;
  }
  return candidate;
}
function isDashboardService(svc) {
  const meta = getMetadata(svc);
  const name = (meta.name ?? "").toLowerCase();
  if (!name) return false;
  if (KNOWN_DASHBOARD_SERVICE_NAMES.has(name)) return true;
  const labels = isRecord2(meta.labels) ? meta.labels : {};
  if (labels["k8s-app"] === "kubernetes-dashboard" || labels["app.kubernetes.io/name"] === "kubernetes-dashboard" || labels["app.kubernetes.io/component"] === "kubernetes-dashboard") {
    return true;
  }
  if (labels["app.kubernetes.io/part-of"] === "kubernetes-dashboard" && (name.includes("dashboard") || name.includes("web") || name.includes("kong-proxy"))) {
    return true;
  }
  return false;
}
function selectDashboardPort(svc) {
  const spec = isRecord2(svc.spec) ? svc.spec : {};
  const ports = Array.isArray(spec.ports) ? spec.ports.filter(isRecord2) : [];
  const tcpPorts = ports.filter((p) => {
    const proto = typeof p.protocol === "string" ? p.protocol.toUpperCase() : "TCP";
    return proto === "TCP" && typeof p.port === "number" && Number.isInteger(p.port) && p.port >= 1 && p.port <= 65535;
  });
  if (tcpPorts.length === 0) return null;
  const httpsCandidate = tcpPorts.find(
    (p) => p.port === 443 || p.port === 8443 || typeof p.name === "string" && p.name.toLowerCase().includes("https")
  );
  if (httpsCandidate) {
    return { port: httpsCandidate.port, scheme: "https" };
  }
  const httpCandidate = tcpPorts.find(
    (p) => p.port === 80 || p.port === 8e3 || p.port === 9090 || typeof p.name === "string" && p.name.toLowerCase().includes("http")
  );
  if (httpCandidate) {
    return { port: httpCandidate.port, scheme: "http" };
  }
  const first = tcpPorts[0];
  return { port: first.port, scheme: "http" };
}
var DashboardService = class {
  transport;
  activeSession = null;
  constructor(options) {
    this.transport = options.transport;
  }
  getStatus(context) {
    if (!this.activeSession) return null;
    if (context && this.activeSession.context !== context) return null;
    return this.toDto(this.activeSession);
  }
  async startDashboard(snapshot, contextName, signal) {
    const context = contextName.trim();
    if (!context) {
      throw new K8sTransportError("INVALID_PARAMS", "dashboard.start requires context.");
    }
    if (this.activeSession && this.activeSession.status === "running" && this.activeSession.context === context && this.activeSession.identityEpoch === snapshot.identityEpoch) {
      return {
        session: this.toDto(this.activeSession),
        reused: true
      };
    }
    const discovered = await this.discoverDashboardService(snapshot, context, signal);
    if (!discovered) {
      throw new K8sTransportError(
        "NOT_FOUND",
        "Kubernetes Dashboard Service was not found in the cluster (checked namespaces: kubernetes-dashboard, kube-system). Install Kubernetes Dashboard in the cluster first.",
        404
      );
    }
    if (this.activeSession) {
      await this.stop(this.activeSession.sessionId);
    }
    await this.transport.resolveAuth(snapshot, context, signal);
    const sessionId = `dash-${randomUUID3()}`;
    const sockets = /* @__PURE__ */ new Set();
    const server = http3.createServer();
    server.unref();
    const localPort = await new Promise((resolve, reject) => {
      const onError = (err) => {
        server.close();
        reject(
          new K8sTransportError(
            "UNAVAILABLE",
            `Failed to bind loopback Dashboard proxy: ${redactErrorMessage(err)}`
          )
        );
      };
      server.once("error", onError);
      server.listen(0, "127.0.0.1", () => {
        server.off("error", onError);
        const addr = server.address();
        if (!addr || typeof addr === "string") {
          server.close();
          reject(new K8sTransportError("INTERNAL_ERROR", "Failed to resolve Dashboard proxy port."));
          return;
        }
        resolve(addr.port);
      });
    });
    const record = {
      sessionId,
      context,
      identityEpoch: snapshot.identityEpoch,
      serviceName: discovered.name,
      serviceNamespace: discovered.namespace,
      servicePort: discovered.port,
      serviceScheme: discovered.scheme,
      localPort,
      status: "running",
      startedAt: Date.now(),
      snapshot,
      server,
      sockets
    };
    server.on("connection", (socket) => {
      sockets.add(socket);
      socket.once("close", () => sockets.delete(socket));
    });
    server.on("request", (req, res) => {
      void this.proxyRequest(record, req, res);
    });
    this.activeSession = record;
    return {
      session: this.toDto(record),
      reused: false
    };
  }
  async stop(sessionId) {
    const current = this.activeSession;
    if (!current) return false;
    if (sessionId && current.sessionId !== sessionId) return false;
    this.activeSession = null;
    current.status = "stopped";
    for (const sock of [...current.sockets]) {
      try {
        sock.destroy();
      } catch {
      }
    }
    current.sockets.clear();
    await new Promise((resolve) => {
      try {
        current.server.close(() => resolve());
      } catch {
        resolve();
      }
    });
    return true;
  }
  async stopAll() {
    await this.stop();
  }
  async discoverDashboardService(snapshot, context, signal) {
    for (const ns of DASHBOARD_CANDIDATE_NAMESPACES) {
      let list;
      try {
        const resp = await this.transport.requestJson(snapshot, context, {
          path: `/api/v1/namespaces/${encodeSeg(ns)}/services`,
          preferPartialMetadata: false,
          signal
        });
        list = resp.data;
      } catch (err) {
        if (err instanceof K8sTransportError && (err.code === "NOT_FOUND" || err.code === "FORBIDDEN")) {
          continue;
        }
        throw err;
      }
      const items = sortByName(
        (list.items ?? []).filter(isRecord2),
        (item) => getMetadata(item).name ?? ""
      );
      for (const svc of items) {
        if (!isDashboardService(svc)) continue;
        const meta = getMetadata(svc);
        const portInfo = selectDashboardPort(svc);
        if (meta.name && portInfo) {
          return {
            name: meta.name,
            namespace: meta.namespace ?? ns,
            port: portInfo.port,
            scheme: portInfo.scheme
          };
        }
      }
    }
    return null;
  }
  async proxyRequest(session, clientReq, clientRes) {
    if (session.status !== "running") {
      clientRes.writeHead(503, { "Content-Type": "text/plain; charset=utf-8" });
      clientRes.end("Dashboard proxy is stopped.");
      return;
    }
    if (!isValidLoopbackHostHeader(clientReq.headers.host, session.localPort)) {
      clientRes.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      clientRes.end("Dashboard proxy refused invalid Host header.");
      return;
    }
    const reqUrl = clientReq.url && clientReq.url.length > 0 ? clientReq.url : "/";
    if (hasUnsafeRequestPath(reqUrl)) {
      clientRes.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
      clientRes.end("Dashboard proxy refused invalid request path.");
      return;
    }
    let auth;
    try {
      auth = await this.transport.resolveAuth(session.snapshot, session.context);
    } catch (err) {
      const msg = redactErrorMessage(err);
      session.lastError = msg;
      if (!clientRes.headersSent) {
        clientRes.writeHead(502, { "Content-Type": "text/plain; charset=utf-8" });
        clientRes.end(`Dashboard auth error: ${msg}`);
      }
      return;
    }
    const serverUrl = new URL(auth.server);
    const serverBasePath = serverUrl.pathname.replace(/\/+$/, "");
    const serviceRef = `${session.serviceScheme}:${encodeSeg(session.serviceName)}:${session.servicePort}`;
    const proxyPrefix = `/api/v1/namespaces/${encodeSeg(session.serviceNamespace)}/services/${serviceRef}/proxy`;
    const expectedPrefix = `${serverBasePath}${proxyPrefix}`;
    let targetUrl;
    try {
      targetUrl = new URL(`${auth.server}${proxyPrefix}${reqUrl}`);
    } catch {
      clientRes.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
      clientRes.end("Dashboard proxy refused malformed request URL.");
      return;
    }
    if (targetUrl.origin !== serverUrl.origin || targetUrl.pathname !== expectedPrefix && !targetUrl.pathname.startsWith(`${expectedPrefix}/`)) {
      clientRes.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      clientRes.end("Dashboard proxy refused out-of-scope target path.");
      return;
    }
    const upstreamHeaders = {};
    for (const [key, value] of Object.entries(clientReq.headers)) {
      const lower = key.toLowerCase();
      if (STRIPPED_INBOUND_HEADERS.has(lower) || lower.startsWith("x-forwarded-") || value === void 0) {
        continue;
      }
      upstreamHeaders[lower] = Array.isArray(value) ? value.join(", ") : value;
    }
    upstreamHeaders["user-agent"] = "orca-kubernetes/1.0.0";
    for (const [k, v] of Object.entries(auth.headers)) {
      upstreamHeaders[k] = v;
    }
    const isHttps = targetUrl.protocol === "https:";
    const requestFn = isHttps ? https3.request : http3.request;
    const upstreamReq = requestFn(
      {
        protocol: targetUrl.protocol,
        hostname: targetUrl.hostname,
        port: targetUrl.port || (isHttps ? 443 : 80),
        path: `${targetUrl.pathname}${targetUrl.search}`,
        method: clientReq.method ?? "GET",
        headers: upstreamHeaders,
        agent: false,
        ...isHttps ? {
          ca: auth.ca,
          cert: auth.cert,
          key: auth.key,
          rejectUnauthorized: auth.rejectUnauthorized
        } : {}
      },
      (upstreamRes) => {
        const statusCode = upstreamRes.statusCode ?? 502;
        if (statusCode === 401) {
          this.transport.invalidateAuth(auth.cacheKey);
        }
        if (statusCode >= 300 && statusCode < 400) {
          const rawLocation = typeof upstreamRes.headers.location === "string" ? upstreamRes.headers.location : "";
          const safeLocation = sanitizeProxyRedirectLocation(rawLocation, expectedPrefix, proxyPrefix);
          if (safeLocation) {
            clientRes.writeHead(statusCode, { Location: safeLocation });
            upstreamRes.pipe(clientRes);
            return;
          }
          upstreamRes.resume();
          clientRes.writeHead(502, { "Content-Type": "text/plain; charset=utf-8" });
          clientRes.end("Dashboard upstream external redirect was refused for credential isolation.");
          return;
        }
        const responseHeaders = {};
        for (const [k, v] of Object.entries(upstreamRes.headers)) {
          const lower = k.toLowerCase();
          if (v === void 0 || HOP_BY_HOP_HEADERS.has(lower) || lower === "www-authenticate" || lower === "set-cookie") {
            continue;
          }
          responseHeaders[k] = v;
        }
        clientRes.writeHead(statusCode, responseHeaders);
        upstreamRes.pipe(clientRes);
      }
    );
    upstreamReq.on("error", (err) => {
      const msg = redactErrorMessage(err, auth.secretValues);
      session.lastError = msg;
      if (!clientRes.headersSent) {
        clientRes.writeHead(502, { "Content-Type": "text/plain; charset=utf-8" });
        clientRes.end(`Dashboard proxy upstream error: ${msg}`);
      } else {
        clientRes.destroy();
      }
    });
    clientReq.on("aborted", () => {
      upstreamReq.destroy();
    });
    clientReq.pipe(upstreamReq);
  }
  toDto(s) {
    return {
      sessionId: s.sessionId,
      context: s.context,
      serviceName: s.serviceName,
      serviceNamespace: s.serviceNamespace,
      servicePort: s.servicePort,
      serviceScheme: s.serviceScheme,
      localHost: "127.0.0.1",
      localPort: s.localPort,
      url: `http://127.0.0.1:${s.localPort}/`,
      status: s.status,
      startedAt: s.startedAt,
      ...s.lastError ? { lastError: s.lastError } : {}
    };
  }
};

// src/worker/sessions/exec-service.ts
import { StringDecoder as StringDecoder2 } from "node:string_decoder";

// src/worker/sessions/terminal-manager.ts
import { randomUUID as randomUUID4 } from "node:crypto";
import { StringDecoder } from "node:string_decoder";
var MAX_ACTIVE_TERMINALS = 6;
var TERMINAL_REATTACH_MAX_BYTES = 256 * 1024;
var TERMINAL_MAX_INPUT_BYTES = 64 * 1024;
var DEFAULT_TERMINAL_COMMAND = ["/bin/sh"];
var DEFAULT_COLS = 80;
var DEFAULT_ROWS = 24;
function clampCols(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) return DEFAULT_COLS;
  return Math.min(500, Math.max(10, Math.trunc(value)));
}
function clampRows(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) return DEFAULT_ROWS;
  return Math.min(200, Math.max(4, Math.trunc(value)));
}
function podHasContainer(pod, containerName) {
  const spec = isRecord2(pod.spec) ? pod.spec : {};
  const lists = [spec.containers, spec.initContainers, spec.ephemeralContainers];
  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (isRecord2(item) && item.name === containerName) {
        return true;
      }
    }
  }
  return false;
}
async function verifyLivePodContainer(transport, snapshot, params, signal) {
  const podPath = `/api/v1/namespaces/${encodeSeg(params.namespace)}/pods/${encodeSeg(params.podName)}`;
  const resp = await transport.requestJson(snapshot, params.context, {
    path: podPath,
    preferPartialMetadata: false,
    signal
  });
  const pod = isRecord2(resp.data) ? resp.data : {};
  const meta = getMetadata(pod);
  if (meta.uid && meta.uid !== params.podUid) {
    throw new K8sTransportError(
      "RESOURCE_CHANGED",
      `Pod "${params.namespace}/${params.podName}" was replaced (UID changed). Refresh before retrying.`,
      409,
      { expectedUid: params.podUid, liveUid: meta.uid }
    );
  }
  if (!podHasContainer(pod, params.container)) {
    throw new K8sTransportError(
      "NOT_FOUND",
      `Container "${params.container}" was not found in Pod "${params.namespace}/${params.podName}".`,
      404
    );
  }
}
var TerminalSessionManager = class {
  transport;
  wsClient;
  emitStream;
  isReadOnly;
  onSessionsChanged;
  batchIntervalMs;
  maxPushBatchBytes;
  maxReattachBytes;
  maxActiveSessions;
  sessions = /* @__PURE__ */ new Map();
  constructor(options) {
    this.transport = options.transport;
    this.wsClient = options.wsClient;
    this.emitStream = options.emitStream;
    this.isReadOnly = options.isReadOnly;
    this.onSessionsChanged = options.onSessionsChanged;
    this.batchIntervalMs = options.batchIntervalMs ?? TERMINAL_BATCH_INTERVAL_MS;
    this.maxPushBatchBytes = options.maxPushBatchBytes ?? MAX_PUSH_BATCH_BYTES;
    this.maxReattachBytes = options.maxReattachBytes ?? TERMINAL_REATTACH_MAX_BYTES;
    this.maxActiveSessions = options.maxActiveSessions ?? MAX_ACTIVE_TERMINALS;
  }
  activeCount() {
    let count = 0;
    for (const s of this.sessions.values()) {
      if (s.status === "connecting" || s.status === "connected") {
        count += 1;
      }
    }
    return count;
  }
  listSessions(context) {
    const out = [];
    for (const s of this.sessions.values()) {
      if (context && s.context !== context) continue;
      out.push(this.toDto(s));
    }
    out.sort((a, b) => a.startedAt - b.startedAt);
    return out;
  }
  async startSession(snapshot, req, signal) {
    if (this.isReadOnly()) {
      throw new K8sTransportError(
        "FORBIDDEN",
        "Interactive container terminal is blocked while Read-Only Mode is enabled.",
        403,
        { readOnlyMode: true }
      );
    }
    const context = typeof req.context === "string" ? req.context.trim() : "";
    const namespace = typeof req.namespace === "string" ? req.namespace.trim() : "";
    const podName = typeof req.podName === "string" ? req.podName.trim() : "";
    const podUid = typeof req.podUid === "string" ? req.podUid.trim() : "";
    const container = typeof req.container === "string" ? req.container.trim() : "";
    if (!context || !namespace || !podName || !podUid || !container) {
      throw new K8sTransportError(
        "INVALID_PARAMS",
        "terminal.start requires context, namespace, podName, podUid, and container."
      );
    }
    let command;
    if (req.command === void 0) {
      command = [...DEFAULT_TERMINAL_COMMAND];
    } else if (Array.isArray(req.command) && req.command.length > 0 && req.command.length <= 32 && req.command.every((arg) => typeof arg === "string" && arg.length > 0)) {
      command = [...req.command];
    } else {
      throw new K8sTransportError(
        "INVALID_PARAMS",
        "terminal.start command must be a non-empty array of non-empty strings."
      );
    }
    if (this.sessions.size >= this.maxActiveSessions * 2) {
      for (const [id, s] of this.sessions.entries()) {
        if (s.status === "closed" || s.status === "error") {
          this.sessions.delete(id);
          if (this.sessions.size < this.maxActiveSessions * 2) break;
        }
      }
    }
    if (this.activeCount() >= this.maxActiveSessions) {
      throw new K8sTransportError(
        "CONFLICT",
        `Maximum of ${this.maxActiveSessions} concurrent terminal sessions reached. Terminate an existing session first.`,
        409
      );
    }
    const cols = clampCols(req.cols);
    const rows = clampRows(req.rows);
    await verifyLivePodContainer(
      this.transport,
      snapshot,
      { context, namespace, podName, podUid, container },
      signal
    );
    const query = [
      ["container", container],
      ["stdin", "true"],
      ["stdout", "true"],
      ["stderr", "true"],
      ["tty", "true"],
      ...command.map((arg) => ["command", arg])
    ];
    const conn = await this.wsClient.connect(snapshot, context, {
      path: `/api/v1/namespaces/${encodeSeg(namespace)}/pods/${encodeSeg(podName)}/exec`,
      query,
      protocols: DEFAULT_WS_PROTOCOLS,
      signal,
      detachSignalOnResolve: true
    });
    const sessionId = `term-${randomUUID4()}`;
    const record = {
      sessionId,
      context,
      identityEpoch: snapshot.identityEpoch,
      namespace,
      podName,
      podUid,
      container,
      command,
      cols,
      rows,
      status: "connected",
      startedAt: Date.now(),
      seq: 0,
      conn,
      secretValues: conn.secretValues,
      stdoutDecoder: new StringDecoder("utf8"),
      stderrDecoder: new StringDecoder("utf8"),
      ring: [],
      ringBytes: 0,
      ringTruncated: false,
      pendingText: ""
    };
    this.sessions.set(sessionId, record);
    this.attachConnection(record, conn);
    conn.sendChannel(K8S_CHANNEL_RESIZE, JSON.stringify({ Width: cols, Height: rows }));
    conn.start();
    this.onSessionsChanged?.();
    return this.toDto(record);
  }
  sendInput(sessionId, data) {
    if (this.isReadOnly()) {
      throw new K8sTransportError(
        "FORBIDDEN",
        "Terminal input is blocked while Read-Only Mode is enabled.",
        403,
        { readOnlyMode: true }
      );
    }
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new K8sTransportError("NOT_FOUND", `Terminal session "${sessionId}" was not found.`, 404);
    }
    if (session.status !== "connected" || !session.conn?.isOpen) {
      throw new K8sTransportError("CONFLICT", `Terminal session "${sessionId}" is not connected.`, 409);
    }
    if (typeof data !== "string") {
      throw new K8sTransportError("INVALID_PARAMS", "terminal.input requires string data.");
    }
    if (Buffer.byteLength(data, "utf8") > TERMINAL_MAX_INPUT_BYTES) {
      throw new K8sTransportError("TOO_LARGE", "Terminal input chunk exceeds 64 KiB limit.");
    }
    if (data.length === 0) return true;
    return session.conn.sendChannel(K8S_CHANNEL_STDIN, data);
  }
  resize(sessionId, cols, rows) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new K8sTransportError("NOT_FOUND", `Terminal session "${sessionId}" was not found.`, 404);
    }
    if (session.status !== "connected" || !session.conn?.isOpen) {
      return false;
    }
    const safeCols = clampCols(cols);
    const safeRows = clampRows(rows);
    session.cols = safeCols;
    session.rows = safeRows;
    return session.conn.sendChannel(
      K8S_CHANNEL_RESIZE,
      JSON.stringify({ Width: safeCols, Height: safeRows })
    );
  }
  reattach(sessionId) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new K8sTransportError("NOT_FOUND", `Terminal session "${sessionId}" was not found.`, 404);
    }
    if (session.pendingText.length > 0) {
      this.flushPendingNow(session, false);
    }
    const snapshot = session.ring.map((c) => c.text).join("");
    return {
      session: this.toDto(session),
      snapshot,
      seq: session.seq,
      truncated: session.ringTruncated
    };
  }
  closeSession(sessionId) {
    const session = this.sessions.get(sessionId);
    if (!session) return false;
    this.teardownSession(session, true);
    this.sessions.delete(sessionId);
    this.onSessionsChanged?.();
    return true;
  }
  stopAll() {
    const hadAny = this.sessions.size > 0;
    for (const session of this.sessions.values()) {
      this.teardownSession(session, true);
    }
    this.sessions.clear();
    if (hadAny) {
      this.onSessionsChanged?.();
    }
  }
  attachConnection(session, conn) {
    conn.onChannel((channel, data) => {
      if (session.status === "closed" || session.status === "error") return;
      if (channel === K8S_CHANNEL_STDOUT) {
        const text = session.stdoutDecoder.write(data);
        if (text.length > 0) this.appendOutput(session, text);
      } else if (channel === K8S_CHANNEL_STDERR) {
        const text = session.stderrDecoder.write(data);
        if (text.length > 0) this.appendOutput(session, text);
      } else if (channel === K8S_CHANNEL_ERROR) {
        const parsed = parseK8sExecStatus(data, session.secretValues);
        session.exitCode = parsed.exitCode;
        if (parsed.status === "Failure" && parsed.message) {
          session.error = parsed.message;
        }
      }
    });
    conn.onError((err) => {
      if (session.status === "closed" || session.status === "error") return;
      session.error = redactErrorMessage(err, session.secretValues);
      session.status = "error";
      this.finishSessionStream(session);
    });
    conn.onClose((_code, reason) => {
      if (session.status === "closed" || session.status === "error") return;
      const tailOut = session.stdoutDecoder.end();
      const tailErr = session.stderrDecoder.end();
      if (tailOut) this.appendOutput(session, tailOut);
      if (tailErr) this.appendOutput(session, tailErr);
      if (reason && !session.error && session.exitCode !== 0 && session.exitCode !== void 0) {
        session.error = redactText(reason, session.secretValues);
      }
      session.status = session.error && session.exitCode === void 0 ? "error" : "closed";
      this.finishSessionStream(session);
    });
  }
  finishSessionStream(session) {
    session.conn = void 0;
    this.flushPendingNow(session, true);
    this.onSessionsChanged?.();
  }
  teardownSession(session, emitClosed) {
    if (session.flushTimer) {
      clearTimeout(session.flushTimer);
      session.flushTimer = void 0;
    }
    const wasActive = session.status === "connecting" || session.status === "connected";
    session.status = "closed";
    session.pendingText = "";
    const conn = session.conn;
    session.conn = void 0;
    if (conn) {
      try {
        conn.close(1e3, "Terminal closed");
      } catch {
      }
    }
    if (emitClosed && wasActive) {
      session.seq += 1;
      this.emitStream({
        streamId: session.sessionId,
        kind: "terminal",
        seq: session.seq,
        text: "",
        status: "closed",
        done: true,
        ...session.exitCode !== void 0 ? { exitCode: session.exitCode } : {},
        identityEpoch: session.identityEpoch
      });
    }
  }
  appendOutput(session, rawText) {
    const safeText = redactText(rawText, session.secretValues);
    if (!safeText) return;
    const bytes = Buffer.byteLength(safeText, "utf8");
    session.ring.push({ text: safeText, bytes });
    session.ringBytes += bytes;
    while (session.ringBytes > this.maxReattachBytes && session.ring.length > 1) {
      const dropped = session.ring.shift();
      if (!dropped) break;
      session.ringBytes -= dropped.bytes;
      session.ringTruncated = true;
    }
    if (session.ringBytes > this.maxReattachBytes && session.ring.length === 1) {
      const only = session.ring[0];
      const sliced = Buffer.from(only.text, "utf8").subarray(only.bytes - this.maxReattachBytes).toString("utf8");
      only.text = sliced;
      only.bytes = Buffer.byteLength(sliced, "utf8");
      session.ringBytes = only.bytes;
      session.ringTruncated = true;
    }
    session.pendingText += safeText;
    this.scheduleFlush(session);
  }
  scheduleFlush(session) {
    if (session.flushTimer) return;
    session.flushTimer = setTimeout(() => {
      session.flushTimer = void 0;
      this.flushPendingNow(session, false);
    }, this.batchIntervalMs);
  }
  flushPendingNow(session, forceTerminalEmit) {
    if (session.flushTimer) {
      clearTimeout(session.flushTimer);
      session.flushTimer = void 0;
    }
    const isDone = session.status === "closed" || session.status === "error";
    if (session.pendingText.length === 0) {
      if (forceTerminalEmit) {
        session.seq += 1;
        this.emitStream({
          streamId: session.sessionId,
          kind: "terminal",
          seq: session.seq,
          text: "",
          status: session.status,
          done: isDone,
          truncated: session.ringTruncated,
          ...session.exitCode !== void 0 ? { exitCode: session.exitCode } : {},
          ...session.error ? { error: session.error } : {},
          identityEpoch: session.identityEpoch
        });
      }
      return;
    }
    const buildPayload = (chunkText, hasMoreAfter) => ({
      streamId: session.sessionId,
      kind: "terminal",
      seq: session.seq + 1,
      text: chunkText,
      status: session.status,
      done: isDone && !hasMoreAfter,
      truncated: session.ringTruncated,
      ...session.exitCode !== void 0 && !hasMoreAfter ? { exitCode: session.exitCode } : {},
      ...session.error && !hasMoreAfter ? { error: session.error } : {},
      identityEpoch: session.identityEpoch
    });
    const fullText = session.pendingText;
    let emitText = fullText;
    let remaining = "";
    if (Buffer.byteLength(JSON.stringify(buildPayload(fullText, false)), "utf8") > this.maxPushBatchBytes) {
      let low = 1;
      let high = fullText.length;
      let best = 1;
      while (low <= high) {
        const mid = Math.floor((low + high) / 2);
        let cut = mid;
        if (cut > 1 && cut < fullText.length) {
          const prevCode = fullText.charCodeAt(cut - 1);
          if (prevCode >= 55296 && prevCode <= 56319) {
            cut -= 1;
          }
        }
        const candidate = buildPayload(fullText.slice(0, cut), true);
        if (Buffer.byteLength(JSON.stringify(candidate), "utf8") <= this.maxPushBatchBytes) {
          best = cut;
          low = mid + 1;
        } else {
          high = mid - 1;
        }
      }
      emitText = fullText.slice(0, best);
      remaining = fullText.slice(best);
    }
    session.pendingText = remaining;
    const hasMore = session.pendingText.length > 0;
    const payload = buildPayload(emitText, hasMore);
    session.seq = payload.seq;
    this.emitStream(payload);
    if (hasMore) {
      this.scheduleFlush(session);
    }
  }
  toDto(s) {
    return {
      sessionId: s.sessionId,
      context: s.context,
      namespace: s.namespace,
      podName: s.podName,
      podUid: s.podUid,
      container: s.container,
      command: [...s.command],
      cols: s.cols,
      rows: s.rows,
      status: s.status,
      seq: s.seq,
      startedAt: s.startedAt,
      ...s.exitCode !== void 0 ? { exitCode: s.exitCode } : {},
      ...s.error ? { error: s.error } : {}
    };
  }
};

// src/worker/sessions/exec-service.ts
var DEFAULT_EXEC_TIMEOUT_MS2 = 3e4;
var MAX_EXEC_TIMEOUT_MS = 115e3;
var MIN_EXEC_TIMEOUT_MS = 1e3;
var MAX_EXEC_ARGS = 64;
var MAX_EXEC_TOTAL_ARG_BYTES = 16 * 1024;
var MAX_EXEC_STREAM_BYTES = Math.floor((MAX_RESPONSE_BYTES - 24 * 1024) / 2);
var ExecService = class {
  transport;
  wsClient;
  isReadOnly;
  maxStreamBytes;
  constructor(options) {
    this.transport = options.transport;
    this.wsClient = options.wsClient;
    this.isReadOnly = options.isReadOnly;
    this.maxStreamBytes = options.maxStreamBytes ?? MAX_EXEC_STREAM_BYTES;
  }
  async runExec(snapshot, req, signal) {
    if (this.isReadOnly()) {
      throw new K8sTransportError(
        "FORBIDDEN",
        "Container Exec is blocked while Read-Only Mode is enabled.",
        403,
        { readOnlyMode: true }
      );
    }
    const context = typeof req.context === "string" ? req.context.trim() : "";
    const namespace = typeof req.namespace === "string" ? req.namespace.trim() : "";
    const podName = typeof req.podName === "string" ? req.podName.trim() : "";
    const podUid = typeof req.podUid === "string" ? req.podUid.trim() : "";
    const container = typeof req.container === "string" ? req.container.trim() : "";
    if (!context || !namespace || !podName || !podUid || !container) {
      throw new K8sTransportError(
        "INVALID_PARAMS",
        "exec.run requires context, namespace, podName, podUid, and container."
      );
    }
    if (!Array.isArray(req.command) || req.command.length === 0 || req.command.length > MAX_EXEC_ARGS || !req.command.every((arg) => typeof arg === "string") || req.command[0].trim().length === 0) {
      throw new K8sTransportError(
        "INVALID_PARAMS",
        `exec.run requires command to be a non-empty string[] (1..${MAX_EXEC_ARGS} arguments) with a non-empty executable.`
      );
    }
    const command = [...req.command];
    const totalArgBytes = command.reduce((acc, arg) => acc + Buffer.byteLength(arg, "utf8"), 0);
    if (totalArgBytes > MAX_EXEC_TOTAL_ARG_BYTES) {
      throw new K8sTransportError(
        "INVALID_PARAMS",
        `exec.run command arguments exceed the ${MAX_EXEC_TOTAL_ARG_BYTES}-byte limit.`
      );
    }
    const timeoutMs = typeof req.timeoutMs === "number" && Number.isFinite(req.timeoutMs) ? Math.min(MAX_EXEC_TIMEOUT_MS, Math.max(MIN_EXEC_TIMEOUT_MS, Math.trunc(req.timeoutMs))) : DEFAULT_EXEC_TIMEOUT_MS2;
    const startedAt = Date.now();
    await verifyLivePodContainer(
      this.transport,
      snapshot,
      { context, namespace, podName, podUid, container },
      signal
    );
    const query = [
      ["container", container],
      ["stdin", "false"],
      ["stdout", "true"],
      ["stderr", "true"],
      ["tty", "false"],
      ...command.map((arg) => ["command", arg])
    ];
    const conn = await this.wsClient.connect(snapshot, context, {
      path: `/api/v1/namespaces/${encodeSeg(namespace)}/pods/${encodeSeg(podName)}/exec`,
      query,
      protocols: DEFAULT_WS_PROTOCOLS,
      connectTimeoutMs: Math.min(timeoutMs, 2e4),
      signal,
      detachSignalOnResolve: false
    });
    return new Promise((resolve, reject) => {
      let settled = false;
      const stdoutDecoder = new StringDecoder2("utf8");
      const stderrDecoder = new StringDecoder2("utf8");
      const stdoutChunks = [];
      const stderrChunks = [];
      let stdoutBytes = 0;
      let stderrBytes = 0;
      let truncatedStdout = false;
      let truncatedStderr = false;
      const statusChunks = [];
      let parsedStatus = null;
      const appendBounded = (text, chunks, currentBytes) => {
        if (!text) return { nextBytes: currentBytes, truncated: false };
        if (currentBytes >= this.maxStreamBytes) {
          return { nextBytes: currentBytes, truncated: true };
        }
        const rawBuf = Buffer.from(text, "utf8");
        if (currentBytes + rawBuf.byteLength <= this.maxStreamBytes) {
          chunks.push(text);
          return { nextBytes: currentBytes + rawBuf.byteLength, truncated: false };
        }
        let take = this.maxStreamBytes - currentBytes;
        while (take > 0 && (rawBuf[take] & 192) === 128) {
          take -= 1;
        }
        if (take > 0) {
          chunks.push(rawBuf.subarray(0, take).toString("utf8"));
        }
        return { nextBytes: this.maxStreamBytes, truncated: true };
      };
      const cleanup = () => {
        clearTimeout(execTimer);
        signal?.removeEventListener("abort", onAbort);
      };
      const failOnce = (err) => {
        if (settled) return;
        settled = true;
        cleanup();
        conn.close(1001, "Aborted");
        reject(err);
      };
      const finishOnce = () => {
        if (settled) return;
        settled = true;
        cleanup();
        const tailOut = stdoutDecoder.end();
        if (tailOut) {
          const r = appendBounded(tailOut, stdoutChunks, stdoutBytes);
          stdoutBytes = r.nextBytes;
          if (r.truncated) truncatedStdout = true;
        }
        const tailErr = stderrDecoder.end();
        if (tailErr) {
          const r = appendBounded(tailErr, stderrChunks, stderrBytes);
          stderrBytes = r.nextBytes;
          if (r.truncated) truncatedStderr = true;
        }
        if (!parsedStatus && statusChunks.length > 0) {
          parsedStatus = parseK8sExecStatus(Buffer.concat(statusChunks), conn.secretValues);
        }
        const finalStatus = parsedStatus ?? { status: "Success", exitCode: 0 };
        let stdout = redactText(stdoutChunks.join(""), conn.secretValues);
        let stderr = redactText(stderrChunks.join(""), conn.secretValues);
        const fitJsonString = (value, maxJsonBytes) => {
          if (Buffer.byteLength(JSON.stringify(value), "utf8") <= maxJsonBytes) {
            return { text: value, trimmed: false };
          }
          let low = 0;
          let high = value.length;
          let best = 0;
          while (low <= high) {
            const mid = Math.floor((low + high) / 2);
            let cut = mid;
            if (cut > 0 && cut < value.length) {
              const prev = value.charCodeAt(cut - 1);
              if (prev >= 55296 && prev <= 56319) cut -= 1;
            }
            if (Buffer.byteLength(JSON.stringify(value.slice(0, cut)), "utf8") <= maxJsonBytes) {
              best = cut;
              low = mid + 1;
            } else {
              high = mid - 1;
            }
          }
          return { text: value.slice(0, best), trimmed: true };
        };
        const buildResult = () => ({
          context,
          namespace,
          podName,
          podUid,
          container,
          command,
          stdout,
          stderr,
          exitCode: finalStatus.exitCode,
          status: finalStatus.status,
          ...finalStatus.message ? { statusMessage: finalStatus.message } : {},
          ...truncatedStdout ? { truncatedStdout: true } : {},
          ...truncatedStderr ? { truncatedStderr: true } : {},
          durationMs: Math.max(0, Date.now() - startedAt)
        });
        let result = buildResult();
        if (Buffer.byteLength(JSON.stringify(result), "utf8") > MAX_RESPONSE_BYTES) {
          const perStreamJsonCap = Math.max(1024, Math.floor((MAX_RESPONSE_BYTES - 16 * 1024) / 2));
          const fittedOut = fitJsonString(stdout, perStreamJsonCap);
          if (fittedOut.trimmed) {
            stdout = fittedOut.text;
            truncatedStdout = true;
          }
          const fittedErr = fitJsonString(stderr, perStreamJsonCap);
          if (fittedErr.trimmed) {
            stderr = fittedErr.text;
            truncatedStderr = true;
          }
          result = buildResult();
        }
        resolve(result);
      };
      const onAbort = () => {
        failOnce(new K8sTransportError("CANCELLED", "Container Exec was cancelled."));
      };
      if (signal?.aborted) {
        onAbort();
        return;
      }
      signal?.addEventListener("abort", onAbort, { once: true });
      const execTimer = setTimeout(() => {
        failOnce(
          new K8sTransportError(
            "TIMEOUT",
            `Container Exec timed out after ${timeoutMs}ms.`
          )
        );
      }, timeoutMs);
      conn.onChannel((channel, data) => {
        if (settled) return;
        if (channel === K8S_CHANNEL_STDOUT) {
          const text = stdoutDecoder.write(data);
          const r = appendBounded(text, stdoutChunks, stdoutBytes);
          stdoutBytes = r.nextBytes;
          if (r.truncated) truncatedStdout = true;
        } else if (channel === K8S_CHANNEL_STDERR) {
          const text = stderrDecoder.write(data);
          const r = appendBounded(text, stderrChunks, stderrBytes);
          stderrBytes = r.nextBytes;
          if (r.truncated) truncatedStderr = true;
        } else if (channel === K8S_CHANNEL_ERROR) {
          if (data.byteLength > 0) {
            statusChunks.push(Buffer.from(data));
          }
        }
      });
      conn.onError((err) => {
        failOnce(
          new K8sTransportError(
            "UNAVAILABLE",
            `Container Exec failed: ${redactErrorMessage(err, conn.secretValues)}`
          )
        );
      });
      conn.onClose(() => {
        finishOnce();
      });
      conn.start();
    });
  }
};

// src/worker/sessions/handlers.ts
function strParam(params, key, fallback = "") {
  const value = params[key];
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : fallback;
}
function numParam(params, key) {
  const value = params[key];
  return typeof value === "number" && Number.isFinite(value) ? value : void 0;
}
function resourceParam(params) {
  return params.resource && typeof params.resource === "object" && !Array.isArray(params.resource) ? params.resource : void 0;
}
async function handlePhase4Operation(deps, input, signal) {
  const snapshot = deps.getSnapshot();
  const epoch = snapshot.identityEpoch;
  const params = input.params ?? {};
  const resolveContext2 = () => strParam(params, "context") || input.context || snapshot.activeContext || "";
  const resolveNamespace = () => strParam(params, "namespace") || input.namespace || snapshot.activeNamespace || "default";
  const requireValidEpoch = () => {
    if (!input.identityEpoch || input.identityEpoch !== epoch) {
      return errorResponse(
        "EXPIRED",
        "Client identityEpoch is missing or stale. Refresh explorer state before retrying.",
        { expectedEpoch: epoch },
        epoch
      );
    }
    return null;
  };
  switch (input.op) {
    case "terminal.start": {
      const epochErr = requireValidEpoch();
      if (epochErr) return epochErr;
      const context = resolveContext2();
      const namespace = resolveNamespace();
      const podName = strParam(params, "podName");
      const podUid = strParam(params, "podUid");
      const container = strParam(params, "container");
      const command = Array.isArray(params.command) ? params.command : void 0;
      const session = await deps.terminalManager.startSession(
        snapshot,
        {
          context,
          namespace,
          podName,
          podUid,
          container,
          command,
          cols: numParam(params, "cols"),
          rows: numParam(params, "rows")
        },
        signal
      );
      return okResponse(session, epoch);
    }
    case "terminal.input": {
      const sessionId = strParam(params, "sessionId");
      if (!sessionId || typeof params.data !== "string") {
        return errorResponse("INVALID_PARAMS", "terminal.input requires sessionId and string data.", void 0, epoch);
      }
      const accepted = deps.terminalManager.sendInput(sessionId, params.data);
      return okResponse({ accepted }, epoch);
    }
    case "terminal.resize": {
      const sessionId = strParam(params, "sessionId");
      const cols = numParam(params, "cols");
      const rows = numParam(params, "rows");
      if (!sessionId || cols === void 0 || rows === void 0) {
        return errorResponse("INVALID_PARAMS", "terminal.resize requires sessionId, cols, and rows.", void 0, epoch);
      }
      const resized = deps.terminalManager.resize(sessionId, cols, rows);
      return okResponse({ resized }, epoch);
    }
    case "terminal.reattach": {
      const sessionId = strParam(params, "sessionId");
      if (!sessionId) {
        return errorResponse("INVALID_PARAMS", "terminal.reattach requires sessionId.", void 0, epoch);
      }
      const reattached = deps.terminalManager.reattach(sessionId);
      return okResponse(reattached, epoch);
    }
    case "terminal.list": {
      const context = strParam(params, "context") || void 0;
      const sessions = deps.terminalManager.listSessions(context);
      return okResponse({ sessions }, epoch);
    }
    case "terminal.close": {
      const sessionId = strParam(params, "sessionId");
      if (!sessionId) {
        return errorResponse("INVALID_PARAMS", "terminal.close requires sessionId.", void 0, epoch);
      }
      const closed = deps.terminalManager.closeSession(sessionId);
      return okResponse({ closed }, epoch);
    }
    case "exec.run": {
      const epochErr = requireValidEpoch();
      if (epochErr) return epochErr;
      const context = resolveContext2();
      const namespace = resolveNamespace();
      const podName = strParam(params, "podName");
      const podUid = strParam(params, "podUid");
      const container = strParam(params, "container");
      const command = params.command;
      const result = await deps.execService.runExec(
        snapshot,
        {
          context,
          namespace,
          podName,
          podUid,
          container,
          command,
          timeoutMs: numParam(params, "timeoutMs")
        },
        signal
      );
      return okResponse(result, epoch);
    }
    case "portforward.inspectTarget": {
      const context = resolveContext2();
      const resource = resourceParam(params);
      if (!context || !resource) {
        return errorResponse("INVALID_PARAMS", "portforward.inspectTarget requires context and resource.", void 0, epoch);
      }
      const info = await deps.portForwardManager.inspectTarget(snapshot, { context, resource }, signal);
      return okResponse(info, epoch);
    }
    case "portforward.start": {
      const epochErr = requireValidEpoch();
      if (epochErr) return epochErr;
      const context = resolveContext2();
      const resource = resourceParam(params);
      const remotePort = numParam(params, "remotePort");
      if (!context || !resource || remotePort === void 0) {
        return errorResponse("INVALID_PARAMS", "portforward.start requires context, resource, and remotePort.", void 0, epoch);
      }
      const session = await deps.portForwardManager.startForward(
        snapshot,
        {
          context,
          resource,
          remotePort,
          localPort: numParam(params, "localPort"),
          backendPodName: strParam(params, "backendPodName") || void 0,
          backendPodUid: strParam(params, "backendPodUid") || void 0
        },
        signal
      );
      return okResponse(session, epoch);
    }
    case "portforward.list": {
      const context = strParam(params, "context") || void 0;
      const sessions = deps.portForwardManager.listSessions(context);
      return okResponse({ sessions }, epoch);
    }
    case "portforward.stop": {
      const sessionId = strParam(params, "sessionId");
      if (!sessionId) {
        return errorResponse("INVALID_PARAMS", "portforward.stop requires sessionId.", void 0, epoch);
      }
      const stopped = await deps.portForwardManager.stopForward(sessionId);
      return okResponse({ stopped }, epoch);
    }
    case "dashboard.start": {
      const epochErr = requireValidEpoch();
      if (epochErr) return epochErr;
      const context = resolveContext2();
      if (!context) {
        return errorResponse("INVALID_PARAMS", "dashboard.start requires context.", void 0, epoch);
      }
      const result = await deps.dashboardService.startDashboard(snapshot, context, signal);
      return okResponse(result, epoch);
    }
    case "dashboard.status": {
      const context = strParam(params, "context") || void 0;
      const session = deps.dashboardService.getStatus(context);
      return okResponse({ session }, epoch);
    }
    case "dashboard.stop": {
      const sessionId = strParam(params, "sessionId") || void 0;
      const stopped = await deps.dashboardService.stop(sessionId);
      return okResponse({ stopped }, epoch);
    }
    default:
      return null;
  }
}

// src/worker/sessions/portforward-manager.ts
import { randomUUID as randomUUID5 } from "node:crypto";
import net from "node:net";
var MAX_ACTIVE_PORT_FORWARDS = 16;
var PF_SEND_CHUNK_BYTES = 64 * 1024;
function isValidPort(value) {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 65535;
}
function isTcpProtocol(protocol) {
  if (protocol === void 0 || protocol === null || protocol === "") return true;
  return typeof protocol === "string" && protocol.toUpperCase() === "TCP";
}
function normalizeTargetKind(resource) {
  const raw = (resource.kind ?? "").toLowerCase();
  if (raw === "pod" || resource.plural === "pods") return "Pod";
  if (raw === "service" || resource.plural === "services") return "Service";
  if (raw === "deployment" || resource.plural === "deployments") return "Deployment";
  throw new K8sTransportError(
    "INVALID_PARAMS",
    `Port forwarding is supported only for Pod, Service, and Deployment targets (received "${resource.kind ?? "unknown"}").`
  );
}
function extractPodTcpPorts(pod) {
  const spec = isRecord2(pod.spec) ? pod.spec : {};
  const containers = Array.isArray(spec.containers) ? spec.containers : [];
  const ports = [];
  for (const container of containers) {
    if (!isRecord2(container)) continue;
    const containerName = typeof container.name === "string" ? container.name : void 0;
    const cPorts = Array.isArray(container.ports) ? container.ports : [];
    for (const p of cPorts) {
      if (!isRecord2(p)) continue;
      if (!isTcpProtocol(p.protocol)) continue;
      if (!isValidPort(p.containerPort)) continue;
      ports.push({
        port: p.containerPort,
        protocol: "TCP",
        ...typeof p.name === "string" && p.name ? { name: p.name } : {},
        ...containerName ? { containerName } : {}
      });
    }
  }
  return ports;
}
function extractServiceTcpPorts(service) {
  const spec = isRecord2(service.spec) ? service.spec : {};
  const sPorts = Array.isArray(spec.ports) ? spec.ports : [];
  const ports = [];
  for (const p of sPorts) {
    if (!isRecord2(p)) continue;
    if (!isTcpProtocol(p.protocol)) continue;
    if (!isValidPort(p.port)) continue;
    const rawTarget = p.targetPort;
    const targetPort = isValidPort(rawTarget) || typeof rawTarget === "string" && rawTarget.trim().length > 0 ? rawTarget : p.port;
    ports.push({
      port: p.port,
      targetPort,
      protocol: "TCP",
      ...typeof p.name === "string" && p.name ? { name: p.name } : {}
    });
  }
  return ports;
}
function extractDeploymentTemplateTcpPorts(dep) {
  const spec = isRecord2(dep.spec) ? dep.spec : {};
  const template = isRecord2(spec.template) ? spec.template : {};
  return extractPodTcpPorts(template);
}
function findNamedPortOnPod(pod, portName) {
  const ports = extractPodTcpPorts(pod);
  const match = ports.find((p) => p.name === portName);
  return match?.port;
}
function sortBackendPods(pods) {
  return [...pods].sort((a, b) => {
    const aRunning = a.status === "Running" ? 0 : 1;
    const bRunning = b.status === "Running" ? 0 : 1;
    if (aRunning !== bRunning) return aRunning - bRunning;
    if (a.ready !== b.ready) return a.ready ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}
function mapPodToBackendOption(pod, fallbackNs) {
  const meta = getMetadata(pod);
  if (!meta.name || !meta.uid) return null;
  const derived = derivePodStatus(pod);
  const ready = derived.status === "Running" && (derived.totalCount === 0 || derived.readyCount >= derived.totalCount);
  return {
    name: meta.name,
    namespace: meta.namespace ?? fallbackNs,
    uid: meta.uid,
    status: derived.status,
    ready,
    ports: extractPodTcpPorts(pod)
  };
}
var PortForwardManager = class {
  transport;
  wsClient;
  emitStream;
  onSessionsChanged;
  maxActiveSessions;
  sessions = /* @__PURE__ */ new Map();
  constructor(options) {
    this.transport = options.transport;
    this.wsClient = options.wsClient;
    this.emitStream = options.emitStream;
    this.onSessionsChanged = options.onSessionsChanged;
    this.maxActiveSessions = options.maxActiveSessions ?? MAX_ACTIVE_PORT_FORWARDS;
  }
  activeCount() {
    let count = 0;
    for (const s of this.sessions.values()) {
      if (s.status === "active") count += 1;
    }
    return count;
  }
  listSessions(context) {
    const out = [];
    for (const s of this.sessions.values()) {
      if (context && s.context !== context) continue;
      out.push(this.toDto(s));
    }
    out.sort((a, b) => a.startedAt - b.startedAt);
    return out;
  }
  async inspectTarget(snapshot, params, signal) {
    const context = typeof params.context === "string" ? params.context.trim() : "";
    const resource = params.resource;
    if (!context || !resource || !resource.name) {
      throw new K8sTransportError("INVALID_PARAMS", "portforward.inspectTarget requires context and resource.name.");
    }
    const targetKind = normalizeTargetKind(resource);
    const ns = resource.namespace ?? snapshot.activeNamespace ?? snapshot.contexts.get(context)?.namespace ?? "default";
    if (targetKind === "Pod") {
      const resp = await this.transport.requestJson(snapshot, context, {
        path: `/api/v1/namespaces/${encodeSeg(ns)}/pods/${encodeSeg(resource.name)}`,
        preferPartialMetadata: false,
        signal
      });
      const pod = isRecord2(resp.data) ? resp.data : {};
      const meta2 = getMetadata(pod);
      const declaredTcpPorts2 = extractPodTcpPorts(pod);
      return {
        context,
        targetKind: "Pod",
        name: meta2.name ?? resource.name,
        namespace: meta2.namespace ?? ns,
        uid: meta2.uid ?? resource.uid,
        declaredTcpPorts: declaredTcpPorts2,
        defaultRemotePort: declaredTcpPorts2[0]?.port,
        requiresPodSelection: false
      };
    }
    if (targetKind === "Service") {
      const resp = await this.transport.requestJson(snapshot, context, {
        path: `/api/v1/namespaces/${encodeSeg(ns)}/services/${encodeSeg(resource.name)}`,
        preferPartialMetadata: false,
        signal
      });
      const svc = isRecord2(resp.data) ? resp.data : {};
      const meta2 = getMetadata(svc);
      const declaredTcpPorts2 = extractServiceTcpPorts(svc);
      return {
        context,
        targetKind: "Service",
        name: meta2.name ?? resource.name,
        namespace: meta2.namespace ?? ns,
        uid: meta2.uid ?? resource.uid,
        declaredTcpPorts: declaredTcpPorts2,
        defaultRemotePort: declaredTcpPorts2[0]?.port,
        requiresPodSelection: false
      };
    }
    const depResp = await this.transport.requestJson(snapshot, context, {
      path: `/apis/apps/v1/namespaces/${encodeSeg(ns)}/deployments/${encodeSeg(resource.name)}`,
      preferPartialMetadata: false,
      signal
    });
    const dep = isRecord2(depResp.data) ? depResp.data : {};
    const meta = getMetadata(dep);
    const spec = isRecord2(dep.spec) ? dep.spec : {};
    const declaredTcpPorts = extractDeploymentTemplateTcpPorts(dep);
    const sel = buildControllerLabelSelector(spec.selector);
    if (!sel.valid) {
      return {
        context,
        targetKind: "Deployment",
        name: meta.name ?? resource.name,
        namespace: meta.namespace ?? ns,
        uid: meta.uid ?? resource.uid,
        declaredTcpPorts,
        defaultRemotePort: declaredTcpPorts[0]?.port,
        requiresPodSelection: true,
        backendPods: [],
        warning: sel.reason
      };
    }
    const podsResp = await this.transport.requestJson(snapshot, context, {
      path: `/api/v1/namespaces/${encodeSeg(ns)}/pods`,
      query: { labelSelector: sel.selector },
      preferPartialMetadata: false,
      signal
    });
    const podItems = (podsResp.data.items ?? []).filter(isRecord2);
    const backendPods = sortBackendPods(
      podItems.map((p) => mapPodToBackendOption(p, ns)).filter((p) => p !== null)
    );
    const fallbackPort = declaredTcpPorts[0]?.port ?? backendPods[0]?.ports[0]?.port;
    return {
      context,
      targetKind: "Deployment",
      name: meta.name ?? resource.name,
      namespace: meta.namespace ?? ns,
      uid: meta.uid ?? resource.uid,
      declaredTcpPorts,
      defaultRemotePort: fallbackPort,
      requiresPodSelection: true,
      backendPods
    };
  }
  async startForward(snapshot, req, signal) {
    const context = typeof req.context === "string" ? req.context.trim() : "";
    if (!context || !req.resource || !req.resource.name) {
      throw new K8sTransportError("INVALID_PARAMS", "portforward.start requires context and resource.name.");
    }
    if (!isValidPort(req.remotePort)) {
      throw new K8sTransportError("INVALID_PARAMS", "remotePort must be an integer between 1 and 65535.");
    }
    let requestedLocalPort = 0;
    if (req.localPort !== void 0 && req.localPort !== 0) {
      if (!isValidPort(req.localPort)) {
        throw new K8sTransportError("INVALID_PARAMS", "localPort must be an integer between 1 and 65535 (or 0/omitted for auto).");
      }
      requestedLocalPort = req.localPort;
    }
    if (this.activeCount() >= this.maxActiveSessions) {
      throw new K8sTransportError(
        "CONFLICT",
        `Maximum of ${this.maxActiveSessions} concurrent port forwards reached. Stop an existing session first.`,
        409
      );
    }
    const targetKind = normalizeTargetKind(req.resource);
    const ns = req.resource.namespace ?? snapshot.activeNamespace ?? snapshot.contexts.get(context)?.namespace ?? "default";
    const resolved = await this.resolveTargetPod(snapshot, {
      context,
      namespace: ns,
      targetKind,
      resource: req.resource,
      remotePort: req.remotePort,
      backendPodName: req.backendPodName,
      backendPodUid: req.backendPodUid,
      signal
    });
    await this.transport.resolveAuth(snapshot, context, signal);
    const sessionId = `pf-${randomUUID5()}`;
    const server = net.createServer({ allowHalfOpen: true });
    server.unref();
    const boundPort = await new Promise((resolve, reject) => {
      const onError = (err) => {
        server.close();
        if (err.code === "EADDRINUSE") {
          reject(
            new K8sTransportError(
              "CONFLICT",
              `Local port ${requestedLocalPort} is already in use on 127.0.0.1.`,
              409,
              { localPort: requestedLocalPort }
            )
          );
          return;
        }
        if (err.code === "EACCES") {
          reject(
            new K8sTransportError(
              "FORBIDDEN",
              `Permission denied binding local port ${requestedLocalPort} on 127.0.0.1.`,
              403,
              { localPort: requestedLocalPort }
            )
          );
          return;
        }
        reject(
          new K8sTransportError(
            "UNAVAILABLE",
            `Failed to bind loopback port-forward listener: ${redactErrorMessage(err)}`
          )
        );
      };
      server.once("error", onError);
      server.listen(requestedLocalPort, "127.0.0.1", () => {
        server.off("error", onError);
        const addr = server.address();
        if (!addr || typeof addr === "string") {
          server.close();
          reject(new K8sTransportError("INTERNAL_ERROR", "Failed to resolve bound loopback port."));
          return;
        }
        resolve(addr.port);
      });
    });
    const record = {
      sessionId,
      context,
      identityEpoch: snapshot.identityEpoch,
      targetKind,
      targetName: resolved.targetName,
      namespace: ns,
      targetUid: resolved.targetUid,
      podName: resolved.podName,
      podUid: resolved.podUid,
      localPort: boundPort,
      remotePort: req.remotePort,
      podRemotePort: resolved.podRemotePort,
      status: "active",
      activeConnections: 0,
      totalConnections: 0,
      bytesIn: 0,
      bytesOut: 0,
      startedAt: Date.now(),
      seq: 0,
      snapshot,
      server,
      sockets: /* @__PURE__ */ new Set(),
      wsConnections: /* @__PURE__ */ new Set()
    };
    server.on("connection", (socket) => {
      this.handleTcpConnection(record, socket);
    });
    server.on("error", (err) => {
      record.lastError = redactErrorMessage(err);
      record.status = "error";
      this.emitSessionUpdate(record, false);
    });
    this.sessions.set(sessionId, record);
    this.emitSessionUpdate(record, false);
    this.onSessionsChanged?.();
    return this.toDto(record);
  }
  async stopForward(sessionId) {
    const session = this.sessions.get(sessionId);
    if (!session) return false;
    this.sessions.delete(sessionId);
    await this.teardownSession(session);
    this.onSessionsChanged?.();
    return true;
  }
  async stopAll() {
    const all = [...this.sessions.values()];
    this.sessions.clear();
    await Promise.all(all.map((s) => this.teardownSession(s)));
    if (all.length > 0) {
      this.onSessionsChanged?.();
    }
  }
  async teardownSession(session) {
    session.status = "stopped";
    for (const ws of [...session.wsConnections]) {
      try {
        ws.close(1e3, "Port forward stopped");
      } catch {
      }
    }
    session.wsConnections.clear();
    for (const sock of [...session.sockets]) {
      try {
        sock.destroy();
      } catch {
      }
    }
    session.sockets.clear();
    session.activeConnections = 0;
    await new Promise((resolve) => {
      try {
        session.server.close(() => resolve());
      } catch {
        resolve();
      }
    });
    this.emitSessionUpdate(session, true);
  }
  handleTcpConnection(session, socket) {
    if (session.status !== "active") {
      socket.destroy();
      return;
    }
    socket.pause();
    session.sockets.add(socket);
    session.activeConnections += 1;
    session.totalConnections += 1;
    let closed = false;
    let wsConn;
    const cleanupConnection = () => {
      if (closed) return;
      closed = true;
      session.sockets.delete(socket);
      session.activeConnections = Math.max(0, session.activeConnections - 1);
      if (wsConn) {
        session.wsConnections.delete(wsConn);
        if (wsConn.isOpen) {
          wsConn.close(1e3, "TCP client closed");
        }
        wsConn = void 0;
      }
      if (!socket.destroyed) {
        try {
          socket.destroy();
        } catch {
        }
      }
    };
    socket.on("error", () => {
      cleanupConnection();
    });
    socket.on("close", () => {
      cleanupConnection();
    });
    void this.wsClient.connect(session.snapshot, session.context, {
      path: `/api/v1/namespaces/${encodeSeg(session.namespace)}/pods/${encodeSeg(session.podName)}/portforward`,
      query: [["ports", String(session.podRemotePort)]],
      protocols: ["v4.channel.k8s.io"],
      detachSignalOnResolve: true
    }).then((conn) => {
      if (closed || session.status !== "active" || socket.destroyed) {
        conn.close(1e3, "Connection cancelled");
        cleanupConnection();
        return;
      }
      wsConn = conn;
      session.wsConnections.add(conn);
      let dataAckRemaining = 2;
      let errorAckRemaining = 2;
      const errorChunks = [];
      conn.onChannel((channel, data) => {
        if (closed) return;
        if (channel === K8S_PF_CHANNEL_DATA) {
          let payload = data;
          if (dataAckRemaining > 0) {
            const strip = Math.min(dataAckRemaining, payload.byteLength);
            dataAckRemaining -= strip;
            payload = payload.subarray(strip);
          }
          if (payload.byteLength > 0 && !socket.destroyed) {
            session.bytesIn += payload.byteLength;
            socket.write(payload);
          }
          return;
        }
        if (channel === K8S_PF_CHANNEL_ERROR) {
          let payload = data;
          if (errorAckRemaining > 0) {
            const strip = Math.min(errorAckRemaining, payload.byteLength);
            errorAckRemaining -= strip;
            payload = payload.subarray(strip);
          }
          if (payload.byteLength > 0) {
            errorChunks.push(Buffer.from(payload));
            const rawMsg = Buffer.concat(errorChunks).toString("utf8").trim();
            if (rawMsg) {
              session.lastError = redactText(rawMsg, conn.secretValues);
              this.emitSessionUpdate(session, false);
            }
          }
        }
      });
      conn.onError((err) => {
        session.lastError = redactErrorMessage(err, conn.secretValues);
        this.emitSessionUpdate(session, false);
        cleanupConnection();
      });
      conn.onClose(() => {
        if (!socket.destroyed) {
          try {
            socket.end();
          } catch {
          }
        }
        cleanupConnection();
      });
      socket.on("data", (chunk) => {
        if (closed || !conn.isOpen) return;
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        session.bytesOut += buf.byteLength;
        for (let offset = 0; offset < buf.byteLength; offset += PF_SEND_CHUNK_BYTES) {
          const slice = buf.subarray(offset, Math.min(buf.byteLength, offset + PF_SEND_CHUNK_BYTES));
          conn.sendChannel(K8S_PF_CHANNEL_DATA, slice);
        }
      });
      conn.start();
      socket.resume();
    }).catch((err) => {
      session.lastError = redactErrorMessage(err);
      this.emitSessionUpdate(session, false);
      cleanupConnection();
    });
  }
  async resolveTargetPod(snapshot, params) {
    const { context, namespace, targetKind, resource, remotePort, signal } = params;
    if (targetKind === "Pod") {
      const podResp = await this.transport.requestJson(snapshot, context, {
        path: `/api/v1/namespaces/${encodeSeg(namespace)}/pods/${encodeSeg(resource.name)}`,
        preferPartialMetadata: false,
        signal
      });
      const pod = isRecord2(podResp.data) ? podResp.data : {};
      const meta = getMetadata(pod);
      if (resource.uid && meta.uid && meta.uid !== resource.uid) {
        throw new K8sTransportError(
          "RESOURCE_CHANGED",
          `Pod "${namespace}/${resource.name}" was replaced (UID changed). Refresh before retrying.`,
          409,
          { expectedUid: resource.uid, liveUid: meta.uid }
        );
      }
      return {
        targetName: meta.name ?? resource.name,
        targetUid: meta.uid,
        podName: meta.name ?? resource.name,
        podUid: meta.uid ?? resource.uid ?? "",
        podRemotePort: remotePort
      };
    }
    if (targetKind === "Service") {
      const svcResp = await this.transport.requestJson(snapshot, context, {
        path: `/api/v1/namespaces/${encodeSeg(namespace)}/services/${encodeSeg(resource.name)}`,
        preferPartialMetadata: false,
        signal
      });
      const svc = isRecord2(svcResp.data) ? svcResp.data : {};
      const meta = getMetadata(svc);
      if (resource.uid && meta.uid && meta.uid !== resource.uid) {
        throw new K8sTransportError(
          "RESOURCE_CHANGED",
          `Service "${namespace}/${resource.name}" was replaced (UID changed). Refresh before retrying.`,
          409,
          { expectedUid: resource.uid, liveUid: meta.uid }
        );
      }
      const spec = isRecord2(svc.spec) ? svc.spec : {};
      const sel2 = buildServiceLabelSelector(spec.selector);
      if (!sel2.valid) {
        throw new K8sTransportError(
          "INVALID_PARAMS",
          `Service "${namespace}/${resource.name}" does not have a valid Pod selector (${sel2.reason}).`
        );
      }
      const podsResp2 = await this.transport.requestJson(snapshot, context, {
        path: `/api/v1/namespaces/${encodeSeg(namespace)}/pods`,
        query: { labelSelector: sel2.selector },
        preferPartialMetadata: false,
        signal
      });
      const podItems = sortByName(
        (podsResp2.data.items ?? []).filter(isRecord2),
        (p) => getMetadata(p).name ?? ""
      );
      if (podItems.length === 0) {
        throw new K8sTransportError(
          "NOT_FOUND",
          `No backend Pods found matching Service "${namespace}/${resource.name}".`,
          404
        );
      }
      const rankedPods = [...podItems].sort((a, b) => {
        const da = derivePodStatus(a);
        const db = derivePodStatus(b);
        const aRun = da.status === "Running" ? 0 : 1;
        const bRun = db.status === "Running" ? 0 : 1;
        if (aRun !== bRun) return aRun - bRun;
        const aReady = da.readyCount >= da.totalCount && da.totalCount > 0 ? 0 : 1;
        const bReady = db.readyCount >= db.totalCount && db.totalCount > 0 ? 0 : 1;
        if (aReady !== bReady) return aReady - bReady;
        return (getMetadata(a).name ?? "").localeCompare(getMetadata(b).name ?? "");
      });
      const chosenPod = rankedPods[0];
      const podMeta2 = getMetadata(chosenPod);
      const svcPorts = extractServiceTcpPorts(svc);
      const matchedSvcPort = svcPorts.find((p) => p.port === remotePort);
      let podRemotePort = remotePort;
      if (matchedSvcPort?.targetPort !== void 0) {
        if (typeof matchedSvcPort.targetPort === "number") {
          podRemotePort = matchedSvcPort.targetPort;
        } else {
          const namedPort = findNamedPortOnPod(chosenPod, matchedSvcPort.targetPort);
          if (!namedPort) {
            throw new K8sTransportError(
              "NOT_FOUND",
              `Named targetPort "${matchedSvcPort.targetPort}" on Service "${resource.name}" was not found on backend Pod "${podMeta2.name}".`,
              404
            );
          }
          podRemotePort = namedPort;
        }
      }
      return {
        targetName: meta.name ?? resource.name,
        targetUid: meta.uid,
        podName: podMeta2.name ?? "",
        podUid: podMeta2.uid ?? "",
        podRemotePort
      };
    }
    const backendPodName = typeof params.backendPodName === "string" ? params.backendPodName.trim() : "";
    if (!backendPodName) {
      throw new K8sTransportError(
        "INVALID_PARAMS",
        "Port forwarding a Deployment requires an explicit backendPodName selected by the user."
      );
    }
    const depResp = await this.transport.requestJson(snapshot, context, {
      path: `/apis/apps/v1/namespaces/${encodeSeg(namespace)}/deployments/${encodeSeg(resource.name)}`,
      preferPartialMetadata: false,
      signal
    });
    const dep = isRecord2(depResp.data) ? depResp.data : {};
    const depMeta = getMetadata(dep);
    if (resource.uid && depMeta.uid && depMeta.uid !== resource.uid) {
      throw new K8sTransportError(
        "RESOURCE_CHANGED",
        `Deployment "${namespace}/${resource.name}" was replaced (UID changed). Refresh before retrying.`,
        409,
        { expectedUid: resource.uid, liveUid: depMeta.uid }
      );
    }
    const depSpec = isRecord2(dep.spec) ? dep.spec : {};
    const sel = buildControllerLabelSelector(depSpec.selector);
    if (!sel.valid) {
      throw new K8sTransportError(
        "INVALID_PARAMS",
        `Deployment "${namespace}/${resource.name}" does not have a valid selector (${sel.reason}).`
      );
    }
    const podsResp = await this.transport.requestJson(snapshot, context, {
      path: `/api/v1/namespaces/${encodeSeg(namespace)}/pods`,
      query: { labelSelector: sel.selector },
      preferPartialMetadata: false,
      signal
    });
    const matchedPod = (podsResp.data.items ?? []).filter(isRecord2).find((p) => getMetadata(p).name === backendPodName);
    if (!matchedPod) {
      throw new K8sTransportError(
        "NOT_FOUND",
        `Selected backend Pod "${backendPodName}" does not belong to Deployment "${namespace}/${resource.name}".`,
        404
      );
    }
    const podMeta = getMetadata(matchedPod);
    if (params.backendPodUid && podMeta.uid && podMeta.uid !== params.backendPodUid) {
      throw new K8sTransportError(
        "RESOURCE_CHANGED",
        `Selected backend Pod "${backendPodName}" was replaced (UID changed). Re-select a backend Pod.`,
        409,
        { expectedUid: params.backendPodUid, liveUid: podMeta.uid }
      );
    }
    return {
      targetName: depMeta.name ?? resource.name,
      targetUid: depMeta.uid,
      podName: podMeta.name ?? backendPodName,
      podUid: podMeta.uid ?? params.backendPodUid ?? "",
      podRemotePort: remotePort
    };
  }
  emitSessionUpdate(session, done) {
    session.seq += 1;
    this.emitStream({
      streamId: session.sessionId,
      kind: "portforward",
      seq: session.seq,
      items: [this.toDto(session)],
      status: session.status,
      done,
      ...session.lastError ? { error: session.lastError } : {},
      identityEpoch: session.identityEpoch
    });
  }
  toDto(s) {
    return {
      sessionId: s.sessionId,
      context: s.context,
      targetKind: s.targetKind,
      targetName: s.targetName,
      namespace: s.namespace,
      ...s.targetUid ? { targetUid: s.targetUid } : {},
      podName: s.podName,
      podUid: s.podUid,
      localHost: "127.0.0.1",
      localPort: s.localPort,
      remotePort: s.remotePort,
      podRemotePort: s.podRemotePort,
      url: `http://127.0.0.1:${s.localPort}`,
      status: s.status,
      activeConnections: s.activeConnections,
      totalConnections: s.totalConnections,
      bytesIn: s.bytesIn,
      bytesOut: s.bytesOut,
      startedAt: s.startedAt,
      ...s.lastError ? { lastError: s.lastError } : {}
    };
  }
};

// src/worker/helm/chart-service.ts
var import_yaml6 = __toESM(require_dist(), 1);
import { randomBytes as randomBytes7 } from "node:crypto";
import { lstat as lstat4, mkdir, readFile as readFile5, rename as rename2, unlink as unlink3, writeFile as writeFile2 } from "node:fs/promises";
import path7 from "node:path";

// src/worker/helm/cli-adapter.ts
import { execFile as execFile3 } from "node:child_process";
import { randomBytes as randomBytes6 } from "node:crypto";
import { chmod as chmod2, lstat as lstat3, realpath as realpath3, unlink as unlink2, writeFile } from "node:fs/promises";
import { homedir as homedir3, tmpdir } from "node:os";
import path6 from "node:path";
var DEFAULT_HELM_TIMEOUT_MS = 3e4;
var DEFAULT_MINIKUBE_TIMEOUT_MS = 45e3;
var MAX_CLI_OUTPUT_BYTES = 700 * 1024;
var MAX_LOCAL_YAML_BYTES = 1024 * 1024;
var RELEASE_NAME_RE = /^[a-z0-9](?:[-a-z0-9]{0,51}[a-z0-9])?$/;
var NAMESPACE_RE = /^[a-z0-9](?:[-a-z0-9]{0,61}[a-z0-9])?$/;
var CHART_NAME_RE = /^[a-z0-9](?:[-a-z0-9]{0,62}[a-z0-9])?$/;
var VERSION_RE = /^[A-Za-z0-9][A-Za-z0-9._+-]{0,63}$/;
var PROFILE_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
var REPO_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
var TEMPLATE_FILE_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}\.(?:ya?ml|tpl)$/;
var UNSAFE_ARG_CHAR_RE = /[\0\r\n]/;
function assertSafeCliArg(value, label, pattern) {
  if (typeof value !== "string") {
    throw new K8sTransportError("INVALID_PARAMS", `${label} must be a non-empty string.`, 400);
  }
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith("-") || UNSAFE_ARG_CHAR_RE.test(trimmed)) {
    throw new K8sTransportError(
      "INVALID_PARAMS",
      `Invalid ${label} argument: value must not be empty, start with "-", or contain control characters.`,
      400
    );
  }
  if (pattern && !pattern.test(trimmed)) {
    throw new K8sTransportError(
      "INVALID_PARAMS",
      `Invalid ${label} argument "${trimmed.slice(0, 64)}".`,
      400
    );
  }
  return trimmed;
}
function assertSafeReleaseName(name) {
  return assertSafeCliArg(name, "releaseName", RELEASE_NAME_RE);
}
function assertSafeNamespace(namespace) {
  return assertSafeCliArg(namespace, "namespace", NAMESPACE_RE);
}
function assertSafeChartName(name) {
  return assertSafeCliArg(name, "chartName", CHART_NAME_RE);
}
function assertSafeVersion(version) {
  return assertSafeCliArg(version, "version", VERSION_RE);
}
function assertSafeProfileName(profile) {
  return assertSafeCliArg(profile, "profile", PROFILE_RE);
}
function assertSafeRepoName(repoName) {
  return assertSafeCliArg(repoName, "repoName", REPO_NAME_RE);
}
function assertSafeTemplateFileName(fileName) {
  const safe = assertSafeCliArg(fileName, "templateName", TEMPLATE_FILE_RE);
  if (safe.includes("/") || safe.includes("\\") || safe.includes("..")) {
    throw new K8sTransportError("INVALID_PARAMS", "templateName must be a plain filename without path separators.", 400);
  }
  return safe;
}
function assertSafeChartRef(chartRef) {
  const safe = assertSafeCliArg(chartRef, "chartRef");
  if (/\s/.test(safe) || /[;&|`$<>]/.test(safe)) {
    throw new K8sTransportError(
      "INVALID_PARAMS",
      "Invalid chartRef: whitespace and shell metacharacters are not allowed.",
      400
    );
  }
  return safe;
}
function assertSafeBinaryPath(binaryPath, toolLabel) {
  const safe = assertSafeCliArg(binaryPath, `${toolLabel}Path`);
  if (safe.length > 512) {
    throw new K8sTransportError("INVALID_PARAMS", `${toolLabel} binary path is too long.`, 400);
  }
  return safe;
}
function truncateUtf8Text(text, maxBytes) {
  const buf = Buffer.from(text, "utf8");
  if (buf.byteLength <= maxBytes) {
    return { text, truncated: false };
  }
  const suffix = "\n... [truncated to stay within safe IPC byte budget]";
  const suffixBytes = Buffer.byteLength(suffix, "utf8");
  const limit = Math.max(0, maxBytes - suffixBytes);
  let slice = buf.subarray(0, limit).toString("utf8");
  while (slice.endsWith("\uFFFD")) {
    slice = slice.slice(0, -1);
  }
  return { text: `${slice}${suffix}`, truncated: true };
}
function assertJsonWithinIpcBudget(payload, maxBytes = MAX_RESPONSE_BYTES) {
  const bytes = Buffer.byteLength(JSON.stringify(payload), "utf8");
  if (bytes > maxBytes) {
    throw new K8sTransportError(
      "TOO_LARGE",
      `Serialized response (${bytes} bytes) exceeded the ${Math.floor(maxBytes / 1024)} KiB IPC budget.`,
      413
    );
  }
  return bytes;
}
async function validateLocalPath(rawPath, options = {}) {
  const label = options.label ?? "path";
  const safeRaw = assertSafeCliArg(rawPath, label);
  const home = options.homeDir ?? homedir3();
  const resolvedPath = path6.resolve(expandHomePath(safeRaw, home));
  let info;
  try {
    info = await lstat3(resolvedPath);
  } catch {
    if (options.mustExist) {
      throw new K8sTransportError("NOT_FOUND", `${label} does not exist: ${resolvedPath}`, 404);
    }
    const parentDir = path6.dirname(resolvedPath);
    let realParent;
    try {
      const parentLstat = await lstat3(parentDir);
      if (options.rejectSymlink && parentLstat.isSymbolicLink()) {
        throw new K8sTransportError(
          "FORBIDDEN",
          `Refusing to write inside symlinked parent directory for ${label}.`,
          403
        );
      }
      realParent = await realpath3(parentDir);
    } catch (err) {
      if (err instanceof K8sTransportError) throw err;
      throw new K8sTransportError("NOT_FOUND", `Parent directory for ${label} does not exist: ${parentDir}`, 404);
    }
    return {
      originalPath: safeRaw,
      resolvedPath,
      realPath: path6.join(realParent, path6.basename(resolvedPath)),
      exists: false
    };
  }
  if (options.rejectSymlink && info.isSymbolicLink()) {
    throw new K8sTransportError("FORBIDDEN", `Refusing to access symlinked ${label}: ${resolvedPath}`, 403);
  }
  const realTarget = await realpath3(resolvedPath);
  const realStat = info.isSymbolicLink() ? await lstat3(realTarget) : info;
  if (options.expectDir && !realStat.isDirectory()) {
    throw new K8sTransportError("INVALID_PARAMS", `${label} must be a directory: ${resolvedPath}`, 400);
  }
  if (options.expectFile && !realStat.isFile()) {
    throw new K8sTransportError("INVALID_PARAMS", `${label} must be a regular file: ${resolvedPath}`, 400);
  }
  if (options.maxBytes !== void 0 && realStat.isFile() && realStat.size > options.maxBytes) {
    throw new K8sTransportError(
      "TOO_LARGE",
      `${label} (${realStat.size} bytes) exceeds the ${Math.floor(options.maxBytes / 1024)} KiB limit.`,
      413
    );
  }
  return {
    originalPath: safeRaw,
    resolvedPath,
    realPath: realTarget,
    exists: true
  };
}
function escapesBaseDir(rel) {
  return rel === ".." || rel.startsWith(`..${path6.sep}`) || path6.isAbsolute(rel);
}
async function validatePathInsideBase(baseRealDir, relPath, options = {}) {
  const label = options.label ?? "relative path";
  const safeRel = assertSafeCliArg(relPath, label);
  if (path6.isAbsolute(safeRel)) {
    throw new K8sTransportError("INVALID_PARAMS", `${label} must be relative to the chart directory.`, 400);
  }
  const joined = path6.resolve(baseRealDir, safeRel);
  const relativeCheck = path6.relative(baseRealDir, joined);
  if (escapesBaseDir(relativeCheck)) {
    throw new K8sTransportError("FORBIDDEN", `${label} escapes the chart directory.`, 403);
  }
  const validated = await validateLocalPath(joined, {
    mustExist: options.mustExist,
    expectFile: options.expectFile ?? options.mustExist,
    rejectSymlink: options.rejectSymlink ?? true,
    maxBytes: options.maxBytes,
    label
  });
  const realRel = path6.relative(baseRealDir, validated.realPath);
  if (escapesBaseDir(realRel)) {
    throw new K8sTransportError("FORBIDDEN", `${label} resolves outside the chart directory.`, 403);
  }
  return validated;
}
var HelmCliAdapter = class {
  authResolver;
  baseEnv;
  tempDir;
  activeChildren = /* @__PURE__ */ new Set();
  constructor(options = {}) {
    this.authResolver = options.authResolver;
    this.baseEnv = options.baseEnv ?? process.env;
    this.tempDir = options.tempDir ?? tmpdir();
  }
  close() {
    for (const child of this.activeChildren) {
      try {
        child.kill("SIGTERM");
      } catch {
      }
    }
    this.activeChildren.clear();
  }
  async runHelm(args, options = {}) {
    const binary = options.binaryPath?.trim() ? assertSafeBinaryPath(options.binaryPath, "helm") : "helm";
    return this.runBinary("helm", binary, args, {
      ...options,
      timeoutMs: options.timeoutMs ?? DEFAULT_HELM_TIMEOUT_MS
    });
  }
  async runMinikube(args, options = {}) {
    const binary = options.binaryPath?.trim() ? assertSafeBinaryPath(options.binaryPath, "minikube") : "minikube";
    return this.runBinary("minikube", binary, args, {
      ...options,
      timeoutMs: options.timeoutMs ?? DEFAULT_MINIKUBE_TIMEOUT_MS
    });
  }
  /**
   * Executes a server-side Helm command (`dryRun`, `install`, `rollback`, `uninstall`)
   * with strict credential isolation:
   * - Token / exec-token / none: passes `HELM_KUBEAPISERVER`, `HELM_KUBETOKEN`,
   *   `HELM_KUBEINSECURE_SKIP_TLS_VERIFY`, and public CA via existing file or ephemeral `0o600` CA-only PEM.
   * - File-backed mTLS: passes existing read-only `KUBECONFIG` + `--kube-context <context>` ONLY if
   *   `snapshot.existingSources.length > 0`.
   * - NEVER writes bearer tokens, private keys, or credential-bearing kubeconfigs to temp files.
   */
  async runHelmWithClusterAuth(snapshot, contextName, args, options = {}) {
    const safeContext = assertSafeCliArg(contextName, "context");
    const ctx = snapshot.contexts.get(safeContext);
    if (!ctx) {
      throw new K8sTransportError("NOT_FOUND", `Kubernetes context "${safeContext}" not found.`, 404);
    }
    const cluster = snapshot.clusters.get(ctx.cluster);
    if (!cluster) {
      throw new K8sTransportError(
        "NOT_FOUND",
        `Cluster "${ctx.cluster}" referenced by context "${safeContext}" not found.`,
        404
      );
    }
    const user = ctx.user ? snapshot.users.get(ctx.user) : void 0;
    const childEnv = { ...options.env ?? {} };
    const finalArgs = [...args];
    const extraSecrets = [...options.extraSecrets ?? []];
    let tempCaFile;
    const usesFileBackedMtls = Boolean(
      user && (user.clientCertificate || user.clientKey || user.clientCertificateData || user.clientKeyData)
    );
    const usesBasicAuth = Boolean(user && user.username !== void 0 && user.password !== void 0);
    const isolatedEmptyKubeconfig = path6.join(this.tempDir, "orca-k8s-no-kubeconfig");
    try {
      if (this.authResolver) {
        const resolved = await this.authResolver.resolveAuth(snapshot, safeContext, options.signal);
        for (const s of resolved.secretValues) {
          if (s) extraSecrets.push(s);
        }
        const authHeader = resolved.headers.Authorization;
        const isBasic = Boolean(authHeader && authHeader.startsWith("Basic "));
        if (resolved.cert && resolved.key) {
          if (snapshot.existingSources.length === 0) {
            throw new K8sTransportError(
              "UNAVAILABLE",
              "mTLS client private keys are never written to temporary files; provide a file-backed kubeconfig for server-side Helm operations.",
              503
            );
          }
          childEnv.KUBECONFIG = snapshot.existingSources.join(path6.delimiter);
          finalArgs.push("--kube-context", safeContext);
        } else if (isBasic) {
          if (snapshot.existingSources.length === 0) {
            throw new K8sTransportError(
              "UNAVAILABLE",
              "Basic authentication credentials are never written to temporary files; provide a file-backed kubeconfig for server-side Helm operations.",
              503
            );
          }
          childEnv.KUBECONFIG = snapshot.existingSources.join(path6.delimiter);
          finalArgs.push("--kube-context", safeContext);
        } else {
          childEnv.KUBECONFIG = isolatedEmptyKubeconfig;
          childEnv.HELM_KUBEAPISERVER = resolved.server;
          if (authHeader && authHeader.startsWith("Bearer ")) {
            const token = authHeader.slice("Bearer ".length).trim();
            if (token) {
              childEnv.HELM_KUBETOKEN = token;
              extraSecrets.push(token);
            }
          }
          if (!resolved.rejectUnauthorized) {
            childEnv.HELM_KUBEINSECURE_SKIP_TLS_VERIFY = "true";
          } else if (cluster.certificateAuthority) {
            const caPath = path6.isAbsolute(cluster.certificateAuthority) ? cluster.certificateAuthority : path6.resolve(cluster.sourceDir, cluster.certificateAuthority);
            childEnv.HELM_KUBECAFILE = caPath;
          } else if (resolved.ca) {
            tempCaFile = path6.join(this.tempDir, `orca-helm-ca-${randomBytes6(12).toString("hex")}.crt`);
            await writeFile(tempCaFile, resolved.ca, { mode: 384, flag: "wx" });
            await chmod2(tempCaFile, 384);
            childEnv.HELM_KUBECAFILE = tempCaFile;
          }
        }
      } else if (usesFileBackedMtls || usesBasicAuth) {
        if (snapshot.existingSources.length === 0) {
          throw new K8sTransportError(
            "UNAVAILABLE",
            "File-backed kubeconfig sources are required for mTLS/Basic auth server-side Helm commands.",
            503
          );
        }
        childEnv.KUBECONFIG = snapshot.existingSources.join(path6.delimiter);
        finalArgs.push("--kube-context", safeContext);
      } else {
        childEnv.KUBECONFIG = isolatedEmptyKubeconfig;
        childEnv.HELM_KUBEAPISERVER = cluster.server.replace(/\/+$/, "");
        if (user?.token) {
          childEnv.HELM_KUBETOKEN = user.token;
          extraSecrets.push(user.token);
        }
        if (cluster.insecureSkipTlsVerify) {
          childEnv.HELM_KUBEINSECURE_SKIP_TLS_VERIFY = "true";
        }
      }
      return await this.runHelm(finalArgs, {
        ...options,
        env: childEnv,
        extraSecrets
      });
    } finally {
      if (tempCaFile) {
        await unlink2(tempCaFile).catch(() => {
        });
      }
    }
  }
  buildMinimalEnv(overrides) {
    const env = {};
    for (const key of ["PATH", "HOME", "LANG", "LC_ALL", "TMPDIR", "TEMP", "TMP"]) {
      if (this.baseEnv[key] !== void 0) {
        env[key] = this.baseEnv[key];
      }
    }
    if (overrides) {
      for (const [k, v] of Object.entries(overrides)) {
        if (v === void 0) {
          delete env[k];
        } else {
          env[k] = v;
        }
      }
    }
    return env;
  }
  runBinary(tool, binary, args, options) {
    const timeoutMs = options.timeoutMs ?? DEFAULT_HELM_TIMEOUT_MS;
    const maxBytes = options.maxOutputBytes ?? MAX_CLI_OUTPUT_BYTES;
    const extraSecrets = options.extraSecrets ?? [];
    if (options.signal?.aborted) {
      return Promise.reject(new K8sTransportError("CANCELLED", `${tool} command was cancelled.`));
    }
    const env = this.buildMinimalEnv(options.env);
    return new Promise((resolve, reject) => {
      let settled = false;
      const finishError = (err) => {
        if (settled) return;
        settled = true;
        options.signal?.removeEventListener("abort", onAbort);
        reject(err);
      };
      const finishOk = (res) => {
        if (settled) return;
        settled = true;
        options.signal?.removeEventListener("abort", onAbort);
        resolve(res);
      };
      const child = execFile3(
        binary,
        args,
        {
          cwd: options.cwd,
          env,
          timeout: timeoutMs,
          maxBuffer: maxBytes * 2,
          windowsHide: true,
          shell: false
        },
        (error, stdout, stderr) => {
          this.activeChildren.delete(child);
          const rawStdout = redactText(String(stdout ?? ""), extraSecrets);
          const rawStderr = redactText(String(stderr ?? ""), extraSecrets);
          const boundedStdout = truncateUtf8Text(rawStdout, maxBytes);
          const boundedStderr = truncateUtf8Text(rawStderr, Math.min(maxBytes, 128 * 1024));
          if (error) {
            const errObj = error;
            if (options.signal?.aborted) {
              finishError(new K8sTransportError("CANCELLED", `${tool} command was cancelled.`));
              return;
            }
            if (errObj.code === "ENOENT" || errObj.code === "EACCES") {
              const hint = tool === "helm" ? "Configure settings.helmPath or install helm on PATH." : "Install minikube on PATH to manage local Minikube contexts.";
              finishError(
                new K8sTransportError(
                  "UNAVAILABLE",
                  `${tool} binary "${binary}" is not available. ${hint}`,
                  503,
                  { tool, binary, reason: errObj.code }
                )
              );
              return;
            }
            if (errObj.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER") {
              finishError(
                new K8sTransportError(
                  "TOO_LARGE",
                  `${tool} output exceeded the ${Math.floor(maxBytes / 1024)} KiB output limit.`,
                  413
                )
              );
              return;
            }
            if (errObj.killed) {
              finishError(
                new K8sTransportError(
                  "TIMEOUT",
                  `${tool} command timed out after ${timeoutMs}ms.`,
                  504
                )
              );
              return;
            }
            const exitCode = typeof errObj.code === "number" ? errObj.code : 1;
            if (options.allowNonZeroExit) {
              finishOk({
                stdout: boundedStdout.text,
                stderr: boundedStderr.text,
                exitCode,
                truncated: boundedStdout.truncated || boundedStderr.truncated,
                binary
              });
              return;
            }
            const detail = boundedStderr.text.trim() || boundedStdout.text.trim() || redactErrorMessage(error, extraSecrets);
            finishError(
              new K8sTransportError(
                "UNAVAILABLE",
                `${tool} exited with code ${exitCode}: ${detail}`,
                void 0,
                { tool, exitCode }
              )
            );
            return;
          }
          finishOk({
            stdout: boundedStdout.text,
            stderr: boundedStderr.text,
            exitCode: 0,
            truncated: boundedStdout.truncated || boundedStderr.truncated,
            binary
          });
        }
      );
      this.activeChildren.add(child);
      if (child.stdin) {
        child.stdin.on("error", () => {
        });
        if (options.stdinText !== void 0) {
          child.stdin.end(options.stdinText, "utf8");
        } else {
          child.stdin.end();
        }
      }
      const onAbort = () => {
        try {
          child.kill("SIGTERM");
        } catch {
        }
        finishError(new K8sTransportError("CANCELLED", `${tool} command was cancelled.`));
      };
      options.signal?.addEventListener("abort", onAbort, { once: true });
    });
  }
};

// src/worker/helm/chart-service.ts
var MAX_CONVERT_DOCS = 16;
var PARAMETER_NAME_RE = /^[a-zA-Z_][a-zA-Z0-9_]*(?:\.[a-zA-Z_][a-zA-Z0-9_]*)*$/;
var DEP_VERSION_RE = /^[A-Za-z0-9*^~>=<][A-Za-z0-9._+\-*^~>=<|\s,]{0,63}$/;
var REPO_URL_RE = /^(?:https?:\/\/|oci:\/\/|file:\/\/)\S+$/i;
function clampStringFieldToBudget(dto, field, maxBytes, markTruncated) {
  const measure = (candidate) => Buffer.byteLength(JSON.stringify(candidate), "utf8");
  if (measure(dto) <= maxBytes) {
    return dto;
  }
  const original = String(dto[field] ?? "");
  let cap = Math.max(512, maxBytes - 4096);
  for (let attempt = 0; attempt < 16; attempt += 1) {
    const truncatedVal = truncateUtf8Text(original, cap).text;
    let candidate = { ...dto, [field]: truncatedVal };
    if (markTruncated) candidate = markTruncated(candidate);
    if (measure(candidate) <= maxBytes) {
      return candidate;
    }
    cap = Math.max(128, Math.floor(cap * 0.72));
  }
  let fallback = { ...dto, [field]: "" };
  if (markTruncated) fallback = markTruncated(fallback);
  return fallback;
}
async function writeFileAtomic(targetRealPath, content) {
  const dir = path7.dirname(targetRealPath);
  const tmpName = `.orca-helm-${randomBytes7(8).toString("hex")}.tmp`;
  const tmpPath = path7.join(dir, tmpName);
  try {
    await writeFile2(tmpPath, content, { encoding: "utf8", mode: 420 });
    await rename2(tmpPath, targetRealPath);
  } catch (err) {
    await unlink3(tmpPath).catch(() => {
    });
    throw err;
  }
}
function assertValuesByteBudget(valuesYaml) {
  if (valuesYaml === void 0) return void 0;
  if (typeof valuesYaml !== "string") {
    throw new K8sTransportError("INVALID_PARAMS", "valuesYaml must be a string.", 400);
  }
  if (Buffer.byteLength(valuesYaml, "utf8") > MAX_LOCAL_YAML_BYTES) {
    throw new K8sTransportError(
      "TOO_LARGE",
      `valuesYaml exceeds the ${Math.floor(MAX_LOCAL_YAML_BYTES / 1024)} KiB limit.`,
      413
    );
  }
  return valuesYaml;
}
function parseDependencyTable(stdout) {
  const lines = stdout.split(/\r?\n/).map((line) => line.trim()).filter((line) => line.length > 0);
  const entries = [];
  for (const line of lines) {
    if (/^NAME\s+VERSION\s+REPOSITORY/i.test(line)) continue;
    if (/^WARNING:/i.test(line)) continue;
    const cols = line.split(/\t+|\s{2,}/).map((c) => c.trim());
    if (cols.length >= 3) {
      entries.push({
        name: cols[0] ?? "",
        version: cols[1] ?? "",
        repository: cols[2] ?? "",
        status: cols[3] ?? "unknown"
      });
    }
  }
  return entries;
}
function parseLintOutput(output) {
  const messages = [];
  const lineRe = /^\[(INFO|WARNING|ERROR)\]\s+(?:([^:]+):\s+)?(.*)$/;
  for (const rawLine of output.split(/\r?\n/)) {
    const line = rawLine.trim();
    const match = lineRe.exec(line);
    if (match) {
      const severity = match[1];
      const msgPath = match[2]?.trim();
      const message = match[3]?.trim() || line;
      messages.push({
        severity,
        ...msgPath ? { path: msgPath } : {},
        message
      });
    }
  }
  return messages;
}
function splitRenderedManifests(yamlText) {
  const chunks = yamlText.split(/^---\s*$/m);
  const docs = [];
  for (const chunk of chunks) {
    const trimmed = chunk.trim();
    if (!trimmed) continue;
    let source;
    const sourceMatch = /^#\s*Source:\s*(.+)$/m.exec(trimmed);
    if (sourceMatch?.[1]) {
      source = sourceMatch[1].trim();
    }
    let apiVersion;
    let kind;
    let name;
    let namespace;
    try {
      const parsed = (0, import_yaml6.parse)(trimmed, { prettyErrors: false });
      if (isRecord2(parsed)) {
        if (typeof parsed.apiVersion === "string") apiVersion = parsed.apiVersion;
        if (typeof parsed.kind === "string") kind = parsed.kind;
        if (isRecord2(parsed.metadata)) {
          if (typeof parsed.metadata.name === "string") name = parsed.metadata.name;
          if (typeof parsed.metadata.namespace === "string") namespace = parsed.metadata.namespace;
        }
      }
    } catch {
    }
    docs.push({
      index: docs.length,
      source,
      apiVersion,
      kind,
      name,
      namespace,
      yaml: trimmed
    });
  }
  return docs;
}
function maskTemplateExpressions(input) {
  const tokens = /* @__PURE__ */ new Map();
  let idx = 0;
  const masked = input.replace(/\{\{[\s\S]*?\}\}/g, (match) => {
    const key = `__ORCA_HELM_KEEP_${idx}__`;
    idx += 1;
    tokens.set(key, match);
    return `"${key}"`;
  });
  return { masked, tokens };
}
function unmaskTemplateExpressions(input, tokens) {
  let out = input;
  for (const [key, expr] of tokens.entries()) {
    const quotedDouble = `"${key}"`;
    const quotedSingle = `'${key}'`;
    out = out.split(quotedDouble).join(expr);
    out = out.split(quotedSingle).join(expr);
    out = out.split(key).join(expr);
  }
  return out;
}
function parsePropertySegments(propertyPath) {
  const trimmed = propertyPath.trim();
  if (!trimmed || UNSAFE_SEGMENT_RE.test(trimmed)) {
    throw new K8sTransportError("INVALID_PARAMS", "propertyPath must be a non-empty dot-separated YAML path.", 400);
  }
  const rawSegments = trimmed.split(".").map((s) => s.trim());
  if (rawSegments.some((s) => s.length === 0 || s === "__proto__" || s === "constructor" || s === "prototype")) {
    throw new K8sTransportError("INVALID_PARAMS", `Invalid propertyPath "${propertyPath}".`, 400);
  }
  return rawSegments.map((seg) => /^\d+$/.test(seg) ? Number(seg) : seg);
}
var UNSAFE_SEGMENT_RE = /[\0\r\n]/;
function setNestedValue(root, dotPath, value) {
  const parts = dotPath.split(".");
  let current = root;
  for (let i = 0; i < parts.length - 1; i += 1) {
    const key = parts[i];
    if (key === "__proto__" || key === "constructor" || key === "prototype") {
      throw new K8sTransportError("INVALID_PARAMS", `Forbidden parameter segment "${key}".`, 400);
    }
    const existing = current[key];
    if (!isRecord2(existing)) {
      current[key] = {};
    }
    current = current[key];
  }
  const leafKey = parts[parts.length - 1];
  if (leafKey === "__proto__" || leafKey === "constructor" || leafKey === "prototype") {
    throw new K8sTransportError("INVALID_PARAMS", `Forbidden parameter segment "${leafKey}".`, 400);
  }
  current[leafKey] = value;
}
var HelmChartService = class {
  cliAdapter;
  repoService;
  writeGate;
  getHelmPath;
  homeDir;
  maxIpcResponseBytes;
  constructor(options) {
    this.cliAdapter = options.cliAdapter;
    this.repoService = options.repoService;
    this.writeGate = options.writeGate;
    this.getHelmPath = options.getHelmPath;
    this.homeDir = options.homeDir;
    this.maxIpcResponseBytes = options.maxIpcResponseBytes ?? MAX_RESPONSE_BYTES;
  }
  /* ------------------------------------------------------------------------ */
  /* 8 Inspection & Preview Commands                                          */
  /* ------------------------------------------------------------------------ */
  async version(signal) {
    const res = await this.cliAdapter.runHelm(["version", "--short"], {
      binaryPath: this.getHelmPath(),
      signal
    });
    const raw = (res.stdout || res.stderr).trim();
    const version = raw.split(/\r?\n/)[0]?.trim() || raw;
    return {
      version,
      raw,
      binary: res.binary
    };
  }
  async inspectChart(params, signal) {
    const chartRef = assertSafeChartRef(params.chartRef);
    const version = params.version ? assertSafeVersion(params.version) : void 0;
    const repoFlags = await this.repoService.getRepoCliFlags();
    const args = ["show", "chart", chartRef, ...repoFlags];
    if (version) {
      args.push("--version", version);
    }
    const res = await this.cliAdapter.runHelm(args, {
      binaryPath: this.getHelmPath(),
      signal
    });
    return clampStringFieldToBudget(
      {
        chartRef,
        version,
        chartYaml: res.stdout,
        truncated: res.truncated
      },
      "chartYaml",
      this.maxIpcResponseBytes,
      (d) => ({ ...d, truncated: true })
    );
  }
  async fetchValues(params, signal) {
    const chartRef = assertSafeChartRef(params.chartRef);
    const version = params.version ? assertSafeVersion(params.version) : void 0;
    const repoFlags = await this.repoService.getRepoCliFlags();
    const args = ["show", "values", chartRef, ...repoFlags];
    if (version) {
      args.push("--version", version);
    }
    const res = await this.cliAdapter.runHelm(args, {
      binaryPath: this.getHelmPath(),
      signal
    });
    return clampStringFieldToBudget(
      {
        chartRef,
        version,
        valuesYaml: res.stdout,
        truncated: res.truncated
      },
      "valuesYaml",
      this.maxIpcResponseBytes,
      (d) => ({ ...d, truncated: true })
    );
  }
  async dependencies(params, signal) {
    const chartTarget = await validateLocalPath(params.chartDir, {
      mustExist: true,
      expectDir: true,
      rejectSymlink: true,
      homeDir: this.homeDir,
      label: "chartDir"
    });
    const res = await this.cliAdapter.runHelm(["dependency", "list", chartTarget.realPath], {
      binaryPath: this.getHelmPath(),
      signal
    });
    let dto = {
      chartDir: chartTarget.realPath,
      dependencies: parseDependencyTable(res.stdout),
      raw: res.stdout
    };
    dto = clampStringFieldToBudget(dto, "raw", this.maxIpcResponseBytes);
    while (dto.dependencies.length > 0 && Buffer.byteLength(JSON.stringify(dto), "utf8") > this.maxIpcResponseBytes) {
      dto = {
        ...dto,
        dependencies: dto.dependencies.slice(0, Math.floor(dto.dependencies.length / 2))
      };
    }
    return dto;
  }
  async template(params, signal) {
    const releaseName = assertSafeReleaseName(params.releaseName);
    const chartRef = assertSafeChartRef(params.chartRef);
    const version = params.version ? assertSafeVersion(params.version) : void 0;
    const namespace = params.namespace ? assertSafeNamespace(params.namespace) : void 0;
    const valuesYaml = assertValuesByteBudget(params.valuesYaml);
    const repoFlags = await this.repoService.getRepoCliFlags();
    const args = ["template", releaseName, chartRef, ...repoFlags];
    if (version) args.push("--version", version);
    if (namespace) args.push("--namespace", namespace);
    if (valuesYaml && valuesYaml.trim().length > 0) {
      args.push("-f", "-");
    }
    const res = await this.cliAdapter.runHelm(args, {
      binaryPath: this.getHelmPath(),
      stdinText: valuesYaml && valuesYaml.trim().length > 0 ? valuesYaml : void 0,
      signal
    });
    return clampStringFieldToBudget(
      {
        yaml: res.stdout,
        truncated: res.truncated
      },
      "yaml",
      this.maxIpcResponseBytes,
      (d) => ({ ...d, truncated: true })
    );
  }
  async templatePreview(params, signal) {
    const releaseName = assertSafeReleaseName(params.releaseName);
    const chartRef = assertSafeChartRef(params.chartRef);
    const version = params.version ? assertSafeVersion(params.version) : void 0;
    const namespace = params.namespace ? assertSafeNamespace(params.namespace) : void 0;
    const rendered = await this.template(params, signal);
    let documents = splitRenderedManifests(rendered.yaml);
    let rawYaml = rendered.yaml;
    let truncated = rendered.truncated;
    const maxBudget = this.maxIpcResponseBytes;
    const measure = () => Buffer.byteLength(
      JSON.stringify({ releaseName, chartRef, version, namespace, documents, rawYaml, truncated }),
      "utf8"
    );
    if (measure() > maxBudget) {
      truncated = true;
      let rawCap = Math.max(512, Math.floor((maxBudget - 4096) * 0.45));
      for (let attempt = 0; attempt < 16 && measure() > maxBudget; attempt += 1) {
        rawYaml = truncateUtf8Text(rawYaml, rawCap).text;
        while (documents.length > 1 && measure() > maxBudget) {
          documents = documents.slice(0, Math.max(1, Math.floor(documents.length * 0.75)));
        }
        if (documents.length === 1 && measure() > maxBudget) {
          documents = [
            {
              ...documents[0],
              yaml: truncateUtf8Text(documents[0].yaml, Math.max(256, Math.floor(rawCap * 0.7))).text
            }
          ];
        }
        rawCap = Math.max(256, Math.floor(rawCap * 0.7));
      }
      if (measure() > maxBudget) {
        documents = [];
        rawYaml = "";
      }
    }
    return {
      releaseName,
      chartRef,
      version,
      namespace,
      documents,
      rawYaml,
      truncated
    };
  }
  async lint(params, signal) {
    const chartTarget = await validateLocalPath(params.chartDir, {
      mustExist: true,
      expectDir: true,
      rejectSymlink: true,
      homeDir: this.homeDir,
      label: "chartDir"
    });
    const valuesYaml = assertValuesByteBudget(params.valuesYaml);
    const args = ["lint", chartTarget.realPath];
    if (valuesYaml && valuesYaml.trim().length > 0) {
      args.push("-f", "-");
    }
    const res = await this.cliAdapter.runHelm(args, {
      binaryPath: this.getHelmPath(),
      stdinText: valuesYaml && valuesYaml.trim().length > 0 ? valuesYaml : void 0,
      allowNonZeroExit: true,
      signal
    });
    const combined = [res.stdout.trim(), res.stderr.trim()].filter(Boolean).join("\n");
    const bounded = truncateUtf8Text(combined, MAX_CLI_OUTPUT_BYTES);
    const messages = parseLintOutput(bounded.text);
    let dto = {
      chartDir: chartTarget.realPath,
      passed: res.exitCode === 0,
      exitCode: res.exitCode,
      messages,
      output: bounded.text,
      truncated: res.truncated || bounded.truncated
    };
    dto = clampStringFieldToBudget(dto, "output", this.maxIpcResponseBytes, (d) => ({
      ...d,
      truncated: true
    }));
    while (dto.messages.length > 0 && Buffer.byteLength(JSON.stringify(dto), "utf8") > this.maxIpcResponseBytes) {
      dto = {
        ...dto,
        messages: dto.messages.slice(0, Math.floor(dto.messages.length / 2)),
        truncated: true
      };
    }
    return dto;
  }
  async dryRun(snapshot, params, signal) {
    const context = assertSafeCliArg(params.context, "context");
    const namespace = assertSafeNamespace(params.namespace);
    const releaseName = assertSafeReleaseName(params.releaseName);
    const chartRef = assertSafeChartRef(params.chartRef);
    const version = params.version ? assertSafeVersion(params.version) : void 0;
    const valuesYaml = assertValuesByteBudget(params.valuesYaml);
    const repoFlags = await this.repoService.getRepoCliFlags();
    const args = ["install", "--dry-run", "--debug", releaseName, chartRef, "--namespace", namespace, ...repoFlags];
    if (version) args.push("--version", version);
    if (valuesYaml && valuesYaml.trim().length > 0) {
      args.push("-f", "-");
    }
    const res = await this.cliAdapter.runHelmWithClusterAuth(snapshot, context, args, {
      binaryPath: this.getHelmPath(),
      stdinText: valuesYaml && valuesYaml.trim().length > 0 ? valuesYaml : void 0,
      signal
    });
    return clampStringFieldToBudget(
      {
        context,
        namespace,
        releaseName,
        chartRef,
        version,
        output: res.stdout || res.stderr,
        truncated: res.truncated
      },
      "output",
      this.maxIpcResponseBytes,
      (d) => ({ ...d, truncated: true })
    );
  }
  /* ------------------------------------------------------------------------ */
  /* 7 Authoring & Packaging Commands (Write-Gated + Path/Symlink Validated)  */
  /* ------------------------------------------------------------------------ */
  async fetch(params, signal) {
    const chartRef = assertSafeChartRef(params.chartRef);
    const version = params.version ? assertSafeVersion(params.version) : void 0;
    const rawDest = assertSafeCliArg(params.destinationDir, "destinationDir");
    return this.writeGate.execute({
      op: "helm.fetch",
      clientEpoch: params.clientEpoch,
      requireEpoch: false,
      dedupeKey: `fetch:${chartRef}:${rawDest}`,
      targetLabel: `Helm Fetch ${chartRef} -> ${rawDest}`,
      requireConfirmedFlag: true,
      confirmed: params.confirmed,
      run: async () => {
        const dest = await validateLocalPath(rawDest, {
          mustExist: true,
          expectDir: true,
          rejectSymlink: true,
          homeDir: this.homeDir,
          label: "destinationDir"
        });
        const repoFlags = await this.repoService.getRepoCliFlags();
        const args = ["pull", chartRef, "--destination", dest.realPath, ...repoFlags];
        if (version) args.push("--version", version);
        if (params.untar) args.push("--untar");
        const res = await this.cliAdapter.runHelm(args, {
          binaryPath: this.getHelmPath(),
          signal
        });
        return clampStringFieldToBudget(
          {
            action: "fetch",
            ok: true,
            target: chartRef,
            path: dest.realPath,
            output: res.stdout || res.stderr,
            truncated: res.truncated,
            message: `Fetched "${chartRef}" into ${dest.realPath}.`
          },
          "output",
          this.maxIpcResponseBytes,
          (d) => ({ ...d, truncated: true })
        );
      }
    });
  }
  async depUp(params, signal) {
    const rawDir = assertSafeCliArg(params.chartDir, "chartDir");
    return this.writeGate.execute({
      op: "helm.depUp",
      clientEpoch: params.clientEpoch,
      requireEpoch: false,
      dedupeKey: `depUp:${rawDir}`,
      targetLabel: `Helm Dependency Update ${rawDir}`,
      requireConfirmedFlag: true,
      confirmed: params.confirmed,
      run: async () => {
        const chartDir = await validateLocalPath(rawDir, {
          mustExist: true,
          expectDir: true,
          rejectSymlink: true,
          homeDir: this.homeDir,
          label: "chartDir"
        });
        await validatePathInsideBase(chartDir.realPath, "Chart.yaml", {
          mustExist: true,
          rejectSymlink: true,
          maxBytes: MAX_LOCAL_YAML_BYTES,
          label: "Chart.yaml"
        });
        const repoFlags = await this.repoService.getRepoCliFlags();
        const res = await this.cliAdapter.runHelm(
          ["dependency", "update", chartDir.realPath, ...repoFlags],
          {
            binaryPath: this.getHelmPath(),
            signal
          }
        );
        return clampStringFieldToBudget(
          {
            action: "depUp",
            ok: true,
            target: chartDir.realPath,
            path: chartDir.realPath,
            output: res.stdout || res.stderr,
            truncated: res.truncated,
            message: `Updated Helm chart dependencies in ${chartDir.realPath}.`
          },
          "output",
          this.maxIpcResponseBytes,
          (d) => ({ ...d, truncated: true })
        );
      }
    });
  }
  async create(params, signal) {
    const rawParent = assertSafeCliArg(params.parentDir, "parentDir");
    const chartName = assertSafeChartName(params.chartName);
    return this.writeGate.execute({
      op: "helm.create",
      clientEpoch: params.clientEpoch,
      requireEpoch: false,
      dedupeKey: `create:${rawParent}:${chartName}`,
      targetLabel: `Helm Create ${chartName} in ${rawParent}`,
      requireConfirmedFlag: true,
      confirmed: params.confirmed,
      run: async () => {
        const parent = await validateLocalPath(rawParent, {
          mustExist: true,
          expectDir: true,
          rejectSymlink: true,
          homeDir: this.homeDir,
          label: "parentDir"
        });
        const targetPath = path7.join(parent.realPath, chartName);
        let exists = false;
        try {
          await lstat4(targetPath);
          exists = true;
        } catch {
          exists = false;
        }
        if (exists) {
          throw new K8sTransportError(
            "CONFLICT",
            `Target chart directory already exists: ${targetPath}`,
            409
          );
        }
        const res = await this.cliAdapter.runHelm(["create", targetPath], {
          binaryPath: this.getHelmPath(),
          signal
        });
        return clampStringFieldToBudget(
          {
            action: "create",
            ok: true,
            target: chartName,
            path: targetPath,
            output: res.stdout || res.stderr,
            truncated: res.truncated,
            message: `Created Helm chart "${chartName}" at ${targetPath}.`
          },
          "output",
          this.maxIpcResponseBytes,
          (d) => ({ ...d, truncated: true })
        );
      }
    });
  }
  async packageChart(params, signal) {
    const rawChartDir = assertSafeCliArg(params.chartDir, "chartDir");
    const rawDestDir = params.destinationDir?.trim() ? assertSafeCliArg(params.destinationDir, "destinationDir") : void 0;
    return this.writeGate.execute({
      op: "helm.package",
      clientEpoch: params.clientEpoch,
      requireEpoch: false,
      dedupeKey: `package:${rawChartDir}:${rawDestDir ?? ""}`,
      targetLabel: `Helm Package ${rawChartDir}`,
      requireConfirmedFlag: true,
      confirmed: params.confirmed,
      run: async () => {
        const chartDir = await validateLocalPath(rawChartDir, {
          mustExist: true,
          expectDir: true,
          rejectSymlink: true,
          homeDir: this.homeDir,
          label: "chartDir"
        });
        await validatePathInsideBase(chartDir.realPath, "Chart.yaml", {
          mustExist: true,
          rejectSymlink: true,
          maxBytes: MAX_LOCAL_YAML_BYTES,
          label: "Chart.yaml"
        });
        const args = ["package", chartDir.realPath];
        let destRealPath = chartDir.realPath;
        if (rawDestDir) {
          const dest = await validateLocalPath(rawDestDir, {
            mustExist: true,
            expectDir: true,
            rejectSymlink: true,
            homeDir: this.homeDir,
            label: "destinationDir"
          });
          destRealPath = dest.realPath;
          args.push("--destination", dest.realPath);
        }
        const res = await this.cliAdapter.runHelm(args, {
          binaryPath: this.getHelmPath(),
          cwd: destRealPath,
          signal
        });
        return clampStringFieldToBudget(
          {
            action: "package",
            ok: true,
            target: chartDir.realPath,
            path: destRealPath,
            output: res.stdout || res.stderr,
            truncated: res.truncated,
            message: `Packaged Helm chart from ${chartDir.realPath}.`
          },
          "output",
          this.maxIpcResponseBytes,
          (d) => ({ ...d, truncated: true })
        );
      }
    });
  }
  /**
   * Atomically updates `Chart.yaml` dependencies without any shell execution, preventing duplicates.
   */
  async insertDependency(params) {
    const rawChartDir = assertSafeCliArg(params.chartDir, "chartDir");
    const name = assertSafeChartName(params.name);
    const version = assertSafeCliArg(params.version, "version", DEP_VERSION_RE);
    const repository = assertSafeCliArg(params.repository, "repository", REPO_URL_RE);
    return this.writeGate.execute({
      op: "helm.insertDependency",
      clientEpoch: params.clientEpoch,
      requireEpoch: false,
      dedupeKey: `insertDep:${rawChartDir}:${name}`,
      targetLabel: `Insert Dependency ${name}@${version} into ${rawChartDir}`,
      requireConfirmedFlag: true,
      confirmed: params.confirmed,
      run: async () => {
        const chartDir = await validateLocalPath(rawChartDir, {
          mustExist: true,
          expectDir: true,
          rejectSymlink: true,
          homeDir: this.homeDir,
          label: "chartDir"
        });
        const chartYaml = await validatePathInsideBase(chartDir.realPath, "Chart.yaml", {
          mustExist: true,
          rejectSymlink: true,
          maxBytes: MAX_LOCAL_YAML_BYTES,
          label: "Chart.yaml"
        });
        const rawContent = await readFile5(chartYaml.realPath, "utf8");
        let parsed;
        try {
          parsed = (0, import_yaml6.parse)(rawContent, { prettyErrors: false });
        } catch (err) {
          throw new K8sTransportError(
            "INVALID_PARAMS",
            `Failed to parse Chart.yaml: ${redactErrorMessage(err)}`,
            400
          );
        }
        if (!isRecord2(parsed)) {
          throw new K8sTransportError("INVALID_PARAMS", "Chart.yaml must be a YAML mapping.", 400);
        }
        const existingDeps = Array.isArray(parsed.dependencies) ? parsed.dependencies : [];
        const duplicate = existingDeps.some(
          (dep) => isRecord2(dep) && dep.name === name && (dep.repository === repository || !dep.repository)
        );
        if (duplicate) {
          throw new K8sTransportError(
            "CONFLICT",
            `Dependency "${name}" (${repository}) already exists in Chart.yaml.`,
            409
          );
        }
        const nextDeps = [...existingDeps, { name, version, repository }];
        const nextDoc = {
          ...parsed,
          dependencies: nextDeps
        };
        const serialized = (0, import_yaml6.stringify)(nextDoc, { lineWidth: 0 });
        await writeFileAtomic(chartYaml.realPath, serialized);
        return clampStringFieldToBudget(
          {
            action: "insertDependency",
            ok: true,
            target: `${name}@${version}`,
            path: chartYaml.realPath,
            output: serialized,
            message: `Added dependency "${name}" (${version}) to ${chartYaml.realPath}.`
          },
          "output",
          this.maxIpcResponseBytes,
          (d) => ({ ...d, truncated: true })
        );
      }
    });
  }
  /**
   * Converts a Kubernetes YAML buffer or validated local file into a Helm template
   * with `{{ .Release.Name }}` / `{{ .Release.Namespace }}` scaffolding.
   * When `writeFile` is true, enforces WriteGate (`readOnlyMode` 403) and symlink/path checks.
   */
  async convertToTemplate(params) {
    const performTransform = async () => {
      let sourceYaml = "";
      if (typeof params.yaml === "string" && params.yaml.trim().length > 0) {
        if (Buffer.byteLength(params.yaml, "utf8") > MAX_LOCAL_YAML_BYTES) {
          throw new K8sTransportError("TOO_LARGE", "Input YAML exceeds the 1 MiB byte budget.", 413);
        }
        sourceYaml = params.yaml;
      } else if (typeof params.filePath === "string" && params.filePath.trim().length > 0) {
        const validatedFile = await validateLocalPath(params.filePath, {
          mustExist: true,
          expectFile: true,
          rejectSymlink: true,
          maxBytes: MAX_LOCAL_YAML_BYTES,
          homeDir: this.homeDir,
          label: "filePath"
        });
        sourceYaml = await readFile5(validatedFile.realPath, "utf8");
      } else {
        throw new K8sTransportError(
          "INVALID_PARAMS",
          "convertToTemplate requires either a non-empty yaml buffer or filePath.",
          400
        );
      }
      const parsedDocs = (0, import_yaml6.parseAllDocuments)(sourceYaml);
      const nonEmptyDocs = parsedDocs.filter((d) => d.contents !== null);
      if (nonEmptyDocs.length === 0) {
        throw new K8sTransportError("INVALID_PARAMS", "Input YAML contains no valid Kubernetes manifests.", 400);
      }
      if (nonEmptyDocs.length > MAX_CONVERT_DOCS) {
        throw new K8sTransportError(
          "TOO_LARGE",
          `Input contains ${nonEmptyDocs.length} YAML documents (max ${MAX_CONVERT_DOCS}).`,
          413
        );
      }
      const tokens = /* @__PURE__ */ new Map();
      let tokenIdx = 0;
      const makeToken = (expr) => {
        const key = `__ORCA_CONV_${tokenIdx}__`;
        tokenIdx += 1;
        tokens.set(key, expr);
        return key;
      };
      let replacements = 0;
      const renderedDocs = [];
      for (const doc of nonEmptyDocs) {
        if (doc.errors.length > 0) {
          throw new K8sTransportError(
            "INVALID_PARAMS",
            `Invalid YAML document: ${doc.errors[0]?.message ?? "parse error"}`,
            400
          );
        }
        const obj = doc.toJS();
        if (!isRecord2(obj)) {
          throw new K8sTransportError("INVALID_PARAMS", "Each Kubernetes manifest must be a YAML object.", 400);
        }
        const cloned = structuredClone(obj);
        if (!isRecord2(cloned.metadata)) {
          cloned.metadata = {};
        }
        const meta = cloned.metadata;
        if (typeof meta.name === "string" && meta.name.trim().length > 0) {
          const origName = meta.name.trim();
          meta.name = makeToken(
            nonEmptyDocs.length === 1 ? `{{ .Release.Name }}` : `{{ .Release.Name }}-${origName}`
          );
          replacements += 1;
        } else {
          meta.name = makeToken("{{ .Release.Name }}");
          replacements += 1;
        }
        if (typeof meta.namespace === "string" && meta.namespace.trim().length > 0) {
          meta.namespace = makeToken("{{ .Release.Namespace }}");
          replacements += 1;
        } else if (cloned.kind !== "Namespace" && cloned.kind !== "ClusterRole" && cloned.kind !== "ClusterRoleBinding") {
          meta.namespace = makeToken("{{ .Release.Namespace }}");
          replacements += 1;
        }
        const labels = isRecord2(meta.labels) ? { ...meta.labels } : {};
        if (!("app.kubernetes.io/managed-by" in labels)) {
          labels["app.kubernetes.io/managed-by"] = makeToken("{{ .Release.Service }}");
          replacements += 1;
        }
        if (!("app.kubernetes.io/instance" in labels)) {
          labels["app.kubernetes.io/instance"] = makeToken("{{ .Release.Name }}");
          replacements += 1;
        }
        meta.labels = labels;
        const outYaml = unmaskTemplateExpressions((0, import_yaml6.stringify)(cloned, { lineWidth: 0 }), tokens);
        renderedDocs.push(outYaml.trimEnd());
      }
      return {
        templateYaml: `${renderedDocs.join("\n---\n")}
`,
        replacements
      };
    };
    if (!params.writeFile) {
      const { templateYaml, replacements } = await performTransform();
      const result = {
        templateYaml,
        replacements,
        message: `Converted YAML into Helm template (${replacements} template expression(s)).`
      };
      assertJsonWithinIpcBudget(result, this.maxIpcResponseBytes);
      return result;
    }
    const rawChartDir = assertSafeCliArg(params.chartDir ?? "", "chartDir");
    const templateName = assertSafeTemplateFileName(params.templateName ?? "template.yaml");
    return this.writeGate.execute({
      op: "helm.convertToTemplate",
      clientEpoch: params.clientEpoch,
      requireEpoch: false,
      dedupeKey: `convert:${rawChartDir}:${templateName}`,
      targetLabel: `Convert to Template -> ${rawChartDir}/templates/${templateName}`,
      requireConfirmedFlag: true,
      confirmed: params.confirmed,
      run: async () => {
        const chartDir = await validateLocalPath(rawChartDir, {
          mustExist: true,
          expectDir: true,
          rejectSymlink: true,
          homeDir: this.homeDir,
          label: "chartDir"
        });
        const { templateYaml, replacements } = await performTransform();
        const templatesDir = path7.join(chartDir.realPath, "templates");
        try {
          const tStat = await lstat4(templatesDir);
          if (tStat.isSymbolicLink() || !tStat.isDirectory()) {
            throw new K8sTransportError(
              "FORBIDDEN",
              "Chart templates directory must be a regular non-symlink directory.",
              403
            );
          }
        } catch (err) {
          if (err instanceof K8sTransportError) throw err;
          await mkdir(templatesDir, { recursive: false });
        }
        const outTarget = await validatePathInsideBase(
          chartDir.realPath,
          path7.join("templates", templateName),
          {
            mustExist: false,
            expectFile: true,
            rejectSymlink: true,
            label: "template file"
          }
        );
        const result = {
          templateYaml,
          replacements,
          writtenPath: outTarget.realPath,
          message: `Wrote Helm template (${replacements} replacements) to ${outTarget.realPath}.`
        };
        assertJsonWithinIpcBudget(result, this.maxIpcResponseBytes);
        await writeFileAtomic(outTarget.realPath, templateYaml);
        return result;
      }
    });
  }
  /**
   * Extracts a YAML property at `propertyPath` into `values.yaml` under `parameterName`
   * and replaces the property in the template with `{{ .Values.<parameterName> }}`.
   */
  async parameterise(params) {
    const propertyPath = assertSafeCliArg(params.propertyPath, "propertyPath");
    const parameterName = assertSafeCliArg(params.parameterName, "parameterName", PARAMETER_NAME_RE);
    if (typeof params.templateYaml !== "string" || !params.templateYaml.trim()) {
      throw new K8sTransportError("INVALID_PARAMS", "templateYaml must be a non-empty string.", 400);
    }
    if (Buffer.byteLength(params.templateYaml, "utf8") > MAX_LOCAL_YAML_BYTES) {
      throw new K8sTransportError("TOO_LARGE", "templateYaml exceeds the 1 MiB byte budget.", 413);
    }
    assertValuesByteBudget(params.valuesYaml);
    const runTransform = (existingValuesText) => {
      const segments = parsePropertySegments(propertyPath);
      const { masked, tokens } = maskTemplateExpressions(params.templateYaml);
      let parsedTemplate;
      try {
        parsedTemplate = (0, import_yaml6.parse)(masked, { prettyErrors: false });
      } catch (err) {
        throw new K8sTransportError(
          "INVALID_PARAMS",
          `Failed to parse templateYaml: ${redactErrorMessage(err)}`,
          400
        );
      }
      if (!isRecord2(parsedTemplate)) {
        throw new K8sTransportError("INVALID_PARAMS", "templateYaml must parse into a YAML mapping.", 400);
      }
      let cursor = parsedTemplate;
      for (let i = 0; i < segments.length - 1; i += 1) {
        const seg = segments[i];
        if (typeof seg === "number") {
          if (!Array.isArray(cursor) || seg < 0 || seg >= cursor.length) {
            throw new K8sTransportError(
              "NOT_FOUND",
              `Property path "${propertyPath}" not found at index ${seg}.`,
              404
            );
          }
          cursor = cursor[seg];
        } else {
          if (!isRecord2(cursor) || !(seg in cursor)) {
            throw new K8sTransportError(
              "NOT_FOUND",
              `Property path "${propertyPath}" not found at key "${seg}".`,
              404
            );
          }
          cursor = cursor[seg];
        }
      }
      const leaf = segments[segments.length - 1];
      let extractedValue;
      const exprSentinel = "__ORCA_PARAM_EXPR__";
      tokens.set(exprSentinel, `{{ .Values.${parameterName} }}`);
      if (typeof leaf === "number") {
        if (!Array.isArray(cursor) || leaf < 0 || leaf >= cursor.length) {
          throw new K8sTransportError(
            "NOT_FOUND",
            `Property path "${propertyPath}" not found at index ${leaf}.`,
            404
          );
        }
        extractedValue = cursor[leaf];
        cursor[leaf] = exprSentinel;
      } else {
        if (!isRecord2(cursor) || !(leaf in cursor)) {
          throw new K8sTransportError(
            "NOT_FOUND",
            `Property path "${propertyPath}" not found at key "${leaf}".`,
            404
          );
        }
        extractedValue = cursor[leaf];
        cursor[leaf] = exprSentinel;
      }
      let valuesObj = {};
      const baseValues = existingValuesText ?? params.valuesYaml ?? "";
      if (baseValues.trim().length > 0) {
        let parsedVals;
        try {
          parsedVals = (0, import_yaml6.parse)(baseValues, { prettyErrors: false });
        } catch (err) {
          throw new K8sTransportError(
            "INVALID_PARAMS",
            `Failed to parse valuesYaml: ${redactErrorMessage(err)}`,
            400
          );
        }
        if (isRecord2(parsedVals)) {
          valuesObj = { ...parsedVals };
        }
      }
      const cleanExtracted = typeof extractedValue === "string" ? unmaskTemplateExpressions(extractedValue, tokens) : extractedValue;
      setNestedValue(valuesObj, parameterName, cleanExtracted);
      const nextTemplateYaml = unmaskTemplateExpressions(
        (0, import_yaml6.stringify)(parsedTemplate, { lineWidth: 0 }),
        tokens
      );
      const nextValuesYaml = (0, import_yaml6.stringify)(valuesObj, { lineWidth: 0 });
      return {
        templateYaml: nextTemplateYaml,
        valuesYaml: nextValuesYaml
      };
    };
    if (!params.writeFile) {
      const { templateYaml, valuesYaml } = runTransform();
      const result = {
        templateYaml,
        valuesYaml,
        propertyPath,
        parameterName,
        message: `Parameterised "${propertyPath}" as {{ .Values.${parameterName} }}.`
      };
      assertJsonWithinIpcBudget(result, this.maxIpcResponseBytes);
      return result;
    }
    const rawChartDir = assertSafeCliArg(params.chartDir ?? "", "chartDir");
    const rawRelPath = assertSafeCliArg(params.templateRelPath ?? "", "templateRelPath");
    return this.writeGate.execute({
      op: "helm.parameterise",
      clientEpoch: params.clientEpoch,
      requireEpoch: false,
      dedupeKey: `parameterise:${rawChartDir}:${rawRelPath}:${parameterName}`,
      targetLabel: `Parameterise ${rawRelPath} (${propertyPath} -> ${parameterName})`,
      requireConfirmedFlag: true,
      confirmed: params.confirmed,
      run: async () => {
        const chartDir = await validateLocalPath(rawChartDir, {
          mustExist: true,
          expectDir: true,
          rejectSymlink: true,
          homeDir: this.homeDir,
          label: "chartDir"
        });
        const templateFile = await validatePathInsideBase(chartDir.realPath, rawRelPath, {
          mustExist: false,
          expectFile: true,
          rejectSymlink: true,
          maxBytes: MAX_LOCAL_YAML_BYTES,
          label: "templateRelPath"
        });
        const valuesFile = await validatePathInsideBase(chartDir.realPath, "values.yaml", {
          mustExist: false,
          expectFile: true,
          rejectSymlink: true,
          maxBytes: MAX_LOCAL_YAML_BYTES,
          label: "values.yaml"
        });
        let diskValuesText = params.valuesYaml;
        if (diskValuesText === void 0 && valuesFile.exists) {
          diskValuesText = await readFile5(valuesFile.realPath, "utf8");
        }
        const { templateYaml, valuesYaml } = runTransform(diskValuesText);
        const result = {
          templateYaml,
          valuesYaml,
          propertyPath,
          parameterName,
          writtenTemplatePath: templateFile.realPath,
          writtenValuesPath: valuesFile.realPath,
          message: `Parameterised "${propertyPath}" -> {{ .Values.${parameterName} }} and updated ${templateFile.realPath} & ${valuesFile.realPath}.`
        };
        assertJsonWithinIpcBudget(result, this.maxIpcResponseBytes);
        await writeFileAtomic(templateFile.realPath, templateYaml);
        await writeFileAtomic(valuesFile.realPath, valuesYaml);
        return result;
      }
    });
  }
};

// src/worker/helm/handlers.ts
function strParam2(params, key, fallback = "") {
  const value = params[key];
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : fallback;
}
function rawStrParam(params, key) {
  const value = params[key];
  return typeof value === "string" ? value : void 0;
}
function numParam2(params, key) {
  const value = params[key];
  return typeof value === "number" && Number.isFinite(value) ? value : void 0;
}
async function handlePhase5Operation(deps, input, signal) {
  const snapshot = deps.getSnapshot();
  const epoch = snapshot.identityEpoch;
  const params = input.params ?? {};
  const resolveContext2 = () => strParam2(params, "context") || input.context || snapshot.activeContext || "";
  const resolveNamespace = () => strParam2(params, "namespace") || input.namespace || snapshot.activeNamespace || "default";
  const requireValidEpoch = () => {
    if (!input.identityEpoch || input.identityEpoch !== epoch) {
      return errorResponse(
        "EXPIRED",
        "Client identityEpoch is missing or stale. Refresh explorer state before retrying.",
        { expectedEpoch: epoch },
        epoch
      );
    }
    return null;
  };
  switch (input.op) {
    /* ---------------------------------------------------------------------- */
    /* Helm Repos Explorer                                                    */
    /* ---------------------------------------------------------------------- */
    case "helm.repos.list": {
      const data = await deps.repoService.listRepos();
      return okResponse(data, epoch);
    }
    case "helm.repos.getChildren": {
      const nodeId = strParam2(params, "nodeId");
      const nodeKind = strParam2(params, "nodeKind");
      if (!nodeKind || nodeKind !== "root" && nodeKind !== "helm-repo" && nodeKind !== "helm-chart") {
        return errorResponse(
          "INVALID_PARAMS",
          'helm.repos.getChildren requires nodeKind ("root" | "helm-repo" | "helm-chart").',
          void 0,
          epoch
        );
      }
      const data = await deps.repoService.getChildren({
        nodeId,
        nodeKind,
        repoName: strParam2(params, "repoName") || void 0,
        chartName: strParam2(params, "chartName") || void 0
      });
      return okResponse(data, epoch);
    }
    case "helm.repos.refresh": {
      const data = await deps.repoService.refreshRepos(signal);
      return okResponse(data, epoch);
    }
    /* ---------------------------------------------------------------------- */
    /* 8 Helm Chart Inspection & Preview Commands                             */
    /* ---------------------------------------------------------------------- */
    case "helm.version": {
      const data = await deps.chartService.version(signal);
      return okResponse(data, epoch);
    }
    case "helm.inspectChart": {
      const data = await deps.chartService.inspectChart(
        {
          chartRef: strParam2(params, "chartRef"),
          version: strParam2(params, "version") || void 0
        },
        signal
      );
      return okResponse(data, epoch);
    }
    case "helm.fetchValues": {
      const data = await deps.chartService.fetchValues(
        {
          chartRef: strParam2(params, "chartRef"),
          version: strParam2(params, "version") || void 0
        },
        signal
      );
      return okResponse(data, epoch);
    }
    case "helm.dependencies": {
      const data = await deps.chartService.dependencies(
        { chartDir: strParam2(params, "chartDir") },
        signal
      );
      return okResponse(data, epoch);
    }
    case "helm.template": {
      const data = await deps.chartService.template(
        {
          releaseName: strParam2(params, "releaseName"),
          chartRef: strParam2(params, "chartRef"),
          version: strParam2(params, "version") || void 0,
          namespace: strParam2(params, "namespace") || void 0,
          valuesYaml: rawStrParam(params, "valuesYaml")
        },
        signal
      );
      return okResponse(data, epoch);
    }
    case "helm.templatePreview": {
      const data = await deps.chartService.templatePreview(
        {
          releaseName: strParam2(params, "releaseName"),
          chartRef: strParam2(params, "chartRef"),
          version: strParam2(params, "version") || void 0,
          namespace: strParam2(params, "namespace") || void 0,
          valuesYaml: rawStrParam(params, "valuesYaml")
        },
        signal
      );
      return okResponse(data, epoch);
    }
    case "helm.lint": {
      const data = await deps.chartService.lint(
        {
          chartDir: strParam2(params, "chartDir"),
          valuesYaml: rawStrParam(params, "valuesYaml")
        },
        signal
      );
      return okResponse(data, epoch);
    }
    case "helm.dryRun": {
      const epochErr = requireValidEpoch();
      if (epochErr) return epochErr;
      const data = await deps.chartService.dryRun(
        snapshot,
        {
          context: resolveContext2(),
          namespace: resolveNamespace(),
          releaseName: strParam2(params, "releaseName"),
          chartRef: strParam2(params, "chartRef"),
          version: strParam2(params, "version") || void 0,
          valuesYaml: rawStrParam(params, "valuesYaml")
        },
        signal
      );
      return okResponse(data, epoch);
    }
    /* ---------------------------------------------------------------------- */
    /* 7 Helm Chart Authoring & Packaging Commands                            */
    /* ---------------------------------------------------------------------- */
    case "helm.fetch": {
      const data = await deps.chartService.fetch(
        {
          chartRef: strParam2(params, "chartRef"),
          version: strParam2(params, "version") || void 0,
          destinationDir: strParam2(params, "destinationDir"),
          untar: params.untar === true,
          confirmed: params.confirmed === true,
          clientEpoch: input.identityEpoch
        },
        signal
      );
      return okResponse(data, epoch);
    }
    case "helm.depUp": {
      const data = await deps.chartService.depUp(
        {
          chartDir: strParam2(params, "chartDir"),
          confirmed: params.confirmed === true,
          clientEpoch: input.identityEpoch
        },
        signal
      );
      return okResponse(data, epoch);
    }
    case "helm.create": {
      const data = await deps.chartService.create(
        {
          parentDir: strParam2(params, "parentDir"),
          chartName: strParam2(params, "chartName"),
          confirmed: params.confirmed === true,
          clientEpoch: input.identityEpoch
        },
        signal
      );
      return okResponse(data, epoch);
    }
    case "helm.package": {
      const data = await deps.chartService.packageChart(
        {
          chartDir: strParam2(params, "chartDir"),
          destinationDir: strParam2(params, "destinationDir") || void 0,
          confirmed: params.confirmed === true,
          clientEpoch: input.identityEpoch
        },
        signal
      );
      return okResponse(data, epoch);
    }
    case "helm.insertDependency": {
      const data = await deps.chartService.insertDependency({
        chartDir: strParam2(params, "chartDir"),
        name: strParam2(params, "name"),
        version: strParam2(params, "version"),
        repository: strParam2(params, "repository"),
        confirmed: params.confirmed === true,
        clientEpoch: input.identityEpoch
      });
      return okResponse(data, epoch);
    }
    case "helm.convertToTemplate": {
      const writeFileFlag = params.writeFile === true;
      if (!writeFileFlag && input.identityEpoch && input.identityEpoch !== epoch) {
        return errorResponse(
          "EXPIRED",
          "Client identityEpoch is stale. Refresh explorer state before retrying.",
          { expectedEpoch: epoch },
          epoch
        );
      }
      const data = await deps.chartService.convertToTemplate({
        yaml: rawStrParam(params, "yaml"),
        filePath: strParam2(params, "filePath") || void 0,
        chartDir: strParam2(params, "chartDir") || void 0,
        templateName: strParam2(params, "templateName") || void 0,
        writeFile: writeFileFlag,
        confirmed: params.confirmed === true,
        clientEpoch: input.identityEpoch
      });
      return okResponse(data, epoch);
    }
    case "helm.parameterise": {
      const writeFileFlag = params.writeFile === true;
      if (!writeFileFlag && input.identityEpoch && input.identityEpoch !== epoch) {
        return errorResponse(
          "EXPIRED",
          "Client identityEpoch is stale. Refresh explorer state before retrying.",
          { expectedEpoch: epoch },
          epoch
        );
      }
      const data = await deps.chartService.parameterise({
        templateYaml: rawStrParam(params, "templateYaml") ?? "",
        valuesYaml: rawStrParam(params, "valuesYaml"),
        chartDir: strParam2(params, "chartDir") || void 0,
        templateRelPath: strParam2(params, "templateRelPath") || void 0,
        propertyPath: strParam2(params, "propertyPath"),
        parameterName: strParam2(params, "parameterName"),
        writeFile: writeFileFlag,
        confirmed: params.confirmed === true,
        clientEpoch: input.identityEpoch
      });
      return okResponse(data, epoch);
    }
    /* ---------------------------------------------------------------------- */
    /* 4 Helm Release Lifecycle Commands                                      */
    /* ---------------------------------------------------------------------- */
    case "helm.release.get": {
      const revision = numParam2(params, "revision");
      const data = await deps.releaseService.getRelease(
        snapshot,
        {
          context: resolveContext2(),
          namespace: resolveNamespace(),
          releaseName: strParam2(params, "releaseName"),
          revision: revision ?? 0
        },
        signal
      );
      return okResponse(data, epoch);
    }
    case "helm.release.install": {
      const data = await deps.releaseService.installRelease(
        snapshot,
        {
          clientEpoch: input.identityEpoch,
          context: resolveContext2(),
          namespace: resolveNamespace(),
          releaseName: strParam2(params, "releaseName"),
          chartRef: strParam2(params, "chartRef"),
          version: strParam2(params, "version") || void 0,
          valuesYaml: rawStrParam(params, "valuesYaml"),
          createNamespace: params.createNamespace === true,
          confirmed: params.confirmed === true
        },
        signal
      );
      return okResponse(data, epoch);
    }
    case "helm.release.rollback": {
      const revision = numParam2(params, "revision");
      const data = await deps.releaseService.rollbackRelease(
        snapshot,
        {
          clientEpoch: input.identityEpoch,
          context: resolveContext2(),
          namespace: resolveNamespace(),
          releaseName: strParam2(params, "releaseName"),
          revision: revision ?? 0,
          confirmed: params.confirmed === true
        },
        signal
      );
      return okResponse(data, epoch);
    }
    case "helm.release.uninstall": {
      const data = await deps.releaseService.uninstallRelease(
        snapshot,
        {
          clientEpoch: input.identityEpoch,
          context: resolveContext2(),
          namespace: resolveNamespace(),
          releaseName: strParam2(params, "releaseName"),
          confirmName: typeof params.confirmName === "string" ? params.confirmName : void 0
        },
        signal
      );
      return okResponse(data, epoch);
    }
    /* ---------------------------------------------------------------------- */
    /* 3 Minikube Context Controls                                            */
    /* ---------------------------------------------------------------------- */
    case "minikube.status": {
      const data = await deps.minikubeService.status(
        snapshot,
        {
          context: resolveContext2(),
          profile: strParam2(params, "profile") || void 0
        },
        signal
      );
      return okResponse(data, epoch);
    }
    case "minikube.start": {
      const data = await deps.minikubeService.start(
        snapshot,
        {
          clientEpoch: input.identityEpoch,
          context: resolveContext2(),
          profile: strParam2(params, "profile") || void 0,
          confirmed: params.confirmed === true
        },
        signal
      );
      return okResponse(data, epoch);
    }
    case "minikube.stop": {
      const data = await deps.minikubeService.stop(
        snapshot,
        {
          clientEpoch: input.identityEpoch,
          context: resolveContext2(),
          profile: strParam2(params, "profile") || void 0,
          confirmed: params.confirmed === true
        },
        signal
      );
      return okResponse(data, epoch);
    }
    default:
      return null;
  }
}

// src/worker/helm/minikube-service.ts
function isMinikubeContext2(contextName, clusterName, server) {
  return isMinikubeContext(contextName, clusterName, server);
}
function parseMinikubeStatusOutput(context, profile, raw, exitCode) {
  const trimmed = raw.trim();
  let host;
  let kubelet;
  let apiserver;
  let kubeconfig;
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (isRecord2(parsed)) {
        if (typeof parsed.Host === "string") host = parsed.Host;
        if (typeof parsed.Kubelet === "string") kubelet = parsed.Kubelet;
        if (typeof parsed.APIServer === "string") apiserver = parsed.APIServer;
        if (typeof parsed.Kubeconfig === "string") kubeconfig = parsed.Kubeconfig;
      }
    } catch {
    }
  }
  if (!host && !kubelet && !apiserver) {
    for (const line of trimmed.split(/\r?\n/)) {
      const idx = line.indexOf(":");
      if (idx === -1) continue;
      const key = line.slice(0, idx).trim().toLowerCase();
      const val = line.slice(idx + 1).trim();
      if (key === "host") host = val;
      else if (key === "kubelet") kubelet = val;
      else if (key === "apiserver") apiserver = val;
      else if (key === "kubeconfig") kubeconfig = val;
    }
  }
  const running = exitCode === 0 && (host?.toLowerCase() === "running" || apiserver?.toLowerCase() === "running" || !host && !apiserver);
  return {
    context,
    profile,
    running,
    host,
    kubelet,
    apiserver,
    kubeconfig,
    raw: trimmed
  };
}
var MinikubeService = class {
  cliAdapter;
  writeGate;
  getMinikubePath;
  constructor(options) {
    this.cliAdapter = options.cliAdapter;
    this.writeGate = options.writeGate;
    this.getMinikubePath = options.getMinikubePath;
  }
  resolveAndVerifyProfile(snapshot, contextName, profileOverride) {
    const context = assertSafeCliArg(contextName, "context");
    const ctx = snapshot.contexts.get(context);
    if (!ctx) {
      throw new K8sTransportError("NOT_FOUND", `Kubernetes context "${context}" not found.`, 404);
    }
    const cluster = snapshot.clusters.get(ctx.cluster);
    if (!isMinikubeContext2(ctx.name, ctx.cluster, cluster?.server)) {
      throw new K8sTransportError(
        "FORBIDDEN",
        `Context "${context}" is not a Minikube context. Minikube controls are only available for Minikube contexts.`,
        403
      );
    }
    const rawProfile = profileOverride?.trim() || ctx.name || "minikube";
    const profile = assertSafeProfileName(rawProfile);
    return { context, profile };
  }
  async status(snapshot, params, signal) {
    const { context, profile } = this.resolveAndVerifyProfile(
      snapshot,
      params.context,
      params.profile
    );
    const res = await this.cliAdapter.runMinikube(["status", "-p", profile, "-o", "json"], {
      binaryPath: this.getMinikubePath?.(),
      allowNonZeroExit: true,
      signal
    });
    const combined = res.stdout.trim() || res.stderr.trim();
    return parseMinikubeStatusOutput(context, profile, combined, res.exitCode);
  }
  async start(snapshot, params, signal) {
    const { context, profile } = this.resolveAndVerifyProfile(
      snapshot,
      params.context,
      params.profile
    );
    return this.writeGate.execute({
      op: "minikube.start",
      clientEpoch: params.clientEpoch,
      requireEpoch: true,
      dedupeKey: `minikube:start:${profile}`,
      targetLabel: `Minikube Start (${profile})`,
      requireConfirmedFlag: true,
      confirmed: params.confirmed,
      invalidateScopes: "ALL",
      run: async () => {
        const res = await this.cliAdapter.runMinikube(["start", "-p", profile], {
          binaryPath: this.getMinikubePath?.(),
          signal
        });
        return {
          action: "start",
          context,
          profile,
          ok: true,
          output: res.stdout || res.stderr,
          message: `Started Minikube profile "${profile}".`
        };
      }
    });
  }
  async stop(snapshot, params, signal) {
    const { context, profile } = this.resolveAndVerifyProfile(
      snapshot,
      params.context,
      params.profile
    );
    return this.writeGate.execute({
      op: "minikube.stop",
      clientEpoch: params.clientEpoch,
      requireEpoch: true,
      dedupeKey: `minikube:stop:${profile}`,
      targetLabel: `Minikube Stop (${profile})`,
      requireConfirmedFlag: true,
      confirmed: params.confirmed,
      invalidateScopes: "ALL",
      run: async () => {
        const res = await this.cliAdapter.runMinikube(["stop", "-p", profile], {
          binaryPath: this.getMinikubePath?.(),
          signal
        });
        return {
          action: "stop",
          context,
          profile,
          ok: true,
          output: res.stdout || res.stderr,
          message: `Stopped Minikube profile "${profile}".`
        };
      }
    });
  }
};

// src/worker/helm/release-service.ts
function assertPositiveRevision(revision) {
  if (typeof revision !== "number" || !Number.isInteger(revision) || revision < 1) {
    throw new K8sTransportError(
      "INVALID_PARAMS",
      "revision must be a positive integer (>= 1).",
      400
    );
  }
  return revision;
}
function fitReleaseDetailToIpcBudget(detail, maxBytes) {
  const measure = (candidate2) => Buffer.byteLength(JSON.stringify(candidate2), "utf8");
  if (measure(detail) <= maxBytes) {
    return detail;
  }
  let safeBodyBudget = Math.max(2048, maxBytes - 8192);
  let candidate = { ...detail, truncated: true };
  for (let attempt = 0; attempt < 16; attempt += 1) {
    const manifestCap = Math.max(256, Math.floor(safeBodyBudget * 0.55));
    const valuesCap = Math.max(256, Math.floor(safeBodyBudget * 0.3));
    const notesCap = Math.max(128, Math.floor(safeBodyBudget * 0.15));
    candidate = {
      ...detail,
      manifest: truncateUtf8Text(detail.manifest, manifestCap).text,
      valuesYaml: truncateUtf8Text(detail.valuesYaml, valuesCap).text,
      notes: truncateUtf8Text(detail.notes, notesCap).text,
      truncated: true
    };
    if (measure(candidate) <= maxBytes) {
      return candidate;
    }
    safeBodyBudget = Math.max(512, Math.floor(safeBodyBudget * 0.72));
  }
  return {
    ...detail,
    manifest: "",
    valuesYaml: "",
    notes: "",
    truncated: true
  };
}
function fitMutationOutputToIpcBudget(result, maxBytes) {
  const measure = (candidate) => Buffer.byteLength(JSON.stringify(candidate), "utf8");
  if (measure(result) <= maxBytes) {
    return result;
  }
  let cap = Math.max(1024, maxBytes - 4096);
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const candidate = {
      ...result,
      output: truncateUtf8Text(result.output, cap).text,
      truncated: true
    };
    if (measure(candidate) <= maxBytes) {
      return candidate;
    }
    cap = Math.max(256, Math.floor(cap * 0.7));
  }
  return { ...result, output: "", truncated: true };
}
var HelmReleaseService = class {
  transport;
  cliAdapter;
  repoService;
  writeGate;
  getHelmPath;
  maxInflatedBytes;
  maxIpcResponseBytes;
  constructor(options) {
    this.transport = options.transport;
    this.cliAdapter = options.cliAdapter;
    this.repoService = options.repoService;
    this.writeGate = options.writeGate;
    this.getHelmPath = options.getHelmPath;
    this.maxInflatedBytes = options.maxInflatedBytes ?? MAX_HELM_INFLATED_BYTES;
    this.maxIpcResponseBytes = options.maxIpcResponseBytes ?? MAX_RESPONSE_BYTES;
  }
  async getRelease(snapshot, params, signal) {
    const context = assertSafeCliArg(params.context, "context");
    const namespace = assertSafeNamespace(params.namespace);
    const releaseName = assertSafeReleaseName(params.releaseName);
    const revision = assertPositiveRevision(params.revision);
    const secretName = `sh.helm.release.v1.${releaseName}.v${revision}`;
    const res = await this.transport.requestJson(snapshot, context, {
      path: `/api/v1/namespaces/${encodeSeg(namespace)}/secrets/${encodeSeg(secretName)}`,
      preferPartialMetadata: false,
      signal
    });
    const decoded = decodeHelmReleaseDetail(res.data, this.maxInflatedBytes);
    if (!decoded) {
      throw new K8sTransportError(
        "UNAVAILABLE",
        `Helm release secret "${secretName}" could not be decoded or exceeded the inflated size limit.`,
        422
      );
    }
    const dto = {
      context,
      namespace: decoded.namespace,
      releaseName: decoded.release,
      revision: decoded.revision,
      status: decoded.status,
      updated: decoded.updated,
      description: decoded.description,
      chart: decoded.chart,
      appVersion: decoded.appVersion,
      manifest: decoded.manifest,
      notes: decoded.notes,
      valuesYaml: decoded.valuesYaml,
      truncated: false
    };
    return fitReleaseDetailToIpcBudget(dto, this.maxIpcResponseBytes);
  }
  async installRelease(snapshot, params, signal) {
    const context = assertSafeCliArg(params.context, "context");
    const namespace = assertSafeNamespace(params.namespace);
    const releaseName = assertSafeReleaseName(params.releaseName);
    const chartRef = assertSafeChartRef(params.chartRef);
    const version = params.version ? assertSafeVersion(params.version) : void 0;
    if (params.valuesYaml !== void 0) {
      if (typeof params.valuesYaml !== "string") {
        throw new K8sTransportError("INVALID_PARAMS", "valuesYaml must be a string.", 400);
      }
      if (Buffer.byteLength(params.valuesYaml, "utf8") > MAX_LOCAL_YAML_BYTES) {
        throw new K8sTransportError("TOO_LARGE", "valuesYaml exceeds the 1 MiB limit.", 413);
      }
    }
    const hasValues = Boolean(params.valuesYaml && params.valuesYaml.trim().length > 0);
    return this.writeGate.execute({
      op: "helm.release.install",
      clientEpoch: params.clientEpoch,
      requireEpoch: true,
      dedupeKey: `install:${context}:${namespace}:${releaseName}`,
      targetLabel: `Helm Install ${namespace}/${releaseName} (${chartRef})`,
      requireConfirmedFlag: true,
      confirmed: params.confirmed,
      invalidateScopes: [
        `${snapshot.identityEpoch}:${context}:helm-releases:${namespace}`,
        `${snapshot.identityEpoch}:${context}:secrets:${namespace}`
      ],
      validate: () => {
        if (!snapshot.contexts.has(context)) {
          throw new K8sTransportError("NOT_FOUND", `Kubernetes context "${context}" not found.`, 404);
        }
      },
      run: async () => {
        const repoFlags = await this.repoService.getRepoCliFlags();
        const args = ["install", releaseName, chartRef, "--namespace", namespace, ...repoFlags];
        if (version) args.push("--version", version);
        if (params.createNamespace) args.push("--create-namespace");
        if (hasValues) args.push("-f", "-");
        const res = await this.cliAdapter.runHelmWithClusterAuth(snapshot, context, args, {
          binaryPath: this.getHelmPath(),
          stdinText: hasValues ? params.valuesYaml : void 0,
          signal
        });
        return fitMutationOutputToIpcBudget(
          {
            action: "install",
            ok: true,
            target: `${namespace}/${releaseName}`,
            output: res.stdout || res.stderr,
            truncated: res.truncated,
            message: `Installed Helm release "${releaseName}" in namespace "${namespace}".`
          },
          this.maxIpcResponseBytes
        );
      }
    });
  }
  async rollbackRelease(snapshot, params, signal) {
    const context = assertSafeCliArg(params.context, "context");
    const namespace = assertSafeNamespace(params.namespace);
    const releaseName = assertSafeReleaseName(params.releaseName);
    const revision = assertPositiveRevision(params.revision);
    return this.writeGate.execute({
      op: "helm.release.rollback",
      clientEpoch: params.clientEpoch,
      requireEpoch: true,
      dedupeKey: `rollback:${context}:${namespace}:${releaseName}:r${revision}`,
      targetLabel: `Helm Rollback ${namespace}/${releaseName} -> rev ${revision}`,
      requireConfirmedFlag: true,
      confirmed: params.confirmed,
      invalidateScopes: [
        `${snapshot.identityEpoch}:${context}:helm-releases:${namespace}`,
        `${snapshot.identityEpoch}:${context}:secrets:${namespace}`
      ],
      validate: () => {
        if (!snapshot.contexts.has(context)) {
          throw new K8sTransportError("NOT_FOUND", `Kubernetes context "${context}" not found.`, 404);
        }
      },
      run: async () => {
        const args = ["rollback", releaseName, String(revision), "--namespace", namespace];
        const res = await this.cliAdapter.runHelmWithClusterAuth(snapshot, context, args, {
          binaryPath: this.getHelmPath(),
          signal
        });
        return fitMutationOutputToIpcBudget(
          {
            action: "rollback",
            ok: true,
            target: `${namespace}/${releaseName}`,
            output: res.stdout || res.stderr,
            truncated: res.truncated,
            message: `Rolled back Helm release "${releaseName}" in "${namespace}" to revision ${revision}.`
          },
          this.maxIpcResponseBytes
        );
      }
    });
  }
  async uninstallRelease(snapshot, params, signal) {
    const context = assertSafeCliArg(params.context, "context");
    const namespace = assertSafeNamespace(params.namespace);
    const releaseName = assertSafeReleaseName(params.releaseName);
    return this.writeGate.execute({
      op: "helm.release.uninstall",
      clientEpoch: params.clientEpoch,
      requireEpoch: true,
      dedupeKey: `uninstall:${context}:${namespace}:${releaseName}`,
      targetLabel: `Helm Uninstall ${namespace}/${releaseName}`,
      requireConfirmName: releaseName,
      confirmName: params.confirmName,
      invalidateScopes: [
        `${snapshot.identityEpoch}:${context}:helm-releases:${namespace}`,
        `${snapshot.identityEpoch}:${context}:secrets:${namespace}`
      ],
      validate: () => {
        if (!snapshot.contexts.has(context)) {
          throw new K8sTransportError("NOT_FOUND", `Kubernetes context "${context}" not found.`, 404);
        }
      },
      run: async () => {
        const args = ["uninstall", releaseName, "--namespace", namespace];
        const res = await this.cliAdapter.runHelmWithClusterAuth(snapshot, context, args, {
          binaryPath: this.getHelmPath(),
          signal
        });
        return fitMutationOutputToIpcBudget(
          {
            action: "uninstall",
            ok: true,
            target: `${namespace}/${releaseName}`,
            output: res.stdout || res.stderr,
            truncated: res.truncated,
            message: `Uninstalled Helm release "${releaseName}" from namespace "${namespace}".`
          },
          this.maxIpcResponseBytes
        );
      }
    });
  }
};

// src/worker/helm/repo-service.ts
var import_yaml7 = __toESM(require_dist(), 1);
import { createHash as createHash3 } from "node:crypto";
import { mkdir as mkdir2, readFile as readFile6, stat as stat4 } from "node:fs/promises";
import { homedir as homedir4, tmpdir as tmpdir2 } from "node:os";
import path8 from "node:path";
var MAX_REPO_CONFIG_BYTES = 1024 * 1024;
var MAX_REPO_INDEX_BYTES = 8 * 1024 * 1024;
function stripHelmRepoPrefix(chartName, repoName) {
  const prefix = `${repoName}/`;
  if (chartName.startsWith(prefix)) {
    return chartName.slice(prefix.length);
  }
  return chartName;
}
function resolveDefaultHelmPaths(options) {
  const env = options.env ?? process.env;
  const home = options.homeDir ?? homedir4();
  const platform = options.platform ?? process.platform;
  const envConfig = env.HELM_REPOSITORY_CONFIG?.trim();
  const envCache = env.HELM_REPOSITORY_CACHE?.trim();
  let defaultConfig;
  let defaultCache;
  if (platform === "darwin") {
    defaultConfig = path8.join(home, "Library", "Preferences", "helm", "repositories.yaml");
    defaultCache = path8.join(home, "Library", "Caches", "helm", "repository");
  } else if (platform === "win32") {
    const appData = env.APPDATA || path8.join(home, "AppData", "Roaming");
    const localAppData = env.LOCALAPPDATA || path8.join(home, "AppData", "Local");
    defaultConfig = path8.join(appData, "helm", "repositories.yaml");
    defaultCache = path8.join(localAppData, "Temp", "helm", "repository");
  } else {
    const xdgConfig = env.XDG_CONFIG_HOME || path8.join(home, ".config");
    const xdgCache = env.XDG_CACHE_HOME || path8.join(home, ".cache");
    defaultConfig = path8.join(xdgConfig, "helm", "repositories.yaml");
    defaultCache = path8.join(xdgCache, "helm", "repository");
  }
  return {
    configPath: envConfig ? path8.resolve(envConfig) : defaultConfig,
    cacheDir: envCache ? path8.resolve(envCache) : defaultCache
  };
}
function fitNodesToBudget(nodes, warning, maxBytes) {
  const measure = (list, warn) => Buffer.byteLength(JSON.stringify(warn ? { nodes: list, warning: warn } : { nodes: list }), "utf8");
  if (measure(nodes, warning) <= maxBytes) {
    return warning ? { nodes, warning } : { nodes };
  }
  const truncWarning = warning ?? `Helm Repos listing truncated to stay within the ${Math.floor(maxBytes / 1024)} KiB IPC budget.`;
  let low = 0;
  let high = nodes.length;
  let best = 0;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    if (measure(nodes.slice(0, mid), truncWarning) <= maxBytes) {
      best = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return { nodes: nodes.slice(0, best), warning: truncWarning };
}
function fitReposListResponseToBudget(response, maxBytes) {
  const measure = (candidate) => Buffer.byteLength(JSON.stringify(candidate), "utf8");
  if (measure(response) <= maxBytes) {
    return response;
  }
  const truncWarning = `Helm Repos list truncated to stay within the ${Math.floor(maxBytes / 1024)} KiB IPC budget.`;
  const baseWarnings = response.warnings.includes(truncWarning) ? response.warnings : [...response.warnings, truncWarning];
  let low = 0;
  let high = Math.min(response.repos.length, response.nodes.length);
  let best = 0;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const candidate = {
      ...response,
      repos: response.repos.slice(0, mid),
      nodes: response.nodes.slice(0, mid),
      warnings: baseWarnings
    };
    if (measure(candidate) <= maxBytes) {
      best = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return {
    ...response,
    repos: response.repos.slice(0, best),
    nodes: response.nodes.slice(0, best),
    warnings: baseWarnings
  };
}
var HelmRepoService = class {
  cliAdapter;
  getHelmPath;
  repositoryConfigPathOverride;
  repositoryCacheDirOverride;
  isolatedCacheDir;
  env;
  homeDir;
  platform;
  maxConfigBytes;
  maxIndexBytes;
  maxIpcResponseBytes;
  isolatedCachePopulated = false;
  constructor(options) {
    this.cliAdapter = options.cliAdapter;
    this.getHelmPath = options.getHelmPath;
    this.repositoryConfigPathOverride = options.repositoryConfigPath;
    this.repositoryCacheDirOverride = options.repositoryCacheDir;
    this.env = options.env ?? process.env;
    this.homeDir = options.homeDir;
    this.platform = options.platform;
    this.maxConfigBytes = options.maxConfigBytes ?? MAX_REPO_CONFIG_BYTES;
    this.maxIndexBytes = options.maxIndexBytes ?? MAX_REPO_INDEX_BYTES;
    this.maxIpcResponseBytes = options.maxIpcResponseBytes ?? MAX_RESPONSE_BYTES;
    if (options.isolatedCacheDir) {
      this.isolatedCacheDir = path8.resolve(options.isolatedCacheDir);
    } else {
      const cfgHash = createHash3("sha256").update(this.getConfigPath()).digest("hex").slice(0, 12);
      this.isolatedCacheDir = path8.join(tmpdir2(), "orca-kubernetes-helm-cache", cfgHash);
    }
  }
  getConfigPath() {
    if (this.repositoryConfigPathOverride) {
      return path8.resolve(this.repositoryConfigPathOverride);
    }
    return resolveDefaultHelmPaths({
      env: this.env,
      homeDir: this.homeDir,
      platform: this.platform
    }).configPath;
  }
  getReadOnlyCacheDir() {
    if (this.repositoryCacheDirOverride) {
      return path8.resolve(this.repositoryCacheDirOverride);
    }
    return resolveDefaultHelmPaths({
      env: this.env,
      homeDir: this.homeDir,
      platform: this.platform
    }).cacheDir;
  }
  getIsolatedCacheDir() {
    return this.isolatedCacheDir;
  }
  /**
   * Returns read-only Helm CLI repo config/cache flags when a local `repositories.yaml` exists,
   * preferring the isolated refresh cache if populated.
   */
  async getRepoCliFlags() {
    const configPath = this.getConfigPath();
    try {
      const info = await stat4(configPath);
      if (!info.isFile()) return [];
    } catch {
      return [];
    }
    const cacheDir = this.isolatedCachePopulated ? this.isolatedCacheDir : this.getReadOnlyCacheDir();
    return ["--repository-config", configPath, "--repository-cache", cacheDir];
  }
  async listRepos() {
    const { entries, warnings } = await this.readRepositoriesConfig();
    const repos = [];
    for (const entry of entries) {
      const resolved = await this.resolveIndexFile(entry.name);
      if (!resolved.exists) {
        repos.push({
          name: entry.name,
          url: entry.url,
          indexExists: false,
          indexPath: resolved.indexPath,
          warning: `Index file "${entry.name}-index.yaml" is missing. Click Refresh Helm Repos to update the isolated cache.`
        });
      } else {
        repos.push({
          name: entry.name,
          url: entry.url,
          indexExists: true,
          indexPath: resolved.indexPath
        });
      }
    }
    const nodes = this.buildRepoRootNodes(repos);
    const activeCacheDir = this.isolatedCachePopulated ? this.isolatedCacheDir : this.getReadOnlyCacheDir();
    return fitReposListResponseToBudget(
      {
        repos,
        cacheDir: activeCacheDir,
        warnings,
        nodes
      },
      this.maxIpcResponseBytes
    );
  }
  async getChildren(req) {
    if (req.nodeKind === "root") {
      const list = await this.listRepos();
      return fitNodesToBudget(list.nodes, list.warnings[0], this.maxIpcResponseBytes);
    }
    if (req.nodeKind === "helm-repo") {
      const repoName = assertSafeRepoName(req.repoName ?? this.extractIdPart(req.nodeId, "helm-repo:"));
      const { entries } = await this.readRepositoriesConfig();
      const repoEntry = entries.find((e) => e.name === repoName);
      if (!repoEntry) {
        throw new K8sTransportError("NOT_FOUND", `Helm repository "${repoName}" was not found.`, 404);
      }
      const indexInfo = await this.resolveIndexFile(repoName);
      if (!indexInfo.exists) {
        return {
          nodes: [],
          warning: `Repository index "${repoName}-index.yaml" is missing locally (no automatic download on expand). Use Refresh Helm Repos to fetch into the isolated cache.`
        };
      }
      const parsed = await this.readRepoIndex(repoName, indexInfo.indexPath);
      const summaries = [];
      for (const [chartLabel, versions] of parsed.charts.entries()) {
        const latest = versions[0];
        if (!latest) continue;
        summaries.push({
          repoName,
          name: chartLabel,
          fullName: `${repoName}/${chartLabel}`,
          latestVersion: latest.version,
          appVersion: latest.appVersion,
          description: latest.description,
          versionCount: versions.length
        });
      }
      summaries.sort((a, b) => a.name.localeCompare(b.name));
      const chartNodes = summaries.map((chart) => ({
        id: `helm-chart:${repoName}:${chart.name}`,
        kind: "helm-chart",
        label: chart.name,
        copyValue: chart.fullName,
        description: chart.latestVersion,
        tooltip: [
          `${chart.fullName} (${chart.latestVersion})`,
          chart.appVersion ? `App Version: ${chart.appVersion}` : "",
          chart.description ? chart.description : ""
        ].filter(Boolean).join("\n"),
        icon: "helm",
        tone: "neutral",
        expandable: true,
        context: "",
        resource: {
          kind: "HelmChart",
          name: chart.name,
          repoName,
          chartName: chart.name,
          chartRef: chart.fullName,
          chartVersion: chart.latestVersion,
          appVersion: chart.appVersion,
          description: chart.description,
          repositoryUrl: repoEntry.url
        },
        actions: [
          "helmInspectChart",
          "helmFetchValues",
          "helmTemplate",
          "helmTemplatePreview",
          "helmDryRun",
          "helmInstall",
          "helmFetch",
          "helmInsertReq",
          "copy-name"
        ]
      }));
      return fitNodesToBudget(chartNodes, void 0, this.maxIpcResponseBytes);
    }
    if (req.nodeKind === "helm-chart") {
      const repoName = assertSafeRepoName(req.repoName ?? "");
      const rawChartName = (req.chartName ?? "").trim();
      if (!rawChartName) {
        throw new K8sTransportError("INVALID_PARAMS", "helm.repos.getChildren requires chartName for helm-chart.", 400);
      }
      const chartLabel = stripHelmRepoPrefix(rawChartName, repoName);
      const { entries } = await this.readRepositoriesConfig();
      const repoEntry = entries.find((e) => e.name === repoName);
      const indexInfo = await this.resolveIndexFile(repoName);
      if (!indexInfo.exists) {
        return {
          nodes: [],
          warning: `Repository index "${repoName}-index.yaml" is missing locally. Use Refresh Helm Repos to update the isolated cache.`
        };
      }
      const parsed = await this.readRepoIndex(repoName, indexInfo.indexPath);
      const versions = parsed.charts.get(chartLabel) ?? [];
      const versionNodes = versions.map((ver) => {
        const tooltipLines = [
          `${ver.fullName} \xB7 ${ver.version}`,
          ver.appVersion ? `App Version: ${ver.appVersion}` : "",
          ver.description ? ver.description : "",
          ver.deprecated ? "Deprecated" : ""
        ].filter(Boolean);
        return {
          id: `helm-chart-version:${repoName}:${chartLabel}:${ver.version}`,
          kind: "helm-chart-version",
          label: ver.version,
          copyValue: `${ver.fullName}:${ver.version}`,
          description: ver.appVersion ? `app ${ver.appVersion}` : void 0,
          tooltip: tooltipLines.join("\n"),
          icon: "file",
          tone: ver.deprecated ? "warning" : "neutral",
          expandable: false,
          context: "",
          resource: {
            kind: "HelmChartVersion",
            name: ver.version,
            repoName,
            chartName: chartLabel,
            chartRef: ver.fullName,
            chartVersion: ver.version,
            appVersion: ver.appVersion,
            description: ver.description,
            repositoryUrl: repoEntry?.url
          },
          actions: [
            "helmInspectChart",
            "helmFetchValues",
            "helmTemplate",
            "helmTemplatePreview",
            "helmDryRun",
            "helmInstall",
            "helmFetch",
            "helmInsertReq",
            "copy-name"
          ]
        };
      });
      return fitNodesToBudget(versionNodes, void 0, this.maxIpcResponseBytes);
    }
    throw new K8sTransportError(
      "INVALID_PARAMS",
      `Unsupported Helm Repos nodeKind "${String(req.nodeKind)}".`,
      400
    );
  }
  /**
   * Explicitly refreshes Helm repository indexes strictly into `isolatedCacheDir`
   * using `--repository-config <readonlyConfig> --repository-cache <isolatedCacheDir>`.
   * NEVER mutates the user's `repositories.yaml` or `~/.cache/helm`.
   */
  async refreshRepos(signal) {
    const configPath = this.getConfigPath();
    let configExists = false;
    try {
      const info = await stat4(configPath);
      configExists = info.isFile();
    } catch {
      configExists = false;
    }
    if (!configExists) {
      return {
        refreshed: false,
        cacheDir: this.isolatedCacheDir,
        repos: [],
        nodes: [],
        warnings: [`Helm repositories.yaml not found at ${configPath}.`]
      };
    }
    await mkdir2(this.isolatedCacheDir, { recursive: true, mode: 448 });
    const res = await this.cliAdapter.runHelm(
      [
        "repo",
        "update",
        "--repository-config",
        configPath,
        "--repository-cache",
        this.isolatedCacheDir
      ],
      {
        binaryPath: this.getHelmPath(),
        signal
      }
    );
    this.isolatedCachePopulated = true;
    const listed = await this.listRepos();
    let output = res.stdout.trim() || res.stderr.trim();
    const buildRefresh = (reposList, nodesList, outText, warns) => ({
      refreshed: true,
      cacheDir: this.isolatedCacheDir,
      repos: reposList,
      nodes: nodesList,
      output: outText,
      warnings: warns.length > 0 ? warns : void 0
    });
    let candidate = buildRefresh(listed.repos, listed.nodes, output, listed.warnings);
    if (Buffer.byteLength(JSON.stringify(candidate), "utf8") > this.maxIpcResponseBytes) {
      output = truncateUtf8Text(output, Math.min(32 * 1024, Math.floor(this.maxIpcResponseBytes / 4))).text;
      const fitted = fitReposListResponseToBudget(
        listed,
        Math.max(8 * 1024, this.maxIpcResponseBytes - Buffer.byteLength(output, "utf8") - 4096)
      );
      candidate = buildRefresh(fitted.repos, fitted.nodes, output, fitted.warnings);
    }
    return candidate;
  }
  buildRepoRootNodes(repos) {
    return repos.map((repo) => ({
      id: `helm-repo:${repo.name}`,
      kind: "helm-repo",
      label: repo.name,
      copyValue: repo.name,
      description: repo.indexExists ? repo.url : "Index missing",
      tooltip: repo.indexExists ? `${repo.name}
${repo.url}` : `${repo.name}
${repo.url}
${repo.warning ?? "Index file missing"}`,
      icon: "helm-repo",
      tone: repo.indexExists ? "neutral" : "warning",
      expandable: true,
      state: repo.indexExists ? "idle" : "stale",
      stateMessage: repo.warning,
      context: "",
      resource: {
        kind: "HelmRepository",
        name: repo.name,
        repoName: repo.name,
        repositoryUrl: repo.url,
        indexExists: repo.indexExists
      },
      actions: ["refresh-branch", "copy-name"]
    }));
  }
  extractIdPart(nodeId, prefix) {
    return nodeId.startsWith(prefix) ? nodeId.slice(prefix.length) : nodeId;
  }
  async resolveIndexFile(repoName) {
    const fileName = `${repoName}-index.yaml`;
    const isolatedPath = path8.join(this.isolatedCacheDir, fileName);
    if (this.isolatedCachePopulated) {
      try {
        const info = await stat4(isolatedPath);
        if (info.isFile()) {
          return { exists: true, indexPath: isolatedPath };
        }
      } catch {
      }
    }
    const readOnlyPath = path8.join(this.getReadOnlyCacheDir(), fileName);
    try {
      const info = await stat4(readOnlyPath);
      if (info.isFile()) {
        return { exists: true, indexPath: readOnlyPath };
      }
    } catch {
    }
    return { exists: false, indexPath: this.isolatedCachePopulated ? isolatedPath : readOnlyPath };
  }
  async readRepositoriesConfig() {
    const configPath = this.getConfigPath();
    const warnings = [];
    let info;
    try {
      info = await stat4(configPath);
    } catch {
      return { entries: [], warnings };
    }
    if (!info.isFile()) {
      warnings.push(`Helm repository config is not a regular file: ${configPath}`);
      return { entries: [], warnings };
    }
    if (info.size > this.maxConfigBytes) {
      warnings.push(
        `Helm repositories.yaml (${info.size} bytes) exceeds the ${Math.floor(this.maxConfigBytes / 1024)} KiB limit.`
      );
      return { entries: [], warnings };
    }
    let raw;
    try {
      raw = await readFile6(configPath, "utf8");
    } catch (err) {
      warnings.push(`Failed to read Helm repositories.yaml: ${redactErrorMessage(err)}`);
      return { entries: [], warnings };
    }
    if (!raw.trim()) {
      return { entries: [], warnings };
    }
    let parsed;
    try {
      parsed = (0, import_yaml7.parse)(raw, { prettyErrors: false });
    } catch (err) {
      warnings.push(`Failed to parse Helm repositories.yaml: ${redactErrorMessage(err)}`);
      return { entries: [], warnings };
    }
    if (!isRecord2(parsed) || !Array.isArray(parsed.repositories)) {
      return { entries: [], warnings };
    }
    const entries = [];
    const seen = /* @__PURE__ */ new Set();
    for (const item of parsed.repositories) {
      if (!isRecord2(item)) continue;
      const name = typeof item.name === "string" ? item.name.trim() : "";
      const rawUrl = typeof item.url === "string" ? item.url.trim() : "";
      if (!name || !rawUrl) continue;
      if (!REPO_NAME_RE.test(name)) {
        warnings.push(`Skipped Helm repository with invalid name "${name.slice(0, 64)}".`);
        continue;
      }
      if (seen.has(name)) continue;
      seen.add(name);
      entries.push({ name, url: redactUrl(rawUrl) });
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    return { entries, warnings };
  }
  async readRepoIndex(repoName, indexPath) {
    let info;
    try {
      info = await stat4(indexPath);
    } catch {
      throw new K8sTransportError(
        "NOT_FOUND",
        `Helm repository index "${repoName}-index.yaml" was not found.`,
        404
      );
    }
    if (!info.isFile()) {
      throw new K8sTransportError(
        "INVALID_PARAMS",
        `Helm repository index "${repoName}-index.yaml" is not a regular file.`,
        400
      );
    }
    if (info.size > this.maxIndexBytes) {
      throw new K8sTransportError(
        "TOO_LARGE",
        `Helm repository index "${repoName}-index.yaml" (${info.size} bytes) exceeds the ${Math.floor(this.maxIndexBytes / (1024 * 1024))} MiB safety limit.`,
        413
      );
    }
    let raw;
    try {
      raw = await readFile6(indexPath, "utf8");
    } catch (err) {
      throw new K8sTransportError(
        "UNAVAILABLE",
        `Failed to read Helm index "${repoName}-index.yaml": ${redactErrorMessage(err)}`
      );
    }
    let parsed;
    try {
      parsed = (0, import_yaml7.parse)(raw, { prettyErrors: false });
    } catch (err) {
      throw new K8sTransportError(
        "INVALID_PARAMS",
        `Failed to parse Helm index "${repoName}-index.yaml": ${redactErrorMessage(err)}`,
        400
      );
    }
    const charts = /* @__PURE__ */ new Map();
    if (!isRecord2(parsed) || !isRecord2(parsed.entries)) {
      return { charts };
    }
    for (const [rawKey, rawVersions] of Object.entries(parsed.entries)) {
      if (!Array.isArray(rawVersions)) continue;
      const chartLabel = stripHelmRepoPrefix(rawKey.trim(), repoName);
      if (!chartLabel) continue;
      const versions = [];
      for (const entry of rawVersions) {
        if (!isRecord2(entry)) continue;
        const version = typeof entry.version === "string" ? entry.version.trim() : "";
        if (!version) continue;
        const entryName = typeof entry.name === "string" && entry.name.trim() ? stripHelmRepoPrefix(entry.name.trim(), repoName) : chartLabel;
        versions.push({
          repoName,
          chartName: entryName,
          fullName: `${repoName}/${entryName}`,
          version,
          appVersion: typeof entry.appVersion === "string" && entry.appVersion.trim() ? entry.appVersion.trim() : void 0,
          description: typeof entry.description === "string" && entry.description.trim() ? entry.description.trim().slice(0, 280) : void 0,
          created: typeof entry.created === "string" ? entry.created : void 0,
          deprecated: entry.deprecated === true
        });
      }
      if (versions.length > 0) {
        charts.set(chartLabel, versions);
      }
    }
    return { charts };
  }
};

// src/worker/main.ts
var PLUGIN_VERSION = "1.0.0";
var runtime = null;
function registerCleanup(fn) {
  if (!runtime) {
    return () => {
    };
  }
  const cleanups = runtime.cleanups;
  cleanups.add(fn);
  return () => {
    cleanups.delete(fn);
  };
}
async function loadSettings(orca) {
  const raw = {};
  for (const key of PLUGIN_SETTING_KEYS) {
    try {
      raw[key] = await orca.settings.get(key);
    } catch {
      raw[key] = DEFAULT_PLUGIN_SETTINGS[key];
    }
  }
  return normalizePluginSettings(raw);
}
async function reloadSnapshot(state) {
  const prevEpoch = state.snapshot?.identityEpoch;
  const next = await state.loader.discover({
    settingsKubeconfigPath: state.settings.kubeconfigPath,
    suppressWarnings: state.settings.suppressKubeconfigWarnings,
    activeContextOverride: state.activeContextOverride,
    activeNamespaceOverride: state.activeNamespaceOverride
  });
  state.snapshot = next;
  if (prevEpoch && prevEpoch !== next.identityEpoch) {
    state.coordinator.clearAll();
    state.authResolver.clearCache();
    state.inspectService.clearCache();
    state.staging.clear();
    state.writeGate.clearState();
    state.logManager.stopAll();
    state.watchManager.stopAll();
    state.terminalManager.stopAll();
    await state.portForwardManager.stopAll();
    await state.dashboardService.stopAll();
  }
  return next;
}
function buildStatusPayload(state) {
  state.activeTerminals = state.terminalManager.activeCount();
  state.activePortForwards = state.portForwardManager.activeCount();
  return {
    connected: Boolean(state.snapshot.activeContext),
    activeContext: state.snapshot.activeContext,
    activeNamespace: state.snapshot.activeNamespace,
    readOnlyMode: state.settings.readOnlyMode,
    activePortForwards: state.activePortForwards,
    activeTerminals: state.activeTerminals
  };
}
async function syncStatusBar(state) {
  if (!state.orca.host.has("statusBar.update")) {
    return;
  }
  if (!state.settings.statusBarEnabled) {
    try {
      await state.orca.host.call("statusBar.update", {
        id: STATUS_BAR_ITEM_ID,
        visible: false
      });
    } catch (error) {
      state.logger.warn("statusBar hide failed", { error });
    }
    return;
  }
  const activeContext = state.snapshot.activeContext;
  const activeNamespace = state.snapshot.activeNamespace;
  const labelParts = [];
  if (activeContext) {
    labelParts.push(activeContext);
    if (activeNamespace) {
      labelParts.push(`(${activeNamespace})`);
    }
  } else {
    labelParts.push("Kubernetes");
  }
  state.activeTerminals = state.terminalManager.activeCount();
  state.activePortForwards = state.portForwardManager.activeCount();
  if (state.settings.readOnlyMode) {
    labelParts.push("RO");
  }
  if (state.activeTerminals > 0) {
    labelParts.push(`Term:${state.activeTerminals}`);
  }
  if (state.activePortForwards > 0) {
    labelParts.push(`PF:${state.activePortForwards}`);
  }
  const rawText = labelParts.join(" ");
  const text = rawText.length > 64 ? `${rawText.slice(0, 61)}...` : rawText;
  let tone = "neutral";
  if (state.settings.readOnlyMode) {
    tone = "warning";
  } else if (activeContext) {
    tone = "success";
  }
  const tooltipLines = [
    `Context: ${activeContext ?? "None"}`,
    `Namespace: ${activeNamespace ?? "default"}`,
    `Mode: ${state.settings.readOnlyMode ? "Read-Only" : "Read/Write"}`,
    `Sessions: ${state.activeTerminals} terminal(s), ${state.activePortForwards} port-forward(s)`
  ];
  const rawTooltip = tooltipLines.join(" | ");
  const tooltip = rawTooltip.length > 256 ? `${rawTooltip.slice(0, 253)}...` : rawTooltip;
  try {
    await state.orca.host.call("statusBar.update", {
      id: STATUS_BAR_ITEM_ID,
      text,
      icon: "blocks",
      tone,
      tooltip,
      visible: true
    });
  } catch (error) {
    state.logger.warn("statusBar update failed", { error });
  }
}
function toStrictJson(value) {
  const serialized = JSON.stringify(value);
  if (serialized === void 0) {
    return null;
  }
  return JSON.parse(serialized);
}
function postPanelEvent(orca, event, payload) {
  orca.panels.post(event, toStrictJson(payload));
}
function broadcastStatus(state) {
  postPanelEvent(state.orca, "k8s:status", buildStatusPayload(state));
}
function mapErrorToResponse(err, identityEpoch) {
  if (err instanceof K8sTransportError) {
    return errorResponse(err.code, err.message, err.details, identityEpoch);
  }
  if (err instanceof KubeAuthError) {
    return errorResponse(err.code, err.message, err.details, identityEpoch);
  }
  return errorResponse("INTERNAL_ERROR", redactErrorMessage(err), void 0, identityEpoch);
}
async function handleBootstrap(state, input) {
  if (input?.context) {
    state.activeContextOverride = input.context;
  }
  if (input?.forceReload) {
    state.coordinator.clearAll();
    state.authResolver.clearCache();
  }
  if (input?.forceReload || input?.context || state.snapshot.existingSources.length === 0) {
    await reloadSnapshot(state);
    broadcastStatus(state);
    await syncStatusBar(state);
  }
  const contexts = state.loader.summarizeContexts(state.snapshot);
  const rootNodes = state.treeService.buildRootContextNodes(state.snapshot);
  const payload = {
    pluginVersion: PLUGIN_VERSION,
    apiVersion: {
      major: state.orca.api.major,
      minor: state.orca.api.minor
    },
    identityEpoch: state.snapshot.identityEpoch,
    settings: { ...state.settings },
    contexts,
    activeContext: state.snapshot.activeContext,
    activeNamespace: state.snapshot.activeNamespace,
    warnings: state.snapshot.warnings.map((w) => w.message),
    kubeconfigSources: [...state.snapshot.existingSources],
    kubeconfigWarnings: [...state.snapshot.warnings],
    rootNodes,
    capabilities: {
      statusBar: state.orca.host.has("statusBar.update"),
      notifications: state.orca.host.has("notifications.show")
    }
  };
  return okResponse(payload, state.snapshot.identityEpoch);
}
async function handleOperation(state, input, ctx) {
  const epoch = state.snapshot.identityEpoch;
  if (!input || typeof input.op !== "string" || input.op.trim().length === 0) {
    return errorResponse(
      "INVALID_PARAMS",
      'Operation name ("op") must be a non-empty string.',
      void 0,
      epoch
    );
  }
  const bypassEpochCheck = input.op === "clusters.listContexts" || input.op === "clusters.refresh" || input.op === "clusters.clearCache" || input.op === "clusters.selectContext" || input.op === "kubeconfig.setPaths" || input.op === "logs.stop" || input.op === "watch.delete" || input.op === "watch.list" || input.op === "terminal.list" || input.op === "terminal.close" || input.op === "portforward.list" || input.op === "portforward.stop" || input.op === "dashboard.status" || input.op === "dashboard.stop" || isWriteOperation(input.op);
  if (!bypassEpochCheck && input.identityEpoch && input.identityEpoch !== epoch) {
    return errorResponse(
      "EXPIRED",
      "Client identityEpoch is stale. Refresh explorer state before retrying.",
      { expectedEpoch: epoch },
      epoch
    );
  }
  const params = input.params ?? {};
  try {
    const phase3Result = await handlePhase3Operation(
      {
        writeGate: state.writeGate,
        staging: state.staging,
        resourceMutations: state.resourceMutations,
        kubeconfigMutations: state.kubeconfigMutations,
        getSnapshot: () => state.snapshot
      },
      input,
      ctx?.signal
    );
    if (phase3Result !== null) {
      return phase3Result;
    }
    const phase4Result = await handlePhase4Operation(
      {
        terminalManager: state.terminalManager,
        execService: state.execService,
        portForwardManager: state.portForwardManager,
        dashboardService: state.dashboardService,
        getSnapshot: () => state.snapshot
      },
      input,
      ctx?.signal
    );
    if (phase4Result !== null) {
      return phase4Result;
    }
    const phase5Result = await handlePhase5Operation(
      {
        repoService: state.helmRepoService,
        chartService: state.helmChartService,
        releaseService: state.helmReleaseService,
        minikubeService: state.minikubeService,
        getSnapshot: () => state.snapshot
      },
      input,
      ctx?.signal
    );
    if (phase5Result !== null) {
      return phase5Result;
    }
    switch (input.op) {
      case "health.ping": {
        return okResponse({ pong: true, timestamp: Date.now() }, epoch);
      }
      case "clusters.listContexts": {
        if (params.forceReload === true) {
          await reloadSnapshot(state);
          broadcastStatus(state);
          await syncStatusBar(state);
        }
        const data = {
          contexts: state.loader.summarizeContexts(state.snapshot),
          activeContext: state.snapshot.activeContext,
          activeNamespace: state.snapshot.activeNamespace,
          sources: [...state.snapshot.existingSources],
          warnings: [...state.snapshot.warnings]
        };
        return okResponse(data, state.snapshot.identityEpoch);
      }
      case "clusters.selectContext": {
        const nextContext = typeof params.context === "string" && params.context.trim().length > 0 ? params.context.trim() : void 0;
        if (!nextContext) {
          return errorResponse("INVALID_PARAMS", "Target context name is required.", void 0, epoch);
        }
        if (!state.snapshot.contexts.has(nextContext)) {
          return errorResponse(
            "NOT_FOUND",
            `Kubernetes context "${nextContext}" was not found.`,
            void 0,
            epoch
          );
        }
        state.activeContextOverride = nextContext;
        state.activeNamespaceOverride = void 0;
        await reloadSnapshot(state);
        broadcastStatus(state);
        await syncStatusBar(state);
        return okResponse(
          {
            contexts: state.loader.summarizeContexts(state.snapshot),
            activeContext: state.snapshot.activeContext,
            activeNamespace: state.snapshot.activeNamespace,
            sources: [...state.snapshot.existingSources],
            warnings: [...state.snapshot.warnings],
            rootNodes: state.treeService.buildRootContextNodes(state.snapshot)
          },
          state.snapshot.identityEpoch
        );
      }
      case "clusters.getChildren": {
        const nodeId = typeof params.nodeId === "string" ? params.nodeId : "";
        const nodeKind = typeof params.nodeKind === "string" ? params.nodeKind : void 0;
        const context = typeof params.context === "string" && params.context || input.context || state.snapshot.activeContext || "";
        if (!nodeId || !nodeKind || !context) {
          return errorResponse(
            "INVALID_PARAMS",
            "clusters.getChildren requires nodeId, nodeKind, and context.",
            void 0,
            epoch
          );
        }
        const branchReq = {
          nodeId,
          nodeKind,
          context,
          namespace: typeof params.namespace === "string" ? params.namespace : input.namespace,
          resource: params.resource && typeof params.resource === "object" ? params.resource : void 0,
          cursor: params.cursor && typeof params.cursor === "object" ? params.cursor : void 0,
          forceRefresh: params.forceRefresh === true
        };
        const result = await state.treeService.getChildren(state.snapshot, branchReq, ctx?.signal);
        return okResponse(result, state.snapshot.identityEpoch);
      }
      case "clusters.getNodeInfo": {
        const nodeId = typeof params.nodeId === "string" ? params.nodeId : "";
        const nodeKind = typeof params.nodeKind === "string" ? params.nodeKind : void 0;
        const context = typeof params.context === "string" && params.context || input.context || state.snapshot.activeContext || "";
        if (!nodeId || !nodeKind || !context) {
          return errorResponse(
            "INVALID_PARAMS",
            "clusters.getNodeInfo requires nodeId, nodeKind, and context.",
            void 0,
            epoch
          );
        }
        const infoReq = {
          nodeId,
          nodeKind,
          context,
          namespace: typeof params.namespace === "string" ? params.namespace : input.namespace,
          resource: params.resource && typeof params.resource === "object" ? params.resource : void 0
        };
        const info = state.treeService.getNodeInfo(state.snapshot, infoReq);
        return okResponse(info, state.snapshot.identityEpoch);
      }
      case "clusters.refresh": {
        const scopeKey = typeof params.scopeKey === "string" ? params.scopeKey : void 0;
        let invalidated;
        if (scopeKey) {
          invalidated = state.coordinator.invalidateScope(scopeKey);
        } else {
          invalidated = state.coordinator.clearAll();
          state.authResolver.clearCache();
          await reloadSnapshot(state);
          broadcastStatus(state);
          await syncStatusBar(state);
        }
        return okResponse(
          { invalidated, identityEpoch: state.snapshot.identityEpoch },
          state.snapshot.identityEpoch
        );
      }
      case "clusters.clearCache": {
        const invalidated = state.coordinator.clearAll();
        state.authResolver.clearCache();
        state.inspectService.clearCache();
        return okResponse({ invalidated }, state.snapshot.identityEpoch);
      }
      case "inspect.load": {
        const context = typeof params.context === "string" && params.context || input.context || state.snapshot.activeContext || "";
        const resource = params.resource && typeof params.resource === "object" ? params.resource : void 0;
        if (!context || !resource) {
          return errorResponse("INVALID_PARAMS", "inspect.load requires context and resource.", void 0, epoch);
        }
        const doc = await state.inspectService.loadResource(
          state.snapshot,
          {
            context,
            resource,
            expectedUid: typeof params.expectedUid === "string" ? params.expectedUid : void 0,
            format: params.format === "json" || params.format === "yaml" ? params.format : "yaml"
          },
          ctx?.signal
        );
        return okResponse(doc, state.snapshot.identityEpoch);
      }
      case "inspect.get": {
        const context = typeof params.context === "string" && params.context || input.context || state.snapshot.activeContext || "";
        if (!context) {
          return errorResponse("INVALID_PARAMS", "inspect.get requires context.", void 0, epoch);
        }
        const summary = await state.inspectService.getResourceSummary(
          state.snapshot,
          {
            context,
            resource: params.resource && typeof params.resource === "object" ? params.resource : void 0,
            nodeKind: typeof params.nodeKind === "string" ? params.nodeKind : void 0,
            namespace: typeof params.namespace === "string" ? params.namespace : input.namespace
          },
          ctx?.signal
        );
        return okResponse(summary, state.snapshot.identityEpoch);
      }
      case "inspect.describe": {
        const context = typeof params.context === "string" && params.context || input.context || state.snapshot.activeContext || "";
        const resource = params.resource && typeof params.resource === "object" ? params.resource : void 0;
        if (!context || !resource) {
          return errorResponse("INVALID_PARAMS", "inspect.describe requires context and resource.", void 0, epoch);
        }
        const described = await state.inspectService.describeResource(
          state.snapshot,
          {
            context,
            resource,
            useKubectl: params.useKubectl === true,
            kubectlPath: state.settings.kubectlPath || void 0
          },
          ctx?.signal
        );
        return okResponse(described, state.snapshot.identityEpoch);
      }
      case "inspect.clusterInfo": {
        const context = typeof params.context === "string" && params.context || input.context || state.snapshot.activeContext || "";
        if (!context) {
          return errorResponse("INVALID_PARAMS", "inspect.clusterInfo requires context.", void 0, epoch);
        }
        const info = await state.inspectService.getClusterInfo(state.snapshot, context, ctx?.signal);
        return okResponse(info, state.snapshot.identityEpoch);
      }
      case "inspect.explain": {
        const context = typeof params.context === "string" && params.context || input.context || state.snapshot.activeContext || "";
        const fieldPath = typeof params.fieldPath === "string" ? params.fieldPath : "";
        if (!context || !fieldPath.trim()) {
          return errorResponse("INVALID_PARAMS", "inspect.explain requires context and fieldPath.", void 0, epoch);
        }
        const explained = await state.inspectService.explainResource(
          state.snapshot,
          {
            context,
            fieldPath,
            useKubectl: params.useKubectl === true,
            kubectlPath: state.settings.kubectlPath || void 0
          },
          ctx?.signal
        );
        return okResponse(explained, state.snapshot.identityEpoch);
      }
      case "inspect.loadConfigKey": {
        const context = typeof params.context === "string" && params.context || input.context || state.snapshot.activeContext || "";
        const kind = params.kind === "Secret" ? "Secret" : params.kind === "ConfigMap" ? "ConfigMap" : void 0;
        const name = typeof params.name === "string" ? params.name : "";
        const namespace = typeof params.namespace === "string" && params.namespace || input.namespace || state.snapshot.activeNamespace || "default";
        const key = typeof params.key === "string" ? params.key : "";
        if (!context || !kind || !name || !key) {
          return errorResponse(
            "INVALID_PARAMS",
            "inspect.loadConfigKey requires context, kind (ConfigMap|Secret), name, and key.",
            void 0,
            epoch
          );
        }
        const data = await state.inspectService.loadConfigKeyData(
          state.snapshot,
          {
            context,
            kind,
            name,
            namespace,
            key,
            expectedUid: typeof params.expectedUid === "string" ? params.expectedUid : void 0
          },
          ctx?.signal
        );
        return okResponse(data, state.snapshot.identityEpoch);
      }
      case "logs.targets": {
        const context = typeof params.context === "string" && params.context || input.context || state.snapshot.activeContext || "";
        const resource = params.resource && typeof params.resource === "object" ? params.resource : void 0;
        if (!context || !resource) {
          return errorResponse("INVALID_PARAMS", "logs.targets requires context and resource.", void 0, epoch);
        }
        const targets = await state.logManager.listLogTargets(
          state.snapshot,
          { context, resource },
          ctx?.signal
        );
        return okResponse(targets, state.snapshot.identityEpoch);
      }
      case "logs.start": {
        const context = typeof params.context === "string" && params.context || input.context || state.snapshot.activeContext || "";
        const namespace = typeof params.namespace === "string" && params.namespace || input.namespace || state.snapshot.activeNamespace || "default";
        const podName = typeof params.podName === "string" ? params.podName : "";
        const container = typeof params.container === "string" ? params.container : "";
        if (!context || !podName || !container) {
          return errorResponse("INVALID_PARAMS", "logs.start requires context, podName, and container.", void 0, epoch);
        }
        const started = await state.logManager.startLogs(
          state.snapshot,
          {
            context,
            namespace,
            podName,
            podUid: typeof params.podUid === "string" ? params.podUid : void 0,
            container,
            tailLines: typeof params.tailLines === "number" ? params.tailLines : void 0,
            sinceSeconds: typeof params.sinceSeconds === "number" ? params.sinceSeconds : void 0,
            timestamps: params.timestamps === true,
            previous: params.previous === true,
            follow: params.follow === true
          },
          ctx?.signal
        );
        return okResponse(started, state.snapshot.identityEpoch);
      }
      case "logs.catchup": {
        const sessionId = typeof params.sessionId === "string" ? params.sessionId : "";
        const afterSeq = typeof params.afterSeq === "number" ? params.afterSeq : 0;
        if (!sessionId) {
          return errorResponse("INVALID_PARAMS", "logs.catchup requires sessionId.", void 0, epoch);
        }
        const data = state.logManager.catchupLogs(sessionId, afterSeq);
        return okResponse(data, state.snapshot.identityEpoch);
      }
      case "logs.stop": {
        const sessionId = typeof params.sessionId === "string" ? params.sessionId : "";
        if (!sessionId) {
          return errorResponse("INVALID_PARAMS", "logs.stop requires sessionId.", void 0, epoch);
        }
        const stopped = state.logManager.stopLogs(sessionId);
        return okResponse({ stopped }, state.snapshot.identityEpoch);
      }
      case "events.list": {
        const context = typeof params.context === "string" && params.context || input.context || state.snapshot.activeContext || "";
        if (!context) {
          return errorResponse("INVALID_PARAMS", "events.list requires context.", void 0, epoch);
        }
        const data = await state.watchManager.listEvents(
          state.snapshot,
          {
            context,
            namespace: typeof params.namespace === "string" ? params.namespace : input.namespace,
            involvedObjectName: typeof params.involvedObjectName === "string" ? params.involvedObjectName : void 0,
            involvedObjectUid: typeof params.involvedObjectUid === "string" ? params.involvedObjectUid : void 0
          },
          ctx?.signal
        );
        return okResponse(data, state.snapshot.identityEpoch);
      }
      case "events.follow": {
        const context = typeof params.context === "string" && params.context || input.context || state.snapshot.activeContext || "";
        if (!context) {
          return errorResponse("INVALID_PARAMS", "events.follow requires context.", void 0, epoch);
        }
        const data = await state.watchManager.followEvents(
          state.snapshot,
          {
            context,
            namespace: typeof params.namespace === "string" ? params.namespace : input.namespace,
            resourceVersion: typeof params.resourceVersion === "string" ? params.resourceVersion : void 0
          },
          ctx?.signal
        );
        return okResponse(data, state.snapshot.identityEpoch);
      }
      case "watch.add": {
        const context = typeof params.context === "string" && params.context || input.context || state.snapshot.activeContext || "";
        const targetKind = params.targetKind === "object" || params.targetKind === "events" ? params.targetKind : "branch";
        const label = typeof params.label === "string" && params.label.trim() ? params.label.trim() : "Watch";
        if (!context) {
          return errorResponse("INVALID_PARAMS", "watch.add requires context.", void 0, epoch);
        }
        const item = await state.watchManager.addWatch(
          state.snapshot,
          {
            context,
            targetKind,
            label,
            namespace: typeof params.namespace === "string" ? params.namespace : input.namespace,
            nodeKind: typeof params.nodeKind === "string" ? params.nodeKind : void 0,
            resource: params.resource && typeof params.resource === "object" ? params.resource : void 0,
            resourceVersion: typeof params.resourceVersion === "string" ? params.resourceVersion : void 0
          },
          ctx?.signal
        );
        return okResponse(item, state.snapshot.identityEpoch);
      }
      case "watch.delete": {
        const watchId = typeof params.watchId === "string" ? params.watchId : "";
        if (!watchId) {
          return errorResponse("INVALID_PARAMS", "watch.delete requires watchId.", void 0, epoch);
        }
        const deleted = state.watchManager.deleteWatch(watchId);
        return okResponse({ deleted }, state.snapshot.identityEpoch);
      }
      case "watch.list": {
        const context = typeof params.context === "string" ? params.context : void 0;
        const watches = state.watchManager.listWatches(context);
        return okResponse({ watches }, state.snapshot.identityEpoch);
      }
      default: {
        return errorResponse(
          "NOT_IMPLEMENTED",
          `Operation "${input.op}" is not implemented.`,
          { op: input.op },
          epoch
        );
      }
    }
  } catch (err) {
    state.logger.error(`Operation ${input.op} failed`, { error: err });
    return mapErrorToResponse(err, state.snapshot.identityEpoch);
  }
}
async function handleSettingsUpdate(state, patch) {
  const epoch = state.snapshot.identityEpoch;
  if (!patch || typeof patch !== "object") {
    return errorResponse("INVALID_PARAMS", "Settings update payload must be an object.", void 0, epoch);
  }
  const allowedKeys = new Set(PLUGIN_SETTING_KEYS);
  const nextRaw = { ...state.settings };
  const updatedKeys = [];
  for (const [key, value] of Object.entries(patch)) {
    if (!allowedKeys.has(key)) {
      return errorResponse("INVALID_PARAMS", `Unknown setting key "${key}".`, { key }, epoch);
    }
    nextRaw[key] = value;
    updatedKeys.push(key);
  }
  const normalized = normalizePluginSettings(nextRaw);
  const kubeconfigChanged = normalized.kubeconfigPath !== state.settings.kubeconfigPath || normalized.suppressKubeconfigWarnings !== state.settings.suppressKubeconfigWarnings;
  for (const key of updatedKeys) {
    await state.orca.settings.set(key, normalized[key]);
  }
  const prevReadOnly = state.settings.readOnlyMode;
  state.settings = normalized;
  if (!state.settings.enableWatchStream) {
    state.watchManager.stopAll(true);
  }
  if (!prevReadOnly && state.settings.readOnlyMode) {
    state.terminalManager.stopAll();
  }
  if (kubeconfigChanged) {
    state.activeContextOverride = void 0;
    state.activeNamespaceOverride = void 0;
    await reloadSnapshot(state);
  }
  postPanelEvent(state.orca, "k8s:settings", { settings: { ...state.settings } });
  broadcastStatus(state);
  await syncStatusBar(state);
  return okResponse({ ...state.settings }, state.snapshot.identityEpoch);
}
function handleDiagnostics(state) {
  const summary = {
    pluginVersion: PLUGIN_VERSION,
    uptimeMs: Math.max(0, Date.now() - state.startedAt),
    identityEpoch: state.snapshot.identityEpoch,
    readOnlyMode: state.settings.readOnlyMode,
    activeWatches: state.watchManager.activeCount(),
    activeLogStreams: state.logManager.activeCount(),
    activeTerminals: state.terminalManager.activeCount(),
    activePortForwards: state.portForwardManager.activeCount(),
    cacheEntries: state.coordinator.size(),
    registeredCleanups: state.cleanups.size
  };
  return okResponse(summary, state.snapshot.identityEpoch);
}
function registerCommands(state) {
  const { orca } = state;
  state.disposables.push(
    orca.commands.register(COMMAND_IDS.refresh, async () => {
      state.coordinator.clearAll();
      state.authResolver.clearCache();
      await reloadSnapshot(state);
      postPanelEvent(orca, "k8s:command", {
        commandId: COMMAND_IDS.refresh,
        timestamp: Date.now()
      });
      broadcastStatus(state);
      await syncStatusBar(state);
      return toStrictJson({ ok: true, identityEpoch: state.snapshot.identityEpoch });
    })
  );
  state.disposables.push(
    orca.commands.register(COMMAND_IDS.switchContext, async (args) => {
      const requested = args && typeof args === "object" && "context" in args && typeof args.context === "string" ? args.context.trim() : void 0;
      if (requested && state.snapshot.contexts.has(requested)) {
        state.activeContextOverride = requested;
        state.activeNamespaceOverride = void 0;
        await reloadSnapshot(state);
        broadcastStatus(state);
        await syncStatusBar(state);
      }
      postPanelEvent(orca, "k8s:command", {
        commandId: COMMAND_IDS.switchContext,
        timestamp: Date.now()
      });
      return toStrictJson({ ok: true, activeContext: state.snapshot.activeContext });
    })
  );
  state.disposables.push(
    orca.commands.register(COMMAND_IDS.toggleReadOnly, async () => {
      const nextReadOnly = !state.settings.readOnlyMode;
      const result = await handleSettingsUpdate(state, { readOnlyMode: nextReadOnly });
      postPanelEvent(orca, "k8s:command", {
        commandId: COMMAND_IDS.toggleReadOnly,
        timestamp: Date.now()
      });
      return toStrictJson(result);
    })
  );
  state.disposables.push(
    orca.commands.register(COMMAND_IDS.clearCache, () => {
      const invalidated = state.coordinator.clearAll();
      state.authResolver.clearCache();
      postPanelEvent(orca, "k8s:command", {
        commandId: COMMAND_IDS.clearCache,
        timestamp: Date.now()
      });
      return toStrictJson({ ok: true, invalidated, identityEpoch: state.snapshot.identityEpoch });
    })
  );
  state.disposables.push(
    orca.commands.register(COMMAND_IDS.showPortForwards, () => {
      postPanelEvent(orca, "k8s:command", {
        commandId: COMMAND_IDS.showPortForwards,
        timestamp: Date.now()
      });
      return toStrictJson({ ok: true });
    })
  );
}
async function activate(orca) {
  if (runtime) {
    await deactivate();
  }
  const logger = createWorkerLogger((line) => orca.log(line));
  const settings = await loadSettings(orca);
  const loader = new KubeconfigLoader();
  const authResolver = new AuthResolver({ loader });
  const transport = new K8sTransport({ authResolver });
  const coordinator = new QueryCoordinator();
  const treeService = new ClustersTreeService({ transport, coordinator });
  const cliAdapter = new KubectlCliAdapter();
  const inspectService = new InspectService({ transport, cliAdapter });
  const logManager = new LogSessionManager({
    transport,
    emitStream: (payload) => postPanelEvent(orca, "k8s:stream", payload)
  });
  const snapshot = await loader.discover({
    settingsKubeconfigPath: settings.kubeconfigPath,
    suppressWarnings: settings.suppressKubeconfigWarnings
  });
  let stateRef = null;
  const staging = new PayloadStagingStore();
  const writeGate = new WriteGate({
    isReadOnly: () => stateRef?.settings.readOnlyMode ?? settings.readOnlyMode,
    getCurrentEpoch: () => stateRef?.snapshot.identityEpoch ?? snapshot.identityEpoch,
    coordinator,
    logger
  });
  const resourceMutations = new ResourceMutationService({
    transport,
    writeGate,
    staging
  });
  const kubeconfigMutations = new KubeconfigMutationService({
    writeGate,
    staging,
    persistKubeconfigPaths: async (joinedPath) => {
      if (!stateRef) return snapshot.identityEpoch;
      const res = await handleSettingsUpdate(stateRef, { kubeconfigPath: joinedPath });
      return res.identityEpoch ?? stateRef.snapshot.identityEpoch;
    },
    onKubeconfigMutated: async (opts) => {
      if (!stateRef) return snapshot;
      if (opts?.clearOverrides) {
        stateRef.activeContextOverride = void 0;
        stateRef.activeNamespaceOverride = void 0;
      }
      const next = await reloadSnapshot(stateRef);
      broadcastStatus(stateRef);
      await syncStatusBar(stateRef);
      return next;
    }
  });
  const watchManager = new WatchStreamManager({
    transport,
    emitStream: (payload) => postPanelEvent(orca, "k8s:stream", payload),
    isWatchEnabled: () => stateRef?.settings.enableWatchStream ?? true,
    isNotifyOnWorkloadFailure: () => stateRef?.settings.notifyOnWorkloadFailure ?? false,
    notifyWorkloadFailure: (alert) => {
      if (!orca.host.has("notifications.show")) return;
      void orca.host.call("notifications.show", {
        title: alert.title,
        body: alert.body
      }).catch((error) => {
        logger.warn("notifications.show failed", { error });
      });
    }
  });
  const notifySessionsChanged = () => {
    if (!stateRef) return;
    broadcastStatus(stateRef);
    void syncStatusBar(stateRef);
  };
  const wsClient = new K8sWsClient({ transport });
  const terminalManager = new TerminalSessionManager({
    transport,
    wsClient,
    emitStream: (payload) => postPanelEvent(orca, "k8s:stream", payload),
    isReadOnly: () => stateRef?.settings.readOnlyMode ?? settings.readOnlyMode,
    onSessionsChanged: notifySessionsChanged
  });
  const execService = new ExecService({
    transport,
    wsClient,
    isReadOnly: () => stateRef?.settings.readOnlyMode ?? settings.readOnlyMode
  });
  const portForwardManager = new PortForwardManager({
    transport,
    wsClient,
    emitStream: (payload) => postPanelEvent(orca, "k8s:stream", payload),
    onSessionsChanged: notifySessionsChanged
  });
  const dashboardService = new DashboardService({ transport });
  const getHelmPath = () => (stateRef?.settings.helmPath ?? settings.helmPath) || void 0;
  const helmCliAdapter = new HelmCliAdapter({ authResolver });
  const helmRepoService = new HelmRepoService({
    cliAdapter: helmCliAdapter,
    getHelmPath
  });
  const helmChartService = new HelmChartService({
    cliAdapter: helmCliAdapter,
    repoService: helmRepoService,
    writeGate,
    getHelmPath
  });
  const helmReleaseService = new HelmReleaseService({
    transport,
    cliAdapter: helmCliAdapter,
    repoService: helmRepoService,
    writeGate,
    getHelmPath
  });
  const minikubeService = new MinikubeService({
    cliAdapter: helmCliAdapter,
    writeGate
  });
  const state = {
    orca,
    logger,
    loader,
    authResolver,
    transport,
    coordinator,
    treeService,
    cliAdapter,
    inspectService,
    logManager,
    watchManager,
    writeGate,
    staging,
    resourceMutations,
    kubeconfigMutations,
    wsClient,
    terminalManager,
    execService,
    portForwardManager,
    dashboardService,
    helmCliAdapter,
    helmRepoService,
    helmChartService,
    helmReleaseService,
    minikubeService,
    snapshot,
    startedAt: Date.now(),
    settings,
    activeWatches: 0,
    activeLogStreams: 0,
    activeTerminals: 0,
    activePortForwards: 0,
    disposables: [],
    cleanups: /* @__PURE__ */ new Set()
  };
  stateRef = state;
  runtime = state;
  state.cleanups.add(async () => {
    state.logManager.stopAll();
    state.watchManager.stopAll();
    state.terminalManager.stopAll();
    await state.portForwardManager.stopAll();
    await state.dashboardService.stopAll();
    state.wsClient.close();
    state.cliAdapter.close();
    state.helmCliAdapter.close();
    state.inspectService.clearCache();
    state.staging.clear();
    state.writeGate.clearState();
    state.transport.close();
    state.coordinator.clearAll();
    state.authResolver.clearCache();
  });
  state.disposables.push(
    orca.panels.handle("k8s:bootstrap", async (input) => toStrictJson(await handleBootstrap(state, input)))
  );
  state.disposables.push(
    orca.panels.handle("k8s:op", async (input, ctx) => toStrictJson(await handleOperation(state, input, ctx)))
  );
  state.disposables.push(
    orca.panels.handle(
      "k8s:settings.set",
      async (input) => toStrictJson(await handleSettingsUpdate(state, input))
    )
  );
  state.disposables.push(
    orca.panels.handle("k8s:diagnostics", async () => toStrictJson(handleDiagnostics(state)))
  );
  state.disposables.push(
    orca.settings.onDidChange((event) => {
      if (!PLUGIN_SETTING_KEYS.includes(event.key)) {
        return;
      }
      const nextRaw = {
        ...state.settings,
        [event.key]: event.newValue
      };
      const prevKubeconfig = state.settings.kubeconfigPath;
      const prevSuppress = state.settings.suppressKubeconfigWarnings;
      const prevReadOnly = state.settings.readOnlyMode;
      state.settings = normalizePluginSettings(nextRaw);
      if (!state.settings.enableWatchStream) {
        state.watchManager.stopAll(true);
      }
      if (!prevReadOnly && state.settings.readOnlyMode) {
        state.terminalManager.stopAll();
      }
      const finish = async () => {
        if (state.settings.kubeconfigPath !== prevKubeconfig || state.settings.suppressKubeconfigWarnings !== prevSuppress) {
          state.activeContextOverride = void 0;
          state.activeNamespaceOverride = void 0;
          await reloadSnapshot(state);
        }
        postPanelEvent(orca, "k8s:settings", { settings: { ...state.settings } });
        broadcastStatus(state);
        await syncStatusBar(state);
      };
      void finish();
    })
  );
  registerCommands(state);
  await syncStatusBar(state);
  logger.info(`Worker activated (API ${orca.api.major}.${orca.api.minor})`, {
    contexts: snapshot.contexts.size,
    activeContext: snapshot.activeContext ?? "none"
  });
}
async function deactivate() {
  const state = runtime;
  if (!state) {
    return;
  }
  runtime = null;
  const cleanups = [...state.cleanups];
  state.cleanups.clear();
  for (const cleanup of cleanups) {
    try {
      await cleanup();
    } catch (error) {
      state.logger.error("cleanup failed during deactivate", { error });
    }
  }
  for (const disposable of state.disposables.splice(0)) {
    try {
      disposable.dispose();
    } catch (error) {
      state.logger.error("dispose failed during deactivate", { error });
    }
  }
  state.activeWatches = 0;
  state.activeLogStreams = 0;
  state.activeTerminals = 0;
  state.activePortForwards = 0;
  state.logger.info("Worker deactivated cleanly.");
}
export {
  deactivate,
  activate as default,
  registerCleanup
};
