import { Injectable } from '@angular/core';
import * as QRCode from 'qrcode';
import { jsPDF } from 'jspdf';
import { Article } from '../models/article.model';
import { Batch } from '../models/batch.model';

export type QrPdfLayout = 'a4_full' | 'label_60x40';

export interface QrPdfExportOptions {
  code: string;
  title: string;
  subtitle?: string;
  familyName?: string;
  subFamilyName?: string;
  entityType?: string;
  layout: QrPdfLayout;
}

export interface VerificationSessionPdfItem {
  batchNumber: string;
  articleName: string;
  articleCode: string;
  storageLocation: string;
  expiryDate: string;
  theoreticalQty: number;
  scannedCount: number;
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
      margin: 1,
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
    const familyLabel = [options.familyName, options.subFamilyName]
      .filter((v) => !!v && v.trim().length > 0)
      .map((v) => v!.trim())
      .join(' / ');
    const subtitle = (options.subtitle || '').trim();
    const entityType = (options.entityType || 'CODE QR').toUpperCase();

    if (options.layout === 'label_60x40') {
      // Thermal / sticker label 60mm x 40mm
      const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: [60, 40],
      });
      this.drawLabel(doc, qrDataUrl, code, title, familyLabel, subtitle, entityType, 0, 0, 60, 40, false);
      doc.save(this.buildFilename(code));
      return;
    }

    // Standard A4 portrait (210mm x 297mm) filled with 2cm QR labels (3 x 10 = 30 labels)
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const cols = 3;
    const rows = 10;
    const marginX = 9;
    const marginY = 11;
    const labelW = 64;
    const labelH = 27.5;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = marginX + c * labelW;
        const y = marginY + r * labelH;
        this.drawCompactLabel(doc, qrDataUrl, code, title, familyLabel, x, y, labelW, labelH);
      }
    }

    doc.save(this.buildFilename(code));
  }

  private drawLabel(
    doc: jsPDF,
    qrDataUrl: string,
    code: string,
    title: string,
    familyLabel: string,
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
    // Fixed 2 cm (20 mm) wide QR code
    const qrSize = 20;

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
      doc.text(entityType, textX, y + 7);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(15, 23, 42);
      const titleLines = doc.splitTextToSize(title, maxTextW).slice(0, 2);
      doc.text(titleLines, textX, y + 12.5);

      let nextY = y + 12.5 + titleLines.length * 3.5;

      if (familyLabel) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6);
        doc.setTextColor(71, 85, 105);
        const famLines = doc.splitTextToSize(familyLabel, maxTextW).slice(0, 2);
        doc.text(famLines, textX, nextY + 0.5);
        nextY += famLines.length * 2.8 + 0.5;
      }

      if (subtitle && nextY < y + h - 10) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(5.5);
        doc.setTextColor(100, 116, 139);
        const subLines = doc.splitTextToSize(subtitle, maxTextW).slice(0, 1);
        doc.text(subLines, textX, nextY + 0.5);
      }

      doc.setFont('courier', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(15, 23, 42);
      const codeLines = doc.splitTextToSize(code, maxTextW).slice(0, 2);
      doc.text(codeLines, textX, y + h - 5.5);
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
    familyLabel: string,
    x: number,
    y: number,
    w: number,
    h: number,
  ): void {
    doc.setDrawColor(203, 213, 225);
    doc.setLineDashPattern([1, 1], 0);
    doc.rect(x, y, w, h);
    doc.setLineDashPattern([], 0);

    // Fixed 2 cm (20 mm) wide QR code
    const qrSize = 20;
    const qrY = y + (h - qrSize) / 2;
    doc.addImage(qrDataUrl, 'PNG', x + 2.5, qrY, qrSize, qrSize);

    const textX = x + qrSize + 4.5;
    const maxW = w - qrSize - 6.5;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(15, 23, 42);
    const titleLines = doc.splitTextToSize(title, maxW).slice(0, 2);
    doc.text(titleLines, textX, y + 6.5);

    if (familyLabel) {
      const famY = y + 6.5 + titleLines.length * 3.1;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.8);
      doc.setTextColor(100, 116, 139);
      const famLines = doc.splitTextToSize(familyLabel, maxW).slice(0, 2);
      doc.text(famLines, textX, famY);
    }

    doc.setFont('courier', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(13, 148, 136);
    const codeLines = doc.splitTextToSize(code, maxW).slice(0, 2);
    doc.text(codeLines, textX, y + h - 4.5);
  }

  private buildFilename(code: string): string {
    const safe = code.replace(/[^a-zA-Z0-9_-]/g, '_');
    return `QR_${safe}.pdf`;
  }

  /**
   * Generates a printable A4 PDF report for a Verification Session (no DB changes).
   */
  exportVerificationSessionPdf(
    items: VerificationSessionPdfItem[],
    operatorName: string = 'Utilisateur',
  ): void {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageW = 210;
    const margin = 12;
    const contentW = pageW - margin * 2;
    const now = new Date();
    const dateStr = now.toLocaleDateString('fr-FR');
    const timeStr = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

    const drawHeader = (pageNum: number) => {
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, pageW, 24, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.setTextColor(255, 255, 255);
      doc.text('RAPPORT DE SESSION DE VÉRIFICATION (AUDIT)', margin, 11);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(203, 213, 225);
      doc.text(
        `Date : ${dateStr} à ${timeStr}   |   Opérateur : ${operatorName}   |   Page ${pageNum}`,
        margin,
        18,
      );
    };

    let pageNum = 1;
    drawHeader(pageNum);

    // Summary bar
    const totalLots = items.length;
    const totalScanned = items.reduce((sum, i) => sum + i.scannedCount, 0);
    const totalTheoretical = items.reduce((sum, i) => sum + i.theoreticalQty, 0);

    doc.setFillColor(241, 245, 249);
    doc.rect(margin, 29, contentW, 12, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(
      `Lots contrôlés : ${totalLots}     |     Total Scanné : ${totalScanned} unité(s)     |     Total Théorique : ${totalTheoretical} unité(s)`,
      margin + 4,
      36.5,
    );

    // Table Header
    const colX = {
      lot: margin + 2,
      article: margin + 36,
      loc: margin + 102,
      exp: margin + 132,
      theo: margin + 155,
      scan: margin + 171,
      diff: margin + 184,
    };

    const drawTableHeader = (yPos: number) => {
      doc.setFillColor(13, 148, 136);
      doc.rect(margin, yPos, contentW, 8, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(255, 255, 255);
      doc.text('N° LOT', colX.lot, yPos + 5.5);
      doc.text('ARTICLE', colX.article, yPos + 5.5);
      doc.text('EMPLACEMENT', colX.loc, yPos + 5.5);
      doc.text('PÉR.', colX.exp, yPos + 5.5);
      doc.text('THÉO.', colX.theo, yPos + 5.5, { align: 'right' });
      doc.text('SCANNÉ', colX.scan, yPos + 5.5, { align: 'right' });
      doc.text('ÉCART', colX.diff, yPos + 5.5, { align: 'right' });
    };

    let y = 46;
    drawTableHeader(y);
    y += 8;

    items.forEach((item, idx) => {
      if (y > 268) {
        doc.addPage();
        pageNum++;
        drawHeader(pageNum);
        y = 30;
        drawTableHeader(y);
        y += 8;
      }

      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, contentW, 10, 'F');
      }

      doc.setDrawColor(226, 232, 240);
      doc.line(margin, y + 10, margin + contentW, y + 10);

      doc.setFont('courier', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(15, 23, 42);
      doc.text(doc.splitTextToSize(item.batchNumber, 32)[0], colX.lot, y + 6.2);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(15, 23, 42);
      doc.text(doc.splitTextToSize(item.articleName, 62)[0], colX.article, y + 4.5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(100, 116, 139);
      doc.text(doc.splitTextToSize(item.articleCode, 62)[0], colX.article, y + 8.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(51, 65, 85);
      doc.text(doc.splitTextToSize(item.storageLocation || 'Zone Principale', 28)[0], colX.loc, y + 6.2);

      doc.text(item.expiryDate || '—', colX.exp, y + 6.2);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(15, 23, 42);
      doc.text(String(item.theoreticalQty), colX.theo, y + 6.2, { align: 'right' });

      doc.setFont('helvetica', 'bold');
      doc.text(String(item.scannedCount), colX.scan, y + 6.2, { align: 'right' });

      const diff = item.scannedCount - item.theoreticalQty;
      const diffText = diff > 0 ? `+${diff}` : String(diff);
      if (diff === 0) {
        doc.setTextColor(21, 128, 61);
      } else if (diff < 0) {
        doc.setTextColor(220, 38, 38);
      } else {
        doc.setTextColor(217, 119, 6);
      }
      doc.text(diffText, colX.diff, y + 6.2, { align: 'right' });

      y += 10;
    });

    // Signature footer
    if (y > 255) {
      doc.addPage();
      pageNum++;
      drawHeader(pageNum);
      y = 35;
    } else {
      y += 12;
    }

    doc.setDrawColor(203, 213, 225);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    doc.text('Visa Opérateur d\'Audit :', margin, y);
    doc.text('Visa Responsable / Pharmacien :', margin + 100, y);
    doc.line(margin, y + 14, margin + 75, y + 14);
    doc.line(margin + 100, y + 14, margin + 175, y + 14);

    const stamp = `${now.toISOString().slice(0, 10)}_${now.getHours().toString().padStart(2, '0')}${now.getMinutes().toString().padStart(2, '0')}`;
    doc.save(`Session_Verification_${stamp}.pdf`);
  }

  /**
   * Exports the current live inventory state of all active articles grouped with their lots as a printable A4 PDF.
   */
  exportInventoryStatePdf(
    articles: Article[],
    batches: Batch[] = [],
    operatorName: string = 'Utilisateur',
    familyFilter: string = 'ALL',
  ): void {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageW = 210;
    const margin = 10;
    const contentW = pageW - margin * 2;
    const now = new Date();
    const dateStr = now.toLocaleDateString('fr-FR');
    const timeStr = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    const filterLabel = familyFilter && familyFilter !== 'ALL' ? familyFilter : 'Toutes les familles';

    const drawHeader = (pageNum: number) => {
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, pageW, 24, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.setTextColor(255, 255, 255);
      doc.text("ÉTAT ACTUEL DE L'INVENTAIRE PHARMACEUTIQUE (PAR LOTS)", margin, 11);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(203, 213, 225);
      doc.text(
        `Date : ${dateStr} à ${timeStr}   |   Filtre : ${filterLabel}   |   Opérateur : ${operatorName}   |   Page ${pageNum}`,
        margin,
        18,
      );
    };

    let pageNum = 1;
    drawHeader(pageNum);

    // Index lots by articleId (keep lots with stock > 0, sorted by expiryDate ASC)
    const batchesByArticle = new Map<string, Batch[]>();
    for (const b of batches) {
      const artId = b.articleId || b.productId;
      if (!artId) continue;
      const qty = b.currentStock !== undefined ? b.currentStock : b.currentQuantity;
      if (qty <= 0) continue;
      const list = batchesByArticle.get(artId) || [];
      list.push(b);
      batchesByArticle.set(artId, list);
    }
    batchesByArticle.forEach((list) => {
      list.sort((a, b) => (a.expiryDate || '').localeCompare(b.expiryDate || ''));
    });

    const totalArticles = articles.length;
    const lowStockCount = articles.filter((a) => a.isLowStock).length;
    const totalValuation = articles.reduce(
      (sum, a) => sum + (Number(a.currentStock || 0) * Number(a.unitPrice || 0)),
      0,
    );

    doc.setFillColor(241, 245, 249);
    doc.rect(margin, 28, contentW, 11, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(
      `Articles actifs : ${totalArticles}     |     Alertes seuil min : ${lowStockCount}     |     Valorisation totale : ${totalValuation.toFixed(2)} DH`,
      margin + 4,
      35,
    );

    let y = 43;

    const sorted = [...articles].sort((a, b) =>
      (a.familyName || '').localeCompare(b.familyName || '') ||
      (a.name || '').localeCompare(b.name || ''),
    );

    sorted.forEach((art) => {
      const artLots = batchesByArticle.get(art.id) || [];

      if (y > 256) {
        doc.addPage();
        pageNum++;
        drawHeader(pageNum);
        y = 29;
      }

      // 1. Article Header Strip
      doc.setFillColor(240, 253, 250);
      doc.rect(margin, y, contentW, 10, 'F');
      doc.setFillColor(13, 148, 136);
      doc.rect(margin, y, 2, 10, 'F');

      const codeText = art.articleCode || art.code || '—';
      const famLabel = [art.familyName, art.subFamilyName].filter(Boolean).join(' / ') || 'Sans famille';
      const unitPrice = Number(art.unitPrice || 0);
      const totalVal = Number(art.currentStock || 0) * unitPrice;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(15, 23, 42);
      const titleHeader = `${art.name || ''} (${codeText})`;
      doc.text(doc.splitTextToSize(titleHeader, 98)[0], margin + 4, y + 4.3);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.8);
      doc.setTextColor(71, 85, 105);
      doc.text(doc.splitTextToSize(famLabel, 98)[0], margin + 4, y + 8.3);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      if (art.isLowStock) {
        doc.setTextColor(220, 38, 38);
      } else {
        doc.setTextColor(15, 23, 42);
      }
      doc.text(
        `Stock : ${art.currentStock ?? 0} ${art.unitOfMeasure || ''} (Min ${art.minStock ?? 0} / Max ${art.maxStock ?? 0})`,
        margin + 148,
        y + 4.3,
        { align: 'right' },
      );

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.8);
      doc.setTextColor(71, 85, 105);
      doc.text(`P.U: ${unitPrice.toFixed(2)} DH`, margin + 148, y + 8.3, { align: 'right' });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(13, 148, 136);
      doc.text(`${totalVal.toFixed(2)} DH`, margin + contentW - 3, y + 4.3, { align: 'right' });

      doc.setFontSize(6.5);
      if (art.isLowStock) {
        doc.setTextColor(220, 38, 38);
        doc.text('RUPTURE', margin + contentW - 3, y + 8.3, { align: 'right' });
      } else if (art.isOverStock) {
        doc.setTextColor(217, 119, 6);
        doc.text('SURSTOCK', margin + contentW - 3, y + 8.3, { align: 'right' });
      } else {
        doc.setTextColor(21, 128, 61);
        doc.text('NORMAL', margin + contentW - 3, y + 8.3, { align: 'right' });
      }

      y += 10;

      // 2. Lot Sub-rows under this Article
      if (artLots.length === 0) {
        doc.setDrawColor(226, 232, 240);
        doc.line(margin, y + 6.5, margin + contentW, y + 6.5);
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(6.8);
        doc.setTextColor(148, 163, 184);
        doc.text('Aucun lot actif en stock pour cet article', margin + 8, y + 4.5);
        y += 6.5;
      } else {
        artLots.forEach((lot, lotIdx) => {
          if (y > 272) {
            doc.addPage();
            pageNum++;
            drawHeader(pageNum);
            y = 29;
          }

          if (lotIdx % 2 === 1) {
            doc.setFillColor(248, 250, 252);
            doc.rect(margin, y, contentW, 7, 'F');
          }
          doc.setDrawColor(226, 232, 240);
          doc.line(margin + 4, y + 7, margin + contentW, y + 7);

          doc.setFont('courier', 'bold');
          doc.setFontSize(7);
          doc.setTextColor(15, 23, 42);
          doc.text(`Lot : ${lot.batchNumber}`, margin + 7, y + 4.8);

          doc.setFont('helvetica', 'normal');
          doc.setFontSize(6.8);
          doc.setTextColor(51, 65, 85);
          const loc = lot.storageLocation || 'Zone Principale';
          doc.text(doc.splitTextToSize(`Empl: ${loc}`, 56)[0], margin + 52, y + 4.8);

          if (lot.expired) {
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(220, 38, 38);
            doc.text(`Pér: ${lot.expiryDate || '—'} (PÉRIMÉ)`, margin + 112, y + 4.8);
          } else {
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(51, 65, 85);
            doc.text(`Pér: ${lot.expiryDate || '—'}`, margin + 112, y + 4.8);
          }

          doc.setFont('helvetica', 'normal');
          doc.setFontSize(6.5);
          doc.setTextColor(100, 116, 139);
          doc.text(lot.qualityStatus || lot.status || 'CONFORME', margin + 156, y + 4.8);

          const lotQty = lot.currentStock !== undefined ? lot.currentStock : lot.currentQuantity;
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7.2);
          doc.setTextColor(15, 23, 42);
          doc.text(`${lotQty} u.`, margin + contentW - 3, y + 4.8, { align: 'right' });

          y += 7;
        });
      }

      y += 2.5;
    });

    if (y > 255) {
      doc.addPage();
      pageNum++;
      drawHeader(pageNum);
      y = 35;
    } else {
      y += 10;
    }

    doc.setDrawColor(203, 213, 225);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    doc.text('Visa Major du service :', margin, y);
    doc.text('Visa Biologiste :', margin + 100, y);
    doc.line(margin, y + 14, margin + 75, y + 14);
    doc.line(margin + 100, y + 14, margin + 175, y + 14);

    const stamp = `${now.toISOString().slice(0, 10)}_${now.getHours().toString().padStart(2, '0')}${now.getMinutes().toString().padStart(2, '0')}`;
    doc.save(`Etat_Inventaire_${stamp}.pdf`);
  }
}
