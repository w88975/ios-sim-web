import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import type { Device, SimctlResult } from './types.js';

const execFileAsync = promisify(execFile);

function parseDevices(json: string): Device[] {
  const data: SimctlResult = JSON.parse(json);
  const allDevices: Device[] = [];
  for (const devices of Object.values(data.devices)) {
    for (const d of devices) {
      allDevices.push({
        deviceTypeIdentifier: d.deviceTypeIdentifier ?? '',
        name: d.name,
        udid: d.udid,
        state: d.state,
        runtime: {
          name: d.runtime?.name ?? '',
          version: d.runtime?.version ?? '',
          buildVersion: d.runtime?.buildVersion ?? '',
          identifier: d.runtime?.identifier ?? '',
        },
        isAvailable: d.isAvailable ?? true,
      });
    }
  }
  return allDevices;
}

export async function listDevices(): Promise<Device[]> {
  const { stdout } = await execFileAsync('xcrun', ['simctl', 'list', 'devices', '--json']);
  return parseDevices(stdout);
}

export async function getBootedDevices(): Promise<Device[]> {
  const devices = await listDevices();
  return devices.filter(d => d.state === 'Booted');
}

export async function bootDevice(udid: string): Promise<void> {
  await execFileAsync('xcrun', ['simctl', 'boot', udid]);
}

export async function shutdownDevice(udid: string): Promise<void> {
  await execFileAsync('xcrun', ['simctl', 'shutdown', udid]);
}

export async function takeScreenshot(destPath?: string): Promise<string> {
  const path = destPath ?? `/tmp/ios-sim-screenshot-${Date.now()}.png`;
  await execFileAsync('xcrun', ['simctl', 'io', 'booted', 'screenshot', path]);
  return path;
}

const UDID_REGEX = /^[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}$/;

export function isValidUDID(udid: string): boolean {
  return UDID_REGEX.test(udid);
}