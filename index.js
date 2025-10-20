import express from "express";
import morgan from "morgan";
import crypto from "crypto";
import bodyParser from "body-parser";

const app = express();
app.use(express.json());
app.use(morgan("dev"));
app.use(bodyParser.json());

const PORT = process.env.PORT || 3000;

// In-memory store
const store = new Map();

// Utilities

function sha256Hex(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function computeProperties(value) {
  const length = value.length;

  const normalized = value.toLowerCase();
  const reversed = normalized.split("").reverse().join("");
  const is_palindrome = normalized === reversed;

  const unique_characters = new Set(value).size;

  // word_count: split by whitespace
  const words = value.trim().length === 0 ? [] : value.trim().split(/\s+/);
  const word_count = words.length;

  // character_frequency_map
  const charFreq = {};
  for (const ch of value) {
    charFreq[ch] = (charFreq[ch] || 0) + 1;
  }

  // sha256_hash
  const sha256_hash = sha256Hex(value);

  return {
    length,
    is_palindrome,
    unique_characters,
    word_count,
    sha256_hash,
    character_frequency_map: charFreq,
  };
}

/* ---------- Routes ---------- */

app.post("/strings", (req, res) => {
  const { value } = req.body ?? {};

  if (value === undefined) {
    return res
      .status(400)
      .json({ error: 'Invalid request body or missing "value" field' });
  }
  if (typeof value !== "string") {
    return res
      .status(422)
      .json({ error: 'Invalid data type for "value" (must be string)' });
  }

  const properties = computeProperties(value);
  const id = properties.sha256_hash;

  if (store.has(id)) {
    return res
      .status(409)
      .json({ error: "String already exists in the system" });
  }

  const created_at = new Date().toISOString();
  const payload = { id, value, properties, created_at };
  store.set(id, payload);

  return res.status(201).json(payload);
});

function findByValue(value) {
  const id = sha256Hex(value);
  return store.get(id);
}

app.get("/strings/:string_value", (req, res) => {
  // decode path param
  const string_value = decodeURIComponent(req.params.string_value ?? "");

  if (string_value.length === 0) {
    return res.status(400).json({ error: "Empty string value in path" });
  }

  const item = findByValue(string_value);
  if (!item)
    return res
      .status(404)
      .json({ error: "String does not exist in the system" });

  return res.status(200).json(item);
});

app.get("/strings", (req, res) => {
  const {
    is_palindrome,
    min_length,
    max_length,
    word_count,
    contains_character,
  } = req.query;

  // Validate query params
  const filtersApplied = {};
  try {
    if (is_palindrome !== undefined) {
      if (is_palindrome !== "true" && is_palindrome !== "false") {
        throw new Error("is_palindrome must be 'true' or 'false'");
      }
      filtersApplied.is_palindrome = is_palindrome === "true";
    }
    if (min_length !== undefined) {
      const v = parseInt(min_length, 10);
      if (Number.isNaN(v)) throw new Error("min_length must be integer");
      filtersApplied.min_length = v;
    }
    if (max_length !== undefined) {
      const v = parseInt(max_length, 10);
      if (Number.isNaN(v)) throw new Error("max_length must be integer");
      filtersApplied.max_length = v;
    }
    if (word_count !== undefined) {
      const v = parseInt(word_count, 10);
      if (Number.isNaN(v)) throw new Error("word_count must be integer");
      filtersApplied.word_count = v;
    }
    if (contains_character !== undefined) {
      if (contains_character.length === 0)
        throw new Error("contains_character must be non-empty");
      filtersApplied.contains_character = contains_character;
    }
  } catch (err) {
    return res.status(400).json({
      error: "Invalid query parameter values or types",
      message: err.message,
    });
  }

  // Apply filters
  const results = [];
  for (const item of store.values()) {
    const p = item.properties;
    let ok = true;

    if (filtersApplied.is_palindrome !== undefined) {
      if (p.is_palindrome !== filtersApplied.is_palindrome) ok = false;
    }
    if (filtersApplied.min_length !== undefined) {
      if (p.length < filtersApplied.min_length) ok = false;
    }
    if (filtersApplied.max_length !== undefined) {
      if (p.length > filtersApplied.max_length) ok = false;
    }
    if (filtersApplied.word_count !== undefined) {
      if (p.word_count !== filtersApplied.word_count) ok = false;
    }
    if (filtersApplied.contains_character !== undefined) {
      if (
        !Object.prototype.hasOwnProperty.call(
          p.character_frequency_map,
          filtersApplied.contains_character
        )
      )
        ok = false;
    }

    if (ok) results.push(item);
  }

  return res.status(200).json({
    data: results,
    count: results.length,
    filters_applied: filtersApplied,
  });
});

app.get("/strings/filter-by-natural-language", (req, res) => {
  const q = req.query.query ?? "";
  const original = decodeURIComponent(q);

  if (!original || original.trim().length === 0) {
    return res
      .status(400)
      .json({ error: "Unable to parse natural language query" });
  }

  const lower = original.toLowerCase();

  // parsedFilters will hold extracted filters
  const parsedFilters = {};

  // Examples/heuristics:
  if (/\bsingle word\b/.test(lower)) parsedFilters.word_count = 1;
  if (/\bpalindromic\b|\bpalindrome\b/.test(lower))
    parsedFilters.is_palindrome = true;

  // "strings longer than 10 characters" -> min_length = 11
  const longerMatch = lower.match(/longer than (\d+) characters?/);
  if (longerMatch) {
    const n = parseInt(longerMatch[1], 10);
    parsedFilters.min_length = n + 1;
  }
  // "strings shorter than 10 characters" -> max_length = 9
  const shorterMatch = lower.match(/shorter than (\d+) characters?/);
  if (shorterMatch) {
    const n = parseInt(shorterMatch[1], 10);
    parsedFilters.max_length = n - 1;
  }

  // contains letter z
  const containsLetterMatch = lower.match(/containing the letter ([a-z])/);
  if (containsLetterMatch) {
    parsedFilters.contains_character = containsLetterMatch[1];
  }

  // "contain the first vowel" heuristic: choose 'a' as first vowel
  if (/\bfirst vowel\b/.test(lower)) {
    parsedFilters.contains_character = parsedFilters.contains_character ?? "a";
  }

  // If nothing parsed, return 400
  if (Object.keys(parsedFilters).length === 0) {
    return res
      .status(400)
      .json({ error: "Unable to parse natural language query" });
  }

  // Check conflicting filters in a simple way (e.g., min_length > max_length)
  if (
    parsedFilters.min_length !== undefined &&
    parsedFilters.max_length !== undefined
  ) {
    if (parsedFilters.min_length > parsedFilters.max_length) {
      return res
        .status(422)
        .json({ error: "Query parsed but resulted in conflicting filters" });
    }
  }

  // Reuse /strings filtering logic: build a fake req.query object
  // We'll just apply filters manually
  const results = [];
  for (const item of store.values()) {
    const p = item.properties;
    let ok = true;
    if (
      parsedFilters.is_palindrome !== undefined &&
      p.is_palindrome !== parsedFilters.is_palindrome
    )
      ok = false;
    if (
      parsedFilters.min_length !== undefined &&
      p.length < parsedFilters.min_length
    )
      ok = false;
    if (
      parsedFilters.max_length !== undefined &&
      p.length > parsedFilters.max_length
    )
      ok = false;
    if (
      parsedFilters.word_count !== undefined &&
      p.word_count !== parsedFilters.word_count
    )
      ok = false;
    if (
      parsedFilters.contains_character !== undefined &&
      !Object.prototype.hasOwnProperty.call(
        p.character_frequency_map,
        parsedFilters.contains_character
      )
    )
      ok = false;
    if (ok) results.push(item);
  }

  return res.status(200).json({
    data: results,
    count: results.length,
    interpreted_query: {
      original: original,
      parsed_filters: parsedFilters,
    },
  });
});

/**
 * 5. Delete String
 * DELETE /strings/:string_value
 */
app.delete("/strings/:string_value", (req, res) => {
  const string_value = decodeURIComponent(req.params.string_value ?? "");
  if (string_value.length === 0) {
    return res.status(400).json({ error: "Empty string value in path" });
  }
  const id = sha256Hex(string_value);
  if (!store.has(id))
    return res
      .status(404)
      .json({ error: "String does not exist in the system" });

  store.delete(id);
  return res.status(204).send();
});

/* ---------- Start server ---------- */
app.listen(PORT, () => {
  console.log(`String Analyzer Service running on http://localhost:${PORT}`);
  console.log("Note: Data is stored in memory and will be lost on restart.");
});
