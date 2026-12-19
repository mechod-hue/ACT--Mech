import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { INSTITUTION } from '../config/assets';

export const STUDENT_TEMPLATE_COLUMNS = [
  'registerNumber',
  'admissionNumber',
  'name',
  'dob',
  'gender',
  'bloodGroup',
  'mobile',
  'email',
  'address',
  'parentName',
  'parentMobile',
  'academicYearOfAdmission',
  'regulation',
  'yearOfStudy',
  'semester',
  'section',
  'admissionCategory',
  'tenthPercent',
  'twelfthPercent',
  'firstGraduate',
  'residence',
  'scholarshipDetails',
  'technicalSkills',
];

export function downloadStudentExcelTemplate(): void {
  const sampleRows = [
    {
      registerNumber: '410124114099',
      admissionNumber: 'ACT/ME/2024/099',
      name: 'S. Karthik Raja (DEMO)',
      dob: '2006-05-14',
      gender: 'Male',
      bloodGroup: 'O+',
      mobile: '9840123456',
      email: 'karthik.me24@actdemo.edu.in',
      address: '12 Velachery Main Road, Chennai 600042',
      parentName: 'R. Sundaram',
      parentMobile: '9840123400',
      academicYearOfAdmission: '2024-2025',
      regulation: 'R2021',
      yearOfStudy: 2,
      semester: 4,
      section: 'A',
      admissionCategory: 'Counselling (GQ)',
      tenthPercent: 91.2,
      twelfthPercent: 87.5,
      firstGraduate: 'Yes',
      residence: 'Day Scholar',
      scholarshipDetails: 'First Graduate Fee Concession',
      technicalSkills: 'SolidWorks, AutoCAD, Python',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(sampleRows, { header: STUDENT_TEMPLATE_COLUMNS });
  ws['!cols'] = STUDENT_TEMPLATE_COLUMNS.map((k) => ({ wch: Math.max(16, k.length + 3) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Students_Template');
  XLSX.writeFile(wb, 'ACT_MECH_Student_Import_Template.xlsx');
}

export function exportRowsToExcel(rows: Record<string, unknown>[], sheetName: string, fileName: string): void {
  const ws = XLSX.utils.json_to_sheet(rows);
  if (rows.length > 0) {
    const keys = Object.keys(rows[0]);
    ws['!cols'] = keys.map((k) => {
      const maxValLen = Math.min(
        42,
        rows.reduce((max, r) => Math.max(max, String(r[k] ?? '').length), k.length)
      );
      return { wch: Math.max(12, maxValLen + 3) };
    });
  }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, `${fileName}.xlsx`);
}

export function exportRowsToCSV(rows: Record<string, unknown>[], fileName: string): void {
  const ws = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(ws);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${fileName}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportTableToPDF(
  title: string,
  subtitle: string,
  headers: string[],
  rows: (string | number)[][],
  fileName: string
): void {
  const doc = new jsPDF({ orientation: headers.length > 6 ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Institutional Navy Header Banner
  doc.setFillColor(11, 31, 58);
  doc.rect(0, 0, pageWidth, 68, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(INSTITUTION.name.toUpperCase(), 36, 26);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`${INSTITUTION.department}  |  ${INSTITUTION.location}`, 36, 42);
  doc.setTextColor(218, 185, 108);
  doc.setFontSize(9);
  doc.text(`${title} — ${subtitle}`, 36, 56);

  // Body Metadata
  doc.setTextColor(71, 85, 105);
  doc.setFontSize(8.5);
  doc.text(`Generated: ${new Date().toLocaleString()}   |   Source: ${INSTITUTION.portalName} (DEMO DATA)`, 36, 86);

  autoTable(doc, {
    startY: 96,
    head: [headers],
    body: rows,
    styles: {
      fontSize: 7.5,
      cellPadding: 4.5,
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.4,
    },
    headStyles: {
      fillColor: [22, 50, 92],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.5,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    margin: { left: 32, right: 32, bottom: 36 },
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Page ${data.pageNumber} of ${pageCount} · ${INSTITUTION.department}, ${INSTITUTION.name}`,
        36,
        doc.internal.pageSize.getHeight() - 18
      );
    },
  });

  doc.save(`${fileName}.pdf`);
}

export async function parseSpreadsheetFile(file: File): Promise<{
  headers: string[];
  rows: Record<string, string>[];
}> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheet = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[firstSheet];
  const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, { defval: '' });
  const headers = json.length > 0 ? Object.keys(json[0]) : [];
  const rows = json.map((r) => {
    const out: Record<string, string> = {};
    for (const k of headers) out[k] = String(r[k] ?? '').trim();
    return out;
  });
  return { headers, rows };
}
