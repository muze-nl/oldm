import {absoluteIRI, expandIRI, shortenIRI, relativeIRI, resolveNamespaceReference} from './iri.mjs'

// Stop as soon as a matching namespace is found; avoid materializing all
// context prefixes for every property in a combined graph view.
function* orderedPrefixes(context)
{
	for (const prefix of context.prefixOrder) {
		yield [prefix, context.prefixes[prefix]]
	}
}

export default function oldm(options)
{
	return new Context(options)
}

export const rdfType = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type'
const rdfFirst = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#first'
const rdfRest = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#rest'

export const aliases = {
	'http://schema.org/': 'https://schema.org/'
}

export const prefixes = {
	acl:    'http://www.w3.org/ns/auth/acl#',
	acp:    'http://www.w3.org/ns/solid/acp#',
	dcterms:'http://purl.org/dc/terms/',
	foaf:   'http://xmlns.com/foaf/0.1/',
	ldn:    'https://www.w3.org/ns/ldn#',
	ldp:    'http://www.w3.org/ns/ldp#',
	notify: 'http://www.w3.org/ns/solid/notifications#',
	oidc:   'http://www.w3.org/ns/solid/oidc#',
	owl:    'http://www.w3.org/2002/07/owl#',
	pim:    'http://www.w3.org/ns/pim/space#',
	rdf:    'http://www.w3.org/1999/02/22-rdf-syntax-ns#',
	rdfs:   'http://www.w3.org/2000/01/rdf-schema#',
	schema: 'https://schema.org/',
	solid:  'http://www.w3.org/ns/solid/terms#',
	stat:   'http://www.w3.org/ns/posix/stat#',
	turtle: 'http://www.w3.org/ns/iana/media-types/text/turtle#',
	vcard:  'http://www.w3.org/2006/vcard/ns#',
	xsd:    'http://www.w3.org/2001/XMLSchema#'
}

export function literal(value, options={})
{
	let result
	if (typeof value == 'string' || value instanceof String) {
		result = new String(value)
	}
	else if (typeof value == 'number' || value instanceof Number) {
		result = new Number(value)
	}
	else {
		throw new TypeError('literal expects a string or number')
	}

	const type = options.type ?? value?.type
	const language = options.language ?? value?.language
	if (type !== undefined) {
		result.type = absoluteIRI(type)
	}
	if (language !== undefined) {
		result.language = language
	}
	return result
}

export function one(values, whichOne='last')
{
	let result = values
	if (Array.isArray(values)) {
		if (whichOne=='last') {
			result = values[values.length-1]
		} else if (whichOne=='first') {
			result = values[0]
		} else if (typeof whichOne=='function') {
			result = whichOne(values)			
		} else {
			throw new Error('Unknown value for whichOne parameter')
		}
	}
	return result
}

export function many(values)
{
	if (Array.isArray(values)) {
		return values
	}
	if (values == null) {
		return []
	}
	return [values]
}

export function first(...values)
{
	for (const value of values) {
		if (value!==null && value!==undefined) {
			return value
		}
	}
	return null
}

function values(value)
{
	if (Array.isArray(value) && !(value instanceof Collection)) {
		return value
	}
	if (value === undefined) {
		return []
	}
	return [value]
}

function mergeValue(existing, value, graph, property)
{
	const result = values(existing)
	for (const item of values(value)) {
		const comparable = comparisonValue(item, graph, property)
		if (!result.some(existingItem => sameValue(comparisonValue(existingItem, graph, property), comparable))) {
			result.push(item)
		}
	}
	if (result.length == 0) {
		return undefined
	}
	if (result.length == 1) {
		return result[0]
	}
	return result
}

