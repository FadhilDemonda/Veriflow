import { LocalJsonRepository } from "./local-repo";
import { GoogleSheetsRepository } from "./sheets-repo";
import type { DataRepository } from "./types";

const localRepo = new LocalJsonRepository();
const sheetsRepo = new GoogleSheetsRepository();

export function getRepo(): DataRepository {
  return process.env.DATA_SOURCE === "sheets" ? sheetsRepo : localRepo;
}
