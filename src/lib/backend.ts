// Centralized backend URL resolver used across the frontend.
// Uses VITE_BACKEND_URL if provided, otherwise infers the backend host from the page origin
// (useful when accessing the dev server from other machines on the LAN).
const viteEnv = (import.meta as ImportMeta & { env?: { VITE_BACKEND_URL?: string } }).env
const inferredDefault = (typeof window !== 'undefined' && window.location)
  ? `${window.location.protocol}//${window.location.hostname}:3000`
  : 'http://localhost:3000'

const BACKEND = viteEnv?.VITE_BACKEND_URL || inferredDefault

export default BACKEND
