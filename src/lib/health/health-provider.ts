// Web (and any platform without a native health store): nothing to read.
// The iPhone and Android versions live in health-provider.ios.ts / .android.ts.
import { localDay, type HealthProvider } from './types';

// EXPO_PUBLIC_HEALTH_PREVIEW=true (screen previews in a browser only): behaves like a connected Apple Salute with
// two weeks of plausible steps, so the connected states can be looked at without a phone.
const preview = process.env.EXPO_PUBLIC_HEALTH_PREVIEW === 'true';

export const healthProvider: HealthProvider = preview
  ? {
      availability: async () => ({ available: true, provider: 'appleHealth' }),
      requestAccess: async () => true,
      readDays: async (from, to) => {
        const out = [];
        for (let d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) out.push({ date: localDay(d), steps: 6200 + ((d.getDate() * 977) % 2600) });
        return out;
      },
    }
  : {
      availability: async () => ({ available: false, provider: null, reason: 'web' }),
      requestAccess: async () => false,
      readDays: async () => [],
    };
