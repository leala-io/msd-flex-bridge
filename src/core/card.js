/**
 * card.js — the service card (P3/K)
 *
 * Evidence, not illustration. The card shows a fixed set of description axes,
 * filled from a real published feed — and the axes that stay empty, because this
 * feed does not say, because the description model has no field, or because a
 * norm comparison left the question open. The axis set is decided in advance and
 * is **not** reduced to what this feed happens to fill: the empty axes carry the
 * argument.
 *
 * Pure: no host imports, no wall clock, no randomness. Two renders of one
 * document are byte-identical.
 *
 * ── THE DISTINCTION THIS FILE EXISTS TO PROTECT ─────────────────────────────
 *
 * Four states, four treatments, never merged:
 *
 *   present        the feed carries it, the document carries it
 *   feed_silent    the model HAS the field; this feed leaves it empty
 *                  — a statement about one feed
 *   no_field       nothing could carry it, whatever the feed said
 *                  — a statement about the model, against our own argument
 *   open_question  named by the norm, silent in the feed, no key in the model
 *                  — reached by comparing a norm with the schema, not by a build
 *
 * Three of them (present, feed_silent, no_field) come from the document and the
 * residual register; the fourth comes from comparing a norm with the schema and
 * is deliberately kept out of the register.
 *
 * Rendering feed_silent and no_field alike would normalise away the whole point, and it
 * would be as invisible afterwards as conflating "empty" with "absent" would
 * have been in the roundtrip diff. `test/card.test.js` fails if they converge.
 *
 * ── WHERE THE STATE COMES FROM ──────────────────────────────────────────────
 *
 * **Read from the residual register, never re-derived.** The register already
 * carries the distinction as `model_coverage`, decided once, at lift time, with
 * the evidence in hand. Deriving it a second time here would be a second source
 * of truth, free to drift from the first without anything noticing.
 *
 * ── WHAT THE CARD MAY READ ──────────────────────────────────────────────────
 *
 * The document and the residual register. **Not the diagnostics** — those record
 * what the source said and what the lift decided, which is not a description of
 * the service and must never be shown as one. The separation is structural
 * rather than a matter of care: this function is never handed the diagnostics,
 * so no value from them can reach the page. That is also why no translated label
 * appears anywhere on the card, not even as a secondary one.
 */

import { renderMap, escapeXml } from './card-map.js';

/* --------------------------------------------------- register → card state */

/**
 * The register's own vocabulary, mapped to the two absent states the register
 * decides (feed_silent, no_field).
 *
 * `field_exists` is the only value that means "the model could hold this". The
 * other two both mean the model has no field today; whether a candidate has been
 * written down for a later version is a fact about the register, not about what
 * this feed's reader can rely on.
 */
const STATE_BY_COVERAGE = {
  field_exists: 'feed_silent',
  documented_candidate: 'no_field',
  undocumented_gap: 'no_field',
};

/**
 * @param {{category: string, model_coverage: string}} entry
 * @returns {'feed_silent'|'no_field'}
 * @throws {Error} on a coverage value this card has no treatment for — silence
 *         would collapse an unknown state into a known one, which is the exact
 *         failure this file exists to prevent.
 */
export function stateFromRegister(entry) {
  const state = STATE_BY_COVERAGE[entry?.model_coverage];
  if (state === undefined) {
    throw new Error(
      `residual entry "${entry?.category}" carries model_coverage `
      + `"${entry?.model_coverage}", which the card has no treatment for; `
      + 'add one deliberately rather than letting it fall into an existing state',
    );
  }
  return state;
}

/* ------------------------------------------------------------- the axes --- */

/**
 * The nine axes, fixed in advance.
 *
 * `groundedIn` records what each source actually does about the axis, which is
 * not the same as requiring it to be described. **The legal norm is a
 * non-discrimination review standard, not a description obligation:** it names
 * six criteria along which a service's comparability is reviewed — service area,
 * response time, fares, trip purpose restrictions, hours and days of service,
 * and capacity constraints. Whoever performs that review needs the parameters
 * described to them, which is what makes them description axes here. Saying the
 * norm "requires" the description would misstate the source a reader is now
 * invited to follow.
 *
 * Only publicly citable groundings are named, each one checked against its own
 * text; see docs/card-grounding.md. Axes are never dropped for being empty.
 */
