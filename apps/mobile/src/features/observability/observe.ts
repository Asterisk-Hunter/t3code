import { Observe } from "expo-observe";

// Keep native error collection local; no automatic crash report is dispatched in this build.
export const crashReportingAvailable = false;

export async function setCrashReportsEnabled(_enabled: boolean) {
  Observe.configure({ dispatchingEnabled: false });
}

// Apply this before loading persisted preferences, which may contain a previous opt-in.
Observe.configure({ dispatchingEnabled: false });
