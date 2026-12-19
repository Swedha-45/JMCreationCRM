const PDFDocument = require('pdfkit');
const numberToWords = require('number-to-words');
const fs = require('fs');
const path = require('path');

/**
 * Converts a numeric amount to title-cased English words with "only".
 * Matches reference: "Eleven Thousand Eight Hundred only"
 *
 * @param {number|string} amount
 * @returns {string}
 */
const convertAmountToWords = (amount) => {
  const num = Number(amount) || 0;
  const integerPart = Math.floor(Math.abs(num));
  const decimalPart = Math.round((Math.abs(num) - integerPart) * 100);

  const titleCase = (str) =>
    str
      .split(/[\s-]+/)
      .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : ''))
      .join(' ');

  const words = titleCase(numberToWords.toWords(integerPart));
  if (decimalPart > 0) {
    const decimalWords = titleCase(numberToWords.toWords(decimalPart));
    return `${words} and ${decimalWords} Paise only`;
  }
  return `${words} only`;
};

/**
 * Formats a number to Indian currency format.
 */
const formatINR = (val) => {
  if (val === undefined || val === null || val === '') return '';
  const num = Number(val);
  if (isNaN(num)) return String(val);
  return num.toLocaleString('en-IN');
};

/**
 * Resolves an image asset from disk without inventing defaults.
 */
const resolveAsset = (filename) => {
  const candidates = [
    path.join(__dirname, '../assets', filename),
    path.join(process.cwd(), 'backend/assets', filename),
    path.join(process.cwd(), 'assets', filename),
  ];
  return candidates.find((p) => fs.existsSync(p)) || null;
};

/**
 * Generates an invoice/quotation PDF document using Times New Roman 8pt base typography.
 * Exact Jina Groups layout matching reference template, with Director signature (left)
 * and circular company seal (bottom-right) applied ONLY when isApproved is true.
 *
 * @param {Object} data Document and client metadata
 * @param {string} docType One of: 'quotation', 'proforma', 'tax_invoice', 'invoice'
 * @param {Object} [res=null] Express HTTP response stream (optional)
 * @returns {Promise<Buffer>}
 */
