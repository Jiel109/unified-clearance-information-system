// CSV helpers for the bulk student upload: parsing, checking every row, and the template file.

export const MAX_UPLOAD_ROWS = 500;

// One student, in the shape the admin_bulk_create_students RPC expects.
export interface BulkStudentRow {
  row: number; // row number in the file (the header is row 1), shown in error messages
  username: string; // student number
  email: string;
  first_name: string;
  last_name: string;
  course: string;
  year_level: string;
  contact_number: string;
  password: string; // if empty, the student number is used as the first password
}

export interface RowProblem {
  row: number;
  message: string;
}

export interface ParsedStudentCsv {
  rows: BulkStudentRow[]; // rows that passed every check
  problems: RowProblem[]; // rows that did not (they are skipped)
  fatal?: string; // the whole file is unusable (missing columns, empty, too big ...)
}


/* Splits CSV text into rows of fields. Handles quoted fields ("a, b", "say ""hi""", line breaks
 inside quotes), a leading BOM (Excel adds one), CRLF line endings, and , ; or tab delimiters. */
export const parseCsv = (input: string): string[][] => {
  const text = input.replace(/^﻿/, "");

  // Guess the delimiter from the first line (ignoring anything inside quotes)
  let firstLine = "";
  let q = false;
  for (const c of text) {
    if (c === '"') q = !q;
    if (!q && (c === "\n" || c === "\r")) break;
    if (!q) firstLine += c;
  }
  const count = (ch: string) => firstLine.split(ch).length - 1;
  const delim = [",", ";", "\t"].reduce((best, d) => (count(d) > count(best) ? d : best), ",");

  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"' && field === "") {
      inQuotes = true;
    } else if (c === delim) {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += c;
    }
  }

  if (inQuotes) throw new Error("The file has a quote (\") that is never closed.");
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
};

const escapeField = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export const toCsv = (rows: string[][]): string =>
  rows.map((r) => r.map(escapeField).join(",")).join("\r\n") + "\r\n";

// template

export const TEMPLATE_HEADERS = [
  "student_number",
  "first_name",
  "last_name",
  "email",
  "course",
  "year_level",
  "contact_number",
  "password",
];

// The example row is rejected if it is uploaded unchanged (see SAMPLE_EMAIL_DOMAIN)
const TEMPLATE_EXAMPLE = [
  "0000000000",
  "Juan",
  "Dela Cruz",
  "juan.delacruz@example.com",
  "BSCS",
  "1st Year",
  "09171234567",
  "",
];
const SAMPLE_EMAIL_DOMAIN = "@example.com";

export const buildTemplateCsv = (): string => toCsv([TEMPLATE_HEADERS, TEMPLATE_EXAMPLE]);


// Column names are matched loosely: "Student Number", "student_no", "Year Level" ... all work.
const HEADER_ALIASES: Record<string, keyof Omit<BulkStudentRow, "row">> = {
  studentnumber: "username",
  studentno: "username",
  studentid: "username",
  username: "username",
  firstname: "first_name",
  givenname: "first_name",
  lastname: "last_name",
  surname: "last_name",
  familyname: "last_name",
  email: "email",
  emailaddress: "email",
  course: "course",
  program: "course",
  yearlevel: "year_level",
  year: "year_level",
  contactnumber: "contact_number",
  contact: "contact_number",
  mobile: "contact_number",
  phone: "contact_number",
  password: "password",
  initialpassword: "password",
};

const REQUIRED_COLUMNS: { key: keyof Omit<BulkStudentRow, "row">; label: string }[] = [
  { key: "username", label: "student_number" },
  { key: "first_name", label: "first_name" },
  { key: "last_name", label: "last_name" },
  { key: "email", label: "email" },
  { key: "course", label: "course" },
  { key: "year_level", label: "year_level" },
];

const YEAR_LEVELS = ["1st Year", "2nd Year", "3rd Year", "4th Year"];

// "1", "1st", "1st year", "1ST YEAR" -> "1st Year"
const normalizeYear = (v: string): string | null => {
  const m = /^([1-4])\s*(?:st|nd|rd|th)?\s*(?:year)?$/i.exec(v.trim());
  return m ? YEAR_LEVELS[Number(m[1]) - 1] : null;
};

const clean = (v: string | undefined) => (v ?? "").replace(/\s+/g, " ").trim();

type Fields = Omit<BulkStudentRow, "row">;

