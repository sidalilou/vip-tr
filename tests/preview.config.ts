import {defineConfig} from "@playwright/test";
import {existsSync} from "node:fs";

export default defineConfig({
  testMatch:"preview.spec.ts",
  use:{reducedMotion:"reduce",launchOptions:{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||
    (existsSync("/usr/bin/google-chrome")?"/usr/bin/google-chrome":undefined)}},
});
