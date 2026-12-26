import type { Base } from './index.js'
import { bindFeedback } from './feedback.js'
import { node, textColor, type Surface } from './surface.js'

export type SeatPosition = '靠窗' | '中间' | '过道'
export type SeatOption = {
  id: string
  row: string
  col: number
  position: SeatPosition
  price: number
  disabled?: boolean
  hint?: string
}
export type SeatPriceUpdate = {
  value: number
  previousValue: number | null
  currency: string
  formatted: string
  seat: SeatOption | null
}
export type SeatPickerEffects = {
  /** Bind shared feedback (anchored tooltip + rolling price) to the mounted SeatPicker layer. */
  bindFeedback?: (layer: HTMLElement) => void | (() => void)
  /** Bind a shared floating tooltip to selectable [data-seat-hint] elements inside root. */
  bindTooltip?: (root: HTMLElement) => void | (() => void)
  /** Render or animate the numeric fee inside the [data-seat-price] element. */
  updatePrice?: (el: HTMLElement, next: SeatPriceUpdate) => void
}
export type SeatPickerProps = Base & {
  label?: string
  rows?: readonly string[]
  columns?: readonly number[]
  aisleAfter?: number
  seats?: readonly SeatOption[]
  defaultSeat?: string
  selectedSeat?: string
  currency?: string
  confirmLabel?: string
  accent?: string
  effects?: SeatPickerEffects
  onSelect?: (seat: SeatOption) => void
  onConfirm?: (seat: SeatOption) => void
}

export const DEFAULT_SEAT_ROWS = ['F', 'E', 'D', 'C', 'B', 'A'] as const
export const DEFAULT_SEAT_COLUMNS = [11, 12, 13, 14, 15, 16, 17, 18] as const

const DEFAULT_DISABLED = new Set([
  '12F', '15F', '17F',
  '11E', '12E', '14E', '17E', '18E',
  '11D', '16D',
  '12C', '14C', '15C', '17C',
  '14B', '16B', '18B',
  '11A', '13A', '16A', '18A',
])

const ROW_POSITION: Record<string, SeatPosition> = {
  F: '靠窗',
  E: '中间',
  D: '过道',
  C: '过道',
  B: '中间',
  A: '靠窗',
}

const POSITION_PRICE: Record<SeatPosition, number> = {
  靠窗: 60,
  过道: 30,
  中间: 0,
}

export function formatSeatPrice(price: number, currency = '¥'): string {
  const safe = Number.isFinite(price) && price > 0 ? Math.round(price) : 0
  return currency + safe
}

export function formatSeatHint(
  seat: Pick<SeatOption, 'id' | 'position' | 'price' | 'hint'>,
  currency = '¥',
): string {
  if (seat.hint) return seat.hint
  const fee = seat.price > 0 ? formatSeatPrice(seat.price, currency) : '免费'
  return `${seat.id} ${seat.position} ${fee}`
}

export function defaultSeatMap(
  rows: readonly string[] = DEFAULT_SEAT_ROWS,
  columns: readonly number[] = DEFAULT_SEAT_COLUMNS,
): SeatOption[] {
  const list: SeatOption[] = []
  for (const row of rows) {
    const position = ROW_POSITION[row] ?? '中间'
    const price = POSITION_PRICE[position]
    for (const col of columns) {
      const id = `${col}${row}`
      list.push({
        id,
        row,
        col,
        position,
        price,
        disabled: DEFAULT_DISABLED.has(id),
      })
    }
  }
  return list
}

let sharedEffects: SeatPickerEffects | null = null
const activeRefreshers = new Set<() => void>()

/** Register shared tooltip / number-rolling adapters for all SeatPicker instances. */
export function registerSeatPickerEffects(effects: SeatPickerEffects | null): void {
  sharedEffects = effects
  for (const refresh of activeRefreshers) refresh()
}

export function getSeatPickerEffects(): SeatPickerEffects | null {
  return sharedEffects
}

function createCheckSvg(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('viewBox', '0 0 16 16')
  const path = document.createElementNS(ns, 'path')
  path.setAttribute('d', 'M3.5 8.2 6.6 11.3 12.6 4.8')
  svg.append(path)
  return svg
}

