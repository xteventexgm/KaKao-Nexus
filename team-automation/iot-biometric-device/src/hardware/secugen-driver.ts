import fs from 'node:fs';
import { spawn } from 'node:child_process';
import type { EnrolledIdentity } from '../store/sqlite-store.js';

export interface ScannerDeviceInfo {
  ok: true;
  model: string;
  device_id_usb: number;
  serial_number: string;
  image_width: number;
  image_height: number;
  image_dpi: number;
  fw_version: string;
  brightness: number;
  contrast: number;
  gain: number;
}

export interface EnrollCaptureResult {
  ok: true;
  model: string;
  serial_number: string;
  template_hash: string;
  template_b64: string;
  quality_1: number;
  quality_2: number;
  self_match_score: number;
  confidence: number;
}

export interface VerifyCaptureResult {
  ok: true;
  matched: boolean;
  model: string;
  employee_code: string;
  template_hash?: string;
  confidence: number;
  raw_score: number;
  image_quality: number;
}

export interface IBiometricScanner {
  getInfo(): Promise<ScannerDeviceInfo>;
  setLed(on: boolean): Promise<void>;
  captureEnroll(timeoutMs: number, minQuality: number): Promise<EnrollCaptureResult>;
  captureVerify(
    enrolled: EnrolledIdentity[],
    timeoutMs: number,
    minQuality: number,
    securityLevel: string,
  ): Promise<VerifyCaptureResult>;
}

interface HelperErrorPayload {
  ok: false;
  error_code: string;
  message: string;
}

export class SecuGenHardwareDriver implements IBiometricScanner {
  constructor(private readonly helperExePath: string) {}

  private ensureExecutableExists(): void {
    if (!fs.existsSync(this.helperExePath)) {
      throw new Error(
        `No se encontro SecuGenHelper.exe en ${this.helperExePath}. Ejecuta primero: npm run setup:sdk && npm run build:hardware`,
      );
    }
  }

  private runHelper<T>(args: string[], stdinPayload?: string): Promise<T> {
    this.ensureExecutableExists();

    return new Promise<T>((resolve, reject) => {
      const child = spawn(this.helperExePath, args, {
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
      });

      let stdout = '';
      let stderr = '';

      child.stdout.on('data', (chunk: Buffer) => {
        stdout += chunk.toString('utf8');
      });

      child.stderr.on('data', (chunk: Buffer) => {
        const text = chunk.toString('utf8');
        stderr += text;
        // Mensajes de guia al operador (sin datos biometricos)
        process.stderr.write(text);
      });

      child.on('error', (err) => {
        reject(new Error(`Error lanzando SecuGenHelper: ${err.message}`));
      });

      child.on('close', () => {
        const lines = stdout
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        const lastLine = lines[lines.length - 1];
        if (!lastLine) {
          reject(new Error(`SecuGenHelper no devolvio JSON. stderr: ${stderr.trim()}`));
          return;
        }

        try {
          const parsed = JSON.parse(lastLine) as T | HelperErrorPayload;
          if (typeof parsed === 'object' && parsed !== null && 'ok' in parsed && !parsed.ok) {
            const errPayload = parsed as HelperErrorPayload;
            reject(new Error(`[${errPayload.error_code}] ${errPayload.message}`));
            return;
          }
          resolve(parsed as T);
        } catch (err) {
          reject(
            new Error(
              `Respuesta invalida de SecuGenHelper: ${(err as Error).message}. raw=${lastLine.slice(0, 120)}`,
            ),
          );
        }
      });

      if (stdinPayload !== undefined) {
        child.stdin.write(stdinPayload, 'utf8');
      }
      child.stdin.end();
    });
  }

  async getInfo(): Promise<ScannerDeviceInfo> {
    return this.runHelper<ScannerDeviceInfo>(['info']);
  }

  async setLed(on: boolean): Promise<void> {
    await this.runHelper<{ ok: true; led_on: boolean }>(['led', on ? 'on' : 'off']);
  }

  async captureEnroll(timeoutMs: number, minQuality: number): Promise<EnrollCaptureResult> {
    return this.runHelper<EnrollCaptureResult>([
      'capture-enroll',
      '--timeout',
      String(timeoutMs),
      '--quality',
      String(minQuality),
    ]);
  }

  async captureVerify(
    enrolled: EnrolledIdentity[],
    timeoutMs: number,
    minQuality: number,
    securityLevel: string,
  ): Promise<VerifyCaptureResult> {
    const input = enrolled.map((e) => ({
      employee_code: e.employee_code,
      template_hash: e.template_hash,
      template_b64: e.template_b64,
    }));
    return this.runHelper<VerifyCaptureResult>(
      [
        'capture-verify',
        '--timeout',
        String(timeoutMs),
        '--quality',
        String(minQuality),
        '--security',
        securityLevel,
      ],
      JSON.stringify(input),
    );
  }
}