const AXES = [
  { id: 'service_area', groundedIn: 'reviewed under the norm’s service-area criterion · in the passenger-guide template' },
  { id: 'operating_hours', groundedIn: 'reviewed under the norm’s hours-and-days-of-service criterion · in the passenger-guide template' },
  { id: 'booking_rules', groundedIn: 'part of the norm’s response-time criterion, which covers reservation handling · in the passenger-guide template', residualNotes: ['web_booking_channel'] },
  { id: 'response_time', groundedIn: 'reviewed under the norm’s response-time criterion' },
  { id: 'fares', groundedIn: 'reviewed under the norm’s fares criterion · in the passenger-guide template', register: 'fares' },
  { id: 'capacity', groundedIn: 'reviewed under the norm’s capacity-constraints criterion, which forbids rationing rather than asking for a fleet description', openQuestion: 'capacity' },
  { id: 'payment_methods', groundedIn: 'in the passenger-guide template, as fare media', register: 'payment_methods' },
  { id: 'rider_eligibility', groundedIn: 'in the passenger-guide template · not one of the six criteria', register: 'rider_eligibility' },
  { id: 'trip_purpose', groundedIn: 'reviewed under the norm’s trip-purpose-restrictions criterion, which forbids prioritising by purpose rather than asking for purpose to be described', openQuestion: 'trip_purpose' },
];

const AXIS_LABELS = {
  service_area: 'Service area',
  operating_hours: 'Operating hours',
  booking_rules: 'Booking rules',
  response_time: 'Response time',
  fares: 'Fares',
  capacity: 'Capacity',
  payment_methods: 'Payment methods',
  rider_eligibility: 'Rider eligibility',
  trip_purpose: 'Trip purpose',
};

/**
 * The two axes where the description layer cannot supply what the review needs.
 *
 * Both were reached by comparing a norm with a schema, not by a build that
 * needed a field and found none. The register therefore has no entry for either,
 * and writing one would put a claim there that no build produced.
 *
 * Capacity is the one that was wrong before. The card showed the register's
 * fleet entry — vehicle types, seat and wheelchair capacities — which answers a
 * different question from the one the criterion asks. The criterion is about
 * rationing, and the model has no key for that at all.
 */
const OPEN_QUESTION_NOTES = {
  capacity:
    'The norm’s capacity-constraints criterion forbids rationing the service: waiting lists, '
    + 'trip caps, refusals for lack of space. Reviewing that needs those parameters described, and '
    + 'the description model has no key for any of them. The model can describe a fleet — vehicle '
    + 'types, seats, wheelchair spaces — but that answers a different question from the one the '
    + 'criterion asks, which is why this axis does not show that entry. Like trip purpose, it was '
    + 'reached by comparing a norm with a schema rather than by a lift that needed a field and '
    + 'found none, so it is carried here as an open question and is deliberately absent from the '
    + 'residual register.',
  trip_purpose:
    'The norm’s trip-purpose-restrictions criterion forbids prioritising some trip purposes over '
    + 'others; it does not ask for purpose to be described. Reviewing it needs any such restriction '
    + 'described, and the description model has no key for one — the feed is silent as well. Like '
    + 'capacity, it was reached by comparing a norm with a schema rather than by a lift that needed '
    + 'a field and found none, so it is carried here as an open question and is deliberately absent '
    + 'from the residual register.',
};

/* ------------------------------------------------- values from the document */

/**
 * The values each present axis shows, each one read straight out of the
 * document. No value is computed, rounded, defaulted or formatted into a range;
 * where the document holds two numbers, the card shows two numbers.
 */