function sameValue(left, right)
{
	if (left === right) {
		return true
	}
	if (left instanceof NamedNode && right instanceof NamedNode) {
		return left.id == right.id
	}
	if (left instanceof NamedNode && typeof right == 'string') {
		return left.id == right
	}
	if (typeof left == 'string' && right instanceof NamedNode) {
		return left == right.id
	}
	if (left instanceof Collection && right instanceof Collection) {
		return left.length == right.length
			&& left.every((item, index) => sameValue(item, right[index]))
	}
	if (isLiteral(left) && isLiteral(right)) {
		return String(left) == String(right)
			&& left?.type == right?.type
			&& (left?.language ?? '') == (right?.language ?? '')
	}
	return false
}

function comparisonValue(value, graph, property)
{
	// A primitive string in .a is a class IRI. Only boxed strings are literals here.
	if (property == 'a' && typeof value == 'string') {
		return value
	}
	if (!graph || (typeof value != 'string' && !(value instanceof String))) {
		return value
	}
	const defaultType = value.language
		? 'http://www.w3.org/1999/02/22-rdf-syntax-ns#langString'
		: 'http://www.w3.org/2001/XMLSchema#string'
	return literal(value, {
		type: graph.fullURI(value.type ?? defaultType),
		language: value.language ?? ''
	})
}


function sameSourceValue(left, right)
{
	if (left === right) {
		return true
	}
	if (left instanceof NamedNode && right instanceof NamedNode) {
		return left.id == right.id
	}
	if (left instanceof NamedNode && typeof right == 'string') {
		return left.id == right
	}
	if (typeof left == 'string' && right instanceof NamedNode) {
		return left == right.id
	}
	if (left instanceof Collection && right instanceof Collection) {
		return left.length == right.length
			&& left.every((item, index) => sameSourceValue(item, right[index]))
	}
	if (isLiteral(left) && isLiteral(right)) {
		const leftType = left?.type
		const rightType = right?.type
		const leftLanguage = left?.language
		const rightLanguage = right?.language
		return String(left) == String(right)
			&& (!leftType || !rightType || leftType == rightType)
			&& (!leftLanguage || !rightLanguage || leftLanguage == rightLanguage)
	}
	return false
}

function resolveValue(value, subjects, context)
{
	if (value instanceof Collection) {
		const collection = new Collection(context)
		for (const item of value) {
			collection.push(resolveValue(item, subjects, context))
		}
		return collection
	}
	if (Array.isArray(value)) {
		return value.map(item => resolveValue(item, subjects, context))
	}
	if (value instanceof NamedNode && subjects[value.id]) {
		return subjects[value.id]
	}
	return value
}

function isLiteral(value)
{
	return (
		value instanceof String
		|| value instanceof Number
		|| typeof value == 'boolean'
		|| typeof value == 'string'
		|| typeof value == 'number'
	)
}

export class Context {
	#buildingSubjects = false

	constructor(options)
	{
		const clientPrefixes = options?.prefixes ?? {}
		this.prefixes = {...prefixes, ...clientPrefixes}
		this.prefixOrder = [
			...Object.keys(clientPrefixes),
			...Object.keys(prefixes).filter(prefix => !(prefix in clientPrefixes))
		]
		if (!this.prefixes['xsd']) {
			this.prefixes['xsd'] = 'http://www.w3.org/2001/XMLSchema#'
			this.prefixOrder.push('xsd')
		}
		this.parser = options?.parser
		this.writer = options?.writer
		this.patchWriter = options?.patchWriter
		this.graphs = []
		this.graphsByUrl = Object.create(null)
		this.defaultGraph = options?.defaultGraph ?? null
		this.separator = options?.separator ?? '$'
		this.baseURI = options?.baseURI
		this.aliases = {...aliases, ...(options?.aliases ?? {})}

		Object.defineProperty(this, 'subjects', {
			get() {
				return this.getSubjects()
			}
		})

		Object.defineProperty(this, 'data', {
			get() {
				return Object.values(this.subjects)
			}
		})
	}

