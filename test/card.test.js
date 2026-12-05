/**
 * card.test.js — the five properties a machine can check about the card (P3/K.7)
 *
 * What these tests do **not** do is confirm that the card renders. No assertion
 * here opens a browser, lays out a box or measures a colour, and none of them
 * would notice if the page came out unreadable. That is a human check, and it is
 * written down as one: `docs/card.md` carries the smoke-test checklist and the
 * push is conditional on it. This project's earlier map build reached the same
 * conclusion and drew the same line; nothing here claims a rendering gate.
 *
 * What they do check is the part where a quiet mistake would be invisible
 * afterwards — above all that the four states stay four.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { liftFlexToMsd } from '../src/core/lift.js';
import { renderCard, stateFromRegister, formatDate, AXES } from '../src/core/card.js';
import { escapeXml } from '../src/core/card-map.js';
import { en, xx } from '../src/core/card-strings.js';
import { buildCard, CREDIT } from '../scripts/build-card.mjs';

const FIXTURE = 'test/fixtures/mizuho/Mizuho_Area-20260202.zip';
const CARD = 'card/index.html';
const STYLESHEET = 'card/card.css';

const bytes = () => new Uint8Array(readFileSync(FIXTURE));
const lifted = await liftFlexToMsd(bytes());
const html = renderCard({ msd: lifted.msd, residuals: lifted.residuals, strings: en });

/** The rendered treatment of one axis: everything that makes it look like itself. */
function treatmentOf(source, axisId) {
  const section = source.match(
    new RegExp(`<section class="(axis axis-[a-z-]+)" data-axis="${axisId}" data-state="([a-z_]+)">([\\s\\S]*?)</section>`),
  );
  assert.ok(section, `the card carries an axis "${axisId}"`);
  const badge = section[3].match(/<p class="state-badge ([a-z- ]+)">([^<]*)<\/p>/);
  assert.ok(badge, `axis "${axisId}" carries a state badge`);
  return {
    containerClass: section[1],
    state: section[2],
    badgeClass: badge[1],
    badgeLabel: badge[2],
  };
}

/* ============ 1. four-state fidelity — the reason this file exists ========= */

test('all four states differ from one another in state, badge text, badge class and container class', () => {
  const present = treatmentOf(html, 'service_area');
  const feedSilent = treatmentOf(html, 'fares');
  const noField = treatmentOf(html, 'rider_eligibility');
  const openQuestion = treatmentOf(html, 'capacity');

  // Every state must differ from every other on every treatment axis. The pair
  // that matters most is feedSilent against noField: one is a statement about a
  // feed, the other a statement about the model, and a reader who cannot tell
  // them apart has been told neither. The open question comes from comparing a
  // norm with the schema rather than from the register, and must not borrow the
  // look of any register-backed state.
  const states = { present, feedSilent, noField, openQuestion };
  const names = Object.keys(states);
  for (let i = 0; i < names.length; i += 1) {
    for (let j = i + 1; j < names.length; j += 1) {
      const [a, b] = [states[names[i]], states[names[j]]];
      const pair = `${names[i]} / ${names[j]}`;
      assert.notEqual(a.state, b.state, `${pair}: state`);
      assert.notEqual(a.badgeLabel, b.badgeLabel, `${pair}: badge text`);
      assert.notEqual(a.badgeClass, b.badgeClass, `${pair}: badge class`);
      assert.notEqual(a.containerClass, b.containerClass, `${pair}: container class`);
    }
  }

  assert.equal(present.state, 'present');
  assert.equal(feedSilent.state, 'feed_silent');
  assert.equal(noField.state, 'no_field');
  assert.equal(openQuestion.state, 'open_question');
});