function presentValues(axisId, doc, strings) {
  const service = doc.services[0];

  switch (axisId) {
    case 'service_area':
      return [
        { label: strings.areaTypeLabel, value: service.service_area.type },
        { label: strings.stopCountLabel, value: String(service.service_area.stops.length) },
      ];

    case 'operating_hours': {
      const rows = service.operating_hours.default.flatMap((pattern, i) => [
        { label: `${strings.patternLabel} ${i + 1} · ${strings.daysLabel}`, value: pattern.days.join(' ') },
        { label: `${strings.patternLabel} ${i + 1} · ${strings.startLabel}`, value: pattern.start },
        { label: `${strings.patternLabel} ${i + 1} · ${strings.endLabel}`, value: pattern.end },
      ]);
      const exceptions = service.operating_hours.exceptions ?? [];
      if (exceptions.length > 0) {
        rows.push({ label: strings.exceptionsLabel, value: String(exceptions.length) });
      }
      return rows;
    }

    case 'booking_rules':
      return [
        { label: strings.channelsLabel, value: doc.booking_rules.booking_channels.join(' ') },
        { label: strings.noticeLabel, value: String(doc.booking_rules.advance_booking.minimum_minutes) },
      ];

    case 'response_time':
      return [
        { label: strings.noticeLabel, value: String(doc.booking_rules.advance_booking.minimum_minutes) },
      ];

    default:
      throw new Error(`no document values defined for the axis "${axisId}"`);
  }
}

/* ------------------------------------------------------------- rendering -- */

const esc = escapeXml;

const row = (label, value) =>
  `        <div class="pair"><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`;

/**
 * A value the feed does not state, marked as such where it appears.
 *
 * The card's opening claims nothing is computed or guessed, and that claim has
 * to be true of every value on the page. One value is derived — the provider
 * country — so it carries a marker rather than sitting undifferentiated beside
 * values the feed states.
 */
const derivedRow = (label, value, tag) =>
  `        <div class="pair pair-derived"><dt>${esc(label)} <span class="tag-derived">${esc(tag)}</span></dt><dd>${esc(value)}</dd></div>`;

/**
 * Write an ISO date as an unambiguous English date, without a locale API.
 *
 * `Intl` and `toLocaleDateString` are locale-dependent, which makes them
 * non-deterministic across machines — the same reason the core carries no wall
 * clock. The month name comes from the interface strings; only the digits come
 * from the document.
 *
 * The time component is deliberately dropped. The derivation appends midnight to
 * a date that carries no time, and showing it would claim a precision the source
 * does not have. The exact stored value is kept beside it, so nothing is lost.
 */
export function formatDate(isoLike, strings) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(isoLike));
  if (match === null) {
    throw new Error(`"${isoLike}" is not a date this card knows how to write out`);
  }
  const [, year, month, day] = match;
  const name = strings.monthNames[Number(month) - 1];
  if (name === undefined) {
    throw new Error(`"${isoLike}" names no month between 1 and 12`);
  }
  return `${Number(day)} ${name} ${year}`;
}

/**
 * The register entry an absent axis reads its state from.
 *
 * @throws {Error} when the register lacks it — the card reads the register
 *         rather than deciding the state itself.
 */
function registerEntryFor(axis, register) {
  const entry = register.find((e) => e.category === axis.register);
  if (entry === undefined) {
    throw new Error(
      `the axis "${axis.id}" expects residual register entry "${axis.register}", which is absent; `
      + 'the card reads the register rather than deciding the state itself, so a missing entry is '
      + 'a stop, not something to fill in here',
    );
  }
  return entry;
}

/**
 * The one state assignment on the card. The axes are rendered from it and the
 * summary strip counts it, so the two cannot disagree.
 *
 * @returns {'present'|'feed_silent'|'no_field'|'open_question'}
 */
export function axisState(axis, register) {
  if (axis.openQuestion) return 'open_question';
  if (!axis.register) return 'present';
  return stateFromRegister(registerEntryFor(axis, register));
}

