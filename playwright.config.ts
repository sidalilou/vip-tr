import{existsSync}from"node:fs";
import{defineConfig,devices}from"@playwright/test";
export default defineConfig({
 testDir:"./tests/browser",outputDir:process.env.PLAYWRIGHT_OUTPUT_DIR||"test-results",fullyParallel:false,retries:0,
 use:{baseURL:"http://127.0.0.1:3000",trace:"retain-on-failure",launchOptions:{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||(existsSync("/usr/bin/google-chrome")?"/usr/bin/google-chrome":undefined)}},
 webServer:{command:"NEXT_PUBLIC_API_URL=http://127.0.0.1:3000 npm exec -w @vip/web -- next dev --hostname 127.0.0.1",port:3000,reuseExistingServer:true,timeout:120000},
 projects:[{name:"chromium",use:{...devices["Desktop Chrome"]}}]
});
