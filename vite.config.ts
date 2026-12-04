import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({command,mode}) => {
  const env = loadEnv(mode,process.cwd(),"VITE_");
  if (command === "build") {
    const missing = ["API_KEY","AUTH_DOMAIN","PROJECT_ID","APP_ID"]
      .map(key => "VITE_FIREBASE_"+key)
      .filter(key => !env[key]?.trim());
    if (missing.length) throw new Error("Firebase設定が必要です　"+missing.join(", "));
  }
  return {plugins:[react()],base:"./"};
});
