import { getSettingsRepository } from "../repositories/settingsRepository";

export async function getSettings(userId: string) {
  return getSettingsRepository(userId);
}
