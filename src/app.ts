import { invoke } from '@tauri-apps/api/core';
import { emit, listen } from '@tauri-apps/api/event';
import { revive } from './choice.ts';
import type { Choice } from './choice.ts';

// The two windows and the native side, talking to each other.

export interface Desk { x: number; y: number; wide: number; high: number; /** Units of the desktop to a CSS pixel. */ unit: number }
export interface Pointer { known: boolean; x: number; y: number; left: boolean; lefts: number; rights: number }
export interface Step { to?: [number, number]; touch?: boolean; slow: boolean }
export type Update = { is: 'idle' | 'checking' | 'latest' } | { is: 'loading' | 'ready' | 'failed'; what: string };

export const desk = () => invoke<Desk>('desk');
export const fit = (wide: number, high: number, out: boolean) => invoke<void>('fit', { wide, high, out });
export const step = (now: Step) => invoke<Pointer>('step', { now });
export const pointerHelp = () => invoke<'' | 'helper' | 'login' | 'partly'>('pointer_help');
export const installHelper = () => invoke<void>('install_helper');
export const updateState = () => invoke<Update>('update_state');
export const updateNow = () => invoke<void>('update_now');
export const onUpdate = (fn: (u: Update) => void) => listen<Update>('update', (e) => fn(e.payload));
export const onTray = (fn: (what: string) => void) => listen<string>('tray', (e) => fn(e.payload));
export const askFor = (play: string) => emit('play', play);
export const onAsk = (fn: (play: string) => void) => listen<string>('play', (e) => fn(e.payload));

export const kept = () => revive(localStorage.getItem('choice'));
export function keep(change: Partial<Choice>) {
  const next = { ...kept(), ...change };
  localStorage.setItem('choice', JSON.stringify(next));
  void emit('choice', next);
}
export const onChoice = (fn: (c: Choice) => void) => listen<Choice>('choice', (e) => fn(e.payload));
