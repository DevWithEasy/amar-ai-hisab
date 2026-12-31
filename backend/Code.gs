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

    if (action === "aiExtract") {
      return jsonResponse(handleAiExtract(body));
    }

    if (action === "aiAdvise") {
      return jsonResponse(handleAiAdvise(body));
    }

    return jsonResponse({ ok: false, error: "Unknown action: " + action });

  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

function getGeminiKey_() {
  const key = PropertiesService.getScriptProperties().getProperty("GEMINI_API_KEY");
  if (!key) {
    throw new Error("GEMINI_API_KEY is not set in Apps Script Properties.");
  }
  return key;
}

function callGeminiAppsScript_(payload) {
  const apiKey = getGeminiKey_();
  const url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + encodeURIComponent(apiKey);
  const res = UrlFetchApp.fetch(url, {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });
  const code = res.getResponseCode();
  const body = JSON.parse(res.getContentText() || "{}");
  if (code < 200 || code >= 300) {
    throw new Error((body.error && body.error.message) || ("Gemini HTTP " + code));
  }
  const text = (body.candidates && body.candidates[0] && body.candidates[0].content && body.candidates[0].content.parts && body.candidates[0].content.parts[0] && body.candidates[0].content.parts[0].text) || "{}";
  return JSON.parse(text);
}

function handleAiExtract(body) {
  const todayDate = body.todayDate || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");
  const categories = Array.isArray(body.categories) ? body.categories : [];
  const expenseCats = categories.filter(c => c.type === "Expense").map(c => c.name).filter(Boolean);
  const incomeCats = categories.filter(c => c.type === "Income").map(c => c.name).filter(Boolean);

  const systemText = "You are Amar AI Hisab, an expert Bengali & Banglish personal finance & loan extraction engine.\n"
    + "Today's date is " + todayDate + ".\n"
    + "Distinguish strictly between regular Transactions (Income/Expense) and Loans (BORROW, REPAY_BORROW, LEND, REPAY_LEND).\n"
    + "Expense categories: " + (expenseCats.join(", ") || "খাবার ও নাস্তা, বাজার-সদাই, যাতায়াত, বাসা ভাড়া ও বিল, কেনাকাটা, স্বাস্থ্য ও ওষুধ, আড্ডা ও বিনোদন, অন্যান্য খরচ") + "\n"
    + "Income categories: " + (incomeCats.join(", ") || "বেতন, ব্যবসা / ফ্রিল্যান্সিং, বোনাস / উপহার, অন্যান্য আয়") + "\n"
    + "Resolve relative dates into YYYY-MM-DD and return JSON matching the schema.";

  const parts = [];
  if (body.imageBase64) {
    parts.push({ inline_data: { mime_type: body.imageMimeType || "image/jpeg", data: body.imageBase64 } });
  }
  if (body.audioBase64) {
    parts.push({ inline_data: { mime_type: String(body.audioMimeType || "audio/webm").split(";")[0], data: body.audioBase64 } });
  }
  parts.push({ text: body.text ? ("User input: " + body.text) : "Extract all income, expense, and loan entries in Bengali as JSON." });

  const parsed = callGeminiAppsScript_({
    system_instruction: { parts: [{ text: systemText }] },
    contents: [{ role: "user", parts: parts }],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: {
        type: "OBJECT",
        properties: {
          entries: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                entryKind: { type: "STRING", enum: ["transaction", "loan"] },
                date: { type: "STRING" },
                type: { type: "STRING", enum: ["Income", "Expense", "BORROW", "REPAY_BORROW", "LEND", "REPAY_LEND"] },
                category: { type: "STRING" },
                item: { type: "STRING" },
                person: { type: "STRING" },
                note: { type: "STRING" },
                amount: { type: "NUMBER" }
              },
              required: ["entryKind", "date", "type", "amount"]
            }
          },
          summary: { type: "STRING" }
        },
        required: ["entries", "summary"]
      }
    }
  });

  return {
    ok: true,
    entries: Array.isArray(parsed.entries) ? parsed.entries : [],
    summary: parsed.summary || ""
  };
}

function handleAiAdvise(body) {
  const payload = body.payload || {};
  const prompt = "মাস: " + payload.month + "\nমোট আয়: ৳" + payload.totalIncome + "\nমোট ব্যয়: ৳" + payload.totalExpense
    + "\nনিট সঞ্চয়: ৳" + payload.netSavings + "\nদৈনিক গড় ব্যয়: ৳" + payload.dailyBurnRate
    + "\nমাস শেষে সম্ভাব্য ব্যয়: ৳" + payload.projectedTotal + "\nগত মাসের ব্যয়: ৳" + payload.prevMonthExpense
    + "\nখাতভিত্তিক ব্যয়: " + JSON.stringify(payload.categoryBreakdown || [])
    + "\nসর্বোচ্চ ব্যয়: " + JSON.stringify(payload.topExpenses || []);

  const parsed = callGeminiAppsScript_({
    system_instruction: { parts: [{ text: "You are a practical Bangladeshi personal finance advisor speaking natural Bengali. Return concise JSON advice." }] },
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: {
        type: "OBJECT",
        properties: {
          headline: { type: "STRING" },
          observations: { type: "ARRAY", items: { type: "STRING" } },
          actionSteps: { type: "ARRAY", items: { type: "STRING" } }
        },
        required: ["headline", "observations", "actionSteps"]
      }
    }
  });

  return { ok: true, advice: parsed };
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
