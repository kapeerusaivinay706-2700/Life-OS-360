export interface ValidationResult {
  valid: boolean;
  reason?: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

export interface AuthStatusResponse {
  hasUsers: boolean;
  authenticated: boolean;
  user: AuthUser | null;
}

export function normalizeEmail(raw: string): string {
  return String(raw || '').trim().toLowerCase();
}

export function validateEmail(raw: string): ValidationResult {
  const email = normalizeEmail(raw);
  if (!email) {
    return { valid: false, reason: 'Email address is required.' };
  }
  if (email.length > 254) {
    return { valid: false, reason: 'Email address is too long.' };
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!emailRegex.test(email)) {
    return { valid: false, reason: 'Enter a valid email address (e.g. name@example.com).' };
  }
  return { valid: true };
}

export function validatePassword(raw: string): ValidationResult {
  const pwd = String(raw || '');
  if (pwd.length < 8) {
    return { valid: false, reason: 'Password must be at least 8 characters long.' };
  }
  if (pwd.length > 128) {
    return { valid: false, reason: 'Password must be 128 characters or fewer.' };
  }
  if (!/[a-zA-Z]/.test(pwd) || !/[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(pwd)) {
    return {
      valid: false,
      reason: 'Password must include at least one letter and one number or symbol.',
    };
  }
  return { valid: true };
}

export function validateDisplayName(raw: string): ValidationResult {
  const trimmed = String(raw || '').trim();
  if (trimmed.length < 2) {
    return { valid: false, reason: 'Display name must be at least 2 characters.' };
  }
  if (trimmed.length > 60) {
    return { valid: false, reason: 'Display name must be 60 characters or fewer.' };
  }
  return { valid: true };
}
