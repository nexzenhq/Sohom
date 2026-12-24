// Typed EXPO_PUBLIC_ env vars. Keep in sync with .env.example.
declare namespace NodeJS {
  interface ProcessEnv {
    EXPO_PUBLIC_ADMIN_USERNAME?: string;
    EXPO_PUBLIC_ADMIN_PASSWORD?: string;
  }
}
