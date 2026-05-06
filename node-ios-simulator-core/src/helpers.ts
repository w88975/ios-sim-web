import { execFileSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const helpersDir = join(__dirname, '..', 'helpers');

function needsCompile(source: string, binary: string): boolean {
  if (!existsSync(binary)) return true;
  const srcStat = statSync(source);
  const binStat = statSync(binary);
  return srcStat.mtimeMs > binStat.mtimeMs;
}

// Compile sim-capture.swift (from reference project — uses CoreSimulator private API)
// swiftc -O -F /Library/Developer/PrivateFrameworks \
//   -framework CoreImage -framework Foundation -framework IOSurface \
//   sim-capture.swift -o sim-capture
export function getCaptureHelper(): string {
  const source = join(helpersDir, 'sim-capture.swift');
  const binary = join(helpersDir, 'sim-capture');

  if (needsCompile(source, binary)) {
    console.log('[node-ios-simulator-core] Compiling sim-capture helper...');
    try {
      execFileSync('/usr/bin/swiftc', [
        '-O',
        '-F', '/Library/Developer/PrivateFrameworks',
        '-framework', 'CoreImage',
        '-framework', 'Foundation',
        '-framework', 'IOSurface',
        source,
        '-o', binary,
      ], { stdio: 'inherit' });
      console.log('[node-ios-simulator-core] sim-capture compiled successfully.');
    } catch (err) {
      throw new Error(`Failed to compile sim-capture: ${err}`);
    }
  }

  return binary;
}

// Compile sim-input.m (from reference project — dlopens frameworks at runtime)
// clang -fobjc-arc -O2 -framework Foundation -framework CoreGraphics \
//   sim-input.m -o sim-input
export function getInputHelper(): string {
  const source = join(helpersDir, 'sim-input.m');
  const binary = join(helpersDir, 'sim-input');

  if (needsCompile(source, binary)) {
    console.log('[node-ios-simulator-core] Compiling sim-input helper...');
    try {
      execFileSync('/usr/bin/clang', [
        '-fobjc-arc',
        '-O2',
        '-framework', 'Foundation',
        '-framework', 'CoreGraphics',
        source,
        '-o', binary,
      ], { stdio: 'inherit' });
      console.log('[node-ios-simulator-core] sim-input compiled successfully.');
    } catch (err) {
      throw new Error(`Failed to compile sim-input: ${err}`);
    }
  }

  return binary;
}