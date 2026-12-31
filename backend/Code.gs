/**
 * File: backend/Code.gs
 * Purpose: Header-aware CRUD API for the PWA frontend.
 */

function doGet(e) {
  return jsonResponse({
    ok: true,
    message: "Personal AI Finance Backend is active."
  });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ ok: false, error: "Empty request body" });
    }

    const body = JSON.parse(e.postData.contents);
    const serverPin = PropertiesService.getScriptProperties().getProperty("SECRET_PIN");

    if (!serverPin) {
      return jsonResponse({
        ok: false,
        error: "SECRET_PIN is not set in Script Properties."
      });
    }

    if (String(body.pin || "") !== String(serverPin)) {
      return jsonResponse({ ok: false, error: "Unauthorized: Invalid PIN" });
    }

    const action = body.action;
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === "syncAll") {
      return jsonResponse({
        ok: true,
        data: {
          Transactions: readSheetAsObjects(ss.getSheetByName("Transactions")),
          Loans: readSheetAsObjects(ss.getSheetByName("Loans")),
          Categories: readSheetAsObjects(ss.getSheetByName("Categories")),
          Settings: readSheetAsObjects(ss.getSheetByName("Settings"))
        }
      });
    }

    if (action === "read") {
      const sheet = getValidatedSheet(ss, body.sheet);
      return jsonResponse({ ok: true, data: readSheetAsObjects(sheet) });
    }

    lock.waitLock(15000);

    if (action === "create") {
      const sheet = getValidatedSheet(ss, body.sheet);
      const created = createRows(sheet, body.data);
      return jsonResponse({ ok: true, data: created });
    }

    if (action === "update") {
      const sheet = getValidatedSheet(ss, body.sheet);
      const updated = updateRowById(sheet, body.id, body.data);
      return jsonResponse({ ok: true, data: updated });
    }

    if (action === "delete") {
      const sheet = getValidatedSheet(ss, body.sheet);
      deleteRowById(sheet, body.id);
      return jsonResponse({ ok: true, id: body.id });
    }

    if (action === "upsertSetting") {
      const sheet = getValidatedSheet(ss, "Settings");
      upsertSetting(sheet, body.key, body.value);
      return jsonResponse({ ok: true, key: body.key, value: body.value });
    }

    return jsonResponse({ ok: false, error: "Unknown action: " + action });

  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

function getValidatedSheet(ss, sheetName) {
  if (!SCHEMA[sheetName]) {
    throw new Error("Invalid sheet name: " + sheetName);
  }
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    throw new Error("Sheet not found. Please run setupDatabase() first.");
  }
  return sheet;
}

function readSheetAsObjects(sheet) {
  if (!sheet || sheet.getLastRow() <= 1) return [];
  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(h => String(h).trim());
  const tz = Session.getScriptTimeZone();
  const result = [];

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (row.every(cell => cell === "" || cell === null)) continue;

    const obj = {};
    headers.forEach((header, idx) => {
      let val = row[idx];
      if (val instanceof Date) {
        val = (header === "date")
          ? Utilities.formatDate(val, tz, "yyyy-MM-dd")
          : val.toISOString();
      }
      obj[header] = val;
    });
    result.push(obj);
  }
  return result;
}

function ensureHeaders(sheet, items) {
  const lastCol = sheet.getLastColumn();
  let headers = lastCol > 0
    ? sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h).trim())
    : [];

  const newKeys = [];
  items.forEach(item => {
    Object.keys(item).forEach(k => {
      if (k && !headers.includes(k) && !newKeys.includes(k)) {
        newKeys.push(k);
      }
    });
  });

  if (newKeys.length > 0) {
    const startCol = headers.length + 1;
    sheet.getRange(1, startCol, 1, newKeys.length).setValues([newKeys])
      .setFontWeight("bold")
      .setBackground("#1e293b")
      .setFontColor("#ffffff");
    headers = headers.concat(newKeys);
  }
  return headers;
}

function createRows(sheet, payload) {
  const items = Array.isArray(payload) ? payload : [payload];
  if (items.length === 0) return [];

  const nowIso = new Date().toISOString();
  const sheetName = sheet.getName();

  const prepared = items.map(item => {
    const copy = Object.assign({}, item);
    if (!copy.id) {
      copy.id = Utilities.getUuid().slice(0, 12);
    }
    if (SCHEMA[sheetName].includes("created_at") && !copy.created_at) {
      copy.created_at = nowIso;
    }
    return copy;
  });

  const headers = ensureHeaders(sheet, prepared);
  const rowsToInsert = prepared.map(item =>
    headers.map(h => (item[h] !== undefined && item[h] !== null) ? item[h] : "")
  );

  const startRow = sheet.getLastRow() + 1;
  const range = sheet.getRange(startRow, 1, rowsToInsert.length, headers.length);

  const dateColIdx = headers.indexOf("date");
  if (dateColIdx !== -1) {
    sheet.getRange(startRow, dateColIdx + 1, rowsToInsert.length, 1).setNumberFormat("@");
  }

  range.setValues(rowsToInsert);
  return prepared;
}

function updateRowById(sheet, id, data) {
  if (!id) throw new Error("Missing id for update");
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) throw new Error("No records found");

  let headers = values[0].map(h => String(h).trim());
  const idIdx = headers.indexOf("id");
  if (idIdx === -1) throw new Error("id column missing");

  let targetRow = -1;
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][idIdx]) === String(id)) {
      targetRow = i + 1;
      break;
    }
  }
  if (targetRow === -1) throw new Error("Record not found: " + id);

  headers = ensureHeaders(sheet, [data]);
  const existingRow = sheet.getRange(targetRow, 1, 1, headers.length).getValues()[0];

  const updatedRow = headers.map((h, idx) => {
    if (h === "id") return existingRow[idx];
    return (data[h] !== undefined) ? data[h] : existingRow[idx];
  });

  sheet.getRange(targetRow, 1, 1, headers.length).setValues([updatedRow]);

  const resultObj = {};
  headers.forEach((h, idx) => { resultObj[h] = updatedRow[idx]; });
  return resultObj;
}

function deleteRowById(sheet, id) {
  if (!id) throw new Error("Missing id for delete");
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) throw new Error("No records found");

  const headers = values[0].map(h => String(h).trim());
  const idIdx = headers.indexOf("id");
  if (idIdx === -1) throw new Error("id column missing");

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][idIdx]) === String(id)) {
      sheet.deleteRow(i + 1);
      return true;
    }
  }
  throw new Error("Record not found: " + id);
}

function upsertSetting(sheet, key, value) {
  if (!key) throw new Error("Missing setting key");
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(key)) {
      sheet.getRange(i + 1, 2).setValue(String(value));
      return;
    }
  }
  sheet.appendRow([String(key), String(value)]);
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