// Returns the cleaned row, or a message that says what is wrong with it.
const checkRow = (f: Fields): { ok: Fields } | { error: string } => {
  const missing = REQUIRED_COLUMNS.filter(({ key }) => !f[key]).map(({ label }) => label);
  if (missing.length) return { error: `Missing ${missing.join(", ")}.` };

  if (/^\d(\.\d+)?E\+\d+$/i.test(f.username)) {
    return {
      error: `Student number "${f.username}" was changed by Excel into scientific notation. Format the column as Text and enter it again.`,
    };
  }
  if (!/^[A-Za-z0-9][A-Za-z0-9-]{2,29}$/.test(f.username)) {
    return {
      error: "Student number may only contain letters, numbers and hyphens (3 to 30 characters).",
    };
  }

  if (f.email.toLowerCase().endsWith(SAMPLE_EMAIL_DOMAIN)) {
    return { error: "This is the example row from the template. Delete it or replace it." };
  }
  if (f.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) {
    return { error: `"${f.email}" is not a valid email address.` };
  }

  if (f.first_name.length > 100 || f.last_name.length > 100 || f.course.length > 100) {
    return { error: "Name or course is too long (maximum 100 characters)." };
  }

  const year = normalizeYear(f.year_level);
  if (!year) {
    return { error: `Year level "${f.year_level}" must be 1st Year, 2nd Year, 3rd Year or 4th Year.` };
  }

  let contact = f.contact_number.replace(/[\s()-]/g, "");
  if (contact) {
    if (!/^\+?\d{7,15}$/.test(contact)) {
      return { error: `Contact number "${f.contact_number}" is not valid.` };
    }
    // Excel drops the leading 0 of numbers like 09171234567
    if (/^9\d{9}$/.test(contact)) contact = `0${contact}`;
  }

  if (f.password) {
    if (f.password.length < 8 || f.password.length > 72) {
      return { error: "Password must be 8 to 72 characters (or leave it blank)." };
    }
  } else if (f.username.length < 6) {
    return {
      error:
        "No password was given, and the student number is too short to use as one (6 characters needed).",
    };
  }

  return { ok: { ...f, year_level: year, contact_number: contact } };
};

export const parseStudentCsv = (text: string): ParsedStudentCsv => {
  let records: string[][];
  try {
    records = parseCsv(text);
  } catch (err: any) {
    return { rows: [], problems: [], fatal: err.message };
  }

  if (records.length === 0 || records.every((r) => r.every((c) => !c.trim()))) {
    return { rows: [], problems: [], fatal: "The file is empty." };
  }

  // Which column is which
  const columnOf: Partial<Record<keyof Fields, number>> = {};
  records[0].forEach((h, i) => {
    const key = HEADER_ALIASES[h.toLowerCase().replace(/[^a-z]/g, "")];
    if (key && columnOf[key] === undefined) columnOf[key] = i;
  });

  const missingCols = REQUIRED_COLUMNS.filter(({ key }) => columnOf[key] === undefined).map(
    ({ label }) => label,
  );
  if (missingCols.length) {
    return {
      rows: [],
      problems: [],
      fatal: `The first row must contain these column names: ${missingCols.join(", ")}. Download the template to see them.`,
    };
  }

  const dataRows = records.slice(1);
  if (dataRows.every((r) => r.every((c) => !c.trim()))) {
    return { rows: [], problems: [], fatal: "The file has a header but no students." };
  }
  if (dataRows.length > MAX_UPLOAD_ROWS) {
    return {
      rows: [],
      problems: [],
      fatal: `The file has ${dataRows.length} rows. Please upload at most ${MAX_UPLOAD_ROWS} at a time.`,
    };
  }

  const rows: BulkStudentRow[] = [];
  const problems: RowProblem[] = [];
  const seenNumber = new Map<string, number>();
  const seenEmail = new Map<string, number>();

  dataRows.forEach((record, i) => {
    if (record.every((c) => !c.trim())) return; // skip blank lines, rows keep their file numbers
    const rowNo = i + 2; // header is row 1

    const get = (key: keyof Fields) =>
      columnOf[key] === undefined ? "" : (record[columnOf[key]!] ?? "");

    const result = checkRow({
      username: clean(get("username")),
      email: clean(get("email")),
      first_name: clean(get("first_name")),
      last_name: clean(get("last_name")),
      course: clean(get("course")),
      year_level: clean(get("year_level")),
      contact_number: clean(get("contact_number")),
      password: get("password").trim(),
    });

    if ("error" in result) {
      problems.push({ row: rowNo, message: result.error });
      return;
    }

    const numberKey = result.ok.username.toLowerCase();
    const emailKey = result.ok.email.toLowerCase();
    if (seenNumber.has(numberKey)) {
      problems.push({
        row: rowNo,
        message: `Student number ${result.ok.username} is already used in row ${seenNumber.get(numberKey)}.`,
      });
      return;
    }
    if (seenEmail.has(emailKey)) {
      problems.push({
        row: rowNo,
        message: `Email ${result.ok.email} is already used in row ${seenEmail.get(emailKey)}.`,
      });
      return;
    }
    seenNumber.set(numberKey, rowNo);
    seenEmail.set(emailKey, rowNo);

    rows.push({ row: rowNo, ...result.ok });
  });

  return { rows, problems };
};


// Starts a download of a text file. The BOM makes Excel read accents (ñ) correctly.
export const downloadTextFile = (fileName: string, text: string, mime = "text/csv"): void => {
  const blob = new Blob(["﻿", text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
};