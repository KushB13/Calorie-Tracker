import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { formatFirebaseAuthError } from '@/components/AuthGate';
import { resolveAuthDomain } from '@/lib/firebase';

describe('resolveAuthDomain', () => {
  it('uses same-origin auth by default on the registered production Vercel host', () => {
    expect(
      resolveAuthDomain('obsidian-e69d8.firebaseapp.com', 'calorie-tracker-murex-seven.vercel.app')
    ).toBe('calorie-tracker-murex-seven.vercel.app');
  });

  it('keeps the configured firebaseapp domain when same-origin auth is explicitly disabled', () => {
    expect(
      resolveAuthDomain('obsidian-e69d8.firebaseapp.com', 'calorie-tracker-murex-seven.vercel.app', false)
    ).toBe('obsidian-e69d8.firebaseapp.com');
  });

  it('keeps the configured firebaseapp domain on unregistered preview hosts unless explicitly enabled', () => {
    expect(
      resolveAuthDomain('obsidian-e69d8.firebaseapp.com', 'calorie-tracker-preview.vercel.app')
    ).toBe('obsidian-e69d8.firebaseapp.com');
    expect(
      resolveAuthDomain('obsidian-e69d8.firebaseapp.com', 'calorie-tracker-preview.vercel.app', true)
    ).toBe('calorie-tracker-preview.vercel.app');
  });

  it('keeps the default domain on localhost and Firebase hosting domains', () => {
    expect(resolveAuthDomain('obsidian-e69d8.firebaseapp.com', 'localhost', true)).toBe(
      'obsidian-e69d8.firebaseapp.com'
    );
    expect(resolveAuthDomain('obsidian-e69d8.firebaseapp.com', '127.0.0.1', true)).toBe(
      'obsidian-e69d8.firebaseapp.com'
    );
    expect(
      resolveAuthDomain('obsidian-e69d8.firebaseapp.com', 'obsidian-e69d8.firebaseapp.com', true)
    ).toBe('obsidian-e69d8.firebaseapp.com');
  });
});

describe('formatFirebaseAuthError', () => {
  it('returns plain-English guidance for Google sign-in edge cases', () => {
    expect(formatFirebaseAuthError({ code: 'auth/account-exists-with-different-credential' })).toContain(
      'already exists with this email'
    );
    expect(formatFirebaseAuthError({ code: 'auth/cancelled-popup-request' })).toContain(
      'already open'
    );
    expect(formatFirebaseAuthError({ code: 'auth/popup-blocked' })).toContain('blocked the Google window');
    expect(formatFirebaseAuthError({ code: 'auth/web-storage-unsupported' })).toContain(
      'blocking storage'
    );
  });
});

describe('Vercel Firebase Auth proxy rewrites', () => {
  it('proxies /__/auth and /__/firebase to Firebase Hosting while keeping Git auto-deploys off', () => {
    const config = JSON.parse(readFileSync(resolve('vercel.json'), 'utf8')) as {
      git?: { deploymentEnabled?: boolean };
      rewrites?: { source: string; destination: string }[];
    };
    expect(config.git?.deploymentEnabled).toBe(false);
    expect(config.rewrites).toContainEqual({
      source: '/__/auth/:path*',
      destination: 'https://obsidian-e69d8.firebaseapp.com/__/auth/:path*',
    });
    expect(config.rewrites).toContainEqual({
      source: '/__/firebase/:path*',
      destination: 'https://obsidian-e69d8.firebaseapp.com/__/firebase/:path*',
    });
  });
});
