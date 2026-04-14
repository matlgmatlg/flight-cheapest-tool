/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Optional origin for the Express API (no trailing slash), e.g. https://my-api.railway.app */
  readonly VITE_API_BASE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