/** The four states in the order the card names them. */
const STATE_ORDER = ['present', 'feed_silent', 'no_field', 'open_question'];

const STATE_TREATMENT = {
  present: ['state-present', 'statePresent'],
  feed_silent: ['state-feed-silent', 'stateFeedSilent'],
  no_field: ['state-no-field', 'stateNoField'],
  open_question: ['state-open-question', 'stateOpenQuestion'],
};

/**
 * One line per state with the number of axes in it, counted from the same
 * assignment that renders the axes — never written by hand.
 */
function renderSummary(assigned, strings) {
  const items = STATE_ORDER.map((state) => {
    const count = assigned.filter((a) => a.state === state).length;
    const [cls, labelKey] = STATE_TREATMENT[state];
    const unit = count === 1 ? strings.summaryAxis : strings.summaryAxes;
    return `          <li data-summary-state="${state}"><span class="state-badge ${cls}">${esc(strings[labelKey])}</span> <span class="summary-count">${count}</span> ${esc(unit)}</li>`;
  });
  return [
    '      <div class="summary">',
    '        <ul class="summary-counts">',
    ...items,
    '        </ul>',
    `        <p class="note">${esc(strings.summaryNote)}</p>`,
    '      </div>',
  ].join('\n');
}

function renderAxis(axis, state, doc, register, strings) {
  const label = AXIS_LABELS[axis.id];

  if (state === 'open_question') {
    const note = OPEN_QUESTION_NOTES[axis.openQuestion];
    if (note === undefined) {
      throw new Error(`the axis "${axis.id}" is an open question with no note explaining why`);
    }
    return [
      `      <section class="axis axis-open-question" data-axis="${esc(axis.id)}" data-state="open_question">`,
      `        <h3>${esc(label)}</h3>`,
      `        <p class="axis-source">${esc(strings.sourceColumn)}: ${esc(axis.groundedIn)}</p>`,
      `        <p class="state-badge state-open-question">${esc(strings.stateOpenQuestion)}</p>`,
      `        <p class="axis-statement">${esc(note)}</p>`,
      '      </section>',
    ].join('\n');
  }

  if (state === 'present') {
    const values = presentValues(axis.id, doc, strings);
    const note = axis.id === 'response_time'
      ? `        <p class="axis-note">${esc(strings.responseNote)}</p>`
      : null;
    return [
      `      <section class="axis axis-present" data-axis="${esc(axis.id)}" data-state="present">`,
      `        <h3>${esc(label)}</h3>`,
      `        <p class="axis-source">${esc(strings.sourceColumn)}: ${esc(axis.groundedIn)}</p>`,
      `        <p class="state-badge state-present">${esc(strings.statePresent)}</p>`,
      '        <dl class="values">',
      ...values.map((v) => row(v.label, v.value)),
      '        </dl>',
      note,
      ...(axis.residualNotes ?? []).map((category) => renderResidualNote(category, register, strings)),
      '      </section>',
    ].filter((line) => line !== null).join('\n');
  }

  const entry = registerEntryFor(axis, register);
  const { stateLabel, stateClass } = registerTreatment(state, strings);

  return [
    `      <section class="axis axis-${state.replace('_', '-')}" data-axis="${esc(axis.id)}" data-state="${state}">`,
    `        <h3>${esc(label)}</h3>`,
    `        <p class="axis-source">${esc(strings.sourceColumn)}: ${esc(axis.groundedIn)}</p>`,
    `        <p class="state-badge ${stateClass}">${esc(stateLabel)}</p>`,
    `        <p class="axis-statement">${esc(entry.statement)}</p>`,
    `        <p class="axis-register">${esc(strings.registerLabel)}: <code>${esc(entry.category)}</code> · <code>${esc(entry.model_coverage)}</code></p>`,
    '      </section>',
  ].join('\n');
}