	parse(input, url, type)
	{
		const {quads, prefixes} = this.parser(input, url, type)
		if (prefixes) {
			for (let prefix in prefixes) {
				let prefixURL = prefixes[prefix]
				prefixURL = resolveNamespaceReference(prefixURL, url)

				if (!this.prefixes[prefix]) {
					this.prefixes[prefix] = prefixURL
					this.prefixOrder.push(prefix)
				}
			}
		}
		return this.addGraph(new Graph(quads, url, type, prefixes, this, input))
	}

	addGraph(graph)
	{
		if (!graph?.url) {
			throw new Error('Cannot add graph without a url')
		}

		const existing = this.graphsByUrl[graph.url]
		if (existing) {
			const index = this.graphs.indexOf(existing)
			if (index >= 0) {
				this.graphs[index] = graph
			}
		} else {
			this.graphs.push(graph)
		}
		this.graphsByUrl[graph.url] = graph
		return graph
	}

	graph(url)
	{
		return this.graphsByUrl[this.fullURI(url)]
	}

	set(subject, predicate, value, options={})
	{
		return this.resolveGraph(subject, options).set(subject, predicate, value, {prefixPreference: 'context'})
	}

	add(subject, predicate, value, options={})
	{
		return this.resolveGraph(subject, options).add(subject, predicate, value, {prefixPreference: 'context'})
	}

	delete(subject, predicate=null, value=undefined, options={})
	{
		const graph = this.resolveGraph(subject, options)
		if (arguments.length < 3) {
			return graph.delete(subject, predicate, undefined, {prefixPreference: 'context', hasValue: false})
		}
		return graph.delete(subject, predicate, value, {prefixPreference: 'context', hasValue: true})
	}

	resolveGraph(subject, options={})
	{
		if (options.graph) {
			return this.getGraphOption(options.graph)
		}

		if (subject instanceof BlankNode && subject.graph instanceof Graph) {
			return subject.graph
		}

		const id = this.subjectID(subject)
		if (id) {
			const exactGraph = this.graphsByUrl[id]
			if (exactGraph) {
				return exactGraph
			}

			const documentGraph = this.graphsByUrl[this.documentURL(id)]
			if (documentGraph) {
				return documentGraph
			}

			const subjectSources = this.graphs.filter(graph => graph.subjects[id])
			if (subjectSources.length == 1) {
				return subjectSources[0]
			}
			if (subjectSources.length > 1) {
				throw new Error(`Cannot choose a source graph for ${id}. Use context.set/add/delete(..., { graph }) or graph.set/add/delete(...) to choose one explicitly.`)
			}
		}

		if (this.defaultGraph) {
			return this.getGraphOption(this.defaultGraph)
		}

		if (this.graphs.length == 1) {
			return this.graphs[0]
		}

		throw new Error('Cannot choose a source graph. Use context.set/add/delete(..., { graph }) or graph.set/add/delete(...) to choose one explicitly.')
	}

	getGraphOption(graph)
	{
		if (graph instanceof Graph) {
			if (!this.graphs.includes(graph)) {
				throw new Error('The selected graph is not part of this context')
			}
			return graph
		}

		const resolved = this.graph(graph)
		if (!resolved) {
			throw new Error(`Unknown graph: ${graph}`)
		}
		return resolved
	}

	documentURL(id)
	{
		try {
			const url = new URL(id)
			url.hash = ''
			return url.href
		} catch(err) {
			return id
		}
	}

	sources(subject, predicate=null, value=undefined)
	{
		if (!subject) {
			return [...this.graphs]
		}

		if (subject instanceof BlankNode && !(subject instanceof NamedNode)) {
			return this.sourcesForBlankNode(subject, predicate, value, arguments.length >= 3)
		}

		const id = this.subjectID(subject)
		if (!id) {
			return []
		}

		return this.graphs.filter(graph => {
			const graphSubject = graph.subjects[id]
			return graphSubject
				&& this.subjectHasSource(graphSubject, predicate, value, arguments.length >= 3)
		})
	}