export const seatPicker: Surface<SeatPickerProps> = {
  name: 'seat',
  mount(layer, initial) {
    let props = initial
    let rows: readonly string[] = DEFAULT_SEAT_ROWS
    let columns: readonly number[] = DEFAULT_SEAT_COLUMNS
    let seats: SeatOption[] = []
    let seatById = new Map<string, SeatOption>()
    let buttonById = new Map<string, HTMLButtonElement>()
    let selectedId = ''
    let focusId = ''
    let confirmedId = ''
    let lastPriceValue: number | null = null
    let lastPriceText: string | null = null
    let layoutKey = ''
    let feedbackDispose: (() => void) | undefined
    let activeFeedbackBinder: ((root: HTMLElement) => void | (() => void)) | undefined

    const host = layer.parentElement!
    const cabin = node('div', 'lui-seat-cabin')
    const grid = node('div', 'lui-seat-grid')
    grid.setAttribute('role', 'group')
    cabin.append(grid)

    const footer = node('div', 'lui-seat-footer')
    const summary = node('div', 'lui-seat-summary')

    const selectedGroup = node('div', 'lui-seat-stat')
    const selectedLabel = node('span', 'lui-seat-label', '已选座位')
    const selectedValue = node('strong', 'lui-seat-value')
    selectedGroup.append(selectedLabel, selectedValue)

    const priceGroup = node('div', 'lui-seat-stat')
    const priceLabel = node('span', 'lui-seat-label', '选座费')
    const priceValue = node('strong', 'lui-seat-value lui-seat-price')
    priceGroup.append(priceLabel, priceValue)

    summary.append(selectedGroup, priceGroup)

    const actions = node('div', 'lui-seat-actions')
    const confirmBtn = node('button', 'lui-seat-confirm')
    confirmBtn.type = 'button'
    const feedback = node('span', 'lui-seat-feedback')
    feedback.setAttribute('role', 'status')
    feedback.setAttribute('aria-live', 'polite')
    actions.append(confirmBtn)
    footer.append(summary, actions)

    layer.setAttribute('role', 'region')
    layer.append(cabin, footer, feedback)

    const currency = () => props.currency ?? '¥'
    const currentEffects = (): SeatPickerEffects | undefined =>
      props.effects ?? sharedEffects ?? undefined

    function syncFeedbackBinding() {
      const fx = currentEffects()
      // Custom renderers own the price node. Avoid a second observer or tooltip.
      const binder = fx?.bindFeedback ?? fx?.bindTooltip ?? (fx?.updatePrice ? undefined : bindFeedback)
      if (binder === activeFeedbackBinder) return
      feedbackDispose?.()
      feedbackDispose = undefined
      activeFeedbackBinder = binder
      if (binder) {
        layer.dataset.seatTooltipBound = 'true'
        const dispose = binder(layer)
        if (typeof dispose === 'function') feedbackDispose = dispose
      } else {
        delete layer.dataset.seatTooltipBound
      }
    }

    function setPreview(id: string | null) {
      if (id) layer.dataset.seatPreview = id
      else delete layer.dataset.seatPreview
    }

    function updateSummary(forcePrice = false) {
      const seat = seatById.get(selectedId) ?? null
      const cur = currency()
      selectedValue.textContent = seat ? seat.id : '—'
      selectedValue.dataset.seatSelected = seat ? seat.id : ''

      const price = seat ? Math.max(0, Math.round(seat.price)) : 0
      const formatted = seat ? formatSeatPrice(price, cur) : '—'
      priceValue.dataset.seatPrice = String(price)
      priceValue.dataset.seatCurrency = cur
      priceValue.dataset.seatFree = String(seat ? price === 0 : false)
      priceValue.setAttribute(
        'aria-label',
        seat ? `选座费 ${formatted}${price === 0 ? '，免费' : ''}` : '未选座位',
      )

      const updatePrice = currentEffects()?.updatePrice
      if (updatePrice) {
        if (forcePrice || lastPriceValue !== price) {
          updatePrice(priceValue, {
            value: price,
            previousValue: lastPriceValue,
            currency: cur,
            formatted,
            seat,
          })
        }
      } else if (lastPriceText !== formatted) {
        // Keep data-seat-price as one plain text node and only mutate textContent on value change.
        priceValue.textContent = formatted
      }
      lastPriceValue = price
      lastPriceText = formatted

      const isConfirmed = !!seat && confirmedId === seat.id
      confirmBtn.disabled = !seat
      confirmBtn.dataset.confirmed = String(isConfirmed)
      confirmBtn.setAttribute('aria-pressed', String(isConfirmed))
      const label = props.confirmLabel?.trim() || '就坐这里'
      confirmBtn.replaceChildren()
      if (isConfirmed) {
        confirmBtn.append(createCheckSvg(), document.createTextNode(`已选 ${seat!.id}`))
      } else {
        confirmBtn.textContent = label
      }
      feedback.dataset.confirmed = String(isConfirmed)
      feedback.textContent =
        isConfirmed && seat
          ? `已确认座位 ${seat.id}（${seat.position} · ${seat.price > 0 ? formatSeatPrice(seat.price, cur) : '免费'}）`
          : ''
    }

    function syncSeatStates() {
      if (!focusId || !seatById.has(focusId) || seatById.get(focusId)?.disabled) {
        focusId = selectedId || seats.find((s) => !s.disabled)?.id || ''
      }
      for (const seat of seats) {
        const btn = buttonById.get(seat.id)
        if (!btn) continue
        const isSelected = !seat.disabled && seat.id === selectedId
        btn.disabled = !!seat.disabled
        btn.dataset.seatState = seat.disabled
          ? 'disabled'
          : isSelected
            ? 'selected'
            : 'available'
        btn.dataset.seatTier = seat.price >= 60 ? 'paid' : seat.price > 0 ? 'aisle' : 'free'
        if (seat.disabled) {
          btn.removeAttribute('data-seat-hint')
          btn.setAttribute('aria-label', `${seat.id} 已占用，不可选`)
          btn.removeAttribute('aria-pressed')
          btn.tabIndex = -1
          btn.replaceChildren()
        } else {
          const hint = formatSeatHint(seat, currency())
          btn.dataset.seatHint = hint
          btn.setAttribute('aria-label', hint)
          btn.setAttribute('aria-pressed', String(isSelected))
          btn.tabIndex = seat.id === focusId ? 0 : -1
          if (isSelected) {
            if (!btn.firstElementChild) btn.replaceChildren(createCheckSvg())
          } else {
            btn.replaceChildren()
          }
        }
      }
    }

    function selectSeat(id: string) {
      const seat = seatById.get(id)
      if (!seat || seat.disabled) return
      focusId = seat.id
      const changed = selectedId !== seat.id
      const controlled = props.selectedSeat !== undefined && typeof props.onSelect === 'function'
      if (changed) {
        confirmedId = ''
        if (!controlled) {
          selectedId = seat.id
        }
      }
      if (!controlled) {
        syncSeatStates()
        updateSummary()
      }
      if (changed) props.onSelect?.(seat)
    }

    function moveFocus(fromId: string, dRow: number, dCol: number) {
      const seat = seatById.get(fromId)
      if (!seat) return
      const r0 = rows.indexOf(seat.row)
      const c0 = columns.indexOf(seat.col)
      if (r0 < 0 || c0 < 0) return

      let r = r0 + dRow
      let c = c0 + dCol
      while (r >= 0 && r < rows.length && c >= 0 && c < columns.length) {
        const candidate = seatById.get(`${columns[c]}${rows[r]}`)
        if (candidate && !candidate.disabled) {
          focusId = candidate.id
          syncSeatStates()
          buttonById.get(candidate.id)?.focus()
          setPreview(candidate.id)
          return
        }
        r += dRow
        c += dCol
      }
    }

    function buildGrid() {
      grid.replaceChildren()
      buttonById = new Map()
      grid.style.setProperty('--lui-seat-cols', String(columns.length))

      const aisleAfter = Math.max(
        0,
        Math.min(rows.length, props.aisleAfter ?? Math.floor(rows.length / 2)),
      )

      const appendRow = (rowLabel: string) => {
        const tag = node('span', 'lui-seat-row-label', rowLabel)
        tag.setAttribute('aria-hidden', 'true')
        grid.append(tag)
        for (const col of columns) {
          const id = `${col}${rowLabel}`
          const seat = seatById.get(id)
          const btn = node('button', 'lui-seat-cell')
          btn.type = 'button'
          btn.dataset.seatId = id
          btn.dataset.seatRow = rowLabel
          btn.dataset.seatCol = String(col)
          if (seat) {
            btn.addEventListener('click', () => selectSeat(id))
            btn.addEventListener('pointerenter', () => {
              if (!btn.disabled) setPreview(id)
            })
            btn.addEventListener('pointerleave', () => {
              if (layer.dataset.seatPreview === id) setPreview(null)
            })
            btn.addEventListener('focus', () => {
              if (btn.disabled) return
              focusId = id
              for (const [otherId, otherBtn] of buttonById) {
                if (!otherBtn.disabled) otherBtn.tabIndex = otherId === id ? 0 : -1
              }
              setPreview(id)
            })
            btn.addEventListener('blur', () => {
              if (layer.dataset.seatPreview === id) setPreview(null)
            })
          } else {
            btn.disabled = true
            btn.dataset.seatState = 'disabled'
          }
          buttonById.set(id, btn)
          grid.append(btn)
        }
      }

      const appendAisle = () => {
        const spacer = node('span', 'lui-seat-aisle-corner')
        spacer.setAttribute('aria-hidden', 'true')
        grid.append(spacer)
        for (const col of columns) {
          const num = node('span', 'lui-seat-col-label', String(col))
          num.setAttribute('aria-hidden', 'true')
          grid.append(num)
        }
      }

      rows.forEach((rowLabel, index) => {
        appendRow(rowLabel)
        if (aisleAfter > 0 && index + 1 === aisleAfter && aisleAfter < rows.length) {
          appendAisle()
        }
      })
    }

    grid.addEventListener('keydown', (e) => {
      const target = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('.lui-seat-cell')
      if (!target) return
      const id = target.dataset.seatId
      if (!id) return
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        moveFocus(id, -1, 0)
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        moveFocus(id, 1, 0)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        moveFocus(id, 0, -1)
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        moveFocus(id, 0, 1)
      } else if (e.key === 'Home') {
        e.preventDefault()
        const first = seats.find((s) => !s.disabled)
        if (first) {
          focusId = first.id
          syncSeatStates()
          buttonById.get(first.id)?.focus()
          setPreview(first.id)
        }
      } else if (e.key === 'End') {
        e.preventDefault()
        const last = [...seats].reverse().find((s) => !s.disabled)
        if (last) {
          focusId = last.id
          syncSeatStates()
          buttonById.get(last.id)?.focus()
          setPreview(last.id)
        }
      }
    })

    confirmBtn.addEventListener('click', () => {
      const seat = seatById.get(selectedId)
      if (!seat || seat.disabled) return
      confirmedId = seat.id
      updateSummary()
      props.onConfirm?.(seat)
    })

    function refreshEffects() {
      syncFeedbackBinding()
      updateSummary(true)
    }

    let lastRequestedSeat: string | undefined

    function update(p: SeatPickerProps) {
      const controlled = p.selectedSeat !== undefined && typeof p.onSelect === 'function'
      const propSeatChanged = p.selectedSeat !== lastRequestedSeat
      lastRequestedSeat = p.selectedSeat
      props = p
      rows = p.rows?.length ? p.rows : DEFAULT_SEAT_ROWS
      columns = p.columns?.length ? p.columns : DEFAULT_SEAT_COLUMNS
      seats = p.seats?.length ? [...p.seats] : defaultSeatMap(rows, columns)
      seatById = new Map(seats.map((s) => [s.id, s]))

      if (p.accent) host.style.setProperty('--lui-seat-accent', textColor(p.accent, '#2563eb'))
      else host.style.removeProperty('--lui-seat-accent')
      const label = p.label ?? '在线选座'
      layer.setAttribute('aria-label', label)
      grid.setAttribute('aria-label', `${label}，方向键浏览座位，回车或空格确认选择`)

      const requested = controlled
        ? p.selectedSeat!
        : propSeatChanged && p.selectedSeat !== undefined
          ? p.selectedSeat
          : selectedId || p.defaultSeat || '15A'
      const requestedSeat = seatById.get(requested)
      const nextSelected =
        requestedSeat && !requestedSeat.disabled
          ? requestedSeat.id
          : seats.find((s) => !s.disabled)?.id ?? ''
      if (nextSelected !== selectedId) {
        selectedId = nextSelected
        if (confirmedId && confirmedId !== selectedId) confirmedId = ''
      }

      // Sparse seat maps may gain or lose cells without a change in grid dimensions.
      const nextKey = `${rows.join(',')}|${columns.join(',')}|${p.aisleAfter ?? ''}|${seats.map(s => s.id).join(',')}`
      if (nextKey !== layoutKey) {
        layoutKey = nextKey
        setPreview(null)
        buildGrid()
      }

      syncSeatStates()
      updateSummary()
      syncFeedbackBinding()
    }

    activeRefreshers.add(refreshEffects)
    update(initial)

    return {
      update,
      destroy() {
        activeRefreshers.delete(refreshEffects)
        feedbackDispose?.()
        delete layer.dataset.seatTooltipBound
        delete layer.dataset.seatPreview
        feedbackDispose = undefined
        activeFeedbackBinder = undefined
      },
    }
  },
}
