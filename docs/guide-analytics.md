# Page guide analytics

The page guide sends GA4 events through `trackGuide` (`app/composables/useAnalytics.ts`).
Every event carries `event_category=guide` and `guide_route`, the route pattern
(`/entidades/[slug]`), never the concrete URL. No personal data is sent.

## Events

| Event             | When                                                                                                                                                                                                | Parameters                                                                                |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `guide_view`      | Once per page view, when the settled launcher is at least half in the viewport of a visible tab. Not sent while the 3D model is still loading; an earlier click sends it right before `guide_open`. | `guide_launcher`, `guide_invitation`                                                      |
| `guide_open`      | The visitor opens the guide.                                                                                                                                                                        | `guide_source`, `guide_launcher`                                                          |
| `guide_replay`    | "Ver de nuevo". Starts a new run.                                                                                                                                                                   |                                                                                           |
| `guide_step`      | First time a step is reached in a run.                                                                                                                                                              | `guide_step`, `guide_step_position`, `guide_step_via`                                     |
| `guide_control`   | The visitor uses a control. System pauses are ignored.                                                                                                                                              | `guide_control`, `guide_step`, `guide_step_position`                                      |
| `guide_complete`  | A run reaches its end.                                                                                                                                                                              | `guide_seconds`, `guide_sound`                                                            |
| `guide_close`     | A run ends before completing. At most one per run, never after `guide_complete`.                                                                                                                    | `guide_close_reason`, `guide_step`, `guide_step_position`, `guide_seconds`, `guide_sound` |
| `guide_dismiss`   | The visitor hides the invitation.                                                                                                                                                                   |                                                                                           |
| `guide_next_link` | The visitor follows a suggested link.                                                                                                                                                               | `link_url`, `guide_link_position`                                                         |
| `guide_fallback`  | Audio, 3D or guide loading failed.                                                                                                                                                                  | `guide_fallback`                                                                          |

A `load` fallback uses the guide route when the registry loaded and the guide itself failed.
If the registry failed, it is unknown whether the page has a guide, so `guide_route` is
`unknown`.

## Parameters

| Parameter             | Values                                                          |
| --------------------- | --------------------------------------------------------------- |
| `guide_launcher`      | `3d`, `image`                                                   |
| `guide_invitation`    | `shown`, `hidden`                                               |
| `guide_source`        | `mascot`, `invitation`                                          |
| `guide_step`          | Step id                                                         |
| `guide_step_position` | Number, starting at 1                                           |
| `guide_step_via`      | `playback`, `skip` (previous or next button)                    |
| `guide_control`       | `pause`, `resume`, `previous`, `next`, `mute`, `unmute`         |
| `guide_close_reason`  | `button`, `escape`, `navigation`, `pagehide`                    |
| `guide_seconds`       | Rounded seconds of playback in the run, without pauses or jumps |
| `guide_sound`         | `on`, `off`, `unavailable` (no audio for this run)              |
| `guide_link_position` | Number, starting at 1                                           |
| `guide_fallback`      | `audio`, `3d`, `3d-preload`, `load`                             |

## GA4 registration

Register these as **event-scoped custom dimensions**: `guide_route`, `guide_launcher`,
`guide_invitation`, `guide_source`, `guide_step`, `guide_step_position`, `guide_step_via`,
`guide_control`, `guide_close_reason`, `guide_sound`, `guide_link_position` and
`guide_fallback`. Positions are dimensions so reports can group by them.

Register `guide_seconds` as an **event-scoped custom metric** (unit: seconds).

`link_url` is already collected by GA4 as the Link URL dimension.

## Metrics

Group by `guide_route` to compare pages. A run is one `guide_open` or `guide_replay`.

- **Open rate:** `guide_view` users who also sent `guide_open`, divided by `guide_view` users.
  A visitor can reopen the guide on the same page view, so prefer users over event counts.
- **Completion rate:** `guide_complete` / (`guide_open` + `guide_replay`).
- **Drop-off by step:** for each `guide_step_position`, `guide_close` events at that position
  divided by `guide_step` events at that position.
- **Reach by step:** `guide_step` events at each position divided by runs. Filter by
  `guide_step_via=playback` to see what was actually played.
- **Sound:** share of `guide_complete` and `guide_close` with `guide_sound=on`.
- **Suggested links:** `guide_next_link` / `guide_complete`.

## Open data

The daily analytics generator publishes aggregate usage in `public/api/analytics/guide.json`
(`scripts/guide-report.ts`). It queries GA4 live for the 7d, 30d, 90d and all-time windows,
limited to the production hostnames. The 30-day payload is at the top level and every period
is under `windows`.

| Field             | Value                                                               |
| ----------------- | ------------------------------------------------------------------- |
| `viewers`         | `guide_view` users                                                  |
| `openers`         | `guide_open` users                                                  |
| `open_rate`       | `openers / viewers`                                                 |
| `opens`           | `guide_open` events                                                 |
| `runs`            | `guide_open` + `guide_replay` events                                |
| `completions`     | `guide_complete` events                                             |
| `completion_rate` | `completions / runs`                                                |
| `routes`          | `{ route, opens, openers }` per known guide route, by `opens` desc. |

Rates are 0 without a denominator and capped at 1. Users are unique within each window and
each route, so they must not be summed across routes. `(not set)`, `unknown` and any route
without a guide in `app/lib/guides/` are dropped. If GA4 rejects `customEvent:guide_route` or
returns no rows, `routes` is empty and the totals are still published. A failed totals request
skips the file and keeps its previous version.

`/datos-abiertos` shows the "El carpincho" section and its sidebar entry only when the selected
period has at least `GUIDE_MIN_OPENS` (100) opens (`app/lib/open-data-guide.ts`). A missing or
malformed file hides both. The download link appears once the file loads.

Only these four events are published. Clicks and traffic reports do not read guide events.
