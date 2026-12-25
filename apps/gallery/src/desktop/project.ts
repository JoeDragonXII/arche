import { designJson } from "../studio/export";
import { MAX_IMPORT_BYTES, validateProject } from "../studio/storage";
import type { DesignDocument } from "../studio/document";

export async function encodeProject(snapshot: DesignDocument) {
  // designJson includes all used local assets, including bundled samples.
  const body = await designJson(snapshot);
  const data =
    '{"format":"arche","version":1,"updated":' +
    Date.now() +
    ',"design":' +
    body +
    "}";
  checkSize(new Blob([data]).size);
  return data;
}

export function checkSize(bytes: number) {
  if (bytes > MAX_IMPORT_BYTES) throw Error("项目超过 25 MB 上限");
}

export async function decodeProject(data: string) {
  checkSize(new Blob([data]).size);
  let raw;
  try {
    raw = JSON.parse(data);
  } catch {
    throw Error("无法读取项目，文件可能已损坏");
  }
  if (raw?.format !== "arche" || raw.version !== 1)
    throw Error("不支持的 Archē 文件或版本");
  if (
    raw.design?.schema !== 2 ||
    !Number.isSafeInteger(raw.updated) ||
    raw.updated < 0 ||
    raw.updated > 8640000000000000
  )
    throw Error("项目数据不完整");
  const snapshot = await validateProject(raw.design);
  return { snapshot, updated: raw.updated as number };
}