/** The badge a register-backed state wears, wherever it appears. */
function registerTreatment(state, strings) {
  return state === 'feed_silent'
    ? { stateLabel: strings.stateFeedSilent, stateClass: 'state-feed-silent' }
    : { stateLabel: strings.stateNoField, stateClass: 'state-no-field' };
}

/**
 * A register statement shown under an axis whose own state is something else.
 *
 * The booking axis is present — the document carries channels and notice — yet
 * the register records a loss on it: the feed leaves the booking URL empty, so no
 * web channel is asserted. That entry is shown here in the register's own words,
 * with the treatment of its register state, so a reader can see both facts. The
 * axis keeps its own state; this note carries no `data-state`, because it is not
 * an axis.
 *
 * An entry the register does not carry yields no note: a feed with a booking URL
 * produces no such entry, and there is then nothing to say.
 */
function renderResidualNote(category, register, strings) {
  const entry = register.find((e) => e.category === category);
  if (entry === undefined) return null;
  const { stateLabel, stateClass } = registerTreatment(stateFromRegister(entry), strings);
  return [
    `        <div class="axis-residual" data-residual="${esc(entry.category)}">`,
    `          <p class="state-badge ${stateClass}">${esc(stateLabel)}</p>`,
    `          <p class="axis-statement">${esc(entry.statement)}</p>`,
    `          <p class="axis-register">${esc(strings.registerLabel)}: <code>${esc(entry.category)}</code> · <code>${esc(entry.model_coverage)}</code></p>`,
    '        </div>',
  ].join('\n');
}

function renderStateKey(strings) {
  const items = [
    ['state-present', strings.statePresent, strings.statePresentHint],
    ['state-feed-silent', strings.stateFeedSilent, strings.stateFeedSilentHint],
    ['state-no-field', strings.stateNoField, strings.stateNoFieldHint],
    ['state-open-question', strings.stateOpenQuestion, strings.stateOpenQuestionHint],
  ];
  return items.map(([cls, label, hint]) => [
    `      <div class="key-item">`,
    `        <span class="state-badge ${cls}">${esc(label)}</span>`,
    `        <p>${esc(hint)}</p>`,
    '      </div>',
  ].join('\n')).join('\n');
}

/**
 * The credit for the source feed, in the form its catalogue asks for:
 * provider, name of the content, licence with its address.
 */
function renderCredit(credit, strings) {
  const url = esc(credit.licenceUrl);
  return `      <p class="note credit">${esc(strings.creditLead)} ${esc(credit.provider)}, `
    + `${esc(credit.name)}, ${esc(strings.creditLicence)} (<a href="${url}">${url}</a>)</p>`;
}

/**
 * Render the card.
 *
 * @param {{msd: object, residuals: Array<object>, strings: object,
 *          credit?: {provider: string, name: string, licenceUrl: string}}} input
 *        `msd` is the lifted document, `residuals` the register produced beside
 *        it. The diagnostics are deliberately not a parameter. `credit` is
 *        optional: the attribution of the source feed as its catalogue states
 *        it, fixed text supplied by the caller.
 * @returns {string} a complete HTML document, self-contained apart from one
 *        stylesheet loaded by relative path
 */
