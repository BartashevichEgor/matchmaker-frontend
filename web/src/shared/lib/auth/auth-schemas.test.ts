import { describe, expect, it } from 'vitest';
import { registerInputSchema } from './auth-schemas';

describe('registerInputSchema', () => {
  it('preserves the invalid account mode message', () => {
    const result = registerInputSchema.safeParse({
      email: 'user@example.com',
      password: 'password123',
      username: 'user',
      mode: 'invalid',
    });

    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0]?.message).toBe('Выберите тип аккаунта');
  });
});
