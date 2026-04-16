import type { ShipcutAPI } from '@shipcut/shared';

declare global {
  interface Window {
    shipcut: ShipcutAPI;
  }
}

export {};
