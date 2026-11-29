# 08 - Design System

## Contents

- [Styles and tokens](#styles-and-tokens)
- [Component groups](#component-groups)
- [Interaction patterns](#interaction-patterns)
- [Feature contribution checklist](#feature-contribution-checklist)

The frontend uses shared React components and CSS tokens to keep operations
screens consistent. Feature components should compose the shared system
instead of introducing one-off controls for common interaction patterns.

## Styles and tokens

- `src/styles/tokens.css` — shared design values such as colors, spacing,
  radii, and elevation.
- `src/styles/theme.css` — theme-level semantic mappings.
- `src/styles/globals.css` — document-wide and base element rules.
- `src/styles/components.css` — reusable component and form styling.

Use semantic tokens and existing classes when extending a page. Keep focus
states, readable contrast, and responsive layout behavior.

## Component groups

| Folder | Intended use |
| --- | --- |
| `components/ui/` | Buttons, inputs, selects, textareas, cards, and status badges |
| `components/form/` | Reusable form fields and entity selectors |
| `components/data/` | Tables, filters, search, page headers, and pagination |
| `components/feedback/` | Loading, error, empty, alert, and toast states |
| `components/overlays/` | Forms in modals, confirmations, dialogs, and action menus |
| `components/layout/`, `layouts/` | Application shell, navigation, and content layout |
| `components/business/` | Reusable domain-specific presentation patterns |

## Interaction patterns

- Every asynchronous page should communicate loading, error, empty, and
  success states.
- Destructive or financially consequential actions require a confirmation
  step and clear consequence wording.
- Display tenant, property, unit, reference, and receipt labels rather than
  raw UUIDs wherever a human-readable value exists.
- Forms should explain optional versus required values, use field-level
  validation, and preserve keyboard accessibility.
- Tables and cards should remain usable at narrow viewport widths; avoid
  forcing horizontal scrolling for primary actions.
- Money values should be formatted from decimal strings without converting
  through imprecise binary arithmetic for calculations.
- Date-only values and timestamps must be rendered according to their
  semantics; the product timezone is `Africa/Mogadishu`.

## Feature contribution checklist

1. Reuse shared components/tokens for common controls and feedback.
2. Keep feature UI in its feature folder and shared primitives in
   `components/`.
3. Use typed API response schemas; do not display backend identifiers as
   labels.
4. Implement pending/error/empty states and role-aware actions.
5. Add focused tests for new interaction behavior and run frontend lint,
   tests, and build.
