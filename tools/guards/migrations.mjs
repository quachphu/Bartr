// Rules for the files in supabase/migrations. Object rules, such as row level security,
// are checked in a real database by app.security_problems().
const approved = /^--\s*approved-data-loss:\s*\S.{9,}/m;
const losesData =
  /\b(drop\s+(table|column|schema)|truncate|delete\s+from|disable\s+row\s+level\s+security)\b/i;

/** @param {{name: string, text: string, textOnMain?: string}} migration */
export function migrationProblems({ name, text, textOnMain }) {
  const problems = [];
  const code = text.replace(/--.*$/gm, '').replace(/\/\*[^]*?\*\//g, '');

  if (!/^\d{14}_[a-z0-9_]+\.sql$/.test(name)) {
    problems.push('the name must look like 20270104093000_add_listings.sql.');
  }
  if (textOnMain !== undefined && textOnMain !== text) {
    problems.push('this file is already on main. Never edit it. Add a new migration.');
  }
  if (losesData.test(code) && !approved.test(text)) {
    problems.push(
      'this can lose data or remove protection. Ask a person, then add the line "-- approved-data-loss: <reason>".',
    );
  }
  return problems.map((problem) => `${name}: ${problem}`);
}
