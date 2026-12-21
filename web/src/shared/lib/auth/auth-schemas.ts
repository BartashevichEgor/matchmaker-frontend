import { z } from 'zod';
import { tr } from '../../i18n';

const message = (key: string) => ({ error: () => tr(key) });

export const emailSchema = z.string().trim()
  .min(1, message('enter_your_email'))
  .email(message('email_invalid_short'));

export const usernameSchema = z.string().trim()
  .min(1, message('enter_a_username'))
  .max(50, message('username_is_too_long'));

export const passwordSchema = z.string().min(8, message('password_must_contain_at_least_8_characters'));

export const credentialsSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});

export const registerInputSchema = credentialsSchema.extend({
  username: usernameSchema,
  mode: z.enum(['developer', 'project'], message('select_an_account_type')),
});

export const registerFormSchema = registerInputSchema
  .extend({
    confirmPassword: z.string().min(1, message('confirm_password')),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ['confirmPassword'],
    error: () => tr('passwords_must_match'),
  });

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function normalizeUsername(username: string) {
  return username.trim();
}
