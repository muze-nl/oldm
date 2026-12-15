import tap from 'tap'
import oldm, {Collection, literal, many, one} from '@muze-nl/oldm-core'
import {n3Parser, n3PatchWriter, n3Writer} from '@muze-nl/oldm-n3'

const url = 'https://example.org/profile/card#me'

function createContext(options = {}) {
	return oldm({
		parser: n3Parser,
		writer: n3Writer,
		patchWriter: n3PatchWriter,
		...options
	})
}

function parse(turtle, options = {}) {
	return createContext(options).parse(turtle, url, 'text/turtle')
}

tap.test('a source label can match the spelling of a generated N3 identifier', t => {
	const source = parse(`
		<#me> <urn:both> _:n3-0, [ <urn:name> "inline" ] ; <urn:again> _:n3-0 .
		_:n3-0 <urn:name> "labelled" .
	`)
	const [labelled, inline] = source.primary['urn:both']
	t.not(labelled, inline)
	t.equal(source.primary['urn:again'], labelled)
	t.equal(String(inline['urn:name']), 'inline')
	t.end()
})

tap.test('n3Parser parses Turtle into OLDM public object shape', t => {
	const source = parse(`
@prefix : <#>.
@prefix schema: <http://schema.org/>.
@prefix vcard: <http://www.w3.org/2006/vcard/ns#>.
@prefix foaf: <http://xmlns.com/foaf/0.1/>.

:me
	a schema:Person, foaf:Person;
	vcard:fn "Auke van Slooten";
	foaf:knows :him.

:him
	a schema:Person;
	vcard:fn "Ben Peachey";
	foaf:knows :me.
`)

	t.equal(String(source.primary.vcard$fn), 'Auke van Slooten')
	t.same([...source.primary.a].sort(), ['http://schema.org/Person', 'http://xmlns.com/foaf/0.1/Person'])
	t.equal(source.primary.foaf$knows.id, 'https://example.org/profile/card#him')
	t.equal(String(source.primary.foaf$knows.vcard$fn), 'Ben Peachey')
	t.equal(source.primary.foaf$knows.foaf$knows, source.primary)

	t.end()
})

tap.test('n3Parser preserves xsd datatypes, language tags and collections', t => {
	const source = parse(`
@prefix : <#>.
@prefix schema: <http://schema.org/>.
@prefix vcard: <http://www.w3.org/2006/vcard/ns#>.
@prefix xsd: <http://www.w3.org/2001/XMLSchema#>.

:me
	a schema:Person;
	vcard:bday "1972-09-20"^^xsd:date;
	vcard:fn "Auke"@nl;
	schema:knowsAbout ("web" "solid").
`)

	t.equal(String(source.primary.vcard$bday), '1972-09-20')
	t.equal(source.primary.vcard$bday.type, 'http://www.w3.org/2001/XMLSchema#date')
	t.equal(String(source.primary.vcard$fn), 'Auke')
	t.equal(source.primary.vcard$fn.language, 'nl')
	t.ok(source.primary.schema$knowsAbout instanceof Collection)
	t.same(source.primary.schema$knowsAbout.map(value => String(value)), ['web', 'solid'])

	t.end()
})

