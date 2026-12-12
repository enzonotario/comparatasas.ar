/**
 * Listeners for tracked outbound links: the tracking callback runs on a normal
 * click and on a middle click (open in a new tab).
 *
 * Browsers only fire `click` for the primary button; the middle button fires
 * `auxclick` with `button === 1`, so each gesture tracks exactly once.
 * Right clicks (`button === 2`, context menu) are ignored.
 */

const MIDDLE_BUTTON = 1

export interface TrackedClickOptions {
  /** Stop propagation of both events (for links nested in clickable rows/cards). */
  stop?: boolean
}

function listeners(track: () => void, options: TrackedClickOptions) {
  const onClick = (event?: Event) => {
    if (options.stop) event?.stopPropagation()
    track()
  }
  const onAuxclick = (event: MouseEvent) => {
    if (event.button !== MIDDLE_BUTTON) return
    if (options.stop) event.stopPropagation()
    track()
  }
  return { onClick, onAuxclick }
}

/** For templates: `v-on="trackedClickListeners(() => track(row))"`. */
export function trackedClickListeners(track: () => void, options: TrackedClickOptions = {}) {
  const { onClick, onAuxclick } = listeners(track, options)
  return { click: onClick, auxclick: onAuxclick }
}

/** For render functions: `h(NuxtLink, { ...trackedClickProps(() => track(row)) })`. */
export function trackedClickProps(track: () => void, options: TrackedClickOptions = {}) {
  return listeners(track, options)
}
