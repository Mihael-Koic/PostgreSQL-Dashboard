const KEYWORDS = new Set([
  "SELECT", "FROM", "WHERE", "JOIN", "LEFT", "RIGHT", "FULL", "INNER", "OUTER", "CROSS", "ON", "USING",
  "GROUP", "BY", "ORDER", "HAVING", "LIMIT", "OFFSET", "FETCH", "RETURNING", "UNION", "EXCEPT", "INTERSECT",
  "INSERT", "INTO", "VALUES", "UPDATE", "SET", "DELETE", "WITH", "AND", "OR", "NOT", "NULL", "CASE", "WHEN", "THEN", "ELSE", "END",
  "CREATE", "TABLE", "ALTER", "DROP", "AS", "DISTINCT", "ALL", "EXISTS", "IN", "IS", "LIKE", "ILIKE", "BETWEEN", "ASC", "DESC",
  "PRIMARY", "KEY", "FOREIGN", "REFERENCES", "UNIQUE", "DEFAULT", "CONSTRAINT", "IF", "REPLACE", "VIEW", "INDEX",
]);

const NEWLINE_BEFORE = new Set(["SELECT", "FROM", "WHERE", "JOIN", "LEFT", "RIGHT", "FULL", "INNER", "CROSS", "ON", "GROUP", "ORDER", "HAVING", "LIMIT", "OFFSET", "RETURNING", "UNION", "EXCEPT", "INTERSECT", "INSERT", "UPDATE", "DELETE", "WITH", "SET", "AND", "OR", "WHEN", "ELSE", "END"]);

type Token = { type: "word" | "string" | "identifier" | "comment" | "punct"; value: string };

function scanSql(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const char = input[i];
    if (/\s/.test(char)) { i++; continue; }

    if (char === "-" && input[i + 1] === "-") {
      const end = input.indexOf("\n", i + 2);
      tokens.push({ type: "comment", value: input.slice(i, end === -1 ? input.length : end) });
      i = end === -1 ? input.length : end;
      continue;
    }

    if (char === "/" && input[i + 1] === "*") {
      const end = input.indexOf("*/", i + 2);
      tokens.push({ type: "comment", value: input.slice(i, end === -1 ? input.length : end + 2) });
      i = end === -1 ? input.length : end + 2;
      continue;
    }

    if (char === "'") {
      let j = i + 1;
      while (j < input.length) {
        if (input[j] === "'" && input[j + 1] === "'") { j += 2; continue; }
        if (input[j] === "'") { j++; break; }
        j++;
      }
      tokens.push({ type: "string", value: input.slice(i, j) });
      i = j;
      continue;
    }

    if (char === '"') {
      let j = i + 1;
      while (j < input.length) {
        if (input[j] === '"' && input[j + 1] === '"') { j += 2; continue; }
        if (input[j] === '"') { j++; break; }
        j++;
      }
      tokens.push({ type: "identifier", value: input.slice(i, j) });
      i = j;
      continue;
    }

    if (char === "$") {
      const match = input.slice(i).match(/^\$[A-Za-z_][A-Za-z0-9_]*\$|^\$\$/);
      if (match) {
        const tag = match[0];
        const end = input.indexOf(tag, i + tag.length);
        const stop = end === -1 ? input.length : end + tag.length;
        tokens.push({ type: "string", value: input.slice(i, stop) });
        i = stop;
        continue;
      }
    }

    const word = input.slice(i).match(/^[A-Za-z_][A-Za-z0-9_$]*/);
    if (word) { tokens.push({ type: "word", value: word[0] }); i += word[0].length; continue; }

    const number = input.slice(i).match(/^\d+(?:\.\d+)?/);
    if (number) { tokens.push({ type: "word", value: number[0] }); i += number[0].length; continue; }

    if (input.slice(i, i + 2) === "::" || input.slice(i, i + 2) === ":=" || input.slice(i, i + 2) === "->" || input.slice(i, i + 3) === "->>") {
      const op = input.slice(i, i + 3) === "->>" ? "->>" : input.slice(i, i + 2);
      tokens.push({ type: "punct", value: op });
      i += op.length;
      continue;
    }

    tokens.push({ type: "punct", value: char });
    i++;
  }

  return tokens;
}

export function formatSql(input: string): string {
  const tokens = scanSql(input);
  let output = "";
  let indent = 0;
  let lineStart = true;

  function newline() {
    output = output.trimEnd() + "\n" + "  ".repeat(Math.max(0, indent));
    lineStart = true;
  }

  function append(value: string) {
    const noSpaceBefore = [",", ";", ".", ")", "::", "->", "->>"].includes(value) || value === "(";
    if (!lineStart && !noSpaceBefore && !output.endsWith("(") && !output.endsWith(".") && !/\s$/.test(output)) output += " ";
    output += value;
    lineStart = false;
  }

  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index];
    const upper = token.type === "word" ? token.value.toUpperCase() : token.value;
    const keyword = token.type === "word" && KEYWORDS.has(upper);

    if (token.type === "comment") { append(token.value); newline(); continue; }

    if (token.value === ",") { output = output.trimEnd() + ","; newline(); continue; }
    if (token.value === ";") { output = output.trimEnd() + ";"; indent = 0; newline(); continue; }

    if (token.value === "(") { append("("); indent++; continue; }
    if (token.value === ")") { indent = Math.max(0, indent - 1); output = output.trimEnd() + ")"; lineStart = false; continue; }

    if (keyword && NEWLINE_BEFORE.has(upper) && output.trim().length > 0) {
      if (upper === "AND" || upper === "OR" || upper === "WHEN" || upper === "ELSE" || upper === "END") { /* readable */ }
      newline();
    }

    append(keyword ? upper : token.value);
  }

  return output.trim().replace(/\n{3,}/g, "\n\n");
}