	sourcesForBlankNode(subject, predicate, value, hasValue)
	{
		const graph = subject.graph
		if (!(graph instanceof Graph)) {
			return []
		}
		if (this.subjectHasSource(subject, predicate, value, hasValue)) {
			return [graph]
		}
		return []
	}

	subjectHasSource(subject, predicate, value, hasValue)
	{
		if (!predicate) {
			return true
		}

		const property = subject.graph instanceof Graph
			? subject.graph.propertyName(predicate == 'a' ? rdfType : this.fullURI(predicate), 'context')
			: this.propertyName(predicate)
		if (!(property in subject)) {
			return false
		}
		if (!hasValue) {
			return true
		}

		if (property == 'a' && subject.graph instanceof Graph) {
			const graph = subject.graph
			value = graph.normalizeTypeValue(value, 'context')
			const comparable = comparisonValue(value, graph, 'a')
			return values(subject.a).some(item => sameValue(comparisonValue(item, graph, 'a'), comparable))
		}

		return values(subject[property]).some(item => sameSourceValue(item, value))
	}

	subjectID(subject)
	{
		if (subject?.id) {
			return this.fullURI(subject.id)
		}
		if (typeof subject == 'string') {
			return this.fullURI(subject)
		}
		return null
	}

	propertyName(predicate)
	{
		if (predicate?.id) {
			predicate = predicate.id
		}
		const fullPredicate = predicate == 'a' ? rdfType : this.fullURI(predicate)
		if (fullPredicate == rdfType) {
			return 'a'
		}
		return shortenIRI(fullPredicate, orderedPrefixes(this), this.separator, iri => this.canonicalURI(iri))
	}

	get(shortID)
	{
		return this.subjects[this.fullURI(shortID)]
	}

	getSubjects()
	{
		const subjects = Object.create(null)

		this.#buildingSubjects = true
		try {
			for (const graph of this.graphs) {
				for (const id of Object.keys(graph.subjects)) {
					if (!subjects[id]) {
						subjects[id] = this.contextSubject(new NamedNode(id, this))
					}
				}
			}

			for (const graph of this.graphs) {
				for (const [id, subject] of Object.entries(graph.subjects)) {
					this.mergeSubject(subjects[id], subject, subjects)
				}
			}
		} finally {
			this.#buildingSubjects = false
		}

		return subjects
	}

	mergeSubject(target, source, subjects)
	{
		for (const [predicate, value] of Object.entries(source)) {
			if (predicate == 'id') {
				continue
			}

			const contextPredicate = predicate == 'a'
				? 'a'
				: this.propertyName(source.graph.fullURI(predicate, null, 'source'))
			target[contextPredicate] = mergeValue(
				target[contextPredicate],
				resolveValue(value, subjects, this),
				contextPredicate == 'a' ? source.graph : null, contextPredicate
			)
		}
	}

	contextSubject(subject)
	{
		const context = this
		return new Proxy(subject, {
			set(target, property, value, receiver) {
				if (context.#buildingSubjects || typeof property == 'symbol' || property == 'id' || property == 'graph') {
					return Reflect.set(target, property, value, receiver)
				}

				context.set(target.id, property, value)
				context.updateContextProperty(target, property)
				return true
			},

			deleteProperty(target, property) {
				if (context.#buildingSubjects || typeof property == 'symbol' || property == 'id' || property == 'graph') {
					return Reflect.deleteProperty(target, property)
				}

				context.delete(target.id, property)
				context.updateContextProperty(target, property)
				return true
			}
		})
	}

	updateContextProperty(target, property)
	{
		const updated = this.get(target.id)
		if (updated && property in updated) {
			target[property] = updated[property]
		} else {
			delete target[property]
		}
	}

	fullURI(value, separator=null)
	{
		return expandIRI(value, prefix => Object.hasOwn(this.prefixes, prefix) ? this.prefixes[prefix] : undefined, separator ?? this.separator, this.baseURI)
	}