export function renderCard({ msd, residuals, strings, credit }) {
  if (!msd || !Array.isArray(residuals) || !strings) {
    throw new TypeError('renderCard requires the document, the residual register and the strings');
  }
  if (!Array.isArray(msd.services) || msd.services.length !== 1) {
    throw new Error('this card describes exactly one service; a multi-service document is a stop');
  }

  const service = msd.services[0];
  const area = service.service_area;
  if (area.type !== 'stops' || !Array.isArray(area.stops) || area.stops.length === 0) {
    throw new Error(
      `this card draws a stops-based service area; the document carries "${area.type}", `
      + 'which is a different shape and a stop rather than something to approximate',
    );
  }

  const provider = msd.provider;
  const assigned = AXES.map((axis) => ({ axis, state: axisState(axis, residuals) }));

  return [
    '<!DOCTYPE html>',
    `<html lang="${esc(strings.lang)}">`,
    '<head>',
    '  <meta charset="utf-8">',
    '  <meta name="viewport" content="width=device-width, initial-scale=1">',
    `  <title>${esc(strings.documentTitle)}</title>`,
    '  <link rel="stylesheet" href="card.css">',
    '</head>',
    '<body>',
    '  <main>',
    '    <header class="head">',
    `      <h1>${esc(strings.title)}</h1>`,
    `      <p class="subtitle">${esc(strings.subtitle)}</p>`,
    renderSummary(assigned, strings),
    '',
    // Under the title and the summary, because a reader who skims meets it here. It
    // used to sit below as a machine timestamp, which reads as an identifier
    // rather than as a date.
    '      <div class="freshness">',
    `        <h2>${esc(strings.freshnessHeading)}</h2>`,
    `        <p class="freshness-date"><span class="freshness-label">${esc(strings.freshnessLabel)}</span> <time datetime="${esc(msd.last_updated)}" title="${esc(msd.last_updated)}">${esc(formatDate(msd.last_updated, strings))}</time></p>`,
    `        <p class="freshness-exact">${esc(strings.freshnessExactLabel)}: <code>${esc(msd.last_updated)}</code></p>`,
    `        <p class="note">${esc(strings.freshnessTimeNote)}</p>`,
    `        <p class="note">${esc(strings.freshnessNote)}</p>`,
    '      </div>',
    '',
    `      <p class="intro">${esc(strings.intro)}</p>`,
    '    </header>',
    '',
    '    <section class="service">',
    `      <h2>${esc(strings.serviceHeading)}</h2>`,
    '      <dl class="values">',
    row(strings.providerLabel, provider.name),
    row(strings.serviceLabel, service.name),
    row(strings.serviceTypeLabel, service.service_type),
    row(strings.modeLabel, service.mode),
    derivedRow(strings.countryLabel, provider.country, strings.derivedTag),
    row(strings.languagesLabel, provider.languages.join(' ')),
    '      </dl>',
    `      <p class="note">${esc(strings.countryDerivation)}</p>`,
    `      <p class="note">${esc(strings.nameNote)}</p>`,
    '    </section>',
    '',
    '    <section class="state-key">',
    `      <h2>${esc(strings.stateHeading)}</h2>`,
    renderStateKey(strings),
    `      <p class="note">${esc(strings.stateNote)}</p>`,
    '    </section>',
    '',
    '    <section class="axes">',
    `      <h2>${esc(strings.axesHeading)}</h2>`,
    `      <p class="note">${esc(strings.axesNote)}</p>`,
    `      <p class="note">${esc(strings.axesFraming)}</p>`,
    `      <p class="note">${esc(strings.axesSourcesLink)} <a href="${esc(strings.axesSourcesHref)}">${esc(strings.axesSourcesLinkText)}</a></p>`,
    ...assigned.map(({ axis, state }) => renderAxis(axis, state, msd, residuals, strings)),
    `      <p class="note"><span class="freshness-label">${esc(strings.daysLegendLabel)}</span> ${esc(strings.daysLegend)}</p>`,
    '    </section>',
    '',
    '    <section class="area">',
    `      <h2>${esc(strings.mapHeading)}</h2>`,
    `      <p class="note">${esc(strings.mapNote)}</p>`,
    renderMap(area.stops, strings),
    `      <p class="note">${esc(strings.mapAidNote)}</p>`,
    '    </section>',
    '',
    '    <section class="provenance">',
    `      <h2>${esc(strings.provenanceHeading)}</h2>`,
    `      <p class="note">${esc(strings.provenanceNote)}</p>`,
    ...(credit ? [renderCredit(credit, strings)] : []),
    '    </section>',
    '',
    '    <footer class="contact">',
    `      <p class="note">${esc(strings.contact)}</p>`,
    '    </footer>',
    '  </main>',
    '</body>',
    '</html>',
    '',
  ].join('\n');
}

export { AXES, AXIS_LABELS };
