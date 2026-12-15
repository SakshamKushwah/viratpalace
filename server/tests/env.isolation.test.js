import { describe, expect, it } from 'vitest';
import { env } from '../src/config/env.js';
import { isMailServiceReady } from '../src/config/mailer.js';
import { isCloudinaryReady } from '../src/config/cloudinary.js';

describe('Test-environment isolation guard', () => {
  it('never enables live SMTP or Cloudinary during automated tests', () => {
    expect(env.NODE_ENV).toBe('test');
    expect(env.IS_SMTP_CONFIGURED).toBe(false);
    expect(env.IS_CLOUDINARY_CONFIGURED).toBe(false);
    expect(isMailServiceReady()).toBe(false);
    expect(isCloudinaryReady()).toBe(false);
  });
});
