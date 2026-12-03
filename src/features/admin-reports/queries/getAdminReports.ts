import { getAdminReportsRepository } from "../repositories/adminReportsRepository";

export async function getAdminReports(userId: string) {
  return getAdminReportsRepository(userId);
}
