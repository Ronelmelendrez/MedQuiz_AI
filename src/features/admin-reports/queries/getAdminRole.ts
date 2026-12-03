import { getAdminRoleRepository } from "../repositories/adminReportsRepository";

export async function getAdminRole(userId: string) {
  return getAdminRoleRepository(userId);
}
