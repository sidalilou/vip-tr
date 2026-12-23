// The POC may share a server, never the other application's database or role.
export function checkDatabase(value, migration) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Invalid POC database configuration");
  }
  if (url.protocol !== "postgresql:" || url.pathname !== "/auvrelis_poc" ||
      !url.hostname.endsWith(".postgres.database.azure.com") ||
      url.username !== (migration ? "auvrelis_migrate" : "auvrelis_app") ||
      url.search !== (migration ? "?sslmode=require&sslaccept=strict" : "?sslmode=verify-full")) {
    throw new Error("Expected the dedicated Azure POC database, scoped role and verified TLS");
  }
}

checkDatabase(process.env.DATABASE_URL, process.argv.includes("--migrate"));
