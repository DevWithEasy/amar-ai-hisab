/**
 * File: backend/setup.gs
 * Purpose: Google Sheets schema definition, initial setup, and future migrations.
 */

const SCHEMA = {
  Transactions: ["id", "date", "type", "category", "item", "amount", "created_at"],
  Loans: ["id", "date", "person", "type", "amount", "note", "created_at"],
  Categories: ["id", "name", "type", "color", "monthly_limit"],
  Settings: ["key", "value"]
};

const DEFAULT_CATEGORIES = [
  ["cat_exp_1", "খাবার ও নাস্তা", "Expense", "#f59e0b", 0],
  ["cat_exp_2", "বাজার-সদাই", "Expense", "#10b981", 0],
  ["cat_exp_3", "যাতায়াত", "Expense", "#3b82f6", 0],
  ["cat_exp_4", "বাসা ভাড়া ও বিল", "Expense", "#8b5cf6", 0],
  ["cat_exp_5", "কেনাকাটা", "Expense", "#ec4899", 0],
  ["cat_exp_6", "স্বাস্থ্য ও ওষুধ", "Expense", "#ef4444", 0],
  ["cat_exp_7", "আড্ডা ও বিনোদন", "Expense", "#06b6d4", 0],
  ["cat_exp_8", "অন্যান্য খরচ", "Expense", "#64748b", 0],
  ["cat_inc_1", "বেতন", "Income", "#16a34a", 0],
  ["cat_inc_2", "ব্যবসা / ফ্রিল্যান্সিং", "Income", "#0d9488", 0],
  ["cat_inc_3", "বোনাস / উপহার", "Income", "#6366f1", 0],
  ["cat_inc_4", "অন্যান্য আয়", "Income", "#475569", 0]
];

function setupDatabase() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  Object.keys(SCHEMA).forEach(sheetName => {
    let sheet = ss.getSheetByName(sheetName);
    const expectedHeaders = SCHEMA[sheetName];

    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
    }

    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, expectedHeaders.length).setValues([expectedHeaders]);
      sheet.getRange(1, 1, 1, expectedHeaders.length)
        .setFontWeight("bold")
        .setBackground("#1e293b")
        .setFontColor("#ffffff");
      sheet.setFrozenRows(1);
    } else {
      const lastCol = sheet.getLastColumn();
      const existingHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h).trim());
      const missingHeaders = expectedHeaders.filter(h => !existingHeaders.includes(h));

      if (missingHeaders.length > 0) {
        sheet.getRange(1, lastCol + 1, 1, missingHeaders.length)
          .setValues([missingHeaders])
          .setFontWeight("bold")
          .setBackground("#1e293b")
          .setFontColor("#ffffff");
      }
    }

    const allHeaders = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(h => String(h).trim());
    const dateColIdx = allHeaders.indexOf("date");
    if (dateColIdx !== -1) {
      sheet.getRange(2, dateColIdx + 1, 1000, 1).setNumberFormat("@");
    }
  });

  const catSheet = ss.getSheetByName("Categories");
  if (catSheet.getLastRow() <= 1) {
    catSheet.getRange(2, 1, DEFAULT_CATEGORIES.length, 5).setValues(DEFAULT_CATEGORIES);
  }

  const setSheet = ss.getSheetByName("Settings");
  if (setSheet.getLastRow() <= 1) {
    setSheet.getRange(2, 1, 2, 2).setValues([
      ["monthly_budget", "0"],
      ["currency", "BDT"]
    ]);
  }

  const defaultSheet = ss.getSheetByName("Sheet1");
  if (defaultSheet && defaultSheet.getLastRow() === 0 && ss.getSheets().length > 1) {
    ss.deleteSheet(defaultSheet);
  }

  Logger.log("Database setup & schema check completed!");
}

function fillDefaultColumnValue(sheetName, columnName, defaultValue) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() <= 1) return;

  const data = sheet.getDataRange().getValues();
  const headers = data[0].map(h => String(h).trim());
  const colIdx = headers.indexOf(columnName);
  if (colIdx === -1) throw new Error("Column not found: " + columnName);

  for (let i = 1; i < data.length; i++) {
    if (data[i][colIdx] === "" || data[i][colIdx] === null) {
      sheet.getRange(i + 1, colIdx + 1).setValue(defaultValue);
    }
  }
  Logger.log("Filled empty '" + columnName + "' values in '" + sheetName + "'");
}
