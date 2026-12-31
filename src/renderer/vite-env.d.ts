/// <reference types="vite/client" />
import type { LinkPulseApi } from '../preload/index';

declare global {
  interface Window {
    linkpulse: LinkPulseApi;
  }
}

export {};
