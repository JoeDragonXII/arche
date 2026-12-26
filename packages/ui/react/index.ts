"use client";
import { createElement, type ReactNode, type ReactElement } from "react";
import {
  views,
  type SegmentProps,
  type BeamProps,
  type DockProps,
  type UsageProps,
  type BadgeProps,
} from "../core/index.js";
const ui = views<ReactNode>((tag, attrs, ...children) =>
  createElement(tag, attrs, ...children),
);
export const SegmentedControl = (p: SegmentProps<ReactNode>) =>
  ui.SegmentedControl(p) as ReactElement;
export const StatusBadge = (p: BadgeProps) => ui.StatusBadge(p) as ReactElement;
export const BeamCard = (p: BeamProps<ReactNode>) =>
  ui.BeamCard(p) as ReactElement;
export const FloatingDock = (p: DockProps<ReactNode>) =>
  ui.FloatingDock(p) as ReactElement;
export const UsageCapsule = (p: UsageProps) =>
  ui.UsageCapsule(p) as ReactElement;
export type * from "../core/index.js";
import {reactSurface} from './surface.js'
import {particleGlow,auroraBackground} from '../core/light.js'
import {statusOrb,quantumProgress} from '../core/nebula/effects.js'
export type ParticleGlowProps = import('../core/light.js').ParticleGlowProps & {children?:ReactNode}
export type AuroraBackgroundProps = import('../core/light.js').AuroraBackgroundProps & {children?:ReactNode}
export type * from '../core/nebula/effects.js'
export const ParticleGlow=reactSurface(particleGlow,true)
export const AuroraBackground=reactSurface(auroraBackground,true)
export const StatusOrb=reactSurface(statusOrb)
export const QuantumProgress=reactSurface(quantumProgress)

import {mapCard,photoMap} from "../core/maps/card.js"
export type * from "../core/maps/card.js"
export const MapCard=reactSurface(mapCard)
export const PhotoMap=reactSurface(photoMap)

import {metricCard,activityHeatmap} from '../core/data.js'
import {photoCompare,photoStack,shortcutBar} from '../core/media.js'
export type {ActivityDay,ActivityHeatmapProps,MetricCardProps} from '../core/data.js'
export type {Photo,PhotoCompareProps,PhotoStackProps,Shortcut,ShortcutBarProps} from '../core/media.js'
export type SegmentedControlProps=SegmentProps<ReactNode>
export type FloatingDockProps=DockProps<ReactNode>
export type BeamCardProps=BeamProps<ReactNode>
export type UsageCapsuleProps=UsageProps
export type StatusBadgeProps=BadgeProps
export const MetricCard=reactSurface(metricCard)
export const ActivityHeatmap=reactSurface(activityHeatmap)
export const PhotoCompare=reactSurface(photoCompare)
export const PhotoStack=reactSurface(photoStack)
export const ShortcutBar=reactSurface(shortcutBar)

import {seatPicker} from '../core/seat.js'
export type {SeatOption,SeatPickerEffects,SeatPickerProps,SeatPosition,SeatPriceUpdate} from '../core/seat.js'
export const SeatPicker=reactSurface(seatPicker)
