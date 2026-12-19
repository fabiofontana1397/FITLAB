import * as Print from 'expo-print';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/**
 * App only (the native pdf-export.ts and food-log-pdf.ts): turns the HTML into an A4 PDF file named like the web
 * download and opens the share sheet, where the person can save it to File, send it on WhatsApp or by email, or print
 * it. The web builds make the PDF with jsPDF instead.
 */
export async function sharePdf(html: string, fileName: string) {
  const { uri } = await Print.printToFileAsync({ html, width: 595, height: 842 });
  const safeName = `${fileName.replace(/[^\p{L}\p{N} ._-]+/gu, '-').replace(/-+/g, '-')}.pdf`;
  const target = new File(Paths.cache, safeName);
  if (target.exists) target.delete();
  await new File(uri).move(target);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(target.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: safeName });
  } else {
    await Print.printAsync({ uri: target.uri });
  }
}
