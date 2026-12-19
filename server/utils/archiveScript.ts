const catalog = "https://www.botcscripts.com";

async function catalogText(path: string) {
  const response = await fetch(catalog + path, {
    signal: AbortSignal.timeout(8000),
    redirect: "error",
  });
  if (!response.ok) {
    await response.body?.cancel();
    return null;
  }
  return response.text();
}

// Preserve the version's full document, including _meta and homebrew objects.
export async function archiveScriptJson(script: {
  json: string | null;
  script_id: string;
  version: string;
  version_pk: number | null;
  is_custom_script: boolean;
}): Promise<string | null> {
  if (script.json) return script.json;
  if (script.is_custom_script || !/^\d+$/.test(script.script_id)) return null;

  try {
    let pk = script.version_pk;
    if (!pk) {
      const index = await catalogText(`/api/script_ids/${script.script_id}/`);
      const versionUrl = index && JSON.parse(index).versions?.[script.version];
      const match = typeof versionUrl === "string" && versionUrl.match(/\/api\/scripts\/(\d+)\/?$/);
      if (!match) return null;
      pk = Number(match[1]);
    }
    const text = await catalogText(`/api/scripts/${pk}/json/`);
    return text && Array.isArray(JSON.parse(text)) ? text : null;
  } catch {
    return null;
  }
}
