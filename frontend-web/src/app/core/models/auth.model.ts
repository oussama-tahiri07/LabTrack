export type Role = 'ROLE_SUPER_ADMIN' | 'ROLE_ADMIN' | 'ROLE_ADJOINT' | 'ROLE_MANAGER' | 'ROLE_EMPLOYEE';

export interface UserSummary {
  id: string;
  username: string;
  email: string;
  fullName: string;
  role: Role;
  active: boolean;
  online?: boolean;
  withinWorkingHours?: boolean;
}

export interface AuthResponse {
  token: string;
  tokenType: string;
  user: UserSummary;
}

export interface LoginRequest {
  usernameOrEmail: string;
  password: string;
}

export interface UserResponse {
  id: string;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  role: Role;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  lastActiveAt?: string;
  online: boolean;
  workStartTime?: string;
  workEndTime?: string;
  workDays?: string;
  enforceWorkingHours?: boolean;
  withinWorkingHours?: boolean;
}

export interface UpdateUserRequest {
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
  active?: boolean;
  workStartTime?: string;
  workEndTime?: string;
  workDays?: string;
  enforceWorkingHours?: boolean;
}

export interface CreateUserRequest {
  username: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role: Role;
  workStartTime?: string;
  workEndTime?: string;
  workDays?: string;
  enforceWorkingHours?: boolean;
}

export interface UpdateProfileRequest {
  firstName: string;
  lastName: string;
  email: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