	shortURI(iri, separator=null)
	{
		return shortenIRI(absoluteIRI(iri), orderedPrefixes(this), separator ?? this.separator)
	}

	relativeURI(iri, base=this.baseURI)
	{
		return relativeIRI(iri, base, this.separator)
	}

	canonicalURI(uri)
	{
		uri = String(uri)
		for (const [alias, canonical] of Object.entries(this.aliases)) {
			if (uri.startsWith(alias)) {
				return canonical + uri.substring(alias.length)
			}
		}
		return uri
	}

	setType(literal, shortType)
	{
		if (!shortType) {
			return literal
		}
		if (typeof literal == 'string') {
			literal = new String(literal)
		} else if (typeof literal == 'number') {
			literal = new Number(literal)
		}
		if (typeof literal !== 'object') {
			throw new Error('cannot set type on ',literal,shortType)
		}
		literal.type = this.fullURI(shortType)
		return literal
	}

	getType(literal)
	{
		if (literal && typeof literal == 'object') {
			return literal.type
		}
		return null
	}
}

// Keep independent blank subjects as statements in their own right.
// Determine ownership before edits, so removing a value from a named
// subject never brings its old anonymous description back on write.
function independentSubjects(quads)
{
	const outgoing = new Map()
	const pending = []
	for (const {subject, object} of quads) {
		if (subject.termType == 'BlankNode') {
			if (!outgoing.has(subject.id)) {
				outgoing.set(subject.id, [])
			}
			if (object.termType == 'BlankNode') {
				outgoing.get(subject.id).push(object.id)
			}
		} else if (object.termType == 'BlankNode') {
			pending.push(object.id)
		}
	}

	// Remove everything reachable from named subjects, including cycles.
	while (pending.length) {
		const id = pending.pop()
		const children = outgoing.get(id)
		if (children) {
			outgoing.delete(id)
			for (const child of children) {
				pending.push(child)
			}
		}
	}
	return new Set(outgoing.keys())
}

export class Graph
{
	#blankNodes = Object.create(null)

