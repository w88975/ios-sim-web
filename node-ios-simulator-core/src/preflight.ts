import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import type { PreflightResult } from './types.js';

export function preflight(): PreflightResult {
  if (process.platform !== 'darwin') {
    return {
      ok: false,
      reason: 'platform',
      message: 'iOS Simulator control requires macOS.',
      hint: 'This tool only works on macOS with Xcode installed.',
    };
  }

  try {
    const simctlPath = execFileSync('xcrun', ['-find', 'simctl'], { encoding: 'utf-8' }).trim();
    if (!simctlPath || !simctlPath.includes('simctl')) {
      return {
        ok: false,
        reason: 'simctl',
        message: 'xcrun simctl not found.',
        hint: 'Install Xcode from the App Store or run: xcode-select --install',
      };
    }
  } catch {
    return {
      ok: false,
      reason: 'simctl',
      message: 'xcrun simctl not found.',
      hint: 'Install Xcode from the App Store or run: xcode-select --install',
    };
  }

  try {
    const devDir = execFileSync('xcode-select', ['-p'], { encoding: 'utf-8' }).trim();
    if (!devDir.includes('Xcode.app')) {
      return {
        ok: false,
        reason: 'xcode',
        message: 'Xcode Command-Line Tools detected, but full Xcode is required.',
        hint: 'Install full Xcode: xcode-select -s /Applications/Xcode.app',
      };
    }

    const coreSimPath = '/Library/Developer/PrivateFrameworks/CoreSimulator.framework/CoreSimulator';
    if (!existsSync(coreSimPath)) {
      return {
        ok: false,
        reason: 'coresim',
        message: 'CoreSimulator.framework not found.',
        hint: 'Ensure Xcode is fully installed (not just CLT).',
      };
    }

    const simKitPath = join(devDir, 'Library', 'PrivateFrameworks', 'SimulatorKit.framework', 'SimulatorKit');
    if (!existsSync(simKitPath)) {
      return {
        ok: false,
        reason: 'simkit',
        message: 'SimulatorKit.framework not found.',
        hint: 'SimulatorKit ships with full Xcode. Reinstall Xcode if missing.',
      };
    }
  } catch {
    return {
      ok: false,
      reason: 'xcode-select',
      message: 'Cannot determine Xcode path.',
      hint: 'Run: xcode-select -s /Applications/Xcode.app',
    };
  }

  return { ok: true };
}