tap.test('n3Writer writes a fragment subject relative to the resource URL', async t => {
	const source = parse('<#me> <https://schema.org/name> "Auke".')
	const output = await source.write()
	const roundtripped = parse(output)

	t.match(output, /<#me> schema:name "Auke"\./)
	t.same(Object.keys(roundtripped.subjects), [url])
	t.equal(String(roundtripped.get(url)?.schema$name), 'Auke')
	t.end()
})

tap.test('n3Writer uses an empty prefix for a fragment subject when declared', async t => {
	const source = parse(`
@prefix : <#>.
:me <https://schema.org/name> "Auke".
`)
	const output = await source.write()
	const roundtripped = parse(output)

	t.match(output, /^:me schema:name "Auke"\./m)
	t.same(Object.keys(roundtripped.subjects), [url])
	t.equal(String(roundtripped.get(url)?.schema$name), 'Auke')
	t.end()
})

tap.test('n3Writer preserves an unchanged language-tagged literal', async t => {
	const source = parse(`
@prefix : <#>.
@prefix vcard: <http://www.w3.org/2006/vcard/ns#>.
:me vcard:fn "Hallo"@nl.
`)
	const output = await source.write()
	const roundtripped = parse(output)

	t.equal(String(roundtripped.primary.vcard$fn), 'Hallo')
	t.equal(roundtripped.primary.vcard$fn.language, 'nl')
	t.end()
})

tap.test('n3Writer serializes changed data that can be parsed back', async t => {
	const source = parse(`
@prefix : <#>.
@prefix schema: <http://schema.org/>.
@prefix vcard: <http://www.w3.org/2006/vcard/ns#>.
@prefix foaf: <http://xmlns.com/foaf/0.1/>.
@prefix xsd: <http://www.w3.org/2001/XMLSchema#>.

:me
	a schema:Person;
	vcard:bday "1972-09-20"^^xsd:date;
	vcard:fn "Auke van Slooten"@nl;
	foaf:knows :him;
	schema:knowsAbout ("web" "solid").

:him
	a schema:Person;
	vcard:fn "Ben".
`)

	source.primary.vcard$fn = literal('Auke Cornelis van Slooten', {language: 'nl'})
	source.primary.vcard$nickname = ['Poef', 'Auke']

	const output = await source.write()
	const roundtripped = createContext().parse(output, url, 'text/turtle')

	t.equal(String(roundtripped.primary.vcard$fn), 'Auke Cornelis van Slooten')
	t.equal(roundtripped.primary.vcard$fn.language, 'nl')
	t.equal(String(roundtripped.primary.vcard$bday), '1972-09-20')
	t.equal(roundtripped.primary.vcard$bday.type, 'http://www.w3.org/2001/XMLSchema#date')
	t.equal(roundtripped.primary.foaf$knows.id, 'https://example.org/profile/card#him')
	t.equal(String(roundtripped.primary.foaf$knows.vcard$fn), 'Ben')
	t.same(many(roundtripped.primary.vcard$nickname).map(value => String(value)).sort(), ['Auke', 'Poef'])
	t.same(roundtripped.primary.schema$knowsAbout.map(value => String(value)), ['web', 'solid'])

	t.end()
})


tap.test('n3Writer prefers source prefixes over conflicting client prefixes', async t => {
	const source = parse(`
@prefix : <#>.
@prefix doc: <https://document.example/ns#>.
:me doc:name "Auke".
`, {
		prefixes: {
			client: 'https://document.example/ns#',
			other: 'https://client.example/ns#'
		}
	})

	source.context.set(url, 'other$note', 'Client-only value')
	const output = await source.write()

	t.match(output, /@prefix doc: <https:\/\/document\.example\/ns#>/)
	t.match(output, /doc:name "Auke"/)
	t.notMatch(output, /client:name "Auke"/)
	t.match(output, /other:note "Client-only value"/)
	t.notMatch(output, /client:note/)

	t.end()
})

tap.test('n3Writer serializes blank nodes as object values', async t => {
	const source = parse(`
@prefix : <#>.
@prefix schema: <http://schema.org/>.
@prefix vcard: <http://www.w3.org/2006/vcard/ns#>.

:me
	a schema:Person;
	vcard:hasEmail [
		vcard:value <mailto:auke@example.org>
	].
`)

	const output = await source.write()
	const roundtripped = createContext().parse(output, url, 'text/turtle')
	const email = one(roundtripped.primary.vcard$hasEmail)

	t.equal(email.vcard$value.id, 'mailto:auke@example.org')

	t.end()
})

tap.test('n3Writer preserves the type of a blank node', async t => {
	const source = parse(`
@prefix : <#>.
@prefix vcard: <http://www.w3.org/2006/vcard/ns#>.
:me vcard:hasEmail [
	a vcard:Email;
	vcard:value <mailto:auke@example.org>
].
`)
	const roundtripped = parse(await source.write())
	const email = roundtripped.primary.vcard$hasEmail

	t.equal(email.a, 'http://www.w3.org/2006/vcard/ns#Email')
	t.equal(email.vcard$value.id, 'mailto:auke@example.org')
	t.end()
})

tap.test('n3Writer preserves shared blank-node identity', async t => {
	const source = parse(`
@prefix : <#>.
@prefix schema: <https://schema.org/>.
:me schema:homeLocation _:place;
	schema:workLocation _:place.
_:place schema:name "Amsterdam".
`)
	t.equal(source.primary.schema$homeLocation, source.primary.schema$workLocation)
	const roundtripped = parse(await source.write())
	const person = roundtripped.primary

	t.equal(person.schema$homeLocation, person.schema$workLocation)
	t.equal(String(person.schema$homeLocation.schema$name), 'Amsterdam')
	t.end()
})

tap.test('n3Writer preserves a blank node referring to itself', async t => {
	const source = parse(`
@prefix : <#>.
@prefix schema: <https://schema.org/>.
:me schema:homeLocation _:place.
_:place schema:name "Amsterdam";
	schema:containedInPlace _:place.
`)
	const roundtripped = parse(await source.write())
	const place = roundtripped.primary.schema$homeLocation

	t.equal(place.schema$containedInPlace, place)
	t.equal(String(place.schema$name), 'Amsterdam')
	t.end()
})

tap.test('n3PatchWriter serializes simple named-node changes as a Solid N3 Patch', async t => {
	const source = parse(`
@prefix : <#>.
@prefix schema: <http://schema.org/>.
@prefix vcard: <http://www.w3.org/2006/vcard/ns#>.

:me
	a schema:Person;
	vcard:fn "Auke";
	vcard:note "Old".
`)

	source.set(url, 'vcard$fn', 'Auke C.')
	source.delete(url, 'vcard$note')
	source.add(url, 'vcard$nickname', 'Poef')

	const patch = await source.patch()

	t.match(patch, /@prefix solid: <http:\/\/www\.w3\.org\/ns\/solid\/terms#> \./)
	t.match(patch, /_:patch a solid:InsertDeletePatch;/)
	t.match(patch, /solid:deletes \{/)
	t.match(patch, /:me vcard:fn "Auke" \./)
	t.match(patch, /:me vcard:note "Old" \./)
	t.match(patch, /solid:inserts \{/)
	t.match(patch, /:me vcard:fn "Auke C\." \./)
	t.match(patch, /:me vcard:nickname "Poef" \./)
	t.notMatch(patch, /schema:Person \./)

	t.end()
})

tap.test('n3PatchWriter replaces an owned blank-node value as a Solid N3 Patch', async t => {
	const source = parse(`
@prefix : <#>.
@prefix vcard: <http://www.w3.org/2006/vcard/ns#>.

:me
	vcard:hasEmail [
		vcard:value <mailto:auke@example.org>
	].
`)

	source.set(source.primary.vcard$hasEmail, 'vcard$value', 'mailto:other@example.org')

	const patch = await source.patch()

	t.match(patch, /solid:where \{/)
	t.match(patch, /:me vcard:hasEmail \?old0 \./)
	t.match(patch, /\?old0 vcard:value <mailto:auke@example\.org> \./)
	t.match(patch, /solid:deletes \{/)
	t.match(patch, /solid:inserts \{/)
	t.match(patch, /:me vcard:hasEmail _:insert0 \./)
	t.match(patch, /_:insert0 vcard:value <mailto:other@example\.org> \./)
	t.notMatch(patch, /Cannot generate/)

	t.end()
})

tap.test('n3PatchWriter keeps independent blank-node changes distinct', async t => {
	const source = parse(`
@prefix : <#>.
@prefix schema: <https://schema.org/>.
:me schema:homeLocation [schema:name "Amsterdam"];
	schema:workLocation [schema:name "Utrecht"].
`)
	source.set(source.primary.schema$homeLocation, 'schema$name', 'Rotterdam')
	source.set(source.primary.schema$workLocation, 'schema$name', 'Leiden')
	const patch = await source.patch()
	const references = Array.from(
		patch.matchAll(/schema:(?:homeLocation|workLocation) (\S+) \./g),
		match => match[1]
	)
	const oldNodes = new Set(references.filter(id => id.startsWith('?')))
	const newNodes = new Set(references.filter(id => id.startsWith('_:')))

	t.equal(oldNodes.size, 2, 'the original nodes have distinct variables')
	t.equal(newNodes.size, 2, 'the replacement nodes have distinct identifiers')
	t.end()
})

tap.test('n3PatchWriter replaces an RDF collection as a whole anonymous value', async t => {
	const source = parse(`
@prefix : <#>.
@prefix schema: <http://schema.org/>.

:me
	schema:knowsAbout ("web" "solid").
`)
	const replacement = new Collection(source)
	replacement.push('web', 'oldm')
	source.set(url, 'schema$knowsAbout', replacement)

	const patch = await source.patch()

	t.match(patch, /solid:where \{/)
	t.match(patch, /:me schema:knowsAbout \?old0 \./)
	t.match(patch, /\?old0 rdf:first "web" \./)
	t.match(patch, /\?old0 rdf:rest \?old1 \./)
	t.match(patch, /\?old1 rdf:first "solid" \./)
	t.match(patch, /solid:deletes \{/)
	t.match(patch, /solid:inserts \{/)
	t.match(patch, /_:insert0 rdf:first "web" \./)
	t.match(patch, /_:insert1 rdf:first "oldm" \./)

	t.end()
})

tap.test('n3PatchWriter rejects changed shared blank-node values', async t => {
	const source = parse(`
@prefix : <#>.
@prefix schema: <http://schema.org/>.

:me schema:address _:shared.
:org schema:address _:shared.
_:shared schema:name "Amsterdam".
`)

	source.delete(url, 'schema$address')

	await t.rejects(source.patch(), /shared anonymous value/)

	t.end()
})


tap.test('class and datatype IRIs survive writing without namespace rewriting', async t => {
	const source = parse(`
@prefix schema: <https://schema.org/>.
<#me> a <http://schema.org/Person>;
  <http://www.w3.org/2006/vcard/ns#bday> "1972-09-20"^^<http://schema.org/Date>.
`)
	const roundtrip = parse(await source.write())

	t.equal(roundtrip.primary.a, 'http://schema.org/Person')
	t.equal(roundtrip.primary.vcard$bday.type, 'http://schema.org/Date')

	source.set(url, 'a', 'schema$Person')
	const patch = await source.patch()
	t.match(patch, /solid:deletes\s*\{[^}]*<http:\/\/schema.org\/Person>/)
	t.match(patch, /solid:inserts\s*\{[^}]*schema:Person/)
	t.notMatch(patch, /bday/)
	t.end()
})

tap.test('writer declares only prefixes used in serialized RDF, not literal text', async t => {
  const source = parse(`
    @prefix unused: <https://unused.example/> .
    @prefix also: <https://schema.org/> .
    @prefix schema: <https://schema.org/> .
    @prefix custom: <https://datatype.example/> .
    <#me> schema:name "unused:looksLikeAPrefix" ;
      schema:knowsAbout ( [ schema:value "x"^^custom:special ] ) .
  `)
  const before = source.prefixDeclarations()
  const output = await source.write()
  const declarations = [...output.matchAll(/^@prefix ([^:]*):/gm)].map(match => match[1]).sort()
  t.same(declarations, ['also', 'custom'])
  t.same(source.prefixDeclarations(), before, 'writing does not prune the editing context')
  const restored = parse(output)
  t.equal(String(restored.get(url)[restored.propertyName('https://schema.org/name')]), 'unused:looksLikeAPrefix')
  source.set(url, 'unused$nowUsed', 'yes')
  t.match(await source.write(), '@prefix unused:')
})

tap.test('empty graphs have no prefix declarations', async t => {
  t.notMatch(await parse('').write(), /@prefix/)
})

tap.test('patch declarations cover only its changed triples and patch vocabulary', async t => {
  const source = parse(`
    @prefix unused: <https://unused.example/> .
    <#me> <https://schema.org/name> "Before" .
  `)
  source.set(url, 'schema$name', 'After')
  const patch = await source.patch()
  const declarations = [...patch.matchAll(/^@prefix ([^:]*):/gm)].map(match => match[1]).sort()
  t.same(declarations, ['schema', 'solid'])
  t.match(patch, '"Before"')
  t.match(patch, '"After"')
})

tap.test('profile email types round-trip as distinct RDF terms', async t => {
	const text = `@prefix v: <http://www.w3.org/2006/vcard/ns#>.
		<#me> v:hasEmail ([ a "urn:Personal", <urn:Personal>, "prive"@nl, "12"^^<urn:code> ]) ;
			<http://www.w3.org/ns/solid/terms#oidcIssuer> <https://issuer.example/>.`
	const source = parse(text)
	t.equal(source.primary.solid$oidcIssuer.id, 'https://issuer.example/')
	const quads = n3Parser(await source.write(), url, 'text/turtle').quads
	const types = quads.filter(q => q.predicate.id == 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type')
	const terms = types.map(({object}) => object.termType == 'NamedNode'
		? ['iri', object.id]
		: ['literal', object.value, object.language || '', object.datatype.id])
	t.same(terms, [
		['literal', 'urn:Personal', '', 'http://www.w3.org/2001/XMLSchema#string'],
		['iri', 'urn:Personal'],
		['literal', 'prive', 'nl', 'http://www.w3.org/1999/02/22-rdf-syntax-ns#langString'],
		['literal', '12', '', 'urn:code']
	])
	t.notMatch(await source.patch(), /solid:(inserts|deletes)/)
})

tap.test('full writes retain disconnected blank nodes without reviving removed values', async t => {
	const source = parse(`
		<#me> <urn:remove> [ <urn:name> "old" ] .
		[] <urn:tag> "preserved"@en .
		_:loop <urn:next> _:loop .
	`)
	source.delete(url, 'urn:remove')
	const output = await source.write()
	const graph = n3Parser(output, url, 'text/turtle').quads
	const loop = graph.find(q => q.predicate.id == 'urn:next')
	t.equal(loop?.subject.termType, 'BlankNode')
	t.equal(loop?.subject.id, loop?.object.id)
	t.equal(graph.find(q => q.predicate.id == 'urn:tag')?.object.language, 'en')
	t.notMatch(output, 'old')
	t.equal(graph.length, 2)
})

tap.test('a disconnected list can point back to its own owner', async t => {
	const source = parse('_:node <urn:list> (_:node) .')
	const graph = n3Parser(await source.write(), url, 'text/turtle').quads
	const edge = graph.find(q => q.predicate.id == 'urn:list')
	const first = graph.find(q => q.predicate.id.endsWith('#first'))
	t.equal(graph.length, 3)
	t.equal(first?.subject.id, edge?.object.id)
	t.equal(first?.object.id, edge?.subject.id)
})