	constructor(quads, url, mimetype, prefixes, context, originalSource=null)
	{
		this.mimetype = mimetype
		this.url      = url
		this.baseURI = url.split('#')[0]
		this.prefixes = prefixes
		this.context  = context
		this.originalSource = originalSource
		this.subjects = Object.create(null)
		const independent = independentSubjects(quads)
		this.#readCollections(quads, independent)
		for (let quad of quads) {
			let subject
			if (quad.subject.termType=='BlankNode') {
				if (!independent.has(quad.subject.id)
					&& (quad.predicate.id == rdfFirst || quad.predicate.id == rdfRest)) {
					continue
				}
				subject = this.addBlankNode(quad.subject.id)
			} else {
				subject = this.addNamedNode(quad.subject.id)
			}
			subject.addPredicate(quad.predicate.id, quad.object)
		}
		// Only the full graph carries these subjects. A projection of selected
		// named subjects must not accidentally include unrelated statements.
		const subjects = this.subjects
		const anonymous = Array.from(independent, id => this.#blankNodes[id])
		Object.defineProperty(this, 'anonymousSubjects', {
			get() {
				return this.subjects === subjects ? anonymous : []
			}
		})
		if (this.subjects[url]) {
			this.primary = this.subjects[url]
		} else {
			this.primary = null
		}
		Object.defineProperty(this, 'data', {
			get() {
				return Object.values(this.subjects)
			}
		})
	}

	#readCollections(quads, independent)
	{
		const first = new Map()
		const rest = new Map()
		for (const quad of quads) {
			// Independent lists retain their actual first/rest statements,
			// even when the head itself is the subject of other triples.
			if (quad.subject.termType != 'BlankNode' || independent.has(quad.subject.id)) {
				continue
			}
			if (quad.predicate.id == rdfFirst) {
				first.set(quad.subject.id, quad.object)
			}
			else if (quad.predicate.id == rdfRest) {
				rest.set(quad.subject.id, quad.object.id)
			}
		}

		const collections = new Map()
		for (const quad of quads) {
			if (quad.object.termType == 'BlankNode'
				&& quad.predicate.id != rdfRest && first.has(quad.object.id)) {
				collections.set(quad.object.id, this.addCollection(quad.object.id))
			}
		}

		for (const [head, collection] of collections) {
			const visited = new Set()
			let id = head
			while (first.has(id) && !visited.has(id)) {
				visited.add(id)
				collection.push(this.getValue(first.get(id)))
				id = rest.get(id)
			}
		}
	}

	addNamedNode(uri)
	{
		// make sure any relative uri subject ids are fully qualified
		const absURI = this.fullURI(uri)
		if (!this.subjects[absURI]) {
			this.subjects[absURI] = new NamedNode(absURI, this)
		}
		return this.subjects[absURI]
	}

	addBlankNode(id)
	{
		if (!this.#blankNodes[id]) {
			this.#blankNodes[id] = new BlankNode(this)
		}
		return this.#blankNodes[id]
	}

	addCollection(id)
	{
		if (!this.#blankNodes[id]) {
			this.#blankNodes[id] = new Collection(this)
		}
		return this.#blankNodes[id]
	}

	write()
	{
		return this.context.writer(this)
	}

	patch()
	{
		if (!this.context.patchWriter) {
			throw new Error('Cannot generate a patch without a configured patchWriter')
		}
		return this.context.patchWriter(this)
	}

	get(shortID)
	{
		return this.subjects[this.fullURI(shortID)]
	}

	prefixEntries(preference='source')
	{
		const sourcePrefixes = this.prefixes ?? {}
		const sourceOrder = Object.keys(sourcePrefixes)
		const contextPrefixes = this.context.prefixes ?? {}
		const contextOrder = this.context.prefixOrder ?? Object.keys(contextPrefixes)
		const entries = []
		const seen = new Set()
		const seenIRIs = new Set()
		const add = (prefixes, order, skipKnownIRIs=false) => {
			for (const prefix of order) {
				if (!Object.prototype.hasOwnProperty.call(prefixes, prefix)) {
					continue
				}
				const iri = prefixes[prefix]
				if (!seen.has(prefix) && (!skipKnownIRIs || !seenIRIs.has(iri))) {
					entries.push([prefix, iri])
					seen.add(prefix)
					seenIRIs.add(iri)
				}
			}
			for (const prefix of Object.keys(prefixes)) {
				const iri = prefixes[prefix]
				if (!seen.has(prefix) && (!skipKnownIRIs || !seenIRIs.has(iri))) {
					entries.push([prefix, iri])
					seen.add(prefix)
					seenIRIs.add(iri)
				}
			}
		}

		if (preference == 'context') {
			add(contextPrefixes, contextOrder)
			add(sourcePrefixes, sourceOrder, true)
		} else {
			add(sourcePrefixes, sourceOrder)
			add(contextPrefixes, contextOrder, true)
		}
		return entries
	}

	prefixDeclarations(preference='source')
	{
		return Object.fromEntries(this.prefixEntries(preference))
	}

	propertyName(predicate, preference='source')
	{
		if (predicate?.id) {
			predicate = predicate.id
		}
		const fullPredicate = predicate == 'a' ? rdfType : this.fullURI(predicate, null, preference)
		if (predicate == 'a' || fullPredicate == rdfType) {
			return 'a'
		}
		return shortenIRI(fullPredicate, this.prefixEntries('source'), this.context.separator, iri => this.context.canonicalURI(iri))
	}

	set(subject, predicate, value, options={})
	{
		const preference = options.prefixPreference ?? 'source'
		const node = this.ensureSubject(subject, preference)
		const property = this.propertyName(predicate, preference)

		if (property == 'a') {
			node.a = this.normalizeTypeValues(value, preference)
		} else {
			node[property] = this.normalizeValues(value, preference)
		}
		return node
	}

	add(subject, predicate, value, options={})
	{
		const preference = options.prefixPreference ?? 'source'
		const node = this.ensureSubject(subject, preference)
		const property = this.propertyName(predicate, preference)
		const newValue = property == 'a'
			? this.normalizeTypeValues(value, preference)
			: this.normalizeValues(value, preference)

		node[property] = mergeValue(node[property], newValue, this, property)
		return node
	}

	delete(subject, predicate=null, value=undefined, options={})
	{
		const preference = options.prefixPreference ?? 'source'
		const hasValue = options.hasValue ?? arguments.length >= 3
		const node = this.findSubject(subject, preference)
		if (!node) {
			return false
		}

		if (!predicate) {
			if (node.id) {
				delete this.subjects[node.id]
				if (this.primary === node) {
					this.primary = null
				}
			}
			return true
		}

		const property = this.propertyName(predicate, preference)
		if (!(property in node)) {
			return false
		}

		if (!hasValue) {
			delete node[property]
			return true
		}

		const deleteValues = (property == 'a'
			? values(this.normalizeTypeValues(value, preference))
			: values(this.normalizeValues(value, preference)))
			.map(item => comparisonValue(item, this, property))
		const remaining = values(node[property])
			.filter(item => !deleteValues.some(deleteValue => sameValue(comparisonValue(item, this, property), deleteValue)))

		if (remaining.length == values(node[property]).length) {
			return false
		}
		if (remaining.length == 0) {
			delete node[property]
		} else if (remaining.length == 1) {
			node[property] = remaining[0]
		} else {
			node[property] = remaining
		}
		return true
	}

	ensureSubject(subject, preference='source')
	{
		if (subject instanceof BlankNode && !(subject instanceof NamedNode)) {
			if (subject.graph !== this) {
				throw new Error('Cannot write a blank node into a different graph')
			}
			return subject
		}

		if (subject instanceof NamedNode) {
			return this.addNamedNode(subject.id)
		}

		return this.addNamedNode(this.fullURI(subject, null, preference))
	}

	findSubject(subject, preference='source')
	{
		if (subject instanceof BlankNode && !(subject instanceof NamedNode)) {
			return subject.graph === this ? subject : null
		}
		const id = subject?.id ? subject.id : this.fullURI(subject, null, preference)
		return this.subjects[id]
	}

	normalizeValues(value, preference='source')
	{
		if (Array.isArray(value) && !(value instanceof Collection)) {
			return value.map(item => this.normalizeValue(item, preference))
		}
		return this.normalizeValue(value, preference)
	}

	normalizeValue(value, preference='source')
	{
		if (value instanceof Collection) {
			const collection = new Collection(this)
			for (const item of value) {
				collection.push(this.normalizeValue(item, preference))
			}
			return collection
		}
		if (value instanceof NamedNode) {
			return this.addNamedNode(value.id)
		}
		if (value instanceof BlankNode) {
			if (value.graph !== this) {
				throw new Error('Cannot write a blank node into a different graph')
			}
			return value
		}
		if ((value instanceof String || value instanceof Number)
			&& value.type !== undefined) {
			const type = this.fullURI(value.type, null, preference)
			if (type !== value.type) {
				return literal(value, {type})
			}
		}
		if (this.looksLikeURI(value, preference)) {
			return this.addNamedNode(this.fullURI(value, null, preference))
		}
		return value
	}

	normalizeTypeValues(value, preference='source')
	{
		if (Array.isArray(value) && !(value instanceof Collection)) {
			return value.map(item => this.normalizeTypeValue(item, preference))
		}
		return this.normalizeTypeValue(value, preference)
	}

	normalizeTypeValue(value, preference='source')
	{
		if (value instanceof Collection && value.graph === this) {
			return value
		}
		if (value instanceof String || value instanceof Number || value instanceof Collection
			|| (value instanceof BlankNode && !(value instanceof NamedNode))) {
			return this.normalizeValue(value, preference)
		}
		return this.fullURI(value, null, preference)
	}

	looksLikeURI(value, preference='source')
	{
		if (typeof value != 'string') {
			return false
		}
		if (/^[a-z][a-z0-9+.-]*:/i.test(value)) {
			return true
		}
		const index = value.indexOf(this.context.separator)
		return index >= 0 && this.prefixEntries(preference).some(([prefix]) => prefix == value.slice(0, index))
	}

	fullURI(value, separator=null, preference='source')
	{
		return expandIRI(value, prefix => this.prefixEntries(preference).find(([name]) => name == prefix)?.[1], separator ?? this.context.separator, this.baseURI)
	}

	shortURI(iri, separator=null, preference='source')
	{
		return shortenIRI(absoluteIRI(iri), this.prefixEntries(preference), separator ?? this.context.separator)
	}

	relativeURI(iri, base=this.baseURI)
	{
		return relativeIRI(iri, base, this.context.separator)
	}

	/**
	 * This sets the type of a literal, usually one of the xsd types
	 */
	setType(literal, type)
	{
		const fullType = this.fullURI(type)
		return this.context.setType(literal, fullType)
	}

	/**
	 * This returns the type of a literal, or null
	 */
	getType(literal)
	{
		return this.context.getType(literal)
	}

	setLanguage(value, language)
	{
		if (typeof value == 'string' || typeof value == 'number') {
			value = literal(value)
		}
		if (typeof value !== 'object') {
			throw new Error('cannot set language on ',value)
		}
		value.language = language
		return value
	}

	getValue(object)
	{
		let result
		if (object.termType=='Literal') {
			result = object.value
			let datatype = object.datatype?.id
			if (datatype) {
				result = this.setType(result, datatype)
			}
			let language = object.language
			if (language) {
				result = literal(result, {language})
			}
		} else if (object.termType=='BlankNode') {
			result = this.addBlankNode(object.id)
		} else {
			result = this.addNamedNode(object.id)
		}
		return result
	}


}

export class BlankNode
{

