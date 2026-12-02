import { buildDashboard } from "../services/dashboard";
import { getDashboardSourceRepository } from "../repositories/dashboardRepository";

export async function getDashboard(userId: string) {
  const source = await getDashboardSourceRepository(userId);
  return buildDashboard(source);
}
