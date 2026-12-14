import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

// next.config.ts reads NEXT_PUBLIC_SUPABASE_URL once at load time, so each
// case loads it in a fresh child process with its own environment.
const configUrl = new URL("../../next.config.ts", import.meta.url).href;
const loadScript =
  "const config = (await import(process.env.REYON_CONFIG_URL)).default;" +
  "console.log(JSON.stringify(config.images.remotePatterns));";

type RemotePattern = {
  protocol?: string;
  hostname?: string;
  port?: string;
  pathname?: string;
};

const loadPatterns = (
  supabaseUrl: string | undefined,
): { patterns?: RemotePattern[]; stderr: string } => {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    REYON_CONFIG_URL: configUrl,
  };
  if (supabaseUrl === undefined) delete env.NEXT_PUBLIC_SUPABASE_URL;
  else env.NEXT_PUBLIC_SUPABASE_URL = supabaseUrl;
  try {
    const stdout = execFileSync(
      process.execPath,
      ["--experimental-strip-types", "--input-type=module", "-e", loadScript],
      { env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    );
    return { patterns: JSON.parse(stdout) as RemotePattern[], stderr: "" };
  } catch (error) {
    const stderr = (error as { stderr?: string }).stderr ?? "";
    return { stderr: String(stderr) };
  }
};

test("Supabase image host comes from NEXT_PUBLIC_SUPABASE_URL", () => {
  const { patterns } = loadPatterns("https://example-project.supabase.co");
  assert.deepEqual(patterns?.[0], {
    protocol: "https",
    hostname: "example-project.supabase.co",
    pathname: "/storage/v1/object/public/**",
  });
});

test("local Supabase URL keeps its http protocol and port", () => {
  const { patterns } = loadPatterns("http://127.0.0.1:54321");
  assert.deepEqual(patterns?.[0], {
    protocol: "http",
    hostname: "127.0.0.1",
    port: "54321",
    pathname: "/storage/v1/object/public/**",
  });
});

test("missing NEXT_PUBLIC_SUPABASE_URL fails fast, no fallback host", () => {
  const { patterns, stderr } = loadPatterns(undefined);
  assert.equal(patterns, undefined);
  assert.match(stderr, /Missing required public environment variable/);
  assert.match(stderr, /NEXT_PUBLIC_SUPABASE_URL/);
});

test("malformed NEXT_PUBLIC_SUPABASE_URL is rejected clearly", () => {
  for (const value of [
    "not-a-url",
    "ftp://example-project.supabase.co",
    "https://user:pass@example-project.supabase.co",
    "https://example-project.supabase.co/rest/v1",
  ]) {
    const { patterns, stderr } = loadPatterns(value);
    assert.equal(patterns, undefined, value);
    assert.match(stderr, /NEXT_PUBLIC_SUPABASE_URL/, value);
  }
});
