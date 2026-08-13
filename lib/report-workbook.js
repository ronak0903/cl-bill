const ExcelJS = require("exceljs");

// Visual language matched to the original manual reports: dark-blue header row,
// green "Total" row, orange highlight on the delta cell for rows flagged as
// significant (Active === "Review"/"Yes"). Detection is heuristic because the
// sheets passed in mix short metadata rows ("Cloud", "AWS"), blank separators,
// single-cell section titles, real column-header rows, and data rows in one
// flat `rows` array — see isHeaderCandidate() for the exact rule.
const HEADER_FILL = "FF1F4E78";
const HEADER_FONT = "FFFFFFFF";
const TOTAL_FILL = "FFC6EFCE";
const TOTAL_FONT = "FF006100";
const HIGHLIGHT_FILL = "FFFFC000";
const BLANK_FILL = "FFF6F8FA";

function asText(value) {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}

function isBlankRow(values) {
  return !values.length || values.every((cell) => cell === "");
}

function isTotalRow(values) {
  const first = String(values[0] ?? "").trim().toLowerCase();
  return first === "total" || first === "grand total";
}

function findColumnIndex(headerValues, names) {
  return headerValues.findIndex((cell) => names.includes(String(cell ?? "").trim().toLowerCase()));
}

async function createWorkbookBuffer({ sheets }) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "client-billing";
  workbook.created = new Date();
  workbook.modified = new Date();

  (sheets || []).forEach((sheetSpec, sheetIndex) => {
    const sheet = workbook.addWorksheet(sheetSpec.name || `Sheet${sheetIndex + 1}`);
    const rows = Array.isArray(sheetSpec.rows) ? sheetSpec.rows : [];

    // A row is only ever treated as a "column header" row if it has at least
    // 3 non-empty cells (2-cell metadata rows like ["Cloud","AWS"] and 1-cell
    // section titles like ["Recommendations"] never qualify) AND it's the
    // first such row since the last blank separator.
    let expectHeaderNext = true;
    let activeColumnIndex = -1;
    let deltaColumnIndex = -1;

    rows.forEach((row, rowIndex) => {
      const values = (Array.isArray(row) ? row : [row]).map(asText);
      const worksheetRow = sheet.addRow(values);
      const nonEmptyCount = values.filter((cell) => cell !== "").length;
      const blank = isBlankRow(values);
      const total = !blank && isTotalRow(values);
      const isExplicitHeader = rowIndex === sheetSpec.headerRowIndex;
      const isDetectedHeader = expectHeaderNext && !blank && !total && nonEmptyCount >= 3;
      const isHeader = isExplicitHeader || isDetectedHeader;

      if (blank) {
        worksheetRow.eachCell((cell) => {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BLANK_FILL } };
        });
        expectHeaderNext = true;
        activeColumnIndex = -1;
        deltaColumnIndex = -1;
        return;
      }

      if (isHeader) {
        worksheetRow.eachCell((cell) => {
          cell.font = { bold: true, color: { argb: HEADER_FONT } };
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: HEADER_FILL } };
        });
        activeColumnIndex = findColumnIndex(values, ["active"]);
        deltaColumnIndex = findColumnIndex(values, ["difference", "delta", "change"]);
        expectHeaderNext = false;
        return;
      }

      if (total) {
        worksheetRow.eachCell((cell) => {
          cell.font = { bold: true, color: { argb: TOTAL_FONT } };
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: TOTAL_FILL } };
        });
        return;
      }

      if (activeColumnIndex >= 0 && deltaColumnIndex >= 0) {
        const activeValue = String(values[activeColumnIndex] ?? "").trim().toLowerCase();
        if (activeValue === "review" || activeValue === "yes") {
          const cell = worksheetRow.getCell(deltaColumnIndex + 1);
          cell.font = { bold: true };
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: HIGHLIGHT_FILL } };
        }
      }
    });

    const columnCount = rows.reduce((max, row) => Math.max(max, Array.isArray(row) ? row.length : 1), 0);
    sheet.columns = Array.from({ length: columnCount }, (_, columnIndex) => ({
      width: Math.max(
        12,
        ...rows.map((row) => String(Array.isArray(row) ? row[columnIndex] ?? "" : "").length + 2)
      ),
    }));
    sheet.views = [{ state: "frozen", ySplit: 1 }];
  });

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

module.exports = { createWorkbookBuffer };