	constructor(graph)
	{
		Object.defineProperty(this, 'graph', {
			value: graph,
			writable: false,
			enumerable: false
		})
	}

	addPredicate(predicate, object)
	{
		if (predicate.id) {
			predicate = predicate.id
		}
		if (predicate==rdfType) {
			const type = object.termType == 'NamedNode' ? object.id : this.graph.getValue(object)
			this.addType(object.termType == 'Literal' && typeof type == 'string' ? literal(type) : type)
		} else {
			const value = this.graph.getValue(object)
			predicate = this.graph.propertyName(predicate)
			if (!this[predicate]) {
				this[predicate] = value
			} else if (Array.isArray(this[predicate])) {
				this[predicate].push(value)
			} else {
				this[predicate] = [ this[predicate], value]
			}
		}
	}

	/**
	 * Class IRIs use strings; other rdf:type objects keep their RDF term kind.
	 */
	addType(type)
	{
		type = this.graph.normalizeTypeValue(type)
		if (this.a === undefined) {
			this.a = type
		} else {
			if (!Array.isArray(this.a) || this.a instanceof Collection) {
				this.a = [ this.a ]
			}
			this.a.push(type)
		}
	}
}

export class NamedNode extends BlankNode
{
	constructor(id, graph)
	{
		super(graph)
		Object.defineProperty(this, 'id', {
			value: id,
			writable: false,
			enumerable: true
		})
	}
}

export class Collection extends Array
{
	constructor(graph)
	{
		super()
		Object.defineProperty(this, 'graph', {
			value: graph,
			writable: false,
			enumerable: false
		})
	}
}