const generateInvoicePDF = (data = {}, docType = 'invoice', res = null) => {
  return new Promise((resolve, reject) => {
    try {
      const normalizedDocType = (docType || 'invoice').toLowerCase();

      // A4 Setup
      const doc = new PDFDocument({
        size: 'A4',
        margin: 14,
        bufferPages: true,
      });

      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => {
        resolve(Buffer.concat(chunks));
      });
      doc.on('error', (err) => reject(err));

      if (res) {
        if (typeof res.setHeader === 'function') {
          res.setHeader('Content-Type', 'application/pdf');
          const filename = `${normalizedDocType}_${data.docNumber || data.invoiceNo || 'doc'}.pdf`;
          res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
        }
        doc.pipe(res);
      }

      // Page Dimensions matching reference template borders
      const pageWidth = 595.28;
      const pageHeight = 841.89;
      const leftX = 14;
      const rightX = pageWidth - 14; // 581.28
      const topY = 30;
      const bottomY = pageHeight - 165; // ~676? Wait: keep A4 full height footer like reference (~775)
      const outerBottomY = pageHeight - 44; // 797.89
      const contentWidth = rightX - leftX; // 567.28
      const contentHeight = outerBottomY - topY; // 767.89

      // Determine exact template variant
      const rawTemplate = (data.templateType || '').toLowerCase();
      const isJM =
        rawTemplate.startsWith('jm') ||
        (data.company && data.company.includes('JM')) ||
        (data.companyName && data.companyName.includes('JM Creations'));

      let templateType = 'jina_tax_invoice';
      if (isJM) {
        templateType = rawTemplate === 'jm_proforma_1' ? 'jm_proforma_1' : 'jm_proforma_2';
      } else {
        if (rawTemplate === 'jina_quotation' || normalizedDocType === 'quotation') {
          templateType = 'jina_quotation';
        } else if (rawTemplate === 'jina_proforma' || (normalizedDocType === 'proforma' && !isJM)) {
          templateType = 'jina_proforma';
        } else {
          templateType = 'jina_tax_invoice';
        }
      }

      const isQuotation = templateType === 'jina_quotation';
      const isTaxedJinaInvoice =
        templateType === 'jina_tax_invoice' || templateType === 'jina_proforma';

      // Draw thick outer page border
      doc
        .lineWidth(1.8)
        .strokeColor('#000000')
        .rect(leftX, topY, contentWidth, contentHeight)
        .stroke();

      // 1. Header Box
      const headerTopY = topY;
      const headerBottomY = topY + 76; // 106
      const logoBoxWidth = 86;
      const logoBoxRightX = leftX + logoBoxWidth; // 100

      if (isJM) {
        doc.save();
        doc.rect(leftX, headerTopY, logoBoxWidth, headerBottomY - headerTopY).fill('#ffd255');
        doc.restore();

        const jmLogoPath = resolveAsset('jm-logo.png');
        if (jmLogoPath) {
          try {
            doc.image(jmLogoPath, leftX + 6, headerTopY + 5, {
              fit: [logoBoxWidth - 12, headerBottomY - headerTopY - 10],
              align: 'center',
              valign: 'center',
            });
          } catch (err) {
            console.error('Failed to embed jm-logo.png:', err.message);
          }
        }

        const headerTextX = logoBoxRightX + 8;
        const headerTextWidth = rightX - headerTextX - 8;

        doc
          .font('Times-Bold')
          .fontSize(11)
          .fillColor('#000000')
          .text('JM Creations', headerTextX, headerTopY + 14, { width: headerTextWidth, align: 'center' });

        doc
          .font('Times-Roman')
          .fontSize(8)
          .fillColor('#000000')
          .text(
            'NO.3/6 NEW STREET,PERIYAGARAM,GINGEE,VILLUPURAM,TAMILNADU-604202',
            headerTextX,
            headerTopY + 30,
            { width: headerTextWidth, align: 'center' }
          );

        const compMobile = data.companyMobile || '9042986355';
        const compEmail = data.companyEmail || 'contact@jmcreation.in';

        doc
          .font('Times-Roman')
          .fontSize(8)
          .fillColor('#000000')
          .text(
            `Mobile No :${compMobile} Mail ID:${compEmail}`,
            headerTextX,
            headerTopY + 44,
            { width: headerTextWidth, align: 'center' }
          );
      } else {
        // JINA GROUPS Header (Exact match to uploaded reference template)
        const jinaLogoPath = resolveAsset('jina-logo.png');
        if (jinaLogoPath) {
          try {
            doc.image(jinaLogoPath, leftX + 4, headerTopY + 4, {
              fit: [logoBoxWidth - 8, headerBottomY - headerTopY - 8],
              align: 'center',
              valign: 'center',
            });
          } catch (err) {
            console.error('Failed to embed jina-logo.png:', err.message);
          }
        }

        const headerTextX = logoBoxRightX + 6;
        const headerTextWidth = rightX - headerTextX - 6;

        doc
          .font('Times-Roman')
          .fontSize(8.5)
          .fillColor('#000000')
          .text(
            'JINA GROUPS OF COMPANY PRIVATE LIMITED ( Trading as JM Creations )',
            headerTextX,
            headerTopY + 12,
            { width: headerTextWidth, align: 'center' }
          );

        const companyGstin = data.companyGstin || '33AAHCJ5418R1Z2';
        doc
          .font('Times-Roman')
          .fontSize(8)
          .fillColor('#000000')
          .text(
            'NO.3/6 NEW STREET,PERIYAGARAM,GINGEE,VILLUPURAM,TAMILNADU-604202 GSTIN:',
            headerTextX,
            headerTopY + 26,
            { width: headerTextWidth, align: 'center' }
          )
          .text(companyGstin, headerTextX, headerTopY + 36, {
            width: headerTextWidth,
            align: 'center',
          });

        const compMobile = data.companyMobile || '9042986355';
        const compEmail = data.companyEmail || 'jinagroupsofcompay.info@gmail.com';
        doc
          .font('Times-Roman')
          .fontSize(8)
          .fillColor('#000000')
          .text(
            `Mobile No :${compMobile} Mail ID:${compEmail}`,
            headerTextX,
            headerTopY + 48,
            { width: headerTextWidth, align: 'center' }
          );
      }

      // Draw thick border separating logo box and full header bottom line (exact visual match)
      doc.lineWidth(2).strokeColor('#000000');
      doc.moveTo(logoBoxRightX, headerTopY).lineTo(logoBoxRightX, headerBottomY).stroke();
      doc.moveTo(leftX, headerBottomY).lineTo(rightX, headerBottomY).stroke();
      doc.lineWidth(1);

      // 2. Client Meta Area (Open white canvas — no horizontal line above title, matching reference)
      const clientMetaTopY = headerBottomY + 28; // 134

      if (isQuotation) {
        doc.font('Times-Roman').fontSize(8).text('To', 20, clientMetaTopY);
        if (data.clientName) {
          doc.font('Times-Bold').fontSize(8).text(data.clientName, 20, clientMetaTopY + 12);
        }
        doc
          .font('Times-Roman')
          .fontSize(8)
          .text(`Address : ${data.clientAddress || ''}`, 20, clientMetaTopY + 26, {
            width: 310,
            lineGap: 2,
          });
        doc
          .font('Times-Roman')
          .fontSize(8)
          .text(`MobileNo:${data.clientMobile || ''}`, 20, clientMetaTopY + 66);

        const docNoVal = data.docNumber || data.invoiceNo || '01/2026-27';
        doc
          .font('Times-Roman')
          .fontSize(8)
          .text(`Quotation No: ${docNoVal}`, 455, clientMetaTopY - 4, { width: 118, align: 'left' })
          .text(`Date: ${data.date || new Date().toLocaleDateString('en-GB')}`, 455, clientMetaTopY + 8, {
            width: 118,
            align: 'left',
          });
      } else {
        doc.font('Times-Roman').fontSize(8).text('Billed To', 20, clientMetaTopY);
        if (data.clientName) {
          doc.font('Times-Bold').fontSize(8).text(data.clientName, 20, clientMetaTopY + 11);
        }
        doc
          .font('Times-Roman')
          .fontSize(8)
          .text(`Address : ${data.clientAddress || ''}`, 20, clientMetaTopY + 23, {
            width: 285,
            lineGap: 1.5,
            height: 36,
            ellipsis: true,
          });

        const gstinVal = data.clientGstin
          ? (String(data.clientGstin).startsWith('GSTIN') ? data.clientGstin : `GSTIN: ${data.clientGstin}`)
          : 'GSTIN:';
        doc.font('Times-Roman').fontSize(8).text(gstinVal, 20, clientMetaTopY + 62);

        const mobileVal = data.clientMobile
          ? (String(data.clientMobile).startsWith('Mobile') ? data.clientMobile : `MobileNo:${data.clientMobile}`)
          : 'MobileNo:';
        doc.font('Times-Roman').fontSize(8).text(mobileVal, 20, clientMetaTopY + 73);

        const docNoVal = data.docNumber || data.invoiceNo || 'PI - 03/2026-27';
        doc
          .font('Times-Roman')
          .fontSize(8)
          .text(`Invoice No: ${docNoVal}`, 462, clientMetaTopY - 4, { width: 112, align: 'left' })
          .text(`Date: ${data.date || new Date().toLocaleDateString('en-GB')}`, 462, clientMetaTopY + 8, {
            width: 112,
            align: 'left',
          });
      }

      // 3. Document Title (Centered, underlined)
      let docTitle = 'PROFORMA INVOICE';
      if (templateType === 'jina_quotation') docTitle = 'PRICE QUOTATION';
      else if (templateType === 'jina_tax_invoice') docTitle = 'TAX INVOICE';
      else if (templateType === 'jm_proforma_1') docTitle = 'PROFORMA INVOICE';
      else if (templateType === 'jm_proforma_2' || templateType === 'jina_proforma') docTitle = 'PROFORMA INVOICE';

      const titleY = 250;
      doc
        .font('Times-Roman')
        .fontSize(9)
        .fillColor('#000000')
        .text(docTitle, leftX, titleY, {
          width: contentWidth,
          align: 'center',
          underline: true,
        });

      // Top line of Table directly below Title
      const tableHeaderY = titleY + 14; // 264
      const tableHeaderHeight = 19;
      doc.lineWidth(1).moveTo(leftX, tableHeaderY).lineTo(rightX, tableHeaderY).stroke();

      // 4. Table Columns (matching exact reference column ratios)
      const cols = isQuotation
        ? [
          { label: 'DESCRIPTION', width: 251.28, align: 'center' },
          { label: 'UNITS', width: 60, align: 'center' },
          { label: 'RATE (P.U)', width: 82, align: 'center' },
          { label: 'DAYS', width: 60, align: 'center' },
          { label: 'AMOUNT(Rs.)', width: 114, align: 'center' },
        ]
        : [
          { label: 'DESCRIPTION', width: 285.28, align: 'center' },
          { label: 'SAC/HSN', width: 64, align: 'center' },
          { label: 'RATE', width: 58, align: 'center' },
          { label: 'AMOUNT(Rs.)', width: 160, align: 'center' },
        ];

      let headerColX = leftX;
      doc.font('Times-Roman').fontSize(8);
      cols.forEach((col) => {
        doc.text(col.label, headerColX, tableHeaderY + 5.5, {
          width: col.width,
          align: 'center',
        });
        headerColX += col.width;
      });

      const tableRowsStartY = tableHeaderY + tableHeaderHeight; // 283
      doc.moveTo(leftX, tableRowsStartY).lineTo(rightX, tableRowsStartY).stroke();

      // 5. Items & Totals Calculation
      const items = Array.isArray(data.items) && data.items.length > 0
        ? data.items
        : [
          {
            description: data.description || 'Services',
            sacHsn: data.sacHsn || '',
            units: data.units || '',
            rate: data.rate || '',
            days: data.days || (isQuotation ? 1 : ''),
            amount: data.amount !== undefined ? data.amount : (data.totalAmount || 0),
          },
        ];

      const subtotal = items.reduce((acc, item) => {
        if (item.amount !== undefined && item.amount !== null && item.amount !== '' && !isNaN(item.amount)) {
          return acc + Number(item.amount);
        }
        const rateVal = Number(item.rate || 0);
        const unitsVal = Number(item.units || 1);
        const daysVal = isQuotation ? Number(item.days || 1) : 1;
        return acc + rateVal * unitsVal * daysVal;
      }, 0);

      const discount = Number(data.discount || 0);
      const taxableValue = Math.max(0, subtotal - discount);
      const cgst = isTaxedJinaInvoice
        ? (data.cgst !== undefined && data.cgst !== null ? Number(data.cgst) : taxableValue * 0.09)
        : 0;
      const sgst = isTaxedJinaInvoice
        ? (data.sgst !== undefined && data.sgst !== null ? Number(data.sgst) : taxableValue * 0.09)
        : 0;
      const paid = Number(data.paid || data.paidAmount || 0);
      const due = Math.max(0, taxableValue - paid);

      let totalInvoiceValue = subtotal;
      if (isTaxedJinaInvoice) {
        totalInvoiceValue = taxableValue + cgst + sgst;
      } else if (templateType === 'jm_proforma_1') {
        totalInvoiceValue = taxableValue;
      } else {
        totalInvoiceValue = subtotal;
      }

      if (data.totalAmount !== undefined && data.totalAmount !== null && !isNaN(data.totalAmount)) {
        totalInvoiceValue = Number(data.totalAmount);
      }

      // Draw Item Rows (Times New Roman 8pt)
      let currentRowY = tableRowsStartY + 6;
      const itemCount = items.length;
      const rowHeight = isQuotation
        ? (itemCount > 20 ? 11.5 : (itemCount > 12 ? 13 : 15))
        : (itemCount > 7 ? 14 : 18);

      items.forEach((item) => {
        let colX = leftX;

        const rateVal = item.rate !== undefined && item.rate !== null && item.rate !== '' && !isNaN(item.rate)
          ? Number(item.rate)
          : '';
        const unitsVal = item.units !== undefined && item.units !== null && item.units !== ''
          ? String(item.units)
          : '';
        const daysVal = item.days !== undefined && item.days !== null && item.days !== ''
          ? String(item.days)
          : '';

        let amountVal = '';
        if (item.amount !== undefined && item.amount !== null && item.amount !== '' && !isNaN(item.amount)) {
          amountVal = Number(item.amount);
        } else if (typeof rateVal === 'number' && rateVal > 0) {
          amountVal = rateVal * (Number(unitsVal) || 1) * (isQuotation ? (Number(daysVal) || 1) : 1);
        }

        const values = isQuotation
          ? [
            item.description || item.name || '',
            unitsVal,
            typeof rateVal === 'number' ? formatINR(rateVal) : '',
            daysVal,
            typeof amountVal === 'number' ? formatINR(amountVal) : '',
          ]
          : [
            item.description || item.name || '',
            item.sacHsn || item.sac || item.hsn || '',
            typeof rateVal === 'number' ? formatINR(rateVal) : '',
            typeof amountVal === 'number' ? formatINR(amountVal) : '',
          ];

        doc.font('Times-Roman').fontSize(8);
        cols.forEach((col, idx) => {
          let align = 'center';
          if (idx === 0) align = !isQuotation && itemCount > 4 ? 'left' : 'center';
          else if (idx === cols.length - 1) align = 'right';

          const paddingX = align === 'right' ? 20 : (align === 'center' ? 4 : 10);
          const textX = colX + (align === 'right' ? 0 : paddingX);
          const textW = align === 'right' ? col.width - paddingX : col.width - paddingX * 2;

          doc.text(values[idx], textX, currentRowY + 4, {
            width: textW,
            align,
            ellipsis: true,
          });
          colX += col.width;
        });

        currentRowY += rowHeight;
        if (isQuotation) {
          doc.moveTo(leftX, currentRowY).lineTo(rightX, currentRowY).stroke();
        }
      });

      // Vertical & Horizontal Totals Area
      const col1RightX = leftX + cols[0].width; // 299.28 for invoices
      const col2RightX = col1RightX + cols[1].width; // 363.28
      const col3RightX = col2RightX + cols[2].width; // 421.28
      const amountColX = isQuotation ? rightX - cols[cols.length - 1].width : col3RightX;
      const amountColWidth = rightX - amountColX;

      let tableBottomY = isQuotation ? Math.max(currentRowY, 440) : 410;

      if (isQuotation) {
        const totalRowHeight = 16;
        doc.font('Times-Bold').fontSize(8);
        doc.text('Total Amount (Rs.):', leftX, currentRowY + 4, {
          width: amountColX - leftX - 10,
          align: 'right',
        });
        doc.text(formatINR(totalInvoiceValue), amountColX, currentRowY + 4, {
          width: amountColWidth - 16,
          align: 'right',
        });

        const itemsAreaBottomY = currentRowY;
        currentRowY += totalRowHeight;
        tableBottomY = currentRowY;

        doc.moveTo(leftX, tableBottomY).lineTo(rightX, tableBottomY).stroke();

        let vX = leftX;
        for (let c = 0; c < cols.length - 2; c++) {
          vX += cols[c].width;
          doc.moveTo(vX, tableHeaderY).lineTo(vX, itemsAreaBottomY).stroke();
        }
        doc.moveTo(amountColX, tableHeaderY).lineTo(amountColX, tableBottomY).stroke();

        const noteY = tableBottomY + 14;
        doc.font('Times-Bold').fontSize(8).text('Note :', 20, noteY);
        doc.font('Times-Roman').fontSize(8).text(
          'Chief Guest fees and hospitality charges are payable by the college and are excluded from this quote.',
          20,
          noteY + 12,
          { width: 530 }
        );

        const qTermsY = noteY + 34;
        doc.font('Times-Roman').fontSize(8).text('Terms and conditions:', 20, qTermsY);
        if (data.terms && String(data.terms).trim()) {
          doc.font('Times-Roman').fontSize(8).text(String(data.terms).trim(), 20, qTermsY + 12, { width: 530 });
        }
      } else {
        const totalsStartY = Math.max(currentRowY + 8, 344);
        const rowH = 16;

        // Horizontal line inside AMOUNT column above CGST/SGST rows (exact reference style)
        doc.moveTo(amountColX, totalsStartY).lineTo(rightX, totalsStartY).stroke();

        let curY = totalsStartY;

        if (templateType === 'jm_proforma_2') {
          doc.font('Times-Roman').fontSize(8);
          doc.text('Total Taxable value', leftX, curY + 4, {
            width: col1RightX - leftX - 24,
            align: 'right',
          });
          doc.text(formatINR(taxableValue), amountColX, curY + 4, {
            width: amountColWidth - 20,
            align: 'right',
          });
          curY += rowH + 6;

          doc.moveTo(leftX, curY).lineTo(rightX, curY).stroke();

          doc.font('Times-Roman').fontSize(8);
          doc.text('Total Invoice Value', col1RightX, curY + 4, {
            width: amountColX - col1RightX - 10,
            align: 'right',
          });
          doc.text(formatINR(totalInvoiceValue), amountColX, curY + 4, {
            width: amountColWidth - 20,
            align: 'right',
          });
          curY += rowH;

          doc.moveTo(leftX, curY).lineTo(rightX, curY).stroke();
        } else if (templateType === 'jm_proforma_1') {
          doc.font('Times-Roman').fontSize(8);
          doc.text('Discount', leftX, curY + 4, { width: col1RightX - leftX - 24, align: 'right' });
          doc.text(formatINR(discount), amountColX, curY + 4, { width: amountColWidth - 20, align: 'right' });
          curY += rowH;

          doc.text('Total Taxable Value', leftX, curY + 4, { width: col1RightX - leftX - 24, align: 'right' });
          doc.text(formatINR(taxableValue), amountColX, curY + 4, { width: amountColWidth - 20, align: 'right' });
          curY += rowH;

          doc.moveTo(amountColX, curY).lineTo(rightX, curY).stroke();

          doc.text('Paid', leftX, curY + 4, { width: col1RightX - leftX - 24, align: 'right' });
          doc.text(formatINR(paid), amountColX, curY + 4, { width: amountColWidth - 20, align: 'right' });
          curY += rowH;

          doc.text('Due', leftX, curY + 4, { width: col1RightX - leftX - 24, align: 'right' });
          doc.text(formatINR(due), amountColX, curY + 4, { width: amountColWidth - 20, align: 'right' });
          curY += rowH;

          doc.moveTo(leftX, curY).lineTo(rightX, curY).stroke();

          doc.font('Times-Roman').fontSize(8);
          doc.text('Total Invoice Value', col1RightX, curY + 4, {
            width: amountColX - col1RightX - 10,
            align: 'right',
          });
          doc.text(formatINR(totalInvoiceValue), amountColX, curY + 4, {
            width: amountColWidth - 20,
            align: 'right',
          });
          curY += rowH;

          doc.moveTo(leftX, curY).lineTo(rightX, curY).stroke();
        } else {
          // Jina Proforma / Tax Invoice (Exact layout matching uploaded reference)
          curY += 6;
          doc.font('Times-Roman').fontSize(8);

          if (templateType === 'jina_tax_invoice' && discount > 0) {
            doc.text('Less : Discount', leftX, curY, {
              width: col1RightX - leftX - 26,
              align: 'right',
            });
            doc.text(formatINR(discount), amountColX, curY, {
              width: amountColWidth - 20,
              align: 'right',
            });
            curY += rowH;
          }

          // Row: Total Taxable value | CGST | 9% | 900
          doc.text('Total Taxable value', leftX, curY, {
            width: col1RightX - leftX - 26,
            align: 'right',
          });
          doc.text('CGST', col1RightX, curY, {
            width: cols[1].width,
            align: 'center',
          });
          doc.text('9%', col2RightX, curY, {
            width: cols[2].width,
            align: 'center',
          });
          doc.text(formatINR(cgst), amountColX, curY - 4, {
            width: amountColWidth - 20,
            align: 'right',
          });
          curY += rowH;

          // Row: SGST | 9% | 900
          doc.text('SGST', col1RightX, curY, {
            width: cols[1].width,
            align: 'center',
          });
          doc.text('9%', col2RightX, curY, {
            width: cols[2].width,
            align: 'center',
          });
          doc.text(formatINR(sgst), amountColX, curY - 4, {
            width: amountColWidth - 20,
            align: 'right',
          });
          curY += rowH + 6;

          // Full horizontal line above Total Invoice Value
          doc.moveTo(leftX, curY).lineTo(rightX, curY).stroke();

          // Row: Total Invoice Value | 11,800
          doc.font('Times-Roman').fontSize(8);
          doc.text('Total Invoice Value', col1RightX, curY + 3.5, {
            width: amountColX - col1RightX - 12,
            align: 'right',
          });
          doc.text(formatINR(totalInvoiceValue), amountColX, curY + 3.5, {
            width: amountColWidth - 20,
            align: 'right',
          });
          curY += rowH;

          // Full line closing table
          doc.moveTo(leftX, curY).lineTo(rightX, curY).stroke();
        }

        const grandTotalRowTopY = curY - rowH;
        tableBottomY = curY;

        // Vertical column separators (exact match to reference: Col1 & Col2 end at Total Invoice Value top line; Col3 goes all the way down)
        doc.moveTo(col1RightX, tableHeaderY).lineTo(col1RightX, grandTotalRowTopY).stroke();
        doc.moveTo(col2RightX, tableHeaderY).lineTo(col2RightX, grandTotalRowTopY).stroke();
        doc.moveTo(col3RightX, tableHeaderY).lineTo(col3RightX, tableBottomY).stroke();

        // 6. Amount Chargeable in Words
        const wordsY = tableBottomY + 5;
        const wordsText = convertAmountToWords(totalInvoiceValue);

        doc.font('Times-Roman').fontSize(8).text('Amount Chargeable (in words):', 18, wordsY);
        doc.font('Times-Bold').fontSize(8).text(wordsText, 18, wordsY + 10);

        // 7. Signature Zone (Left, directly below Amount Chargeable)
        // Only embedded when isApproved === true on Jina Tax/Proforma Invoice (no default sign)
        const shouldApplyJinaStamp = Boolean(data.isApproved) && isTaxedJinaInvoice;
        const sigAreaY = wordsY + 22;

        if (shouldApplyJinaStamp) {
          const signaturePath = resolveAsset('director-signature.png');
          if (signaturePath) {
            try {
              doc.image(signaturePath, 22, sigAreaY, { width: 112 });
            } catch (err) {
              console.error('Failed to embed director-signature.png:', err.message);
            }
          }
          doc.font('Times-Roman').fontSize(8).fillColor('#000000').text('Authorised signatory', 38, sigAreaY + 52);

          if (data.approvedByName || data.approvedDateStr) {
            const signerName = data.approvedByName || 'Director';
            const signedOn =
              data.approvedDateStr ||
              new Date().toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              });
            doc
              .font('Times-Italic')
              .fontSize(6.5)
              .fillColor('#1e3a8a')
              .text(`Approved & Signed by ${signerName} on ${signedOn}`, 22, sigAreaY + 62);
          }
        }

        // 8. Bank Details ("Payable to:") positioned symmetrically below Signature block
        const bankBlockY = sigAreaY + 72;
        doc.font('Times-Roman').fontSize(8).fillColor('#000000').text('Payable to:', 22, bankBlockY);

        let bRows = [];
        if (isJM) {
          bRows = [
            ['Beneficiary Name:', data.beneficiaryName || 'M/s. jinavaradoss'],
            ['Bank Name &Full address:', data.bankName || 'HDFC'],
            ['Bank Account No:', data.accountNo || '50100824770808'],
            ['Bank Branch :', data.bankBranch || data.branch || 'nelso manickam road'],
            ['Account type:', data.accountType || 'savings A/c'],
            ['IFSC Code :', data.ifsc || 'HDFC0000441'],
          ];
        } else {
          bRows = [
            ['Beneficiary Name:', data.beneficiaryName || 'M/s. Jina Groups Of Company Private Limited'],
            ['Bank Name &Full address:', data.bankName || 'Indian Overseas Bank'],
            ['Bank Account No:', data.accountNo || '311402000000541'],
          ];
          if (templateType === 'jina_proforma') {
            bRows.push(['Bank Branch :', data.bankBranch || data.branch || 'Zamin Pallavaram']);
          }
          bRows.push(['Account type:', data.accountType || 'Current A/c']);
          bRows.push(['IFSC Code :', data.ifsc || 'IOBA0003114']);
        }

        const bLabelLeft = 20;
        const bValueLeft = 112;
        let bCurrentY = bankBlockY + 13;

        bRows.forEach(([lbl, val]) => {
          doc.font('Times-Roman').fontSize(8).text(lbl, bLabelLeft, bCurrentY, { width: 92 });
          doc.font('Times-Roman').fontSize(8).text(val, bValueLeft, bCurrentY, { width: 320 });
          bCurrentY += 11.5;
        });

        // 9. Company Seal on Bottom-Right (Only when Director Approved on Jina Tax/Proforma; NO default seal)
        if (shouldApplyJinaStamp) {
          const sealPath = resolveAsset('company-seal.png');
          if (sealPath) {
            try {
              const sealY = Math.max(bankBlockY + 48, bCurrentY - 26);
              doc.image(sealPath, 476, sealY, { width: 68 });
            } catch (err) {
              console.error('Failed to embed company-seal.png:', err.message);
            }
          }
        }

        // 10. Terms and Conditions + PAN Footer Note
        const termsY = bCurrentY + 2;
        doc.font('Times-Roman').fontSize(8).fillColor('#000000').text('Terms and conditions:', 18, termsY);

        if (data.terms) {
          doc.font('Times-Roman').fontSize(8).text(data.terms, 18, termsY + 11, { width: 420 });
        }

        if (!isJM) {
          doc
            .font('Times-Roman')
            .fontSize(8)
            .fillColor('#000000')
            .text('Please quote PAN: AAHCJ5418R in Your TDS Return', leftX, outerBottomY - 12, {
              width: contentWidth,
              align: 'center',
            });
        }
      }

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
};

module.exports = {
  generateInvoicePDF,
};
