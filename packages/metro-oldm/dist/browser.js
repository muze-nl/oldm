(() => {
  var __defProp = Object.defineProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };

  // ../oldm-core/src/oldm.mjs
  var oldm_exports = {};
  __export(oldm_exports, {
    BlankNode: () => BlankNode,
    Collection: () => Collection,
    Context: () => Context,
    Graph: () => Graph,
    NamedNode: () => NamedNode,
    aliases: () => aliases,
    default: () => oldm,
    first: () => first,
    literal: () => literal,
    many: () => many,
    one: () => one,
    prefixes: () => prefixes,
    rdfType: () => rdfType
  });

  // ../oldm-core/src/iri.mjs
  var ucschar = "\\u00A0-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFEF\\u{10000}-\\u{1FFFD}\\u{20000}-\\u{2FFFD}\\u{30000}-\\u{3FFFD}\\u{40000}-\\u{4FFFD}\\u{50000}-\\u{5FFFD}\\u{60000}-\\u{6FFFD}\\u{70000}-\\u{7FFFD}\\u{80000}-\\u{8FFFD}\\u{90000}-\\u{9FFFD}\\u{A0000}-\\u{AFFFD}\\u{B0000}-\\u{BFFFD}\\u{C0000}-\\u{CFFFD}\\u{D0000}-\\u{DFFFD}\\u{E1000}-\\u{EFFFD}";
  var iprivate = "\\uE000-\\uF8FF\\u{F0000}-\\u{FFFFD}\\u{100000}-\\u{10FFFD}";
  var nameChars = `a-zA-Z0-9._~!$&'()*+,;=\\-${ucschar}`;
  var component = (extra) => new RegExp(`^(?:[${nameChars}${extra}]|%[0-9a-fA-F]{2})*$`, "u");
  var pathPattern = component(":@/");
  var queryPattern = component(":@/?" + iprivate);
  var fragmentPattern = component(":@/?");
  var userPattern = component(":");
  var hostPattern = component("");
  function parts(value, requireAbsolute = false, requireHTTPHost = true) {
    if (typeof value != "string") throw new TypeError("Expected an IRI string");
    if (/[\u0000-\u0020\u007F-\u009F]/.test(value)) throw new TypeError(`Invalid IRI: ${value}`);
    const match = /^(?:([a-z][a-z0-9+.-]*):)?(?:\/\/([^/?#]*))?([^?#]*)(\?[^#]*)?(#.*)?$/is.exec(value);
    if (!match) throw new TypeError(`Invalid IRI: ${value}`);
    const [, scheme, authority, path, query, fragment] = match;
    if (requireAbsolute && !scheme) throw new TypeError(`Expected an absolute IRI: ${value}`);
    if (!pathPattern.test(path) || query && !queryPattern.test(query.slice(1)) || fragment && !fragmentPattern.test(fragment.slice(1)) || !scheme && authority === void 0 && path.split("/")[0].includes(":")) {
      throw new TypeError(`Invalid IRI: ${value}`);
    }
    if (authority !== void 0) {
      const host = authority.slice(authority.lastIndexOf("@") + 1);
      const user = authority.includes("@") ? authority.slice(0, authority.lastIndexOf("@")) : "";
      const match2 = /^(\[[^\]]+\]|[^:]*)(?::([0-9]*))?$/.exec(host);
      if (!userPattern.test(user) || !match2) throw new TypeError(`Invalid IRI authority: ${value}`);
      if (match2[1].startsWith("[")) {
        if (!/^\[v[0-9a-f]+\.[a-z0-9._~!$&'()*+,;=:\-]+\]$/i.test(match2[1])) {
          try {
            new URL(`http://${match2[1]}/`);
          } catch {
            throw new TypeError(`Invalid IP literal: ${value}`);
          }
        }
      } else if (!hostPattern.test(match2[1])) throw new TypeError(`Invalid IRI host: ${value}`);
      if (requireHTTPHost && /^https?$/i.test(scheme) && !match2[1]) throw new TypeError(`Missing HTTP host: ${value}`);
    } else if (requireHTTPHost && /^https?$/i.test(scheme)) throw new TypeError(`Missing HTTP authority: ${value}`);
    return { scheme, authority, path, query, fragment };
  }
  var validatedIRIs = /* @__PURE__ */ new Set();
  function absoluteIRI(value) {
    if (!validatedIRIs.has(value)) {
      parts(value, true);
      if (validatedIRIs.size >= 1024) validatedIRIs.delete(validatedIRIs.values().next().value);
      validatedIRIs.add(value);
    }
    return value;
  }
  function join({ scheme, authority, path, query, fragment }) {
    return (scheme ? scheme + ":" : "") + (authority === void 0 ? "" : "//" + authority) + path + (query ?? "") + (fragment ?? "");
  }
  function removeDotSegments(path) {
    let output = "";
    while (path) {
      if (path.startsWith("../")) path = path.slice(3);
      else if (path.startsWith("./")) path = path.slice(2);
      else if (path.startsWith("/./") || path == "/.") path = "/" + path.slice(3);
      else if (path.startsWith("/../") || path == "/..") {
        path = "/" + path.slice(4);
        output = output.slice(0, Math.max(0, output.lastIndexOf("/")));
      } else if (path == "." || path == "..") path = "";
      else {
        const end = path.indexOf("/", path.startsWith("/") ? 1 : 0);
        if (end < 0) {
          output += path;
          path = "";
        } else {
          output += path.slice(0, end);
          path = path.slice(end);
        }
      }
    }
    return output;
  }
  function namespaceIRI(value) {
    parts(value, true, false);
    return value;
  }
  function resolveNamespaceReference(value, base) {
    return resolveReference(value, base, namespaceIRI);
  }
  function resolveIRIReference(value, base) {
    return resolveReference(value, base, absoluteIRI);
  }
  function resolveReference(value, base, validate) {
    if (typeof value == "string" && /^[a-z][a-z0-9+.-]*:/i.test(value)) return validate(value);
    const ref = parts(value);
    if (base == null) throw new TypeError(`Cannot resolve a relative IRI without a base: ${value}`);
    const target = parts(base, true);
    if (ref.authority !== void 0) {
      target.authority = ref.authority;
      target.path = removeDotSegments(ref.path);
      target.query = ref.query;
    } else if (!ref.path) {
      target.query = ref.query ?? target.query;
    } else {
      if (!ref.path.startsWith("/") && target.authority === void 0 && !target.path.startsWith("/")) {
        throw new TypeError(`Base IRI does not support relative paths: ${base}`);
      }
      const directory = target.authority !== void 0 && !target.path ? "/" : target.path.slice(0, target.path.lastIndexOf("/") + 1);
      target.path = removeDotSegments(ref.path.startsWith("/") ? ref.path : directory + ref.path);
      target.query = ref.query;
    }
    target.fragment = ref.fragment;
    return validate(join(target));
  }
  function expandIRI(value, namespaceFor, separator, base) {
    value = value?.id ?? value;
    if (typeof value != "string") throw new TypeError("Expected an IRI string");
    const index = value.indexOf(separator);
    if (index >= 0) {
      const prefix = value.slice(0, index);
      const namespace = namespaceFor(prefix);
      if (namespace !== void 0) return absoluteIRI(namespaceIRI(namespace) + value.slice(index + separator.length));
      if (separator != ":" && !/[:/?#]/.test(prefix)) throw new TypeError(`Unknown prefix: ${prefix}`);
    }
    return resolveIRIReference(value, base);
  }
  function shortenIRI(value, entries, separator, canonicalize = (value2) => value2) {
    value = canonicalize(value);
    for (const [prefix, iri] of entries) {
      const namespace = canonicalize(iri);
      if (value.startsWith(namespace)) {
        namespaceIRI(iri);
        return prefix + separator + value.slice(namespace.length);
      }
    }
    return value;
  }
  function relativeIRI(value, base, separator = "$") {
    const target = parts(value, true);
    if (base == null) return value;
    const origin = parts(base, true);
    if (target.scheme !== origin.scheme || target.authority !== origin.authority) return value;
    const suffix = (target.query ?? "") + (target.fragment ?? "");
    const candidates = [];
    if (target.path == origin.path) {
      if (target.query == origin.query) candidates.push(target.fragment ?? "");
      if (target.query !== void 0) candidates.push(suffix);
    }
    if (origin.authority !== void 0 || origin.path.startsWith("/")) {
      const directory = origin.authority !== void 0 && !origin.path ? "/" : origin.path.slice(0, origin.path.lastIndexOf("/") + 1);
      const from = directory.split("/").slice(0, -1);
      const to = target.path.split("/");
      let common = 0;
      while (common < from.length && common < to.length - 1 && from[common] == to[common]) common++;
      let path = "../".repeat(from.length - common) + to.slice(common).join("/");
      if (!path || path.startsWith("/") || path.split("/")[0].includes(":") || path.split("/")[0].includes(separator)) path = "./" + path;
      candidates.push(path + suffix);
      if (target.path.startsWith("/") && !target.path.startsWith("//")) candidates.push(target.path + suffix);
    }
    return candidates.filter((candidate) => {
      try {
        return resolveIRIReference(candidate, base) === value;
      } catch {
        return false;
      }
    }).sort((a, b) => a.length - b.length)[0] ?? value;
  }
  var pnBase = "A-Za-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD\\u{10000}-\\u{EFFFF}";
  var pnChars = pnBase + "0-9_\\-\\u00B7\\u0300-\\u036F\\u203F-\\u2040";
  var prefixPattern = new RegExp(`^(?:[${pnBase}](?:[${pnChars}.]*[${pnChars}])?)?$`, "u");
  var firstLocal = new RegExp(`^[${pnBase}_:0-9]$`, "u");
  var restLocal = new RegExp(`^[${pnChars}:]$`, "u");
  function turtlePrefixedIRI(value, entries) {
    for (const [prefix, namespace] of entries) {
      if (!prefixPattern.test(prefix) || !value.startsWith(namespace)) continue;
      const local = Array.from(value.slice(namespace.length));
      let escaped = "";
      let valid = true;
      for (let i = 0; i < local.length; i++) {
        const char = local[i];
        if (char == "%" && /^[0-9a-f]{2}$/i.test(local.slice(i + 1, i + 3).join(""))) {
          escaped += local.slice(i, i + 3).join("");
          i += 2;
        } else if ((i ? restLocal : firstLocal).test(char) || char == "." && i && i < local.length - 1) escaped += char;
        else if ("_~.-!$&'()*+,;=/?#@%".includes(char)) escaped += "\\" + char;
        else {
          valid = false;
          break;
        }
      }
      if (valid) return prefix + ":" + escaped;
    }
    return null;
  }

  // ../oldm-core/src/oldm.mjs
  function* orderedPrefixes(context) {
    for (const prefix of context.prefixOrder) {
      yield [prefix, context.prefixes[prefix]];
    }
  }
  function oldm(options) {
    return new Context(options);
  }
  var rdfType = "http://www.w3.org/1999/02/22-rdf-syntax-ns#type";
  var rdfFirst = "http://www.w3.org/1999/02/22-rdf-syntax-ns#first";
  var rdfRest = "http://www.w3.org/1999/02/22-rdf-syntax-ns#rest";
  var aliases = {
    "http://schema.org/": "https://schema.org/"
  };
  var prefixes = {
    acl: "http://www.w3.org/ns/auth/acl#",
    acp: "http://www.w3.org/ns/solid/acp#",
    dcterms: "http://purl.org/dc/terms/",
    foaf: "http://xmlns.com/foaf/0.1/",
    ldn: "https://www.w3.org/ns/ldn#",
    ldp: "http://www.w3.org/ns/ldp#",
    notify: "http://www.w3.org/ns/solid/notifications#",
    oidc: "http://www.w3.org/ns/solid/oidc#",
    owl: "http://www.w3.org/2002/07/owl#",
    pim: "http://www.w3.org/ns/pim/space#",
    rdf: "http://www.w3.org/1999/02/22-rdf-syntax-ns#",
    rdfs: "http://www.w3.org/2000/01/rdf-schema#",
    schema: "https://schema.org/",
    solid: "http://www.w3.org/ns/solid/terms#",
    stat: "http://www.w3.org/ns/posix/stat#",
    turtle: "http://www.w3.org/ns/iana/media-types/text/turtle#",
    vcard: "http://www.w3.org/2006/vcard/ns#",
    xsd: "http://www.w3.org/2001/XMLSchema#"
  };
  function literal(value, options = {}) {
    let result;
    if (typeof value == "string" || value instanceof String) {
      result = new String(value);
    } else if (typeof value == "number" || value instanceof Number) {
      result = new Number(value);
    } else {
      throw new TypeError("literal expects a string or number");
    }
    const type = options.type ?? value?.type;
    const language = options.language ?? value?.language;
    if (type !== void 0) {
      result.type = absoluteIRI(type);
    }
    if (language !== void 0) {
      result.language = language;
    }
    return result;
  }
  function one(values2, whichOne = "last") {
    let result = values2;
    if (Array.isArray(values2)) {
      if (whichOne == "last") {
        result = values2[values2.length - 1];
      } else if (whichOne == "first") {
        result = values2[0];
      } else if (typeof whichOne == "function") {
        result = whichOne(values2);
      } else {
        throw new Error("Unknown value for whichOne parameter");
      }
    }
    return result;
  }
  function many(values2) {
    if (Array.isArray(values2)) {
      return values2;
    }
    if (values2 == null) {
      return [];
    }
    return [values2];
  }
  function first(...values2) {
    for (const value of values2) {
      if (value !== null && value !== void 0) {
        return value;
      }
    }
    return null;
  }
  function values(value) {
    if (Array.isArray(value) && !(value instanceof Collection)) {
      return value;
    }
    if (value === void 0) {
      return [];
    }
    return [value];
  }
  function mergeValue(existing, value, graph, property) {
    const result = values(existing);
    for (const item of values(value)) {
      const comparable = comparisonValue(item, graph, property);
      if (!result.some((existingItem) => sameValue(comparisonValue(existingItem, graph, property), comparable))) {
        result.push(item);
      }
    }
    if (result.length == 0) {
      return void 0;
    }
    if (result.length == 1) {
      return result[0];
    }
    return result;
  }
  function sameValue(left, right) {
    if (left === right) {
      return true;
    }
    if (left instanceof NamedNode && right instanceof NamedNode) {
      return left.id == right.id;
    }
    if (left instanceof NamedNode && typeof right == "string") {
      return left.id == right;
    }
    if (typeof left == "string" && right instanceof NamedNode) {
      return left == right.id;
    }
    if (left instanceof Collection && right instanceof Collection) {
      return left.length == right.length && left.every((item, index) => sameValue(item, right[index]));
    }
    if (isLiteral(left) && isLiteral(right)) {
      return String(left) == String(right) && left?.type == right?.type && (left?.language ?? "") == (right?.language ?? "");
    }
    return false;
  }
  function comparisonValue(value, graph, property) {
    if (property == "a" && typeof value == "string") {
      return value;
    }
    if (!graph || typeof value != "string" && !(value instanceof String)) {
      return value;
    }
    const defaultType = value.language ? "http://www.w3.org/1999/02/22-rdf-syntax-ns#langString" : "http://www.w3.org/2001/XMLSchema#string";
    return literal(value, {
      type: graph.fullURI(value.type ?? defaultType),
      language: value.language ?? ""
    });
  }
  function sameSourceValue(left, right) {
    if (left === right) {
      return true;
    }
    if (left instanceof NamedNode && right instanceof NamedNode) {
      return left.id == right.id;
    }
    if (left instanceof NamedNode && typeof right == "string") {
      return left.id == right;
    }
    if (typeof left == "string" && right instanceof NamedNode) {
      return left == right.id;
    }
    if (left instanceof Collection && right instanceof Collection) {
      return left.length == right.length && left.every((item, index) => sameSourceValue(item, right[index]));
    }
    if (isLiteral(left) && isLiteral(right)) {
      const leftType = left?.type;
      const rightType = right?.type;
      const leftLanguage = left?.language;
      const rightLanguage = right?.language;
      return String(left) == String(right) && (!leftType || !rightType || leftType == rightType) && (!leftLanguage || !rightLanguage || leftLanguage == rightLanguage);
    }
    return false;
  }
  function resolveValue(value, subjects, context) {
    if (value instanceof Collection) {
      const collection = new Collection(context);
      for (const item of value) {
        collection.push(resolveValue(item, subjects, context));
      }
      return collection;
    }
    if (Array.isArray(value)) {
      return value.map((item) => resolveValue(item, subjects, context));
    }
    if (value instanceof NamedNode && subjects[value.id]) {
      return subjects[value.id];
    }
    return value;
  }
  function isLiteral(value) {
    return value instanceof String || value instanceof Number || typeof value == "boolean" || typeof value == "string" || typeof value == "number";
  }
  var Context = class {
    #buildingSubjects = false;
    constructor(options) {
      const clientPrefixes = options?.prefixes ?? {};
      this.prefixes = { ...prefixes, ...clientPrefixes };
      this.prefixOrder = [
        ...Object.keys(clientPrefixes),
        ...Object.keys(prefixes).filter((prefix) => !(prefix in clientPrefixes))
      ];
      if (!this.prefixes["xsd"]) {
        this.prefixes["xsd"] = "http://www.w3.org/2001/XMLSchema#";
        this.prefixOrder.push("xsd");
      }
      this.parser = options?.parser;
      this.writer = options?.writer;
      this.patchWriter = options?.patchWriter;
      this.graphs = [];
      this.graphsByUrl = /* @__PURE__ */ Object.create(null);
      this.defaultGraph = options?.defaultGraph ?? null;
      this.separator = options?.separator ?? "$";
      this.baseURI = options?.baseURI;
      this.aliases = { ...aliases, ...options?.aliases ?? {} };
      Object.defineProperty(this, "subjects", {
        get() {
          return this.getSubjects();
        }
      });
      Object.defineProperty(this, "data", {
        get() {
          return Object.values(this.subjects);
        }
      });
    }
    parse(input, url, type) {
      const { quads, prefixes: prefixes2 } = this.parser(input, url, type);
      if (prefixes2) {
        for (let prefix in prefixes2) {
          let prefixURL = prefixes2[prefix];
          prefixURL = resolveNamespaceReference(prefixURL, url);
          if (!this.prefixes[prefix]) {
            this.prefixes[prefix] = prefixURL;
            this.prefixOrder.push(prefix);
          }
        }
      }
      return this.addGraph(new Graph(quads, url, type, prefixes2, this, input));
    }
    addGraph(graph) {
      if (!graph?.url) {
        throw new Error("Cannot add graph without a url");
      }
      const existing = this.graphsByUrl[graph.url];
      if (existing) {
        const index = this.graphs.indexOf(existing);
        if (index >= 0) {
          this.graphs[index] = graph;
        }
      } else {
        this.graphs.push(graph);
      }
      this.graphsByUrl[graph.url] = graph;
      return graph;
    }
    graph(url) {
      return this.graphsByUrl[this.fullURI(url)];
    }
    set(subject, predicate, value, options = {}) {
      return this.resolveGraph(subject, options).set(subject, predicate, value, { prefixPreference: "context" });
    }
    add(subject, predicate, value, options = {}) {
      return this.resolveGraph(subject, options).add(subject, predicate, value, { prefixPreference: "context" });
    }
    delete(subject, predicate = null, value = void 0, options = {}) {
      const graph = this.resolveGraph(subject, options);
      if (arguments.length < 3) {
        return graph.delete(subject, predicate, void 0, { prefixPreference: "context", hasValue: false });
      }
      return graph.delete(subject, predicate, value, { prefixPreference: "context", hasValue: true });
    }
    resolveGraph(subject, options = {}) {
      if (options.graph) {
        return this.getGraphOption(options.graph);
      }
      if (subject instanceof BlankNode && subject.graph instanceof Graph) {
        return subject.graph;
      }
      const id = this.subjectID(subject);
      if (id) {
        const exactGraph = this.graphsByUrl[id];
        if (exactGraph) {
          return exactGraph;
        }
        const documentGraph = this.graphsByUrl[this.documentURL(id)];
        if (documentGraph) {
          return documentGraph;
        }
        const subjectSources = this.graphs.filter((graph) => graph.subjects[id]);
        if (subjectSources.length == 1) {
          return subjectSources[0];
        }
        if (subjectSources.length > 1) {
          throw new Error(`Cannot choose a source graph for ${id}. Use context.set/add/delete(..., { graph }) or graph.set/add/delete(...) to choose one explicitly.`);
        }
      }
      if (this.defaultGraph) {
        return this.getGraphOption(this.defaultGraph);
      }
      if (this.graphs.length == 1) {
        return this.graphs[0];
      }
      throw new Error("Cannot choose a source graph. Use context.set/add/delete(..., { graph }) or graph.set/add/delete(...) to choose one explicitly.");
    }
    getGraphOption(graph) {
      if (graph instanceof Graph) {
        if (!this.graphs.includes(graph)) {
          throw new Error("The selected graph is not part of this context");
        }
        return graph;
      }
      const resolved = this.graph(graph);
      if (!resolved) {
        throw new Error(`Unknown graph: ${graph}`);
      }
      return resolved;
    }
    documentURL(id) {
      try {
        const url = new URL(id);
        url.hash = "";
        return url.href;
      } catch (err) {
        return id;
      }
    }
    sources(subject, predicate = null, value = void 0) {
      if (!subject) {
        return [...this.graphs];
      }
      if (subject instanceof BlankNode && !(subject instanceof NamedNode)) {
        return this.sourcesForBlankNode(subject, predicate, value, arguments.length >= 3);
      }
      const id = this.subjectID(subject);
      if (!id) {
        return [];
      }
      return this.graphs.filter((graph) => {
        const graphSubject = graph.subjects[id];
        return graphSubject && this.subjectHasSource(graphSubject, predicate, value, arguments.length >= 3);
      });
    }
    sourcesForBlankNode(subject, predicate, value, hasValue) {
      const graph = subject.graph;
      if (!(graph instanceof Graph)) {
        return [];
      }
      if (this.subjectHasSource(subject, predicate, value, hasValue)) {
        return [graph];
      }
      return [];
    }
    subjectHasSource(subject, predicate, value, hasValue) {
      if (!predicate) {
        return true;
      }
      const property = subject.graph instanceof Graph ? subject.graph.propertyName(predicate == "a" ? rdfType : this.fullURI(predicate), "context") : this.propertyName(predicate);
      if (!(property in subject)) {
        return false;
      }
      if (!hasValue) {
        return true;
      }
      if (property == "a" && subject.graph instanceof Graph) {
        const graph = subject.graph;
        value = graph.normalizeTypeValue(value, "context");
        const comparable = comparisonValue(value, graph, "a");
        return values(subject.a).some((item) => sameValue(comparisonValue(item, graph, "a"), comparable));
      }
      return values(subject[property]).some((item) => sameSourceValue(item, value));
    }
    subjectID(subject) {
      if (subject?.id) {
        return this.fullURI(subject.id);
      }
      if (typeof subject == "string") {
        return this.fullURI(subject);
      }
      return null;
    }
    propertyName(predicate) {
      if (predicate?.id) {
        predicate = predicate.id;
      }
      const fullPredicate = predicate == "a" ? rdfType : this.fullURI(predicate);
      if (fullPredicate == rdfType) {
        return "a";
      }
      return shortenIRI(fullPredicate, orderedPrefixes(this), this.separator, (iri) => this.canonicalURI(iri));
    }
    get(shortID) {
      return this.subjects[this.fullURI(shortID)];
    }
    getSubjects() {
      const subjects = /* @__PURE__ */ Object.create(null);
      this.#buildingSubjects = true;
      try {
        for (const graph of this.graphs) {
          for (const id of Object.keys(graph.subjects)) {
            if (!subjects[id]) {
              subjects[id] = this.contextSubject(new NamedNode(id, this));
            }
          }
        }
        for (const graph of this.graphs) {
          for (const [id, subject] of Object.entries(graph.subjects)) {
            this.mergeSubject(subjects[id], subject, subjects);
          }
        }
      } finally {
        this.#buildingSubjects = false;
      }
      return subjects;
    }
    mergeSubject(target, source, subjects) {
      for (const [predicate, value] of Object.entries(source)) {
        if (predicate == "id") {
          continue;
        }
        const contextPredicate = predicate == "a" ? "a" : this.propertyName(source.graph.fullURI(predicate, null, "source"));
        target[contextPredicate] = mergeValue(
          target[contextPredicate],
          resolveValue(value, subjects, this),
          contextPredicate == "a" ? source.graph : null,
          contextPredicate
        );
      }
    }
    contextSubject(subject) {
      const context = this;
      return new Proxy(subject, {
        set(target, property, value, receiver) {
          if (context.#buildingSubjects || typeof property == "symbol" || property == "id" || property == "graph") {
            return Reflect.set(target, property, value, receiver);
          }
          context.set(target.id, property, value);
          context.updateContextProperty(target, property);
          return true;
        },
        deleteProperty(target, property) {
          if (context.#buildingSubjects || typeof property == "symbol" || property == "id" || property == "graph") {
            return Reflect.deleteProperty(target, property);
          }
          context.delete(target.id, property);
          context.updateContextProperty(target, property);
          return true;
        }
      });
    }
    updateContextProperty(target, property) {
      const updated = this.get(target.id);
      if (updated && property in updated) {
        target[property] = updated[property];
      } else {
        delete target[property];
      }
    }
    fullURI(value, separator = null) {
      return expandIRI(value, (prefix) => Object.hasOwn(this.prefixes, prefix) ? this.prefixes[prefix] : void 0, separator ?? this.separator, this.baseURI);
    }
    shortURI(iri, separator = null) {
      return shortenIRI(absoluteIRI(iri), orderedPrefixes(this), separator ?? this.separator);
    }
    relativeURI(iri, base = this.baseURI) {
      return relativeIRI(iri, base, this.separator);
    }
    canonicalURI(uri) {
      uri = String(uri);
      for (const [alias, canonical] of Object.entries(this.aliases)) {
        if (uri.startsWith(alias)) {
          return canonical + uri.substring(alias.length);
        }
      }
      return uri;
    }
    setType(literal3, shortType) {
      if (!shortType) {
        return literal3;
      }
      if (typeof literal3 == "string") {
        literal3 = new String(literal3);
      } else if (typeof literal3 == "number") {
        literal3 = new Number(literal3);
      }
      if (typeof literal3 !== "object") {
        throw new Error("cannot set type on ", literal3, shortType);
      }
      literal3.type = this.fullURI(shortType);
      return literal3;
    }
    getType(literal3) {
      if (literal3 && typeof literal3 == "object") {
        return literal3.type;
      }
      return null;
    }
  };
  function independentSubjects(quads) {
    const outgoing = /* @__PURE__ */ new Map();
    const pending = [];
    for (const { subject, object } of quads) {
      if (subject.termType == "BlankNode") {
        if (!outgoing.has(subject.id)) {
          outgoing.set(subject.id, []);
        }
        if (object.termType == "BlankNode") {
          outgoing.get(subject.id).push(object.id);
        }
      } else if (object.termType == "BlankNode") {
        pending.push(object.id);
      }
    }
    while (pending.length) {
      const id = pending.pop();
      const children = outgoing.get(id);
      if (children) {
        outgoing.delete(id);
        for (const child of children) {
          pending.push(child);
        }
      }
    }
    return new Set(outgoing.keys());
  }
  var Graph = class {
    #blankNodes = /* @__PURE__ */ Object.create(null);
    constructor(quads, url, mimetype, prefixes2, context, originalSource = null) {
      this.mimetype = mimetype;
      this.url = url;
      this.baseURI = url.split("#")[0];
      this.prefixes = prefixes2;
      this.context = context;
      this.originalSource = originalSource;
      this.subjects = /* @__PURE__ */ Object.create(null);
      const independent = independentSubjects(quads);
      this.#readCollections(quads, independent);
      for (let quad2 of quads) {
        let subject;
        if (quad2.subject.termType == "BlankNode") {
          if (!independent.has(quad2.subject.id) && (quad2.predicate.id == rdfFirst || quad2.predicate.id == rdfRest)) {
            continue;
          }
          subject = this.addBlankNode(quad2.subject.id);
        } else {
          subject = this.addNamedNode(quad2.subject.id);
        }
        subject.addPredicate(quad2.predicate.id, quad2.object);
      }
      const subjects = this.subjects;
      const anonymous = Array.from(independent, (id) => this.#blankNodes[id]);
      Object.defineProperty(this, "anonymousSubjects", {
        get() {
          return this.subjects === subjects ? anonymous : [];
        }
      });
      if (this.subjects[url]) {
        this.primary = this.subjects[url];
      } else {
        this.primary = null;
      }
      Object.defineProperty(this, "data", {
        get() {
          return Object.values(this.subjects);
        }
      });
    }
    #readCollections(quads, independent) {
      const first2 = /* @__PURE__ */ new Map();
      const rest = /* @__PURE__ */ new Map();
      for (const quad2 of quads) {
        if (quad2.subject.termType != "BlankNode" || independent.has(quad2.subject.id)) {
          continue;
        }
        if (quad2.predicate.id == rdfFirst) {
          first2.set(quad2.subject.id, quad2.object);
        } else if (quad2.predicate.id == rdfRest) {
          rest.set(quad2.subject.id, quad2.object.id);
        }
      }
      const collections = /* @__PURE__ */ new Map();
      for (const quad2 of quads) {
        if (quad2.object.termType == "BlankNode" && quad2.predicate.id != rdfRest && first2.has(quad2.object.id)) {
          collections.set(quad2.object.id, this.addCollection(quad2.object.id));
        }
      }
      for (const [head, collection] of collections) {
        const visited = /* @__PURE__ */ new Set();
        let id = head;
        while (first2.has(id) && !visited.has(id)) {
          visited.add(id);
          collection.push(this.getValue(first2.get(id)));
          id = rest.get(id);
        }
      }
    }
    addNamedNode(uri) {
      const absURI = this.fullURI(uri);
      if (!this.subjects[absURI]) {
        this.subjects[absURI] = new NamedNode(absURI, this);
      }
      return this.subjects[absURI];
    }
    addBlankNode(id) {
      if (!this.#blankNodes[id]) {
        this.#blankNodes[id] = new BlankNode(this);
      }
      return this.#blankNodes[id];
    }
    addCollection(id) {
      if (!this.#blankNodes[id]) {
        this.#blankNodes[id] = new Collection(this);
      }
      return this.#blankNodes[id];
    }
    write() {
      return this.context.writer(this);
    }
    patch() {
      if (!this.context.patchWriter) {
        throw new Error("Cannot generate a patch without a configured patchWriter");
      }
      return this.context.patchWriter(this);
    }
    get(shortID) {
      return this.subjects[this.fullURI(shortID)];
    }
    prefixEntries(preference = "source") {
      const sourcePrefixes = this.prefixes ?? {};
      const sourceOrder = Object.keys(sourcePrefixes);
      const contextPrefixes = this.context.prefixes ?? {};
      const contextOrder = this.context.prefixOrder ?? Object.keys(contextPrefixes);
      const entries = [];
      const seen = /* @__PURE__ */ new Set();
      const seenIRIs = /* @__PURE__ */ new Set();
      const add = (prefixes2, order, skipKnownIRIs = false) => {
        for (const prefix of order) {
          if (!Object.prototype.hasOwnProperty.call(prefixes2, prefix)) {
            continue;
          }
          const iri = prefixes2[prefix];
          if (!seen.has(prefix) && (!skipKnownIRIs || !seenIRIs.has(iri))) {
            entries.push([prefix, iri]);
            seen.add(prefix);
            seenIRIs.add(iri);
          }
        }
        for (const prefix of Object.keys(prefixes2)) {
          const iri = prefixes2[prefix];
          if (!seen.has(prefix) && (!skipKnownIRIs || !seenIRIs.has(iri))) {
            entries.push([prefix, iri]);
            seen.add(prefix);
            seenIRIs.add(iri);
          }
        }
      };
      if (preference == "context") {
        add(contextPrefixes, contextOrder);
        add(sourcePrefixes, sourceOrder, true);
      } else {
        add(sourcePrefixes, sourceOrder);
        add(contextPrefixes, contextOrder, true);
      }
      return entries;
    }
    prefixDeclarations(preference = "source") {
      return Object.fromEntries(this.prefixEntries(preference));
    }
    propertyName(predicate, preference = "source") {
      if (predicate?.id) {
        predicate = predicate.id;
      }
      const fullPredicate = predicate == "a" ? rdfType : this.fullURI(predicate, null, preference);
      if (predicate == "a" || fullPredicate == rdfType) {
        return "a";
      }
      return shortenIRI(fullPredicate, this.prefixEntries("source"), this.context.separator, (iri) => this.context.canonicalURI(iri));
    }
    set(subject, predicate, value, options = {}) {
      const preference = options.prefixPreference ?? "source";
      const node = this.ensureSubject(subject, preference);
      const property = this.propertyName(predicate, preference);
      if (property == "a") {
        node.a = this.normalizeTypeValues(value, preference);
      } else {
        node[property] = this.normalizeValues(value, preference);
      }
      return node;
    }
    add(subject, predicate, value, options = {}) {
      const preference = options.prefixPreference ?? "source";
      const node = this.ensureSubject(subject, preference);
      const property = this.propertyName(predicate, preference);
      const newValue = property == "a" ? this.normalizeTypeValues(value, preference) : this.normalizeValues(value, preference);
      node[property] = mergeValue(node[property], newValue, this, property);
      return node;
    }
    delete(subject, predicate = null, value = void 0, options = {}) {
      const preference = options.prefixPreference ?? "source";
      const hasValue = options.hasValue ?? arguments.length >= 3;
      const node = this.findSubject(subject, preference);
      if (!node) {
        return false;
      }
      if (!predicate) {
        if (node.id) {
          delete this.subjects[node.id];
          if (this.primary === node) {
            this.primary = null;
          }
        }
        return true;
      }
      const property = this.propertyName(predicate, preference);
      if (!(property in node)) {
        return false;
      }
      if (!hasValue) {
        delete node[property];
        return true;
      }
      const deleteValues = (property == "a" ? values(this.normalizeTypeValues(value, preference)) : values(this.normalizeValues(value, preference))).map((item) => comparisonValue(item, this, property));
      const remaining = values(node[property]).filter((item) => !deleteValues.some((deleteValue) => sameValue(comparisonValue(item, this, property), deleteValue)));
      if (remaining.length == values(node[property]).length) {
        return false;
      }
      if (remaining.length == 0) {
        delete node[property];
      } else if (remaining.length == 1) {
        node[property] = remaining[0];
      } else {
        node[property] = remaining;
      }
      return true;
    }
    ensureSubject(subject, preference = "source") {
      if (subject instanceof BlankNode && !(subject instanceof NamedNode)) {
        if (subject.graph !== this) {
          throw new Error("Cannot write a blank node into a different graph");
        }
        return subject;
      }
      if (subject instanceof NamedNode) {
        return this.addNamedNode(subject.id);
      }
      return this.addNamedNode(this.fullURI(subject, null, preference));
    }
    findSubject(subject, preference = "source") {
      if (subject instanceof BlankNode && !(subject instanceof NamedNode)) {
        return subject.graph === this ? subject : null;
      }
      const id = subject?.id ? subject.id : this.fullURI(subject, null, preference);
      return this.subjects[id];
    }
    normalizeValues(value, preference = "source") {
      if (Array.isArray(value) && !(value instanceof Collection)) {
        return value.map((item) => this.normalizeValue(item, preference));
      }
      return this.normalizeValue(value, preference);
    }
    normalizeValue(value, preference = "source") {
      if (value instanceof Collection) {
        const collection = new Collection(this);
        for (const item of value) {
          collection.push(this.normalizeValue(item, preference));
        }
        return collection;
      }
      if (value instanceof NamedNode) {
        return this.addNamedNode(value.id);
      }
      if (value instanceof BlankNode) {
        if (value.graph !== this) {
          throw new Error("Cannot write a blank node into a different graph");
        }
        return value;
      }
      if ((value instanceof String || value instanceof Number) && value.type !== void 0) {
        const type = this.fullURI(value.type, null, preference);
        if (type !== value.type) {
          return literal(value, { type });
        }
      }
      if (this.looksLikeURI(value, preference)) {
        return this.addNamedNode(this.fullURI(value, null, preference));
      }
      return value;
    }
    normalizeTypeValues(value, preference = "source") {
      if (Array.isArray(value) && !(value instanceof Collection)) {
        return value.map((item) => this.normalizeTypeValue(item, preference));
      }
      return this.normalizeTypeValue(value, preference);
    }
    normalizeTypeValue(value, preference = "source") {
      if (value instanceof Collection && value.graph === this) {
        return value;
      }
      if (value instanceof String || value instanceof Number || value instanceof Collection || value instanceof BlankNode && !(value instanceof NamedNode)) {
        return this.normalizeValue(value, preference);
      }
      return this.fullURI(value, null, preference);
    }
    looksLikeURI(value, preference = "source") {
      if (typeof value != "string") {
        return false;
      }
      if (/^[a-z][a-z0-9+.-]*:/i.test(value)) {
        return true;
      }
      const index = value.indexOf(this.context.separator);
      return index >= 0 && this.prefixEntries(preference).some(([prefix]) => prefix == value.slice(0, index));
    }
    fullURI(value, separator = null, preference = "source") {
      return expandIRI(value, (prefix) => this.prefixEntries(preference).find(([name]) => name == prefix)?.[1], separator ?? this.context.separator, this.baseURI);
    }
    shortURI(iri, separator = null, preference = "source") {
      return shortenIRI(absoluteIRI(iri), this.prefixEntries(preference), separator ?? this.context.separator);
    }
    relativeURI(iri, base = this.baseURI) {
      return relativeIRI(iri, base, this.context.separator);
    }
    /**
     * This sets the type of a literal, usually one of the xsd types
     */
    setType(literal3, type) {
      const fullType = this.fullURI(type);
      return this.context.setType(literal3, fullType);
    }
    /**
     * This returns the type of a literal, or null
     */
    getType(literal3) {
      return this.context.getType(literal3);
    }
    setLanguage(value, language) {
      if (typeof value == "string" || typeof value == "number") {
        value = literal(value);
      }
      if (typeof value !== "object") {
        throw new Error("cannot set language on ", value);
      }
      value.language = language;
      return value;
    }
    getValue(object) {
      let result;
      if (object.termType == "Literal") {
        result = object.value;
        let datatype = object.datatype?.id;
        if (datatype) {
          result = this.setType(result, datatype);
        }
        let language = object.language;
        if (language) {
          result = literal(result, { language });
        }
      } else if (object.termType == "BlankNode") {
        result = this.addBlankNode(object.id);
      } else {
        result = this.addNamedNode(object.id);
      }
      return result;
    }
  };
  var BlankNode = class {
    constructor(graph) {
      Object.defineProperty(this, "graph", {
        value: graph,
        writable: false,
        enumerable: false
      });
    }
    addPredicate(predicate, object) {
      if (predicate.id) {
        predicate = predicate.id;
      }
      if (predicate == rdfType) {
        const type = object.termType == "NamedNode" ? object.id : this.graph.getValue(object);
        this.addType(object.termType == "Literal" && typeof type == "string" ? literal(type) : type);
      } else {
        const value = this.graph.getValue(object);
        predicate = this.graph.propertyName(predicate);
        if (!this[predicate]) {
          this[predicate] = value;
        } else if (Array.isArray(this[predicate])) {
          this[predicate].push(value);
        } else {
          this[predicate] = [this[predicate], value];
        }
      }
    }
    /**
     * Class IRIs use strings; other rdf:type objects keep their RDF term kind.
     */
    addType(type) {
      type = this.graph.normalizeTypeValue(type);
      if (this.a === void 0) {
        this.a = type;
      } else {
        if (!Array.isArray(this.a) || this.a instanceof Collection) {
          this.a = [this.a];
        }
        this.a.push(type);
      }
    }
  };
  var NamedNode = class extends BlankNode {
    constructor(id, graph) {
      super(graph);
      Object.defineProperty(this, "id", {
        value: id,
        writable: false,
        enumerable: true
      });
    }
  };
  var Collection = class extends Array {
    constructor(graph) {
      super();
      Object.defineProperty(this, "graph", {
        value: graph,
        writable: false,
        enumerable: false
      });
    }
  };

  // ../oldm-n3/src/oldm-n3.mjs
  var oldm_n3_exports = {};
  __export(oldm_n3_exports, {
    n3Parser: () => n3Parser,
    n3PatchWriter: () => n3PatchWriter,
    n3Writer: () => n3Writer
  });

  // ../../node_modules/n3/src/IRIs.js
  var RDF = "http://www.w3.org/1999/02/22-rdf-syntax-ns#";
  var XSD = "http://www.w3.org/2001/XMLSchema#";
  var SWAP = "http://www.w3.org/2000/10/swap/";
  var IRIs_default = {
    xsd: {
      decimal: `${XSD}decimal`,
      boolean: `${XSD}boolean`,
      dateTime: `${XSD}dateTime`,
      double: `${XSD}double`,
      integer: `${XSD}integer`,
      string: `${XSD}string`
    },
    rdf: {
      type: `${RDF}type`,
      nil: `${RDF}nil`,
      first: `${RDF}first`,
      rest: `${RDF}rest`,
      langString: `${RDF}langString`,
      dirLangString: `${RDF}dirLangString`,
      reifies: `${RDF}reifies`
    },
    owl: {
      sameAs: "http://www.w3.org/2002/07/owl#sameAs"
    },
    r: {
      forSome: `${SWAP}reify#forSome`,
      forAll: `${SWAP}reify#forAll`
    },
    log: {
      implies: `${SWAP}log#implies`,
      isImpliedBy: `${SWAP}log#isImpliedBy`
    }
  };

  // ../../node_modules/n3/src/N3Lexer.js
  var { xsd } = IRIs_default;
  var SPACE = 32;
  var TAB = 9;
  var LF = 10;
  var CR = 13;
  var HASH = 35;
  var DOT = 46;
  var COLON = 58;
  var ZERO = 48;
  var NINE = 57;
  var PERCENT = 37;
  var BACKSLASH = 92;
  function isWhitespace(charCode) {
    return charCode === SPACE || charCode >= TAB && charCode <= CR || charCode >= 160 && (charCode === 160 || charCode === 5760 || charCode >= 8192 && charCode <= 8202 || charCode === 8232 || charCode === 8233 || charCode === 8239 || charCode === 8287 || charCode === 12288 || charCode === 65279);
  }
  var asciiDelimiters = new Uint8Array(128);
  for (const char of `,;!^#()[]{}"'<> 	
\v\f\r`)
    asciiDelimiters[char.charCodeAt(0)] = 1;
  function isDelimiter(charCode) {
    return charCode < 128 ? asciiDelimiters[charCode] === 1 : isWhitespace(charCode);
  }
  function canEndName(input, pos, inputFinished) {
    let charCode = input.charCodeAt(pos);
    if (charCode === DOT)
      charCode = input.charCodeAt(++pos);
    if (pos >= input.length)
      return inputFinished;
    return isDelimiter(charCode);
  }
  var stringEscapeReplacements = {
    "\\": "\\",
    "'": "'",
    '"': '"',
    "n": "\n",
    "r": "\r",
    "t": "	",
    "f": "\f",
    "b": "\b"
  };
  var localNameEscapeReplacements = {
    "_": "_",
    "~": "~",
    ".": ".",
    "-": "-",
    "!": "!",
    "$": "$",
    "&": "&",
    "'": "'",
    "(": "(",
    ")": ")",
    "*": "*",
    "+": "+",
    ",": ",",
    ";": ";",
    "=": "=",
    "/": "/",
    "?": "?",
    "#": "#",
    "@": "@",
    "%": "%"
  };
  var illegalIriChars = /[\x00-\x20<>\\"\{\}\|\^\`]/;
  var PREFIX_START = 1;
  var LOCAL_START = 2;
  var NAME_CHAR = 4;
  var LOCAL_CHAR = 8;
  var LOCAL_ESCAPE = 16;
  var asciiNameClasses = new Uint8Array(128);
  for (let charCode = 0; charCode < 128; charCode++) {
    const char = String.fromCharCode(charCode);
    const letter = char >= "A" && char <= "Z" || char >= "a" && char <= "z";
    const nameChar = letter || char === "_" || char === "-" || char >= "0" && char <= "9";
    asciiNameClasses[charCode] = (letter ? PREFIX_START : 0) | (nameChar && char !== "-" || char === ":" ? LOCAL_START : 0) | (nameChar ? NAME_CHAR : 0) | (nameChar || char === ":" ? LOCAL_CHAR : 0) | (char in localNameEscapeReplacements ? LOCAL_ESCAPE : 0);
  }
  function nameCharLength(input, pos, charClass) {
    const charCode = input.charCodeAt(pos);
    if (charCode < 128)
      return (asciiNameClasses[charCode] & charClass) !== 0 ? 1 : 0;
    if (charCode >= 55296 && charCode <= 56191) {
      const low = input.charCodeAt(pos + 1);
      return low >= 56320 && low <= 57343 ? 2 : 0;
    }
    if (charClass >= NAME_CHAR && (charCode === 183 || charCode >= 768 && charCode <= 879 || charCode === 8255 || charCode === 8256))
      return 1;
    return charCode >= 192 && charCode <= 8191 && charCode !== 215 && charCode !== 247 && (charCode < 768 || charCode >= 880 && charCode !== 894) || charCode >= 8204 && charCode <= 8205 || charCode >= 8304 && charCode <= 8591 || charCode >= 11264 && charCode <= 12271 || charCode >= 12289 && charCode <= 55295 || charCode >= 63744 && charCode <= 64975 || charCode >= 65008 && charCode <= 65533 ? 1 : 0;
  }
  function isLocalEscape(charCode) {
    return charCode < 128 && (asciiNameClasses[charCode] & LOCAL_ESCAPE) !== 0;
  }
  function isHexDigit(charCode) {
    return charCode >= ZERO && charCode <= NINE || charCode >= 65 && charCode <= 70 || charCode >= 97 && charCode <= 102;
  }
  function skipPrefix(input, pos) {
    let length = nameCharLength(input, pos, PREFIX_START);
    while (length !== 0) {
      pos += length;
      const next = input.charCodeAt(pos) === DOT ? pos + 1 : pos;
      const charCode = input.charCodeAt(next);
      length = charCode < 128 ? (asciiNameClasses[charCode] & NAME_CHAR) !== 0 ? 1 : 0 : nameCharLength(input, next, NAME_CHAR);
      if (length !== 0)
        pos = next;
    }
    return pos;
  }
  function skipLocalName(input, pos) {
    let end = pos, charClass = LOCAL_START;
    while (true) {
      const charCode = input.charCodeAt(pos);
      let length = charCode < 128 ? (asciiNameClasses[charCode] & charClass) !== 0 ? 1 : 0 : nameCharLength(input, pos, charClass);
      if (length === 0 && charCode === PERCENT && isHexDigit(input.charCodeAt(pos + 1)) && isHexDigit(input.charCodeAt(pos + 2)))
        length = 3;
      else if (length === 0 && charCode === BACKSLASH && isLocalEscape(input.charCodeAt(pos + 1)))
        length = 2;
      if (length !== 0) {
        end = pos += length;
        charClass = LOCAL_CHAR;
      } else if (charCode === DOT && charClass === LOCAL_CHAR)
        pos++;
      else
        return end;
    }
  }
  function skipPrefixedName(input, pos, inputFinished) {
    const colon = skipPrefix(input, pos);
    if (input.charCodeAt(colon) !== COLON)
      return -1;
    const end = skipLocalName(input, colon + 1);
    return canEndName(input, end, inputFinished) ? end : -1;
  }
  function isValidCodePoint(charCode) {
    return charCode <= 1114111 && (charCode < 55296 || charCode > 57343);
  }
  var lineModeRegExps = {
    _iri: true,
    _unescapedIri: true,
    _simpleQuotedString: true,
    _langcode: true,
    _blank: true,
    _commentLine: true,
    _whitespace: true
  };
  var invalidRegExp = /$0^/;
  var nonWhitespace = /\S*/y;
  function execAt(regExp, input, pos) {
    regExp.lastIndex = pos;
    return regExp.exec(input);
  }
  function testAt(regExp, input, pos) {
    regExp.lastIndex = pos;
    return regExp.test(input);
  }
  function execAtEnd(regExp, input, pos) {
    regExp.lastIndex = 0;
    return regExp.exec(`${input.slice(pos)} `);
  }
  function isSeparatorCode(code) {
    return code === SPACE || code === TAB || code === LF || code === CR || code === HASH;
  }
  var reservedWords = /^(?:prefix|base|version|graph|forsome|forall|iri|a|true|false|has|is|of|id)$/i;
  var MIN_RESCAN_LENGTH = 1024;
  var N3Lexer = class {
    constructor(options) {
      this._iri = /<((?:[^ <>{}\\]|\\[uU])+)>[ \t]*/y;
      this._unescapedIri = /<([^\x00-\x20<>\\"\{\}\|\^\`]*)>[ \t]*/y;
      this._simpleQuotedString = /"([^"\\\r\n]*)"(?=[^"])/y;
      this._simpleApostropheString = /'([^'\\\r\n]*)'(?=[^'])/y;
      this._langcode = /@([a-z]+(?:-[a-z0-9]+)*)(?=[^a-z0-9])/iy;
      this._variable = /\?(?:(?:[A-Z_a-z\xc0-\xd6\xd8-\xf6\xf8-\u02ff\u0370-\u037d\u037f-\u1fff\u200c\u200d\u2070-\u218f\u2c00-\u2fef\u3001-\ud7ff\uf900-\ufdcf\ufdf0-\ufffd]|[\ud800-\udb7f][\udc00-\udfff])(?:[\-0-9:A-Z_a-z\xb7\xc0-\xd6\xd8-\xf6\xf8-\u037d\u037f-\u1fff\u200c\u200d\u203f\u2040\u2070-\u218f\u2c00-\u2fef\u3001-\ud7ff\uf900-\ufdcf\ufdf0-\ufffd]|[\ud800-\udb7f][\udc00-\udfff])*)(?=[.,;!\^\s#()\[\]\{\}"'<>])/y;
      this._blank = /_:((?:[0-9A-Z_a-z\xc0-\xd6\xd8-\xf6\xf8-\u02ff\u0370-\u037d\u037f-\u1fff\u200c\u200d\u2070-\u218f\u2c00-\u2fef\u3001-\ud7ff\uf900-\ufdcf\ufdf0-\ufffd]|[\ud800-\udb7f][\udc00-\udfff])(?:\.?[\-0-9A-Z_a-z\xb7\xc0-\xd6\xd8-\xf6\xf8-\u037d\u037f-\u1fff\u200c\u200d\u203f\u2040\u2070-\u218f\u2c00-\u2fef\u3001-\ud7ff\uf900-\ufdcf\ufdf0-\ufffd]|[\ud800-\udb7f][\udc00-\udfff])*)(?:[ \t]+|(?=\.?[,;:!\^\s#()\[\]\{\}"'<>]))/y;
      this._number = /[\-+]?(?:(\d+\.\d*|\.?\d+)[eE][\-+]?\d+|(?=\.?\d)\d*(?:(\.)\d+)?)(?=\.?[,;:!\^\s#()\[\]\{\}"'<>])/y;
      this._boolean = /(?:true|false)(?=[.,;!\^\s#()\[\]\{\}"'<>])/y;
      this._atKeyword = /@[a-z]+(?=[\s#<:"'.])/iy;
      this._keyword = /(?:PREFIX|BASE|VERSION|GRAPH)(?=[\s#<"'])/iy;
      this._n3Verb = /(?:has|is|of)(?=[\s#()\[\]\{\}"'<>?_+\-0-9])/y;
      this._n3Id = /id(?=[\s#<])/y;
      this._shortPredicates = /a(?=[\s#()\[\]\{\}"'<>])/y;
      this._commentLine = /[ \t]*#([^\n\r]*)(?:\r\n|\n|\r)([ \t]*)/y;
      this._whitespace = /[ \t]+/y;
      options = options || {};
      this._isImpliedBy = options.isImpliedBy;
      if (this._lineMode = !!options.lineMode) {
        this._n3Mode = false;
        for (const key in this) {
          if (!(key in lineModeRegExps) && this[key] instanceof RegExp)
            this[key] = invalidRegExp;
        }
        this._keyword = /VERSION(?=[\s#<"])/y;
      } else {
        this._n3Mode = options.n3 !== false;
      }
      this._directive = null;
      if (options.directives && options.directives.length !== 0) {
        for (const name of options.directives) {
          if (!/^[a-z]+$/i.test(name) || reservedWords.test(name))
            throw new Error(`Invalid directive name: "${name}"`);
        }
        this._directive = new RegExp(`(?:${options.directives.join("|")})(?=[\\s#<])`, "iy");
        this._directiveMaxLength = Math.max(...options.directives.map((name) => name.length));
        this._directiveStarts = options.directives.map((name) => name[0].toLowerCase() + name[0].toUpperCase()).join("");
      }
      this.comments = !!options.comments;
      this._literalClosingPos = 0;
    }
    // ## Private methods
    // ### `_tokenizeToEnd` tokenizes as for as possible, emitting tokens through the callback
    _tokenizeToEnd(callback, inputFinished) {
      const input = this._input;
      let pos = 0;
      let currentLineLength = this._linePosition + input.length;
      while (true) {
        while (true) {
          let charCode = input.charCodeAt(pos), separatorLength = 0;
          if (charCode === SPACE || charCode === TAB) {
            const next = input.charCodeAt(pos + 1);
            separatorLength = next === SPACE || next === TAB ? execAt(this._whitespace, input, pos)[0].length : 1;
            charCode = input.charCodeAt(pos + separatorLength);
          }
          if (charCode === HASH) {
            const comment = execAt(this._commentLine, input, pos);
            if (comment) {
              const commentLength = comment[0].length;
              if (!inputFinished && pos + commentLength === input.length && input.charCodeAt(input.length - 1) === CR)
                return this._suspend(input, pos, currentLineLength);
              if (this.comments)
                emitComment(comment[1], this._line, currentLineLength - (input.length - pos) + separatorLength);
              pos += commentLength;
              currentLineLength = input.length - pos + comment[2].length;
              this._line++;
            } else {
              pos += separatorLength;
              if (!inputFinished)
                return this._suspend(input, pos, currentLineLength);
              if (this.comments)
                emitComment(input.slice(pos + 1), this._line, currentLineLength - (input.length - pos));
              pos = input.length;
              break;
            }
          } else if (charCode === LF || charCode === CR) {
            if (!inputFinished && charCode === CR && pos + separatorLength + 1 === input.length)
              return this._suspend(input, pos, currentLineLength);
            separatorLength += charCode === CR && input.charCodeAt(pos + separatorLength + 1) === LF ? 2 : 1;
            let indentationLength = 0;
            const next = input.charCodeAt(pos + separatorLength);
            if (next === SPACE || next === TAB) {
              const following = input.charCodeAt(pos + separatorLength + 1);
              indentationLength = following === SPACE || following === TAB ? execAt(this._whitespace, input, pos + separatorLength)[0].length : 1;
            }
            pos += separatorLength + indentationLength;
            currentLineLength = input.length - pos + indentationLength;
            this._line++;
          } else {
            pos += separatorLength;
            break;
          }
        }
        if (pos >= input.length) {
          if (inputFinished && this._previousMarker === "^^")
            return reportSyntaxError(this, input, pos);
          this._linePosition = currentLineLength;
          if (inputFinished) {
            emitToken("eof", "", "", this._line, currentLineLength, 0);
            return this._input = null;
          }
          return this._input = "";
        }
        const line = this._line, firstChar = input[pos];
        let type = "", value = "", prefix = "", match = null, matchLength = 0, lexicalLength = 0, finalLineLength = 0, inconclusive = false, tripleQuoted = false;
        switch (firstChar) {
          case "^":
            if (this._previousMarker === "^^")
              return reportSyntaxError(this, input, pos);
            if (input.length - pos < 3)
              break;
            else if (input[pos + 1] === "^") {
              this._previousMarker = "^^";
              pos += 2;
              if (input[pos] !== "<") {
                if (isSeparatorCode(input.charCodeAt(pos)))
                  continue;
                inconclusive = true;
                break;
              }
            } else {
              if (this._n3Mode) {
                matchLength = 1;
                type = "^";
              }
              break;
            }
          // Fall through in case the type is an IRI
          case "<":
            if (match = execAt(this._unescapedIri, input, pos)) {
              type = "IRI", value = match[1];
              lexicalLength = match[1].length + 2;
            } else if (match = execAt(this._iri, input, pos)) {
              value = this._unescape(match[1], stringEscapeReplacements);
              if (value === null || illegalIriChars.test(value))
                return reportSyntaxError(this, input, pos);
              type = "IRI";
              lexicalLength = match[1].length + 2;
            } else if (input.length - pos > 2 && input[pos + 1] === "<" && input[pos + 2] === "(")
              type = "<<(", matchLength = 3;
            else if (!this._lineMode && input.length - pos > (inputFinished ? 1 : 2) && input[pos + 1] === "<")
              type = "<<", matchLength = 2;
            else if (this._n3Mode && input.length - pos > 1 && input[pos + 1] === "=") {
              matchLength = 2;
              if (this._isImpliedBy) type = "abbreviation", value = "<";
              else type = "inverse", value = ">";
            } else if (this._n3Mode && input.length - pos > 1 && input[pos + 1] === "-")
              type = "inversePredicate", matchLength = 2;
            break;
          case ">":
            if (input.length - pos > 1 && input[pos + 1] === ">")
              type = ">>", matchLength = 2;
            break;
          case "_":
            if ((match = execAt(this._blank, input, pos)) || inputFinished && (match = execAtEnd(this._blank, input, pos))) {
              type = "blank", prefix = "_", value = match[1];
              lexicalLength = match[1].length + 2;
            }
            break;
          case '"':
            if (match = execAt(this._simpleQuotedString, input, pos))
              value = match[1];
            else {
              ({ value, matchLength, finalLineLength, tripleQuoted } = this._parseLiteral(input, pos));
              if (value === null)
                return reportSyntaxError(this, input, pos);
            }
            if (match !== null || matchLength !== 0) {
              type = "literal";
              this._literalClosingPos = 0;
            }
            break;
          case "'":
            if (!this._lineMode) {
              if (match = execAt(this._simpleApostropheString, input, pos))
                value = match[1];
              else {
                ({ value, matchLength, finalLineLength, tripleQuoted } = this._parseLiteral(input, pos));
                if (value === null)
                  return reportSyntaxError(this, input, pos);
              }
              if (match !== null || matchLength !== 0) {
                type = "literal";
                this._literalClosingPos = 0;
              }
            }
            break;
          case "?":
            if (this._n3Mode && (match = execAt(this._variable, input, pos)))
              type = "var", value = match[0];
            break;
          case "@":
            if (this._previousMarker === "literal" && (match = execAt(this._langcode, input, pos)) && match[1] !== "version") {
              const end = pos + match[0].length;
              if (!inputFinished && input[end] === "-" && input[end + 1] !== "-")
                match = null;
              else
                type = "langcode", value = match[1];
            } else if (match = execAt(this._atKeyword, input, pos))
              type = match[0];
            break;
          case ".":
            if (input.length - pos === 1 ? inputFinished : input[pos + 1] < "0" || input[pos + 1] > "9") {
              type = ".";
              matchLength = 1;
              break;
            }
          // Fall through to numerical case (could be a decimal dot)
          case "0":
          case "1":
          case "2":
          case "3":
          case "4":
          case "5":
          case "6":
          case "7":
          case "8":
          case "9":
          case "+":
          case "-":
            if (input[pos + 1] === "-") {
              if (this._previousMarker === "langcode") {
                if (input.startsWith("--ltr", pos))
                  type = "dircode", value = "ltr", matchLength = 5;
                else if (input.startsWith("--rtl", pos))
                  type = "dircode", value = "rtl", matchLength = 5;
              }
              break;
            }
            if (match = execAt(this._number, input, pos) || inputFinished && (match = execAtEnd(this._number, input, pos))) {
              type = "literal", value = match[0];
              prefix = typeof match[1] === "string" ? xsd.double : typeof match[2] === "string" ? xsd.decimal : xsd.integer;
            }
            break;
          case "B":
          case "b":
          case "p":
          case "P":
          case "G":
          case "g":
          case "V":
          case "v":
            if (match = execAt(this._keyword, input, pos))
              type = match[0].toUpperCase();
            else
              inconclusive = true;
            break;
          case "f":
          case "t":
            if (testAt(this._boolean, input, pos))
              type = "literal", value = firstChar === "t" ? "true" : "false", prefix = xsd.boolean, matchLength = value.length;
            else
              inconclusive = true;
            break;
          case "a":
            if (testAt(this._shortPredicates, input, pos))
              type = "abbreviation", value = "a", matchLength = 1;
            else
              inconclusive = true;
            break;
          case "h":
          case "o":
            if (this._n3Mode && (match = this._matchN3Verb(input, pos, inputFinished)))
              type = match[0];
            else
              inconclusive = true;
            break;
          case "i":
            if (this._n3Mode && testAt(this._n3Id, input, pos))
              type = "id", matchLength = 2;
            else if (this._n3Mode && (match = this._matchN3Verb(input, pos, inputFinished)))
              type = match[0];
            else
              inconclusive = true;
            break;
          case "=":
            if (this._n3Mode && input.length - pos > 1) {
              type = "abbreviation";
              if (input[pos + 1] !== ">")
                matchLength = 1, value = "=";
              else
                matchLength = 2, value = ">";
            }
            break;
          case "!":
            if (!this._n3Mode)
              break;
          case ")":
            if (!inputFinished && (input.length - pos === 1 || input.length - pos === 2 && input[pos + 1] === ">")) {
              break;
            }
            if (input.length - pos > 2 && input[pos + 1] === ">" && input[pos + 2] === ">") {
              type = ")>>", matchLength = 3;
              break;
            }
          case ",":
          case ";":
          case "[":
          case "]":
          case "(":
          case "}":
          case "~":
            if (!this._lineMode) {
              matchLength = 1;
              type = firstChar;
            }
            break;
          case "{":
            if (!this._lineMode && input.length - pos >= 2) {
              if (input[pos + 1] === "|")
                type = "{|", matchLength = 2;
              else
                type = firstChar, matchLength = 1;
            }
            break;
          case "|":
            if (input.length - pos >= 2 && input[pos + 1] === "}")
              type = "|}", matchLength = 2;
            break;
          default:
            inconclusive = true;
        }
        if (inconclusive) {
          let end;
          if ((this._previousMarker === "@prefix" || this._previousMarker === "PREFIX") && input.charCodeAt(end = skipPrefix(input, pos)) === COLON && end + 1 < input.length && (input[end + 1] === "#" || input[end + 1] === "<" || isWhitespace(input.charCodeAt(end + 1)))) {
            type = "prefix", value = input.slice(pos, end);
            matchLength = end + 1 - pos;
          } else if (this._directive !== null && this._directiveStarts.includes(firstChar) && ((match = execAt(this._directive, input, pos)) || inputFinished && input.length - pos <= this._directiveMaxLength && (match = execAtEnd(this._directive, input, pos))))
            type = match[0].toUpperCase();
          else if (!this._lineMode && (end = skipPrefixedName(input, pos, inputFinished)) >= 0) {
            const colon = input.indexOf(":", pos);
            type = "prefixed", prefix = input.slice(pos, colon);
            value = this._unescape(input.slice(colon + 1, end), localNameEscapeReplacements);
            matchLength = end - pos;
          }
        }
        if (this._previousMarker === "^^") {
          switch (type) {
            case "prefixed":
              type = "type";
              break;
            case "IRI":
              type = "typeIRI";
              break;
            default:
              type = "";
          }
        }
        if (!type) {
          if (inputFinished || !input.startsWith("'''", pos) && !input.startsWith('"""', pos) && /\n|\r/.test(input.slice(pos)))
            return reportSyntaxError(this, input, pos);
          else
            return this._suspend(input, pos, currentLineLength);
        }
        const length = matchLength || match[0].length;
        const start = currentLineLength - (input.length - pos);
        let token;
        if (finalLineLength) {
          token = {
            type,
            value,
            prefix,
            line,
            start,
            end: finalLineLength,
            endLine: this._line,
            tripleQuoted
          };
          callback(null, token);
        } else if (tripleQuoted) {
          token = { type, value, prefix, line, start, end: start + length, tripleQuoted };
          callback(null, token);
        } else
          token = emitToken(type, value, prefix, line, start, lexicalLength || length);
        this.previousToken = token;
        this._previousMarker = type === "literal" && (this._previousMarker === "VERSION" || this._previousMarker === "@version") ? "version" : type;
        pos = Math.min(pos + length, input.length);
        if (finalLineLength)
          currentLineLength = input.length - pos + finalLineLength;
      }
      function emitComment(value, line, start) {
        callback(null, {
          type: "comment",
          value,
          prefix: "",
          line,
          start,
          end: start + value.length + 1
        });
      }
      function emitToken(type, value, prefix, line, start, length) {
        const token = { type, value, prefix, line, start, end: start + length };
        callback(null, token);
        return token;
      }
      function reportSyntaxError(self, input2, pos2) {
        callback(self._syntaxError(execAt(nonWhitespace, input2, pos2)[0]));
      }
    }
    // ### `_suspend` keeps the unconsumed input until more input arrives
    _suspend(input, pos, currentLineLength) {
      this._linePosition = currentLineLength - (input.length - pos);
      return this._input = input.slice(pos);
    }
    // ### `_matchN3Verb` matches an N3 verb unless the input is a longer prefixed name
    _matchN3Verb(input, pos, inputFinished) {
      const verb = execAt(this._n3Verb, input, pos);
      if (!verb)
        return null;
      const next = input[pos + verb[0].length];
      if (next !== "-" && next !== "_" && (next < "0" || next > "9") && next !== "\u1680" && next !== "\uFEFF")
        return verb;
      if (skipPrefixedName(input, pos, true) >= 0)
        return null;
      if (!inputFinished && skipPrefix(input, pos) === input.length)
        return null;
      return verb;
    }
    // ### `_unescape` replaces N3 escape codes by their corresponding characters,
    // allowing only the fixed escape sequences from the given replacement table
    _unescape(item, replacements) {
      let backslash = item.indexOf("\\");
      if (backslash < 0)
        return item;
      let result = "", start = 0;
      while (backslash >= 0 && backslash + 1 < item.length) {
        const escapedChar = item[backslash + 1];
        let end = backslash + 2, replacement;
        if (escapedChar === "u" || escapedChar === "U") {
          end += escapedChar === "u" ? 4 : 8;
          if (end > item.length)
            return null;
          let charCode = 0;
          for (let i = backslash + 2; i < end; i++) {
            let digit = item.charCodeAt(i);
            if (digit >= 48 && digit <= 57)
              digit -= 48;
            else if (digit >= 65 && digit <= 70)
              digit -= 65 - 10;
            else if (digit >= 97 && digit <= 102)
              digit -= 97 - 10;
            else
              return null;
            charCode = charCode * 16 + digit;
          }
          if (!isValidCodePoint(charCode))
            return null;
          replacement = String.fromCodePoint(charCode);
        } else {
          if (!(escapedChar in replacements))
            return null;
          replacement = replacements[escapedChar];
        }
        result += item.slice(start, backslash) + replacement;
        start = end;
        backslash = item.indexOf("\\", start);
      }
      return result + item.slice(start);
    }
    // ### `_parseLiteral` parses a literal at the given position into an unescaped value
    _parseLiteral(input, pos) {
      if (input.length - pos >= 3) {
        const quote = input[pos];
        const openingLength = input[pos + 1] === quote && input[pos + 2] === quote ? 3 : 1;
        let opening = quote;
        if (openingLength === 3)
          opening = quote === '"' ? '"""' : "'''";
        let closingPos = pos + Math.max(this._literalClosingPos, openingLength);
        while ((closingPos = input.indexOf(opening, closingPos)) > pos) {
          let backslashCount = 0;
          while (input[closingPos - backslashCount - 1] === "\\")
            backslashCount++;
          if (backslashCount % 2 === 0) {
            const raw = input.substring(pos + openingLength, closingPos), lines = raw.split(/\r\n|\r|\n/), lineCount = lines.length - 1;
            const matchLength = closingPos - pos + openingLength;
            if (openingLength === 1 && lineCount !== 0 || openingLength === 3 && this._lineMode)
              break;
            this._line += lineCount;
            const finalLineLength = lineCount === 0 ? 0 : lines[lines.length - 1].length + openingLength;
            return {
              value: this._unescape(raw, stringEscapeReplacements),
              matchLength,
              finalLineLength,
              tripleQuoted: openingLength === 3
            };
          }
          closingPos++;
        }
        this._literalClosingPos = input.length - pos - openingLength + 1;
      }
      return { value: "", matchLength: 0, finalLineLength: 0, tripleQuoted: false };
    }
    // ### `_tryTokenizeToEnd` tokenizes as far as possible, reporting failures through the callback
    _tryTokenizeToEnd(callback, inputFinished) {
      let callbackError;
      try {
        this._tokenizeToEnd((error, token) => {
          try {
            return callback(error, token);
          } catch (thrown) {
            throw callbackError = thrown;
          }
        }, inputFinished);
      } catch (error) {
        if (error === callbackError || !(error instanceof RangeError))
          throw error;
        callback(this._syntaxError(null, `Token too long on line ${this._line}.`));
      }
    }
    // ### `_syntaxError` creates a syntax error for the given issue
    _syntaxError(issue, message = `Unexpected "${issue}" on line ${this._line}.`) {
      this._input = null;
      const err = new Error(message);
      err.context = {
        token: void 0,
        line: this._line,
        previousToken: this.previousToken
      };
      return err;
    }
    // ### `_startTokenization` resets the lexer state for a new input
    _startTokenization() {
      this._line = 1;
      this._linePosition = 0;
      this._previousMarker = void 0;
      this.previousToken = void 0;
      this._literalClosingPos = 0;
      this._input = void 0;
      return this._tokenization = {};
    }
    // ### `_tokenizeString` synchronously emits the tokens of a complete string through the callback,
    // so that the caller can consume each token without the lexer collecting them all first
    _tokenizeString(input, callback) {
      this._startTokenization();
      this._input = this._readStartingBom(input);
      this._tryTokenizeToEnd(callback, true);
    }
    // ### Strips off any starting UTF BOM mark.
    _readStartingBom(input) {
      if (input.startsWith("\uFEFF")) {
        this._linePosition = 1;
        return input.slice(1);
      }
      return input;
    }
    // ## Public methods
    // ### `tokenize` starts the transformation of an N3 document into an array of tokens.
    // The input can be a string or a stream.
    // Token ranges use one-based lines and zero-based, end-exclusive UTF-16 columns.
    // Separator whitespace counts towards the next token's start, outside either range.
    // Multiline tokens also have endLine; their end column is relative to that line.
    tokenize(input, callback) {
      const tokenization = this._startTokenization();
      if (typeof input === "string") {
        this._input = this._readStartingBom(input);
        if (typeof callback === "function")
          queueMicrotask(() => {
            if (this._tokenization === tokenization)
              this._tryTokenizeToEnd(callback, true);
          });
        else {
          const tokens = [];
          let error;
          this._tryTokenizeToEnd((e, t) => e ? error = e : tokens.push(t), true);
          if (error) throw error;
          return tokens;
        }
      } else {
        let decoder, retryLength = 0;
        if (typeof input.setEncoding === "function")
          input.setEncoding("utf8");
        input.on("data", (data) => {
          if (this._tokenization === tokenization && this._input !== null && data.length !== 0) {
            if (typeof data !== "string") {
              decoder = decoder || new TextDecoder("utf-8", { ignoreBOM: true });
              if (!(data = decoder.decode(data, { stream: true })))
                return;
            }
            if (typeof this._input === "undefined")
              this._input = this._readStartingBom(data);
            else
              this._input += data;
            if (this._input.length >= retryLength) {
              this._tryTokenizeToEnd(callback, false);
              retryLength = this._input !== null && this._input.length > MIN_RESCAN_LENGTH ? 2 * this._input.length : 0;
            }
          }
        });
        input.on("end", () => {
          if (this._tokenization === tokenization && this._input !== null) {
            const rest = decoder ? decoder.decode() : "";
            if (rest)
              this._input = typeof this._input === "string" ? this._input + rest : rest;
            if (typeof this._input === "string")
              this._tryTokenizeToEnd(callback, true);
          }
        });
        input.on("error", (error) => {
          if (this._tokenization === tokenization)
            callback(error);
        });
      }
    }
  };

  // ../../node_modules/n3/src/N3DataFactory.js
  var { rdf, xsd: xsd2 } = IRIs_default;
  var DEFAULTGRAPH;
  var _blankNodeCounter = 0;
  var EMPTY_IRI_ID = "<>";
  var DataFactory = {
    namedNode,
    blankNode,
    variable,
    literal: literal2,
    defaultGraph,
    quad,
    triple: quad,
    fromTerm,
    fromQuad
  };
  var N3DataFactory_default = DataFactory;
  var Term = class _Term {
    constructor(id) {
      this.id = id;
    }
    // ### The value of this term
    get value() {
      return this.id;
    }
    // ### Returns whether this object represents the same term as the other
    equals(other) {
      if (other instanceof _Term)
        return this.id === other.id && this.termType === other.termType;
      return !!other && this.termType === other.termType && this.value === other.value;
    }
    // ### Implement hashCode for Immutable.js, since we implement `equals`
    // https://immutable-js.com/docs/v4.0.0/ValueObject/#hashCode()
    hashCode() {
      return 0;
    }
    // ### Returns a plain object representation of this term
    toJSON() {
      return {
        termType: this.termType,
        value: this.value
      };
    }
  };
  var NamedNode2 = class extends Term {
    // ### Creates a named node
    /**
     * @deprecated Create named nodes through a data factory instead
     * (`DataFactory.namedNode(iri)`), so that term validation can be applied;
     * the constructor assumes an already-validated IRI.
     */
    constructor(iri) {
      if (iri !== "")
        super(iri);
      else {
        super(EMPTY_IRI_ID);
        Object.defineProperty(this, "value", { value: "" });
      }
    }
    // ### The term type of this term
    get termType() {
      return "NamedNode";
    }
  };
  var Literal = class _Literal extends Term {
    // ### Creates a literal
    /**
     * @deprecated Create literals through a data factory instead
     * (`DataFactory.literal(value, languageOrDatatype)`), so that term
     * validation can be applied; the constructor takes the internal
     * id representation and assumes it is already valid.
     */
    constructor(id) {
      super(id);
    }
    // ### The term type of this term
    get termType() {
      return "Literal";
    }
    // ### The text value of this literal
    get value() {
      return this.id.substring(1, this.id.lastIndexOf('"'));
    }
    // ### The language of this literal
    get language() {
      const id = this.id;
      let atPos = id.lastIndexOf('"') + 1;
      const dirPos = id.lastIndexOf("--");
      return atPos < id.length && id[atPos++] === "@" ? (dirPos > atPos ? id.substr(0, dirPos) : id).substr(atPos).toLowerCase() : "";
    }
    // ### The direction of this literal
    get direction() {
      const id = this.id;
      const endPos = id.lastIndexOf('"');
      const dirPos = id[endPos + 1] === "@" ? id.lastIndexOf("--") : -1;
      return dirPos > endPos && dirPos + 2 < id.length ? id.substr(dirPos + 2).toLowerCase() : "";
    }
    // ### The datatype IRI of this literal
    get datatype() {
      return new NamedNode2(this.datatypeString);
    }
    // ### The datatype string of this literal
    get datatypeString() {
      const id = this.id, dtPos = id.lastIndexOf('"') + 1;
      const char = dtPos < id.length ? id[dtPos] : "";
      return char === "^" ? id.substr(dtPos + 2) : (
        // If "@" follows, return rdf:langString or rdf:dirLangString; xsd:string otherwise
        char !== "@" ? xsd2.string : id.indexOf("--", dtPos) > 0 ? rdf.dirLangString : rdf.langString
      );
    }
    // ### Returns whether this object represents the same term as the other
    equals(other) {
      if (other instanceof _Literal)
        return this.id === other.id;
      return !!other && !!other.datatype && this.termType === other.termType && this.value === other.value && this.language === other.language && (this.direction === other.direction || this.direction === "" && !other.direction) && this.datatype.value === other.datatype.value;
    }
    toJSON() {
      return {
        termType: this.termType,
        value: this.value,
        language: this.language,
        direction: this.direction,
        datatype: { termType: "NamedNode", value: this.datatypeString }
      };
    }
  };
  var BlankNode2 = class extends Term {
    // ### Creates a blank node
    /**
     * @deprecated Create blank nodes through a data factory instead
     * (`DataFactory.blankNode(name)`), so that term validation can be applied;
     * the constructor assumes an already-validated name.
     */
    constructor(name) {
      super(`_:${name}`);
    }
    // ### The term type of this term
    get termType() {
      return "BlankNode";
    }
    // ### The name of this blank node
    get value() {
      return this.id.substr(2);
    }
  };
  var Variable = class extends Term {
    // ### Creates a variable
    /**
     * @deprecated Create variables through a data factory instead
     * (`DataFactory.variable(name)`), so that term validation can be applied;
     * the constructor assumes an already-validated name.
     */
    constructor(name) {
      super(`?${name}`);
    }
    // ### The term type of this term
    get termType() {
      return "Variable";
    }
    // ### The name of this variable
    get value() {
      return this.id.substr(1);
    }
  };
  var DefaultGraph = class extends Term {
    // ### Creates the default graph
    /**
     * @deprecated Obtain the default graph through a data factory instead
     * (`DataFactory.defaultGraph()`).
     */
    constructor() {
      super("");
      return DEFAULTGRAPH || this;
    }
    // ### The term type of this term
    get termType() {
      return "DefaultGraph";
    }
    // ### Returns whether this object represents the same term as the other
    equals(other) {
      return this === other || !!other && this.termType === other.termType;
    }
  };
  DEFAULTGRAPH = new DefaultGraph();
  var Quad = class extends Term {
    // ### Creates a quad
    /**
     * @deprecated Create quads through a data factory instead
     * (`DataFactory.quad(subject, predicate, object, graph)`), so that term
     * validation can be applied; the constructor assumes already-validated terms.
     */
    constructor(subject, predicate, object, graph) {
      super("");
      this._subject = subject;
      this._predicate = predicate;
      this._object = object;
      this._graph = graph || DEFAULTGRAPH;
    }
    // ### The term type of this term
    get termType() {
      return "Quad";
    }
    get subject() {
      return this._subject;
    }
    get predicate() {
      return this._predicate;
    }
    get object() {
      return this._object;
    }
    get graph() {
      return this._graph;
    }
    // ### Returns a plain object representation of this quad
    toJSON() {
      return {
        termType: this.termType,
        subject: this._subject.toJSON(),
        predicate: this._predicate.toJSON(),
        object: this._object.toJSON(),
        graph: this._graph.toJSON()
      };
    }
    // ### Returns whether this object represents the same quad as the other
    equals(other) {
      return !!other && this._subject.equals(other.subject) && this._predicate.equals(other.predicate) && this._object.equals(other.object) && this._graph.equals(other.graph);
    }
  };
  function namedNode(iri) {
    return new NamedNode2(iri);
  }
  function blankNode(name) {
    return new BlankNode2(name || `n3-${_blankNodeCounter++}`);
  }
  function literal2(value, languageOrDataType) {
    if (typeof languageOrDataType === "string")
      return new Literal(`"${value}"@${languageOrDataType.toLowerCase()}`);
    if (languageOrDataType !== void 0 && !("termType" in languageOrDataType)) {
      return new Literal(`"${value}"@${languageOrDataType.language.toLowerCase()}${languageOrDataType.direction ? `--${languageOrDataType.direction.toLowerCase()}` : ""}`);
    }
    let datatype = languageOrDataType ? languageOrDataType.value : "";
    if (datatype === "") {
      if (typeof value === "boolean")
        datatype = xsd2.boolean;
      else if (typeof value === "number") {
        if (Number.isFinite(value))
          datatype = Number.isInteger(value) && Math.abs(value) < 1e21 ? xsd2.integer : xsd2.double;
        else {
          datatype = xsd2.double;
          if (!Number.isNaN(value))
            value = value > 0 ? "INF" : "-INF";
        }
      } else if (typeof value === "bigint")
        datatype = xsd2.integer;
      else if (value instanceof Date && !Number.isNaN(value.getTime())) {
        datatype = xsd2.dateTime;
        value = value.toISOString();
      }
    }
    return datatype === "" || datatype === xsd2.string ? new Literal(`"${value}"`) : new Literal(`"${value}"^^${datatype}`);
  }
  function variable(name) {
    return new Variable(name);
  }
  function defaultGraph() {
    return DEFAULTGRAPH;
  }
  function quad(subject, predicate, object, graph) {
    return new Quad(subject, predicate, object, graph);
  }
  function fromTerm(term) {
    if (term instanceof Term)
      return term;
    switch (term.termType) {
      case "NamedNode":
        return namedNode(term.value);
      case "BlankNode":
        return blankNode(term.value);
      case "Variable":
        return variable(term.value);
      case "DefaultGraph":
        return DEFAULTGRAPH;
      case "Literal":
        return literal2(term.value, !term.language ? term.datatype : term.direction ? { language: term.language, direction: term.direction } : term.language);
      case "Quad":
        return fromQuad(term);
      default:
        throw new Error(`Unexpected termType: ${term.termType}`);
    }
  }
  function fromQuad(inQuad) {
    if (inQuad instanceof Quad)
      return inQuad;
    if (inQuad.termType !== "Quad")
      throw new Error(`Unexpected termType: ${inQuad.termType}`);
    return quad(fromTerm(inQuad.subject), fromTerm(inQuad.predicate), fromTerm(inQuad.object), fromTerm(inQuad.graph));
  }

  // ../../node_modules/n3/src/N3Parser.js
  var blankNodePrefix = 0;
  var dotSegments = /(^|\/)\.\.?($|[/#?])/;
  var pathDotSegments = /^[^?#]*(?:^|\/)\.\.?(?:$|[/#?])/;
  var N3Parser = class _N3Parser {
    constructor(options) {
      this._contextStack = [];
      this._graph = null;
      options = options || {};
      this._setBase(options.baseIRI);
      options.factory && initDataFactory(this, options.factory);
      const format = typeof options.format === "string" ? options.format.match(/(?:^|\W)(\w*)$/)[1].toLowerCase() : "", isTurtle = /turtle/.test(format), isTriG = /trig/.test(format), isNTriples = /triple/.test(format), isNQuads = /quad/.test(format), isN3 = this._n3Mode = /n3/.test(format), isLineMode = isNTriples || isNQuads;
      this._emitCurrent = this._emit;
      if (isN3) {
        this._createQuad = this._createQuadInDirection;
        this._emit = this._emitInDirection;
        this._emitCurrent = this._emitCurrentInDirection;
      }
      if (!(this._supportsNamedGraphs = !(isTurtle || isN3)))
        this._readPredicateOrNamedGraph = this._readPredicate;
      this._supportsQuads = !(isTurtle || isTriG || isNTriples || isN3);
      this._isImpliedBy = options.isImpliedBy;
      this._implicitEmptyPrefix = !!options.implicitEmptyPrefix;
      this._emptyFormulaAsTrue = !!options.emptyFormulaAsTrue;
      if (isLineMode)
        this._resolveRelativeIRI = (iri) => {
          return null;
        };
      this._blankNodePrefix = typeof options.blankNodePrefix !== "string" ? "" : options.blankNodePrefix.replace(/^(?!_:)/, "_:");
      this._directives = null;
      if (options.directives) {
        this._directives = /* @__PURE__ */ Object.create(null);
        for (const name of options.directives)
          this._directives[`@${name.toLowerCase()}`] = this._directives[name.toUpperCase()] = name;
      }
      this._lexer = options.lexer || new N3Lexer({
        lineMode: isLineMode,
        n3: isN3,
        isImpliedBy: this._isImpliedBy,
        directives: options.directives
      });
      this._explicitQuantifiers = !!options.explicitQuantifiers;
      this._formulaScopedBlankNodes = !!options.formulaScopedBlankNodes;
      this._parseUnsupportedVersions = !!options.parseUnsupportedVersions;
      this._version = options.version;
      const maxTripleTermDepth = options.maxTripleTermDepth;
      this._maxTripleTermDepth = maxTripleTermDepth === Infinity || Number.isInteger(maxTripleTermDepth) && maxTripleTermDepth >= 0 ? maxTripleTermDepth : 1024;
    }
    // ## Static class methods
    // ### `_resetBlankNodePrefix` restarts blank node prefix identification
    static _resetBlankNodePrefix() {
      blankNodePrefix = 0;
    }
    // ## Private methods
    // ### `_setBase` sets the base IRI to resolve relative IRIs
    _setBase(baseIRI) {
      if (!baseIRI) {
        this._base = "";
        this._basePath = "";
        this._basePathHasDotSegments = false;
      } else {
        const fragmentPos = baseIRI.indexOf("#");
        if (fragmentPos >= 0)
          baseIRI = baseIRI.substr(0, fragmentPos);
        this._base = baseIRI;
        const queryPos = baseIRI.indexOf("?");
        const path = queryPos < 0 ? baseIRI : baseIRI.substr(0, queryPos);
        this._basePath = baseIRI.indexOf("/") < 0 ? baseIRI : path.substr(0, path.lastIndexOf("/") + 1);
        const base = baseIRI;
        baseIRI = baseIRI.match(/^(?:([a-z][a-z0-9+.-]*:))?(\/\/[^\/?#]*)?/i);
        this._baseRoot = baseIRI[0];
        this._baseScheme = baseIRI[1];
        if (baseIRI[2] !== void 0 && (base.length === this._baseRoot.length || base[this._baseRoot.length] === "?"))
          this._basePath = `${this._baseRoot}/`;
        this._basePathHasDotSegments = dotSegments.test(this._basePath);
      }
    }
    // ### `_enterTripleTerm` stores the current parsing context when entering a triple term,
    // failing if triple terms nest deeper than the maximum depth
    _enterTripleTerm(type, subject, predicate, token) {
      if (this._tripleTermDepth >= this._maxTripleTermDepth) {
        this._error(`Triple terms nested deeper than ${this._maxTripleTermDepth} level${this._maxTripleTermDepth === 1 ? "" : "s"}`, token);
        return false;
      }
      this._tripleTermDepth++;
      this._saveContext(type, this._graph, subject, predicate, null);
      this._graph = null;
      return true;
    }
    // ### `_saveContext` stores the current parsing context
    // when entering a new scope (list, blank node, formula)
    _saveContext(type, graph, subject, predicate, object) {
      if (!this._n3Mode) {
        this._contextStack.push({ type, subject, predicate, object, graph });
        return;
      }
      const context = {
        type,
        subject,
        predicate,
        object,
        graph,
        inverse: this._inversePredicate,
        expectOf: this._expectOf,
        blankPrefix: this._prefixes._,
        prefixChanges: this._prefixChanges,
        quantifiedChanges: this._quantifiedChanges,
        emptyFormula: this._emptyFormula
      };
      if (type === "formula") {
        context.base = [
          this._base,
          this._basePath,
          this._baseRoot,
          this._baseScheme,
          this._basePathHasDotSegments
        ];
        this._prefixChanges = [];
      }
      this._contextStack.push(context);
      this._inversePredicate = false;
      this._expectOf = false;
      if (!this._formulaScopedBlankNodes || type === "formula") {
        this._prefixes._ = this._graph ? `${this._graph.value}.` : ".";
        this._quantifiedChanges = [];
      }
      if (type === "formula") {
        this._subject = null;
        this._emptyFormula = true;
      }
    }
    // ### `_restoreContext` restores the parent context
    // when leaving a scope (list, blank node, formula)
    _restoreContext(type, token) {
      const context = this._contextStack.pop();
      if (!context || context.type !== type)
        return this._error(`Unexpected ${token.type}`, token);
      this._subject = context.subject;
      this._predicate = context.predicate;
      this._object = context.object;
      this._graph = context.graph;
      if (this._n3Mode) {
        this._inversePredicate = context.inverse;
        this._expectOf = context.expectOf;
        if (type === "formula")
          [
            this._base,
            this._basePath,
            this._baseRoot,
            this._baseScheme,
            this._basePathHasDotSegments
          ] = context.base;
        if (this._prefixChanges !== context.prefixChanges) {
          undoChanges(this._prefixes, this._prefixChanges);
          this._prefixChanges = context.prefixChanges;
        }
        this._prefixes._ = context.blankPrefix;
        if (this._quantifiedChanges !== context.quantifiedChanges) {
          undoChanges(this._quantified, this._quantifiedChanges);
          this._quantifiedChanges = context.quantifiedChanges;
        }
        this._emptyFormula = context.emptyFormula;
      }
    }
    // ### `_readBeforeTopContext` is called once only at the start of parsing.
    _readBeforeTopContext(token) {
      if (this._version && !this._isValidVersion(this._version))
        return this._error(`Detected unsupported version as media type parameter: "${this._version}"`, token);
      return this._readInTopContext(token);
    }
    // ### `_readInTopContext` reads a token when in the top context
    _readInTopContext(token) {
      switch (token.type) {
        // If an EOF token arrives in the top context, signal that we're done
        case "eof":
          if (this._graph !== null)
            return this._error("Unclosed graph", token);
          delete this._prefixes._;
          return this._callback(null, null, this._prefixes);
        // It could be a prefix declaration
        case "PREFIX":
          this._sparqlStyle = true;
        case "@prefix":
          return this._readPrefix;
        // It could be a base declaration
        case "BASE":
          this._sparqlStyle = true;
        case "@base":
          return this._readBaseIRI;
        // It could be a version declaration
        case "VERSION":
          this._sparqlStyle = true;
        case "@version":
          return this._readVersion;
        // It could be a graph
        case "{":
          if (this._supportsNamedGraphs) {
            this._graph = "";
            this._subject = null;
            return this._readSubject;
          }
        case "GRAPH":
          if (this._supportsNamedGraphs)
            return this._readNamedGraphLabel;
        // Otherwise, the next token must be a subject, unless it is an additional directive
        default:
          if (this._directives !== null && token.type in this._directives && this._graph === null) {
            this._sparqlStyle = token.type[0] !== "@";
            this._directiveCallback(this._directives[token.type]);
            return this._readDeclarationPunctuation;
          }
          return this._readSubject(token);
      }
    }
    // ### `_readInFormulaContext` reads a token at the statement level of a formula
    _readInFormulaContext(token) {
      switch (token.type) {
        case "PREFIX":
          this._sparqlStyle = true;
        case "@prefix":
          return this._readPrefix;
        case "BASE":
          this._sparqlStyle = true;
        case "@base":
          return this._readBaseIRI;
        default:
          return this._readSubject(token);
      }
    }
    // ### `_getStatementReader` returns the reader for the current statement scope
    _getStatementReader() {
      const context = this._contextStack[this._contextStack.length - 1];
      return context && context.type === "formula" ? this._readInFormulaContext : this._readInTopContext;
    }
    // ### `_readEntity` reads an IRI, prefixed name, blank node, or variable
    _readEntity(token, quantifier) {
      let value;
      switch (token.type) {
        // Read a relative or absolute IRI
        case "IRI":
        case "typeIRI":
          const iri = this._resolveIRI(token.value);
          if (iri === null)
            return this._error("Invalid IRI", token);
          value = this._factory.namedNode(iri);
          break;
        // Read a prefixed name
        case "type":
        case "prefixed":
          const prefix = this._prefixes[token.prefix];
          if (prefix === void 0)
            return this._error(`Undefined prefix "${token.prefix}:"`, token);
          value = this._factory.namedNode(prefix + token.value);
          break;
        // Read a blank node
        case "blank":
          value = this._factory.blankNode(this._prefixes[token.prefix] + token.value);
          break;
        // Read a variable
        case "var":
          value = this._factory.variable(token.value.substr(1));
          break;
        // Everything else is not an entity
        default:
          return this._error(`Expected entity but got ${token.type}`, token);
      }
      if (!quantifier && this._n3Mode && value.id in this._quantified)
        value = this._quantified[value.id];
      return value;
    }
    // ### `_readList` starts reading a list in the subject, predicate, or object position
    _readList(token, subject, predicate, object) {
      const stack = this._contextStack, parent = stack.length && stack[stack.length - 1];
      if (parent.type === "<<") {
        return this._error("Unexpected list in reified triple", token);
      }
      this._saveContext("list", this._graph, subject, predicate, object);
      this._subject = null;
      return this._readListItem;
    }
    // ### `_readSubject` reads a quad's subject
    _readSubject(token) {
      this._predicate = null;
      if (token.type !== "}")
        this._emptyFormula = false;
      switch (token.type) {
        case "[":
          this._saveContext(
            "blank",
            this._graph,
            this._subject = this._factory.blankNode(),
            null,
            null
          );
          return this._readBlankNodeHead;
        case "(":
          return this._readList(token, this.RDF_NIL, null, null);
        case "{":
          if (!this._n3Mode)
            return this._error("Unexpected graph", token);
          this._saveContext(
            "formula",
            this._graph,
            this._graph = this._factory.blankNode(),
            null,
            null
          );
          return this._readInFormulaContext;
        case "}":
          return this._readPunctuation(token);
        case "@forSome":
          if (!this._n3Mode)
            return this._error('Unexpected "@forSome"', token);
          this._subject = null;
          this._predicate = this.N3_FORSOME;
          this._quantifier = "blankNode";
          return this._readQuantifierList;
        case "@forAll":
          if (!this._n3Mode)
            return this._error('Unexpected "@forAll"', token);
          this._subject = null;
          this._predicate = this.N3_FORALL;
          this._quantifier = "variable";
          return this._readQuantifierList;
        case "literal":
          if (!this._n3Mode)
            return this._error("Unexpected literal", token);
          if (token.prefix.length === 0) {
            this._literalValue = token.value;
            return this._completeSubjectLiteral;
          } else {
            this._subject = this._factory.literal(token.value, this._factory.namedNode(token.prefix));
            return this._getPathReader(this._readPredicateOrNamedGraph);
          }
        case "<<(":
          if (!this._n3Mode)
            return this._error("Disallowed triple term as subject", token);
          return this._enterTripleTerm("<<(", null, null, token) && this._readSubject;
        case "<<":
          return this._enterTripleTerm("<<", null, null, token) && this._readSubject;
        default:
          if ((this._subject = this._readEntity(token)) === void 0)
            return;
          if (this._n3Mode)
            return this._getPathReader(this._readPredicateOrNamedGraph);
      }
      return this._readPredicateOrNamedGraph;
    }
    // ### `_readPredicate` reads a quad's predicate
    _readPredicate(token) {
      const type = token.type;
      let pathable = false;
      switch (type) {
        case "inverse":
          this._inversePredicate = true;
        case "abbreviation":
          this._predicate = this.ABBREVIATIONS[token.value];
          break;
        case "has":
          return this._readPredicateAfterVerb;
        case "is":
          this._inversePredicate = true;
          this._expectOf = true;
          return this._readPredicateAfterVerb;
        case "inversePredicate":
          this._inversePredicate = true;
          return this._readPredicateAfterVerb;
        case "|}":
          this._subject = null;
          return this._readAnnotationBlockPunctuation(token);
        case ".":
        case "]":
        case "}":
          if (this._predicate === null && !this._n3Mode)
            return this._error(`Unexpected ${type}`, token);
          this._subject = null;
          return type === "]" ? this._readBlankNodeTail(token) : this._readPunctuation(token);
        case ";":
          return this._predicate !== null ? this._readPredicate : this._error("Expected predicate but got ;", token);
        case "literal":
          if (!this._n3Mode)
            return this._error("Unexpected literal", token);
          if (token.prefix.length === 0) {
            this._literalValue = token.value;
            return this._completePredicateLiteral;
          } else
            this._predicate = this._factory.literal(token.value, this._factory.namedNode(token.prefix));
          pathable = true;
          break;
        case "(":
          return this._n3Mode ? this._readList(token, this._subject, this.RDF_NIL, null) : this._error(`Expected entity but got ${type}`, token);
        case "[":
          if (this._n3Mode) {
            this._saveContext(
              "blank",
              this._graph,
              this._subject,
              this._subject = this._factory.blankNode(),
              null
            );
            return this._readBlankNodeHead;
          }
          return this._error("Disallowed blank node as predicate", token);
        case "{":
          if (this._n3Mode) {
            this._saveContext(
              "formula",
              this._graph,
              this._subject,
              this._graph = this._factory.blankNode(),
              null
            );
            return this._readSubject;
          }
          return this._readEntity(token);
        case "blank":
          if (!this._n3Mode)
            return this._error("Disallowed blank node as predicate", token);
        default:
          if ((this._predicate = this._readEntity(token)) === void 0)
            return;
          pathable = this._n3Mode;
      }
      this._validAnnotation = true;
      return pathable ? this._getPathReader(this._readObject, "predicate") : this._readObject;
    }
    // ### `_readPredicateAfterVerb` reads the predicate following `has` or `is`
    _readPredicateAfterVerb(token) {
      if (token.type === "has" || token.type === "is" || token.type === "of" || token.type === "inversePredicate")
        return this._error(`Expected expression but got ${token.type}`, token);
      return this._readPredicate(token);
    }
    // ### `_readObject` reads a quad's object
    _readObject(token) {
      if (this._expectOf) {
        if (token.type !== "of")
          return this._error(`Expected of but got ${token.type}`, token);
        this._expectOf = false;
        return this._readObject;
      }
      switch (token.type) {
        case "literal":
          if (token.prefix.length === 0) {
            this._literalValue = token.value;
            return this._readDataTypeOrLang;
          } else {
            this._object = this._factory.literal(token.value, this._factory.namedNode(token.prefix));
            if (this._n3Mode)
              return this._getPathReader(this._getContextEndReader());
          }
          break;
        case "[":
          this._saveContext(
            "blank",
            this._graph,
            this._subject,
            this._predicate,
            this._subject = this._factory.blankNode()
          );
          return this._readBlankNodeHead;
        case "(":
          return this._readList(token, this._subject, this._predicate, this.RDF_NIL);
        case "{":
          if (!this._n3Mode)
            return this._error("Unexpected graph", token);
          this._saveContext(
            "formula",
            this._graph,
            this._subject,
            this._predicate,
            this._graph = this._factory.blankNode()
          );
          return this._readInFormulaContext;
        case "<<(":
          return this._enterTripleTerm("<<(", this._subject, this._predicate, token) && this._readSubject;
        case "<<":
          return this._enterTripleTerm("<<", this._subject, this._predicate, token) && this._readSubject;
        default:
          if ((this._object = this._readEntity(token)) === void 0)
            return;
          if (this._n3Mode)
            return this._getPathReader(this._getContextEndReader());
      }
      return this._getContextEndReader();
    }
    // ### `_readPredicateOrNamedGraph` reads a quad's predicate, or a named graph
    _readPredicateOrNamedGraph(token) {
      return token.type === "{" ? this._readGraph(token) : this._readPredicate(token);
    }
    // ### `_readGraph` reads a graph
    _readGraph(token) {
      if (token.type !== "{")
        return this._error(`Expected graph but got ${token.type}`, token);
      this._graph = this._subject, this._subject = null;
      return this._readSubject;
    }
    // ### `_readBlankNodeHead` reads the head of a blank node
    _readBlankNodeHead(token) {
      if (token.type === "]") {
        this._subject = null;
        return this._readBlankNodeTail(token);
      } else {
        const stack = this._contextStack, parentParent = stack.length > 1 && stack[stack.length - 2];
        if (parentParent.type === "<<") {
          return this._error("Unexpected compound blank node expression in reified triple", token);
        }
        if (token.type === "id")
          return this._readIriPropertyListId;
        this._predicate = null;
        return this._readPredicate(token);
      }
    }
    // ### `_readIriPropertyListId` replaces a property list's blank node with its IRI
    _readIriPropertyListId(token) {
      const iri = this._readEntity(token);
      if (iri === void 0)
        return;
      if (iri.termType !== "NamedNode")
        return this._error(`Expected IRI after id but got ${token.type}`, token);
      const placeholder = this._subject;
      this._subject = iri;
      const context = this._contextStack[this._contextStack.length - 1];
      if (context.subject === placeholder)
        context.subject = iri;
      if (context.predicate === placeholder)
        context.predicate = iri;
      if (context.object === placeholder)
        context.object = iri;
      this._predicate = null;
      return this._readIriPropertyListPredicate;
    }
    // ### `_readIriPropertyListPredicate` requires properties after an IRI property list ID
    _readIriPropertyListPredicate(token) {
      if (token.type === ";" || token.type === "]" || token.type === "." || token.type === "}")
        return this._error(`Expected predicate but got ${token.type}`, token);
      return this._readPredicate(token);
    }
    // ### `_readBlankNodeTail` reads the end of a blank node
    _readBlankNodeTail(token) {
      if (token.type !== "]")
        return this._readBlankNodePunctuation(token);
      if (this._subject !== null)
        this._emitCurrent(this._subject, this._predicate, this._object, this._graph);
      const empty = this._predicate === null;
      this._restoreContext("blank", token);
      if (this._object !== null)
        return this._getContextEndReader();
      else if (this._predicate !== null)
        return this._getPathReader(this._readObject, "predicate");
      else
        return empty ? this._readPredicateOrNamedGraph : this._readPredicateAfterBlank;
    }
    // ### `_readPredicateAfterBlank` reads a predicate after an anonymous blank node
    _readPredicateAfterBlank(token) {
      switch (token.type) {
        case ".":
        case "}":
          this._subject = null;
          return this._readPunctuation(token);
        default:
          return this._readPredicate(token);
      }
    }
    // ### `_readListItem` reads items from a list
    _readListItem(token) {
      let item = null, list = null, next = this._readListItem;
      const previousList = this._subject, stack = this._contextStack, parent = stack[stack.length - 1];
      switch (token.type) {
        case "[":
          this._saveContext(
            "blank",
            this._graph,
            list = this._factory.blankNode(),
            this.RDF_FIRST,
            this._subject = item = this._factory.blankNode()
          );
          next = this._readBlankNodeHead;
          break;
        case "(":
          this._saveContext(
            "list",
            this._graph,
            list = this._factory.blankNode(),
            this.RDF_FIRST,
            this.RDF_NIL
          );
          this._subject = null;
          break;
        case ")":
          this._restoreContext("list", token);
          if (stack.length !== 0 && stack[stack.length - 1].type === "list") {
            if (this._n3Mode) {
              if (previousList !== null)
                this._emit(previousList, this.RDF_REST, this.RDF_NIL, this._graph);
              this._saveContext("item", this._graph, this._subject, this._predicate, this._object);
              this._subject = this._object, this._predicate = null;
              return this._getPathReader(this._readListItem);
            }
            this._emit(this._subject, this._predicate, this._object, this._graph);
          }
          if (this._predicate === null) {
            next = this._n3Mode ? this._getPathReader(this._readPredicate) : this._readPredicate;
            if (this._subject === this.RDF_NIL)
              return next;
          } else if (this._object === null) {
            next = this._getPathReader(this._readObject, "predicate");
            if (this._predicate === this.RDF_NIL)
              return next;
          } else {
            next = this._getContextEndReader();
            if (this._n3Mode)
              next = this._getPathReader(next);
            if (this._object === this.RDF_NIL)
              return next;
          }
          list = this.RDF_NIL;
          break;
        case "literal":
          if (token.prefix.length === 0) {
            this._literalValue = token.value;
            next = this._readListItemDataTypeOrLang;
          } else {
            item = this._factory.literal(token.value, this._factory.namedNode(token.prefix));
            next = this._getContextEndReader();
          }
          break;
        case "{":
          if (!this._n3Mode)
            return this._error("Unexpected graph", token);
          list = this._factory.blankNode();
          item = this._factory.blankNode();
          if (previousList === null) {
            if (parent.predicate === null)
              parent.subject = list;
            else
              parent.object = list;
          } else {
            this._emit(previousList, this.RDF_REST, list, this._graph);
          }
          this._emit(list, this.RDF_FIRST, item, this._graph);
          this._saveContext(
            "formula",
            this._graph,
            list,
            this.RDF_FIRST,
            this._graph = item
          );
          this._subject = null;
          return this._readInFormulaContext;
        case "<<(":
        case "<<":
          if (!this._enterTripleTerm(token.type, null, null, token))
            return;
          next = this._readSubject;
          break;
        default:
          if ((item = this._readEntity(token)) === void 0)
            return;
      }
      if (list === null)
        this._subject = list = this._factory.blankNode();
      if (token.type === "<<" || token.type === "<<(")
        stack[stack.length - 1].subject = this._subject;
      if (previousList === null) {
        if (parent.predicate === null)
          parent.subject = list;
        else if (parent.object === null)
          parent.predicate = list;
        else
          parent.object = list;
      } else {
        this._emit(previousList, this.RDF_REST, list, this._graph);
      }
      if (item !== null) {
        if (this._n3Mode && (token.type === "IRI" || token.type === "prefixed" || token.type === "var" || token.type === "blank" || token.type === "literal")) {
          this._saveContext("item", this._graph, list, this.RDF_FIRST, item);
          this._subject = item, this._predicate = null;
          return this._getPathReader(this._readListItem);
        }
        this._emit(list, this.RDF_FIRST, item, this._graph);
      }
      return next;
    }
    // ### `_readDataTypeOrLang` reads an _optional_ datatype or language
    _readDataTypeOrLang(token) {
      return this._completeObjectLiteral(token, false);
    }
    // ### `_readListItemDataTypeOrLang` reads an _optional_ datatype or language in a list
    _readListItemDataTypeOrLang(token) {
      return this._completeObjectLiteral(token, true);
    }
    // ### `_completeLiteral` completes a literal with an optional datatype or language
    // Defers possible direction tags without allocating bound callbacks.
    _completeLiteral(token, component2) {
      let literal3, readCb = false;
      switch (token.type) {
        // Create a datatyped literal
        case "type":
        case "typeIRI":
          const datatype = this._readEntity(token);
          if (datatype === void 0) return;
          if (datatype.value === IRIs_default.rdf.langString || datatype.value === IRIs_default.rdf.dirLangString) {
            return this._error("Detected illegal (directional) languaged-tagged string with explicit datatype", token);
          }
          literal3 = this._factory.literal(this._literalValue, datatype);
          token = null;
          break;
        // Create a language-tagged string
        case "langcode":
          if (token.value.split("-").some((t) => t.length > 8))
            return this._error("Detected language tag with subtag longer than 8 characters", token);
          literal3 = this._factory.literal(this._literalValue, token.value);
          this._literalLanguage = token.value;
          token = null;
          this._literalComponent = component2;
          readCb = true;
          break;
        // Create a simple string literal by default
        default:
          literal3 = this._factory.literal(this._literalValue);
      }
      return { token, literal: literal3, readCb };
    }
    // ### `_readDirCode` reads an optional directional language tag
    _readDirCode(token) {
      const component2 = this._literalComponent, listItem = this._literalListItem;
      if (token.type === "dircode") {
        const term = this._factory.literal(this._literalValue, { language: this._literalLanguage, direction: token.value });
        if (component2 === "subject")
          this._subject = term;
        else if (component2 === "predicate")
          this._predicate = term;
        else
          this._object = term;
        this._literalLanguage = void 0;
        token = null;
      }
      if (component2 === "subject" || component2 === "predicate") {
        const next = component2 === "subject" ? this._readPredicateOrNamedGraph : this._readObject;
        const reader = this._getPathEndReader(token, next, component2);
        return reader || next.call(this, token);
      }
      return this._completeObjectLiteralPost(token, listItem);
    }
    // Completes a literal in subject or predicate position
    _completeTermLiteral(token, component2) {
      const completed = this._completeLiteral(token, component2);
      if (!completed)
        return;
      let next;
      if (component2 === "subject") {
        this._subject = completed.literal;
        next = this._readPredicateOrNamedGraph;
      } else {
        this._predicate = completed.literal;
        this._validAnnotation = true;
        next = this._readObject;
      }
      if (completed.readCb) {
        this._literalListItem = false;
        return this._readDirCode;
      }
      const reader = this._getPathEndReader(completed.token, next, component2);
      if (reader)
        return reader;
      return next.call(this, completed.token);
    }
    // Completes a literal in subject position
    _completeSubjectLiteral(token) {
      return this._completeTermLiteral(token, "subject");
    }
    // Completes a literal in predicate position
    _completePredicateLiteral(token) {
      return this._completeTermLiteral(token, "predicate");
    }
    // Completes a literal in object position
    _completeObjectLiteral(token, listItem) {
      const completed = this._completeLiteral(token, "object");
      if (!completed)
        return;
      this._object = completed.literal;
      if (completed.readCb) {
        this._literalListItem = listItem;
        return this._readDirCode;
      }
      return this._completeObjectLiteralPost(completed.token, listItem);
    }
    _completeObjectLiteralPost(token, listItem) {
      if (this._n3Mode && (token === null || token.type === "!" || token.type === "^")) {
        if (listItem) {
          this._saveContext("item", this._graph, this._subject, this.RDF_FIRST, this._object);
          this._subject = this._object, this._predicate = null;
          return this._getPathEndReader(token, this._readListItem);
        }
        return this._getPathEndReader(token, this._getContextEndReader());
      }
      if (listItem)
        this._emit(this._subject, this.RDF_FIRST, this._object, this._graph);
      if (token === null)
        return this._getContextEndReader();
      else {
        this._readCallback = this._getContextEndReader();
        return this._readCallback(token);
      }
    }
    // ### `_readFormulaTail` reads the end of a formula
    _readFormulaTail(token) {
      if (token.type !== "}")
        return this._readPunctuation(token);
      if (this._subject !== null)
        this._emitCurrent(this._subject, this._predicate, this._object, this._graph);
      const formula2 = this._graph, empty = this._emptyFormula;
      this._restoreContext("formula", token);
      if (empty && this._emptyFormulaAsTrue) {
        if (this._subject === formula2)
          this._subject = this.N3_TRUE;
        else if (this._predicate === formula2)
          this._predicate = this.N3_TRUE;
        else
          this._object = this.N3_TRUE;
      }
      if (this._object !== null)
        return this._getPathReader(this._getContextEndReader(), "object");
      if (this._predicate !== null)
        return this._getPathReader(this._readObject, "predicate");
      return this._getPathReader(this._readPredicate, "subject");
    }
    // ### `_readPunctuation` reads punctuation between quads or quad parts
    _readPunctuation(token) {
      let next, graph = this._graph;
      const subject = this._subject, inversePredicate = this._inversePredicate;
      switch (token.type) {
        // A closing brace ends a graph
        case "}":
          if (this._graph === null)
            return this._error("Unexpected graph closing", token);
          if (this._n3Mode)
            return this._readFormulaTail(token);
          this._graph = null;
        // A dot just ends the statement, without sharing anything with the next
        case ".":
          this._subject = null;
          this._tripleTerm = null;
          next = this._getStatementReader();
          if (inversePredicate) this._inversePredicate = false;
          break;
        // Semicolon means the subject is shared; predicate and object are different
        case ";":
          if (inversePredicate) this._inversePredicate = false;
          next = this._readPredicate;
          break;
        // Comma means both the subject and predicate are shared; the object is different
        case ",":
          next = this._readObject;
          break;
        // A reifier or annotation block annotates the triple just read
        case "~":
        case "{|":
          return this._readAnnotationStart(token);
        // An annotation block can only be closed from within one
        case "|}":
          return this._error("Unexpected annotation syntax closing", token);
        default:
          if (this._supportsQuads && this._graph === null && (graph = this._readEntity(token)) !== void 0) {
            next = this._readQuadPunctuation;
            break;
          }
          return this._error(`Expected punctuation to follow "${this._object.id}"`, token);
      }
      if (subject !== null) {
        const predicate = this._predicate, object = this._object;
        this._emit(subject, predicate, object, graph, inversePredicate);
      }
      return next;
    }
    // ### `_readBlankNodePunctuation` reads punctuation in a blank node
    _readBlankNodePunctuation(token) {
      let next, resetInversePredicate = false;
      switch (token.type) {
        // Semicolon means the subject is shared; predicate and object are different
        case ";":
          resetInversePredicate = this._inversePredicate;
          next = this._readPredicate;
          break;
        // Comma means both the subject and predicate are shared; the object is different
        case ",":
          next = this._readObject;
          break;
        // Annotation syntax applies to the quad just read, exactly as it does
        // outside of a blank node property list
        case "~":
        case "{|":
          return this._readAnnotationStart(token);
        case "|}":
          return this._error("Unexpected annotation syntax closing", token);
        default:
          return this._error(`Expected punctuation to follow "${this._object.id}"`, token);
      }
      this._emitCurrent(this._subject, this._predicate, this._object, this._graph);
      if (resetInversePredicate)
        this._inversePredicate = false;
      return next;
    }
    // ### `_readQuadPunctuation` reads punctuation after a quad
    _readQuadPunctuation(token) {
      if (token.type !== ".")
        return this._error("Expected dot to follow quad", token);
      return this._readInTopContext;
    }
    // ### `_readPrefix` reads the prefix of a prefix declaration
    _readPrefix(token) {
      if (token.type !== "prefix")
        return this._error("Expected prefix to follow @prefix", token);
      this._prefix = token.value;
      return this._readPrefixIRI;
    }
    // ### `_readPrefixIRI` reads the IRI of a prefix declaration
    _readPrefixIRI(token) {
      if (token.type !== "IRI")
        return this._error(`Expected IRI to follow prefix "${this._prefix}:"`, token);
      const prefixNode = this._readEntity(token);
      if (this._prefixChanges !== null)
        this._prefixChanges.push(this._prefix, this._prefixes[this._prefix]);
      this._prefixes[this._prefix] = prefixNode.value;
      this._prefixCallback(this._prefix, prefixNode);
      return this._readDeclarationPunctuation;
    }
    // ### `_readBaseIRI` reads the IRI of a base declaration
    _readBaseIRI(token) {
      const iri = token.type === "IRI" && this._resolveIRI(token.value);
      if (!iri)
        return this._error("Expected valid IRI to follow base declaration", token);
      this._setBase(iri);
      return this._readDeclarationPunctuation;
    }
    // ### `_isValidVersion` checks if the given version is valid for this parser to handle.
    _isValidVersion(version) {
      return this._parseUnsupportedVersions || _N3Parser.SUPPORTED_VERSIONS.includes(version);
    }
    // ### `_readVersion` reads version string declaration
    _readVersion(token) {
      if (token.type !== "literal")
        return this._error("Expected literal to follow version declaration", token);
      if (token.prefix !== "" || token.tripleQuoted)
        return this._error("Version declarations must use single quotes", token);
      this._versionCallback(token.value);
      if (!this._isValidVersion(token.value))
        return this._error(`Detected unsupported version: "${token.value}"`, token);
      return this._readDeclarationPunctuation;
    }
    // ### `_readNamedGraphLabel` reads the label of a named graph
    _readNamedGraphLabel(token) {
      switch (token.type) {
        case "IRI":
        case "blank":
        case "prefixed":
          return this._readSubject(token), this._readGraph;
        case "[":
          return this._readNamedGraphBlankLabel;
        default:
          return this._error("Invalid graph label", token);
      }
    }
    // ### `_readNamedGraphLabel` reads a blank node label of a named graph
    _readNamedGraphBlankLabel(token) {
      if (token.type !== "]")
        return this._error("Invalid graph label", token);
      this._subject = this._factory.blankNode();
      return this._readGraph;
    }
    // ### `_readDeclarationPunctuation` reads the punctuation of a declaration
    _readDeclarationPunctuation(token) {
      if (this._sparqlStyle) {
        this._sparqlStyle = false;
        return this._getStatementReader().call(this, token);
      }
      if (token.type !== ".")
        return this._error("Expected declaration to end with a dot", token);
      return this._getStatementReader();
    }
    // Reads a list of quantified symbols from a @forSome or @forAll statement
    _readQuantifierList(token) {
      let entity;
      switch (token.type) {
        case "IRI":
        case "prefixed":
          if ((entity = this._readEntity(token, true)) !== void 0)
            break;
        default:
          return this._error(`Unexpected ${token.type}`, token);
      }
      if (!this._explicitQuantifiers) {
        if (this._quantifiedChanges !== null)
          this._quantifiedChanges.push(entity.id, this._quantified[entity.id]);
        this._quantified[entity.id] = this._factory[this._quantifier](this._factory.blankNode().value);
      } else {
        if (this._subject === null)
          this._emit(
            this._graph || this.DEFAULTGRAPH,
            this._predicate,
            this._subject = this._factory.blankNode(),
            this.QUANTIFIERS_GRAPH
          );
        else
          this._emit(
            this._subject,
            this.RDF_REST,
            this._subject = this._factory.blankNode(),
            this.QUANTIFIERS_GRAPH
          );
        this._emit(this._subject, this.RDF_FIRST, entity, this.QUANTIFIERS_GRAPH);
      }
      return this._readQuantifierPunctuation;
    }
    // Reads punctuation from a @forSome or @forAll statement
    _readQuantifierPunctuation(token) {
      if (token.type === ",")
        return this._readQuantifierList;
      else {
        if (this._explicitQuantifiers) {
          this._emit(this._subject, this.RDF_REST, this.RDF_NIL, this.QUANTIFIERS_GRAPH);
          this._subject = null;
        }
        this._readCallback = this._getContextEndReader();
        return this._readCallback(token);
      }
    }
    // ### `_getPathReader` reads a potential path and then resumes with the given function
    _getPathReader(afterPath, position) {
      this._afterPath = afterPath;
      this._pathPosition = position || (this._predicate === null ? "subject" : "object");
      return this._readPath;
    }
    // ### `_getPathEndReader` continues reading after a term that might start a path,
    // given the pending token that follows the term (or `null` if it was consumed)
    _getPathEndReader(token, afterPath, position) {
      if (token !== null && token.type !== "!" && token.type !== "^")
        return null;
      const reader = this._getPathReader(afterPath, position);
      return token === null ? reader : reader.call(this, token);
    }
    // ### `_readPath` reads a potential path
    _readPath(token) {
      switch (token.type) {
        // Forward path
        case "!":
          return this._readForwardPath;
        // Backward path
        case "^":
          return this._readBackwardPath;
        // Not a path; resume reading where we left off
        default:
          const afterPath = this._afterPath;
          const stack = this._contextStack, parent = stack.length && stack[stack.length - 1];
          if (parent && parent.type === "item") {
            const item = this._subject;
            this._restoreContext("item", token);
            this._emit(this._subject, this.RDF_FIRST, item, this._graph);
          }
          this._afterPath = null;
          this._pathPosition = null;
          return afterPath.call(this, token);
      }
    }
    // ### `_readForwardPath` reads a '!' path
    _readForwardPath(token) {
      let subject, predicate;
      const object = this._factory.blankNode();
      if ((predicate = this._readEntity(token)) === void 0)
        return;
      if (this._pathPosition === "subject")
        subject = this._subject, this._subject = object;
      else if (this._pathPosition === "predicate")
        subject = this._predicate, this._predicate = object;
      else
        subject = this._object, this._object = object;
      this._emit(subject, predicate, object, this._graph);
      return this._readPath;
    }
    // ### `_readBackwardPath` reads a '^' path
    _readBackwardPath(token) {
      const subject = this._factory.blankNode();
      let predicate, object;
      if ((predicate = this._readEntity(token)) === void 0)
        return;
      if (this._pathPosition === "subject")
        object = this._subject, this._subject = subject;
      else if (this._pathPosition === "predicate")
        object = this._predicate, this._predicate = subject;
      else
        object = this._object, this._object = subject;
      this._emit(subject, predicate, object, this._graph);
      return this._readPath;
    }
    // ### `_readTripleTermTail` reads the end of a triple term
    _readTripleTermTail(token) {
      if (token.type !== ")>>")
        return this._error(`Expected )>> but got ${token.type}`, token);
      const quad2 = this._createQuad(
        this._subject,
        this._predicate,
        this._object,
        this._graph,
        this._inversePredicate
      );
      this._restoreContext("<<(", token);
      this._tripleTermDepth--;
      const stack = this._contextStack, parent = stack.length && stack[stack.length - 1];
      if (parent && parent.type === "list") {
        this._emit(this._subject, this.RDF_FIRST, quad2, this._graph);
        return this._getContextEndReader();
      }
      if (this._subject === null) {
        this._subject = quad2;
        return this._readPredicate;
      } else {
        this._object = quad2;
        return this._getContextEndReader();
      }
    }
    // ### `_readReifiedTripleTailOrReifier` reads a reifier or the end of a nested reified triple
    _readReifiedTripleTailOrReifier(token) {
      if (token.type === "~") {
        return this._readReifier;
      }
      return this._readReifiedTripleTail(token);
    }
    // ### `_readReifiedTripleTail` reads the end of a nested reified triple
    _readReifiedTripleTail(token) {
      if (token.type !== ">>")
        return this._error(`Expected >> but got ${token.type}`, token);
      this._tripleTerm = null;
      const reifier = this._readTripleTerm();
      this._restoreContext("<<", token);
      this._tripleTermDepth--;
      const stack = this._contextStack, parent = stack.length && stack[stack.length - 1];
      if (parent && parent.type === "list") {
        this._emit(this._subject, this.RDF_FIRST, reifier, this._graph);
        return this._getContextEndReader();
      } else if (this._subject === null) {
        this._subject = reifier;
        return this._readPredicateOrReifierTripleEnd;
      } else {
        this._object = reifier;
        return this._getContextEndReader();
      }
    }
    _readPredicateOrReifierTripleEnd(token) {
      if (token.type === ".") {
        this._subject = null;
        return this._readPunctuation(token);
      }
      return this._readPredicate(token);
    }
    // ### `_readReifier` reads the triple term identifier after a tilde when in a reifying triple.
    _readReifier(token) {
      if (token.type === ">>")
        return this._readReifiedTripleTail(token);
      this._reifier = this._readEntity(token);
      return this._readReifiedTripleTail;
    }
    // ### `_readAnnotationStart` reads the first reifier or annotation block after an object,
    // which completes the annotated quad
    _readAnnotationStart(token) {
      this._emitCurrent(this._subject, this._predicate, this._object, this._graph);
      this._tripleTerm = null;
      return this._readAnnotation(token);
    }
    // ### `_readAnnotation` reads what follows an annotated quad:
    // further reifiers or annotation blocks for that same quad, or punctuation
    _readAnnotation(token) {
      switch (token.type) {
        case "~":
          return this._readReifierInAnnotation;
        case "{|":
          return this._readAnnotationBlockHead(token);
      }
      this._tripleTerm = null;
      switch (token.type) {
        // The subject stays shared with the next predicate-object pair
        case ";":
          this._inversePredicate = false;
          return this._readPredicate;
        // The subject and predicate stay shared with the next object
        case ",":
          return this._readObject;
        default:
          this._subject = null;
          return this._getContextEndReader().call(this, token);
      }
    }
    // ### `_readReifierInAnnotation` reads the optional reifier after a tilde in annotation syntax
    _readReifierInAnnotation(token) {
      switch (token.type) {
        case "IRI":
        case "typeIRI":
        case "type":
        case "prefixed":
        case "blank":
        case "var":
          this._reifier = this._readEntity(token);
          return this._readAnnotationBlockOrReifier;
      }
      this._reifier = this._factory.blankNode();
      return this._readAnnotationBlockOrReifier(token);
    }
    // ### `_readAnnotationBlockOrReifier` reads what follows a reifier:
    // either an annotation block, which uses the reifier as its subject,
    // or anything else, in which case the reifier stands alone
    _readAnnotationBlockOrReifier(token) {
      if (token.type === "{|")
        return this._readAnnotationBlockHead(token);
      this._readTripleTerm();
      return this._readAnnotation(token);
    }
    // ### `_readAnnotationBlockHead` opens an annotation block,
    // whose predicate-object pairs describe the reifier of the annotated quad
    _readAnnotationBlockHead(token) {
      const reifier = this._readTripleTerm();
      this._saveContext("annotation", this._graph, this._subject, this._predicate, this._object);
      this._contextStack[this._contextStack.length - 1].tripleTerm = this._tripleTerm;
      this._subject = reifier;
      this._predicate = this._object = this._tripleTerm = null;
      this._inversePredicate = false;
      this._validAnnotation = false;
      return this._readPredicate;
    }
    // ### `_readAnnotationBlockPunctuation` reads punctuation inside an annotation block
    _readAnnotationBlockPunctuation(token) {
      const stack = this._contextStack;
      if (token.type === "|}") {
        if (!stack.length || stack[stack.length - 1].type !== "annotation")
          return this._error("Unexpected annotation syntax closing", token);
        if (!this._validAnnotation)
          return this._error("Annotation block can not be empty", token);
        if (this._subject !== null)
          this._emitCurrent(this._subject, this._predicate, this._object, this._graph);
        const { tripleTerm } = stack[stack.length - 1];
        this._restoreContext("annotation", token);
        this._tripleTerm = tripleTerm;
        return this._readAnnotation;
      }
      return this._readBlankNodePunctuation(token);
    }
    _readTripleTerm() {
      const stack = this._contextStack, parent = stack.length && stack[stack.length - 1];
      const parentGraph = parent ? parent.graph : void 0;
      const reifier = this._reifier || this._factory.blankNode();
      this._reifier = null;
      this._tripleTerm = this._tripleTerm || this._createQuad(
        this._subject,
        this._predicate,
        this._object,
        null,
        this._inversePredicate
      );
      this._emit(reifier, this.RDF_REIFIES, this._tripleTerm, parentGraph || this._graph || this.DEFAULTGRAPH);
      return reifier;
    }
    // ### `_getContextEndReader` gets the next reader function at the end of a context
    _getContextEndReader() {
      const contextStack = this._contextStack;
      if (!contextStack.length)
        return this._readPunctuation;
      switch (contextStack[contextStack.length - 1].type) {
        case "blank":
          return this._readBlankNodeTail;
        case "list":
          return this._readListItem;
        case "formula":
          return this._readFormulaTail;
        case "<<(":
          return this._readTripleTermTail;
        case "<<":
          return this._readReifiedTripleTailOrReifier;
        case "annotation":
          return this._readAnnotationBlockPunctuation;
      }
    }
    // ### `_createQuad` creates a quad
    _createQuad(subject, predicate, object, graph) {
      return this._factory.quad(subject, predicate, object, graph || this.DEFAULTGRAPH);
    }
    // ### `_createQuadInDirection` creates a quad in the active predicate direction
    _createQuadInDirection(subject, predicate, object, graph, inversePredicate) {
      return inversePredicate ? this._factory.quad(object, predicate, subject, graph || this.DEFAULTGRAPH) : this._factory.quad(subject, predicate, object, graph || this.DEFAULTGRAPH);
    }
    // ### `_emitInDirection` sends a quad in the active predicate direction
    _emitInDirection(subject, predicate, object, graph, inversePredicate) {
      this._callback(null, this._createQuad(subject, predicate, object, graph, inversePredicate));
    }
    // ### `_emitCurrentInDirection` sends a quad in the current predicate direction
    _emitCurrentInDirection(subject, predicate, object, graph) {
      this._callback(null, this._createQuad(subject, predicate, object, graph, this._inversePredicate));
    }
    // ### `_emit` sends a quad through the callback
    _emit(subject, predicate, object, graph) {
      this._callback(null, this._factory.quad(subject, predicate, object, graph || this.DEFAULTGRAPH));
    }
    // ### `_error` emits an error message through the callback
    _error(message, token) {
      const suffix = ` on line ${token.line}.`;
      if (message.length + suffix.length > 200)
        message = `${message.slice(0, 199 - suffix.length)}\u2026`;
      const err = new Error(`${message}${suffix}`);
      err.context = {
        token,
        line: token.line,
        previousToken: this._lexer.previousToken
      };
      this._callback(err);
      this._callback = noop;
    }
    // ### `_resolveIRI` resolves an IRI against the base path
    _resolveIRI(iri) {
      return /^[a-z][a-z0-9+.-]*:/i.test(iri) ? iri : this._resolveRelativeIRI(iri);
    }
    // ### `_resolveRelativeIRI` resolves an IRI against the base path,
    // assuming that a base path has been set and that the IRI is indeed relative
    _resolveRelativeIRI(iri) {
      if (!iri.length)
        return this._base;
      switch (iri[0]) {
        // Resolve relative fragment IRIs against the base IRI
        case "#":
          return this._base + iri;
        // Resolve relative query string IRIs by replacing the query string
        case "?": {
          const queryPos = this._base.indexOf("?");
          return (queryPos < 0 ? this._base : this._base.substr(0, queryPos)) + iri;
        }
        // Resolve root-relative IRIs at the root of the base IRI
        case "/":
          if (iri[1] !== "/")
            return this._baseRoot + this._removeDotSegments(iri);
          return this._baseScheme ? this._removeDotSegments(this._baseScheme + iri) : this._removeDotSegments(`:${iri}`).substr(1);
        // Resolve all other IRIs at the base IRI's path
        default:
          if (/^[^/:]*:/.test(iri))
            return null;
          return this._basePathHasDotSegments || pathDotSegments.test(iri) ? this._removeDotSegments(this._basePath + iri) : this._basePath + iri;
      }
    }
    // ### `_removeDotSegments` resolves './' and '../' path segments in an IRI as per RFC3986
    _removeDotSegments(iri) {
      if (!dotSegments.test(iri))
        return iri;
      const length = iri.length;
      let result = "", i = -1, pathStart = -1, segmentStart = 0, next = "/";
      while (i < length) {
        switch (next) {
          // The path starts with the first slash after the authority
          case ":":
            if (pathStart < 0) {
              if (iri[++i] === "/" && iri[++i] === "/")
                while ((pathStart = i + 1) < length && iri[pathStart] !== "/" && iri[pathStart] !== "?" && iri[pathStart] !== "#")
                  i = pathStart;
            }
            break;
          // Don't modify a query string or fragment
          case "?":
          case "#":
            i = length;
            break;
          // Handle '/.' or '/..' path segments
          case "/":
            if (iri[i + 1] === ".") {
              next = iri[++i + 1];
              switch (next) {
                // Remove a '/.' segment
                case "/":
                  result += iri.substring(segmentStart, i - 1);
                  segmentStart = i + 1;
                  break;
                // Remove a trailing '/.' segment
                case void 0:
                case "?":
                case "#":
                  return result + iri.substring(segmentStart, i) + iri.substr(i + 1);
                // Remove a '/..' segment
                case ".":
                  next = iri[++i + 1];
                  if (next === void 0 || next === "/" || next === "?" || next === "#") {
                    result += iri.substring(segmentStart, i - 2);
                    if ((segmentStart = result.lastIndexOf("/")) >= pathStart)
                      result = result.substr(0, segmentStart);
                    if (next !== "/")
                      return `${result}/${iri.substr(i + 1)}`;
                    segmentStart = i + 1;
                  }
              }
            }
        }
        next = iri[++i];
      }
      return result + iri.substring(segmentStart);
    }
    // ## Public methods
    // ### `parse` parses the N3 input and emits each parsed quad through the onQuad callback.
    parse(input, quadCallback, prefixCallback, versionCallback) {
      let onQuad, onPrefix, onComment, onVersion, onDirective, onToken, onTokenEnd;
      if (quadCallback && (quadCallback.onQuad || quadCallback.onPrefix || quadCallback.onComment || quadCallback.onVersion || quadCallback.onDirective || quadCallback.onToken || quadCallback.onTokenEnd)) {
        onQuad = quadCallback.onQuad;
        onPrefix = quadCallback.onPrefix;
        onComment = quadCallback.onComment;
        onVersion = quadCallback.onVersion;
        onDirective = quadCallback.onDirective;
        onToken = quadCallback.onToken;
        onTokenEnd = quadCallback.onTokenEnd;
      } else {
        onQuad = quadCallback;
        onPrefix = prefixCallback;
        onVersion = versionCallback;
      }
      this._readCallback = this._readBeforeTopContext;
      this._contextStack = [];
      this._graph = this._subject = this._predicate = this._object = null;
      this._tripleTerm = this._reifier = null;
      this._sparqlStyle = false;
      this._prefixes = /* @__PURE__ */ Object.create(null);
      this._prefixes._ = this._blankNodePrefix ? this._blankNodePrefix.substr(2) : `b${blankNodePrefix++}_`;
      if (this._n3Mode && this._implicitEmptyPrefix && this._base)
        this._prefixes[""] = this._resolveIRI("#");
      this._prefixCallback = onPrefix || noop;
      this._versionCallback = onVersion || noop;
      this._directiveCallback = onDirective || noop;
      this._inversePredicate = false;
      this._expectOf = false;
      this._quantified = /* @__PURE__ */ Object.create(null);
      this._prefixChanges = null;
      this._quantifiedChanges = null;
      this._emptyFormula = false;
      this._tripleTermDepth = 0;
      const readGrammarToken = (token) => {
        return this._readCallback = this._readCallback(token);
      };
      let readToken = readGrammarToken;
      if (onComment || this._lexer.comments) {
        this._lexer.comments = true;
        readToken = (token) => {
          if (token.type !== "comment")
            return readGrammarToken(token);
          if (onComment) onComment(token.value);
          return this._readCallback;
        };
      }
      if (onToken || onTokenEnd) {
        const consumeToken = readToken;
        readToken = (token) => {
          try {
            try {
              if (onToken) onToken(token);
              return consumeToken(token);
            } finally {
              if (onTokenEnd) onTokenEnd(token);
            }
          } catch (error) {
            this._readCallback = null;
            throw error;
          }
        };
      }
      if (!onQuad) {
        const quads = [];
        let error;
        this._callback = (e, t) => {
          e ? error = e : t && quads.push(t);
        };
        const lexer = this._lexer;
        if (!onPrefix && !onVersion && !onDirective && !onComment && !onToken && !onTokenEnd && lexer.tokenize === N3Lexer.prototype.tokenize && typeof lexer._tokenizeString === "function") {
          const base = [this._base, this._basePath, this._baseRoot, this._baseScheme];
          lexer._tokenizeString(input, (e, token) => {
            if (e) {
              [this._base, this._basePath, this._baseRoot, this._baseScheme] = base;
              this._callback(e), this._callback = noop;
            } else if (this._readCallback) readToken(token);
          });
        } else
          lexer.tokenize(input).every(readToken);
        if (error) throw error;
        return quads;
      }
      const processNextToken = (error, token) => {
        if (error !== null)
          this._callback(error), this._callback = noop;
        else if (this._readCallback)
          readToken(token);
      };
      this._callback = onQuad;
      this._lexer.tokenize(input, processNextToken);
    }
  };
  function undoChanges(map, changes) {
    for (let i = changes.length - 2; i >= 0; i -= 2) {
      if (changes[i + 1] === void 0)
        delete map[changes[i]];
      else
        map[changes[i]] = changes[i + 1];
    }
  }
  function noop() {
  }
  function initDataFactory(parser, factory) {
    parser._factory = factory;
    parser.DEFAULTGRAPH = factory.defaultGraph();
    parser.RDF_FIRST = factory.namedNode(IRIs_default.rdf.first);
    parser.RDF_REST = factory.namedNode(IRIs_default.rdf.rest);
    parser.RDF_NIL = factory.namedNode(IRIs_default.rdf.nil);
    parser.RDF_REIFIES = factory.namedNode(IRIs_default.rdf.reifies);
    parser.N3_FORALL = factory.namedNode(IRIs_default.r.forAll);
    parser.N3_FORSOME = factory.namedNode(IRIs_default.r.forSome);
    parser.N3_TRUE = factory.literal("true", factory.namedNode(IRIs_default.xsd.boolean));
    parser.ABBREVIATIONS = {
      "a": factory.namedNode(IRIs_default.rdf.type),
      "=": factory.namedNode(IRIs_default.owl.sameAs),
      ">": factory.namedNode(IRIs_default.log.implies),
      "<": factory.namedNode(IRIs_default.log.isImpliedBy)
    };
    parser.QUANTIFIERS_GRAPH = factory.namedNode("urn:n3:quantifiers");
  }
  N3Parser.SUPPORTED_VERSIONS = [
    "1.2",
    "1.2-basic",
    "1.1"
  ];
  initDataFactory(N3Parser.prototype, N3DataFactory_default);

  // ../../node_modules/n3/src/N3Util.js
  function isDefaultGraph(term) {
    return !!term && term.termType === "DefaultGraph";
  }

  // ../../node_modules/n3/src/Util.js
  function escapeRegex(regex) {
    return regex.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&");
  }

  // ../../node_modules/n3/src/BaseIRI.js
  var BASE_UNSUPPORTED = /^:?[^:?#]*(?:[?#]|$)|^file:|^[^:]*:\/*[^?#]+?\/(?:\.\.?(?:\/|$)|\/)/i;
  var SUFFIX_SUPPORTED = /^(?:(?!\.\.?(?:[/?#]|$))[^/?#]+(?:\/[^/?#]{3,})*\/?)?(?:[?#]|$)/;
  var CURRENT = "./";
  var PARENT = "../";
  var QUERY = "?";
  var FRAGMENT = "#";
  var BaseIRI = class _BaseIRI {
    constructor(base) {
      this.base = base;
      this._baseLength = 0;
      this._baseMatcher = null;
      this._pathReplacements = new Array(base.length + 1);
    }
    static supports(base) {
      return !BASE_UNSUPPORTED.test(base);
    }
    _getBaseMatcher() {
      if (this._baseMatcher)
        return this._baseMatcher;
      if (!_BaseIRI.supports(this.base))
        return this._baseMatcher = /.^/;
      const scheme = /^[^:]*:\/*/.exec(this.base)[0];
      const regexHead = ["^", escapeRegex(scheme)];
      const regexTail = [];
      const segments = [], segmenter = /[^/?#]*([/?#])/y;
      let segment, query = 0, fragment = 0, last = segmenter.lastIndex = scheme.length;
      while (!query && !fragment && (segment = segmenter.exec(this.base))) {
        if (segment[1] === FRAGMENT)
          fragment = segmenter.lastIndex - 1;
        else {
          regexHead.push(escapeRegex(segment[0]), "(?:");
          regexTail.push(")?");
          if (segment[1] !== QUERY)
            segments.push(last = segmenter.lastIndex);
          else {
            query = last = segmenter.lastIndex;
            fragment = this.base.indexOf(FRAGMENT, query);
            this._pathReplacements[query] = QUERY;
          }
        }
      }
      for (let i = 0; i < segments.length; i++)
        this._pathReplacements[segments[i]] = PARENT.repeat(segments.length - i - 1);
      this._pathReplacements[segments[segments.length - 1]] = CURRENT;
      this._baseLength = fragment > 0 ? fragment : this.base.length;
      regexHead.push(
        escapeRegex(this.base.substring(last, this._baseLength)),
        query ? "(?:#|$)" : "(?:[?#]|$)"
      );
      return this._baseMatcher = new RegExp([...regexHead, ...regexTail].join(""));
    }
    toRelative(iri) {
      const match = this._getBaseMatcher().exec(iri);
      if (!match)
        return iri;
      const length = match[0].length;
      if (length === this._baseLength && length === iri.length)
        return "";
      const parentPath = this._pathReplacements[length];
      if (parentPath) {
        const suffix = iri.substring(length);
        if (parentPath !== QUERY && !SUFFIX_SUPPORTED.test(suffix))
          return iri;
        if (parentPath === CURRENT && /^[^?#]/.test(suffix) && (suffix.indexOf(":") < 0 || !/^[^/?#]*:/.test(suffix)))
          return suffix;
        return parentPath + suffix;
      }
      return iri.substring(length - 1);
    }
  };

  // ../../node_modules/n3/src/N3Writer.js
  var DEFAULTGRAPH2 = N3DataFactory_default.defaultGraph();
  var { rdf: rdf2, xsd: xsd3 } = IRIs_default;
  var { hasOwnProperty } = Object.prototype;
  var escape = /["\\\t\n\r\b\f\u0000-\u0019\ud800-\udbff]/;
  var escapeAll = /["\\\t\n\r\b\f\u0000-\u0019]|[\ud800-\udbff][\udc00-\udfff]/g;
  var canonicalEscape = /[^ !#-\[\]-~\u0080-\uFFFD]/;
  var canonicalEscapeAll = /[^ !#-\[\]-~\u0080-\uFFFD]/g;
  var escapedCharacters = {
    "\\": "\\\\",
    '"': '\\"',
    "	": "\\t",
    "\n": "\\n",
    "\r": "\\r",
    "\b": "\\b",
    "\f": "\\f"
  };
  var invalidVersionLabel = /["\\\u0000-\u001f\u007f]|[\ud800-\udbff](?![\udc00-\udfff])|(?:^|[^\ud800-\udbff])[\udc00-\udfff]/;
  var localNameStart = "A-Za-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD_:0-9";
  var localNameChar = `${localNameStart}\\-\\u00B7\\u0300-\\u036F\\u203F\\u2040`;
  var percent = "%[0-9A-Fa-f]{2}";
  var localName = new RegExp(`^(?:(?:[${localNameStart}]|${percent})(?:(?:[${localNameChar}.]|${percent})*(?:[${localNameChar}]|${percent}))?)?$`);
  var SerializedTerm = class extends Term {
    // Pretty-printed nodes are not equal to any other node
    // (e.g., [] does not equal [])
    equals(other) {
      return other === this;
    }
  };
  var N3Writer = class {
    constructor(outputStream, options) {
      this._prefixRegex = /$0^/;
      this._hasPrefixes = false;
      if (outputStream && typeof outputStream.write !== "function")
        options = outputStream, outputStream = null;
      options = options || {};
      this._lists = options.lists;
      if (!outputStream) {
        let output = "";
        this._outputStream = {
          write(chunk, encoding, done) {
            output += chunk;
            done && done();
          },
          end: (done) => {
            done && done(null, output);
          }
        };
        this._endStream = true;
      } else {
        this._outputStream = outputStream;
        this._endStream = options.end === void 0 ? true : !!options.end;
      }
      if (options.version && invalidVersionLabel.test(options.version))
        throw new Error(`Invalid version label: ${JSON.stringify(options.version)}`);
      this._subject = null;
      if (!/triple|quad/i.test(options.format)) {
        this._lineMode = false;
        this._escape = escape, this._escapeAll = escapeAll, this._characterReplacer = characterReplacer;
        this._graph = DEFAULTGRAPH2;
        if (options.version)
          this._write(`@version "${options.version}".
`);
        this._prefixIRIs = /* @__PURE__ */ Object.create(null);
        this._prefixPatterns = /* @__PURE__ */ Object.create(null);
        if (options.baseIRI) {
          this._baseIri = new BaseIRI(options.baseIRI);
          if (options.writeBase)
            this._write(`@base <${options.baseIRI}>.
`);
        }
        options.prefixes && this.addPrefixes(options.prefixes);
      } else {
        this._lineMode = true;
        this._writeQuad = this._writeQuadLine;
        this._escape = canonicalEscape, this._escapeAll = canonicalEscapeAll;
        this._characterReplacer = canonicalCharacterReplacer;
        if (options.version)
          this._write(`VERSION "${options.version}"
`);
      }
    }
    // ## Private methods
    // ### Whether the current graph is the default graph
    get _inDefaultGraph() {
      return DEFAULTGRAPH2.equals(this._graph);
    }
    // ### `_write` writes the argument to the output stream
    _write(string, callback) {
      this._outputStream.write(string, "utf8", callback);
    }
    // ### `_endStatement` finishes a pending statement and closes an open graph block
    _endStatement() {
      if (this._subject !== null) {
        this._write(this._inDefaultGraph ? ".\n" : "\n}\n");
        this._subject = null;
        this._graph = DEFAULTGRAPH2;
      }
    }
    // ### `_writeQuad` writes the quad to the output stream
    _writeQuad(subject, predicate, object, graph, done) {
      try {
        if (graph !== this._graph && (!graph.equals(this._graph) || graph.termType !== this._graph.termType)) {
          this._write((this._subject === null ? "" : this._inDefaultGraph ? ".\n" : "\n}\n") + (DEFAULTGRAPH2.equals(graph) ? "" : `${this._encodeIriOrBlank(graph)} {
`));
          this._graph = graph;
          this._subject = null;
        }
        if (subject === this._subject || subject.equals(this._subject)) {
          if (predicate === this._predicate || predicate.equals(this._predicate))
            this._write(`, ${this._encodeObject(object)}`, done);
          else
            this._write(`;
    ${this._encodePredicate(this._predicate = predicate)} ${this._encodeObject(object)}`, done);
        } else
          this._write(`${(this._subject === null ? "" : ".\n") + this._encodeSubject(this._subject = subject)} ${this._encodePredicate(this._predicate = predicate)} ${this._encodeObject(object)}`, done);
      } catch (error) {
        done && done(error);
      }
    }
    // ### `_writeQuadLine` writes the quad to the output stream as a single line
    _writeQuadLine(subject, predicate, object, graph, done) {
      delete this._prefixMatch;
      this._write(this.quadToString(subject, predicate, object, graph), done);
    }
    // ### `quadToString` serializes a quad as a string
    quadToString(subject, predicate, object, graph) {
      return `${this._encodeSubject(subject)} ${predicate.termType === "Literal" ? this._encodeLiteral(predicate) : this._encodeIriOrBlank(predicate)} ${this._encodeObject(object)}${graph && !isDefaultGraph(graph) ? ` ${this._encodeIriOrBlank(graph)} .
` : " .\n"}`;
    }
    // ### `quadsToString` serializes an array of quads as a string
    quadsToString(quads) {
      let quadsString = "";
      for (const quad2 of quads)
        quadsString += this.quadToString(quad2.subject, quad2.predicate, quad2.object, quad2.graph);
      return quadsString;
    }
    // ### `_encodeSubject` represents a subject
    _encodeSubject(entity) {
      switch (entity.termType) {
        case "Quad":
          return this._encodeQuad(entity);
        // Literal subjects are only valid in N3
        case "Literal":
          return this._encodeLiteral(entity);
        default:
          return this._encodeIriOrBlank(entity);
      }
    }
    // ### `_encodeIriOrBlank` represents an IRI or blank node
    _encodeIriOrBlank(entity) {
      if (entity.termType !== "NamedNode") {
        if (this._lists && hasOwnProperty.call(this._lists, entity.value))
          entity = this.list(this._lists[entity.value]);
        if (entity instanceof Term)
          return entity.id;
        return entity.termType === "Variable" ? `?${entity.value}` : `_:${entity.value}`;
      }
      let iri = entity.value;
      if (this._baseIri) {
        iri = this._baseIri.toRelative(iri);
      }
      if (this._escape.test(iri))
        iri = iri.replace(this._escapeAll, this._characterReplacer);
      const prefixMatch = this._hasPrefixes ? (this._prefixRegex || this._createPrefixRegex()).exec(iri) : null;
      if (!prefixMatch)
        return `<${iri}>`;
      if (prefixMatch[1])
        return this._prefixIRIs[prefixMatch[1]] + prefixMatch[2];
      return localName.test(iri.slice(prefixMatch[0].length)) ? iri : `<${iri}>`;
    }
    // ### `_encodeLiteral` represents a literal
    _encodeLiteral(literal3) {
      let value = literal3.value;
      if (this._escape.test(value))
        value = value.replace(this._escapeAll, this._characterReplacer);
      const language = literal3.language;
      if (language) {
        const literalDirection = literal3.direction;
        const direction = literalDirection ? `--${literalDirection}` : "";
        return `"${value}"@${language}${direction}`;
      }
      if (this._lineMode) {
        if (literal3.datatype.value === xsd3.string)
          return `"${value}"`;
      } else {
        switch (literal3.datatype.value) {
          case xsd3.string:
            return `"${value}"`;
          case xsd3.boolean:
            if (value === "true" || value === "false")
              return value;
            break;
          case xsd3.integer:
            if (/^[+-]?\d+$/.test(value))
              return value;
            break;
          case xsd3.decimal:
            if (/^[+-]?\d*\.\d+$/.test(value))
              return value;
            break;
          case xsd3.double:
            if (/^[+-]?(?:\d+\.\d*|\.?\d+)[eE][+-]?\d+$/.test(value))
              return value;
            break;
        }
      }
      return `"${value}"^^${this._encodeIriOrBlank(literal3.datatype)}`;
    }
    // ### `_encodePredicate` represents a predicate
    _encodePredicate(predicate) {
      switch (predicate.termType) {
        case "NamedNode":
          return predicate.value === rdf2.type ? "a" : this._encodeIriOrBlank(predicate);
        // Literal predicates are only valid in N3
        case "Literal":
          return this._encodeLiteral(predicate);
        default:
          return this._encodeIriOrBlank(predicate);
      }
    }
    // ### `_encodeObject` represents an object
    _encodeObject(object) {
      switch (object.termType) {
        case "Quad":
          return this._encodeQuad(object);
        case "Literal":
          return this._encodeLiteral(object);
        default:
          return this._encodeIriOrBlank(object);
      }
    }
    // ### `_encodeQuad` encodes an RDF-star quad
    _encodeQuad({ subject, predicate, object, graph }) {
      const space = this._lineMode ? " " : "";
      return `<<(${space}${this._encodeSubject(subject)} ${this._encodePredicate(predicate)} ${this._encodeObject(object)}${isDefaultGraph(graph) ? "" : ` ${this._encodeIriOrBlank(graph)}`}${space})>>`;
    }
    // ### `_blockedWrite` replaces `_write` after the writer has been closed
    _blockedWrite() {
      throw new Error("Cannot write because the writer has been closed.");
    }
    // ### `addQuad` adds the quad to the output stream
    addQuad(subject, predicate, object, graph, done) {
      if (object === void 0)
        this._writeQuad(subject.subject, subject.predicate, subject.object, subject.graph, predicate);
      else if (typeof graph === "function")
        this._writeQuad(subject, predicate, object, DEFAULTGRAPH2, graph);
      else
        this._writeQuad(subject, predicate, object, graph || DEFAULTGRAPH2, done);
    }
    // ### `addQuads` adds the quads to the output stream
    addQuads(quads) {
      for (let i = 0; i < quads.length; i++)
        this.addQuad(quads[i]);
    }
    // ### `addPrefix` adds the prefix to the output stream
    addPrefix(prefix, iri, done) {
      const prefixes2 = {};
      prefixes2[prefix] = iri;
      this.addPrefixes(prefixes2, done);
    }
    // ### `addPrefixes` adds the prefixes to the output stream
    addPrefixes(prefixes2, done) {
      if (!this._prefixIRIs)
        return done && done();
      let hasPrefixes = false;
      for (let prefix in prefixes2) {
        let iri = prefixes2[prefix];
        if (typeof iri !== "string")
          iri = iri.value;
        hasPrefixes = true;
        this._endStatement();
        this._prefixIRIs[iri] = prefix += ":";
        this._prefixPatterns[iri] = [escapeRegex(iri), escapeRegex(prefix)];
        this._write(`@prefix ${prefix} <${iri}>.
`);
      }
      if (hasPrefixes) {
        this._hasPrefixes = true;
        this._prefixRegex = null;
      }
      this._write(hasPrefixes ? "\n" : "", done);
    }
    // ### `_createPrefixRegex` creates the matcher for the current prefixes
    _createPrefixRegex() {
      let IRIlist = "", prefixList = "";
      for (const prefixIRI in this._prefixPatterns) {
        const [IRIpattern, prefixPattern2] = this._prefixPatterns[prefixIRI];
        IRIlist += IRIlist ? `|${IRIpattern}` : IRIpattern;
        prefixList += prefixList ? `|${prefixPattern2}` : prefixPattern2;
      }
      return this._prefixRegex = new RegExp(`^(${IRIlist})([_a-zA-Z0-9](?:\\.?[\\-_a-zA-Z0-9])*)$|^(?:${prefixList})`);
    }
    // ### `blank` creates a blank node with the given content
    blank(predicate, object) {
      let children = predicate, child, length;
      if (predicate === void 0)
        children = [];
      else if (predicate.termType)
        children = [{ predicate, object }];
      else if (!("length" in predicate))
        children = [predicate];
      switch (length = children.length) {
        // Generate an empty blank node
        case 0:
          return new SerializedTerm("[]");
        // Generate a non-nested one-triple blank node
        case 1:
          child = children[0];
          if (!(child.object instanceof SerializedTerm))
            return new SerializedTerm(`[ ${this._encodePredicate(child.predicate)} ${this._encodeObject(child.object)} ]`);
        // Generate a multi-triple or nested blank node
        default:
          let contents = "[";
          for (let i = 0; i < length; i++) {
            child = children[i];
            if (child.predicate.equals(predicate))
              contents += `, ${this._encodeObject(child.object)}`;
            else {
              contents += `${(i ? ";\n  " : "\n  ") + this._encodePredicate(child.predicate)} ${this._encodeObject(child.object)}`;
              predicate = child.predicate;
            }
          }
          return new SerializedTerm(`${contents}
]`);
      }
    }
    // ### `list` creates a list node with the given content
    list(elements) {
      const length = elements && elements.length || 0, contents = new Array(length);
      for (let i = 0; i < length; i++)
        contents[i] = this._encodeObject(elements[i]);
      return new SerializedTerm(`(${contents.join(" ")})`);
    }
    // ### `end` signals the end of the output stream
    end(done) {
      this._endStatement();
      this._write = this._blockedWrite;
      let singleDone = done && ((error, result) => {
        singleDone = null, done(error, result);
      });
      if (this._endStream) {
        try {
          return this._outputStream.end(singleDone);
        } catch (error) {
        }
      }
      singleDone && singleDone();
    }
  };
  function characterReplacer(character) {
    let result = escapedCharacters[character];
    if (result === void 0) {
      if (character.length === 1) {
        result = character.charCodeAt(0).toString(16);
        result = "\\u0000".substr(0, 6 - result.length) + result;
      } else {
        result = ((character.charCodeAt(0) - 55296) * 1024 + character.charCodeAt(1) + 9216).toString(16);
        result = "\\U00000000".substr(0, 10 - result.length) + result;
      }
    }
    return result;
  }
  function canonicalCharacterReplacer(character) {
    let result = escapedCharacters[character];
    if (result === void 0) {
      result = character.charCodeAt(0).toString(16).toUpperCase();
      result = "\\u0000".substr(0, 6 - result.length) + result;
    }
    return result;
  }

  // ../oldm-n3/src/oldm-n3.mjs
  var solidNamespace = "http://www.w3.org/ns/solid/terms#";
  var rdfNamespace = "http://www.w3.org/1999/02/22-rdf-syntax-ns#";
  var n3Parser = (input, uri, type) => {
    const parser = new N3Parser({ baseIRI: uri, format: type });
    const prefixes2 = /* @__PURE__ */ Object.create(null);
    const quads = parser.parse(input, null, (prefix, url) => {
      prefixes2[prefix] = url.id;
    });
    return { quads, prefixes: prefixes2 };
  };
  var ResourceWriter = class extends N3Writer {
    constructor(source, options) {
      super({ ...options, prefixes: {} });
      this.usedPrefixes = /* @__PURE__ */ new Set();
      this.relative = options.relative ?? true;
      this.source = source;
      this.entries = Object.entries(options.prefixes);
    }
    _encodeIriOrBlank(term) {
      if (term.termType != "NamedNode" || this._lineMode) return super._encodeIriOrBlank(term);
      const iri = absoluteIRI(term.value);
      const prefixed = turtlePrefixedIRI(iri, this.entries);
      if (prefixed !== null) {
        this.usedPrefixes.add(prefixed.slice(0, prefixed.indexOf(":")));
        return prefixed;
      }
      return `<${this.relative ? this.source.relativeURI(iri) : iri}>`;
    }
    declarations() {
      return this.entries.filter(([prefix]) => this.usedPrefixes.has(prefix)).map(([prefix, iri]) => `@prefix ${prefix}: <${iri}> .
`).join("");
    }
  };
  var n3Writer = (source) => {
    return new Promise((resolve, reject) => {
      const prefixes2 = source.prefixDeclarations("source");
      const writer = new ResourceWriter(source, { format: source.mimetype, prefixes: prefixes2 });
      const xsd4 = source.prefixes.xsd;
      const { quad: quad2, namedNode: namedNode2, literal: literal3, blankNode: blankNode2 } = N3DataFactory_default;
      const blankNodes = /* @__PURE__ */ new Map();
      const getClassPredicates = (subject) => {
        const predicates = [];
        let classNames = subject.a;
        if (!classNames) {
          return predicates;
        }
        if (!Array.isArray(classNames) || classNames instanceof Collection) {
          classNames = [classNames];
        }
        for (const name of classNames) {
          predicates.push({
            predicate: namedNode2(rdfType),
            object: typeof name == "string" || name?.id ? namedNode2(source.fullURI(name)) : getObject(name)
          });
        }
        return predicates;
      };
      const writeProperties = (subjectNode, subject) => {
        if (!subject) {
          return;
        }
        let preds = getPredicates(subject);
        for (let pred of preds) {
          if (!Array.isArray(pred.object)) {
            pred.object = [pred.object];
          }
          for (let o of pred.object) {
            writer.addQuad(quad2(
              subjectNode,
              pred.predicate,
              o
            ));
          }
        }
      };
      const getPredicates = (object) => {
        let preds = getClassPredicates(object);
        Object.entries(object).forEach((entry) => {
          const predicate = entry[0];
          if (predicate == "id" || predicate == "a") {
            return;
          }
          let object2 = entry[1];
          const fullPred = source.fullURI(predicate);
          let pred = {
            predicate: namedNode2(fullPred)
          };
          pred.object = Array.isArray(object2) && !(object2 instanceof Collection) ? object2.map(getObject) : getObject(object2);
          preds.push(pred);
        });
        return preds;
      };
      const getLiteral = (object) => {
        const language = object?.language;
        let type = source.getType(object) || void 0;
        if (language) {
          type = language;
        } else if (type) {
          if (type == xsd4 + source.context.separator + "string" || type == xsd4 + source.context.separator + "number") {
            type = void 0;
          } else {
            type = source.fullURI(type);
          }
          type = namedNode2(type);
        }
        if (object instanceof String) {
          object = "" + object;
        } else if (object instanceof Number) {
          object = +object;
        }
        return literal3(object, type);
      };
      const isLiteral2 = (value) => {
        return value instanceof String || value instanceof Number || typeof value == "boolean" || typeof value == "string" || typeof value == "number";
      };
      const getCollection = (object) => {
        let list = [];
        for (let value of object) {
          if (isLiteral2(value)) {
            list.push(getLiteral(value));
          } else if (value.id) {
            list.push(namedNode2(value.id));
          } else {
            list.push(getBlankNode(value));
          }
        }
        return writer.list(list);
      };
      const getBlankNode = (object) => {
        if (!blankNodes.has(object)) {
          const node = blankNode2();
          blankNodes.set(object, node);
          writeProperties(node, object);
        }
        return blankNodes.get(object);
      };
      const getObject = (value) => {
        if (value instanceof NamedNode) {
          return namedNode2(value.id);
        }
        if (value instanceof BlankNode) {
          return getBlankNode(value);
        }
        if (value instanceof Collection) {
          return getCollection(value);
        }
        if (isLiteral2(value)) {
          return getLiteral(value);
        }
        throw new TypeError("oldm-n3: Cannot write an unsupported RDF object");
      };
      Object.entries(source.subjects).forEach(([id, subject]) => {
        writeProperties(namedNode2(id), subject);
      });
      for (const root of source.anonymousSubjects ?? []) {
        getBlankNode(root);
      }
      writer.end((error, result) => {
        if (!error) {
          resolve(writer._lineMode ? result : `@base <${absoluteIRI(source.baseURI)}> .
` + writer.declarations() + result);
        } else {
          reject(error);
        }
      });
    });
  };
  var n3PatchWriter = async (source) => {
    if (source.originalSource == null) {
      throw new Error("Cannot generate a patch without the original graph source");
    }
    const currentSource = await n3Writer(source);
    const original = n3Parser(source.originalSource, source.url, source.mimetype).quads;
    const current = n3Parser(currentSource, source.url, source.mimetype).quads;
    const patch = solidPatchChanges(original, current, {
      quad: N3DataFactory_default.quad,
      variable: N3DataFactory_default.variable,
      blankNode: N3DataFactory_default.blankNode
    });
    return serializePatch(source, patch.inserts, patch.deletes, patch.where);
  };
  function diffQuads(original, current) {
    const originalByKey = new Map(original.map((quad2) => [quadKey(quad2), quad2]));
    const currentByKey = new Map(current.map((quad2) => [quadKey(quad2), quad2]));
    const deletes = [];
    const inserts = [];
    for (const [key, quad2] of originalByKey) {
      if (!currentByKey.has(key)) {
        deletes.push(quad2);
      }
    }
    for (const [key, quad2] of currentByKey) {
      if (!originalByKey.has(key)) {
        inserts.push(quad2);
      }
    }
    return { inserts, deletes };
  }
  function quadKey(quad2) {
    return [
      termKey(quad2.subject),
      termKey(quad2.predicate),
      termKey(quad2.object),
      termKey(quad2.graph)
    ].join(" ");
  }
  function termKey(term) {
    if (!term) {
      return "";
    }
    if (term.termType == "Literal") {
      return [
        "Literal",
        term.value,
        term.language ?? "",
        term.datatype?.value ?? term.datatype?.id ?? ""
      ].join("\0");
    }
    return `${term.termType}\0${term.value ?? term.id ?? ""}`;
  }
  function solidPatchChanges(original, current, factory) {
    const originalAnonymous = anonymousUnits(original);
    const currentAnonymous = anonymousUnits(current);
    const { deletedUnits, insertedUnits } = diffAnonymousUnits(originalAnonymous.units, currentAnonymous.units);
    const anonymousDeletes = [];
    const anonymousInserts = [];
    const where = [];
    const originalTerms = /* @__PURE__ */ new Map();
    const replacementTerms = /* @__PURE__ */ new Map();
    for (const unit of deletedUnits) {
      assertOwnedAnonymousUnit(unit, "delete");
      const variableQuads = mapBlankNodes(
        unit.quads,
        (name) => factory.variable(name),
        factory.quad,
        "old",
        originalTerms
      );
      where.push(...variableQuads);
      anonymousDeletes.push(...variableQuads);
    }
    for (const unit of insertedUnits) {
      assertOwnedAnonymousUnit(unit, "insert");
      const insertedQuads = mapBlankNodes(
        unit.quads,
        (name) => factory.blankNode(name),
        factory.quad,
        "insert",
        replacementTerms
      );
      anonymousInserts.push(...insertedQuads);
    }
    const plainOriginal = original.filter((quad2) => !originalAnonymous.quadKeys.has(quadKey(quad2)));
    const plainCurrent = current.filter((quad2) => !currentAnonymous.quadKeys.has(quadKey(quad2)));
    const plainDiff = diffQuads(plainOriginal, plainCurrent);
    assertPatchable(plainDiff.inserts, "insert changes outside an owned anonymous value");
    assertPatchable(plainDiff.deletes, "delete changes outside an owned anonymous value");
    return {
      where,
      deletes: [...plainDiff.deletes, ...anonymousDeletes],
      inserts: [...plainDiff.inserts, ...anonymousInserts]
    };
  }
  function anonymousUnits(quads) {
    const outgoing = blankSubjectIndex(quads);
    const incoming = blankObjectIndex(quads);
    const units = [];
    const quadKeys = /* @__PURE__ */ new Set();
    for (const edge of quads) {
      if (!isBlankNode(edge.object) || isBlankNode(edge.subject)) {
        continue;
      }
      const closure = blankNodeClosure(edge.object, outgoing);
      const canonical = canonicalBlankNode(edge.object, outgoing);
      const unitQuads = [edge, ...closure.quads];
      for (const quad2 of unitQuads) {
        quadKeys.add(quadKey(quad2));
      }
      units.push({
        edge,
        quads: unitQuads,
        blankNodeIds: closure.blankNodeIds,
        incoming,
        cyclic: closure.cyclic || canonical.cyclic,
        signature: [termKey(edge.subject), termKey(edge.predicate), canonical.key].join(" ")
      });
    }
    return { units, quadKeys };
  }
  function blankSubjectIndex(quads) {
    const index = /* @__PURE__ */ new Map();
    for (const quad2 of quads) {
      if (!isBlankNode(quad2.subject)) {
        continue;
      }
      const id = termValue(quad2.subject);
      if (!index.has(id)) {
        index.set(id, []);
      }
      index.get(id).push(quad2);
    }
    return index;
  }
  function blankObjectIndex(quads) {
    const index = /* @__PURE__ */ new Map();
    for (const quad2 of quads) {
      if (!isBlankNode(quad2.object)) {
        continue;
      }
      const id = termValue(quad2.object);
      if (!index.has(id)) {
        index.set(id, []);
      }
      index.get(id).push(quad2);
    }
    return index;
  }
  function blankNodeClosure(root, outgoing) {
    const blankNodeIds = /* @__PURE__ */ new Set();
    const quads = [];
    const stack = [root];
    let cyclic = false;
    while (stack.length) {
      const term = stack.pop();
      const id = termValue(term);
      if (blankNodeIds.has(id)) {
        cyclic = true;
        continue;
      }
      blankNodeIds.add(id);
      for (const quad2 of outgoing.get(id) ?? []) {
        quads.push(quad2);
        if (isBlankNode(quad2.object)) {
          stack.push(quad2.object);
        }
      }
    }
    return { quads, blankNodeIds, cyclic };
  }
  function canonicalBlankNode(term, outgoing, memo = /* @__PURE__ */ new Map(), path = /* @__PURE__ */ new Set()) {
    const id = termValue(term);
    if (memo.has(id)) {
      return memo.get(id);
    }
    if (path.has(id)) {
      return { key: "[cycle]", cyclic: true };
    }
    path.add(id);
    let cyclic = false;
    const properties = (outgoing.get(id) ?? []).map((quad2) => {
      const object = canonicalTerm(quad2.object, outgoing, memo, path);
      cyclic ||= object.cyclic;
      return `${termKey(quad2.predicate)} ${object.key}`;
    }).sort();
    path.delete(id);
    const result = {
      key: `BlankNode(${properties.join("|")})`,
      cyclic
    };
    memo.set(id, result);
    return result;
  }
  function canonicalTerm(term, outgoing, memo, path) {
    if (isBlankNode(term)) {
      return canonicalBlankNode(term, outgoing, memo, path);
    }
    return { key: termKey(term), cyclic: false };
  }
  function diffAnonymousUnits(original, current) {
    const originalBySignature = groupUnitsBySignature(original);
    const currentBySignature = groupUnitsBySignature(current);
    const signatures = /* @__PURE__ */ new Set([...originalBySignature.keys(), ...currentBySignature.keys()]);
    const deletedUnits = [];
    const insertedUnits = [];
    for (const signature of signatures) {
      const originalUnits = originalBySignature.get(signature) ?? [];
      const currentUnits = currentBySignature.get(signature) ?? [];
      const unchanged = Math.min(originalUnits.length, currentUnits.length);
      deletedUnits.push(...originalUnits.slice(unchanged));
      insertedUnits.push(...currentUnits.slice(unchanged));
    }
    return { deletedUnits, insertedUnits };
  }
  function groupUnitsBySignature(units) {
    const grouped = /* @__PURE__ */ new Map();
    for (const unit of units) {
      if (!grouped.has(unit.signature)) {
        grouped.set(unit.signature, []);
      }
      grouped.get(unit.signature).push(unit);
    }
    return grouped;
  }
  function assertOwnedAnonymousUnit(unit, operation) {
    if (unit.cyclic) {
      throw new Error(`Cannot generate a Solid PATCH to ${operation} a cyclic anonymous value; use graph.write() and PUT instead`);
    }
    for (const id of unit.blankNodeIds) {
      const incoming = unit.incoming.get(id) ?? [];
      if (incoming.length != 1) {
        throw new Error(`Cannot generate a Solid PATCH to ${operation} a shared anonymous value; use graph.write() and PUT instead`);
      }
    }
  }
  function mapBlankNodes(quads, createTerm, createQuad, prefix, terms) {
    const mapTerm = (term) => {
      if (!isBlankNode(term)) {
        return term;
      }
      const id = termValue(term);
      if (!terms.has(id)) {
        terms.set(id, createTerm(`${prefix}${terms.size}`));
      }
      return terms.get(id);
    };
    return quads.map((quad2) => createQuad(mapTerm(quad2.subject), quad2.predicate, mapTerm(quad2.object), quad2.graph));
  }
  function assertPatchable(quads, operation) {
    const hasBlankNode = quads.some(
      (quad2) => isBlankNode(quad2.subject) || isBlankNode(quad2.predicate) || isBlankNode(quad2.object)
    );
    if (hasBlankNode) {
      throw new Error(`Cannot generate a Solid PATCH with blank nodes in ${operation}; use graph.write() and PUT instead`);
    }
  }
  function isBlankNode(term) {
    return term?.termType == "BlankNode";
  }
  function termValue(term) {
    return term?.value ?? term?.id ?? "";
  }
  function serializePatch(source, inserts, deletes, where = []) {
    const prefixes2 = {
      ...source.prefixDeclarations("source")
    };
    if (quadsUseNamespace([...where, ...deletes, ...inserts], rdfNamespace)) {
      prefixes2.rdf ??= rdfNamespace;
    }
    prefixes2.solid = solidNamespace;
    const writer = new ResourceWriter(source, {
      format: "text/turtle",
      prefixes: prefixes2,
      relative: false
    });
    writer.usedPrefixes.add("solid");
    const predicates = [];
    if (where.length) {
      predicates.push(`solid:where ${formula(writer, where)}`);
    }
    if (deletes.length) {
      predicates.push(`solid:deletes ${formula(writer, deletes)}`);
    }
    if (inserts.length) {
      predicates.push(`solid:inserts ${formula(writer, inserts)}`);
    }
    let patch = `_:patch a solid:InsertDeletePatch`;
    if (predicates.length) {
      patch += ";\n	" + predicates.join(";\n	");
    }
    return writer.declarations() + `
${patch} .
`;
  }
  function quadsUseNamespace(quads, namespace) {
    return quads.some(
      (quad2) => termUsesNamespace(quad2.subject, namespace) || termUsesNamespace(quad2.predicate, namespace) || termUsesNamespace(quad2.object, namespace)
    );
  }
  function termUsesNamespace(term, namespace) {
    return term?.termType == "NamedNode" && termValue(term).startsWith(namespace);
  }
  function formula(writer, quads) {
    if (!quads.length) {
      return "{}";
    }
    const lines = quads.map((quad2) => `
		${writer.quadToString(quad2.subject, quad2.predicate, quad2.object).trim()}`);
    return `{${lines.join("")}
	}`;
  }

  // ../oldm/src/index.mjs
  var { default: _coreDefault, ...core } = oldm_exports;
  var oldm2 = {
    context(options = {}) {
      const {
        parser = n3Parser,
        writer = n3Writer,
        patchWriter = n3PatchWriter,
        ...contextOptions
      } = options;
      return oldm({
        ...contextOptions,
        parser,
        writer,
        patchWriter
      });
    },
    ...core,
    ...oldm_n3_exports
  };
  globalThis.oldm = oldm2;
  var src_default = oldm2;

  // src/oldmmw.mjs
  function oldmmw(options) {
    options = Object.assign({
      contentType: "text/turtle"
    }, options);
    const context = options.context ?? src_default.context(options);
    async function oldmmw2(req, next) {
      if (!req.headers.get("Accept")) {
        req = req.with({
          headers: {
            "Accept": options.accept ?? options.contentType
          }
        });
      }
      if (req.method !== "GET" && req.method !== "HEAD") {
        if (req.data && typeof req.data == "object" && !(req.data instanceof ReadableStream)) {
          const contentType = req.headers.get("Content-Type");
          if (!contentType || isPlainText(contentType)) {
            req = req.with({
              headers: {
                "Content-Type": options.contentType
              }
            });
          }
          if (isLinkedData(req.headers.get("Content-Type"))) {
            req = req.with({
              body: await writeRequestData(req)
            });
          }
        }
      }
      let res = await next(req);
      if (res && isLinkedData(res.headers?.get("Content-Type"))) {
        return res.with({
          body: await parseResponseData(req, res)
        });
      }
      return res;
    }
    async function writeRequestData(req) {
      try {
        return await context.writer(req.data);
      } catch (error) {
        let message = "oldmmw: could not write request data as " + req.headers.get("Content-Type") + " for " + req.url;
        if (context.writer === src_default.context().writer) {
          message += "; the default writer expects an OLDM Graph";
        }
        throw linkedDataError(message, error, req);
      }
    }
    async function parseResponseData(req, res) {
      const contentType = res.headers.get("Content-Type");
      const body = await res.clone().text();
      try {
        return context.parse(body, req.url, contentType);
      } catch (error) {
        if (!res.ok) {
          return body;
        }
        const message = "oldmmw: could not parse " + contentType + " response from " + req.url;
        throw linkedDataError(message, error, req, res);
      }
    }
    oldmmw2.context = context;
    return oldmmw2;
  }
  function linkedDataError(message, cause, request, response) {
    const error = new Error(message, { cause });
    error.request = request;
    if (response) {
      error.response = response;
    }
    return error;
  }
  var mimetypes = [
    /^text\/turtle\b/,
    /^application\/n-quads\b/,
    /^text\/x-nquads\b/,
    /^application\/n-triples\b/,
    /^application\/trig\b/
  ];
  function isLinkedData(contentType) {
    for (const re of mimetypes) {
      if (re.exec(contentType)) {
        return true;
      }
    }
    return false;
  }
  function isPlainText(contentType) {
    return /^text\/plain\b/.exec(contentType);
  }

  // src/index.mjs
  var index_default = oldmmw;

  // src/browser.mjs
  if (!globalThis.oldmmw) {
    globalThis.oldmmw = index_default;
  }
  var browser_default = index_default;
})();
//# sourceMappingURL=browser.js.map
