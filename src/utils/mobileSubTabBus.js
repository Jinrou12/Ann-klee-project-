import { useEffect, useRef } from 'react';

const registry = new Map();
const listeners = new Set();

function notifyListeners() {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore subscriber errors
    }
  });
}

export function getMobileSubTabs(moduleId) {
  return registry.get(moduleId) || null;
}

export function subscribeMobileSubTabs(listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Registers a module's Mobile Bottom Navigation sub-tabs into the central bus.
 * Safe with Keep-Alive panels: each visited module keeps its own entry keyed by `moduleId`.
 * Completely inert on PC (`enabled === false`).
 */
export function useRegisterMobileSubTabs(moduleId, enabled, config) {
  const onSelectRef = useRef(config?.onSelect);
  onSelectRef.current = config?.onSelect;

  const activeId = config?.activeId ?? '';
  const tabs = Array.isArray(config?.tabs) ? config.tabs : [];
  const tabsSig = tabs
    .map((t) => `${t?.id ?? ''}:${t?.label ?? ''}:${t?.badge ?? ''}`)
    .join('|');

  useEffect(() => {
    if (!enabled || !moduleId || tabs.length === 0) return;
    registry.set(moduleId, {
      activeId,
      tabs,
      onSelect: (tabId) => {
        if (typeof onSelectRef.current === 'function') {
          onSelectRef.current(tabId);
        }
      }
    });
    notifyListeners();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moduleId, enabled, activeId, tabsSig]);
}