test('the stylesheet gives the two absent states different treatments, not only different names', () => {
  const css = readFileSync(STYLESHEET, 'utf8');

  const ruleFor = (selector) => {
    const m = css.match(new RegExp(`\\${selector}\\s*\\{([^}]*)\\}`));
    assert.ok(m, `the stylesheet declares ${selector}`);
    return m[1].replace(/\s+/g, ' ').trim();
  };

  const feedSilent = ruleFor('.state-feed-silent');
  const noField = ruleFor('.state-no-field');

  assert.notEqual(feedSilent, noField,
    'two classes with identical declarations render identically — the distinction would be invisible');
  // Colour alone is not enough: it disappears in greyscale and for a colour-blind
  // reader. The two must also differ in a non-colour property.
  const nonColour = (rule) => rule.replace(/(color|background)\s*:[^;]*;?/g, '').trim();
  assert.notEqual(nonColour(feedSilent), nonColour(noField),
    'the two states must differ by more than colour');
});

test('an unknown coverage value is refused rather than folded into a known state', () => {
  assert.equal(stateFromRegister({ category: 'x', model_coverage: 'field_exists' }), 'feed_silent');
  assert.equal(stateFromRegister({ category: 'x', model_coverage: 'documented_candidate' }), 'no_field');
  assert.equal(stateFromRegister({ category: 'x', model_coverage: 'undocumented_gap' }), 'no_field');

  assert.throws(
    () => stateFromRegister({ category: 'x', model_coverage: 'something_new' }),
    /has no treatment for/,
    'a new coverage value must stop the build, not quietly join an existing state',
  );
});

test('the state of every absent axis is read from the register, not decided here', () => {
  for (const axis of AXES.filter((a) => a.register)) {
    const entry = lifted.residuals.find((e) => e.category === axis.register);
    assert.ok(entry, `the register carries "${axis.register}"`);
    assert.equal(treatmentOf(html, axis.id).state, stateFromRegister(entry),
      `${axis.id} must show exactly what the register says, with no second derivation`);
  }
});

test('the axis set is fixed in advance and is not reduced to what the feed fills', () => {
  assert.equal(AXES.length, 9);
  for (const axis of AXES) {
    assert.match(html, new RegExp(`data-axis="${axis.id}"`), `${axis.id} is on the card`);
  }
  // Five of the nine carry no value at all. That is the argument, not a failure.
  const absent = AXES.filter((a) => a.register || a.openQuestion);
  assert.equal(absent.length, 5);
});

test('the booking axis stays present and shows the empty booking URL from the register', () => {
  const booking = treatmentOf(html, 'booking_rules');
  assert.equal(booking.state, 'present', 'the axis keeps its own state');
  assert.equal(booking.badgeClass, 'state-present', 'the axis badge comes first and is the present one');

  const entry = lifted.residuals.find((e) => e.category === 'web_booking_channel');
  assert.ok(entry, 'the register carries the web booking channel entry');
  assert.equal(entry.model_coverage, 'field_exists');

  const section = html.match(/data-axis="booking_rules"[\s\S]*?<\/section>/)[0];
  const note = section.match(/<div class="axis-residual" data-residual="web_booking_channel">([\s\S]*?)<\/div>/);
  assert.ok(note, 'the note sits inside the booking axis');

  // Same treatment as the feed-silent axes, and the register's own words.
  assert.match(note[1], /<p class="state-badge state-feed-silent">The feed does not say<\/p>/);
  assert.ok(note[1].includes(`<p class="axis-statement">${escapeXml(entry.statement)}</p>`),
    'the statement is the register entry, verbatim');
  assert.match(note[1], /<code>web_booking_channel<\/code> · <code>field_exists<\/code>/);
  assert.ok(!/data-state=/.test(note[0]), 'the note is not an axis and carries no state');
});

test('trip purpose is an open question, distinct from the confirmed gaps', () => {
  const tripPurpose = treatmentOf(html, 'trip_purpose');
  const noField = treatmentOf(html, 'rider_eligibility');

  assert.equal(tripPurpose.state, 'open_question');
  assert.notEqual(tripPurpose.badgeLabel, noField.badgeLabel);
  assert.notEqual(tripPurpose.badgeClass, noField.badgeClass);
  assert.equal(lifted.residuals.find((e) => e.category === 'trip_purpose'), undefined,
    'it must not be written into the register: no build needed the field and found none');
});

