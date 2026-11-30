import { Injectable } from '@angular/core';
import * as QRCode from 'qrcode';
import { jsPDF } from 'jspdf';

export type QrPdfLayout = 'label_60x40' | 'a4_single' | 'a4_8' | 'a4_24';

export interface QrPdfExportOptions {
  code: string;
  title: string;
  subtitle?: string;
  entityType?: string;
  layout: QrPdfLayout;
}

@Injectable({
  providedIn: 'root',
})
export class QrPdfService {
  /**
   * Generates a unique alphanumeric code with the given prefix (e.g. ART-482910).
   */
  generateUniqueCode(prefix: string = 'QR'): string {
    const cleanPrefix = (prefix || 'QR')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 4);
    const randomDigits = Math.floor(100000 + Math.random() * 900000);
    return `${cleanPrefix}-${randomDigits}`;
  }

  /**
   * Renders a crisp QR code as a PNG Data URL.
   */
  async generateQrDataUrl(value: string, size: number = 320): Promise<string> {
    return QRCode.toDataURL(value.trim(), {
      width: size,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    });
  }

  /**
   * Generates and downloads a print-ready PDF containing the QR code(s).
   */
  async exportQrToPdf(options: QrPdfExportOptions): Promise<void> {
    const code = (options.code || '').trim();
    if (!code) return;

    const qrDataUrl = await this.generateQrDataUrl(code, 512);
    const title = (options.title || code).trim();
    const subtitle = (options.subtitle || '').trim();
    const entityType = (options.entityType || 'CODE QR').toUpperCase();

    if (options.layout === 'label_60x40') {
      // Thermal / sticker label 60mm x 40mm
      const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: [60, 40],
      });
      this.drawLabel(doc, qrDataUrl, code, title, subtitle, entityType, 0, 0, 60, 40, false);
      doc.save(this.buildFilename(code));
      return;
    }

    // Standard A4 portrait (210mm x 297mm)
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    if (options.layout === 'a4_single') {
      // Large centered card on A4
      this.drawLabel(doc, qrDataUrl, code, title, subtitle, entityType, 45, 50, 120, 130, true);
    } else if (options.layout === 'a4_8') {
      // 2 columns x 4 rows = 8 labels per A4 page
      const cols = 2;
      const rows = 4;
      const marginX = 15;
      const marginY = 16;
      const labelW = 90;
      const labelH = 65;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = marginX + c * labelW;
          const y = marginY + r * labelH;
          this.drawLabel(doc, qrDataUrl, code, title, subtitle, entityType, x, y, labelW, labelH, true);
        }
      }
    } else {
      // a4_24: 3 columns x 8 rows = 24 compact labels per A4 page
      const cols = 3;
      const rows = 8;
      const marginX = 9;
      const marginY = 12.5;
      const labelW = 64;
      const labelH = 34;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = marginX + c * labelW;
          const y = marginY + r * labelH;
          this.drawCompactLabel(doc, qrDataUrl, code, title, x, y, labelW, labelH);
        }
      }
    }

    doc.save(this.buildFilename(code));
  }

  private drawLabel(
    doc: jsPDF,
    qrDataUrl: string,
    code: string,
    title: string,
    subtitle: string,
    entityType: string,
    x: number,
    y: number,
    w: number,
    h: number,
    drawBorder: boolean,
  ): void {
    if (drawBorder) {
      doc.setDrawColor(203, 213, 225);
      doc.setLineDashPattern([1.5, 1.5], 0);
      doc.rect(x, y, w, h);
      doc.setLineDashPattern([], 0);
    }

    const isSmall = w <= 65;
    const qrSize = isSmall ? Math.min(w * 0.45, h - 10) : Math.min(w * 0.52, h * 0.55);

    if (isSmall) {
      // Side-by-side layout for 60x40mm label
      const qrX = x + 3;
      const qrY = y + (h - qrSize) / 2;
      doc.addImage(qrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);

      const textX = qrX + qrSize + 2.5;
      const maxTextW = w - (textX - x) - 2.5;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(13, 148, 136);
      doc.text(entityType, textX, y + 8);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(15, 23, 42);
      const titleLines = doc.splitTextToSize(title, maxTextW).slice(0, 2);
      doc.text(titleLines, textX, y + 14);

      if (subtitle) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.5);
        doc.setTextColor(100, 116, 139);
        const subLines = doc.splitTextToSize(subtitle, maxTextW).slice(0, 1);
        doc.text(subLines, textX, y + 25);
      }

      doc.setFont('courier', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(15, 23, 42);
      const codeLines = doc.splitTextToSize(code, maxTextW).slice(0, 2);
      doc.text(codeLines, textX, y + h - 7);
    } else {
      // Vertical centered layout for A4 single / A4 8-grid
      const centerX = x + w / 2;
      const pad = 6;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(w > 100 ? 11 : 8);
      doc.setTextColor(13, 148, 136);
      doc.text(entityType, centerX, y + (w > 100 ? 12 : 8), { align: 'center' });

      const qrX = centerX - qrSize / 2;
      const qrY = y + (w > 100 ? 18 : 11);
      doc.addImage(qrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);

      const textStartY = qrY + qrSize + (w > 100 ? 10 : 6);
      doc.setFont('courier', 'bold');
      doc.setFontSize(w > 100 ? 15 : 10);
      doc.setTextColor(15, 23, 42);
      doc.text(code, centerX, textStartY, { align: 'center', maxWidth: w - pad * 2 });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(w > 100 ? 12 : 8.5);
      doc.setTextColor(30, 41, 59);
      const titleLines = doc.splitTextToSize(title, w - pad * 2).slice(0, 2);
      doc.text(titleLines, centerX, textStartY + (w > 100 ? 8 : 5), { align: 'center' });

      if (subtitle) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(w > 100 ? 9.5 : 7);
        doc.setTextColor(100, 116, 139);
        doc.text(subtitle, centerX, y + h - (w > 100 ? 8 : 4), {
          align: 'center',
          maxWidth: w - pad * 2,
        });
      }
    }
  }

  private drawCompactLabel(
    doc: jsPDF,
    qrDataUrl: string,
    code: string,
    title: string,
    x: number,
    y: number,
    w: number,
    h: number,
  ): void {
    doc.setDrawColor(203, 213, 225);
    doc.setLineDashPattern([1, 1], 0);
    doc.rect(x, y, w, h);
    doc.setLineDashPattern([], 0);

    const qrSize = h - 6;
    doc.addImage(qrDataUrl, 'PNG', x + 2.5, y + 3, qrSize, qrSize);

    const textX = x + qrSize + 4.5;
    const maxW = w - qrSize - 6.5;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(15, 23, 42);
    const titleLines = doc.splitTextToSize(title, maxW).slice(0, 2);
    doc.text(titleLines, textX, y + 9);

    doc.setFont('courier', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(13, 148, 136);
    const codeLines = doc.splitTextToSize(code, maxW).slice(0, 2);
    doc.text(codeLines, textX, y + h - 6);
  }

  private buildFilename(code: string): string {
    const safe = code.replace(/[^a-zA-Z0-9_-]/g, '_');
    return `QR_${safe}.pdf`;
  }
}
