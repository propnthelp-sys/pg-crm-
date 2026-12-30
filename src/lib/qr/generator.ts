import QRCode from 'qrcode';

export interface QRCodeOptions {
  width?: number;
  margin?: number;
  color?: {
    dark: string;
    light: string;
  };
  errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H';
}

export interface QRCodeResult {
  dataUrl: string;
  svg: string;
  buffer: Buffer;
}

const DEFAULT_OPTIONS: Required<QRCodeOptions> = {
  width: 300,
  margin: 2,
  color: {
    dark: '#000000',
    light: '#FFFFFF',
  },
  errorCorrectionLevel: 'H',
};

/**
 * Generate a QR code for a PG workspace registration URL
 * @param registrationUrl - The full URL for registration (e.g., https://app.pgcrm.com/register/pg-slug)
 * @param options - QR code generation options
 * @returns QR code as data URL, SVG string, and buffer
 */
export async function generateRegistrationQRCode(
  registrationUrl: string,
  options: QRCodeOptions = {}
): Promise<QRCodeResult> {
  const mergedOptions = { ...DEFAULT_OPTIONS, ...options };

  // Validate URL
  try {
    new URL(registrationUrl);
  } catch {
    throw new Error('Invalid registration URL');
  }

  // Generate QR code as data URL (PNG)
  const dataUrl = await QRCode.toDataURL(registrationUrl, {
    width: mergedOptions.width,
    margin: mergedOptions.margin,
    color: mergedOptions.color,
    errorCorrectionLevel: mergedOptions.errorCorrectionLevel,
  });

  // Generate QR code as SVG string
  const svg = await QRCode.toString(registrationUrl, {
    type: 'svg',
    width: mergedOptions.width,
    margin: mergedOptions.margin,
    color: mergedOptions.color,
    errorCorrectionLevel: mergedOptions.errorCorrectionLevel,
  });

  // Generate QR code as buffer
  const buffer = await QRCode.toBuffer(registrationUrl, {
    width: mergedOptions.width,
    margin: mergedOptions.margin,
    color: mergedOptions.color,
    errorCorrectionLevel: mergedOptions.errorCorrectionLevel,
  });

  return { dataUrl, svg, buffer };
}

/**
 * Generate a printable PDF with QR code for physical display
 * @param registrationUrl - The registration URL
 * @param pgName - Name of the PG for display
 * @returns PDF buffer
 */
export async function generateQRCodePDF(
  registrationUrl: string,
  pgName: string
): Promise<Buffer> {
  // We'll use @react-pdf/renderer in the API route instead
  // This is a placeholder for the buffer approach
  const buffer = await QRCode.toBuffer(registrationUrl, {
    width: 400,
    margin: 4,
    color: {
      dark: '#000000',
      light: '#FFFFFF',
    },
    errorCorrectionLevel: 'H',
  });

  return buffer;
}

/**
 * Validate a registration URL format
 * @param url - URL to validate
 * @returns true if valid
 */
export function validateRegistrationUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.pathname.startsWith('/register/');
  } catch {
    return false;
  }
}

/**
 * Extract workspace slug from registration URL
 * @param url - Registration URL
 * @returns Workspace slug or null
 */
export function extractWorkspaceSlug(url: string): string | null {
  try {
    const parsed = new URL(url);
    const match = parsed.pathname.match(/^\/register\/([^/]+)$/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}