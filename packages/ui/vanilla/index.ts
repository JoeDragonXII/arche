import {
  views,
  type SegmentProps,
  type DockProps,
  type BeamProps,
  type BadgeProps,
  type UsageProps,
} from "../core/index.js";
type Child = Node | string;
const ui = views<Child>((tag, attrs, ...children) => {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null || value === false || key === "key") continue;
    if (typeof value === "function")
      el.addEventListener(key.slice(2).toLowerCase() as "click" | "pointermove" | "pointerleave" | "pointercancel", value);
    else if (typeof value === "object")
      for (const [k, v] of Object.entries(value)) el.style.setProperty(k, v);
    else el.setAttribute(key === "className" ? "class" : key, String(value));
  }
  el.append(...children);
  return el;
});
export function createSegmentedControl(props: SegmentProps<Child>) {
  const local = {
    ...props,
    onChange(value: string) {
      local.value = value;
      const index = local.options.findIndex((o) => o.value === value);
      root.style.setProperty("--lui-i", String(index));
      root.dataset.empty = "false";
      Array.from(root.children).forEach((child, i) =>
        child.setAttribute("aria-pressed", String(i === index)),
      );
      props.onChange?.(value);
    },
  };
  const root = ui.SegmentedControl(local) as HTMLElement;
  return root;
}
export const createStatusBadge = (p: BadgeProps) =>
  ui.StatusBadge(p) as HTMLElement;
export const createBeamCard = (p: BeamProps<Child>) =>
  ui.BeamCard(p) as HTMLElement;
export const createFloatingDock = (p: DockProps<Child>) =>
  ui.FloatingDock(p) as HTMLElement;
export const createUsageCapsule = (p: UsageProps) =>
  ui.UsageCapsule(p) as HTMLElement;
export type * from "../core/index.js";
import {vanillaSurface} from './surface.js'
import {particleGlow,auroraBackground} from '../core/light.js'
import {statusOrb,quantumProgress} from '../core/nebula/effects.js'
export type {LiveElement} from './surface.js'
export type ParticleGlowProps = import('../core/light.js').ParticleGlowProps & {children?:Child}
export type AuroraBackgroundProps = import('../core/light.js').AuroraBackgroundProps & {children?:Child}
export type * from '../core/nebula/effects.js'
export const createParticleGlow=vanillaSurface(particleGlow,true)
export const createAuroraBackground=vanillaSurface(auroraBackground,true)
export const createStatusOrb=vanillaSurface(statusOrb)
export const createQuantumProgress=vanillaSurface(quantumProgress)

import {mapCard,photoMap} from "../core/maps/card.js"
export type * from "../core/maps/card.js"
export const createMapCard=vanillaSurface(mapCard)
export const createPhotoMap=vanillaSurface(photoMap)

import {metricCard,activityHeatmap} from '../core/data.js'
import {photoCompare,photoStack,shortcutBar} from '../core/media.js'
export type {ActivityDay,ActivityHeatmapProps,MetricCardProps} from '../core/data.js'
export type {Photo,PhotoCompareProps,PhotoStackProps,Shortcut,ShortcutBarProps} from '../core/media.js'
export type SegmentedControlProps=SegmentProps<Child>
export type FloatingDockProps=DockProps<Child>
export type BeamCardProps=BeamProps<Child>
export type UsageCapsuleProps=UsageProps
export type StatusBadgeProps=BadgeProps
export const createMetricCard=vanillaSurface(metricCard)
export const createActivityHeatmap=vanillaSurface(activityHeatmap)
export const createPhotoCompare=vanillaSurface(photoCompare)
export const createPhotoStack=vanillaSurface(photoStack)
export const createShortcutBar=vanillaSurface(shortcutBar)

import {seatPicker} from '../core/seat.js'
export type {SeatOption,SeatPickerEffects,SeatPickerProps,SeatPosition,SeatPriceUpdate} from '../core/seat.js'
export const createSeatPicker=vanillaSurface(seatPicker)
