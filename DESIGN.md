# Skywake design system: "Bearing"

The one source for how Skywake looks and moves, on web and iOS. Values live in `app/globals.css` and
`ios/Lodestar/Design/Theme`; this file says how to use them.

## The idea

A skywake is the trail a plane leaves behind it. The interface is a quiet, cool plane, and one bright thing on it tells you
where to go. Two motifs carry the identity, and nothing else is decoration:

- **The bearing line.** A thin line from one place to another, with the star on it. It is the logo's gesture, the
  picture behind the search form, how a flight is drawn on every card, and what moves while a search runs.
- **The chart.** A trip's real stops, joined in order like a constellation. It is the cover of any trip that has no
  photo. It is always drawn from data, never invented.

## Color

Cool slate neutrals in three planes. Ink is the primary action. Blue is the only accent, and it is rare: links,
focus, switches that are on, the star, and the one thing to look at. Green, amber and red mean status and always sit
beside words. Day colors belong to map pins and day markers only.

| Token | Light | Dark | Use |
|---|---|---|---|
| canvas | `#F4F6F8` | `#0E1013` | the page |
| card | `#FFFFFF` | `#16191D` | content on the page |
| elevated | `#E9EDF1` | `#20242A` | selected, chips, wells inside a card |
| deep | `#F0F3F6` | `#121518` | inset panels, inputs |
| ink | `#14181D` | `#F1F4F7` | titles, prices, primary button |
| body | `#3A424C` | `#C6CDD5` | prose |
| mute | `#5C6671` | `#929BA6` | secondary text |
| stone | `#A3ACB6` | `#59616B` | disabled only |
| accent | `#2559DB` | `#86A9FF` | see above |

Space separates first, then a plane change, then a hairline. A card is a plane with no border. Never a card in a card:
inside a card use a `deep` well or a hairline. Shadows only on things that float over the page (menus, dialogs, pickers).
No gradients, glass, glows or one-sided colored bars.

## Type

**Figtree** for everything. Weights 400, 500 and 600. Tabular figures (`tnum`) for times, prices, dates and counts.
**Geist Mono** only for text someone copies letter by letter: confirmation codes, addresses to forward to, cookies.
Airport codes are Figtree 600.

Sentence case. No uppercase labels, no letterspacing, no line above a heading.

| Role | Web | iOS |
|---|---|---|
| Hero | 40–64 / 600 / -0.03em | 34 |
| Page title | 32 / 600 / -0.025em | 28 |
| Section | 20 / 600 / -0.015em | 20 |
| Row title | 15 / 500 | 16 |
| Body | 14–16 / 400 | 15 |
| Caption | 13, 12 at the smallest | 13 |

## Shape and space

4px grid. Controls 10px radius, wells 12, cards 16, sheets 20; chips and segmented controls are full pills. iOS uses the
same numbers, with 44pt targets and a 20pt gutter. Web controls are 36px (44 on touch), the search action 44.

## Motion

Things move; they don't blink in. One spring for anything that travels or changes size (420ms, 1.5% overshoot), a plain
150ms ease for color and opacity on hover; nothing moves on hover. Leaving is quicker than arriving. What enters starts
at most 16px away and no smaller than 0.95, and is opaque a third of the way in.

- A selection is one highlight that glides to the next choice (nav, tabs, segments).
- On iOS, a trip's tabs dissolve in place: the old one fades in 160ms, the new one eases in over 340ms, and nothing moves.
- Disclosures unfold, and what is below them slides rather than jumps.
- Menus grow from the control that opened them. Dialogs rise into place; on a phone they are sheets.
- Lists arrive as a short cascade, capped at 12 items (6 on iOS), once. Re-sorting slides rows to their new places. A
  deleted row slides out and the gap closes behind it.
- Nothing loops except loading.
- Numbers roll in the direction they changed.
- While a search runs, the star travels the bearing line. A skeleton keeps the exact size of what replaces it.

Nothing moves under Reduce Motion: every helper in `components/motion.tsx` and `Motion.swift` checks. Late content has its
space reserved. Content is visible by default, so a missed animation never hides anything.

## Pictures

Real ones: airline logos, hotel photos, place photos. A trip's cover is a photo of a place in it, else its chart.

## Voice

Plain and specific. Buttons say what they do. Errors say what happened and what to try.