test('the state key says how many states there are, and the number is right', () => {
  // The count drifted once already: capacity moved to the open-question state while
  // the heading and the closing sentence still described three. This asserts the
  // three places that have to agree, so it cannot drift again in any direction.
  const NUMBER_WORDS = {
    two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  };

  const key = html.match(/<section class="state-key">([\s\S]*?)<\/section>/)[1];
  const heading = key.match(/<h2>([^<]*)<\/h2>/)[1];

  const word = heading.match(/\b(two|three|four|five|six|seven|eight|nine|ten)\b/i);
  assert.ok(word, `the heading "${heading}" must say how many states there are`);
  const claimed = NUMBER_WORDS[word[1].toLowerCase()];

  const listed = (key.match(/class="key-item"/g) ?? []).length;
  const rendered = new Set(
    [...html.matchAll(/data-state="([a-z_]+)"/g)].map((m) => m[1]),
  ).size;

  assert.equal(listed, claimed,
    `the heading says ${claimed} but the key lists ${listed}`);
  assert.equal(rendered, claimed,
    `the heading says ${claimed} but ${rendered} distinct treatments are rendered on the axes`);
});

test('the summary strip counts the axes as they are rendered, never by hand', () => {
  const header = html.match(/<header class="head">([\s\S]*?)<\/header>/)[1];
  const summary = header.match(/<div class="summary">([\s\S]*?)<\/div>/);
  assert.ok(summary, 'the summary strip sits in the header');
  assert.ok(header.indexOf('class="summary"') < header.indexOf('class="freshness"'),
    'directly under the title, before the freshness block');

  const lines = [...summary[1].matchAll(
    /<li data-summary-state="([a-z_]+)">[\s\S]*?<span class="summary-count">(\d+)<\/span>/g,
  )].map((m) => ({ state: m[1], count: Number(m[2]) }));
  assert.deepEqual(lines.map((l) => l.state), ['present', 'feed_silent', 'no_field', 'open_question'],
    'one line per state');

  const sections = [...html.matchAll(/<section class="axis [^"]+" data-axis="[a-z_]+" data-state="([a-z_]+)">/g)]
    .map((m) => m[1]);
  assert.equal(sections.length, AXES.length);
  assert.equal(lines.reduce((sum, l) => sum + l.count, 0), sections.length,
    'the four counts sum to the number of axes rendered');
  for (const { state, count } of lines) {
    assert.equal(count, sections.filter((s) => s === state).length,
      `the count for ${state} equals the number of axis sections carrying that state`);
  }
});

test('the closing sentence makes the point about all four, not about two of three', () => {
  assert.match(html, /No two of the four are ever shown alike/);
  assert.match(html, /merging any pair of them would hide the thing this card exists to show/);
  // The three-way phrasing the capacity change made false.
  assert.ok(!html.includes('The second and the third are different statements'));
});

/* ------------- the norm is a review standard, not a description duty ------- */

test('the card names six review criteria, not seven, and says they are reviewed', () => {
  // Reservation handling is not a seventh criterion: it belongs to response time.
  assert.match(html, /It names six criteria along which a service’s comparability is reviewed/);
  for (const criterion of [
    'service area', 'response time', 'fares', 'trip purpose restrictions',
    'hours and days of service', 'capacity constraints',
  ]) {
    assert.ok(html.includes(criterion), `the criterion "${criterion}" is named`);
  }

  // The norm does not oblige anyone to describe anything, and the card must not
  // say that it does — a reader can now follow the link and check.
  assert.match(html, /The legal norm does not oblige anyone to describe these things/);
  assert.match(html, /Grounded in/, 'the column says where an axis comes from, not who requires it');
  assert.ok(!html.includes('Required by'));
});

test('the axis section links to the grounding file, rendered on GitHub', () => {
  // Served from Pages, a raw Markdown file may download instead of display, so
  // the link points at the rendered file. It is a hyperlink, not a request.
  assert.match(html, /<a href="https:\/\/github\.com\/leala-io\/msd-flex-bridge\/blob\/main\/docs\/card-grounding\.md">docs\/card-grounding\.md<\/a>/);
});

test('capacity asks about rationing, and is not answered with the fleet entry', () => {
  const capacity = treatmentOf(html, 'capacity');
  assert.equal(capacity.state, 'open_question',
    'the model has no key for rationing; the criterion is not a fleet description');

  // The regression this test exists for: the fleet entry answers a different
  // question, and showing it here made the card say the norm asks for it.
  const fleet = lifted.residuals.find((e) => e.category === 'vehicles');
  assert.ok(fleet, 'the register still carries the fleet entry');
  assert.ok(!html.includes(fleet.statement),
    'the fleet entry must not appear under capacity — it answers a different question');
  assert.match(html, /forbids rationing the service: waiting lists, trip caps, refusals/);
});

test('both open questions carry their own note, not a shared one', () => {
  const sectionOf = (axisId) => html.match(
    new RegExp(`data-axis="${axisId}"[\\s\\S]*?</section>`),
  )[0];

  const capacity = sectionOf('capacity');
  const tripPurpose = sectionOf('trip_purpose');

  assert.match(capacity, /capacity-constraints criterion forbids rationing/);
  assert.match(tripPurpose, /forbids prioritising some trip purposes over others/);
  assert.match(tripPurpose, /does not ask for purpose to be described/);
  assert.notEqual(capacity, tripPurpose, 'two axes, two reasons, not one boilerplate');
});

test('the grounding claims on each axis say what the source does', () => {
  // Every axis states where it comes from, and no axis claims the norm requires
  // a description.
  for (const axis of AXES) {
    const section = html.match(new RegExp(`data-axis="${axis.id}"[\\s\\S]*?</section>`))[0];
    assert.match(section, /class="axis-source">Grounded in: /, `${axis.id} states its grounding`);
  }
  // Payment methods and rider eligibility are not among the six criteria and
  // must not be attributed to the norm.
  assert.ok(html.includes('not one of the six criteria'));
  assert.ok(html.includes('in the passenger-guide template, as fare media'));
});

/* ---------------------------- freshness: a date, not a machine timestamp --- */

test('the freshness date is written out, with the exact stored value kept beside it', () => {
  // It reads as a date to someone skimming, rather than as an identifier.
  assert.match(html, /<time datetime="2026-02-15T00:00:00Z" title="2026-02-15T00:00:00Z">15 February 2026<\/time>/);
  // Nothing is lost: the stored value is on the page in full.
  assert.match(html, /Exact value as stored: <code>2026-02-15T00:00:00Z<\/code>/);

  // And it is where a skimming reader meets it — inside the header, above the
  // introduction, not in a section further down.
  const header = html.match(/<header class="head">([\s\S]*?)<\/header>/);
  assert.ok(header, 'the card has a header');
  assert.match(header[1], /class="freshness"/, 'freshness sits in the header');
  assert.ok(header[1].indexOf('class="freshness"') < header[1].indexOf('class="intro"'),
    'the date comes before the prose, not after it');
});

test('the headline date drops the midnight the source does not state', () => {
  // The rendered text, not the markup: a `datetime` attribute is machine-facing
  // and is exactly where the exact value belongs.
  const headline = html.match(/<p class="freshness-date">([\s\S]*?)<\/p>/)[1]
    .replace(/<[^>]*>/g, '');

  assert.ok(headline.includes('15 February 2026'));
  assert.ok(!headline.includes('00:00:00'),
    'showing midnight would claim a precision the feed does not have');
  // The reason is on the page, not only in the commit message.
  assert.match(html, /midnight is a precision the source does not have/);
});

test('the date is written without a locale API, so it cannot drift between machines', () => {
  assert.equal(formatDate('2026-02-15T00:00:00Z', en), '15 February 2026');
  assert.equal(formatDate('2026-02-15', en), '15 February 2026');
  assert.equal(formatDate('2024-01-01T12:34:56Z', en), '1 January 2024');
  assert.equal(formatDate('2026-12-31', en), '31 December 2026');

  assert.throws(() => formatDate('15.02.2026', en), /not a date this card knows how to write out/);
  assert.throws(() => formatDate('2026-13-01', en), /names no month between 1 and 12/);
});

/* ------------------------- the one value the feed does not state ----------- */

test('provider country is marked as derived and the rule is named', () => {
  assert.match(
    html,
    /<div class="pair pair-derived"><dt>Provider country <span class="tag-derived">Derived<\/span><\/dt><dd>JP<\/dd><\/div>/,
    'the marker sits in the term, so it is visible wherever the value is read',
  );
  assert.match(html, /derived from the timezone the feed gives for its operator/);
  assert.match(html, /a zone outside that table yields no country at all rather than a guess/);

  // No other value on the card carries the marker: the claim is that this is
  // the only derived one, and the card has to keep that claim true.
  assert.equal((html.match(/pair-derived/g) ?? []).length, 1);
});

test('the opening sentence is true of every value on the card', () => {
  assert.match(html, /Exactly one value — the provider country — is derived rather than read/);
  assert.match(html, /Nothing else is computed, completed or guessed/);
  // The old absolute claim must be gone: it was false while an undifferentiated
  // derived value sat among the feed's own.
  assert.ok(!html.includes('Nothing is computed, completed or guessed'));
});

test('the footer carries the contact line, as text and nothing else', () => {
  assert.match(html, /<footer class="contact">\s*<p class="note">Contact: thomas@leala\.io<\/p>\s*<\/footer>/);
  assert.ok(!html.includes('mailto:'), 'a contact line, not a link');
});

/* ==================== 2. name fidelity — verbatim, or not at all ========== */

test('every stop name appears byte-identically, ideographic spaces included', () => {
  const stops = lifted.msd.services[0].service_area.stops;

  for (const stop of stops) {
    assert.ok(html.includes(stop.name), `the name "${stop.name}" appears exactly as the feed carries it`);
  }

  const ideographic = stops.filter((s) => s.name.includes('　'));
  const fullWidth = stops.filter((s) => /[！-～]/.test(s.name));
  assert.equal(ideographic.length, 9, 'the fixture still carries nine ideographic-space names');
  assert.ok(fullWidth.length > 0, 'the fixture still carries full-width Latin names');
  for (const stop of [...ideographic, ...fullWidth]) {
    assert.ok(html.includes(stop.name));
  }

  // The transformations rule 4a forbids, checked from the other side.
  for (const stop of ideographic) {
    assert.ok(!html.includes(stop.name.replace(/　/g, ' ')), 'no whitespace collapsing');
  }
  for (const stop of fullWidth) {
    assert.ok(!html.includes(stop.name.normalize('NFKC')) || stop.name === stop.name.normalize('NFKC'),
      'no NFKC rewriting of full-width characters');
  }
});

test('no translated value appears anywhere, let alone as a primary label', () => {
  // The feed's translations are diagnostics, not description. The card never
  // reads diagnostics, so none of them can reach it — asserted rather than
  // assumed, because "may appear as a secondary label" is the tempting reading.
  const translations = lifted.diagnostics.translations ?? {};
  const values = JSON.stringify(translations).match(/"[^"]{4,}"/g) ?? [];
  const documentText = JSON.stringify(lifted.msd);

  let checked = 0;
  for (const quoted of values) {
    const value = quoted.slice(1, -1);
    if (documentText.includes(value)) continue;   // also a document value; not a translation artefact
    assert.ok(!html.includes(value), `the translated value "${value}" must not appear on the card`);
    checked += 1;
  }
  assert.ok(checked > 0, 'the fixture still carries translations to check against');
});

/* ========================= 3. no invention ================================ */

test('every value shown traces to the document or to the register', () => {
  // Everything the document could legitimately put on the card: its own values,
  // its arrays joined the one way the card joins them, and its array lengths.
  const allowed = new Set();
  const walk = (node) => {
    if (node === null || node === undefined) return;
    if (Array.isArray(node)) {
      allowed.add(String(node.length));
      allowed.add(node.join(' '));
      node.forEach(walk);
      return;
    }
    if (typeof node === 'object') { Object.values(node).forEach(walk); return; }
    allowed.add(String(node));
  };
  walk(lifted.msd);

  const shown = [...html.matchAll(/<dd>([^<]*)<\/dd>/g)].map((m) => m[1]);
  assert.ok(shown.length > 0);

  for (const value of shown) {
    assert.ok(allowed.has(value),
      `"${value}" is shown but is not a value the document carries — nothing may be computed, `
      + 'rounded, defaulted or formatted into a range');
  }
});

test('the statements about absent axes are the register’s own words', () => {
  for (const axis of AXES.filter((a) => a.register)) {
    const entry = lifted.residuals.find((e) => e.category === axis.register);
    assert.ok(html.includes(entry.statement),
      `${axis.id} shows the register's statement verbatim, not a paraphrase`);
  }
});

/* ==================== 4. diagnostics separation =========================== */

test('no diagnostics-only value is presented as a fact about the service', () => {
  const documentText = JSON.stringify(lifted.msd);

  // Leaf values only — a key name is not something the card could present as a
  // fact, and matching on keys would fire on ordinary English in the interface.
  const leaves = [];
  const walk = (node) => {
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (node && typeof node === 'object') { Object.values(node).forEach(walk); return; }
    if (typeof node === 'string') leaves.push(node);
  };
  walk(lifted.diagnostics);

  const diagnosticValues = [...new Set(leaves)]
    .filter((v) => v.length >= 5)
    .filter((v) => !documentText.includes(v));

  assert.ok(diagnosticValues.length > 0, 'the fixture still carries diagnostics-only values');

  for (const value of diagnosticValues) {
    assert.ok(!html.includes(value),
      `"${value}" is a diagnostics value: it records what the source said or what the lift `
      + 'decided, and is not a description of the service');
  }
});

test('the renderer is never handed the diagnostics at all', () => {
  // Structural, not a matter of care: there is no parameter to leak through.
  const withDiagnostics = renderCard({
    msd: lifted.msd,
    residuals: lifted.residuals,
    strings: en,
    diagnostics: lifted.diagnostics,
  });
  assert.equal(withDiagnostics, html, 'a diagnostics argument changes nothing, because nothing reads it');
});

/* ============================ 5. determinism ============================== */

test('two renders of the same document are byte-identical', () => {
  const again = renderCard({ msd: lifted.msd, residuals: lifted.residuals, strings: en });
  assert.equal(again, html);
});

test('gate: the committed card is exactly what a fresh render produces', async () => {
  const fresh = await buildCard(bytes());
  assert.equal(fresh, readFileSync(CARD, 'utf8'));
});

/* ------------------------------------------------- form and scope guard --- */

test('the card is self-contained: no script, no network, one stylesheet', () => {
  assert.equal(html.match(/<script/gi), null, 'no script of any kind');
  assert.equal((html.match(/<link /g) ?? []).length, 1);
  assert.match(html, /<link rel="stylesheet" href="card\.css">/, 'one stylesheet, by relative path');

  // Nothing loads from anywhere: no element carries a src, and the one link
  // element is the local stylesheet.
  assert.equal(html.match(/\ssrc\s*=/gi), null, 'no element loads a resource by src');

  // An absolute URL is permitted in two places only: the SVG namespace, which is
  // an identifier and is never fetched, and the href of a hyperlink, which the
  // reader may click and the browser does not request on opening.
  const anchors = new Set([...html.matchAll(/<a href="([^"]+)">/g)].map((m) => m[1]));
  const urls = (html.match(/https?:\/\/[^"'\s)<]+/g) ?? [])
    .filter((u) => u !== 'http://www.w3.org/2000/svg')
    .filter((u) => !anchors.has(u));
  assert.deepEqual(urls, [], 'nothing is fetched at runtime — no tiles, no fonts, no analytics');

  // The stylesheet fetches nothing either: no imported sheet, no font, no image.
  const css = readFileSync(STYLESHEET, 'utf8');
  assert.ok(!/@import/i.test(css), 'the stylesheet imports nothing');
  assert.ok(!/url\s*\(/i.test(css), 'the stylesheet loads no resource by url()');
});

test('the service area is drawn from the document’s own coordinates', () => {
  const stops = lifted.msd.services[0].service_area.stops;

  assert.equal(lifted.msd.services[0].service_area.type, 'stops',
    'checked, not assumed: the renderer refuses any other shape');
  assert.equal((html.match(/<circle /g) ?? []).length, stops.length);
  assert.match(html, /class="map-scale"/);
  assert.match(html, /class="map-north"/);
  assert.match(html, /class="map-bounds"/);
});

test('a service area of another shape is refused rather than approximated', () => {
  const zoned = structuredClone(lifted.msd);
  zoned.services[0].service_area = { type: 'zones', zones: [] };

  assert.throws(
    () => renderCard({ msd: zoned, residuals: lifted.residuals, strings: en }),
    /which is a different shape and a stop rather than something to approximate/,
  );
});

test('the interface strings are in one file, with the second language left empty', () => {
  assert.equal(Object.keys(xx).length, 0, 'the second slot stays empty until a review window opens');
  assert.equal(en.lang, 'en');
  assert.ok(Object.keys(en).length > 30, 'the strings really do all live here');
});

/* ================================ 6. credit ================================ */

const LICENCE_URL = 'https://creativecommons.org/licenses/by/4.0/deed.en';
const creditParagraph = `      <p class="note credit">${en.creditLead} ${CREDIT.provider}, ${CREDIT.name}, `
  + `${en.creditLicence} (<a href="${LICENCE_URL}">${LICENCE_URL}</a>)</p>`;
const credited = renderCard({
  msd: lifted.msd, residuals: lifted.residuals, strings: en, credit: CREDIT,
});

test('the card credits the bundled feed in the form its catalogue asks for', () => {
  assert.ok(credited.includes(creditParagraph), 'provider, name of the content, licence with its address');
  assert.equal(CREDIT.licenceUrl, LICENCE_URL);
  // The provider is named as the document names it, so the credit brings no second spelling.
  assert.equal(CREDIT.provider, lifted.msd.provider.name);
});

test('the credit adds one paragraph and changes nothing else on the card', () => {
  // Every other assertion in this file is made on the card without the credit.
  // Taking the paragraph out again must give that card back, byte for byte.
  assert.equal(credited.replace(`${creditParagraph}\n`, ''), html);
});

test('the credit carries no translated value, and its one overlap with the diagnostics is the dataset title', () => {
  const documentText = JSON.stringify(lifted.msd);

  const translated = JSON.stringify(lifted.diagnostics.translations ?? {}).match(/"[^"]{4,}"/g) ?? [];
  for (const quoted of translated) {
    const value = quoted.slice(1, -1);
    if (documentText.includes(value)) continue;
    assert.ok(!creditParagraph.includes(value), `the translated value "${value}" must not appear in the credit`);
  }

  const leaves = [];
  const walk = (node) => {
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (node && typeof node === 'object') { Object.values(node).forEach(walk); return; }
    if (typeof node === 'string') leaves.push(node);
  };
  walk(lifted.diagnostics);

  const overlaps = [...new Set(leaves)]
    .filter((v) => v.length >= 5)
    .filter((v) => !documentText.includes(v))
    .filter((v) => creditParagraph.includes(v));

  // The catalogue's dataset title begins with the characters of the feed's short
  // route name, which the document has no field for. The credit quotes the title
  // as the name of the dataset. That is the one known overlap; any other is a leak.
  assert.deepEqual(overlaps, [lifted.diagnostics.source.routes[0].route_short_name]);
  assert.ok(CREDIT.name.startsWith(overlaps[0]));
});

test('the committed card carries the credit', () => {
  assert.ok(readFileSync(CARD, 'utf8').includes(creditParagraph));
});
